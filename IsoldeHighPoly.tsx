/**
 * Duchess Isolde: a masked musketeer sculpted in code.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * costume can change freely without affecting combat timing.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {getBrocadeVelvetMaps} from './PbrMaterials';
import {buildRapier} from './PlayerViewmodel';
import {buildPlume, type KnightJointRefs} from './SirAldricHighPoly';
import {
  bump,
  capsule,
  loft,
  type LoftOptions,
  loftPoint,
  loftRim,
  merge,
  mirrorX,
  place,
  sdfMesh,
  seededRandom,
  smin,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';

export const ball = (r: number, at: Vec3, scale: Vec3 = [1, 1, 1]) =>
  place(new THREE.SphereGeometry(r, 20, 16), at, [0, 0, 0], scale);

/** Trim that follows a loft's surface from ring position v0 to v1 at angle a(v). */
export function seam(o: LoftOptions, a: (v: number) => number, v0: number, v1: number, r: number) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const v = v0 + ((v1 - v0) * i) / 24;
    pts.push(loftPoint(o, a(v), v));
  }
  return sweep(pts, () => r, {seg: 60, sides: 8});
}

// ---------------------------------------------------------------------------
// Legs and coat
// ---------------------------------------------------------------------------

export function buildLeg() {
  // Soft leather gathers at the ankle and behind the knee.
  const creases = (a: number, v: number) =>
    0.0036 * Math.sin(v * 46 + Math.sin(a * 2) * 1.8) * (bump(v - 0.13, 0.12) + 0.45 * bump(v - 0.85, 0.12));
  const shaft: LoftOptions = {
    rings: [
      [-0.05, 0.036, 0.042, 0.043], [0.01, 0.037, 0.042, 0.045], [0.08, 0.043, 0.045, 0.054],
      [0.18, 0.054, 0.052, 0.071], [0.26, 0.055, 0.054, 0.069], [0.34, 0.055, 0.058, 0.06], [0.4, 0.062, 0.066, 0.063],
    ],
    nu: 64, nv: 70, uv: 5, disp: creases,
    shade: (a, v) => 0.82 + 55 * creases(a, v),
  };
  // Bucket top, folded down just below the knee.
  const bucket: LoftOptions = {
    rings: [[0.3, 0.09, 0.094, 0.094], [0.345, 0.087, 0.091, 0.089], [0.395, 0.08, 0.084, 0.08], [0.412, 0.07, 0.074, 0.07]],
    nu: 84, nv: 16, thick: 0.004, uv: 5,
    disp: (a, v) => (1 - v) * 0.005 * Math.sin(a * 4 + 0.6),
    lift: (a, v) => (1 - v) * (0.016 * Math.cos(a) - 0.008 * Math.sin(a * 4)),
    shade: (_a, v) => 0.72 + 0.28 * smoothstep(1, 0.6, v),
  };
  const breeches = loft({
    rings: [[0.37, 0.058, 0.062, 0.06], [0.45, 0.071, 0.076, 0.073], [0.56, 0.081, 0.088, 0.088], [0.68, 0.088, 0.094, 0.096], [0.76, 0.082, 0.088, 0.09]],
    nu: 56, nv: 40, uv: 4,
    disp: (a, v) => 0.0024 * Math.sin(v * 24 + Math.sin(a * 2) * 2),
    shade: (a, v) => 0.8 + 0.2 * Math.sin(v * 24 + Math.sin(a * 2) * 2) - 0.25 * smoothstep(0.7, 1, v),
  });
  // Foot is built heel to toe and laid flat.
  const shoe: LoftOptions = {
    rings: [
      [-0.178, 0, 0, 0], [-0.172, 0.018, 0.01, 0.017], [-0.145, 0.032, 0.02, 0.02], [-0.095, 0.04, 0.032, 0.02],
      [-0.045, 0.037, 0.052, 0.018], [0, 0.036, 0.075, 0.018], [0.036, 0.034, 0.078, 0.02], [0.054, 0.024, 0.062, 0.02], [0.06, 0, 0.03, 0.015],
    ],
    nu: 44, nv: 60, pow: 2.2, uv: 5,
    disp: (a, v) => (Math.abs(a) < 1.6 ? 0.002 * Math.sin(v * 60) * bump(v - 0.5, 0.12) : 0),
  };
  const soleShape = shoe.rings.map(([y, x]) => [y, x > 0 ? x + 0.003 : 0, x > 0 ? 0.005 : 0, x > 0 ? 0.005 : 0]);
  const boot = merge(loft(shaft), loft(bucket));
  return {
    boot,
    foot: place(loft(shoe), [0, 0.034, 0], [-Math.PI / 2, 0, 0]),
    sole: merge(
      place(loft({rings: soleShape, nu: 32, nv: 30, pow: 3}), [0, 0.012, 0], [-Math.PI / 2, 0, 0]),
      loft({rings: [[0, 0.026, 0.022, 0.03], [0.014, 0.027, 0.023, 0.032], [0.034, 0.033, 0.03, 0.038]], nu: 36, nv: 8}).translate(0, 0, -0.026),
    ),
    gold: merge(
      loftRim(bucket, 0, 0.0026),
      // Spur strap buckle over the instep
      place(sweep([[-0.012, 0.012, 0], [0.012, 0.012, 0], [0.012, -0.012, 0], [-0.012, -0.012, 0]], () => 0.0022, {closed: true, seg: 28, sides: 8}), [0, -0.008, 0.05], [-0.5, 0, 0]),
    ),
    strap: loft({rings: [[-0.02, 0.0415, 0.048, 0.049], [0.002, 0.0415, 0.047, 0.05]], nu: 48, nv: 3, thick: 0.0025, uv: 6}),
    breeches,
  };
}

/** Riding-coat skirts, open at the front so the legs stay visible. */
function buildCoat() {
  const pleat = (a: number, v: number) =>
    (1 - v) * (0.017 * Math.sin(a * 11) + 0.006 * Math.sin(a * 23 + 1)) * smoothstep(0.35, 0.8, Math.abs(a));
  const skirt = (side: 1 | -1): LoftOptions => ({
    rings: [
      [-0.47, 0.29, 0.25, 0.3], [-0.34, 0.262, 0.222, 0.265], [-0.2, 0.222, 0.182, 0.215],
      [-0.08, 0.182, 0.142, 0.158], [0.02, 0.15, 0.112, 0.112], [0.075, 0.14, 0.102, 0.1],
    ],
    arc: side > 0 ? [0.3, Math.PI + 0.02] : [-Math.PI - 0.02, -0.3],
    nu: 150, nv: 44, uv: 4,
    disp: pleat,
    lift: (a, v) => (1 - v) ** 2 * (0.05 * (1 - smoothstep(0.3, 1.2, Math.abs(a))) - 0.01 * Math.sin(a * 11)),
    shade: (a, v) => (0.8 + 0.2 * Math.sin(a * 11)) * (0.68 + 0.32 * smoothstep(1, 0.75, v)),
  });
  const outer: THREE.BufferGeometry[] = [];
  const inner: THREE.BufferGeometry[] = [];
  const gold: THREE.BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const o = skirt(side);
    outer.push(loft(o));
    const front = side * 0.3;
    inner.push(loft({...o, disp: (a, v) => pleat(a, v) - 0.004, shade: () => 0.6}));
    gold.push(
      loftRim({...o, nu: 300}, 0, 0.0036),
      seam(o, () => front, 0, 1, 0.0034),
      seam({...o, disp: (a, v) => pleat(a, v) + 0.001}, () => front + side * 0.075, 0.04, 1, 0.0015),
    );
    // Turn-back buttons down the front edge
    for (let i = 0; i < 5; i++) {
      const at = loftPoint(o, front + side * 0.16, 0.3 + i * 0.13);
      gold.push(ball(0.0068, [at.x, at.y, at.z], [1, 1, 0.7]));
    }
  }
  return {outer: merge(...outer), inner: merge(...inner), gold: merge(...gold)};
}

// ---------------------------------------------------------------------------
// Torso
// ---------------------------------------------------------------------------

const BODICE: number[][] = [
  [0.0, 0.158, 0.116, 0.114], [0.08, 0.137, 0.1, 0.097], [0.16, 0.131, 0.099, 0.094], [0.26, 0.147, 0.116, 0.102],
  [0.36, 0.17, 0.137, 0.116], [0.46, 0.186, 0.133, 0.124], [0.54, 0.182, 0.112, 0.118], [0.6, 0.128, 0.086, 0.096], [0.655, 0.068, 0.064, 0.068],
];

function buildTorso() {
  const doublet: LoftOptions = {
    rings: BODICE, nu: 130, nv: 70, uv: 4,
    disp: (a, v) =>
      0.02 * bump(Math.abs(a) - 0.52, 0.3) * bump(v - 0.55, 0.13) - 0.006 * bump(a, 0.12) * bump(v - 0.56, 0.16) +
      0.0012 * Math.sin(v * 60 + Math.sin(a * 3)) * bump(v - 0.22, 0.12),
    shade: (a, v) => (0.72 + 0.28 * smoothstep(0, 0.25, v)) * (1 - 0.35 * smoothstep(0.88, 1, v)) * (1 - 0.3 * bump(Math.abs(a) - Math.PI / 2, 0.35)),
  };
  const gold: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    gold.push(
      // Button placket, princess seams and back seams
      seam(doublet, () => side * 0.085, 0.05, 0.93, 0.0017),
      seam(doublet, (v) => side * (0.62 + 0.25 * Math.abs(v - 0.3)), 0.05, 0.86, 0.0024),
      seam(doublet, (v) => side * (2.5 - 0.3 * v), 0.05, 0.86, 0.002),
    );
    // Braided frogging across the chest
    for (let i = 0; i < 6; i++) {
      const v = 0.3 + i * 0.095;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        pts.push(loftPoint({...doublet, disp: (a, w) => doublet.disp!(a, w) + 0.0015}, side * (0.03 + u * 0.4), v + 0.022 * u + 0.008 * Math.sin(u * Math.PI)));
      }
      gold.push(sweep(pts, () => 0.0026, {seg: 26, sides: 7}), ball(0.0052, pts[8].toArray() as Vec3));
    }
  }
  for (let i = 0; i < 9; i++) {
    const at = loftPoint(doublet, 0, 0.14 + i * 0.09);
    gold.push(ball(0.0064, [at.x, at.y, at.z + 0.001], [1, 1, 0.7]));
  }
  // Scalloped tabs below the waist
  const tabs: LoftOptions = {
    rings: [[-0.045, 0.188, 0.15, 0.15], [0.01, 0.163, 0.124, 0.122], [0.066, 0.143, 0.106, 0.103]],
    nu: 220, nv: 12, thick: 0.003, uv: 4,
    lift: (a, v) => (1 - v) ** 2 * 0.024 * (1 - Math.abs(Math.sin(a * 7)) ** 0.6),
    shade: (a, v) => (0.62 + 0.38 * Math.abs(Math.sin(a * 7)) ** 0.5) * (0.75 + 0.25 * (1 - v)),
  };
  gold.push(loftRim({...tabs, nu: 440}, 0, 0.0023));

  const belt = loft({rings: [[0.054, 0.151, 0.114, 0.111], [0.092, 0.146, 0.11, 0.106]], nu: 80, nv: 4, thick: 0.004, uv: 6});
  gold.push(
    sweep([[-0.024, 0.1, 0.117], [0.024, 0.1, 0.117], [0.024, 0.047, 0.12], [-0.024, 0.047, 0.12]], () => 0.0038, {closed: true, seg: 40, sides: 8}),
    sweep([[-0.022, 0.073, 0.12], [0.027, 0.073, 0.121]], () => 0.0026, {seg: 4, sides: 8}),
  );

  // Silk sash from the right shoulder to the left hip
  const strip = (from: number, to: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(loftPoint({...doublet, disp: (a, v) => doublet.disp!(a, v) + 0.006}, from + (to - from) * u, 0.86 - 0.73 * u));
    }
    return pts;
  };
  const sash = merge(
    ...[-0.011, 0, 0.011].map((dy, i) =>
      merge(...[strip(-0.95, 1.35), strip(-Math.PI + 0.75, -Math.PI - 1.5)].map((pts) =>
        sweep(pts.map((p) => p.clone().add(new THREE.Vector3(dy * 0.6, dy * 1.3, 0.001 * i))), (t) => 0.0105 + 0.0012 * Math.sin(t * 30 + i), {seg: 60, sides: 10, uv: 6}))),
    ),
  );

  // Falling lace collar over a stand
  const collar: LoftOptions = {
    rings: [[0.565, 0.168, 0.13, 0.135], [0.6, 0.142, 0.112, 0.118], [0.632, 0.098, 0.084, 0.09], [0.662, 0.066, 0.064, 0.068], [0.69, 0.06, 0.058, 0.063]],
    arc: [0.14, Math.PI * 2 - 0.14],
    nu: 260, nv: 26, uv: 9,
    disp: (a, v) => (1 - v) * 0.003 * Math.sin(a * 13),
    lift: (a, v) => (1 - v) ** 3 * 0.013 * (1 - Math.abs(Math.sin(a * 13)) ** 0.7) - (1 - v) * 0.018 * bump(Math.min(a, Math.PI * 2 - a) - 0.14, 0.5),
    shade: (_a, v) => 1 - 0.35 * smoothstep(0.55, 1, v),
  };
  const jewel = loftPoint(doublet, 0, 0.955);
  gold.push(place(new THREE.TorusGeometry(0.013, 0.0028, 10, 28), [0, jewel.y - 0.004, jewel.z + 0.014]));
  return {
    doublet: loft(doublet), tabs: loft(tabs), gold: merge(...gold), belt, sash,
    lace: loft(collar),
    jewel: place(new THREE.IcosahedronGeometry(0.011, 1), [0, jewel.y - 0.004, jewel.z + 0.014], [0, 0, 0], [1, 1, 0.6]),
  };
}

/** Half cloak hung from the shoulders. */
function buildCloak() {
  const fold = (a: number, v: number) =>
    (1 - v) ** 0.7 * (0.024 * Math.sin((a - Math.PI) * 8 + 0.5) + 0.008 * Math.sin((a - Math.PI) * 19 + 2));
  const o: LoftOptions = {
    rings: [
      [-0.62, 0.335, 0.16, 0.3, -0.06], [-0.4, 0.3, 0.14, 0.27, -0.05], [-0.1, 0.255, 0.12, 0.215, -0.035],
      [0.2, 0.225, 0.11, 0.17, -0.018], [0.42, 0.212, 0.11, 0.142, -0.008], [0.54, 0.188, 0.105, 0.126, -0.002], [0.6, 0.134, 0.088, 0.103, 0], [0.632, 0.098, 0.074, 0.085, 0],
    ],
    arc: [Math.PI - 1.42, Math.PI + 1.42], nu: 170, nv: 80, uv: 3,
    disp: fold,
    lift: (a, v) => (1 - v) ** 3 * 0.03 * Math.cos((a - Math.PI) * 3),
    shade: (a, v) => 0.8 + 0.24 * Math.sin((a - Math.PI) * 8 + 0.5) * (1 - v) ** 0.5,
  };
  return {
    outer: loft(o),
    lining: loft({...o, disp: (a, v) => fold(a, v) - 0.004, shade: (a, v) => 0.62 + 0.15 * Math.sin((a - Math.PI) * 8 + 0.5) * (1 - v)}),
    gold: merge(
      loftRim({...o, nu: 340}, 0, 0.0036),
      seam(o, () => o.arc![0], 0, 1, 0.003),
      seam(o, () => o.arc![1], 0, 1, 0.003),
      ...[1, -1].map((s) => ball(0.0135, [s * 0.112, 0.605, 0.05], [1, 1, 0.7])),
    ),
  };
}

// ---------------------------------------------------------------------------
// Arms (built for the +X side)
// ---------------------------------------------------------------------------

function buildArm() {
  const paned = 9;
  const puffRings = [[-0.155, 0.046, 0.05, 0.048], [-0.135, 0.068, 0.072, 0.07], [-0.08, 0.087, 0.094, 0.091], [-0.02, 0.087, 0.094, 0.092], [0.028, 0.066, 0.075, 0.073], [0.056, 0.028, 0.034, 0.033], [0.06, 0, 0, 0]];
  const pane = (a: number) => smoothstep(0.24, 0.42, Math.abs(Math.sin((a * paned) / 2)));
  // Velvet strips stand proud of the silk that shows between them.
  const velvetPuff = loft({
    rings: puffRings, nu: 162, nv: 34, uv: 4,
    disp: (a, v) => (pane(a) - 0.72) * 0.011 * smoothstep(0, 0.15, v) * (1 - smoothstep(0.8, 0.95, v)),
    shade: (a) => 0.5 + 0.5 * pane(a),
  });
  const silkPuff = loft({
    rings: puffRings, nu: 162, nv: 34, uv: 5,
    disp: (a, v) => -0.0015 + 0.002 * Math.sin(v * 30 + a * 3) * (1 - pane(a)),
    shade: (a) => 0.65 + 0.35 * (1 - pane(a)),
  });
  const crease = (a: number, v: number) => 0.0026 * Math.sin(v * 34 + Math.sin(a * 2 + v * 4) * 1.7);
  const upper = loft({
    rings: [[-0.3, 0.043, 0.046, 0.046], [-0.22, 0.045, 0.048, 0.048], [-0.13, 0.049, 0.053, 0.052]],
    nu: 48, nv: 40, uv: 4, disp: crease, shade: (a, v) => 0.85 + 55 * crease(a, v),
  });
  const lower = loft({
    rings: [[-0.17, 0.034, 0.036, 0.036], [-0.1, 0.041, 0.043, 0.043], [-0.02, 0.045, 0.048, 0.049], [0.03, 0.04, 0.043, 0.044], [0.05, 0.02, 0.022, 0.022]],
    nu: 48, nv: 44, uv: 4, disp: crease, shade: (a, v) => 0.85 + 55 * crease(a, v),
  });
  const band = (y: number, r: number) => sweep(Array.from({length: 24}, (_, i): Vec3 => {
    const a = (i / 24) * Math.PI * 2;
    return [Math.sin(a) * r, y, Math.cos(a) * r * 1.06];
  }), () => 0.0036, {closed: true, seg: 60, sides: 8});
  const cuff: LoftOptions = {
    rings: [[-0.226, 0.03, 0.032, 0.032], [-0.195, 0.034, 0.036, 0.036], [-0.15, 0.052, 0.055, 0.055], [-0.105, 0.067, 0.071, 0.071]],
    nu: 80, nv: 20, thick: 0.003, uv: 7,
    disp: (a, v) => 0.002 * Math.sin(a * 5) * v,
    lift: (a, v) => v * v * 0.022 * Math.sin(a),
    shade: (_a, v) => 0.78 + 0.22 * v,
  };
  const lace: LoftOptions = {
    rings: [[-0.118, 0.05, 0.053, 0.053], [-0.095, 0.066, 0.07, 0.07], [-0.066, 0.083, 0.087, 0.087]],
    nu: 160, nv: 14, uv: 9,
    disp: (a, v) => v * 0.0055 * Math.sin(a * 11),
    lift: (a, v) => v * v * 0.01 * Math.abs(Math.sin(a * 11)) + v * v * 0.02 * Math.sin(a),
  };
  return {
    velvet: velvetPuff, silk: silkPuff, sleeve: upper,
    band: merge(band(-0.147, 0.053), band(0.043, 0.055)),
    lower, cuff: loft(cuff), cuffGold: merge(loftRim(cuff, 1, 0.0022), seam(cuff, () => Math.PI / 2, 0.3, 1, 0.0014)),
    lace: loft(lace),
  };
}

// ---------------------------------------------------------------------------
// Head
// ---------------------------------------------------------------------------

export const ellipsoid = (x: number, y: number, z: number, c: Vec3, r: Vec3) => {
  const k = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]);
  return (k - 1) * Math.min(r[0], r[1], r[2]);
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const EYE: Vec3 = [0.031, 0.012, 0.0715];

/** Distance to the bare head. The face looks along +Z. */
function headField(sx: number, y: number, z: number) {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.045, -0.012], [0.075, 0.087, 0.094]);
  d = smin(d, ellipsoid(x, y, z, [0, -0.012, 0.022], [0.06, 0.086, 0.066]), 0.03);
  d = smin(d, capsule(x, y, z, [0.047, -0.045, 0.0], [0.008, -0.089, 0.06], 0.017, 0.0145), 0.03);
  d = smin(d, capsule(x, y, z, [0.034, -0.01, 0.066], [0.052, 0.0, 0.04], 0.018, 0.017), 0.022);
  d = smin(d, capsule(x, y, z, [0.01, 0.031, 0.082], [0.046, 0.034, 0.062], 0.0085, 0.0075), 0.018);
  d = smax(d, -(Math.hypot(x - EYE[0], (y - EYE[1]) * 1.35, z - 0.093) - 0.0155), 0.012);
  d = smin(d, capsule(x, y, z, [0, 0.027, 0.083], [0, -0.019, 0.104], 0.0062, 0.0078), 0.012);
  d = smin(d, Math.hypot(x - 0.0085, y + 0.0215, z - 0.0955) - 0.0066, 0.007);
  // Mouth: the two lips meet in a shallow crease
  d = smin(d, capsule(x, y, z, [0.002, -0.0475, 0.0885], [0.0195, -0.0528, 0.0775], 0.0044, 0.0018), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.0585, 0.0865], [0.0155, -0.0552, 0.0785], 0.0054, 0.0022), 0.008);
  d = smax(d, -capsule(x, y, z, [0, -0.0528, 0.0965], [0.022, -0.0535, 0.0815], 0.0016, 0.0009), 0.003);
  d = smin(d, Math.hypot(x, y + 0.089, z - 0.068) - 0.0145, 0.018);
  d = smin(d, capsule(x, y, z, [0, -0.06, -0.018], [0, -0.21, -0.026], 0.041, 0.047), 0.026);
  return d;
}

/** Domino mask outline in the face plane: negative inside. */
function maskField(sx: number, y: number) {
  const x = Math.abs(sx);
  const wing = 0.3 * Math.max(0, x - 0.035);
  const outer = Math.max(Math.abs(y - 0.0155 - wing) - (0.0265 - 0.12 * x), x - 0.084);
  const nose = Math.max(-0.013 - y, y - 0.02, x - 0.012);
  const hole = 0.0112 - Math.hypot((x - EYE[0]) * 0.72, (y - EYE[1] + 0.0005 - 0.2 * (x - EYE[0])) * 1.75);
  return Math.max(smin(outer, nose, 0.012), hole);
}

function buildHead() {
  const skin = sdfMesh(headField, [-0.1, -0.215, -0.13], [0.1, 0.14, 0.125], 0.0032, 4);
  const p = skin.getAttribute('position');
  const c = skin.getAttribute('color');
  // Painted make-up: blush, lips and soft shading under the jaw.
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)];
    const lip = z > 0.06 ? smoothstep(1.15, 0.8, Math.hypot(x / 0.024, (y + 0.0533) / (0.0112 - 0.17 * x))) : 0;
    const blush = 0.45 * Math.exp(-(((x - 0.045) / 0.02) ** 2) - ((y + 0.016) / 0.018) ** 2) * (z > 0 ? 1 : 0);
    const under = 0.55 + 0.45 * smoothstep(-0.125, -0.085, y);
    const mix = (base: number, blushTo: number, lipTo: number) =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(base, blushTo, blush), lipTo, lip) * under;
    c.setXYZ(i, mix(1, 0.95, 0.52), mix(1, 0.62, 0.07), mix(1, 0.6, 0.11));
  }
  const shell = (height: number, region: (x: number, y: number) => number) =>
    sdfMesh(
      (x, y, z) => {
        const d = headField(x, y, z);
        return Math.max(d - height, -(d + 0.003), region(x, y), 0.004 - z);
      },
      [-0.1, -0.035, -0.004], [0.1, 0.075, 0.125], 0.0021, 6,
    );
  return {
    skin,
    mask: shell(0.0032, maskField),
    maskGold: shell(0.0046, (x, y) => Math.abs(maskField(x, y) + 0.0012) - 0.0014),
    eyes: merge(...[1, -1].map((s) => ball(0.0132, [s * EYE[0], EYE[1], EYE[2]]))),
    iris: merge(...[1, -1].map((s) => ball(0.0068, [s * EYE[0], EYE[1] + 0.0005, EYE[2] + 0.0112], [1, 1, 0.42]))),
    pupil: merge(...[1, -1].map((s) => ball(0.003, [s * EYE[0], EYE[1] + 0.0005, EYE[2] + 0.0132], [1, 1, 0.42]))),
    // Upper lids with a dark lash line
    lids: merge(...[1, -1].map((s) =>
      place(new THREE.SphereGeometry(0.0153, 28, 14, 0, Math.PI * 2, 0, 1.08), [s * EYE[0], EYE[1], EYE[2]], [0.36, 0, s * -0.12]))),
    lashes: merge(...[1, -1].map((s) =>
      place(new THREE.TorusGeometry(0.0137, 0.0011, 8, 40), [s * EYE[0], EYE[1], EYE[2]], [Math.PI / 2 + 0.36, 0, 0]).translate(0, 0.0068, 0.0026))),
    drops: merge(...[1, -1].map((s) => ball(0.0065, [s * 0.073, -0.052, 0.006], [1, 1.5, 1]))),
  };
}

function buildHair() {
  const rng = seededRandom(212);
  const strands: THREE.BufferGeometry[] = [
    // Close cap under the hat, set back from the face
    sdfMesh(
      (x, y, z) => {
        const d = headField(x, y, z);
        const line = z - 0.052 + 0.9 * Math.max(0, 0.045 - y);
        return Math.max(d - 0.013 - 0.0016 * Math.sin(Math.atan2(x, z + 0.03) * 46), -(d + 0.004), line, -0.1 - y);
      },
      [-0.11, -0.11, -0.13], [0.11, 0.155, 0.075], 0.0042, 6,
    ),
  ];
  // Long ringlets falling to the shoulders and down the back
  const count = 34;
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const a = 1.3 + u * (Math.PI * 2 - 2.6);
    const layer = i % 2;
    const r = 0.079 + layer * 0.013;
    const long = (0.23 + 0.09 * rng()) * (0.85 + 0.35 * Math.sin(u * Math.PI));
    const phase = rng() * 6;
    const turns = 2.6 + rng() * 1.2;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 26; k++) {
      const t = k / 26;
      const curl = 0.012 * smoothstep(0.12, 0.6, t);
      const out = 0.062 + (r - 0.062) * smoothstep(0, 0.2, t) + 0.028 * Math.sin(t * 2.2) + layer * 0.006 * t;
      const w = phase + t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(
        Math.sin(a) * out + Math.cos(w) * curl,
        0.075 - t * (long + 0.02),
        Math.cos(a) * out * 1.12 - 0.016 + Math.sin(w) * curl,
      ));
    }
    strands.push(sweep(pts, (t) => 0.0128 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)) ** 0.7 * (1 - 0.35 * t) + 0.0006, {seg: 72, sides: 9, uv: 14}));
  }
  return merge(...strands);
}

function buildHat() {
  const brim: LoftOptions = {
    rings: [[-0.003, 0.222, 0.21, 0.225], [-0.002, 0.19, 0.18, 0.192], [0, 0.14, 0.138, 0.146], [0.004, 0.092, 0.106, 0.112]],
    nu: 150, nv: 26, thick: 0.004, uv: 4,
    // Dips over the face and turns up on the feathered side
    lift: (a, v) => {
      const e = (1 - v) ** 1.6;
      return e * (0.115 * bump(Math.atan2(Math.sin(a + 1.45), Math.cos(a + 1.45)), 0.75) - 0.02 * Math.cos(a) + 0.007 * Math.sin(a * 3 + 1) + 0.03 * bump(a - 1.5, 0.7));
    },
    disp: (a, v) => -0.06 * (1 - v) ** 2 * bump(Math.atan2(Math.sin(a + 1.45), Math.cos(a + 1.45)), 0.75),
    shade: (_a, v) => 1 - 0.3 * smoothstep(0.7, 1, v),
  };
  const crown = loft({
    rings: [[0, 0.093, 0.107, 0.113], [0.04, 0.09, 0.104, 0.11], [0.085, 0.083, 0.095, 0.1], [0.11, 0.07, 0.08, 0.085], [0.12, 0.04, 0.045, 0.048], [0.114, 0, 0, 0]],
    nu: 80, nv: 40, uv: 4,
    disp: (a, v) => 0.002 * Math.sin(a * 5 + v * 9),
    shade: (_a, v) => 0.75 + 0.25 * smoothstep(0, 0.4, v),
  });
  const bandLoft: LoftOptions = {rings: [[0.006, 0.0955, 0.1095, 0.1155], [0.034, 0.0935, 0.1075, 0.1135]], nu: 80, nv: 4, thick: 0.002, uv: 6};
  return {
    felt: merge(loft(brim), crown),
    band: loft(bandLoft),
    gold: merge(loftRim({...brim, nu: 300}, 0, 0.0032), loftRim(bandLoft, 0, 0.0018), loftRim(bandLoft, 1, 0.0018),
      place(new THREE.TorusGeometry(0.017, 0.0035, 10, 28), [-0.085, 0.024, 0.055], [0, -1, 0])),
    gem: ball(0.0125, [-0.086, 0.024, 0.0555], [0.6, 1, 0.9]),
  };
}

// ---------------------------------------------------------------------------

function mirrorAll<T extends Record<string, THREE.BufferGeometry>>(set: T): T {
  return Object.fromEntries(Object.entries(set).map(([k, g]) => [k, mirrorX(g)])) as T;
}

function buildAll() {
  const arm = buildArm();
  const leg = buildLeg();
  return {
    leg, coat: buildCoat(), torso: buildTorso(), cloak: buildCloak(),
    arm, armR: mirrorAll(arm),
    head: buildHead(), hair: buildHair(), hat: buildHat(),
    plume: buildPlume([0.72, 0.66, 0.56], 58), plumeRed: buildPlume([0.42, 0.012, 0.035], 91),
    fist: buildGauntletFist().glove.applyMatrix4(FIST_TO_HANGING_ARM),
    open: buildGauntletOpen().glove,
    sword: buildRapier(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function getIsoldeGeometry() {
  cached ??= buildAll();
  return cached;
}

/** Repeating needle-lace pattern; dark areas are cut away. */
export function laceTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineWidth = 7;
  for (let i = -size; i < size * 2; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  for (const [cx, cy] of [[64, 64], [192, 192]]) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26, 23, 12, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

/** Fine lengthwise streaks for hair. */
export function hairTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const rng = seededRandom(9);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    const tone = Math.floor(40 + rng() * 200);
    ctx.fillStyle = `rgba(${tone},${tone},${tone},0.35)`;
    ctx.fillRect(rng() * 256, 0, 1 + rng() * 1.6, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function useIsoldeMaterials() {
  return useMemo(() => {
    const brocade = getBrocadeVelvetMaps();
    const velvet = (color: string, sheen: string, side: any = THREE.FrontSide) =>
      new THREE.MeshPhysicalMaterial({
        color, map: brocade.map, bumpMap: brocade.bumpMap, bumpScale: 0.8, roughness: 0.85,
        sheen: 1, sheenRoughness: 0.42, sheenColor: new THREE.Color(sheen), vertexColors: true, side,
      });
    const lace = laceTexture();
    const streaks = hairTexture();
    return {
      velvet: velvet('#3d2168', '#7a58b8', THREE.DoubleSide),
      crimson: new THREE.MeshPhysicalMaterial({
        color: '#8f1228', roughness: 0.42, sheen: 0.8, sheenRoughness: 0.35,
        sheenColor: new THREE.Color('#b83a52'), vertexColors: true, side: THREE.DoubleSide,
      }),
      breeches: velvet('#2a2030', '#5c4a70'),
      felt: new THREE.MeshPhysicalMaterial({
        color: '#24163a', roughness: 0.95, sheen: 0.8, sheenRoughness: 0.6,
        sheenColor: new THREE.Color('#6a5096'), vertexColors: true, side: THREE.DoubleSide,
      }),
      gold: forged('#d2a044', 0.26),
      // Slight glow keeps the blade readable against the dark street
      steel: forged('#eef3fa', 0.3, {emissive: '#2c3644'}),
      boot: scanned('leather', {color: '#5a4238', roughness: 0.85, side: THREE.DoubleSide}),
      glove: scanned('leather', {color: '#8a6a52', roughness: 0.95, side: THREE.DoubleSide}),
      sole: new THREE.MeshStandardMaterial({color: '#17100c', roughness: 0.8, vertexColors: true}),
      lace: new THREE.MeshStandardMaterial({
        color: '#f3ead8', roughness: 0.85, vertexColors: true, side: THREE.DoubleSide,
        alphaMap: lace, alphaTest: 0.4,
      }),
      skin: new THREE.MeshPhysicalMaterial({
        color: '#e2b496', roughness: 0.52, sheen: 0.35, sheenRoughness: 0.5,
        sheenColor: new THREE.Color('#ff9c80'), vertexColors: true,
      }),
      lid: new THREE.MeshStandardMaterial({color: '#8d5c56', roughness: 0.6, side: THREE.DoubleSide}),
      mask: new THREE.MeshPhysicalMaterial({color: '#120c18', roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.35}),
      hair: new THREE.MeshPhysicalMaterial({
        color: '#4a2015', map: streaks, bumpMap: streaks, bumpScale: 1.2, roughness: 0.42,
        sheen: 0.5, sheenColor: new THREE.Color('#b5613a'), vertexColors: true,
      }),
      eye: new THREE.MeshPhysicalMaterial({color: '#e9e4dc', roughness: 0.2, clearcoat: 1}),
      iris: new THREE.MeshPhysicalMaterial({color: '#3f7a5c', roughness: 0.15, clearcoat: 1}),
      pupil: new THREE.MeshPhysicalMaterial({color: '#050505', roughness: 0.1, clearcoat: 1}),
      gem: new THREE.MeshPhysicalMaterial({color: '#8a0a24', roughness: 0.08, clearcoat: 1, emissive: '#3a0008'}),
      plume: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide}),
    };
  }, []);
}

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: THREE.BufferGeometry; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

export function IsoldeHighPolyRig({
  swordArmRef,
  jointsRef,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
}) {
  const g = useMemo(getIsoldeGeometry, []);
  const m = useIsoldeMaterials();
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };

  const upperArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.velvet} mat={m.velvet} />
      <Part geo={arm.silk} mat={m.crimson} />
      <Part geo={arm.sleeve} mat={m.velvet} />
      <Part geo={arm.band} mat={m.gold} />
    </>
  );
  const lowerArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.lower} mat={m.velvet} />
      <Part geo={arm.cuff} mat={m.glove} />
      <Part geo={arm.cuffGold} mat={m.gold} />
      <Part geo={arm.lace} mat={m.lace} />
    </>
  );

  return (
    <group>
      {/* Legs, planted at y = 0 */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.115, 0, side < 0 ? 0.045 : -0.05]}
          rotation={[0, side * 0.2, 0]}>
          <Part geo={g.leg.foot} mat={m.boot} />
          <Part geo={g.leg.sole} mat={m.sole} />
          <group position={[0, 0.092, 0]} rotation={[side < 0 ? -0.045 : 0.05, 0, side * 0.035]} scale={[side, 1, 1]}>
            <Part geo={g.leg.boot} mat={m.boot} />
            <Part geo={g.leg.strap} mat={m.boot} />
            <Part geo={g.leg.gold} mat={m.gold} />
            <Part geo={g.leg.breeches} mat={m.breeches} />
          </group>
        </group>
      ))}

      {/* Coat skirts stay with the legs so torso twist never shears them */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.coat.outer} mat={m.velvet} />
        <Part geo={g.coat.inner} mat={m.crimson} />
        <Part geo={g.coat.gold} mat={m.gold} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Part geo={g.torso.doublet} mat={m.velvet} />
        <Part geo={g.torso.tabs} mat={m.velvet} />
        <Part geo={g.torso.gold} mat={m.gold} />
        <Part geo={g.torso.belt} mat={m.boot} />
        <Part geo={g.torso.sash} mat={m.crimson} />
        <Part geo={g.torso.lace} mat={m.lace} />
        <Part geo={g.torso.jewel} mat={m.gem} />
        <Part geo={g.cloak.outer} mat={m.crimson} />
        <Part geo={g.cloak.lining} mat={m.velvet} />
        <Part geo={g.cloak.gold} mat={m.gold} />

        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <Part geo={g.head.skin} mat={m.skin} />
          <Part geo={g.head.mask} mat={m.mask} />
          <Part geo={g.head.maskGold} mat={m.gold} />
          <mesh geometry={g.head.eyes} material={m.eye} />
          <mesh geometry={g.head.iris} material={m.iris} />
          <mesh geometry={g.head.pupil} material={m.pupil} />
          <mesh geometry={g.head.lids} material={m.lid} />
          <mesh geometry={g.head.lashes} material={m.pupil} />
          <mesh geometry={g.head.drops} material={m.gem} />
          <Part geo={g.hair} mat={m.hair} />
          <group position={[0, 0.068, -0.008]} rotation={[-0.07, 0, 0.1]}>
            <Part geo={g.hat.felt} mat={m.felt} />
            <Part geo={g.hat.band} mat={m.crimson} />
            <Part geo={g.hat.gold} mat={m.gold} />
            <mesh geometry={g.hat.gem} material={m.gem} />
            <group position={[-0.092, 0.03, 0.03]} ref={joint('plume')}>
              <group rotation={[0.1, 0.35, 0.3]}>
                <Part geo={g.plume} mat={m.plume} scale={[1, 1, 1.05]} />
                <Part geo={g.plumeRed} mat={m.plume} position={[-0.012, -0.012, 0.004]} rotation={[0.05, 0.3, 0.2]} scale={0.8} />
              </group>
            </group>
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.275, 0.53, 0]} ref={joint('offShoulder')}>
          {upperArm(g.arm)}
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            {lowerArm(g.arm)}
            <Part geo={g.open} mat={m.glove} position={[0, -0.235, 0]} scale={0.88} />
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.275, 0.53, 0.04]}>
          {upperArm(g.armR)}
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            {lowerArm(g.armR)}
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <Part geo={g.fist} mat={m.glove} position={[0, 0.015, 0.012]} scale={0.92} />
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                {/* Turned so the knuckle bow covers the fingers */}
                <group rotation={[0, Math.PI, 0]}>
                  <Part geo={g.sword.steel} mat={m.gold} />
                  <Part geo={g.sword.brass} mat={m.gold} />
                  <Part geo={g.sword.grip} mat={m.boot} />
                  <Part geo={g.sword.edge} mat={m.steel} position={[0, 0.09, 0]} scale={[1, 1.03, 1]} />
                </group>
                {/* Blade trail anchors */}
                <object3D position={[0, 0.14, 0]} ref={joint('bladeBase')} />
                <object3D position={[0, 1.23, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
