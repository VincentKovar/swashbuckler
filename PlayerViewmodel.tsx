// tslint:disable
/* eslint-disable */
import {useFrame, useThree} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {getSharedAnatomyGeos} from './AnatomicalGeometries';
import type {BladeTrackAnchors} from './BladeRibbonTrail';
import {
  getBrocadeVelvetMaps,
  getCarbonExoMaps,
  getHammeredSteelMaps,
  getSilverEtchedMaps,
  getStitchedLeatherMaps,
} from './PbrMaterials';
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

/**
 * Articulated 3-phalanx leather finger wrapping naturally around the weapon hilt.
 */
function ArticulatedFinger({
  basePos,
  baseRot,
  lengths,
  curls,
  radius,
  material,
}: {
  basePos: [number, number, number];
  baseRot: [number, number, number];
  lengths: [number, number, number];
  curls: [number, number, number];
  radius: number;
  material: THREE.Material;
}) {
  return (
    <group position={basePos} rotation={baseRot}>
      <mesh material={material}>
        <sphereGeometry args={[radius * 1.12, 14, 12]} />
      </mesh>
      <group rotation={[curls[0], 0, 0]}>
        <mesh position={[0, lengths[0] * 0.5, 0]} material={material}>
          <capsuleGeometry args={[radius, lengths[0] * 0.65, 8, 16]} />
        </mesh>
        <group position={[0, lengths[0], 0]} rotation={[curls[1], 0, 0]}>
          <mesh position={[0, lengths[1] * 0.5, 0]} material={material}>
            <capsuleGeometry args={[radius * 0.9, lengths[1] * 0.65, 8, 14]} />
          </mesh>
          <group position={[0, lengths[1], 0]} rotation={[curls[2], 0, 0]}>
            <mesh position={[0, lengths[2] * 0.45, 0]} material={material}>
              <capsuleGeometry
                args={[radius * 0.8, lengths[2] * 0.6, 8, 14]}
              />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * Smooth High-Poly First-Person Viewmodel:
 * Zero primitive cylinders or boxes — sculpted forearm sleeve, flared ruffled cuff,
 * articulated stitched leather glove with 5 multi-segment fingers, and ornate
 * swept-hilt steel sword (or sculpted ergonomic titanium yellow plasma blade in Bout 6).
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

  // Bespoke contoured viewmodel sleeve & gauntleted leather cuff (LatheGeometry)
  const localGeo = useMemo(() => {
    const sleeve = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.052, -0.22),
        new THREE.Vector2(0.068, -0.06),
        new THREE.Vector2(0.066, 0.08),
        new THREE.Vector2(0.054, 0.2),
      ],
      30,
    );
    sleeve.scale(1.04, 1.0, 0.92);
    sleeve.computeVertexNormals();

    const leatherCuff = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.058, -0.095),
        new THREE.Vector2(0.049, -0.03),
        new THREE.Vector2(0.044, 0.032),
        new THREE.Vector2(0.047, 0.072),
      ],
      30,
    );
    leatherCuff.scale(1.06, 1.0, 0.86);
    leatherCuff.computeVertexNormals();

    return {sleeve, leatherCuff};
  }, []);

  const steelMaps = useMemo(() => getHammeredSteelMaps(), []);
  const etchedMaps = useMemo(() => getSilverEtchedMaps(), []);
  const leatherMaps = useMemo(() => getStitchedLeatherMaps(), []);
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
        clearcoat: usePlasmaBlade ? 0.45 : 0.05,
        envMapIntensity: usePlasmaBlade ? 1.5 : 0.7,
      }),
    [carbonMaps, fabricMaps, usePlasmaBlade],
  );

  const gloveLeatherMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: usePlasmaBlade ? '#334155' : '#644a34',
        map: usePlasmaBlade ? carbonMaps.map : leatherMaps.map,
        bumpMap: usePlasmaBlade ? carbonMaps.bumpMap : leatherMaps.bumpMap,
        bumpScale: usePlasmaBlade ? 0.014 : 0.02,
        roughnessMap: usePlasmaBlade
          ? carbonMaps.roughnessMap
          : leatherMaps.roughnessMap,
        metalness: usePlasmaBlade ? 0.78 : 0.05,
        roughness: usePlasmaBlade ? 0.3 : 0.58,
        clearcoat: usePlasmaBlade ? 0.38 : 0.12,
        clearcoatRoughness: 0.46,
        envMapIntensity: usePlasmaBlade ? 1.5 : 0.85,
      }),
    [carbonMaps, leatherMaps, usePlasmaBlade],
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

  const beveledSteelMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f1f5f9',
        map: steelMaps.map,
        bumpMap: steelMaps.bumpMap,
        bumpScale: 0.006,
        roughnessMap: steelMaps.roughnessMap,
        metalness: 0.98,
        roughness: 0.13,
        clearcoat: 0.6,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.95,
      }),
    [steelMaps],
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
        {/* Sculpted Contoured Musketeer Forearm Sleeve (LatheGeometry) */}
        <mesh
          geometry={localGeo.sleeve}
          material={sleeveMat}
          position={[0.02, -0.21, 0.25]}
          rotation={[1.22, 0, -0.1]}
        />
        {/* Braided Metallic Sleeve Band */}
        <mesh
          position={[0.012, -0.112, 0.132]}
          rotation={[0.35, 0, 0]}
          material={ornateSteelHiltMat}>
          <torusGeometry args={[0.058, 0.0065, 12, 28]} />
        </mesh>
        {/* Flared Ruffled Linen Under-Cuff */}
        {!usePlasmaBlade && (
          <mesh
            geometry={shared.ruffledCuff}
            position={[0.01, -0.092, 0.105]}
            rotation={[1.22, 0, -0.1]}>
            <meshStandardMaterial color="#efe5d1" roughness={0.78} />
          </mesh>
        )}

        {/* Articulated Wrist + Stitched Leather Glove + Sculpted Weapon */}
        <group ref={wristRef}>
          {/* Flared Stitched Leather Gauntlet Cuff */}
          <mesh
            geometry={localGeo.leatherCuff}
            material={gloveLeatherMat}
            position={[0.005, -0.055, 0.068]}
            rotation={[1.22, 0, -0.08]}
          />
          <mesh
            position={[0.008, -0.075, 0.095]}
            rotation={[0.35, 0, 0]}
            material={ornateSteelHiltMat}>
            <torusGeometry args={[0.054, 0.0038, 10, 24]} />
          </mesh>

          {/* Sculpted Stitched Leather Palm & Dorsum */}
          <mesh
            geometry={shared.palm}
            material={gloveLeatherMat}
            position={[0.005, -0.012, -0.008]}
            rotation={[0.42, 0.18, -0.12]}
            scale={[1.1, 1.08, 1.1]}
          />
          {/* Raised Leather Back-of-Hand Seam Ribs */}
          {[-0.018, 0.0, 0.018].map((rx) => (
            <mesh
              key={rx}
              position={[0.012 + rx * 0.9, 0.005, -0.005]}
              rotation={[0.42, 0.18, -0.12]}
              material={gloveLeatherMat}>
              <capsuleGeometry args={[0.0042, 0.048, 6, 10]} />
            </mesh>
          ))}

          {/* 5 Articulated Stitched-Leather Fingers wrapping the grip & finger ring */}
          <ArticulatedFinger
            basePos={[-0.032, 0.004, -0.012]}
            baseRot={[0.18, 0.35, 0.65]}
            lengths={[0.032, 0.026, 0.02]}
            curls={[0.45, 0.55, 0.35]}
            radius={0.0125}
            material={gloveLeatherMat}
          />
          <ArticulatedFinger
            basePos={[-0.02, 0.032, -0.048]}
            baseRot={[0.25, 0.18, 0.25]}
            lengths={[0.034, 0.026, 0.02]}
            curls={[0.52, 0.85, 0.68]}
            radius={0.0108}
            material={gloveLeatherMat}
          />
          <ArticulatedFinger
            basePos={[0.002, 0.018, -0.055]}
            baseRot={[0.42, 0.1, 0.12]}
            lengths={[0.035, 0.026, 0.019]}
            curls={[0.92, 1.05, 0.85]}
            radius={0.0106}
            material={gloveLeatherMat}
          />
          <ArticulatedFinger
            basePos={[0.022, 0.0, -0.052]}
            baseRot={[0.48, 0.05, 0.06]}
            lengths={[0.032, 0.024, 0.018]}
            curls={[0.98, 1.08, 0.88]}
            radius={0.0098}
            material={gloveLeatherMat}
          />
          <ArticulatedFinger
            basePos={[0.036, -0.018, -0.045]}
            baseRot={[0.52, 0.0, 0.0]}
            lengths={[0.026, 0.02, 0.016]}
            curls={[1.02, 1.1, 0.88]}
            radius={0.0088}
            material={gloveLeatherMat}
          />

          {!usePlasmaBlade ? (
            /* ORNATE ENGRAVED SWEPT-HILT STEEL SWORD */
            <group position={[0, 0.036, -0.062]}>
              <mesh
                geometry={shared.urnPommel}
                material={ornateSteelHiltMat}
                position={[0, -0.128, 0]}
              />
              <mesh position={[0, -0.168, 0]} material={ornateSteelHiltMat}>
                <sphereGeometry args={[0.009, 14, 12]} />
              </mesh>
              <mesh geometry={shared.contouredGrip} position={[0, -0.048, 0]}>
                <meshStandardMaterial color="#24130b" roughness={0.75} />
              </mesh>
              <mesh
                geometry={shared.helicalWire}
                material={ornateSteelHiltMat}
                position={[0, -0.048, 0]}
              />
              <mesh
                position={[0, -0.105, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.017, 0.0038, 10, 22]} />
              </mesh>
              <mesh
                position={[0, 0.01, 0]}
                rotation={[Math.PI / 2, 0, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.017, 0.0038, 10, 22]} />
              </mesh>
              <mesh
                geometry={shared.sQuillons}
                material={ornateSteelHiltMat}
                position={[0, 0.012, 0]}
                scale={[0.92, 0.92, 0.92]}
              />
              <mesh
                position={[-0.142, 0.052, 0.015]}
                material={ornateSteelHiltMat}>
                <sphereGeometry args={[0.012, 14, 12]} />
              </mesh>
              <mesh
                position={[0.142, 0.052, -0.015]}
                material={ornateSteelHiltMat}>
                <sphereGeometry args={[0.012, 14, 12]} />
              </mesh>
              <mesh geometry={shared.knuckleBow} material={ornateSteelHiltMat} />
              <mesh
                geometry={shared.shellCup}
                material={ornateSteelHiltMat}
                position={[0, 0.02, 0]}
              />
              <mesh
                position={[-0.024, 0.036, 0]}
                rotation={[0, Math.PI / 2, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.024, 0.0042, 10, 24]} />
              </mesh>
              <mesh
                position={[0.024, 0.036, 0]}
                rotation={[0, Math.PI / 2, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.024, 0.0042, 10, 24]} />
              </mesh>
              <mesh
                position={[0, 0.052, 0.044]}
                rotation={[0.42, 0, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.048, 0.0052, 12, 32]} />
              </mesh>
              <mesh
                position={[0, 0.088, 0.024]}
                rotation={[0.28, 0, 0]}
                material={ornateSteelHiltMat}>
                <torusGeometry args={[0.032, 0.0042, 12, 28]} />
              </mesh>
              <mesh geometry={shared.sweptBar} material={ornateSteelHiltMat} />
              <mesh geometry={shared.upperLoop} material={ornateSteelHiltMat} />
              {/* Gleaming Beveled Diamond-Section Steel Blade */}
              <mesh
                geometry={shared.swordBlade}
                material={beveledSteelMat}
                position={[0, 0.04, 0]}
                scale={[1, 0.94, 1]}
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
