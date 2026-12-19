// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getGildedMetalMaps,
  getHammeredSteelMaps,
  getOceanSurfaceMaps,
  getSailCanvasMaps,
  getShipDeckPlankMaps,
} from './PbrMaterials';
import type {LightingMode} from './types';

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pre-allocated scratch math (zero per-frame allocations)
const _sprayPos = new THREE.Vector3();
const _sprayVel = new THREE.Vector3();
const _sprayUp = new THREE.Vector3(0, 1, 0);
const _sprayQuat = new THREE.Quaternion();
const _sprayScale = new THREE.Vector3();
const _sprayMat = new THREE.Matrix4();

const SPRAY_COUNT = 110;

/**
 * Deterministic warship deck roll, pitch, and heave shared between the ship
 * deck mesh and Captain Vane's foot grounding so there is zero frame-lag drift.
 */
export function getShipDeckMotion(t: number): {
  roll: number;
  pitch: number;
  heave: number;
} {
  return {
    roll: Math.sin(t * 0.85) * 0.044 + Math.sin(t * 1.45) * 0.016,
    pitch: Math.cos(t * 0.65) * 0.016,
    heave: Math.sin(t * 0.85 + 0.6) * 0.14,
  };
}

/**
 * Dynamic 3D Rolling Ocean Waves with multi-directional swells, turquoise
 * troughs, glistening sunlit crests, and vertex-colored whitecap foam.
 */
function RollingOceanWaves({lightingMode}: {lightingMode: LightingMode}) {
  const oceanMaps = useMemo(() => getOceanSurfaceMaps(), []);
  const meshRef = useRef<THREE.Mesh>(null);

  const {geo, baseX, baseZ} = useMemo(() => {
    const g = new THREE.PlaneGeometry(175, 175, 46, 46);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const count = pos.count;
    const bx = new Float32Array(count);
    const bz = new Float32Array(count);
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      bx[i] = pos.getX(i);
      bz[i] = pos.getZ(i);
      cols[i * 3 + 0] = 0.1;
      cols[i * 3 + 1] = 0.45;
      cols[i * 3 + 2] = 0.58;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return {geo: g, baseX: bx, baseZ: bz};
  }, []);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  // Lighting-responsive ocean color palette (deep Atlantic night vs turquoise Caribbean noon/sunset)
  const palette = useMemo(() => {
    if (lightingMode === 'midnight') {
      return {
        trough: [0.04, 0.12, 0.24],
        crest: [0.14, 0.34, 0.52],
        foam: [0.68, 0.84, 0.96],
      };
    }
    if (lightingMode === 'sunset') {
      return {
        trough: [0.08, 0.28, 0.38],
        crest: [0.22, 0.56, 0.62],
        foam: [1.0, 0.92, 0.78],
      };
    }
    if (lightingMode === 'fog') {
      return {
        trough: [0.14, 0.26, 0.34],
        crest: [0.34, 0.5, 0.58],
        foam: [0.88, 0.94, 0.96],
      };
    }
    // Noon — vivid sun-drenched deep turquoise sea
    return {
      trough: [0.05, 0.3, 0.44],
      crest: [0.16, 0.64, 0.72],
      foam: [0.95, 0.99, 1.0],
    };
  }, [lightingMode]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    const pArr = pos.array as Float32Array;
    const cArr = col.array as Float32Array;
    const count = pos.count;

    // Scroll subtle micro-ripple UV map over the swells
    oceanMaps.map.offset.set(t * 0.03, t * 0.045);
    oceanMaps.bumpMap.offset.set(t * 0.03, t * 0.045);

    const tr = palette.trough;
    const cr = palette.crest;
    const fm = palette.foam;

    for (let i = 0; i < count; i++) {
      const x = baseX[i];
      const z = baseZ[i];
      // Layered ocean swells rolling past the warship beam
      const w1 = Math.sin(x * 0.14 + t * 1.15) * 0.82;
      const w2 = Math.cos(z * 0.11 - t * 0.95) * 0.58;
      const w3 = Math.sin((x * 0.24 - z * 0.2) + t * 1.85) * 0.32;
      const y = w1 + w2 + w3;
      pArr[i * 3 + 1] = y;

      // Color blend from deep trough -> sunlit turquoise swell -> whitecap foam crest
      const normH = Math.max(0, Math.min(1, (y + 1.5) / 3.0));
      let r = tr[0] + (cr[0] - tr[0]) * normH;
      let g = tr[1] + (cr[1] - tr[1]) * normH;
      let b = tr[2] + (cr[2] - tr[2]) * normH;

      if (normH > 0.74) {
        const foamK = Math.pow((normH - 0.74) / 0.26, 1.5);
        r += (fm[0] - r) * foamK;
        g += (fm[1] - g) * foamK;
        b += (fm[2] - b) * foamK;
      }
      cArr[i * 3 + 0] = r;
      cArr[i * 3 + 1] = g;
      cArr[i * 3 + 2] = b;
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geo}
      position={[0, -2.55, -14]}
      receiveShadow>
      <meshPhysicalMaterial
        vertexColors
        map={oceanMaps.map}
        bumpMap={oceanMaps.bumpMap}
        bumpScale={0.18}
        roughness={0.16}
        metalness={0.14}
        clearcoat={0.92}
        clearcoatRoughness={0.12}
        envMapIntensity={1.65}
      />
    </mesh>
  );
}

/**
 * Animated Wind-Billowing Canvas Sail whose subdivided cloth billows and
 * ripples naturally in the sea gale.
 */
function BillowingCanvasSail({
  position,
  width,
  height,
  canvasMat,
  phaseOffset = 0,
}: {
  position: [number, number, number];
  width: number;
  height: number;
  canvasMat: THREE.Material;
  phaseOffset?: number;
}) {
  const {geo, baseX, baseY} = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 20, 12);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const count = pos.count;
    const bx = new Float32Array(count);
    const by = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      bx[i] = pos.getX(i);
      by[i] = pos.getY(i);
    }
    return {geo: g, baseX: bx, baseY: by};
  }, [width, height]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phaseOffset;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    for (let i = 0; i < pos.count; i++) {
      const x = baseX[i];
      const y = baseY[i];
      // Pinned along top yardarm (y = +halfH), billowing forward (+Z) toward the bow
      const vNorm = (halfH - y) / height; // 0 at yardarm, 1 at bottom clew
      const hArch = Math.cos((x / halfW) * (Math.PI * 0.46));
      const belly = Math.sin(vNorm * Math.PI * 0.88) * 1.15 * hArch;
      const windFlutter =
        Math.sin(t * 2.6 + x * 0.65 - vNorm * 3.2) * 0.14 * vNorm;
      const gust = Math.sin(t * 0.9) * 0.18 * vNorm * hArch;
      arr[i * 3 + 2] = belly + windFlutter + gust;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <mesh
      geometry={geo}
      material={canvasMat}
      position={position}
      castShadow
      receiveShadow
    />
  );
}

/**
 * Alternating One-Side-at-a-Time Ocean Wave Splash surging upward over either
 * the port OR starboard gunwale rail, arching inward with gravity and foam spray.
 */
function SeaSprayMotes({lightingMode}: {lightingMode: LightingMode}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const plumeGroupRef = useRef<THREE.Group>(null);

  const drops = useMemo(() => {
    const rng = mulberry32(5109);
    return Array.from({length: SPRAY_COUNT}, () => ({
      delay: rng() * 0.34,
      dur: 0.72 + rng() * 0.52,
      zOff: (rng() - 0.5) * 4.4,
      xOff: rng() * 0.45,
      yStart: 0.95 + rng() * 0.48,
      vxMag: 1.1 + rng() * 2.55,
      vyStart: 3.1 + rng() * 2.9,
      vz: (rng() - 0.5) * 1.1,
      radius: 0.02 + rng() * 0.032,
      stretch: 1.8 + rng() * 2.6,
    }));
  }, []);

  const foamPlumeTex = useMemo(() => {
    const s = 128;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 68, 6, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(245, 252, 255, 0.85)');
    g.addColorStop(0.42, 'rgba(205, 238, 252, 0.42)');
    g.addColorStop(0.78, 'rgba(170, 222, 245, 0.12)');
    g.addColorStop(1.0, 'rgba(170, 222, 245, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    _sprayPos.set(0, -100, 0);
    _sprayQuat.identity();
    _sprayScale.setScalar(0.001);
    _sprayMat.compose(_sprayPos, _sprayQuat, _sprayScale);
    for (let i = 0; i < SPRAY_COUNT; i++) {
      mesh.setMatrixAt(i, _sprayMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    // Each ocean wave hits ONE side at a time (port -> pause -> starboard -> pause)
    const cyclePeriod = 4.6;
    const cycleIdx = Math.floor(t / cyclePeriod);
    const localT = t - cycleIdx * cyclePeriod;
    const activeSide = cycleIdx % 2 === 0 ? -1 : 1;
    const zImpact = -4.2 + ((cycleIdx * 1.7) % 3.6);
    const gravity = 8.4;

    const mesh = meshRef.current;
    if (mesh) {
      for (let i = 0; i < SPRAY_COUNT; i++) {
        const d = drops[i];
        const age = localT - d.delay;
        if (age < 0 || age > d.dur) {
          _sprayPos.set(0, -100, 0);
          _sprayQuat.identity();
          _sprayScale.setScalar(0.001);
          _sprayMat.compose(_sprayPos, _sprayQuat, _sprayScale);
          mesh.setMatrixAt(i, _sprayMat);
          continue;
        }

        const norm = age / d.dur;
        const startX = activeSide * (4.95 + d.xOff);
        const vx = -activeSide * d.vxMag;
        const px = startX + vx * age;
        const py = d.yStart + d.vyStart * age - 0.5 * gravity * age * age;
        const pz = zImpact + d.zOff + d.vz * age;

        if (py < 0.04) {
          _sprayPos.set(0, -100, 0);
          _sprayQuat.identity();
          _sprayScale.setScalar(0.001);
          _sprayMat.compose(_sprayPos, _sprayQuat, _sprayScale);
          mesh.setMatrixAt(i, _sprayMat);
          continue;
        }

        // Align water droplet streak along its live ballistic velocity arc
        const vyNow = d.vyStart - gravity * age;
        _sprayVel.set(vx, vyNow, d.vz);
        const spd = _sprayVel.length();
        if (spd > 0.05) {
          _sprayVel.divideScalar(spd);
          _sprayQuat.setFromUnitVectors(_sprayUp, _sprayVel);
        } else {
          _sprayQuat.identity();
        }

        const env = Math.sin(norm * Math.PI);
        const rad = Math.max(0.003, d.radius * env);
        const len = rad * (1.2 + d.stretch * Math.min(1.4, spd * 0.28));
        _sprayPos.set(px, py, pz);
        _sprayScale.set(rad, len, rad);
        _sprayMat.compose(_sprayPos, _sprayQuat, _sprayScale);
        mesh.setMatrixAt(i, _sprayMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Surge 3 soft white-water foam plumes up over ONLY the active rail
    const pGroup = plumeGroupRef.current;
    if (pGroup) {
      const plumeDur = 1.35;
      for (let i = 0; i < pGroup.children.length; i++) {
        const m = pGroup.children[i] as THREE.Mesh;
        const mat = m.material as THREE.MeshBasicMaterial;
        const pAge = localT - i * 0.1;
        if (pAge < 0 || pAge > plumeDur) {
          m.visible = false;
          continue;
        }
        const u = pAge / plumeDur;
        const surge = Math.sin(Math.min(1, u * 1.15) * Math.PI);
        m.visible = true;
        m.position.set(
          activeSide * (4.8 - u * 1.45),
          1.25 + surge * 1.45 - u * 0.45,
          zImpact + (i - 1) * 1.35,
        );
        m.rotation.set(0, activeSide > 0 ? -Math.PI / 2 : Math.PI / 2, 0);
        const sc = 1.2 + u * 1.65;
        m.scale.set(sc * 1.25, sc, 1);
        mat.opacity = Math.sin(u * Math.PI) * 0.42;
      }
    }
  });

  const sprayTint =
    lightingMode === 'sunset'
      ? '#fff2db'
      : lightingMode === 'midnight'
        ? '#b8ddff'
        : '#eefaff';

  return (
    <group>
      {/* Ballistic Arcing Ocean Splash Droplets (Strictly One Side per Wave) */}
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, SPRAY_COUNT]}
        frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color={sprayTint}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Surging Gunwale Sea-Foam Mist Plumes */}
      <group ref={plumeGroupRef}>
        {[0, 1, 2].map((idx) => (
          <mesh key={idx} visible={false} renderOrder={2}>
            <planeGeometry args={[1.6, 1.4]} />
            <meshBasicMaterial
              map={foamPlumeTex}
              color={sprayTint}
              transparent
              opacity={0.35}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Swaying Brass Nautical Stern / Deck Lantern.
 */
function SwayingBrassLantern({
  position,
  intensity,
  color,
  brassMat,
}: {
  position: [number, number, number];
  intensity: number;
  color: string;
  brassMat: THREE.Material;
}) {
  const ref = useRef<THREE.Group>(null);
  const phase = useMemo(() => position[0] * 1.3 + position[2], [position]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (ref.current) {
      ref.current.rotation.z = Math.sin(t * 1.7 + phase) * 0.09;
      ref.current.rotation.x = Math.cos(t * 1.2 + phase) * 0.05;
    }
  });

  return (
    <group position={position}>
      <mesh material={brassMat}>
        <cylinderGeometry args={[0.025, 0.03, 0.35, 10]} />
      </mesh>
      <group ref={ref} position={[0, -0.15, 0]}>
        <mesh position={[0, -0.1, 0]} material={brassMat} castShadow>
          <coneGeometry args={[0.2, 0.22, 6]} />
        </mesh>
        <mesh position={[0, -0.32, 0]}>
          <cylinderGeometry args={[0.15, 0.11, 0.32, 6]} />
          <meshBasicMaterial color={[2.5, 1.65, 0.55]} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.5, 0]} material={brassMat}>
          <cylinderGeometry args={[0.11, 0.04, 0.09, 6]} />
        </mesh>
        <pointLight
          color={color}
          intensity={intensity}
          distance={15}
          decay={1.45}
          position={[0, -0.32, 0]}
          castShadow={false}
        />
      </group>
    </group>
  );
}

/**
 * Subtle Diagonal Sunbeams cutting across the ship rigging & salt-sprayed deck.
 */
function OceanSunShafts({lightingMode}: {lightingMode: LightingMode}) {
  const shaftTex = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const gH = ctx.createLinearGradient(0, 0, w, 0);
    gH.addColorStop(0, 'rgba(255,255,255,0)');
    gH.addColorStop(0.5, 'rgba(255,248,225,0.85)');
    gH.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gV = ctx.createLinearGradient(0, 0, 0, h);
    gV.addColorStop(0, 'rgba(255,255,255,0)');
    gV.addColorStop(0.18, 'rgba(255,255,255,0.9)');
    gV.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    gV.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const tint =
    lightingMode === 'midnight'
      ? '#9dc4ff'
      : lightingMode === 'sunset'
        ? '#ffd38a'
        : '#fff4d4';

  const opacity = lightingMode === 'midnight' ? 0.07 : 0.11;

  return (
    <group>
      {[
        {pos: [-1.4, 4.2, -2.5] as [number, number, number], rot: [0.05, 0.15, -0.48] as [number, number, number], size: [3.2, 11.5] as [number, number]},
        {pos: [1.1, 4.4, -5.8] as [number, number, number], rot: [0.08, -0.1, -0.45] as [number, number, number], size: [3.6, 12.0] as [number, number]},
      ].map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={s.size} />
          <meshBasicMaterial
            map={shaftTex}
            color={tint}
            transparent
            opacity={opacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Gritty, Cinematic 18th-Century Tall-Ship Warship Deck (Bout 3 — Captain Vane):
 * - Animated rolling 3D ocean swells with turquoise troughs & whitecap foam crests
 * - Salt-bleached weathered oak deck planks with wet spray clearcoat sheen & central hatch grating
 * - Sculpted bronze naval deck cannons on stepped oak carriages + cannonball stacks & coiled hemp ropes
 * - Raised quarterdeck with twin balustrades, glowing stern cabin windows & multi-spoke captain's helm wheel
 * - Towering iron-banded mainmast, crow's nest, crossed rope ratline shrouds & real-time wind-billowing sails
 */
export function PirateShipHighPoly({
  torchIntensity,
  torchColor,
  lightingMode,
  shipRollRef,
}: {
  torchIntensity: number;
  torchColor: string;
  lightingMode: LightingMode;
  shipRollRef: React.MutableRefObject<number>;
}) {
  const shipDeckRef = useRef<THREE.Group>(null);
  const wheelRef = useRef<THREE.Group>(null);
  const pennantRef = useRef<THREE.Mesh>(null);

  const deckMaps = useMemo(() => getShipDeckPlankMaps(), []);
  const canvasMaps = useMemo(() => getSailCanvasMaps(), []);
  const brassMaps = useMemo(() => getGildedMetalMaps(), []);
  const ironMaps = useMemo(() => getHammeredSteelMaps(), []);

  const deckPlankMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#b89f82',
        map: deckMaps.map,
        bumpMap: deckMaps.bumpMap,
        bumpScale: 0.045,
        roughnessMap: deckMaps.roughnessMap,
        roughness: 0.72,
        metalness: 0.04,
        clearcoat: 0.36,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.1,
      }),
    [deckMaps],
  );

  const hullOakMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4b321f',
        map: deckMaps.map,
        bumpMap: deckMaps.bumpMap,
        bumpScale: 0.04,
        roughness: 0.86,
      }),
    [deckMaps],
  );

  const darkTrimOakMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2e1d12',
        roughness: 0.78,
      }),
    [],
  );

  const sailCanvasMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#efe3cb',
        map: canvasMaps.map,
        bumpMap: canvasMaps.bumpMap,
        bumpScale: 0.032,
        roughnessMap: canvasMaps.roughnessMap,
        roughness: 0.9,
        side: THREE.DoubleSide,
      }),
    [canvasMaps],
  );

  const bronzeCannonMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#5f533e',
        map: ironMaps.map,
        bumpMap: ironMaps.bumpMap,
        bumpScale: 0.018,
        roughnessMap: ironMaps.roughnessMap,
        metalness: 0.88,
        roughness: 0.34,
        clearcoat: 0.25,
        envMapIntensity: 1.5,
      }),
    [ironMaps],
  );

  const agedBrassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#d4a13c',
        map: brassMaps.map,
        bumpMap: brassMaps.bumpMap,
        bumpScale: 0.015,
        metalness: 0.92,
        roughness: 0.28,
        clearcoat: 0.35,
        envMapIntensity: 1.65,
      }),
    [brassMaps],
  );

  const forgedIronMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#252b35',
        map: ironMaps.map,
        bumpMap: ironMaps.bumpMap,
        bumpScale: 0.02,
        metalness: 0.88,
        roughness: 0.38,
      }),
    [ironMaps],
  );

  const hempRopeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9e845c',
        roughness: 0.96,
      }),
    [],
  );

  // Sculpted High-Poly Nautical Geometries: Naval Cannon Barrel, Oak Cargo Cask, Coiled Rope
  const shipGeos = useMemo(() => {
    // 1. Authentic 18th-Century Tapered Naval Cannon Barrel with Reinforcing Rings & Cascabel Knob
    const cannonPts = [
      new THREE.Vector2(0.001, -0.78),
      new THREE.Vector2(0.068, -0.75), // cascabel pommel ball
      new THREE.Vector2(0.072, -0.68),
      new THREE.Vector2(0.042, -0.63),
      new THREE.Vector2(0.24, -0.6), // breech ring
      new THREE.Vector2(0.215, -0.52),
      new THREE.Vector2(0.205, -0.18),
      new THREE.Vector2(0.222, -0.14), // first reinforce ring
      new THREE.Vector2(0.188, -0.1),
      new THREE.Vector2(0.168, 0.26),
      new THREE.Vector2(0.182, 0.3), // chase astragal ring
      new THREE.Vector2(0.15, 0.34),
      new THREE.Vector2(0.142, 0.62),
      new THREE.Vector2(0.195, 0.72), // flared muzzle tulip swell
      new THREE.Vector2(0.175, 0.78),
      new THREE.Vector2(0.115, 0.78), // bore rim
      new THREE.Vector2(0.11, 0.66),
    ];
    const cannonBarrelGeo = new THREE.LatheGeometry(cannonPts, 28);
    cannonBarrelGeo.computeVertexNormals();

    // 2. Curved Oak Cargo Barrel
    const barrelPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.32, 0.01),
      new THREE.Vector2(0.4, 0.34),
      new THREE.Vector2(0.42, 0.54),
      new THREE.Vector2(0.4, 0.74),
      new THREE.Vector2(0.32, 1.04),
      new THREE.Vector2(0.01, 1.06),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 24);
    barrelGeo.computeVertexNormals();

    // 3. Spiraled Coiled Deck Hemp Rope
    const coilPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 70; i++) {
      const u = i / 70;
      const ang = u * Math.PI * 2 * 4.5;
      const rad = 0.08 + u * 0.26;
      coilPts.push(new THREE.Vector3(Math.cos(ang) * rad, 0.025, Math.sin(ang) * rad));
    }
    const coiledRopeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(coilPts),
      72,
      0.024,
      8,
      false,
    );

    return {cannonBarrelGeo, barrelGeo, coiledRopeGeo};
  }, []);

  // Synchronized Ship Roll & Pitch + Gently Turning Helm Wheel + Fluttering Pennant
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const {roll, pitch, heave} = getShipDeckMotion(t);
    shipRollRef.current = roll;

    if (shipDeckRef.current) {
      shipDeckRef.current.rotation.z = roll;
      shipDeckRef.current.rotation.x = pitch;
      shipDeckRef.current.position.y = heave;
    }
    if (wheelRef.current) {
      wheelRef.current.rotation.z = Math.sin(t * 0.85) * 0.24;
    }
    if (pennantRef.current) {
      pennantRef.current.rotation.y = Math.sin(t * 3.8) * 0.22;
    }
  });

  return (
    <group>
      {/* Animated Rolling 3D Ocean Waves with Whitecap Foam Crests */}
      <RollingOceanWaves lightingMode={lightingMode} />

      {/* Rocking 18th-Century Tall-Ship Warship Hull, Rigging & Sails */}
      <group ref={shipDeckRef}>
        {/* Salt-Bleached Weathered Oak Main Deck */}
        <mesh position={[0, -0.5, -2]} material={deckPlankMat} receiveShadow>
          <boxGeometry args={[9.6, 1.0, 22]} />
        </mesh>

        {/* Central Wooden Cargo Hatch Coaming & Crossed Lattice Grating */}
        <group position={[0, 0.02, -3.4]}>
          <mesh material={darkTrimOakMat} receiveShadow>
            <boxGeometry args={[2.35, 0.08, 2.35]} />
          </mesh>
          <mesh position={[0, 0.042, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.0, 2.0]} />
            <meshStandardMaterial color="#120c08" roughness={0.95} />
          </mesh>
          {[-0.78, -0.39, 0, 0.39, 0.78].map((offset) => (
            <React.Fragment key={offset}>
              <mesh position={[offset, 0.055, 0]} material={hullOakMat} receiveShadow>
                <boxGeometry args={[0.1, 0.04, 2.02]} />
              </mesh>
              <mesh position={[0, 0.055, offset]} material={hullOakMat} receiveShadow>
                <boxGeometry args={[2.02, 0.04, 0.1]} />
              </mesh>
            </React.Fragment>
          ))}
        </group>

        {/* ============================================================== */}
        {/* PORT & STARBOARD CURVED BULWARKS, GUNPORTS & BELAYING RAILS    */}
        {/* ============================================================== */}
        {([-1, 1] as const).map((side) => {
          const x = side * 4.75;
          return (
            <group key={side} position={[x, 0, -2]}>
              {/* Heavy Sloped Timber Hull Bulwark Wall */}
              <mesh
                position={[0, 0.72, 0]}
                rotation={[0, 0, side * -0.06]}
                material={hullOakMat}
                castShadow
                receiveShadow>
                <boxGeometry args={[0.46, 1.48, 22]} />
              </mesh>
              {/* Molded Dark Oak Cap Rail */}
              <mesh
                position={[side * 0.05, 1.5, 0]}
                material={darkTrimOakMat}
                castShadow>
                <boxGeometry args={[0.64, 0.16, 22.3]} />
              </mesh>
              {/* Interior Vertical Timber Ribs (Frames) & Iron Straps */}
              {[-7.2, -4.6, -2.0, 0.6, 3.2, 5.8].map((rz) => (
                <mesh
                  key={rz}
                  position={[-side * 0.24, 0.72, rz]}
                  material={darkTrimOakMat}
                  castShadow>
                  <boxGeometry args={[0.16, 1.42, 0.24]} />
                </mesh>
              ))}
              {/* Recessed Open Gunports with Hinged Wooden Shutters */}
              {[-1.2, 2.4].map((gz) => (
                <group key={gz} position={[-side * 0.24, 0.78, gz]}>
                  <mesh>
                    <boxGeometry args={[0.08, 0.68, 0.78]} />
                    <meshBasicMaterial color="#0b1520" />
                  </mesh>
                  <mesh position={[0, 0.36, 0]} material={forgedIronMat}>
                    <boxGeometry args={[0.12, 0.07, 0.86]} />
                  </mesh>
                </group>
              ))}
              {/* Belaying Pin Rail & Turned Wooden Pins */}
              <mesh position={[-side * 0.35, 1.08, -3.5]} material={darkTrimOakMat}>
                <boxGeometry args={[0.18, 0.08, 2.4]} />
              </mesh>
              {[-4.3, -3.9, -3.5, -3.1, -2.7].map((pz) => (
                <mesh
                  key={pz}
                  position={[-side * 0.35, 1.18, pz]}
                  material={hullOakMat}>
                  <cylinderGeometry args={[0.02, 0.025, 0.28, 8]} />
                </mesh>
              ))}
            </group>
          );
        })}

        {/* ============================================================== */}
        {/* SCULPTED BRONZE NAVAL CANNONS ON STEPPED OAK CARRIAGES         */}
        {/* ============================================================== */}
        {([-1, 1] as const).map((side) =>
          [-3.15, 0.45].map((cz) => (
            <group
              key={`${side}-${cz}`}
              position={[side * 3.45, 0.0, cz]}
              rotation={[0, side > 0 ? 0.08 : -0.08, 0]}>
              {/* Tapered Lathe Bronze Naval Cannon Barrel pointing outboard */}
              <mesh
                geometry={shipGeos.cannonBarrelGeo}
                material={bronzeCannonMat}
                position={[side * 0.1, 0.62, 0]}
                rotation={[0, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2]}
                castShadow
              />
              {/* Stepped Oak Naval Gun Carriage Cheeks */}
              {[-0.24, 0.24].map((offsetZ) => (
                <group key={offsetZ} position={[0, 0.28, offsetZ]}>
                  <mesh material={hullOakMat} castShadow>
                    <boxGeometry args={[1.05, 0.34, 0.1]} />
                  </mesh>
                  <mesh position={[-side * 0.14, 0.2, 0]} material={hullOakMat} castShadow>
                    <boxGeometry args={[0.68, 0.16, 0.1]} />
                  </mesh>
                </group>
              ))}
              {/* Four Wooden Naval Carriage Wheels (Trucks) */}
              {[-0.34, 0.34].map((wx) =>
                [-0.31, 0.31].map((wz) => (
                  <mesh
                    key={`${wx}-${wz}`}
                    position={[wx, 0.12, wz]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={darkTrimOakMat}
                    castShadow>
                    <cylinderGeometry args={[0.12, 0.12, 0.08, 14]} />
                  </mesh>
                )),
              )}
              {/* Heavy Hemp Breeching Rope Tackle */}
              <mesh
                position={[-side * 0.35, 0.56, 0]}
                rotation={[0, 0, side * 0.4]}
                material={hempRopeMat}>
                <torusGeometry args={[0.38, 0.032, 8, 20, Math.PI * 0.9]} />
              </mesh>
            </group>
          )),
        )}

        {/* Stacked Iron Cannonballs & Coiled Deck Ropes & Oak Cargo Casks */}
        {([-1, 1] as const).map((side) => (
          <group key={`props-${side}`}>
            {/* Pyramid of Iron Cannonballs */}
            <group position={[side * 3.7, 0.09, -4.8]}>
              {[
                [-0.1, 0, -0.1],
                [0.1, 0, -0.1],
                [-0.1, 0, 0.1],
                [0.1, 0, 0.1],
                [0, 0.15, 0],
              ].map(([bx, by, bz], idx) => (
                <mesh
                  key={idx}
                  position={[bx, by, bz]}
                  material={forgedIronMat}
                  castShadow>
                  <sphereGeometry args={[0.095, 14, 12]} />
                </mesh>
              ))}
            </group>
            {/* Coiled Hemp Rope Pile */}
            <mesh
              geometry={shipGeos.coiledRopeGeo}
              material={hempRopeMat}
              position={[side * 2.75, 0.01, -5.6]}
              castShadow
            />
            {/* Iron-Banded Oak Cargo Cask */}
            <group position={[side * 3.45, 0, -6.5]}>
              <mesh geometry={shipGeos.barrelGeo} material={hullOakMat} castShadow receiveShadow />
              {[0.24, 0.54, 0.84].map((by) => (
                <mesh
                  key={by}
                  position={[0, by, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={forgedIronMat}>
                  <torusGeometry args={[by === 0.54 ? 0.425 : 0.39, 0.018, 10, 22]} />
                </mesh>
              ))}
            </group>
          </group>
        ))}

        {/* ============================================================== */}
        {/* RAISED QUARTERDECK, STERN CABIN & MULTI-SPOKE CAPTAIN'S WHEEL  */}
        {/* ============================================================== */}
        <group position={[0, 0, -9.8]}>
          {/* Raised Quarterdeck Structure */}
          <mesh
            position={[0, 1.25, -0.8]}
            material={hullOakMat}
            castShadow
            receiveShadow>
            <boxGeometry args={[9.6, 2.5, 5.4]} />
          </mesh>
          {/* Quarterdeck Planked Top */}
          <mesh
            position={[0, 2.52, -0.8]}
            material={deckPlankMat}
            receiveShadow>
            <boxGeometry args={[9.6, 0.12, 5.4]} />
          </mesh>

          {/* Ornate Quarterdeck Balustrade Rail with Turned Wooden Spindles */}
          <mesh position={[0, 3.35, 1.75]} material={darkTrimOakMat} castShadow>
            <boxGeometry args={[9.3, 0.14, 0.2]} />
          </mesh>
          {[-4.2, -3.5, -2.8, -2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1, 2.8, 3.5, 4.2].map(
            (bx) => (
              <mesh
                key={bx}
                position={[bx, 2.95, 1.75]}
                material={hullOakMat}
                castShadow>
                <cylinderGeometry args={[0.045, 0.055, 0.78, 10]} />
              </mesh>
            ),
          )}

          {/* Flanking Quarterdeck Companionway Stairs */}
          {([-1, 1] as const).map((side) => (
            <group key={side} position={[side * 3.65, 0, 2.2]}>
              {[0, 1, 2, 3, 4, 5].map((step) => (
                <mesh
                  key={step}
                  position={[0, 0.2 + step * 0.4, 0.9 - step * 0.24]}
                  material={hullOakMat}
                  castShadow>
                  <boxGeometry args={[1.25, 0.1, 0.34]} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Multi-Pane Warm Glowing Captain's Stern Cabin Windows & Doors */}
          {[-2.1, 0, 2.1].map((wx) => (
            <group key={wx} position={[wx, 1.4, 1.94]}>
              <mesh material={darkTrimOakMat}>
                <boxGeometry args={[1.38, 1.24, 0.14]} />
              </mesh>
              <mesh position={[0, 0, 0.08]}>
                <planeGeometry args={[1.14, 1.0]} />
                <meshBasicMaterial
                  color={[2.2, 1.45, 0.45]}
                  toneMapped={false}
                />
              </mesh>
              {/* Brass Window Mullions */}
              <mesh position={[0, 0, 0.095]} material={agedBrassMat}>
                <boxGeometry args={[0.045, 1.02, 0.03]} />
              </mesh>
              <mesh position={[0, 0, 0.095]} material={agedBrassMat}>
                <boxGeometry args={[1.16, 0.045, 0.03]} />
              </mesh>
            </group>
          ))}

          {/* Sculpted Multi-Spoke Wooden Captain's Helm Wheel & Brass Binnacle */}
          <group position={[0, 2.58, 0.85]}>
            {/* Helm Pedestal & Compass Binnacle */}
            <mesh position={[0, 0.55, 0.28]} material={darkTrimOakMat} castShadow>
              <boxGeometry args={[0.38, 1.1, 0.38]} />
            </mesh>
            <mesh position={[0, 1.15, 0.28]} material={agedBrassMat}>
              <sphereGeometry args={[0.17, 16, 14]} />
            </mesh>
            {/* Rotating Multi-Spoke Ship Wheel */}
            <group ref={wheelRef} position={[0, 1.05, 0.02]}>
              <mesh material={hullOakMat} castShadow>
                <torusGeometry args={[0.72, 0.06, 12, 28]} />
              </mesh>
              <mesh material={agedBrassMat}>
                <torusGeometry args={[0.66, 0.02, 10, 28]} />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={agedBrassMat}>
                <cylinderGeometry args={[0.14, 0.14, 0.18, 16]} />
              </mesh>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((s) => (
                <mesh
                  key={s}
                  rotation={[0, 0, (s * Math.PI) / 4]}
                  material={hullOakMat}
                  castShadow>
                  <cylinderGeometry args={[0.026, 0.032, 1.82, 8]} />
                </mesh>
              ))}
            </group>
          </group>

          {/* Elevated Poop-Deck Stern Gallery Wall & Fluttering Crimson Nautical Pennant */}
          <mesh position={[0, 3.6, -3.4]} material={darkTrimOakMat} castShadow>
            <boxGeometry args={[9.4, 2.2, 0.4]} />
          </mesh>
          <mesh position={[0, 5.4, -3.3]} material={hullOakMat}>
            <cylinderGeometry args={[0.04, 0.06, 3.4, 10]} />
          </mesh>
          <mesh
            ref={pennantRef}
            position={[0.75, 6.45, -3.3]}
            castShadow>
            <planeGeometry args={[1.5, 0.58]} />
            <meshStandardMaterial
              color="#7f1d1d"
              roughness={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>

        {/* ============================================================== */}
        {/* TOWERING RIGGED MAINMAST, CROW'S NEST, RATLINES & BILLOW SAILS */}
        {/* ============================================================== */}
        <group position={[0, 0, -5.8]}>
          {/* Iron-Hooped Tapered Timber Mainmast */}
          <mesh position={[0, 6.4, 0]} material={hullOakMat} castShadow>
            <cylinderGeometry args={[0.26, 0.44, 13.0, 18]} />
          </mesh>
          {[1.4, 2.8, 4.2, 5.6, 7.6].map((hy) => (
            <mesh
              key={hy}
              position={[0, hy, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={forgedIronMat}>
              <torusGeometry args={[0.42 - hy * 0.015, 0.025, 8, 22]} />
            </mesh>
          ))}

          {/* Wooden Fighting Top / Crow's Nest Platform */}
          <mesh position={[0, 8.6, 0]} material={darkTrimOakMat} castShadow>
            <cylinderGeometry args={[1.25, 0.85, 0.24, 16]} />
          </mesh>
          <mesh position={[0, 9.0, 0]} material={darkTrimOakMat}>
            <cylinderGeometry args={[1.28, 1.28, 0.55, 16, 1, true]} />
          </mesh>

          {/* Lower Main Yardarm + Real-Time Wind-Billowing Main Course Sail */}
          <mesh
            position={[0, 6.65, 0.42]}
            rotation={[0, 0, Math.PI / 2]}
            material={darkTrimOakMat}
            castShadow>
            <cylinderGeometry args={[0.13, 0.18, 12.2, 12]} />
          </mesh>
          <BillowingCanvasSail
            position={[0, 5.15, 0.48]}
            width={10.2}
            height={2.95}
            canvasMat={sailCanvasMat}
            phaseOffset={0}
          />

          {/* Upper Topsail Yardarm + Wind-Billowing Topsail */}
          <mesh
            position={[0, 10.6, 0.35]}
            rotation={[0, 0, Math.PI / 2]}
            material={darkTrimOakMat}
            castShadow>
            <cylinderGeometry args={[0.1, 0.14, 9.2, 10]} />
          </mesh>
          <BillowingCanvasSail
            position={[0, 9.3, 0.4]}
            width={7.6}
            height={2.5}
            canvasMat={sailCanvasMat}
            phaseOffset={1.3}
          />

          {/* Diagonal Shroud Cables & Horizontal Ratline Rope Ladders */}
          {([-1, 1] as const).map((side) => (
            <group key={side}>
              {[-0.45, 0, 0.45].map((rz) => (
                <mesh
                  key={rz}
                  position={[side * 2.55, 4.4, rz]}
                  rotation={[0, 0, side * 0.42]}
                  material={hempRopeMat}>
                  <cylinderGeometry args={[0.026, 0.026, 9.8, 6]} />
                </mesh>
              ))}
              {/* Horizontal Ratline Rope Ladder Rungs */}
              {[1.8, 2.5, 3.2, 3.9, 4.6, 5.3, 6.0, 6.7].map((ry) => {
                const xAtY = side * (4.35 - (ry / 8.8) * 3.4);
                return (
                  <mesh
                    key={ry}
                    position={[xAtY, ry, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={hempRopeMat}>
                    <cylinderGeometry args={[0.015, 0.015, 1.05, 6]} />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>

        {/* Swaying Ornate Brass Nautical Deck & Stern Lanterns */}
        <SwayingBrassLantern
          position={[-4.05, 3.7, -7.85]}
          intensity={torchIntensity * 1.1}
          color={torchColor}
          brassMat={agedBrassMat}
        />
        <SwayingBrassLantern
          position={[4.05, 3.7, -7.85]}
          intensity={torchIntensity * 1.1}
          color={torchColor}
          brassMat={agedBrassMat}
        />
        <SwayingBrassLantern
          position={[-4.35, 2.2, -1.6]}
          intensity={torchIntensity * 0.85}
          color={torchColor}
          brassMat={agedBrassMat}
        />
        <SwayingBrassLantern
          position={[4.35, 2.2, -1.6]}
          intensity={torchIntensity * 0.85}
          color={torchColor}
          brassMat={agedBrassMat}
        />

        {/* Wind-Whipped Sea Spray Skimming over the Gunwales */}
        <SeaSprayMotes lightingMode={lightingMode} />

        {/* Subtle Sunbeams Slicing Across the Rigging & Deck */}
        <OceanSunShafts lightingMode={lightingMode} />
      </group>
    </group>
  );
}
