/**
 * Bout 4: a vaulted Gothic library.
 *
 * Bookcases, stonework and furniture are merged into one mesh per material.
 * Every bookcase, panel and floorboard has a solid backing, so no light can
 * flicker through the seams.
 */
import {useFrame} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {block, tint, weather} from './CastleCourtyardHighPoly';
import {timberBeam} from './MoonlitAlleyHighPoly';
import {getCelestialOrbTexture} from './PbrMaterials';
import {boxUV, loft, merge, normalize, place, seededRandom, smoothstep, sweep, type Vec3} from './sculpt';
import type {LightingMode} from './types';

const TAU = Math.PI * 2;
/** Face of the bookcase backs, and of the window wall. */
const CASE_X = 4.85;
const APSE_Z = -9.6;
const BAY = 3.7;
/** Bays the camera can see; it never looks back past the last one. */
const BAYS = [-7.75, -4.05, -0.35];
const GALLERY_Y = 3.55;
const SPRING_Y = 6.7;
const APEX_Y = 9.3;

type Bin = Record<'stone' | 'trim' | 'oak' | 'brass' | 'books' | 'paper' | 'leather' | 'green', THREE.BufferGeometry[]>;
const bin = (): Bin => ({stone: [], trim: [], oak: [], brass: [], books: [], paper: [], leather: [], green: []});

/** Turns and moves everything in `from`, then adds it to `to`. */
function placeBin(to: Bin, from: Bin, pos: Vec3, turn: number) {
  for (const key of Object.keys(from) as (keyof Bin)[]) {
    for (const geo of from[key]) to[key].push(place(geo, pos, [0, turn, 0]));
  }
}

/** Round turned work from [y, radius] pairs. */
const lathe = (rows: [number, number][], nu = 16, nv = rows.length * 3) =>
  loft({rings: rows.map(([y, r]) => [y, r, r, r]), nu, nv, uv: 1});

/** Outline of a pointed arch: half width w, springing at y = 0. */
function pointedArch(w: number, rise: number, steps = 10): [number, number][] {
  // Each side is an arc centered on the springing line.
  const r = (w * w + rise * rise) / (2 * w);
  const top = Math.asin(rise / r);
  const right = Array.from({length: steps + 1}, (_, i): [number, number] => {
    const a = (top * i) / steps;
    return [w - r + r * Math.cos(a), r * Math.sin(a)];
  });
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
}

const trace = (points: [number, number][], z: number, r: number, seg = 48) =>
  sweep(points.map(([x, y]): Vec3 => [x, y, z]), () => r, {seg, sides: 7, uv: 1});

// ---------------------------------------------------------------------------
// Books
// ---------------------------------------------------------------------------

const SPINES = 8;

/** Book standing on y = 0 with its rounded spine facing +Z. */
function book(w: number, h: number, d: number, tone: THREE.Color, design: number) {
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const col: number[] = [];
  const arc = 3;
  const bow = Math.min(0.012, w * 0.22);
  const front = (i: number): [number, number] => {
    const t = (i / arc) * 2 - 1;
    return [t * w * 0.5, bow * (1 - t * t)];
  };
  const quad = (pts: Vec3[], uvs: [number, number][], shade: number[]) => {
    const n = pos.length / 3;
    pts.forEach((p, k) => {
      pos.push(...p);
      uv.push(...uvs[k]);
      col.push(tone.r * shade[k], tone.g * shade[k], tone.b * shade[k]);
    });
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const u = (t: number) => (design + 0.02 + 0.96 * t) / SPINES;
  for (let i = 0; i < arc; i++) {
    const [[x0, z0], [x1, z1]] = [front(i), front(i + 1)];
    const edge = (k: number) => 1 - 0.5 * Math.abs((k / arc) * 2 - 1) ** 3;
    quad([[x0, 0, z0], [x1, 0, z1], [x1, h, z1], [x0, h, z0]],
      [[u(i / arc), 0], [u((i + 1) / arc), 0], [u((i + 1) / arc), 1], [u(i / arc), 1]],
      [edge(i) * 0.7, edge(i + 1) * 0.7, edge(i + 1), edge(i)]);
    // Top edge of the cover
    quad([[x0, h, z0], [x1, h, z1], [x1, h, -d], [x0, h, -d]], [[u(0.1), 0.5], [u(0.1), 0.5], [u(0.1), 0.5], [u(0.1), 0.5]], [0.7, 0.7, 0.25, 0.25]);
  }
  for (const s of [1, -1]) {
    const near: Vec3 = [s * w * 0.5, 0, 0];
    const far: Vec3 = [s * w * 0.5, 0, -d];
    const [a, b] = s > 0 ? [near, far] : [far, near];
    const [sa, sb] = s > 0 ? [0.6, 0.2] : [0.2, 0.6];
    quad([a, b, [b[0], h, b[2]], [a[0], h, a[2]]], [[u(0.1), 0.5], [u(0.1), 0.5], [u(0.1), 0.5], [u(0.1), 0.5]], [sa, sb, sb, sa]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const BINDINGS = ['#7a2a1e', '#5b2016', '#8a5a2c', '#6b4424', '#2f4a36', '#263c4e', '#4a2c3e', '#a07a44', '#3a2a20', '#7d3d22'].map((c) => new THREE.Color(c));

/** Fills a shelf of width `w` centered on x, standing at y. */
function fillShelf(to: Bin, rng: () => number, x: number, y: number, z: number, w: number, tall: number) {
  let at = -w / 2 + 0.02;
  while (at < w / 2 - 0.07) {
    // Sets of matching volumes, with the odd gap or leaning book between
    const tone = BINDINGS[Math.floor(rng() * BINDINGS.length)];
    const design = Math.floor(rng() * SPINES);
    const thick = 0.034 + rng() * 0.036;
    const high = tall * (0.6 + rng() * 0.32);
    const run = 2 + Math.floor(rng() * 6);
    for (let i = 0; i < run && at + thick < w / 2 - 0.02; i++) {
      const wear = 0.78 + rng() * 0.4;
      to.books.push(place(
        book(thick * 0.985, high * (0.985 + rng() * 0.02), 0.2, tone.clone().multiplyScalar(wear), design),
        [x + at + thick / 2, y, z + rng() * 0.014]));
      at += thick;
    }
    const roll = rng();
    if (roll < 0.22 && at + 0.16 < w / 2) {
      const lean = 0.2 + rng() * 0.08;
      to.books.push(place(book(0.04, high * 0.92, 0.2, BINDINGS[Math.floor(rng() * 10)], design), [x + at + 0.04 + high * Math.sin(lean) * 0.96, y + 0.008, z], [0, 0, lean]));
      at += 0.09 + high * Math.sin(lean);
    } else if (roll < 0.36 && at + 0.3 < w / 2) {
      // Small stack lying flat, spines out
      let up = y;
      for (let i = 0; i < 3; i++) {
        const t = 0.04 + rng() * 0.02;
        const flat = 0.24 - i * 0.02;
        to.books.push(place(book(t, flat, 0.19, BINDINGS[Math.floor(rng() * 10)], design), [x + at + 0.02 + flat, up + t / 2, z], [0, 0, Math.PI / 2]));
        up += t;
      }
      at += 0.28;
    }
  }
}

/** Tooled leather spines in gray and gold; each book adds its own color. */
function buildSpineArt() {
  const [cw, ch] = [128, 512];
  const canvas = document.createElement('canvas');
  canvas.width = cw * SPINES;
  canvas.height = ch;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(1851);
  for (let n = 0; n < SPINES; n++) {
    const x = n * cw;
    c.fillStyle = '#b9b2a8';
    c.fillRect(x, 0, cw, ch);
    for (let i = 0; i < 260; i++) {
      const tone = rng() > 0.5 ? 255 : 40;
      c.fillStyle = `rgba(${tone},${tone},${tone},${rng() * 0.08})`;
      c.fillRect(x + rng() * cw, rng() * ch, 2 + rng() * 14, 1 + rng() * 6);
    }
    const bands = 4 + (n % 3);
    for (let i = 0; i <= bands; i++) {
      const y = 34 + ((ch - 68) * i) / bands;
      // Raised cord with a highlight above and shadow below, and gilt rules
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(x, y - 6, cw, 5);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(x, y + 3, cw, 6);
      c.fillStyle = '#fff0b8';
      if (n !== 5) {
        c.fillRect(x, y - 14, cw, 4);
        c.fillRect(x, y + 13, cw, 4);
      }
      if (i < bands && i !== 1 && n % 2 === 0) {
        const mid = y + (ch - 68) / bands / 2;
        c.save();
        c.translate(x + cw / 2, mid);
        c.rotate(Math.PI / 4);
        c.fillRect(-13, -13, 26, 26);
        c.fillStyle = '#b9b2a8';
        c.fillRect(-6, -6, 12, 12);
        c.restore();
      }
    }
    // Title label
    const y1 = 34 + (ch - 68) / bands;
    c.fillStyle = n % 3 === 0 ? '#3b2a22' : '#e8d9b0';
    c.fillRect(x + 8, y1 + 20, cw - 16, (ch - 68) / bands - 38);
    c.fillStyle = n % 3 === 0 ? '#fff0b8' : '#5a4632';
    for (let k = 0; k < 3; k++) c.fillRect(x + 26, y1 + 32 + k * 14, cw - 52 - (k % 2) * 18, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// ---------------------------------------------------------------------------
// Bookcases. Each bay is built facing +Z, then turned toward the hall.
// ---------------------------------------------------------------------------

const baluster = () =>
  lathe([[0, 0.034], [0.05, 0.034], [0.07, 0.02], [0.14, 0.026], [0.24, 0.041], [0.34, 0.026], [0.42, 0.018], [0.6, 0.017], [0.63, 0.028], [0.66, 0.018], [0.72, 0.03], [0.76, 0.03]], 8, 14);

/**
 * `ends` lists which outer posts to build (-1 or 1). Neighbors share a post,
 * because two in the same place would flicker against each other.
 */
function buildBay(seed: number, ends: number[]) {
  const b = bin();
  const rng = seededRandom(seed);
  const posts = [0, ...ends.map((e) => (e * BAY) / 2)];
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, tone = 1) =>
    b.oak.push(place(tint(boxUV(new THREE.BoxGeometry(w, h, d), 0.8), tone), [x, y, z]));
  /** Moulding running along the bay, grain lengthwise. */
  const rail = (h: number, d: number, y: number, z: number, len = BAY) =>
    b.oak.push(place(timberBeam(h, len, d, rng), [0, y, z], [0, 0, Math.PI / 2]));

  // One solid back, floor to vault
  slab(BAY, SPRING_Y + 0.9, 0.5, 0, (SPRING_Y + 0.9) / 2, -0.24, 0.34);
  // Base cupboards with raised panels
  slab(BAY, 0.86, 0.5, 0, 0.43, 0.25, 0.7);
  rail(0.16, 0.6, 0.08, 0.26);
  rail(0.07, 0.62, 0.885, 0.26);
  for (const x of [-1.32, -0.45, 0.45, 1.32]) {
    b.oak.push(place(timberBeam(0.72, 0.56, 0.05, rng), [x, 0.51, 0.505]));
    b.oak.push(place(timberBeam(0.52, 0.38, 0.05, rng), [x, 0.51, 0.53]));
    b.brass.push(place(new THREE.SphereGeometry(0.02, 12, 10), [x + (x % 0.9 > 0 ? -0.3 : 0.3), 0.55, 0.575]));
  }

  // Two arched openings below, two above the gallery
  for (const s of [-1, 1]) {
    const x = s * 0.91;
    for (const [base, top, z] of [[0.92, GALLERY_Y - 0.12, 0.44], [GALLERY_Y + 0.1, SPRING_Y - 0.18, 0.3]]) {
      const count = 4;
      const springing = top - 0.52;
      const step = (top - 0.06 - base) / count;
      for (let i = 0; i < count; i++) {
        const y = base + i * step;
        if (i > 0) slab(1.62, 0.045, z - 0.03, x, y - 0.022, (z - 0.03) / 2, 0.85);
        fillShelf(b, rng, x, y, z - 0.1, 1.58, step - 0.05);
      }
      // Arched head cut from a single board
      const head = new THREE.Shape();
      head.moveTo(0.84, 0);
      head.lineTo(0.84, 0.56);
      head.lineTo(-0.84, 0.56);
      head.lineTo(-0.84, 0);
      const arch = pointedArch(0.78, 0.44, 9);
      for (const [px, py] of [...arch].reverse()) head.lineTo(px, py);
      b.oak.push(place(tint(boxUV(new THREE.ExtrudeGeometry(head, {depth: 0.05, bevelEnabled: false}), 0.8), 0.9), [x, springing, z]));
      b.oak.push(place(tint(trace(arch, 0, 0.024, 24), 1.1), [x, springing, z + 0.05]));
      // Pierced quatrefoils in the corners
      for (const q of [-1, 1]) {
        b.oak.push(place(tint(new THREE.TorusGeometry(0.075, 0.016, 6, 14), 1.15), [x + q * 0.68, springing + 0.44, z + 0.052]));
      }
    }
  }
  // Clustered shafts between the openings
  for (const x of posts) {
    const wide = x === 0 ? 0.17 : 0.3;
    b.oak.push(place(timberBeam(wide, GALLERY_Y - 1, 0.5, rng), [x, 0.9 + (GALLERY_Y - 1) / 2, 0.29]));
    b.oak.push(place(timberBeam(wide, SPRING_Y - GALLERY_Y, 0.36, rng), [x, (SPRING_Y + GALLERY_Y) / 2, 0.2]));
    for (const [y0, y1, z] of [[0.92, GALLERY_Y - 0.2, 0.55], [GALLERY_Y + 0.1, SPRING_Y - 0.1, 0.39]]) {
      const h = y1 - y0;
      const r = x === 0 ? 0.045 : 0.06;
      b.oak.push(place(lathe([[0, r * 1.7], [0.06, r * 1.7], [0.1, r * 1.15], [0.14, r * 1.4], [0.18, r], [h - 0.3, r], [h - 0.26, r * 1.35], [h - 0.22, r * 1.05], [h - 0.06, r * 1.8], [h, r * 1.9]], 10, 24), [x, y0, z]));
    }
  }

  // Gallery: floor, brackets, carved fascia and balustrade
  const out = 1.35;
  slab(BAY, 0.1, out, 0, GALLERY_Y, out / 2, 0.75);
  rail(0.2, 0.08, GALLERY_Y - 0.04, out);
  rail(0.05, 0.13, GALLERY_Y + 0.07, out);
  for (const x of posts) {
    b.oak.push(sweep([[x, GALLERY_Y - 0.78, 0.55], [x, GALLERY_Y - 0.55, 0.62], [x, GALLERY_Y - 0.28, 0.85], [x, GALLERY_Y - 0.1, 1.24]], () => 0.05, {seg: 20, sides: 8, uv: 1}));
    b.oak.push(place(timberBeam(0.12, 1.02, 0.12, rng), [x, GALLERY_Y + 0.55, out - 0.04]));
    b.oak.push(place(lathe([[0, 0.02], [0.03, 0.06], [0.07, 0.075], [0.12, 0.05], [0.16, 0]], 14), [x, GALLERY_Y + 1.06, out - 0.04]));
  }
  for (let i = 0; i < 18; i++) {
    const x = -BAY / 2 + (BAY * (i + 0.5)) / 18;
    if (Math.abs(x) > 0.08) b.oak.push(place(baluster(), [x, GALLERY_Y + 0.1, out - 0.04]));
  }
  rail(0.08, 0.13, GALLERY_Y + 0.9, out - 0.04);

  // Cornice
  rail(0.2, 0.62, SPRING_Y - 0.05, 0.28);
  rail(0.1, 0.78, SPRING_Y + 0.1, 0.32);
  b.brass.push(place(new THREE.CylinderGeometry(0.02, 0.02, BAY, 10), [0, GALLERY_Y - 0.36, 0.68], [0, 0, Math.PI / 2]));
  return b;
}

// ---------------------------------------------------------------------------
// Window wall, vault and floor
// ---------------------------------------------------------------------------

const LANCETS = [
  {x: -2.75, w: 0.72, sill: 1.55, spring: 4.1, rise: 1.15},
  {x: 0, w: 0.86, sill: 1.55, spring: 4.6, rise: 1.4},
  {x: 2.75, w: 0.72, sill: 1.55, spring: 4.1, rise: 1.15},
];
const ROSE = {y: 7.45, r: 0.98};

function addApse(to: Bin) {
  const wall = new THREE.Shape();
  wall.moveTo(-5.4, 0);
  wall.lineTo(5.4, 0);
  wall.lineTo(5.4, 9.6);
  wall.lineTo(-5.4, 9.6);
  for (const {x, w, sill, spring, rise} of LANCETS) {
    const hole = new THREE.Path();
    hole.moveTo(x - w, sill);
    for (const [px, py] of [...pointedArch(w, rise, 14)].reverse()) hole.lineTo(x + px, spring + py);
    hole.lineTo(x + w, sill);
    hole.closePath();
    wall.holes.push(hole);
  }
  const rose = new THREE.Path();
  rose.absarc(0, ROSE.y, ROSE.r, 0, TAU, true);
  wall.holes.push(rose);
  to.stone.push(place(new THREE.ExtrudeGeometry(wall, {depth: 0.7, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 36}), [0, 0, APSE_Z - 0.7]));

  for (const {x, w, sill, spring, rise} of LANCETS) {
    const frame = (grow: number): [number, number][] => [
      [w + grow, sill - spring], [w + grow, (sill - spring) / 2],
      ...pointedArch(w + grow, rise + grow * 1.3, 14),
      [-w - grow, (sill - spring) / 2], [-w - grow, sill - spring],
    ];
    // Three rolls of moulding stepping back to the glass
    for (const [grow, z, r] of [[0.17, 0.07, 0.075], [0.03, 0.02, 0.055], [-0.03, -0.22, 0.045]]) {
      to.trim.push(place(trace(frame(grow), z, r, 72), [x, spring, APSE_Z]));
    }
    to.trim.push(place(block(w * 2 + 0.62, 0.16, 0.34, 0.03), [x, sill - 0.08, APSE_Z + 0.08]));
    // Tracery: a mullion splitting into two lights under a quatrefoil
    const z = APSE_Z - 0.34;
    const half = w / 2;
    const head = spring - 0.1;
    to.trim.push(place(lathe([[0, 0.04], [head - sill, 0.04]], 8, 2), [x, sill, z]));
    for (const s of [-1, 1]) {
      to.trim.push(place(trace(pointedArch(half, 0.62, 9), 0, 0.034, 44), [x + s * half, head, z]));
    }
    to.trim.push(place(new THREE.TorusGeometry(w * 0.3, 0.034, 8, 32), [x, spring + rise * 0.5, z]));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      to.trim.push(place(new THREE.TorusGeometry(w * 0.125, 0.017, 6, 20), [x + Math.cos(a) * w * 0.155, spring + rise * 0.5 + Math.sin(a) * w * 0.155, z]));
    }
  }
  // Rose window: rings, spokes and cusps
  const at = (g: THREE.BufferGeometry, z: number) => to.trim.push(place(g, [0, ROSE.y, APSE_Z + z]));
  at(new THREE.TorusGeometry(ROSE.r + 0.14, 0.09, 10, 64), 0.05);
  at(new THREE.TorusGeometry(ROSE.r, 0.055, 10, 64), -0.18);
  at(new THREE.TorusGeometry(0.25, 0.036, 8, 32), -0.34);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    to.trim.push(sweep([[Math.cos(a) * 0.25, ROSE.y + Math.sin(a) * 0.25, APSE_Z - 0.34], [Math.cos(a) * 0.76, ROSE.y + Math.sin(a) * 0.76, APSE_Z - 0.34]], () => 0.026, {seg: 3, sides: 8}));
    const m = a + TAU / 24;
    at(place(new THREE.TorusGeometry(0.2, 0.026, 8, 16, Math.PI), [Math.cos(m) * 0.75, Math.sin(m) * 0.75, 0], [0, 0, m - Math.PI / 2]), -0.34);
  }
  // Plinth, string course and wall shafts
  to.trim.push(place(block(10.4, 0.3, 0.3, 0.04), [0, 0.15, APSE_Z + 0.12]), place(block(10.4, 0.13, 0.22, 0.04), [0, 6.25, APSE_Z + 0.06]));
  for (const x of [-1.42, 1.42]) {
    to.trim.push(place(lathe([[0.3, 0.2], [0.42, 0.2], [0.5, 0.13], [0.58, 0.16], [0.64, 0.105], [5.4, 0.105], [5.45, 0.14], [5.5, 0.11], [5.7, 0.17], [5.95, 0.2], [6.2, 0.21]], 20, 50), [x, 0, APSE_Z + 0.14]));
  }
  // Oak panelling under the windows
  const rng = seededRandom(5);
  for (let i = 0; i < 12; i++) {
    const x = -4.1 + i * 0.745;
    to.oak.push(place(tint(boxUV(new THREE.BoxGeometry(0.745, 0.95, 0.06), 0.8), 0.6), [x, 0.77, APSE_Z + 0.09]));
    to.oak.push(place(timberBeam(0.52, 0.66, 0.05, rng), [x, 0.79, APSE_Z + 0.13]));
  }
  to.oak.push(place(timberBeam(0.09, 9.1, 0.18, rng), [0, 1.28, APSE_Z + 0.13], [0, 0, Math.PI / 2]));
}

/** Cross-section of the vault, from one springing to the other. */
const vaultLine = (grow = 0) => pointedArch(CASE_X - 0.2 + grow, APEX_Y - SPRING_Y + grow, 14);

function addVault(to: Bin) {
  const line = vaultLine();
  const [z0, z1] = [APSE_Z - 0.1, 5.4];
  // A closed slab, so nothing shows through behind the ribs
  const shell = new THREE.Shape();
  line.forEach(([x, y], i) => (i ? shell.lineTo(x, y) : shell.moveTo(x, y)));
  shell.lineTo(-CASE_X - 1, 0);
  shell.lineTo(-CASE_X - 1, APEX_Y - SPRING_Y + 0.6);
  shell.lineTo(CASE_X + 1, APEX_Y - SPRING_Y + 0.6);
  shell.lineTo(CASE_X + 1, 0);
  to.stone.push(place(tint(new THREE.ExtrudeGeometry(shell, {depth: z1 - z0, bevelEnabled: false}), 0.62), [0, SPRING_Y + 0.1, z0]));
  for (let i = 0; i <= BAYS.length; i++) {
    const z = i === 0 ? APSE_Z + 0.2 : BAYS[0] - BAY / 2 + i * BAY;
    to.trim.push(place(trace(vaultLine(-0.04), 0, 0.13, 36), [0, SPRING_Y + 0.1, z]));
    if (i === BAYS.length) continue;
    // Diagonal ribs crossing at the ridge
    const next = BAYS[0] - BAY / 2 + (i + 1) * BAY;
    for (const s of [1, -1]) {
      to.trim.push(sweep(line.map(([x, y], k): Vec3 => {
        const t = k / (line.length - 1);
        return [x * 0.995, SPRING_Y + 0.08 + y, s > 0 ? z + (next - z) * t : next + (z - next) * t];
      }), () => 0.075, {seg: 32, sides: 7, uv: 1}));
    }
    to.trim.push(place(new THREE.SphereGeometry(0.2, 16, 12), [0, APEX_Y + 0.02, (z + next) / 2], [0, 0, 0], [1, 0.6, 1]));
  }
  to.trim.push(place(lathe([[0, 0.09], [z1 - z0, 0.09]], 8, 2), [0, APEX_Y + 0.06, z0], [Math.PI / 2, 0, 0]));
}

/** Herringbone oak blocks lying flush on a solid base. */
function buildFloor() {
  const rng = seededRandom(64);
  const [w, len] = [0.17, 0.85];
  const boards: THREE.BufferGeometry[] = [];
  const turn = Math.PI / 4;
  for (let i = -46; i < 46; i++) {
    for (let j = -8; j < 9; j++) {
      // Two interlocking blocks per cell of the pattern
      for (const across of [false, true]) {
        const x = i * w + j * len * 1 + (across ? len / 2 : w / 2);
        const y = i * w - j * len * 1 + (across ? w / 2 - w : len / 2);
        const cx = (x * Math.cos(turn) - y * Math.sin(turn));
        const cz = (x * Math.sin(turn) + y * Math.cos(turn));
        if (Math.abs(cx) > 5 || cz < -8 || cz > 8.6) continue;
        const g = tint(new THREE.PlaneGeometry(w, len), 0.72 + rng() * 0.42);
        const uv = g.getAttribute('uv');
        const [u0, v0] = [rng() * 4, rng() * 4];
        for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * w * 0.8, v0 + uv.getY(k) * len * 0.8);
        if (across) g.rotateZ(Math.PI / 2);
        boards.push(place(g.rotateX(-Math.PI / 2), [0, 0, 0], [0, -turn, 0]).translate(cx, 0, cz - 2.2));
      }
    }
  }
  return merge(...boards);
}

// ---------------------------------------------------------------------------
// Furniture
// ---------------------------------------------------------------------------

/** Open book with curved pages, lying on y = 0. */
function openBook(b: Bin, pos: Vec3, turn: number, size = 1) {
  const page = (s: number) => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 1);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) + 0.5;
      p.setXYZ(i, s * t * 0.21, 0.014 + 0.03 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8) * (1 - 0.4 * t), (s > 0 ? -1 : 1) * p.getY(i) * 0.3);
    }
    g.computeVertexNormals();
    return g;
  };
  b.paper.push(...[1, -1].map((s) => place(page(s), pos, [0, turn, 0], size)));
  b.leather.push(place(block(0.45, 0.014, 0.33, 0.006), [pos[0], pos[1] + 0.007, pos[2]], [0, turn, 0], size));
}

function stack(b: Bin, rng: () => number, pos: Vec3, count: number) {
  let y = pos[1];
  for (let i = 0; i < count; i++) {
    const t = 0.045 + rng() * 0.025;
    const h = 0.3 - i * 0.02;
    b.books.push(place(book(t, h, 0.21, BINDINGS[Math.floor(rng() * 10)], Math.floor(rng() * SPINES)).rotateZ(Math.PI / 2), [pos[0], y + t / 2, pos[2]], [0, (rng() - 0.5) * 0.6, 0]).translate(h / 2, 0, 0.1));
    y += t;
  }
}

/** Banker's lamp: brass stem, green glass shade. */
function lamp(b: Bin, pos: Vec3) {
  b.brass.push(
    place(lathe([[0, 0.095], [0.02, 0.095], [0.035, 0.05], [0.06, 0.03], [0.1, 0.014], [0.3, 0.012], [0.32, 0.024], [0.34, 0.012], [0.44, 0.012], [0.46, 0]], 20, 40), pos),
    place(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 10), [pos[0], pos[1] + 0.47, pos[2]], [0, 0, Math.PI / 2]),
  );
  b.green.push(place(loft({rings: [[-0.16, 0.085, 0.085, 0.085], [-0.155, 0.09, 0.09, 0.09], [0.155, 0.09, 0.09, 0.09], [0.16, 0.085, 0.085, 0.085]], arc: [-Math.PI * 0.56, Math.PI * 0.56], nu: 22, nv: 8, thick: 0.004}).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), [pos[0], pos[1] + 0.4, pos[2]]));
}

/** Pass `books: false` to leave the right end clear for the celestial sphere. */
function buildTable(seed: number, books = true) {
  const b = bin();
  const rng = seededRandom(seed);
  const [w, d, h] = [1.9, 0.92, 0.8];
  for (let i = 0; i < 4; i++) b.oak.push(place(timberBeam(d / 4 + 0.004, w, 0.055, rng), [0, h, -d / 2 + (d * (i + 0.5)) / 4], [Math.PI / 2, 0, Math.PI / 2]));
  b.oak.push(place(timberBeam(d - 0.03, w - 0.04, 0.04, rng), [0, h - 0.035, 0], [Math.PI / 2, 0, Math.PI / 2]));
  for (const s of [-1, 1]) {
    b.oak.push(place(timberBeam(0.13, w - 0.24, 0.035, rng), [0, h - 0.11, s * (d / 2 - 0.09)], [0, 0, Math.PI / 2]));
    b.oak.push(place(timberBeam(0.13, d - 0.2, 0.035, rng), [s * (w / 2 - 0.12), h - 0.11, 0], [Math.PI / 2, 0, 0]));
    b.oak.push(place(timberBeam(0.07, d - 0.2, 0.06, rng), [s * (w / 2 - 0.13), 0.14, 0], [Math.PI / 2, 0, 0]));
    for (const t of [-1, 1]) {
      b.oak.push(place(lathe([[0, 0.05], [0.05, 0.065], [0.09, 0.045], [0.12, 0.045], [0.18, 0.045], [0.22, 0.03], [0.3, 0.052], [0.42, 0.075], [0.52, 0.05], [0.56, 0.032], [0.6, 0.05], [h - 0.06, 0.05]], 18, 48), [s * (w / 2 - 0.13), 0, t * (d / 2 - 0.12)]));
    }
  }
  b.oak.push(place(timberBeam(0.07, w - 0.3, 0.06, rng), [0, 0.14, 0], [0, 0, Math.PI / 2]));
  // Leather writing surface with a gilt edge
  b.leather.push(place(new THREE.BoxGeometry(1.3, 0.006, 0.6), [0, h + 0.029, 0]));
  const top = h + 0.032;
  lamp(b, [0.05, top, -0.24]);
  openBook(b, [-0.36, top, 0.1], 0.2);
  if (books) stack(b, rng, [0.42, top, 0.08], 4);
  // Inkwell, quill and loose pages
  b.brass.push(place(lathe([[0, 0.04], [0.035, 0.038], [0.045, 0.02], [0.06, 0.022]], 14), [0.12, top, 0.2]));
  b.paper.push(sweep([[0.12, top + 0.04, 0.2], [0.17, top + 0.16, 0.18], [0.25, top + 0.28, 0.14]], (t) => 0.002 + 0.012 * Math.sin(Math.PI * t ** 1.5), {seg: 24, sides: 6, flat: 0.15}));
  for (let i = 0; i < 3; i++) b.paper.push(place(new THREE.PlaneGeometry(0.21, 0.29), [0.02 + i * 0.03, top + 0.002 + i * 0.002, 0.2 - i * 0.02], [-Math.PI / 2, 0, 0.4 * i - 0.3]));
  return b;
}

function buildChair(seed: number) {
  const b = bin();
  const rng = seededRandom(seed);
  for (const x of [-0.21, 0.21]) {
    b.oak.push(place(timberBeam(0.05, 1.25, 0.05, rng), [x, 0.62, -0.21], [-0.06, 0, 0]));
    b.oak.push(place(lathe([[0, 0.022], [0.06, 0.032], [0.12, 0.022], [0.3, 0.034], [0.44, 0.026]], 12), [x, 0, 0.2]));
    b.oak.push(place(timberBeam(0.035, 0.4, 0.035, rng), [x, 0.2, 0], [Math.PI / 2, 0, 0]));
    b.brass.push(place(new THREE.SphereGeometry(0.028, 12, 10), [x, 1.27, -0.25]));
  }
  b.oak.push(place(timberBeam(0.46, 0.48, 0.05, rng), [0, 0.46, 0], [Math.PI / 2, 0, 0]));
  b.leather.push(place(block(0.42, 0.07, 0.42, 0.03), [0, 0.51, 0.01]), place(block(0.38, 0.52, 0.05, 0.02), [0, 0.92, -0.215], [-0.06, 0, 0]));
  b.oak.push(place(timberBeam(0.1, 0.46, 0.05, rng), [0, 1.22, -0.245], [0, 0, Math.PI / 2]));
  return b;
}

const DESK = {at: [2.75, 0, -6.4] as Vec3, turn: -0.42};

/** Floor globe stand; the globe itself turns, so it is a separate mesh. */
const GLOBE = {at: [-3.0, 0.98, -5.7] as Vec3, r: 0.36};
function buildGlobeStand() {
  const b = bin();
  const {r} = GLOBE;
  b.oak.push(place(normalize(new THREE.TorusGeometry(r + 0.09, 0.035, 10, 56)), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 0.8]));
  b.brass.push(
    place(new THREE.TorusGeometry(r + 0.035, 0.012, 8, 64), [0, 0, 0], [0, 0.5, 0]),
    place(new THREE.TorusGeometry(r + 0.056, 0.006, 6, 64), [0, 0.02, 0], [Math.PI / 2, 0, 0]),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const [x, z] = [Math.sin(a) * (r + 0.08), Math.cos(a) * (r + 0.08)];
    b.oak.push(place(lathe([[-0.98, 0.028], [-0.93, 0.045], [-0.88, 0.028], [-0.7, 0.034], [-0.45, 0.05], [-0.3, 0.03], [-0.25, 0.042], [-0.02, 0.03]], 14, 36), [x, 0, z]));
    b.oak.push(sweep([[x, -0.72, z], [0, -0.62, 0]], () => 0.022, {seg: 4, sides: 8, uv: 1}));
  }
  b.oak.push(place(lathe([[-0.68, 0.03], [-0.62, 0.07], [-0.54, 0.04], [-0.48, 0.05], [-0.42, 0.02]], 14), [0, 0, 0]));
  return b;
}

/** Wall lamp: scrolled brass arm toward +Z, with a gallery for the glass. */
function buildSconce() {
  return {
    brass: merge(
      place(lathe([[0, 0.12], [0.015, 0.125], [0.03, 0.09], [0.05, 0.05], [0.07, 0.03]], 24, 20), [0, 0, 0], [Math.PI / 2, 0, 0]),
      sweep([[0, 0, 0.03], [0, -0.1, 0.12], [0, -0.13, 0.24], [0, -0.04, 0.32], [0, 0.06, 0.32]], () => 0.013, {seg: 36, sides: 10}),
      sweep([[0, -0.07, 0.08], [0, -0.2, 0.12], [0, -0.23, 0.2], [0, -0.17, 0.22], [0, -0.155, 0.18]], (t) => 0.01 - 0.005 * t, {seg: 30, sides: 8}),
      place(lathe([[0.04, 0.012], [0.07, 0.035], [0.09, 0.06], [0.11, 0.062], [0.115, 0.05]], 20, 16), [0, 0, 0.32]),
    ),
    glass: place(lathe([[0.11, 0.05], [0.16, 0.078], [0.22, 0.082], [0.28, 0.06], [0.34, 0.066], [0.36, 0.076]], 24, 24), [0, 0, 0.32]),
    flame: place(lathe([[0.13, 0.014], [0.17, 0.028], [0.22, 0.02], [0.29, 0]], 12, 12), [0, 0, 0.32]),
  };
}

function addLadder(to: Bin, side: number, z: number) {
  const rng = seededRandom(17 + side);
  const b = bin();
  for (const x of [-0.24, 0.24]) b.oak.push(place(timberBeam(0.05, 3.5, 0.07, rng), [x, 1.72, 0]));
  for (let i = 0; i < 10; i++) b.oak.push(place(timberBeam(0.045, 0.48, 0.08, rng), [0, 0.3 + i * 0.32, 0], [0, 0, Math.PI / 2]));
  for (const x of [-0.24, 0.24]) b.brass.push(place(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 18), [x, 0.05, 0.05], [0, 0, Math.PI / 2]), place(new THREE.TorusGeometry(0.035, 0.009, 8, 18), [x, 3.27, -0.05], [0, Math.PI / 2, 0]));
  for (const key of ['oak', 'brass'] as const) for (const g of b[key]) place(g, [0, 0, 0], [-0.165, 0, 0]);
  placeBin(to, b, [side * (CASE_X - 1.24), 0, z], (-side * Math.PI) / 2);
}

// ---------------------------------------------------------------------------
// Painted art
// ---------------------------------------------------------------------------

/** Persian runner: a flowered crimson field inside three borders. */
function buildCarpetArt() {
  const [W, H] = [640, 2504];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(1888);
  const [ruby, navy, gold, cream, moss] = ['#6e1620', '#1d2740', '#b88a3c', '#d9c69a', '#3e5238'];
  const frame = (inset: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(inset, inset, W - inset * 2, H - inset * 2);
  };
  const flower = (x: number, y: number, r: number, petals: number, outer: string, inner: string) => {
    c.fillStyle = outer;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * TAU;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.27, a, 0, TAU);
      c.fill();
    }
    c.fillStyle = inner;
    c.beginPath();
    c.arc(x, y, r * 0.32, 0, TAU);
    c.fill();
  };
  const vine = (x0: number, y0: number, x1: number, y1: number, wave: number, count: number) => {
    const [dx, dy] = [x1 - x0, y1 - y0];
    const len = Math.hypot(dx, dy);
    const at = (t: number, off = 0): [number, number] => {
      const w = Math.sin(t * count * Math.PI) * wave + off;
      return [x0 + dx * t - (dy / len) * w, y0 + dy * t + (dx / len) * w];
    };
    c.strokeStyle = moss;
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i <= count * 12; i++) c.lineTo(...at(i / (count * 12)));
    c.stroke();
    for (let i = 0; i < count; i++) {
      flower(...at((i + 0.5) / count, i % 2 ? 14 : -14), 19, 6, i % 2 ? cream : gold, ruby);
    }
  };
  frame(0, navy);
  frame(10, gold);
  frame(16, ruby);
  frame(34, gold);
  frame(40, navy);
  frame(112, gold);
  frame(118, ruby);
  frame(130, cream);
  frame(134, '#5f121c');
  vine(76, 76, 76, H - 76, 13, 40);
  vine(W - 76, H - 76, W - 76, 76, 13, 40);
  vine(76, 76, W - 76, 76, 13, 8);
  vine(W - 76, H - 76, 76, H - 76, 13, 8);
  // Scattered field flowers, mirrored left to right
  for (let y = 180; y < H - 170; y += 52) {
    for (let k = 0; k < 4; k++) {
      const dx = 18 + k * 42 + ((y / 52) % 2) * 18;
      for (const s of [-1, 1]) flower(W / 2 + s * dx, y + (k % 2) * 20, 9 + (k % 3) * 2, 5, k % 2 ? '#94503a' : '#7c6a3e', '#2c1a20');
    }
  }
  // Medallions down the middle
  for (let i = 0; i < 6; i++) {
    const y = 252 + i * ((H - 504) / 5);
    const petal = (rx: number, ry: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      for (let k = 0; k <= 96; k++) {
        const a = (k / 96) * TAU;
        const lobe = 1 + 0.07 * Math.abs(Math.sin(a * 6));
        c.lineTo(W / 2 + Math.cos(a) * rx * lobe, y + Math.sin(a) * ry * lobe);
      }
      c.fill();
    };
    petal(164, 176, gold);
    petal(157, 169, navy);
    for (let k = 0; k < 12; k++) flower(W / 2 + Math.cos((k / 12) * TAU) * 124, y + Math.sin((k / 12) * TAU) * 134, 17, 6, k % 2 ? cream : '#a2442f', gold);
    petal(96, 104, gold);
    petal(90, 98, '#7d1a24');
    flower(W / 2, y, 72, 10, cream, gold);
    flower(W / 2, y, 42, 8, navy, '#a2442f');
  }
  // Wool grain and wear
  for (let i = 0; i < 9000; i++) {
    const tone = rng() > 0.5 ? '255,230,190' : '0,0,0';
    c.fillStyle = `rgba(${tone},${rng() * 0.09})`;
    c.fillRect(rng() * W, rng() * H, 3 + rng() * 10, 2 + rng() * 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/** One lancet of leaded glass: jeweled medallions on a patterned ground. */
function buildGlassArt(seed: number, ground: string[], emblem: number) {
  const [W, H] = [384, 1024];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const rng = seededRandom(seed);
  const lead = '#0b0906';
  const cell = (path: () => void, color: string, line = 5) => {
    c.beginPath();
    path();
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = lead;
    c.lineWidth = line;
    c.stroke();
  };
  const pick = (list: string[]) => list[Math.floor(rng() * list.length)];
  // Diamond ground
  for (let y = -1; y < 34; y++) {
    for (let x = -1; x < 14; x++) {
      const [cx, cy] = [x * 32 + (y % 2 ? 16 : 0), y * 32];
      cell(() => [[0, -32], [16, 0], [0, 32], [-16, 0]].forEach(([dx, dy]) => c.lineTo(cx + dx, cy + dy)), pick(ground), 3);
    }
  }
  // Border of ruby, gold and blue
  for (const x of [0, W - 40]) {
    for (let y = 0; y < H; y += 44) cell(() => c.rect(x, y, 40, 44), ['#a3161c', '#e2a52c', '#1f4aa8', '#e2a52c'][(y / 44) % 4], 5);
  }
  for (let i = 0; i < 4; i++) {
    const cy = 150 + i * 242;
    const petal = (a: number) => () => c.arc(W / 2 + Math.cos(a) * 58, cy + Math.sin(a) * 58, 56, 0, TAU);
    for (let k = 0; k < 4; k++) cell(petal((k / 4) * TAU), k % 2 ? '#b3202a' : '#8d1420', 7);
    for (let k = 0; k < 4; k++) cell(() => c.arc(W / 2 + Math.cos((k / 4 + 0.125) * TAU) * 92, cy + Math.sin((k / 4 + 0.125) * TAU) * 92, 15, 0, TAU), '#f0bb45', 5);
    cell(() => c.arc(W / 2, cy, 72, 0, TAU), '#dca238', 7);
    cell(() => c.arc(W / 2, cy, 56, 0, TAU), '#234f9e', 5);
    const gold = '#f7dd92';
    const kind = (i + emblem) % 4;
    if (kind === 0) {
      // Open book
      for (const s of [-1, 1]) cell(() => [[0, -20], [40, -27], [40, 18], [0, 27]].forEach(([x, y]) => c.lineTo(W / 2 + s * x, cy + y)), gold);
    } else if (kind === 1) {
      // Crossed swords
      for (const s of [-1, 1]) {
        c.save();
        c.translate(W / 2, cy);
        c.rotate(s * 0.7);
        cell(() => c.rect(-5, -46, 10, 74), '#dfe8ee', 3);
        cell(() => c.rect(-17, 24, 34, 8), gold, 3);
        cell(() => c.rect(-5, 32, 10, 14), gold, 3);
        c.restore();
      }
    } else if (kind === 2) {
      // Lamp of learning
      cell(() => { c.moveTo(W / 2 - 38, cy + 2); c.quadraticCurveTo(W / 2 - 22, cy + 34, W / 2, cy + 32); c.quadraticCurveTo(W / 2 + 32, cy + 26, W / 2 + 40, cy - 6); }, gold);
      cell(() => { c.moveTo(W / 2 + 36, cy - 8); c.quadraticCurveTo(W / 2 + 14, cy - 26, W / 2 + 32, cy - 44); c.quadraticCurveTo(W / 2 + 50, cy - 24, W / 2 + 36, cy - 8); }, '#e8622a', 4);
    } else {
      // Eight-pointed star
      cell(() => { for (let k = 0; k < 16; k++) c.lineTo(W / 2 + Math.cos((k / 16) * TAU) * (k % 2 ? 20 : 44), cy + Math.sin((k / 16) * TAU) * (k % 2 ? 20 : 44)); }, gold);
    }
  }
  // Uneven old glass
  for (let i = 0; i < 260; i++) {
    const r = 12 + rng() * 60;
    const [x, y] = [rng() * W, rng() * H];
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const tone = rng() > 0.45 ? '255,240,200' : '10,5,0';
    g.addColorStop(0, `rgba(${tone},${0.05 + rng() * 0.12})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildRoseArt() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.translate(256, 256);
  const wedge = (r0: number, r1: number, i: number, n: number, color: string) => {
    c.beginPath();
    c.arc(0, 0, r1, (i / n) * TAU, ((i + 1) / n) * TAU);
    c.arc(0, 0, r0, ((i + 1) / n) * TAU, (i / n) * TAU, true);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = '#0b0906';
    c.lineWidth = 4;
    c.stroke();
  };
  for (let i = 0; i < 48; i++) wedge(205, 256, i, 48, ['#1c3f98', '#7d1420', '#1c3f98', '#d99b2c'][i % 4]);
  for (let i = 0; i < 24; i++) wedge(135, 205, i, 24, i % 2 ? '#a51c28' : '#2757b4');
  for (let i = 0; i < 24; i++) wedge(64, 135, i, 24, i % 2 ? '#e0a435' : '#7a1622');
  for (let i = 0; i < 8; i++) wedge(0, 64, i, 8, i % 2 ? '#f4d27a' : '#2f62bd');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Antique world map in parchment and faded sea green. */
function buildGlobeArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#5f7f78';
  c.fillRect(0, 0, 1024, 512);
  c.strokeStyle = 'rgba(240,225,180,0.35)';
  c.lineWidth = 1.5;
  for (let i = 0; i <= 24; i++) c.strokeRect(-2, -2, (i / 24) * 1024, 516);
  for (let i = 0; i <= 12; i++) c.strokeRect(-2, -2, 1028, (i / 12) * 512);
  const lands: [string, [number, number][]][] = [
    ['#c9a25e', [[90, 95], [200, 70], [300, 90], [330, 130], [280, 170], [255, 215], [225, 235], [235, 262], [205, 245], [165, 190], [130, 150], [95, 130]]],
    ['#b98a4c', [[250, 262], [310, 268], [355, 310], [335, 365], [300, 420], [285, 455], [270, 400], [250, 330], [238, 290]]],
    ['#d4b270', [[480, 150], [500, 105], [560, 80], [610, 90], [600, 140], [560, 160], [520, 172]]],
    ['#c08f50', [[470, 200], [540, 185], [610, 200], [650, 250], [610, 300], [590, 370], [555, 395], [535, 330], [520, 275], [470, 255]]],
    ['#cda766', [[610, 90], [720, 60], [860, 70], [930, 100], [890, 150], [850, 190], [800, 245], [770, 210], [725, 250], [690, 200], [640, 200], [600, 150]]],
    ['#b98a4c', [[810, 330], [870, 310], [920, 345], [905, 390], [850, 395], [808, 370]]],
    ['#d9c79a', [[330, 40], [400, 25], [440, 50], [400, 90], [355, 80]]],
  ];
  for (const [color, pts] of lands) {
    c.beginPath();
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      if (i === 0) c.moveTo((x + nx) / 2, (y + ny) / 2);
      else c.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    c.quadraticCurveTo(pts[0][0], pts[0][1], (pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = '#4a3218';
    c.lineWidth = 3;
    c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Beam that fades out at every edge. */
function buildShaftArt() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(128, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const across = Math.sin((x / 127) * Math.PI) ** 2;
      const along = smoothstep(0, 0.35, y / 255) * (1 - smoothstep(0.4, 1, y / 255));
      const v = 255 * across * along;
      image.data.set([v, v, v, 255], (y * 128 + x) * 4);
    }
  }
  c.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(canvas);
}

// ---------------------------------------------------------------------------

function buildAll() {
  const to = bin();
  BAYS.forEach((z, i) => {
    for (const side of [-1, 1]) placeBin(to, buildBay(100 + i * 7 + side, i === 0 ? [-1, 1] : [side]), [side * CASE_X, 0, z], (-side * Math.PI) / 2);
  });
  addApse(to);
  addVault(to);
  addLadder(to, -1, -3.1);
  addLadder(to, 1, -2.2);
  const props = bin();
  placeBin(props, buildTable(3, false), DESK.at, DESK.turn);
  placeBin(props, buildTable(9), [-2.35, 0, -7.9], 0.16);
  placeBin(props, buildChair(4), [2.35, 0, -7.2], -0.3);
  placeBin(props, buildChair(6), [-1.75, 0, -8.55], 0.35);
  placeBin(props, buildGlobeStand(), GLOBE.at, 0);
  // Tomes stacked on the floor by the shelves
  const rng = seededRandom(12);
  stack(props, rng, [3.5, 0, -4.4], 6);
  stack(props, rng, [-3.85, 0, -4.35], 5);
  const lancetGlass = LANCETS.map(({x, w, sill, spring, rise}) =>
    new THREE.PlaneGeometry(w * 2 + 0.2, spring + rise - sill + 0.2).translate(x, (sill + spring + rise) / 2, APSE_Z - 0.42));
  const one = (list: THREE.BufferGeometry[]) => merge(...list);
  return {
    stone: weather(one(to.stone), 0.42),
    trim: weather(one(to.trim), 0.6),
    oak: one(to.oak), brass: one(to.brass), books: one(to.books),
    propOak: one(props.oak), propBrass: one(props.brass), propBooks: one(props.books),
    paper: one(props.paper), leather: boxUV(one(props.leather), 2), green: one(props.green),
    floor: buildFloor(),
    sconce: buildSconce(), orrery: buildOrrery(),
    lancetGlass,
    lancetArt: [
      buildGlassArt(31, ['#1d3f86', '#28559f', '#16306b', '#3a6cb0'], 1),
      buildGlassArt(47, ['#7c1a26', '#1d3f86', '#94242c', '#274f98'], 0),
      buildGlassArt(59, ['#1f5a4a', '#28559f', '#1b4a63', '#2f7a5c'], 2),
    ],
    carpet: buildCarpetArt(), roseArt: buildRoseArt(), globeArt: buildGlobeArt(), spines: buildSpineArt(), shaft: buildShaftArt(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

/** Glass, beam and lamp strength for each time of day. */
const HOUR: Record<LightingMode, {glass: Vec3; beam: string; beams: number; spill: string; spillPower: number; dust: number}> = {
  noon: {glass: [1, 1, 1], beam: '#eaf2ff', beams: 0.06, spill: '#e6efff', spillPower: 16, dust: 0.5},
  sunset: {glass: [1.05, 0.88, 0.68], beam: '#ffd592', beams: 0.1, spill: '#ffcf8a', spillPower: 22, dust: 0.65},
  midnight: {glass: [0.28, 0.4, 0.74], beam: '#8fb2ff', beams: 0.035, spill: '#86a8ff', spillPower: 12, dust: 0.3},
  fog: {glass: [0.72, 0.78, 0.82], beam: '#d5e0e6', beams: 0.1, spill: '#c9d6de', spillPower: 9, dust: 0.3},
};

const SCONCES: [-1 | 1, number][] = [[-1, -2.2], [1, -2.2], [-1, -5.9], [1, -5.9]];

/** Gaslight that breathes slightly instead of flickering. */
function Sconce({side, z, intensity, g, brass}: {side: -1 | 1; z: number; intensity: number; g: ReturnType<typeof buildSconce>; brass: THREE.Material}) {
  const light = useRef<THREE.PointLight>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + z * 2.7 + side;
    const pulse = 1 + 0.035 * Math.sin(t * 5.1) + 0.025 * Math.sin(t * 8.7 + 1);
    if (light.current) light.current.intensity = intensity * pulse;
    if (flame.current) flame.current.scale.set(1, 0.94 + 0.06 * pulse, 1);
  });
  return (
    <group position={[side * (CASE_X - 0.62), 2.35, z]} rotation={[0, (-side * Math.PI) / 2, 0]}>
      <mesh geometry={g.brass} material={brass} />
      <mesh ref={flame} geometry={g.flame}>
        <meshBasicMaterial color={[3, 2.1, 0.95]} toneMapped={false} />
      </mesh>
      <mesh geometry={g.glass}>
        <meshStandardMaterial color="#fff0d2" emissive="#ffb75e" emissiveIntensity={0.5} transparent opacity={0.34} roughness={0.25} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.25, 0.42]} color="#ffb765" intensity={intensity} distance={9} decay={1.7} />
    </group>
  );
}

const DUST = 90;
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _matrix = new THREE.Matrix4();

/** Window beams and drifting dust, all kept well behind the rival. */
function BeamsAndDust({lightingMode, shaft}: {lightingMode: LightingMode; shaft: THREE.Texture}) {
  const hour = HOUR[lightingMode];
  const beams = useRef<THREE.Group>(null);
  const dust = useRef<THREE.InstancedMesh>(null);
  const motes = useMemo(() => {
    const rng = seededRandom(73);
    return Array.from({length: DUST}, () => ({
      x: (rng() - 0.5) * 7, y: 0.3 + rng() * 4.6, z: -9 + rng() * 5, r: 0.0035 + rng() * 0.005, phase: rng() * TAU, speed: 0.05 + rng() * 0.09,
    }));
  }, []);
  const update = (t: number) => {
    const mesh = dust.current;
    if (!mesh) return;
    motes.forEach((m, i) => {
      _pos.set(m.x + 0.35 * Math.sin(t * m.speed + m.phase), m.y + 0.3 * Math.sin(t * m.speed * 0.8 + m.phase * 2), m.z);
      mesh.setMatrixAt(i, _matrix.compose(_pos, _turn, _scale.setScalar(m.r)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  useLayoutEffect(() => update(0));
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    update(t);
    beams.current?.children.forEach((b, i) => {
      ((b as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = hour.beams * (0.9 + 0.1 * Math.sin(t * 0.5 + i * 1.7));
    });
  });
  return (
    <group>
      <group ref={beams}>
        {LANCETS.map(({x, w}, i) => (
          <mesh key={x} position={[x * 0.93 + 0.55, 2.55, -7.6 + i * 0.12]} rotation={[-0.62, 0, 0.2]} renderOrder={2}>
            <planeGeometry args={[w * 2.6, 6.4]} />
            <meshBasicMaterial map={shaft} color={hour.beam} transparent opacity={hour.beams} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={dust} args={[undefined, undefined, DUST]} frustumCulled={false} renderOrder={2}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshBasicMaterial color={hour.beam} transparent opacity={hour.dust} depthWrite={false} />
      </instancedMesh>
    </group>
  );
}

function Globe({map}: {map: THREE.Texture}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += Math.min(delta, 0.05) * 0.12;
  });
  return (
    <group position={GLOBE.at} rotation={[0.1, 0, -0.38]}>
      <mesh ref={ref} rotation={[0, 2.4, 0]} castShadow receiveShadow>
        <sphereGeometry args={[GLOBE.r, 48, 32]} />
        <meshStandardMaterial map={map} roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Floating star globe inside brass rings that turn against one another. */
function buildOrrery() {
  const ring = (r: number, thick: number) => {
    // Engraved hour marks catch the light as each ring turns
    const marks = Array.from({length: 24}, (_, i) => {
      const a = (i / 24) * TAU;
      return place(new THREE.BoxGeometry(thick * 1.5, thick * 0.7, thick * 3.4), [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a]);
    });
    return merge(place(new THREE.TorusGeometry(r, thick, 10, 72), [0, 0, 0], [0, 0, 0], [1, 1, 1.7]), ...marks);
  };
  const cradle = Array.from({length: 25}, (_, i): Vec3 => {
    const a = Math.PI * (0.96 + (1.08 * i) / 24);
    return [Math.cos(a) * 0.4, 0.56 + Math.sin(a) * 0.4, 0];
  });
  return {
    stand: lathe([[0, 0.21], [0.02, 0.215], [0.05, 0.17], [0.08, 0.07], [0.12, 0.05]], 32, 24),
    brass: merge(
      lathe([[0.1, 0.05], [0.115, 0.06], [0.13, 0.04], [0.16, 0.025]], 24, 14),
      sweep(cradle, () => 0.014, {seg: 60, sides: 10}),
      ...[cradle[0], cradle[24]].map((p) => place(new THREE.SphereGeometry(0.026, 16, 12), p)),
    ),
    rings: [ring(0.32, 0.0095), ring(0.36, 0.0085), ring(0.28, 0.0075)],
    stars: getCelestialOrbTexture(),
  };
}

function Orrery({g, brass, oak}: {g: ReturnType<typeof buildOrrery>; brass: THREE.Material; oak: THREE.Material}) {
  const core = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Group | null)[]>([]);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (core.current) {
      core.current.rotation.y = t * 0.35;
      core.current.position.y = 0.56 + Math.sin(t * 2.1) * 0.016;
    }
    const [a, b, c] = rings.current;
    a?.rotation.set(0.42 + Math.sin(t * 0.7) * 0.12, t * 0.52, 0);
    b?.rotation.set(0, -t * 0.74, 0.65 + Math.cos(t * 0.8) * 0.14);
    c?.rotation.set(t * 0.92, 0.5, 0);
  });
  const planets: ([number, number, Vec3] | null)[] = [[0.32, 0.028, [2.5, 1.9, 0.55]], [-0.36, 0.024, [0.5, 2.2, 2.8]], null];
  return (
    <group position={DESK.at} rotation={[0, DESK.turn, 0]}>
      <group position={[0.57, 0.829, 0.04]} scale={0.9}>
        <mesh geometry={g.stand} material={oak} castShadow receiveShadow />
        <mesh geometry={g.brass} material={brass} castShadow />
        <group ref={core} position={[0, 0.56, 0]}>
          <mesh>
            <sphereGeometry args={[0.23, 40, 28]} />
            <meshStandardMaterial map={g.stars} emissive="#7cc8f0" emissiveMap={g.stars} emissiveIntensity={1.15} roughness={0.2} />
          </mesh>
          <mesh renderOrder={1}>
            <sphereGeometry args={[0.246, 40, 28]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.16} roughness={0.05} clearcoat={1} clearcoatRoughness={0.04} depthWrite={false} />
          </mesh>
        </group>
        {g.rings.map((geo, i) => (
          <group key={i} position={[0, 0.56, 0]} ref={(el: THREE.Group | null) => { rings.current[i] = el; }}>
            <mesh geometry={geo} material={brass} />
            {planets[i] && (
              <mesh position={[planets[i]![0], 0, 0]}>
                <sphereGeometry args={[planets[i]![1], 16, 12]} />
                <meshBasicMaterial color={planets[i]![2]} toneMapped={false} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </group>
  );
}

export function GothicLibraryHighPoly({
  torchIntensity,
  lightingMode,
}: {
  torchIntensity: number;
  lightingMode: LightingMode;
}) {
  const g = useMemo(() => (cached ??= buildAll()), []);
  const m = useMemo(
    () => ({
      stone: scanned('wall', {color: '#a39a90', relief: 1.1, roughness: 0.95}),
      trim: scanned('trim', {color: '#b5a998', relief: 0.7, roughness: 0.9}),
      oak: scanned('timber', {color: '#7a4c30', relief: 0.8, roughness: 0.62}),
      floor: scanned('timber', {color: '#b87444', relief: 0.45, roughness: 0.5}),
      brass: forged('#cf9d48', 0.28),
      leather: scanned('leather', {color: '#6f2f22', roughness: 0.8}),
      books: new THREE.MeshStandardMaterial({map: g.spines, color: new THREE.Color(1.7, 1.6, 1.5), roughness: 0.62, vertexColors: true}),
      paper: new THREE.MeshStandardMaterial({color: '#eadfc4', roughness: 0.9, vertexColors: true, side: THREE.DoubleSide}),
      green: new THREE.MeshPhysicalMaterial({color: '#0f5a38', emissive: '#1c8a4c', emissiveIntensity: 0.55, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide}),
    }),
    [g],
  );
  const hour = HOUR[lightingMode];

  return (
    <group>
      {/* Solid base just under the parquet */}
      <mesh position={[0, -0.012, -2.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 17]} />
        <meshStandardMaterial color="#2a180d" roughness={0.9} />
      </mesh>
      <mesh geometry={g.floor} material={m.floor} receiveShadow />
      <mesh position={[0, 0.006, -2.475]} receiveShadow>
        <boxGeometry args={[3.5, 0.02, 13.7]} />
        <meshStandardMaterial map={g.carpet} roughness={0.95} />
      </mesh>

      {/* The building casts no shadows, or it would block the window light */}
      <mesh geometry={g.stone} material={m.stone} receiveShadow />
      <mesh geometry={g.trim} material={m.trim} receiveShadow />
      <mesh geometry={g.oak} material={m.oak} receiveShadow />
      <mesh geometry={g.brass} material={m.brass} />
      <mesh geometry={g.books} material={m.books} receiveShadow />

      {/* Tables, lamps, chairs and globe */}
      <mesh geometry={g.propOak} material={m.oak} castShadow receiveShadow />
      <mesh geometry={g.propBrass} material={m.brass} castShadow />
      <mesh geometry={g.propBooks} material={m.books} castShadow receiveShadow />
      <mesh geometry={g.paper} material={m.paper} receiveShadow />
      <mesh geometry={g.leather} material={m.leather} castShadow receiveShadow />
      <mesh geometry={g.green} material={m.green} />
      <Globe map={g.globeArt} />
      <Orrery g={g.orrery} brass={m.brass} oak={m.oak} />

      {/* Stained glass, lit from outside */}
      {g.lancetGlass.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshBasicMaterial map={g.lancetArt[i]} color={hour.glass} fog={false} />
        </mesh>
      ))}
      <mesh position={[0, ROSE.y, APSE_Z - 0.42]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial map={g.roseArt} color={hour.glass} fog={false} />
      </mesh>
      <pointLight color={hour.spill} intensity={hour.spillPower} distance={11} decay={1.5} position={[0, 4.2, -7.6]} />

      {SCONCES.map(([side, z]) => (
        <Sconce key={`${side}${z}`} side={side} z={z} intensity={torchIntensity * 0.42} g={g.sconce} brass={m.brass} />
      ))}

      <BeamsAndDust lightingMode={lightingMode} shaft={g.shaft} />
    </group>
  );
}
