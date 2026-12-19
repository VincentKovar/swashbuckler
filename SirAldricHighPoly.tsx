// tslint:disable
/* eslint-disable */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {getSharedAnatomyGeos} from './AnatomicalGeometries';
import {
  getChainmailMaps,
  getHammeredSteelMaps,
  getSilverEtchedMaps,
  getStitchedLeatherMaps,
} from './PbrMaterials';

/**
 * Hierarchical articulated joint refs shared across all 6 high-poly duelists
 * for fluid multi-joint wind-up, strike, parry, counterbalance, and plume physics.
 */
export interface KnightJointRefs {
  upperTorso: THREE.Group | null;
  head: THREE.Group | null;
  plume: THREE.Group | null;
  swordElbow: THREE.Group | null;
  swordWrist: THREE.Group | null;
  offShoulder: THREE.Group | null;
  offElbow: THREE.Group | null;
  bladeBase: THREE.Object3D | null;
  bladeTip: THREE.Object3D | null;
}

function useKnightSpecificGeometries() {
  return useMemo(() => {
    // Overlapping Articulated Gothic Waist Fauld Lames (smooth oval clearance around both thighs)
    const makeFauldLame = (rBot: number, rTop: number, h: number) => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(rBot, 0),
          new THREE.Vector2((rBot + rTop) * 0.5 + 0.006, h * 0.5),
          new THREE.Vector2(rTop, h),
        ],
        38,
      );
      g.scale(1.12, 1.0, 0.86);
      g.computeVertexNormals();
      return g;
    };
    const fauldLame1 = makeFauldLame(0.194, 0.174, 0.072);
    const fauldLame2 = makeFauldLame(0.214, 0.192, 0.074);
    const fauldLame3 = makeFauldLame(0.236, 0.212, 0.076);

    // Classic Curved Wrap-Around Gothic Thigh Tasset Lames (3 stepped curved plates hugging each cuisse)
    const makeCurvedTassetLame = (
      rTop: number,
      rBot: number,
      h: number,
      arcSpan: number,
    ) => {
      const g = new THREE.LatheGeometry(
        [
          new THREE.Vector2(rBot - 0.008, 0),
          new THREE.Vector2(rBot, 0.006),
          new THREE.Vector2((rTop + rBot) * 0.5 + 0.004, h * 0.5),
          new THREE.Vector2(rTop, h - 0.004),
          new THREE.Vector2(rTop - 0.008, h),
        ],
        18,
        -arcSpan * 0.5,
        arcSpan,
      );
      g.computeVertexNormals();
      return g;
    };
    const tassetLame1 = makeCurvedTassetLame(0.126, 0.132, 0.068, Math.PI * 0.62);
    const tassetLame2 = makeCurvedTassetLame(0.124, 0.129, 0.068, Math.PI * 0.56);
    const tassetLame3 = makeCurvedTassetLame(0.118, 0.112, 0.068, Math.PI * 0.48);

    // Sculpted Gorget Collar (anatomical sloped shoulder skirt -> curved neck rim)
    const gorgetGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.172, 0.0),
        new THREE.Vector2(0.148, 0.042),
        new THREE.Vector2(0.116, 0.082),
        new THREE.Vector2(0.112, 0.098),
      ],
      34,
    );
    gorgetGeo.scale(1.06, 1.0, 0.84);
    gorgetGeo.computeVertexNormals();

    // Close Armet Visored Helm Skull Dome
    const helmGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.095, -0.13),
        new THREE.Vector2(0.118, -0.07),
        new THREE.Vector2(0.146, 0.01),
        new THREE.Vector2(0.156, 0.09),
        new THREE.Vector2(0.144, 0.165),
        new THREE.Vector2(0.106, 0.218),
        new THREE.Vector2(0.048, 0.248),
        new THREE.Vector2(0.0, 0.258),
      ],
      40,
    );
    helmGeo.scale(0.95, 1.0, 1.13);
    helmGeo.computeVertexNormals();

    // Contoured Sparrow-Beak Visor Faceplate
    const visorShape = new THREE.Shape();
    visorShape.moveTo(0, 0.074);
    visorShape.quadraticCurveTo(0.112, 0.062, 0.138, 0.005);
    visorShape.quadraticCurveTo(0.112, -0.072, 0, -0.09);
    visorShape.quadraticCurveTo(-0.112, -0.072, -0.138, 0.005);
    visorShape.quadraticCurveTo(-0.112, 0.062, 0, 0.074);
    const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
      depth: 0.078,
      bevelEnabled: true,
      bevelThickness: 0.034,
      bevelSize: 0.022,
      bevelSegments: 5,
      curveSegments: 22,
    });
    visorGeo.computeVertexNormals();

    // Sculpted Fluted Plume Socket Finial (replaces cylinder socket)
    const plumeSocketGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.032, 0.0),
        new THREE.Vector2(0.024, 0.018),
        new THREE.Vector2(0.018, 0.036),
        new THREE.Vector2(0.026, 0.048),
      ],
      20,
    );
    plumeSocketGeo.computeVertexNormals();

    return {
      fauldLame1,
      fauldLame2,
      fauldLame3,
      tassetLame1,
      tassetLame2,
      tassetLame3,
      gorgetGeo,
      helmGeo,
      visorGeo,
      plumeSocketGeo,
    };
  }, []);
}

/** Articulated Armored Gauntlet Hand with sculpted palm + full-scale 3-segment steel fingers + thumb */
function ArmoredGauntletHand({
  palmGeo,
  material,
  trimMat,
  closedGrip,
  isLeftHand = false,
}: {
  palmGeo: THREE.BufferGeometry;
  material: THREE.Material;
  trimMat: THREE.Material;
  closedGrip: boolean;
  isLeftHand?: boolean;
}) {
  const curl = closedGrip ? 0.95 : 0.36;
  const thumbSide = isLeftHand ? -1 : 1;
  const fingers = [
    {x: -0.038 * thumbSide, yOff: 0.0, len: 0.96, splay: 0.05 * thumbSide, curlAdd: 0.0},
    {x: -0.013 * thumbSide, yOff: 0.004, len: 1.08, splay: 0.012 * thumbSide, curlAdd: 0.03},
    {x: 0.013 * thumbSide, yOff: 0.001, len: 0.98, splay: -0.015 * thumbSide, curlAdd: 0.06},
    {x: 0.038 * thumbSide, yOff: -0.005, len: 0.78, splay: -0.06 * thumbSide, curlAdd: 0.1},
  ];

  return (
    <group>
      <mesh geometry={palmGeo} material={material} castShadow />
      {/* Raised Knuckle Defense Ridge on the dorsal back of the hand (-Z) */}
      <mesh
        position={[0, 0.052, -0.022]}
        rotation={[0, 0, Math.PI / 2]}
        material={trimMat}
        castShadow>
        <capsuleGeometry args={[0.013, 0.084, 8, 14]} />
      </mesh>
      {/* 4 Articulated Fingers curling forward (+Z) around the hilt grip */}
      {fingers.map((f, idx) => {
        const seg1 = 0.032 * f.len;
        const seg2 = 0.024 * f.len;
        const seg3 = 0.018 * f.len;
        return (
          <group
            key={idx}
            position={[f.x, 0.056 + f.yOff, 0.005]}
            rotation={[curl + f.curlAdd, 0, closedGrip ? 0 : f.splay]}>
            <mesh position={[0, seg1 * 0.55, 0]} material={material} castShadow>
              <capsuleGeometry args={[0.0132, seg1, 8, 12]} />
            </mesh>
            <group position={[0, seg1 * 1.08, 0]} rotation={[curl * 0.85, 0, 0]}>
              <mesh position={[0, seg2 * 0.55, 0]} material={material} castShadow>
                <capsuleGeometry args={[0.0118, seg2, 8, 12]} />
              </mesh>
              <group position={[0, seg2 * 1.05, 0]} rotation={[curl * 0.72, 0, 0]}>
                <mesh position={[0, seg3 * 0.52, 0]} material={material} castShadow>
                  <capsuleGeometry args={[0.0102, seg3, 6, 10]} />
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
          <capsuleGeometry args={[0.0142, 0.032, 8, 12]} />
        </mesh>
        <group position={[0, 0.042, 0]} rotation={[closedGrip ? 0.72 : 0.32, 0, 0]}>
          <mesh position={[0, 0.016, 0]} material={material} castShadow>
            <capsuleGeometry args={[0.0122, 0.024, 6, 10]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Sir Aldric High-Poly Articulated Gothic Plate Knight:
 * Strictly zero boxes or raw cylinders — sculpted anatomical armor, chainmail
 * joints, etched silver-steel filigree trim, articulated gauntlet hands, and
 * sculpted beveled broadsword.
 */
export function SirAldricHighPolyRig({
  swordArmRef,
  jointsRef,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
}) {
  const shared = useMemo(() => getSharedAnatomyGeos(), []);
  const geo = useKnightSpecificGeometries();
  const steel = useMemo(() => getHammeredSteelMaps(), []);
  const chainmail = useMemo(() => getChainmailMaps(), []);
  const etched = useMemo(() => getSilverEtchedMaps(), []);
  const leather = useMemo(() => getStitchedLeatherMaps(), []);

  const steelPlateMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#b8c0ca',
        map: steel.map,
        bumpMap: steel.bumpMap,
        bumpScale: 0.02,
        roughnessMap: steel.roughnessMap,
        roughness: 0.28,
        metalness: 0.94,
        clearcoat: 0.34,
        clearcoatRoughness: 0.22,
        envMapIntensity: 1.65,
      }),
    [steel],
  );

  const polishedBladeMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#e8eef5',
        map: steel.map,
        bumpMap: steel.bumpMap,
        bumpScale: 0.008,
        roughnessMap: steel.roughnessMap,
        roughness: 0.15,
        metalness: 0.98,
        clearcoat: 0.6,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.95,
      }),
    [steel],
  );

  const etchedSteelMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#cfd6de',
        map: etched.map,
        bumpMap: etched.bumpMap,
        bumpScale: 0.022,
        roughnessMap: etched.roughnessMap,
        roughness: 0.26,
        metalness: 0.93,
        clearcoat: 0.38,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.7,
      }),
    [etched],
  );

  const leatherBeltMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#4f321e',
        map: leather.map,
        bumpMap: leather.bumpMap,
        bumpScale: 0.018,
        roughnessMap: leather.roughnessMap,
        roughness: 0.68,
        metalness: 0.05,
      }),
    [leather],
  );

  const chainmailMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#6d7580',
        map: chainmail.map,
        bumpMap: chainmail.bumpMap,
        bumpScale: 0.036,
        roughnessMap: chainmail.roughnessMap,
        roughness: 0.48,
        metalness: 0.84,
        envMapIntensity: 1.2,
      }),
    [chainmail],
  );

  const plumeMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#232226',
        roughness: 0.88,
        metalness: 0.04,
      }),
    [],
  );

  return (
    <group>
      {/* CLASSIC BALANCED KNIGHTLY LEGS & CURVED GOTHIC CUISSES (Sabatons flush at y = 0) */}
      {[-1, 1].map((side) => {
        const isRightLeg = side < 0;
        return (
          <group
            key={side}
            position={[side * 0.146, 0, isRightLeg ? 0.014 : -0.014]}
            rotation={[0, side * -0.12, 0]}>
            {/* Flat-planted steel sabaton sole resting flush on y = 0 */}
            <mesh
              geometry={shared.bootFoot}
              material={steelPlateMat}
              position={[0, 0, 0.03]}
              castShadow
              receiveShadow
            />
            <mesh
              position={[0, 0.095, 0.02]}
              rotation={[Math.PI / 2, 0, 0]}
              material={etchedSteelMat}>
              <torusGeometry args={[0.056, 0.008, 10, 24]} />
            </mesh>
            {/* Clean balanced leg alignment above the ankle so thighs never clip hip armor */}
            <group
              position={[0, 0.092, 0]}
              rotation={[isRightLeg ? 0.015 : -0.015, 0, side * -0.015]}>
              <mesh position={[0, 0.006, 0]} material={chainmailMat} castShadow>
                <sphereGeometry args={[0.054, 20, 16]} />
              </mesh>
              <mesh
                geometry={shared.calfGreave}
                material={steelPlateMat}
                position={[0, 0.008, 0]}
                castShadow
                receiveShadow
              />
              <mesh position={[0, 0.398, -0.015]} material={chainmailMat} castShadow>
                <sphereGeometry args={[0.074, 20, 16]} />
              </mesh>
              {/* Sculpted Poleyn Knee Cop + Symmetrical Fluted Side Wing Fan */}
              <group position={[0, 0.398, 0.026]}>
                <mesh material={steelPlateMat} castShadow>
                  <sphereGeometry args={[0.082, 24, 20]} />
                </mesh>
                <mesh
                  position={[0, 0.045, 0.01]}
                  rotation={[Math.PI / 2, 0, 0]}
                  material={etchedSteelMat}>
                  <torusGeometry args={[0.075, 0.007, 10, 24]} />
                </mesh>
                <mesh
                  geometry={shared.wingFan}
                  material={etchedSteelMat}
                  position={[side * 0.072, 0, -0.01]}
                  rotation={[0, side * 1.25, 0]}
                  castShadow
                />
              </group>
              {/* Smooth Anatomical Steel Cuisse (Thigh Plate) */}
              <mesh
                geometry={shared.thigh}
                material={steelPlateMat}
                position={[0, 0.408, 0]}
                castShadow
                receiveShadow
              />
              {/* Classic Etched Cuisse Upper Rim & 3-Lame Curved Gothic Thigh Tasset */}
              <group
                position={[0, 0.65, 0]}
                rotation={[0, side * 0.36, side * 0.04]}>
                <mesh
                  geometry={geo.tassetLame1}
                  material={steelPlateMat}
                  position={[0, 0.0, 0]}
                  castShadow
                />
                <mesh
                  geometry={geo.tassetLame2}
                  material={steelPlateMat}
                  position={[0, -0.054, 0]}
                  castShadow
                />
                <mesh
                  geometry={geo.tassetLame3}
                  material={steelPlateMat}
                  position={[0, -0.108, 0]}
                  castShadow
                />
                {/* Etched steel trim studs on upper and lower tasset lames */}
                <mesh
                  position={[0, 0.036, 0.13]}
                  material={etchedSteelMat}>
                  <sphereGeometry args={[0.01, 10, 10]} />
                </mesh>
                <mesh
                  position={[0, -0.078, 0.12]}
                  material={etchedSteelMat}>
                  <sphereGeometry args={[0.01, 10, 10]} />
                </mesh>
              </group>
              <mesh position={[0, 0.778, 0]} material={chainmailMat}>
                <sphereGeometry args={[0.098, 18, 14]} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* PELVIS / HIP ARMOR SKIRT (Mounted cleanly above legs so torso twist never shears hip armor) */}
      <group position={[0, 0.9, 0]}>
        {/* Contoured Chainmail Hauberk Skirt */}
        <mesh
          geometry={shared.mailSkirt}
          material={chainmailMat}
          position={[0, -0.08, 0]}
          scale={[1.05, 1.0, 1.08]}
          castShadow
        />

        {/* 3 Overlapping Articulated Curved Gothic Hip Fauld Lames */}
        <mesh
          geometry={geo.fauldLame1}
          material={steelPlateMat}
          position={[0, 0.0, 0]}
          castShadow
        />
        <mesh
          geometry={geo.fauldLame2}
          material={steelPlateMat}
          position={[0, -0.066, 0]}
          castShadow
        />
        <mesh
          geometry={geo.fauldLame3}
          material={steelPlateMat}
          position={[0, -0.134, 0]}
          castShadow
        />
        <mesh
          position={[0, -0.134, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.12, 0.86, 1]}
          material={etchedSteelMat}>
          <torusGeometry args={[0.236, 0.0085, 10, 38]} />
        </mesh>
      </group>

      {/* ARTICULATED UPPER TORSO HIERARCHY (Waist Pivot at y = 0.90) */}
      <group
        position={[0, 0.9, 0]}
        ref={(el) => {
          if (jointsRef) jointsRef.current.upperTorso = el;
        }}>
        {/* Curved Sculpted Gothic Cuirass */}
        <mesh
          geometry={shared.torsoHeroic}
          material={steelPlateMat}
          position={[0, 0.04, 0]}
          castShadow
          receiveShadow
        />

        {/* Raised Etched Filigree Chest Ridge & Gothic Fan Flutes */}
        <mesh
          position={[0, 0.45, 0.175]}
          rotation={[0.08, 0, 0]}
          material={etchedSteelMat}>
          <capsuleGeometry args={[0.011, 0.32, 8, 16]} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.09, 0.44, 0.165]}
            rotation={[0.1, side * 0.25, side * -0.26]}
            material={etchedSteelMat}>
            <capsuleGeometry args={[0.007, 0.24, 6, 12]} />
          </mesh>
        ))}

        {/* Weathered Leather Waist Belt, Tasset Straps & Sculpted Shield Buckle */}
        <mesh
          position={[0, 0.075, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.07, 0.76, 1]}
          material={leatherBeltMat}>
          <torusGeometry args={[0.175, 0.02, 14, 36]} />
        </mesh>
        <mesh
          geometry={shared.heraldicBuckle}
          material={etchedSteelMat}
          position={[0, 0.075, 0.156]}
          castShadow
        />
        {[-0.145, 0.145].map((sx) => (
          <mesh
            key={sx}
            position={[sx, 0.015, 0.155]}
            rotation={[0.04, sx > 0 ? 0.28 : -0.28, 0]}
            material={leatherBeltMat}>
            <capsuleGeometry args={[0.011, 0.085, 6, 10]} />
          </mesh>
        ))}

        {/* Etched Steel Breastplate Plackart Rim */}
        <mesh
          position={[0, 0.24, 0.15]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[1.06, 0.74, 1]}
          material={etchedSteelMat}>
          <torusGeometry args={[0.195, 0.009, 10, 34]} />
        </mesh>

        {/* Contoured Chainmail Neck Aventail & Sloped Steel Gorget Collar */}
        <mesh
          geometry={shared.neckColumn}
          material={chainmailMat}
          position={[0, 0.65, 0]}
          castShadow
        />
        <mesh
          geometry={geo.gorgetGeo}
          material={steelPlateMat}
          position={[0, 0.64, 0]}
          castShadow
        />
        <mesh
          position={[0, 0.735, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          material={etchedSteelMat}>
          <torusGeometry args={[0.116, 0.011, 12, 32]} />
        </mesh>

        {/* Visible Chainmail Armpit / Shoulder Gussets */}
        {[-1, 1].map((side) => (
          <mesh
            key={`mail-sh-${side}`}
            position={[side * 0.255, 0.54, 0]}
            material={chainmailMat}>
            <sphereGeometry args={[0.118, 20, 16]} />
          </mesh>
        ))}

        {/* Articulated 3-Lame Curved Pauldrons */}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.295, 0.565, 0]}
            rotation={[0, 0, side * -0.26]}>
            <mesh
              geometry={shared.pauldronDome}
              material={steelPlateMat}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={shared.pauldronDome}
              material={steelPlateMat}
              position={[side * 0.022, -0.048, 0]}
              scale={[0.93, 0.76, 0.94]}
              castShadow
            />
            <mesh
              geometry={shared.pauldronDome}
              material={steelPlateMat}
              position={[side * 0.038, -0.095, 0]}
              scale={[0.84, 0.68, 0.86]}
              castShadow
            />
            <mesh
              position={[0, -0.025, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={etchedSteelMat}>
              <torusGeometry args={[0.148, 0.01, 12, 30]} />
            </mesh>
            <mesh position={[0, 0.02, 0.14]} material={etchedSteelMat}>
              <sphereGeometry args={[0.013, 12, 10]} />
            </mesh>
          </group>
        ))}

        {/* ARTICULATED PLUMED VISORED HELMET */}
        <group
          position={[0, 0.82, 0]}
          ref={(el) => {
            if (jointsRef) jointsRef.current.head = el;
          }}>
          <mesh
            geometry={geo.helmGeo}
            material={steelPlateMat}
            position={[0, -0.05, 0]}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0, 0.18, -0.01]}
            rotation={[Math.PI / 2, 0, 0]}
            material={etchedSteelMat}>
            <torusGeometry args={[0.13, 0.012, 10, 26, Math.PI]} />
          </mesh>
          <mesh
            geometry={geo.visorGeo}
            material={steelPlateMat}
            position={[0, 0.015, 0.082]}
            castShadow
          />
          <mesh position={[0, 0.036, 0.192]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.0085, 0.12, 8, 12]} />
            <meshBasicMaterial color="#080c14" />
          </mesh>
          {[-0.045, -0.02, 0.02, 0.045].map((vx) => (
            <mesh key={vx} position={[vx, -0.02, 0.185]}>
              <sphereGeometry args={[0.007, 8, 8]} />
              <meshBasicMaterial color="#0b101a" />
            </mesh>
          ))}
          <mesh
            position={[0, 0.072, 0.165]}
            rotation={[0.1, 0, Math.PI / 2]}
            material={etchedSteelMat}>
            <capsuleGeometry args={[0.0085, 0.155, 8, 14]} />
          </mesh>
          <mesh
            position={[0, -0.068, 0.145]}
            rotation={[-0.2, 0, Math.PI / 2]}
            material={etchedSteelMat}>
            <capsuleGeometry args={[0.007, 0.115, 8, 12]} />
          </mesh>
          {[-0.148, 0.148].map((x) => (
            <mesh key={x} position={[x, 0.02, 0.03]} material={etchedSteelMat}>
              <sphereGeometry args={[0.019, 14, 14]} />
            </mesh>
          ))}
          <mesh
            geometry={geo.plumeSocketGeo}
            material={etchedSteelMat}
            position={[0, 0.195, 0.032]}
          />
          <group
            position={[0, 0.23, 0.03]}
            ref={(el) => {
              if (jointsRef) jointsRef.current.plume = el;
            }}>
            <mesh geometry={shared.plumeMain} material={plumeMat} castShadow />
            <mesh geometry={shared.plumeSideA} material={plumeMat} castShadow />
            <mesh geometry={shared.plumeSideB} material={plumeMat} castShadow />
          </group>
        </group>

        {/* ARTICULATED OFF-HAND BALANCE ARM */}
        <group
          position={[0.315, 0.53, 0]}
          ref={(el) => {
            if (jointsRef) jointsRef.current.offShoulder = el;
          }}>
          <mesh
            geometry={shared.upperArm}
            material={steelPlateMat}
            position={[0, -0.27, 0]}
            castShadow
          />
          <group
            position={[0, -0.27, 0]}
            ref={(el) => {
              if (jointsRef) jointsRef.current.offElbow = el;
            }}>
            <mesh material={chainmailMat}>
              <sphereGeometry args={[0.054, 18, 14]} />
            </mesh>
            <mesh position={[0, 0, -0.024]} material={steelPlateMat} castShadow>
              <sphereGeometry args={[0.066, 22, 18]} />
            </mesh>
            <mesh
              geometry={shared.wingFan}
              material={etchedSteelMat}
              position={[0.062, 0, -0.015]}
              rotation={[0, 1.3, 0]}
              scale={[0.85, 0.85, 0.85]}
            />
            <mesh
              geometry={shared.forearm}
              material={steelPlateMat}
              position={[0, -0.26, 0]}
              castShadow
            />
            <mesh
              position={[0, -0.24, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={etchedSteelMat}>
              <torusGeometry args={[0.048, 0.007, 10, 22]} />
            </mesh>
            <group position={[0, -0.295, 0.01]} rotation={[Math.PI, 0, 0]}>
              <ArmoredGauntletHand
                palmGeo={shared.palm}
                material={steelPlateMat}
                trimMat={etchedSteelMat}
                closedGrip={false}
                isLeftHand
              />
            </group>
          </group>
        </group>

        {/* ARTICULATED SWORD ARM & HIGH-POLY BEVELED BROADSWORD */}
        <group ref={swordArmRef} position={[-0.315, 0.53, 0.04]}>
          <mesh
            geometry={shared.upperArm}
            material={steelPlateMat}
            position={[0, -0.27, 0]}
            castShadow
          />
          <group
            position={[0, -0.27, 0]}
            ref={(el) => {
              if (jointsRef) jointsRef.current.swordElbow = el;
            }}>
            <mesh material={chainmailMat}>
              <sphereGeometry args={[0.056, 18, 14]} />
            </mesh>
            <mesh position={[0, 0, -0.024]} material={steelPlateMat} castShadow>
              <sphereGeometry args={[0.068, 22, 18]} />
            </mesh>
            <mesh
              geometry={shared.wingFan}
              material={etchedSteelMat}
              position={[-0.062, 0, -0.015]}
              rotation={[0, -1.3, 0]}
              scale={[0.85, 0.85, 0.85]}
            />
            <mesh
              geometry={shared.forearm}
              material={steelPlateMat}
              position={[0, -0.26, 0]}
              castShadow
            />
            <mesh
              position={[0, -0.24, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              material={etchedSteelMat}>
              <torusGeometry args={[0.05, 0.008, 10, 22]} />
            </mesh>

            <group
              position={[0, -0.285, 0.01]}
              ref={(el) => {
                if (jointsRef) jointsRef.current.swordWrist = el;
              }}>
              {/* Vertical Anatomical Sword Grip Hand: naturally extends from forearm with palm facing +Z */}
              <group rotation={[0, 0, 0]}>
                <ArmoredGauntletHand
                  palmGeo={shared.palm}
                  material={steelPlateMat}
                  trimMat={etchedSteelMat}
                  closedGrip
                  isLeftHand={false}
                />
              </group>

              {/* Broadsword held forward & outward through the palm along +Z (never backward through arm) */}
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh
                  geometry={shared.scentPommel}
                  material={etchedSteelMat}
                  position={[0, -0.145, 0]}
                  castShadow
                />
                <mesh
                  geometry={shared.contouredGrip}
                  material={leatherBeltMat}
                  position={[0, -0.045, 0]}
                  scale={[1, 1.22, 1]}
                  castShadow
                />
                <mesh
                  geometry={shared.helicalWire}
                  material={etchedSteelMat}
                  position={[0, -0.045, 0]}
                  scale={[1.04, 1.18, 1.04]}
                />
                <mesh
                  geometry={shared.sQuillons}
                  material={etchedSteelMat}
                  position={[0, 0.045, 0]}
                  scale={[1.1, 1.1, 1.1]}
                  castShadow
                />
                <mesh
                  position={[0, 0.045, 0]}
                  material={etchedSteelMat}
                  castShadow>
                  <sphereGeometry args={[0.03, 18, 16]} />
                </mesh>
                <mesh
                  geometry={shared.broadswordBlade}
                  material={polishedBladeMat}
                  position={[0, 0.06, 0]}
                  castShadow
                />
                <mesh position={[0, 0.45, 0.0085]} material={steelPlateMat}>
                  <capsuleGeometry args={[0.0045, 0.62, 6, 12]} />
                </mesh>
                <mesh position={[0, 0.45, -0.0085]} material={steelPlateMat}>
                  <capsuleGeometry args={[0.0045, 0.62, 6, 12]} />
                </mesh>
                {/* Blade Trail Anchors for Sir Aldric's Broadsword */}
                <object3D
                  position={[0, 0.14, 0]}
                  ref={(el) => {
                    if (jointsRef) jointsRef.current.bladeBase = el;
                  }}
                />
                <object3D
                  position={[0, 1.21, 0]}
                  ref={(el) => {
                    if (jointsRef) jointsRef.current.bladeTip = el;
                  }}
                />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
