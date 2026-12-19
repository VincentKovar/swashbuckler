// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getBookSpineTexture,
  getCelestialOrbTexture,
  getGildedMetalMaps,
  getLibraryCarpetTexture,
  getLibraryParquetMaps,
  getStainedGlassTexture,
  getWeatheredCourtyardWallMaps,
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

const _motePos = new THREE.Vector3();
const _moteQuat = new THREE.Quaternion();
const _moteScale = new THREE.Vector3();
const _moteMat = new THREE.Matrix4();

const BEAM_MOTE_COUNT = 130;

/**
 * Highly Detailed Victorian Brass Wall Gaslight Sconce:
 * Sculpted rosette backplate, curved S-scroll brass gas pipe with turncock valve,
 * fluted brass gallery collar, translucent etched tulip glass hurricane globe,
 * and softly pulsing incandescent gas-mantle flame.
 */
function OrnateGaslightSconce({
  position,
  side,
  intensity,
  brassMat,
}: {
  position: [number, number, number];
  side: -1 | 1;
  intensity: number;
  brassMat: THREE.Material;
}) {
  const mantleRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const phase = useMemo(
    () => position[0] * 1.9 + position[2] * 2.7,
    [position],
  );

  const {pipeGeo, globeGeo, collarGeo} = useMemo(() => {
    const dir = -side; // points inward into the library hall
    const pipe = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(dir * 0.16, -0.08, 0),
        new THREE.Vector3(dir * 0.34, -0.02, 0),
        new THREE.Vector3(dir * 0.42, 0.14, 0),
      ]),
      24,
      0.018,
      10,
      false,
    );

    // Fluted Victorian etched tulip hurricane glass shade (LatheGeometry)
    const globe = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.055, 0.0),
        new THREE.Vector2(0.088, 0.05),
        new THREE.Vector2(0.115, 0.14),
        new THREE.Vector2(0.104, 0.24),
        new THREE.Vector2(0.128, 0.33), // flared scalloped rim
        new THREE.Vector2(0.122, 0.34),
      ],
      24,
    );
    globe.computeVertexNormals();

    // Decorative turned brass gallery cup & finial beneath globe
    const collar = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, -0.09),
        new THREE.Vector2(0.024, -0.06),
        new THREE.Vector2(0.018, -0.03),
        new THREE.Vector2(0.068, 0.0),
        new THREE.Vector2(0.082, 0.026),
        new THREE.Vector2(0.06, 0.04),
      ],
      20,
    );
    collar.computeVertexNormals();

    return {pipeGeo: pipe, globeGeo: globe, collarGeo: collar};
  }, [side]);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const pulse =
      1 + Math.sin(t * 9.5 + phase) * 0.08 + Math.sin(t * 17.5 + phase) * 0.04;
    if (lightRef.current) {
      lightRef.current.intensity = intensity * pulse;
    }
    if (mantleRef.current) {
      mantleRef.current.scale.set(
        0.96 + Math.sin(t * 13 + phase) * 0.05,
        0.92 + Math.sin(t * 16 + phase) * 0.12,
        0.96 + Math.cos(t * 13 + phase) * 0.05,
      );
    }
  });

  const dir = -side;
  return (
    <group position={position}>
      {/* Sculpted Victorian Brass Wall Rosette Backplate */}
      <mesh
        rotation={[0, 0, Math.PI / 2]}
        material={brassMat}
        castShadow>
        <cylinderGeometry args={[0.14, 0.16, 0.04, 20]} />
      </mesh>
      <mesh
        position={[dir * 0.03, 0, 0]}
        rotation={[0, Math.PI / 2, 0]}
        material={brassMat}>
        <torusGeometry args={[0.125, 0.016, 10, 24]} />
      </mesh>

      {/* Curved S-Scroll Brass Gas Pipe & Gas Valve Turncock Key */}
      <mesh geometry={pipeGeo} material={brassMat} castShadow />
      <mesh
        position={[dir * 0.28, -0.04, 0.045]}
        rotation={[Math.PI / 2, 0, 0]}
        material={brassMat}>
        <cylinderGeometry args={[0.012, 0.012, 0.06, 8]} />
      </mesh>
      <mesh position={[dir * 0.28, -0.04, 0.075]} material={brassMat}>
        <boxGeometry args={[0.06, 0.016, 0.012]} />
      </mesh>

      {/* Burner Gallery, Glowing Gas Mantle & Translucent Frosted Tulip Shade */}
      <group position={[dir * 0.42, 0.14, 0]}>
        <mesh geometry={collarGeo} material={brassMat} castShadow />
        {/* Bright incandescent gas mantle core */}
        <mesh ref={mantleRef} position={[0, 0.13, 0]}>
          <capsuleGeometry args={[0.036, 0.08, 10, 16]} />
          <meshBasicMaterial color={[2.8, 2.05, 0.95]} toneMapped={false} />
        </mesh>
        {/* Frosted clearcoat glass tulip hurricane globe */}
        <mesh geometry={globeGeo} position={[0, 0.015, 0]}>
          <meshPhysicalMaterial
            color="#fff6e0"
            emissive="#f59e0b"
            emissiveIntensity={0.35}
            transparent
            opacity={0.56}
            roughness={0.22}
            metalness={0.05}
            clearcoat={1.0}
            clearcoatRoughness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight
          ref={lightRef}
          color="#ffbe68"
          intensity={intensity}
          distance={16}
          decay={1.45}
          position={[0, 0.18, 0]}
          castShadow={false}
        />
      </group>
    </group>
  );
}

/**
 * Interactive-looking Celestial Armillary & Swirling Arcane Astral Orb
 * resting on the Scholar's Reading Table (counter-rotating gilded meridian rings,
 * orbiting tiny brass planetary spheres, glowing nebula core & crystal shell).
 */
function CelestialArmillaryOrb({
  position,
  brassMat,
  oakMat,
}: {
  position: [number, number, number];
  brassMat: THREE.Material;
  oakMat: THREE.Material;
}) {
  const orbRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const ring3Ref = useRef<THREE.Group>(null);
  const orbTex = useMemo(() => getCelestialOrbTexture(), []);

  const standGeo = useMemo(() => {
    const g = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.22, 0.01),
        new THREE.Vector2(0.18, 0.055),
        new THREE.Vector2(0.065, 0.095),
        new THREE.Vector2(0.048, 0.18),
        new THREE.Vector2(0.095, 0.22),
        new THREE.Vector2(0.06, 0.24),
      ],
      24,
    );
    g.computeVertexNormals();
    return g;
  }, []);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);
    if (orbRef.current) {
      orbRef.current.rotation.y += dt * 0.35;
      orbRef.current.position.y = 0.56 + Math.sin(t * 2.1) * 0.016;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.y = t * 0.52;
      ring1Ref.current.rotation.x = 0.42 + Math.sin(t * 0.7) * 0.12;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y = -t * 0.74;
      ring2Ref.current.rotation.z = 0.65 + Math.cos(t * 0.8) * 0.14;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = t * 0.92;
      ring3Ref.current.rotation.y = 0.5;
    }
  });

  return (
    <group position={position}>
      {/* Turned Oak & Brass Pedestal */}
      <mesh geometry={standGeo} material={oakMat} castShadow />
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
        <torusGeometry args={[0.195, 0.014, 10, 26]} />
      </mesh>
      {/* Brass Meridian Cradle Semi-Arc */}
      <mesh position={[0, 0.56, 0]} rotation={[0, 0.4, 0]} material={brassMat}>
        <torusGeometry args={[0.37, 0.016, 10, 32, Math.PI * 1.15]} />
      </mesh>

      {/* Levitating Swirling Celestial Star-Chart Core + Clearcoat Crystal Shell */}
      <mesh ref={orbRef} position={[0, 0.56, 0]}>
        <sphereGeometry args={[0.23, 30, 24]} />
        <meshStandardMaterial
          map={orbTex}
          emissive="#38bdf8"
          emissiveMap={orbTex}
          emissiveIntensity={1.15}
          roughness={0.18}
          metalness={0.22}
        />
        {/* Outer Glossy Crystal Glass Envelope */}
        <mesh>
          <sphereGeometry args={[0.246, 26, 20]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.26}
            roughness={0.04}
            metalness={0.05}
            clearcoat={1.0}
            clearcoatRoughness={0.04}
          />
        </mesh>
      </mesh>

      {/* 3 Counter-Rotating Engraved Brass Armillary Rings with Orbiting Mini-Planets */}
      <group ref={ring1Ref} position={[0, 0.56, 0]}>
        <mesh material={brassMat}>
          <torusGeometry args={[0.32, 0.01, 10, 36]} />
        </mesh>
        <mesh position={[0.32, 0, 0]}>
          <sphereGeometry args={[0.028, 12, 10]} />
          <meshBasicMaterial color={[2.5, 1.9, 0.55]} toneMapped={false} />
        </mesh>
      </group>

      <group ref={ring2Ref} position={[0, 0.56, 0]}>
        <mesh material={brassMat}>
          <torusGeometry args={[0.36, 0.0085, 10, 36]} />
        </mesh>
        <mesh position={[-0.36, 0, 0]}>
          <sphereGeometry args={[0.024, 12, 10]} />
          <meshBasicMaterial color={[0.5, 2.2, 2.8]} toneMapped={false} />
        </mesh>
      </group>

      <group ref={ring3Ref} position={[0, 0.56, 0]}>
        <mesh material={brassMat}>
          <torusGeometry args={[0.28, 0.0075, 10, 32]} />
        </mesh>
      </group>

      {/* Subtle Mystical Cyan-Gold Glow illuminating the Scholar's Desk */}
      <pointLight
        color="#7dd3fc"
        intensity={7.5}
        distance={6.5}
        decay={1.8}
        position={[0, 0.62, 0.15]}
      />
    </group>
  );
}

/**
 * Glowing Colored Stained-Glass Sunbeams & Lazily Drifting Sunbeam Dust Motes.
 */
function StainedGlassSunbeamsAndDust({
  lightingMode,
}: {
  lightingMode: LightingMode;
}) {
  const beamsRef = useRef<THREE.Group>(null);
  const motesRef = useRef<THREE.InstancedMesh>(null);

  const beamTex = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const gH = ctx.createLinearGradient(0, 0, w, 0);
    gH.addColorStop(0, 'rgba(255,255,255,0)');
    gH.addColorStop(0.25, 'rgba(255,250,235,0.42)');
    gH.addColorStop(0.5, 'rgba(255,253,245,0.92)');
    gH.addColorStop(0.75, 'rgba(255,250,235,0.42)');
    gH.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gV = ctx.createLinearGradient(0, 0, 0, h);
    gV.addColorStop(0, 'rgba(255,255,255,0)');
    gV.addColorStop(0.12, 'rgba(255,255,255,0.96)');
    gV.addColorStop(0.72, 'rgba(255,255,255,0.45)');
    gV.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const motes = useMemo(() => {
    const rng = mulberry32(3197);
    return Array.from({length: BEAM_MOTE_COUNT}, () => ({
      x: (rng() - 0.5) * 7.6,
      y: 0.4 + rng() * 5.6,
      z: -9.0 + rng() * 9.5,
      speed: 0.16 + rng() * 0.34,
      phase: rng() * Math.PI * 2,
      scale: 0.015 + rng() * 0.024,
    }));
  }, []);

  useLayoutEffect(() => {
    const mesh = motesRef.current;
    if (!mesh) return;
    motes.forEach((m, i) => {
      _motePos.set(m.x, m.y, m.z);
      _moteScale.setScalar(m.scale);
      _moteMat.compose(_motePos, _moteQuat, _moteScale);
      mesh.setMatrixAt(i, _moteMat);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [motes]);

  const baseOpacity =
    lightingMode === 'midnight'
      ? 0.12
      : lightingMode === 'fog'
        ? 0.15
        : 0.18;

  const beams = useMemo(
    () => [
      // Central radiant golden amber stained-glass sunbeam streaming down onto the carpet
      {
        pos: [0, 3.6, -5.6] as [number, number, number],
        rot: [0.58, 0, 0] as [number, number, number],
        size: [2.5, 10.6] as [number, number],
        color: lightingMode === 'midnight' ? '#a5c8ff' : '#ffd26a',
        mult: 1.15,
      },
      // Left sapphire-blue stained-glass sunbeam
      {
        pos: [-2.45, 3.55, -5.8] as [number, number, number],
        rot: [0.56, 0.16, 0.12] as [number, number, number],
        size: [2.1, 10.2] as [number, number],
        color: '#60a5fa',
        mult: 0.92,
      },
      // Right ruby-amber stained-glass sunbeam
      {
        pos: [2.45, 3.55, -5.8] as [number, number, number],
        rot: [0.56, -0.16, -0.12] as [number, number, number],
        size: [2.1, 10.2] as [number, number],
        color: lightingMode === 'midnight' ? '#c084fc' : '#fb923c',
        mult: 0.92,
      },
      // High rose-window golden crown beam cascading down center hall
      {
        pos: [0, 4.9, -4.4] as [number, number, number],
        rot: [0.68, 0.25, 0] as [number, number, number],
        size: [3.2, 11.4] as [number, number],
        color: lightingMode === 'midnight' ? '#93c5fd' : '#fde68a',
        mult: 0.78,
      },
    ],
    [lightingMode],
  );

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const g = beamsRef.current;
    if (g) {
      for (let i = 0; i < g.children.length; i++) {
        const m = g.children[i] as THREE.Mesh;
        const mat = m.material as THREE.MeshBasicMaterial;
        const spec = beams[i];
        if (mat && spec) {
          mat.opacity =
            baseOpacity *
            spec.mult *
            (0.9 + Math.sin(t * 0.55 + i * 1.4) * 0.1);
        }
      }
    }

    const mesh = motesRef.current;
    if (mesh) {
      for (let i = 0; i < BEAM_MOTE_COUNT; i++) {
        const m = motes[i];
        _motePos.set(
          m.x + Math.sin(t * m.speed + m.phase) * 0.34,
          m.y + Math.cos(t * m.speed * 0.7 + m.phase) * 0.28,
          m.z + Math.sin(t * m.speed * 0.5 + m.phase) * 0.22,
        );
        const twinkle = 0.72 + Math.sin(t * 2.4 + m.phase) * 0.28;
        _moteScale.setScalar(m.scale * twinkle);
        _moteMat.compose(_motePos, _moteQuat, _moteScale);
        mesh.setMatrixAt(i, _moteMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <group ref={beamsRef}>
        {beams.map((b, idx) => (
          <mesh key={idx} position={b.pos} rotation={b.rot} renderOrder={2}>
            <planeGeometry args={b.size} />
            <meshBasicMaterial
              map={beamTex}
              color={b.color}
              transparent
              opacity={baseOpacity * b.mult}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* Luminous Floating Golden Sunbeam Dust Motes */}
      <instancedMesh
        ref={motesRef}
        args={[undefined, undefined, BEAM_MOTE_COUNT]}
        frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color={lightingMode === 'midnight' ? '#dbeafe' : '#fde68a'}
          transparent
          opacity={0.78}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Instanced Hundreds of Highly Detailed Antique Leather-Bound Books
 * with gold-foil spine bands, varied heights/thicknesses, and organic tilts.
 */
function DetailedLibraryBooks({
  shelfZs,
}: {
  shelfZs: number[];
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const spineTex = useMemo(() => getBookSpineTexture(), []);

  const bookData = useMemo(() => {
    const rng = mulberry32(8421);
    const palette = [
      '#7f1d1d', // royal burgundy leather
      '#1e3a5f', // navy leather
      '#14532d', // emerald calfskin
      '#6b3410', // chestnut suede
      '#4c1d95', // imperial plum
      '#713f12', // ochre parchment
      '#3f2720', // dark mahogany
      '#881337', // burgundy velvet
      '#1f3b3a', // forest teal
    ];

    const list: {
      pos: THREE.Vector3;
      rot: THREE.Euler;
      scale: THREE.Vector3;
      color: THREE.Color;
    }[] = [];

    const shelfHeights = [0.68, 1.48, 2.28, 3.08, 4.18, 4.98, 5.78];

    for (const zCenter of shelfZs) {
      for (const side of [-1, 1] as const) {
        const shelfX = side * 4.35;
        for (const sy of shelfHeights) {
          let cursorZ = zCenter - 1.56;
          const endZ = zCenter + 1.52;
          while (cursorZ < endZ - 0.14) {
            // Occasional small shelf gap for authentic lived-in library shelves
            if (rng() < 0.08) {
              cursorZ += 0.14 + rng() * 0.14;
              continue;
            }
            const thickness = 0.065 + rng() * 0.075;
            const height = 0.34 + rng() * 0.24;
            const depth = 0.28 + rng() * 0.09;
            const tiltX = rng() < 0.11 ? (rng() - 0.5) * 0.24 : 0;

            list.push({
              pos: new THREE.Vector3(
                shelfX + (side < 0 ? 0.14 : -0.14) + (rng() - 0.5) * 0.04,
                sy + height * 0.5 + 0.04,
                cursorZ + thickness * 0.5,
              ),
              rot: new THREE.Euler(tiltX, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0),
              scale: new THREE.Vector3(thickness, height, depth),
              color: new THREE.Color(
                palette[Math.floor(rng() * palette.length)],
              ),
            });
            cursorZ += thickness + 0.008;
          }
        }
      }
    }
    return list;
  }, [shelfZs]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    bookData.forEach((b, idx) => {
      dummy.position.copy(b.pos);
      dummy.rotation.copy(b.rot);
      dummy.scale.copy(b.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, b.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [bookData]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, bookData.length]}
      frustumCulled={false}
      castShadow
      receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        map={spineTex}
        roughness={0.62}
        metalness={0.14}
      />
    </instancedMesh>
  );
}

/**
 * High-Poly Gothic Dark Academia Library (Bout 4 — Prof. Lafcadio):
 * - Polished dark herringbone parquet floor + ornate woven crimson/gold runner carpet
 * - Towering 2-story carved oak bookshelves with fluted pilasters, mezzanine balustrade gallery,
 *   brass rolling ladders, and hundreds of gold-embossed antique leather-bound books
 * - Sculpted Gothic pointed-arch lancet stained-glass windows + crowning Rose Window casting
 *   glowing volumetric colored sunbeams and lazily drifting golden dust motes
 * - Detailed Victorian brass wall gaslights with frosted etched tulip globes
 * - Carved scholar's reading desk holding an animated Celestial Armillary & Swirling Astral Orb
 */
export function GothicLibraryHighPoly({
  torchIntensity,
  lightingMode,
}: {
  torchIntensity: number;
  lightingMode: LightingMode;
}) {
  const parquetMaps = useMemo(() => getLibraryParquetMaps(), []);
  const carpetTex = useMemo(() => getLibraryCarpetTexture(), []);
  const stainedGlassTex = useMemo(() => getStainedGlassTexture(), []);
  const wallStoneMaps = useMemo(() => getWeatheredCourtyardWallMaps(), []);
  const brassMaps = useMemo(() => getGildedMetalMaps(), []);

  const parquetMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#a38063',
        map: parquetMaps.map,
        bumpMap: parquetMaps.bumpMap,
        bumpScale: 0.025,
        roughnessMap: parquetMaps.roughnessMap,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.55,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.25,
      }),
    [parquetMaps],
  );

  const carvedOakMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#341d11',
        map: parquetMaps.map,
        bumpMap: parquetMaps.bumpMap,
        bumpScale: 0.03,
        roughness: 0.68,
        metalness: 0.06,
      }),
    [parquetMaps],
  );

  const darkTrimOakMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#22120a',
        roughness: 0.62,
        metalness: 0.08,
      }),
    [],
  );

  const gothicStoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4b4550',
        map: wallStoneMaps.map,
        bumpMap: wallStoneMaps.bumpMap,
        bumpScale: 0.045,
        roughness: 0.88,
      }),
    [wallStoneMaps],
  );

  const agedBrassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#dfb04b',
        map: brassMaps.map,
        bumpMap: brassMaps.bumpMap,
        bumpScale: 0.014,
        metalness: 0.94,
        roughness: 0.22,
        clearcoat: 0.42,
        envMapIntensity: 1.75,
      }),
    [brassMaps],
  );

  // Sculpted Gothic Pointed-Arch Apse Wall with 3 Lancet Windows + Rose Window Cutout
  const archGeos = useMemo(() => {
    const wall = new THREE.Shape();
    wall.moveTo(-6.6, 0);
    wall.lineTo(6.6, 0);
    wall.lineTo(6.6, 9.2);
    wall.lineTo(-6.6, 9.2);
    wall.closePath();

    // 3 tall pointed Gothic lancet window cutouts
    for (const cx of [-2.85, 0, 2.85]) {
      const wHalf = cx === 0 ? 0.92 : 0.78;
      const baseH = 1.45;
      const springY = cx === 0 ? 4.9 : 4.5;
      const apexY = cx === 0 ? 6.15 : 5.65;
      const hole = new THREE.Path();
      hole.moveTo(cx - wHalf, baseH);
      hole.lineTo(cx - wHalf, springY);
      hole.quadraticCurveTo(cx - wHalf * 0.72, apexY - 0.35, cx, apexY);
      hole.quadraticCurveTo(cx + wHalf * 0.72, apexY - 0.35, cx + wHalf, springY);
      hole.lineTo(cx + wHalf, baseH);
      hole.closePath();
      wall.holes.push(hole);
    }

    // Crowning circular Gothic Rose Window cutout
    const roseHole = new THREE.Path();
    roseHole.absarc(0, 7.6, 1.15, 0, Math.PI * 2, true);
    wall.holes.push(roseHole);

    const apseGeo = new THREE.ExtrudeGeometry(wall, {
      depth: 1.0,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 24,
    });
    apseGeo.translate(0, 0, -0.5);
    apseGeo.computeVertexNormals();

    // Ribbed Pointed Gothic Vault Ceiling Arch
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-4.8, 6.2, 0),
      new THREE.Vector3(-3.4, 7.8, 0),
      new THREE.Vector3(0, 8.9, 0),
      new THREE.Vector3(3.4, 7.8, 0),
      new THREE.Vector3(4.8, 6.2, 0),
    ]);
    const vaultRibGeo = new THREE.TubeGeometry(ribCurve, 28, 0.2, 10, false);

    return {apseGeo, vaultRibGeo};
  }, []);

  const shelfZs = useMemo(() => [-6.6, -2.8, 1.0], []);

  return (
    <group>
      {/* Polished Herringbone Oak Parquet Floor */}
      <mesh
        position={[0, 0.002, -3]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={parquetMat}
        receiveShadow>
        <planeGeometry args={[28, 32]} />
      </mesh>

      {/* Ornate Woven Crimson & Gold Runner Carpet */}
      <mesh
        position={[0, 0.012, -2.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[3.5, 14.2]} />
        <meshStandardMaterial
          map={carpetTex}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Subtle Colored Stained-Glass Light Pools projected onto the Floor */}
      {[
        {pos: [0, 0.016, -4.8] as [number, number, number], col: '#fbbf24', r: 1.75},
        {pos: [-2.1, 0.016, -5.2] as [number, number, number], col: '#3b82f6', r: 1.35},
        {pos: [2.1, 0.016, -5.2] as [number, number, number], col: '#fb923c', r: 1.35},
      ].map((pool, i) => (
        <mesh
          key={i}
          position={pool.pos}
          rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[pool.r, 24]} />
          <meshBasicMaterial
            color={pool.col}
            transparent
            opacity={lightingMode === 'midnight' ? 0.1 : 0.16}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* ================================================================ */}
      {/* TOWERING 2-STORY CARVED OAK BOOKCASES, GALLERY & ROLLING LADDERS */}
      {/* ================================================================ */}
      {shelfZs.map((z) => (
        <React.Fragment key={z}>
          {([-1, 1] as const).map((side) => {
            const wallX = side * 4.95;
            const inner = -side;
            return (
              <group key={`${side}-${z}`} position={[wallX, 0, z]}>
                {/* Deep Carved Oak Cabinet Backboard */}
                <mesh
                  position={[0, 3.65, 0]}
                  material={darkTrimOakMat}
                  castShadow
                  receiveShadow>
                  <boxGeometry args={[1.05, 7.3, 3.7]} />
                </mesh>

                {/* Carved Plinth Base & Heavy Gothic Crown Cornice Molding */}
                <mesh
                  position={[inner * 0.25, 0.34, 0]}
                  material={carvedOakMat}
                  castShadow>
                  <boxGeometry args={[0.92, 0.68, 3.74]} />
                </mesh>
                <mesh
                  position={[inner * 0.35, 6.75, 0]}
                  material={carvedOakMat}
                  castShadow>
                  <boxGeometry args={[1.1, 0.42, 3.82]} />
                </mesh>
                <mesh position={[inner * 0.85, 6.58, 0]} material={agedBrassMat}>
                  <boxGeometry args={[0.06, 0.06, 3.8]} />
                </mesh>

                {/* Carved Fluted Oak Pilasters framing each Bay */}
                {[-1.78, 0, 1.78].map((pz) => (
                  <group key={pz} position={[inner * 0.56, 3.5, pz]}>
                    <mesh material={carvedOakMat} castShadow>
                      <boxGeometry args={[0.24, 6.4, 0.24]} />
                    </mesh>
                    {/* Brass Pilaster Capital Ring */}
                    <mesh position={[0, 2.95, 0]} material={agedBrassMat}>
                      <boxGeometry args={[0.28, 0.08, 0.28]} />
                    </mesh>
                  </group>
                ))}

                {/* 7 Tiered Oak Shelf Ledges (Lower + Mezzanine Upper Tiers) */}
                {[0.68, 1.48, 2.28, 3.08, 4.18, 4.98, 5.78].map((sy) => (
                  <mesh
                    key={sy}
                    position={[inner * 0.5, sy, 0]}
                    material={carvedOakMat}
                    receiveShadow>
                    <boxGeometry args={[0.56, 0.075, 3.55]} />
                  </mesh>
                ))}

                {/* Upper Mezzanine Gallery Walkway Balcony & Turned Balustrade */}
                <group position={[inner * 1.05, 3.82, 0]}>
                  <mesh material={carvedOakMat} castShadow receiveShadow>
                    <boxGeometry args={[1.15, 0.16, 3.82]} />
                  </mesh>
                  <mesh position={[inner * 0.48, 0.88, 0]} material={darkTrimOakMat}>
                    <boxGeometry args={[0.12, 0.1, 3.82]} />
                  </mesh>
                  {[-1.6, -1.05, -0.5, 0.05, 0.6, 1.15, 1.65].map((bz) => (
                    <mesh
                      key={bz}
                      position={[inner * 0.48, 0.45, bz]}
                      material={carvedOakMat}>
                      <cylinderGeometry args={[0.032, 0.04, 0.78, 10]} />
                    </mesh>
                  ))}
                </group>

                {/* Brass Rolling Ladder Rail */}
                <mesh
                  position={[inner * 0.82, 3.62, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={agedBrassMat}>
                  <cylinderGeometry args={[0.022, 0.022, 3.8, 10]} />
                </mesh>
              </group>
            );
          })}
        </React.Fragment>
      ))}

      {/* Lean-To Oak & Brass Rolling Library Ladders on Both Flanks */}
      {[
        {x: -3.72, z: -4.2, tilt: 0.18},
        {x: 3.72, z: -1.4, tilt: -0.18},
      ].map((ld, idx) => (
        <group
          key={idx}
          position={[ld.x, 1.85, ld.z]}
          rotation={[0, 0, ld.tilt]}>
          {[-0.22, 0.22].map((rz) => (
            <mesh key={rz} position={[0, 0, rz]} material={carvedOakMat} castShadow>
              <cylinderGeometry args={[0.026, 0.026, 3.75, 10]} />
            </mesh>
          ))}
          {[-1.5, -1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.3].map((ry) => (
            <mesh
              key={ry}
              position={[0, ry, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={agedBrassMat}>
              <cylinderGeometry args={[0.015, 0.015, 0.46, 8]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Hundreds of Detailed Gold-Foil Leather-Bound Antique Books */}
      <DetailedLibraryBooks shelfZs={shelfZs} />

      {/* ================================================================ */}
      {/* REAR GOTHIC STONE APSE, POINTED STAINED-GLASS LANCETS & ROSE     */}
      {/* ================================================================ */}
      <group position={[0, 0, -9.8]}>
        <mesh
          geometry={archGeos.apseGeo}
          material={gothicStoneMat}
          castShadow
          receiveShadow
        />

        {/* Radiant Backlit Stained Glass Panel behind all 3 Lancets & Rose Window */}
        <mesh position={[0, 4.9, -0.56]}>
          <planeGeometry args={[9.2, 7.8]} />
          <meshBasicMaterial
            map={stainedGlassTex}
            color={
              lightingMode === 'midnight'
                ? [0.75, 1.05, 1.6]
                : [1.45, 1.35, 1.15]
            }
            toneMapped={false}
          />
        </mesh>

        {/* Dark Stone Gothic Mullion Tracery Bars over the Stained Glass */}
        {[-2.85, 0, 2.85].map((wx) => (
          <group key={wx} position={[wx, 3.6, -0.18]}>
            <mesh material={darkTrimOakMat}>
              <boxGeometry args={[0.09, 4.5, 0.12]} />
            </mesh>
            <mesh position={[0, 0.5, 0]} material={darkTrimOakMat}>
              <boxGeometry args={[1.8, 0.09, 0.12]} />
            </mesh>
            <mesh position={[0, -0.9, 0]} material={darkTrimOakMat}>
              <boxGeometry args={[1.8, 0.09, 0.12]} />
            </mesh>
          </group>
        ))}

        {/* Rose Window Carved Stone Ring */}
        <mesh position={[0, 7.6, 0.46]} material={gothicStoneMat}>
          <torusGeometry args={[1.2, 0.12, 12, 32]} />
        </mesh>
      </group>

      {/* Ribbed Pointed Gothic Vaulted Ceiling Arches */}
      {[-8.2, -4.6, -1.0, 2.6].map((z) => (
        <mesh
          key={z}
          geometry={archGeos.vaultRibGeo}
          material={darkTrimOakMat}
          position={[0, 0, z]}
          castShadow
        />
      ))}
      <mesh position={[0, 8.95, -3.5]} material={darkTrimOakMat}>
        <boxGeometry args={[13, 0.45, 18]} />
      </mesh>

      {/* ================================================================ */}
      {/* CARVED SCHOLAR'S READING TABLE + CELESTIAL ARMILLARY ASTRAL ORB  */}
      {/* ================================================================ */}
      <group position={[2.85, 0, -6.1]} rotation={[0, -0.32, 0]}>
        {/* Carved Mahogany Study Desk Top & Moulded Apron */}
        <mesh position={[0, 0.88, 0]} material={carvedOakMat} castShadow receiveShadow>
          <boxGeometry args={[1.55, 0.1, 0.96]} />
        </mesh>
        <mesh position={[0, 0.78, 0]} material={darkTrimOakMat} castShadow>
          <boxGeometry args={[1.38, 0.14, 0.82]} />
        </mesh>
        {/* 4 Turned Fluted Desk Legs */}
        {[-0.64, 0.64].map((lx) =>
          [-0.36, 0.36].map((lz) => (
            <mesh
              key={`${lx}-${lz}`}
              position={[lx, 0.42, lz]}
              material={carvedOakMat}
              castShadow>
              <cylinderGeometry args={[0.055, 0.042, 0.84, 12]} />
            </mesh>
          )),
        )}

        {/* Open Illuminated Folio Manuscript & Stacked Books on Left Half of Desk */}
        <group position={[-0.38, 0.95, 0.1]} rotation={[0, 0.2, 0]}>
          <mesh position={[-0.14, 0.02, 0]} rotation={[0, 0, 0.1]}>
            <boxGeometry args={[0.26, 0.03, 0.34]} />
            <meshStandardMaterial color="#f5ebd1" roughness={0.85} />
          </mesh>
          <mesh position={[0.14, 0.02, 0]} rotation={[0, 0, -0.1]}>
            <boxGeometry args={[0.26, 0.03, 0.34]} />
            <meshStandardMaterial color="#f5ebd1" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.005, 0]}>
            <boxGeometry args={[0.56, 0.02, 0.38]} />
            <meshStandardMaterial color="#5e1622" roughness={0.75} />
          </mesh>
        </group>

        {/* Animated Celestial Armillary & Glowing Swirling Astral Orb */}
        <CelestialArmillaryOrb
          position={[0.3, 0.93, -0.05]}
          brassMat={agedBrassMat}
          oakMat={carvedOakMat}
        />
      </group>

      {/* Left-Side Carved Reading Lectern with Stacked Leather Tomes */}
      <group position={[-3.0, 0, -6.5]} rotation={[0, 0.38, 0]}>
        <mesh position={[0, 0.58, 0]} material={carvedOakMat} castShadow>
          <cylinderGeometry args={[0.1, 0.22, 1.16, 14]} />
        </mesh>
        <mesh
          position={[0, 1.18, 0]}
          rotation={[0.32, 0, 0]}
          material={carvedOakMat}
          castShadow>
          <boxGeometry args={[0.72, 0.06, 0.52]} />
        </mesh>
        <mesh position={[0, 1.24, 0.02]} rotation={[0.32, 0, 0]}>
          <boxGeometry args={[0.52, 0.04, 0.36]} />
          <meshStandardMaterial color="#f5ebd1" roughness={0.86} />
        </mesh>
      </group>

      {/* Detailed Victorian Brass Wall Gaslight Sconces */}
      <OrnateGaslightSconce
        position={[-4.22, 2.55, -4.6]}
        side={-1}
        intensity={torchIntensity * 0.95}
        brassMat={agedBrassMat}
      />
      <OrnateGaslightSconce
        position={[4.22, 2.55, -4.6]}
        side={1}
        intensity={torchIntensity * 0.95}
        brassMat={agedBrassMat}
      />
      <OrnateGaslightSconce
        position={[-4.22, 2.55, -8.3]}
        side={-1}
        intensity={torchIntensity * 0.85}
        brassMat={agedBrassMat}
      />
      <OrnateGaslightSconce
        position={[4.22, 2.55, -8.3]}
        side={1}
        intensity={torchIntensity * 0.85}
        brassMat={agedBrassMat}
      />

      {/* Glowing Stained-Glass Sunbeams & Floating Golden Dust Motes */}
      <StainedGlassSunbeamsAndDust lightingMode={lightingMode} />
    </group>
  );
}
