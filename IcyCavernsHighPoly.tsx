// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getGlacialIceFloorMaps,
  getHammeredSteelMaps,
  getVolcanicBasaltMaps,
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

const _flakePos = new THREE.Vector3();
const _flakeQuat = new THREE.Quaternion();
const _flakeScale = new THREE.Vector3();
const _flakeMat = new THREE.Matrix4();

const SNOW_COUNT = 165;

/**
 * Animated Rippling Emerald-Cyan-Violet Aurora Borealis Curtain visible
 * through the open polar skylight of the Glacial Cathedral Cavern.
 */
function AuroraBorealisCurtain({
  position,
  rotationY,
  width,
  height,
  phaseOffset,
  lightingMode,
}: {
  position: [number, number, number];
  rotationY: number;
  width: number;
  height: number;
  phaseOffset: number;
  lightingMode: LightingMode;
}) {
  const {geo, baseX, baseY} = useMemo(() => {
    const g = new THREE.PlaneGeometry(width, height, 28, 6);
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

  const auroraTex = useMemo(() => {
    const w = 256;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);

    // Vertical aurora spectral gradient: bright emerald base -> cyan mid -> soft violet crown
    const vGrad = ctx.createLinearGradient(0, h, 0, 0);
    vGrad.addColorStop(0.0, 'rgba(34, 211, 238, 0)');
    vGrad.addColorStop(0.18, 'rgba(52, 211, 153, 0.92)');
    vGrad.addColorStop(0.45, 'rgba(45, 212, 191, 0.65)');
    vGrad.addColorStop(0.75, 'rgba(139, 92, 246, 0.42)');
    vGrad.addColorStop(1.0, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);

    // Vertical shimmering curtain rays
    for (let x = 0; x < w; x += 6) {
      const a = 0.08 + Math.abs(Math.sin(x * 0.14)) * 0.25;
      ctx.fillStyle = `rgba(220, 255, 248, ${a})`;
      ctx.fillRect(x, 0, 3, h);
    }

    // Soft horizontal edge fade
    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0.0, 'rgba(255,255,255,0)');
    hGrad.addColorStop(0.18, 'rgba(255,255,255,1)');
    hGrad.addColorStop(0.82, 'rgba(255,255,255,1)');
    hGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phaseOffset;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = baseX[i];
      const y = baseY[i];
      arr[i * 3 + 2] =
        Math.sin(x * 0.26 + t * 0.72) * 1.45 +
        Math.cos(x * 0.55 - t * 0.48 + y * 0.2) * 0.65;
    }
    pos.needsUpdate = true;
  });

  const opacity =
    lightingMode === 'noon' ? 0.45 : lightingMode === 'sunset' ? 0.58 : 0.78;

  return (
    <mesh
      geometry={geo}
      position={position}
      rotation={[0.22, rotationY, 0]}
      renderOrder={1}>
      <meshBasicMaterial
        map={auroraTex}
        transparent
        opacity={opacity}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        fog={false}
      />
    </mesh>
  );
}

/**
 * Forged-Iron Nordic Fire Brazier burning warm amber flames & embers
 * for dramatic warm-vs-cool cinema contrast against the glacier cavern.
 */
function NordicFireBrazier({
  position,
  intensity,
  ironMat,
}: {
  position: [number, number, number];
  intensity: number;
  ironMat: THREE.Material;
}) {
  const flameRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const phase = useMemo(
    () => position[0] * 1.6 + position[2] * 2.1,
    [position],
  );

  const bowlGeo = useMemo(() => {
    const g = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0.0),
        new THREE.Vector2(0.18, 0.04),
        new THREE.Vector2(0.36, 0.2),
        new THREE.Vector2(0.45, 0.42),
        new THREE.Vector2(0.42, 0.46),
        new THREE.Vector2(0.32, 0.26),
        new THREE.Vector2(0.01, 0.14),
      ],
      18,
    );
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const flicker =
      1 + Math.sin(t * 12 + phase) * 0.14 + Math.sin(t * 21 + phase) * 0.07;
    if (lightRef.current) {
      lightRef.current.intensity = intensity * flicker;
    }
    if (flameRef.current) {
      flameRef.current.scale.set(
        0.92 + Math.sin(t * 15 + phase) * 0.12,
        0.9 + Math.sin(t * 19 + phase) * 0.22,
        0.92 + Math.cos(t * 14 + phase) * 0.12,
      );
      flameRef.current.rotation.y = t * 1.8 + phase;
    }
  });

  return (
    <group position={position}>
      {/* Carved Frost-Rim Basalt Pedestal & Tripod Iron Legs */}
      <mesh position={[0, 0.16, 0]} material={ironMat} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.48, 0.32, 8]} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i * Math.PI * 2) / 3;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.26, 0.68, Math.sin(a) * 0.26]}
            rotation={[Math.sin(a) * -0.18, 0, Math.cos(a) * 0.18]}
            material={ironMat}
            castShadow>
            <cylinderGeometry args={[0.045, 0.06, 0.92, 8]} />
          </mesh>
        );
      })}
      {/* Forged Iron Fire Basin & Banded Rim */}
      <mesh
        geometry={bowlGeo}
        material={ironMat}
        position={[0, 0.96, 0]}
        castShadow
      />
      <mesh
        position={[0, 1.38, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={ironMat}>
        <torusGeometry args={[0.45, 0.032, 8, 20]} />
      </mesh>
      {/* Glowing Charcoal Ember Bed */}
      <mesh position={[0, 1.32, 0]}>
        <sphereGeometry args={[0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshBasicMaterial color={[2.2, 0.65, 0.1]} toneMapped={false} />
      </mesh>
      {/* Layered Flickering Amber Fire Tongues */}
      <group ref={flameRef} position={[0, 1.48, 0]}>
        <mesh>
          <coneGeometry args={[0.24, 0.62, 7]} />
          <meshBasicMaterial color={[2.8, 1.35, 0.22]} toneMapped={false} />
        </mesh>
        <mesh position={[0.06, 0.08, -0.04]} rotation={[0.1, 0, -0.18]}>
          <coneGeometry args={[0.14, 0.45, 6]} />
          <meshBasicMaterial color={[3.0, 2.25, 0.72]} toneMapped={false} />
        </mesh>
      </group>
      <pointLight
        ref={lightRef}
        color="#ff9938"
        intensity={intensity}
        distance={16}
        decay={1.45}
        position={[0, 1.78, 0]}
        castShadow={false}
      />
    </group>
  );
}

/**
 * Drifting Crystalline Snow Flurries + Shimmering Ground Frost Haze +
 * Cool Volumetric Polar Skylight Shafts.
 */
function SnowAndFrostHaze({lightingMode}: {lightingMode: LightingMode}) {
  const snowRef = useRef<THREE.InstancedMesh>(null);
  const hazeRef = useRef<THREE.Group>(null);

  const flakes = useMemo(() => {
    const rng = mulberry32(8124);
    return Array.from({length: SNOW_COUNT}, () => ({
      x: (rng() - 0.5) * 12,
      y: 0.2 + rng() * 7.2,
      z: -10.5 + rng() * 12.5,
      speed: 0.55 + rng() * 0.9,
      sway: 0.4 + rng() * 0.8,
      phase: rng() * Math.PI * 2,
      scale: 0.014 + rng() * 0.022,
    }));
  }, []);

  const mistTex = useMemo(() => {
    const s = 256;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, 'rgba(205, 240, 255, 0.58)');
    g.addColorStop(0.5, 'rgba(148, 215, 248, 0.24)');
    g.addColorStop(1, 'rgba(148, 215, 248, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const shaftTex = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const gH = ctx.createLinearGradient(0, 0, w, 0);
    gH.addColorStop(0, 'rgba(255,255,255,0)');
    gH.addColorStop(0.5, 'rgba(210,248,255,0.88)');
    gH.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-in';
    const gV = ctx.createLinearGradient(0, 0, 0, h);
    gV.addColorStop(0, 'rgba(255,255,255,0)');
    gV.addColorStop(0.16, 'rgba(255,255,255,0.92)');
    gV.addColorStop(0.75, 'rgba(255,255,255,0.38)');
    gV.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, w, h);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useLayoutEffect(() => {
    const mesh = snowRef.current;
    if (!mesh) return;
    flakes.forEach((f, i) => {
      _flakePos.set(f.x, f.y, f.z);
      _flakeScale.setScalar(f.scale);
      _flakeMat.compose(_flakePos, _flakeQuat, _flakeScale);
      mesh.setMatrixAt(i, _flakeMat);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [flakes]);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    const mesh = snowRef.current;
    if (mesh) {
      for (let i = 0; i < SNOW_COUNT; i++) {
        const f = flakes[i];
        f.y -= f.speed * dt;
        if (f.y < 0.08) f.y = 7.2;
        _flakePos.set(
          f.x + Math.sin(t * f.sway + f.phase) * 0.55,
          f.y,
          f.z + Math.cos(t * f.sway * 0.7 + f.phase) * 0.35,
        );
        _flakeScale.setScalar(f.scale);
        _flakeMat.compose(_flakePos, _flakeQuat, _flakeScale);
        mesh.setMatrixAt(i, _flakeMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const hGroup = hazeRef.current;
    if (hGroup) {
      for (let i = 0; i < hGroup.children.length; i++) {
        const m = hGroup.children[i] as THREE.Mesh;
        m.rotation.z = t * (i % 2 === 0 ? 0.08 : -0.07) + i;
      }
    }
  });

  const shaftOpacity = lightingMode === 'noon' ? 0.1 : 0.14;

  return (
    <group>
      {/* Cool Volumetric Polar Skylight Shafts */}
      {[
        {pos: [-0.8, 4.4, -2.6] as [number, number, number], rot: [0.08, 0.1, -0.34] as [number, number, number], size: [3.2, 11.2] as [number, number], col: '#80f0e0'},
        {pos: [1.1, 4.5, -5.8] as [number, number, number], rot: [0.1, -0.14, 0.28] as [number, number, number], size: [3.6, 11.8] as [number, number], col: '#93d5ff'},
      ].map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={s.size} />
          <meshBasicMaterial
            map={shaftTex}
            color={s.col}
            transparent
            opacity={shaftOpacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Shimmering Low-Lying Ground Frost Haze hugging the Cracked Ice */}
      <group ref={hazeRef}>
        {[
          [-1.8, 0.16, -2.0, 5.8],
          [1.9, 0.18, -4.4, 6.4],
          [0.0, 0.14, -7.2, 7.6],
          [-0.6, 0.15, -0.6, 5.0],
        ].map(([x, y, z, sz], idx) => (
          <mesh
            key={idx}
            position={[x, y, z]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={1}>
            <planeGeometry args={[sz, sz]} />
            <meshBasicMaterial
              map={mistTex}
              color={lightingMode === 'sunset' ? '#dbeafe' : '#bae6fd'}
              transparent
              opacity={0.28}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>

      {/* Drifting Crystalline Snow Flurries */}
      <instancedMesh
        ref={snowRef}
        args={[undefined, undefined, SNOW_COUNT]}
        frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#f0f9ff"
          transparent
          opacity={0.82}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * High-Poly Glacial Cathedral Cavern (Bout 5 — Warden Kael):
 * - Clearcoat cracked sapphire glacier floor + frost-rimmed Nordic stone causeway slabs
 * - Jagged dark volcanic basalt cavern ribs & walls interlaced with translucent glacier columns
 * - Bioluminescent cyan frost-crystal clusters & instanced hanging ceiling icicles
 * - Open polar ice-chasm skylight revealing animated emerald-violet Aurora Borealis curtains
 * - Forged-iron Nordic fire braziers (warm-vs-cool cinema contrast), snow flurries & frost haze
 */
export function IcyCavernsHighPoly({
  torchIntensity,
  lightingMode,
}: {
  torchIntensity: number;
  lightingMode: LightingMode;
}) {
  const iceFloorMaps = useMemo(() => getGlacialIceFloorMaps(), []);
  const basaltMaps = useMemo(() => getVolcanicBasaltMaps(), []);
  const ironMaps = useMemo(() => getHammeredSteelMaps(), []);
  const icicleMeshRef = useRef<THREE.InstancedMesh>(null);

  const iceFloorMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#a8d8f0',
        map: iceFloorMaps.map,
        bumpMap: iceFloorMaps.bumpMap,
        bumpScale: 0.045,
        roughnessMap: iceFloorMaps.roughnessMap,
        roughness: 0.34,
        metalness: 0.12,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.75,
      }),
    [iceFloorMaps],
  );

  const basaltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#50647a',
        map: basaltMaps.map,
        bumpMap: basaltMaps.bumpMap,
        bumpScale: 0.075,
        roughnessMap: basaltMaps.roughnessMap,
        roughness: 0.92,
        metalness: 0.06,
      }),
    [basaltMaps],
  );

  const glacierColumnMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#9adbf7',
        emissive: '#0369a1',
        emissiveIntensity: 0.24,
        roughness: 0.14,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0.88,
        envMapIntensity: 1.85,
      }),
    [],
  );

  const glowingCrystalMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#7dd3fc',
        emissive: '#0ea5e9',
        emissiveIntensity: 1.15,
        roughness: 0.12,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      }),
    [],
  );

  const snowBankMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#dceef8',
        roughness: 0.92,
        metalness: 0.02,
      }),
    [],
  );

  const forgedIronMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#2d3540',
        map: ironMaps.map,
        bumpMap: ironMaps.bumpMap,
        bumpScale: 0.02,
        metalness: 0.88,
        roughness: 0.36,
      }),
    [ironMaps],
  );

  // Sculpted Cavern Basalt Arch Rib & Clustered Icicle Transforms
  const {archRibGeo, icicleGeo, icicles} = useMemo(() => {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.4, 0, 0),
      new THREE.Vector3(-5.8, 3.6, 0),
      new THREE.Vector3(-3.8, 6.8, 0),
      new THREE.Vector3(-2.1, 7.6, 0),
    ]);
    const rib = new THREE.TubeGeometry(ribCurve, 20, 0.72, 7, false);

    const icicle = new THREE.ConeGeometry(0.18, 1.5, 6);
    icicle.rotateX(Math.PI);

    const rng = mulberry32(6019);
    const list: {pos: THREE.Vector3; scale: THREE.Vector3; rotY: number}[] = [];
    // Rim the skylight edges and cavern ceiling with natural icicle clusters
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (2.2 + rng() * 3.8);
      const z = -11.5 + rng() * 13.5;
      const y = 6.2 + rng() * 1.4 - (Math.abs(x) - 2.2) * 0.28;
      list.push({
        pos: new THREE.Vector3(x, y, z),
        scale: new THREE.Vector3(
          0.6 + rng() * 1.2,
          0.55 + rng() * 1.55,
          0.6 + rng() * 1.2,
        ),
        rotY: rng() * Math.PI * 2,
      });
    }
    return {archRibGeo: rib, icicleGeo: icicle, icicles: list};
  }, []);

  useLayoutEffect(() => {
    const mesh = icicleMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    icicles.forEach((ic, idx) => {
      dummy.position.copy(ic.pos);
      dummy.rotation.set(0, ic.rotY, 0);
      dummy.scale.copy(ic.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [icicles]);

  const crystalClusters = useMemo(
    () => [
      {pos: [-4.6, 0, -3.2] as [number, number, number], s: 1.05, rotY: 0.4},
      {pos: [4.7, 0, -3.5] as [number, number, number], s: 1.12, rotY: -0.5},
      {pos: [-4.3, 0, -7.2] as [number, number, number], s: 1.22, rotY: 0.9},
      {pos: [4.4, 0, -7.5] as [number, number, number], s: 1.18, rotY: -0.8},
      {pos: [-2.6, 0, -10.4] as [number, number, number], s: 1.35, rotY: 0.2},
      {pos: [2.7, 0, -10.2] as [number, number, number], s: 1.4, rotY: -0.3},
    ],
    [],
  );

  return (
    <group>
      {/* Clearcoat Cracked Sapphire Frozen Lake / Glacier Floor */}
      <mesh
        position={[0, 0.002, -3]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={iceFloorMat}
        receiveShadow>
        <planeGeometry args={[34, 34]} />
      </mesh>

      {/* Luminous Sub-Surface Glacial Fissure Veins under the Ice */}
      {[
        {pos: [0.1, 0.008, -2.6] as [number, number, number], rot: 0.18, size: [0.22, 11.5] as [number, number]},
        {pos: [-1.4, 0.008, -4.5] as [number, number, number], rot: -0.52, size: [0.16, 7.2] as [number, number]},
        {pos: [1.5, 0.008, -6.0] as [number, number, number], rot: 0.68, size: [0.14, 6.4] as [number, number]},
      ].map((f, i) => (
        <mesh
          key={i}
          position={f.pos}
          rotation={[-Math.PI / 2, 0, f.rot]}>
          <planeGeometry args={f.size} />
          <meshBasicMaterial
            color="#7dd3fc"
            transparent
            opacity={0.45}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Carved Frost-Dusted Nordic Causeway Border Stones & Flanking Snowdrifts */}
      {[-1.95, 1.95].map((x) => (
        <group key={x}>
          {[-7.2, -4.8, -2.4, 0.0, 2.4].map((z) => (
            <mesh
              key={z}
              position={[x, 0.045, z]}
              material={basaltMat}
              castShadow
              receiveShadow>
              <boxGeometry args={[0.42, 0.09, 2.05]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Sculpted Packed Snowdrifts along the Cavern Base */}
      {[
        [-4.2, -0.35, -1.6, 2.4, 0.8, 3.2],
        [4.3, -0.35, -2.2, 2.5, 0.85, 3.4],
        [-4.5, -0.3, -6.2, 2.6, 0.95, 3.8],
        [4.5, -0.3, -6.5, 2.6, 0.95, 3.8],
      ].map(([x, y, z, sx, sy, sz], i) => (
        <mesh
          key={i}
          position={[x, y, z]}
          scale={[sx, sy, sz]}
          material={snowBankMat}
          receiveShadow>
          <sphereGeometry args={[1, 16, 12]} />
        </mesh>
      ))}

      {/* ================================================================ */}
      {/* BASALT-AND-GLACIER RIBBED CATHEDRAL CAVERN + POLAR SKYLIGHT      */}
      {/* ================================================================ */}
      {[-9.6, -5.8, -2.0, 1.8].map((z) => (
        <group key={z} position={[0, 0, z]}>
          {/* Left & Right Curved Volcanic Basalt Cathedral Ribs framing Open Skylight */}
          <mesh geometry={archRibGeo} material={basaltMat} castShadow receiveShadow />
          <mesh
            geometry={archRibGeo}
            material={basaltMat}
            scale={[-1, 1, 1]}
            castShadow
            receiveShadow
          />
          {/* Translucent Clearcoat Glacier Ice Columns hugging the Basalt Ribs */}
          {[-5.35, 5.35].map((cx) => (
            <mesh
              key={cx}
              position={[cx, 3.3, 0.45]}
              rotation={[0, cx * 0.4, cx > 0 ? -0.12 : 0.12]}
              material={glacierColumnMat}
              castShadow>
              <cylinderGeometry args={[0.55, 0.92, 6.8, 7]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Rugged Flanking Volcanic Basalt Cavern Walls & Rear Glacial Chasm Arch */}
      {[-7.2, 7.2].map((x) => (
        <mesh
          key={x}
          position={[x, 3.8, -4.5]}
          material={basaltMat}
          receiveShadow>
          <boxGeometry args={[2.8, 8.8, 22]} />
        </mesh>
      ))}
      {/* Rear Carved Nordic Monolith & Glacial Archway Wall */}
      <group position={[0, 0, -12.6]}>
        <mesh position={[-5.4, 4.4, 0]} material={basaltMat} castShadow receiveShadow>
          <boxGeometry args={[6.4, 9.2, 2.8]} />
        </mesh>
        <mesh position={[5.4, 4.4, 0]} material={basaltMat} castShadow receiveShadow>
          <boxGeometry args={[6.4, 9.2, 2.8]} />
        </mesh>
        <mesh position={[0, 7.8, 0]} material={basaltMat} castShadow>
          <boxGeometry args={[6.2, 2.8, 2.8]} />
        </mesh>
        {/* Towering Glowing Glacier Wall beyond the Rear Arch */}
        <mesh position={[0, 3.6, -2.6]} material={glacierColumnMat}>
          <boxGeometry args={[7.4, 7.8, 1.2]} />
        </mesh>
        <pointLight
          color="#38bdf8"
          intensity={lightingMode === 'midnight' ? 28 : 20}
          distance={20}
          decay={1.5}
          position={[0, 3.8, -0.4]}
        />
      </group>

      {/* Bioluminescent Cyan Frost-Crystal Spire Clusters */}
      {crystalClusters.map((cl, idx) => (
        <group
          key={idx}
          position={cl.pos}
          rotation={[0, cl.rotY, 0]}
          scale={cl.s}>
          <mesh
            position={[0, 1.9, 0]}
            rotation={[0.08, 0.2, 0.12]}
            material={glowingCrystalMat}
            castShadow>
            <coneGeometry args={[0.56, 3.8, 6]} />
          </mesh>
          <mesh
            position={[0.55, 1.15, 0.32]}
            rotation={[-0.14, 0.6, -0.26]}
            material={glacierColumnMat}
            castShadow>
            <coneGeometry args={[0.38, 2.4, 6]} />
          </mesh>
          <mesh
            position={[-0.45, 0.95, 0.4]}
            rotation={[0.2, -0.4, 0.3]}
            material={glowingCrystalMat}
            castShadow>
            <coneGeometry args={[0.32, 1.95, 6]} />
          </mesh>
        </group>
      ))}

      {/* Instanced Hanging Ceiling Icicles lining the Polar Skylight Chasm */}
      <instancedMesh
        ref={icicleMeshRef}
        args={[icicleGeo, undefined, icicles.length]}
        frustumCulled={false}
        castShadow>
        <meshPhysicalMaterial
          color="#cfefff"
          roughness={0.14}
          metalness={0.12}
          clearcoat={1.0}
          clearcoatRoughness={0.05}
        />
      </instancedMesh>

      {/* ================================================================ */}
      {/* ANIMATED AURORA BOREALIS VISIBLE THROUGH THE OPEN POLAR SKYLIGHT */}
      {/* ================================================================ */}
      <AuroraBorealisCurtain
        position={[-1.4, 10.6, -11.5]}
        rotationY={0.18}
        width={18}
        height={5.2}
        phaseOffset={0}
        lightingMode={lightingMode}
      />
      <AuroraBorealisCurtain
        position={[1.8, 11.4, -14.8]}
        rotationY={-0.22}
        width={21}
        height={5.6}
        phaseOffset={2.2}
        lightingMode={lightingMode}
      />

      {/* Warm Forged-Iron Nordic Fire Braziers (Warm-vs-Cool Cinema Contrast) */}
      <NordicFireBrazier
        position={[-3.35, 0, -4.4]}
        intensity={torchIntensity * 1.15}
        ironMat={forgedIronMat}
      />
      <NordicFireBrazier
        position={[3.35, 0, -4.4]}
        intensity={torchIntensity * 1.15}
        ironMat={forgedIronMat}
      />
      <NordicFireBrazier
        position={[-3.15, 0, -8.8]}
        intensity={torchIntensity * 0.95}
        ironMat={forgedIronMat}
      />
      <NordicFireBrazier
        position={[3.15, 0, -8.8]}
        intensity={torchIntensity * 0.95}
        ironMat={forgedIronMat}
      />

      {/* Snow Flurries, Ground Frost Haze & Volumetric Polar Skylight Shafts */}
      <SnowAndFrostHaze lightingMode={lightingMode} />
    </group>
  );
}
