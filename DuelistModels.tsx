// tslint:disable
/* eslint-disable */
import {useFrame} from '@react-three/fiber';
import type {MutableRefObject} from 'react';
import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {IsoldeHighPolyRig} from './IsoldeHighPoly';
import {KaelHighPolyRig} from './KaelHighPoly';
import {KyronHighPolyRig} from './KyronHighPoly';
import {LafcadioHighPolyRig} from './LafcadioHighPoly';
import {
  type KnightJointRefs,
  SirAldricHighPolyRig,
} from './SirAldricHighPoly';
import type {BodyZone, DuelistProfile} from './types';
import {VaneHighPolyRig} from './VaneHighPoly';

export {PlayerViewmodel} from './PlayerViewmodel';

export const ZONE_META: Record<
  BodyZone,
  {pos: [number, number, number]; size: [number, number, number]; label: string}
> = {
  head: {pos: [0, 1.72, 0], size: [0.42, 0.42, 0.42], label: 'High Line'},
  chest: {pos: [0, 1.24, 0], size: [0.5, 0.48, 0.42], label: 'Center Line'},
  leftShoulder: {
    pos: [-0.36, 1.38, 0],
    size: [0.38, 0.38, 0.38],
    label: 'L. High Flank',
  },
  rightShoulder: {
    pos: [0.36, 1.38, 0],
    size: [0.38, 0.38, 0.38],
    label: 'R. High Flank',
  },
  leftHip: {pos: [-0.24, 0.86, 0], size: [0.38, 0.42, 0.4], label: 'L. Flank'},
  rightHip: {pos: [0.24, 0.86, 0], size: [0.38, 0.42, 0.4], label: 'R. Flank'},
};

export const ALL_ZONES: BodyZone[] = [
  'head',
  'chest',
  'leftShoulder',
  'rightShoulder',
  'leftHip',
  'rightHip',
];

/** Pulsing double-ring golden critical bullseye for line-specific exposed weak points. */
function ExposedWeakPointReticle({isHovered}: {isHovered: boolean}) {
  const groupRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      const pulse = (isHovered ? 1.16 : 1.0) + Math.sin(t * 11) * 0.08;
      groupRef.current.scale.setScalar(pulse);
    }
    if (innerRef.current) {
      innerRef.current.rotation.z = t * 2.8;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0.24]}>
      {/* Outer radiant golden ring */}
      <mesh>
        <ringGeometry args={[0.105, 0.145, 28]} />
        <meshBasicMaterial
          color={[2.6, 1.9, 0.25]}
          toneMapped={false}
          transparent
          opacity={0.96}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Rotating inner diamond crosshair */}
      <mesh ref={innerRef} position={[0, 0, 0.005]}>
        <ringGeometry args={[0.045, 0.072, 4]} />
        <meshBasicMaterial
          color={[3.0, 2.5, 0.8]}
          toneMapped={false}
          transparent
          opacity={0.98}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Hot center bullseye pip */}
      <mesh position={[0, 0, 0.01]}>
        <circleGeometry args={[0.022, 16]} />
        <meshBasicMaterial
          color={[3.0, 2.7, 1.2]}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

/**
 * Renders all 6 unique high-poly articulated humanoid duelist rigs
 * with 6 interactive target body hit zones and line-specific exposed weak points.
 */
export function DuelistOpponent({
  duelist,
  opponentRef,
  swordArmRef,
  torsoRef,
  knightJointsRef,
  canRiposte,
  exposedZones,
  isPhase2 = false,
  isInteractive,
  onZoneStrike,
}: {
  duelist: DuelistProfile;
  opponentRef: MutableRefObject<THREE.Group | null>;
  swordArmRef: MutableRefObject<THREE.Group | null>;
  torsoRef: MutableRefObject<THREE.Group | null>;
  knightJointsRef?: MutableRefObject<KnightJointRefs>;
  canRiposte: boolean;
  exposedZones: BodyZone[];
  isPhase2?: boolean;
  isInteractive: boolean;
  onZoneStrike: (zone: BodyZone) => void;
}) {
  const [hoveredZone, setHoveredZone] = useState<BodyZone | null>(null);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default';
    };
  }, []);

  // Fallback silhouette click routes to a non-exposed zone so weak-point crits reward real aim
  const fallbackZone: BodyZone =
    ALL_ZONES.find((z) => !exposedZones.includes(z)) ?? 'chest';

  return (
    <group ref={opponentRef} position={[0, 0, -1.48]}>
      <group ref={torsoRef}>
        {duelist.id === 'aldric' ? (
          <SirAldricHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
          />
        ) : duelist.id === 'isolde' ? (
          <IsoldeHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
          />
        ) : duelist.id === 'vane' ? (
          <VaneHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
          />
        ) : duelist.id === 'lafcadio' ? (
          <LafcadioHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
          />
        ) : duelist.id === 'kael' ? (
          <KaelHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
            isPhase2={isPhase2}
          />
        ) : (
          <KyronHighPolyRig
            swordArmRef={swordArmRef}
            jointsRef={knightJointsRef}
            isPhase2={isPhase2}
          />
        )}
      </group>

      {/* Full-silhouette fallback hitbox behind the 6 zones during Riposte so taps still connect */}
      {canRiposte && isInteractive && (
        <mesh
          position={[0, 1.25, -0.06]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onZoneStrike(fallbackZone);
          }}>
          <boxGeometry args={[1.05, 1.45, 0.32]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* 6 Interactive Target Body Zones (Head, Chest, L/R Shoulders, L/R Hips) */}
      {ALL_ZONES.map((zone) => {
        const meta = ZONE_META[zone];
        const isHovered = hoveredZone === zone;
        const isExposed = canRiposte && exposedZones.includes(zone);
        return (
          <group key={zone} position={meta.pos}>
            <mesh
              onPointerDown={(e) => {
                if (!isInteractive) return;
                e.stopPropagation();
                onZoneStrike(zone);
              }}
              onPointerOver={(e) => {
                if (!isInteractive) return;
                e.stopPropagation();
                setHoveredZone(zone);
                document.body.style.cursor = 'crosshair';
              }}
              onPointerOut={() => {
                setHoveredZone((prev) => (prev === zone ? null : prev));
                document.body.style.cursor = 'default';
              }}>
              <boxGeometry args={meta.size} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {isExposed ? (
              <ExposedWeakPointReticle isHovered={isHovered} />
            ) : (
              (canRiposte || isHovered) && (
                <mesh position={[0, 0, 0.22]}>
                  <ringGeometry
                    args={[
                      isHovered ? 0.08 : 0.06,
                      isHovered ? 0.106 : 0.082,
                      24,
                    ]}
                  />
                  <meshBasicMaterial
                    color={isHovered ? '#fde68a' : '#cbd5e1'}
                    transparent
                    opacity={isHovered ? 0.8 : 0.36}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              )
            )}
          </group>
        );
      })}
    </group>
  );
}
