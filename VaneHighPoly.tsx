/**
 * Captain Vane: a one-eyed corsair sculpted in code.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * costume can change freely without affecting combat timing.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {ball, buildLeg, ellipsoid, hairTexture, seam, smax} from './IsoldeHighPoly';
import {getSailCanvasMaps} from './PbrMaterials';
import {buildPlume, type KnightJointRefs} from './SirAldricHighPoly';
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
  place,
  sdfMesh,
  seededRandom,
  smin,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';

const TAU = Math.PI * 2;
/** Angle from the front (0) to the back (PI), whichever way round. */
const fromFront = (a: number) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

/** Flat strap laid along a path of [angle, ring position] over a loft. */
function strap(o: LoftOptions, path: (u: number) => [number, number], halfWidth: number, lift: (a: number) => number) {
  const seg = 70;
  const across = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const at = (u: number, off = 0) => {
    const [a, v] = path(u);
    return loftPoint({...o, disp: (b, w) => (o.disp?.(b, w) ?? 0) + lift(b) + off}, a, v);
  };
  const edges: THREE.Vector3[][] = [[], []];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const p = at(u);
    const along = at(Math.min(1, u + 0.01)).sub(at(Math.max(0, u - 0.01))).normalize();
    const out = at(u, 0.01).sub(p).normalize();
    const side = along.clone().cross(out).normalize();
    for (let k = 0; k <= across; k++) {
      const s = (k / across) * 2 - 1;
      const q = p.clone().addScaledVector(side, s * halfWidth).addScaledVector(out, 0.003 * (1 - s ** 4));
      pos.push(q.x, q.y, q.z);
      uv.push(s * halfWidth * 6, u * 5);
      if (k === 0) edges[0].push(q);
      if (k === across) edges[1].push(q);
      if (i < seg && k < across) {
        const n = i * (across + 1) + k;
        index.push(n, n + 1, n + across + 1, n + 1, n + across + 2, n + across + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return merge(g, ...edges.map((e) => sweep(e, () => 0.0034, {seg: 90, sides: 7, uv: 6})));
}

/** Square buckle with a tongue, facing +Z. */
const buckle = (w: number, h: number, r: number) =>
  merge(
    sweep([[-w, h, 0], [w, h, 0], [w, -h, 0], [-w, -h, 0]], () => r, {closed: true, seg: 48, sides: 9}),
    sweep([[-w, 0, 0.002], [w * 1.1, 0, 0.004]], () => r * 0.7, {seg: 4, sides: 8}),
    ...[[w, h], [w, -h], [-w, h], [-w, -h]].map(([x, y]) => ball(r * 1.7, [x, y, 0])),
  );

// ---------------------------------------------------------------------------
// Coat and torso
// ---------------------------------------------------------------------------

const BODY: number[][] = [
  [0.0, 0.168, 0.128, 0.122], [0.08, 0.166, 0.128, 0.12], [0.16, 0.172, 0.132, 0.122], [0.26, 0.19, 0.143, 0.128],
  [0.36, 0.212, 0.154, 0.138], [0.46, 0.238, 0.147, 0.142], [0.565, 0.252, 0.108, 0.124], [0.606, 0.178, 0.09, 0.106], [0.655, 0.076, 0.07, 0.08],
];
/** How far each side of center the coat hangs open. */
const OPEN = 0.5;

function buildCoat() {
  const pleat = (a: number, v: number) =>
    (1 - v) * (0.02 * Math.sin(a * 9 + 0.4) + 0.007 * Math.sin(a * 21 + 1)) * smoothstep(0.75, 1.15, fromFront(a));
  const skirt = (side: 1 | -1): LoftOptions => ({
    rings: [
      [-0.6, 0.335, 0.27, 0.35], [-0.45, 0.306, 0.25, 0.315], [-0.28, 0.262, 0.214, 0.258],
      [-0.12, 0.234, 0.18, 0.206], [0.02, 0.2, 0.15, 0.152], [0.09, 0.178, 0.138, 0.131],
    ],
    arc: side > 0 ? [OPEN, Math.PI + 0.02] : [-Math.PI - 0.02, -OPEN],
    nu: 140, nv: 48, uv: 3.2,
    disp: pleat,
    lift: (a, v) => (1 - v) ** 2 * (0.03 * (1 - smoothstep(0.45, 1.3, fromFront(a))) - 0.009 * Math.sin(a * 9)),
    shade: (a, v) => (0.82 + 0.2 * Math.sin(a * 9 + 0.4) * (1 - v)) * (0.72 + 0.28 * smoothstep(1, 0.75, v)) * (0.78 + 0.22 * smoothstep(0, 0.1, v)),
  });
  const outer: THREE.BufferGeometry[] = [];
  const lining: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const o = skirt(side);
    outer.push(loft(o));
    lining.push(loft({...o, disp: (a, v) => pleat(a, v) - 0.005, shade: () => 0.6}));
    brass.push(loftRim({...o, nu: 280}, 0, 0.0036), seam(o, () => side * OPEN, 0, 1, 0.0036));
    // Turned-back front corner shows the lining
    const facing: LoftOptions = {
      ...o, arc: side > 0 ? [OPEN, OPEN + 0.34] : [-OPEN - 0.34, -OPEN], nu: 24,
      disp: (a, v) => pleat(a, v) + 0.005 + 0.006 * Math.sin(((fromFront(a) - OPEN) / 0.34) * Math.PI),
      shade: () => 0.9,
    };
    lining.push(loft(facing));
    brass.push(seam(facing, () => side * (OPEN + 0.34), 0, 1, 0.0024));
    // Pocket flap with three buttons
    const flap: LoftOptions = {
      rings: [[-0.2, 0.251, 0.199, 0.234], [-0.15, 0.241, 0.188, 0.217], [-0.09, 0.227, 0.174, 0.196]],
      arc: side > 0 ? [1.12, 1.98] : [-1.98, -1.12], nu: 40, nv: 10, thick: 0.004, uv: 4,
      disp: (a) => 0.021 + 0.004 * Math.sin(a * 9 + 0.4),
      lift: (a, v) => (1 - v) * -0.014 * Math.abs(Math.sin((fromFront(a) - 1.12) * 7.3)),
    };
    outer.push(loft(flap));
    brass.push(loftRim(flap, 0, 0.0026));
    for (const a of [1.28, 1.55, 1.82]) {
      const p = loftPoint({...flap, disp: () => 0.027}, side * a, 0.42);
      brass.push(ball(0.0095, p.toArray() as Vec3));
    }
  }
  return {outer: merge(...outer), lining: merge(...lining), brass: merge(...brass)};
}

function buildTorso() {
  /** Open neck of the shirt: 1 well inside the V, 0 outside. */
  const vee = (a: number, v: number) => smoothstep(0.05, -0.05, fromFront(a) - 0.95 * (v - 0.5));
  const muscle = (a: number, v: number) =>
    0.009 * bump(fromFront(a) - 0.45, 0.34) * bump(v - 0.58, 0.1) - 0.006 * bump(a, 0.1) * bump(v - 0.62, 0.16);
  const chest = loft({
    rings: BODY, nu: 72, nv: 50, disp: (a, v) => muscle(a, v) - 0.005,
    shade: (a, v) => 0.86 - 0.4 * bump(a, 0.09) * bump(v - 0.6, 0.2) - 0.3 * smoothstep(0.93, 1, v),
  });
  const shirtShape: LoftOptions = {
    rings: BODY, nu: 200, nv: 90, uv: 6,
    disp: (a, v) => muscle(a, v) + 0.003 - 0.026 * vee(a, v) + 0.0042 * Math.sin(a * 17 + Math.sin(v * 9) * 1.6) * (1 - 0.4 * v),
    shade: (a, v) => 0.86 + 0.14 * Math.sin(a * 17 + Math.sin(v * 9) * 1.6),
  };
  // Gathered edge of the open neck, with a hanging lace
  const linen: THREE.BufferGeometry[] = [loft(shirtShape)];
  for (const s of [1, -1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const v = 0.5 + 0.47 * (i / 16);
      pts.push(loftPoint({rings: BODY, disp: (a, w) => muscle(a, w) + 0.005}, s * (0.95 * (v - 0.5) + 0.015), v));
    }
    linen.push(sweep(pts, (t) => 0.0065 + 0.0016 * Math.sin(t * 40), {seg: 70, sides: 9, uv: 6}));
  }
  const cords = merge(...[1, -1].map((s) => {
    const p = loftPoint({rings: BODY, disp: () => 0.012}, s * 0.06, 0.55);
    return sweep([[p.x, p.y, p.z], [p.x + s * 0.012, p.y - 0.05, p.z + 0.006], [p.x + s * 0.004, p.y - 0.12, p.z + 0.004]], () => 0.0021, {seg: 20, sides: 6});
  }));

  const drape = (a: number, v: number) =>
    0.012 + 0.0028 * Math.sin(v * 26 + Math.sin(a * 2) * 2.2) * bump(v - 0.25, 0.25) - 0.004 * bump(Math.abs(fromFront(a) - 1.75), 0.1) * v;
  const coat: LoftOptions = {
    rings: BODY, arc: [OPEN, TAU - OPEN], nu: 150, nv: 80, thick: 0.007, uv: 3.2,
    disp: drape,
    shade: (a, v) => (0.78 + 0.22 * smoothstep(0, 0.3, v)) * (1 - 0.35 * bump(fromFront(a) - 1.6, 0.3)) * (0.95 + 18 * (drape(a, v) - 0.012)),
  };
  const leather = [loft(coat)];
  const lining: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [
    seam(coat, () => Math.PI, 0.06, 0.9, 0.0018),
    ...[1, -1].map((s) => seam(coat, (v) => Math.PI + s * (0.75 - 0.15 * v), 0.06, 0.86, 0.002)),
  ];
  for (const side of [1, -1]) {
    // Broad lapel, buttoned back over the chest
    const widest = (v: number) => 0.16 + 0.42 * smoothstep(0, 0.75, v);
    const lapelRings = [[0.13, 0.17, 0.131, 0.12], ...BODY.slice(3, 7), [0.598, 0.196, 0.097, 0.112]];
    const spread = (a: number, v: number): number => OPEN - 0.06 + (Math.abs(a) - 1) * widest(v);
    // The angle range narrows toward the waist, so each point is bent into place.
    const lapel = loft({
      rings: lapelRings, arc: side > 0 ? [1, 2] : [-2, -1], nu: 30, nv: 44, thick: 0.004, uv: 4,
    });
    const shape = {rings: lapelRings, nu: 30, nv: 44};
    const remapped = (a: number, v: number, lift: number) =>
      loftPoint({...shape, disp: () => 0.02 + lift + 0.009 * Math.sin((Math.abs(a) - 1) * Math.PI)}, side * spread(a, v), v);
    const p = lapel.getAttribute('position');
    const row = 31;
    const single = row * 45;
    for (let j = 0; j <= 44; j++) {
      for (let i = 0; i <= 30; i++) {
        const a = side > 0 ? 1 + i / 30 : -2 + i / 30;
        const q = remapped(a, j / 44, 0);
        p.setXYZ(j * row + i, q.x, q.y, q.z);
      }
    }
    lapel.setIndex(Array.from(lapel.index!.array).slice(0, 30 * 44 * 6));
    lapel.computeVertexNormals();
    // Drop the unused inner shell so only the bent surface remains
    for (let i = single; i < p.count; i++) p.setXYZ(i, p.getX(0), p.getY(0), p.getZ(0));
    lining.push(lapel);
    const edge: THREE.Vector3[] = [];
    for (let i = 0; i <= 26; i++) edge.push(remapped(2, i / 26, 0));
    for (let i = 1; i <= 10; i++) edge.push(remapped(2 - i / 10, 1, 0));
    brass.push(sweep(edge, () => 0.0032, {seg: 110, sides: 8}));
    const inner: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) inner.push(remapped(1, i / 20, 0));
    brass.push(sweep(inner, () => 0.0028, {seg: 60, sides: 8}));
    for (let i = 0; i < 6; i++) {
      const q = remapped(1.8, 0.16 + i * 0.145, 0.006);
      brass.push(ball(0.0095, q.toArray() as Vec3));
    }
  }
  // Tall collar standing open around the hair
  const collar: LoftOptions = {
    rings: [[0.588, 0.2, 0.1, 0.12], [0.615, 0.142, 0.098, 0.122], [0.65, 0.108, 0.098, 0.12], [0.715, 0.116, 0.104, 0.136]],
    arc: [0.72, TAU - 0.72], nu: 90, nv: 24, thick: 0.006, uv: 4,
    lift: (a, v) => -v * v * 0.045 * (1 - smoothstep(0.72, 1.5, fromFront(a))),
    disp: (a, v) => 0.012 + 0.008 * v * smoothstep(1.4, 0.72, fromFront(a)),
    shade: (_a, v) => 0.8 + 0.2 * v,
  };
  leather.push(loft(collar));
  brass.push(loftRim(collar, 1, 0.0032));

  // Silk sash wrapped twice around the waist, belted over
  const sashFold = (a: number, v: number) => 0.0055 * Math.sin(v * 21 + Math.sin(a + 0.6) * 2.4) + 0.002 * Math.sin(v * 47 + a * 3);
  const waist: LoftOptions = {
    rings: [[-0.032, 0.224, 0.172, 0.176], [0.02, 0.215, 0.168, 0.168], [0.075, 0.196, 0.154, 0.148], [0.125, 0.194, 0.154, 0.144], [0.165, 0.184, 0.144, 0.134]],
    nu: 130, nv: 50, uv: 5, disp: sashFold,
    shade: (a, v) => 0.78 + 42 * sashFold(a, v),
  };
  const tail = (x: number, z: number, len: number, turn: number, swing: number) => {
    const fold = (a: number, v: number) => 0.009 * Math.sin(v * 5 + 1) + 0.0075 * Math.sin(Math.sin(a) * 7) * (1 - 0.5 * v);
    return place(loft({
      rings: [[-len, 0.062, 0.007, 0.007], [-len * 0.6, 0.053, 0.009, 0.009], [-len * 0.2, 0.038, 0.012, 0.012], [0, 0.021, 0.014, 0.014]],
      nu: 60, nv: 40, uv: 5, disp: (a, v) => fold(a, v) * 0.5,
      lift: (a, v) => (1 - v) ** 4 * 0.03 * Math.sin(a),
      shade: (a, v) => 0.8 + 16 * fold(a, v),
    }), [x, 0.035, z], [-0.06, turn, swing]);
  };
  const knot = place(sdfMesh((x, y, z) => smin(ellipsoid(x, y, z, [0, 0, 0], [0.034, 0.028, 0.02]), ellipsoid(x, y, z, [0.012, -0.028, 0.002], [0.024, 0.026, 0.015]), 0.01) + 0.002 * Math.sin(x * 260 + y * 120), [-0.05, -0.07, -0.03], [0.05, 0.04, 0.035], 0.0035, 5), [0.108, 0.052, 0.148], [0, 0.5, 0.2]);
  const sash = merge(loft(waist), knot, tail(0.1, 0.152, 0.38, 0.42, 0.06), tail(0.132, 0.144, 0.29, 0.62, 0.16));

  const beltShape: LoftOptions = {rings: [[0.062, 0.203, 0.163, 0.157], [0.09, 0.204, 0.164, 0.157], [0.118, 0.202, 0.162, 0.154]], nu: 90, nv: 6, thick: 0.005, uv: 6};
  brass.push(place(buckle(0.035, 0.036, 0.0052), [-0.012, 0.09, 0.176]));
  // Sword baldric from the right shoulder to the left hip
  const over = (a: number) => 0.016 + 0.024 * smoothstep(0.3, 0.52, fromFront(a)) - 0.018 * smoothstep(1.35, 1.9, fromFront(a));
  const front = strap({rings: BODY}, (u) => [-1.02 + 2.36 * u, 0.83 - 0.69 * u], 0.031, over);
  const back = strap({rings: BODY}, (u) => [-1.02 - (TAU - 2.36) * u, 0.83 - 0.69 * Math.sin((u * Math.PI) / 2)], 0.031, over);
  const at = loftPoint({rings: BODY, disp: (a) => over(a) + 0.006}, -0.33, 0.628);
  brass.push(place(buckle(0.026, 0.038, 0.0046), [at.x, at.y, at.z], [0.12, -0.28, 0.66]));
  for (const u of [0.18, 0.55, 0.66, 0.77]) {
    const q = loftPoint({rings: BODY, disp: (a) => over(a) + 0.004}, -1.02 + 2.36 * u, 0.83 - 0.69 * u);
    brass.push(ball(0.0065, q.toArray() as Vec3, [1, 1, 0.8]));
  }
  return {
    chest, linen: merge(...linen), cords, leather: merge(...leather), lining: merge(...lining), brass: merge(...brass),
    sash, belt: merge(loft(beltShape), front, back),
  };
}

// ---------------------------------------------------------------------------
// Arms (built for the +X side)
// ---------------------------------------------------------------------------

function buildArm() {
  const crease = (a: number, v: number) => 0.0024 * Math.sin(v * 34 + Math.sin(a * 2 + v * 4) * 2.1);
  const upper = loft({
    rings: [[-0.3, 0.052, 0.056, 0.056], [-0.2, 0.058, 0.062, 0.062], [-0.1, 0.066, 0.072, 0.071], [-0.03, 0.069, 0.079, 0.079], [0.018, 0.06, 0.074, 0.074], [0.046, 0.036, 0.05, 0.05], [0.056, 0, 0, 0]],
    nu: 64, nv: 70, uv: 3.2, disp: (a, v) => crease(a, v) * (1 - smoothstep(0.72, 0.95, v)), shade: (a, v) => 0.9 + 60 * crease(a, v),
  });
  const lower = loft({
    rings: [[-0.16, 0.05, 0.053, 0.053], [-0.1, 0.053, 0.056, 0.056], [-0.02, 0.055, 0.058, 0.059], [0.03, 0.048, 0.051, 0.052], [0.055, 0.022, 0.025, 0.025]],
    nu: 60, nv: 50, uv: 3.2, disp: crease, shade: (a, v) => 0.9 + 60 * crease(a, v),
  });
  // Shoulder wing hides the joint however the arm swings
  const wing: LoftOptions = {
    rings: [[-0.08, 0.083, 0.095, 0.095], [-0.045, 0.079, 0.091, 0.091], [0.0, 0.07, 0.084, 0.084], [0.034, 0.05, 0.066, 0.066], [0.054, 0.024, 0.034, 0.034], [0.06, 0, 0, 0]],
    nu: 110, nv: 30, thick: 0.004, uv: 4,
    disp: (a, v) => (1 - v) * 0.003 * Math.sin(a * 8),
    lift: (a, v) => (1 - v) ** 3 * (0.012 * Math.abs(Math.sin(a * 4)) - 0.026 * Math.sin(a)),
    shade: (_a, v) => 0.82 + 0.18 * v,
  };
  // Deep turned-back cuff
  const cuff: LoftOptions = {
    rings: [[-0.212, 0.058, 0.061, 0.061], [-0.17, 0.066, 0.07, 0.07], [-0.12, 0.074, 0.078, 0.078], [-0.08, 0.08, 0.085, 0.085]],
    nu: 80, nv: 20, thick: 0.004, uv: 4,
    lift: (a, v) => v * v * 0.02 * Math.sin(a), disp: (a, v) => 0.0024 * Math.sin(a * 5) * v,
    shade: (_a, v) => 0.8 + 0.2 * v,
  };
  const brass = [loftRim(cuff, 1, 0.003), loftRim(cuff, 0, 0.0026)];
  for (let i = 0; i < 3; i++) brass.push(ball(0.0095, loftPoint({...cuff, disp: () => 0.004}, 0.75 + i * 0.55, 0.55).toArray() as Vec3));
  const ruffle = loft({
    rings: [[-0.248, 0.053, 0.057, 0.057], [-0.225, 0.047, 0.05, 0.05], [-0.2, 0.05, 0.053, 0.053]],
    nu: 150, nv: 14, uv: 6, disp: (a, v) => (1 - v) * 0.0065 * Math.sin(a * 13), shade: (a) => 0.84 + 0.16 * Math.sin(a * 13),
  });
  const wingBrass = merge(loftRim({...wing, nu: 220}, 0, 0.0036), ...[-1, -0.33, 0.33, 1].map((k) => seam(wing, () => Math.PI / 2 + k, 0, 0.84, 0.0024)), ball(0.0115, loftPoint(wing, Math.PI / 2, 0.78).toArray() as Vec3));
  return {upper, wing: loft(wing), wingBrass, lower, cuff: loft(cuff), brass: merge(...brass), ruffle};
}

// ---------------------------------------------------------------------------
// Head
// ---------------------------------------------------------------------------

const EYE: Vec3 = [0.0325, 0.012, 0.0725];

/** Distance to the bare head. The face looks along +Z. */
function headField(sx: number, y: number, z: number) {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 0.045, -0.014], [0.079, 0.089, 0.098]);
  d = smin(d, ellipsoid(x, y, z, [0, -0.016, 0.02], [0.064, 0.09, 0.068]), 0.03);
  // Square jaw and wide chin
  d = smin(d, capsule(x, y, z, [0.057, -0.05, -0.004], [0.017, -0.098, 0.06], 0.019, 0.018), 0.026);
  d = smin(d, capsule(x, y, z, [0.037, -0.012, 0.066], [0.056, 0.0, 0.038], 0.0175, 0.016), 0.018);
  // Heavy brow
  d = smin(d, capsule(x, y, z, [0.008, 0.032, 0.087], [0.05, 0.036, 0.062], 0.0115, 0.0095), 0.014);
  d = smax(d, -(Math.hypot(x - EYE[0], (y - EYE[1]) * 1.5, z - 0.095) - 0.0165), 0.011);
  // Hooked nose
  d = smin(d, capsule(x, y, z, [0, 0.028, 0.086], [0, 0.004, 0.106], 0.0072, 0.0092), 0.011);
  d = smin(d, capsule(x, y, z, [0, 0.004, 0.106], [0, -0.021, 0.107], 0.0088, 0.0092), 0.008);
  d = smin(d, Math.hypot(x - 0.0115, y + 0.0215, z - 0.0955) - 0.0078, 0.007);
  d = smin(d, capsule(x, y, z, [0.002, -0.0485, 0.0885], [0.021, -0.053, 0.078], 0.0038, 0.0018), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.0585, 0.0875], [0.017, -0.0565, 0.0795], 0.0056, 0.0024), 0.008);
  d = smax(d, -capsule(x, y, z, [0, -0.0535, 0.0975], [0.024, -0.0545, 0.082], 0.0016, 0.0009), 0.003);
  // Ears
  d = smin(d, ellipsoid(x, y, z, [0.0815, -0.002, -0.012], [0.008, 0.028, 0.017]), 0.008);
  d = smin(d, capsule(x, y, z, [0, -0.06, -0.018], [0, -0.23, -0.028], 0.051, 0.058), 0.026);
  return d;
}

/** Beard outline seen from the front: negative where hair grows. */
function beardLine(x: number, y: number, z: number) {
  const cheek = y + 0.036 - 0.55 * Math.max(0, x - 0.03) - 0.5 * Math.max(0, 0.055 - z);
  const lips = 0.0135 - Math.hypot(x * 0.55, (y + 0.0545) * 1.25);
  return smax(cheek, z > 0.05 ? lips : -1, 0.006);
}

function buildHead() {
  const skin = sdfMesh(headField, [-0.105, -0.235, -0.135], [0.105, 0.14, 0.13], 0.0033, 4);
  const p = skin.getAttribute('position');
  const c = skin.getAttribute('color');
  // Sunburn over the cheeks and nose, deep-set sockets, shaded neck
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)];
    const lip = z > 0.06 ? smoothstep(1.15, 0.8, Math.hypot(x / 0.025, (y + 0.0545) / 0.0105)) : 0;
    const burn = 0.6 * Math.exp(-((x / 0.055) ** 2) - ((y + 0.008) / 0.024) ** 2) * (z > 0 ? 1 : 0);
    const socket = 0.42 * Math.exp(-(((x - EYE[0]) / 0.019) ** 2) - ((y - EYE[1] - 0.002) / 0.013) ** 2) * (z > 0 ? 1 : 0);
    const lines = 0.12 * smoothstep(0.6, 1, Math.sin(y * 420)) * smoothstep(0.045, 0.07, y) * (z > 0.03 ? 1 : 0);
    const under = (0.6 + 0.4 * smoothstep(-0.14, -0.085, y)) * (1 - socket) * (1 - lines);
    const mix = (warm: number, lips: number) => THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, warm, burn), lips, lip) * under;
    c.setXYZ(i, mix(0.95, 0.66), mix(0.68, 0.34), mix(0.58, 0.32));
  }

  // Full beard: a combed mass with separate locks along the jaw and chin
  const rng = seededRandom(1718);
  const comb = (x: number, y: number) => 0.0016 * Math.sin(x * 640 + y * 90) + 0.0011 * Math.sin(x * 1130 - y * 160);
  const beard: THREE.BufferGeometry[] = [
    sdfMesh((sx, y, z) => {
      const x = Math.abs(sx);
      const face = headField(x, y, z);
      const depth = 0.0085 * smoothstep(0.004, -0.03, beardLine(x, y, z)) + 0.0015;
      let d = smax(face - depth, beardLine(x, y, z), 0.004);
      d = smin(d, ellipsoid(x, y, z, [0, -0.115, 0.066], [0.037, 0.05, 0.03]), 0.022);
      return Math.max(d, -(face + 0.004), -0.012 - z) + comb(sx, y);
    }, [-0.1, -0.18, -0.02], [0.1, 0.01, 0.13], 0.0026, 9),
  ];
  for (let i = 0; i < 74; i++) {
    const s = rng() * 2 - 1;
    const layer = rng();
    const x = s * 0.062;
    const y0 = -0.083 - 0.018 * layer + 0.03 * Math.abs(s) ** 1.6;
    const z0 = 0.096 - 0.052 * Math.abs(s) ** 1.7 - layer * 0.022;
    const len = (0.092 - 0.055 * Math.abs(s) ** 1.3) * (0.75 + rng() * 0.45);
    const bend = (rng() - 0.5) * 0.016;
    beard.push(sweep([
      [x, y0, z0 - 0.006], [x * 0.92 + bend, y0 - len * 0.4, z0 + 0.007], [x * 0.68 + bend * 0.4, y0 - len * 0.78, z0 + 0.002], [x * 0.5 - bend, y0 - len, z0 - 0.006 + bend * 0.4],
    ], (t) => 0.0062 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.7)) ** 0.8 + 0.0004, {seg: 16, sides: 6, uv: 14}));
  }
  for (const s of [1, -1]) {
    // Moustache locks sweep out and curl down past the mouth
    for (let k = 0; k < 7; k++) {
      const o = k * 0.0017;
      beard.push(sweep([
        [s * 0.002, -0.0335 - o, 0.0985 - k * 0.0006], [s * 0.015, -0.0365 - o * 1.2, 0.0985 - o * 0.5], [s * 0.031, -0.049 - o, 0.0855 - o * 0.4],
        [s * (0.041 + 0.002 * k), -0.067 - o, 0.0775], [s * (0.047 + 0.0025 * k), -0.077 + 0.003 * k, 0.0775],
      ], (t) => 0.0044 * Math.sin(Math.PI * (0.16 + t * 0.84)) + 0.0004, {seg: 26, sides: 7, uv: 14}));
    }
    // Eyebrows
    for (let k = 0; k < 9; k++) {
      const u = k / 8;
      beard.push(sweep([
        [s * (0.012 + u * 0.034), 0.0305 + u * 0.007, 0.0985 - u * u * 0.024], [s * (0.019 + u * 0.034), 0.0385 + u * 0.005, 0.0985 - u * 0.004 - u * u * 0.024], [s * (0.028 + u * 0.034), 0.0385 + u * 0.001, 0.0925 - u * 0.008 - u * u * 0.022],
      ], (t) => 0.0027 * Math.sin(Math.PI * (0.2 + t * 0.8)) + 0.0003, {seg: 10, sides: 6, uv: 14}));
    }
  }
  // Two beaded braids hang from the chin
  const beads: THREE.BufferGeometry[] = [];
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const w = t * 15 + (k / 3) * TAU;
        pts.push(new THREE.Vector3(s * (0.021 + 0.005 * t) + Math.cos(w) * 0.0042, -0.125 - t * 0.085, 0.098 - t * 0.008 + Math.sin(w * 2) * 0.0026));
      }
      beard.push(sweep(pts, (t) => 0.0046 * (1 - 0.35 * t), {seg: 60, sides: 7, uv: 14}));
    }
    beads.push(place(loft({rings: [[-0.007, 0.0065, 0.0065, 0.0065], [0, 0.009, 0.009, 0.009], [0.007, 0.0065, 0.0065, 0.0065]], nu: 20, nv: 10}), [s * 0.026, -0.2, 0.0905]));
  }

  // Leather patch, domed clear of the socket. Built at +X, then mirrored to his right eye.
  const patchShape = (x: number, y: number) => {
    const u = (x - EYE[0] - 0.001) / 0.0285;
    const w = (y - EYE[1] - 0.001) / (0.023 + 0.004 * u);
    return (Math.hypot(u, w) - 1) * 0.022;
  };
  const patchField = (x: number, y: number, z: number, grow: number) => {
    const bulge = ellipsoid(x, y, z, [EYE[0], EYE[1], 0.058], [0.034, 0.031, 0.0365]);
    return Math.max(smin(headField(x, y, z), bulge, 0.012) - 0.003 - grow, patchShape(x, y) - grow * 0.4, 0.045 - z);
  };
  const patch = sdfMesh((x, y, z) => patchField(x, y, z, 0), [-0.005, -0.022, 0.04], [0.075, 0.05, 0.115], 0.0019, 9);
  const stitch = sdfMesh((x, y, z) => Math.max(patchField(x, y, z, 0.0016), Math.abs(patchShape(x, y) + 0.0025) - 0.0012), [-0.005, -0.022, 0.04], [0.075, 0.05, 0.118], 0.0015, 9);
  // Its cord runs tight around the skull at a slant
  const band = sdfMesh((x, y, z) => {
    const slant = y - 0.018 + 0.42 * (x - EYE[0]);
    return Math.max(headField(x, y, z) - 0.0033, Math.abs(slant) - 0.0042, patchShape(x, y) < 0 && z > 0 ? 0.002 : -1);
  }, [-0.1, -0.04, -0.13], [0.1, 0.085, 0.125], 0.0027, 9);

  // His left eye: the only one that shows
  const e = EYE;
  return {
    skin, beard: merge(...beard), beads: merge(...beads,
      place(new THREE.TorusGeometry(0.0125, 0.0021, 10, 30), [0.0865, -0.038, -0.006], [0, 0.5, 0]),
      ball(0.0036, [-0.0615, 0.03, 0.0745])),
    patch: mirrorX(merge(patch, band)), stitch: mirrorX(stitch),
    eye: ball(0.0135, e),
    iris: ball(0.0076, [e[0] - 0.0012, e[1] - 0.0003, e[2] + 0.0116], [1, 1, 0.42]),
    pupil: ball(0.0036, [e[0] - 0.0014, e[1] - 0.0003, e[2] + 0.0138], [1, 1, 0.42]),
    lids: merge(
      place(new THREE.SphereGeometry(0.0155, 28, 14, 0, TAU, 0, 1.12), e, [0.44, 0, 0.12]),
      place(new THREE.SphereGeometry(0.0152, 28, 12, 0, TAU, 0, 0.95), e, [Math.PI - 0.3, 0, 0]),
    ),
  };
}

function buildHair() {
  const rng = seededRandom(451);
  const locks: THREE.BufferGeometry[] = [
    sdfMesh((x, y, z) => {
      const d = headField(x, y, z);
      const line = z - 0.03 + 0.55 * Math.max(0, 0.04 - y);
      return Math.max(d - 0.011 - 0.002 * Math.sin(Math.atan2(x, z + 0.03) * 40), -(d + 0.004), line, -0.13 - y, y - 0.075);
    }, [-0.11, -0.14, -0.135], [0.11, 0.085, 0.06], 0.0044, 6),
  ];
  // Loose, salt-stiff waves to the shoulders
  for (let i = 0; i < 46; i++) {
    const u = (i + rng() * 0.6) / 45.6;
    const a = 1.42 + u * (TAU - 2.84);
    const layer = i % 3;
    const long = (0.2 + 0.07 * rng()) * (0.9 + 0.25 * Math.sin(u * Math.PI));
    const [phase, turns, sway] = [rng() * 6, 1.1 + rng() * 0.8, (rng() - 0.5) * 0.024];
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const wave = 0.0075 * smoothstep(0.1, 0.6, t);
      const out = 0.078 + 0.012 * smoothstep(0, 0.2, t) + layer * 0.005 + 0.024 * Math.sin(t * 2.3);
      const w = phase + t * turns * TAU;
      pts.push(new THREE.Vector3(
        Math.sin(a) * out + Math.cos(w) * wave + sway * t,
        0.055 - t * long,
        Math.cos(a) * out * 1.14 - 0.016 + Math.sin(w) * wave,
      ));
    }
    locks.push(sweep(pts, (t) => 0.0108 * Math.sin(Math.PI * Math.min(1, 0.25 + t * 0.75)) ** 0.6 * (1 - 0.3 * t) + 0.0005, {seg: 40, sides: 8, uv: 14}));
  }
  // Headscarf under the hat, knotted behind the ear
  const scarf = sdfMesh((x, y, z) => {
    const d = headField(x, y, z);
    const hem = 0.048 - 0.28 * Math.max(0, 0.02 - z) - y;
    return Math.max(d - 0.0125 - 0.0016 * Math.sin(y * 300 + x * 60 + z * 40), -(d + 0.002), hem);
  }, [-0.11, -0.01, -0.135], [0.11, 0.15, 0.12], 0.0036, 6);
  return {locks: merge(...locks), scarf};
}

function buildHat() {
  /** 0 at the three points of the tricorn, 1 where the brim is pinned up. */
  const pinned = (a: number) => smoothstep(0.02, 0.8, 0.5 - 0.5 * Math.cos(a * 3));
  const brim: LoftOptions = {
    rings: [[0.004, 0.262, 0.256, 0.258], [0.001, 0.215, 0.212, 0.214], [-0.002, 0.16, 0.162, 0.166], [0.004, 0.0965, 0.1125, 0.1175]],
    nu: 210, nv: 34, thick: 0.0045, uv: 3.5,
    disp: (a, v) => -0.118 * (1 - v) ** 1.15 * pinned(a),
    lift: (a, v) => (1 - v) ** 0.85 * (0.122 * pinned(a) + 0.02 * (1 - pinned(a)) + 0.004 * Math.sin(a * 5 + 1)),
    shade: (a, v) => (1 - 0.35 * smoothstep(0.65, 1, v)) * (0.94 + 0.06 * Math.sin(a * 11 + v * 7)),
  };
  const crown = loft({
    rings: [[0, 0.0975, 0.1135, 0.1185], [0.04, 0.095, 0.11, 0.115], [0.078, 0.086, 0.098, 0.103], [0.102, 0.066, 0.075, 0.08], [0.112, 0.036, 0.04, 0.043], [0.108, 0, 0, 0]],
    nu: 80, nv: 40, uv: 3.5, disp: (a, v) => 0.003 * Math.sin(a * 4 + v * 8), shade: (_a, v) => 0.7 + 0.3 * smoothstep(0, 0.5, v),
  });
  const lace: LoftOptions = {...brim, disp: (a, v) => brim.disp!(a, v) + 0.0008};
  // Cockade on his left, where the feather is pinned
  const cockade = loftPoint({...brim, disp: (a, v) => brim.disp!(a, v) + 0.006}, Math.PI / 3, 0.3);
  const rosette = place(loft({
    rings: [[0, 0.031, 0.031, 0.031], [0.006, 0.022, 0.022, 0.022], [0.011, 0.01, 0.01, 0.01], [0.012, 0, 0, 0]],
    nu: 120, nv: 12, disp: (a, v) => 0.0026 * Math.sin(a * 15) * (1 - v), shade: (a) => 0.8 + 0.2 * Math.sin(a * 15),
  }), cockade.toArray() as Vec3, [Math.PI / 2 - 0.15, 0, -Math.PI / 3 + 0.1]);
  return {
    leather: merge(loft(brim), crown),
    brass: merge(loftRim({...brim, nu: 420}, 0, 0.0042),
      ...Array.from({length: 9}, (_, i) => ball(0.0042, loftPoint(lace, Math.PI / 3 + (i - 4) * 0.13, 0.12).toArray() as Vec3)),
      ball(0.0105, [cockade.x + 0.01, cockade.y, cockade.z + 0.006], [1, 1, 1])),
    rosette, cockade: cockade.toArray() as Vec3,
  };
}

// ---------------------------------------------------------------------------
// Cutlass, in the grip's local space with the blade along +Y
// ---------------------------------------------------------------------------

function buildCutlass() {
  const [base, length] = [0.045, 1.065];
  const w0 = 0.0215;
  const width = (t: number) => (w0 + 0.0065 * bump(t - 0.74, 0.2)) * Math.sqrt(1 - smoothstep(0.84, 1, t) * 0.9985);
  const edge = blade({
    length, width,
    thickness: (t) => 0.0055 * (1 - 0.5 * t) * (1 - smoothstep(0.93, 1, t) * 0.85),
    fuller: {depth: 0.55, width: 0.4, end: 0.7},
  });
  // Bend it so the point lands on the combat anchor at [0.04, 1.11]
  const p = edge.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / length;
    const clip = 0.8 * (w0 - Math.min(w0, width(t)));
    p.setXYZ(i, p.getX(i) + (0.04 - 0.8 * w0) * t * t - 0.026 * Math.sin(Math.PI * t) + clip, p.getY(i) + base, p.getZ(i));
  }
  edge.computeVertexNormals();

  const shell: LoftOptions = {
    rings: [[0.028, 0.079, 0.086, 0.058], [0.043, 0.077, 0.084, 0.056], [0.06, 0.063, 0.068, 0.047], [0.071, 0.039, 0.041, 0.034], [0.076, 0.016, 0.016, 0.016]],
    nu: 160, nv: 30, thick: 0.0022,
    disp: (a, v) => 0.0024 * Math.cos(a * 14) * (1 - smoothstep(0.5, 0.9, v)),
    lift: (a, v) => -0.005 * (1 - v) ** 2 * Math.cos(a * 14),
    shade: (a, v) => 0.72 + 0.28 * Math.cos(a * 7) ** 2 + 0.1 * v,
  };
  const brass: THREE.BufferGeometry[] = [loft(shell), loftRim(shell, 0, 0.0034)];
  // Basket bars wrap the fingers from the shell down to the pommel
  const rib = (a: number, r: number, sx = 1): Vec3[] => [[0.034, 0.98], [-0.005, 1.06], [-0.05, 0.98], [-0.092, 0.68], [-0.116, 0.2]].map(([y, k]) => [Math.sin(a) * 0.084 * k * sx, y, Math.cos(a) * 0.084 * k * r]);
  for (const a of [-1.15, -0.58, 0, 0.58, 1.15]) {
    brass.push(sweep(rib(a, 1), (t) => (a === 0 ? 0.0056 : 0.0042) * (0.75 + 0.35 * Math.sin(Math.PI * t)), {seg: 44, sides: 9}));
  }
  for (const [y, k] of [[-0.012, 1.055], [-0.058, 0.95]]) {
    const ring: Vec3[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = -1.15 + (2.3 * i) / 14;
      ring.push([Math.sin(a) * 0.084 * k, y + 0.004 * Math.cos(a * 5.4), Math.cos(a) * 0.084 * k]);
    }
    brass.push(sweep(ring, () => 0.0036, {seg: 50, sides: 8}));
  }
  brass.push(
    // Pommel and grip collars
    loft({rings: [[-0.166, 0, 0, 0], [-0.162, 0.009, 0.009, 0.009], [-0.154, 0.021, 0.021, 0.021], [-0.138, 0.027, 0.027, 0.027], [-0.121, 0.02, 0.02, 0.02], [-0.112, 0.013, 0.013, 0.013]], nu: 60, nv: 30, disp: (a, v) => 0.0014 * Math.cos(a * 10) * bump(v - 0.6, 0.2)}),
    loft({rings: [[0.016, 0.0155, 0.0155, 0.0155], [0.022, 0.02, 0.02, 0.02], [0.028, 0.0155, 0.0155, 0.0155]], nu: 36, nv: 10}),
    // Rear quillon
    sweep([[0, 0.032, -0.05], [0, 0.028, -0.076], [0, 0.012, -0.092], [0, 0, -0.088]], (t) => 0.0062 - 0.002 * t, {seg: 24, sides: 10}),
    ball(0.0085, [0, -0.002, -0.088]),
  );
  const grip = loft({
    rings: [[-0.114, 0.0135, 0.0135, 0.0135], [-0.05, 0.0185, 0.0175, 0.0175], [0.02, 0.0145, 0.0145, 0.0145]],
    nu: 28, nv: 120, uv: 9,
    disp: (a, v) => 0.0013 * Math.sin(a + v * 70), shade: (a, v) => 0.72 + 0.28 * Math.sin(a + v * 70),
  });
  return {edge, brass: merge(...brass), grip};
}

// ---------------------------------------------------------------------------

function mirrorAll<T extends Record<string, THREE.BufferGeometry>>(set: T): T {
  return Object.fromEntries(Object.entries(set).map(([k, g]) => [k, mirrorX(g)])) as T;
}

function buildAll() {
  const arm = buildArm();
  return {
    leg: buildLeg(), coat: buildCoat(), torso: buildTorso(),
    arm, armR: mirrorAll(arm),
    head: buildHead(), hair: buildHair(), hat: buildHat(),
    plume: buildPlume([0.05, 0.004, 0.006], 58),
    fist: buildGauntletFist().glove.applyMatrix4(FIST_TO_HANGING_ARM),
    open: buildGauntletOpen().glove,
    sword: buildCutlass(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function getVaneGeometry() {
  cached ??= buildAll();
  return cached;
}

function useVaneMaterials() {
  return useMemo(() => {
    const canvas = getSailCanvasMaps();
    const streaks = hairTexture();
    const silk = (color: string, sheen: string) =>
      new THREE.MeshPhysicalMaterial({
        color, roughness: 0.55, sheen: 0.8, sheenRoughness: 0.4, sheenColor: new THREE.Color(sheen),
        bumpMap: canvas.bumpMap, bumpScale: 0.35, vertexColors: true, side: THREE.DoubleSide,
      });
    return {
      coat: scanned('leather', {color: '#a98558', roughness: 1.15, relief: 1.2, side: THREE.DoubleSide}),
      hat: scanned('leather', {color: '#5a4438', roughness: 1.15, relief: 0.8, side: THREE.DoubleSide}),
      belt: scanned('leather', {color: '#43281a', roughness: 0.7, side: THREE.DoubleSide}),
      boot: scanned('leather', {color: '#4a342a', roughness: 0.75, side: THREE.DoubleSide}),
      glove: scanned('leather', {color: '#6d4a34', roughness: 0.9, side: THREE.DoubleSide}),
      sole: new THREE.MeshStandardMaterial({color: '#17100c', roughness: 0.8, vertexColors: true}),
      crimson: silk('#8c0f16', '#a83830'),
      lining: silk('#4d0c10', '#6e2420'),
      breeches: silk('#5e1214', '#7c3028'),
      linen: new THREE.MeshStandardMaterial({color: '#b0a284', roughness: 0.92, bumpMap: canvas.bumpMap, bumpScale: 0.6, vertexColors: true, side: THREE.DoubleSide}),
      brass: forged('#c9963c', 0.3),
      // Slight glow keeps the blade readable against the dark cabin, since parries depend on it
      steel: forged('#f4f6fa', 0.34, {emissive: '#59626e'}),
      skin: new THREE.MeshPhysicalMaterial({
        color: '#a26c48', roughness: 0.56, sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9c78'), vertexColors: true,
      }),
      lid: new THREE.MeshStandardMaterial({color: '#8a5a42', roughness: 0.65, side: THREE.DoubleSide}),
      hair: new THREE.MeshPhysicalMaterial({
        color: '#2c1b14', map: streaks, bumpMap: streaks, bumpScale: 1.2, roughness: 0.5,
        sheen: 0.5, sheenColor: new THREE.Color('#7a5038'), vertexColors: true,
      }),
      patch: new THREE.MeshPhysicalMaterial({color: '#15100e', roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4}),
      eye: new THREE.MeshPhysicalMaterial({color: '#bdb2a4', roughness: 0.2, clearcoat: 1}),
      iris: new THREE.MeshPhysicalMaterial({color: '#27485a', roughness: 0.15, clearcoat: 1}),
      pupil: new THREE.MeshPhysicalMaterial({color: '#050505', roughness: 0.1, clearcoat: 1}),
      plume: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide}),
    };
  }, []);
}

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: THREE.BufferGeometry; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

export function VaneHighPolyRig({
  swordArmRef,
  jointsRef,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
}) {
  const g = useMemo(getVaneGeometry, []);
  const m = useVaneMaterials();
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };

  const upperArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.upper} mat={m.coat} />
      <Part geo={arm.wing} mat={m.coat} />
      <Part geo={arm.wingBrass} mat={m.brass} />
    </>
  );
  const lowerArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.lower} mat={m.coat} />
      <Part geo={arm.cuff} mat={m.lining} />
      <Part geo={arm.brass} mat={m.brass} />
      <Part geo={arm.ruffle} mat={m.linen} />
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
          scale={[1.12, 1, 1.1]}>
          <Part geo={g.leg.foot} mat={m.boot} />
          <Part geo={g.leg.sole} mat={m.sole} />
          <group position={[0, 0.092, 0]} rotation={[side < 0 ? -0.045 : 0.05, 0, side * 0.05]} scale={[side, 1, 1]}>
            <Part geo={g.leg.boot} mat={m.boot} />
            <Part geo={g.leg.strap} mat={m.belt} />
            <Part geo={g.leg.gold} mat={m.brass} />
            <Part geo={g.leg.breeches} mat={m.breeches} />
          </group>
        </group>
      ))}

      {/* Coat skirts stay with the legs so torso twist never shears them */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.coat.outer} mat={m.coat} />
        <Part geo={g.coat.lining} mat={m.lining} />
        <Part geo={g.coat.brass} mat={m.brass} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Part geo={g.torso.chest} mat={m.skin} />
        <Part geo={g.torso.linen} mat={m.linen} />
        <Part geo={g.torso.cords} mat={m.belt} />
        <Part geo={g.torso.leather} mat={m.coat} />
        <Part geo={g.torso.lining} mat={m.lining} />
        <Part geo={g.torso.brass} mat={m.brass} />
        <Part geo={g.torso.sash} mat={m.crimson} />
        <Part geo={g.torso.belt} mat={m.belt} />

        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <Part geo={g.head.skin} mat={m.skin} />
          <Part geo={g.head.beard} mat={m.hair} />
          <Part geo={g.head.beads} mat={m.brass} />
          <Part geo={g.head.patch} mat={m.patch} />
          <mesh geometry={g.head.stitch} material={m.belt} />
          <mesh geometry={g.head.eye} material={m.eye} />
          <mesh geometry={g.head.iris} material={m.iris} />
          <mesh geometry={g.head.pupil} material={m.pupil} />
          <mesh geometry={g.head.lids} material={m.lid} />
          <Part geo={g.hair.locks} mat={m.hair} />
          <Part geo={g.hair.scarf} mat={m.crimson} />
          <group position={[0, 0.07, -0.008]} rotation={[-0.06, 0, -0.05]}>
            <Part geo={g.hat.leather} mat={m.hat} />
            <Part geo={g.hat.brass} mat={m.brass} />
            <Part geo={g.hat.rosette} mat={m.crimson} />
            <group position={g.hat.cockade} ref={joint('plume')}>
              <group rotation={[0.1, -0.3, -0.35]} scale={0.8}>
                <Part geo={g.plume} mat={m.plume} />
              </group>
            </group>
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.315, 0.53, 0]} ref={joint('offShoulder')}>
          {upperArm(g.arm)}
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            {lowerArm(g.arm)}
            <Part geo={g.open} mat={m.glove} position={[0, -0.25, 0]} />
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.315, 0.53, 0.04]}>
          {upperArm(g.armR)}
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            {lowerArm(g.armR)}
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <Part geo={g.fist} mat={m.glove} position={[0, 0.015, 0.012]} scale={0.98} />
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <Part geo={g.sword.brass} mat={m.brass} />
                <Part geo={g.sword.grip} mat={m.belt} />
                <Part geo={g.sword.edge} mat={m.steel} />
                {/* Blade trail anchors */}
                <object3D position={[0, 0.14, 0]} ref={joint('bladeBase')} />
                <object3D position={[0.04, 1.11, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
