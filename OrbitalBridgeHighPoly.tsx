/**
 * Orbital Bridge: a flagship's command deck built like a cathedral. Ribbed
 * arches lead to a great round window, where the gyroscope reactor spins in
 * front of a ringed planet. Everything is sculpted or painted in code.
 *
 * The hall casts no shadows, or it would block the key light.
 */
import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged} from './artMaterials';
import {boxUV, loft, merge, mirrorX, place, seededRandom, smoothstep, sweep, type Vec3} from './sculpt';
import type {LightingMode} from './types';

const TAU = Math.PI * 2;
const DECK = {w: 5.4, d: 22, z: -2.5};
const END_Z = -13.2;
const WINDOW = {y: 3.95, r: 3.3};
const RIBS = [1.6, -3.1, -7.8, -12.7];
/** Kyron stands at the center of the duelling circle. */
const CIRCLE = {z: -1.48, r: 1.5};

type Geo = THREE.BufferGeometry;
type Bin = Record<'hull' | 'dark' | 'steel' | 'gold' | 'glow' | 'alert' | 'screen', Geo[]>;

/** Block with bevelled edges, centered on the origin. */
function slab(w: number, h: number, d: number, bevel = 0.02) {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2 - bevel, h / 2 - bevel];
  shape.moveTo(-x, -y);
  shape.lineTo(x, -y);
  shape.lineTo(x, y);
  shape.lineTo(-x, y);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1}).translate(0, 0, bevel - d / 2);
}
const tint = (geo: Geo, tone: number) => {
  const c = new Float32Array(geo.getAttribute('position').count * 3).fill(tone);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
};
const torus = (r: number, w: number, at: Vec3, rot: Vec3 = [0, 0, 0], sides = 12, seg = 120) => place(new THREE.TorusGeometry(r, w, sides, seg), at, rot);

// ---------------------------------------------------------------------------
// Arches
// ---------------------------------------------------------------------------

/** Right half of the pointed arch, from the floor to its tip. */
const ARCH = new THREE.CatmullRomCurve3(
  [[6.25, -0.7], [6.25, 1.4], [6.0, 3.3], [5.05, 5.1], [3.2, 6.6], [1.4, 7.45], [0, 7.95]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
);
/** Distance along the arch at height y. */
const archAt = (y: number) => {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ARCH.getPointAt(mid).y < y) lo = mid;
    else hi = mid;
  }
  return lo;
};

/** Runs a flat-sided profile of [outward, z] points along the arch. */
function rib(profile: [number, number][], closed = true, seg = 40) {
  const pos: number[] = [];
  const count = profile.length;
  const at = (i: number, k: number) => {
    const t = i / seg;
    const p = ARCH.getPointAt(t);
    const d = ARCH.getTangentAt(t);
    const [n, z] = profile[k % count];
    return [p.x + d.y * n, p.y - d.x * n, z];
  };
  for (let k = 0; k < count - (closed ? 0 : 1); k++) {
    for (let i = 0; i < seg; i++) {
      const [a, b, c, d] = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function addRibs(b: Bin) {
  const main: [number, number][] = [[0.34, -0.34], [-0.12, -0.34], [-0.24, -0.2], [-0.24, -0.08], [-0.15, -0.055], [-0.15, 0.055], [-0.24, 0.08], [-0.24, 0.2], [-0.12, 0.34], [0.34, 0.34]];
  const strip: [number, number][] = [[-0.153, -0.05], [-0.175, 0], [-0.153, 0.05]];
  const thin: [number, number][] = [[0.2, -0.1], [-0.06, -0.1], [-0.11, -0.04], [-0.11, 0.04], [-0.06, 0.1], [0.2, 0.1]];
  const pair = (bin: Geo[], geo: Geo, z: number) => {
    const at = geo.translate(0, 0, z);
    bin.push(at, mirrorX(at));
  };
  for (const z of RIBS) {
    pair(b.hull, boxUV(rib(main), 0.3), z);
    pair(b.glow, rib(strip, false), z);
    // Bolted clamps up the rib, and a gold boss at the tip
    for (const y of [0.9, 2.6, 4.4, 6.1]) {
      const t = archAt(y);
      const [p, d] = [ARCH.getPointAt(t), ARCH.getTangentAt(t)];
      for (const s of [1, -1]) b.steel.push(place(slab(0.66, 0.2, 0.8, 0.035), [s * p.x, p.y, z], [0, 0, s * (Math.atan2(d.y, d.x) - Math.PI / 2)]));
    }
    b.steel.push(place(loft({rings: [[-0.42, 0.24, 0.24, 0.24], [-0.32, 0.4, 0.4, 0.4], [0, 0.46, 0.46, 0.46], [0.2, 0.36, 0.36, 0.36]], nu: 8, nv: 14}), [0, 7.95, z]));
    b.gold.push(torus(0.3, 0.035, [0, 7.56, z], [Math.PI / 2, 0, 0], 8, 40));
  }
  for (let i = 0; i < RIBS.length - 1; i++) pair(b.dark, boxUV(rib(thin), 0.5), (RIBS[i] + RIBS[i + 1]) / 2);
  // Long beams tie the arches together
  for (const y of [3.35, 5.9]) {
    const t = archAt(y);
    const [p, d] = [ARCH.getPointAt(t), ARCH.getTangentAt(t)];
    for (const s of [1, -1]) b.dark.push(boxUV(place(slab(0.2, 0.2, 16, 0.04), [s * (p.x + 0.04), p.y, -5.2], [0, 0, s * Math.atan2(d.y, d.x)]), 0.5));
  }
}

// ---------------------------------------------------------------------------
// Deck edges, galleries and side walls
// ---------------------------------------------------------------------------

const POSTS = [1.4, -0.9, -3.2, -5.5, -7.8, -10.1];

function addSides(b: Bin) {
  for (const s of [1, -1]) {
    // Curb with a lit channel on the deck side
    b.steel.push(boxUV(place(slab(0.3, 0.18, DECK.d, 0.035), [s * 2.8, 0.07, DECK.z]), 0.3));
    b.glow.push(place(new THREE.BoxGeometry(0.03, 0.045, DECK.d - 0.2), [s * 2.645, 0.085, DECK.z]));
    for (const z of POSTS) {
      // Raked stanchion with a gold collar and a lit eye
      b.steel.push(place(slab(0.1, 1.02, 0.2, 0.025), [s * 2.88, 0.62, z], [0, 0, s * -0.13]));
      b.dark.push(place(slab(0.17, 0.2, 0.3, 0.03), [s * 2.82, 0.2, z]));
      b.gold.push(place(slab(0.125, 0.035, 0.225, 0.008), [s * 2.925, 0.93, z], [0, 0, s * -0.13]));
      b.glow.push(place(new THREE.BoxGeometry(0.02, 0.2, 0.05), [s * 2.835, 0.68, z], [0, 0, s * -0.13]));
    }
    // Two beams of light serve as the handrail
    for (const y of [0.72, 1.04]) b.glow.push(place(new THREE.CylinderGeometry(0.0085, 0.0085, POSTS[0] - POSTS[5], 8), [s * (2.9 + (y - 0.62) * 0.13), y, (POSTS[0] + POSTS[5]) / 2], [Math.PI / 2, 0, 0]));
    // Gallery floor, side wall and sloping sill
    b.dark.push(boxUV(place(slab(3.4, 0.5, 16.4, 0.03), [s * 4.66, -0.25, -5.2]), 0.3));
    b.hull.push(boxUV(place(slab(0.5, 1.4, 16.4, 0.06), [s * 6.2, 0.6, -5.2]), 0.3), boxUV(place(slab(0.72, 0.16, 16.4, 0.04), [s * 6.02, 1.3, -5.2], [0, 0, s * 0.3]), 0.3));
    b.glow.push(place(new THREE.BoxGeometry(0.03, 0.04, 16), [s * 5.7, 1.13, -5.2]));
    for (let i = 0; i < 7; i++) {
      const z = 1.2 - i * 2.05;
      b.dark.push(boxUV(place(slab(0.1, 0.62, 1.5, 0.04), [s * 5.93, 0.55, z]), 0.3));
      b.alert.push(place(new THREE.BoxGeometry(0.02, 0.05, 0.42), [s * 5.87, 0.72, z]));
    }
    // Conduits run along the foot of the wall
    for (const [y, r] of [[0.1, 0.075], [0.26, 0.045]]) b.steel.push(place(new THREE.CylinderGeometry(r, r, 15.6, 12), [s * 5.82, y, -5.2], [Math.PI / 2, 0, 0]));
  }
}

const CONSOLES: {at: Vec3; turn: number}[] = [-1, 1].flatMap((s) => [-4.6, -8.8].map((z) => ({at: [s * 4.35, 0, z] as Vec3, turn: s * -1.05})));

/** Command desks whose projectors carry the turning star maps. */
function addConsoles(b: Bin) {
  for (const {at, turn} of CONSOLES) {
    const fit = (geo: Geo) => place(geo, at, [0, turn, 0]);
    b.hull.push(
      fit(boxUV(loft({rings: [[0, 0.62, 0.3, 0.3], [0.1, 0.62, 0.3, 0.3], [0.2, 0.5, 0.2, 0.24], [0.62, 0.5, 0.2, 0.24], [0.8, 0.68, 0.34, 0.3], [0.88, 0.68, 0.34, 0.3]], nu: 40, nv: 30, pow: 7}), 0.7)),
    );
    b.steel.push(fit(place(slab(1.46, 0.07, 0.78, 0.02), [0, 0.95, 0.04], [0.32, 0, 0])));
    b.screen.push(fit(place(new THREE.PlaneGeometry(1.3, 0.5), [0, 0.995, 0.085], [-Math.PI / 2 + 0.32, 0, 0])));
    b.gold.push(fit(place(slab(1.38, 0.022, 0.03, 0.006), [0, 0.862, 0.42])));
    b.glow.push(fit(place(new THREE.BoxGeometry(0.72, 0.02, 0.02), [0, 0.42, 0.207])));
    // Projector dish
    b.steel.push(fit(place(loft({rings: [[0, 0.14, 0.14, 0.14], [0.05, 0.15, 0.15, 0.15], [0.09, 0.11, 0.11, 0.11], [0.07, 0.08, 0.08, 0.08]], nu: 32, nv: 12}), [0, 1.05, -0.2])));
    b.glow.push(fit(place(new THREE.CircleGeometry(0.085, 24), [0, 1.125, -0.2], [-Math.PI / 2, 0, 0])));
  }
}

/** End wall, great window, steps and the empty command seat. */
function addEnd(b: Bin) {
  const outline = new THREE.Shape();
  const half = ARCH.getSpacedPoints(40);
  half.forEach((p, i) => (i ? outline.lineTo(p.x + 0.2, p.y) : outline.moveTo(p.x + 0.2, p.y)));
  [...half].reverse().forEach((p) => outline.lineTo(-p.x - 0.2, p.y));
  outline.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, WINDOW.y, WINDOW.r, 0, TAU, true);
  outline.holes.push(hole);
  b.hull.push(boxUV(new THREE.ExtrudeGeometry(outline, {depth: 0.5, bevelEnabled: false, curveSegments: 72}).translate(0, 0, END_Z - 0.5), 0.27));

  const at: Vec3 = [0, WINDOW.y, END_Z + 0.04];
  b.steel.push(torus(WINDOW.r + 0.06, 0.17, at, [0, 0, 0], 8));
  b.gold.push(torus(WINDOW.r + 0.25, 0.028, [0, WINDOW.y, END_Z + 0.06], [0, 0, 0], 8), torus(WINDOW.r - 0.1, 0.02, [0, WINDOW.y, END_Z + 0.17], [0, 0, 0], 8));
  b.glow.push(torus(WINDOW.r + 0.36, 0.026, [0, WINDOW.y, END_Z + 0.03], [0, 0, 0], 8));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    const [r, big] = [WINDOW.r + 0.06, i % 2 === 0];
    (big ? b.dark : b.steel).push(place(slab(big ? 0.5 : 0.3, big ? 0.16 : 0.1, 0.42, 0.03), [Math.cos(a) * r, WINDOW.y + Math.sin(a) * r, END_Z + 0.06], [0, 0, a]));
  }
  // Cusped tracery round the rim, as in a rose window
  for (let i = 0; i < 12; i++) {
    const [a0, a1] = [(i / 12) * TAU, ((i + 1) / 12) * TAU];
    const pts = Array.from({length: 13}, (_, k): Vec3 => {
      const q = k / 12;
      const r = WINDOW.r - 0.02 - 0.42 * Math.abs(2 * q - 1) ** 1.8;
      const a = a0 + (a1 - a0) * q;
      return [Math.cos(a) * r, WINDOW.y + Math.sin(a) * r, END_Z - 0.1];
    });
    b.steel.push(sweep(pts, () => 0.042, {seg: 30, sides: 8}));
    const r = WINDOW.r - 0.47;
    b.gold.push(place(new THREE.OctahedronGeometry(0.075, 0), [Math.cos(a0) * r, WINDOW.y + Math.sin(a0) * r, END_Z - 0.1], [0, 0, a0], [1.7, 0.8, 0.8]));
  }
  // Four arms hold the reactor's fixed outer ring
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * TAU;
    b.steel.push(place(slab(0.62, 0.2, 0.26, 0.05), [Math.cos(a) * 3.0, WINDOW.y + Math.sin(a) * 3.0, END_Z - 0.2], [0, 0, a]));
  }
  b.dark.push(torus(2.72, 0.085, [0, WINDOW.y, END_Z - 0.2], [0, 0, 0], 8));
  b.glow.push(torus(2.72, 0.02, [0, WINDOW.y, END_Z - 0.108], [0, 0, 0], 6));

  // Lit steps rise to the command seat
  for (let i = 0; i < 3; i++) {
    b.dark.push(boxUV(place(slab(5.3 - i * 0.7, 0.17, 2.6 - i * 0.55, 0.025), [0, 0.085 + i * 0.17, -11.9 - i * 0.27]), 0.5));
    b.glow.push(place(new THREE.BoxGeometry(5.0 - i * 0.7, 0.022, 0.02), [0, 0.06 + i * 0.17, -10.595 - i * 0.545]));
  }
  /** Tall back that closes in a pointed arch, like the hall itself. */
  const pointed = (w: number, h: number, d: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h * 0.55);
    shape.quadraticCurveTo(w / 2, h * 0.85, 0, h);
    shape.quadraticCurveTo(-w / 2, h * 0.85, -w / 2, h * 0.55);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, {depth: d, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1});
  };
  b.gold.push(place(pointed(1.06, 1.98, 0.05), [0, 0.85, -12.82], [-0.08, 0, 0]));
  const seat: Geo[] = [
    place(slab(0.98, 0.34, 0.8, 0.06), [0, 0.72, -12.4]),
    place(pointed(0.98, 1.9, 0.16), [0, 0.85, -12.78], [-0.08, 0, 0]),
    ...[1, -1].map((s) => place(slab(0.17, 0.5, 0.86, 0.05), [s * 0.55, 0.92, -12.38])),
  ];
  b.hull.push(...seat.map((geo) => boxUV(geo, 0.6)));
  b.gold.push(place(new THREE.OctahedronGeometry(0.12, 0), [0, 2.08, -12.66], [0, 0, 0], [0.8, 1.5, 0.4]), ...[1, -1].map((s) => place(slab(0.175, 0.03, 0.8, 0.008), [s * 0.55, 1.18, -12.38])));
}

// ---------------------------------------------------------------------------
// Reactor rings
// ---------------------------------------------------------------------------

/** Machined hoop with raised lugs, lying in the XY plane. */
function hoop(r: number, wide: number, thick: number, lugs: number) {
  const c = thick * 0.3;
  const pts = [[r - thick, -wide + c], [r - thick, wide - c], [r - thick + c, wide], [r + thick - c, wide], [r + thick, wide - c], [r + thick, -wide + c], [r + thick - c, -wide], [r - thick + c, -wide], [r - thick, -wide + c]];
  const ring = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 110).toNonIndexed().rotateX(Math.PI / 2);
  ring.computeVertexNormals();
  return merge(ring, ...Array.from({length: lugs}, (_, i) => {
    const a = (i / lugs) * TAU;
    return place(slab(thick * 3.1, thick * 2.6, wide * 2.5, thick * 0.4), [Math.cos(a) * r, Math.sin(a) * r, 0], [0, 0, a]);
  }));
}

// ---------------------------------------------------------------------------
// Painted surfaces
// ---------------------------------------------------------------------------

function layers(w: number, h: number, n: number) {
  return Array.from({length: n}, () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [w, h];
    return canvas.getContext('2d')!;
  });
}
function asTexture(c: CanvasRenderingContext2D, color: boolean, repeat = false) {
  const t = new THREE.CanvasTexture(c.canvas);
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Two meters of hull plating that tiles in both directions. */
function buildPlatingArt() {
  const N = 1024;
  const [c, h, r] = layers(N, N, 3);
  const rng = seededRandom(661);
  for (const [ctx, fill] of [[c, '#8794a3'], [h, '#909090'], [r, '#787878']] as const) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, N, N);
  }
  const panels: [number, number, number, number][] = [[0, 0, 640, 300], [640, 0, 384, 460], [0, 300, 300, 420], [300, 300, 340, 420], [640, 460, 384, 260], [0, 720, 460, 304], [460, 720, 564, 304]];
  for (const [x, y, w, d] of panels) {
    const tone = 118 + rng() * 44;
    c.fillStyle = `rgb(${tone},${tone + 9},${tone + 20})`;
    c.fillRect(x, y, w, d);
    const level = 125 + rng() * 40;
    h.fillStyle = `rgb(${level},${level},${level})`;
    h.fillRect(x, y, w, d);
    r.fillStyle = `rgb(${95 + rng() * 70},${95 + rng() * 70},100)`;
    r.fillRect(x, y, w, d);
    // Grime settles along the lower seam
    const g = c.createLinearGradient(0, y + d, 0, y + d - 90);
    g.addColorStop(0, 'rgba(18,24,34,0.45)');
    g.addColorStop(1, 'rgba(18,24,34,0)');
    c.fillStyle = g;
    c.fillRect(x, y, w, d);
    for (const [ctx, style, wide] of [[c, '#2a3442', 7], [h, '#1c1c1c', 9], [r, '#d8d8d8', 9]] as const) {
      ctx.strokeStyle = style;
      ctx.lineWidth = wide;
      ctx.strokeRect(x, y, w, d);
    }
    c.strokeStyle = 'rgba(220,232,245,0.35)';
    c.lineWidth = 3;
    c.strokeRect(x + 8, y + 8, w - 16, d - 16);
    for (const [px, py] of [[28, 28], [w - 28, 28], [28, d - 28], [w - 28, d - 28]]) {
      for (const [ctx, style] of [[c, '#3a4452'], [h, '#e8e8e8']] as const) {
        ctx.fillStyle = style;
        ctx.beginPath();
        ctx.arc(x + px, y + py, 8, 0, TAU);
        ctx.fill();
      }
    }
  }
  // Vents and a stencilled bar break up the plain plates
  for (let i = 0; i < 6; i++) {
    for (const [ctx, style] of [[c, '#141a24'], [h, '#101010']] as const) {
      ctx.fillStyle = style;
      ctx.fillRect(360, 390 + i * 34, 220, 15);
    }
  }
  c.fillStyle = 'rgba(216,171,88,0.75)';
  c.fillRect(690, 520, 150, 16);
  c.fillRect(690, 546, 90, 16);
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgba(${rng() > 0.5 ? '225,235,245' : '25,32,42'},${0.05 + rng() * 0.12})`;
    c.lineWidth = 1 + rng() * 1.6;
    const [x, y, a, l] = [rng() * N, rng() * N, rng() * TAU, 12 + rng() * 60];
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  return {map: asTexture(c, true, true), bump: asTexture(h, false, true), rough: asTexture(r, false, true)};
}

/** The deck, with an inlaid duelling circle: a compass star, ticks and gold. */
function buildDeckArt() {
  const [W, H] = [1024, 4096];
  const [c, h, r, g] = layers(W, H, 4);
  const rng = seededRandom(90210);
  const px = (x: number) => ((x + DECK.w / 2) / DECK.w) * W;
  const pz = (z: number) => ((z - DECK.z + DECK.d / 2) / DECK.d) * H;
  const M = W / DECK.w;
  for (const [ctx, fill] of [[c, '#3a4656'], [h, '#888'], [r, '#5a5a5a'], [g, '#000']] as const) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
  }
  // Broad plates in a running bond, clear of the center line
  const LONG = 1.55 * M;
  for (const [col, [x0, x1]] of ([[-2.7, -1.75], [-1.75, -0.32], [0.32, 1.75], [1.75, 2.7]] as const).entries()) {
    for (let y = -LONG * (col % 2 ? 0.5 : 0); y < H; y += LONG) {
      const [x, w] = [px(x0), (x1 - x0) * M];
      const tone = 50 + rng() * 26;
      c.fillStyle = `rgb(${tone},${tone + 13},${tone + 29})`;
      c.fillRect(x, y, w, LONG);
      const rough = 105 + rng() * 45;
      r.fillStyle = `rgb(${rough},${rough},${rough})`;
      r.fillRect(x, y, w, LONG);
      for (const [ctx, style, wide] of [[c, '#0c1119', 7], [h, '#181818', 8], [r, '#c8c8c8', 7]] as const) {
        ctx.strokeStyle = style;
        ctx.lineWidth = wide;
        ctx.strokeRect(x, y, w, LONG);
      }
      c.strokeStyle = 'rgba(150,180,210,0.28)';
      c.lineWidth = 3;
      c.strokeRect(x + 7, y + 7, w - 14, LONG - 14);
      for (const [bx, by] of [[22, 22], [w - 22, 22], [22, LONG - 22], [w - 22, LONG - 22]]) {
        c.fillStyle = '#8b9aac';
        c.beginPath();
        c.arc(x + bx, y + by, 6, 0, TAU);
        c.fill();
      }
    }
  }
  // Scuffs from many duels
  for (let i = 0; i < 700; i++) {
    const [x, y, a, l] = [rng() * W, rng() * H, rng() * TAU, 10 + rng() * 90];
    const style = `rgba(200,215,230,${0.04 + rng() * 0.1})`;
    for (const ctx of [c, r]) {
      ctx.strokeStyle = style;
      ctx.lineWidth = 1 + rng() * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  }
  // Center channel
  c.fillStyle = '#141b26';
  c.fillRect(px(-0.3), 0, 0.6 * M, H);
  c.fillStyle = '#b48d49';
  for (const x of [-0.3, 0.27]) c.fillRect(px(x), 0, 0.03 * M, H);
  g.fillStyle = '#9fd6ff';
  g.fillRect(px(-0.035), 0, 0.07 * M, H);
  g.fillStyle = '#35648a';
  for (let z = -13; z < 8; z += 0.5) for (const x of [-0.2, 0.12]) g.fillRect(px(x), pz(z), 0.08 * M, 0.2 * M);

  // Duelling circle
  const [cx, cy, R] = [px(0), pz(CIRCLE.z), CIRCLE.r * M];
  const disc = (ctx: CanvasRenderingContext2D, rad: number, style: string) => {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.fill();
  };
  const ring = (ctx: CanvasRenderingContext2D, rad: number, wide: number, style: string) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.stroke();
  };
  disc(c, R, '#1a2331');
  disc(h, R, '#7a7a7a');
  disc(r, R, '#868686');
  disc(g, R, '#000');
  ring(c, R, 13, '#c39a52');
  ring(c, R * 0.84, 5, '#c39a52');
  ring(c, R * 0.36, 7, '#c39a52');
  ring(g, R * 0.93, 7, '#8fcdf8');
  ring(g, R * 0.31, 5, '#5c9cc8');
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const long = i % 6 === 0;
    c.strokeStyle = '#d9b46c';
    c.lineWidth = long ? 6 : 3;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * R * 0.84, cy + Math.sin(a) * R * 0.84);
    c.lineTo(cx + Math.cos(a) * R * (long ? 0.74 : 0.79), cy + Math.sin(a) * R * (long ? 0.74 : 0.79));
    c.stroke();
  }
  // Compass star, each ray half light and half dark
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU - Math.PI / 2;
    const reach = R * (i % 4 === 0 ? 0.82 : i % 2 === 0 ? 0.62 : 0.46);
    const wide = R * (i % 2 === 0 ? 0.1 : 0.05);
    for (const s of [1, -1]) {
      c.fillStyle = s > 0 ? '#94a5b8' : '#46566a';
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * reach, cy + Math.sin(a) * reach);
      c.lineTo(cx + Math.cos(a) * R * 0.18 - Math.sin(a) * wide * s, cy + Math.sin(a) * R * 0.18 + Math.cos(a) * wide * s);
      c.lineTo(cx, cy);
      c.closePath();
      c.fill();
    }
  }
  disc(c, R * 0.13, '#c39a52');
  disc(c, R * 0.1, '#1a2331');
  disc(g, R * 0.07, '#8fcdf8');
  return {map: asTexture(c, true), bump: asTexture(h, false), rough: asTexture(r, false), glow: asTexture(g, true)};
}

/** Tactical display for the desks. */
function buildScreenArt() {
  const [c] = layers(512, 256, 1);
  const rng = seededRandom(31);
  c.fillStyle = '#06131f';
  c.fillRect(0, 0, 512, 256);
  c.lineWidth = 3;
  c.strokeStyle = '#2c86b4';
  for (const k of [28, 58, 88]) {
    c.beginPath();
    c.arc(130, 128, k, 0, TAU);
    c.stroke();
  }
  c.fillStyle = '#9fe4ff';
  for (let i = 0; i < 9; i++) c.fillRect(60 + rng() * 140, 50 + rng() * 150, 8, 8);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = i % 3 ? '#3aa0cf' : '#ffcf7a';
    c.fillRect(270, 26 + i * 24, 50 + rng() * 170, 11);
  }
  c.strokeStyle = '#1d5f84';
  c.strokeRect(6, 6, 500, 244);
  return asTexture(c, true);
}

/** Kyron's standard: a star over crossed blades, drawn in light. */
function buildBannerArt() {
  const [c] = layers(256, 640, 1);
  c.fillStyle = 'rgb(38,38,38)';
  c.fillRect(0, 0, 256, 640);
  c.strokeStyle = '#fff';
  c.lineWidth = 9;
  c.strokeRect(10, -20, 236, 600);
  c.lineWidth = 4;
  c.strokeRect(26, -20, 204, 580);
  c.lineCap = 'round';
  c.lineWidth = 11;
  for (const s of [1, -1]) {
    c.beginPath();
    c.moveTo(128 + s * 74, 180);
    c.lineTo(128 - s * 60, 420);
    c.moveTo(128 - s * 24, 392);
    c.lineTo(128 - s * 74, 366);
    c.stroke();
  }
  c.fillStyle = '#fff';
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const [a, r] = [(i / 12) * TAU, i % 2 ? 21 : 54];
    c.lineTo(128 + Math.sin(a) * r, 134 - Math.cos(a) * r);
  }
  c.fill();
  for (let i = 0; i < 3; i++) c.fillRect(72 + i * 14, 470 + i * 24, 112 - i * 28, 9);
  return asTexture(c, false);
}

function softDot() {
  const [c] = layers(64, 64, 1);
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c.canvas);
}

function softBeam() {
  const [c] = layers(64, 256, 1);
  const image = c.createImageData(64, 256);
  for (let i = 0; i < 64 * 256; i++) {
    const [x, y] = [(i % 64) / 63, Math.floor(i / 64) / 255];
    // Narrow at the lamp, wide and faint at the deck
    const w = Math.abs(2 * x - 1) / (0.18 + 0.82 * y);
    image.data.set([255, 255, 255, 255 * Math.max(0, 1 - w * w) ** 2 * (1 - y) ** 1.3 * smoothstep(0, 0.03, y)], i * 4);
  }
  c.putImageData(image, 0, 0);
  return new THREE.CanvasTexture(c.canvas);
}

// ---------------------------------------------------------------------------
// Space
// ---------------------------------------------------------------------------

interface Hour {
  /** Deep space, then two gas clouds and the hot edge between them. */
  space: [Vec3, Vec3, Vec3, Vec3];
  stars: number;
  sun: Vec3;
  sunPower: number;
  beam: number;
  haze: number;
  hazeColor: string;
}

const HOUR: Record<LightingMode, Hour> = {
  noon: {space: [[0.02, 0.05, 0.11], [0.1, 0.3, 0.5], [0.16, 0.2, 0.46], [0.5, 0.72, 0.85]], stars: 0.75, sun: [1, 0.97, 0.92], sunPower: 1.5, beam: 0.08, haze: 0.05, hazeColor: '#9cc8e8'},
  sunset: {space: [[0.04, 0.02, 0.06], [0.42, 0.14, 0.16], [0.2, 0.09, 0.3], [0.95, 0.52, 0.26]], stars: 0.85, sun: [1, 0.72, 0.45], sunPower: 1.4, beam: 0.09, haze: 0.07, hazeColor: '#e0a078'},
  midnight: {space: [[0.006, 0.012, 0.035], [0.03, 0.12, 0.2], [0.11, 0.05, 0.22], [0.2, 0.42, 0.56]], stars: 1, sun: [0.86, 0.94, 1], sunPower: 1.15, beam: 0.1, haze: 0.05, hazeColor: '#5f9ccc'},
  fog: {space: [[0.03, 0.06, 0.075], [0.09, 0.22, 0.22], [0.12, 0.17, 0.25], [0.3, 0.48, 0.46]], stars: 0.45, sun: [0.8, 0.94, 0.92], sunPower: 1, beam: 0.14, haze: 0.16, hazeColor: '#8cb8bc'},
};

const skies = new Map<LightingMode, THREE.Texture>();

/** Nebula wrapped round the whole ship. Stars are drawn separately, so they stay sharp. */
function nebula(mode: LightingMode) {
  const done = skies.get(mode);
  if (done) return done;
  const [W, H] = [640, 320];
  const [c] = layers(W, H, 1);
  const image = c.createImageData(W, H);
  const [base, a, b, hot] = HOUR[mode].space;
  const hash = (x: number, y: number, z: number) => {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [smoothstep(0, 1, x - i), smoothstep(0, 1, y - j), smoothstep(0, 1, z - k)];
    const row = (dj: number, dk: number) => hash(i, j + dj, k + dk) * (1 - u) + hash(i + 1, j + dj, k + dk) * u;
    return (row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w;
  };
  const fbm = (x: number, y: number, z: number) => {
    let [sum, amp] = [0, 0.5];
    for (let o = 0; o < 5; o++) {
      sum += amp * noise(x, y, z);
      [x, y, z, amp] = [x * 2.03 + 7, y * 2.03 + 3, z * 2.03 + 5, amp * 0.5];
    }
    return sum;
  };
  for (let q = 0; q < W * H; q++) {
    const [lon, lat] = [((q % W) / W) * TAU, (0.5 - Math.floor(q / W) / H) * Math.PI];
    const [x, y, z] = [Math.cos(lon) * Math.cos(lat), Math.sin(lat), Math.sin(lon) * Math.cos(lat)];
    const warp = fbm(x * 2 + 4, y * 2, z * 2);
    const n = fbm(x * 2.4 + warp * 1.7, y * 3.4 + warp, z * 2.4 + 9);
    const m = fbm(x * 3.1 + 20, y * 3.1 + warp * 2, z * 3.1);
    // The brightest cloud lies along a tilted band, like a galaxy seen edge-on
    const band = Math.exp(-(((y - 0.3 - 0.22 * x) / 0.36) ** 2));
    const [ca, cb] = [smoothstep(0.38, 0.72, n) * (0.4 + band), smoothstep(0.42, 0.75, m) * (0.35 + 0.8 * band)];
    const edge = Math.max(0, 1 - Math.abs(n - 0.56) / 0.05) ** 2 * band * smoothstep(0.4, 0.6, m);
    const dust = 1 - 0.65 * smoothstep(0.5, 0.68, fbm(x * 5 + 40, y * 5, z * 5 + warp * 2)) * band;
    for (let k = 0; k < 3; k++) image.data[q * 4 + k] = 255 * Math.min(1, (base[k] + a[k] * ca + b[k] * cb + hot[k] * edge * 0.55) * dust) ** (1 / 2.2);
    image.data[q * 4 + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  const tex = asTexture(c, true);
  tex.wrapS = THREE.RepeatWrapping;
  skies.set(mode, tex);
  return tex;
}

function buildStars(count: number, seed: number) {
  const rng = seededRandom(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [u, a] = [rng() * 1.5 - 0.5, rng() * TAU];
    const r = Math.sqrt(Math.max(0, 1 - Math.min(1, u) ** 2));
    pos.set([Math.cos(a) * r * 120, u * 120, Math.sin(a) * r * 120], i * 3);
    const [warm, power] = [rng(), 0.35 + 0.65 * rng() ** 2];
    col.set([power * (0.75 + 0.25 * warm), power * 0.9, power * (1 - 0.25 * warm)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }`;
const VERTEX = `varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main() { vP = position; vUv = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const shader = (fragment: string, uniforms: Record<string, unknown>, more: Record<string, unknown> = {}) =>
  new THREE.ShaderMaterial({
    uniforms: Object.fromEntries(Object.entries({time: 0, ...uniforms}).map(([k, value]) => [k, {value}])),
    vertexShader: VERTEX, fragmentShader: `uniform float time; varying vec3 vP; varying vec3 vN; varying vec3 vV; varying vec2 vUv; ${NOISE}\n${fragment}`, ...more,
  });
const ADD: Record<string, unknown> = {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide};

const PLANET_R = 8.2;
/** Light on the planet comes from the upper left, in view space. */
const SUN_DIR = new THREE.Vector3(-0.72, 0.42, 0.42).normalize();

/** Banded sapphire giant with a storm, a soft edge of air and wide icy rings. */
function Planet({hour}: {hour: Hour}) {
  const m = useMemo(() => ({
    globe: shader(`uniform vec3 sunDir; uniform vec3 sun;
      void main() {
        vec3 p = normalize(vP); float turn = time * 0.012;
        vec3 q = vec3(cos(turn) * p.x - sin(turn) * p.z, p.y, sin(turn) * p.x + cos(turn) * p.z);
        float swirl = noise(vec3(q.x * 5.0, q.y * 13.0, q.z * 5.0)) - 0.5 + 0.5 * (noise(vec3(q.x * 13.0, q.y * 34.0, q.z * 13.0)) - 0.5);
        float y = q.y + 0.045 * swirl;
        float bands = 0.5 + 0.25 * sin(y * 21.0) + 0.17 * sin(y * 47.0 + 1.0) + 0.1 * sin(y * 90.0);
        vec3 c = mix(vec3(0.03, 0.13, 0.36), vec3(0.2, 0.5, 0.74), bands);
        c = mix(c, vec3(0.74, 0.86, 0.9), smoothstep(0.76, 1.05, bands + 0.5 * swirl) * 0.5);
        c = mix(c, vec3(0.03, 0.27, 0.42), smoothstep(0.5, 0.9, abs(q.y)));
        vec2 s = vec2(atan(q.x, q.z) - 0.5, (q.y + 0.24) * 2.3);
        float storm = smoothstep(0.34, 0.1, length(s)); c = mix(c, vec3(0.82, 0.76, 0.66) * (0.8 + 0.4 * sin(length(s) * 60.0 + atan(s.y, s.x) * 2.0)), storm * 0.75);
        float day = smoothstep(-0.12, 0.75, dot(vN, sunDir));
        float rim = pow(1.0 - max(0.0, dot(vN, vV)), 2.6);
        gl_FragColor = vec4(c * sun * day * 1.15 + vec3(0.15, 0.55, 0.95) * rim * (0.12 + 1.0 * day) + c * 0.03, 1.0);
      }`, {sunDir: SUN_DIR, sun: new THREE.Vector3()}),
    air: shader(`uniform vec3 sunDir;
      void main() { float edge = pow(max(0.0, dot(vN, -vV)), 3.2) ; gl_FragColor = vec4(vec3(0.12, 0.48, 0.95) * edge * 2.2 * smoothstep(-0.5, 0.7, dot(-vN, -sunDir)), 1.0); }`, {sunDir: SUN_DIR}, {...ADD, side: THREE.BackSide}),
    rings: shader(`uniform vec3 sun; uniform float inner; uniform float outer;
      void main() {
        float r = (length(vP.xy) - inner) / (outer - inner);
        float d = 0.45 + 0.3 * noise(vec3(r * 26.0, 1.0, 2.0)) + 0.25 * noise(vec3(r * 70.0, 5.0, 3.0));
        d *= smoothstep(0.0, 0.05, r) * smoothstep(1.0, 0.93, r) * (1.0 - 0.94 * smoothstep(0.03, 0.012, abs(r - 0.62))) * mix(0.55, 1.0, smoothstep(0.1, 0.4, r));
        // The globe throws its shadow across the far side
        float shade = smoothstep(${(PLANET_R * 0.86).toFixed(2)}, ${(PLANET_R * 1.04).toFixed(2)}, abs(vP.y + vP.x * 0.35)) + step(vP.x, 0.0);
        vec3 c = mix(vec3(0.42, 0.56, 0.7), vec3(0.9, 0.86, 0.76), noise(vec3(r * 11.0, 9.0, 1.0)));
        gl_FragColor = vec4(c * sun * mix(0.12, 1.0, min(1.0, shade)), d * 0.85);
      }`, {sun: new THREE.Vector3(), inner: PLANET_R * 1.28, outer: PLANET_R * 2.15}, {transparent: true, depthWrite: false, side: THREE.DoubleSide}),
  }), []);
  useFrame(({clock}) => {
    m.globe.uniforms.time.value = clock.getElapsedTime();
    for (const mat of [m.globe, m.rings]) (mat.uniforms.sun.value as THREE.Vector3).set(...hour.sun).multiplyScalar(hour.sunPower * 0.42);
  });
  return (
    <group position={[8.6, 7.4, -52]}>
      <mesh material={m.globe} renderOrder={-6}><sphereGeometry args={[PLANET_R, 72, 48]} /></mesh>
      <mesh material={m.air} scale={1.09} renderOrder={-7}><sphereGeometry args={[PLANET_R, 72, 48]} /></mesh>
      <mesh material={m.rings} rotation={[Math.PI * 0.435, 0.2, 0]} renderOrder={-5}><ringGeometry args={[PLANET_R * 1.28, PLANET_R * 2.15, 160, 1]} /></mesh>
    </group>
  );
}

/** Capital ship with its nose along +X. */
function buildCruiser() {
  const hull: Geo[] = [
    loft({rings: [[-4.4, 0.42, 0.34, 0.34], [-3.2, 0.62, 0.48, 0.4], [-0.6, 0.55, 0.42, 0.34], [2.4, 0.34, 0.24, 0.2], [5.2, 0.05, 0.05, 0.05]], nu: 12, nv: 24, pow: 3}).rotateZ(-Math.PI / 2),
    place(slab(1.5, 0.6, 0.5, 0.08), [-1.9, 0.72, 0]), place(slab(0.62, 0.5, 0.34, 0.06), [-2.15, 1.2, 0]), place(slab(0.05, 1, 0.05, 0.01), [-2.3, 1.85, 0]),
    ...[1, -1].flatMap((s) => [place(slab(2.7, 0.14, 1.3, 0.05), [-2.6, -0.05, s * 0.85], [0, s * 0.42, 0]), place(slab(2.1, 0.34, 0.34, 0.08), [-3.2, -0.1, s * 1.35])]),
  ];
  const lights: Geo[] = [];
  const rng = seededRandom(12);
  for (let i = 0; i < 16; i++) lights.push(place(new THREE.BoxGeometry(0.1 + rng() * 0.16, 0.05, 1.18), [-3.2 + rng() * 4.6, -0.16 + (i % 3) * 0.17, 0]));
  return {hull: merge(...hull), lights: merge(...lights), engines: merge(...[[0, 0.1, 0.32], [-0.1, 1.35, 0.15], [-0.1, -1.35, 0.15]].map(([y, z, r]) => place(new THREE.SphereGeometry(r, 16, 12), [r > 0.2 ? -4.45 : -4.28, y, z], [0, 0, 0], [0.5, 1, 1])))};
}

/** Wheel-shaped station on a tall truss, with red warning lights. */
function buildStation() {
  const steel: Geo[] = [torus(3.4, 0.34, [0, 0, 0], [0, 0, 0], 8, 60), torus(2.2, 0.13, [0, 0, 0], [0, 0, 0], 8, 48), place(loft({rings: [[-1.3, 0.3, 0.3, 0.3], [-0.9, 0.72, 0.72, 0.72], [0.9, 0.72, 0.72, 0.72], [1.3, 0.3, 0.3, 0.3]], nu: 12, nv: 12}), [0, 0, 0], [Math.PI / 2, 0, 0])];
  const lights: Geo[] = [];
  for (let i = 0; i < 6; i++) steel.push(place(slab(3.1, 0.2, 0.26, 0.05), [Math.cos((i / 6) * TAU) * 1.9, Math.sin((i / 6) * TAU) * 1.9, 0], [0, 0, (i / 6) * TAU]));
  for (let i = 0; i < 30; i++) lights.push(place(new THREE.BoxGeometry(0.22, 0.1, 0.72), [Math.cos((i / 30) * TAU) * 3.4, Math.sin((i / 30) * TAU) * 3.4, 0], [0, 0, (i / 30) * TAU + Math.PI / 2]));
  const mast: Geo[] = [slab(0.7, 17, 0.7, 0.12)];
  for (const [y, w] of [[-5.5, 5], [5.5, 6.4], [7, 3.6]]) mast.push(place(slab(w, 0.36, 0.36, 0.08), [0, y, 0]), place(slab(w * 0.34, 1.1, 0.12, 0.03), [w * 0.5, y, 0]), place(slab(w * 0.34, 1.1, 0.12, 0.03), [-w * 0.5, y, 0]));
  return {wheel: merge(...steel), lights: merge(...lights), mast: merge(...mast), beacons: merge(...[[0, 8.7], [0, -8.7], [3.9, 5.5], [-3.9, 5.5]].map(([x, y]) => place(new THREE.SphereGeometry(0.2, 12, 10), [x, y, 0.3])))};
}

/** Shooting stars, patrol traffic and the turning station outside. */
function Traffic({g, hour, dot}: {g: ReturnType<typeof buildAll>; hour: Hour; dot: THREE.Texture}) {
  const wheel = useRef<THREE.Group>(null);
  const patrol = useRef<THREE.Group>(null);
  const fleet = useRef<THREE.Group>(null);
  const streaks = useRef<THREE.Group>(null);
  const m = useMemo(() => ({
    hull: new THREE.MeshStandardMaterial({color: '#7d8ea1', roughness: 0.6, metalness: 0.3, fog: false, flatShading: true, emissive: '#0c1a28'}),
    lights: new THREE.MeshBasicMaterial({color: [1.5, 1.25, 0.8] as any, fog: false}),
    engine: new THREE.MeshBasicMaterial({color: [0.5, 1.7, 2.8] as any, fog: false}),
    beacon: new THREE.MeshBasicMaterial({fog: false}),
  }), []);
  const stars = useMemo(() => {
    const rng = seededRandom(9201);
    return Array.from({length: 7}, (_, i) => {
      const right = i % 2 ? -1 : 1;
      return {x: -right * (22 + rng() * 10), y: 13 + rng() * 12, z: -42 - rng() * 8, vx: right * (24 + rng() * 16), vy: -(5 + rng() * 6), long: 4.5 + rng() * 3.5, period: 5 + rng() * 5, offset: i * 1.3 + rng(), flight: 0.9 + rng() * 0.5};
    });
  }, []);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    if (wheel.current) wheel.current.rotation.z = t * 0.09;
    if (patrol.current) patrol.current.position.set(((t * 2.1 + 22) % 60) - 30, 9.4 + Math.sin(t * 0.5) * 0.5, -36);
    if (fleet.current) fleet.current.position.set(-5.5 + Math.sin(t * 0.035) * 2.2, Math.sin(t * 0.21) * 0.18, 0);
    const blink = 0.35 + 2.4 * Math.max(0, Math.sin(t * 2.4)) ** 6;
    m.beacon.color.setRGB(blink, blink * 0.12, blink * 0.1);
    streaks.current?.children.forEach((mesh, i) => {
      const s = stars[i];
      const now = (t + s.offset) % s.period;
      mesh.visible = now < s.flight;
      if (!mesh.visible) return;
      const fade = Math.sin((now / s.flight) * Math.PI);
      mesh.position.set(s.x + s.vx * now, s.y + s.vy * now, s.z);
      mesh.rotation.z = Math.atan2(s.vy, s.vx);
      mesh.scale.set(s.long * (0.5 + 0.6 * fade), 0.2, 1);
      ((mesh as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = fade * hour.stars;
    });
  });
  const ship = (at: Vec3, turn: Vec3, scale: number, key: string) => (
    <group key={key} position={at} rotation={turn} scale={scale}>
      <mesh geometry={g.cruiser.hull} material={m.hull} />
      <mesh geometry={g.cruiser.lights} material={m.lights} />
      <mesh geometry={g.cruiser.engines} material={m.engine} />
    </group>
  );
  return (
    <>
      <group position={[-19, 9.5, -40]} rotation={[0.1, 0.55, 0.12]}>
        <group ref={wheel}>
          <mesh geometry={g.station.wheel} material={m.hull} />
          <mesh geometry={g.station.lights} material={m.lights} />
        </group>
        <mesh geometry={g.station.mast} material={m.hull} position={[0, 0, -1.7]} />
        <mesh geometry={g.station.beacons} material={m.beacon} position={[0, 0, -1.7]} />
      </group>
      <group ref={fleet}>{[ship([-1.5, 9.8, -40], [0.12, 0.5, 0.05], 0.62, 'a'), ship([-6.4, 7.4, -46], [0.1, 0.5, 0.05], 0.5, 'b')]}</group>
      <group ref={patrol} scale={0.16}>
        <mesh geometry={g.cruiser.hull} material={m.hull} />
        <mesh geometry={g.cruiser.engines} material={m.engine} />
      </group>
      <group ref={streaks}>
        {stars.map((_, i) => (
          <mesh key={i} visible={false} renderOrder={-3}>
            <planeGeometry />
            <meshBasicMaterial map={dot} color={i % 3 === 1 ? '#a7f3d0' : '#e6f4ff'} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
    </>
  );
}

// ---------------------------------------------------------------------------
// Living machinery
// ---------------------------------------------------------------------------

/** Mixes from the calm color to the overdrive color. */
const blend = (to: THREE.Color, calm: Vec3, hot: Vec3, p: number, k = 1) =>
  to.setRGB((calm[0] + (hot[0] - calm[0]) * p) * k, (calm[1] + (hot[1] - calm[1]) * p) * k, (calm[2] + (hot[2] - calm[2]) * p) * k);

const COOL: Vec3 = [0.05, 0.62, 1.25];
const EMERALD: Vec3 = [0.02, 1.2, 0.34];
const ROSE: Vec3 = [1.7, 0.1, 0.2];

type Power = React.MutableRefObject<number>;

/** Counter-turning rings round a small captive star. */
function Reactor({g, steel, gold, power, dot}: {g: ReturnType<typeof buildAll>; steel: THREE.Material; gold: THREE.Material; power: Power; dot: THREE.Texture}) {
  const rings = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const arcs = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const corona = useRef<THREE.Sprite>(null);
  const spin = useRef(0);
  const m = useMemo(() => ({
    core: shader(`uniform float p;
      void main() {
        vec3 q = normalize(vP) * 3.0;
        float boil = noise(q * 1.6 + vec3(0.0, time * 0.7, 0.0)) * 0.6 + noise(q * 4.0 - vec3(time * 1.1)) * 0.4;
        float face = max(0.0, dot(vN, vV));
        vec3 cool = mix(vec3(0.05, 0.42, 1.1), vec3(0.75, 1.7, 2.1), boil * face * 1.3);
        vec3 hot = mix(vec3(0.02, 0.85, 0.3), vec3(0.9, 2.6, 1.4), boil * face * 1.4);
        gl_FragColor = vec4(mix(cool, hot, p) * (0.55 + 0.9 * boil), 1.0);
      }`, {p: 0}),
    lit: new THREE.MeshBasicMaterial({fog: false}),
    arc: shader(`uniform float p;
      void main() {
        float x = vUv.x, tick = floor(time * 14.0);
        float path = 0.5 + (noise(vec3(x * 5.0, tick, 1.0)) - 0.5) * 0.62 * sin(x * 3.1416) + (noise(vec3(x * 19.0, tick, 7.0)) - 0.5) * 0.2;
        float d = abs(vUv.y - path);
        float on = step(0.45, hash(vec3(tick, floor(vP.z * 9.0), 3.0)));
        gl_FragColor = vec4(vec3(0.25, 1.9, 0.9) * (smoothstep(0.035, 0.0, d) * 1.6 + smoothstep(0.2, 0.0, d) * 0.22) * on * p, 1.0);
      }`, {p: 0}, ADD),
  }), []);
  useFrame(({clock}, delta) => {
    const [t, p] = [clock.getElapsedTime(), power.current];
    spin.current += Math.min(delta, 0.05) * (1 + 1.6 * p);
    const s = spin.current;
    rings[0].current?.rotation.set(Math.sin(s * 0.45) * 0.3 + 0.18, 0.25 * Math.sin(s * 0.3), s * 0.34);
    rings[1].current?.rotation.set(0.72, s * 0.6, 0);
    rings[2].current?.rotation.set(-s * 0.82, 0.3, 0.45);
    for (const mat of [m.core, m.arc]) {
      mat.uniforms.time.value = t;
      mat.uniforms.p.value = p;
    }
    const beat = 1 + 0.08 * Math.sin(t * (2 + 6.5 * p));
    blend(m.lit.color, COOL, EMERALD, p, beat);
    if (light.current) {
      blend(light.current.color, [0.35, 0.75, 1], [0.2, 1, 0.5], p);
      light.current.intensity = (15 + 12 * p) * beat;
    }
    if (corona.current) {
      corona.current.scale.setScalar((2.7 + 0.8 * p) * beat);
      blend(corona.current.material.color, [0.1, 0.42, 0.75], [0.08, 0.75, 0.34], p);
    }
    if (arcs.current) {
      arcs.current.visible = p > 0.05;
      arcs.current.rotation.z = Math.floor(t * 3.5) * 1.9;
    }
  });
  return (
    <group position={[0, WINDOW.y, END_Z - 0.2]}>
      <group ref={rings[0]}>
        <mesh geometry={g.hoops[0]} material={steel} />
        <mesh material={gold}><torusGeometry args={[2.335, 0.022, 8, 110]} /></mesh>
      </group>
      <group ref={rings[1]}>
        <mesh geometry={g.hoops[1]} material={gold} />
        <mesh material={m.lit}><torusGeometry args={[1.86, 0.045, 10, 110]} /></mesh>
      </group>
      <group ref={rings[2]}><mesh geometry={g.hoops[2]} material={steel} /></group>
      <mesh material={m.core}><sphereGeometry args={[0.46, 40, 28]} /></mesh>
      <sprite ref={corona} renderOrder={3}><spriteMaterial map={dot} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} /></sprite>
      <group ref={arcs} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos(i * 2.1) * 1.42, Math.sin(i * 2.1) * 1.42, 0.12]} rotation={[0, 0, i * 2.1]} material={m.arc} renderOrder={4}>
            <planeGeometry args={[2.1, 1]} />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} distance={26} decay={1.45} position={[0, 0, 1.6]} />
    </group>
  );
}

/** Turning star map over each desk: a globe, two orbits and small ships. */
function StarMaps({g, power, dot}: {g: ReturnType<typeof buildAll>; power: Power; dot: THREE.Texture}) {
  const root = useRef<THREE.Group>(null);
  const m = useMemo(() => {
    const line = {transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false} as const;
    return {globe: new THREE.MeshBasicMaterial(line), orbit: new THREE.MeshBasicMaterial(line), cone: new THREE.MeshBasicMaterial({...line, map: softBeam(), side: THREE.DoubleSide, opacity: 0.35})};
  }, []);
  useFrame(({clock}) => {
    const [t, p] = [clock.getElapsedTime(), power.current];
    blend(m.globe.color, [0.08, 0.75, 1.05], EMERALD, p, 0.85);
    blend(m.orbit.color, [0.75, 0.5, 0.16], ROSE, p, 0.9);
    m.cone.color.copy(m.globe.color);
    root.current?.children.forEach((c, i) => {
      const [globe, a, b] = c.children;
      globe.rotation.y = t * 0.5 + i;
      globe.position.y = a.position.y = b.position.y = 1.62 + Math.sin(t * 1.4 + i * 1.7) * 0.03;
      a.rotation.set(0.45, t * 0.75 + i, 0);
      b.rotation.set(-0.5, -t * 1.05 + i, 0.3);
    });
  });
  return (
    <group ref={root}>
      {CONSOLES.map(({at, turn}, i) => (
        <group key={i} position={at} rotation={[0, turn, 0]}>
          <mesh geometry={g.mapGlobe} material={m.globe} position={[0, 1.6, -0.2]} />
          <mesh geometry={g.mapOrbit} material={m.orbit} position={[0, 1.6, -0.2]} />
          <mesh geometry={g.mapOrbit} material={m.globe} position={[0, 1.6, -0.2]} scale={1.26} />
          <mesh material={m.cone} position={[0, 1.42, -0.2]} rotation={[Math.PI, 0, 0]}><planeGeometry args={[0.8, 0.62]} /></mesh>
          <sprite position={[0, 1.62, -0.2]} scale={0.34}><spriteMaterial map={dot} color="#3fa9d8" transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} /></sprite>
        </group>
      ))}
    </group>
  );
}

/** Hanging standards woven from light. They turn rose when the alarm sounds. */
function Standards({power, art}: {power: Power; art: THREE.Texture}) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {time: {value: 0}, art: {value: art}, color: {value: new THREE.Color()}},
    vertexShader: `uniform float time; varying vec2 vUv; varying float vFold;
      void main() { vUv = uv; vec3 p = position; float hang = 1.0 - uv.y; vec4 at = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vFold = sin(uv.x * 9.0 + hang * 3.0 - time * 1.1 + at.x + at.z); p.z += 0.09 * hang * vFold; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float time; uniform sampler2D art; uniform vec3 color; varying vec2 vUv; varying float vFold;
      void main() {
        float point = smoothstep(0.0, 0.02, vUv.y - 0.1 * (1.0 - abs(vUv.x * 2.0 - 1.0)) * -1.0 - 0.1);
        float scan = 0.88 + 0.12 * sin(vUv.y * 70.0 - time * 3.0);
        gl_FragColor = vec4(color * texture2D(art, vUv).r * scan * (0.75 + 0.25 * vFold) * point * smoothstep(1.0, 0.94, vUv.y), 1.0); }`,
    ...ADD,
  }), [art]);
  useFrame(({clock}) => {
    mat.uniforms.time.value = clock.getElapsedTime();
    const pulse = 1 - 0.25 * power.current * (0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 5));
    blend(mat.uniforms.color.value as THREE.Color, [0.03, 0.56, 0.4], [1.1, 0.07, 0.14], power.current, pulse);
  });
  return (
    <>
      {[-1, 1].flatMap((s) => [-3.55, -8.25].map((z) => (
        <mesh key={`${s}${z}`} material={mat} position={[s * 4.55, 3.7, z]} rotation={[0, s * -0.5, 0]} renderOrder={2}>
          <planeGeometry args={[1.05, 2.6, 14, 24]} />
        </mesh>
      )))}
    </>
  );
}

const MOTES = 90;

/** Sweeping lamps, low haze and drifting sparks. All of it stays behind the rival. */
function Air({hour, power, dot, beam}: {hour: Hour; power: Power; dot: THREE.Texture; beam: THREE.Texture}) {
  const lamps = useRef<THREE.Group>(null);
  const haze = useRef<THREE.Group>(null);
  const sweepAngle = useRef(0);
  const motes = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3));
    return geo;
  }, []);
  const spark = useMemo(() => new THREE.PointsMaterial({map: dot, size: 0.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}), [dot]);
  useFrame(({clock}, delta) => {
    const [t, p] = [clock.getElapsedTime(), power.current];
    sweepAngle.current += Math.min(delta, 0.05) * (0.5 + 0.95 * p);
    const s = sweepAngle.current;
    lamps.current?.children.forEach((lamp, i) => {
      lamp.rotation.z = [-0.3, 0.3, 0][i] + Math.sin(s * [1, 1.1, 0.85][i] + i * 1.4) * [0.22, 0.22, 0.32][i];
      const mat = ((lamp.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial);
      mat.opacity = hour.beam * (1 + 0.5 * p);
      blend(mat.color, [0.5, 0.85, 1], i === 2 ? [1, 0.25, 0.32] : [0.25, 1, 0.6], p);
    });
    haze.current?.children.forEach((h, i) => {
      h.position.x = Math.sin(t * 0.08 + i * 2.1) * 1.6;
    });
    // Sparks lift faster and turn green in the overdrive
    const at = motes.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < MOTES; i++) {
      const y = (i * 0.618 * 5 + s * (0.16 + 0.1 * (i % 5))) % 5;
      at.setXYZ(i, Math.sin(i * 12.99) * 4.6 + Math.sin(t * 0.4 + i) * 0.2, y, -3.4 - ((i * 0.377) % 1) * 8);
    }
    at.needsUpdate = true;
    blend(spark.color, [0.25, 0.5, 0.7], [0.1, 1.6, 0.6], p);
  });
  return (
    <>
      <group ref={lamps}>
        {([[-3.6, 7.2, -5], [3.6, 7.2, -5], [0, 7.4, -9.4]] as Vec3[]).map((at, i) => (
          <group key={i} position={at}>
            <mesh position={[0, -4.4, 0]} renderOrder={5}>
              <planeGeometry args={[3, 8.8]} />
              <meshBasicMaterial map={beam} transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={haze}>
        {[-4.4, -7, -9.8].map((z, i) => (
          <mesh key={z} position={[0, 0.14 + i * 0.05, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
            <planeGeometry args={[11, 5]} />
            <meshBasicMaterial map={dot} color={hour.hazeColor} transparent opacity={hour.haze * 2} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <points geometry={motes} material={spark} frustumCulled={false} renderOrder={5} />
    </>
  );
}

// ---------------------------------------------------------------------------

function buildAll() {
  const b: Bin = {hull: [], dark: [], steel: [], gold: [], glow: [], alert: [], screen: []};
  addRibs(b);
  addSides(b);
  addConsoles(b);
  addEnd(b);
  const globe: Geo[] = [];
  for (let i = 0; i < 5; i++) {
    globe.push(torus(0.17, 0.0036, [0, 0, 0], [0, (i / 5) * Math.PI, 0], 6, 40));
    const y = -0.11 + i * 0.055;
    globe.push(torus(Math.sqrt(0.17 ** 2 - y * y), 0.0036, [0, y, 0], [Math.PI / 2, 0, 0], 6, 40));
  }
  return {
    ...(Object.fromEntries(Object.entries(b).map(([k, parts]) => [k, merge(...parts)])) as Record<keyof Bin, Geo>),
    hoops: [hoop(2.45, 0.13, 0.085, 12), hoop(1.96, 0.085, 0.055, 8), hoop(1.42, 0.1, 0.07, 6)],
    mapGlobe: merge(...globe),
    mapOrbit: merge(torus(0.28, 0.005, [0, 0, 0], [Math.PI / 2, 0, 0], 6, 60), ...[0, 2.2, 3.9].map((a) => place(new THREE.OctahedronGeometry(0.02, 0), [Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28]))),
    cruiser: buildCruiser(), station: buildStation(), smallStars: buildStars(1500, 4), bigStars: buildStars(110, 8),
    plating: buildPlatingArt(), deck: buildDeckArt(), display: buildScreenArt(), banner: buildBannerArt(), dot: softDot(), beam: softBeam(),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function OrbitalBridgeHighPoly({
  lightingMode,
  isPhase2 = false,
}: {
  lightingMode: LightingMode;
  isPhase2?: boolean;
}) {
  const g = useMemo(() => (cached ??= buildAll()), []);
  const hour = HOUR[lightingMode];
  const sky = useMemo(() => nebula(lightingMode), [lightingMode]);
  const power = useRef(0);
  const m = useMemo(() => {
    const plating = {map: g.plating.map, bumpMap: g.plating.bump, bumpScale: 2.2, roughnessMap: g.plating.rough, vertexColors: true, side: THREE.DoubleSide} as const;
    return {
      hull: new THREE.MeshStandardMaterial({...plating, color: '#8b9bb0', metalness: 0.55, roughness: 0.95}),
      dark: new THREE.MeshStandardMaterial({...plating, color: '#4c5a6e', metalness: 0.55, roughness: 0.85}),
      steel: forged('#93a1b2', 0.32),
      gold: forged('#cfa050', 0.28),
      glow: new THREE.MeshBasicMaterial({side: THREE.DoubleSide}),
      alert: new THREE.MeshBasicMaterial(),
      screen: new THREE.MeshBasicMaterial({map: g.display}),
      deck: new THREE.MeshPhysicalMaterial({
        map: g.deck.map, bumpMap: g.deck.bump, bumpScale: 2, roughnessMap: g.deck.rough, roughness: 1, metalness: 0.45, emissive: '#ffffff', emissiveMap: g.deck.glow, clearcoat: 0.2, clearcoatRoughness: 0.45,
      }),
    };
  }, [g]);

  useFrame(({clock}, delta) => {
    const t = clock.getElapsedTime();
    power.current += ((isPhase2 ? 1 : 0) - power.current) * (1 - Math.exp(-2.6 * Math.min(delta, 0.05)));
    const p = power.current;
    blend(m.glow.color, COOL, EMERALD, p, 1 + 0.07 * Math.sin(t * (1.3 + 4 * p)));
    // Alarm strips pulse rose in the overdrive
    blend(m.alert.color, [0.9, 0.55, 0.16], ROSE, p, 1 - 0.55 * p * (0.5 + 0.5 * Math.sin(t * 5)));
    blend(m.screen.color, [1.1, 1.1, 1.1], [1.9, 0.5, 0.55], p);
    blend(m.deck.emissive, [0.32, 0.95, 1.5], [0.05, 1.35, 0.42], p, 1 + 0.06 * Math.sin(t * (1.3 + 4 * p)));
  });

  return (
    <group>
      {/* Solid base below the deck, then the painted deck itself */}
      <mesh position={[0, -0.3, DECK.z]}>
        <boxGeometry args={[DECK.w + 0.5, 0.5, DECK.d]} />
        <meshStandardMaterial color="#10161f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, DECK.z]} rotation={[-Math.PI / 2, 0, 0]} material={m.deck} receiveShadow>
        <planeGeometry args={[DECK.w, DECK.d]} />
      </mesh>
      <mesh geometry={g.hull} material={m.hull} receiveShadow />
      <mesh geometry={g.dark} material={m.dark} receiveShadow />
      <mesh geometry={g.steel} material={m.steel} receiveShadow />
      <mesh geometry={g.gold} material={m.gold} receiveShadow />
      <mesh geometry={g.glow} material={m.glow} />
      <mesh geometry={g.alert} material={m.alert} />
      <mesh geometry={g.screen} material={m.screen} />

      {/* Open space on every side */}
      <mesh renderOrder={-10} rotation={[0, 0.5, 0]}>
        <sphereGeometry args={[150, 48, 32]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      <points geometry={g.smallStars} renderOrder={-9}>
        <pointsMaterial map={g.dot} size={4} sizeAttenuation={false} vertexColors transparent opacity={hour.stars} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <points geometry={g.bigStars} renderOrder={-9}>
        <pointsMaterial map={g.dot} size={11} sizeAttenuation={false} vertexColors transparent opacity={hour.stars} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      <Planet hour={hour} />
      {/* Warm lamps in the galleries set off the cold hull */}
      {[-1, 1].map((s) => (
        <pointLight key={s} color="#ffa95c" intensity={13} distance={9} decay={1.5} position={[s * 4.5, 2.5, -6.6]} />
      ))}
      <Traffic g={g} hour={hour} dot={g.dot} />

      <Reactor g={g} steel={m.steel} gold={m.gold} power={power} dot={g.dot} />
      <StarMaps g={g} power={power} dot={g.dot} />
      <Standards power={power} art={g.banner} />
      <Air hour={hour} power={power} dot={g.dot} beam={g.beam} />
    </group>
  );
}
