/**
 * Bout 2: a rain-washed medieval street under a full moon.
 *
 * Static masonry, timber and props are merged into one mesh per material, so
 * the added detail costs few draw calls.
 */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {forged, scanned} from './artMaterials';
import {archStones, block, tint, weather} from './CastleCourtyardHighPoly';
import {
  boxUV,
  bump,
  fract,
  loft,
  type LoftOptions,
  merge,
  normalize,
  place,
  seededRandom,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';
import type {LightingMode} from './types';

const _rainPos = new THREE.Vector3();
const _rainScale = new THREE.Vector3();
const _rainQuat = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0.06, 0, -0.09),
);
const _rainMat = new THREE.Matrix4();

const RAIN_COUNT = 150;

/** Half width of the street between the ground-floor walls. */
const WALL_X = 3.7;
const CURB_X = 2.78;
const ARCH_Z = -8.4;
/** How far the upper floors lean out over the street. */
const JETTY = 0.42;

type Bin = Record<'stone' | 'trim' | 'plaster' | 'timber' | 'iron' | 'slate' | 'glass', THREE.BufferGeometry[]>;
const bin = (): Bin => ({stone: [], trim: [], plaster: [], timber: [], iron: [], slate: [], glass: []});

// ---------------------------------------------------------------------------
// Houses. Each facade is built facing +Z, then turned to face the street.
// ---------------------------------------------------------------------------

/** Hewn timber of length `len`, standing along Y so the grain follows it. */
export function timberBeam(w: number, len: number, d: number, rng: () => number) {
  const g: THREE.BufferGeometry = boxUV(new RoundedBoxGeometry(w, len, d, 1, Math.min(w, d) * 0.12), 0.8);
  const uv = g.getAttribute('uv');
  const [u0, v0] = [rng() * 5, rng() * 5];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + u0, uv.getY(i) + v0);
  return tint(g, 0.75 + rng() * 0.35);
}

/** Leaded casement in a timber frame, centered on x with its sill at y. */
function addWindow(to: Bin, rng: () => number, x: number, y: number, z: number, w: number, h: number, lit: number, shutters: boolean) {
  const pane = tint(new THREE.PlaneGeometry(w, h), lit);
  to.glass.push(place(pane, [x, y + h / 2, z + 0.02]));
  const bar = (bw: number, len: number, bd: number, px: number, py: number, turn = 0) =>
    to.timber.push(place(timberBeam(bw, len, bd, rng), [x + px, y + py, z + 0.05], [0, 0, turn]));
  for (const s of [-1, 1]) bar(0.1, h + 0.16, 0.16, s * (w / 2 + 0.04), h / 2);
  bar(0.11, w + 0.24, 0.17, 0, h + 0.05, Math.PI / 2);
  bar(0.12, w + 0.4, 0.28, 0, -0.05, Math.PI / 2);
  const lights = Math.max(2, Math.round(w / 0.5));
  for (let i = 1; i < lights; i++) bar(0.05, h, 0.09, -w / 2 + (w * i) / lights, h / 2);
  bar(0.045, w, 0.08, 0, h * 0.66, Math.PI / 2);
  if (!shutters) return;
  for (const s of [-1, 1]) {
    const open = s * (0.35 + rng() * 0.25);
    const leaf: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) leaf.push(place(timberBeam(0.12, h, 0.035, rng), [s * (0.07 + i * 0.125), 0, 0]));
    for (const dy of [-h * 0.3, h * 0.3]) leaf.push(place(timberBeam(0.07, 0.36, 0.03, rng), [s * 0.19, dy, 0.03], [0, 0, Math.PI / 2]));
    to.timber.push(place(merge(...leaf), [x + s * (w / 2 + 0.1), y + h / 2, z + 0.1], [0, -open, 0]));
  }
}

function buildHouse(seed: number, width: number, opts: {door: number; shop: boolean; lit: number[]; cross: boolean; tall: number}): Bin {
  const rng = seededRandom(seed);
  const to = bin();
  const half = width / 2;
  const doorX = opts.door;
  const shopX = doorX > 0 ? -0.75 : 0.75;
  const floor = 3.1;
  const top = floor + 0.16 + opts.tall;

  // Ground floor: rubble wall with a cut-stone doorway and a shop window
  const wall = new THREE.Shape();
  wall.moveTo(-half, 0);
  wall.lineTo(half, 0);
  wall.lineTo(half, floor);
  wall.lineTo(-half, floor);
  wall.closePath();
  const door = new THREE.Path();
  door.moveTo(doorX - 0.52, 0);
  door.lineTo(doorX - 0.52, 1.6);
  door.absarc(doorX, 1.6, 0.52, Math.PI, 0, true);
  door.lineTo(doorX + 0.52, 0);
  door.closePath();
  wall.holes.push(door);
  const [sw, sh, sy] = opts.shop ? [1.45, 1.05, 1.05] : [0.8, 0.8, 1.35];
  const hatch = new THREE.Path();
  hatch.moveTo(shopX - sw / 2, sy);
  hatch.lineTo(shopX - sw / 2, sy + sh);
  hatch.lineTo(shopX + sw / 2, sy + sh);
  hatch.lineTo(shopX + sw / 2, sy);
  hatch.closePath();
  wall.holes.push(hatch);
  to.stone.push(place(new THREE.ExtrudeGeometry(wall, {depth: 0.45, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, curveSegments: 16}), [0, 0, -0.47]));
  to.trim.push(place(archStones(0.52, 0.06, 9, rng), [doorX, 1.6, 0], [0, 0, 0], [1, 1, 1]));
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const long = i % 2 ? 0.3 : 0.22;
      to.trim.push(tint(place(block(long, 0.31, 0.12, 0.02), [doorX + s * (0.52 + long / 2 - 0.01), 0.16 + i * 0.32, 0.02]), 0.8 + rng() * 0.25));
    }
    // Corner quoins
    for (let i = 0; i < 9; i++) {
      const long = i % 2 ? 0.42 : 0.28;
      to.trim.push(tint(place(block(long, 0.33, 0.1, 0.025), [s * (half - long / 2 - 0.01), 0.17 + i * 0.34, 0.01]), 0.78 + rng() * 0.25));
    }
  }
  to.trim.push(place(block(1.4, 0.13, 0.42, 0.025), [doorX, 0.2, 0.12]), place(block(sw + 0.36, 0.2, 0.16, 0.03), [shopX, sy + sh + 0.13, 0.03]));
  for (let i = 0; i < 6; i++) {
    to.timber.push(place(timberBeam(0.172, 2.12, 0.06, rng), [doorX - 0.435 + i * 0.174, 1.06, -0.24]));
  }
  for (const y of [0.5, 1.5]) {
    to.iron.push(sweep([[doorX - 0.5, y, -0.2], [doorX, y, -0.195], [doorX + 0.3, y, -0.195], [doorX + 0.36, y + 0.05, -0.19]], (t) => 0.02 * (1 - 0.6 * t), {seg: 20, sides: 6}));
    for (let i = 0; i < 4; i++) to.iron.push(place(new THREE.SphereGeometry(0.016, 8, 6), [doorX - 0.4 + i * 0.2, y, -0.175]));
  }
  to.iron.push(place(new THREE.TorusGeometry(0.06, 0.011, 8, 24), [doorX + 0.32, 1.02, -0.18]));
  addWindow(to, rng, shopX, sy, -0.24, sw, sh, opts.lit[0], false);

  // Jetty: joist ends and curved brackets carrying the upper floor
  for (let x = -half + 0.14; x <= half - 0.1; x += 0.46) {
    to.timber.push(place(timberBeam(0.15, 0.62, 0.17, rng), [x, floor + 0.03, JETTY / 2 + 0.02], [Math.PI / 2, 0, 0]));
  }
  for (const x of [-half + 0.12, 0, half - 0.12]) {
    to.timber.push(sweep([[x, floor - 0.72, 0.05], [x, floor - 0.42, 0.1], [x, floor - 0.16, 0.24], [x, floor - 0.04, JETTY + 0.02]], (t) => 0.062 + 0.02 * Math.sin(t * Math.PI), {seg: 18, sides: 8, uv: 2}));
  }

  // Upper floor: plaster panels between oak framing
  const face = JETTY;
  to.plaster.push(place(new THREE.BoxGeometry(width - 0.04, top - floor, 2.4), [0, (top + floor) / 2, face - 1.2]));
  const beam = (w: number, x0: number, y0: number, x1: number, y1: number, d = 0.1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    to.timber.push(place(timberBeam(w, len, d, rng), [(x0 + x1) / 2, (y0 + y1) / 2, face + 0.012], [0, 0, Math.atan2(-(x1 - x0), y1 - y0)]));
  };
  const base = floor + 0.2;
  beam(0.24, -half, base, half, base, 0.2);
  beam(0.2, -half, top - 0.08, half, top - 0.08, 0.18);
  const posts = [-half + 0.09, -half * 0.42, half * 0.42, half - 0.09];
  posts.forEach((x) => beam(0.17, x, base, x, top, 0.13));
  const mid = base + (top - base) * 0.42;
  for (const s of [-1, 1]) {
    const [a, b] = [s * half * 0.42, s * (half - 0.09)];
    beam(0.13, a, mid, b, mid);
    if (opts.cross) {
      beam(0.11, a, base + 0.1, b, mid, 0.075);
      beam(0.11, b, base + 0.1, a, mid, 0.085);
    } else {
      to.timber.push(sweep([[b, base + 0.12, face + 0.02], [b - s * 0.18, base + 0.5, face + 0.02], [a + s * 0.05, mid, face + 0.02]], () => 0.055, {seg: 14, sides: 6, uv: 2}));
    }
    beam(0.11, (a + b) / 2, mid, (a + b) / 2, top - 0.1, 0.085);
  }
  addWindow(to, rng, 0, mid - 0.1, face, half * 0.74, top - mid - 0.3, opts.lit[1], true);

  // Street-facing gable with bargeboards and a slate roof
  const rise = half * 1.02;
  const gz = face + 0.2;
  const gable = new THREE.Shape();
  gable.moveTo(-half, 0);
  gable.lineTo(half, 0);
  gable.lineTo(0, rise);
  gable.closePath();
  to.plaster.push(place(new THREE.ExtrudeGeometry(gable, {depth: 2.4, bevelEnabled: false}), [0, top, gz - 2.4]));
  const gbeam = (w: number, x0: number, y0: number, x1: number, y1: number, z: number, d = 0.12) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    to.timber.push(place(timberBeam(w, len, d, rng), [(x0 + x1) / 2, top + (y0 + y1) / 2, z], [0, 0, Math.atan2(-(x1 - x0), y1 - y0)]));
  };
  gbeam(0.22, -half - 0.05, 0.04, half + 0.05, 0.04, gz, 0.2);
  gbeam(0.13, 0, 1.2, 0, rise, gz);
  gbeam(0.13, -half * 0.5, rise * 0.45, half * 0.5, rise * 0.45, gz);
  for (const s of [-1, 1]) {
    gbeam(0.24, s * (half + 0.2), -0.16, 0, rise + 0.08, gz + 0.3, 0.09);
    const len = Math.hypot(half + 0.25, rise + 0.25);
    const tilt = Math.atan2(rise + 0.25, half + 0.25);
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9;
      to.slate.push(tint(place(block(len / 9 + 0.05, 0.045, 2.8, 0.012), [s * (half + 0.25) * (1 - t), top - 0.12 + (rise + 0.25) * t + 0.05, gz - 1.05], [0, 0, -s * (tilt - 0.12)]), 0.8 + rng() * 0.4));
    }
  }
  addWindow(to, rng, 0, top + 0.42, gz - 0.02, 0.62, 0.72, opts.lit[2], false);
  return to;
}

function placeBin(target: Bin, source: Bin, pos: Vec3, turn: number) {
  for (const key of Object.keys(source) as (keyof Bin)[]) {
    for (const g of source[key]) target[key].push(place(normalize(g), pos, [0, turn, 0]));
  }
}

// ---------------------------------------------------------------------------
// Bridge, street edge and props
// ---------------------------------------------------------------------------

function addBridge(to: Bin) {
  const rng = seededRandom(771);
  const s = new THREE.Shape();
  s.moveTo(-5, 0);
  s.lineTo(5, 0);
  s.lineTo(5, 5.55);
  s.lineTo(-5, 5.55);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-2.3, 0);
  hole.lineTo(-2.3, 2.45);
  hole.absarc(0, 2.45, 2.3, Math.PI, 0, true);
  hole.lineTo(2.3, 0);
  hole.closePath();
  s.holes.push(hole);
  to.stone.push(place(new THREE.ExtrudeGeometry(s, {depth: 1.7, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 2, curveSegments: 40}), [0, 0, ARCH_Z - 0.85]));
  const front = ARCH_Z + 0.9;
  to.trim.push(place(archStones(2.3, 0.12, 25, rng), [0, 2.45, front - 0.05]));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const long = i % 2 ? 0.62 : 0.44;
      to.trim.push(tint(place(block(long, 0.39, 0.22, 0.03), [side * (2.3 + long / 2 - 0.03), 0.2 + i * 0.4, front]), 0.8 + rng() * 0.25));
    }
    to.trim.push(place(block(0.8, 0.14, 0.34, 0.03), [side * 2.62, 2.42, front + 0.02]));
  }
  for (let x = -4.5; x <= 4.5; x += 0.5) to.trim.push(place(block(0.18, 0.26, 0.34, 0.04), [x, 5.42, front + 0.08]));
  to.trim.push(place(block(9.6, 0.16, 0.5, 0.03), [0, 5.63, front]));
  // Covered timber gallery across the top
  const gz = ARCH_Z + 0.85;
  to.plaster.push(place(new THREE.BoxGeometry(9.4, 1.9, 1.6), [0, 6.65, ARCH_Z]));
  const post = (x: number) => to.timber.push(place(timberBeam(0.17, 1.95, 0.16, rng), [x, 6.65, gz - 0.02]));
  for (const x of [-3.4, -2.3, -1.15, 0, 1.15, 2.3, 3.4]) post(x);
  for (const y of [5.82, 7.55]) {
    for (const x of [-2.35, 2.35]) to.timber.push(place(timberBeam(0.2, 4.7, 0.2, rng), [x, y, gz], [0, 0, Math.PI / 2]));
  }
  for (const x of [-2.85, -0.575, 0.575, 2.85]) addWindow(to, rng, x, 6.35, gz - 0.06, 0.72, 0.85, Math.abs(x) < 1 ? 1 : 0.12, false);
  for (let i = 0; i < 6; i++) {
    to.slate.push(tint(place(block(9.8, 0.05, 0.4, 0.012), [0, 7.68 + i * 0.2, gz + 0.32 - i * 0.24], [0.66, 0, 0]), 0.8 + rng() * 0.4));
  }
}

function addStreetEdge(to: Bin) {
  const rng = seededRandom(88);
  for (const side of [-1, 1]) {
    let z = -18;
    while (z < 4.5) {
      const len = 0.7 + rng() * 0.5;
      to.trim.push(tint(place(block(0.24, 0.2, len - 0.015, 0.035), [side * (CURB_X + (rng() - 0.5) * 0.02), 0.06 + rng() * 0.012, z + len / 2], [0, 0, (rng() - 0.5) * 0.03]), 0.72 + rng() * 0.3));
      z += len;
    }
  }
}

export const barrelShape: LoftOptions = {
  rings: [[0, 0.27, 0.27, 0.27], [0.22, 0.33, 0.33, 0.33], [0.46, 0.355, 0.355, 0.355], [0.7, 0.33, 0.33, 0.33], [0.92, 0.27, 0.27, 0.27]],
  nu: 126, nv: 8, uv: 0.9,
  disp: (a) => -0.009 * bump(fract((a / Math.PI) * 9) - 0.5, 0.07),
  shade: (a) => (0.85 + 0.15 * Math.sin(Math.floor((a / Math.PI) * 9 + 0.5) * 12.9)) * (1 - 0.55 * bump(fract((a / Math.PI) * 9) - 0.5, 0.06)),
};

function addProps(to: Bin) {
  const rng = seededRandom(3190);
  const y0 = 0.15;
  const barrel = (x: number, z: number, r: number) => {
    to.timber.push(place(loft(barrelShape), [x, y0, z], [0, r, 0]), place(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 32), [x, y0 + 0.88, z]));
    for (const [y, w] of [[0.08, 0.3], [0.28, 0.345], [0.64, 0.345], [0.84, 0.3]]) {
      to.iron.push(place(loft({rings: [[-0.024, w, w, w], [0.024, w, w, w]], nu: 60, nv: 2, thick: 0.005}), [x, y0 + y, z]));
    }
  };
  const crate = (x: number, y: number, z: number, size: number, r: number) => {
    const parts: THREE.BufferGeometry[] = [];
    const n = 4;
    const w = size / n;
    for (let f = 0; f < 4; f++) {
      const face: THREE.BufferGeometry[] = [];
      for (let i = 0; i < n; i++) face.push(place(timberBeam(w - 0.008, size, 0.03, rng), [-size / 2 + w * (i + 0.5), 0, size / 2]));
      for (const s of [-1, 1]) face.push(place(timberBeam(0.08, size, 0.03, rng), [0, s * (size / 2 - 0.05), size / 2 + 0.025], [0, 0, Math.PI / 2]));
      face.push(place(timberBeam(0.07, size * 1.12, 0.022, rng), [0, 0, size / 2 + 0.022], [0, 0, 0.72]));
      parts.push(place(merge(...face), [0, 0, 0], [0, (f * Math.PI) / 2, 0]));
    }
    for (let i = 0; i < n; i++) parts.push(place(timberBeam(w - 0.008, size, 0.03, rng), [-size / 2 + w * (i + 0.5), size / 2, 0], [Math.PI / 2, 0, 0]));
    to.timber.push(place(merge(...parts), [x, y0 + y + size / 2, z], [0, r, 0]));
  };
  barrel(-3.28, -4.0, 0.3);
  barrel(-3.2, -4.75, 1.7);
  barrel(3.3, -6.4, 0.8);
  crate(3.22, 0, -3.7, 0.72, 0.14);
  crate(3.2, 0.735, -3.66, 0.5, -0.3);
  crate(3.26, 0, -4.5, 0.58, -0.2);
  crate(-3.26, 0, -0.35, 0.6, 0.22);

  // Hanging shop signs
  for (const [side, z] of [[1, -1.9], [-1, -5.6]] as [number, number][]) {
    const x = side * (WALL_X - JETTY - 0.05);
    const inward = -side;
    to.iron.push(
      sweep([[x, 4.62, z], [x + inward * 0.5, 4.66, z], [x + inward * 0.98, 4.62, z]], () => 0.017, {seg: 20, sides: 8}),
      sweep([[x, 4.95, z], [x + inward * 0.3, 4.92, z], [x + inward * 0.42, 4.76, z], [x + inward * 0.32, 4.68, z], [x + inward * 0.24, 4.76, z], [x + inward * 0.31, 4.81, z]], () => 0.012, {seg: 40, sides: 8}),
    );
    for (const d of [0.36, 0.84]) to.iron.push(sweep([[x + inward * d, 4.64, z], [x + inward * d, 4.46, z]], () => 0.008, {seg: 3, sides: 6}));
    const board: LoftOptions = {rings: [[-0.028, 0.33, 0.25, 0.25], [0, 0.345, 0.265, 0.265], [0.028, 0.33, 0.25, 0.25]], nu: 60, nv: 6, uv: 1};
    to.timber.push(place(loft(board), [x + inward * 0.6, 4.2, z], [Math.PI / 2, 0, 0]), place(new THREE.CircleGeometry(1, 40), [x + inward * 0.6, 4.2, z + 0.029], [0, 0, 0], [0.33, 0.25, 1]));
    // Crossed swords in iron
    for (const s of [1, -1]) {
      to.iron.push(sweep([[x + inward * 0.6 - s * 0.18, 4.07, z + 0.036], [x + inward * 0.6 + s * 0.18, 4.33, z + 0.036]], (t) => 0.011 * (1 - 0.7 * t), {seg: 10, sides: 6}));
      to.iron.push(sweep([[x + inward * 0.6 - s * 0.155, 4.145, z + 0.036], [x + inward * 0.6 - s * 0.095, 4.07, z + 0.036]], () => 0.009, {seg: 5, sides: 6}));
    }
  }
}

/** Town roofs and a church spire beyond the arch. */
function buildSkyline() {
  const rng = seededRandom(614);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const x = -11 + i * 1.45 + rng() * 0.6;
    if (Math.abs(x + 2.4) < 1.6) continue;
    const w = 1.5 + rng() * 1.1;
    const h = 1.6 + rng() * 2.2;
    const z = -30 - rng() * 5;
    parts.push(place(new THREE.BoxGeometry(w, h, 1.5), [x, h / 2, z]));
    parts.push(place(new THREE.ConeGeometry(w * 0.82, w * 0.95, 4), [x, h + w * 0.47, z], [0, Math.PI / 4, 0]));
    if (rng() > 0.5) parts.push(place(new THREE.BoxGeometry(0.24, 1.1, 0.24), [x + w * 0.28, h + 0.6, z]));
  }
  parts.push(place(new THREE.BoxGeometry(1.7, 5.4, 1.7), [2.7, 2.7, -34]), place(new THREE.ConeGeometry(1.25, 4.6, 8), [2.7, 7.6, -34]), place(new THREE.BoxGeometry(0.07, 0.9, 0.07), [2.7, 10.2, -34]), place(new THREE.BoxGeometry(0.42, 0.07, 0.07), [2.7, 10.3, -34]));
  return merge(...parts);
}

// ---------------------------------------------------------------------------
// Painted textures
// ---------------------------------------------------------------------------

/** Wet setts laid in rows: color, normal and roughness for a 1.6 m tile. */
function buildCobbles() {
  const size = 1024;
  const rng = seededRandom(2718);
  const rowCount = 12;
  const rows = Array.from({length: rowCount}, () => {
    const cuts = [0];
    const shift = rng();
    while (cuts[cuts.length - 1] < 0.93) cuts.push(cuts[cuts.length - 1] + 0.075 + rng() * 0.055);
    const scale = 1 / cuts[cuts.length - 1];
    return {shift, cuts: cuts.map((c) => c * scale), tone: cuts.map(() => rng()), lean: cuts.map(() => [rng() - 0.5, rng() - 0.5])};
  });
  const height = new Float32Array(size * size);
  const color = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  const TAU = Math.PI * 2;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const v = py / size;
      // Tileable wobble keeps the joints from looking ruled
      const wv = fract(v + 0.006 * Math.sin(u * TAU * 5 + 2 * Math.sin(v * TAU * 3)) + 1);
      const r = Math.min(rowCount - 1, Math.floor(wv * rowCount));
      const row = rows[r];
      const wu = fract(u + row.shift + 0.004 * Math.sin(v * TAU * 9 + r) + 1);
      let k = 0;
      while (k < row.cuts.length - 2 && wu >= row.cuts[k + 1]) k++;
      const w = row.cuts[k + 1] - row.cuts[k];
      const lx = (wu - row.cuts[k]) / w - 0.5;
      const ly = fract(wv * rowCount) - 0.5;
      const ex = (0.5 - Math.abs(lx)) * w * 1.6;
      const ey = (0.5 - Math.abs(ly)) * (1.6 / rowCount);
      const corner = 0.03;
      const edge = ex < corner && ey < corner ? corner - Math.hypot(corner - ex, corner - ey) : Math.min(ex, ey);
      const top = smoothstep(0.004, 0.034, edge);
      const grit = 0.5 + 0.25 * Math.sin(u * TAU * 61 + Math.sin(v * TAU * 47) * 2) + 0.25 * Math.sin(v * TAU * 83 + Math.sin(u * TAU * 53) * 2);
      const i = py * size + px;
      height[i] = top * (0.85 + 0.12 * row.tone[k] + 0.22 * (row.lean[k][0] * lx + row.lean[k][1] * ly)) + 0.018 * grit * top;
      const t = (0.42 + 0.3 * row.tone[k] + 0.07 * grit) * (0.28 + 0.72 * top);
      const warm = row.tone[(k + 3) % row.tone.length] * 0.12;
      color.set([255 * t * (0.92 + warm), 255 * t * 0.95, 255 * t * (1.04 - warm), 255], i * 4);
      // Water sits in the joints and slicks the crowns unevenly
      const wet = 0.27 + 0.27 * top * (0.35 + 0.65 * row.tone[(k + 1) % row.tone.length]) + 0.1 * grit * top;
      rough.set([255, 255 * wet, 0, 255], i * 4);
    }
  }
  const normal = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (a: number, b: number) => height[((b + size) % size) * size + ((a + size) % size)];
      const dx = (at(x - 1, y) - at(x + 1, y)) * 5.5;
      const dy = (at(x, y - 1) - at(x, y + 1)) * 5.5;
      const l = Math.hypot(dx, dy, 1);
      normal.set([(dx / l) * 127 + 128, (-dy / l) * 127 + 128, 127 / l + 128, 255], (y * size + x) * 4);
    }
  }
  const texture = (data: Uint8ClampedArray, srgb = false) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d')!.putImageData(new ImageData(data as any, size, size), 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 16;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {map: texture(color, true), normalMap: texture(normal), roughnessMap: texture(rough)};
}

/** Candlelit diamond panes held by lead strips. */
export function buildGlassArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(40);
  const glow = c.createRadialGradient(128, 215, 10, 128, 190, 230);
  glow.addColorStop(0, '#ffe9b0');
  glow.addColorStop(0.35, '#f0a848');
  glow.addColorStop(1, '#7a3a12');
  c.fillStyle = glow;
  c.fillRect(0, 0, 256, 320);
  for (let y = -1; y < 11; y++) {
    for (let x = -1; x < 9; x++) {
      const cx = x * 32 + (y % 2 ? 16 : 0);
      const cy = y * 32;
      c.beginPath();
      for (const [dx, dy] of [[0, -32], [16, 0], [0, 32], [-16, 0]]) c.lineTo(cx + dx, cy + dy);
      c.closePath();
      c.fillStyle = `rgba(${rng() > 0.5 ? '255,220,150' : '60,20,5'},${rng() * 0.3})`;
      c.fill();
      c.strokeStyle = '#120a06';
      c.lineWidth = 3;
      c.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Soft-edged blob used for puddles. */
function buildPuddleMask() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 256);
  c.filter = 'blur(9px)';
  c.fillStyle = '#fff';
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 82 + 16 * Math.sin(a * 3 + 1) + 10 * Math.sin(a * 5) + 6 * Math.sin(a * 9 + 2);
    c.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
  }
  c.fill();
  return new THREE.CanvasTexture(canvas);
}

export function buildMoonArt() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(1969);
  const halo = c.createRadialGradient(256, 256, 80, 256, 256, 256);
  halo.addColorStop(0, 'rgba(170,200,255,0.55)');
  halo.addColorStop(0.35, 'rgba(120,160,240,0.18)');
  halo.addColorStop(1, 'rgba(90,130,220,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, 512, 512);
  c.save();
  c.beginPath();
  c.arc(256, 256, 92, 0, Math.PI * 2);
  c.clip();
  c.fillStyle = '#f3f3ea';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 38; i++) {
    const [x, y, r] = [170 + rng() * 172, 170 + rng() * 172, 5 + rng() * 26];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(120,132,155,${0.15 + rng() * 0.25})`);
    g.addColorStop(1, 'rgba(120,132,155,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Six-sided iron lantern hanging from the origin, and its glass. */
export function buildLantern() {
  const hex = (rows: [number, number][], thick = 0) =>
    normalize(loft({rings: rows.map(([y, r]) => [y, r, r, r]), nu: 6, nv: rows.length * 3, thick}).toNonIndexed());
  const iron = [
    hex([[-0.29, 0.155], [-0.25, 0.135], [-0.17, 0.07], [-0.12, 0.04], [-0.1, 0]], 0),
    hex([[-0.31, 0.15], [-0.29, 0.155]], 0.02),
    hex([[-0.62, 0.0], [-0.6, 0.03], [-0.57, 0.085], [-0.55, 0.105]], 0),
    place(new THREE.TorusGeometry(0.035, 0.007, 8, 20), [0, -0.07, 0]),
    sweep([[0, 0.02, 0], [0, -0.05, 0]], () => 0.007, {seg: 3, sides: 6}),
    place(new THREE.SphereGeometry(0.02, 12, 10), [0, -0.63, 0]),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    iron.push(sweep([[Math.sin(a) * 0.142, -0.3, Math.cos(a) * 0.142], [Math.sin(a) * 0.104, -0.555, Math.cos(a) * 0.104]], () => 0.0085, {seg: 4, sides: 6}));
  }
  const glass = hex([[-0.55, 0.096], [-0.3, 0.134]]);
  return {
    iron: merge(...iron), glass,
    flame: loft({rings: [[-0.5, 0.012, 0.012, 0.012], [-0.46, 0.024, 0.024, 0.024], [-0.42, 0.016, 0.016, 0.016], [-0.36, 0, 0, 0]], nu: 14, nv: 12}),
  };
}

/** Scrolled bracket reaching from the wall (x = 0) toward +X. */
export function buildBracket() {
  return merge(
    place(block(0.03, 0.5, 0.09, 0.008), [0.015, 0, 0]),
    sweep([[0, 0.16, 0], [0.4, 0.2, 0], [0.75, 0.15, 0], [0.82, 0.08, 0], [0.76, 0.03, 0]], (t) => 0.017 - 0.006 * t, {seg: 40, sides: 8}),
    sweep([[0, -0.2, 0], [0.18, -0.14, 0], [0.36, 0.05, 0], [0.32, 0.14, 0], [0.24, 0.1, 0], [0.27, 0.05, 0]], (t) => 0.014 - 0.006 * t, {seg: 40, sides: 8}),
  );
}

/** Gently swaying street lantern. `side` is the wall it hangs from. */
export function HangingAlleyLantern({position, side, intensity, color, g, iron}: {
  position: Vec3;
  side: -1 | 1;
  intensity: number;
  color: string;
  g: {lantern: ReturnType<typeof buildLantern>; bracket: THREE.BufferGeometry};
  iron: THREE.Material;
}) {
  const swingRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const phase = position[0] * 1.4 + position[2] * 2.1;
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (swingRef.current) {
      swingRef.current.rotation.z = Math.sin(t * 1.35 + phase) * 0.055;
      swingRef.current.rotation.x = Math.cos(t * 1.05 + phase) * 0.03;
    }
    if (lightRef.current) {
      lightRef.current.intensity = intensity * (1 + Math.sin(t * 11 + phase) * 0.07 + Math.sin(t * 19 + phase) * 0.04);
    }
  });
  return (
    <group position={position} rotation={[0, side > 0 ? Math.PI : 0, 0]}>
      <mesh geometry={g.bracket} material={iron} castShadow />
      <group ref={swingRef} position={[0.76, 0.03, 0]}>
        <mesh geometry={g.lantern.iron} material={iron} />
        <mesh geometry={g.lantern.glass}>
          <meshBasicMaterial color={[1.5, 0.72, 0.2]} transparent opacity={0.72} side={THREE.DoubleSide} />
        </mesh>
        <mesh geometry={g.lantern.flame}>
          <meshBasicMaterial color={[7, 4.2, 1.4]} />
        </mesh>
        <pointLight ref={lightRef} color={color} intensity={intensity} distance={13} decay={1.6} position={[0, -0.45, 0]} />
      </group>
    </group>
  );
}

/**
 * Silvery-Blue Volumetric Moonlight Shafts slicing diagonally between the
 * overhanging half-timbered eaves and through the stone overpass arch.
 */
function VolumetricMoonlightShafts({
  lightingMode,
}: {
  lightingMode: LightingMode;
}) {
  const groupRef = useRef<THREE.Group>(null);

  const shaftTex = useMemo(() => {
    const w = 256;
    const h = 512;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, w, h);

    const gradH = ctx.createLinearGradient(0, 0, w, 0);
    gradH.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradH.addColorStop(0.24, 'rgba(205, 228, 255, 0.36)');
    gradH.addColorStop(0.5, 'rgba(232, 244, 255, 0.92)');
    gradH.addColorStop(0.76, 'rgba(205, 228, 255, 0.36)');
    gradH.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradH;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const gradV = ctx.createLinearGradient(0, 0, 0, h);
    gradV.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    gradV.addColorStop(0.16, 'rgba(255, 255, 255, 0.92)');
    gradV.addColorStop(0.68, 'rgba(255, 255, 255, 0.42)');
    gradV.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradV;
    ctx.fillRect(0, 0, w, h);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  const tint =
    lightingMode === 'noon'
      ? '#fff5dc'
      : lightingMode === 'sunset'
        ? '#ffd3a6'
        : lightingMode === 'fog'
          ? '#d2e2ed'
          : '#a8cdfa';

  const baseOpacity =
    lightingMode === 'midnight'
      ? 0.16
      : lightingMode === 'fog'
        ? 0.14
        : 0.12;

  const shafts = useMemo(
    () => [
      // Diagonal moonbeam cascading over Duchess Isolde onto wet cobbles
      {
        pos: [0.65, 3.8, -1.9] as [number, number, number],
        rot: [0.06, -0.1, 0.44] as [number, number, number],
        size: [2.7, 10.6] as [number, number],
        mult: 1.12,
      },
      // Second beam streaming past the middle balconies
      {
        pos: [0.9, 4.1, -5.2] as [number, number, number],
        rot: [0.08, -0.08, 0.46] as [number, number, number],
        size: [3.1, 11.2] as [number, number],
        mult: 0.96,
      },
      // Deep atmospheric shaft pouring through the rear arched overpass bridge
      {
        pos: [0.2, 3.4, -9.2] as [number, number, number],
        rot: [0.24, 0.05, 0.36] as [number, number, number],
        size: [3.6, 10.4] as [number, number],
        mult: 1.05,
      },
      // Soft cross-depth veil plane
      {
        pos: [0.25, 3.7, -3.5] as [number, number, number],
        rot: [0.08, 0.28, 0.44] as [number, number, number],
        size: [2.4, 10.0] as [number, number],
        mult: 0.68,
      },
    ],
    [],
  );

  useFrame(({clock}) => {
    const g = groupRef.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    for (let i = 0; i < g.children.length; i++) {
      const m = g.children[i] as THREE.Mesh;
      const mat = m.material as THREE.MeshBasicMaterial;
      const spec = shafts[i];
      if (mat && spec) {
        mat.opacity =
          baseOpacity *
          spec.mult *
          (0.88 + Math.sin(t * 0.65 + i * 1.5) * 0.12);
      }
    }
  });

  return (
    <group ref={groupRef}>
      {shafts.map((s, idx) => (
        <mesh key={idx} position={s.pos} rotation={s.rot} renderOrder={2}>
          <planeGeometry args={s.size} />
          <meshBasicMaterial
            map={shaftTex}
            color={tint}
            transparent
            opacity={baseOpacity * s.mult}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Fine silver falling rain streaks + animated puddle ripple rings on the wet cobbles.
 */
function AlleyRainAndRipples({lightingMode}: {lightingMode: LightingMode}) {
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const ripplesRef = useRef<THREE.Group>(null);

  const drops = useMemo(() => {
    const rng = seededRandom(4421);
    return Array.from({length: RAIN_COUNT}, () => ({
      x: (rng() - 0.5) * 8.4,
      y: rng() * 7.5,
      // Kept behind the duel, where a near streak could pass for a blade
      z: -11 + rng() * 9,
      speed: 7.2 + rng() * 3.8,
      len: 0.22 + rng() * 0.18,
    }));
  }, []);

  const puddles = useMemo(
    () => [
      {x: -0.95, z: -0.35, phase: 0.0},
      {x: 0.85, z: -1.85, phase: 1.2},
      {x: -0.55, z: -3.2, phase: 2.3},
      {x: 1.15, z: -4.6, phase: 3.1},
      {x: -1.1, z: -6.1, phase: 4.4},
      {x: 0.45, z: -7.4, phase: 5.2},
    ],
    [],
  );

  useLayoutEffect(() => {
    const mesh = rainRef.current;
    if (!mesh) return;
    drops.forEach((d, i) => {
      _rainPos.set(d.x, d.y, d.z);
      _rainScale.set(0.0055, d.len, 0.0055);
      _rainMat.compose(_rainPos, _rainQuat, _rainScale);
      mesh.setMatrixAt(i, _rainMat);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [drops]);

  useFrame(({clock}, delta) => {
    const mesh = rainRef.current;
    const dt = Math.min(delta, 0.05);
    if (mesh) {
      for (let i = 0; i < RAIN_COUNT; i++) {
        const d = drops[i];
        d.y -= d.speed * dt;
        d.x -= 0.48 * dt;
        if (d.y < 0.05) {
          d.y = 7.4;
          d.x = ((d.x + 4.2) % 8.4) - 4.2;
        }
        _rainPos.set(d.x, d.y, d.z);
        _rainScale.set(0.0055, d.len, 0.0055);
        _rainMat.compose(_rainPos, _rainQuat, _rainScale);
        mesh.setMatrixAt(i, _rainMat);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    const rGroup = ripplesRef.current;
    if (rGroup) {
      const t = clock.getElapsedTime();
      for (let i = 0; i < rGroup.children.length; i++) {
        const ring = rGroup.children[i] as THREE.Mesh;
        const p = puddles[i];
        const cycle = (t * 0.95 + p.phase) % 1;
        ring.scale.setScalar(0.2 + cycle * 0.9);
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * 0.14;
      }
    }
  });

  const rainColor =
    lightingMode === 'noon'
      ? '#e2e8f0'
      : lightingMode === 'sunset'
        ? '#fde2c4'
        : '#bfd9ff';

  return (
    <group>
      {/* Fine Translucent Rain Streaks */}
      <instancedMesh
        ref={rainRef}
        args={[undefined, undefined, RAIN_COUNT]}
        frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color={rainColor}
          transparent
          opacity={0.28}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>

      {/* Expanding Concentric Raindrop Ripples on Wet Alley Puddles */}
      <group ref={ripplesRef}>
        {puddles.map((p, idx) => (
          <mesh
            key={idx}
            position={[p.x, 0.018, p.z]}
            rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.14, 0.165, 24]} />
            <meshBasicMaterial
              color={rainColor}
              transparent
              opacity={0.25}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

let cached: ReturnType<typeof buildAll> | null = null;

function buildAll() {
  const to = bin();
  // Built as [z, seed, options]; the pair beyond the arch closes the view.
  const houses: [number, number, number, Parameters<typeof buildHouse>[2]][] = [
    [-1, -5.75, 11, {door: -1.05, shop: false, lit: [0.9, 1, 0.15], cross: false, tall: 2.45}],
    [-1, -1.6, 23, {door: 1.05, shop: true, lit: [1, 0.12, 0.8], cross: true, tall: 2.6}],
    [-1, 2.55, 37, {door: -1, shop: false, lit: [0.2, 0.9, 0.1], cross: false, tall: 2.4}],
    [1, -5.75, 41, {door: 1.1, shop: true, lit: [0.9, 0.15, 0.9], cross: true, tall: 2.55}],
    [1, -1.6, 53, {door: -1.1, shop: false, lit: [0.15, 1, 0.12], cross: false, tall: 2.4}],
    [1, 2.55, 67, {door: 1, shop: true, lit: [0.9, 0.3, 0.1], cross: true, tall: 2.5}],
    [-1, -11.6, 71, {door: 1, shop: false, lit: [0.8, 0.9, 0.1], cross: true, tall: 2.4}],
    [1, -12.0, 83, {door: -1, shop: false, lit: [0.15, 0.9, 0.7], cross: false, tall: 2.6}],
    [-1, -15.8, 97, {door: -1, shop: false, lit: [0.1, 0.8, 0.1], cross: false, tall: 2.5}],
    [1, -16.2, 101, {door: 1, shop: false, lit: [0.8, 0.12, 0.1], cross: true, tall: 2.4}],
  ];
  for (const [side, z, seed, options] of houses) {
    placeBin(to, buildHouse(seed, 4.12, options), [side * (z < ARCH_Z ? 2.75 : WALL_X), 0, z], (-side * Math.PI) / 2);
  }
  addBridge(to);
  addStreetEdge(to);
  addProps(to);
  const pavement = merge(...[-1, 1].map((side) => place(new THREE.BoxGeometry(1.1, 0.14, 23), [side * (CURB_X + 0.6), 0.07, -7])));
  return {
    stone: weather(merge(...to.stone), 0.42),
    trim: weather(merge(...to.trim), 0.6),
    plaster: boxUV(merge(...to.plaster), 0.45),
    timber: merge(...to.timber),
    iron: merge(...to.iron),
    slate: boxUV(merge(...to.slate), 0.9),
    glass: merge(...to.glass),
    pavement: boxUV(pavement, 0.55),
    street: boxUV(place(new THREE.PlaneGeometry(CURB_X * 2 + 0.1, 26), [0, 0, 0], [-Math.PI / 2, 0, 0]), 1 / 1.6),
    skyline: buildSkyline(),
    lantern: buildLantern(),
    bracket: buildBracket(),
    cobbles: buildCobbles(),
    glassArt: buildGlassArt(),
    puddle: buildPuddleMask(),
    moon: buildMoonArt(),
  };
}

function Part({geo, mat}: {geo: THREE.BufferGeometry; mat: THREE.Material}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />;
}

const PUDDLES: [number, number, number, number, number][] = [
  // x, z, width, depth, turn
  [-1.0, -0.4, 1.7, 1.1, 0.3], [1.05, -1.9, 1.5, 1.2, 1.4], [-0.6, -3.3, 1.9, 1.2, 2.2],
  [1.2, -4.7, 1.7, 1.3, 0.8], [-1.2, -6.1, 1.8, 1.2, 3.4], [0.4, -7.5, 2.0, 1.2, 4.1],
];

/** How brightly the candlelit windows read against each time of day. */
const WINDOW_GLOW: Record<LightingMode, number> = {noon: 0.45, sunset: 0.8, midnight: 1.7, fog: 1.3};

export function MoonlitAlleyHighPoly({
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
      stone: scanned('wall', {color: '#7c8698', relief: 1.4, roughness: 0.8}),
      trim: scanned('trim', {color: '#8593a6', relief: 0.8, roughness: 0.75}),
      plaster: scanned('trim', {color: '#cfc2a8', relief: 0.45}),
      timber: scanned('timber', {color: '#5d4636', relief: 1.2, roughness: 0.8}),
      slate: scanned('trim', {color: '#3c4454', relief: 0.8, roughness: 0.5}),
      pavement: scanned('paving', {color: '#6f7a8b', relief: 1.2, roughness: 0.55}),
      iron: forged('#4b4a4e', 0.4),
      street: new THREE.MeshStandardMaterial({
        ...g.cobbles, color: '#7f8c9f', roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9),
      }),
      water: new THREE.MeshStandardMaterial({
        color: '#0b1018', roughness: 0.3, alphaMap: g.puddle, transparent: true, opacity: 0.72, depthWrite: false,
      }),
    }),
    [g],
  );
  const glow = WINDOW_GLOW[lightingMode];
  const night = lightingMode === 'midnight' || lightingMode === 'fog';
  const skylineColor = {noon: '#7d97b5', sunset: '#b9a98f', midnight: '#111a30', fog: '#66727a'}[lightingMode];

  return (
    <group>
      <mesh geometry={g.street} material={m.street} position={[0, 0.002, -8]} receiveShadow />
      {PUDDLES.map(([x, z, w, d, turn], i) => (
        <mesh key={i} material={m.water} position={[x, 0.008, z]} rotation={[-Math.PI / 2, 0, turn]} receiveShadow>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
      <mesh geometry={g.pavement} material={m.pavement} receiveShadow />
      <Part geo={g.stone} mat={m.stone} />
      <Part geo={g.trim} mat={m.trim} />
      <Part geo={g.plaster} mat={m.plaster} />
      <Part geo={g.timber} mat={m.timber} />
      <Part geo={g.slate} mat={m.slate} />
      <Part geo={g.iron} mat={m.iron} />
      <mesh geometry={g.glass}>
        <meshBasicMaterial map={g.glassArt} vertexColors color={[glow, glow * 0.92, glow * 0.8]} />
      </mesh>

      {/* Town and moon beyond the arch */}
      <mesh geometry={g.skyline}>
        <meshBasicMaterial color={skylineColor} fog={false} />
      </mesh>
      {night && (
        <mesh position={[-3.1, 8.6, -40]}>
          <planeGeometry args={[11, 11]} />
          <meshBasicMaterial
            map={g.moon}
            color={lightingMode === 'fog' ? [0.6, 0.65, 0.7] : [1.5, 1.6, 1.85]}
            transparent
            opacity={lightingMode === 'fog' ? 0.5 : 1}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      )}
      <pointLight
        color={lightingMode === 'midnight' ? '#9cc4ff' : '#fff0d0'}
        intensity={lightingMode === 'midnight' ? 26 : 14}
        distance={18}
        decay={1.5}
        position={[0.4, 4.4, -12.2]}
      />

      {([[-1, -3.72], [1, -3.02], [-1, -7.15], [1, -7.15]] as [-1 | 1, number][]).map(([side, z]) => (
        <HangingAlleyLantern
          key={`${side}${z}`}
          position={[side * WALL_X, 2.72, z]}
          side={side}
          intensity={torchIntensity * 0.48}
          color={torchColor}
          g={g}
          iron={m.iron}
        />
      ))}

      <VolumetricMoonlightShafts lightingMode={lightingMode} />
      <AlleyRainAndRipples lightingMode={lightingMode} />
    </group>
  );
}
