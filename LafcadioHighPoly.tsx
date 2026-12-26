/**
 * Professor Lafcadio: a Victorian fencing scholar sculpted in code.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * costume can change freely without affecting combat timing.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {ball, buildLeg, ellipsoid, hairTexture, laceTexture, seam, smax} from './IsoldeHighPoly';
import {getBrocadeVelvetMaps} from './PbrMaterials';
import type {KnightJointRefs} from './SirAldricHighPoly';
import {
  blade,
  bump,
  capsule,
  loft,
  type LoftOptions,
  loftPoint,
  loftRim,
  merge,
  mirrorX,
  normalize,
  place,
  sdfMesh,
  seededRandom,
  smin,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';

const TAU = Math.PI * 2;

/** Cloth panel from a surface function; s and t run 0..1. */
function patch(f: (s: number, t: number) => THREE.Vector3, ns: number, nt: number, uv: [number, number], shade: (s: number, t: number) => number = () => 1) {
  const geo = new THREE.PlaneGeometry(1, 1, ns, nt);
  const p = geo.getAttribute('position');
  const u = geo.getAttribute('uv');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const [s, t] = [u.getX(i), 1 - u.getY(i)];
    const at = f(s, t);
    p.setXYZ(i, at.x, at.y, at.z);
    u.setXY(i, s * uv[0], t * uv[1]);
    c.fill(shade(s, t), i * 3, i * 3 + 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.computeVertexNormals();
  return normalize(geo);
}

/** Band lying on a loft between ring positions v0 and v1, raised by `up`. */
const bandOn = (o: LoftOptions, v0: number, v1: number, up: number, uv = 4) => {
  const [a0, a1] = o.arc ?? [-Math.PI, Math.PI];
  const raised = {...o, disp: (a: number, v: number) => (o.disp?.(a, v) ?? 0) + up};
  const at = (a: number, v: number) => loftPoint(raised, a, v);
  return patch((s, t) => at(a0 + (a1 - a0) * s, v1 + (v0 - v1) * t), o.nu ?? 120, 4, [uv, uv * 0.1],
    (s) => o.shade?.(a0 + (a1 - a0) * s, 0.3) ?? 1);
};

// ---------------------------------------------------------------------------
// Skirt
// ---------------------------------------------------------------------------

function buildSkirt() {
  const pleat = (a: number, v: number) =>
    (1 - v) ** 0.8 * (0.015 * Math.sin(a * 15) + 0.005 * Math.sin(a * 31 + 1)) * (1 - 0.35 * bump(a, 0.5));
  const skirt: LoftOptions = {
    rings: [
      [-0.835, 0.335, 0.3, 0.345], [-0.6, 0.292, 0.256, 0.305], [-0.36, 0.242, 0.206, 0.258],
      [-0.16, 0.198, 0.16, 0.205], [0, 0.163, 0.122, 0.132], [0.075, 0.142, 0.105, 0.102],
    ],
    nu: 260, nv: 54, uv: 5, disp: pleat,
    shade: (a, v) => (0.8 + 0.2 * Math.sin(a * 15) * (1 - v)) * (0.72 + 0.28 * smoothstep(1, 0.8, v)),
  };
  // Apron drape caught up at the hips, so its folds hang in curves
  const fold = (a: number, v: number) => 0.0075 * Math.sin(v * 30 + 0.6 * Math.cos(a * 2)) * smoothstep(0, 0.12, v) * (1 - v);
  const apron: LoftOptions = {
    rings: [[-0.47, 0.288, 0.25, 0.3], [-0.3, 0.25, 0.213, 0.26], [-0.12, 0.208, 0.169, 0.21], [0.0, 0.173, 0.132, 0.14], [0.072, 0.15, 0.112, 0.108]],
    arc: [-1.72, 1.72], nu: 90, nv: 70, uv: 4, disp: (a, v) => fold(a, v) + 0.004,
    lift: (a, v) => (1 - v) * 0.3 * (Math.abs(a) / 1.72) ** 2.2,
    shade: (a, v) => (0.8 + 26 * fold(a, v)) * (0.75 + 0.25 * smoothstep(1, 0.85, v)),
  };
  // Gathered bustle behind, under the cloak
  const knot = [1, -1].map((s) =>
    loft({
      rings: [[-0.19, 0, 0, 0], [-0.17, 0.05, 0.03, 0.04], [-0.1, 0.075, 0.04, 0.065], [-0.02, 0.06, 0.035, 0.05], [0.04, 0.02, 0.02, 0.02], [0.05, 0, 0, 0]],
      nu: 60, nv: 28, disp: (a, v) => 0.004 * Math.sin(a * 9) * Math.sin(v * Math.PI), shade: (a) => 0.82 + 0.18 * Math.sin(a * 9),
    }).translate(s * 0.066, 0.02, -0.15));
  return {
    wool: loft(skirt),
    lining: loft({...skirt, nv: 12, disp: (a, v) => pleat(a, v) - 0.005, shade: () => 0.45}),
    velvet: merge(bandOn(skirt, 0.035, 0.105, 0.003), bandOn(skirt, 0.135, 0.158, 0.003)),
    apron: merge(loft(apron), ...knot),
    gold: merge(loftRim({...skirt, nu: 520}, 0, 0.0034), loftRim({...apron, nu: 240}, 0, 0.0034),
      ...[1, -1].map((s) => seam(apron, () => s * 1.72, 0, 1, 0.0028))),
  };
}

// ---------------------------------------------------------------------------
// Bodice, collar and cloak
// ---------------------------------------------------------------------------

const BODICE: number[][] = [
  [0.0, 0.155, 0.114, 0.112], [0.08, 0.133, 0.098, 0.095], [0.16, 0.127, 0.097, 0.092], [0.26, 0.143, 0.112, 0.1],
  [0.36, 0.166, 0.131, 0.114], [0.46, 0.183, 0.129, 0.122], [0.54, 0.18, 0.11, 0.117], [0.582, 0.128, 0.088, 0.098], [0.61, 0.07, 0.066, 0.07],
];
const bodice: LoftOptions = {
  rings: BODICE, nu: 130, nv: 70, uv: 5,
  disp: (a, v) => 0.015 * bump(Math.abs(a) - 0.52, 0.34) * bump(v - 0.55, 0.14),
  shade: (a, v) => (0.74 + 0.26 * smoothstep(0, 0.25, v)) * (1 - 0.3 * bump(Math.abs(a) - Math.PI / 2, 0.35)),
};
const over = (up: number): LoftOptions => ({...bodice, disp: (a, v) => bodice.disp!(a, v) + up});
/** Half angle of the open neckline; zero below the point of the V. */
const opening = (v: number) => 0.56 * smoothstep(0.24, 0.95, v) ** 0.8;
/** Ring position where the front of the bodice reaches height y. */
const heightToV = (y: number) => {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (loftPoint(bodice, 0, mid).y < y) lo = mid;
    else hi = mid;
  }
  return lo;
};

function buildTorso() {
  const gold: THREE.BufferGeometry[] = [];
  const lapels: THREE.BufferGeometry[] = [];
  const tuck = (a: number) => 0.0014 * Math.abs(Math.sin(a * 34));
  const blouse = loft({
    ...bodice, arc: [-0.8, 0.8], nu: 200,
    disp: (a, v) => {
      const inside = opening(v) > 0.03 ? smoothstep(opening(v) + 0.07, opening(v) + 0.02, Math.abs(a)) : 0;
      return bodice.disp!(a, v) - 0.014 + inside * (0.0165 + tuck(a));
    },
    shade: (a) => 0.78 + 150 * tuck(a),
  });
  for (const side of [1, -1]) {
    const width = (t: number) => 0.05 + 0.27 * smoothstep(0, 0.62, t) * (1 - 0.72 * smoothstep(0.66, 0.96, t));
    const at = (s: number, t: number, up = 0) => {
      const v = 0.3 + 0.63 * t;
      return loftPoint(over(0.0045 + 0.005 * Math.sin(s * Math.PI) + up), side * (opening(v) + width(t) * s), v);
    };
    lapels.push(patch((s, t) => at(s, 1 - t), 14, 60, [1, 3], (s) => 0.75 + 0.25 * s));
    for (const s of [0, 1]) {
      gold.push(sweep(Array.from({length: 26}, (_, i) => at(s, i / 25, 0.0012)), () => 0.0022, {seg: 70, sides: 8}));
    }
    gold.push(
      seam(bodice, (v) => side * (0.6 + 0.25 * Math.abs(v - 0.3)), 0.12, 0.5, 0.0013),
      seam(bodice, (v) => side * (2.5 - 0.3 * v), 0.12, 0.86, 0.0013),
    );
  }
  for (let i = 0; i < 4; i++) {
    const at = loftPoint(over(0.002), 0, 0.185 + i * 0.038);
    gold.push(ball(0.0058, [at.x, at.y, at.z], [1, 1, 0.7]));
  }

  // Velvet waistband with a watch chain looped from the buttons to a pocket
  const waist: LoftOptions = {rings: [[0.045, 0.151, 0.114, 0.111], [0.08, 0.142, 0.108, 0.104], [0.118, 0.138, 0.105, 0.1]], nu: 90, nv: 8, thick: 0.004, uv: 5};
  gold.push(loftRim(waist, 0, 0.0018), loftRim(waist, 1, 0.0018));
  const chain: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    chain.push(loftPoint(over(0.008), u * 0.92, heightToV(0.235 - 0.075 * Math.sin(u * Math.PI) - 0.055 * u)));
  }
  const curve = new THREE.CatmullRomCurve3(chain);
  for (let i = 0; i < 30; i++) {
    const p = curve.getPointAt(i / 29);
    gold.push(place(new THREE.TorusGeometry(0.0046, 0.0014, 6, 12), [p.x, p.y, p.z], [i % 2 ? 1.1 : 0, 0.4, 0.5], [1.3, 1, 1]));
  }
  const fob = curve.getPointAt(0.5);
  gold.push(place(new THREE.CylinderGeometry(0.015, 0.015, 0.006, 32), [fob.x, fob.y - 0.022, fob.z + 0.003], [Math.PI / 2, 0, -0.2]));

  // High ruffled collar and a tiered jabot
  const collar: LoftOptions = {
    rings: [[0.558, 0.094, 0.086, 0.092], [0.578, 0.071, 0.071, 0.075], [0.6, 0.063, 0.064, 0.069], [0.622, 0.064, 0.066, 0.071], [0.64, 0.077, 0.076, 0.084]],
    nu: 228, nv: 16, uv: 9,
    disp: (a, v) => 0.0045 * Math.sin(a * 19) * smoothstep(0.72, 1, v),
    lift: (a, v) => 0.004 * Math.cos(a * 19) * smoothstep(0.8, 1, v) - 0.014 * bump(a, 0.9) * v,
    shade: (_a, v) => 0.8 + 0.2 * v,
  };
  const lace: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const [y0, h, w] = [0.552 - i * 0.042, 0.08, 0.032 + 0.007 * i - (i === 3 ? 0.012 : 0)];
    lace.push(patch((s, t) => {
      const x = (s - 0.5) * 2 * (0.4 + 0.6 * t) * w;
      const y = y0 - t * h * (1 - 0.35 * (2 * s - 1) ** 2);
      const front = loftPoint(bodice, 0, heightToV(Math.min(y, 0.56)));
      return new THREE.Vector3(x, y, front.z + 0.012 + (4 - i) * 0.0035 * (1 - t) + t * (0.004 + 0.0065 * Math.sin(s * Math.PI * 7 + i)) - 4 * x * x);
    }, 60, 12, [0.6, 0.7], (s, t) => 0.72 + 0.28 * t + 0.12 * Math.sin(s * Math.PI * 7 + i)));
  }

  // Cameo brooch: ivory profile on a coral ground in a gold frame
  const at: Vec3 = [0, 0.556, 0.143];
  const on = (geo: THREE.BufferGeometry) => geo.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.28)).translate(...at);
  const rim = Array.from({length: 28}, (_, i): Vec3 => [0.0195 * Math.sin((i / 28) * TAU), 0.025 * Math.cos((i / 28) * TAU), 0]);
  gold.push(on(sweep(rim, () => 0.0034, {closed: true, seg: 56, sides: 9})));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    gold.push(on(ball(0.0021, [0.0238 * Math.sin(a), 0.0293 * Math.cos(a), 0])));
  }
  // Shoulder caps close the step between bodice and sleeve
  const caps = [1, -1].map((s) => ball(0.066, [s * 0.178, 0.522, 0.004], [1.1, 0.88, 1.12]));
  return {
    wool: merge(loft(bodice), ...caps), blouse, lapels: merge(...lapels), gold: merge(...gold), waist: loft(waist),
    collar: loft(collar), lace: merge(...lace),
    coral: on(ball(0.02, [0, 0, 0], [0.95, 1.22, 0.24])),
    ivory: on(merge(
      ball(0.0078, [0.001, 0.0065, 0.0045], [0.85, 1.05, 0.5]), ball(0.0058, [0.0055, 0.0095, 0.0045], [1, 1, 0.5]),
      ball(0.0022, [-0.0062, 0.0055, 0.0045], [1.1, 0.9, 0.5]), ball(0.004, [0.002, -0.004, 0.0045], [0.8, 1.5, 0.5]),
      ball(0.0096, [0.001, -0.0145, 0.003], [1.1, 0.62, 0.4]))),
  };
}

/** Full-length scholar's cloak with a hood lying on the back. */
function buildCloak() {
  const wave = (a: number) => Math.sin((a - Math.PI) * 9 + 0.4);
  const fold = (a: number, v: number) => (1 - v) ** 0.7 * (0.021 * wave(a) + 0.007 * Math.sin((a - Math.PI) * 21 + 2));
  const o: LoftOptions = {
    rings: [
      [-0.77, 0.385, 0.17, 0.4, -0.05], [-0.5, 0.35, 0.15, 0.36, -0.045], [-0.18, 0.285, 0.125, 0.278, -0.035],
      [0.18, 0.232, 0.11, 0.18, -0.018], [0.42, 0.212, 0.11, 0.144, -0.008], [0.54, 0.188, 0.105, 0.128, -0.002], [0.58, 0.137, 0.09, 0.107, 0], [0.602, 0.1, 0.077, 0.091, 0],
    ],
    arc: [Math.PI - 1.42, Math.PI + 1.42], nu: 160, nv: 48, uv: 3, disp: fold,
    lift: (a, v) => (1 - v) ** 3 * 0.02 * Math.cos((a - Math.PI) * 3),
    shade: (a, v) => 0.8 + 0.22 * wave(a) * (1 - v) ** 0.5,
  };
  const hood: LoftOptions = {
    rings: [[0.2, 0.012, 0.02, 0.19], [0.24, 0.07, 0.03, 0.212], [0.34, 0.125, 0.05, 0.205], [0.46, 0.15, 0.08, 0.182], [0.55, 0.146, 0.09, 0.15], [0.598, 0.116, 0.082, 0.12], [0.622, 0.104, 0.077, 0.11]],
    arc: [Math.PI - 1.0, Math.PI + 1.0], nu: 90, nv: 40, thick: 0.004, uv: 4,
    disp: (a, v) => 0.006 * Math.sin(v * 15 + 1.4 * Math.cos((a - Math.PI) * 2)) * (1 - v),
    shade: (a, v) => 0.85 + 0.15 * Math.sin(v * 15 + 1.4 * Math.cos((a - Math.PI) * 2)),
  };
  const clasps = [1, -1].map((s) => ball(0.013, [s * 0.12, 0.582, 0.054], [1, 1, 0.7]));
  return {
    outer: loft(o),
    lining: loft({...o, nv: 40, disp: (a, v) => fold(a, v) - 0.0045, shade: (a, v) => 0.7 + 0.15 * wave(a) * (1 - v)}),
    hood: loft(hood),
    hoodLining: bandOn(hood, 0.86, 1, 0.0025),
    gold: merge(loftRim({...o, nu: 380}, 0, 0.0034), ...o.arc!.map((a) => seam(o, () => a, 0, 1, 0.0046)),
      seam({...hood, disp: (a, v) => hood.disp!(a, v) + 0.003}, () => Math.PI - 1.0, 0.1, 1, 0.0025),
      seam({...hood, disp: (a, v) => hood.disp!(a, v) + 0.003}, () => Math.PI + 1.0, 0, 1, 0.0025), loftRim(hood, 0, 0.003), ...clasps),
  };
}

// ---------------------------------------------------------------------------
// Arms (built for the +X side)
// ---------------------------------------------------------------------------

function buildArm() {
  // Leg-of-mutton sleeve: gathered at the shoulder, tight below the elbow
  const gather = (a: number, v: number) => 0.0042 * Math.sin(a * 14 + 0.6 * Math.sin(v * 9)) * (0.35 + 0.65 * Math.abs(v - 0.45) * 1.8) * (1 - smoothstep(0.9, 1, v));
  const sleeve = loft({
    rings: [[-0.3, 0.043, 0.046, 0.046], [-0.24, 0.047, 0.05, 0.05], [-0.17, 0.066, 0.07, 0.069], [-0.09, 0.088, 0.094, 0.091], [-0.015, 0.091, 0.097, 0.095], [0.035, 0.07, 0.078, 0.076], [0.06, 0.03, 0.036, 0.035], [0.065, 0, 0, 0]],
    nu: 150, nv: 60, uv: 5, disp: gather, shade: (a, v) => 0.84 + 38 * gather(a, v),
  });
  const crease = (a: number, v: number) => 0.0022 * Math.sin(v * 34 + Math.sin(a * 2 + v * 4) * 1.7);
  const lower = loft({
    rings: [[-0.2, 0.031, 0.033, 0.033], [-0.1, 0.039, 0.041, 0.041], [-0.02, 0.044, 0.047, 0.048], [0.03, 0.04, 0.043, 0.044], [0.05, 0.02, 0.022, 0.022]],
    nu: 48, nv: 44, uv: 5, disp: crease, shade: (a, v) => 0.85 + 55 * crease(a, v),
  });
  const cuff: LoftOptions = {
    rings: [[-0.212, 0.036, 0.038, 0.038], [-0.16, 0.0395, 0.0415, 0.0415], [-0.1, 0.0455, 0.048, 0.048]],
    nu: 80, nv: 20, thick: 0.003, uv: 5, lift: (a, v) => v * v * 0.02 * Math.sin(a),
  };
  const ruffle: LoftOptions = {
    rings: [[-0.243, 0.053, 0.055, 0.055], [-0.225, 0.044, 0.046, 0.046], [-0.203, 0.036, 0.038, 0.038]],
    nu: 160, nv: 12, uv: 9, disp: (a, v) => (1 - v) * 0.0042 * Math.sin(a * 12), shade: (a) => 0.85 + 0.15 * Math.sin(a * 12),
  };
  const buttons = Array.from({length: 4}, (_, i) => {
    const at = loftPoint(cuff, Math.PI / 2, 0.14 + i * 0.22);
    return ball(0.0044, [at.x, at.y, at.z], [0.7, 1, 1]);
  });
  return {
    upper: sleeve, lower, cuff: loft(cuff), lace: loft(ruffle),
    gold: merge(loftRim(cuff, 0, 0.0019), loftRim(cuff, 1, 0.0022), ...buttons),
  };
}

// ---------------------------------------------------------------------------
// Head
// ---------------------------------------------------------------------------

const EYE: Vec3 = [0.0315, 0.012, 0.0705];
const HEAD_SIZE = 1.1;
const HEAD_DROP = -0.06;
/** Where the hair gathers, just behind the crown. */
const BUN: Vec3 = [0, 0.166, -0.046];

/** Distance to the bare head. The face looks along +Z. */
function headField(sx: number, y: number, z: number) {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.045, -0.012], [0.074, 0.088, 0.094]);
  d = smin(d, ellipsoid(x, y, z, [0, -0.012, 0.021], [0.056, 0.084, 0.066]), 0.03);
  // Jaw, high cheekbones and brow
  d = smin(d, capsule(x, y, z, [0.045, -0.042, 0.0], [0.006, -0.088, 0.062], 0.016, 0.0125), 0.03);
  d = smin(d, capsule(x, y, z, [0.035, -0.008, 0.066], [0.053, 0.003, 0.038], 0.0175, 0.017), 0.02);
  d = smin(d, capsule(x, y, z, [0.01, 0.032, 0.0815], [0.046, 0.035, 0.061], 0.0085, 0.0075), 0.018);
  d = smax(d, -(Math.hypot(x - EYE[0], (y - EYE[1]) * 1.3, z - 0.094) - 0.0165), 0.012);
  // Straight, slim nose
  d = smin(d, capsule(x, y, z, [0, 0.028, 0.083], [0, -0.021, 0.1045], 0.0056, 0.0068), 0.012);
  d = smin(d, Math.hypot(x - 0.0078, y + 0.0235, z - 0.0955) - 0.006, 0.007);
  d = smin(d, capsule(x, y, z, [0.002, -0.0503, 0.0862], [0.0205, -0.0515, 0.0757], 0.0033, 0.0015), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.0596, 0.0846], [0.0168, -0.0542, 0.0765], 0.0043, 0.0017), 0.008);
  d = smax(d, -capsule(x, y, z, [0, -0.0549, 0.0935], [0.0245, -0.0512, 0.079], 0.0015, 0.0009), 0.003);
  d = smin(d, Math.hypot(x, y + 0.088, z - 0.068) - 0.0125, 0.018);
  // Ears stay in view because the hair is swept up
  const ear = smax(
    ellipsoid(x - 0.16 * (z + 0.012), y - 0.35 * (z + 0.012), z, [0.0715, -0.004, -0.014], [0.0085, 0.028, 0.0165]),
    -ellipsoid(x, y, z, [0.083, 0.0, -0.01], [0.009, 0.017, 0.0095]), 0.005);
  d = smin(d, ear, 0.006);
  d = smin(d, capsule(x, y, z, [0, -0.06, -0.018], [0, -0.21, -0.026], 0.04, 0.046), 0.026);
  return d;
}

/** Point on the face at (x, y), found from the front. */
function onFace(x: number, y: number, up = 0) {
  let [lo, hi] = [0.02, 0.13];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (headField(x, y, mid) < 0) lo = mid;
    else hi = mid;
  }
  return new THREE.Vector3(x, y, lo + up);
}

/** Almond opening between the lids; negative inside. `u` grows outward. */
const almond = (u: number, w: number) => {
  const q = 1 - (u / 0.0142) ** 2;
  const slope = 0.09 * u;
  return Math.max(w - slope - 0.0052 * q, slope - w - 0.0047 * q);
};

function buildHead() {
  const skin = sdfMesh(headField, [-0.1, -0.215, -0.13], [0.1, 0.14, 0.125], 0.0035, 4);
  const p = skin.getAttribute('position');
  const c = skin.getAttribute('color');
  // Painted make-up: faint blush, muted lips and soft shading under the jaw.
  const paint = (x: number, y: number, z: number): Vec3 => {
    const lip = z > 0.06 ? smoothstep(1.15, 0.8, Math.hypot(x / 0.0225, (y + 0.0555 - 0.12 * x) / (0.0094 - 0.15 * x))) : 0;
    const blush = 0.32 * Math.exp(-(((x - 0.046) / 0.02) ** 2) - ((y + 0.016) / 0.018) ** 2) * (z > 0 ? 1 : 0);
    const under = 0.55 + 0.45 * smoothstep(-0.128, -0.09, y);
    const mix = (blushTo: number, lipTo: number) =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, blushTo, blush), lipTo, lip) * under;
    return [mix(0.95, 0.7), mix(0.64, 0.33), mix(0.6, 0.33)];
  };
  for (let i = 0; i < p.count; i++) c.setXYZ(i, ...paint(Math.abs(p.getX(i)), p.getY(i), p.getZ(i)));

  // Eyelids are cut much finer than the rest of the face
  const lid = sdfMesh(
    (x, y, z) => {
      const [u, w] = [x - EYE[0], y - EYE[1]];
      return Math.max(Math.hypot(u, w, z - EYE[2]) - 0.0149, -almond(u, w), EYE[2] + 0.001 - z);
    },
    [EYE[0] - 0.017, EYE[1] - 0.017, EYE[2] - 0.001], [EYE[0] + 0.017, EYE[1] + 0.017, EYE[2] + 0.018], 0.0011, 4,
  );
  const lp = lid.getAttribute('position');
  const lc = lid.getAttribute('color');
  for (let i = 0; i < lp.count; i++) {
    const [u, w] = [lp.getX(i) - EYE[0], lp.getY(i) - EYE[1]];
    const edge = 1 - smoothstep(0.0004, 0.005, almond(u, w));
    const tone = 0.94 - (w > 0 ? 0.34 : 0.2) * edge;
    lc.setXYZ(i, tone, tone * 0.9, tone * 0.87);
  }
  const lash = (q0: number, r: number) =>
    sweep(Array.from({length: 13}, (_, i) => {
      const u = -0.0136 + (0.0282 * i) / 12;
      const w = 0.09 * u + q0 * Math.max(0, 1 - (u / 0.0142) ** 2);
      return new THREE.Vector3(EYE[0] + u, EYE[1] + w, EYE[2] + Math.sqrt(Math.max(0, 0.0151 ** 2 - u * u - w * w)));
    }), (t) => r * (0.45 + 0.75 * t), {seg: 30, sides: 7});
  const both = (geo: THREE.BufferGeometry) => merge(geo, mirrorX(geo));

  // One brow sits a touch higher, for a sceptical look
  const brow = (s: number) =>
    sweep(Array.from({length: 9}, (_, i) => {
      const t = i / 8;
      const y = 0.0355 + 0.0065 * Math.sin(t * Math.PI * 0.72) - 0.003 * t + (s < 0 ? 0.0025 * t : 0);
      return onFace(s * (0.0125 + 0.0385 * t), y, 0.0004);
    }), (t) => 0.0027 * Math.sin(Math.PI * (0.2 + 0.76 * t)) ** 0.8, {seg: 30, sides: 8, uv: 14, flat: 0.8});

  // Round spectacles. The temples run back over the ears.
  const LENS = 0.0225;
  const frame = (geo: THREE.BufferGeometry) => place(geo, [0.0322, 0.0085, 0.1], [-0.06, 0.2, 0]);
  const hinge: Vec3 = [0.0545, 0.0125, 0.0945];
  return {
    skin, lids: both(lid),
    eyes: both(ball(0.0133, EYE)),
    iris: both(ball(0.0069, [EYE[0] - 0.0004, EYE[1] + 0.0003, EYE[2] + 0.0112], [1, 1, 0.42])),
    pupil: merge(both(ball(0.0029, [EYE[0] - 0.0004, EYE[1] + 0.0003, EYE[2] + 0.0131], [1, 1, 0.42])), both(lash(0.0055, 0.0011))),
    glint: merge(...[1, -1].map((s) => ball(0.0011, [s * EYE[0] - 0.0024, EYE[1] + 0.0028, EYE[2] + 0.0139]))),
    brows: merge(brow(1), brow(-1)),
    rims: both(frame(new THREE.TorusGeometry(LENS, 0.0025, 12, 56))),
    lenses: both(frame(place(new THREE.SphereGeometry(0.06, 28, 6, 0, TAU, 0, Math.asin(LENS / 0.06)), [0, 0, -0.0555], [Math.PI / 2, 0, 0]))),
    temples: merge(
      both(sweep([hinge, [0.069, 0.0145, 0.06], [0.0765, 0.0175, 0.01], [0.0785, 0.013, -0.018], [0.077, -0.004, -0.031]], () => 0.0015, {seg: 40, sides: 8})),
      both(ball(0.0027, hinge)),
      sweep([[-0.0108, 0.0125, 0.1035], [-0.005, 0.0172, 0.1075], [0.005, 0.0172, 0.1075], [0.0108, 0.0125, 0.1035]], () => 0.0017, {seg: 24, sides: 8}),
    ),
    pearls: both(ball(0.0062, [0.0765, -0.0395, -0.008])),
    studs: both(ball(0.0026, [0.077, -0.0315, -0.008])),
  };
}

function buildHair() {
  const rng = seededRandom(404);
  // Lower edge of the hair at each depth: forehead, over the ears, nape
  const stops = [[0.075, 0.092], [0.055, 0.066], [0.034, 0.036], [0.012, 0.0265], [-0.012, 0.0245], [-0.032, 0.0], [-0.05, -0.05], [-0.13, -0.082]];
  const hairline = (z: number) => {
    for (let i = 1; i < stops.length; i++) {
      const [[z0, y0], [z1, y1]] = [stops[i - 1], stops[i]];
      if (z >= z1) return y0 + (y1 - y0) * smoothstep(0, 1, Math.max(0, (z0 - z) / (z0 - z1)));
    }
    return -0.082;
  };
  /** Angle around the bun, so every strand combs toward it. */
  const around = (x: number, y: number, z: number) => Math.atan2(x, (z - BUN[2]) - 0.42 * (y - BUN[1]));
  const cap = sdfMesh(
    (x, y, z) => {
      const d = headField(x, y, z);
      const rise = y - hairline(z);
      const a = around(x, y, z);
      const crown = 0.007 * bump(y - 0.115, 0.04) * smoothstep(-0.03, 0.04, z);
      const part = 0.0055 * bump(x, 0.005) * smoothstep(-0.02, 0.03, z);
      const comb = 0.0011 * Math.sin(a * 44) + 0.0007 * Math.sin(a * 97 + 1);
      const height = 0.002 + (0.0095 + crown) * smoothstep(0, 0.022, rise) - part + comb;
      // Ears would otherwise push the hair outward
      const wide = ellipsoid(x, y, z, [0, 0.04, -0.012], [0.09, 0.115, 0.112]);
      return Math.max(d - height, -(d + 0.004), -rise * 0.7, wide);
    },
    [-0.105, -0.1, -0.13], [0.105, 0.165, 0.095], 0.0037, 6,
  );
  const p = cap.getAttribute('position');
  const uv = cap.getAttribute('uv');
  const c = cap.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = around(x, y, z);
    uv.setXY(i, a * 0.62, Math.hypot(x, y - BUN[1], z - BUN[2]) * 1.5);
    const t = 0.88 + 0.13 * Math.sin(a * 44) - 0.3 * bump(x, 0.004) * smoothstep(0, 0.03, z);
    c.setXYZ(i, t, t, t);
  }

  // Tight coiled bun: a twisted rope wound upward, with a braid at its base
  const strands: THREE.BufferGeometry[] = [ball(0.038, [0, 0, 0], [1, 0.85, 1])];
  for (const phase of [0, Math.PI]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 150; i++) {
      const t = i / 150;
      const a = t * TAU * 2.7 + 0.5;
      const lat = -0.35 + t * 1.75;
      const w = t * TAU * 13 + phase;
      const r = 0.036 * Math.max(0.06, Math.cos(lat)) + 0.0062 * Math.cos(w);
      pts.push(new THREE.Vector3(Math.sin(a) * r, 0.034 * Math.sin(lat) + 0.0062 * Math.sin(w), Math.cos(a) * r));
    }
    strands.push(sweep(pts, (t) => 0.0098 * (1 - 0.3 * t), {seg: 260, sides: 8, uv: 14}));
  }
  for (let k = 0; k < 3; k++) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 132; i++) {
      const a = (i / 132) * TAU;
      const w = a * 11 + (k * TAU) / 3;
      const r = 0.0445 + 0.0062 * Math.sin(w);
      pts.push(new THREE.Vector3(Math.sin(a) * r, -0.026 + 0.0045 * Math.sin(2 * w), Math.cos(a) * r));
    }
    strands.push(sweep(pts, () => 0.0062, {closed: true, seg: 200, sides: 7, uv: 14}));
  }
  const bun = place(merge(...strands), BUN, [-0.3, 0, 0], 1.12);

  // A few loose wisps at the temples and nape
  const wisps: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const w = rng() * 3;
      wisps.push(sweep(Array.from({length: 12}, (_, k): Vec3 => {
        const t = k / 11;
        return [s * (0.0725 + 0.0085 * t + 0.004 * Math.sin(t * 7 + w)), 0.045 - t * (0.085 + 0.02 * i), 0.03 - 0.012 * t - i * 0.005 + 0.005 * Math.cos(t * 6 + w)];
      }), (t) => 0.0017 * (1 - 0.8 * t), {seg: 30, sides: 6, uv: 14}));
    }
  }

  const pinAt = (geo: THREE.BufferGeometry) => place(geo, [BUN[0], BUN[1] + 0.008, BUN[2] + 0.004], [0.12, 0.25, -1.16]);
  const petals = Array.from({length: 6}, (_, i) => {
    const a = (i / 6) * TAU;
    return ball(0.0068, [Math.sin(a) * 0.0105, 0.099, Math.cos(a) * 0.0105], [1, 0.6, 1]);
  });
  return {
    hair: merge(cap, bun, ...wisps),
    pin: pinAt(merge(
      sweep([[0, -0.112, 0], [0, 0, 0], [0, 0.098, 0]], (t) => 0.0006 + 0.0032 * Math.min(1, t * 5), {seg: 40, sides: 10}),
      ...petals, ball(0.0056, [0, 0.09, 0], [1, 0.5, 1]))),
    pearl: pinAt(ball(0.0098, [0, 0.107, 0])),
  };
}

// ---------------------------------------------------------------------------
// Cane sword, in the grip's local space with the blade along +Y
// ---------------------------------------------------------------------------

function buildCaneSword() {
  const ring = (y: number, r: number, h = 0.005) =>
    loft({rings: [[y - h, r - 0.004, r - 0.004, r - 0.004], [y, r, r, r], [y + h, r - 0.004, r - 0.004, r - 0.004]], nu: 40, nv: 10});
  // Owl's head knob, looking away from the knuckles
  const owl = merge(
    ball(0.0265, [0, -0.146, 0], [1, 0.98, 0.95]),
    ...[1, -1].flatMap((s) => [
      place(new THREE.ConeGeometry(0.0078, 0.02, 12), [s * 0.0155, -0.166, 0.004], [Math.PI, 0, s * 0.45]),
      place(new THREE.TorusGeometry(0.0085, 0.0022, 8, 24), [s * 0.0095, -0.149, 0.0225], [0.1, s * 0.4, 0]),
    ]),
    place(new THREE.ConeGeometry(0.0036, 0.011, 10), [0, -0.1405, 0.0275], [0.5, 0, 0]),
  );
  // Small fluted shell: just enough guard for a gentleman's cane
  const shell: LoftOptions = {
    rings: [[0.034, 0.041, 0.041, 0.041], [0.04, 0.036, 0.036, 0.036], [0.05, 0.022, 0.022, 0.022], [0.056, 0.0125, 0.0125, 0.0125]],
    nu: 96, nv: 16, thick: 0.0018, disp: (a) => 0.0014 * Math.cos(a * 12), shade: (a) => 0.85 + 0.15 * Math.cos(a * 12),
  };
  return {
    silver: merge(owl, ring(-0.118, 0.019), ring(-0.11, 0.0165, 0.003), ring(0.024, 0.0175), loft(shell), loftRim(shell, 0, 0.0022), ring(0.058, 0.0125)),
    eyes: merge(...[1, -1].map((s) => ball(0.0058, [s * 0.0095, -0.149, 0.0215]))),
    grip: loft({rings: [[-0.114, 0.0145, 0.0145, 0.0145], [-0.05, 0.0165, 0.0165, 0.0165], [0.03, 0.014, 0.014, 0.014]], nu: 28, nv: 40, uv: 6}),
    edge: blade({
      length: 1.17,
      width: (t) => 0.0165 * (1 - 0.48 * t) * Math.sqrt(1 - smoothstep(0.9, 1, t) * 0.999),
      thickness: (t) => 0.005 * (1 - 0.5 * t) * (1 - smoothstep(0.93, 1, t) * 0.9),
      fuller: {depth: 0.55, width: 0.3, end: 0.6},
    }).translate(0, 0.05, 0),
  };
}

// ---------------------------------------------------------------------------

function buildAll() {
  const arm = buildArm();
  const leg = buildLeg();
  const armR = Object.fromEntries(Object.entries(arm).map(([k, v]) => [k, mirrorX(v)])) as typeof arm;
  return {
    foot: leg.foot, sole: leg.sole, ankle: leg.boot,
    skirt: buildSkirt(), torso: buildTorso(), cloak: buildCloak(), arm, armR,
    head: buildHead(), hair: buildHair(), sword: buildCaneSword(),
    fist: buildGauntletFist().glove.applyMatrix4(FIST_TO_HANGING_ARM),
    open: buildGauntletOpen().glove,
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function getLafcadioGeometry() {
  cached ??= buildAll();
  return cached;
}

/** Soft herringbone weave. Contrast stays low so it never shimmers. */
function tweedTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(88);
  c.fillStyle = '#c4c4c4';
  c.fillRect(0, 0, 256, 256);
  c.lineWidth = 5;
  for (let col = 0; col < 8; col++) {
    for (let y = -32; y < 288; y += 16) {
      const tone = 214 + Math.floor(rng() * 34);
      c.strokeStyle = `rgb(${tone},${tone},${tone})`;
      c.beginPath();
      c.moveTo(col * 32, col % 2 ? y : y + 32);
      c.lineTo(col * 32 + 32, col % 2 ? y + 32 : y);
      c.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  return tex;
}

function useLafcadioMaterials() {
  return useMemo(() => {
    const brocade = getBrocadeVelvetMaps();
    const weave = tweedTexture();
    const streaks = hairTexture();
    const cloth = (color: string, sheen: string, more: Record<string, unknown> = {}) =>
      new THREE.MeshPhysicalMaterial({
        color, roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen),
        vertexColors: true, side: THREE.DoubleSide, ...more,
      });
    return {
      wool: cloth('#1b4133', '#457a61', {map: weave, bumpMap: weave, bumpScale: 0.6}),
      apron: cloth('#16382b', '#4f8a6c', {map: brocade.map, bumpMap: brocade.bumpMap, bumpScale: 0.8}),
      velvet: cloth('#15120f', '#6a5a4c'),
      cloak: cloth('#221d26', '#6a6078'),
      satin: cloth('#b07a26', '#ffd98a', {roughness: 0.4, sheenRoughness: 0.3}),
      linen: cloth('#efe4cd', '#fff6e2', {sheen: 0.3}),
      lace: new THREE.MeshStandardMaterial({
        color: '#f6ecd8', roughness: 0.85, vertexColors: true, side: THREE.DoubleSide, alphaMap: laceTexture(), alphaTest: 0.4,
      }),
      gold: forged('#d6a546', 0.26),
      silver: forged('#e2e6ec', 0.2),
      rims: forged('#c8902e', 0.2, {emissive: '#2a1a04'}),
      // Slight glow keeps the blade readable against dark shelves
      steel: forged('#f4f7fc', 0.34, {emissive: '#7c8696'}),
      boot: scanned('leather', {color: '#33241d', roughness: 0.75, side: THREE.DoubleSide}),
      glove: scanned('leather', {color: '#a4664c', roughness: 0.9, side: THREE.DoubleSide}),
      ebony: scanned('timber', {color: '#3a241a', roughness: 0.5, relief: 0.4}),
      sole: new THREE.MeshStandardMaterial({color: '#17100c', roughness: 0.8, vertexColors: true}),
      skin: new THREE.MeshPhysicalMaterial({
        color: '#cd9474', roughness: 0.54, sheen: 0.35, sheenRoughness: 0.5,
        sheenColor: new THREE.Color('#ff9c80'), vertexColors: true,
      }),
      hair: new THREE.MeshPhysicalMaterial({
        color: '#3d2318', map: streaks, bumpMap: streaks, bumpScale: 1, roughness: 0.4,
        sheen: 0.5, sheenColor: new THREE.Color('#a86a44'), vertexColors: true,
      }),
      brow: new THREE.MeshStandardMaterial({color: '#2c1810', roughness: 0.8}),
      eye: new THREE.MeshPhysicalMaterial({color: '#ece7de', roughness: 0.2, clearcoat: 1}),
      iris: new THREE.MeshPhysicalMaterial({color: '#5a7f94', roughness: 0.15, clearcoat: 1}),
      pupil: new THREE.MeshPhysicalMaterial({color: '#050505', roughness: 0.1, clearcoat: 1}),
      glint: new THREE.MeshBasicMaterial({color: '#ffffff'}),
      // Mostly clear, so her eyes show; the coat still catches a highlight
      lens: new THREE.MeshPhysicalMaterial({
        color: '#dff0ff', transparent: true, opacity: 0.1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false,
      }),
      pearl: new THREE.MeshPhysicalMaterial({color: '#f2ebe0', roughness: 0.25, clearcoat: 0.8, sheen: 0.6, sheenColor: new THREE.Color('#ffd8e4')}),
      coral: new THREE.MeshPhysicalMaterial({color: '#a8452f', roughness: 0.35, clearcoat: 0.6}),
    };
  }, []);
}

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: THREE.BufferGeometry; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

export function LafcadioHighPolyRig({
  swordArmRef,
  jointsRef,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
}) {
  const g = useMemo(getLafcadioGeometry, []);
  const m = useLafcadioMaterials();
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };
  const lowerArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.lower} mat={m.wool} />
      <Part geo={arm.cuff} mat={m.velvet} />
      <Part geo={arm.lace} mat={m.lace} />
      <Part geo={arm.gold} mat={m.gold} />
    </>
  );

  return (
    <group>
      {/* Boots, planted at y = 0 */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.115, 0, side < 0 ? 0.085 : 0.02]}
          rotation={[0, side * 0.2, 0]}>
          <Part geo={g.foot} mat={m.boot} />
          <Part geo={g.sole} mat={m.sole} />
          <Part geo={g.ankle} mat={m.boot} position={[0, 0.092, 0]} />
        </group>
      ))}

      {/* The skirt stays with the legs so torso twist never shears it */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.skirt.wool} mat={m.wool} />
        <Part geo={g.skirt.lining} mat={m.velvet} />
        <Part geo={g.skirt.velvet} mat={m.velvet} />
        <Part geo={g.skirt.apron} mat={m.apron} />
        <Part geo={g.skirt.gold} mat={m.gold} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Part geo={g.torso.wool} mat={m.wool} />
        <Part geo={g.torso.blouse} mat={m.linen} />
        <Part geo={g.torso.lapels} mat={m.velvet} />
        <Part geo={g.torso.waist} mat={m.velvet} />
        <Part geo={g.torso.gold} mat={m.gold} />
        <Part geo={g.torso.collar} mat={m.linen} />
        <Part geo={g.torso.lace} mat={m.lace} />
        <mesh geometry={g.torso.coral} material={m.coral} />
        <mesh geometry={g.torso.ivory} material={m.pearl} />
        <Part geo={g.cloak.outer} mat={m.cloak} />
        <Part geo={g.cloak.lining} mat={m.satin} />
        <Part geo={g.cloak.hood} mat={m.cloak} />
        <Part geo={g.cloak.hoodLining} mat={m.satin} />
        <Part geo={g.cloak.gold} mat={m.gold} />

        {/* The joint stays put; the head inside it sits lower and 10% larger */}
        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <group position={[0, HEAD_DROP, 0]} scale={HEAD_SIZE}>
            <Part geo={g.head.skin} mat={m.skin} />
            <mesh geometry={g.head.lids} material={m.skin} receiveShadow />
            <mesh geometry={g.head.eyes} material={m.eye} />
            <mesh geometry={g.head.iris} material={m.iris} />
            <mesh geometry={g.head.pupil} material={m.pupil} />
            <mesh geometry={g.head.glint} material={m.glint} />
            <mesh geometry={g.head.brows} material={m.brow} />
            <mesh geometry={g.head.rims} material={m.rims} />
            <mesh geometry={g.head.temples} material={m.silver} />
            <mesh geometry={g.head.lenses} material={m.lens} renderOrder={3} />
            <mesh geometry={g.head.pearls} material={m.pearl} />
            <mesh geometry={g.head.studs} material={m.gold} />
            <Part geo={g.hair.hair} mat={m.hair} />
            <Part geo={g.hair.pin} mat={m.rims} />
            <mesh geometry={g.hair.pearl} material={m.pearl} />
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.275, 0.53, 0]} ref={joint('offShoulder')}>
          <Part geo={g.arm.upper} mat={m.wool} />
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            {lowerArm(g.arm)}
            <Part geo={g.open} mat={m.glove} position={[0, -0.235, 0]} scale={0.86} />
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.275, 0.53, 0.04]}>
          <Part geo={g.armR.upper} mat={m.wool} />
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            {lowerArm(g.armR)}
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <Part geo={g.fist} mat={m.glove} position={[0, 0.015, 0.012]} scale={0.9} />
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <Part geo={g.sword.silver} mat={m.silver} />
                <mesh geometry={g.sword.eyes} material={m.coral} />
                <Part geo={g.sword.grip} mat={m.ebony} />
                <Part geo={g.sword.edge} mat={m.steel} />
                {/* Blade trail anchors */}
                <object3D position={[0, 0.12, 0]} ref={joint('bladeBase')} />
                <object3D position={[0, 1.22, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
