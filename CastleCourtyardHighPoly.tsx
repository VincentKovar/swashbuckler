/**
 * Bout 1: a sunlit medieval cloister.
 *
 * Static masonry and props are merged into one mesh per material, so the
 * added detail costs few draw calls.
 */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {forged, scanned} from './artMaterials';
import {
  blade,
  boxUV,
  bump,
  fract,
  loft,
  type LoftOptions,
  loftRim,
  merge,
  mirrorX,
  normalize,
  place,
  seededRandom,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';
import type {LightingMode} from './types';

const REAR_Z = -8.8;
const REAR_FACE = -8.14;
const REAR_ARCHES = [-2.25, 2.25];
const SIDE_BAYS = [-6.0, -2.5, 1.0];
const SIDE_COLUMNS = [-7.5, -4.1, -0.7, 2.7];

export const block = (w: number, h: number, d: number, r = 0.02) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3));

/** Multiplies a geometry's painted shading by a flat tone. */
export function tint(source: THREE.BufferGeometry, tone: number) {
  const geo = normalize(source);
  const c = geo.getAttribute('color');
  for (let i = 0; i < c.count; i++) {
    c.setXYZ(i, c.getX(i) * tone, c.getY(i) * tone, c.getZ(i) * tone);
  }
  return geo;
}

/** Darkens masonry near the ground, where damp and dirt collect. */
export function weather(source: THREE.BufferGeometry, uvScale: number) {
  const geo = boxUV(source, uvScale);
  const p = geo.getAttribute('position');
  const c = geo.getAttribute('color');
  for (let i = 0; i < p.count; i++) {
    const damp = 0.62 + 0.38 * smoothstep(0, 1.1, p.getY(i));
    const drift = 0.93 + 0.07 * Math.sin(p.getX(i) * 1.7 + p.getY(i) * 2.3 + p.getZ(i) * 1.1);
    const t = damp * drift;
    c.setXYZ(i, c.getX(i) * t, c.getY(i) * t, c.getZ(i) * t * 0.98);
  }
  return geo;
}

/** Ring of individually cut arch stones facing +Z. */
export function archStones(radius: number, depth: number, count: number, rng: () => number) {
  const stones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const gap = 0.006;
    const a0 = (Math.PI * i) / count + gap / radius;
    const a1 = (Math.PI * (i + 1)) / count - gap / radius;
    const key = i === (count - 1) / 2;
    const inner = radius - 0.015;
    const outer = radius + (key ? 0.42 : 0.31) + rng() * 0.02;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, a0, a1, false);
    shape.absarc(0, 0, inner, a1, a0, true);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: depth + rng() * 0.02 + (key ? 0.05 : 0),
      bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelSegments: 2, curveSegments: 3,
    });
    stones.push(tint(g, 0.82 + rng() * 0.22));
  }
  return merge(...stones);
}

/** Clustered column with an attic base and a leaf-carved capital. */
function buildColumn() {
  const lobes = (a: number) => 0.034 * Math.abs(Math.cos(a * 4)) ** 0.7;
  const lathe = (rows: [number, number][], extra: Partial<LoftOptions> = {}) =>
    loft({rings: rows.map(([y, r]) => [y, r, r, r]), nu: 40, nv: 28, ...extra});
  const leaves = (a: number, v: number) =>
    0.05 * Math.abs(Math.sin(a * 4)) ** 1.4 * bump(v - 0.34, 0.17) + 0.055 * Math.abs(Math.cos(a * 4)) ** 1.4 * bump(v - 0.74, 0.18);
  return merge(
    place(block(0.98, 0.26, 0.98, 0.03), [0, 0.13, 0]),
    place(block(0.86, 0.12, 0.86, 0.03), [0, 0.32, 0]),
    lathe([[0.38, 0.39], [0.41, 0.415], [0.45, 0.4], [0.47, 0.355], [0.5, 0.34], [0.53, 0.355], [0.56, 0.375], [0.59, 0.355], [0.61, 0.32]]),
    lathe([[0.6, 0.29], [1.6, 0.288], [2.84, 0.27]], {disp: lobes, nu: 64, nv: 4, shade: (a) => 0.72 + 0.28 * Math.abs(Math.cos(a * 4))}),
    lathe([[2.83, 0.29], [2.86, 0.33], [2.89, 0.33], [2.92, 0.29]], {nv: 6}),
    lathe([[2.9, 0.28], [3.0, 0.29], [3.14, 0.325], [3.28, 0.4], [3.32, 0.41]], {
      disp: leaves, nu: 80, nv: 20, shade: (a, v) => 0.62 + 6 * leaves(a, v),
    }),
    place(block(0.98, 0.14, 0.98, 0.035), [0, 3.39, 0]),
  );
}

/** Horizontal string course running along X. */
function stringCourse(length: number) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.06, 0);
  s.quadraticCurveTo(0.09, 0.07, 0.17, 0.09);
  s.lineTo(0.2, 0.11);
  s.lineTo(0.2, 0.17);
  s.lineTo(0, 0.25);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {depth: length, bevelEnabled: false});
  return place(g, [length / 2, 0, 0], [0, -Math.PI / 2, 0], [1, 1, 1]);
}

/** Paired lancet window with a dark recess, facing +Z. */
function buildWindow() {
  const arch = (w: number, h: number, inset = 0) => {
    const s = new THREE.Shape();
    const x = w / 2 - inset;
    s.moveTo(-x, inset);
    s.lineTo(x, inset);
    s.lineTo(x, h * 0.55);
    s.quadraticCurveTo(x, h * 0.86, 0, h - inset * 1.4);
    s.quadraticCurveTo(-x, h * 0.86, -x, h * 0.55);
    s.closePath();
    return s;
  };
  const frame = arch(0.84, 1.3);
  frame.holes.push(arch(0.84, 1.3, 0.12));
  const surround = new THREE.ExtrudeGeometry(frame, {depth: 0.12, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14});
  return {
    stone: merge(surround, place(block(0.07, 1.0, 0.1), [0, 0.56, 0.05]), place(block(1.02, 0.1, 0.24), [0, -0.03, 0.08])),
    dark: new THREE.ShapeGeometry(arch(0.84, 1.3, 0.1), 14),
  };
}

function rearWall() {
  const s = new THREE.Shape();
  s.moveTo(-10.5, 0);
  s.lineTo(10.5, 0);
  s.lineTo(10.5, 7.9);
  s.lineTo(-10.5, 7.9);
  s.closePath();
  for (const cx of REAR_ARCHES) {
    const hole = new THREE.Path();
    hole.moveTo(cx - 1.72, 0);
    hole.lineTo(cx - 1.72, 2.85);
    hole.absarc(cx, 2.85, 1.72, Math.PI, 0, true);
    hole.lineTo(cx + 1.72, 0);
    hole.closePath();
    s.holes.push(hole);
  }
  return place(new THREE.ExtrudeGeometry(s, {depth: 1.15, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 36}), [0, 0, REAR_Z - 0.575]);
}

function sideArcade() {
  const s = new THREE.Shape();
  s.moveTo(-9.5, 0);
  s.lineTo(5.5, 0);
  s.lineTo(5.5, 6.4);
  s.lineTo(-9.5, 6.4);
  s.closePath();
  for (const cx of SIDE_BAYS) {
    const bay = new THREE.Path();
    bay.moveTo(cx - 1.38, 0);
    bay.lineTo(cx - 1.38, 2.9);
    bay.absarc(cx, 2.9, 1.38, Math.PI, 0, true);
    bay.lineTo(cx + 1.38, 0);
    bay.closePath();
    s.holes.push(bay);
  }
  return new THREE.ExtrudeGeometry(s, {depth: 0.9, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 32});
}

function buildMasonry() {
  const rng = seededRandom(1187);
  const wall: THREE.BufferGeometry[] = [rearWall()];
  const trim: THREE.BufferGeometry[] = [];
  const dark: THREE.BufferGeometry[] = [];
  const doors: THREE.BufferGeometry[] = [];
  const column = buildColumn();

  for (const cx of REAR_ARCHES) {
    trim.push(place(archStones(1.72, 0.2, 17, rng), [cx, 2.85, REAR_FACE - 0.08]));
  }
  for (const x of [-4.05, 0, 4.05]) trim.push(place(column.clone(), [x, 0, REAR_Z + 0.45]));
  trim.push(place(stringCourse(17), [0, 5.42, REAR_FACE - 0.02]));
  for (let x = -8; x <= 8; x += 0.62) {
    trim.push(place(block(0.17, 0.24, 0.24, 0.03), [x, 5.31, REAR_FACE + 0.06]));
  }
  const lancet = buildWindow();
  for (const x of [-4.5, -2.25, 0, 2.25, 4.5]) {
    trim.push(place(lancet.stone.clone(), [x, 5.98, REAR_FACE - 0.05]));
    dark.push(place(lancet.dark.clone(), [x, 5.98, REAR_FACE + 0.02]));
  }

  // Side arcades are modeled along X, then turned to face the lane.
  const arcadeTrim: THREE.BufferGeometry[] = [];
  for (const cx of SIDE_BAYS) arcadeTrim.push(place(archStones(1.38, 0.14, 15, rng), [cx, 2.9, 0.44]));
  arcadeTrim.push(place(stringCourse(15), [-2, 5.05, 0.5]));
  for (let x = -9.2; x <= 5.2; x += 0.62) arcadeTrim.push(place(block(0.17, 0.22, 0.22, 0.03), [x, 4.95, 0.56]));
  // Turning sends +X to -Z, so mirror first to keep the bays beside the columns.
  const turn = (g: THREE.BufferGeometry) =>
    place(mirrorX(g), [-4.55, 0, 0], [0, Math.PI / 2, 0]);
  const leftWall = turn(place(sideArcade(), [0, 0, -0.45]));
  const leftTrim = turn(merge(...arcadeTrim));
  wall.push(leftWall, mirrorX(leftWall));
  trim.push(leftTrim, mirrorX(leftTrim));

  for (const side of [-1, 1]) {
    wall.push(place(new THREE.BoxGeometry(3.8, 0.55, 18), [side * 6.4, 5.2, -2.5]));
    wall.push(place(new THREE.BoxGeometry(0.9, 6.4, 18), [side * 7.8, 3.2, -2.5]));
    for (const z of SIDE_COLUMNS) trim.push(place(column.clone(), [side * 4.42, 0, z]));
    // Vault ribs in the walkway behind the arches.
    for (const z of SIDE_COLUMNS) {
      trim.push(sweep([[side * 4.9, 3.4, z], [side * 5.4, 4.5, z], [side * 6.2, 4.95, z], [side * 7.0, 4.5, z], [side * 7.4, 3.4, z]], () => 0.11, {seg: 24, sides: 10}));
    }
  }

  // Bright inner court beyond the arches.
  wall.push(place(new THREE.BoxGeometry(18, 7.4, 1), [0, 3.6, -19.7]));
  for (const x of [-5.4, -1.8, 1.8, 5.4]) {
    trim.push(place(archStones(0.95, 0.16, 11, rng), [x, 2.3, -19.22]));
    const s = new THREE.Shape();
    s.moveTo(-0.95, 0);
    s.lineTo(0.95, 0);
    s.lineTo(0.95, 2.3);
    s.absarc(0, 2.3, 0.95, 0, Math.PI, false);
    s.closePath();
    doors.push(place(new THREE.ShapeGeometry(s, 16), [x, 0, -19.17]));
  }
  trim.push(place(stringCourse(18), [0, 4.3, -19.2]));

  return {
    wall: weather(merge(...wall), 0.42),
    trim: weather(merge(...trim), 0.6),
    dark: merge(...dark),
    doors: boxUV(merge(...doors), 0.8),
  };
}

/** Raked sand with footprints and drifts against the curbs. */
function buildLane() {
  const g = new THREE.PlaneGeometry(2.6, 13.5, 80, 330);
  g.rotateX(-Math.PI / 2);
  const rng = seededRandom(90);
  const prints = Array.from({length: 46}, () => ({
    x: (rng() - 0.5) * 1.7, z: (rng() - 0.5) * 12, a: rng() * Math.PI * 2, depth: 0.004 + rng() * 0.005,
  }));
  const p = g.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    let y = 0.0035 * Math.sin(x * 5 + z * 1.7) + 0.0025 * Math.sin(z * 9 + Math.sin(x * 4) * 2) + 0.04 * smoothstep(0.95, 1.28, Math.abs(x)) * (0.7 + 0.3 * Math.sin(z * 2.1 + x));
    let shade = 1;
    for (const f of prints) {
      const dx = x - f.x;
      const dz = z - f.z;
      if (Math.abs(dx) > 0.3 || Math.abs(dz) > 0.3) continue;
      const u = (dx * Math.cos(f.a) + dz * Math.sin(f.a)) / 0.055;
      const v = (-dx * Math.sin(f.a) + dz * Math.cos(f.a)) / 0.14;
      const d = Math.sqrt(u * u + v * v);
      y += f.depth * (0.55 * bump(d - 1.2, 0.3) - (1 - smoothstep(0.7, 1.05, d)));
      shade -= 0.16 * (1 - smoothstep(0.7, 1.1, d));
    }
    p.setY(i, y);
    col.fill(shade, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return boxUV(g, 0.38);
}

function buildProps() {
  const rng = seededRandom(412);
  const timber: THREE.BufferGeometry[] = [];
  const iron: THREE.BufferGeometry[] = [];
  const steel: THREE.BufferGeometry[] = [];
  const brass: THREE.BufferGeometry[] = [];
  const cloth: THREE.BufferGeometry[] = [];
  const leather: THREE.BufferGeometry[] = [];

  /** Hewn beam along Z with slightly uneven faces. */
  const beam = (w: number, h: number, len: number) => {
    const g: THREE.BufferGeometry = new RoundedBoxGeometry(w, h, len, 4, Math.min(w, h) * 0.16);
    const p = g.getAttribute('position');
    const phase = rng() * 9;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setX(i, p.getX(i) + 0.006 * Math.sin(z * 3 + phase));
      p.setY(i, p.getY(i) + 0.004 * Math.sin(z * 5 + phase * 2));
    }
    // Wood grain follows the beam's length.
    const b = boxUV(g, 1);
    const uv = b.getAttribute('uv');
    const n = b.getAttribute('normal');
    const q = b.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      const sideways = Math.abs(n.getY(i)) > Math.abs(n.getX(i)) ? q.getX(i) : q.getY(i);
      uv.setXY(i, sideways * 0.9 + phase, q.getZ(i) * 0.6);
    }
    return tint(b, 0.82 + rng() * 0.25);
  };

  for (const x of [-1.37, 1.37]) {
    let z = -9.2;
    while (z < 4.2) {
      const len = 2.1 + rng() * 0.7;
      timber.push(place(beam(0.19, 0.15, len - 0.02), [x + (rng() - 0.5) * 0.02, 0.07, z + len / 2], [0, (rng() - 0.5) * 0.008, 0]));
      iron.push(place(block(0.21, 0.165, 0.055, 0.008), [x, 0.072, z + 0.02]));
      for (const s of [-0.06, 0.06]) iron.push(place(new THREE.SphereGeometry(0.011, 8, 6), [x + s, 0.155, z + 0.02]));
      z += len;
    }
  }

  // Armorer's table under the left arch.
  const table: Vec3 = [-3.55, 0, -2.4];
  for (let i = 0; i < 4; i++) {
    timber.push(place(beam(0.215, 0.055, 1.7), [table[0] - 0.33 + i * 0.22, 0.84, table[2]]));
  }
  for (const dx of [-0.33, 0.33]) {
    for (const dz of [-0.68, 0.68]) timber.push(place(beam(0.09, 0.09, 0.82), [table[0] + dx, 0.41, table[2] + dz], [Math.PI / 2, 0, 0]));
    timber.push(place(beam(0.05, 0.07, 1.4), [table[0] + dx, 0.24, table[2]]));
  }
  // Swords, shield and cloth laid out on it.
  const spare = () => ({
    edge: blade({length: 0.92, width: (t) => 0.024 * (1 - 0.35 * t) * Math.sqrt(1 - smoothstep(0.88, 1, t) * 0.999), thickness: () => 0.0045, fuller: {depth: 0.5, width: 0.35, end: 0.6}}),
    hilt: merge(
      sweep([[-0.11, 0.02, 0], [0, 0, 0], [0.11, 0.02, 0]], () => 0.009, {seg: 20}),
      place(new THREE.SphereGeometry(0.024, 18, 14), [0, -0.17, 0]),
    ),
    grip: loft({rings: [[-0.15, 0.013, 0.013, 0.013], [-0.07, 0.017, 0.016, 0.016], [0, 0.014, 0.014, 0.014]], nu: 20, nv: 30, disp: (a, v) => 0.001 * Math.sin(a + v * 60)}),
  });
  const layout: [Vec3, Vec3][] = [
    [[table[0] + 0.14, 0.885, table[2] + 0.62], [-Math.PI / 2, 0, 0.12]],
    // Three more hang point-down in the rack by the right pier.
    ...[-4.45, -4.25, -4.05].map((z): [Vec3, Vec3] => [[3.86, 1.16, z], [Math.PI, Math.PI / 2, 0]]),
  ];
  for (const [pos, rot] of layout) {
    const s = spare();
    steel.push(place(s.edge, pos, rot));
    brass.push(place(s.hilt, pos, rot));
    leather.push(place(s.grip, pos, rot));
  }
  for (const y of [0.32, 1.08]) timber.push(place(beam(0.09, 0.07, 0.78), [3.88, y, -4.25]));
  const linen: LoftOptions = {rings: [[0, 0.16, 0.12, 0.1], [0.05, 0.14, 0.1, 0.09], [0.075, 0.06, 0.05, 0.04], [0.08, 0, 0, 0]], nu: 60, nv: 14, disp: (a, v) => 0.012 * Math.sin(a * 5) * (1 - v) + 0.006 * Math.sin(a * 11)};
  cloth.push(place(loft(linen), [table[0] - 0.18, 0.868, table[2] - 0.45]));

  // Shields on the walls.
  const shield: LoftOptions = {
    rings: [[0, 0.34, 0.34, 0.34], [0.035, 0.29, 0.29, 0.29], [0.075, 0.17, 0.17, 0.17], [0.095, 0, 0, 0]], nu: 72, nv: 20, thick: 0.012,
  };
  for (const side of [-1, 1]) {
    for (const z of [-0.75]) {
      const pos: Vec3 = [side * 4.0, 4.35, z];
      const rot: Vec3 = [0, 0, side * (Math.PI / 2)];
      cloth.push(place(loft(shield), pos, rot));
      brass.push(place(loftRim(shield, 0, 0.018), pos, rot));
      brass.push(place(loft({rings: [[0.08, 0.075, 0.075, 0.075], [0.12, 0.05, 0.05, 0.05], [0.14, 0, 0, 0]], nu: 30, nv: 10}), pos, rot));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        brass.push(place(sweep([[Math.cos(a) * 0.07, 0.1, Math.sin(a) * 0.07], [Math.cos(a) * 0.2, 0.078, Math.sin(a) * 0.2], [Math.cos(a) * 0.32, 0.022, Math.sin(a) * 0.32]], () => 0.009, {seg: 12, sides: 6}), pos, rot));
      }
    }
  }

  // Barrels with separate staves and iron hoops.
  const barrel: LoftOptions = {
    rings: [[0, 0.29, 0.29, 0.29], [0.25, 0.35, 0.35, 0.35], [0.5, 0.375, 0.375, 0.375], [0.75, 0.35, 0.35, 0.35], [1, 0.29, 0.29, 0.29]],
    nu: 126, nv: 8, uv: 0.9,
    disp: (a) => -0.009 * bump(fract((a / Math.PI) * 9) - 0.5, 0.07),
    shade: (a) => (0.85 + 0.15 * Math.sin(Math.floor((a / Math.PI) * 9 + 0.5) * 12.9)) * (1 - 0.55 * bump(fract((a / Math.PI) * 9) - 0.5, 0.06)),
  };
  for (const [x, z, r] of [[-3.95, -3.75, 0.4], [-3.35, -4.2, 1.9], [3.75, -1.7, 0.9]]) {
    timber.push(place(loft(barrel), [x, 0, z], [0, r, 0]));
    timber.push(place(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 32), [x, 0.95, z]));
    for (const [y, w] of [[0.09, 0.321], [0.3, 0.363], [0.7, 0.363], [0.91, 0.321]]) {
      iron.push(place(loft({rings: [[-0.025, w, w, w], [0.025, w, w, w]], nu: 60, nv: 2, thick: 0.005}), [x, y, z]));
    }
  }

  // Iron cressets on the side piers.
  for (const side of [-1, 1]) {
    const x = side * 3.95;
    iron.push(sweep([[side * 4.12, 2.0, -5.9 + 1.65], [side * 3.98, 1.98, -4.25], [x, 2.12, -4.25]], () => 0.018, {seg: 16}));
    iron.push(place(loft({rings: [[2.1, 0.03, 0.03, 0.03], [2.16, 0.075, 0.075, 0.075], [2.3, 0.1, 0.1, 0.1]], nu: 32, nv: 10, thick: 0.006, disp: (a, v) => 0.006 * Math.cos(a * 8) * v}), [x, 0, -4.25]));
  }

  return {
    timber: merge(...timber), iron: merge(...iron), steel: merge(...steel),
    brass: merge(...brass), cloth: merge(...cloth), leather: merge(...leather),
  };
}

/** Crimson banner with a gold chevron and crossed swords. */
function buildBannerArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(5);
  c.fillStyle = '#7d1420';
  c.fillRect(0, 0, 512, 1024);
  c.strokeStyle = '#c99a3c';
  c.lineWidth = 16;
  c.strokeRect(26, 26, 460, 1100);
  c.lineWidth = 5;
  c.strokeRect(48, 48, 416, 1100);
  c.fillStyle = '#c99a3c';
  c.beginPath();
  for (const [x, y] of [[48, 720], [256, 560], [464, 720], [464, 790], [256, 630], [48, 790]]) c.lineTo(x, y);
  c.fill();
  for (const side of [1, -1]) {
    c.save();
    c.translate(256, 330);
    c.rotate(side * 0.62);
    c.beginPath();
    for (const [x, y] of [[-11, 90], [-9, -190], [0, -222], [9, -190], [11, 90]]) c.lineTo(x, y);
    c.fill();
    c.fillRect(-58, 88, 116, 16);
    c.fillRect(-7, 100, 14, 66);
    c.beginPath();
    c.arc(0, 178, 17, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  // Woven threads and faded patches.
  for (let y = 0; y < 1024; y += 3) {
    c.fillStyle = `rgba(0,0,0,${0.05 + rng() * 0.09})`;
    c.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 60; i++) {
    const r = 40 + rng() * 110;
    const x = rng() * 512;
    const y = rng() * 1024;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rng() > 0.5 ? '30,8,6' : '190,120,90'},0.1)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Hanging cloth with folds and a swallowtail hem; its top edge is y = 0. */
function buildBannerCloth(w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h, 50, 60);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5;
    const down = 0.5 - p.getY(i) / h;
    const tail = 0.2 * h * (1 - Math.abs(u - 0.5) * 2) * smoothstep(0.65, 1, down);
    p.setY(i, -down * h + tail);
    p.setZ(i, (0.02 + 0.035 * down) * Math.sin(u * 15 + down * 1.5) + 0.03 * Math.sin(down * 4));
  }
  g.computeVertexNormals();
  return g;
}

function buildGreenery() {
  const rng = seededRandom(6042);
  // Five-lobed ivy leaf, folded along its veins.
  const outline: [number, number][] = [
    [0, 0], [-0.045, -0.018], [-0.092, 0.022], [-0.058, 0.055], [-0.088, 0.115], [-0.036, 0.108], [0, 0.185],
    [0.036, 0.108], [0.088, 0.115], [0.058, 0.055], [0.092, 0.022], [0.045, -0.018],
  ];
  const pos: number[] = [];
  const height = (x: number, y: number) => -Math.abs(x) * 0.3 - (y - 0.06) ** 2 * 1.6;
  const hub: [number, number] = [0, 0.055];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    for (const [x, y] of [hub, b, a]) pos.push(x, y, height(x, y));
  });
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  leaf.computeVertexNormals();

  const vineRoutes: Vec3[][] = [
    [[4.0, 0.05, -0.55], [3.96, 1.15, -0.45], [4.02, 2.35, -0.68], [3.92, 3.55, -0.52], [3.96, 4.7, -0.95], [3.98, 5.6, -0.7]],
    [[4.02, 0.2, -1.05], [3.95, 1.55, -0.8], [4.03, 2.8, -1.05], [3.93, 4.05, -0.95], [3.96, 4.8, -1.7]],
    [[4.03, 0.1, -7.2], [3.96, 1.7, -7.4], [4.02, 3.25, -7.3], [3.95, 4.55, -6.6], [3.97, 5.3, -5.6]],
    [[3.65, 6.9, -8.02], [3.75, 4.75, -8.0], [3.6, 3.95, -7.95], [3.82, 2.15, -7.85], [3.95, 0.6, -7.85]],
    [[1.7, 7.2, -8.02], [2.35, 6.2, -8.0], [2.75, 5.2, -7.98], [3.35, 4.7, -8.0], [3.9, 4.35, -8.0]],
    [[-3.65, 6.7, -8.02], [-3.82, 4.55, -8.0], [-3.7, 3.95, -7.95], [-3.85, 1.85, -7.85], [-3.95, 0.4, -7.85]],
    [[-4.02, 0.1, -7.3], [-3.96, 1.65, -7.45], [-4.02, 3.15, -7.3], [-3.95, 4.45, -6.5]],
    [[-4.02, 0.1, -0.9], [-3.95, 1.5, -0.75], [-4.02, 2.9, -0.95], [-3.93, 4.25, -1.4], [-3.96, 5.2, -2.4]],
  ];
  const vines = vineRoutes.map((r) => sweep(r, (t) => 0.034 * (1 - 0.65 * t), {seg: 60, sides: 8}));
  const leaves: {m: THREE.Matrix4; c: THREE.Color}[] = [];
  const dummy = new THREE.Object3D();
  vineRoutes.forEach((route) => {
    const curve = new THREE.CatmullRomCurve3(route.map((v) => new THREE.Vector3(...v)));
    const rear = route.every((v) => v[2] < -7.7);
    const inward = route[0][0] > 0 ? -1 : 1;
    for (let i = 0; i < 330; i++) {
      const t = rng();
      curve.getPoint(t, dummy.position);
      const spread = 0.34 + 0.2 * Math.sin(t * 7);
      const along = (rng() + rng() - 1) * spread;
      const lift = 0.02 + rng() * 0.12;
      if (rear) dummy.position.add(new THREE.Vector3(along, (rng() - 0.5) * 0.25, lift));
      else dummy.position.add(new THREE.Vector3(inward * lift, (rng() - 0.5) * 0.25, along));
      // Leaves face away from the wall and hang tip-down.
      dummy.rotation.set((rng() - 0.5) * 0.9 - 0.35, rear ? 0 : (inward * Math.PI) / 2, Math.PI + (rng() - 0.5) * 1.5, 'YXZ');
      dummy.rotateY((rng() - 0.5) * 0.9);
      dummy.scale.setScalar(0.42 + rng() * 0.6);
      dummy.updateMatrix();
      leaves.push({
        m: dummy.matrix.clone(),
        c: new THREE.Color().setHSL(0.24 + rng() * 0.07, 0.55 + rng() * 0.2, 0.035 + rng() * 0.07),
      });
    }
  });

  // Grass along the curbs and wall bases.
  const tuft: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng();
    const lean = 0.03 + rng() * 0.05;
    const h = 0.06 + rng() * 0.08;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    tuft.push(cx * 0.01 - cz * 0.004, 0, cz * 0.01 + cx * 0.004, cx * 0.01 + cz * 0.004, 0, cz * 0.01 - cx * 0.004, cx * lean, h, cz * lean);
  }
  const grass = new THREE.BufferGeometry();
  grass.setAttribute('position', new THREE.Float32BufferAttribute(tuft, 3));
  grass.computeVertexNormals();
  const tufts: {m: THREE.Matrix4; c: THREE.Color}[] = [];
  for (let i = 0; i < 760; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const zone = rng();
    if (zone < 0.45) dummy.position.set(side * (1.49 + rng() ** 2 * 0.16), 0, -9 + rng() * 13);
    else if (zone < 0.8) dummy.position.set(side * (3.86 + rng() * 0.2), 0, -8 + rng() * 12);
    else dummy.position.set((rng() - 0.5) * 8, 0, REAR_FACE + 0.05 + rng() * 0.2);
    dummy.rotation.set(0, rng() * 7, 0);
    dummy.scale.setScalar(0.5 + rng() * 0.9);
    dummy.updateMatrix();
    tufts.push({m: dummy.matrix.clone(), c: new THREE.Color().setHSL(0.19 + rng() * 0.08, 0.5, 0.05 + rng() * 0.08)});
  }
  return {leaf, vines: merge(...vines), leaves, grass, tufts};
}

type Scatter = {m: THREE.Matrix4; c: THREE.Color}[];

function Scattered({geo, items, roughness, castShadow = false}: {geo: THREE.BufferGeometry; items: Scatter; roughness: number; castShadow?: boolean}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.m);
      mesh.setColorAt(i, item.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, items.length]} castShadow={castShadow} receiveShadow>
      <meshStandardMaterial roughness={roughness} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

/** Soft sunbeams leaning toward the sun. */
function LightShafts({lightingMode}: {lightingMode: LightingMode}) {
  const groupRef = useRef<THREE.Group>(null);
  const map = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const c = canvas.getContext('2d')!;
    const across = c.createLinearGradient(0, 0, 256, 0);
    for (const [at, a] of [[0, 0], [0.2, 0.25], [0.35, 0.7], [0.48, 0.4], [0.62, 0.9], [0.8, 0.3], [1, 0]]) {
      across.addColorStop(at, `rgba(255,255,255,${a})`);
    }
    c.fillStyle = across;
    c.fillRect(0, 0, 256, 512);
    c.globalCompositeOperation = 'destination-in';
    const down = c.createLinearGradient(0, 0, 0, 512);
    for (const [at, a] of [[0, 0], [0.2, 1], [0.6, 0.5], [1, 0]]) down.addColorStop(at, `rgba(255,255,255,${a})`);
    c.fillStyle = down;
    c.fillRect(0, 0, 256, 512);
    return new THREE.CanvasTexture(canvas);
  }, []);
  const lean = lightingMode === 'sunset' ? 0.5 : -0.42;
  const tint = lightingMode === 'midnight' ? '#7fa2e8' : lightingMode === 'fog' ? '#dbe4e8' : '#ffdca0';
  const strength = lightingMode === 'fog' ? 0.11 : 0.085;
  const shafts: [number, number, number, number][] = [
    [-0.7, -3.4, 2.4, 0.8], [-1.6, -5.2, 3.0, 1], [0.9, -6.4, 2.6, 0.8], [-0.4, -7.6, 3.4, 0.9],
  ];
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    groupRef.current?.children.forEach((child: any, i: number) => {
      child.material.opacity = strength * shafts[i][3] * (0.85 + 0.15 * Math.sin(t * 0.5 + i * 1.4));
    });
  });
  return (
    <group ref={groupRef}>
      {shafts.map(([x, z, w], i) => (
        <mesh key={i} position={[x, 3.4, z]} rotation={[0, 0, lean]} renderOrder={2}>
          <planeGeometry args={[w, 10.5]} />
          <meshBasicMaterial map={map} color={tint} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** Cresset flames, lit only when the courtyard is dark. */
function Cressets({color, intensity}: {color: string; intensity: number}) {
  const refs = useRef<any[]>([]);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((g, i) => {
      if (!g) return;
      const k = 1 + 0.12 * Math.sin(t * 11 + i * 2) + 0.08 * Math.sin(t * 23 + i);
      g.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
    });
  });
  const flame = useMemo(() => loft({rings: [[0, 0.02, 0.02, 0.02], [0.06, 0.07, 0.07, 0.07], [0.15, 0.05, 0.05, 0.05], [0.24, 0.02, 0.02, 0.02], [0.32, 0, 0, 0]], nu: 20, nv: 20, disp: (a, v) => 0.008 * Math.sin(a * 3 + v * 9) * Math.sin(Math.PI * v)}), []);
  return (
    <>
      {[-1, 1].map((side, i) => (
        <group key={side} position={[side * 3.95, 2.24, -4.25]}>
          <group ref={(el: any) => { refs.current[i] = el; }}>
            <mesh geometry={flame}>
              <meshBasicMaterial color={[5, 2.1, 0.5]} />
            </mesh>
          </group>
          <pointLight color={color} intensity={intensity} distance={14} decay={1.5} position={[side * -0.25, 0.35, 0]} />
        </group>
      ))}
    </>
  );
}

let cached: ReturnType<typeof buildAll> | null = null;

function buildAll() {
  return {
    masonry: buildMasonry(),
    lane: buildLane(),
    props: buildProps(),
    greenery: buildGreenery(),
    banner: buildBannerCloth(0.82, 1.75),
    bannerArt: buildBannerArt(),
    pole: sweep([[-0.5, 0, 0], [0.5, 0, 0]], () => 0.018, {seg: 4}),
  };
}

function Part({geo, mat}: {geo: THREE.BufferGeometry; mat: THREE.Material}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
}

export function CastleCourtyardHighPoly({
  torchIntensity,
  torchColor,
  lightingMode,
}: {
  torchIntensity: number;
  torchColor: string;
  lightingMode: LightingMode;
}) {
  const g = useMemo(() => (cached ??= buildAll()), []);
  const m = useMemo(
    () => ({
      wall: scanned('wall', {color: '#e6dccb', relief: 1.3}),
      trim: scanned('trim', {color: '#c9cbc6', relief: 0.7}),
      paving: scanned('paving', {color: '#cfc5b6', relief: 1.2, vertexColors: false}),
      sand: scanned('dirt', {color: '#ecd3a8', relief: 0.9}),
      timber: scanned('timber', {color: '#b08d6c', relief: 1.1}),
      leather: scanned('leather', {color: '#8a6a50'}),
      iron: forged('#4d4a48', 0.42),
      steel: forged('#cdd3da', 0.2),
      brass: forged('#b98b3c', 0.3),
      cloth: new THREE.MeshStandardMaterial({color: '#7d1420', roughness: 0.85, vertexColors: true}),
      vine: new THREE.MeshStandardMaterial({color: '#4a3826', roughness: 0.95}),
      dark: new THREE.MeshStandardMaterial({color: '#0e0b09', roughness: 1}),
    }),
    [],
  );
  const paving = useMemo(() => boxUV(place(new THREE.PlaneGeometry(38, 38), [0, 0, 0], [-Math.PI / 2, 0, 0]), 0.36), []);
  const dim = lightingMode === 'midnight' || lightingMode === 'fog';

  return (
    <group>
      <mesh geometry={paving} material={m.paving} position={[0, 0.002, -3]} receiveShadow />
      <mesh geometry={g.lane} material={m.sand} position={[0, 0.02, -2.5]} receiveShadow />
      <Part geo={g.masonry.wall} mat={m.wall} />
      <Part geo={g.masonry.trim} mat={m.trim} />
      <mesh geometry={g.masonry.dark} material={m.dark} />
      <mesh geometry={g.masonry.doors} material={m.timber} receiveShadow />
      <Part geo={g.props.timber} mat={m.timber} />
      <Part geo={g.props.iron} mat={m.iron} />
      <Part geo={g.props.steel} mat={m.steel} />
      <Part geo={g.props.brass} mat={m.brass} />
      <Part geo={g.props.cloth} mat={m.cloth} />
      <Part geo={g.props.leather} mat={m.leather} />

      {/* Banners between the arches */}
      {([
        [[0, 5.3, REAR_FACE + 0.14], 0],
        [[-3.84, 4.95, -4.25], Math.PI / 2],
        [[3.84, 4.95, -4.25], -Math.PI / 2],
      ] as [Vec3, number][]).map(([pos, turn], i) => (
        <group key={i} position={pos} rotation={[0, turn, 0]}>
          <mesh geometry={g.pole} material={m.brass} castShadow />
          <mesh geometry={g.banner} castShadow receiveShadow>
            <meshStandardMaterial map={g.bannerArt} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      <Part geo={g.greenery.vines} mat={m.vine} />
      <Scattered geo={g.greenery.leaf} items={g.greenery.leaves} roughness={0.55} castShadow />
      <Scattered geo={g.greenery.grass} items={g.greenery.tufts} roughness={0.8} />

      <LightShafts lightingMode={lightingMode} />
      {/* Bounce light in the inner court */}
      <pointLight
        color={lightingMode === 'midnight' ? '#8ab4f8' : '#ffe2b0'}
        intensity={14}
        distance={18}
        decay={1.6}
        position={[0, 4.5, -14.3]}
      />
      {dim && <Cressets color={torchColor} intensity={torchIntensity} />}
    </group>
  );
}
