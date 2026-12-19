// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {
  getCourtyardSandMaps,
  getHammeredSteelMaps,
  getWeatheredCourtyardFloorMaps,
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

/**
 * Lush 3D Climbing Ivy cascading down the sunlit right cloister arch,
 * framing the rear twin arches, and draping the shadowed left columns.
 */
function ClimbingIvySystem() {
  const leafMeshRef = useRef<THREE.InstancedMesh>(null);

  const {vines, leafGeo, leafTransforms} = useMemo(() => {
    const rng = mulberry32(6042);

    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.quadraticCurveTo(-0.085, 0.03, -0.098, 0.1);
    leafShape.quadraticCurveTo(-0.045, 0.11, -0.03, 0.16);
    leafShape.quadraticCurveTo(0, 0.23, 0, 0.24);
    leafShape.quadraticCurveTo(0, 0.23, 0.03, 0.16);
    leafShape.quadraticCurveTo(0.045, 0.11, 0.098, 0.1);
    leafShape.quadraticCurveTo(0.085, 0.03, 0, 0);
    const lGeo = new THREE.ShapeGeometry(leafShape, 5);
    lGeo.computeVertexNormals();

    const curves = [
      // Dense sunlit ivy cascading down right-foreground cloister column (cleanly on inner face)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.02, 0.08, -0.55),
        new THREE.Vector3(3.94, 1.15, -0.45),
        new THREE.Vector3(4.04, 2.35, -0.68),
        new THREE.Vector3(3.95, 3.55, -0.52),
        new THREE.Vector3(4.02, 4.65, -0.95),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.04, 0.3, -1.15),
        new THREE.Vector3(3.95, 1.55, -0.85),
        new THREE.Vector3(4.05, 2.8, -1.2),
        new THREE.Vector3(3.96, 4.05, -0.95),
      ]),
      // Right rear cloister arch ivy drape
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(4.06, 0.1, -4.35),
        new THREE.Vector3(3.96, 1.7, -4.15),
        new THREE.Vector3(4.06, 3.25, -4.4),
        new THREE.Vector3(3.98, 4.55, -5.2),
      ]),
      // Rear-right twin arch spandrel cascading ivy wall (positioned cleanly in front of -8.145 wall face)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.65, 5.7, -8.04),
        new THREE.Vector3(3.75, 4.55, -8.02),
        new THREE.Vector3(3.92, 3.35, -8.04),
        new THREE.Vector3(3.82, 2.15, -8.02),
        new THREE.Vector3(3.95, 0.95, -8.04),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.35, 5.75, -8.04),
        new THREE.Vector3(2.75, 4.95, -8.02),
        new THREE.Vector3(3.35, 4.35, -8.02),
        new THREE.Vector3(3.68, 3.45, -8.03),
      ]),
      // Rear-left spandrel ivy drape (cleanly in front of -8.145 wall face)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-3.65, 5.65, -8.04),
        new THREE.Vector3(-3.82, 4.35, -8.02),
        new THREE.Vector3(-3.95, 3.1, -8.04),
        new THREE.Vector3(-3.85, 1.85, -8.02),
        new THREE.Vector3(-3.95, 0.65, -8.04),
      ]),
      // Left mid-column ivy (cleanly inside side colonnade face at x = -4.08)
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.08, 0.1, -4.3),
        new THREE.Vector3(-3.98, 1.65, -4.15),
        new THREE.Vector3(-4.08, 3.15, -4.35),
        new THREE.Vector3(-4.02, 4.45, -5.2),
      ]),
      // Left front column ivy
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.08, 0.1, -0.95),
        new THREE.Vector3(-3.98, 1.5, -0.78),
        new THREE.Vector3(-4.08, 2.9, -1.02),
        new THREE.Vector3(-4.02, 4.25, -1.8),
      ]),
    ];

    const vineGeos = curves.map((curve) => {
      const g = new THREE.TubeGeometry(curve, 24, 0.036, 8, false);
      g.computeVertexNormals();
      return g;
    });

    const transforms: {
      pos: THREE.Vector3;
      rot: THREE.Euler;
      scale: number;
      color: THREE.Color;
    }[] = [];

    const greenShades = [
      '#24401d',
      '#2e5224',
      '#3b662b',
      '#4d7c34',
      '#1e3618',
      '#5b893b',
    ];

    curves.forEach((curve, cIdx) => {
      const leavesPerVine = cIdx < 2 ? 70 : 54;
      for (let i = 0; i < leavesPerVine; i++) {
        const u = Math.min(
          0.99,
          Math.max(0.02, i / leavesPerVine + (rng() - 0.5) * 0.02),
        );
        const pt = curve.getPoint(u);
        const spread = cIdx < 2 ? 0.52 : 0.44;
        const offset = new THREE.Vector3(
          (rng() - 0.5) * spread,
          (rng() - 0.5) * 0.36,
          (rng() - 0.5) * spread,
        );
        transforms.push({
          pos: pt.add(offset),
          rot: new THREE.Euler(
            (rng() - 0.5) * 1.4,
            rng() * Math.PI * 2,
            (rng() - 0.5) * 1.4,
          ),
          scale: 0.72 + rng() * 0.92,
          color: new THREE.Color(
            greenShades[Math.floor(rng() * greenShades.length)],
          ),
        });
      }
    });

    return {vines: vineGeos, leafGeo: lGeo, leafTransforms: transforms};
  }, []);

  useLayoutEffect(() => {
    const mesh = leafMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    leafTransforms.forEach((t, idx) => {
      dummy.position.copy(t.pos);
      dummy.rotation.copy(t.rot);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
      mesh.setColorAt(idx, t.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [leafTransforms]);

  return (
    <group>
      {vines.map((geo, idx) => (
        <mesh key={idx} geometry={geo} castShadow>
          <meshStandardMaterial color="#3c2f1f" roughness={0.92} />
        </mesh>
      ))}
      <instancedMesh
        ref={leafMeshRef}
        args={[leafGeo, undefined, leafTransforms.length]}
        frustumCulled={false}
        castShadow
        receiveShadow>
        <meshStandardMaterial
          roughness={0.68}
          metalness={0.04}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}

/**
 * Dramatic diagonal afternoon sunbeams streaming from upper-left through
 * the cloister arches down onto the sandy dueling lane and knight's armor.
 */
function VolumetricLightShafts({lightingMode}: {lightingMode: LightingMode}) {
  const groupRef = useRef<THREE.Group>(null);

  const shaftTexture = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, w, h);

    const gradH = ctx.createLinearGradient(0, 0, w, 0);
    gradH.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradH.addColorStop(0.24, 'rgba(255, 248, 224, 0.35)');
    gradH.addColorStop(0.5, 'rgba(255, 252, 238, 0.9)');
    gradH.addColorStop(0.76, 'rgba(255, 248, 224, 0.35)');
    gradH.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gradV = ctx.createLinearGradient(0, 0, 0, h);
    gradV.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradV.addColorStop(0.14, 'rgba(255, 255, 255, 0.95)');
    gradV.addColorStop(0.68, 'rgba(255, 255, 255, 0.44)');
    gradV.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const shaftTint =
    lightingMode === 'midnight'
      ? '#94b8f5'
      : lightingMode === 'fog'
        ? '#e2ebef'
        : '#fff4d6';

  const baseOpacity =
    lightingMode === 'midnight'
      ? 0.08
      : lightingMode === 'fog'
        ? 0.14
        : 0.15;

  const shafts = useMemo(
    () => [
      // Main diagonal shaft slicing right across Sir Aldric's raised sword & pauldrons
      {
        pos: [-0.9, 3.2, -2.1] as [number, number, number],
        rot: [0.06, 0.12, -0.52] as [number, number, number],
        size: [2.8, 10.2] as [number, number],
        mult: 1.12,
      },
      {
        pos: [-1.4, 3.4, -4.6] as [number, number, number],
        rot: [0.04, 0.1, -0.54] as [number, number, number],
        size: [3.2, 10.8] as [number, number],
        mult: 1.0,
      },
      {
        pos: [-0.6, 3.5, -7.2] as [number, number, number],
        rot: [0.08, 0.06, -0.5] as [number, number, number],
        size: [3.4, 10.5] as [number, number],
        mult: 0.88,
      },
      {
        pos: [0.8, 3.3, -5.8] as [number, number, number],
        rot: [0.1, -0.24, -0.52] as [number, number, number],
        size: [2.7, 9.8] as [number, number],
        mult: 0.72,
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
          (0.9 + Math.sin(t * 0.55 + i * 1.4) * 0.1);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {shafts.map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={s.size} />
          <meshBasicMaterial
            map={shaftTexture}
            color={shaftTint}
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
 * Upgraded Reference-Inspired Medieval Cloister Courtyard (Bout 1 — Sir Aldric):
 * - Sun-drenched sandy dirt central dueling lane bordered by long weathered oak timber curbs
 * - Aged limestone flagstone floor outside the lane under vaulted shadowed cloisters
 * - Open twin-arch rear medieval stone gallery opening onto a bright sunlit inner courtyard
 * - Rustic wooden armorer's table under the left cloister vault & lush sunlit ivy on right columns
 */
export function CastleCourtyardHighPoly({
  torchIntensity,
  torchColor,
  lightingMode,
}: {
  torchIntensity: number;
  torchColor: string;
  lightingMode: LightingMode;
}) {
  const floorMaps = useMemo(() => getWeatheredCourtyardFloorMaps(), []);
  const sandMaps = useMemo(() => getCourtyardSandMaps(), []);
  const wallMaps = useMemo(() => getWeatheredCourtyardWallMaps(), []);
  const steelMaps = useMemo(() => getHammeredSteelMaps(), []);

  const stoneWallMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c8bfb0',
        map: wallMaps.map,
        bumpMap: wallMaps.bumpMap,
        bumpScale: 0.055,
        roughnessMap: wallMaps.roughnessMap,
        roughness: 0.9,
        metalness: 0.04,
      }),
    [wallMaps],
  );

  const trimStoneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#d4cab9',
        map: wallMaps.map,
        bumpMap: wallMaps.bumpMap,
        bumpScale: 0.038,
        roughness: 0.85,
        metalness: 0.04,
      }),
    [wallMaps],
  );

  const timberBeamMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#735a42',
        bumpMap: wallMaps.bumpMap,
        bumpScale: 0.025,
        roughness: 0.88,
        metalness: 0.03,
      }),
    [wallMaps],
  );

  const hammeredIronMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#464e59',
        map: steelMaps.map,
        bumpMap: steelMaps.bumpMap,
        bumpScale: 0.018,
        roughnessMap: steelMaps.roughnessMap,
        metalness: 0.88,
        roughness: 0.36,
        envMapIntensity: 1.4,
      }),
    [steelMaps],
  );

  // Sculpted Cloister Archways: Open Twin-Arch Rear Cloister + Side Vaulted Arcades
  const archGeos = useMemo(() => {
    // 1. Open Twin-Arch Rear Cloister Wall (left arch + central column + right arch)
    const rearWall = new THREE.Shape();
    rearWall.moveTo(-10.5, 0);
    rearWall.lineTo(10.5, 0);
    rearWall.lineTo(10.5, 7.4);
    rearWall.lineTo(-10.5, 7.4);
    rearWall.closePath();

    for (const cx of [-2.25, 2.25]) {
      const archHole = new THREE.Path();
      archHole.moveTo(cx - 1.72, 0);
      archHole.lineTo(cx - 1.72, 2.85);
      archHole.absarc(cx, 2.85, 1.72, Math.PI, 0, true);
      archHole.lineTo(cx + 1.72, 0);
      archHole.closePath();
      rearWall.holes.push(archHole);
    }

    const rearTwinArchGeo = new THREE.ExtrudeGeometry(rearWall, {
      depth: 1.15,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 28,
    });
    rearTwinArchGeo.translate(0, 0, -0.575);
    rearTwinArchGeo.computeVertexNormals();

    // 2. Molded Voussoir Arch Ring for Rear & Side Cloister Arches
    const ringShape = new THREE.Shape();
    ringShape.absarc(0, 0, 2.02, 0, Math.PI, false);
    ringShape.lineTo(-1.7, 0);
    ringShape.absarc(0, 0, 1.7, Math.PI, 0, true);
    ringShape.closePath();
    const archTrimGeo = new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.03,
      bevelSegments: 3,
      curveSegments: 26,
    });
    archTrimGeo.computeVertexNormals();

    // 3. Side Cloister 3-Bay Stone Arcade Wall
    const sideArcade = new THREE.Shape();
    sideArcade.moveTo(-9.5, 0);
    sideArcade.lineTo(5.5, 0);
    sideArcade.lineTo(5.5, 6.4);
    sideArcade.lineTo(-9.5, 6.4);
    sideArcade.closePath();

    for (const cx of [-6.0, -2.5, 1.0]) {
      const bay = new THREE.Path();
      bay.moveTo(cx - 1.38, 0);
      bay.lineTo(cx - 1.38, 2.9);
      bay.absarc(cx, 2.9, 1.38, Math.PI, 0, true);
      bay.lineTo(cx + 1.38, 0);
      bay.closePath();
      sideArcade.holes.push(bay);
    }

    const sideArcadeGeo = new THREE.ExtrudeGeometry(sideArcade, {
      depth: 0.9,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3,
      curveSegments: 24,
    });
    sideArcadeGeo.translate(0, 0, -0.45);
    sideArcadeGeo.computeVertexNormals();

    // 4. Curved Oak Barrel
    const barrelPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.32, 0.01),
      new THREE.Vector2(0.4, 0.34),
      new THREE.Vector2(0.42, 0.52),
      new THREE.Vector2(0.4, 0.72),
      new THREE.Vector2(0.32, 1.02),
      new THREE.Vector2(0.01, 1.04),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 24);
    barrelGeo.computeVertexNormals();

    return {rearTwinArchGeo, archTrimGeo, sideArcadeGeo, barrelGeo};
  }, []);

  return (
    <group>
      {/* Aged Limestone Flagstone Courtyard Floor (Outer Cloisters) */}
      <mesh
        position={[0, 0.002, -3]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[38, 38]} />
        <meshStandardMaterial
          color="#b5ab9b"
          map={floorMaps.map}
          bumpMap={floorMaps.bumpMap}
          bumpScale={0.05}
          roughnessMap={floorMaps.roughnessMap}
          roughness={0.92}
          metalness={0.04}
        />
      </mesh>

      {/* Sun-Bleached Sandy Dirt Central Dueling Lane (matches reference composition) */}
      <mesh
        position={[0, 0.012, -2.5]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow>
        <planeGeometry args={[2.55, 13.5]} />
        <meshStandardMaterial
          color="#dfccb0"
          map={sandMaps.map}
          bumpMap={sandMaps.bumpMap}
          bumpScale={0.032}
          roughnessMap={sandMaps.roughnessMap}
          roughness={0.96}
          metalness={0.02}
        />
      </mesh>

      {/* Long Weathered Wooden Timber Curb Beams bordering the Sand Dueling Lane */}
      {[-1.34, 1.34].map((x) => (
        <mesh
          key={x}
          position={[x, 0.065, -2.5]}
          material={timberBeamMat}
          castShadow
          receiveShadow>
          <boxGeometry args={[0.17, 0.13, 13.6]} />
        </mesh>
      ))}

      {/* ================================================================ */}
      {/* OPEN TWIN-ARCH REAR CLOISTER GALLERY + SUNLIT INNER COURTYARD    */}
      {/* ================================================================ */}
      <group position={[0, 0, -8.8]}>
        <mesh
          geometry={archGeos.rearTwinArchGeo}
          material={stoneWallMat}
          castShadow
          receiveShadow
        />
        {/* Molded Arch Rings framing Left & Right Rear Arches */}
        {[-2.25, 2.25].map((cx) => (
          <mesh
            key={cx}
            geometry={archGeos.archTrimGeo}
            material={trimStoneMat}
            position={[cx, 2.85, 0.54]}
            castShadow
            receiveShadow
          />
        ))}

        {/* Stout Central & Flanking Classical Columns with Plinths & Capitals */}
        {[-4.05, 0, 4.05].map((x) => (
          <group key={x} position={[x, 0, 0.45]}>
            <mesh
              position={[0, 0.24, 0]}
              material={trimStoneMat}
              castShadow
              receiveShadow>
              <cylinderGeometry args={[0.42, 0.48, 0.48, 24]} />
            </mesh>
            <mesh
              position={[0, 0.5, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={trimStoneMat}>
              <torusGeometry args={[0.36, 0.055, 12, 24]} />
            </mesh>
            <mesh
              position={[0, 1.85, 0]}
              material={trimStoneMat}
              castShadow
              receiveShadow>
              <cylinderGeometry args={[0.31, 0.34, 2.65, 24]} />
            </mesh>
            <mesh position={[0, 3.22, 0]} material={trimStoneMat} castShadow>
              <cylinderGeometry args={[0.48, 0.32, 0.36, 24]} />
            </mesh>
          </group>
        ))}

        {/* Upper Stone Cornice & Cloister Window Recesses */}
        <mesh position={[0, 5.55, 0.65]} material={trimStoneMat} castShadow>
          <boxGeometry args={[12.5, 0.28, 0.35]} />
        </mesh>
        {[-2.25, 0, 2.25].map((x) => (
          <mesh key={x} position={[x, 6.45, 0.56]}>
            <boxGeometry args={[0.72, 1.05, 0.14]} />
            <meshStandardMaterial color="#3c342e" roughness={0.95} />
          </mesh>
        ))}
      </group>

      {/* Sunlit Distant Inner Courtyard & Limestone Archway visible through the Twin Arches */}
      <group position={[0, 0, -15.5]}>
        <mesh
          position={[0, 0.005, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow>
          <planeGeometry args={[18, 12]} />
          <meshStandardMaterial
            color="#a99e8c"
            map={floorMaps.map}
            roughness={0.96}
          />
        </mesh>
        {/* Bright sunlit far abbey wall */}
        <mesh position={[0, 3.6, -4.2]} material={trimStoneMat} receiveShadow>
          <boxGeometry args={[18, 7.4, 1.0]} />
        </mesh>
        {/* Soft warm bounce fill light from the open inner courtyard */}
        <pointLight
          color={lightingMode === 'midnight' ? '#8ab4f8' : '#ffe8bd'}
          intensity={lightingMode === 'midnight' ? 12 : 14}
          distance={18}
          decay={1.6}
          position={[0, 4.5, 1.2]}
        />
      </group>

      {/* ================================================================ */}
      {/* LEFT & RIGHT VAULTED CLOISTER ARCADES WITH DEEP SHADOWED WALKWAYS*/}
      {/* ================================================================ */}
      {[-1, 1].map((side) => (
        <group key={side}>
          {/* Sculpted 3-Bay Stone Arcade Wall */}
          <mesh
            geometry={archGeos.sideArcadeGeo}
            material={stoneWallMat}
            position={[side * 4.55, 0, 0]}
            rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}
            castShadow
            receiveShadow
          />
          {/* Shadowed Cloister Roof Vault & Outer Stone Backing Wall */}
          <mesh
            position={[side * 6.4, 5.2, -2.5]}
            material={stoneWallMat}
            castShadow>
            <boxGeometry args={[3.8, 0.55, 18]} />
          </mesh>
          <mesh
            position={[side * 7.8, 3.2, -2.5]}
            material={stoneWallMat}
            receiveShadow>
            <boxGeometry args={[0.9, 6.4, 18]} />
          </mesh>

          {/* Fluted Stone Cloister Columns */}
          {[-7.5, -4.1, -0.7, 2.7].map((z) => (
            <group key={z} position={[side * 4.42, 0, z]}>
              <mesh
                position={[0, 0.24, 0]}
                material={trimStoneMat}
                castShadow
                receiveShadow>
                <cylinderGeometry args={[0.42, 0.48, 0.48, 24]} />
              </mesh>
              <mesh
                position={[0, 0.5, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={trimStoneMat}>
                <torusGeometry args={[0.36, 0.055, 12, 24]} />
              </mesh>
              <mesh
                position={[0, 1.85, 0]}
                material={trimStoneMat}
                castShadow
                receiveShadow>
                <cylinderGeometry args={[0.3, 0.34, 2.65, 24]} />
              </mesh>
              <mesh position={[0, 3.22, 0]} material={trimStoneMat} castShadow>
                <cylinderGeometry args={[0.48, 0.31, 0.36, 24]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Rustic Wooden Armorer's Table & Barrels under the Left Cloister Arch */}
      <group position={[-4.2, 0, -2.3]} rotation={[0, 0.14, 0]}>
        <mesh position={[0, 0.82, 0]} material={timberBeamMat} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.1, 0.92]} />
        </mesh>
        {[-0.68, 0.68].map((lx) =>
          [-0.36, 0.36].map((lz) => (
            <mesh
              key={`${lx}-${lz}`}
              position={[lx, 0.4, lz]}
              material={timberBeamMat}
              castShadow>
              <boxGeometry args={[0.1, 0.8, 0.1]} />
            </mesh>
          )),
        )}
      </group>
      <group position={[-5.3, 0, -3.7]}>
        <mesh geometry={archGeos.barrelGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#593a24" roughness={0.86} />
        </mesh>
        {[0.24, 0.54, 0.84].map((y) => (
          <mesh
            key={y}
            position={[0, y, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            material={hammeredIronMat}>
            <torusGeometry args={[y === 0.54 ? 0.425 : 0.39, 0.018, 10, 24]} />
          </mesh>
        ))}
      </group>

      {/* Lush 3D Climbing Ivy cascading down Columns & Rear Arches */}
      <ClimbingIvySystem />

      {/* Dramatic Diagonal Afternoon Volumetric Sunbeams */}
      <VolumetricLightShafts lightingMode={lightingMode} />

      {/* Warm Subtle Cloister Fill Lights (only bright at Midnight/Fog) */}
      {(lightingMode === 'midnight' || lightingMode === 'fog') && (
        <>
          <pointLight
            color={torchColor}
            intensity={torchIntensity}
            distance={14}
            decay={1.5}
            position={[-3.8, 2.5, -3.2]}
          />
          <pointLight
            color={torchColor}
            intensity={torchIntensity}
            distance={14}
            decay={1.5}
            position={[3.8, 2.5, -3.2]}
          />
        </>
      )}
    </group>
  );
}
