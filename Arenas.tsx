// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import {CuboidCollider, RigidBody} from '@react-three/rapier';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {CastleCourtyardHighPoly} from './CastleCourtyardHighPoly';
import {LIGHTING_PRESETS} from './constants';
import {GothicLibraryHighPoly} from './GothicLibraryHighPoly';
import {IcyCavernsHighPoly} from './IcyCavernsHighPoly';
import {MoonlitAlleyHighPoly} from './MoonlitAlleyHighPoly';
import {OrbitalBridgeHighPoly} from './OrbitalBridgeHighPoly';
import {PirateShipHighPoly} from './PirateShipHighPoly';
import type {ArenaType, LightingMode} from './types';

const _tmpVec = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
const _tmpMatrix = new THREE.Matrix4();
const _tmpColor = new THREE.Color();

const DUST_COUNT = 115;
const LEAF_COUNT = 68;

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createCobbleTexture(
  baseHex: string,
  groutHex: string,
  wetSheen: boolean,
  seed = 101,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(seed);

  ctx.fillStyle = groutHex;
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const rh = size / rows;
  const rw = size / cols;
  const baseCol = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const x = c * rw + offset + 3;
      const y = r * rh + 3;
      const w = rw - 6;
      const h = rh - 6;
      const shade = 0.84 + rng() * 0.3;
      _tmpColor.copy(baseCol).multiplyScalar(shade);
      ctx.fillStyle = `#${_tmpColor.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();

      if (wetSheen && rng() > 0.55) {
        ctx.fillStyle = 'rgba(180, 210, 240, 0.08)';
        ctx.fillRect(x + 4, y + 4, w - 8, h * 0.35);
      }
    }
  }

  for (let i = 0; i < 1600; i++) {
    const px = rng() * size;
    const py = rng() * size;
    ctx.fillStyle =
      rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWallStoneTexture(
  baseHex: string,
  seed = 202,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(seed);

  ctx.fillStyle = '#1b1a20';
  ctx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 4;
  const rh = size / rows;
  const rw = size / cols;
  const baseCol = new THREE.Color(baseHex);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const x = c * rw + offset + 3;
      const y = r * rh + 3;
      const shade = 0.8 + rng() * 0.32;
      _tmpColor.copy(baseCol).multiplyScalar(shade);
      ctx.fillStyle = `#${_tmpColor.getHexString()}`;
      ctx.fillRect(x, y, rw - 6, rh - 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWoodPlankTexture(
  baseHex: string,
  seamHex: string,
  seed = 505,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(seed);

  ctx.fillStyle = seamHex;
  ctx.fillRect(0, 0, size, size);

  const planks = 8;
  const pw = size / planks;
  const baseCol = new THREE.Color(baseHex);

  for (let p = 0; p < planks; p++) {
    const shade = 0.82 + rng() * 0.3;
    _tmpColor.copy(baseCol).multiplyScalar(shade);
    ctx.fillStyle = `#${_tmpColor.getHexString()}`;
    ctx.fillRect(p * pw + 2, 0, pw - 4, size);

    // Subtle wood grain streaks
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let g = 0; g < 16; g++) {
      const gx = p * pw + 4 + rng() * (pw - 8);
      ctx.fillRect(gx, 0, 1.5, size);
    }

    // Plank butt joints & nails
    const jointY = Math.floor(rng() * size);
    ctx.fillStyle = seamHex;
    ctx.fillRect(p * pw, jointY, pw, 3);
    ctx.fillStyle = '#181412';
    ctx.fillRect(p * pw + 8, jointY - 8, 4, 4);
    ctx.fillRect(p * pw + pw - 12, jointY - 8, 4, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTechDeckTexture(seed = 909): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(seed);

  ctx.fillStyle = '#161b26';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const shade = 28 + Math.floor(rng() * 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 18})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 5, y + 5, step - 10, step - 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function TorchSconce({
  position,
  intensity,
  color,
}: {
  position: [number, number, number];
  intensity: number;
  color: string;
}) {
  const lightRef = useRef<THREE.PointLight>(null);
  const flameRef = useRef<THREE.Mesh>(null);
  const phase = useMemo(
    () => position[0] * 1.7 + position[2] * 2.3,
    [position],
  );

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const flicker =
      1 + Math.sin(t * 13 + phase) * 0.14 + Math.sin(t * 23 + phase) * 0.08;
    if (lightRef.current) {
      lightRef.current.intensity = intensity * flicker;
    }
    if (flameRef.current) {
      flameRef.current.scale.setScalar(0.88 + Math.sin(t * 17 + phase) * 0.16);
    }
  });

  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.06, 0.04, 0.55, 8]} />
        <meshStandardMaterial color="#2c2623" metalness={0.6} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.14, 0.08, 0.12, 8]} />
        <meshStandardMaterial color="#3b332d" metalness={0.7} roughness={0.4} />
      </mesh>
      <mesh ref={flameRef} position={[0, 0.42, 0]}>
        <dodecahedronGeometry args={[0.12, 0]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <pointLight
        ref={lightRef}
        color={color}
        intensity={intensity}
        distance={15}
        decay={1.4}
        position={[0, 0.52, 0]}
        castShadow={false}
      />
    </group>
  );
}

/**
 * Very small green ivy leaves drifting from left to right across Sir Aldric's
 * sunlit Castle Courtyard, matching the climbing ivy palette and silhouette.
 */
function CourtyardDriftingLeaves() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const leafGeo = useMemo(() => {
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(-0.085, 0.03, -0.098, 0.1);
    leafShape.quadraticCurveTo(-0.045, 0.11, -0.03, 0.16);
    leafShape.quadraticCurveTo(0, 0.23, 0, 0.24);
    leafShape.quadraticCurveTo(0, 0.23, 0.03, 0.16);
    leafShape.quadraticCurveTo(0.045, 0.11, 0.098, 0.1);
    leafShape.quadraticCurveTo(0.085, 0.03, 0, 0);
    const geo = new THREE.ShapeGeometry(leafShape, 4);
    geo.center();
    geo.computeVertexNormals();
    return geo;
  }, []);

  const seeds = useMemo(() => {
    const rng = mulberry32(6042);
    const greenShades = [
      '#24401d',
      '#2e5224',
      '#3b662b',
      '#4d7c34',
      '#1e3618',
      '#5b893b',
    ];
    return Array.from({length: LEAF_COUNT}, () => ({
      x0: rng() * 13 - 6.5,
      y0: 0.45 + rng() * 3.8,
      z0: -7.5 + rng() * 8.2,
      windSpeed: 0.62 + rng() * 0.68,
      fallSpeed: 0.1 + rng() * 0.14,
      bobAmp: 0.18 + rng() * 0.22,
      bobFreq: 1.1 + rng() * 1.4,
      spinX: (rng() - 0.5) * 2.2,
      spinY: (rng() - 0.5) * 2.6,
      spinZ: (rng() - 0.5) * 1.8,
      phase: rng() * Math.PI * 2,
      // Very small leaf scale (~4–7 cm) matching background climbing ivy
      scale: 0.16 + rng() * 0.13,
      color: new THREE.Color(
        greenShades[Math.floor(rng() * greenShades.length)],
      ),
    }));
  }, []);

  React.useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    for (let i = 0; i < LEAF_COUNT; i++) {
      mesh.setColorAt(i, seeds[i].color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seeds]);

  useFrame(({clock}) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const spanX = 13.0;
    const spanY = 4.0;

    for (let i = 0; i < LEAF_COUNT; i++) {
      const s = seeds[i];
      // Continuous left-to-right (-X -> +X) breeze drift
      const xPos = ((((s.x0 + 6.5 + t * s.windSpeed) % spanX) + spanX) % spanX) - 6.5;
      // Gentle flutter & slow settling descent with wrap
      const baseFall = ((((s.y0 - 0.35 - t * s.fallSpeed) % spanY) + spanY) % spanY) + 0.35;
      const yPos = baseFall + Math.sin(t * s.bobFreq + s.phase) * s.bobAmp;
      const zPos = s.z0 + Math.cos(t * 0.8 + s.phase) * 0.26;

      _tmpEuler.set(
        s.phase + t * s.spinX,
        s.phase * 1.3 + t * s.spinY,
        t * s.spinZ,
      );
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpVec.set(xPos, yPos, zPos);
      _tmpVecB.setScalar(s.scale);
      _tmpMatrix.compose(_tmpVec, _tmpQuat, _tmpVecB);
      mesh.setMatrixAt(i, _tmpMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[leafGeo, undefined, LEAF_COUNT]}
      frustumCulled={false}>
      <meshStandardMaterial
        roughness={0.68}
        metalness={0.04}
        side={THREE.DoubleSide}
      />
    </instancedMesh>
  );
}

/** Atmospheric floating particles tailored to each arena (ivy leaves in courtyard, dust, snow). */
export function DustMotes({
  arenaType,
  lightingMode,
}: {
  arenaType: ArenaType;
  lightingMode: LightingMode;
}) {
  if (arenaType === 'courtyard') {
    return <CourtyardDriftingLeaves />;
  }
  return <GenericDustMotes arenaType={arenaType} lightingMode={lightingMode} />;
}

function GenericDustMotes({
  arenaType,
  lightingMode,
}: {
  arenaType: ArenaType;
  lightingMode: LightingMode;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const rng = mulberry32(888);
    return Array.from({length: DUST_COUNT}, () => ({
      x: (rng() - 0.5) * 12,
      y: 0.3 + rng() * 4.2,
      z: -7 + rng() * 9,
      speed: 0.25 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
      scale: 0.016 + rng() * 0.024,
    }));
  }, []);

  useFrame(({clock}) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();
    const isSnow = arenaType === 'cavern';
    for (let i = 0; i < DUST_COUNT; i++) {
      const s = seeds[i];
      const yPos = isSnow
        ? ((s.y - t * s.speed * 0.85) % 4.4 + 4.4) % 4.4 + 0.15
        : s.y + Math.cos(t * s.speed * 0.8 + s.phase) * 0.25;
      _tmpVec.set(
        s.x + Math.sin(t * s.speed + s.phase) * 0.38,
        yPos,
        s.z + Math.sin(t * 0.3 + s.phase) * 0.25,
      );
      _tmpQuat.identity();
      _tmpVecB.setScalar(isSnow ? s.scale * 1.25 : s.scale);
      _tmpMatrix.compose(_tmpVec, _tmpQuat, _tmpVecB);
      mesh.setMatrixAt(i, _tmpMatrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  const color =
    arenaType === 'cavern'
      ? '#e0f2fe'
      : arenaType === 'station'
        ? '#38bdf8'
        : arenaType === 'ship'
          ? '#e2e8f0'
          : lightingMode === 'midnight'
            ? '#bfdbfe'
            : lightingMode === 'sunset'
              ? '#ffe7b3'
              : '#fef3c7';

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, DUST_COUNT]}
      frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.62}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </instancedMesh>
  );
}

/**
 * Renders all 6 bespoke 3D arenas:
 * 1. courtyard — Castle Courtyard
 * 2. alley     — Moonlit Medieval Alley
 * 3. ship      — Rocking Pirate Ship Deck
 * 4. library   — Gothic Dark Academia Library
 * 5. cavern    — Icy Caverns
 * 6. station   — Orbital Nexus Bridge (Sci-Fi Space Station)
 */
export function ArenaEnvironment({
  arenaType,
  lightingMode,
  shipRollRef,
  isPhase2 = false,
}: {
  arenaType: ArenaType;
  lightingMode: LightingMode;
  shipRollRef: React.MutableRefObject<number>;
  isPhase2?: boolean;
}) {
  const profile = LIGHTING_PRESETS[lightingMode];

  const floorTex = useMemo(() => {
    if (arenaType === 'ship') {
      return createWoodPlankTexture('#6e4c30', '#2b1b10', 515);
    }
    if (arenaType === 'library') {
      return createWoodPlankTexture('#422719', '#1c0f09', 616);
    }
    if (arenaType === 'station') {
      return createTechDeckTexture(919);
    }
    if (arenaType === 'cavern') {
      return createCobbleTexture('#7a9ab2', '#263a4d', true, 777);
    }
    return createCobbleTexture(
      arenaType === 'alley' ? '#343b46' : '#6e665c',
      arenaType === 'alley' ? '#161a21' : '#35302a',
      arenaType === 'alley',
      arenaType === 'alley' ? 404 : 101,
    );
  }, [arenaType]);

  const wallTex = useMemo(
    () =>
      createWallStoneTexture(
        arenaType === 'cavern'
          ? '#3b5369'
          : arenaType === 'alley'
            ? '#3c3f4a'
            : '#736c63',
        arenaType === 'alley' ? 707 : 303,
      ),
    [arenaType],
  );

  // Reset ship roll outside ship arena
  useFrame(() => {
    if (arenaType !== 'ship') {
      shipRollRef.current = 0;
    }
  });

  return (
    <group>
      {/* Solid physical floor collider (always >= 1.0 thick so nothing tunnels) */}
      <RigidBody type="fixed" friction={1}>
        <CuboidCollider args={[18, 0.5, 18]} position={[0, -0.5, 0]} />
      </RigidBody>

      {/* Outer perimeter physical walls */}
      <RigidBody type="fixed">
        <CuboidCollider args={[18, 4, 0.5]} position={[0, 4, -13]} />
        <CuboidCollider args={[18, 4, 0.5]} position={[0, 4, 9]} />
        <CuboidCollider args={[0.5, 4, 18]} position={[-10, 4, -2]} />
        <CuboidCollider args={[0.5, 4, 18]} position={[10, 4, -2]} />
      </RigidBody>

      {/* ================================================================ */}
      {/* 1. CASTLE COURTYARD (Sir Aldric — High-Poly Arches, Dirt & Ivy)  */}
      {/* ================================================================ */}
      {arenaType === 'courtyard' && (
        <CastleCourtyardHighPoly
          torchIntensity={profile.torchIntensity}
          torchColor={profile.torchColor}
          lightingMode={lightingMode}
        />
      )}

      {/* ================================================================ */}
      {/* 2. MOONLIT MEDIEVAL ALLEY (Duchess Isolde — Rain & Moonlight)    */}
      {/* ================================================================ */}
      {arenaType === 'alley' && (
        <MoonlitAlleyHighPoly
          torchIntensity={profile.torchIntensity}
          torchColor={profile.torchColor}
          lightingMode={lightingMode}
        />
      )}

      {/* ================================================================ */}
      {/* 3. ROCKING PIRATE SHIP DECK (Captain Vane — Tall-Ship Warship)   */}
      {/* ================================================================ */}
      {arenaType === 'ship' && (
        <PirateShipHighPoly
          torchIntensity={profile.torchIntensity}
          torchColor={profile.torchColor}
          lightingMode={lightingMode}
          shipRollRef={shipRollRef}
        />
      )}

      {/* ================================================================ */}
      {/* 4. GOTHIC DARK ACADEMIA LIBRARY (Prof. Lafcadio — Stained Glass) */}
      {/* ================================================================ */}
      {arenaType === 'library' && (
        <GothicLibraryHighPoly
          torchIntensity={profile.torchIntensity}
          lightingMode={lightingMode}
        />
      )}

      {/* ================================================================ */}
      {/* 5. ICY CAVERNS (Warden Kael — Glacial Cathedral & Aurora)        */}
      {/* ================================================================ */}
      {arenaType === 'cavern' && (
        <IcyCavernsHighPoly
          torchIntensity={profile.torchIntensity}
          lightingMode={lightingMode}
        />
      )}

      {/* ================================================================ */}
      {/* 6. ORBITAL NEXUS BRIDGE (Commander Kyron — Sci-Fi Showcase)     */}
      {/* ================================================================ */}
      {arenaType === 'station' && (
        <OrbitalBridgeHighPoly
          lightingMode={lightingMode}
          isPhase2={isPhase2}
        />
      )}
    </group>
  );
}
