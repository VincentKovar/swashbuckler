// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getCarbonExoMaps,
  getNebulaBackdropTexture,
  getSpacePlanetTexture,
  getTitaniumBridgeDeckMaps,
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

/**
 * Sleek Shooting Stars streaking strictly across the deep-space background
 * beyond the command viewport (z = -28 to -38, high above the horizon so they
 * NEVER overlap the titanium bridge deck).
 */
function BackgroundShootingStars() {
  const groupRef = useRef<THREE.Group>(null);

  const streakTex = useMemo(() => {
    const w = 128;
    const h = 16;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    // Bright comet-head on the right (leading tip), soft tapering tail on the left
    const gH = ctx.createLinearGradient(0, 0, w, 0);
    gH.addColorStop(0.0, 'rgba(125, 211, 252, 0)');
    gH.addColorStop(0.55, 'rgba(186, 230, 253, 0.35)');
    gH.addColorStop(0.9, 'rgba(240, 249, 255, 0.92)');
    gH.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gV = ctx.createLinearGradient(0, 0, 0, h);
    gV.addColorStop(0, 'rgba(255,255,255,0)');
    gV.addColorStop(0.5, 'rgba(255,255,255,1)');
    gV.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const stars = useMemo(() => {
    const rng = mulberry32(9201);
    return Array.from({length: 7}, (_, idx) => {
      const goRight = idx % 2 === 0;
      const vx = (goRight ? 1 : -1) * (16 + rng() * 14);
      const vy = -(3.4 + rng() * 4.4);
      const angle = Math.atan2(vy, vx);
      return {
        startX: goRight ? -24 - rng() * 8 : 24 + rng() * 8,
        startY: 6.2 + rng() * 7.8,
        z: -30 - rng() * 8,
        vx,
        vy,
        angle,
        length: 3.4 + rng() * 3.2,
        thickness: 0.14 + rng() * 0.1,
        period: 4.5 + rng() * 4.2,
        offset: idx * 1.15 + rng() * 1.4,
        flightDur: 0.85 + rng() * 0.45,
        color:
          idx % 3 === 0
            ? '#e0f2fe'
            : idx % 3 === 1
              ? '#a7f3d0'
              : '#fef08a',
      };
    });
  }, []);

  useFrame(({clock}) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();

    for (let i = 0; i < stars.length; i++) {
      const mesh = g.children[i] as THREE.Mesh;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      const s = stars[i];
      const localT = (t + s.offset) % s.period;

      if (localT > s.flightDur) {
        mesh.visible = false;
        continue;
      }

      const u = localT / s.flightDur;
      const px = s.startX + s.vx * localT;
      const py = s.startY + s.vy * localT;

      // Strictly keep above the viewport lower horizon so they never overlap the titanium deck
      if (py < 3.4) {
        mesh.visible = false;
        continue;
      }

      mesh.visible = true;
      mesh.position.set(px, py, s.z);
      mesh.rotation.set(0, 0, s.angle);
      const env = Math.sin(u * Math.PI);
      mesh.scale.set(s.length * (0.55 + env * 0.65), s.thickness, 1);
      mat.opacity = env * 0.92;
    }
  });

  return (
    <group ref={groupRef}>
      {stars.map((s, idx) => (
        <mesh key={idx} visible={false} renderOrder={1}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={streakTex}
            color={s.color}
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Angled Sci-Fi Tactical Bridge Console projecting a rotating 3D holographic
 * orbital star-map and floating telemetry rings.
 */
function TacticalHoloConsole({
  position,
  side,
  isPhase2,
  hullMat,
  trimMat,
}: {
  position: [number, number, number];
  side: -1 | 1;
  isPhase2: boolean;
  hullMat: THREE.Material;
  trimMat: THREE.Material;
}) {
  const holoRingA = useRef<THREE.Mesh>(null);
  const holoRingB = useRef<THREE.Mesh>(null);
  const holoCore = useRef<THREE.Mesh>(null);
  const phase = useMemo(() => position[2] * 1.4 + side, [position, side]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (holoRingA.current) {
      holoRingA.current.rotation.y = t * 0.75 + phase;
      holoRingA.current.rotation.x = 0.55 + Math.sin(t * 0.9 + phase) * 0.14;
    }
    if (holoRingB.current) {
      holoRingB.current.rotation.y = -t * 1.05 + phase;
      holoRingB.current.rotation.z = 0.48;
    }
    if (holoCore.current) {
      holoCore.current.rotation.y = t * 0.5;
      holoCore.current.position.y = 1.42 + Math.sin(t * 2.2 + phase) * 0.035;
    }
  });

  const holoColor = isPhase2 ? '#fb7185' : '#38bdf8';
  const accentColor = isPhase2 ? '#34d399' : '#22d3ee';

  return (
    <group
      position={position}
      rotation={[0, side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42, 0]}>
      {/* Angled Armored Console Pedestal */}
      <mesh position={[0, 0.48, 0]} material={hullMat} castShadow receiveShadow>
        <boxGeometry args={[1.36, 0.96, 0.68]} />
      </mesh>
      <mesh
        position={[0, 0.98, 0.08]}
        rotation={[0.38, 0, 0]}
        material={trimMat}
        castShadow>
        <boxGeometry args={[1.42, 0.12, 0.78]} />
      </mesh>
      {/* Glowing Console Interface Panel */}
      <mesh position={[0, 1.05, 0.1]} rotation={[-Math.PI / 2 + 0.38, 0, 0]}>
        <planeGeometry args={[1.22, 0.56]} />
        <meshBasicMaterial
          color={isPhase2 ? [1.8, 0.45, 0.55] : [0.2, 1.4, 2.0]}
          transparent
          opacity={0.8}
          toneMapped={false}
        />
      </mesh>
      {/* Floating 3D Holographic Orbital Star-Map Projection */}
      <mesh position={[0, 1.24, 0.05]}>
        <coneGeometry args={[0.36, 0.34, 16, 1, true]} />
        <meshBasicMaterial
          color={holoColor}
          transparent
          opacity={0.14}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={holoCore} position={[0, 1.42, 0.05]}>
        <icosahedronGeometry args={[0.13, 1]} />
        <meshBasicMaterial
          color={accentColor}
          wireframe
          transparent
          opacity={0.78}
        />
      </mesh>
      <mesh ref={holoRingA} position={[0, 1.42, 0.05]}>
        <torusGeometry args={[0.24, 0.008, 8, 28]} />
        <meshBasicMaterial
          color={holoColor}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh ref={holoRingB} position={[0, 1.42, 0.05]}>
        <torusGeometry args={[0.3, 0.006, 8, 28]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={0.62}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

/**
 * Sweeping Volumetric Overhead Bridge Spotlights that gently scan the arena
 * and pulse with emerald-crimson Overdrive Alert energy during Kyron's Phase II.
 */
function SweepingBridgeSpotlights({
  isPhase2,
  lightingMode,
}: {
  isPhase2: boolean;
  lightingMode: LightingMode;
}) {
  const beamLeftRef = useRef<THREE.Group>(null);
  const beamRightRef = useRef<THREE.Group>(null);
  const beamBackRef = useRef<THREE.Group>(null);

  const coneTex = useMemo(() => {
    const w = 128;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const gH = ctx.createLinearGradient(0, 0, w, 0);
    gH.addColorStop(0, 'rgba(255,255,255,0)');
    gH.addColorStop(0.5, 'rgba(255,255,255,0.88)');
    gH.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gV = ctx.createLinearGradient(0, 0, 0, h);
    gV.addColorStop(0, 'rgba(255,255,255,0.95)');
    gV.addColorStop(0.58, 'rgba(255,255,255,0.34)');
    gV.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const speed = isPhase2 ? 1.45 : 0.52;
    if (beamLeftRef.current) {
      beamLeftRef.current.rotation.z = -0.32 + Math.sin(t * speed) * 0.24;
      beamLeftRef.current.rotation.x = 0.08 + Math.cos(t * speed * 0.7) * 0.1;
    }
    if (beamRightRef.current) {
      beamRightRef.current.rotation.z = 0.32 - Math.sin(t * speed + 1.1) * 0.24;
      beamRightRef.current.rotation.x = 0.08 + Math.sin(t * speed * 0.7) * 0.1;
    }
    if (beamBackRef.current) {
      beamBackRef.current.rotation.z = Math.sin(t * speed * 0.85) * 0.38;
    }
  });

  const opacity = lightingMode === 'noon' ? 0.08 : isPhase2 ? 0.15 : 0.11;
  const sideCol = isPhase2 ? '#34d399' : '#7dd3fc';
  const centerCol = isPhase2 ? '#fb7185' : '#a5f3fc';

  return (
    <group>
      {/* Left Sweeping Overhead Spotlight */}
      <group ref={beamLeftRef} position={[-4.2, 8.2, -3.4]}>
        <mesh position={[0, -5.0, 0]} renderOrder={2}>
          <planeGeometry args={[2.8, 10.6]} />
          <meshBasicMaterial
            map={coneTex}
            color={sideCol}
            transparent
            opacity={opacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Right Sweeping Overhead Spotlight */}
      <group ref={beamRightRef} position={[4.2, 8.2, -3.4]}>
        <mesh position={[0, -5.0, 0]} renderOrder={2}>
          <planeGeometry args={[2.8, 10.6]} />
          <meshBasicMaterial
            map={coneTex}
            color={sideCol}
            transparent
            opacity={opacity}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Rear Command Bay Sweeping Searchlight */}
      <group ref={beamBackRef} position={[0, 8.4, -8.8]}>
        <mesh position={[0, -5.2, 0]} renderOrder={2}>
          <planeGeometry args={[3.4, 11.0]} />
          <meshBasicMaterial
            map={coneTex}
            color={centerCol}
            transparent
            opacity={opacity * 0.9}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * High-Poly Orbital Nexus Command Bridge (Bout 6 — Commander Kyron):
 * - Reflective clearcoat brushed-titanium & hex-carbon bridge deck with glowing conduits
 * - Curved armored station superstructure ribs framing a panoramic deep-space viewport
 * - Living deep-space vista: nebula sky, slowly rotating ringed planet, distant orbital trusses,
 *   drifting patrol lights & background shooting stars (strictly behind the viewport)
 * - Sweeping volumetric overhead spotlights (shifting to Overdrive Alert in Phase II)
 * - Angled tactical bridge consoles projecting rotating 3D holograms + overhead gyroscope reactor
 */
export function OrbitalBridgeHighPoly({
  lightingMode,
  isPhase2 = false,
}: {
  lightingMode: LightingMode;
  isPhase2?: boolean;
}) {
  const deckMaps = useMemo(() => getTitaniumBridgeDeckMaps(), []);
  const carbonMaps = useMemo(() => getCarbonExoMaps(), []);
  const planetTex = useMemo(() => getSpacePlanetTexture(), []);
  const nebulaTex = useMemo(() => getNebulaBackdropTexture(), []);

  const planetRef = useRef<THREE.Mesh>(null);
  const gyroRing1 = useRef<THREE.Mesh>(null);
  const gyroRing2 = useRef<THREE.Mesh>(null);
  const gyroRing3 = useRef<THREE.Mesh>(null);
  const patrolGroupRef = useRef<THREE.Group>(null);
  const overdriveLightRef = useRef<THREE.PointLight>(null);

  const titaniumDeckMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#9bb4cc',
        map: deckMaps.map,
        bumpMap: deckMaps.bumpMap,
        bumpScale: 0.028,
        roughnessMap: deckMaps.roughnessMap,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.82,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.85,
      }),
    [deckMaps],
  );

  const armoredHullMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#1e293b',
        map: carbonMaps.map,
        bumpMap: carbonMaps.bumpMap,
        bumpScale: 0.02,
        metalness: 0.86,
        roughness: 0.34,
        clearcoat: 0.32,
        envMapIntensity: 1.45,
      }),
    [carbonMaps],
  );

  const brushedTrimMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#475569',
        metalness: 0.92,
        roughness: 0.22,
        clearcoat: 0.45,
        envMapIntensity: 1.7,
      }),
    [],
  );

  // Curved Armored Bridge Superstructure Rib Arch
  const bridgeRibGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.4, -2.5, 0),
      new THREE.Vector3(-8.0, 2.8, 0),
      new THREE.Vector3(-5.8, 7.6, 0),
      new THREE.Vector3(0, 9.2, 0),
      new THREE.Vector3(5.8, 7.6, 0),
      new THREE.Vector3(8.0, 2.8, 0),
      new THREE.Vector3(8.4, -2.5, 0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.46, 8, false);
  }, []);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    if (planetRef.current) {
      planetRef.current.rotation.y += dt * 0.038;
    }
    const gSpeed = isPhase2 ? 2.1 : 1.0;
    if (gyroRing1.current) {
      gyroRing1.current.rotation.z = t * 0.36 * gSpeed;
      gyroRing1.current.rotation.x = Math.sin(t * 0.45) * 0.22;
    }
    if (gyroRing2.current) {
      gyroRing2.current.rotation.y = t * 0.62 * gSpeed;
      gyroRing2.current.rotation.x = 0.72;
    }
    if (gyroRing3.current) {
      gyroRing3.current.rotation.x = -t * 0.85 * gSpeed;
      gyroRing3.current.rotation.z = 0.45;
    }
    if (patrolGroupRef.current) {
      // Distant station patrol shuttle beacon drifting smoothly across the deep-space vista
      const loopX = (((t * 2.4 + 28) % 56) - 28);
      patrolGroupRef.current.position.set(loopX, 5.4 + Math.sin(t * 0.6) * 0.5, -27);
    }
    if (overdriveLightRef.current) {
      overdriveLightRef.current.intensity = isPhase2
        ? 22 + Math.sin(t * 8.5) * 10
        : 10;
    }
  });

  const conduitColor: [number, number, number] = isPhase2
    ? [0.25, 2.8, 1.1]
    : [0.3, 2.0, 2.8];

  return (
    <group>
      {/* ================================================================ */}
      {/* REFLECTIVE MACHINED TITANIUM & HEX-CARBON COMMAND BRIDGE DECK    */}
      {/* ================================================================ */}
      <mesh
        position={[0, -0.5, -2.5]}
        material={titaniumDeckMat}
        receiveShadow>
        <boxGeometry args={[5.4, 1.0, 22]} />
      </mesh>

      {/* Recessed Centerline Optical Conduit Strip */}
      <mesh position={[0, 0.008, -2.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.14, 21]} />
        <meshBasicMaterial
          color={isPhase2 ? [0.25, 2.5, 0.95] : [0.22, 1.5, 2.2]}
          transparent
          opacity={0.75}
          toneMapped={false}
        />
      </mesh>

      {/* Chamfered Deck Edge Curbing, Glowing Power Strips & Holographic Railings */}
      {([-1, 1] as const).map((side) => {
        const edgeX = side * 2.66;
        return (
          <group key={side} position={[edgeX, 0, -2.5]}>
            {/* Chamfered Armored Edge Curb */}
            <mesh position={[0, 0.08, 0]} material={brushedTrimMat} castShadow>
              <boxGeometry args={[0.32, 0.16, 22]} />
            </mesh>
            {/* Luminous Conduit Strip */}
            <mesh position={[-side * 0.14, 0.11, 0]}>
              <boxGeometry args={[0.08, 0.07, 21.8]} />
              <meshBasicMaterial color={conduitColor} toneMapped={false} />
            </mesh>
            {/* Angled Sci-Fi Bridge Stanchions & Energy Guard Rails */}
            {[-8.8, -5.0, -1.2, 2.6].map((sz) => (
              <group key={sz} position={[side * 0.05, 0.56, sz]}>
                <mesh
                  rotation={[0, 0, side * -0.14]}
                  material={brushedTrimMat}
                  castShadow>
                  <boxGeometry args={[0.12, 1.08, 0.18]} />
                </mesh>
                <mesh position={[0, 0.42, 0]}>
                  <boxGeometry args={[0.06, 0.14, 0.22]} />
                  <meshBasicMaterial color={conduitColor} toneMapped={false} />
                </mesh>
              </group>
            ))}
            {/* Dual Translucent Energy Guardrail Beams */}
            {[0.68, 1.0].map((ry) => (
              <mesh key={ry} position={[side * 0.11, ry, 0]}>
                <boxGeometry args={[0.032, 0.032, 21.5]} />
                <meshBasicMaterial
                  color={isPhase2 ? '#34d399' : '#38bdf8'}
                  transparent
                  opacity={0.72}
                />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Angled Flanking Tactical Command Decks & 3D Holographic Consoles */}
      <TacticalHoloConsole
        position={[-4.2, 0, -4.6]}
        side={-1}
        isPhase2={isPhase2}
        hullMat={armoredHullMat}
        trimMat={brushedTrimMat}
      />
      <TacticalHoloConsole
        position={[4.2, 0, -4.6]}
        side={1}
        isPhase2={isPhase2}
        hullMat={armoredHullMat}
        trimMat={brushedTrimMat}
      />
      <TacticalHoloConsole
        position={[-4.3, 0, -8.8]}
        side={-1}
        isPhase2={isPhase2}
        hullMat={armoredHullMat}
        trimMat={brushedTrimMat}
      />
      <TacticalHoloConsole
        position={[4.3, 0, -8.8]}
        side={1}
        isPhase2={isPhase2}
        hullMat={armoredHullMat}
        trimMat={brushedTrimMat}
      />
      {/* Side Catwalk Sub-Platforms beneath Consoles */}
      {[-4.25, 4.25].map((cx) => (
        <mesh
          key={cx}
          position={[cx, -0.32, -6.5]}
          material={armoredHullMat}
          receiveShadow>
          <boxGeometry args={[2.6, 0.64, 14]} />
        </mesh>
      ))}

      {/* ================================================================ */}
      {/* CURVED ARMORED BRIDGE RIBS & OVERHEAD GYROSCOPE REACTOR CORE     */}
      {/* ================================================================ */}
      {[-12.5, -7.8, -3.1, 1.6].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh geometry={bridgeRibGeo} material={armoredHullMat} castShadow />
          {/* Glowing Vertical Conduit Rib Strips */}
          {[-7.55, 7.55].map((rx) => (
            <mesh key={rx} position={[rx, 2.8, 0]}>
              <boxGeometry args={[0.1, 8.8, 0.16]} />
              <meshBasicMaterial color={conduitColor} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Multi-Ring Counter-Rotating Gyroscope Reactor Core in the Forward Bay */}
      <group position={[0, 5.4, -15.5]}>
        <mesh ref={gyroRing1} material={brushedTrimMat}>
          <torusGeometry args={[4.4, 0.24, 12, 38]} />
        </mesh>
        <mesh ref={gyroRing2}>
          <torusGeometry args={[3.4, 0.11, 10, 36]} />
          <meshBasicMaterial
            color={isPhase2 ? [0.2, 2.8, 1.1] : [0.25, 1.85, 2.6]}
            toneMapped={false}
          />
        </mesh>
        <mesh ref={gyroRing3} material={armoredHullMat}>
          <torusGeometry args={[2.5, 0.14, 10, 32]} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.92, 22, 18]} />
          <meshBasicMaterial
            color={isPhase2 ? [0.65, 3.0, 1.45] : [1.85, 2.2, 1.25]}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          ref={overdriveLightRef}
          color={isPhase2 ? '#34d399' : '#38bdf8'}
          intensity={14}
          distance={30}
          decay={1.4}
        />
      </group>

      {/* ================================================================ */}
      {/* PANORAMIC DEEP-SPACE VISTA (NEBULA, RINGED PLANET, SHOOTING STARS)*/}
      {/* ================================================================ */}
      {/* Rich Deep-Space Nebula Sky Backdrop */}
      <mesh position={[0, 5.0, -48]} renderOrder={-2}>
        <planeGeometry args={[128, 64]} />
        <meshBasicMaterial
          map={nebulaTex}
          fog={false}
          depthWrite={false}
        />
      </mesh>

      {/* Slowly Rotating Ringed Sapphire Planet with Atmospheric Halo */}
      <group position={[10.5, 5.8, -36]}>
        <mesh ref={planetRef}>
          <sphereGeometry args={[5.4, 36, 28]} />
          <meshStandardMaterial
            map={planetTex}
            emissive="#124066"
            emissiveIntensity={0.48}
            roughness={0.72}
            metalness={0.05}
            fog={false}
          />
        </mesh>
        {/* Tilted Luminous Ice-Crystal Planetary Rings */}
        <mesh rotation={[Math.PI * 0.42, 0.25, -0.32]}>
          <ringGeometry args={[6.8, 10.6, 56]} />
          <meshBasicMaterial
            color="#a5d8f3"
            transparent
            opacity={0.42}
            side={THREE.DoubleSide}
            fog={false}
          />
        </mesh>
        <mesh rotation={[Math.PI * 0.42, 0.25, -0.32]}>
          <ringGeometry args={[7.4, 8.2, 56]} />
          <meshBasicMaterial
            color="#e0f2fe"
            transparent
            opacity={0.58}
            side={THREE.DoubleSide}
            fog={false}
          />
        </mesh>
      </group>

      {/* Distant Illuminated Orbital Station Trusses & Drifting Patrol Beacon */}
      <group position={[-13.5, 2.2, -26]} rotation={[0, 0.22, 0.14]}>
        <mesh material={armoredHullMat}>
          <boxGeometry args={[1.4, 14, 1.4]} />
        </mesh>
        <mesh position={[3.2, 2.5, 0]} material={armoredHullMat}>
          <boxGeometry args={[7.2, 0.85, 0.85]} />
        </mesh>
        {[-3, 0, 3, 6].map((by) => (
          <mesh key={by} position={[0.75, by, 0.75]}>
            <sphereGeometry args={[0.16, 10, 10]} />
            <meshBasicMaterial color={[2.5, 0.45, 0.45]} toneMapped={false} fog={false} />
          </mesh>
        ))}
      </group>
      <group ref={patrolGroupRef} position={[-12, 5.4, -27]}>
        <mesh>
          <boxGeometry args={[0.9, 0.22, 0.32]} />
          <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} fog={false} />
        </mesh>
        <mesh position={[-0.52, 0, 0]}>
          <sphereGeometry args={[0.12, 10, 10]} />
          <meshBasicMaterial color={[0.4, 2.2, 3.0]} toneMapped={false} fog={false} />
        </mesh>
        <mesh position={[0.5, 0, 0]}>
          <sphereGeometry args={[0.09, 8, 8]} />
          <meshBasicMaterial color={[2.8, 0.6, 0.4]} toneMapped={false} fog={false} />
        </mesh>
      </group>

      {/* Deep-Space Background Shooting Stars (strictly behind viewport, never over titanium deck) */}
      <BackgroundShootingStars />

      {/* Sweeping Volumetric Overhead Station Spotlights */}
      <SweepingBridgeSpotlights
        isPhase2={isPhase2}
        lightingMode={lightingMode}
      />
    </group>
  );
}
