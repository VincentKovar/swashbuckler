// tslint:disable
/* eslint-disable */
import {useFrame, useThree} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {getSharedAnatomyGeos} from './AnatomicalGeometries';
import {forged, scanned} from './artMaterials';
import type {BladeTrackAnchors} from './BladeRibbonTrail';
import {buildDuelingGlove} from './hands';
import {
  getBrocadeVelvetMaps,
  getCarbonExoMaps,
  getSilverEtchedMaps,
} from './PbrMaterials';
import {
  blade,
  bump,
  loft,
  type LoftOptions,
  loftRim,
  merge,
  place,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';
import type {BodyZone, GuardDirection} from './types';

// Pre-allocated scratch math objects (zero allocations inside useFrame)
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _wristQuat = new THREE.Quaternion();
const _wristEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const ZONE_TARGET_POS: Record<BodyZone, [number, number, number]> = {
  head: [0, 1.72, 0],
  chest: [0, 1.24, 0],
  leftShoulder: [-0.36, 1.38, 0],
  rightShoulder: [0.36, 1.38, 0],
  leftHip: [-0.24, 0.86, 0],
  rightHip: [0.24, 0.86, 0],
};

const GUARD_POSES: Record<
  GuardDirection,
  {
    armPos: [number, number, number];
    armRot: [number, number, number];
    wristRot: [number, number, number];
  }
> = {
  none: {
    armPos: [0.34, -0.3, -0.5],
    armRot: [-0.28, 0.28, 0.34],
    wristRot: [-0.12, 0.12, 0.12],
  },
  high: {
    armPos: [0.18, 0.1, -0.48],
    armRot: [0.14, 0.2, 1.18],
    wristRot: [0.05, -0.08, 0.35],
  },
  // Left Guard (A): hilt sweeps clearly to left side, blade stands tall & angled inside the viewport
  left: {
    armPos: [-0.2, -0.14, -0.52],
    armRot: [-0.16, 0.22, 0.14],
    wristRot: [-0.06, 0.12, 0.08],
  },
  // Right Guard (D): hilt raises cleanly into right-center, blade stands tall & visible inside the viewport
  right: {
    armPos: [0.22, -0.12, -0.52],
    armRot: [-0.16, -0.24, -0.12],
    wristRot: [-0.06, -0.12, -0.06],
  },
  // Step Back (S): tucked-back evasive stance pulling weapon low and close
  back: {
    armPos: [0.4, -0.38, -0.34],
    armRot: [-0.06, 0.34, 0.24],
    wristRot: [-0.18, 0.12, 0.1],
  },
};

/** Direction from the wrist back to the elbow. */
const FOREARM: Vec3 = [0.05, -0.63, 0.775];

let armGeometry: ReturnType<typeof buildArm> | null = null;

/** Glove, cuff and sleeve. Rings run from the wrist toward the elbow. */
function buildArm() {
  const cuff: LoftOptions = {
    rings: [[0.0, 0.033, 0.033, 0.033], [0.03, 0.036, 0.036, 0.036], [0.08, 0.046, 0.046, 0.046], [0.135, 0.062, 0.062, 0.062], [0.18, 0.072, 0.072, 0.072]],
    nu: 96, nv: 40, thick: 0.0028, uv: 7,
    disp: (a, v) => 0.0016 * Math.sin(v * 34 + Math.sin(a * 2)) * (1 - smoothstep(0.1, 0.5, v)) + 0.0012 * Math.sin(a * 5 + 1) * v,
    lift: (a, v) => v * v * 0.014 * Math.cos(a * 2),
    shade: (_a, v) => 0.8 + 0.2 * smoothstep(0, 0.4, v),
  };
  const plate = (y0: number, y1: number, r0: number, r1: number): LoftOptions => ({
    rings: [[y0, r0, r0, r0], [(y0 + y1) / 2, (r0 + r1) / 2 + 0.001, (r0 + r1) / 2 + 0.001, (r0 + r1) / 2 + 0.001], [y1, r1, r1, r1]],
    arc: [-1.5, 1.7], nu: 60, nv: 12, thick: 0.0016,
    disp: (a) => 0.003 * bump(a - 0.1, 0.16),
    lift: (a, v) => (v > 0.5 ? 0.012 : 0.008) * bump(a - 0.1, 0.5),
  });
  const plates = [plate(0.004, 0.042, 0.0375, 0.0415), plate(0.036, 0.082, 0.0405, 0.0505), plate(0.075, 0.142, 0.0485, 0.0675)];
  const seam = (v: number) => loftRim({...cuff, rings: cuff.rings.map(([y, r]) => [y * v, r + 0.0012, r + 0.0012, r + 0.0012])}, 1, 0.0011);
  const folds = (a: number, v: number) =>
    0.0045 * Math.sin(v * 30 + Math.sin(a * 2 + v * 5) * 1.6) * (0.4 + 0.6 * Math.abs(Math.sin(a * 1.5 + v * 3))) + 0.003 * Math.sin(a * 3 + v * 12);
  const {glove, plates: handPlates} = buildDuelingGlove(FOREARM);
  return {
    glove,
    handPlates,
    cuff: loft(cuff),
    // Plates are turned to the top of the wrist, where the player sees them.
    plates: place(merge(...plates.map((p) => loft(p))), [0, 0, 0], [0, Math.PI, 0]),
    brass: merge(
      loftRim(cuff, 1, 0.0026),
      ...plates.map((p) => place(loftRim(p, 1, 0.0024), [0, 0, 0], [0, Math.PI, 0])),
    ),
    seam: seam(0.94),
    sleeve: loft({
      rings: [[0.1, 0.045, 0.045, 0.045], [0.2, 0.066, 0.066, 0.066], [0.34, 0.077, 0.077, 0.077], [0.62, 0.084, 0.084, 0.084]],
      nu: 80, nv: 70, uv: 5, disp: folds,
      shade: (a, v) => 0.78 + 60 * folds(a, v),
    }),
  };
}

let rapierGeometry: ReturnType<typeof buildRapier> | null = null;

/** Swept-hilt rapier, in the grip's local space with the blade along +Y. */
export function buildRapier() {
  const shell: LoftOptions = {
    rings: [[0.052, 0.063, 0.063, 0.063], [0.064, 0.0615, 0.0615, 0.0615], [0.081, 0.051, 0.051, 0.051], [0.093, 0.034, 0.034, 0.034], [0.099, 0.013, 0.013, 0.013]],
    nu: 144, nv: 26, thick: 0.0016,
    disp: (a, v) => (0.0036 * Math.abs(Math.cos(a * 6)) ** 0.6 - 0.0018) * (1 - smoothstep(0.5, 0.95, v)),
    lift: (a, v) => -0.005 * Math.abs(Math.cos(a * 6)) ** 0.7 * (1 - v) ** 2,
    shade: (a, v) => 0.62 + 0.38 * Math.abs(Math.cos(a * 6)) ** 0.35 + 0.2 * v,
  };
  const taper = (thin: number, thick: number) => (t: number) => thin + (thick - thin) * Math.sin(Math.PI * t);
  const ball = (r: number, at: Vec3) => place(new THREE.SphereGeometry(r, 22, 16), at);
  const steel = [
    loft(shell),
    // Knuckle bow
    sweep([[0, 0.03, -0.012], [0, 0.026, -0.056], [0, -0.012, -0.083], [0, -0.066, -0.076], [0, -0.108, -0.045], [0, -0.122, -0.012]], taper(0.0036, 0.0056), {seg: 60, flat: 0.8}),
    // Quillons, curling opposite ways
    sweep([[-0.108, -0.004, -0.004], [-0.098, 0.012, -0.002], [-0.06, 0.03, 0], [0, 0.028, 0], [0.06, 0.026, 0], [0.098, 0.044, 0.002], [0.108, 0.06, 0.004]], (t) => 0.0046 + 0.0022 * Math.abs(t - 0.5) * 2, {seg: 72, sides: 14}),
  ];
  for (const side of [1, -1]) {
    // Swept bars joining the shell to the grip
    steel.push(sweep([[side * 0.012, 0.02, 0.006], [side * 0.04, 0.012, 0.014], [side * 0.062, 0.03, 0.012], [side * 0.06, 0.056, 0.004]], taper(0.003, 0.0044), {seg: 36, sides: 10}));
  }
  const pommel: LoftOptions = {
    rings: [[-0.172, 0, 0, 0], [-0.169, 0.007, 0.007, 0.007], [-0.163, 0.0065, 0.0065, 0.0065], [-0.156, 0.018, 0.018, 0.018], [-0.141, 0.0245, 0.0245, 0.0245], [-0.126, 0.019, 0.019, 0.019], [-0.118, 0.0115, 0.0115, 0.0115]],
    nu: 96, nv: 40,
    disp: (a, v) => 0.0016 * Math.cos(a * 12) * bump(v - 0.62, 0.22),
  };
  const collar = (y: number) => loft({rings: [[y - 0.005, 0.0145, 0.0145, 0.0145], [y, 0.0185, 0.0185, 0.0185], [y + 0.005, 0.0145, 0.0145, 0.0145]], nu: 36, nv: 10});
  const brass = merge(
    loft(pommel), collar(-0.114), collar(0.018), loftRim(shell, 0, 0.0021),
    ball(0.0092, [-0.109, -0.009, -0.004]), ball(0.0092, [0.109, 0.065, 0.004]),
  );
  const twist = (a: number, v: number) => a + v * 88;
  const grip = loft({
    rings: [[-0.114, 0.0125, 0.0125, 0.0125], [-0.05, 0.0178, 0.0168, 0.0168], [0.018, 0.0138, 0.0138, 0.0138]],
    nu: 28, nv: 130, uv: 9,
    disp: (a, v) => 0.0011 * Math.sin(twist(a, v)), shade: (a, v) => 0.72 + 0.28 * Math.sin(twist(a, v)),
  });
  const edge = blade({
    length: 1.11,
    width: (t) => 0.0142 * (1 - 0.5 * t) * Math.sqrt(1 - smoothstep(0.9, 1, t) * 0.999),
    thickness: (t) => 0.0046 * (1 - 0.5 * t) * (1 - smoothstep(0.93, 1, t) * 0.9),
    fuller: {depth: 0.6, width: 0.34, end: 0.46},
  });
  return {steel: merge(...steel), brass, grip, edge};
}

/**
 * First-person sword arm: sculpted dueling glove and sleeve with a swept-hilt
 * rapier, or a plasma blade in Bout 6.
 */
export function PlayerViewmodel({
  guardRef,
  riposteStrikeRef,
  staggeredRef,
  isPlaying,
  usePlasmaBlade,
  bladeAnchorsRef,
  timeScaleRef,
  saluteProgressRef,
}: {
  guardRef: MutableRefObject<GuardDirection>;
  riposteStrikeRef: MutableRefObject<{
    active: boolean;
    timer: number;
    duration: number;
    zone: BodyZone;
  }>;
  staggeredRef: MutableRefObject<boolean>;
  isPlaying: boolean;
  usePlasmaBlade: boolean;
  bladeAnchorsRef?: MutableRefObject<BladeTrackAnchors>;
  timeScaleRef?: MutableRefObject<number>;
  saluteProgressRef?: MutableRefObject<number>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const wristRef = useRef<THREE.Group>(null);
  const {camera} = useThree();

  const shared = useMemo(() => getSharedAnatomyGeos(), []);

  const arm3d = useMemo(() => (armGeometry ??= buildArm()), []);
  const rapier = useMemo(() => (rapierGeometry ??= buildRapier()), []);

  // Points the gauntlet from the wrist back toward the elbow
  const forearmQuat = useMemo(
    () =>
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(...FOREARM).normalize(),
      ),
    [],
  );

  const etchedMaps = useMemo(() => getSilverEtchedMaps(), []);
  const fabricMaps = useMemo(() => getBrocadeVelvetMaps(), []);
  const carbonMaps = useMemo(() => getCarbonExoMaps(), []);

  const sleeveMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: usePlasmaBlade ? '#243244' : '#1d3252',
        map: usePlasmaBlade ? carbonMaps.map : fabricMaps.map,
        bumpMap: usePlasmaBlade ? carbonMaps.bumpMap : fabricMaps.bumpMap,
        bumpScale: 0.016,
        roughnessMap: usePlasmaBlade
          ? carbonMaps.roughnessMap
          : fabricMaps.roughnessMap,
        metalness: usePlasmaBlade ? 0.86 : 0.08,
        roughness: usePlasmaBlade ? 0.28 : 0.78,
        clearcoat: usePlasmaBlade ? 0.45 : 0,
        vertexColors: true,
        envMapIntensity: usePlasmaBlade ? 1.5 : 0.7,
      }),
    [carbonMaps, fabricMaps, usePlasmaBlade],
  );

  const gloveMat = useMemo(
    () =>
      usePlasmaBlade
        ? forged('#334155', 0.3, {map: carbonMaps.map})
        : scanned('leather', {color: '#a87d58', relief: 0.8}),
    [carbonMaps, usePlasmaBlade],
  );
  const metals = useMemo(
    () => ({
      steel: forged('#b9bfc7', 0.24),
      blade: forged('#dfe5ec', 0.16),
      brass: forged('#c8963e', 0.25),
      grip: scanned('leather', {color: '#6b4632'}),
      thread: new THREE.MeshStandardMaterial({color: '#d8bf92', roughness: 0.8}),
    }),
    [],
  );

  const ornateSteelHiltMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#dde4ec',
        map: etchedMaps.map,
        bumpMap: etchedMaps.bumpMap,
        bumpScale: 0.016,
        roughnessMap: etchedMaps.roughnessMap,
        metalness: 0.96,
        roughness: 0.18,
        clearcoat: 0.52,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.85,
        side: THREE.DoubleSide,
      }),
    [etchedMaps],
  );

  const curPos = useRef(new THREE.Vector3(...GUARD_POSES.none.armPos));
  const curArmQuat = useRef(
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...GUARD_POSES.none.armRot, 'YXZ'),
    ),
  );
  const curWristQuat = useRef(
    new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...GUARD_POSES.none.wristRot, 'YXZ'),
    ),
  );

  useFrame(({clock}, delta) => {
    const root = rootRef.current;
    const arm = armRef.current;
    const wrist = wristRef.current;
    if (!root || !arm || !wrist) return;

    root.position.copy(camera.position);
    root.quaternion.copy(camera.quaternion);

    const scale = timeScaleRef?.current ?? 1;
    const dt = Math.min(delta, 0.05) * scale;
    const t = clock.getElapsedTime();

    const saluteP = saluteProgressRef?.current ?? 0;
    const strike = riposteStrikeRef.current;
    if (saluteP > 0 && saluteP < 1) {
      // Crisp classic fencing salute: bring swept-hilt upright to chin/brow, then sweep cleanly to en-garde
      const lift =
        saluteP < 0.58
          ? Math.sin((saluteP / 0.58) * (Math.PI / 2))
          : Math.cos(((saluteP - 0.58) / 0.42) * (Math.PI / 2));
      const flourish = Math.sin(saluteP * Math.PI);
      _tmpPos.set(
        THREE.MathUtils.lerp(GUARD_POSES.none.armPos[0], 0.06, lift),
        THREE.MathUtils.lerp(GUARD_POSES.none.armPos[1], -0.14, lift),
        THREE.MathUtils.lerp(GUARD_POSES.none.armPos[2], -0.46, lift),
      );
      _tmpEuler.set(
        THREE.MathUtils.lerp(GUARD_POSES.none.armRot[0], 0.06, lift),
        THREE.MathUtils.lerp(GUARD_POSES.none.armRot[1], -0.05, lift),
        THREE.MathUtils.lerp(GUARD_POSES.none.armRot[2], 0.04, lift) +
          flourish * 0.04,
        'YXZ',
      );
      _tmpQuat.setFromEuler(_tmpEuler);
      _wristEuler.set(0.08 * lift, 0, -0.06 * lift, 'YXZ');
      _wristQuat.setFromEuler(_wristEuler);

      const sAlpha = 1 - Math.exp(-15 * dt);
      curPos.current.lerp(_tmpPos, sAlpha);
      curArmQuat.current.slerp(_tmpQuat, sAlpha);
      curWristQuat.current.slerp(_wristQuat, sAlpha);
    } else if (strike.active) {
      strike.timer += dt;
      const p = Math.min(1, strike.timer / strike.duration);
      const lunge = Math.sin(Math.pow(p, 0.7) * Math.PI);
      // Expressive sweeping slash/thrust arc so the 3D blade ribbon cuts visibly across the screen
      const sweepPhase = Math.sin(p * Math.PI * 2) * 0.5;
      const zTarget = ZONE_TARGET_POS[strike.zone];
      const lateralArc =
        strike.zone === 'leftShoulder' || strike.zone === 'leftHip'
          ? -0.26
          : strike.zone === 'rightShoulder' || strike.zone === 'rightHip'
            ? 0.24
            : -0.14;
      _tmpPos.set(
        0.22 + zTarget[0] * 0.46 * lunge + lateralArc * sweepPhase,
        -0.15 + (zTarget[1] - 1.34) * 0.38 * lunge + 0.08 * Math.abs(sweepPhase),
        -0.5 - 0.58 * lunge,
      );
      _tmpEuler.set(
        -1.32 * lunge - 0.24 * (1 - lunge),
        (0.1 + lateralArc * 1.3) * lunge,
        (0.18 - lateralArc * 1.6) * lunge + sweepPhase * 0.55,
        'YXZ',
      );
      _tmpQuat.setFromEuler(_tmpEuler);
      _wristEuler.set(
        -0.28 * lunge,
        lateralArc * 0.65 * lunge,
        0.22 * lunge + sweepPhase * 0.45,
        'YXZ',
      );
      _wristQuat.setFromEuler(_wristEuler);

      const sAlpha = 1 - Math.exp(-28 * dt);
      curPos.current.lerp(_tmpPos, sAlpha);
      curArmQuat.current.slerp(_tmpQuat, sAlpha);
      curWristQuat.current.slerp(_wristQuat, sAlpha);
      if (p >= 1) {
        strike.active = false;
      }
    } else if (staggeredRef.current) {
      _tmpPos.set(0.45, -0.5, -0.44);
      _tmpEuler.set(0.32, 0.42, -0.5, 'YXZ');
      _tmpQuat.setFromEuler(_tmpEuler);
      _wristEuler.set(0.28, 0.15, -0.25, 'YXZ');
      _wristQuat.setFromEuler(_wristEuler);

      const alpha = 1 - Math.exp(-10 * dt);
      curPos.current.lerp(_tmpPos, alpha);
      curArmQuat.current.slerp(_tmpQuat, alpha);
      curWristQuat.current.slerp(_wristQuat, alpha);
    } else {
      const pose = GUARD_POSES[guardRef.current];
      const bobX = isPlaying ? Math.sin(t * 2.0) * 0.007 : 0;
      const bobY = isPlaying ? Math.cos(t * 4.0) * 0.006 : 0;
      const idleTilt =
        isPlaying && guardRef.current === 'none'
          ? Math.sin(t * 1.6) * 0.025
          : 0;

      _tmpPos.set(pose.armPos[0] + bobX, pose.armPos[1] + bobY, pose.armPos[2]);
      _tmpEuler.set(
        pose.armRot[0],
        pose.armRot[1],
        pose.armRot[2] + idleTilt,
        'YXZ',
      );
      _tmpQuat.setFromEuler(_tmpEuler);
      _wristEuler.set(
        pose.wristRot[0],
        pose.wristRot[1],
        pose.wristRot[2] + idleTilt * 0.8,
        'YXZ',
      );
      _wristQuat.setFromEuler(_wristEuler);

      const posRate = guardRef.current === 'none' ? 13 : 24;
      const rotRate = guardRef.current === 'none' ? 14 : 26;
      curPos.current.lerp(_tmpPos, 1 - Math.exp(-posRate * dt));
      curArmQuat.current.slerp(_tmpQuat, 1 - Math.exp(-rotRate * dt));
      curWristQuat.current.slerp(_wristQuat, 1 - Math.exp(-(rotRate + 4) * dt));
    }

    arm.position.copy(curPos.current);
    arm.quaternion.copy(curArmQuat.current);
    wrist.quaternion.copy(curWristQuat.current);
  });

  return (
    <group ref={rootRef}>
      <group ref={armRef}>
        {/* Wrist, glove and weapon */}
        <group ref={wristRef}>
          <group position={[0.006, -0.03, 0.03]} quaternion={forearmQuat}>
            <mesh geometry={arm3d.sleeve} material={sleeveMat} />
            <mesh geometry={arm3d.cuff} material={gloveMat} />
            <mesh geometry={arm3d.plates} material={metals.steel} />
            <mesh geometry={arm3d.brass} material={metals.brass} />
            <mesh geometry={arm3d.seam} material={metals.thread} />
          </group>
          {/* Glove space is centered on the sword grip */}
          <group position={[0, -0.016, -0.062]}>
            <mesh geometry={arm3d.glove} material={gloveMat} />
            <mesh geometry={arm3d.handPlates} material={metals.steel} />
          </group>

          {!usePlasmaBlade ? (
            <group position={[0, 0.036, -0.062]}>
              <mesh geometry={rapier.steel} material={metals.steel} />
              <mesh geometry={rapier.brass} material={metals.brass} />
              <mesh geometry={rapier.grip} material={metals.grip} />
              <mesh
                geometry={rapier.edge}
                material={metals.blade}
                position={[0, 0.04, 0]}
              />
              {/* World-space Ribbon Trail Anchors */}
              <object3D
                position={[0, 0.14, 0]}
                ref={(el) => {
                  if (bladeAnchorsRef) bladeAnchorsRef.current.base = el;
                }}
              />
              <object3D
                position={[0, 1.15, 0]}
                ref={(el) => {
                  if (bladeAnchorsRef) bladeAnchorsRef.current.tip = el;
                }}
              />
            </group>
          ) : (
            /* Sculpted High-Poly Ergonomic Titanium Golden-Yellow Plasma Blade */
            <group position={[0, 0.036, -0.062]}>
              <mesh
                geometry={shared.plasmaHilt}
                material={sleeveMat}
                position={[0, -0.015, 0]}
              />
              {[-0.08, -0.035, 0.015].map((ry) => (
                <mesh
                  key={ry}
                  position={[0, ry, 0]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={ornateSteelHiltMat}>
                  <torusGeometry args={[0.027, 0.0038, 10, 24]} />
                </mesh>
              ))}
              {/* Twin Curved Emitter Shroud Fins */}
              <mesh
                geometry={shared.plasmaShroudFin}
                position={[0, -0.015, 0]}>
                <meshPhysicalMaterial
                  color="#eab308"
                  metalness={0.9}
                  roughness={0.22}
                  clearcoat={0.4}
                />
              </mesh>
              <mesh
                geometry={shared.plasmaShroudFin}
                position={[0, -0.015, 0]}
                rotation={[0, Math.PI, 0]}>
                <meshPhysicalMaterial
                  color="#eab308"
                  metalness={0.9}
                  roughness={0.22}
                  clearcoat={0.4}
                />
              </mesh>
              {/* Tapered High-Poly Plasma Core & Golden Outer Sheath */}
              <mesh geometry={shared.plasmaCoreShort} position={[0, 0.095, 0]}>
                <meshBasicMaterial
                  color={[2.8, 2.7, 2.1]}
                  toneMapped={false}
                />
              </mesh>
              <mesh geometry={shared.plasmaOuterShort} position={[0, 0.09, 0]}>
                <meshBasicMaterial
                  color={[2.6, 1.9, 0.15]}
                  transparent
                  opacity={0.52}
                  toneMapped={false}
                />
              </mesh>
              <pointLight
                color="#fde047"
                intensity={6}
                distance={4.5}
                decay={1.8}
                position={[0, 0.55, 0]}
              />
              {/* World-space Ribbon Trail Anchors (Golden-Yellow Plasma Blade) */}
              <object3D
                position={[0, 0.12, 0]}
                ref={(el) => {
                  if (bladeAnchorsRef) bladeAnchorsRef.current.base = el;
                }}
              />
              <object3D
                position={[0, 1.14, 0]}
                ref={(el) => {
                  if (bladeAnchorsRef) bladeAnchorsRef.current.tip = el;
                }}
              />
            </group>
          )}
        </group>
      </group>
    </group>
  );
}
