// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getHalfTimberWallMaps,
  getHammeredSteelMaps,
  getWeatheredCourtyardWallMaps,
  getWetAlleyCobbleMaps,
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

const _rainPos = new THREE.Vector3();
const _rainScale = new THREE.Vector3();
const _rainQuat = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0.06, 0, -0.09),
);
const _rainMat = new THREE.Matrix4();

const RAIN_COUNT = 150;

/**
 * Wrought-iron curved scroll wall bracket & swaying amber street lantern.
 */
function HangingAlleyLantern({
  position,
  side,
  intensity,
  color,
  ironMat,
}: {
  position: [number, number, number];
  side: -1 | 1;
  intensity: number;
  color: string;
  ironMat: THREE.Material;
}) {
  const swingRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const phase = useMemo(
    () => position[0] * 1.4 + position[2] * 2.1,
    [position],
  );

  const bracketGeo = useMemo(() => {
    const dir = -side; // points inward into the alley
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.25, 0),
      new THREE.Vector3(dir * 0.22, 0.14, 0),
      new THREE.Vector3(dir * 0.56, 0.22, 0),
      new THREE.Vector3(dir * 0.72, 0.08, 0),
    ]);
    return new THREE.TubeGeometry(curve, 20, 0.024, 10, false);
  }, [side]);

  const lanternCapGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.13, 0.1),
      new THREE.Vector2(0.05, 0.19),
      new THREE.Vector2(0.0, 0.23),
    ];
    const g = new THREE.LatheGeometry(pts, 6);
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (swingRef.current) {
      swingRef.current.rotation.z = Math.sin(t * 1.35 + phase) * 0.055;
      swingRef.current.rotation.x = Math.cos(t * 1.05 + phase) * 0.03;
    }
    if (lightRef.current) {
      const flicker =
        1 + Math.sin(t * 11 + phase) * 0.11 + Math.sin(t * 19 + phase) * 0.06;
      lightRef.current.intensity = intensity * flicker;
    }
  });

  const dir = -side;
  return (
    <group position={position}>
      {/* Wrought-iron wall mount plate & curved scroll arm */}
      <mesh material={ironMat} castShadow>
        <boxGeometry args={[0.08, 0.52, 0.14]} />
      </mesh>
      <mesh geometry={bracketGeo} material={ironMat} castShadow />

      {/* Gently swaying hexagonal iron-and-amber-glass lantern */}
      <group ref={swingRef} position={[dir * 0.72, 0.06, 0]}>
        <mesh position={[0, -0.1, 0]} material={ironMat}>
          <cylinderGeometry args={[0.014, 0.014, 0.2, 8]} />
        </mesh>
        <mesh
          geometry={lanternCapGeo}
          material={ironMat}
          position={[0, -0.26, 0]}
          castShadow
        />
        {/* Glowing warm amber lantern glass */}
        <mesh position={[0, -0.4, 0]}>
          <cylinderGeometry args={[0.13, 0.095, 0.28, 6]} />
          <meshBasicMaterial color={[2.4, 1.55, 0.55]} toneMapped={false} />
        </mesh>
        <mesh position={[0, -0.56, 0]} material={ironMat}>
          <cylinderGeometry args={[0.1, 0.04, 0.07, 6]} />
        </mesh>
        <pointLight
          ref={lightRef}
          color={color}
          intensity={intensity}
          distance={15}
          decay={1.45}
          position={[0, -0.42, 0]}
          castShadow={false}
        />
      </group>
    </group>
  );
}

/**
 * Silvery-Blue Volumetric Moonlight Shafts slicing diagonally between the
 * overhanging half-timbered eaves and through the stone overpass arch.
 */
function VolumetricMoonlightShafts({
  lightingMode,
}: {
  lightingMode: LightingMode;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const shaftTex = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, w, h);

    const gradH = ctx.createLinearGradient(0, 0, w, 0);
    gradH.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradH.addColorStop(0.24, 'rgba(205, 228, 255, 0.36)');
    gradH.addColorStop(0.5, 'rgba(232, 244, 255, 0.92)');
    gradH.addColorStop(0.76, 'rgba(205, 228, 255, 0.36)');
    gradH.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gradV = ctx.createLinearGradient(0, 0, 0, h);
    gradV.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradV.addColorStop(0.16, 'rgba(255, 255, 255, 0.92)');
    gradV.addColorStop(0.68, 'rgba(255, 255, 255, 0.42)');
    gradV.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const tint =
    lightingMode === 'noon'
      ? '#fff5dc'
      : lightingMode === 'sunset'
        ? '#ffd3a6'
        : lightingMode === 'fog'
          ? '#d2e2ed'
          : '#a8cdfa';

  const baseOpacity =
    lightingMode === 'midnight'
      ? 0.16
      : lightingMode === 'fog'
        ? 0.14
        : 0.12;

  const shafts = useMemo(
    () => [
      // Diagonal moonbeam cascading over Duchess Isolde onto wet cobbles
      {
        pos: [0.65, 3.8, -1.9] as [number, number, number],
        rot: [0.06, -0.1, 0.44] as [number, number, number],
        size: [2.7, 10.6] as [number, number],
        mult: 1.12,
      },
      // Second beam streaming past the middle balconies
      {
        pos: [0.9, 4.1, -5.2] as [number, number, number],
        rot: [0.08, -0.08, 0.46] as [number, number, number],
        size: [3.1, 11.2] as [number, number],
        mult: 0.96,
      },
      // Deep atmospheric shaft pouring through the rear arched overpass bridge
      {
        pos: [0.2, 3.4, -9.2] as [number, number, number],
        rot: [0.24, 0.05, 0.36] as [number, number, number],
        size: [3.6, 10.4] as [number, number],
        mult: 1.05,
      },
      // Soft cross-depth veil plane
      {
        pos: [0.25, 3.7, -3.5] as [number, number, number],
        rot: [0.08, 0.28, 0.44] as [number, number, number],
        size: [2.4, 10.0] as [number, number],
        mult: 0.68,
      },
    ],
    [],
  );

  useFrame(({clock}) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < g.children.length; i++) {
      const m = g.children[i] as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      const spec = shafts[i];
      if (mat && spec) {
        mat.opacity =
          baseOpacity *
          spec.mult *
          (0.88 + Math.sin(t * 0.65 + i * 1.5) * 0.12);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {shafts.map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={s.size} />
          <meshBasicMaterial
            map={shaftTex}
            color={tint}
            transparent
            opacity={baseOpacity * s.mult}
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
 * Fine silver falling rain streaks + animated puddle ripple rings on the wet cobbles.
 */
function AlleyRainAndRipples({lightingMode}: {lightingMode: LightingMode}) {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const ripplesRef = useRef<THREE.Group>(null);

  const drops = useMemo(() => {
    const rng = mulberry32(4421);
    return Array.from({length: RAIN_COUNT}, () => ({
      x: (rng() - 0.5) * 8.4,
      y: rng() * 7.5,
      z: -10.5 + rng() * 12.2,
      speed: 7.2 + rng() * 3.8,
      len: 0.22 + rng() * 0.18,
    }));
  }, []);

  const puddles = useMemo(
    () => [
      {x: -0.95, z: -0.35, phase: 0.0},
      {x: 0.85, z: -1.85, phase: 1.2},
      {x: -0.55, z: -3.2, phase: 2.3},
      {x: 1.15, z: -4.6, phase: 3.1},
      {x: -1.1, z: -6.1, phase: 4.4},
      {x: 0.45, z: -7.4, phase: 5.2},
    ],
    [],
  );

  useLayoutEffect(() => {
    const mesh = rainRef.current;
    if (!mesh) return;
    drops.forEach((d, i) => {
      _rainPos.set(d.x, d.y, d.z);
      _rainScale.set(0.0055, d.len, 0.0055);
      _rainMat.compose(_rainPos, _rainQuat, _rainScale);
      mesh.setMatrixAt(i, _rainMat);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [drops]);

  useFrame(({clock}, delta) => {
    const mesh = rainRef.current;
    const dt = Math.min(delta, 0.05);
    if (mesh) {
      for (let i = 0; i < RAIN_COUNT; i++) {
        const d = drops[i];
        d.y -= d.speed * dt;
        d.x -= 0.48 * dt;
        if (d.y < 0.05) {
          d.y = 7.4;
          d.x = ((d.x + 4.2) % 8.4) - 4.2;
        }
        _rainPos.set(d.x, d.y, d.z);
        _rainScale.set(0.0055, d.len, 0.0055);
        _rainMat.compose(_rainPos, _rainQuat, _rainScale);
        mesh.setMatrixAt(i, _rainMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const rGroup = ripplesRef.current;
    if (rGroup) {
      const t = clock.getElapsedTime();
      for (let i = 0; i < rGroup.children.length; i++) {
        const ring = rGroup.children[i] as THREE.Mesh;
        const p = puddles[i];
        const cycle = (t * 0.95 + p.phase) % 1;
        ring.scale.setScalar(0.35 + cycle * 1.45);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.34;
      }
    }
  });

  const rainColor =
    lightingMode === 'noon'
      ? '#e2e8f0'
      : lightingMode === 'sunset'
        ? '#fde2c4'
        : '#bfd9ff';

  return (
    <group>
      {/* Fine Translucent Rain Streaks */}
      <instancedMesh
        ref={rainRef}
        args={[undefined, undefined, RAIN_COUNT]}
        frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color={rainColor}
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Expanding Concentric Raindrop Ripples on Wet Alley Puddles */}
      <group ref={ripplesRef}>
        {puddles.map((p, idx) => (
          <mesh
            key={idx}
            position={[p.x, 0.018, p.z]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.14, 0.165, 24]} />
            <meshBasicMaterial
              color={rainColor}
              transparent
              opacity={0.25}
              blending={THREE.AdditiveBlending}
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
 * High-Poly Moonlit Medieval Alley Arena (Bout 2 — Duchess Isolde):
 * - Rain-slicked clearcoat granite cobblestones with puddle sheen & raindrop ripples
 * - Raised stone sidewalks, weathered drainage curbs, cargo casks & merchant crates
 * - Multi-story overhanging half-timbered townhouses with glowing leaded windows & Juliet balconies
 * - Sculpted semicircular stone skybridge arch framing a radiant glowing full moon
 * - Volumetric moonlight shafts, fine falling rain streaks & swaying iron street lanterns
 */
export function MoonlitAlleyHighPoly({
  torchIntensity,
  torchColor,
  lightingMode,
}: {
  torchIntensity: number;
  torchColor: string;
  lightingMode: LightingMode;
}) {
  const cobbleMaps = useMemo(() => getWetAlleyCobbleMaps(), []);
  const stoneWallMaps = useMemo(() => getWeatheredCourtyardWallMaps(), []);
  const timberWallMaps = useMemo(() => getHalfTimberWallMaps(), []);
  const steelMaps = useMemo(() => getHammeredSteelMaps(), []);

  const wetCobbleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#a8b5c9',
        map: cobbleMaps.map,
        bumpMap: cobbleMaps.bumpMap,
        bumpScale: 0.055,
        roughnessMap: cobbleMaps.roughnessMap,
        roughness: 0.58,
        metalness: 0.1,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.55,
      }),
    [cobbleMaps],
  );

  const dampStoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#5b6273',
        map: stoneWallMaps.map,
        bumpMap: stoneWallMaps.bumpMap,
        bumpScale: 0.05,
        roughnessMap: stoneWallMaps.roughnessMap,
        roughness: 0.72,
        metalness: 0.08,
      }),
    [stoneWallMaps],
  );

  const timberFacadeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#7c7884',
        map: timberWallMaps.map,
        bumpMap: timberWallMaps.bumpMap,
        bumpScale: 0.045,
        roughnessMap: timberWallMaps.roughnessMap,
        roughness: 0.84,
      }),
    [timberWallMaps],
  );

  const darkOakMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#2e1f16',
        roughness: 0.86,
      }),
    [],
  );

  const slateRoofMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#262e3d',
        roughness: 0.42,
        metalness: 0.15,
        clearcoat: 0.55,
        clearcoatRoughness: 0.22,
      }),
    [],
  );

  const wroughtIronMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#2a303b',
        map: steelMaps.map,
        bumpMap: steelMaps.bumpMap,
        bumpScale: 0.016,
        metalness: 0.88,
        roughness: 0.34,
        clearcoat: 0.25,
        envMapIntensity: 1.35,
      }),
    [steelMaps],
  );

  // Sculpted Overpass Stone Skybridge Arch, Barrel, & Arched Tavern Doorway
  const alleyGeos = useMemo(() => {
    // 1. Semicircular Medieval Stone Overpass Skybridge spanning the alley at z = -8.2
    const bridgeShape = new THREE.Shape();
    bridgeShape.moveTo(-4.8, 0);
    bridgeShape.lineTo(4.8, 0);
    bridgeShape.lineTo(4.8, 6.2);
    bridgeShape.lineTo(-4.8, 6.2);
    bridgeShape.closePath();

    const archHole = new THREE.Path();
    archHole.moveTo(-2.65, 0);
    archHole.lineTo(-2.65, 2.35);
    archHole.absarc(0, 2.35, 2.65, Math.PI, 0, true);
    archHole.lineTo(2.65, 0);
    archHole.closePath();
    bridgeShape.holes.push(archHole);

    const overpassGeo = new THREE.ExtrudeGeometry(bridgeShape, {
      depth: 1.85,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 28,
    });
    overpassGeo.translate(0, 0, -0.925);
    overpassGeo.computeVertexNormals();

    // 2. Molded Arch Ring Trim on the Skybridge
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 2.98, 0, Math.PI, false);
    ringShape.lineTo(-2.62, 0);
    ringShape.absarc(0, 0, 2.62, Math.PI, 0, true);
    ringShape.closePath();
    const bridgeTrimGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 28,
    });
    bridgeTrimGeo.computeVertexNormals();

    // 3. Curved Oak Cargo Cask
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

    // 4. Moonlit Soft Glow Halo Texture
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hCtx = haloCanvas.getContext('2d')!;
    const g = hCtx.createRadialGradient(128, 128, 18, 128, 128, 128);
    g.addColorStop(0, 'rgba(240, 248, 255, 1)');
    g.addColorStop(0.24, 'rgba(196, 224, 255, 0.65)');
    g.addColorStop(0.55, 'rgba(120, 170, 245, 0.22)');
    g.addColorStop(1, 'rgba(120, 170, 245, 0)');
    hCtx.fillStyle = g;
    hCtx.fillRect(0, 0, 256, 256);
    const moonHaloTex = new THREE.CanvasTexture(haloCanvas);
    moonHaloTex.colorSpace = THREE.SRGBColorSpace;

    return {overpassGeo, bridgeTrimGeo, barrelGeo, moonHaloTex};
  }, []);

  const buildingZs = [-5.8, -1.6, 2.6];

  return (
    <group>
      {/* Rain-Slicked Clearcoat Cobblestone Street Floor */}
      <mesh
        position={[0, 0.002, -3]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={wetCobbleMat}
        receiveShadow>
        <planeGeometry args={[28, 34]} />
      </mesh>

      {/* Raised Wet Granite Sidewalk Curbs lining both flanks of the Alley */}
      {[-3.25, 3.25].map((x) => (
        <mesh
          key={x}
          position={[x, 0.09, -3]}
          material={dampStoneMat}
          castShadow
          receiveShadow>
          <boxGeometry args={[1.3, 0.18, 22]} />
        </mesh>
      ))}

      {/* Subtle Wet Mirror Puddle Accents catching Moonlight & Lantern Glow */}
      {[
        {pos: [-0.7, 0.012, -0.4] as [number, number, number], r: [1.1, 1.7] as [number, number]},
        {pos: [0.65, 0.012, -2.5] as [number, number, number], r: [1.25, 1.9] as [number, number]},
        {pos: [-0.45, 0.012, -5.2] as [number, number, number], r: [1.35, 2.1] as [number, number]},
      ].map((pd, i) => (
        <mesh
          key={i}
          position={pd.pos}
          rotation={[-Math.PI / 2, 0, i * 0.4]}
          receiveShadow>
          <circleGeometry args={[pd.r[0], 24]} />
          <meshPhysicalMaterial
            color="#1c2c44"
            roughness={0.04}
            metalness={0.22}
            clearcoat={1.0}
            clearcoatRoughness={0.03}
            transparent
            opacity={0.58}
            envMapIntensity={2.1}
          />
        </mesh>
      ))}

      {/* ================================================================ */}
      {/* MULTI-STORY JETTED HALF-TIMBERED MEDIEVAL TOWNHOUSES             */}
      {/* ================================================================ */}
      {buildingZs.map((z, idx) => (
        <React.Fragment key={z}>
          {([-1, 1] as const).map((side) => {
            const wallX = side * 5.15;
            const innerFace = side * -1.45;
            const heightJitter = (idx % 2) * 0.45 + (side > 0 ? 0.3 : 0);
            return (
              <group key={`${side}-${z}`} position={[wallX, 0, z]}>
                {/* Ground-Floor Weathered Stone Masonry Base */}
                <mesh
                  position={[0, 1.65, 0]}
                  material={dampStoneMat}
                  castShadow
                  receiveShadow>
                  <boxGeometry args={[2.9, 3.3, 4.1]} />
                </mesh>

                {/* Carved Stone Corbel Brackets supporting overhanging 2nd story */}
                {[-1.3, 0, 1.3].map((cz) => (
                  <mesh
                    key={cz}
                    position={[innerFace - side * 0.16, 3.15, cz]}
                    material={darkOakMat}
                    castShadow>
                    <boxGeometry args={[0.42, 0.36, 0.24]} />
                  </mesh>
                ))}

                {/* Overhanging Jetted 2nd-Story Half-Timbered Plaster Story */}
                <mesh
                  position={[-side * 0.28, 4.95 + heightJitter * 0.5, 0]}
                  material={timberFacadeMat}
                  castShadow
                  receiveShadow>
                  <boxGeometry args={[3.25, 3.35 + heightJitter, 4.12]} />
                </mesh>

                {/* Sloped Wet Slate Mansard Roof Eave */}
                <mesh
                  position={[-side * 0.52, 6.85 + heightJitter, 0]}
                  rotation={[0, 0, side * 0.48]}
                  material={slateRoofMat}
                  castShadow>
                  <boxGeometry args={[2.3, 0.22, 4.35]} />
                </mesh>

                {/* Recessed Arched Oak Tavern Door on Ground Floor */}
                <group position={[innerFace - side * 0.02, 1.15, idx === 1 ? 0.3 : -0.4]}>
                  <mesh material={darkOakMat}>
                    <boxGeometry args={[0.14, 2.2, 1.18]} />
                  </mesh>
                  <mesh position={[-side * 0.08, -0.05, 0.28]} material={wroughtIronMat}>
                    <torusGeometry args={[0.07, 0.016, 8, 16]} />
                  </mesh>
                </group>

                {/* Warm Glowing Leaded-Glass Upper Windows with Shutters & Juliet Balcony */}
                <group
                  position={[
                    innerFace - side * 0.45,
                    4.65 + heightJitter * 0.3,
                    0,
                  ]}>
                  {/* Window Frame & Warm Amber Glass */}
                  <mesh material={darkOakMat}>
                    <boxGeometry args={[0.18, 1.48, 1.28]} />
                  </mesh>
                  <mesh
                    position={[-side * 0.1, 0, 0]}
                    rotation={[0, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0]}>
                    <planeGeometry args={[1.05, 1.26]} />
                    <meshBasicMaterial
                      color={idx === 1 ? [2.1, 1.35, 0.45] : [1.75, 1.05, 0.32]}
                      toneMapped={false}
                    />
                  </mesh>
                  {/* Dark Leaded Window Mullion Crossbars */}
                  <mesh position={[-side * 0.11, 0, 0]} material={wroughtIronMat}>
                    <boxGeometry args={[0.04, 1.3, 0.055]} />
                  </mesh>
                  <mesh position={[-side * 0.11, 0.12, 0]} material={wroughtIronMat}>
                    <boxGeometry args={[0.04, 0.055, 1.1]} />
                  </mesh>

                  {/* Wrought-Iron Juliet Balcony Railing on Alternate Houses */}
                  {idx % 2 === 0 && (
                    <group position={[-side * 0.32, -0.78, 0]}>
                      <mesh material={dampStoneMat} castShadow>
                        <boxGeometry args={[0.62, 0.14, 1.52]} />
                      </mesh>
                      <mesh position={[-side * 0.28, 0.48, 0]} material={wroughtIronMat}>
                        <boxGeometry args={[0.05, 0.05, 1.5]} />
                      </mesh>
                      {[-0.68, -0.34, 0, 0.34, 0.68].map((bz) => (
                        <mesh
                          key={bz}
                          position={[-side * 0.28, 0.25, bz]}
                          material={wroughtIronMat}>
                          <cylinderGeometry args={[0.016, 0.016, 0.48, 8]} />
                        </mesh>
                      ))}
                    </group>
                  )}
                </group>
              </group>
            );
          })}
        </React.Fragment>
      ))}

      {/* ================================================================ */}
      {/* SCULPTED STONE OVERPASS SKYBRIDGE ARCH & DISTANT ALLEY VISTA     */}
      {/* ================================================================ */}
      <group position={[0, 0, -8.4]}>
        <mesh
          geometry={alleyGeos.overpassGeo}
          material={dampStoneMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={alleyGeos.bridgeTrimGeo}
          material={dampStoneMat}
          position={[0, 2.35, 0.88]}
          castShadow
        />
        {/* Half-timbered covered walkway gallery atop the stone bridge */}
        <mesh
          position={[0, 6.2, 0]}
          material={timberFacadeMat}
          castShadow
          receiveShadow>
          <boxGeometry args={[9.4, 2.1, 2.05]} />
        </mesh>
        {/* Bridge Gallery Glowing Window */}
        <mesh position={[0, 6.15, 1.05]}>
          <planeGeometry args={[1.15, 0.95]} />
          <meshBasicMaterial color={[2.0, 1.35, 0.48]} toneMapped={false} />
        </mesh>
      </group>

      {/* Distant Moonlit Alley Continuation & Arch Backdrop beyond the Overpass */}
      <group position={[0, 0, -14.2]}>
        <mesh position={[-3.6, 3.2, 0]} material={dampStoneMat}>
          <boxGeometry args={[2.6, 6.8, 7.0]} />
        </mesh>
        <mesh position={[3.6, 3.4, 0]} material={dampStoneMat}>
          <boxGeometry args={[2.6, 7.2, 7.0]} />
        </mesh>
        <mesh position={[0, 3.2, -3.5]} material={dampStoneMat}>
          <boxGeometry args={[9.6, 6.8, 1.0]} />
        </mesh>
        {/* Silvery Moonlight Bounce Pool beyond the Overpass Arch */}
        <pointLight
          color={lightingMode === 'noon' ? '#fff3cf' : '#9cc4ff'}
          intensity={lightingMode === 'midnight' ? 28 : 18}
          distance={20}
          decay={1.45}
          position={[0.4, 4.2, 1.8]}
        />
      </group>

      {/* Radiant Full Moon & Layered Atmospheric Silver Halo in the Night Sky */}
      <group position={[1.15, 8.8, -16.8]}>
        <mesh>
          <circleGeometry args={[1.45, 32]} />
          <meshBasicMaterial
            color={lightingMode === 'noon' ? '#fff8df' : [1.7, 1.9, 2.3]}
            toneMapped={false}
            fog={false}
          />
        </mesh>
        <mesh position={[0, 0, -0.05]}>
          <planeGeometry args={[8.5, 8.5]} />
          <meshBasicMaterial
            map={alleyGeos.moonHaloTex}
            color={lightingMode === 'noon' ? '#fff2cc' : '#8cb8ff'}
            transparent
            opacity={lightingMode === 'midnight' ? 0.72 : 0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>

      {/* ================================================================ */}
      {/* GROUNDED ALLEY PROPS: CURVED OAK CARGO CASKS & MERCHANT CRATES   */}
      {/* ================================================================ */}
      <group position={[-2.95, 0.18, -5.1]}>
        <mesh geometry={alleyGeos.barrelGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#4a2e1d" roughness={0.85} />
        </mesh>
        {[0.24, 0.54, 0.84].map((y) => (
          <mesh
            key={y}
            position={[0, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={wroughtIronMat}>
            <torusGeometry args={[y === 0.54 ? 0.425 : 0.39, 0.018, 10, 24]} />
          </mesh>
        ))}
        <group position={[0.15, 0, 0.92]} rotation={[0, 0.4, 0]}>
          <mesh
            geometry={alleyGeos.barrelGeo}
            scale={[0.88, 0.88, 0.88]}
            castShadow
            receiveShadow>
            <meshStandardMaterial color="#3e2618" roughness={0.88} />
          </mesh>
        </group>
      </group>

      <group position={[2.95, 0.18, -4.4]} rotation={[0, -0.22, 0]}>
        <mesh position={[0, 0.42, 0]} material={darkOakMat} castShadow receiveShadow>
          <boxGeometry args={[0.86, 0.84, 0.86]} />
        </mesh>
        <mesh
          position={[0.06, 1.12, -0.05]}
          rotation={[0, 0.35, 0]}
          material={darkOakMat}
          castShadow>
          <boxGeometry args={[0.58, 0.56, 0.58]} />
        </mesh>
      </group>

      {/* Swaying Wrought-Iron Street Lanterns */}
      <HangingAlleyLantern
        position={[-3.7, 3.15, -2.8]}
        side={-1}
        intensity={torchIntensity * 1.05}
        color={torchColor}
        ironMat={wroughtIronMat}
      />
      <HangingAlleyLantern
        position={[3.7, 3.15, -2.8]}
        side={1}
        intensity={torchIntensity * 1.05}
        color={torchColor}
        ironMat={wroughtIronMat}
      />
      <HangingAlleyLantern
        position={[-3.7, 3.2, -6.9]}
        side={-1}
        intensity={torchIntensity * 0.9}
        color={torchColor}
        ironMat={wroughtIronMat}
      />
      <HangingAlleyLantern
        position={[3.7, 3.2, -6.9]}
        side={1}
        intensity={torchIntensity * 0.9}
        color={torchColor}
        ironMat={wroughtIronMat}
      />

      {/* Silvery-Blue Volumetric Moonlight Shafts & Fine Rain / Puddle Ripples */}
      <VolumetricMoonlightShafts lightingMode={lightingMode} />
      <AlleyRainAndRipples lightingMode={lightingMode} />
    </group>
  );
}
