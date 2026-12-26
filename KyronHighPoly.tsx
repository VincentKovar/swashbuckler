/**
 * Commander Kyron: the final duelist. Dark titanium plate over a ribbed
 * pressure suit, with an officer's coat-tail, a cape of light and a plasma
 * plume. In Phase II his back fins open and a halo ignites behind him.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * costume can change freely without affecting combat timing.
 */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {ball, ellipsoid, smax} from './IsoldeHighPoly';
import {atHeight, patch, raise} from './KaelHighPoly';
import type {KnightJointRefs} from './SirAldricHighPoly';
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
  smin,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';

const TAU = Math.PI * 2;
const HEAD_SIZE = 1.08;
const HEAD_DROP = -0.05;

type Geo = THREE.BufferGeometry;
type Bin = Record<'plate' | 'steel' | 'gold' | 'glow', Geo[]>;
const newBin = (): Bin => ({plate: [], steel: [], gold: [], glow: []});
/** Both sides of a set of parts built for +X. */
const both = (parts: Geo[]) => parts.flatMap((p) => [p, mirrorX(p)]);
const torus = (r: number, w: number, at: Vec3, rot: Vec3 = [0, 0, 0], seg = 48) =>
  place(new THREE.TorusGeometry(r, w, 10, seg), at, rot);

// ---------------------------------------------------------------------------
// Armor plates
// ---------------------------------------------------------------------------

/** A plate lying on a loft. Edges are angles and heights, so shapes can taper. */
interface Plate {
  left: (t: number) => number;
  right: (t: number) => number;
  top: (s: number) => number;
  bottom: (s: number) => number;
  /** How far the face stands off the body. */
  up: number;
  /** Extra height across the face, for ridges and swells. */
  crown?: (s: number, t: number) => number;
  tone?: number;
}

const flat = (n: number) => () => n;
/** Crowds grid lines toward the edges, so the rolled rim stays crisp. */
const crowd = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);

const onPlate = (o: LoftOptions, p: Plate, s: number, t: number, up = p.up) => {
  const a = THREE.MathUtils.lerp(p.left(t), p.right(t), s);
  const y = THREE.MathUtils.lerp(p.top(s), p.bottom(s), t);
  return loftPoint(raise(o, up + (p.crown?.(s, t) ?? 0)), a, atHeight(o, y));
};

function plate(o: LoftOptions, p: Plate, ns = 22, nt = 18) {
  const tone = p.tone ?? 1;
  return patch((s0, t0) => {
    const [s, t] = [crowd(s0), crowd(t0)];
    const edge = Math.max(Math.abs(2 * s - 1), Math.abs(2 * t - 1));
    return onPlate(o, p, s, t, -0.004 + (p.up + 0.004) * (1 - edge ** 26));
  }, ns, nt, [0.7, 0.7], (s0, t0) => {
    const edge = Math.max(Math.abs(2 * crowd(s0) - 1), Math.abs(2 * crowd(t0) - 1));
    return tone * (1 - 0.6 * smoothstep(0.93, 1, edge));
  });
}

/** Line along part of a plate's edge: s and t each run from one value to another. */
const edging = (o: LoftOptions, p: Plate, from: [number, number], to: [number, number], r: number, up = 0) =>
  sweep(Array.from({length: 19}, (_, i) => {
    const q = i / 18;
    return onPlate(o, p, from[0] + (to[0] - from[0]) * q, from[1] + (to[1] - from[1]) * q, p.up + up);
  }), () => r, {seg: 40, sides: 7});

/** Tube along a body surface through [angle, height] points. */
const conduit = (o: LoftOptions, pts: [number, number][], r: number, up: number) =>
  sweep(pts.map(([a, y]) => loftPoint(raise(o, up), a, atHeight(o, y))), () => r, {seg: 36, sides: 8});

// ---------------------------------------------------------------------------
// Legs (built for the +X side)
// ---------------------------------------------------------------------------

const ribs = (n: number, depth: number) => ({
  disp: (_a: number, v: number) => depth * Math.sin(v * n) ,
  shade: (_a: number, v: number) => 0.72 + 0.28 * Math.sin(v * n),
});

function buildLeg() {
  const b = newBin();
  const shin: LoftOptions = {
    rings: [[-0.05, 0.036, 0.042, 0.043], [0.01, 0.039, 0.044, 0.047], [0.09, 0.047, 0.048, 0.058], [0.19, 0.057, 0.055, 0.073], [0.27, 0.059, 0.058, 0.07], [0.345, 0.058, 0.062, 0.061]],
    nu: 44, nv: 50,
  };
  const thigh: LoftOptions = {
    rings: [[0.32, 0.056, 0.06, 0.058], [0.4, 0.062, 0.066, 0.064], [0.47, 0.071, 0.076, 0.073], [0.57, 0.08, 0.087, 0.087], [0.68, 0.087, 0.093, 0.095], [0.77, 0.08, 0.086, 0.088]],
    nu: 48, nv: 70,
  };
  // Greave: a keeled front plate over two calf plates
  const keel = (s: number) => 0.007 * Math.exp(-(((s - 0.5) / 0.13) ** 2));
  const greave: Plate = {
    left: (t) => -1.12 + 0.2 * t, right: (t) => 1.12 - 0.2 * t,
    top: (s) => 0.31 + 0.028 * Math.sin(Math.PI * s), bottom: (s) => 0.035 - 0.02 * Math.sin(Math.PI * s), up: 0.011, crown: keel,
  };
  b.plate.push(plate(shin, greave, 34, 24));
  b.gold.push(edging(shin, greave, [0.03, 0.02], [0.97, 0.02], 0.0026));
  for (const s of [1, -1]) {
    b.steel.push(plate(shin, {left: flat(s > 0 ? 1.2 : -2.95), right: flat(s > 0 ? 2.95 : -1.2), top: flat(0.285), bottom: (q) => 0.09 + 0.02 * Math.cos(q * TAU), up: 0.008, tone: 0.75}));
    b.glow.push(conduit(shin, [[s * 0.42, 0.265], [s * 0.38, 0.2], [s * 0.36, 0.11]], 0.0026, 0.0125));
  }
  // Knee cop with a side disc
  b.plate.push(place(loft({
    rings: [[-0.052, 0.05, 0.03, 0.02], [-0.03, 0.064, 0.05, 0.024], [0, 0.069, 0.06, 0.028], [0.034, 0.062, 0.049, 0.024], [0.058, 0.047, 0.026, 0.018]],
    arc: [-1.65, 1.65], nu: 44, nv: 24, thick: 0.005, pow: 2.3, disp: (a, v) => 0.006 * bump(a, 0.24) * Math.sin(Math.PI * v),
  }), [0, 0.375, 0.031]));
  b.gold.push(ball(0.0085, [0, 0.375, 0.098], [1, 1.5, 0.6]));
  for (const s of [1, -1]) b.steel.push(place(loft({rings: [[0, 0.03, 0.03, 0.03], [0.007, 0.03, 0.03, 0.03], [0.011, 0.02, 0.02, 0.02], [0.012, 0, 0, 0]], nu: 32, nv: 14}), [s * 0.062, 0.375, 0.008], [0, 0, -s * Math.PI / 2]));
  // Cuisse: outer and front plates with a lit seam between them
  const front: Plate = {left: flat(-0.72), right: flat(0.5), top: (s) => 0.7 + 0.03 * s, bottom: (s) => 0.45 - 0.02 * Math.sin(Math.PI * s), up: 0.011, crown: (s) => 0.003 * Math.sin(Math.PI * s)};
  const outer: Plate = {left: flat(0.62), right: flat(2.2), top: flat(0.735), bottom: (s) => 0.46 + 0.05 * s, up: 0.012, crown: (s) => 0.004 * Math.sin(Math.PI * s)};
  b.plate.push(plate(thigh, front), plate(thigh, outer));
  b.steel.push(plate(thigh, {left: flat(2.3), right: flat(3.9), top: flat(0.68), bottom: flat(0.47), up: 0.008, tone: 0.75}));
  b.glow.push(conduit(thigh, [[0.56, 0.7], [0.56, 0.6], [0.56, 0.48]], 0.0028, 0.0075));
  b.gold.push(edging(thigh, front, [0.03, 0.98], [0.97, 0.98], 0.0024));
  // Boot, built heel to toe and laid flat: overlapping lames over the toes
  const step = (v: number) => (v > 0.12 && v < 0.62 ? 0.0045 * (((v - 0.12) * 12) % 1) : 0);
  const boot: LoftOptions = {
    rings: [[-0.182, 0, 0, 0], [-0.176, 0.024, 0.012, 0.018], [-0.145, 0.037, 0.024, 0.02], [-0.095, 0.043, 0.036, 0.02], [-0.045, 0.041, 0.056, 0.018], [0, 0.041, 0.08, 0.018], [0.04, 0.041, 0.086, 0.02], [0.062, 0.031, 0.075, 0.02], [0.07, 0, 0.035, 0.015]],
    nu: 48, nv: 90, pow: 2.6, disp: (a, v) => (Math.abs(a) < 1.9 ? step(v) : 0), shade: (a, v) => (Math.abs(a) < 1.9 ? 0.62 + 90 * step(v) : 0.7),
  };
  return {
    suit: merge(loft({...shin, ...ribs(120, 0.0015)}), loft({...thigh, ...ribs(150, 0.0018)})),
    plate: merge(...b.plate), steel: merge(...b.steel), gold: merge(...b.gold), glow: merge(...b.glow),
    boot: place(loft(boot), [0, 0.036, 0], [-Math.PI / 2, 0, 0]),
    sole: place(loft({rings: boot.rings.map(([y, x]) => [y, x > 0 ? x + 0.004 : 0, x > 0 ? 0.007 : 0, x > 0 ? 0.007 : 0]), nu: 32, nv: 30, pow: 3.2}), [0, 0.01, 0], [-Math.PI / 2, 0, 0]),
  };
}

// ---------------------------------------------------------------------------
// Hips: tassets in front, coat-tail behind
// ---------------------------------------------------------------------------

function buildHips() {
  const b = newBin();
  const ring = (y: number, x: number): number[] => [y, x, x * 0.8, x * 0.84];
  const hip: LoftOptions = {rings: [ring(-0.32, 0.26), ring(-0.2, 0.243), ring(-0.08, 0.214), ring(0.02, 0.186), ring(0.08, 0.17)], nu: 120, nv: 40};
  // Three lames down each front thigh, and two over each hip
  for (let i = 0; i < 3; i++) {
    const p: Plate = {
      left: (t) => 0.16 + 0.03 * t, right: (t) => 1.02 - 0.04 * i - 0.03 * t,
      top: flat(0.045 - i * 0.07), bottom: (s) => -0.05 - i * 0.072 - 0.022 * Math.sin(Math.PI * s ** 0.8), up: 0.02 - i * 0.0045, crown: (s) => 0.004 * Math.sin(Math.PI * s),
    };
    b.plate.push(plate(hip, p, 24, 14));
    if (i === 2) b.gold.push(edging(hip, p, [0.03, 0.98], [0.97, 0.98], 0.003));
    b.glow.push(conduit(hip, [[0.3, -0.005 - i * 0.07], [0.3, -0.035 - i * 0.07]], 0.0032, 0.022 - i * 0.0045));
  }
  for (let i = 0; i < 2; i++) {
    const p: Plate = {left: flat(1.08), right: flat(1.95), top: flat(0.04 - i * 0.085), bottom: (s) => -0.075 - i * 0.09 - 0.018 * Math.sin(Math.PI * s), up: 0.018 - i * 0.005, crown: (s) => 0.004 * Math.sin(Math.PI * s)};
    b.steel.push(plate(hip, {...p, tone: 0.85}, 20, 14));
    b.gold.push(edging(hip, p, [0.03, 0.98], [0.97, 0.98], 0.0024));
  }
  // Officer's coat-tail, split behind, with lit piping
  const fold = (a: number, v: number) => (1 - v) * 0.022 * Math.sin((a - Math.PI) * 8 + 0.8) + (1 - v) ** 2 * 0.02;
  const tail: LoftOptions = {
    rings: [[-0.62, 0.32, 0.2, 0.33, -0.012], [-0.42, 0.292, 0.2, 0.29, -0.01], [-0.2, 0.252, 0.19, 0.235, -0.004], [0, 0.202, 0.16, 0.176, 0], [0.06, 0.186, 0.15, 0.16, 0]],
    nu: 60, nv: 40, thick: 0.005, uv: 4, disp: fold, shade: (a, v) => 0.8 + 0.2 * Math.sin((a - Math.PI) * 8 + 0.8) * (1 - v),
  };
  const half: LoftOptions = {...tail, arc: [1.5, Math.PI - 0.05], lift: (a, v) => (1 - v) ** 3 * -0.07 * smoothstep(1.4, 3, a)};
  const hem = Array.from({length: 30}, (_, i) => loftPoint(raise(half, 0.001), 1.5 + (1.59 * i) / 29, 0));
  const side = (a: number) => Array.from({length: 20}, (_, i) => loftPoint(raise(half, 0.001), a, i / 19));
  return {
    under: loft({...hip, rings: hip.rings.map((r) => r.map((n, i) => (i ? n * 0.86 : n))), ...ribs(70, 0.002)}),
    cloth: merge(...both([loft(half)])),
    piping: merge(...both([sweep(hem, () => 0.0036, {seg: 80, sides: 7}), sweep(side(1.5), () => 0.0036, {seg: 60, sides: 7})])),
    plate: merge(...both(b.plate)), steel: merge(...both(b.steel)), gold: merge(...both(b.gold)), glow: merge(...both(b.glow)),
  };
}

// ---------------------------------------------------------------------------
// Torso
// ---------------------------------------------------------------------------

const body: LoftOptions = {
  rings: [
    [0.0, 0.17, 0.132, 0.128], [0.08, 0.166, 0.13, 0.124], [0.16, 0.172, 0.134, 0.126], [0.26, 0.192, 0.147, 0.134],
    [0.36, 0.216, 0.158, 0.142], [0.46, 0.243, 0.152, 0.144], [0.56, 0.244, 0.112, 0.124], [0.61, 0.158, 0.092, 0.106], [0.67, 0.078, 0.072, 0.082],
  ],
  nu: 90, nv: 90, ...ribs(190, 0.0016),
};
const smoothBody: LoftOptions = {...body, disp: undefined, shade: undefined};
const REACTOR_Y = 0.445;

function buildTorso() {
  const b = newBin();
  // Breastplate halves curve round the reactor and meet in a keel
  const round = (y: number) => 0.012 + 0.29 * Math.sqrt(Math.max(0, 1 - ((y - REACTOR_Y) / 0.072) ** 2));
  const breast: Plate = {
    left: (t) => round(0.575 - 0.245 * t), right: (t) => 1.22 - 0.1 * t,
    top: (s) => 0.575 - 0.075 * s ** 3, bottom: (s) => 0.33 + 0.045 * s ** 1.5, up: 0.021,
    crown: (s, t) => 0.013 * Math.sin(Math.PI * Math.min(1, s * 1.1)) * Math.sin(Math.PI * (0.15 + 0.8 * t)),
  };
  b.plate.push(plate(smoothBody, breast, 44, 44));
  b.gold.push(edging(smoothBody, breast, [0.02, 0.985], [0.97, 0.985], 0.0034), edging(smoothBody, breast, [0.05, 0.015], [0.95, 0.015], 0.003));
  // Raised overplate with a lit lower edge
  const over: Plate = {left: (t) => 0.5 + 0.12 * t, right: (t) => 1.12 - 0.1 * t, top: (s) => 0.545 - 0.055 * s ** 2, bottom: (s) => 0.455 + 0.02 * s, up: 0.036, crown: (s) => 0.004 * Math.sin(Math.PI * s)};
  b.steel.push(plate(smoothBody, over, 26, 16));
  b.glow.push(edging(smoothBody, over, [0.04, 1.03], [0.96, 1.03], 0.0036, -0.004));
  // Lit channels run from the reactor to the flanks and up to the collar
  b.glow.push(
    conduit(smoothBody, [[0.36, 0.415], [0.62, 0.395], [0.95, 0.4]], 0.0036, 0.034),
    conduit(smoothBody, [[0.05, 0.312], [0.3, 0.322], [0.62, 0.342], [1.05, 0.352]], 0.003, 0.012),
  );
  // Side plates close the gap below the arm
  b.steel.push(plate(smoothBody, {left: flat(1.24), right: flat(1.98), top: flat(0.44), bottom: flat(0.13), up: 0.014, crown: (_s, t) => 0.0035 * Math.sin(t * 40), tone: 0.75}, 14, 60));
  // Yoke plates run from the collar out to the shoulder
  const yoke: Plate = {left: flat(0.14), right: flat(3.0), top: flat(0.628), bottom: (s) => 0.566 + 0.012 * Math.cos(s * TAU), up: 0.015, crown: (s, t) => 0.006 * Math.sin(Math.PI * t) * Math.sin(Math.PI * s)};
  b.plate.push(plate(smoothBody, yoke, 50, 14));
  b.gold.push(edging(smoothBody, yoke, [0.03, 0.96], [0.97, 0.96], 0.0026));
  // Housing for the back fins
  b.steel.push(place(loft({rings: [[-0.085, 0.024, 0.02, 0.012], [-0.06, 0.042, 0.03, 0.026], [0.05, 0.05, 0.032, 0.03], [0.085, 0.03, 0.02, 0.014]], nu: 40, nv: 20, pow: 3.4}), [0.1, 0.45, -0.163], [0.08, 0, 0.3]));
  // Shoulder blades
  b.plate.push(plate(smoothBody, {left: flat(2.02), right: flat(2.98), top: (s) => 0.5 + 0.07 * s, bottom: (s) => 0.27 - 0.05 * s, up: 0.022, crown: (s, t) => 0.008 * Math.sin(Math.PI * s) * Math.sin(Math.PI * t)}, 26, 26));

  const mid = newBin();
  // Belly lames point down like a duelist's peascod doublet
  for (let i = 0; i < 4; i++) {
    const p: Plate = {
      left: flat(-1.2 + 0.03 * i), right: flat(1.2 - 0.03 * i), top: (s) => 0.335 - i * 0.056 - 0.012 * bump(s - 0.5, 0.12),
      bottom: (s) => 0.268 - i * 0.056 + 0.022 * (Math.abs(2 * s - 1) ** 1.4) - 0.024 * bump(s - 0.5, 0.12), up: 0.0135 - i * 0.001,
      crown: (s) => 0.007 * Math.exp(-(((s - 0.5) / 0.07) ** 2)),
    };
    (i % 2 ? mid.plate : mid.steel).push(plate(smoothBody, {...p, tone: i % 2 ? 1 : 0.85}, 60, 12));
  }
  // Spine: stacked vertebrae with lit gaps
  for (let i = 0; i < 9; i++) {
    const y = 0.13 + i * 0.05;
    const at = loftPoint(smoothBody, Math.PI, atHeight(smoothBody, y));
    mid.steel.push(place(loft({rings: [[-0.02, 0.02, 0.01, 0.012], [-0.008, 0.031, 0.012, 0.022], [0.012, 0.027, 0.012, 0.02], [0.02, 0.016, 0.01, 0.01]], nu: 24, nv: 12, pow: 2.6}), [0, y, at.z - 0.004]));
    mid.glow.push(ball(0.0055, [0, y + 0.025, at.z - 0.017], [1.8, 0.6, 1]));
  }

  // Reactor: stacked rings, iris blades and a bright lens
  const z = loftPoint(smoothBody, 0, atHeight(smoothBody, REACTOR_Y)).z;
  const face = (g: Geo) => g.rotateX(Math.PI / 2 - 0.05).translate(0, REACTOR_Y, z + 0.012);
  mid.steel.push(face(loft({rings: [[-0.02, 0.07, 0.07, 0.07], [0.012, 0.069, 0.069, 0.069], [0.02, 0.063, 0.063, 0.063], [0.021, 0.055, 0.055, 0.055], [0.01, 0.05, 0.05, 0.05]], nu: 64, nv: 26})));
  mid.gold.push(face(place(new THREE.TorusGeometry(0.0655, 0.0028, 10, 64), [0, 0.0185, 0], [Math.PI / 2, 0, 0])));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    mid.steel.push(face(sweep([[Math.sin(a) * 0.053, 0.014, Math.cos(a) * 0.053], [Math.sin(a + 0.35) * 0.04, 0.019, Math.cos(a + 0.35) * 0.04], [Math.sin(a + 0.85) * 0.027, 0.0215, Math.cos(a + 0.85) * 0.027]], (t) => 0.0042 * (1 - 0.5 * t), {seg: 14, sides: 7})));
  }
  const lens = face(loft({rings: [[0.004, 0.051, 0.051, 0.051], [0.009, 0.045, 0.045, 0.045], [0.0125, 0.022, 0.022, 0.022], [0.014, 0, 0, 0]], nu: 40, nv: 24, shade: (_a, v) => 0.12 + 1.15 * smoothstep(0.2, 1, v) ** 2}));

  // Gorget: three rising collars, so no neck shows under the helm
  for (let i = 0; i < 3; i++) {
    const r = 0.122 - i * 0.013;
    const o: LoftOptions = {rings: [[0.585 + i * 0.034, r + 0.018, r * 0.86, r * 0.98, -0.004], [0.615 + i * 0.034, r, r * 0.84, r * 0.92, -0.004], [0.635 + i * 0.034, r - 0.004, r * 0.84, r * 0.9, -0.004]], nu: 64, nv: 10, thick: 0.006, lift: (a) => -0.026 * bump(a, 0.55)};
    (i === 1 ? mid.steel : mid.plate).push(loft(o));
    if (i === 2) mid.gold.push(loftRim(o, 1, 0.0032));
  }
  // Belt with a six-pointed command star
  const belt: LoftOptions = {rings: [[0.012, 0.19, 0.152, 0.15], [0.04, 0.193, 0.156, 0.152], [0.08, 0.186, 0.15, 0.146]], nu: 100, nv: 8, thick: 0.008, pow: 2.2};
  mid.steel.push(loft(belt));
  mid.gold.push(loftRim(belt, 0, 0.0036), loftRim(belt, 1, 0.0036));
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * TAU;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.4) continue;
    const p = loftPoint(raise(belt, 0.002), a, 0.5);
    mid.plate.push(place(loft({rings: [[-0.022, 0.018, 0.009, 0.004], [0.022, 0.018, 0.009, 0.004], [0.022, 0, 0, 0]], nu: 20, nv: 6, pow: 4}), p.toArray() as Vec3, [0, a, 0]));
  }
  const buckle = (g: Geo) => g.rotateX(Math.PI / 2).translate(0, 0.045, 0.16);
  mid.plate.push(buckle(loft({rings: [[-0.004, 0.045, 0.045, 0.045], [0.008, 0.045, 0.045, 0.045], [0.013, 0.038, 0.038, 0.038], [0.013, 0, 0, 0]], nu: 6, nv: 14})));
  mid.gold.push(buckle(star(0.032, 0.0125, 0.006, 6).rotateX(-Math.PI / 2).translate(0, 0.013, 0)));
  // Rank chevrons on his left breast
  const chest = (x: number, y: number) => loftPoint(raise(smoothBody, 0.0425), x, atHeight(smoothBody, y));
  for (let i = 0; i < 3; i++) mid.gold.push(sweep([chest(0.68, 0.525 - i * 0.017), chest(0.78, 0.515 - i * 0.017), chest(0.88, 0.525 - i * 0.017)], () => 0.0027, {seg: 20, sides: 6}));

  const join = (k: keyof Bin) => merge(...both(b[k]), ...mid[k]);
  return {lens, suit: loft(body), plate: join('plate'), steel: join('steel'), gold: join('gold'), glow: join('glow')};
}

/** Flat star facing +Z, with bevelled edges. */
function star(outer: number, inner: number, depth: number, points: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const [a, r] = [(i / (points * 2)) * TAU, i % 2 ? inner : outer];
    if (i) shape.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    else shape.moveTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {depth: depth * 0.4, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: outer * 0.06, bevelSegments: 1});
}

// ---------------------------------------------------------------------------
// Arms (built for the +X side)
// ---------------------------------------------------------------------------

function buildArm(grand: boolean) {
  const b = newBin();
  const upper: LoftOptions = {rings: [[-0.3, 0.046, 0.05, 0.05], [-0.2, 0.054, 0.058, 0.058], [-0.1, 0.061, 0.066, 0.065], [-0.02, 0.062, 0.07, 0.07], [0.03, 0.044, 0.056, 0.056], [0.05, 0, 0, 0]], nu: 44, nv: 60};
  const lower: LoftOptions = {rings: [[-0.25, 0.037, 0.039, 0.039], [-0.16, 0.043, 0.046, 0.046], [-0.08, 0.052, 0.055, 0.055], [-0.02, 0.05, 0.053, 0.053], [0.03, 0.043, 0.046, 0.046], [0.055, 0.02, 0.022, 0.022]], nu: 44, nv: 60};
  // Pauldron: lames fan down the arm, larger on the cape side
  const k = grand ? 1.12 : 1;
  for (let i = 3; i >= 0; i--) {
    const drop = i * 0.036;
    const o: LoftOptions = {
      rings: i
        ? [[-0.06 - drop, 0.079 * k - i * 0.002, 0.083 * k, 0.083 * k], [-0.02 - drop, 0.077 * k, 0.082 * k, 0.082 * k], [0.02 - drop, 0.068 * k, 0.075 * k, 0.075 * k]]
        : [[-0.045, 0.094 * k, 0.098 * k, 0.098 * k], [-0.02, 0.09 * k, 0.095 * k, 0.095 * k], [0.03, 0.074 * k, 0.08 * k, 0.08 * k], [0.066, 0.042 * k, 0.046 * k, 0.046 * k], [0.08, 0, 0, 0]],
      arc: i ? [-0.45, Math.PI + 0.45] : undefined, nu: 60, nv: i ? 8 : 26, thick: 0.005,
      lift: (a, v) => (i ? -0.012 : -0.022) * (1 - v) * Math.sin(a), disp: (a, v) => (i ? 0 : 0.007 * bump(a - Math.PI / 2, 0.2) * Math.sin(Math.PI * Math.min(1, v * 1.2))),
      shade: (_a, v) => (i ? 0.75 + 0.25 * (1 - v) : 1),
    };
    (i % 2 ? b.steel : b.plate).push(loft(o));
    if (i === 0) b.gold.push(loftRim(o, 0, 0.0036));
    if (i === 3) b.glow.push(loftRim({...o, nu: 90}, 0, 0.0024));
  }
  if (grand) b.gold.push(place(star(0.026, 0.0105, 0.006, 6), [0.106, 0.004, 0], [0, Math.PI / 2, 0]));
  b.plate.push(plate(upper, {left: flat(0.35), right: flat(2.8), top: flat(-0.12), bottom: (s) => -0.235 - 0.02 * Math.sin(Math.PI * s), up: 0.01}, 26, 14));

  const f = newBin();
  // Elbow cop with a lit hub
  f.steel.push(place(loft({rings: [[-0.004, 0.044, 0.044, 0.044], [0.012, 0.044, 0.044, 0.044], [0.022, 0.034, 0.034, 0.034], [0.023, 0.018, 0.018, 0.018]], nu: 40, nv: 16}), [0.043, 0, 0], [0, 0, -Math.PI / 2]));
  f.gold.push(torus(0.038, 0.0028, [0.0585, 0, 0], [0, Math.PI / 2, 0]));
  f.glow.push(ball(0.017, [0.061, 0, 0], [0.45, 1, 1]));
  // Vambrace: outer blade plate, inner plate and a lit channel
  const guard: Plate = {left: (t) => 0.3 + 0.25 * t, right: (t) => 2.84 - 0.25 * t, top: (s) => -0.04 + 0.022 * Math.sin(Math.PI * s), bottom: flat(-0.215), up: 0.012, crown: (s, t) => 0.009 * bump(s - 0.5, 0.13) * (1 - 0.5 * t)};
  f.plate.push(plate(lower, guard, 32, 20));
  f.steel.push(plate(lower, {left: flat(-2.7), right: flat(0.18), top: flat(-0.06), bottom: flat(-0.205), up: 0.008, tone: 0.75}, 24, 14));
  f.gold.push(edging(lower, guard, [0.03, 0.02], [0.97, 0.02], 0.0026));
  for (const a of [0.95, 2.2]) f.glow.push(conduit(lower, [[a, -0.075], [a, -0.13], [a, -0.19]], 0.0026, 0.0135));
  const cuff: LoftOptions = {rings: [[-0.246, 0.05, 0.053, 0.053], [-0.225, 0.054, 0.057, 0.057], [-0.206, 0.048, 0.051, 0.051]], nu: 40, nv: 8};
  f.steel.push(loft(cuff));
  f.gold.push(loftRim(cuff, 0, 0.0024));
  const all = (bin: Bin) => Object.fromEntries(Object.entries(bin).map(([n, p]) => [n, merge(...p)])) as Record<keyof Bin, Geo>;
  return {
    upper: {suit: loft({...upper, ...ribs(130, 0.0015)}), ...all(b)},
    lower: {suit: loft({...lower, ...ribs(120, 0.0015)}), ...all(f)},
  };
}

const flipArm = (arm: ReturnType<typeof buildArm>) => {
  const flip = (part: Record<string, Geo>) => Object.fromEntries(Object.entries(part).map(([k, g]) => [k, mirrorX(g)]));
  return {upper: flip(arm.upper), lower: flip(arm.lower)} as typeof arm;
};

// ---------------------------------------------------------------------------
// Helm
// ---------------------------------------------------------------------------

/** Height of the visor's middle line: it sweeps up toward the temples. */
const visorLine = (x: number) => 0.018 + 0.42 * Math.max(0, x - 0.008);

function helmField(sx: number, y: number, z: number) {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.045, -0.012], [0.098, 0.108, 0.119]);
  // Narrow faceplate drawn to a chin, with flared cheek guards
  d = smin(d, capsule(x, y, z, [0, 0.0, 0.05], [0, -0.085, 0.062], 0.062, 0.03), 0.045);
  d = smin(d, capsule(x, y, z, [0.07, -0.01, 0.02], [0.042, -0.092, 0.05], 0.03, 0.016), 0.02);
  d = smin(d, ellipsoid(x, y, z, [0, -0.055, -0.035], [0.077, 0.06, 0.077]), 0.03);
  // Brow ledge, following the visor
  const above = y - visorLine(x);
  if (z > -0.01) d -= 0.0055 * Math.exp(-(((above - 0.021) / 0.009) ** 2)) * smoothstep(-0.01, 0.03, z);
  // Central keel down the faceplate
  if (z > 0 && y < 0.012) d -= 0.006 * Math.exp(-((x / 0.009) ** 2)) * smoothstep(0.012, -0.01, y);
  // Visor slot
  const slot = Math.max(Math.abs(above) - (0.0135 - 0.05 * Math.max(0, x - 0.05)), 0.0 - z, x - 0.089);
  d = smax(d, -Math.max(slot, -(d + 0.013)), 0.0022);
  // Panel lines
  const line = Math.min(
    Math.abs(z + 0.012 - 0.5 * (y - 0.05)) + (y < 0.03 ? 1 : 0),
    Math.abs(x - 0.046 + 0.12 * Math.max(0, -z)) + (y < 0.06 ? 1 : 0),
    Math.abs(y - 0.012) + (z > -0.02 ? 1 : 0),
  );
  d += 0.0022 * Math.exp(-((line / 0.0016) ** 2));
  return d;
}

/** Point on the front of the helm, lifted off it by `up`. */
function onFace(x: number, y: number, up: number) {
  let z = 0.15;
  for (let i = 0; i < 40; i++) z -= Math.max(0, helmField(x, y, z)) * 0.75;
  const e = 0.002;
  const n = new THREE.Vector3(helmField(x + e, y, z) - helmField(x - e, y, z), helmField(x, y + e, z) - helmField(x, y - e, z), helmField(x, y, z + e) - helmField(x, y, z - e)).normalize();
  return new THREE.Vector3(x, y, z).addScaledVector(n, up);
}

function buildHead() {
  const b = newBin();
  const helm = sdfMesh(helmField, [-0.115, -0.13, -0.145], [0.115, 0.17, 0.135], 0.00235, 4);
  const p = helm.getAttribute('position');
  const c = helm.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)];
    // Darker inside the slot, warm wear along the brow
    const deep = z > 0 ? bump(y - visorLine(x), 0.013) * smoothstep(0.1, 0.07, x) : 0;
    // The faceplate is paler steel than the dark skull
    const pale = 1 + 1.15 * smoothstep(-0.002, -0.01, y - visorLine(x) + 0.018) * smoothstep(0.02, 0.035, z);
    c.setXYZ(i, ...([1, 1, 1].map((n) => n * pale * (1 - 0.8 * deep)) as Vec3));
  }
  // Visor: a lit band set back in the slot, brightest over each eye
  const slotAt = (s: number, t: number) => {
    const sx = (2 * s - 1) * 0.086;
    const x = Math.abs(sx);
    const y = visorLine(x) + (0.5 - t) * 0.034;
    let z = 0.14;
    for (let i = 0; i < 44; i++) {
      const d = ellipsoid(x, y, z, [0, 0.045, -0.012], [0.098, 0.108, 0.119]);
      const e = smin(d, capsule(x, y, z, [0, 0.0, 0.05], [0, -0.085, 0.062], 0.062, 0.03), 0.045);
      z -= (e + 0.0065) * 0.7;
    }
    return new THREE.Vector3(sx, y, z);
  };
  const visor = patch(slotAt, 60, 8, [1, 1], (s, t) => {
    const x = Math.abs(2 * s - 1);
    return (0.16 + 1.1 * bump(x - 0.42, 0.17)) * (0.25 + 0.75 * Math.sin(Math.PI * t) ** 1.5);
  });
  // Crest socket from brow to nape, holding the plume
  const comb = Array.from({length: 17}, (_, i) => {
    const a = 0.95 - (i / 16) * 2.9;
    return new THREE.Vector3(0, 0.045 + Math.cos(a) * 0.1065, -0.012 + Math.sin(a) * 0.1175);
  });
  b.steel.push(sweep(comb, (t) => 0.0125 * Math.sin(Math.PI * (0.12 + 0.76 * t)) ** 0.6, {seg: 60, sides: 12, flat: 1.35}));
  for (const s of [1, -1]) {
    b.gold.push(sweep(comb.map((q) => new THREE.Vector3(s * 0.0125, q.y + 0.001, q.z)), () => 0.0024, {seg: 60, sides: 7}));
    // Ear housings with a swept fin
    b.steel.push(place(loft({rings: [[0, 0.033, 0.033, 0.033], [0.012, 0.033, 0.033, 0.033], [0.018, 0.025, 0.025, 0.025], [0.018, 0.012, 0.012, 0.012]], nu: 40, nv: 16}), [s * 0.091, 0.008, -0.022], [0, 0, -s * Math.PI / 2]));
    b.gold.push(torus(0.0285, 0.0026, [s * 0.1065, 0.008, -0.022], [0, Math.PI / 2, 0]));
    b.glow.push(ball(0.0115, [s * 0.108, 0.008, -0.022], [0.4, 1, 1]));
    b.plate.push(sweep([[s * 0.1, 0.018, -0.03], [s * 0.112, 0.05, -0.068], [s * 0.11, 0.098, -0.122], [s * 0.1, 0.135, -0.172]], (t) => 0.0155 * (1 - t) ** 0.7 + 0.0008, {seg: 40, sides: 12, flat: 0.34}));
    b.gold.push(sweep([0.003, 0.02, 0.038, 0.056, 0.074].map((x) => onFace(s * x, visorLine(x) + 0.0215, 0.0006)), (t) => 0.0026 * (1 - 0.45 * t), {seg: 40, sides: 7}));
    // Raised louvres over the mouth, with a lit line on the cheek
    for (let i = 0; i < 4; i++) b.steel.push(sweep([0.012, 0.022, 0.033 - i * 0.002].map((x) => onFace(s * x, -0.03 - i * 0.0125 + 0.4 * (x - 0.012), 0.0004)), () => 0.0031, {seg: 16, sides: 8}));
    b.glow.push(sweep([[0.056, 0.008], [0.055, -0.02], [0.044, -0.056]].map(([x, y]) => onFace(s * x, y, 0)), () => 0.0019, {seg: 24, sides: 7}));
  }
  b.gold.push(place(star(0.0125, 0.0048, 0.004, 4), [0, 0.076, 0.1065], [-0.35, 0, 0], [0.75, 1.5, 1]));
  // Throat, hidden behind the gorget
  const neck = loft({rings: [[-0.2, 0.062, 0.062, 0.066, -0.02], [-0.06, 0.06, 0.06, 0.064, -0.02]], nu: 36, nv: 30, ...ribs(60, 0.002)});
  const all = Object.fromEntries(Object.entries(b).map(([n, g]) => [n, merge(...g)])) as Record<keyof Bin, Geo>;
  return {helm: merge(helm, all.plate), steel: all.steel, gold: all.gold, glow: all.glow, visor, neck};
}

// ---------------------------------------------------------------------------
// Plasma rapier, in the grip's local space with the blade along +Y
// ---------------------------------------------------------------------------

function buildSword() {
  const grip: LoftOptions = {rings: [[-0.105, 0.0165, 0.0165, 0.0165], [-0.04, 0.0185, 0.018, 0.018], [0.028, 0.0165, 0.016, 0.016]], nu: 28, nv: 80, disp: (_a, v) => 0.0014 * Math.sin(v * 95), shade: (_a, v) => 0.7 + 0.3 * Math.sin(v * 95)};
  const steel: Geo[] = [
    // Emitter throat
    loft({rings: [[0.026, 0.02, 0.02, 0.02], [0.034, 0.031, 0.028, 0.028], [0.05, 0.033, 0.029, 0.029], [0.066, 0.026, 0.024, 0.024], [0.098, 0.021, 0.02, 0.02], [0.106, 0.0165, 0.0165, 0.0165], [0.092, 0.0125, 0.0125, 0.0125]], nu: 40, nv: 40}),
    loft({rings: [[-0.16, 0, 0, 0], [-0.157, 0.012, 0.012, 0.012], [-0.146, 0.022, 0.022, 0.022], [-0.13, 0.025, 0.025, 0.025], [-0.114, 0.019, 0.019, 0.019], [-0.104, 0.0175, 0.0175, 0.0175]], nu: 8, nv: 30}),
  ];
  const gold: Geo[] = [torus(0.0325, 0.0034, [0, 0.043, 0], [Math.PI / 2, 0, 0]), torus(0.019, 0.003, [0, -0.106, 0], [Math.PI / 2, 0, 0]), torus(0.0215, 0.0026, [0, 0.098, 0], [Math.PI / 2, 0, 0])];
  const glow: Geo[] = [ball(0.0125, [0, -0.156, 0], [1, 0.8, 1])];
  for (const s of [1, -1]) {
    // Blade prongs hold the plasma either side
    steel.push(sweep([[s * 0.027, 0.05, 0], [s * 0.034, 0.1, 0], [s * 0.029, 0.16, 0], [s * 0.0235, 0.215, 0]], (t) => 0.0088 * (1 - t) ** 0.6 + 0.0008, {seg: 40, sides: 10, flat: 0.6}));
    // Swept quillons with vents in their tips
    steel.push(sweep([[s * 0.022, 0.042, 0], [s * 0.066, 0.036, 0.002], [s * 0.102, 0.05, 0.004]], (t) => 0.0105 * (1 - 0.25 * t), {seg: 40, sides: 12, flat: 0.75}));
    gold.push(torus(0.0095, 0.0026, [s * 0.104, 0.0515, 0.004], [Math.PI / 2, 0, s * -0.45], 24));
    glow.push(ball(0.0072, [s * 0.105, 0.0535, 0.004]));
  }
  // Swept rings guard the hand, as on a musketeer's rapier
  for (const [w, up, r] of [[0.058, 0.0, 0.0052], [0.05, -0.036, 0.0046], [0.036, 0.024, 0.0042]] as const) {
    steel.push(sweep([[0.032, 0.04, 0.004], [w, 0.03 + up * 0.6, -0.03], [w * 0.55, 0.018 + up, -0.056], [-w * 0.2, 0.014 + up, -0.06], [-w * 0.85, 0.026 + up * 0.6, -0.036], [-0.032, 0.04, 0.004]], () => r, {seg: 70, sides: 10}));
  }
  gold.push(sweep([[0.006, 0.02, -0.057], [0.004, -0.03, -0.062], [0.002, -0.085, -0.05], [0, -0.122, -0.018]], (t) => 0.005 * (1 - 0.3 * t), {seg: 40, sides: 10}));
  const taper = (r: number, y0: number, y1: number): LoftOptions => ({
    rings: [[y0, r, r * 0.72, r * 0.72], [y0 + 0.08, r * 0.98, r * 0.7, r * 0.7], [y1 - 0.2, r * 0.8, r * 0.58, r * 0.58], [y1 - 0.05, r * 0.52, r * 0.4, r * 0.4], [y1, 0, 0, 0]], nu: 20, nv: 60,
  });
  return {
    grip: loft(grip), steel: merge(...steel), gold: merge(...gold), glow: merge(...glow),
    core: loft(taper(0.0075, 0.095, 1.26)), sheath: loft(taper(0.024, 0.1, 1.285)),
    // The player's blade is a little shorter
    coreShort: loft(taper(0.007, 0.095, 1.12)), sheathShort: loft(taper(0.021, 0.1, 1.145)),
    vent: loft({rings: [[0, 0.006, 0.006, 0.006], [0.03, 0.0095, 0.0095, 0.0095], [0.1, 0, 0, 0]], nu: 14, nv: 16}),
    collar: merge(torus(0.037, 0.0042, [0, 0, 0], [Math.PI / 2, 0, 0]), ...[0, 1, 2, 3].map((i) => place(new THREE.OctahedronGeometry(0.0085, 0), [Math.cos((i * Math.PI) / 2) * 0.0385, 0, Math.sin((i * Math.PI) / 2) * 0.0385], [0, 0, 0], [1, 1.6, 1]))),
  };
}

// ---------------------------------------------------------------------------
// Back: fins, halo, cape and plume
// ---------------------------------------------------------------------------

/** One fin pointing up +Y from its hinge: a metal spar and a vane of light. */
function buildFin() {
  return {
    spar: merge(
      sweep([[0, -0.02, 0], [0.006, 0.1, -0.006], [0.004, 0.24, -0.016], [-0.012, 0.36, -0.03]], (t) => 0.0145 * (1 - t) ** 0.6 + 0.001, {seg: 40, sides: 10, flat: 0.5}),
      ball(0.019, [0, 0, 0]),
    ),
    vane: patch((s, t) => new THREE.Vector3(0.012 + s * 0.05 * Math.sin(Math.PI * (0.15 + 0.8 * (1 - t))) - 0.014 * (1 - t) ** 3, 0.05 + (1 - t) * 0.3, -0.008 - 0.02 * (1 - t)), 4, 16, [1, 1], (s, t) => (1 - s) * (0.4 + 0.6 * t)),
  };
}

function buildHalo() {
  const lit: Geo[] = [];
  const frame: Geo[] = [];
  const arc = (r: number, a0: number, a1: number, w: number) =>
    sweep(Array.from({length: 16}, (_, i) => {
      const a = a0 + ((a1 - a0) * i) / 15;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
    }), () => w, {seg: 40, sides: 6});
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    lit.push(arc(0.46, a + 0.09, a + TAU / 6 - 0.09, 0.0085));
    frame.push(arc(0.5, a + 0.2, a + TAU / 6 - 0.2, 0.0045));
    lit.push(place(new THREE.OctahedronGeometry(0.024, 0), [Math.cos(a) * 0.475, Math.sin(a) * 0.475, 0], [0, 0, a], [2.4, 0.7, 0.6]));
  }
  return merge(...lit, ...frame);
}

/** Cape of light from his left shoulder. u runs across it and v downward. */
function buildCape() {
  const drape: LoftOptions = {
    rings: [[-0.5, 0.42, 0.24, 0.4, -0.03], [-0.2, 0.4, 0.22, 0.35, -0.03], [0.1, 0.36, 0.2, 0.29, -0.025], [0.36, 0.33, 0.18, 0.23, -0.015], [0.5, 0.3, 0.16, 0.19, -0.005], [0.585, 0.2, 0.13, 0.15, 0]],
  };
  const geo = patch((s, t) => loftPoint(drape, 1.72 + s * 1.62, 1 - t), 40, 50, [1, 1]);
  return geo;
}

/** Ribbons standing along the crest; uv.x is a ribbon's width, uv.y root to tip. */
function buildPlume() {
  const quills: Geo[] = [];
  for (let i = 0; i < 9; i++) {
    const q = i / 8;
    const a = 0.62 - q * 1.75;
    const root = new THREE.Vector3(0, 0.045 + Math.cos(a) * 0.108, -0.012 + Math.sin(a) * 0.119);
    const len = 0.17 + 0.12 * Math.sin(Math.PI * (0.2 + 0.75 * q));
    const at = (t: number, w: number, side: number) => {
      // Rises from the crest, then streams back and falls like a feather
      const y = root.y + len * (Math.cos(a) * 0.75 * t + 0.25 * t - 0.85 * t * t * q);
      const z = root.z + len * (Math.sin(a) * 0.5 * t - 1.35 * t * t - 0.25 * t);
      return new THREE.Vector3(side * (0.004 + 0.022 * t) + w * 0.006, y + w * 0.019 * Math.sin(Math.PI * (0.18 + 0.8 * t)), z + w * 0.012);
    };
    for (const side of [-1, 1]) quills.push(patch((s, t) => at(t, 2 * s - 1, side), 4, 14, [1, 1], () => 0.55 + 0.45 * ((i * 7 + side) % 3) * 0.5));
  }
  return merge(...quills);
}

// ---------------------------------------------------------------------------

function buildAll() {
  return {
    leg: buildLeg(), hips: buildHips(), torso: buildTorso(),
    arm: buildArm(true), armR: flipArm(buildArm(false)),
    head: buildHead(), sword: buildSword(), fin: buildFin(), halo: buildHalo(), cape: buildCape(), plume: buildPlume(),
    fist: (() => {
      const {glove, plates} = buildGauntletFist();
      return {glove: glove.applyMatrix4(FIST_TO_HANGING_ARM), plates: plates.applyMatrix4(FIST_TO_HANGING_ARM)};
    })(),
    open: buildGauntletOpen(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;
export function getKyronGeometry() {
  cached ??= buildAll();
  return cached;
}

/** Smooth noise shared by the plasma shaders. */
const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

const plasma = (vertex: string, fragment: string) =>
  new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, power: {value: 0}},
    vertexShader: `uniform float time; uniform float power; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vTone;
      attribute vec3 color; ${NOISE}
      void main() {
        vUv = uv; vTone = color.r;
        vec3 p = position;
        ${vertex}
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float time; uniform float power; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vTone; ${NOISE}
      void main() { ${fragment} }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });

/** Rim-lit sheath with sparks running up the blade. */
const plasmaSheath = (low: Vec3, high: Vec3) =>
  plasma(
    'float y = p.y; p.xz *= 1.0 + (0.1 + 0.16 * power) * (noise(vec2(y * 26.0 - time * 9.0, time * 5.0)) - 0.3);',
    `float rim = pow(abs(dot(vN, vV)), 1.5);
     float run = noise(vec2(vUv.x * 5.0, vUv.y * 7.0 - time * 7.0));
     vec3 c = mix(vec3(${low.map((n) => n.toFixed(2)).join()}), vec3(${high.map((n) => n.toFixed(2)).join()}), run * rim);
     gl_FragColor = vec4(c * rim * (0.75 + 0.5 * run) * (1.0 + 0.55 * power), 1.0);`,
  );

/** The player's borrowed blade for the final bout: the same hilt, burning gold. */
export function PlayerPlasmaRapier() {
  const g = useMemo(() => getKyronGeometry().sword, []);
  const m = useMemo(() => ({
    steel: forged('#a3b0bd', 0.27), gold: forged('#d8ab58', 0.24),
    grip: new THREE.MeshPhysicalMaterial({color: '#2a2320', roughness: 0.6, vertexColors: true}),
    glow: new THREE.MeshBasicMaterial({color: [1.7, 0.95, 0.12] as any}), core: new THREE.MeshBasicMaterial({color: [3.2, 2.5, 1.1] as any}),
    sheath: plasmaSheath([0.72, 0.36, 0.01], [1.7, 0.95, 0.1]),
  }), []);
  const collar = useRef<THREE.Mesh>(null);
  useFrame(({clock}) => {
    m.sheath.uniforms.time.value = clock.getElapsedTime();
    if (collar.current) collar.current.rotation.y = clock.getElapsedTime() * 4.2;
  });
  return (
    <group>
      <mesh geometry={g.grip} material={m.grip} />
      <mesh geometry={g.steel} material={m.steel} />
      <mesh geometry={g.gold} material={m.gold} />
      <mesh geometry={g.glow} material={m.glow} />
      <mesh ref={collar} geometry={g.collar} material={m.gold} position={[0, 0.082, 0]} />
      <mesh geometry={g.coreShort} material={m.core} />
      <mesh geometry={g.sheathShort} material={m.sheath} renderOrder={8} />
      <pointLight color="#ffd27a" intensity={2.4} distance={4.5} decay={1.8} position={[0, 0.55, 0]} />
    </group>
  );
}

function useKyronMaterials() {
  return useMemo(() => ({
    plate: forged('#7c8da2', 0.27, {side: THREE.DoubleSide}),
    steel: forged('#a3b0bd', 0.27, {side: THREE.DoubleSide}),
    gold: forged('#d8ab58', 0.24),
    suit: new THREE.MeshPhysicalMaterial({color: '#1a2029', roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5, vertexColors: true}),
    cloth: new THREE.MeshPhysicalMaterial({color: '#1c2a36', roughness: 0.85, sheen: 0.9, sheenRoughness: 0.45, sheenColor: new THREE.Color('#3f7a78'), vertexColors: true, side: THREE.DoubleSide}),
    glow: new THREE.MeshBasicMaterial({vertexColors: false}),
    visor: new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}),
    lens: new THREE.MeshBasicMaterial({vertexColors: true}),
    core: new THREE.MeshBasicMaterial(),
    sheath: plasmaSheath([0, 0.62, 0.17], [0.06, 1.5, 0.5]),
    cape: plasma(
      `float hang = uv.y * uv.y;
       p += normal * (0.05 + 0.035 * power) * hang * sin(time * (2.1 + 2.0 * power) - uv.y * 5.5 + uv.x * 7.0);
       p.z -= (0.05 + 0.1 * power) * hang; p.y += 0.03 * power * hang * sin(time * 3.0 + uv.x * 9.0);`,
      `float fold = 0.5 + 0.5 * sin(vUv.x * 21.0 + 1.5 * sin(vUv.y * 4.0 - time * 1.2));
       float scan = 0.78 + 0.22 * smoothstep(0.35, 0.65, abs(fract(vUv.y * 30.0 - time * 0.35) - 0.5) * 2.0);
       vec2 g = vec2(vUv.x * 13.0, vUv.y * 20.0); g.x += step(1.0, mod(g.y, 2.0)) * 0.5;
       vec2 cell = abs(fract(g) - 0.5);
       float net = smoothstep(0.42, 0.49, max(cell.x, cell.y));
       float burn = noise(vec2(vUv.x * 9.0, vUv.y * 5.0 + time * 0.9));
       float hem = 1.0 - smoothstep(0.55, 1.0, vUv.y + (burn - 0.5) * 0.5);
       float side = max(smoothstep(0.05, 0.0, vUv.x), smoothstep(0.95, 1.0, vUv.x));
       float body = 0.13 + 0.3 * fold * fold + 0.16 * net + 0.95 * side + 0.7 * smoothstep(0.05, 0.0, vUv.y);
       vec3 c = mix(vec3(0.03, 0.62, 0.36), vec3(0.16, 1.05, 0.62), fold);
       gl_FragColor = vec4(c * body * hem * scan * (0.62 + 0.6 * power), 1.0);`,
    ),
    plume: plasma(
      `float t = uv.y; p.x += 0.016 * t * sin(time * 5.0 + t * 7.0 + vTone * 20.0);
       p.y += (0.05 * power + 0.008 * sin(time * 6.0 + vTone * 30.0)) * t; p.z -= 0.055 * power * t;`,
      `float lick = noise(vec2(vUv.x * 3.0 + vTone * 9.0, vUv.y * 5.0 - time * 3.4));
       float w = 1.0 - abs(vUv.x * 2.0 - 1.0);
       float a = smoothstep(0.0, 0.55, w) * smoothstep(1.0, 0.25, vUv.y + (lick - 0.5) * 0.55);
       vec3 c = mix(vec3(0.5, 1.7, 1.0), vec3(0.03, 0.9, 0.42), smoothstep(0.0, 0.6, vUv.y));
       gl_FragColor = vec4(c * a * vTone * (0.6 + 0.75 * power), 1.0);`,
    ),
    vane: plasma('', `float run = noise(vec2(vUv.x * 3.0, vUv.y * 6.0 + time * 4.0));
       gl_FragColor = vec4(mix(vec3(0.01, 0.8, 0.26), vec3(0.12, 1.7, 0.6), vTone) * vTone * (0.6 + 0.6 * run) * (0.35 + 1.5 * power), 1.0);`),
    halo: new THREE.MeshBasicMaterial({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),
  }), []);
}

type Mats = ReturnType<typeof useKyronMaterials>;

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: Geo; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

/** Suit, armor, trim and lights for one limb or section. */
function Armor({g, m}: {g: {suit?: Geo; plate: Geo; steel: Geo; gold: Geo; glow: Geo}; m: Mats}) {
  return (
    <>
      {g.suit && <Part geo={g.suit} mat={m.suit} />}
      <Part geo={g.plate} mat={m.plate} />
      <Part geo={g.steel} mat={m.steel} />
      <Part geo={g.gold} mat={m.gold} />
      <mesh geometry={g.glow} material={m.glow} />
    </>
  );
}

export function KyronHighPolyRig({
  swordArmRef,
  jointsRef,
  isPhase2 = false,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
  isPhase2?: boolean;
}) {
  const g = useMemo(getKyronGeometry, []);
  const m = useKyronMaterials();
  const fins = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const collar = useRef<THREE.Mesh>(null);
  const vents = useRef<THREE.Group>(null);
  const power = useRef(0);
  useLayoutEffect(() => {
    m.core.color.setRGB(...((isPhase2 ? [1.9, 4.2, 2.5] : [1.0, 2.9, 1.6]) as Vec3));
  }, [m, isPhase2]);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    const want = isPhase2 ? 1 : 0;
    power.current += (want - power.current) * (1 - Math.exp(-3.2 * Math.min(delta, 0.05)));
    const p = power.current;
    for (const mat of [m.sheath, m.cape, m.plume, m.vane]) {
      mat.uniforms.time.value = t;
      mat.uniforms.power.value = p;
    }
    // Reactor light breathes slowly, then races once the overdrive starts
    const beat = 1 + (0.09 + 0.08 * p) * Math.sin(t * (2.2 + 5 * p));
    m.glow.color.setRGB((0.02 + 0.06 * p) * beat, (1.0 + 1.3 * p) * beat, (0.36 + 0.36 * p) * beat);
    m.visor.color.setRGB((0.05 + 0.2 * p) * beat, (1.7 + 1.6 * p) * beat, (0.62 + 0.45 * p) * beat);
    m.lens.color.copy(m.visor.color);
    m.halo.color.setRGB(0.05 * p, 2.3 * p * beat, 0.62 * p);
    fins.current?.children.forEach((f, i) => {
      const [side, k] = [i < 3 ? 1 : -1, i % 3];
      const open = 0.16 + k * 0.1 + p * (0.22 + k * 0.36) + 0.02 * Math.sin(t * 1.7 + k);
      f.rotation.set(-0.2 - 0.1 * k, side < 0 ? Math.PI : 0, -open);
      f.scale.setScalar(1 + 0.4 * p);
    });
    if (halo.current) {
      halo.current.visible = p > 0.02;
      halo.current.scale.setScalar(0.4 + 0.6 * p);
      halo.current.rotation.z = t * 0.5;
    }
    if (collar.current) collar.current.rotation.y = t * (4.2 + 5.3 * p);
    vents.current?.children.forEach((v, i) => {
      v.visible = p > 0.05;
      v.scale.set(p, p * (0.85 + 0.25 * Math.sin(t * 31 + i * 2)), p);
    });
  });
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };

  return (
    <group>
      {/* Legs, planted at y = 0 */}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.135, 0, side < 0 ? 0.05 : -0.055]} rotation={[0, side * 0.26, 0]} scale={[1.14, 1, 1.1]}>
          <Part geo={g.leg.boot} mat={m.plate} />
          <Part geo={g.leg.sole} mat={m.suit} />
          <group position={[0, 0.092, 0]} rotation={[side < 0 ? -0.045 : 0.05, 0, side * 0.05]} scale={[side, 1, 1]}>
            <Armor g={g.leg} m={m} />
          </group>
        </group>
      ))}

      {/* Hips stay with the legs so torso twist never shears them */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.hips.under} mat={m.suit} />
        <Part geo={g.hips.cloth} mat={m.cloth} />
        <mesh geometry={g.hips.piping} material={m.glow} />
        <Armor g={g.hips} m={m} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Armor g={g.torso} m={m} />
        <mesh geometry={g.torso.lens} material={m.lens} />
        <mesh geometry={g.cape} material={m.cape} renderOrder={5} />
        <group ref={fins}>
          {[1, -1].flatMap((side) => [0, 1, 2].map((k) => (
            <group key={`${side}${k}`} position={[side * (0.075 + k * 0.024), 0.5 - k * 0.055, -0.185 - k * 0.006]}>
              <Part geo={g.fin.spar} mat={m.steel} />
              <mesh geometry={g.fin.vane} material={m.vane} renderOrder={5} />
            </group>
          )))}
        </group>
        <mesh ref={halo} geometry={g.halo} material={m.halo} position={[0, 0.8, -0.3]} renderOrder={4} visible={false} />

        {/* The joint stays put; the helm inside it sits lower and slightly larger */}
        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <group position={[0, HEAD_DROP, 0]} scale={HEAD_SIZE}>
            <Part geo={g.head.neck} mat={m.suit} />
            <Part geo={g.head.helm} mat={m.plate} />
            <Part geo={g.head.steel} mat={m.steel} />
            <Part geo={g.head.gold} mat={m.gold} />
            <mesh geometry={g.head.glow} material={m.glow} />
            <mesh geometry={g.head.visor} material={m.visor} />
            <mesh geometry={g.plume} material={m.plume} renderOrder={6} />
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.315, 0.53, 0]} ref={joint('offShoulder')}>
          <Armor g={g.arm.upper} m={m} />
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            <Armor g={g.arm.lower} m={m} />
            <group position={[0, -0.245, 0]}>
              <Part geo={g.open.glove} mat={m.suit} />
              <Part geo={g.open.plates} mat={m.plate} />
            </group>
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.315, 0.53, 0.04]}>
          <Armor g={g.armR.upper} m={m} />
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            <Armor g={g.armR.lower} m={m} />
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <group position={[0, 0.015, 0.012]}>
                <Part geo={g.fist.glove} mat={m.suit} />
                <Part geo={g.fist.plates} mat={m.plate} />
              </group>
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <Part geo={g.sword.grip} mat={m.suit} />
                <Part geo={g.sword.steel} mat={m.steel} />
                <Part geo={g.sword.gold} mat={m.gold} />
                <mesh geometry={g.sword.glow} material={m.glow} />
                <mesh ref={collar} geometry={g.sword.collar} material={m.steel} position={[0, 0.082, 0]} castShadow />
                <mesh geometry={g.sword.core} material={m.core} />
                <mesh geometry={g.sword.sheath} material={m.sheath} renderOrder={7} />
                <group ref={vents}>
                  {[1, -1].map((s) => (
                    <mesh key={s} geometry={g.sword.vent} material={m.sheath} position={[s * 0.106, 0.054, 0.004]} rotation={[0, 0, -s * 0.75]} renderOrder={7} visible={false} />
                  ))}
                </group>
                <pointLight color="#5fe0a0" intensity={isPhase2 ? 6 : 2.6} distance={6.2} decay={1.6} position={[0, 0.72, 0]} />
                {/* Blade trail anchors */}
                <object3D position={[0, 0.12, 0]} ref={joint('bladeBase')} />
                <object3D position={[0, 1.28, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
