/**
 * Bout 5: a basalt cavern on a frozen lake, open at the back to the aurora.
 *
 * Rock, ice, crystal and snow are each merged into one mesh. The columns stand
 * in front of solid rock, so no light can flicker through the joints.
 */
import {useFrame} from '@react-three/fiber';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {block} from './CastleCourtyardHighPoly';
import {RUNES} from './KaelHighPoly';
import {boxUV, loft, type LoftOptions, loftPoint, merge, normalize, place, seededRandom, smoothstep, sweep, type Vec3} from './sculpt';
import type {LightingMode} from './types';

const TAU = Math.PI * 2;
/** Inner face of the walls, and the depth of the cavern mouth. */
const WALL_X = 4.55;
const MOUTH_Z = -12.2;
const BRAZIERS: Vec3[] = [[-3.35, 0, -4.4], [3.35, 0, -4.4], [-3.15, 0, -8.8], [3.15, 0, -8.8]];

type Bin = Record<'rock' | 'snow' | 'ice' | 'crystal' | 'glow' | 'iron' | 'coals', THREE.BufferGeometry[]>;

/** Smooth, repeatable bumps for snow and stone. */
const noise = (x: number, y: number, z = 0) =>
  (Math.sin(x * 1.7 + 1.3 * Math.sin(y * 1.1 + z)) + Math.sin(y * 2.3 + 1.7 * Math.sin(z * 1.3 + x * 0.7)) + 0.5 * Math.sin((x + y) * 4.1 + z * 3.7)) / 2.5;

/** Flat-faced copy, with paint chosen per point. */
function facet(source: THREE.BufferGeometry, uv: number, paint: (x: number, y: number, z: number) => Vec3) {
  const flat = source.index ? source.toNonIndexed() : source;
  flat.deleteAttribute('normal');
  flat.computeVertexNormals();
  const geo = boxUV(flat, uv);
  const p = geo.getAttribute('position');
  const c = geo.getAttribute('color');
  for (let i = 0; i < p.count; i++) c.setXYZ(i, ...paint(p.getX(i), p.getY(i), p.getZ(i)));
  return geo;
}

/** Basalt darkens near the floor and carries frost higher up. */
const basalt = (tone: number) => (x: number, y: number, z: number): Vec3 => {
  const frost = 0.16 * Math.max(0, noise(x * 1.4, y * 0.9, z));
  const t = tone * (0.6 + 0.4 * smoothstep(0, 2.2, y));
  return [t + frost, t + frost * 1.15, t + frost * 1.3];
};

/** Six-sided basalt column made of stacked drums. */
function addColumn(to: Bin, rng: () => number, x: number, z: number, r: number, y0: number, y1: number, cap: boolean) {
  const turn = 0.12 * (rng() - 0.5);
  const tone = 0.66 + rng() * 0.42;
  let y = y0;
  while (y < y1 - 0.01) {
    const h = Math.min(y1 - y, 0.7 + rng() * 1.1);
    const wide = r * (0.97 + rng() * 0.06);
    to.rock.push(facet(place(new THREE.CylinderGeometry(wide, wide * 1.01, h + 0.01, 6, 1), [x, y + h / 2, z], [0, turn + 0.03 * (rng() - 0.5), 0]), 0.7, basalt(tone * (0.93 + rng() * 0.12))));
    y += h;
  }
  if (cap) {
    const h = 0.09 + rng() * 0.12;
    to.snow.push(loft({
      rings: [[-0.05, r * 1.02, r * 1.02, r * 1.02], [0.02, r * 1.02, r * 1.02, r * 1.02], [h * 0.7, r * 0.8, r * 0.8, r * 0.8], [h, 0, 0, 0]], nu: 18, nv: 8,
      disp: (a, v) => 0.03 * Math.sin(a * 3 + x * 5) * (1 - v), lift: (a, v) => -0.05 * Math.max(0, Math.sin(a * 2 + z * 3)) * (v < 0.3 ? 1 : 0),
    }).translate(x, y1, z));
  }
}

function addIcicle(to: Bin, rng: () => number, x: number, y: number, z: number, len: number) {
  const r = 0.035 + len * 0.055;
  const lean = (rng() - 0.5) * 0.06;
  to.ice.push(loft({
    rings: [[-len, 0, 0, 0], [-len * 0.92, r * 0.13, r * 0.13, r * 0.13], [-len * 0.5, r * 0.45, r * 0.45, r * 0.45], [-len * 0.12, r * 0.95, r * 0.95, r * 0.95], [0.1, r * 1.3, r * 1.3, r * 1.3]],
    nu: 10, nv: 12, disp: (a, v) => r * 0.1 * Math.sin(v * 26 + a), shade: (_a, v) => 1.1 - 0.35 * v,
  }).rotateZ(lean).translate(x, y, z));
}

function addWalls(to: Bin) {
  const rng = seededRandom(5150);
  const r = 0.33;
  const STEP = r * 1.62;
  for (const side of [-1, 1]) {
    // Three ranks: broken stumps in front, then taller columns, then the full wall
    for (let rank = 0; rank < 3; rank++) {
      for (let z = 1.2 - (rank % 2) * STEP * 0.5; z > MOUTH_Z - 0.4; z -= STEP) {
        const x = side * (WALL_X + rank * r * 1.45 + 0.22 * Math.sin(z * 0.9 + side) - 0.5 * smoothstep(-9, -12, z));
        const swell = 0.5 + 0.5 * Math.sin(z * 1.25 + side * 1.7);
        const top = rank === 0 ? 0.35 + swell * 1.5 + rng() * 0.55 : rank === 1 ? 2.1 + swell * 2.6 + rng() * 1.1 : 10;
        if (rank === 0 && rng() < 0.16) continue;
        addColumn(to, rng, x, z, r, -0.3, top, rank < 2);
      }
    }
    // Solid rock behind the ranks
    to.rock.push(facet(place(new THREE.BoxGeometry(1, 11, 15.5), [side * (WALL_X + 1.72), 5, -5.6]), 0.6, basalt(0.3)));
    // Shoulders close the gap between the side walls and the mouth
    for (let i = 0; i < 5; i++) {
      const x = side * (4.25 - i * 0.26 + (i % 2) * 0.02);
      addColumn(to, rng, x, MOUTH_Z - 0.3 + (i % 2) * 0.3, r, -0.4, i < 2 ? 10 : 7.4 - i * 1.5 + rng() * 0.5, i > 1);
    }
  }

  // Hanging columns form the arch of the mouth, two ranks deep
  for (let rank = 0; rank < 3; rank++) {
    for (let x = -5.2 + (rank % 2) * 0.27; x <= 5.25; x += 0.535) {
      const z = MOUTH_Z + 0.15 + rank * 0.95;
      const bottom = 7.5 + rank * 0.55 - 2.7 * Math.min(1, Math.abs(x) / 4) ** 2.2 + 0.55 * Math.sin(x * 4.3 + rank * 2) * 0.6 + rng() * 0.4;
      addColumn(to, rng, x, z, r, bottom, 11.5, false);
      if (rng() < 0.75) addIcicle(to, rng, x + (rng() - 0.5) * 0.25, bottom + 0.02, z + 0.12, 0.35 + rng() * 1.05);
      if (rng() < 0.45) addIcicle(to, rng, x + (rng() - 0.5) * 0.35, bottom + 0.02, z + 0.2, 0.2 + rng() * 0.5);
    }
  }
}

/** Frozen waterfalls spilling down the walls. */
function addIceFalls(to: Bin) {
  const falls: [number, number, number, number, number][] = [
    [-4.75, -6.6, 1.05, 8.4, 1], [4.8, -6.35, 1.1, 8.4, 2], [-4.6, -1.6, 0.85, 7, 3], [4.65, -1.5, 0.9, 7, 4], [-4.05, -11.3, 0.8, 8.6, 5], [4.05, -11.35, 0.85, 8.6, 6],
  ];
  for (const [x, z, w, h, seed] of falls) {
    const flute = (a: number, v: number) =>
      0.075 * w * (Math.abs(Math.sin(a * 4.5 + seed + 0.35 * Math.sin(v * 9 + seed))) + 0.5 * Math.abs(Math.sin(a * 10 + seed * 2 + 0.6 * Math.sin(v * 14)))) * (1 + 0.4 * Math.sin(v * 21 + a * 2));
    const o: LoftOptions = {
      rings: [[-0.1, w * 1.05, w * 1.05, w * 1.05], [0.3, w * 0.86, w * 0.86, w * 0.86], [1.1, w * 0.62, w * 0.62, w * 0.62], [h * 0.45, w * 0.5, w * 0.5, w * 0.5], [h * 0.75, w * 0.62, w * 0.6, w * 0.6], [h, w * 0.75, w * 0.7, w * 0.7]],
      nu: 96, nv: 70, disp: flute, shade: (a, v) => 0.55 + 4.4 * flute(a, v) / w,
    };
    to.ice.push(loft(o).translate(x, 0, z));
  }
}

/** Six-sided crystal with a chisel point, brighter toward the tip. */
function addCrystal(to: Bin, x: number, z: number, r: number, h: number, lean: Vec3, tone: number) {
  const shape = merge(
    place(new THREE.CylinderGeometry(r * 0.86, r, h * 0.78, 6, 4), [0, h * 0.39, 0]),
    place(new THREE.ConeGeometry(r * 0.86, h * 0.22, 6), [r * 0.12, h * 0.89, 0]),
  );
  const geo = facet(shape, 1, (_x, y) => {
    const t = tone * (0.28 + 0.8 * smoothstep(0, h, y));
    return [t * 0.8, t, t * 1.08];
  });
  to.crystal.push(place(geo, [x, -0.05, z], lean));
}

function addCrystals(to: Bin) {
  const rng = seededRandom(909);
  const clusters: Vec3[] = [[-3.95, 1.05, -3.0], [4.0, 1.1, -3.1], [-3.95, 1.2, -7.5], [3.95, 1.15, -7.6], [-3.3, 1.35, -10.9], [3.35, 1.4, -10.9]];
  for (const [cx, size, cz] of clusters) {
    addCrystal(to, cx, cz, 0.21 * size, 2.05 * size, [0.06, rng(), cx < 0 ? -0.1 : 0.1], 1);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rng() * 0.5;
      const d = (0.22 + rng() * 0.3) * size;
      const h = (0.45 + rng() * 0.95) * size * (1.15 - d);
      addCrystal(to, cx + Math.sin(a) * d, cz + Math.cos(a) * d, (0.07 + rng() * 0.08) * size, h, [Math.cos(a) * 0.45, rng(), -Math.sin(a) * 0.45], 0.75 + rng() * 0.4);
    }
  }
}

/** Snow banked against the walls, thinning to nothing at the ice. */
function addSnow(to: Bin) {
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(1, 1, 44, 120);
    const p = geo.getAttribute('position');
    const u = geo.getAttribute('uv');
    const c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [s, t] = [side > 0 ? u.getX(i) : 1 - u.getX(i), u.getY(i)];
      const z = 1.8 - (1 - t) * 14.6;
      const edge = 2.25 + 0.28 * noise(z * 0.9, side * 3) + 0.1 * Math.sin(z * 5.1);
      const x = edge + s * (5.6 - edge);
      const rise = smoothstep(0, 0.75, s);
      const y = -0.03 + 0.05 * smoothstep(0, 0.06, s) + rise * (0.34 + 0.2 * noise(z * 0.8 + 4, x)) + 0.035 * noise(x * 3, z * 3) * smoothstep(0.05, 0.3, s);
      p.setXYZ(i, side * x, y, z);
      u.setXY(i, x * 0.8, z * 0.8);
      const t2 = 0.86 + 0.14 * noise(x * 2, z * 2);
      c.set([t2 * 0.96, t2 * 0.985, t2], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geo.computeVertexNormals();
    to.snow.push(normalize(geo));
  }
}

/** Part of a standing stone's face covered by its carving, in meters. */
const CARVING = {x: 0.25, y0: 0.35, h: 2};
/** Space around a single rune in its tile, in rune heights. */
const RUNE_TILE = 1.4;

/**
 * Glowing carvings: two standing-stone panels, then one tile per rune. Lines
 * this thin flicker as geometry, because they are about a pixel wide. As a
 * texture with mipmaps they fade smoothly instead.
 */
function buildCarvings() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.lineCap = ctx.lineJoin = 'round';
  // A soft edge, then the bright cut
  const cut = (path: Path2D, width: number) => {
    for (const [grow, tone] of [[2, 40], [1.45, 120], [1, 255]]) {
      ctx.lineWidth = width * grow;
      ctx.strokeStyle = `rgb(${tone},${tone},${tone})`;
      ctx.stroke(path);
    }
  };
  const runePath = (k: number, at: (x: number, y: number) => [number, number]) => {
    const path = new Path2D();
    for (const [x0, y0, x1, y1] of RUNES[k % RUNES.length]) {
      path.moveTo(...at(x0, y0));
      path.lineTo(...at(x1, y1));
    }
    return path;
  };
  for (const panel of [0, 1]) {
    const at = (x: number, y: number): [number, number] => [panel * 256 + 128 + x * 512, 1024 - (y - CARVING.y0) * 512];
    for (let k = 0; k < 6; k++) cut(runePath(k + panel * 3, (u, v) => at(u * 0.3, 0.55 + k * 0.27 + v * 0.2)), 9.5);
    const frame = new Path2D();
    frame.moveTo(...at(-0.17, 0.45));
    frame.bezierCurveTo(...at(-0.176, 1), ...at(-0.186, 1.62), ...at(-0.136, 2.05));
    frame.quadraticCurveTo(...at(-0.1, 2.21), ...at(0, 2.27));
    frame.quadraticCurveTo(...at(0.1, 2.21), ...at(0.136, 2.05));
    frame.bezierCurveTo(...at(0.186, 1.62), ...at(0.176, 1), ...at(0.17, 0.45));
    cut(frame, 8);
  }
  for (let k = 0; k < RUNES.length; k++) {
    const size = 256 / RUNE_TILE;
    const [cx, cy] = [512 + (k % 2) * 256 + 128, Math.floor(k / 2) * 256 + 128];
    cut(runePath(k, (x, y) => [cx + x * size, cy - (y - 0.5) * size]), 20);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 16;
  return map;
}

/** Half-buried border stones and two carved standing stones. */
function addStones(to: Bin) {
  const rng = seededRandom(3003);
  for (const side of [-1, 1]) {
    let z = 0.9;
    while (z > -11) {
      const len = 0.62 + rng() * 0.6;
      const [w, h] = [0.3 + rng() * 0.12, 0.13 + rng() * 0.09];
      const x = side * (1.98 + (rng() - 0.5) * 0.07);
      const turn = (rng() - 0.5) * 0.09;
      const roll = (rng() - 0.5) * 0.07;
      const lay = (geo: THREE.BufferGeometry) => place(geo, [x, h / 2 - 0.035, z - len / 2], [0, turn, roll]);
      to.rock.push(facet(lay(block(w, h, len, 0.03)), 1.2, (px, _y, pz) => {
        const t = 1.25 + 0.2 * noise(px * 5, pz * 5);
        return [t, t * 1.03, t * 1.06];
      }));
      if (rng() < 0.6) {
        to.snow.push(loft({rings: [[-0.02, w * 0.52, len * 0.4, len * 0.33], [0.02, w * 0.45, len * 0.36, len * 0.3], [0.045, 0, 0, 0]], nu: 22, nv: 6, disp: (a, v) => (0.035 * Math.sin(a * 3 + z * 5) + 0.02 * Math.sin(a * 7 + z * 9)) * (1 - v)}).translate(x + side * 0.03, h - 0.04, z - len / 2));
      } else {
        const k = Math.floor(rng() * RUNES.length);
        const tile = new THREE.PlaneGeometry(0.18 * RUNE_TILE, 0.18 * RUNE_TILE);
        const uv = tile.getAttribute('uv');
        for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + (k % 2) * 0.25 + uv.getX(i) * 0.25, 0.75 - Math.floor(k / 2) * 0.25 + uv.getY(i) * 0.25);
        to.glow.push(lay(normalize(place(tile, [0, h / 2 + 0.004, 0], [-Math.PI / 2, 0, 0]))));
      }
      z -= len + 0.06 + rng() * 0.22;
    }
    const stone: LoftOptions = {
      rings: [[-0.2, 0.46, 0.2, 0.2], [0.6, 0.44, 0.19, 0.19], [1.5, 0.4, 0.17, 0.17], [2.15, 0.31, 0.15, 0.15], [2.5, 0.16, 0.11, 0.11], [2.58, 0, 0, 0]],
      nu: 56, nv: 50, pow: 3.4, disp: (a, v) => 0.018 * noise(a * 3, v * 14, side) * smoothstep(1, 0.8, v), lift: (a, v) => 0.16 * Math.sin(a) * side * v * v,
      shade: (a, v) => 1.05 + 0.2 * noise(a * 4, v * 18),
    };
    const stand = (geo: THREE.BufferGeometry) => place(geo, [side * 2.95, 0, -6.55], [-0.03, -side * 0.42, side * 0.035]);
    to.rock.push(stand(boxUV(loft(stone), 0.9)));
    // A ribbon frames a column of runes, as on old memorial stones. The patch
    // follows the bumps of the stone, so no part of a line sinks into it.
    const solve = (f: (n: number) => number, goal: number, lo: number, hi: number) => {
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (f(mid) < goal) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const [cols, rows] = [28, 80];
    const patch = new THREE.PlaneGeometry(1, 1, cols, rows);
    const [at, uv] = [patch.getAttribute('position'), patch.getAttribute('uv')];
    for (let r = 0; r <= rows; r++) {
      const v = solve((n) => loftPoint(stone, 0, n).y, 2.32 - (r / rows) * 1.94, 0, 1);
      const reach = Math.min(0.225, loftPoint(stone, 1.2, v).x * 0.9);
      for (let c = 0; c <= cols; c++) {
        const a = solve((n) => loftPoint(stone, n, v).x, (c / cols) * 2 * reach - reach, -1.2, 1.2);
        const q = loftPoint(stone, a, v);
        const i = r * (cols + 1) + c;
        at.setXYZ(i, q.x, q.y, q.z + 0.008);
        uv.setXY(i, (side > 0 ? 0.25 : 0) + (q.x / CARVING.x + 1) * 0.125, (q.y - CARVING.y0) / CARVING.h);
      }
    }
    patch.computeVertexNormals();
    to.glow.push(stand(normalize(patch)));
    // Snow settles on the head of the stone; the rest of this copy hides inside it
    to.snow.push(stand(loft({...stone, disp: (a, v) => stone.disp!(a, v) - 0.05 + 0.085 * smoothstep(0.8, 0.88, v + 0.025 * Math.sin(a * 5)), shade: () => 0.95})));
  }
}

function addBraziers(to: Bin) {
  const rng = seededRandom(66);
  for (const [bx, , bz] of BRAZIERS) {
    const iron: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      const at = (r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r];
      iron.push(sweep([at(0.44, 0.0), at(0.34, 0.12), at(0.17, 0.6), at(0.24, 1.0), at(0.4, 1.26), at(0.47, 1.36)], (t) => 0.026 - 0.008 * t, {seg: 44, sides: 9}));
    }
    iron.push(
      loft({rings: [[0.86, 0.02, 0.02, 0.02], [0.88, 0.15, 0.15, 0.15], [0.97, 0.27, 0.27, 0.27], [1.12, 0.35, 0.35, 0.35], [1.2, 0.365, 0.365, 0.365]], nu: 54, nv: 20, thick: 0.014, disp: (a, v) => 0.004 * Math.sin(a * 9 + v * 11)}),
      place(new THREE.TorusGeometry(0.37, 0.02, 10, 54), [0, 1.2, 0], [Math.PI / 2, 0, 0]),
      place(new THREE.TorusGeometry(0.19, 0.012, 8, 40), [0, 0.6, 0], [Math.PI / 2, 0, 0]),
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      iron.push(place(new THREE.ConeGeometry(0.02, 0.11, 6), [Math.sin(a) * 0.37, 1.27, Math.cos(a) * 0.37]));
    }
    to.iron.push(merge(...iron).translate(bx, 0, bz));
    for (let i = 0; i < 26; i++) {
      const [a, d] = [rng() * TAU, Math.sqrt(rng()) * 0.29];
      const hot = 0.12 + rng() * 0.9;
      to.coals.push(facet(place(new THREE.DodecahedronGeometry(0.045 + rng() * 0.035, 0), [bx + Math.sin(a) * d, 1.17 + (0.3 - d) * 0.24 + rng() * 0.03, bz + Math.cos(a) * d], [rng() * 3, rng() * 3, 0]), 1, () => [hot, hot * hot * 0.8, hot * hot * hot * 0.5]));
    }
    to.snow.push(loft({rings: [[-0.02, 0.62, 0.62, 0.62], [0.05, 0.5, 0.5, 0.5], [0.12, 0, 0, 0]], nu: 30, nv: 8, disp: (a, v) => 0.05 * Math.sin(a * 3 + bz) * (1 - v)}).translate(bx, 0.12, bz));
  }
}

// ---------------------------------------------------------------------------
// Lake ice, sky and land beyond the mouth
// ---------------------------------------------------------------------------

const LAKE = {w: 9.6, d: 15.4, z: -5.4};

/** Paints the lake: clear dark depths, milky ice, bubbles and pressure cracks. */
function buildLakeArt() {
  const [W, H] = [1280, 2048];
  const make = () => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [W, H];
    return [canvas, canvas.getContext('2d')!] as const;
  };
  const [colorArt, c] = make();
  const [roughArt, r] = make();
  const [glowArt, g] = make();
  const rng = seededRandom(1207);
  c.fillStyle = '#1d4c69';
  c.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(60,60,60)';
  r.fillRect(0, 0, W, H);
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  const blot = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rgb: string, alpha: number) => {
    const f = ctx.createRadialGradient(x, y, 0, x, y, size);
    f.addColorStop(0, `rgba(${rgb},${alpha})`);
    f.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = f;
    ctx.fillRect(x - size, y - size, size * 2, size * 2);
  };
  for (let i = 0; i < 90; i++) blot(c, rng() * W, rng() * H, 120 + rng() * 260, rng() > 0.45 ? '6,28,50' : '70,138,164', 0.12 + rng() * 0.2);
  for (let i = 0; i < 200; i++) {
    const [x, y, s] = [rng() * W, rng() * H, 30 + rng() * 120];
    blot(c, x, y, s, '180,212,226', 0.02 + rng() * 0.08);
    blot(r, x, y, s, '190,190,190', 0.1 + rng() * 0.25);
  }
  // Strings of trapped bubbles
  for (let i = 0; i < 70; i++) {
    const [x, y] = [rng() * W, rng() * H];
    for (let k = 0; k < 9; k++) {
      c.fillStyle = `rgba(214,238,246,${0.1 + rng() * 0.22})`;
      c.beginPath();
      c.ellipse(x + (rng() - 0.5) * 46, y + (rng() - 0.5) * 46, 1.5 + rng() * 5, 1.5 + rng() * 4, 0, 0, TAU);
      c.fill();
    }
  }
  // Cracks wander and fork; each is drawn soft and wide, then fine and bright
  const crack = (x: number, y: number, a: number, len: number, wide: number, depth: number) => {
    const pts: [number, number][] = [[x, y]];
    let bend = a;
    for (let d = 0; d < len; d += 16) {
      bend += (rng() - 0.5) * 0.42;
      x += Math.cos(bend) * 16;
      y += Math.sin(bend) * 16;
      pts.push([x, y]);
      if (depth > 0 && rng() < 0.055) crack(x, y, bend + (rng() > 0.5 ? 1 : -1) * (0.5 + rng() * 0.7), len * (0.25 + rng() * 0.3), wide * 0.6, depth - 1);
    }
    const stroke = (ctx: CanvasRenderingContext2D, style: string, w: number) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = w;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    };
    stroke(c, 'rgba(150,205,222,0.13)', wide * 9);
    stroke(c, 'rgba(190,228,238,0.2)', wide * 4);
    stroke(c, 'rgba(232,248,252,0.68)', wide);
    stroke(r, 'rgba(210,210,210,0.6)', wide * 1.6);
    stroke(g, 'rgba(40,150,200,0.1)', wide * 11);
    stroke(g, 'rgba(90,200,240,0.4)', wide * 2);
  };
  for (let i = 0; i < 15; i++) crack(rng() * W, rng() * H, rng() * TAU, 500 + rng() * 900, 2 + rng() * 1.8, 2);
  // Wind-packed snow, thicker toward the banks
  for (let i = 0; i < 1500; i++) {
    const side = rng();
    const x = rng() < 0.6 ? (rng() > 0.5 ? W - side * side * W * 0.42 : side * side * W * 0.42) : rng() * W;
    const [y, s] = [rng() * H, 6 + rng() * 34];
    c.save();
    c.translate(x, y);
    c.rotate(0.35);
    c.scale(1, 0.34);
    blot(c, 0, 0, s * 1.7, '232,242,248', 0.12 + rng() * 0.24);
    c.restore();
    blot(r, x, y, s, '235,235,235', 0.2);
  }
  const tex = (canvas: HTMLCanvasElement, color: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.anisotropy = 8;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return {map: tex(colorArt, true), rough: tex(roughArt, false), glow: tex(glowArt, true)};
}

/** Snowfield rolling out to broken peaks, painted with its own light. */
function buildLand() {
  const geo = new THREE.PlaneGeometry(1, 1, 150, 46);
  const p = geo.getAttribute('position');
  const u = geo.getAttribute('uv');
  const height = (x: number, d: number) => {
    const far = smoothstep(0.42, 0.95, d);
    const ridge = 1 - Math.abs(Math.sin(x * 0.11 + 1.3 * Math.sin(x * 0.05 + 2) + d * 2.4));
    const crag = 1 - Math.abs(Math.sin(x * 0.37 + d * 7 + 2 * Math.sin(x * 0.13)));
    // The middle stays low, leaving open sky behind the duel
    const valley = 0.3 + 0.7 * smoothstep(3, 20, Math.abs(x + 1));
    return -0.45 + 0.25 * noise(x * 0.35, d * 6) * smoothstep(0, 0.1, d) + far * valley * (11 * ridge ** 1.6 + 3.2 * crag ** 2 + 0.6 * noise(x * 1.3, d * 30));
  };
  for (let i = 0; i < p.count; i++) {
    const d = u.getY(i);
    const x = (u.getX(i) - 0.5) * (14 + 86 * d);
    p.setXYZ(i, x, height(x, d), MOUTH_Z + 0.5 - d * 46);
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const n = flat.getAttribute('normal');
  const q = flat.getAttribute('position');
  const c = new Float32Array(q.count * 3);
  for (let i = 0; i < q.count; i++) {
    const snow = smoothstep(0.45, 0.72, n.getY(i));
    const lit = 0.62 + 0.38 * Math.max(0, n.getX(i) * -0.55 + n.getY(i) * 0.6 + n.getZ(i) * 0.45);
    const far = smoothstep(-20, -56, q.getZ(i));
    c.set([(0.17 + 0.62 * snow) * lit + 0.12 * far, (0.23 + 0.62 * snow) * lit + 0.14 * far, (0.32 + 0.62 * snow) * lit + 0.17 * far], i * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return flat;
}

interface Hour {
  /** Sky from the horizon up. */
  sky: [string, string, string];
  stars: number;
  land: string;
  aurora: number;
  /** Cold light through the mouth. */
  spill: string;
  spillPower: number;
  shaft: number;
  snow: string;
  haze: number;
}

const HOUR: Record<LightingMode, Hour> = {
  noon: {sky: ['#8db9d6', '#4a82b4', '#1f4f8c'], stars: 0, land: '#c3d8ec', aurora: 0.4, spill: '#a8d8ff', spillPower: 20, shaft: 0.2, snow: '#ffffff', haze: 0.2},
  sunset: {sky: ['#eaa77c', '#94728f', '#39457c'], stars: 0.15, land: '#c99f9c', aurora: 0.5, spill: '#ffc49a', spillPower: 18, shaft: 0.17, snow: '#ffeede', haze: 0.16},
  midnight: {sky: ['#1d4260', '#0d2140', '#050d20'], stars: 1, land: '#33506f', aurora: 1, spill: '#4fb8f0', spillPower: 26, shaft: 0.1, snow: '#bfdcff', haze: 0.15},
  fog: {sky: ['#6f8a99', '#47667c', '#294358'], stars: 0, land: '#71899a', aurora: 0.62, spill: '#8fd0f0', spillPower: 20, shaft: 0.13, snow: '#e6f3fb', haze: 0.24},
};

function buildSkyArt(hour: Hour) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 512];
  const c = canvas.getContext('2d')!;
  const g = c.createLinearGradient(0, 512, 0, 0);
  hour.sky.forEach((color, i) => g.addColorStop([0.12, 0.42, 0.9][i], color));
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  const rng = seededRandom(48);
  for (let i = 0; i < 420; i++) {
    const [x, y, s] = [rng() * 1024, rng() * 400, 0.7 + rng() ** 4 * 1.5];
    c.fillStyle = `rgba(225,238,255,${hour.stars * (0.3 + rng() * 0.7)})`;
    c.beginPath();
    c.arc(x, y, s, 0, TAU);
    c.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Moving parts
// ---------------------------------------------------------------------------

const AURORA_VERTEX = `
  uniform float time;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.z += sin(p.x * 0.16 + time * 0.32) * 3.2 + sin(p.x * 0.37 - time * 0.21) * 1.3;
    p.y += sin(p.x * 0.11 + time * 0.17) * 1.3;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const AURORA_FRAGMENT = `
  uniform float time;
  uniform float strength;
  varying vec2 vUv;
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float wave(float x) { float i = floor(x); float f = fract(x); return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  void main() {
    float x = vUv.x + 0.012 * sin(vUv.y * 5.0 + time * 0.3);
    float rays = 0.45 * wave(x * 62.0 + time * 0.35) + 0.55 * wave(x * 24.0 - time * 0.22);
    float drift = smoothstep(0.18, 0.8, wave(x * 5.0 + time * 0.09));
    float hem = 0.1 + 0.07 * wave(x * 9.0 + time * 0.12);
    float body = smoothstep(hem, hem + 0.07, vUv.y) * exp(-max(0.0, vUv.y - hem - 0.05) * (2.6 + 2.4 * (1.0 - rays)));
    float sides = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    vec3 color = mix(vec3(0.07, 0.95, 0.5), vec3(0.06, 0.62, 0.86), smoothstep(0.15, 0.45, vUv.y));
    color = mix(color, vec3(0.48, 0.2, 0.86), smoothstep(0.38, 0.8, vUv.y));
    gl_FragColor = vec4(color * body * sides * (0.3 + 0.9 * rays) * (0.35 + drift) * strength * smoothstep(1.0, 0.85, vUv.y), 1.0);
  }`;

/** Curtains of northern light folding slowly beyond the mouth. */
function Aurora({strength}: {strength: number}) {
  const curtains = useMemo(
    () => [
      {at: [-7, 14.5, -50] as Vec3, size: [58, 21], turn: 0.16, offset: 0, power: 1},
      {at: [10, 17, -54] as Vec3, size: [56, 22], turn: -0.2, offset: 41, power: 0.7},
    ].map((o) => ({
      ...o,
      mat: new THREE.ShaderMaterial({
        uniforms: {time: {value: o.offset}, strength: {value: 0}}, vertexShader: AURORA_VERTEX, fragmentShader: AURORA_FRAGMENT,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    })),
    [],
  );
  useFrame(({clock}) => {
    for (const o of curtains) {
      o.mat.uniforms.time.value = clock.getElapsedTime() + o.offset;
      o.mat.uniforms.strength.value = strength * o.power;
    }
  });
  return (
    <>
      {curtains.map((o) => (
        <mesh key={o.offset} position={o.at} rotation={[0, o.turn, 0]} material={o.mat} renderOrder={1}>
          <planeGeometry args={[o.size[0], o.size[1], 90, 1]} />
        </mesh>
      ))}
    </>
  );
}

/** Soft round dot, or a tall soft beam. */
function softArt(beam: boolean) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = beam ? [128, 256] : [64, 64];
  const c = canvas.getContext('2d')!;
  if (beam) {
    const image = c.createImageData(128, 256);
    for (let i = 0; i < 128 * 256; i++) {
      const [x, y] = [(i % 128) / 127, Math.floor(i / 128) / 255];
      const a = Math.sin(Math.PI * x) ** 2 * smoothstep(0, 0.2, y) * smoothstep(1, 0.35, y) * (0.75 + 0.25 * Math.sin(x * 23));
      image.data.set([255, 255, 255, a * 255], i * 4);
    }
    c.putImageData(image, 0, 0);
  } else {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

const FLAKES = 420;
const EMBERS = 9;

/** Falling snow, ground haze and light beams. All of it stays behind the rival. */
function SnowAndHaze({hour, dot, beam}: {hour: Hour; dot: THREE.Texture; beam: THREE.Texture}) {
  const flakes = useMemo(() => {
    const rng = seededRandom(8124);
    return Array.from({length: FLAKES}, () => ({x: (rng() - 0.5) * 12, y: rng() * 8, z: -3.1 - rng() * 14, fall: 0.35 + rng() * 0.5, sway: 0.4 + rng() * 0.7, phase: rng() * TAU}));
  }, []);
  const snow = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
    return geo;
  }, []);
  const haze = useRef<THREE.Group>(null);
  const beams = useRef<THREE.Group>(null);
  useFrame(({clock}) => {
    const t = clock.getElapsedTime();
    const p = snow.getAttribute('position') as THREE.BufferAttribute;
    flakes.forEach((f, i) => {
      const y = (((f.y - t * f.fall) % 8) + 8) % 8;
      p.setXYZ(i, f.x + Math.sin(t * f.sway + f.phase) * 0.4, y, f.z + Math.cos(t * f.sway * 0.7 + f.phase) * 0.25);
    });
    p.needsUpdate = true;
    haze.current?.children.forEach((m, i) => {
      m.position.x = Math.sin(t * 0.09 + i * 2.1) * 1.8 + (i % 2 ? 1.6 : -1.6);
      m.rotation.z = t * (i % 2 ? 0.03 : -0.035) + i;
    });
    beams.current?.children.forEach((m, i) => {
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = hour.shaft * (0.8 + 0.2 * Math.sin(t * 0.4 + i * 2));
    });
  });
  return (
    <>
      <points geometry={snow} frustumCulled={false} renderOrder={4}>
        <pointsMaterial map={dot} color={hour.snow} size={0.055} transparent opacity={0.85} depthWrite={false} />
      </points>
      <group ref={haze}>
        {[-4.2, -6.8, -9.6].map((z, i) => (
          <mesh key={z} position={[0, 0.16 + i * 0.05, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
            <planeGeometry args={[7.5, 5]} />
            <meshBasicMaterial map={dot} color={hour.spill} transparent opacity={hour.haze} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={beams}>
        {([[-1.7, -7.2, 0.36, 2.6], [2.1, -9.4, 0.28, 3]] as const).map(([x, z, lean, w]) => (
          <mesh key={x} position={[x, 4, z]} rotation={[0, 0, lean]} renderOrder={3}>
            <planeGeometry args={[w, 10]} />
            <meshBasicMaterial map={beam} color={hour.spill} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Flames, embers and firelight for one brazier. */
function Fire({at, intensity, flame, dot}: {at: Vec3; intensity: number; flame: THREE.BufferGeometry; dot: THREE.Texture}) {
  const tongues = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const embers = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
    return geo;
  }, []);
  const phase = at[0] * 1.6 + at[2] * 2.1;
  useFrame(({clock}) => {
    const t = clock.getElapsedTime() + phase;
    tongues.current?.children.forEach((m, i) => {
      const k = 1 + 0.16 * Math.sin(t * (9 + i * 1.7) + i * 2) + 0.1 * Math.sin(t * 17 + i * 5);
      m.scale.set(1 / Math.sqrt(k), k, 1 / Math.sqrt(k));
      m.rotation.y = t * 0.9 + i * 1.7;
      m.rotation.z = 0.07 * Math.sin(t * 3.1 + i * 2);
    });
    if (light.current) light.current.intensity = intensity * (1 + 0.08 * Math.sin(t * 9) + 0.05 * Math.sin(t * 17));
    const p = embers.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < EMBERS; i++) {
      const q = (t * (0.22 + 0.03 * (i % 4)) + i * 0.37) % 1;
      p.setXYZ(i, Math.sin(i * 2.4 + q * 5) * (0.1 + 0.2 * q), 0.15 + q * 1.7, Math.cos(i * 3.1 + q * 4) * (0.1 + 0.2 * q));
    }
    p.needsUpdate = true;
  });
  return (
    <group position={[at[0], 1.2, at[2]]}>
      <group ref={tongues}>
        {([[0, 0, 1.25], [0.13, 0.06, 0.85], [-0.12, 0.08, 0.9], [0.02, -0.14, 0.75]] as const).map(([x, z, s], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh geometry={flame} scale={s}>
              <meshBasicMaterial color={i === 1 ? [3.4, 1.7, 0.4] : [2.7, 0.9, 0.14]} fog={false} />
            </mesh>
          </group>
        ))}
      </group>
      <points geometry={embers} frustumCulled={false}>
        <pointsMaterial map={dot} color={[5, 1.9, 0.4]} size={0.04} transparent depthWrite={false} fog={false} />
      </points>
      <pointLight ref={light} color="#ff9a45" intensity={intensity} distance={13} decay={1.5} position={[-Math.sign(at[0]) * 0.2, 0.55, 0.1]} />
    </group>
  );
}

function buildAll() {
  const bin: Bin = {rock: [], snow: [], ice: [], crystal: [], glow: [], iron: [], coals: []};
  addWalls(bin);
  addIceFalls(bin);
  addCrystals(bin);
  addSnow(bin);
  addStones(bin);
  addBraziers(bin);
  return {
    ...(Object.fromEntries(Object.entries(bin).map(([k, parts]) => [k, merge(...parts)])) as Record<keyof Bin, THREE.BufferGeometry>),
    land: buildLand(),
    lake: buildLakeArt(),
    carvings: buildCarvings(),
    flame: loft({rings: [[-0.02, 0.05, 0.05, 0.05], [0.06, 0.13, 0.13, 0.13], [0.17, 0.115, 0.115, 0.115], [0.32, 0.055, 0.055, 0.055], [0.5, 0, 0, 0]], nu: 22, nv: 22, disp: (a, v) => 0.018 * Math.sin(a * 3 + v * 9) * Math.sin(Math.PI * v)}),
    dot: softArt(false),
    beam: softArt(true),
  };
}

let cached: ReturnType<typeof buildAll> | null = null;

export function IcyCavernsHighPoly({
  torchIntensity,
  lightingMode,
}: {
  torchIntensity: number;
  lightingMode: LightingMode;
}) {
  const g = useMemo(() => (cached ??= buildAll()), []);
  const m = useMemo(() => {
    // Crystals glow through their painted shading, so the tips burn brightest
    const crystal = new THREE.MeshPhysicalMaterial({
      color: '#7cc4ea', emissive: '#1488c8', emissiveIntensity: 0.62, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, vertexColors: true,
    });
    crystal.onBeforeCompile = (shader: {fragmentShader: string}) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * vColor.rgb;');
    };
    return {
      rock: scanned('trim', {color: '#4a80dc', relief: 1.1, roughness: 1}),
      snow: new THREE.MeshPhysicalMaterial({color: '#c9d8e4', roughness: 0.95, sheen: 0.4, sheenColor: new THREE.Color('#cfe6ff'), vertexColors: true, side: THREE.DoubleSide}),
      ice: new THREE.MeshPhysicalMaterial({color: '#7fb4cc', emissive: '#0d4c70', emissiveIntensity: 0.35, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12, vertexColors: true}),
      crystal,
      iron: forged('#59606a', 0.36),
      coals: new THREE.MeshBasicMaterial({color: [3.2, 1.5, 0.6] as any, vertexColors: true}),
      glow: new THREE.MeshBasicMaterial({alphaMap: g.carvings, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2}),
      lake: new THREE.MeshPhysicalMaterial({
        map: g.lake.map, roughnessMap: g.lake.rough, roughness: 1, emissive: '#ffffff', emissiveMap: g.lake.glow, emissiveIntensity: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12,
      }),
    };
  }, [g]);
  const hour = HOUR[lightingMode];
  const sky = useMemo(() => buildSkyArt(hour), [hour]);

  // Runes and lake cracks breathe with the same slow cold light
  useFrame(({clock}) => {
    const pulse = 0.8 + 0.2 * Math.sin(clock.getElapsedTime() * 0.9);
    m.glow.color.setRGB(0.1 * pulse, 0.75 * pulse, 1.3 * pulse);
    m.lake.emissiveIntensity = 0.3 * pulse;
  });

  return (
    <group>
      {/* Solid base below the lake, in case a bank falls short */}
      <mesh position={[0, -0.12, -5.4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[15, 17]} />
        <meshStandardMaterial color="#1c3448" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} material={m.lake} receiveShadow>
        <planeGeometry args={[LAKE.w, LAKE.d]} />
      </mesh>

      {/* The cavern casts no shadows, or it would block the key light */}
      <mesh geometry={g.rock} material={m.rock} receiveShadow />
      <mesh geometry={g.snow} material={m.snow} receiveShadow />
      <mesh geometry={g.ice} material={m.ice} receiveShadow />
      <mesh geometry={g.crystal} material={m.crystal} receiveShadow />
      <mesh geometry={g.glow} material={m.glow} />
      <mesh geometry={g.iron} material={m.iron} castShadow receiveShadow />
      <mesh geometry={g.coals} material={m.coals} />

      {/* Beyond the mouth */}
      <mesh geometry={g.land}>
        <meshBasicMaterial vertexColors color={hour.land} fog={false} />
      </mesh>
      <mesh position={[0, 24, -76]} renderOrder={-1}>
        <planeGeometry args={[170, 66]} />
        <meshBasicMaterial map={sky} fog={false} />
      </mesh>
      <Aurora strength={hour.aurora} />
      <pointLight color={hour.spill} intensity={hour.spillPower} distance={15} decay={1.5} position={[0, 4.4, -10]} />

      {BRAZIERS.map((at, i) => (
        <Fire key={i} at={at} intensity={torchIntensity * (i < 2 ? 0.5 : 0.38)} flame={g.flame} dot={g.dot} />
      ))}
      <SnowAndHaze hour={hour} dot={g.dot} beam={g.beam} />
    </group>
  );
}
