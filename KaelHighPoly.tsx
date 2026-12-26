/**
 * Warden Kael: a northern grandmaster in wolf pelt, lamellar and mail,
 * sculpted in code.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * costume can change freely without affecting combat timing.
 */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {ball, buildLeg, ellipsoid, hairTexture, smax} from './IsoldeHighPoly';
import {getChainmailMaps} from './PbrMaterials';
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

/** The same loft, pushed outward by `up`. */
export const raise = (o: LoftOptions, up: number): LoftOptions => ({...o, disp: (a, v) => (o.disp?.(a, v) ?? 0) + up});

/** Ring position where a loft reaches height y. */
export function atHeight(o: LoftOptions, y: number) {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (loftPoint(o, 0, mid).y < y) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Grid mesh from a surface function; s runs left to right and t top to bottom. */
export function patch(f: (s: number, t: number) => THREE.Vector3, ns: number, nt: number, uv: [number, number], shade: (s: number, t: number) => number = () => 1) {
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

// ---------------------------------------------------------------------------
// Fur
// ---------------------------------------------------------------------------

interface Fur {
  /** Rows of tufts from top to bottom, and tufts in each row. */
  rows: number;
  cols: number;
  length: number;
  width: number;
  /** How far tips stand off the hide. */
  lift: number;
  seed: number;
  /** Brightness at each spot, for darker saddles and frosted edges. */
  tone?: (s: number, t: number) => number;
}

/**
 * Pointed tufts lying down the length of a hide. `hide(s, t)` is a point on
 * the skin, with t running the way the hair falls.
 */
function fur(hide: (s: number, t: number) => THREE.Vector3, o: Fur) {
  const rng = seededRandom(o.seed);
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const RINGS = 4;
  const e = 0.004;
  for (let r = 0; r < o.rows; r++) {
    for (let k = 0; k < o.cols; k++) {
      const s = Math.min(1 - e, Math.max(e, (k + (r % 2) * 0.5 + (rng() - 0.5) * 0.9) / o.cols));
      const t = Math.min(1 - e, Math.max(e, (r + rng() * 0.8) / o.rows));
      const root = hide(s, t);
      const down = hide(s, t + e).sub(hide(s, t - e)).normalize();
      const across = hide(s + e, t).sub(hide(s - e, t)).normalize();
      const out = down.clone().cross(across).normalize();
      const side = out.clone().cross(down).normalize();
      const len = o.length * (0.7 + rng() * 0.65);
      const wide = o.width * (0.7 + rng() * 0.6);
      const [sway, stand] = [(rng() - 0.5) * 0.7, o.lift * (0.5 + rng())];
      const tone = (o.tone?.(s, t) ?? 1) * (0.78 + rng() * 0.34);
      const streak = rng();
      const base = pos.length / 3;
      for (let i = 0; i < RINGS; i++) {
        const q = i / (RINGS - 1);
        const c = root.clone()
          .addScaledVector(down, len * q)
          .addScaledVector(side, len * sway * q * q)
          .addScaledVector(out, -0.004 + stand * Math.sin(q * 2.2));
        c.y -= len * 0.12 * q * q;
        const w = wide * (i === RINGS - 1 ? 0.04 : Math.sin(Math.PI * (0.3 + 0.7 * q)) ** 0.7);
        const shade = tone * (0.3 + 0.85 * smoothstep(0, 0.95, q));
        for (const x of [-1, 0, 1]) {
          const p = c.clone().addScaledVector(side, x * w).addScaledVector(out, x === 0 ? w * 0.55 : 0);
          const n = out.clone().addScaledVector(side, x * 0.75).addScaledVector(down, 0.25).normalize();
          pos.push(p.x, p.y, p.z);
          nor.push(n.x, n.y, n.z);
          uv.push(streak + x * 0.05, q * 0.8);
          col.push(shade, shade, shade);
        }
        if (i < RINGS - 1) {
          const n = base + i * 3;
          for (const j of [n, n + 1]) index.push(j, j + 3, j + 1, j + 1, j + 3, j + 4);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  return normalize(geo);
}

/** Hide for `fur` taken from a loft, with hair falling from the top ring. */
const hideOf = (o: LoftOptions, v0 = 0, v1 = 1) => {
  const [a0, a1] = o.arc ?? [-Math.PI, Math.PI];
  return (s: number, t: number) => loftPoint(o, a0 + (a1 - a0) * s, v1 + (v0 - v1) * t);
};

// ---------------------------------------------------------------------------
// Runes
// ---------------------------------------------------------------------------

/** Straight strokes in a box one unit tall, as cut into metal or wood. */
export const RUNES: [number, number, number, number][][] = [
  [[0, 0, 0, 1], [0, 0.5, -0.32, 0.95], [0, 0.5, 0.32, 0.95]],
  [[0, 0, 0, 1], [0, 1, -0.32, 0.66], [0, 1, 0.32, 0.66]],
  [[-0.28, 0, -0.28, 1], [0.28, 0, 0.28, 1], [-0.28, 0.66, 0.28, 0.36]],
  [[-0.24, 0, -0.24, 1], [-0.24, 1, 0.24, 0.76], [0.24, 0.76, -0.24, 0.5], [-0.24, 0.5, 0.26, 0]],
  [[0.2, 1, -0.2, 0.64], [-0.2, 0.64, 0.2, 0.38], [0.2, 0.38, -0.2, 0]],
  [[-0.3, 0, 0.18, 0.62], [0.3, 0, -0.18, 0.62], [-0.18, 0.62, 0, 1], [0.18, 0.62, 0, 1]],
  [[-0.1, 0, -0.1, 1], [-0.1, 1, 0.26, 0.76], [-0.1, 0.72, 0.26, 0.48]],
];

/** Lays rune `k` on a surface, where `at(x, y)` takes rune-box coordinates. */
export const rune = (k: number, at: (x: number, y: number) => THREE.Vector3, r: number) =>
  RUNES[k % RUNES.length].map(([x0, y0, x1, y1]) => sweep([at(x0, y0), at((x0 + x1) / 2, (y0 + y1) / 2), at(x1, y1)], () => r, {seg: 4, sides: 6}));

// ---------------------------------------------------------------------------
// Legs and skirts
// ---------------------------------------------------------------------------

function buildLegs() {
  const base = buildLeg();
  const shaft: LoftOptions = {
    rings: [[-0.05, 0.038, 0.044, 0.045], [0.01, 0.042, 0.046, 0.05], [0.09, 0.05, 0.051, 0.061], [0.19, 0.061, 0.058, 0.077], [0.27, 0.063, 0.061, 0.074], [0.345, 0.064, 0.066, 0.066]],
    nu: 56, nv: 60, uv: 5, disp: (a, v) => 0.002 * Math.sin(v * 50 + Math.sin(a * 2) * 1.6),
    shade: (a, v) => 0.86 + 0.14 * Math.sin(v * 50 + Math.sin(a * 2) * 1.6),
  };
  // Leather thongs cross up the shin
  const thongs: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    thongs.push(sweep(Array.from({length: 90}, (_, i) => {
      const t = i / 89;
      return loftPoint(raise(shaft, 0.0035), s * t * TAU * 2.5, 0.12 + 0.72 * t);
    }), () => 0.0052, {seg: 180, sides: 7, uv: 8, flat: 0.6}));
  }
  const cuff: LoftOptions = {rings: [[0.285, 0.07, 0.069, 0.077], [0.33, 0.077, 0.079, 0.08], [0.37, 0.07, 0.073, 0.07]], nu: 40, nv: 8, uv: 5, shade: () => 0.5};
  return {
    foot: base.foot, sole: base.sole, trousers: base.breeches,
    shaft: loft(shaft), thongs: merge(...thongs), cuff: loft(cuff),
    fur: fur(hideOf(cuff), {rows: 9, cols: 50, length: 0.045, width: 0.006, lift: 0.011, seed: 12}),
  };
}

function buildSkirts() {
  const wave = (a: number, v: number) => (1 - v) * (0.012 * Math.sin(a * 9 + 0.5) + 0.005 * Math.sin(a * 17));
  const ring = (y: number, x: number): number[] => [y, x, x * 0.84, x * 0.86];
  const mail: LoftOptions = {
    rings: [ring(-0.27, 0.252), ring(-0.16, 0.232), ring(-0.06, 0.208), ring(0.03, 0.18), ring(0.08, 0.168)],
    nu: 150, nv: 30, uv: 1.5, disp: wave,
    lift: (a, v) => (1 - v) ** 4 * 0.013 * Math.abs(Math.sin(a * 13)),
    shade: (a, v) => (0.84 + 0.16 * Math.sin(a * 9 + 0.5)) * (0.7 + 0.3 * smoothstep(1, 0.7, v)),
  };
  // Heavy wool tunic showing below the mail
  const tunic: LoftOptions = {
    rings: [ring(-0.4, 0.266), ring(-0.27, 0.243), ring(-0.1, 0.206)],
    nu: 150, nv: 20, uv: 4, disp: (a, v) => (1 - v) * (0.016 * Math.sin(a * 9 + 0.5) + 0.004 * Math.sin(a * 21)),
    shade: (a, v) => (0.8 + 0.2 * Math.sin(a * 9 + 0.5)) * (1 - 0.5 * v),
  };
  // Studded leather straps hang from the belt over the mail
  const leather: THREE.BufferGeometry[] = [];
  const iron: THREE.BufferGeometry[] = [loftRim({...mail, nu: 420}, 0, 0.0034)];
  for (const a0 of [-1.95, -1.5, -1.05, -0.6, 0.6, 1.05, 1.5, 1.95]) {
    const long = 0.23 - 0.02 * Math.abs(Math.abs(a0) - 1.2);
    const lay = (s: number, t: number, up = 0) => {
      const y = 0.035 - t * long - 0.018 * (1 - (2 * s - 1) ** 2) * smoothstep(0.85, 1, t);
      const p = loftPoint(raise(mail, 0.014 + 0.003 * (1 - (2 * s - 1) ** 4) + up), a0 + (s - 0.5) * 0.27, atHeight(mail, y));
      return p.setY(y);
    };
    leather.push(patch((s, t) => lay(s, t), 8, 24, [0.35, 1.3], (s, t) => 0.72 + 0.28 * Math.sin(Math.PI * s) + 0.1 * t));
    for (let i = 0; i < 4; i++) iron.push(ball(0.0075, lay(0.5, 0.26 + i * 0.21, 0.001).toArray() as Vec3, [1, 1, 0.8]));
  }
  // Wool tabard down the front, edged and marked with a woven band
  const tabard = (s: number, t: number, up = 0) => {
    const y = 0.03 - t * 0.47 - 0.035 * (1 - Math.abs(2 * s - 1)) * smoothstep(0.8, 1, t);
    const hang = Math.max(-0.4, y);
    const p = loftPoint(raise(mail, 0.017 + 0.022 * t + 0.006 * t * Math.sin(s * 9) + up), (s - 0.5) * (0.62 - 0.08 * t), Math.max(0, atHeight(mail, Math.max(-0.265, hang))));
    return p.setY(y);
  };
  const edge = (s: number) => Array.from({length: 16}, (_, i) => tabard(s, i / 15, 0.001));
  return {
    mail: loft(mail), tunic: loft(tunic), leather: merge(...leather), iron: merge(...iron),
    tabard: patch(tabard, 24, 40, [0.6, 1.6], (s, t) => (0.82 + 0.18 * Math.sin(s * 9)) * (0.6 + 0.4 * smoothstep(0, 0.2, t))),
    bronze: merge(
      ...[0, 1].map((s) => sweep(edge(s), () => 0.0036, {seg: 40, sides: 7})),
      sweep(Array.from({length: 21}, (_, i) => tabard(i / 20, 1, 0.001)), () => 0.0036, {seg: 40, sides: 7}),
      ...rune(0, (x, y) => tabard(0.5 + x * 0.62, 0.8 - y * 0.26, 0.0015), 0.0034),
      loftRim({...tunic, nu: 300}, 0, 0.0034),
    ),
  };
}

// ---------------------------------------------------------------------------
// Torso
// ---------------------------------------------------------------------------

const body: LoftOptions = {
  rings: [
    [0.0, 0.172, 0.134, 0.13], [0.08, 0.17, 0.134, 0.126], [0.16, 0.177, 0.138, 0.128], [0.26, 0.194, 0.149, 0.134],
    [0.36, 0.216, 0.158, 0.142], [0.46, 0.243, 0.15, 0.144], [0.56, 0.25, 0.112, 0.124], [0.61, 0.16, 0.092, 0.106], [0.66, 0.076, 0.07, 0.08],
  ],
  nu: 90, nv: 40, uv: 4, shade: () => 0.6,
};
const CHEST_Y = 0.405;

function buildTorso() {
  const iron: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [];
  const plates: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const leather: THREE.BufferGeometry[] = [];
  const rng = seededRandom(515);

  // Lamellar: rows of small hammered plates, each lapping over the row below
  const COUNT = 30;
  for (let row = 0; row < 8; row++) {
    const top = 0.55 - row * 0.062;
    for (let k = 0; k < COUNT; k++) {
      const a0 = ((k + (row % 2) * 0.5) / COUNT) * TAU;
      const tone = 0.8 + rng() * 0.28;
      const dent = rng() * 6;
      plates.push(patch((s, t) => {
        const round = 1 - (Math.max(0, t - 0.6) / 0.4) ** 2 * 0.3;
        const x = (2 * s - 1) * round;
        const y = top - t * 0.078;
        const rim = 1 - Math.max(Math.abs(2 * s - 1), Math.abs(2 * t - 1)) ** 6;
        const up = 0.003 + 0.007 * t + 0.0045 * rim * (0.8 + 0.2 * Math.sin(s * 7 + t * 5 + dent)) + 0.0012 * (2 * s - 1);
        return loftPoint(raise(body, up), a0 + x * (TAU / COUNT) * 0.52, atHeight(body, y));
      }, 5, 6, [0.13, 0.26], (s, t) => tone * (0.45 + 0.55 * smoothstep(0, 0.45, t)) * (0.8 + 0.2 * Math.sin(Math.PI * s))));
    }
  }
  // Rib bands: hammered iron hoops with bronze edges
  for (const y of [0.17, 0.262, 0.354]) {
    const band = (s: number, t: number, up = 0) =>
      loftPoint(raise(body, 0.0165 + 0.003 * Math.sin(Math.PI * t) + 0.0011 * Math.sin(s * 170) * Math.sin(t * 7) + up), (s - 0.5) * TAU, atHeight(body, y + 0.015 - t * 0.03));
    iron.push(patch((s, t) => band(s, t), 150, 6, [5, 0.2], (_s, t) => 0.75 + 0.25 * Math.sin(Math.PI * t)));
    for (const t of [0, 1]) bronze.push(sweep(Array.from({length: 72}, (_, i) => band(i / 72, t)), () => 0.0031, {closed: true, seg: 144, sides: 7}));
    for (let i = 0; i < 26; i++) bronze.push(ball(0.0046, band((i + 0.5) / 26, 0.5, 0.0005).toArray() as Vec3));
  }

  // Crossed war straps, meeting under an iron boss
  const over = raise(body, 0.0225);
  for (const s of [1, -1]) {
    const lay = (u: number, off: number, up = 0) => {
      const y = 0.585 - u * 0.5;
      const a = s * (0.86 - 1.72 * u) + 0.0001;
      const mid = loftPoint(over, a, atHeight(body, y));
      // Width runs across the strap's slanted path
      const w = off * 0.021;
      return loftPoint(raise(over, 0.003 * (1 - off ** 4) + (s > 0 ? 0.0035 : 0) + up), a + (s * w * 0.75) / Math.max(0.1, Math.hypot(mid.x, mid.z)), atHeight(body, y + w * 0.75));
    };
    leather.push(patch((q, t) => lay(t, 2 * q - 1), 8, 60, [0.25, 3.4], (q) => 0.7 + 0.3 * Math.sin(Math.PI * q)));
    for (const off of [-1, 1]) leather.push(sweep(Array.from({length: 24}, (_, i) => lay(i / 23, off)), () => 0.0032, {seg: 70, sides: 7, uv: 6}));
    for (let i = 0; i < 11; i++) if (Math.abs(i - 4) > 1) iron.push(ball(0.0056, lay((i + 0.5) / 11, 0, 0.001).toArray() as Vec3));
  }
  const bossZ = loftPoint(over, 0, atHeight(body, CHEST_Y)).z;
  const boss = (geo: THREE.BufferGeometry) => geo.rotateX(Math.PI / 2 - 0.04).translate(0, CHEST_Y, bossZ + 0.002);
  iron.push(boss(loft({rings: [[-0.004, 0.062, 0.062, 0.062], [0.006, 0.062, 0.062, 0.062], [0.012, 0.055, 0.055, 0.055], [0.013, 0.044, 0.044, 0.044], [0.019, 0.034, 0.034, 0.034], [0.02, 0.022, 0.022, 0.022]], nu: 64, nv: 26})));
  for (const [r, y, w] of [[0.06, 0.008, 0.0036], [0.031, 0.021, 0.0032]]) bronze.push(boss(place(new THREE.TorusGeometry(r, w, 10, 56), [0, y, 0], [Math.PI / 2, 0, 0])));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    bronze.push(boss(ball(0.0042, [Math.sin(a) * 0.0455, 0.0135, Math.cos(a) * 0.0455])));
  }
  glow.push(boss(place(new THREE.OctahedronGeometry(0.0235, 1), [0, 0.021, 0], [0, 0, 0], [1, 0.62, 1])));

  // Rune plaques either side of the boss
  for (const s of [1, -1]) {
    [[0.095, 0.487, 0], [0.128, 0.41, 2], [0.112, 0.31, 1]].forEach(([x, y, k], i) => {
      const half = [0.021, 0.03];
      const at = (u: number, w: number, up: number) => {
        const v = atHeight(body, y + w * half[1]);
        const wide = loftPoint(over, Math.PI / 2, v).x;
        return loftPoint(raise(over, up), s * Math.asin(Math.min(0.95, (x + u * half[0]) / wide)), v);
      };
      iron.push(patch((q, t) => {
        const [u, w] = [s * (2 * q - 1), 1 - 2 * t];
        const rim = 1 - Math.max(Math.abs(u), Math.abs(w)) ** 10;
        return at(u, w, -0.008 + 0.014 * rim);
      }, 12, 14, [0.2, 0.3], () => 0.6));
      const frame: THREE.Vector3[] = [];
      for (const [u0, w0, u1, w1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) {
        for (let q = 0; q < 6; q++) frame.push(at((u0 + ((u1 - u0) * q) / 6) * 0.95, (w0 + ((w1 - w0) * q) / 6) * 0.95, 0.004));
      }
      bronze.push(sweep(frame, () => 0.0028, {closed: true, seg: 96, sides: 7}));
      glow.push(...rune(k + (s < 0 ? 3 : 0) + i, (u, w) => at(s * u * 1.7, w * 1.4 - 0.7, 0.0068), 0.0027));
    });
  }

  // Broad belt with a round clasp, and a pouch on his left hip
  const belt: LoftOptions = {rings: [[0.0, 0.196, 0.158, 0.156], [0.035, 0.196, 0.16, 0.154], [0.075, 0.191, 0.155, 0.149]], nu: 100, nv: 8, thick: 0.006, uv: 5, disp: (_a, v) => 0.003 * Math.sin(Math.PI * v)};
  leather.push(loft(belt), loftRim(belt, 0, 0.0042), loftRim(belt, 1, 0.0042));
  for (let i = 0; i < 22; i++) {
    const a = ((i + 0.5) / 22) * TAU;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.35) iron.push(ball(0.0072, loftPoint(raise(belt, 0.002), a, 0.5).toArray() as Vec3));
  }
  const clasp = (geo: THREE.BufferGeometry) => geo.rotateX(Math.PI / 2).translate(0, 0.036, 0.166);
  iron.push(clasp(loft({rings: [[-0.004, 0.046, 0.046, 0.046], [0.007, 0.046, 0.046, 0.046], [0.013, 0.036, 0.036, 0.036], [0.013, 0, 0, 0]], nu: 56, nv: 18})));
  bronze.push(clasp(place(new THREE.TorusGeometry(0.044, 0.0042, 10, 56), [0, 0.007, 0], [Math.PI / 2, 0, 0])));
  // Three interlocked triangles on the clasp
  for (let i = 0; i < 3; i++) {
    const c = (i / 3) * TAU;
    const tri = [0, 1, 2].map((k): Vec3 => {
      const a = (k / 3) * TAU;
      return [Math.sin(c) * 0.0085 + Math.sin(a) * 0.017, 0.0142 + 0.001 * i, Math.cos(c) * 0.0085 + Math.cos(a) * 0.017];
    });
    for (let k = 0; k < 3; k++) bronze.push(clasp(sweep([tri[k], tri[(k + 1) % 3]], () => 0.0019, {seg: 3, sides: 6})));
  }
  const pouch = loft({
    rings: [[-0.105, 0, 0, 0], [-0.1, 0.03, 0.017, 0.015], [-0.06, 0.042, 0.026, 0.018], [-0.02, 0.038, 0.021, 0.017], [0.005, 0.03, 0.015, 0.014]], nu: 36, nv: 24, pow: 2.8, uv: 6,
    disp: (a, v) => 0.0015 * Math.sin(a * 5 + v * 9),
  });
  leather.push(place(pouch, [0.152, 0.01, 0.125], [0, 0.85, 0]));
  return {
    base: loft(body), plates: merge(...plates), iron: merge(...iron), bronze: merge(...bronze),
    glow: merge(...glow), leather: merge(...leather),
  };
}

/** Wolf pelt over the shoulders, open at the chest, with a long hide behind. */
function buildPelt() {
  const mantle: LoftOptions = {
    rings: [
      [0.4, 0.385, 0.2, 0.215, -0.004], [0.48, 0.396, 0.198, 0.205, -0.004], [0.55, 0.368, 0.176, 0.184, -0.002], [0.61, 0.285, 0.14, 0.158, 0], [0.655, 0.17, 0.108, 0.128, 0], [0.685, 0.114, 0.09, 0.106, 0],
    ],
    arc: [0.52, TAU - 0.52], nu: 110, nv: 26, uv: 4,
    lift: (a, v) => (1 - v) ** 1.5 * 0.07 * Math.sin(a) ** 2,
    shade: () => 0.42,
  };
  /** Dark saddle down the spine, with softer mottling either side. */
  const saddle = (s: number, t = 0) => 1 - 0.62 * bump(s - 0.5 + 0.02 * Math.sin(t * 17), 0.15) - 0.2 * Math.max(0, Math.sin(s * 23 + t * 5) * Math.sin(t * 13 + s * 8));
  const cape: LoftOptions = {
    rings: [[-0.7, 0.36, 0.2, 0.36, -0.03], [-0.42, 0.345, 0.18, 0.325, -0.03], [-0.1, 0.31, 0.16, 0.268, -0.024], [0.22, 0.29, 0.15, 0.218, -0.016], [0.5, 0.28, 0.14, 0.186, -0.006]],
    arc: [Math.PI - 1.28, Math.PI + 1.28], nu: 90, nv: 40, uv: 3,
    disp: (a, v) => (1 - v) ** 0.8 * 0.016 * Math.sin((a - Math.PI) * 7 + 0.6),
    // The hide hangs in a ragged point with a leg either side
    lift: (a, v) => (1 - v) ** 3 * (0.05 * Math.cos((a - Math.PI) * 5.2) + 0.03 * Math.sin(a * 13)),
    shade: () => 0.45,
  };
  const ruff: LoftOptions = {
    rings: [[0.58, 0.225, 0.142, 0.158], [0.64, 0.18, 0.125, 0.144], [0.69, 0.125, 0.104, 0.12]],
    arc: [0.62, TAU - 0.62], nu: 60, nv: 8, shade: () => 0.45,
  };
  const pins: THREE.BufferGeometry[] = [];
  const link: THREE.Vector3[] = [];
  for (const s of [1, -1]) {
    const at = loftPoint(raise(mantle, 0.026), s * 0.6, 0.62);
    const pin = (geo: THREE.BufferGeometry) => place(geo, at.toArray() as Vec3, [Math.PI / 2 - 0.25, 0, -s * 0.4]);
    pins.push(
      pin(loft({rings: [[-0.004, 0.031, 0.031, 0.031], [0.004, 0.031, 0.031, 0.031], [0.009, 0.022, 0.022, 0.022], [0.0145, 0.01, 0.01, 0.01], [0.015, 0, 0, 0]], nu: 40, nv: 20, disp: (a, v) => 0.001 * Math.cos(a * 12) * (1 - v)})),
      pin(place(new THREE.TorusGeometry(0.03, 0.0032, 8, 40), [0, 0.004, 0], [Math.PI / 2, 0, 0])),
    );
    if (s > 0) link.push(at.clone());
    else link.push(new THREE.Vector3(0, at.y - 0.05, at.z + 0.032), at.clone());
  }
  const curve = new THREE.CatmullRomCurve3(link);
  for (let i = 1; i < 17; i++) {
    const p = curve.getPointAt(i / 17);
    pins.push(place(new THREE.TorusGeometry(0.0078, 0.0022, 6, 14), [p.x, p.y, p.z], [i % 2 ? 1.3 : 0.2, 0, 0.4], [1.35, 1, 1]));
  }
  return {
    hide: merge(loft(mantle), loft(cape), loft(ruff)),
    lining: loft({...raise(cape, -0.007), shade: () => 0.8}),
    fur: merge(
      fur(hideOf(mantle), {rows: 20, cols: 120, length: 0.074, width: 0.0072, lift: 0.017, seed: 71, tone: (s, t) => saddle(s, t) * (0.86 + 0.2 * t)}),
      fur(hideOf(ruff), {rows: 9, cols: 84, length: 0.066, width: 0.0066, lift: 0.026, seed: 5, tone: () => 1.12}),
      fur(hideOf(cape), {rows: 44, cols: 78, length: 0.085, width: 0.0088, lift: 0.014, seed: 33, tone: (s, t) => saddle(s, t) * (0.8 + 0.28 * t)}),
      // Long guard hairs fringe the sides, where the hide shows from the front
      ...[0.004, 0.985].map((s0, i) => fur((s, t) => hideOf(raise(cape, 0.004))(s0 + s * 0.012, t), {rows: 110, cols: 3, length: 0.085, width: 0.0068, lift: 0.018, seed: 90 + i})),
    ),
    pins: merge(...pins),
  };
}

// ---------------------------------------------------------------------------
// Arms (built for the +X side)
// ---------------------------------------------------------------------------

function buildArm() {
  const crease = (a: number, v: number) => 0.0026 * Math.sin(v * 30 + Math.sin(a * 2 + v * 4) * 2);
  const wool = {
    upper: loft({
      rings: [[-0.3, 0.05, 0.054, 0.054], [-0.2, 0.059, 0.063, 0.063], [-0.1, 0.066, 0.071, 0.07], [-0.02, 0.066, 0.074, 0.074], [0.03, 0.044, 0.056, 0.056], [0.05, 0, 0, 0]],
      nu: 56, nv: 56, uv: 5, disp: crease, shade: (a, v) => 0.84 + 55 * crease(a, v),
    }),
    lower: loft({
      rings: [[-0.1, 0.046, 0.048, 0.048], [-0.02, 0.053, 0.056, 0.057], [0.03, 0.046, 0.049, 0.05], [0.055, 0.02, 0.023, 0.023]],
      nu: 48, nv: 30, uv: 5, disp: crease, shade: (a, v) => 0.84 + 55 * crease(a, v),
    }),
  };
  const sleeve: LoftOptions = {
    rings: [[-0.195, 0.078, 0.082, 0.082], [-0.12, 0.076, 0.081, 0.081], [-0.03, 0.074, 0.083, 0.083], [0.03, 0.055, 0.068, 0.068], [0.062, 0, 0, 0]],
    nu: 90, nv: 24, uv: 1.5, disp: (a, v) => (1 - v) * 0.004 * Math.sin(a * 7),
    lift: (a, v) => (1 - v) ** 4 * 0.008 * Math.abs(Math.sin(a * 9)), shade: (_a, v) => 0.75 + 0.25 * v,
  };
  // Leather vambrace with iron splints and two buckled straps
  const brace: LoftOptions = {
    rings: [[-0.215, 0.042, 0.045, 0.045], [-0.15, 0.048, 0.051, 0.051], [-0.08, 0.058, 0.061, 0.061], [-0.035, 0.063, 0.067, 0.067]],
    nu: 60, nv: 20, thick: 0.004, uv: 5, lift: (a, v) => v ** 3 * 0.022 * Math.sin(a), shade: (_a, v) => 0.8 + 0.2 * v,
  };
  const iron: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [loftRim(brace, 0, 0.003), loftRim(brace, 1, 0.0032)];
  for (let i = -2; i <= 2; i++) {
    const a0 = Math.PI / 2 + i * 0.42;
    iron.push(patch((s, t) => {
      const rim = 1 - Math.max(Math.abs(2 * s - 1), Math.abs(2 * t - 1)) ** 8;
      return loftPoint(raise(brace, 0.001 + 0.0055 * rim), a0 + (s - 0.5) * 0.3, 0.93 - 0.84 * t);
    }, 6, 18, [0.12, 0.8], (s) => 0.75 + 0.25 * Math.sin(Math.PI * s)));
    for (const t of [0.14, 0.86]) bronze.push(ball(0.0042, loftPoint(raise(brace, 0.007), a0, t).toArray() as Vec3));
  }
  const straps = [0.3, 0.68].map((v) => loft({
    rings: [v - 0.05, v + 0.05].map((q) => {
      const p = [loftPoint(brace, Math.PI / 2, q), loftPoint(brace, 0, q)];
      return [p[1].y, p[0].x + 0.008, p[1].z + 0.008, p[1].z + 0.008];
    }), nu: 48, nv: 3, thick: 0.003, uv: 6,
  }));
  const wrist: LoftOptions = {rings: [[-0.232, 0.043, 0.046, 0.046], [-0.212, 0.049, 0.052, 0.052], [-0.194, 0.045, 0.048, 0.048]], nu: 32, nv: 6, shade: () => 0.5};
  return {
    upper: wool.upper, lower: wool.lower, mail: loft(sleeve), rim: loftRim({...sleeve, nu: 220}, 0, 0.003),
    brace: merge(loft(brace), ...straps), iron: merge(...iron), bronze: merge(...bronze),
    hide: loft(wrist), fur: fur(hideOf(wrist), {rows: 6, cols: 40, length: 0.03, width: 0.0048, lift: 0.01, seed: 8}),
  };
}

// ---------------------------------------------------------------------------
// Head
// ---------------------------------------------------------------------------

const EYE: Vec3 = [0.0325, 0.012, 0.0725];
const HEAD_SIZE = 1.1;
const HEAD_DROP = -0.045;

/** Distance to the bare head. The face looks along +Z. */
function headField(sx: number, y: number, z: number) {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.045, -0.014], [0.08, 0.09, 0.098]);
  d = smin(d, ellipsoid(x, y, z, [0, -0.016, 0.02], [0.065, 0.09, 0.068]), 0.03);
  // Heavy jaw under hollow cheeks
  d = smin(d, capsule(x, y, z, [0.059, -0.052, -0.004], [0.019, -0.1, 0.06], 0.019, 0.019), 0.026);
  d = smin(d, capsule(x, y, z, [0.036, -0.008, 0.067], [0.058, 0.002, 0.036], 0.0165, 0.0165), 0.015);
  d = smax(d, -ellipsoid(x, y, z, [0.062, -0.04, 0.072], [0.014, 0.02, 0.018]), 0.016);
  // Overhanging brow and deep sockets
  d = smin(d, capsule(x, y, z, [0.008, 0.0325, 0.0895], [0.05, 0.034, 0.064], 0.012, 0.0095), 0.012);
  d = smax(d, -(Math.hypot(x - EYE[0], (y - EYE[1]) * 1.4, z - 0.095) - 0.0165), 0.01);
  // Long nose, broken once
  const bend = sx + 0.0022 * bump(y - 0.008, 0.012);
  d = smin(d, capsule(Math.abs(bend), y, z, [0, 0.03, 0.087], [0, 0.007, 0.1035], 0.0068, 0.0092), 0.01);
  d = smin(d, capsule(Math.abs(bend), y, z, [0, 0.007, 0.1035], [0, -0.023, 0.1095], 0.0085, 0.0096), 0.008);
  d = smin(d, Math.hypot(x - 0.0118, y + 0.0235, z - 0.0965) - 0.0078, 0.007);
  d = smin(d, capsule(x, y, z, [0.002, -0.0485, 0.0885], [0.021, -0.053, 0.078], 0.0034, 0.0016), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.0585, 0.0875], [0.017, -0.0565, 0.0795], 0.005, 0.0022), 0.008);
  d = smax(d, -capsule(x, y, z, [0, -0.0535, 0.0975], [0.024, -0.0545, 0.082], 0.0016, 0.0009), 0.003);
  d = smin(d, ellipsoid(x, y, z, [0.0825, -0.002, -0.012], [0.008, 0.028, 0.017]), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.06, -0.018], [0, -0.23, -0.028], 0.054, 0.063), 0.028);
  return d;
}

/** Beard outline seen from the front: negative where hair grows. */
function beardLine(x: number, y: number, z: number) {
  const cheek = y + 0.034 - 0.6 * Math.max(0, x - 0.03) - 0.5 * Math.max(0, 0.055 - z);
  const lips = 0.0125 - Math.hypot(x * 0.55, (y + 0.0545) * 1.25);
  return smax(cheek, z > 0.05 ? lips : -1, 0.006);
}

/** Opening between the lids, narrowed against the wind; negative inside. */
const almond = (u: number, w: number) => {
  const q = 1 - (u / 0.0145) ** 2;
  const slope = -0.06 * u;
  return Math.max(w - slope - 0.0027 * q, slope - w - 0.004 * q);
};

function buildHead() {
  const skin = sdfMesh(headField, [-0.105, -0.235, -0.135], [0.105, 0.14, 0.13], 0.0031, 4);
  const p = skin.getAttribute('position');
  const c = skin.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const [sx, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const x = Math.abs(sx);
    const front = z > 0.02 ? 1 : 0;
    const lip = z > 0.06 ? smoothstep(1.15, 0.8, Math.hypot(x / 0.024, (y + 0.0545) / 0.0095)) : 0;
    // Wind-burned nose and cheeks, dark sockets, crow's feet
    const burn = 0.62 * Math.exp(-((x / 0.058) ** 2) - ((y + 0.008) / 0.022) ** 2) * front;
    const socket = 0.5 * Math.exp(-(((x - EYE[0]) / 0.02) ** 2) - ((y - EYE[1] - 0.002) / 0.014) ** 2) * front;
    const feet = 0.18 * smoothstep(0.5, 1, Math.sin((y - 0.012) * 700 + (x - 0.05) * 160)) * bump(x - 0.057, 0.008) * bump(y - 0.01, 0.014) * front;
    const under = (0.55 + 0.45 * smoothstep(-0.14, -0.085, y)) * (1 - socket) * (1 - feet);
    // Woad: three claw strokes across his left eye
    const line = (sx - 0.034) * 0.96 + (y - 0.01) * 0.28;
    const claw = Math.max(...[-0.0125, 0, 0.0125].map((o) => smoothstep(0.0036, 0.002, Math.abs(line - o)))) *
      smoothstep(-0.034, -0.024, y) * smoothstep(0.062, 0.05, y) * front * 0.8;
    const mix = (warm: number, lips: number, woad: number) =>
      THREE.MathUtils.lerp(THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, warm, burn), lips, lip) * under, woad, claw);
    c.setXYZ(i, mix(0.98, 0.68, 0.05), mix(0.68, 0.4, 0.16), mix(0.62, 0.38, 0.42));
  }

  const lid = sdfMesh(
    (x, y, z) => {
      const [u, w] = [x - EYE[0], y - EYE[1]];
      return Math.max(Math.hypot(u, w, z - EYE[2]) - 0.0152, -almond(u, w), EYE[2] + 0.001 - z);
    },
    [EYE[0] - 0.017, EYE[1] - 0.017, EYE[2] - 0.001], [EYE[0] + 0.017, EYE[1] + 0.017, EYE[2] + 0.018], 0.0011, 4,
  );
  const lp = lid.getAttribute('position');
  const lc = lid.getAttribute('color');
  for (let i = 0; i < lp.count; i++) {
    const [u, w] = [lp.getX(i) - EYE[0], lp.getY(i) - EYE[1]];
    const tone = 0.74 - (w > 0 ? 0.36 : 0.22) * (1 - smoothstep(0.0004, 0.005, almond(u, w)));
    lc.setXYZ(i, tone, tone * 0.86, tone * 0.84);
  }
  const both = (geo: THREE.BufferGeometry) => merge(geo, mirrorX(geo));

  // Full beard: a combed mass, then separate locks, then three clasped braids
  const rng = seededRandom(2207);
  const comb = (x: number, y: number) => 0.0016 * Math.sin(x * 640 + y * 90) + 0.0011 * Math.sin(x * 1130 - y * 160);
  const beard: THREE.BufferGeometry[] = [
    sdfMesh((sx, y, z) => {
      const x = Math.abs(sx);
      const face = headField(x, y, z);
      const depth = 0.0105 * smoothstep(0.004, -0.03, beardLine(x, y, z)) + 0.0015;
      let d = smax(face - depth, beardLine(x, y, z), 0.004);
      d = smin(d, ellipsoid(x, y, z, [0, -0.128, 0.064], [0.047, 0.066, 0.034]), 0.026);
      return Math.max(d, -(face + 0.004), -0.012 - z) + comb(sx, y);
    }, [-0.1, -0.21, -0.02], [0.1, 0.01, 0.13], 0.0027, 9),
  ];
  for (let i = 0; i < 110; i++) {
    const s = rng() * 2 - 1;
    const layer = rng();
    const x = s * 0.068;
    const y0 = -0.083 - 0.024 * layer + 0.034 * Math.abs(s) ** 1.6;
    const z0 = 0.098 - 0.052 * Math.abs(s) ** 1.7 - layer * 0.02;
    const len = (0.148 - 0.085 * Math.abs(s) ** 1.3) * (0.72 + rng() * 0.45);
    const bend = (rng() - 0.5) * 0.02;
    beard.push(sweep([
      [x, y0, z0 - 0.006], [x * 0.96 + bend, y0 - len * 0.4, z0 + 0.007], [x * 0.74 + bend * 0.4, y0 - len * 0.78, z0 + 0.003], [x * 0.56 - bend, y0 - len, z0 - 0.004 + bend * 0.4],
    ], (t) => 0.0068 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.7)) ** 0.8 + 0.0004, {seg: 16, sides: 6, uv: 14}));
  }
  const clasps: THREE.BufferGeometry[] = [];
  for (const [x0, y0, long] of [[-0.036, -0.118, 0.115], [0, -0.135, 0.145], [0.036, -0.118, 0.115]]) {
    const at = (t: number) => new THREE.Vector3(x0 * (1 + 0.12 * t), y0 - t * long, 0.104 - 0.35 * Math.abs(x0) - t * 0.004 + 0.006 * Math.sin(t * 3));
    for (let k = 0; k < 3; k++) {
      beard.push(sweep(Array.from({length: 30}, (_, i) => {
        const t = i / 29;
        const w = t * long * 135 + (k / 3) * TAU;
        return at(t).add(new THREE.Vector3(Math.cos(w) * 0.0058, 0, Math.sin(w * 2) * 0.0036));
      }), (t) => 0.0064 * (1 - 0.3 * t), {seg: 64, sides: 7, uv: 14}));
    }
    beard.push(...[-1, 0, 1].map((k) => sweep([at(1), at(1).add(new THREE.Vector3(k * 0.004, -0.014, 0.001)), at(1).add(new THREE.Vector3(k * 0.007, -0.032, -0.002))], (t) => 0.0056 * (1 - 0.92 * t), {seg: 10, sides: 6, uv: 14})));
    const ring = at(0.94);
    clasps.push(place(loft({rings: [[-0.0095, 0.0115, 0.0115, 0.0115], [-0.007, 0.0132, 0.0132, 0.0132], [0, 0.0118, 0.0118, 0.0118], [0.007, 0.0132, 0.0132, 0.0132], [0.0095, 0.0115, 0.0115, 0.0115]], nu: 26, nv: 16}), ring.toArray() as Vec3));
  }
  for (const s of [1, -1]) {
    // Long moustache falling past the jaw
    for (let k = 0; k < 8; k++) {
      const o = k * 0.0018;
      beard.push(sweep([
        [s * 0.002, -0.0345 - o, 0.1005 - k * 0.0006], [s * 0.016, -0.0375 - o * 1.2, 0.1005 - o * 0.5], [s * 0.033, -0.051 - o, 0.0895 - o * 0.4],
        [s * (0.043 + 0.002 * k), -0.08 - o, 0.083], [s * (0.046 + 0.0025 * k), -0.115 + 0.003 * k, 0.083],
      ], (t) => 0.0048 * Math.sin(Math.PI * (0.16 + t * 0.84)) + 0.0004, {seg: 26, sides: 7, uv: 14}));
    }
    // Bristling brows, set low
    for (let k = 0; k < 11; k++) {
      const u = k / 10;
      beard.push(sweep([
        [s * (0.01 + u * 0.036), 0.0265 + u * 0.007, 0.1 - u * u * 0.024], [s * (0.018 + u * 0.036), 0.035 + u * 0.006, 0.102 - u * 0.004 - u * u * 0.024], [s * (0.029 + u * 0.037), 0.0375 + u * 0.002, 0.0955 - u * 0.008 - u * u * 0.022],
      ], (t) => 0.0031 * Math.sin(Math.PI * (0.2 + t * 0.8)) + 0.0003, {seg: 10, sides: 6, uv: 14}));
    }
  }

  // White hair over the collar, with a braid in front of each ear
  beard.push(sdfMesh((x, y, z) => {
    const d = headField(x, y, z);
    const line = z - 0.03 + 0.55 * Math.max(0, 0.04 - y);
    return Math.max(d - 0.011 - 0.002 * Math.sin(Math.atan2(x, z + 0.03) * 40), -(d + 0.004), line, -0.13 - y, y - 0.075);
  }, [-0.11, -0.14, -0.135], [0.11, 0.085, 0.06], 0.0044, 6));
  // Long locks from under the crown, spreading over the pelt behind
  const mane: LoftOptions = {
    rings: [[-0.27, 0.142, 0.1, 0.168], [-0.19, 0.128, 0.1, 0.16], [-0.11, 0.107, 0.1, 0.14], [-0.03, 0.095, 0.1, 0.124], [0.06, 0.09, 0.1, 0.116]],
    arc: [1.42, TAU - 1.42], nu: 60, nv: 20, uv: 14, disp: (a, v) => 0.004 * Math.sin(a * 9) * (1 - v), shade: () => 0.5,
  };
  beard.push(
    loft({...raise(mane, -0.007), thick: 0.004}),
    fur(hideOf(mane), {rows: 9, cols: 66, length: 0.1, width: 0.0062, lift: 0.009, seed: 61, tone: () => 1.05}),
    fur(hideOf(mane, 0.4, 1), {rows: 4, cols: 54, length: 0.17, width: 0.0058, lift: 0.008, seed: 62, tone: () => 1.1}),
  );
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      beard.push(sweep(Array.from({length: 30}, (_, i) => {
        const t = i / 29;
        const w = t * 27 + (k / 3) * TAU;
        return new THREE.Vector3(s * (0.083 + 0.02 * Math.sin(t * 2.2)) + Math.cos(w) * 0.0052, 0.03 - t * 0.2, 0.03 + 0.04 * t + Math.sin(w * 2) * 0.0034);
      }), (t) => 0.0058 * (1 - 0.3 * t), {seg: 64, sides: 7, uv: 14}));
    }
    clasps.push(place(loft({rings: [[-0.008, 0.0095, 0.0095, 0.0095], [0, 0.0115, 0.0115, 0.0115], [0.008, 0.0095, 0.0095, 0.0095]], nu: 22, nv: 10}), [s * 0.1, -0.15, 0.068]));
  }

  return {
    skin, lids: both(lid), beard: merge(...beard), clasps: merge(...clasps),
    eyes: both(ball(0.0135, EYE)),
    iris: both(ball(0.0074, [EYE[0], EYE[1] - 0.0006, EYE[2] + 0.0116], [1, 1, 0.42])),
    pupil: both(ball(0.0034, [EYE[0], EYE[1] - 0.0006, EYE[2] + 0.0137], [1, 1, 0.42])),
  };
}

/** Horned iron war crown with a frost rune at the brow. */
function buildCrown() {
  const iron: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [];
  const horn: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const cap: LoftOptions = {
    rings: [[0.052, 0.096, 0.106, 0.118], [0.085, 0.096, 0.107, 0.118], [0.118, 0.083, 0.093, 0.103], [0.148, 0.054, 0.061, 0.068], [0.166, 0.02, 0.022, 0.025], [0.17, 0, 0, 0]],
    nu: 90, nv: 36, uv: 4,
    disp: (a, v) => 0.0012 * Math.sin(a * 11 + v * 5) * Math.sin(v * 23) * smoothstep(0, 0.2, v) * (1 - v),
    shade: (a, v) => (0.62 + 0.38 * Math.abs(Math.sin(a * 2)) ** 0.4) * (0.7 + 0.3 * smoothstep(0.2, 0.45, v)),
  };
  iron.push(loft(cap));
  // Four riveted ribs meet at the crown
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    iron.push(sweep(Array.from({length: 14}, (_, k) => loftPoint(raise(cap, 0.001), a, 0.3 + (0.68 * k) / 13)), (t) => 0.0095 * (1 - 0.45 * t), {seg: 30, sides: 10, uv: 6}));
    for (let k = 0; k < 4; k++) bronze.push(ball(0.0034, loftPoint(raise(cap, 0.0095), a, 0.4 + k * 0.13).toArray() as Vec3));
  }
  bronze.push(ball(0.011, [0, 0.176, -0.004], [1, 1.2, 1]));
  // Brow band rising to a point, with leaf-shaped tines
  const band: LoftOptions = {
    rings: [[0.04, 0.1, 0.111, 0.122], [0.06, 0.1025, 0.1135, 0.1245], [0.082, 0.101, 0.1125, 0.1235]],
    nu: 120, nv: 12, thick: 0.005, uv: 5,
    lift: (a, v) => 0.016 * bump(a, 0.26) * v - 0.006 * bump(a, 0.2) * (1 - v) + v * 0.012 * Math.max(0, Math.cos(a * 10)) ** 3 * smoothstep(0.35, 0.6, Math.abs(a)),
    shade: (_a, v) => 0.75 + 0.25 * v,
  };
  iron.push(loft(band));
  bronze.push(loftRim({...band, nu: 240}, 0, 0.0033), loftRim({...band, nu: 240}, 1, 0.0028));
  for (const s of [1, -1]) {
    for (let k = 0; k < 4; k++) {
      const a0 = s * (0.42 + k * 0.21);
      bronze.push(...rune(k * 2 + (s > 0 ? 0 : 1), (x, y) => loftPoint(raise(band, 0.0004), a0 + x * 0.13, 0.22 + y * 0.52), 0.0015));
    }
  }
  const brow = loftPoint(band, 0, 0.62);
  bronze.push(place(new THREE.TorusGeometry(0.0165, 0.0036, 10, 4), [0, brow.y, brow.z + 0.001], [0, 0, 0], [0.82, 1.2, 1]));
  glow.push(place(new THREE.OctahedronGeometry(0.0155, 0), [0, brow.y, brow.z], [0, 0, 0], [0.8, 1.2, 0.7]));

  // Ridged horns sweep out, up and slightly forward
  for (const s of [1, -1]) {
    const line = new THREE.CatmullRomCurve3([[0.088, 0.085, 0.004], [0.132, 0.094, 0.008], [0.172, 0.13, 0.016], [0.183, 0.185, 0.027], [0.163, 0.24, 0.036]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    const g = sweep(line.getPoints(24), (t) => (0.0235 * (1 - t) ** 0.72 + 0.0012) * (1 + 0.045 * Math.abs(Math.sin(t * 34)) * (1 - t)), {seg: 110, sides: 18, uv: 5});
    const q = g.getAttribute('color');
    for (let i = 0; i < q.count; i++) {
      const t = Math.floor(i / 19) / 110;
      const tone = (0.86 + 0.14 * Math.abs(Math.sin(t * 34))) * (1 - 0.72 * smoothstep(0.6, 1, t));
      q.setXYZ(i, tone, tone * 0.96, tone * 0.88);
    }
    horn.push(g);
    const [at, dir] = [line.getPointAt(0.12), line.getTangentAt(0.12)];
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    const collar: LoftOptions = {rings: [[-0.016, 0.031, 0.031, 0.031], [-0.008, 0.0275, 0.0275, 0.0275], [0.012, 0.0245, 0.0245, 0.0245]], nu: 40, nv: 10};
    const fit = (geo: THREE.BufferGeometry) => place(geo, at.toArray() as Vec3, [turn.x, turn.y, turn.z]);
    iron.push(fit(loft(collar)));
    bronze.push(fit(loftRim(collar, 0, 0.0034)), fit(loftRim(collar, 1, 0.003)));
  }
  return {iron: merge(...iron), bronze: merge(...bronze), horn: merge(...horn), glow: merge(...glow)};
}

// ---------------------------------------------------------------------------
// Great-longsword, in the grip's local space with the blade along +Y
// ---------------------------------------------------------------------------

function buildGreatsword() {
  const width = (t: number) => 0.0335 * (1 - 0.3 * t) * Math.sqrt(1 - smoothstep(0.88, 1, t) * 0.999);
  const thickness = (t: number) => 0.0064 * (1 - 0.45 * t) * (1 - smoothstep(0.92, 1, t) * 0.9);
  const edge = blade({length: 1.31, width, thickness, fuller: {depth: 0.6, width: 0.34, end: 0.86}}).translate(0, 0.055, 0);
  // Runes stand in the fuller on both faces
  const glow: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    for (let k = 0; k < 11; k++) {
      const y0 = 0.17 + k * 0.083;
      glow.push(...rune(k * 3 + 1, (x, y) => new THREE.Vector3(side * x * 0.0225, y0 + y * 0.052, side * 0.0033), 0.0017));
    }
    for (const x of [-1, 1]) glow.push(sweep([[x * 0.0098, 0.13, side * 0.0052], [x * 0.0085, 0.65, side * 0.0044], [x * 0.007, 1.1, side * 0.0035]], (t) => 0.0011 * (1 - 0.5 * t), {seg: 12, sides: 6}));
  }
  const iron: THREE.BufferGeometry[] = [];
  const bronze: THREE.BufferGeometry[] = [];
  // Guard arms turn up toward the blade and end in wolf-tooth points
  iron.push(
    sweep([[-0.2, 0.104, 0], [-0.165, 0.066, 0], [-0.09, 0.046, 0], [0, 0.043, 0], [0.09, 0.046, 0], [0.165, 0.066, 0], [0.2, 0.104, 0]],
      (t) => 0.0128 * Math.max(0.1, 1 - Math.abs(2 * t - 1) ** 5 * 0.95) * (0.85 + 0.3 * Math.abs(2 * t - 1)), {seg: 90, sides: 14, flat: 0.85}),
    loft({rings: [[0.018, 0.02, 0.018, 0.018], [0.034, 0.034, 0.0235, 0.0235], [0.052, 0.036, 0.0235, 0.0235], [0.076, 0.024, 0.0125, 0.0125], [0.092, 0.005, 0.007, 0.007]], nu: 44, nv: 26, pow: 2.6}),
    // Wheel pommel
    place(loft({rings: [[-0.017, 0, 0, 0], [-0.0165, 0.017, 0.017, 0.017], [-0.011, 0.0335, 0.0335, 0.0335], [0.011, 0.0335, 0.0335, 0.0335], [0.0165, 0.017, 0.017, 0.017], [0.017, 0, 0, 0]], nu: 48, nv: 40}), [0, -0.176, 0], [Math.PI / 2, 0, 0]),
  );
  for (const s of [1, -1]) {
    bronze.push(
      place(new THREE.TorusGeometry(0.0255, 0.003, 8, 40), [0, -0.176, s * 0.0125]),
      place(new THREE.TorusGeometry(0.0145, 0.0034, 8, 4), [0, 0.045, s * 0.0245], [0, 0, 0], [0.9, 1.1, 1]),
      place(new THREE.TorusGeometry(0.0128, 0.0032, 8, 24), [s * 0.12, 0.0505, 0], [0, Math.PI / 2, 0]),
    );
    glow.push(
      place(new THREE.OctahedronGeometry(0.013, 0), [0, 0.045, s * 0.0235], [0, 0, 0], [0.9, 1.1, 0.7]),
      ball(0.0095, [0, -0.176, s * 0.0155], [1, 1, 0.5]),
    );
  }
  bronze.push(loft({rings: [[-0.146, 0.015, 0.015, 0.015], [-0.139, 0.0185, 0.0185, 0.0185], [-0.132, 0.015, 0.015, 0.015]], nu: 28, nv: 8}));
  return {
    edge, glow: merge(...glow), iron: merge(...iron), bronze: merge(...bronze),
    grip: loft({
      rings: [[-0.142, 0.0135, 0.013, 0.013], [-0.06, 0.018, 0.0165, 0.0165], [0.022, 0.0152, 0.0145, 0.0145]], nu: 24, nv: 100, uv: 8,
      disp: (a, v) => 0.0014 * Math.sin(a + v * 85), shade: (a, v) => 0.75 + 0.25 * Math.sin(a + v * 85),
    }),
  };
}

// ---------------------------------------------------------------------------

function buildAll() {
  const arm = buildArm();
  return {
    leg: buildLegs(), skirts: buildSkirts(), torso: buildTorso(), pelt: buildPelt(),
    arm, armR: Object.fromEntries(Object.entries(arm).map(([k, v]) => [k, mirrorX(v)])) as typeof arm,
    head: buildHead(), crown: buildCrown(), sword: buildGreatsword(),
    fist: buildGauntletFist().glove.applyMatrix4(FIST_TO_HANGING_ARM),
    open: buildGauntletOpen().glove,
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function getKaelGeometry() {
  cached ??= buildAll();
  return cached;
}

function useKaelMaterials() {
  return useMemo(() => {
    const rings = getChainmailMaps();
    const streaks = hairTexture();
    const wool = (color: string, sheen: string) =>
      new THREE.MeshPhysicalMaterial({
        color, roughness: 0.92, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color(sheen), vertexColors: true, side: THREE.DoubleSide,
      });
    const hair = (color: string, sheen: string, more: Record<string, unknown> = {}) =>
      new THREE.MeshPhysicalMaterial({
        color, map: streaks, bumpMap: streaks, bumpScale: 0.8, roughness: 0.72,
        sheen: 0.5, sheenRoughness: 0.5, sheenColor: new THREE.Color(sheen), vertexColors: true, ...more,
      });
    return {
      iron: forged('#96a2b0', 0.31),
      plates: forged('#8d9bab', 0.33, {side: THREE.DoubleSide}),
      bronze: forged('#b98a4c', 0.3),
      mail: new THREE.MeshStandardMaterial({
        color: new THREE.Color(1.9, 2.05, 2.25), map: rings.map, bumpMap: rings.bumpMap, bumpScale: 2, roughness: 0.45, metalness: 0.7, vertexColors: true, side: THREE.DoubleSide,
      }),
      wool: wool('#1d2c44', '#46618c'),
      tabard: wool('#27466e', '#6a94c8'),
      under: wool('#23272f', '#4c5666'),
      leather: scanned('leather', {color: '#5a3d30', roughness: 0.85, side: THREE.DoubleSide}),
      dark: scanned('leather', {color: '#40302a', roughness: 0.85, side: THREE.DoubleSide}),
      hide: scanned('leather', {color: '#8b8580', roughness: 1.1, side: THREE.DoubleSide}),
      fur: hair('#e2e6ec', '#dfeaff', {side: THREE.DoubleSide, roughness: 0.85}),
      hair: hair('#f2f0ea', '#ffffff'),
      horn: new THREE.MeshPhysicalMaterial({color: '#d9ccb0', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, vertexColors: true}),
      sole: new THREE.MeshStandardMaterial({color: '#17100c', roughness: 0.8, vertexColors: true}),
      skin: new THREE.MeshPhysicalMaterial({
        color: '#c99a80', roughness: 0.56, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb09a'), vertexColors: true,
      }),
      eye: new THREE.MeshPhysicalMaterial({color: '#a9adb2', roughness: 0.2, clearcoat: 1}),
      pupil: new THREE.MeshPhysicalMaterial({color: '#041018', roughness: 0.1, clearcoat: 1}),
      // Blue steel with its own faint light stands out from white ice and dark rock alike
      steel: forged('#cfe4f8', 0.28, {emissive: '#3f6f9a'}),
      glow: new THREE.MeshBasicMaterial(),
      iris: new THREE.MeshBasicMaterial(),
    };
  }, []);
}

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: THREE.BufferGeometry; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

/** Soft cold breath curling off the blade. */
function FrostVapor({isPhase2}: {isPhase2: boolean}) {
  const group = useRef<THREE.Group>(null);
  const puff = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }, []);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    group.current?.children.forEach((s, i) => {
      const cycle = (t * (0.45 + i * 0.05) + i * 0.37) % 1;
      s.position.set(Math.sin(t * 1.6 + i * 2) * 0.02, 0.2 + i * 0.19 + cycle * 0.18, Math.cos(t * 1.3 + i) * 0.02);
      s.scale.setScalar(0.02 + Math.sin(cycle * Math.PI) * (isPhase2 ? 0.15 : 0.09));
    });
  });
  return (
    <group ref={group}>
      {[0, 1, 2, 3, 4].map((i) => (
        <sprite key={i}>
          <spriteMaterial map={puff} color={isPhase2 ? '#8fdcff' : '#bfe6ff'} transparent opacity={isPhase2 ? 0.34 : 0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

export function KaelHighPolyRig({
  swordArmRef,
  jointsRef,
  isPhase2 = false,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
  isPhase2?: boolean;
}) {
  const g = useMemo(getKaelGeometry, []);
  const m = useKaelMaterials();
  // Every rune flares when the Frost Tempest begins
  useLayoutEffect(() => {
    m.glow.color.setRGB(...((isPhase2 ? [0.5, 2.9, 4.6] : [0.1, 0.8, 1.45]) as Vec3));
    m.iris.color.setRGB(...((isPhase2 ? [0.7, 2.8, 3.8] : [0.09, 0.5, 0.85]) as Vec3));
    m.steel.emissiveIntensity = isPhase2 ? 1.5 : 1;
  }, [m, isPhase2]);
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };

  const upperArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.upper} mat={m.wool} />
      <Part geo={arm.mail} mat={m.mail} />
      <Part geo={arm.rim} mat={m.iron} />
    </>
  );
  const lowerArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.lower} mat={m.wool} />
      <Part geo={arm.brace} mat={m.leather} />
      <Part geo={arm.iron} mat={m.plates} />
      <Part geo={arm.bronze} mat={m.bronze} />
      <Part geo={arm.hide} mat={m.hide} />
      <Part geo={arm.fur} mat={m.fur} />
    </>
  );

  return (
    <group>
      {/* Legs, planted at y = 0 */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.135, 0, side < 0 ? 0.05 : -0.055]}
          rotation={[0, side * 0.26, 0]}
          scale={[1.16, 1, 1.12]}>
          <Part geo={g.leg.foot} mat={m.dark} />
          <Part geo={g.leg.sole} mat={m.sole} />
          <group position={[0, 0.092, 0]} rotation={[side < 0 ? -0.045 : 0.05, 0, side * 0.05]} scale={[side, 1, 1]}>
            <Part geo={g.leg.shaft} mat={m.dark} />
            <Part geo={g.leg.thongs} mat={m.leather} />
            <Part geo={g.leg.cuff} mat={m.hide} />
            <Part geo={g.leg.fur} mat={m.fur} />
            <Part geo={g.leg.trousers} mat={m.under} />
          </group>
        </group>
      ))}

      {/* Skirts stay with the legs so torso twist never shears them */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.skirts.mail} mat={m.mail} />
        <Part geo={g.skirts.tunic} mat={m.wool} />
        <Part geo={g.skirts.leather} mat={m.leather} />
        <Part geo={g.skirts.iron} mat={m.iron} />
        <Part geo={g.skirts.tabard} mat={m.tabard} />
        <Part geo={g.skirts.bronze} mat={m.bronze} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Part geo={g.torso.base} mat={m.under} />
        <Part geo={g.torso.plates} mat={m.plates} />
        <Part geo={g.torso.iron} mat={m.iron} />
        <Part geo={g.torso.bronze} mat={m.bronze} />
        <Part geo={g.torso.leather} mat={m.leather} />
        <mesh geometry={g.torso.glow} material={m.glow} />
        <Part geo={g.pelt.hide} mat={m.hide} />
        <Part geo={g.pelt.lining} mat={m.dark} />
        <Part geo={g.pelt.fur} mat={m.fur} />
        <Part geo={g.pelt.pins} mat={m.bronze} />

        {/* The joint stays put; the head inside it sits lower and 10% larger */}
        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <group position={[0, HEAD_DROP, 0]} scale={HEAD_SIZE}>
            <Part geo={g.head.skin} mat={m.skin} />
            <mesh geometry={g.head.lids} material={m.skin} receiveShadow />
            <mesh geometry={g.head.eyes} material={m.eye} />
            <mesh geometry={g.head.iris} material={m.iris} />
            <mesh geometry={g.head.pupil} material={m.pupil} />
            <Part geo={g.head.beard} mat={m.hair} />
            <Part geo={g.head.clasps} mat={m.bronze} />
            <Part geo={g.crown.iron} mat={m.iron} />
            <Part geo={g.crown.bronze} mat={m.bronze} />
            <Part geo={g.crown.horn} mat={m.horn} />
            <mesh geometry={g.crown.glow} material={m.glow} />
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.315, 0.53, 0]} ref={joint('offShoulder')}>
          {upperArm(g.arm)}
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            {lowerArm(g.arm)}
            <Part geo={g.open} mat={m.dark} position={[0, -0.245, 0]} />
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.315, 0.53, 0.04]}>
          {upperArm(g.armR)}
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            {lowerArm(g.armR)}
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <Part geo={g.fist} mat={m.dark} position={[0, 0.015, 0.012]} scale={1.02} />
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <Part geo={g.sword.edge} mat={m.steel} />
                <Part geo={g.sword.iron} mat={m.iron} />
                <Part geo={g.sword.bronze} mat={m.bronze} />
                <Part geo={g.sword.grip} mat={m.leather} />
                <mesh geometry={g.sword.glow} material={m.glow} />
                <FrostVapor isPhase2={isPhase2} />
                <pointLight color="#58bdf5" intensity={isPhase2 ? 5 : 1.6} distance={4.8} decay={1.8} position={[0, 0.72, 0]} />
                {/* Blade trail anchors */}
                <object3D position={[0, 0.16, 0]} ref={joint('bladeBase')} />
                <object3D position={[0, 1.34, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
