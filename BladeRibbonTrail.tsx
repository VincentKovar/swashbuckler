// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';

export interface BladeTrackAnchors {
  base: THREE.Object3D | null;
  tip: THREE.Object3D | null;
}

export interface BladeTrailPalette {
  coreColor: [number, number, number]; // Bright leading/tip HDR RGB
  edgeColor: [number, number, number]; // Mid-ribbon RGB
  tailColor: [number, number, number]; // Trailing fade RGB
  opacity: number;
  hdrBoost: number;
}

export const TRAIL_PALETTES = {
  steelPlayer: {
    coreColor: [0.78, 0.82, 0.9],
    edgeColor: [0.58, 0.54, 0.44],
    tailColor: [0.22, 0.2, 0.16],
    opacity: 0.18,
    hdrBoost: 0.55,
  } as BladeTrailPalette,
  steelEnemy: {
    coreColor: [0.84, 0.86, 0.92],
    edgeColor: [0.68, 0.58, 0.38],
    tailColor: [0.26, 0.18, 0.1],
    opacity: 0.22,
    hdrBoost: 0.6,
  } as BladeTrailPalette,
  feintEnemy: {
    coreColor: [0.95, 0.52, 0.88],
    edgeColor: [0.76, 0.24, 0.68],
    tailColor: [0.3, 0.08, 0.28],
    opacity: 0.28,
    hdrBoost: 0.72,
  } as BladeTrailPalette,
  frostEnemy: {
    coreColor: [0.72, 0.92, 1.0],
    edgeColor: [0.26, 0.66, 0.95],
    tailColor: [0.08, 0.24, 0.48],
    opacity: 0.26,
    hdrBoost: 0.72,
  } as BladeTrailPalette,
  plasmaYellow: {
    coreColor: [1.15, 1.02, 0.48],
    edgeColor: [0.98, 0.68, 0.12],
    tailColor: [0.42, 0.22, 0.04],
    opacity: 0.3,
    hdrBoost: 0.78,
  } as BladeTrailPalette,
  plasmaGreen: {
    coreColor: [0.65, 1.15, 0.72],
    edgeColor: [0.16, 0.95, 0.38],
    tailColor: [0.05, 0.36, 0.14],
    opacity: 0.3,
    hdrBoost: 0.78,
  } as BladeTrailPalette,
};

// Pre-allocated scratch vectors (zero allocations inside useFrame)
const _curBase = new THREE.Vector3();
const _curTip = new THREE.Vector3();
const _prevBase = new THREE.Vector3();
const _prevTip = new THREE.Vector3();
const _interpBase = new THREE.Vector3();
const _interpTip = new THREE.Vector3();

const MAX_SAMPLES = 18;
const TRAIL_LIFETIME = 0.13;

let cachedRibbonTex: THREE.CanvasTexture | null = null;

/**
 * Feathered sword-sweep gradient texture:
 * - U (0 -> 1): leading blade edge (bright hot streak) fading smoothly into wispy tail
 * - V (0 -> 1): soft feathered hilt base -> bright blade body -> razor-bright blade tip
 */
function getRibbonTexture(): THREE.CanvasTexture {
  if (cachedRibbonTex) return cachedRibbonTex;

  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Horizontal U fade (crisp slender leading edge fading smoothly into a short wisp)
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.85)');
  hGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.52)');
  hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.18)');
  hGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  // Multiply vertical V profile (soft inner edge -> slender bright outer blade edge)
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.3)');
  vGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.95)');
  vGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.15)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedRibbonTex = tex;
  return tex;
}

interface TrailSample {
  base: THREE.Vector3;
  tip: THREE.Vector3;
  age: number;
  strength: number;
}

/**
 * Dynamic World-Space 3D Blade Slash Ribbon Trail.
 * Tracks live base/tip anchors on any weapon rig, sub-steps fast sweeps for
 * silky crescent curves, and renders glowing metallic or HDR plasma ribbons
 * with zero per-frame allocations.
 */
export function BladeRibbonTrail({
  anchorsRef,
  activeDriveRef,
  palette,
  feintActiveRef,
  minSpeedForAutoTrail = 2.6,
  enabled = true,
}: {
  anchorsRef: MutableRefObject<BladeTrackAnchors>;
  activeDriveRef: MutableRefObject<number>; // 0..1 explicit combat swing/riposte intensity
  palette: BladeTrailPalette;
  feintActiveRef?: MutableRefObject<boolean>;
  minSpeedForAutoTrail?: number;
  enabled?: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const ribbonTex = useMemo(() => getRibbonTexture(), []);

  // Pre-allocated ring buffer of blade samples
  const samplesRef = useRef<TrailSample[]>(
    Array.from({length: MAX_SAMPLES}, () => ({
      base: new THREE.Vector3(),
      tip: new THREE.Vector3(),
      age: TRAIL_LIFETIME + 1,
      strength: 0,
    })),
  );
  const hasPrevRef = useRef(false);

  // Pre-allocated BufferGeometry for triangle strip (2 vertices per sample)
  const geometry = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const vertexCount = MAX_SAMPLES * 2;
    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const colors = new Float32Array(vertexCount * 3);
    const indices: number[] = [];

    for (let i = 0; i < MAX_SAMPLES; i++) {
      const u = i / (MAX_SAMPLES - 1);
      uvs[i * 4 + 0] = u;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = u;
      uvs[i * 4 + 3] = 1;
    }

    for (let i = 0; i < MAX_SAMPLES - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.setIndex(indices);
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_, delta) => {
    const mesh = meshRef.current;
    const mat = matRef.current;
    const anchors = anchorsRef.current;
    if (!mesh || !mat) return;

    if (!enabled || !anchors.base || !anchors.tip) {
      mesh.visible = false;
      hasPrevRef.current = false;
      return;
    }

    const dt = Math.min(delta, 0.05);
    if (dt <= 0.0001) return;

    // Ensure parent matrices are fresh for this frame before reading world coordinates
    anchors.base.updateWorldMatrix(true, false);
    anchors.tip.updateWorldMatrix(true, false);
    _curBase.setFromMatrixPosition(anchors.base.matrixWorld);
    _curTip.setFromMatrixPosition(anchors.tip.matrixWorld);
    // Keep ribbon slender along the outer ~38% of the blade so it never forms a distracting wide sheet
    _curBase.lerp(_curTip, 0.62);

    const samples = samplesRef.current;

    // Age existing samples
    for (let i = 0; i < MAX_SAMPLES; i++) {
      samples[i].age += dt;
    }

    if (!hasPrevRef.current) {
      _prevBase.copy(_curBase);
      _prevTip.copy(_curTip);
      hasPrevRef.current = true;
      for (let i = 0; i < MAX_SAMPLES; i++) {
        samples[i].base.copy(_curBase);
        samples[i].tip.copy(_curTip);
        samples[i].age = TRAIL_LIFETIME + 1;
        samples[i].strength = 0;
      }
      mesh.visible = false;
      return;
    }

    // Measure live tip displacement & speed
    const tipDist = _curTip.distanceTo(_prevTip);
    const tipSpeed = tipDist / dt;
    const explicitDrive = activeDriveRef.current;

    // Ignore giant teleport jumps (e.g., level reset)
    if (tipDist > 2.4) {
      _prevBase.copy(_curBase);
      _prevTip.copy(_curTip);
      for (let i = 0; i < MAX_SAMPLES; i++) {
        samples[i].age = TRAIL_LIFETIME + 1;
        samples[i].strength = 0;
      }
      mesh.visible = false;
      return;
    }

    const speedAlpha = Math.max(
      0,
      Math.min(0.85, (tipSpeed - minSpeedForAutoTrail) / 6.5),
    );
    const sampleStrength = Math.max(explicitDrive, speedAlpha);

    // Sub-step fast blade sweeps so high-speed slashes form smooth slender arcs
    const subSteps =
      sampleStrength > 0.05
        ? Math.min(2, Math.max(1, Math.ceil(tipDist / 0.16)))
        : 1;

    for (let s = 1; s <= subSteps; s++) {
      const frac = s / subSteps;
      _interpBase.lerpVectors(_prevBase, _curBase, frac);
      _interpTip.lerpVectors(_prevTip, _curTip, frac);

      // Shift ring buffer down by 1
      for (let i = MAX_SAMPLES - 1; i > 0; i--) {
        samples[i].base.copy(samples[i - 1].base);
        samples[i].tip.copy(samples[i - 1].tip);
        samples[i].age = samples[i - 1].age;
        samples[i].strength = samples[i - 1].strength;
      }

      samples[0].base.copy(_interpBase);
      samples[0].tip.copy(_interpTip);
      samples[0].age = sampleStrength > 0.04 ? 0 : TRAIL_LIFETIME + 1;
      samples[0].strength = sampleStrength;
    }

    _prevBase.copy(_curBase);
    _prevTip.copy(_curTip);

    // Pick live palette (feint switches metallic blade trail to vibrant magenta-violet)
    const activePalette =
      feintActiveRef?.current ? TRAIL_PALETTES.feintEnemy : palette;

    const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = geometry.getAttribute('color') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    let anyVisible = false;

    for (let i = 0; i < MAX_SAMPLES; i++) {
      const smp = samples[i];
      const lifeRatio = Math.max(0, 1 - smp.age / TRAIL_LIFETIME);
      // Crisp cubic fade so trailing wake stays subtle and clean
      const fade = lifeRatio * lifeRatio * lifeRatio * smp.strength;
      if (fade > 0.01) anyVisible = true;

      const pIdx = i * 6;
      posArr[pIdx + 0] = smp.base.x;
      posArr[pIdx + 1] = smp.base.y;
      posArr[pIdx + 2] = smp.base.z;
      posArr[pIdx + 3] = smp.tip.x;
      posArr[pIdx + 4] = smp.tip.y;
      posArr[pIdx + 5] = smp.tip.z;

      // Color gradient along trail length (leading white-hot core -> edge -> warm/energy tail)
      const u = i / (MAX_SAMPLES - 1);
      let r: number;
      let g: number;
      let b: number;
      if (u < 0.35) {
        const k = u / 0.35;
        r = THREE.MathUtils.lerp(activePalette.coreColor[0], activePalette.edgeColor[0], k);
        g = THREE.MathUtils.lerp(activePalette.coreColor[1], activePalette.edgeColor[1], k);
        b = THREE.MathUtils.lerp(activePalette.coreColor[2], activePalette.edgeColor[2], k);
      } else {
        const k = (u - 0.35) / 0.65;
        r = THREE.MathUtils.lerp(activePalette.edgeColor[0], activePalette.tailColor[0], k);
        g = THREE.MathUtils.lerp(activePalette.edgeColor[1], activePalette.tailColor[1], k);
        b = THREE.MathUtils.lerp(activePalette.edgeColor[2], activePalette.tailColor[2], k);
      }

      const boost = fade * activePalette.hdrBoost;
      // Base vertex slightly softer than luminous outer tip vertex
      colArr[pIdx + 0] = r * boost * 0.58;
      colArr[pIdx + 1] = g * boost * 0.58;
      colArr[pIdx + 2] = b * boost * 0.58;
      colArr[pIdx + 3] = r * boost;
      colArr[pIdx + 4] = g * boost;
      colArr[pIdx + 5] = b * boost;
    }

    mesh.visible = anyVisible;
    if (anyVisible) {
      mat.opacity = activePalette.opacity;
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      frustumCulled={false}
      visible={false}
      renderOrder={3}>
      <meshBasicMaterial
        ref={matRef}
        map={ribbonTex}
        vertexColors
        transparent
        opacity={palette.opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped
      />
    </mesh>
  );
}
