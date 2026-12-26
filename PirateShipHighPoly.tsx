/**
 * Bout 3: the rocking deck of a tall ship under sail.
 *
 * Static timber, guns and rigging are merged into one mesh per material, so
 * the added detail costs few draw calls. Sea, sails, spray and flags move.
 */
import {useFrame} from '@react-three/fiber';
import React, {useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {block, tint} from './CastleCourtyardHighPoly';
import {barrelShape, buildBracket, buildGlassArt, buildLantern, buildMoonArt, HangingAlleyLantern, timberBeam} from './MoonlitAlleyHighPoly';
import {getOceanSurfaceMaps, getSailCanvasMaps} from './PbrMaterials';
import {boxUV, loft, type LoftOptions, merge, normalize, place, seededRandom, sweep, type Vec3} from './sculpt';
import type {LightingMode} from './types';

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

/** Rolling swell, finest near the ship, with foam on the steepest crests. */
function RollingOceanWaves({lightingMode}: {lightingMode: LightingMode}) {
  const oceanMaps = useMemo(() => getOceanSurfaceMaps(), []);

  const {geo, baseX, baseZ} = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 2, 84, 84);
    g.rotateX(-Math.PI / 2);
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const count = pos.count;
    const bx = new Float32Array(count);
    const bz = new Float32Array(count);
    const spread = (u: number) => 88 * (0.3 * u + 0.7 * Math.sign(u) * Math.abs(u) ** 2.4);
    for (let i = 0; i < count; i++) {
      bx[i] = spread(pos.getX(i));
      bz[i] = spread(pos.getZ(i));
      pos.setXYZ(i, bx[i], 0, bz[i]);
      uv.setXY(i, bx[i] / 175, bz[i] / 175);
    }
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 130);
    return {geo: g, baseX: bx, baseZ: bz};
  }, []);

  useEffect(() => () => geo.dispose(), [geo]);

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
    const pArr = geo.getAttribute('position').array as Float32Array;
    const nArr = geo.getAttribute('normal').array as Float32Array;
    const cArr = geo.getAttribute('color').array as Float32Array;
    oceanMaps.map.offset.set(t * 0.03, t * 0.045);
    oceanMaps.bumpMap.offset.set(t * 0.03, t * 0.045);
    const {trough: tr, crest: cr, foam: fm} = palette;

    for (let i = 0; i < baseX.length; i++) {
      const x = baseX[i];
      const z = baseZ[i];
      // Small chop fades with distance, where the grid is too coarse for it
      const near = Math.max(0, 1 - (x * x + z * z) / 1500);
      const [a1, a2, a3, a4] = [x * 0.14 + t * 1.15, z * 0.11 - t * 0.95, x * 0.24 - z * 0.2 + t * 1.85, x * 0.7 + z * 0.9 + t * 2.3];
      const y = Math.sin(a1) * 0.82 + Math.cos(a2) * 0.58 + Math.sin(a3) * 0.32 + Math.sin(a4) * 0.13 * near;
      pArr[i * 3 + 1] = y;
      // Slope of the same waves gives the normal directly
      const dx = Math.cos(a1) * 0.115 + Math.cos(a3) * 0.077 + Math.cos(a4) * 0.091 * near;
      const dz = Math.sin(a2) * -0.064 - Math.cos(a3) * 0.064 + Math.cos(a4) * 0.117 * near;
      const inv = 1 / Math.hypot(dx, 1, dz);
      nArr[i * 3] = -dx * inv;
      nArr[i * 3 + 1] = inv;
      nArr[i * 3 + 2] = -dz * inv;

      const h = Math.max(0, Math.min(1, (y + 1.5) / 3));
      const foam = h > 0.72 ? ((h - 0.72) / 0.28) ** 1.5 * (0.65 + 0.35 * Math.sin(x * 2.1 + z * 1.7 + t)) : 0;
      for (let k = 0; k < 3; k++) {
        const c = tr[k] + (cr[k] - tr[k]) * h;
        cArr[i * 3 + k] = c + (fm[k] - c) * foam;
      }
    }
    for (const name of ['position', 'normal', 'color']) geo.getAttribute(name).needsUpdate = true;
  });

  return (
    <mesh geometry={geo} position={[0, -2.55, -14]}>
      <meshPhysicalMaterial
        vertexColors
        map={oceanMaps.map}
        bumpMap={oceanMaps.bumpMap}
        bumpScale={0.18}
        roughness={0.2}
        metalness={0.1}
        clearcoat={0.9}
        clearcoatRoughness={0.14}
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
    const g = new THREE.PlaneGeometry(width, height, 28, 14);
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
      // The foot arches up between the corners, where the sheets hold it
      arr[i * 3 + 1] = y + vNorm * vNorm * 0.42 * hArch;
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
 * the port OR starboard gunwale rail, arching inward with gravity. Every wave breaks behind the rival, where a
 * near streak cannot pass for a blade.
 */
function SeaSprayMotes({lightingMode}: {lightingMode: LightingMode}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const plumeGroupRef = useRef<THREE.Group>(null);

  const drops = useMemo(() => {
    const rng = seededRandom(5109);
    return Array.from({length: SPRAY_COUNT}, () => ({
      delay: rng() * 0.34,
      dur: 0.72 + rng() * 0.52,
      zOff: (rng() - 0.5) * 2.6,
      xOff: rng() * 0.45,
      yStart: 0.95 + rng() * 0.48,
      vxMag: 0.8 + rng() * 1.7,
      vyStart: 3.1 + rng() * 2.9,
      vz: -rng() * 0.6,
      radius: 0.012 + rng() * 0.022,
      stretch: 0.8 + rng() * 1.4,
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
    const zImpact = -6.6 + ((cycleIdx * 1.1) % 2.2);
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
          zImpact + (i - 1) * 1.1,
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
 * Subtle Diagonal Sunbeams cutting across the ship rigging. They fade out above
 * the deck; a beam that meets it leaves a hard line across the planks.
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
        {pos: [-1.4, 4.2, -2.5] as [number, number, number], rot: [0.05, 0.15, -0.48] as [number, number, number], size: [3.2, 7.6] as [number, number]},
        {pos: [1.1, 4.4, -5.8] as [number, number, number], rot: [0.08, -0.1, -0.45] as [number, number, number], size: [3.6, 7.8] as [number, number]},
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

// ---------------------------------------------------------------------------
// Ship. Deck level is y = 0; the bow is behind the player, the stern ahead.
// ---------------------------------------------------------------------------

/** Inner face of the bulwarks. */
const SIDE_X = 4.5;
/** Front of the stern cabin. */
const CABIN_Z = -7.95;
const QUARTER_Y = 2.5;
const MAST_Z = -6.3;
const GUN_Z = [-2.55, -4.95];

type Bin = Record<'deck' | 'oak' | 'dark' | 'paint' | 'gold' | 'iron' | 'bronze' | 'rope' | 'glass' | 'pitch', THREE.BufferGeometry[]>;

const turned = (rows: [number, number][], nu = 20, nv = rows.length * 4) =>
  loft({rings: rows.map(([y, r]) => [y, r, r, r]), nu, nv, uv: 1});

/** Rope between two points, sagging by `sag`. */
function rope(a: Vec3, b: Vec3, r: number, sag = 0) {
  const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  return sweep([a, mid, b], () => r, {seg: sag ? 16 : 2, sides: 6, uv: 8});
}

const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function addDeck(to: Bin, rng: () => number) {
  // Separate planks over black pitch, so the caulked seams have real depth
  const w = 0.196;
  const rows = 46;
  for (let i = 0; i < rows; i++) {
    const x = (i - (rows - 1) / 2) * w;
    let z = 4.6;
    while (z > -8.2) {
      const len = (z === 4.6 ? 0.8 : 2.2) + rng() * 1.8;
      const plank = timberBeam(w - 0.009, len - 0.007, 0.07, rng);
      to.deck.push(place(tint(plank, 0.92 + rng() * 0.22), [x, -0.035 - rng() * 0.0025, z - len / 2], [Math.PI / 2, 0, 0]));
      for (const end of [z - 0.06, z - len + 0.06]) {
        for (const s of [-1, 1]) to.pitch.push(place(new THREE.CircleGeometry(0.0085, 7), [x + s * 0.052, 0.0012, end], [-Math.PI / 2, 0, 0]));
      }
      z -= len;
    }
  }
  to.pitch.push(place(new THREE.BoxGeometry(9.4, 0.5, 14), [0, -0.29, -2]));

  // Cargo hatch: raised coaming and a lattice over the dark hold
  const z0 = -4.15;
  const half = 1.02;
  for (const s of [-1, 1]) {
    to.oak.push(
      place(timberBeam(0.13, half * 2 + 0.26, 0.16, rng), [0, 0.07, z0 + s * (half + 0.065)], [0, 0, Math.PI / 2]),
      place(timberBeam(0.13, half * 2, 0.16, rng), [s * (half + 0.065), 0.07, z0], [Math.PI / 2, 0, 0]),
    );
    for (const e of [-1, 1]) to.iron.push(place(block(0.2, 0.012, 0.2, 0.004), [s * (half + 0.045), 0.153, z0 + e * (half + 0.045)]));
  }
  to.pitch.push(place(new THREE.PlaneGeometry(half * 2, half * 2), [0, 0.012, z0], [-Math.PI / 2, 0, 0]));
  for (let i = 0; i < 12; i++) {
    const d = -half + ((i + 0.5) * half * 2) / 12;
    to.oak.push(
      place(timberBeam(0.062, half * 2, 0.05, rng), [d, 0.088, z0], [Math.PI / 2, 0, 0]),
      place(timberBeam(0.062, half * 2, 0.05, rng), [0, 0.078, z0 + d], [Math.PI / 2, 0, Math.PI / 2]),
    );
  }
}

function addBulwark(to: Bin, side: 1 | -1, rng: () => number) {
  const beamZ = (bin: THREE.BufferGeometry[], w: number, len: number, d: number, x: number, y: number, z: number) =>
    bin.push(place(timberBeam(d, len, w, rng), [side * x, y, z], [Math.PI / 2, 0, 0]));
  const [zFront, zBack] = [4.2, CABIN_Z];
  // Planking, split around the gunports
  for (let i = 0; i < 6; i++) {
    const y = 0.11 + i * 0.205;
    const cuts = i > 0 && i < 5 ? GUN_Z : [];
    let from = zFront;
    for (const g of [...cuts, NaN]) {
      const to2 = Number.isNaN(g) ? zBack : g + 0.42;
      beamZ(to.oak, 0.197, from - to2, 0.09, SIDE_X + 0.05, y, (from + to2) / 2);
      // Solid backing, or bright sea flickers through the seams as the ship rolls
      to.pitch.push(place(new THREE.BoxGeometry(0.03, 0.21, from - to2), [side * (SIDE_X + 0.09), y, (from + to2) / 2]));
      from = g - 0.42;
    }
  }
  beamZ(to.dark, 0.16, zFront - zBack, 0.16, SIDE_X - 0.02, 0.07, (zFront + zBack) / 2);
  // Capping rail with a molded lip
  beamZ(to.dark, 0.09, zFront - zBack + 0.2, 0.36, SIDE_X + 0.04, 1.355, (zFront + zBack) / 2);
  beamZ(to.dark, 0.05, zFront - zBack + 0.2, 0.24, SIDE_X + 0.02, 1.29, (zFront + zBack) / 2);
  beamZ(to.gold, 0.02, zFront - zBack + 0.2, 0.02, SIDE_X - 0.105, 1.262, (zFront + zBack) / 2);
  // Outer hull seen through the ports
  for (const z of [3.2, 1.9, 0.6, -0.6, -1.75, -3.35, -4.15, -5.75, -6.9]) {
    to.oak.push(place(timberBeam(0.15, 1.24, 0.13, rng), [side * (SIDE_X - 0.06), 0.63, z], [0, 0, side * -0.02]));
    for (const y of [0.35, 0.95]) to.iron.push(place(new THREE.SphereGeometry(0.017, 8, 6), [side * (SIDE_X - 0.128), y, z]));
  }

  for (const z of GUN_Z) {
    // Port frame, and its lid triced up outside
    for (const s of [-1, 1]) {
      to.dark.push(
        place(timberBeam(0.09, 0.94, 0.19, rng), [side * (SIDE_X + 0.03), 0.62, z + s * 0.42], [0, Math.PI / 2, 0]),
        place(timberBeam(0.19, 0.92, 0.09, rng), [side * (SIDE_X + 0.03), 0.62 + s * 0.43, z], [Math.PI / 2, 0, 0]),
      );
    }
    addCannon(to, side, z, rng);
  }

  // Pin rail with coiled lines
  const zPin = MAST_Z + 0.55;
  beamZ(to.dark, 0.07, 1.5, 0.17, SIDE_X - 0.15, 1.05, zPin);
  for (let i = 0; i < 5; i++) {
    const z = zPin - 0.58 + i * 0.29;
    to.gold.push(place(turned([[-0.17, 0.011], [-0.02, 0.013], [0, 0.021], [0.03, 0.013], [0.1, 0.021], [0.15, 0.017], [0.165, 0]], 12), [side * (SIDE_X - 0.17), 1.09, z]));
    if (i % 2) continue;
    for (let k = 0; k < 4; k++) {
      const r = 0.085 + k * 0.011;
      const loop: Vec3[] = Array.from({length: 14}, (_, n) => {
        const a = (n / 14) * Math.PI * 2;
        return [side * (SIDE_X - 0.215 - 0.012 * (k % 2)), 0.86 + Math.cos(a) * r * 2.1, z + Math.sin(a) * r];
      });
      to.rope.push(sweep(loop, () => 0.0115, {closed: true, seg: 36, sides: 6, uv: 8}));
    }
  }

  // Shrouds and ratlines up to the fighting top
  const feet = [-0.75, -0.25, 0.25, 0.75].map((d): Vec3 => [side * (SIDE_X + 0.2), 1.46, MAST_Z + d]);
  const top: Vec3 = [side * 0.42, 8.5, MAST_Z];
  for (const foot of feet) {
    to.rope.push(rope(mix3(foot, top, 0.05), top, 0.021));
    // Deadeyes laced to the rail
    for (const t of [0.012, 0.052]) {
      const at = mix3(foot, top, t);
      to.dark.push(place(turned([[-0.028, 0.045], [-0.02, 0.066], [0, 0.058], [0.02, 0.066], [0.028, 0.045]], 18), at, [0, 0, Math.PI / 2]));
    }
    for (const d of [-0.03, 0, 0.03]) to.rope.push(rope([foot[0], foot[1], foot[2] + d], mix3([foot[0], foot[1], foot[2] + d], top, 0.05), 0.0065));
  }
  for (let i = 0; i < 17; i++) {
    const t = 0.1 + i * 0.05;
    const pts = feet.map((f) => mix3(f, top, t));
    to.rope.push(sweep(pts.map((p, k): Vec3 => [p[0], p[1] - (k % 2) * 0.012, p[2]]), () => 0.0105, {seg: 9, sides: 5, uv: 8}));
  }
}

function addCannon(out: Bin, side: 1 | -1, z: number, rng: () => number) {
  const to: Pick<Bin, 'bronze' | 'oak' | 'iron' | 'rope'> = {bronze: [], oak: [], iron: [], rope: []};
  const barrel = merge(
    loft({
      rings: [[-0.8, 0], [-0.79, 0.03], [-0.75, 0.062], [-0.71, 0.05], [-0.675, 0.034], [-0.65, 0.07], [-0.62, 0.17], [-0.6, 0.196], [-0.565, 0.196], [-0.55, 0.178],
        [-0.4, 0.176], [-0.2, 0.172], [-0.18, 0.186], [-0.15, 0.186], [-0.13, 0.16], [0.1, 0.152], [0.28, 0.142], [0.3, 0.155], [0.325, 0.155], [0.345, 0.133], [0.6, 0.118],
        [0.7, 0.118], [0.76, 0.142], [0.8, 0.16], [0.825, 0.155], [0.835, 0.13], [0.83, 0.075], [0.72, 0.07]].map(([y, r]) => [y, r, r, r]),
      nu: 44, nv: 150, uv: 1,
    }),
    // Trunnions, lifting handles and the vent
    place(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 20), [0, -0.02, -0.02], [Math.PI / 2, 0, 0]),
    ...[-1, 1].map((s) => sweep([[-0.13, -0.08, s * 0.07], [-0.21, -0.05, s * 0.075], [-0.215, 0.05, s * 0.075], [-0.125, 0.08, s * 0.07]], (t) => 0.013 + 0.006 * Math.sin(t * Math.PI), {seg: 20, sides: 8})),
    place(new THREE.TorusGeometry(0.02, 0.006, 8, 16), [-0.178, -0.5, 0], [0, Math.PI / 2, 0]),
  );
  // Built along +Y; laid flat with the muzzle outboard
  to.bronze.push(place(barrel, [3.92, 0.62, 0], [0, 0, -Math.PI / 2 + 0.03]));
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.62, 0.13);
  for (const [x, y] of [[-0.62, 0.28], [-0.46, 0.28], [-0.46, 0.38], [-0.3, 0.38], [-0.3, 0.48], [-0.12, 0.48], [-0.12, 0.6], [0.38, 0.6], [0.42, 0.13], [0.1, 0.13], [0, 0.2], [-0.2, 0.2], [-0.3, 0.13]]) cheek.lineTo(x, y);
  cheek.closePath();
  const wood: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    wood.push(place(new THREE.ExtrudeGeometry(cheek, {depth: 0.09, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1}), [3.86, 0, s * 0.225 - 0.045]));
    for (const x of [-0.42, 0.24]) {
      to.oak.push(place(turned([[-0.045, 0.02], [-0.045, 0.115], [-0.035, 0.125], [0.035, 0.125], [0.045, 0.115], [0.045, 0.02]], 28), [3.86 + x, 0.127, s * 0.335], [Math.PI / 2, 0, 0]));
      to.iron.push(place(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), [3.86 + x, 0.127, s * 0.345], [Math.PI / 2, 0, 0]));
    }
    to.iron.push(
      place(block(0.2, 0.014, 0.1, 0.004), [3.87, 0.655, s * 0.225]),
      ...[-0.38, -0.2, 0.1, 0.32].map((x) => place(new THREE.SphereGeometry(0.018, 10, 8), [3.86 + x, 0.3 + (x > 0 ? 0.12 : 0), s * 0.28])),
      place(new THREE.TorusGeometry(0.04, 0.011, 8, 20), [4.4, 0.55, s * 0.62], [0, Math.PI / 2, 0]),
    );
  }
  to.oak.push(...wood.map((g) => {
    normalize(g);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.8, uv.getX(i) * 0.8);
    return tint(g, 0.9);
  }));
  to.oak.push(
    place(timberBeam(0.09, 0.58, 0.09, rng), [3.44, 0.127, 0], [Math.PI / 2, 0, 0]), place(timberBeam(0.09, 0.58, 0.09, rng), [4.1, 0.127, 0], [Math.PI / 2, 0, 0]),
    place(timberBeam(0.3, 0.6, 0.06, rng), [3.62, 0.31, 0], [Math.PI / 2, 0, Math.PI / 2]), place(timberBeam(0.12, 0.4, 0.1, rng), [3.36, 0.4, 0], [0, 0, Math.PI / 2 + 0.1]),
  );
  to.rope.push(sweep([[4.4, 0.55, 0.62], [3.75, 0.36, 0.58], [3.2, 0.42, 0.3], [3.16, 0.6, 0], [3.2, 0.42, -0.3], [3.75, 0.36, -0.58], [4.4, 0.55, -0.62]], () => 0.022, {seg: 60, sides: 8, uv: 8}));
  // Everything above was built for the +X side at z = 0
  for (const key of ['bronze', 'oak', 'iron', 'rope'] as const) {
    // Half a turn, rather than a mirror, keeps the faces outward
    out[key].push(place(merge(...to[key]), [0, 0, z], [0, side > 0 ? 0 : Math.PI, 0]));
  }
}

function addCabin(to: Bin, rng: () => number) {
  const wide = (bin: THREE.BufferGeometry[], h: number, len: number, d: number, x: number, y: number, z: number) =>
    bin.push(place(timberBeam(h, len, d, rng), [x, y, z], [0, 0, Math.PI / 2]));
  const z = CABIN_Z;
  // Solid backing, or bright sea flickers through the seams as the ship rolls
  to.pitch.push(place(new THREE.BoxGeometry(SIDE_X * 2, 2.42, 0.04), [0, 1.21, z - 0.07]));
  // Painted boards behind the openings
  for (let i = 0; i < 11; i++) {
    const y = 0.11 + i * 0.215;
    for (const [a, b] of [[-SIDE_X, -2.72], [-2.72, -0.95], [-0.95, 0.95], [0.95, 2.72], [2.72, SIDE_X]]) {
      // Lapped like clapboard: open seams this thin crawl with glints at a distance
      const board = boxUV(new THREE.BoxGeometry(0.236, b - a, 0.03), 0.8);
      const uv = board.getAttribute('uv');
      const [u0, v0] = [rng() * 5, rng() * 5];
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + u0, uv.getY(k) + v0);
      to.paint.push(place(place(tint(board, 0.75 + rng() * 0.35), [0, 0, 0], [0, 0, Math.PI / 2]), [(a + b) / 2, y, z - 0.018], [-0.075, 0, 0]));
    }
  }
  // Pilasters with gilded capitals
  for (const x of [-4.38, -2.72, -0.95, 0.95, 2.72, 4.38]) {
    to.dark.push(place(timberBeam(0.2, 2.3, 0.12, rng), [x, 1.15, z + 0.05]), place(block(0.27, 0.16, 0.18, 0.02), [x, 0.08, z + 0.06]));
    to.gold.push(place(block(0.26, 0.045, 0.17, 0.012), [x, 2.12, z + 0.06]), place(block(0.24, 0.03, 0.155, 0.01), [x, 1.98, z + 0.06]));
    for (const s of [-1, 1]) {
      to.gold.push(sweep([[x + s * 0.02, 2.0, z + 0.13], [x + s * 0.1, 2.03, z + 0.135], [x + s * 0.115, 2.09, z + 0.135], [x + s * 0.075, 2.105, z + 0.135], [x + s * 0.07, 2.07, z + 0.135]], (t) => 0.011 - 0.004 * t, {seg: 24, sides: 7}));
    }
  }
  // Cornice under the quarterdeck
  wide(to.dark, 0.12, SIDE_X * 2, 0.26, 0, 2.24, z + 0.07);
  wide(to.gold, 0.035, SIDE_X * 2, 0.05, 0, 2.165, z + 0.12);
  wide(to.dark, 0.1, SIDE_X * 2 + 0.2, 0.42, 0, 2.45, z + 0.1);
  wide(to.gold, 0.03, SIDE_X * 2 + 0.2, 0.04, 0, 2.385, z + 0.29);
  for (let i = 0; i < 31; i++) to.gold.push(place(block(0.09, 0.055, 0.05, 0.012), [-4.35 + i * 0.29, 2.335, z + 0.2]));

  // Stern windows with leaded lights
  for (const x of [-1.835, 1.835]) {
    const [w, h, y] = [1.14, 0.94, 0.94];
    to.glass.push(place(new THREE.PlaneGeometry(w, h), [x, y + h / 2, z + 0.025]));
    for (const s of [-1, 1]) to.dark.push(place(timberBeam(0.1, h + 0.16, 0.12, rng), [x + s * (w / 2 + 0.03), y + h / 2, z + 0.06]));
    wide(to.dark, 0.12, w + 0.4, 0.22, x, y - 0.05, z + 0.09);
    wide(to.dark, 0.1, w + 0.28, 0.14, x, y + h + 0.03, z + 0.07);
    for (let i = 1; i < 4; i++) to.dark.push(place(timberBeam(0.032, h, 0.05, rng), [x - w / 2 + (w * i) / 4, y + h / 2, z + 0.05]));
    for (const t of [0.36, 0.7]) wide(to.dark, 0.032, w, 0.05, x, y + h * t, z + 0.05);
    wide(to.gold, 0.022, w + 0.2, 0.03, x, y - 0.12, z + 0.17);
    // Painted panel under each window
    for (const s of [-1, 1]) to.gold.push(sweep([[x + s * 0.05, 0.5, z + 0.03], [x + s * 0.2, 0.62, z + 0.035], [x + s * 0.42, 0.56, z + 0.035], [x + s * 0.44, 0.4, z + 0.035], [x + s * 0.32, 0.37, z + 0.035], [x + s * 0.31, 0.46, z + 0.035], [x + s * 0.37, 0.47, z + 0.035]], (t) => 0.018 * (1 - 0.6 * t), {seg: 40, sides: 8}));
    to.gold.push(place(turned([[0, 0.055], [0.02, 0.05], [0.035, 0.02], [0.04, 0]], 20), [x, 0.5, z + 0.02], [Math.PI / 2, 0, 0]));
  }
  // Double doors to the great cabin
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) to.oak.push(place(timberBeam(0.185, 1.86, 0.06, rng), [s * (0.1 + i * 0.19), 0.96, z + 0.03]));
    to.dark.push(place(timberBeam(0.13, 2.02, 0.15, rng), [s * 0.66, 1.01, z + 0.06]));
    for (const y of [0.4, 1.5]) to.iron.push(place(block(0.5, 0.05, 0.015, 0.006), [s * 0.34, y, z + 0.068]));
    to.gold.push(place(new THREE.TorusGeometry(0.045, 0.01, 8, 24), [s * 0.09, 0.98, z + 0.085]));
  }
  wide(to.dark, 0.14, 1.5, 0.17, 0, 1.98, z + 0.07);

  // Stairs up both sides
  for (const s of [-1, 1]) {
    const x = s * 3.6;
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      to.oak.push(place(timberBeam(0.05, 1.0, 0.25, rng), [x, ((i + 1) * QUARTER_Y) / (steps + 0.4), z + 1.9 - i * 0.205], [0, 0, Math.PI / 2]));
    }
    const run = Math.hypot(QUARTER_Y, 1.95);
    const lean = -Math.atan2(1.95, QUARTER_Y);
    for (const e of [-1, 1]) {
      to.dark.push(place(timberBeam(0.06, run + 0.1, 0.26, rng), [x + e * 0.53, QUARTER_Y / 2, z + 1.05], [lean, 0, 0]));
      to.dark.push(place(timberBeam(0.06, run, 0.08, rng), [x + e * 0.53, QUARTER_Y / 2 + 0.92, z + 1.05], [lean, 0, 0]));
      for (const t of [0.04, 0.35, 0.66, 0.96]) to.oak.push(place(baluster(0.82), [x + e * 0.53, t * QUARTER_Y + 0.06, z + 2.0 - t * 1.95]));
    }
  }

  // Quarterdeck floor, balustrade and stern rail
  to.deck.push(place(timberBeam(9.2, 6, 0.08, rng), [0, QUARTER_Y - 0.02, z - 2.9], [Math.PI / 2, 0, 0]));
  const zr = z + 0.16;
  wide(to.dark, 0.075, 5.9, 0.17, 0, QUARTER_Y + 0.86, zr);
  wide(to.dark, 0.06, 5.9, 0.12, 0, QUARTER_Y + 0.05, zr);
  for (let i = 0; i < 25; i++) to.oak.push(place(baluster(0.78), [-2.76 + i * 0.23, QUARTER_Y + 0.06, zr]));
  for (const s of [-1, 1]) {
    to.dark.push(place(block(0.17, 1.02, 0.17, 0.015), [s * 2.97, QUARTER_Y + 0.5, zr]));
    to.gold.push(place(turned([[0, 0.05], [0.03, 0.08], [0.1, 0.085], [0.16, 0.05], [0.19, 0.012], [0.2, 0]], 24), [s * 2.97, QUARTER_Y + 1.01, zr]));
    // Side rails running aft
    to.oak.push(place(timberBeam(0.12, 5.7, 0.95, rng), [s * (SIDE_X + 0.05), QUARTER_Y + 0.46, z - 2.7], [Math.PI / 2, 0, 0]));
    to.dark.push(place(timberBeam(0.26, 5.9, 0.09, rng), [s * (SIDE_X + 0.05), QUARTER_Y + 0.98, z - 2.7], [Math.PI / 2, 0, 0]));
  }
  // Curved, carved stern board
  const crest = new THREE.Shape();
  crest.moveTo(-4.6, 0);
  crest.lineTo(-4.6, 1.05);
  crest.bezierCurveTo(-3.4, 1.05, -3.0, 1.75, -1.7, 1.75);
  crest.bezierCurveTo(-0.9, 1.75, -0.7, 2.1, 0, 2.1);
  crest.bezierCurveTo(0.7, 2.1, 0.9, 1.75, 1.7, 1.75);
  crest.bezierCurveTo(3.0, 1.75, 3.4, 1.05, 4.6, 1.05);
  crest.lineTo(4.6, 0);
  to.paint.push(place(new THREE.ExtrudeGeometry(crest, {depth: 0.14, bevelEnabled: false, curveSegments: 24}), [0, QUARTER_Y, z - 5.7]));
  const line = crest.getPoints(24).slice(1, -1);
  to.gold.push(sweep(line.map((p): Vec3 => [p.x, QUARTER_Y + p.y, z - 5.55]), () => 0.055, {seg: 160, sides: 8}));
  to.dark.push(place(new THREE.CylinderGeometry(0.035, 0.06, 4.6, 14), [0, QUARTER_Y + 3.4, z - 5.8]));
}

/** Turned spindle standing on y = 0. */
function baluster(h: number) {
  return turned(([[0, 0.036], [0.06, 0.036], [0.09, 0.02], [0.16, 0.026], [0.34, 0.041], [0.52, 0.026], [0.66, 0.017], [0.74, 0.027], [0.8, 0.018], [0.92, 0.034], [1, 0.034]] as [number, number][]).map(([y, r]): [number, number] => [y * h, r]), 14, 30);
}

function addMast(to: Bin) {
  const stave: LoftOptions = {
    rings: [[0, 0.34, 0.34, 0.34], [3, 0.33, 0.33, 0.33], [8.6, 0.25, 0.25, 0.25], [13, 0.17, 0.17, 0.17]],
    nu: 60, nv: 30, uv: 0.8,
    disp: (a) => -0.006 * Math.abs(Math.cos(a * 6)) ** 30, shade: (a) => 0.95 - 0.3 * Math.abs(Math.cos(a * 6)) ** 24,
  };
  to.oak.push(place(loft(stave), [0, 0, MAST_Z]));
  to.dark.push(place(turned([[0, 0.55], [0.1, 0.55], [0.14, 0.5], [0.2, 0.42], [0.24, 0.36]], 40), [0, 0, MAST_Z]));
  for (const y of [0.75, 1.7, 2.65, 3.6, 4.55, 5.5]) {
    to.iron.push(place(turned([[-0.045, 0.335], [-0.04, 0.352], [0.04, 0.352], [0.045, 0.335]], 48), [0, y, MAST_Z]));
  }
  // Rope wound around the mast above head height
  const wound: Vec3[] = Array.from({length: 90}, (_, i) => {
    const a = (i / 89) * Math.PI * 2 * 7;
    return [Math.sin(a) * 0.35, 2.05 + (i / 89) * 0.34, MAST_Z + Math.cos(a) * 0.35];
  });
  to.rope.push(sweep(wound, () => 0.023, {seg: 260, sides: 7, uv: 8}));
  // Fighting top
  to.dark.push(
    place(turned([[-0.4, 0.3], [-0.12, 0.9], [-0.1, 1.24], [0.04, 1.26], [0.05, 0.3]], 40), [0, 8.6, MAST_Z]),
    place(new THREE.TorusGeometry(1.2, 0.045, 8, 48), [0, 9.25, MAST_Z], [Math.PI / 2, 0, 0]),
  );
  for (let i = 0; i < 14; i++) to.oak.push(place(baluster(0.6), [Math.sin((i / 14) * Math.PI * 2) * 1.2, 8.65, MAST_Z + Math.cos((i / 14) * Math.PI * 2) * 1.2]));
  // Yards, slung forward of the mast
  for (const [y, len, r] of [[6.65, 6.1, 0.15], [10.6, 4.6, 0.11]]) {
    to.dark.push(place(turned([[-len, r * 0.45], [-len * 0.5, r * 0.85], [0, r], [len * 0.5, r * 0.85], [len, r * 0.45]], 20), [0, y, MAST_Z + 0.42], [0, 0, Math.PI / 2]));
    for (let i = 0; i < 22; i++) {
      to.rope.push(place(new THREE.TorusGeometry(r * 0.98, 0.014, 6, 18), [-len * 0.84 + (i * len * 1.68) / 21, y - 0.012, MAST_Z + 0.42], [0, Math.PI / 2, 0]));
    }
    for (const s of [-1, 1]) to.rope.push(rope([s * len * 0.95, y, MAST_Z + 0.42], [0, y + 2.2, MAST_Z], 0.014));
  }
  // Sheets from the sail corners to the rail, and stays running overhead
  for (const s of [-1, 1]) {
    to.rope.push(
      rope([s * 5.0, 3.75, MAST_Z + 0.9], [s * (SIDE_X + 0.05), 1.42, MAST_Z + 1.7], 0.016),
      rope([s * 0.1, 8.5, MAST_Z + 0.2], [s * 2.6, 6.4, 6], 0.022, 0.25),
    );
  }
}

function addDeckGear(to: Bin, rng: () => number) {
  const barrel = (x: number, z: number, turn: number) => {
    to.oak.push(place(loft(barrelShape), [x, 0, z], [0, turn, 0]), place(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 32), [x, 0.88, z]));
    for (const [y, w] of [[0.08, 0.3], [0.28, 0.345], [0.64, 0.345], [0.84, 0.3]]) {
      to.iron.push(place(loft({rings: [[-0.024, w, w, w], [0.024, w, w, w]], nu: 60, nv: 2, thick: 0.005}), [x, y, z]));
    }
  };
  barrel(-2.45, -7.35, 0.4);
  barrel(2.42, -7.3, 1.3);
  barrel(2.62, -6.62, 2.1);
  for (const s of [-1, 1]) {
    // Shot rack between the guns
    const z = -3.75;
    to.dark.push(place(timberBeam(0.3, 0.74, 0.07, rng), [s * 4.1, 0.035, z], [Math.PI / 2, 0, 0]));
    const shot = (x: number, y: number, dz: number) => to.iron.push(place(new THREE.SphereGeometry(0.082, 22, 16), [s * 4.1 + x, y, z + dz]));
    for (let i = 0; i < 4; i++) for (const x of [-0.083, 0.083]) shot(x, 0.145, -0.25 + i * 0.167);
    for (let i = 0; i < 3; i++) shot(0, 0.262, -0.167 + i * 0.167);
    // Flat-coiled line
    const [cx, cz] = [s * 2.55, -5.75];
    const coil: Vec3[] = [];
    for (let i = 0; i <= 130; i++) {
      const a = (i / 130) * Math.PI * 2 * 7;
      const r = 0.07 + (i / 130) * 0.29;
      coil.push([cx + Math.cos(a) * r, 0.021, cz + Math.sin(a) * r]);
    }
    coil.push([cx + 0.5, 0.021, cz + 0.3], [cx + s * 0.9, 0.021, cz + 0.34]);
    to.rope.push(sweep(coil, () => 0.0205, {seg: 340, sides: 7, uv: 8}));
    for (let k = 0; k < 4; k++) {
      const ring: Vec3[] = Array.from({length: 16}, (_, n) => [cx + Math.cos((n / 16) * Math.PI * 2) * (0.3 - k * 0.012), 0.055 + k * 0.034, cz + Math.sin((n / 16) * Math.PI * 2) * (0.3 - k * 0.012)]);
      to.rope.push(sweep(ring, () => 0.0205, {closed: true, seg: 40, sides: 7, uv: 8}));
    }
  }
  // Water bucket by the port stairs
  to.oak.push(place(turned([[0.02, 0], [0.02, 0.11], [0.0, 0.12], [0.26, 0.15], [0.26, 0.138], [0.05, 0.11]], 26), [-2.35, 0, -6.62]));
  to.iron.push(place(turned([[0.05, 0.127], [0.08, 0.131]], 26), [-2.35, 0, -6.62]), place(turned([[0.19, 0.145], [0.22, 0.149]], 26), [-2.35, 0, -6.62]));
  to.rope.push(sweep([[-2.5, 0.25, -6.62], [-2.46, 0.4, -6.6], [-2.24, 0.4, -6.6], [-2.2, 0.25, -6.62]], () => 0.01, {seg: 24, sides: 6}));
}

function buildWheel() {
  const wood: THREE.BufferGeometry[] = [];
  const gold: THREE.BufferGeometry[] = [];
  for (const [r, t] of [[0.56, 0.045], [0.3, 0.03]]) {
    wood.push(place(loft({rings: [[-0.035, r + t, r + t, r + t], [0.035, r + t, r + t, r + t]], nu: 80, nv: 3, thick: t * 2, uv: 1}), [0, 0, 0], [Math.PI / 2, 0, 0]));
  }
  for (let i = 0; i < 8; i++) {
    wood.push(place(turned([[0.08, 0.026], [0.2, 0.034], [0.32, 0.022], [0.46, 0.032], [0.6, 0.026], [0.66, 0.018], [0.74, 0.03], [0.82, 0.024], [0.86, 0]], 14), [0, 0, 0], [0, 0, (i * Math.PI) / 4]));
  }
  for (const z of [0.038, -0.038]) gold.push(place(new THREE.TorusGeometry(0.56, 0.011, 8, 80), [0, 0, z]));
  gold.push(place(turned([[-0.08, 0.02], [-0.07, 0.1], [0.05, 0.1], [0.08, 0.05], [0.1, 0]], 32), [0, 0, 0], [Math.PI / 2, 0, 0]));
  return {wood: merge(...wood), gold: merge(...gold)};
}

/** Skull over crossed cutlasses. */
function buildFlagArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#121013';
  c.fillRect(0, 0, 512, 340);
  c.strokeStyle = c.fillStyle = '#d9d0bd';
  for (const s of [-1, 1]) {
    c.lineCap = 'round';
    c.lineWidth = 17;
    c.beginPath();
    c.moveTo(256 - s * 105, 292);
    c.quadraticCurveTo(256 + s * 60, 240, 256 + s * 122, 118);
    c.stroke();
    c.lineWidth = 12;
    c.beginPath();
    c.arc(256 - s * 98, 284, 25, 0, Math.PI * 2);
    c.stroke();
  }
  c.beginPath();
  c.ellipse(256, 122, 68, 64, 0, 0, Math.PI * 2);
  c.fill();
  c.fillRect(219, 160, 74, 48);
  c.fillStyle = '#121013';
  for (const s of [-1, 1]) {
    c.beginPath();
    c.ellipse(256 + s * 28, 128, 18, 20, s * 0.2, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.moveTo(256, 146);
  c.lineTo(246, 168);
  c.lineTo(266, 168);
  c.fill();
  for (let i = 0; i < 4; i++) c.fillRect(230 + i * 16, 184, 4, 26);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Banked cumulus over the horizon, painted as light with soft shadow below. */
function buildCloudArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(88);
  for (let b = 0; b < 15; b++) {
    const cx = (b + rng() * 0.8) * 140;
    const base = 410 - rng() * 190;
    const size = 50 + rng() * 85;
    for (let i = 0; i < 46; i++) {
      const u = rng() * 2 - 1;
      const x = cx + u * size * 2.4;
      const lift = rng() * (1 - u * u);
      const y = base - lift * size * 1.15;
      const r = size * (0.22 + 0.4 * rng()) * (1 - 0.45 * Math.abs(u));
      const tone = Math.round(168 + 87 * lift);
      const g = c.createRadialGradient(x - r * 0.2, y - r * 0.25, 0, x, y, r);
      g.addColorStop(0, `rgba(${tone},${tone},${tone},0.5)`);
      g.addColorStop(0.55, `rgba(${tone},${tone},${tone},0.24)`);
      g.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Two headlands and a distant ship on the horizon. */
function buildHorizon() {
  const land = (points: [number, number][]) => {
    const s = new THREE.Shape();
    s.moveTo(points[0][0], -3);
    for (const [x, y] of points) s.lineTo(x, y);
    s.lineTo(points[points.length - 1][0], -3);
    return place(new THREE.ShapeGeometry(s), [0, 0, -70]);
  };
  const ridge = (x0: number, x1: number, h: number, seed: number) => {
    const rng = seededRandom(seed);
    return land(Array.from({length: 41}, (_, i): [number, number] => {
      const t = i / 40;
      return [x0 + (x1 - x0) * t, -1.6 + h * Math.sin(Math.PI * t) ** 0.8 * (0.7 + 0.3 * Math.sin(t * 9 + seed)) + rng() * 0.22];
    }));
  };
  const ship: THREE.BufferGeometry[] = [];
  for (const [x, h, w] of [[-1.5, 2.7, 0.75], [0, 3.4, 0.95], [1.4, 2.4, 0.7]]) {
    for (let k = 0; k < 3; k++) {
      const s = new THREE.Shape();
      const y = 0.25 + (h * k) / 3;
      const wide = w * (1 - k * 0.2);
      s.moveTo(x - wide, y);
      s.quadraticCurveTo(x, y + 0.14, x + wide, y);
      s.lineTo(x + wide * 0.82, y + h / 3 - 0.09);
      s.lineTo(x - wide * 0.82, y + h / 3 - 0.09);
      ship.push(new THREE.ShapeGeometry(s));
    }
  }
  const hull = new THREE.Shape();
  hull.moveTo(-2.7, 0.35);
  hull.quadraticCurveTo(0, -0.1, 2.5, 0.15);
  hull.lineTo(3.7, 0.65);
  hull.lineTo(2.2, -0.9);
  hull.lineTo(-2.3, -0.9);
  ship.push(new THREE.ShapeGeometry(hull));
  return merge(ridge(-62, -24, 7.5, 4), ridge(20, 70, 5.4, 9), place(merge(...ship), [17, -0.4, -66], [0, 0, 0.03], 0.9));
}

function buildAll() {
  const to: Bin = {deck: [], oak: [], dark: [], paint: [], gold: [], iron: [], bronze: [], rope: [], glass: [], pitch: []};
  const rng = seededRandom(1720);
  addDeck(to, rng);
  addBulwark(to, 1, rng);
  addBulwark(to, -1, rng);
  addCabin(to, rng);
  addMast(to);
  addDeckGear(to, rng);
  return {
    ...(Object.fromEntries(Object.entries(to).map(([k, v]) => [k, merge(...v)])) as Record<keyof Bin, THREE.BufferGeometry>),
    wheel: buildWheel(),
    lantern: buildLantern(),
    bracket: buildBracket(),
    glassArt: buildGlassArt(),
    moon: buildMoonArt(),
    clouds: buildCloudArt(),
    flag: buildFlagArt(),
    horizon: buildHorizon(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

/** Cloth pinned along one edge at x = 0 and streaming toward +X. */
function StreamingFlag({position, width, height, material}: {position: Vec3; width: number; height: number; material: THREE.Material}) {
  const geo = useMemo(() => new THREE.PlaneGeometry(width, height, 18, 6).translate(width / 2, 0, 0), [width, height]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / width;
      p.setZ(i, u * width * 0.13 * Math.sin(u * 8 - t * 6 + p.getY(i) * 0.7) + u * 0.12);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return <mesh geometry={geo} material={material} position={position} castShadow />;
}

function Part({geo, mat}: {geo: THREE.BufferGeometry; mat: THREE.Material}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
}

/** How brightly the cabin windows read against each time of day. */
const WINDOW_GLOW: Record<LightingMode, number> = {noon: 0.5, sunset: 0.95, midnight: 1.5, fog: 1.2};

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
  const g = useMemo(() => (cached ??= buildAll()), []);
  const m = useMemo(() => {
    const canvas = getSailCanvasMaps();
    return {
      deck: scanned('timber', {color: '#c9ab84', relief: 0.8, roughness: 0.85}),
      oak: scanned('timber', {color: '#8a6243', relief: 1.1, roughness: 0.85}),
      dark: scanned('timber', {color: '#4c3325', relief: 0.9, roughness: 0.75}),
      paint: scanned('timber', {color: '#3f6a62', relief: 0.8, roughness: 0.75}),
      gold: forged('#c8963e', 0.34),
      iron: forged('#3c3d42', 0.42),
      bronze: forged('#8c6a3c', 0.32),
      rope: new THREE.MeshStandardMaterial({color: '#7e6646', roughness: 0.95, vertexColors: true, bumpMap: canvas.bumpMap, bumpScale: 1}),
      pitch: new THREE.MeshStandardMaterial({color: '#0d0a08', roughness: 0.9}),
      sail: new THREE.MeshStandardMaterial({
        color: '#e6d8bc', map: canvas.map, bumpMap: canvas.bumpMap, bumpScale: 0.4, roughness: 0.92, side: THREE.DoubleSide,
      }),
      flag: new THREE.MeshStandardMaterial({map: g.flag, roughness: 0.9, side: THREE.DoubleSide}),
      pennant: new THREE.MeshStandardMaterial({color: '#7f1d1d', roughness: 0.85, side: THREE.DoubleSide}),
    };
  }, [g]);

  // The deck follows getShipDeckMotion exactly; Game.tsx plants the rival on it.
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const {roll, pitch, heave} = getShipDeckMotion(t);
    shipRollRef.current = roll;
    if (shipDeckRef.current) {
      shipDeckRef.current.rotation.z = roll;
      shipDeckRef.current.rotation.x = pitch;
      shipDeckRef.current.position.y = heave;
    }
    if (wheelRef.current) wheelRef.current.rotation.z = Math.sin(t * 0.42) * 0.35;
  });

  const glow = WINDOW_GLOW[lightingMode];
  const night = lightingMode === 'midnight' || lightingMode === 'fog';
  const landColor = {noon: '#7fa0b8', sunset: '#a98a78', midnight: '#0b1222', fog: '#6c777f'}[lightingMode];
  const cloudColor = {noon: '#ffffff', sunset: '#ffc99a', midnight: '#33436a', fog: '#8e989f'}[lightingMode];

  return (
    <group>
      {/* Sky and horizon stay level while the ship rolls */}
      <mesh position={[0, 15, -78]} renderOrder={-2}>
        <planeGeometry args={[170, 42]} />
        <meshBasicMaterial map={g.clouds} color={cloudColor} transparent opacity={lightingMode === 'fog' ? 0.35 : 0.85} depthWrite={false} fog={false} />
      </mesh>
      {night && (
        <mesh position={[-10.5, 17, -76]} renderOrder={-1}>
          <planeGeometry args={[19, 19]} />
          <meshBasicMaterial
            map={g.moon}
            color={lightingMode === 'fog' ? [0.6, 0.65, 0.7] : [1.5, 1.6, 1.85]}
            transparent
            opacity={lightingMode === 'fog' ? 0.5 : 1}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      )}
      <mesh geometry={g.horizon}>
        <meshBasicMaterial color={landColor} fog={false} side={THREE.DoubleSide} />
      </mesh>
      <RollingOceanWaves lightingMode={lightingMode} />

      <group ref={shipDeckRef}>
        <Part geo={g.deck} mat={m.deck} />
        <mesh geometry={g.pitch} material={m.pitch} receiveShadow />
        <Part geo={g.oak} mat={m.oak} />
        <Part geo={g.dark} mat={m.dark} />
        <Part geo={g.paint} mat={m.paint} />
        <Part geo={g.gold} mat={m.gold} />
        <Part geo={g.iron} mat={m.iron} />
        <Part geo={g.bronze} mat={m.bronze} />
        <Part geo={g.rope} mat={m.rope} />
        <mesh geometry={g.glass}>
          <meshBasicMaterial map={g.glassArt} vertexColors color={[glow, glow * 0.86, glow * 0.62]} />
        </mesh>

        {/* Helm */}
        <group position={[0, QUARTER_Y, CABIN_Z - 1.1]}>
          <mesh position={[0, 0.48, -0.2]} material={m.dark} castShadow>
            <boxGeometry args={[0.3, 0.96, 0.24]} />
          </mesh>
          <group ref={wheelRef} position={[0, 1.02, 0]}>
            <Part geo={g.wheel.wood} mat={m.oak} />
            <Part geo={g.wheel.gold} mat={m.gold} />
          </group>
        </group>

        <BillowingCanvasSail position={[0, 5.1, MAST_Z + 0.5]} width={10.2} height={2.95} canvasMat={m.sail} phaseOffset={0} />
        <BillowingCanvasSail position={[0, 9.3, MAST_Z + 0.45]} width={7.6} height={2.5} canvasMat={m.sail} phaseOffset={1.3} />
        <StreamingFlag position={[0.04, QUARTER_Y + 4.75, CABIN_Z - 5.8]} width={2.2} height={1.45} material={m.flag} />
        <StreamingFlag position={[0.1, 13.1, MAST_Z]} width={2.6} height={0.5} material={m.pennant} />

        {/* Lanterns on the cabin front and stern pilasters */}
        {[-2.72, 2.72].map((x) => (
          <group key={x} position={[x, 0, CABIN_Z]} rotation={[0, -Math.PI / 2, 0]}>
            <HangingAlleyLantern position={[0.1, 1.98, 0]} side={-1} intensity={torchIntensity * 0.62} color={torchColor} g={g} iron={m.gold} />
          </group>
        ))}
        {/* Lanterns on posts at the rail */}
        {([-1, 1] as const).map((side) => (
          <group key={side}>
            <mesh position={[side * (SIDE_X + 0.05), 1.95, -3.75]} material={m.dark} castShadow>
              <boxGeometry args={[0.1, 1.2, 0.1]} />
            </mesh>
            <HangingAlleyLantern position={[side * (SIDE_X + 0.02), 2.4, -3.75]} side={side} intensity={torchIntensity * 0.55} color={torchColor} g={g} iron={m.gold} />
          </group>
        ))}

        {/* Bow lantern behind the player keeps the rival's face and blade lit at night */}
        {lightingMode === 'midnight' && (
          <pointLight color="#ffc48a" intensity={9} distance={8} decay={1.5} position={[1.3, 2.7, 1.5]} />
        )}

        <SeaSprayMotes lightingMode={lightingMode} />
        <OceanSunShafts lightingMode={lightingMode} />
      </group>
    </group>
  );
}
