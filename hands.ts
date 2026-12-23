/**
 * Sculpted hands shared by the player and the duelists.
 *
 * Fist space: the sword grip runs through the origin along +Y (toward the
 * blade), the forearm leaves toward +Z, and the back of the hand faces +X.
 * That is a right hand.
 */
import * as THREE from 'three';
import {capsule, fract, sdfMesh, smin, type Vec3} from './sculpt';

/** Overlapping bands: a gentle rise, then a short smooth step down. */
const lame = (x: number) => {
  const t = fract(x);
  return t < 0.82 ? t / 0.82 : (1 - t) / 0.18;
};

type Bone = [Vec3, Vec3, number, number];

function handField(fingers: Bone[][], palm: Bone[], thumb: Bone[]) {
  const chain = (bones: Bone[], x: number, y: number, z: number, k: number) => {
    let d = Infinity;
    for (const [a, b, ra, rb] of bones) {
      const c = capsule(x, y, z, a, b, ra, rb);
      d = d === Infinity ? c : smin(d, c, k);
    }
    return d;
  };
  return (x: number, y: number, z: number) => {
    let d = chain(palm, x, y, z, 0.016);
    for (const finger of fingers) {
      d = smin(d, chain(finger, x, y, z, 0.003), 0.005);
    }
    return smin(d, chain(thumb, x, y, z, 0.004), 0.008);
  };
}

/** Thin plate that follows the hand's surface wherever `region` is negative. */
function conformingPlate(
  hand: (x: number, y: number, z: number) => number,
  region: (x: number, y: number, z: number) => number,
  height: (x: number, y: number, z: number) => number,
) {
  return (x: number, y: number, z: number) => {
    const d = hand(x, y, z);
    return Math.max(d - height(x, y, z), -(d + 0.002), region(x, y, z));
  };
}

const FIST_MIN: Vec3 = [-0.062, -0.082, -0.06];
const FIST_MAX: Vec3 = [0.066, 0.082, 0.135];

/** Closed sword hand. `wrist` is the direction the forearm leaves in. */
function fistField(wrist: Vec3) {
  const rows = [
    {y: 0.032, s: 1.0},
    {y: 0.01, s: 1.05},
    {y: -0.012, s: 1.0},
    {y: -0.032, s: 0.88},
  ];
  const fingers = rows.map(({y, s}): Bone[] => [
    [[0.036, y, -0.008], [0.021 * s, y, -0.036 * s], 0.0128 * s, 0.0118 * s],
    [[0.021 * s, y, -0.036 * s], [-0.02 * s, y, -0.033 * s], 0.0122 * s, 0.0108 * s],
    [[-0.02 * s, y, -0.033 * s], [-0.032, y, -0.004], 0.0112 * s, 0.0098 * s],
    [[-0.032, y, -0.004], [-0.025, y, 0.012], 0.0098 * s, 0.009 * s],
  ]);
  const root: Vec3 = [0.008, -0.004, 0.076];
  const palm: Bone[] = rows.map(({y, s}): Bone => [
    [0.014, y * 0.5 - 0.003, 0.07],
    [0.035, y, -0.004],
    0.017,
    0.0132 * s,
  ]);
  palm.push([[0.006, 0.006, 0.05], [0.01, 0.002, 0.03], 0.02, 0.016]);
  palm.push([
    root,
    [root[0] + wrist[0] * 0.05, root[1] + wrist[1] * 0.05, root[2] + wrist[2] * 0.05],
    0.025,
    0.027,
  ]);
  const thumb: Bone[] = [
    [[0.0, 0.014, 0.058], [-0.024, 0.038, 0.03], 0.0175, 0.0145],
    [[-0.024, 0.038, 0.03], [-0.035, 0.053, 0.002], 0.0142, 0.0122],
    [[-0.035, 0.053, 0.002], [-0.02, 0.056, -0.024], 0.0124, 0.0102],
  ];
  return handField(fingers, palm, thumb);
}

/** Leather glove with overlapping steel plates on the back of the hand. */
export function buildDuelingGlove(wrist: Vec3) {
  const hand = fistField(wrist);
  const glove = sdfMesh(hand, FIST_MIN, FIST_MAX, 0.0021, 9, true);
  const plates = sdfMesh(
    conformingPlate(
      hand,
      (x, y, z) =>
        Math.max(0.017 - x + z * 0.05, -0.016 - z, z - 0.07, Math.abs(y) - 0.044),
      (_x, _y, z) => 0.0026 + 0.0019 * lame((z + 0.016) / 0.0215),
    ),
    FIST_MIN, FIST_MAX, 0.0014, 9,
  );
  return {glove, plates};
}

/** Knight's gauntlet: a mail-backed fist with plated fingers. */
export function buildGauntletFist() {
  const hand = fistField([0, 0, 1]);
  const glove = sdfMesh(hand, FIST_MIN, FIST_MAX, 0.0044, 9);
  const plates = sdfMesh(
    conformingPlate(
      hand,
      (x, _y, z) => Math.max(0.0335 - Math.hypot(x, Math.min(z, 0)), 0.004 - x + z * 0.1 - (z < 0 ? 0.04 : 0), z - 0.075),
      (x, _y, z) => 0.0024 + 0.002 * lame((z > -0.012 ? z : Math.atan2(x, -z) * 0.036) / 0.0175),
    ),
    FIST_MIN, FIST_MAX, 0.0032, 9,
  );
  return {glove, plates};
}

/**
 * Relaxed left gauntlet. The wrist sits at the origin with the forearm toward
 * +Y, the fingers hang toward -Y and the back of the hand faces +X.
 */
export function buildGauntletOpen() {
  const rows = [
    {z: 0.031, s: 0.97},
    {z: 0.0105, s: 1.06},
    {z: -0.0105, s: 1.0},
    {z: -0.03, s: 0.84},
  ];
  const fingers = rows.map(({z, s}, i): Bone[] => {
    const curl = 1 + i * 0.16;
    return [
      [[0.006, -0.082, z], [-0.002 * curl, -0.082 - 0.038 * s, z], 0.0122, 0.0112],
      [[-0.002 * curl, -0.082 - 0.038 * s, z], [-0.018 * curl, -0.082 - 0.06 * s, z], 0.0112, 0.0102],
      [[-0.018 * curl, -0.082 - 0.06 * s, z], [-0.034 * curl, -0.082 - 0.071 * s, z], 0.0102, 0.0088],
    ];
  });
  const palm: Bone[] = rows.map(({z}): Bone => [
    [0, -0.012, z * 0.55], [0.005, -0.08, z], 0.0165, 0.013,
  ]);
  palm.push([[0, 0.035, 0], [0, -0.012, 0], 0.026, 0.025]);
  const thumb: Bone[] = [
    [[-0.005, -0.02, 0.018], [-0.012, -0.052, 0.045], 0.016, 0.0135],
    [[-0.012, -0.052, 0.045], [-0.019, -0.079, 0.053], 0.0135, 0.0118],
    [[-0.019, -0.079, 0.053], [-0.026, -0.1, 0.05], 0.0118, 0.0098],
  ];
  const hand = handField(fingers, palm, thumb);
  const min: Vec3 = [-0.075, -0.17, -0.055];
  const max: Vec3 = [0.045, 0.05, 0.08];
  return {
    glove: sdfMesh(hand, min, max, 0.0044, 9),
    plates: sdfMesh(
      conformingPlate(
        hand,
        (x, y) => Math.max(-0.002 - x - (y < -0.09 ? (-0.09 - y) * 0.62 : 0), y + 0.004),
        (_x, y) => 0.0024 + 0.002 * lame(-y / 0.0175),
      ),
      min, max, 0.0032, 9,
    ),
  };
}

/** Turns fist space into an arm that hangs along -Y with its blade toward +Z. */
export const FIST_TO_HANGING_ARM = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 1, 0),
);
