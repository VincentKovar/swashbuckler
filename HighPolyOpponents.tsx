// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {getSharedAnatomyGeos} from './AnatomicalGeometries';
import {
  getBrocadeVelvetMaps,
  getCarbonExoMaps,
  getChainmailMaps,
  getEtchedTrimMaps,
  getFurPeltMaps,
  getGildedMetalMaps,
  getHammeredSteelMaps,
  getStitchedLeatherMaps,
} from './PbrMaterials';
import type {KnightJointRefs} from './SirAldricHighPoly';
import type {OpponentId} from './types';

function useOpponentHeadgearGeometries() {
  return useMemo(() => {
    // 1. Cavalier Wide-Brimmed Hat (Duchess Isolde)
    const cavalierHat = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.38, 0.03),
        new THREE.Vector2(0.32, 0.008),
        new THREE.Vector2(0.22, 0.0),
        new THREE.Vector2(0.155, 0.015),
        new THREE.Vector2(0.142, 0.14),
        new THREE.Vector2(0.118, 0.175),
        new THREE.Vector2(0.0, 0.18),
      ],
      38,
    );
    cavalierHat.computeVertexNormals();

    // 2. Curved Venetian Domino Mask (Sculpted curved Lathe arc, zero raw cylinder)
    const dominoMask = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.125, -0.028),
        new THREE.Vector2(0.132, 0.0),
        new THREE.Vector2(0.128, 0.028),
      ],
      26,
      -0.82,
      1.64,
    );
    dominoMask.computeVertexNormals();

    // 3. Curved Tricorn Hat Crown & Scalloped Brim (Captain Vane)
    const tricornCrown = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.155, 0.0),
        new THREE.Vector2(0.142, 0.12),
        new THREE.Vector2(0.11, 0.16),
        new THREE.Vector2(0.0, 0.168),
      ],
      30,
    );
    tricornCrown.computeVertexNormals();

    const tricornShape = new THREE.Shape();
    tricornShape.moveTo(0, 0.34);
    tricornShape.quadraticCurveTo(0.24, 0.18, 0.31, -0.18);
    tricornShape.quadraticCurveTo(0, -0.26, -0.31, -0.18);
    tricornShape.quadraticCurveTo(-0.24, 0.18, 0, 0.34);
    const tricornBrim = new THREE.ExtrudeGeometry(tricornShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 4,
      curveSegments: 24,
    });
    tricornBrim.rotateX(Math.PI / 2);
    tricornBrim.computeVertexNormals();

    // 3b. Sculpted Contoured Large Leather Eyepatch (Captain Vane)
    const patchShape = new THREE.Shape();
    patchShape.moveTo(-0.046, 0.012);
    patchShape.quadraticCurveTo(-0.022, 0.042, 0.036, 0.03);
    patchShape.quadraticCurveTo(0.052, 0.008, 0.042, -0.024);
    patchShape.quadraticCurveTo(0.004, -0.046, -0.036, -0.03);
    patchShape.quadraticCurveTo(-0.054, -0.01, -0.046, 0.012);
    const eyepatchShield = new THREE.ExtrudeGeometry(patchShape, {
      depth: 0.01,
      bevelEnabled: true,
      bevelThickness: 0.009,
      bevelSize: 0.006,
      bevelSegments: 4,
      curveSegments: 20,
    });
    eyepatchShield.translate(0, 0, -0.005);
    eyepatchShield.computeVertexNormals();

    // 3c. Sleek Tapered Swashbuckler Chin Goatee (Captain Vane)
    const goateeShape = new THREE.Shape();
    goateeShape.moveTo(-0.036, 0.028);
    goateeShape.quadraticCurveTo(0, 0.018, 0.036, 0.028);
    goateeShape.quadraticCurveTo(0.042, -0.006, 0.026, -0.036);
    goateeShape.quadraticCurveTo(0, -0.058, -0.026, -0.036);
    goateeShape.quadraticCurveTo(-0.042, -0.006, -0.036, 0.028);
    const vaneGoatee = new THREE.ExtrudeGeometry(goateeShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 4,
      curveSegments: 18,
    });
    vaneGoatee.translate(0, 0, -0.011);
    vaneGoatee.computeVertexNormals();

    // 4. Forged Northern Crown Circlet (Warden Kael — contoured Lathe band, zero cylinder)
    const northernCrown = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.138, 0.0),
        new THREE.Vector2(0.145, 0.032),
        new THREE.Vector2(0.148, 0.068),
        new THREE.Vector2(0.136, 0.072),
      ],
      32,
    );
    northernCrown.computeVertexNormals();

    const hornL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.13, 0.08, 0.01),
        new THREE.Vector3(-0.22, 0.14, 0.04),
        new THREE.Vector3(-0.27, 0.24, 0.09),
        new THREE.Vector3(-0.23, 0.34, 0.12),
      ]),
      22,
      0.024,
      12,
      false,
    );
    const hornR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.13, 0.08, 0.01),
        new THREE.Vector3(0.22, 0.14, 0.04),
        new THREE.Vector3(0.27, 0.24, 0.09),
        new THREE.Vector3(0.23, 0.34, 0.12),
      ]),
      22,
      0.024,
      12,
      false,
    );

    // 5. Aerodynamic Sculpted Exo-Helmet & Curved Visor Band (Commander Kyron)
    const exoHelm = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.09, -0.12),
        new THREE.Vector2(0.118, -0.06),
        new THREE.Vector2(0.146, 0.01),
        new THREE.Vector2(0.154, 0.095),
        new THREE.Vector2(0.135, 0.17),
        new THREE.Vector2(0.088, 0.222),
        new THREE.Vector2(0.0, 0.242),
      ],
      38,
    );
    exoHelm.scale(0.95, 1.0, 1.15);
    exoHelm.computeVertexNormals();

    const exoVisor = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.124, -0.026),
        new THREE.Vector2(0.136, 0.0),
        new THREE.Vector2(0.13, 0.028),
      ],
      28,
      -0.9,
      1.8,
    );
    exoVisor.computeVertexNormals();

    // 6. Sculpted Exo-Waist Segmented Armor Belt
    const exoWaist = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.194, -0.09),
        new THREE.Vector2(0.184, 0.0),
        new THREE.Vector2(0.174, 0.09),
      ],
      32,
    );
    exoWaist.scale(1.07, 1.0, 0.78);
    exoWaist.computeVertexNormals();

    return {
      cavalierHat,
      dominoMask,
      tricornCrown,
      tricornBrim,
      eyepatchShield,
      vaneGoatee,
      northernCrown,
      hornL,
      hornR,
      exoHelm,
      exoVisor,
      exoWaist,
    };
  }, []);
}

/** Articulated Gloved / Armored Hand with full-scale 3-segment fingers + thumb proportioned to the palm */
function ArticulatedDuelistHand({
  palmGeo,
  material,
  closedGrip,
  isLeftHand = false,
  handScale = 1,
}: {
  palmGeo: THREE.BufferGeometry;
  material: THREE.Material;
  closedGrip: boolean;
  isLeftHand?: boolean;
  handScale?: number;
}) {
  const curl = closedGrip ? 0.95 : 0.34;
  const thumbSide = isLeftHand ? -1 : 1;
  const fingers = [
    {x: -0.037 * thumbSide, yOff: 0.0, len: 0.96, splay: 0.05 * thumbSide, curlAdd: 0.0},
    {x: -0.012 * thumbSide, yOff: 0.004, len: 1.08, splay: 0.012 * thumbSide, curlAdd: 0.03},
    {x: 0.013 * thumbSide, yOff: 0.001, len: 0.98, splay: -0.015 * thumbSide, curlAdd: 0.06},
    {x: 0.037 * thumbSide, yOff: -0.005, len: 0.78, splay: -0.06 * thumbSide, curlAdd: 0.1},
  ];

  return (
    <group scale={[handScale, handScale, handScale]}>
      <mesh geometry={palmGeo} material={material} castShadow />
      {/* 4 Articulated Fingers curling forward (+Z) around the hilt grip */}
      {fingers.map((f, idx) => {
        const seg1 = 0.031 * f.len;
        const seg2 = 0.024 * f.len;
        const seg3 = 0.018 * f.len;
        return (
          <group
            key={idx}
            position={[f.x, 0.056 + f.yOff, 0.005]}
            rotation={[curl + f.curlAdd, 0, closedGrip ? 0 : f.splay]}>
            <mesh position={[0, seg1 * 0.55, 0]} material={material} castShadow>
              <capsuleGeometry args={[0.0128, seg1, 8, 12]} />
            </mesh>
            <group position={[0, seg1 * 1.08, 0]} rotation={[curl * 0.85, 0, 0]}>
              <mesh position={[0, seg2 * 0.55, 0]} material={material} castShadow>
                <capsuleGeometry args={[0.0114, seg2, 8, 12]} />
              </mesh>
              <group position={[0, seg2 * 1.05, 0]} rotation={[curl * 0.7, 0, 0]}>
                <mesh position={[0, seg3 * 0.52, 0]} material={material} castShadow>
                  <capsuleGeometry args={[0.0098, seg3, 6, 10]} />
                </mesh>
              </group>
            </group>
          </group>
        );
      })}
      {/* Opposable Articulated Thumb curling over the fingers to seal the grip */}
      <group
        position={[-thumbSide * 0.048, 0.008, 0.014]}
        rotation={[0.42, -thumbSide * 0.35, -thumbSide * 0.62]}>
        <mesh position={[0, 0.022, 0]} material={material} castShadow>
          <capsuleGeometry args={[0.0138, 0.031, 8, 12]} />
        </mesh>
        <group position={[0, 0.041, 0]} rotation={[closedGrip ? 0.72 : 0.3, 0, 0]}>
          <mesh position={[0, 0.016, 0]} material={material} castShadow>
            <capsuleGeometry args={[0.0118, 0.023, 6, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** Sleek Translucent Holographic Cavalier Half-Cape rippling off Commander Kyron's left shoulder. */
function KyronHoloCape({isPhase2}: {isPhase2: boolean}) {
  const {geo, baseX, baseY} = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.46, 0.88, 10, 14);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const count = pos.count;
    const bx = new Float32Array(count);
    const by = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      bx[i] = pos.getX(i);
      by[i] = pos.getY(i);
    }
    return {geo: g, baseX: bx, baseY: by};
  }, []);

  const holoTex = useMemo(() => {
    const w = 128;
    const h = 256;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, 'rgba(110, 231, 183, 0.92)');
    grad.addColorStop(0.55, 'rgba(16, 185, 129, 0.56)');
    grad.addColorStop(0.88, 'rgba(52, 211, 153, 0.22)');
    grad.addColorStop(1.0, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle sci-fi horizontal telemetry scanlines & edge energy trim
    ctx.fillStyle = 'rgba(209, 250, 229, 0.25)';
    for (let y = 0; y < h; y += 8) {
      ctx.fillRect(0, y, w, 2);
    }
    ctx.fillStyle = 'rgba(167, 243, 208, 0.95)';
    ctx.fillRect(0, 0, 5, h * 0.88);
    ctx.fillRect(w - 5, 0, 5, h * 0.88);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      const x = baseX[i];
      const y = baseY[i];
      // Pinned along top shoulder edge (y = +0.44), fluttering freely downward & aft
      const v = (0.44 - y) / 0.88;
      const flutter =
        Math.sin(t * (isPhase2 ? 6.5 : 3.2) - v * 4.5 + x * 3.0) *
        0.065 *
        v;
      arr[i * 3 + 2] = -0.14 * v + flutter;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  });

  return (
    <mesh
      geometry={geo}
      position={[0.14, 0.16, -0.18]}
      rotation={[0.14, -0.22, -0.1]}>
      <meshBasicMaterial
        map={holoTex}
        color={isPhase2 ? [0.55, 2.85, 1.35] : [0.22, 1.8, 0.92]}
        transparent
        opacity={isPhase2 ? 0.62 : 0.44}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Rotating Emerald Plasma Containment Collar & Crackling Core Shimmer on Kyron's Blade. */
function KyronPlasmaEmitter({
  silverMat,
  isPhase2,
}: {
  silverMat: THREE.Material;
  isPhase2: boolean;
}) {
  const collarRef = useRef<THREE.Group>(null);
  const shimmerRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (collarRef.current) {
      collarRef.current.rotation.y = t * (isPhase2 ? 9.5 : 4.2);
    }
    if (shimmerRef.current) {
      const pulse = 1 + Math.sin(t * 28) * (isPhase2 ? 0.16 : 0.08);
      shimmerRef.current.scale.set(pulse, 1, pulse);
    }
  });

  return (
    <group>
      {/* Rotating Machined Containment Ring with 4 Emerald Emitter Nodes */}
      <group ref={collarRef} position={[0, 0.082, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={silverMat}>
          <torusGeometry args={[0.044, 0.007, 10, 22]} />
        </mesh>
        {[0, 1, 2, 3].map((idx) => {
          const ang = (idx * Math.PI) / 2;
          return (
            <mesh
              key={idx}
              position={[Math.cos(ang) * 0.046, 0, Math.sin(ang) * 0.046]}>
              <octahedronGeometry args={[0.011, 0]} />
              <meshBasicMaterial
                color={isPhase2 ? [0.7, 3.2, 1.5] : [0.25, 2.6, 0.95]}
                toneMapped={false}
              />
            </mesh>
          );
        })}
      </group>
      {/* Subtle Crackling Plasma Core Overdrive Shimmer Field */}
      <mesh ref={shimmerRef} position={[0, 0.68, 0]}>
        <cylinderGeometry args={[0.018, 0.024, 1.05, 8, 1, true]} />
        <meshBasicMaterial
          color={isPhase2 ? [0.55, 3.1, 1.35] : [0.18, 2.3, 0.85]}
          transparent
          opacity={isPhase2 ? 0.34 : 0.18}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

/** Subtle cold-vapor frost wisps rising continuously off Warden Kael's living Runic Frost Blade. */
function FrostBladeVapor({isPhase2}: {isPhase2: boolean}) {
  const groupRef = useRef<THREE.Group>(null);
  const wisps = useMemo(
    () => [
      {y: 0.25, x: -0.025, phase: 0.0, speed: 1.5},
      {y: 0.48, x: 0.028, phase: 1.4, speed: 1.7},
      {y: 0.72, x: -0.022, phase: 2.7, speed: 1.6},
      {y: 0.96, x: 0.02, phase: 4.1, speed: 1.8},
      {y: 1.14, x: 0.0, phase: 5.2, speed: 1.9},
    ],
    [],
  );

  useFrame(({clock}) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < g.children.length; i++) {
      const m = g.children[i] as THREE.Mesh;
      const w = wisps[i];
      const cyc = (t * w.speed + w.phase) % 1;
      m.position.set(
        w.x + Math.sin(t * 3.5 + w.phase) * 0.028,
        w.y + cyc * 0.24,
        Math.cos(t * 3.0 + w.phase) * 0.024,
      );
      const s = Math.sin(cyc * Math.PI) * (isPhase2 ? 0.056 : 0.038);
      m.scale.setScalar(Math.max(0.004, s));
    }
  });

  return (
    <group ref={groupRef}>
      {wisps.map((w, idx) => (
        <mesh key={idx} position={[w.x, w.y, 0]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshBasicMaterial
            color={isPhase2 ? [0.6, 2.2, 3.0] : '#bae6fd'}
            transparent
            opacity={isPhase2 ? 0.42 : 0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={!isPhase2}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * High-Poly Articulated Anatomical Duelist Rigs for Opponents 2 through 6:
 * Strictly zero blocky cubes or primitive cylinders anywhere on body or weapon.
 */
export function HighPolyDuelistRig({
  id,
  swordArmRef,
  jointsRef,
  isPhase2 = false,
}: {
  id: Exclude<OpponentId, 'aldric'>;
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
  isPhase2?: boolean;
}) {
  const shared = useMemo(() => getSharedAnatomyGeos(), []);
  const headGeo = useOpponentHeadgearGeometries();
  const steel = useMemo(() => getHammeredSteelMaps(), []);
  const gold = useMemo(() => getGildedMetalMaps(), []);
  const etched = useMemo(() => getEtchedTrimMaps(), []);
  const leather = useMemo(() => getStitchedLeatherMaps(), []);
  const fabric = useMemo(() => getBrocadeVelvetMaps(), []);
  const chainmail = useMemo(() => getChainmailMaps(), []);
  const fur = useMemo(() => getFurPeltMaps(), []);
  const carbon = useMemo(() => getCarbonExoMaps(), []);

  const mats = useMemo(() => {
    const steelBlade = new THREE.MeshPhysicalMaterial({
      color: '#edf3fa',
      map: steel.map,
      bumpMap: steel.bumpMap,
      bumpScale: 0.007,
      roughnessMap: steel.roughnessMap,
      metalness: 0.98,
      roughness: 0.14,
      clearcoat: 0.58,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.9,
    });

    const etchedGold = new THREE.MeshPhysicalMaterial({
      color: '#efc155',
      map: etched.map,
      bumpMap: etched.bumpMap,
      bumpScale: 0.015,
      roughnessMap: etched.roughnessMap,
      metalness: 0.94,
      roughness: 0.24,
      clearcoat: 0.42,
      envMapIntensity: 1.7,
      side: THREE.DoubleSide,
    });

    const darkLeather = new THREE.MeshPhysicalMaterial({
      color: id === 'vane' ? '#5e3820' : '#3a2216',
      map: leather.map,
      bumpMap: leather.bumpMap,
      bumpScale: 0.018,
      roughnessMap: leather.roughnessMap,
      metalness: 0.06,
      roughness: 0.56,
      clearcoat: 0.14,
      envMapIntensity: 0.85,
    });

    const bootMat =
      id === 'kyron'
        ? new THREE.MeshPhysicalMaterial({
            color: '#1e293b',
            map: carbon.map,
            bumpMap: carbon.bumpMap,
            bumpScale: 0.018,
            roughnessMap: carbon.roughnessMap,
            metalness: 0.88,
            roughness: 0.26,
            clearcoat: 0.45,
            envMapIntensity: 1.6,
          })
        : id === 'kael'
          ? new THREE.MeshPhysicalMaterial({
              color: '#475569',
              map: steel.map,
              bumpMap: steel.bumpMap,
              bumpScale: 0.016,
              roughnessMap: steel.roughnessMap,
              metalness: 0.86,
              roughness: 0.34,
              clearcoat: 0.28,
              envMapIntensity: 1.45,
            })
          : darkLeather;

    const mainGarment =
      id === 'isolde'
        ? new THREE.MeshPhysicalMaterial({
            color: '#2e1a4a',
            map: fabric.map,
            bumpMap: fabric.bumpMap,
            bumpScale: 0.016,
            roughnessMap: fabric.roughnessMap,
            roughness: 0.78,
            metalness: 0.08,
            sheen: 0.65,
            sheenColor: new THREE.Color('#6b3fa0'),
            side: THREE.DoubleSide,
          })
        : id === 'vane'
          ? new THREE.MeshPhysicalMaterial({
              color: '#52301b',
              map: leather.map,
              bumpMap: leather.bumpMap,
              bumpScale: 0.022,
              roughnessMap: leather.roughnessMap,
              roughness: 0.64,
              metalness: 0.08,
              clearcoat: 0.12,
              side: THREE.DoubleSide,
            })
          : id === 'lafcadio'
            ? new THREE.MeshPhysicalMaterial({
                color: '#4a1826',
                map: fabric.map,
                bumpMap: fabric.bumpMap,
                bumpScale: 0.018,
                roughnessMap: fabric.roughnessMap,
                roughness: 0.8,
                metalness: 0.06,
                sheen: 0.55,
                sheenColor: new THREE.Color('#8c2f47'),
                side: THREE.DoubleSide,
              })
            : id === 'kael'
              ? new THREE.MeshPhysicalMaterial({
                  color: '#465466',
                  map: steel.map,
                  bumpMap: steel.bumpMap,
                  bumpScale: 0.02,
                  roughnessMap: steel.roughnessMap,
                  metalness: 0.88,
                  roughness: 0.32,
                  clearcoat: 0.3,
                  envMapIntensity: 1.5,
                })
              : new THREE.MeshPhysicalMaterial({
                  color: '#243244',
                  map: carbon.map,
                  bumpMap: carbon.bumpMap,
                  bumpScale: 0.018,
                  roughnessMap: carbon.roughnessMap,
                  metalness: 0.9,
                  roughness: 0.24,
                  clearcoat: 0.52,
                  clearcoatRoughness: 0.16,
                  envMapIntensity: 1.7,
                });

    const secondaryCloth =
      id === 'isolde'
        ? new THREE.MeshStandardMaterial({
            color: '#9f1239',
            map: fabric.map,
            bumpMap: fabric.bumpMap,
            bumpScale: 0.014,
            roughness: 0.78,
            side: THREE.DoubleSide,
          })
        : id === 'vane'
          ? new THREE.MeshStandardMaterial({
              color: '#8f1d1d',
              map: fabric.map,
              bumpMap: fabric.bumpMap,
              bumpScale: 0.014,
              roughness: 0.85,
              side: THREE.DoubleSide,
            })
          : id === 'lafcadio'
            ? new THREE.MeshStandardMaterial({
                color: '#1f1a22',
                map: fabric.map,
                bumpMap: fabric.bumpMap,
                bumpScale: 0.014,
                roughness: 0.82,
                side: THREE.DoubleSide,
              })
            : id === 'kael'
              ? new THREE.MeshPhysicalMaterial({
                  color: '#8492a6',
                  map: chainmail.map,
                  bumpMap: chainmail.bumpMap,
                  bumpScale: 0.032,
                  roughnessMap: chainmail.roughnessMap,
                  metalness: 0.82,
                  roughness: 0.46,
                  envMapIntensity: 1.2,
                })
              : new THREE.MeshPhysicalMaterial({
                  color: '#111827',
                  metalness: 0.78,
                  roughness: 0.42,
                  envMapIntensity: 1.2,
                });

    const furMat = new THREE.MeshStandardMaterial({
      color: '#d6d3cd',
      map: fur.map,
      bumpMap: fur.bumpMap,
      bumpScale: 0.035,
      roughnessMap: fur.roughnessMap,
      roughness: 0.95,
    });

    const skinMat = new THREE.MeshPhysicalMaterial({
      color:
        id === 'isolde'
          ? '#f0c8b0'
          : id === 'vane'
            ? '#d39b74'
            : id === 'lafcadio'
              ? '#edd0ba'
              : '#dfb79c',
      roughness: 0.56,
      metalness: 0.02,
      clearcoat: 0.06,
      clearcoatRoughness: 0.65,
    });

    const silverMat = new THREE.MeshPhysicalMaterial({
      color: '#e5ecf4',
      map: steel.map,
      bumpMap: steel.bumpMap,
      bumpScale: 0.008,
      metalness: 0.96,
      roughness: 0.16,
      clearcoat: 0.5,
      envMapIntensity: 1.8,
    });

    const frostBladeMat = new THREE.MeshPhysicalMaterial({
      color: '#bfe8ff',
      emissive: '#0284c7',
      emissiveIntensity: 0.48,
      map: steel.map,
      bumpMap: steel.bumpMap,
      bumpScale: 0.01,
      metalness: 0.92,
      roughness: 0.16,
      clearcoat: 0.65,
      envMapIntensity: 1.85,
    });

    const burnishedBrass = new THREE.MeshPhysicalMaterial({
      color: '#d69e36',
      map: gold.map,
      bumpMap: gold.bumpMap,
      bumpScale: 0.014,
      roughnessMap: gold.roughnessMap,
      metalness: 0.92,
      roughness: 0.26,
      clearcoat: 0.36,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
    });

    const ivoryLace = new THREE.MeshStandardMaterial({
      color: '#f5efe2',
      roughness: 0.78,
      side: THREE.DoubleSide,
    });

    return {
      steelBlade,
      etchedGold,
      darkLeather,
      bootMat,
      mainGarment,
      secondaryCloth,
      furMat,
      skinMat,
      silverMat,
      frostBladeMat,
      burnishedBrass,
      ivoryLace,
    };
  }, [carbon, chainmail, etched, fabric, fur, gold, id, leather, steel]);

  const isSlender = id === 'isolde' || id === 'lafcadio';
  const torsoGeo = isSlender ? shared.torsoSlender : shared.torsoHeroic;
  const shoulderX = isSlender ? 0.275 : 0.315;

  return (
    <group>
      {/* SCULPTED ANATOMICAL LEGS & BOOTS (Soles planted flat at exact y = 0) */}
      {[-1, 1].map((side) => {
        const isLeft = side < 0;
        return (
          <group
            key={side}
            position={[side * (isSlender ? 0.13 : 0.148), 0, isLeft ? 0.045 : -0.05]}
            rotation={[0, side * -0.14, 0]}>
            {/* Flat-planted boot sole resting flush on y = 0 */}
            <mesh
              geometry={shared.bootFoot}
              material={mats.bootMat}
              position={[0, 0, 0.03]}
              castShadow
              receiveShadow
            />
            {/* Dynamic fencing stance tilt pivots above the ankle so soles stay flush */}
            <group
              position={[0, 0.085, 0]}
              rotation={[isLeft ? 0.045 : -0.055, 0, side * -0.02]}>
              <mesh
                geometry={id === 'kyron' ? shared.calfGreave : shared.calfBoot}
                material={mats.bootMat}
                position={[0, 0, 0]}
                castShadow
                receiveShadow
              />
              {id === 'kael' && (
                <mesh
                  position={[0, 0.395, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={mats.furMat}>
                  <torusGeometry args={[0.088, 0.024, 10, 22]} />
                </mesh>
              )}
              {id === 'kyron' && (
                <group>
                  <mesh position={[0, 0.405, 0.028]} material={mats.mainGarment}>
                    <sphereGeometry args={[0.076, 22, 16]} />
                  </mesh>
                  {/* Glowing Emerald Exo-Greave Conduit Seam */}
                  <mesh position={[0, 0.22, 0.068]}>
                    <capsuleGeometry args={[0.0055, 0.24, 6, 10]} />
                    <meshBasicMaterial
                      color={isPhase2 ? [0.6, 3.2, 1.4] : [0.18, 2.3, 0.85]}
                      toneMapped={false}
                    />
                  </mesh>
                </group>
              )}
              {(id === 'isolde' || id === 'vane') && (
                <mesh
                  position={[0, 0.395, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={mats.etchedGold}>
                  <torusGeometry args={[0.088, 0.008, 10, 24]} />
                </mesh>
              )}
              <mesh
                geometry={shared.thigh}
                material={
                  id === 'kyron' || id === 'kael'
                    ? mats.mainGarment
                    : mats.secondaryCloth
                }
                position={[0, 0.405, 0]}
                castShadow
                receiveShadow
              />
            </group>
          </group>
        );
      })}

      {/* ARTICULATED UPPER TORSO HIERARCHY (Waist Pivot at y = 0.90) */}
      <group
        position={[0, 0.9, 0]}
        ref={(el) => {
          if (jointsRef) jointsRef.current.upperTorso = el;
        }}>
        <mesh
          geometry={torsoGeo}
          material={mats.mainGarment}
          position={[0, 0.04, 0]}
          castShadow
          receiveShadow
        />

        {id === 'kyron' ? (
          <group>
            <mesh
              geometry={headGeo.exoWaist}
              material={mats.secondaryCloth}
              position={[0, 0.04, 0]}
            />
            {/* Layered Machined Titanium Chest Armor Harness */}
            <mesh
              position={[0, 0.45, 0.174]}
              rotation={[Math.PI / 2, 0, 0]}
              material={mats.silverMat}>
              <torusGeometry args={[0.068, 0.011, 10, 24]} />
            </mesh>
            {/* Glowing Emerald Chest Reactor Core (surges bright emerald-white in Phase II Overdrive) */}
            <mesh position={[0, 0.45, 0.188]}>
              <octahedronGeometry args={[0.055, 2]} />
              <meshBasicMaterial
                color={isPhase2 ? [0.75, 3.4, 1.65] : [0.2, 2.7, 0.9]}
                toneMapped={false}
              />
            </mesh>
            {/* Glowing Emerald Energy-Conduit Seams across Chest & Flanks */}
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh
                  position={[s * 0.115, 0.45, 0.172]}
                  rotation={[0, s * 0.25, s * -0.22]}>
                  <capsuleGeometry args={[0.009, 0.16, 6, 12]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.65, 3.2, 1.45] : [0.15, 2.4, 0.85]}
                    toneMapped={false}
                  />
                </mesh>
                <mesh
                  position={[s * 0.078, 0.28, 0.168]}
                  rotation={[0, s * 0.18, s * 0.28]}>
                  <capsuleGeometry args={[0.007, 0.12, 6, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.65, 3.2, 1.45] : [0.15, 2.4, 0.85]}
                    toneMapped={false}
                  />
                </mesh>
                {/* Dorsal Overdrive Energy Vent Fins behind Shoulders */}
                <mesh
                  position={[s * 0.14, 0.56, -0.175]}
                  rotation={[0.25, 0, s * -0.26]}
                  material={mats.silverMat}
                  castShadow>
                  <capsuleGeometry args={[0.022, 0.16, 8, 12]} />
                </mesh>
                <mesh
                  position={[s * 0.145, 0.62, -0.195]}
                  rotation={[0.25, 0, s * -0.26]}>
                  <capsuleGeometry args={[0.009, 0.11, 6, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.75, 3.4, 1.65] : [0.2, 2.5, 0.95]}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}
            {/* Sleek Translucent Holographic Cavalier Half-Cape rippling off Left Shoulder */}
            <KyronHoloCape isPhase2={isPhase2} />
          </group>
        ) : (
          <mesh
            geometry={id === 'kael' ? shared.mailSkirt : shared.coatSkirt}
            material={id === 'kael' ? mats.secondaryCloth : mats.mainGarment}
            position={[0, 0.05, 0]}
            castShadow
            receiveShadow
          />
        )}

        {(id === 'isolde' || id === 'lafcadio' || id === 'kael') && (
          <mesh
            geometry={shared.cloakDrape}
            material={id === 'kael' ? mats.furMat : mats.secondaryCloth}
            position={[0, 0.6, -0.155]}
            rotation={[0.14, 0, 0]}
            castShadow
          />
        )}

        {/* Sculpted Waist Belt & Heraldic Shield Buckle */}
        <mesh
          position={[0, 0.08, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.07, 0.76, 1]}
          material={id === 'kyron' ? mats.silverMat : mats.darkLeather}>
          <torusGeometry args={[isSlender ? 0.156 : 0.176, 0.022, 12, 34]} />
        </mesh>
        {id !== 'kyron' && (
          <mesh
            geometry={shared.heraldicBuckle}
            material={mats.etchedGold}
            position={[0, 0.08, isSlender ? 0.132 : 0.152]}
            castShadow
          />
        )}

        {/* Opponent-Specific Chest Tailoring */}
        {id === 'isolde' && (
          <group>
            <mesh
              position={[0, 0.34, 0.152]}
              rotation={[0.05, 0, -0.68]}
              material={mats.secondaryCloth}>
              <capsuleGeometry args={[0.036, 0.44, 8, 16]} />
            </mesh>
            {[0.24, 0.36, 0.48].map((y) => (
              <mesh
                key={y}
                position={[0, y, 0.152]}
                rotation={[0, 0, Math.PI / 2]}
                material={mats.etchedGold}>
                <capsuleGeometry args={[0.008, 0.12, 6, 12]} />
              </mesh>
            ))}
            <mesh
              geometry={shared.laceCollar}
              material={mats.ivoryLace}
              position={[0, 0.64, 0]}
            />
          </group>
        )}

        {id === 'vane' && (
          <group>
            {/* Weathered Open-Collar Linen Sea Shirt V-Neck */}
            <mesh position={[0, 0.58, 0.132]} material={mats.ivoryLace}>
              <capsuleGeometry args={[0.056, 0.13, 10, 16]} />
            </mesh>
            {/* Heavy Leather Baldric Cross-Strap & Brass Sea-Buckle */}
            <mesh
              position={[0, 0.35, 0.175]}
              rotation={[0.04, 0, 0.56]}
              material={mats.darkLeather}>
              <capsuleGeometry args={[0.036, 0.5, 8, 16]} />
            </mesh>
            <mesh
              geometry={shared.heraldicBuckle}
              material={mats.burnishedBrass}
              position={[0, 0.38, 0.195]}
              scale={[0.95, 0.95, 0.95]}
            />
            {/* Crimson Sea-Captain Waist Sash Wrap & Hanging Sash Tail */}
            <mesh
              position={[0, 0.125, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1.08, 0.78, 1]}
              material={mats.secondaryCloth}>
              <torusGeometry args={[0.176, 0.03, 12, 32]} />
            </mesh>
            <mesh
              position={[0.16, -0.06, 0.125]}
              rotation={[0.08, 0.2, 0.14]}
              material={mats.secondaryCloth}>
              <capsuleGeometry args={[0.028, 0.24, 8, 14]} />
            </mesh>
            {/* Sculpted Brass-Mounted Nautical Spyglass tucked into Waist Sash */}
            <group position={[-0.145, 0.15, 0.155]} rotation={[0.18, -0.25, -0.58]}>
              <mesh material={mats.darkLeather} castShadow>
                <capsuleGeometry args={[0.024, 0.14, 8, 12]} />
              </mesh>
              <mesh position={[0, 0.085, 0]} material={mats.burnishedBrass}>
                <torusGeometry args={[0.025, 0.005, 8, 16]} />
              </mesh>
              <mesh
                position={[0, -0.095, 0]}
                material={mats.burnishedBrass}
                castShadow>
                <capsuleGeometry args={[0.018, 0.12, 8, 12]} />
              </mesh>
            </group>
            {/* Double-Breasted Burnished Brass Greatcoat Buttons & Gold Braid */}
            {[-0.085, 0.085].map((bx) =>
              [0.26, 0.39, 0.51].map((by) => (
                <mesh
                  key={`${bx}-${by}`}
                  position={[bx, by, 0.168]}
                  material={mats.burnishedBrass}>
                  <sphereGeometry args={[0.016, 12, 10]} />
                </mesh>
              )),
            )}
          </group>
        )}

        {id === 'lafcadio' && (
          <group>
            {/* High Victorian Ruffled Ivory Lace Collar & Cameo Brooch */}
            <mesh
              geometry={shared.laceCollar}
              material={mats.ivoryLace}
              position={[0, 0.635, 0]}
              scale={[0.96, 1.05, 0.96]}
            />
            <mesh position={[0, 0.6, 0.132]} material={mats.ivoryLace}>
              <capsuleGeometry args={[0.045, 0.11, 10, 16]} />
            </mesh>
            <mesh position={[0, 0.585, 0.168]} material={mats.etchedGold} castShadow>
              <sphereGeometry args={[0.022, 14, 14]} />
            </mesh>
            {/* Tailored Dark-Academia Gold Academic Stole Ribbons */}
            {[-0.086, 0.086].map((sx) => (
              <mesh
                key={sx}
                position={[sx, 0.34, 0.152]}
                material={mats.etchedGold}>
                <capsuleGeometry args={[0.02, 0.48, 8, 14]} />
              </mesh>
            ))}
            {/* Sculpted Gold Pocket-Watch Chain draped at Waist */}
            <mesh
              position={[0.055, 0.17, 0.156]}
              rotation={[0, 0, 0.35]}
              material={mats.etchedGold}>
              <torusGeometry args={[0.058, 0.005, 8, 22, Math.PI]} />
            </mesh>
          </group>
        )}

        {id === 'kael' && (
          <group>
            {/* Layered Frost-Dusted Heavy Wolf-Pelt Shoulder Mantle */}
            <mesh
              position={[0, 0.64, -0.01]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={[1.28, 0.9, 1]}
              material={mats.furMat}
              castShadow>
              <torusGeometry args={[0.25, 0.105, 14, 30]} />
            </mesh>
            {[-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((fx, idx) => (
              <mesh
                key={fx}
                position={[fx, 0.59 + (idx % 2) * 0.026, 0.135]}
                rotation={[0.26, 0, fx * 0.45]}
                material={mats.furMat}
                castShadow>
                <capsuleGeometry args={[0.07, 0.15, 10, 14]} />
              </mesh>
            ))}
            {/* Hammered Lamellar Rib-Plate Horizontal Bands */}
            {[0.21, 0.31, 0.41].map((ly) => (
              <mesh
                key={ly}
                position={[0, ly, 0.01]}
                rotation={[Math.PI / 2, 0, 0]}
                scale={[1.07, 0.74, 1]}
                material={mats.silverMat}>
                <torusGeometry args={[0.175 + (ly - 0.21) * 0.25, 0.008, 10, 32]} />
              </mesh>
            ))}
            {/* Glowing Ice-Blue Nordic Rune Chest Inlays (flare brighter in Phase II Frost Tempest) */}
            <mesh position={[0, 0.43, 0.19]}>
              <octahedronGeometry args={[0.05, 1]} />
              <meshBasicMaterial
                color={isPhase2 ? [0.55, 2.6, 3.4] : [0.3, 1.55, 2.3]}
                toneMapped={false}
              />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={`rune-${side}`}>
                <mesh
                  position={[side * 0.095, 0.43, 0.178]}
                  rotation={[0.08, side * 0.28, side * -0.35]}>
                  <capsuleGeometry args={[0.0085, 0.14, 6, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.5, 2.45, 3.2] : [0.25, 1.4, 2.15]}
                    toneMapped={false}
                  />
                </mesh>
                <mesh
                  position={[side * 0.06, 0.29, 0.174]}
                  rotation={[0.06, side * 0.2, side * 0.25]}>
                  <capsuleGeometry args={[0.007, 0.1, 6, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.5, 2.45, 3.2] : [0.22, 1.3, 2.05]}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}
            {/* Crossed Heavy Leather War-Straps */}
            <mesh
              position={[0, 0.34, 0.174]}
              rotation={[0.05, 0, 0.62]}
              material={mats.darkLeather}>
              <capsuleGeometry args={[0.025, 0.48, 8, 14]} />
            </mesh>
            <mesh
              position={[0, 0.34, 0.174]}
              rotation={[0.05, 0, -0.62]}
              material={mats.darkLeather}>
              <capsuleGeometry args={[0.025, 0.48, 8, 14]} />
            </mesh>
          </group>
        )}

        {/* Sculpted Layered Shoulders / Epaulettes / Pauldrons */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * (shoulderX - 0.02), 0.56, 0]}
            rotation={[0, 0, side * -0.24]}>
            <mesh
              geometry={shared.pauldronDome}
              material={id === 'kael' ? mats.furMat : mats.mainGarment}
              scale={isSlender ? [0.85, 0.82, 0.86] : [1.02, 0.96, 1.04]}
              castShadow
            />
            {id === 'kyron' && (
              <>
                <mesh
                  geometry={shared.pauldronDome}
                  material={mats.mainGarment}
                  position={[side * 0.024, -0.055, 0]}
                  scale={[0.9, 0.78, 0.92]}
                  castShadow
                />
                <mesh position={[0, 0.02, 0.145]}>
                  <capsuleGeometry args={[0.008, 0.1, 6, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.65, 3.3, 1.5] : [0.18, 2.5, 0.85]}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}
            {(id === 'isolde' || id === 'vane') && (
              <mesh
                position={[0, -0.02, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={mats.etchedGold}>
                <torusGeometry args={[0.125, 0.009, 10, 26]} />
              </mesh>
            )}
          </group>
        ))}

        {/* ARTICULATED SCULPTED HEAD & HEADGEAR */}
        <group
          position={[0, 0.82, 0]}
          ref={(el) => {
            if (jointsRef) jointsRef.current.head = el;
          }}>
          {id !== 'kyron' ? (
            <group>
              <mesh
                geometry={shared.headSculpted}
                material={mats.skinMat}
                position={[0, -0.02, 0]}
                castShadow
              />
              <mesh
                position={[0, 0.025, 0.132]}
                rotation={[0.25, 0, 0]}
                material={mats.skinMat}>
                <capsuleGeometry args={[0.015, 0.036, 8, 12]} />
              </mesh>
            </group>
          ) : (
            <group>
              <mesh
                geometry={headGeo.exoHelm}
                material={mats.mainGarment}
                position={[0, -0.04, 0]}
                castShadow
                receiveShadow
              />
              <mesh
                geometry={headGeo.exoVisor}
                position={[0, 0.035, 0.032]}
                rotation={[0.06, 0, 0]}>
                <meshBasicMaterial
                  color={isPhase2 ? [0.75, 3.4, 1.65] : [0.2, 2.8, 0.9]}
                  toneMapped={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
              <mesh
                position={[0, 0.175, -0.01]}
                rotation={[Math.PI / 2, 0, 0]}
                material={mats.silverMat}
                castShadow>
                <torusGeometry args={[0.142, 0.016, 10, 26, Math.PI]} />
              </mesh>
              <mesh position={[0, -0.048, 0.135]} material={mats.silverMat}>
                <capsuleGeometry args={[0.028, 0.05, 8, 14]} />
              </mesh>
            </group>
          )}

          {id === 'isolde' && (
            <group>
              <mesh position={[0, 0.06, -0.035]} castShadow>
                <sphereGeometry args={[0.136, 24, 18]} />
                <meshStandardMaterial color="#1f1524" roughness={0.62} />
              </mesh>
              <mesh position={[0, -0.01, -0.145]} castShadow>
                <sphereGeometry args={[0.072, 18, 14]} />
                <meshStandardMaterial color="#1f1524" roughness={0.62} />
              </mesh>
              <mesh geometry={headGeo.dominoMask} position={[0, 0.042, 0.015]}>
                <meshPhysicalMaterial
                  color="#14111a"
                  roughness={0.35}
                  metalness={0.18}
                  clearcoat={0.4}
                  side={THREE.DoubleSide}
                />
              </mesh>
              {[-0.048, 0.048].map((ex) => (
                <mesh key={ex} position={[ex, 0.044, 0.132]}>
                  <sphereGeometry args={[0.014, 10, 10]} />
                  <meshBasicMaterial color="#fef08a" />
                </mesh>
              ))}
              <group position={[0, 0.135, 0]} rotation={[-0.1, 0, 0.16]}>
                <mesh
                  geometry={headGeo.cavalierHat}
                  material={mats.mainGarment}
                  castShadow
                />
                <mesh
                  position={[0, 0.026, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={mats.etchedGold}>
                  <torusGeometry args={[0.155, 0.011, 10, 28]} />
                </mesh>
                <group
                  position={[-0.15, 0.08, -0.02]}
                  rotation={[0.12, -0.28, 0.35]}
                  ref={(el) => {
                    if (jointsRef) jointsRef.current.plume = el;
                  }}>
                  <mesh
                    geometry={shared.plumeMain}
                    material={mats.secondaryCloth}
                    castShadow
                  />
                  <mesh
                    geometry={shared.plumeSideA}
                    material={mats.secondaryCloth}
                    castShadow
                  />
                  <mesh
                    geometry={shared.plumeSideB}
                    material={mats.secondaryCloth}
                    castShadow
                  />
                </group>
              </group>
            </group>
          )}

          {id === 'vane' && (
            <group>
              {/* Windswept Dark Corsair Hair framing Temples, Ears & Collar under the Tricorn */}
              <mesh
                position={[0, 0.065, -0.034]}
                scale={[1.0, 1.0, 1.08]}
                castShadow>
                <sphereGeometry args={[0.134, 24, 18]} />
                <meshStandardMaterial color="#231712" roughness={0.62} />
              </mesh>
              {/* Flowing Layered Hair Locks framing Jaw & Neck behind Ears */}
              {[-1, 1].map((hs) => (
                <group key={`hair-${hs}`}>
                  <mesh
                    position={[hs * 0.114, 0.02, -0.025]}
                    rotation={[0.25, hs * -0.18, hs * 0.12]}
                    castShadow>
                    <capsuleGeometry args={[0.034, 0.14, 8, 14]} />
                    <meshStandardMaterial color="#261913" roughness={0.64} />
                  </mesh>
                  <mesh
                    position={[hs * 0.082, -0.055, -0.092]}
                    rotation={[0.35, hs * 0.12, hs * 0.18]}
                    castShadow>
                    <capsuleGeometry args={[0.036, 0.14, 8, 14]} />
                    <meshStandardMaterial color="#201510" roughness={0.66} />
                  </mesh>
                  {/* Neat Sculpted Sideburns */}
                  <mesh
                    position={[hs * 0.108, 0.025, 0.046]}
                    rotation={[0.05, hs * -0.35, 0]}>
                    <capsuleGeometry args={[0.011, 0.055, 6, 10]} />
                    <meshStandardMaterial color="#241812" roughness={0.7} />
                  </mesh>
                </group>
              ))}

              {/* Expressive Handsome Uncovered Right Eye (Sclera, Deep Hazel-Green Iris, Pupil, Specular Catchlight & Roguish Eyebrow) */}
              <group position={[0.046, 0.046, 0.12]}>
                <mesh scale={[1.15, 0.82, 0.7]}>
                  <sphereGeometry args={[0.018, 14, 12]} />
                  <meshStandardMaterial color="#f5f2eb" roughness={0.2} />
                </mesh>
                <mesh position={[0.001, 0, 0.009]} scale={[1, 1, 0.65]}>
                  <sphereGeometry args={[0.0105, 14, 12]} />
                  <meshStandardMaterial color="#26544a" roughness={0.14} />
                </mesh>
                <mesh position={[0.001, 0, 0.014]}>
                  <sphereGeometry args={[0.0055, 10, 10]} />
                  <meshBasicMaterial color="#0b0d12" />
                </mesh>
                {/* Crisp Eye Catchlight Glint */}
                <mesh position={[0.004, 0.0035, 0.0165]}>
                  <sphereGeometry args={[0.0022, 8, 8]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
                {/* Confident Horizontal Dark Eyebrow */}
                <mesh
                  position={[0.002, 0.023, 0.007]}
                  rotation={[0, -0.18, Math.PI / 2 + 0.1]}>
                  <capsuleGeometry args={[0.005, 0.034, 6, 10]} />
                  <meshStandardMaterial color="#211611" roughness={0.78} />
                </mesh>
              </group>

              {/* Subtle Confident Corsair Lips / Half-Smirk */}
              <mesh
                position={[0.002, -0.033, 0.118]}
                rotation={[0, 0, Math.PI / 2 + 0.06]}>
                <capsuleGeometry args={[0.0075, 0.032, 8, 12]} />
                <meshStandardMaterial color="#a96b58" roughness={0.6} />
              </mesh>

              {/* Sleek, Tailored Swashbuckler Goatee (Van Dyke Mustache + Soul Patch + Tapered Chin Goatee) */}
              {[-1, 1].map((ms) => (
                <mesh
                  key={`mst-${ms}`}
                  position={[ms * 0.024, -0.016, 0.124]}
                  rotation={[0.12, ms * 0.32, ms * -1.26]}>
                  <capsuleGeometry args={[0.008, 0.038, 8, 12]} />
                  <meshStandardMaterial color="#231712" roughness={0.76} />
                </mesh>
              ))}
              {/* Neat Soul Patch below Lower Lip */}
              <mesh
                position={[0, -0.052, 0.117]}
                rotation={[0.16, 0, 0]}>
                <capsuleGeometry args={[0.0085, 0.014, 6, 10]} />
                <meshStandardMaterial color="#231712" roughness={0.78} />
              </mesh>
              {/* Sculpted Tapered Chin Goatee hugging the Jawline */}
              <mesh
                geometry={headGeo.vaneGoatee}
                position={[0, -0.082, 0.094]}
                rotation={[0.24, 0, 0]}
                castShadow>
                <meshStandardMaterial color="#231712" roughness={0.78} />
              </mesh>

              {/* Larger Sculpted Contoured Black-Leather Eyepatch & Diagonal Strap */}
              <group
                position={[-0.048, 0.044, 0.124]}
                rotation={[0.06, -0.26, -0.1]}>
                <mesh geometry={headGeo.eyepatchShield} castShadow>
                  <meshPhysicalMaterial
                    color="#1a120e"
                    map={leather.map}
                    bumpMap={leather.bumpMap}
                    bumpScale={0.016}
                    roughness={0.48}
                    metalness={0.08}
                    clearcoat={0.22}
                  />
                </mesh>
                {/* Small Burnished Brass Rivet Accent on Eyepatch Corner */}
                <mesh
                  position={[-0.034, 0.018, 0.012]}
                  material={mats.burnishedBrass}>
                  <sphereGeometry args={[0.0055, 8, 8]} />
                </mesh>
              </group>
              {/* Taut Diagonal Black-Leather Eyepatch Strap wrapping the Cranium */}
              <mesh
                position={[0, 0.054, 0.002]}
                rotation={[0.24, 0, -0.34]}>
                <torusGeometry args={[0.132, 0.0095, 10, 30]} />
                <meshStandardMaterial color="#18110d" roughness={0.55} />
              </mesh>

              <group position={[0, 0.145, 0]} rotation={[0.08, 0, -0.06]}>
                <mesh
                  geometry={headGeo.tricornBrim}
                  material={mats.darkLeather}
                  position={[0, 0.02, 0]}
                  castShadow
                />
                <mesh
                  geometry={headGeo.tricornCrown}
                  material={mats.darkLeather}
                  castShadow
                />
                <mesh
                  geometry={shared.heraldicBuckle}
                  material={mats.burnishedBrass}
                  position={[0, 0.065, 0.152]}
                  scale={[0.85, 0.85, 0.85]}
                />
                <group
                  position={[0.12, 0.11, -0.04]}
                  rotation={[0.1, 0.2, -0.2]}
                  ref={(el) => {
                    if (jointsRef) jointsRef.current.plume = el;
                  }}>
                  <mesh
                    geometry={shared.plumeSideA}
                    material={mats.secondaryCloth}
                    castShadow
                  />
                </group>
              </group>
            </group>
          )}

          {id === 'lafcadio' && (
            <group>
              {/* Female Professor Coiffure: Pulled-back Sleek Auburn-Espresso Hair */}
              <mesh
                position={[0, 0.072, -0.028]}
                scale={[0.98, 1.02, 1.06]}
                castShadow>
                <sphereGeometry args={[0.135, 28, 22]} />
                <meshStandardMaterial
                  color="#2a1b19"
                  roughness={0.46}
                  metalness={0.08}
                />
              </mesh>
              {/* Sculpted Parted Side Sweeps framing Forehead & Temples */}
              {[-1, 1].map((hs) => (
                <mesh
                  key={hs}
                  position={[hs * 0.096, 0.085, 0.058]}
                  rotation={[0.35, hs * -0.45, hs * 0.32]}
                  castShadow>
                  <capsuleGeometry args={[0.032, 0.09, 10, 14]} />
                  <meshStandardMaterial color="#2f1f1c" roughness={0.48} />
                </mesh>
              ))}
              {/* High, Tight Sculpted Hairbun perched high at Crown with Gold Hairpin & Pearl */}
              <group position={[0, 0.215, -0.058]} rotation={[-0.22, 0, 0]}>
                {/* Tight coiled hairbun knot */}
                <mesh scale={[1.06, 0.88, 1.02]} castShadow>
                  <sphereGeometry args={[0.078, 24, 20]} />
                  <meshStandardMaterial
                    color="#261816"
                    roughness={0.44}
                    metalness={0.08}
                  />
                </mesh>
                {/* Twisted braided hairband ring wrapping the base of the bun */}
                <mesh position={[0, -0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.062, 0.015, 10, 24]} />
                  <meshStandardMaterial color="#382521" roughness={0.5} />
                </mesh>
                {/* Gilded Filigree Hairpin piercing cleanly through the high bun */}
                <mesh
                  position={[0, 0.01, 0]}
                  rotation={[0.1, 0.15, 1.24]}
                  material={mats.etchedGold}
                  castShadow>
                  <capsuleGeometry args={[0.0055, 0.24, 6, 12]} />
                </mesh>
                <mesh position={[0.115, 0.048, 0.01]} material={mats.ivoryLace}>
                  <sphereGeometry args={[0.017, 14, 12]} />
                </mesh>
              </group>

              {/* Expressive Eyes, Horizontal Poised Eyebrows & Composed Lips */}
              {[-0.045, 0.045].map((ex) => (
                <group key={ex} position={[ex, 0.045, 0.122]}>
                  <mesh>
                    <sphereGeometry args={[0.011, 10, 10]} />
                    <meshStandardMaterial color="#1f2937" roughness={0.2} />
                  </mesh>
                  <mesh
                    position={[0, 0.021, 0.005]}
                    rotation={[
                      0,
                      ex > 0 ? -0.18 : 0.18,
                      Math.PI / 2 + (ex > 0 ? 0.09 : -0.09),
                    ]}>
                    <capsuleGeometry args={[0.0038, 0.028, 6, 8]} />
                    <meshStandardMaterial color="#2a1b19" roughness={0.8} />
                  </mesh>
                </group>
              ))}
              <mesh
                position={[0, -0.042, 0.118]}
                rotation={[0, 0, Math.PI / 2]}>
                <capsuleGeometry args={[0.007, 0.026, 6, 10]} />
                <meshStandardMaterial color="#9f3848" roughness={0.55} />
              </mesh>

              {/* Delicate Gold-and-Silver Wire-Rim Spectacles with Clearcoat Lenses & Temples */}
              {[-0.046, 0.046].map((gx) => (
                <group key={gx} position={[gx, 0.046, 0.138]}>
                  <mesh material={mats.etchedGold}>
                    <torusGeometry args={[0.033, 0.0042, 12, 26]} />
                  </mesh>
                  <mesh>
                    <circleGeometry args={[0.031, 20]} />
                    <meshPhysicalMaterial
                      color="#e0f2fe"
                      transparent
                      opacity={0.34}
                      roughness={0.04}
                      metalness={0.12}
                      clearcoat={1.0}
                    />
                  </mesh>
                </group>
              ))}
              {/* Nose Bridge & Delicate Temple Arms */}
              <mesh
                position={[0, 0.05, 0.14]}
                rotation={[0, 0, Math.PI / 2]}
                material={mats.etchedGold}>
                <capsuleGeometry args={[0.0035, 0.028, 6, 10]} />
              </mesh>
              {[-0.08, 0.08].map((tx) => (
                <mesh
                  key={tx}
                  position={[tx, 0.048, 0.082]}
                  rotation={[Math.PI / 2, 0, tx > 0 ? -0.14 : 0.14]}
                  material={mats.etchedGold}>
                  <capsuleGeometry args={[0.0028, 0.115, 6, 8]} />
                </mesh>
              ))}
            </group>
          )}

          {id === 'kael' && (
            <group>
              {/* Full Sculpted Frost-White Beard + Twin Iron-Clasped Braids */}
              <mesh position={[0, -0.082, 0.082]} castShadow>
                <capsuleGeometry args={[0.08, 0.125, 10, 18]} />
                <meshStandardMaterial color="#dce6f0" roughness={0.84} />
              </mesh>
              {[-0.048, 0.048].map((mx) => (
                <mesh
                  key={`mst-${mx}`}
                  position={[mx, -0.022, 0.128]}
                  rotation={[0, 0, mx > 0 ? -0.45 : 0.45]}>
                  <capsuleGeometry args={[0.02, 0.068, 8, 12]} />
                  <meshStandardMaterial color="#e2ebf4" roughness={0.82} />
                </mesh>
              ))}
              {[-0.056, 0, 0.056].map((bx, bIdx) => (
                <group key={bx} position={[bx, -0.165, 0.098]}>
                  <mesh castShadow>
                    <capsuleGeometry
                      args={[0.021, bIdx === 1 ? 0.125 : 0.1, 8, 12]}
                    />
                    <meshStandardMaterial color="#e8f0f8" roughness={0.8} />
                  </mesh>
                  {/* Forged Iron & Gold Beard Braid Clasp Rings */}
                  <mesh
                    position={[0, -0.03, 0]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={mats.etchedGold}>
                    <torusGeometry args={[0.022, 0.0055, 8, 16]} />
                  </mesh>
                </group>
              ))}
              {/* Luminous Frost-Blue Eyes */}
              {[-0.048, 0.048].map((ex) => (
                <mesh key={ex} position={[ex, 0.044, 0.132]}>
                  <sphereGeometry args={[0.015, 10, 10]} />
                  <meshBasicMaterial
                    color={isPhase2 ? [0.6, 2.6, 3.4] : '#7dd3fc'}
                    toneMapped={!isPhase2}
                  />
                </mesh>
              ))}
              {/* Forged Northern Iron War-Crown with Central Frost Rune Crest */}
              <mesh
                geometry={headGeo.northernCrown}
                material={mats.mainGarment}
                position={[0, 0.092, 0]}
                castShadow
              />
              <mesh
                position={[0, 0.125, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={mats.etchedGold}>
                <torusGeometry args={[0.146, 0.009, 10, 28]} />
              </mesh>
              <mesh position={[0, 0.145, 0.146]}>
                <octahedronGeometry args={[0.026, 0]} />
                <meshBasicMaterial
                  color={isPhase2 ? [0.6, 2.7, 3.5] : [0.35, 1.7, 2.4]}
                  toneMapped={false}
                />
              </mesh>
              <mesh geometry={headGeo.hornL} castShadow>
                <meshStandardMaterial color="#e7e5e4" roughness={0.4} />
              </mesh>
              <mesh geometry={headGeo.hornR} castShadow>
                <meshStandardMaterial color="#e7e5e4" roughness={0.4} />
              </mesh>
              {/* Iron Horn Base Collars */}
              {[-0.145, 0.145].map((hx) => (
                <mesh
                  key={hx}
                  position={[hx, 0.095, 0.015]}
                  rotation={[0, 0, hx > 0 ? -0.9 : 0.9]}
                  material={mats.etchedGold}>
                  <torusGeometry args={[0.03, 0.007, 8, 16]} />
                </mesh>
              ))}
              <group
                position={[0, 0.13, -0.11]}
                ref={(el) => {
                  if (jointsRef) jointsRef.current.plume = el;
                }}>
                <mesh
                  geometry={shared.plumeMain}
                  material={mats.furMat}
                  castShadow
                />
              </group>
            </group>
          )}
        </group>

        {/* ARTICULATED OFF-HAND BALANCE ARM */}
        <group
          position={[shoulderX, 0.53, 0]}
          ref={(el) => {
            if (jointsRef) jointsRef.current.offShoulder = el;
          }}>
          <mesh
            geometry={shared.upperArm}
            material={mats.mainGarment}
            position={[0, -0.27, 0]}
            castShadow
          />
          <group
            position={[0, -0.27, 0]}
            ref={(el) => {
              if (jointsRef) jointsRef.current.offElbow = el;
            }}>
            <mesh
              material={
                id === 'kael' || id === 'kyron'
                  ? mats.secondaryCloth
                  : mats.mainGarment
              }>
              <sphereGeometry args={[0.054, 18, 14]} />
            </mesh>
            <mesh
              geometry={shared.forearm}
              material={mats.mainGarment}
              position={[0, -0.26, 0]}
              castShadow
            />
            {(id === 'isolde' || id === 'lafcadio') && (
              <mesh
                geometry={shared.ruffledCuff}
                material={mats.ivoryLace}
                position={[0, -0.235, 0]}
                rotation={[Math.PI, 0, 0]}
                scale={[0.88, 0.88, 0.88]}
              />
            )}
            <group position={[0, -0.295, 0.01]} rotation={[Math.PI, 0, 0]}>
              <ArticulatedDuelistHand
                palmGeo={shared.palm}
                material={id === 'kyron' ? mats.mainGarment : mats.darkLeather}
                closedGrip={false}
                isLeftHand
                handScale={isSlender ? 0.88 : id === 'kael' ? 1.06 : 1.0}
              />
            </group>
          </group>
        </group>

        {/* ARTICULATED SWORD ARM & BESPOKE HIGH-POLY WEAPON */}
        <group ref={swordArmRef} position={[-shoulderX, 0.53, 0.04]}>
          <mesh
            geometry={shared.upperArm}
            material={mats.mainGarment}
            position={[0, -0.27, 0]}
            castShadow
          />

          <group
            position={[0, -0.27, 0]}
            ref={(el) => {
              if (jointsRef) jointsRef.current.swordElbow = el;
            }}>
            <mesh
              material={
                id === 'kael' || id === 'kyron'
                  ? mats.secondaryCloth
                  : mats.mainGarment
              }>
              <sphereGeometry args={[0.056, 18, 14]} />
            </mesh>
            <mesh
              geometry={shared.forearm}
              material={mats.mainGarment}
              position={[0, -0.26, 0]}
              castShadow
            />
            {(id === 'isolde' || id === 'lafcadio') && (
              <mesh
                geometry={shared.ruffledCuff}
                material={mats.ivoryLace}
                position={[0, -0.235, 0]}
                rotation={[Math.PI, 0, 0]}
                scale={[0.88, 0.88, 0.88]}
              />
            )}

            <group
              position={[0, -0.285, 0.01]}
              ref={(el) => {
                if (jointsRef) jointsRef.current.swordWrist = el;
              }}>
              {/* Vertical Anatomical Sword Grip Hand: naturally extends from forearm with palm facing +Z */}
              <group rotation={[0, 0, 0]}>
                <ArticulatedDuelistHand
                  palmGeo={shared.palm}
                  material={
                    id === 'kyron' ? mats.mainGarment : mats.darkLeather
                  }
                  closedGrip
                  isLeftHand={false}
                  handScale={isSlender ? 0.88 : id === 'kael' ? 1.06 : 1.0}
                />
              </group>

              {/* Weapon held forward & outward through the palm along +Z (never backward through arm) */}
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                {/* 1. DUCHESS ISOLDE: Ornate Swept-Hilt Musketeer Sword */}
                {id === 'isolde' && (
                  <group>
                    <mesh
                      geometry={shared.urnPommel}
                      material={mats.etchedGold}
                      position={[0, -0.125, 0]}
                    />
                    <mesh
                      geometry={shared.contouredGrip}
                      material={mats.darkLeather}
                      position={[0, -0.04, 0]}
                    />
                    <mesh
                      geometry={shared.helicalWire}
                      material={mats.etchedGold}
                      position={[0, -0.04, 0]}
                    />
                    <mesh
                      geometry={shared.sQuillons}
                      material={mats.etchedGold}
                      position={[0, 0.045, 0]}
                    />
                    <mesh
                      geometry={shared.knuckleBow}
                      material={mats.etchedGold}
                    />
                    <mesh
                      geometry={shared.shellCup}
                      material={mats.etchedGold}
                      position={[0, 0.042, 0]}
                      scale={[0.92, 0.92, 0.92]}
                    />
                    <mesh
                      position={[0, 0.072, 0.04]}
                      rotation={[0.38, 0, 0]}
                      material={mats.etchedGold}>
                      <torusGeometry args={[0.048, 0.0055, 10, 26]} />
                    </mesh>
                    <mesh
                      geometry={shared.swordBlade}
                      material={mats.steelBlade}
                      position={[0, 0.05, 0]}
                      castShadow
                    />
                    <object3D
                      position={[0, 0.14, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeBase = el;
                      }}
                    />
                    <object3D
                      position={[0, 1.23, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeTip = el;
                      }}
                    />
                  </group>
                )}

                {/* 2. CAPTAIN VANE: Heavy Brass-Basket Curved Naval Cutlass */}
                {id === 'vane' && (
                  <group>
                    <mesh
                      geometry={shared.urnPommel}
                      material={mats.burnishedBrass}
                      position={[0, -0.115, 0]}
                    />
                    <mesh
                      geometry={shared.contouredGrip}
                      material={mats.darkLeather}
                      position={[0, -0.035, 0]}
                    />
                    <mesh
                      geometry={shared.cutlassBasket}
                      material={mats.burnishedBrass}
                      position={[0, 0.035, 0]}
                    />
                    <mesh
                      geometry={shared.knuckleBow}
                      material={mats.burnishedBrass}
                    />
                    <mesh
                      geometry={shared.cutlassBlade}
                      material={mats.steelBlade}
                      position={[0, 0.055, 0]}
                      castShadow
                    />
                    <object3D
                      position={[0, 0.14, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeBase = el;
                      }}
                    />
                    <object3D
                      position={[0.04, 1.11, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeTip = el;
                      }}
                    />
                  </group>
                )}

                {/* 3. PROFESSOR LAFCADIO: Ornate Silver-Headed Cane Sword */}
                {id === 'lafcadio' && (
                  <group>
                    <mesh
                      geometry={shared.urnPommel}
                      material={mats.silverMat}
                      position={[0, -0.118, 0]}
                    />
                    <mesh
                      geometry={shared.contouredGrip}
                      material={mats.secondaryCloth}
                      position={[0, -0.035, 0]}
                    />
                    <mesh
                      geometry={shared.helicalWire}
                      material={mats.silverMat}
                      position={[0, -0.035, 0]}
                    />
                    <mesh
                      position={[0, 0.042, 0]}
                      rotation={[Math.PI / 2, 0, 0]}
                      material={mats.silverMat}>
                      <torusGeometry args={[0.026, 0.008, 12, 24]} />
                    </mesh>
                    <mesh
                      geometry={shared.swordBlade}
                      material={mats.silverMat}
                      position={[0, 0.045, 0]}
                      castShadow
                    />
                    <object3D
                      position={[0, 0.12, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeBase = el;
                      }}
                    />
                    <object3D
                      position={[0, 1.22, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeTip = el;
                      }}
                    />
                  </group>
                )}

                {/* 4. WARDEN KAEL: Living Runic Frost-Forged Great-Longsword */}
                {id === 'kael' && (
                  <group>
                    <mesh
                      geometry={shared.scentPommel}
                      material={mats.silverMat}
                      position={[0, -0.145, 0]}
                    />
                    <mesh
                      geometry={shared.contouredGrip}
                      material={mats.darkLeather}
                      position={[0, -0.045, 0]}
                      scale={[1.05, 1.25, 1.05]}
                    />
                    <mesh
                      geometry={shared.helicalWire}
                      material={mats.silverMat}
                      position={[0, -0.045, 0]}
                      scale={[1.06, 1.2, 1.06]}
                    />
                    <mesh
                      geometry={shared.frostCrossguard}
                      material={mats.silverMat}
                      position={[0, 0.045, 0]}
                    />
                    {/* Glowing Nordic Rune Crossguard Gem & Finial Tips */}
                    <mesh position={[0, 0.048, 0.018]}>
                      <octahedronGeometry args={[0.028, 0]} />
                      <meshBasicMaterial
                        color={isPhase2 ? [0.6, 2.7, 3.5] : [0.35, 1.8, 2.6]}
                        toneMapped={false}
                      />
                    </mesh>
                    {[-0.2, 0.2].map((cx) => (
                      <mesh
                        key={cx}
                        position={[cx, 0.11, 0]}
                        material={mats.etchedGold}>
                        <sphereGeometry args={[0.018, 12, 10]} />
                      </mesh>
                    ))}
                    <mesh
                      geometry={shared.frostBlade}
                      material={mats.frostBladeMat}
                      position={[0, 0.06, 0]}
                      castShadow
                    />
                    {/* Luminous Runic Fuller Channel running up both faces of the Frost Blade */}
                    {[-0.012, 0.012].map((fz) => (
                      <mesh key={fz} position={[0, 0.54, fz]}>
                        <capsuleGeometry args={[0.0065, 0.82, 6, 12]} />
                        <meshBasicMaterial
                          color={isPhase2 ? [0.65, 2.8, 3.6] : [0.32, 1.75, 2.6]}
                          toneMapped={false}
                        />
                      </mesh>
                    ))}
                    {/* Subtle Living Cold-Vapor Frost Wisps drifting continuously off the Steel */}
                    <FrostBladeVapor isPhase2={isPhase2} />
                    <pointLight
                      color="#38bdf8"
                      intensity={isPhase2 ? 9.5 : 4.5}
                      distance={4.8}
                      decay={1.8}
                      position={[0, 0.72, 0]}
                    />
                    <object3D
                      position={[0, 0.16, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeBase = el;
                      }}
                    />
                    <object3D
                      position={[0, 1.34, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeTip = el;
                      }}
                    />
                  </group>
                )}

                {/* 5. COMMANDER KYRON: Sculpted Titanium Emerald Plasma Blade */}
                {id === 'kyron' && (
                  <group>
                    <mesh
                      geometry={shared.plasmaHilt}
                      material={mats.mainGarment}
                      position={[0, -0.01, 0]}
                    />
                    {[-0.08, -0.03, 0.02, 0.065].map((ry) => (
                      <mesh
                        key={ry}
                        position={[0, ry, 0]}
                        rotation={[Math.PI / 2, 0, 0]}
                        material={mats.silverMat}>
                        <torusGeometry args={[0.028, 0.0045, 10, 22]} />
                      </mesh>
                    ))}
                    <mesh
                      geometry={shared.plasmaShroudFin}
                      material={mats.silverMat}
                      position={[0, -0.01, 0]}
                    />
                    <mesh
                      geometry={shared.plasmaShroudFin}
                      material={mats.silverMat}
                      position={[0, -0.01, 0]}
                      rotation={[0, Math.PI, 0]}
                    />
                    <KyronPlasmaEmitter
                      silverMat={mats.silverMat}
                      isPhase2={isPhase2}
                    />
                    <mesh
                      geometry={shared.plasmaCoreBlade}
                      position={[0, 0.1, 0]}>
                      <meshBasicMaterial
                        color={isPhase2 ? [2.5, 3.4, 2.7] : [2.0, 2.95, 2.2]}
                        toneMapped={false}
                      />
                    </mesh>
                    <mesh
                      geometry={shared.plasmaOuterBlade}
                      position={[0, 0.095, 0]}>
                      <meshBasicMaterial
                        color={isPhase2 ? [0.35, 3.1, 1.1] : [0.15, 2.65, 0.78]}
                        transparent
                        opacity={isPhase2 ? 0.68 : 0.56}
                        toneMapped={false}
                      />
                    </mesh>
                    <pointLight
                      color="#22c55e"
                      intensity={isPhase2 ? 15 : 10}
                      distance={6.2}
                      decay={1.55}
                      position={[0, 0.72, 0]}
                    />
                    <object3D
                      position={[0, 0.12, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeBase = el;
                      }}
                    />
                    <object3D
                      position={[0, 1.28, 0]}
                      ref={(el) => {
                        if (jointsRef) jointsRef.current.bladeTip = el;
                      }}
                    />
                  </group>
                )}
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
