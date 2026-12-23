/**
 * Sculpting toolkit: builds detailed meshes in code.
 *
 * - loft:  curved shells with real thickness (armor plates, cloth, columns)
 * - sweep: tubes whose radius varies along a curve (hilt bars, vines, trim)
 * - blade: faceted sword blades with an optional fuller
 * - sdfMesh: smooth organic forms from a distance function (hands)
 *
 * Every builder returns an indexed geometry with position, normal, uv and
 * color, so results can always be merged. UVs are in meters times `uv`.
 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type Vec3 = [number, number, number];

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const bump = (x: number, width: number) => Math.exp(-((x / width) ** 2));
export const fract = (x: number) => x - Math.floor(x);

export function seededRandom(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Makes any geometry mergeable: indexed, with uv and color. */
export function normalize(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const count = geo.getAttribute('position').count;
  if (!geo.index) geo.setIndex(Array.from({length: count}, (_, i) => i));
  for (const name of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(name)) {
      geo.deleteAttribute(name);
    }
  }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  if (!geo.getAttribute('uv')) {
    geo.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(count * 2), 2),
    );
  }
  if (!geo.getAttribute('color')) {
    geo.setAttribute(
      'color',
      new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3),
    );
  }
  geo.morphAttributes = {};
  geo.clearGroups();
  return geo;
}

export function merge(...parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(normalize), false)!;
}

/** Moves, rotates and scales a geometry in place, then returns it. */
export function place(
  geo: THREE.BufferGeometry,
  pos: Vec3 = [0, 0, 0],
  rot: Vec3 = [0, 0, 0],
  scale: Vec3 | number = 1,
): THREE.BufferGeometry {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  return geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(...(s as Vec3)),
    ),
  );
}

/** Left/right mirrored copy with correct face winding. */
export function mirrorX(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = normalize(source.clone());
  for (const name of ['position', 'normal']) {
    const attr = geo.getAttribute(name);
    for (let i = 0; i < attr.count; i++) attr.setX(i, -attr.getX(i));
  }
  const {array} = geo.index;
  for (let i = 0; i < array.length; i += 3) {
    const b = array[i + 1];
    array[i + 1] = array[i + 2];
    array[i + 2] = b;
  }
  return geo;
}

/** Projects UVs from the dominant axis of each face, in meters times `scale`. */
export function boxUV(
  source: THREE.BufferGeometry,
  scale = 1,
): THREE.BufferGeometry {
  // Each face needs its own corners, because neighbors may project differently.
  const geo = normalize(source.index ? source.toNonIndexed() : source);
  const p = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);
    const nx = Math.abs(b.x);
    const ny = Math.abs(b.y);
    const nz = Math.abs(b.z);
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k);
      const y = p.getY(k);
      const z = p.getZ(k);
      if (ny >= nx && ny >= nz) uv.setXY(k, x * scale, z * scale);
      else if (nx >= nz) uv.setXY(k, z * scale, y * scale);
      else uv.setXY(k, x * scale, y * scale);
    }
  }
  return geo;
}

// ---------------------------------------------------------------------------
// Loft
// ---------------------------------------------------------------------------

export interface LoftOptions {
  /** Cross-sections: [y, half width, front depth, back depth, z offset?]. */
  rings: number[][];
  /** Angle range. 0 faces +Z, +PI/2 faces +X. Defaults to a full turn. */
  arc?: [number, number];
  nu?: number;
  nv?: number;
  /** Outward displacement. `v` runs 0..1 along the rings. */
  disp?: (a: number, v: number) => number;
  /** Vertical displacement, for shaped edges. */
  lift?: (a: number, v: number) => number;
  /** Shell thickness; 0 makes a single surface. */
  thick?: number;
  /** Brightness multiplier, for painted-in shading. */
  shade?: (a: number, v: number) => number;
  uv?: number;
  /** Cross-section shape: 2 is an ellipse, lower is a wedge, higher is boxy. */
  pow?: number;
}

function catmull(rows: number[][], v: number, k: number): number {
  const last = rows.length - 1;
  const x = Math.min(0.99999, Math.max(0, v)) * last;
  const i = Math.floor(x);
  const t = x - i;
  const at = (n: number) => rows[Math.min(last, Math.max(0, n))][k] ?? 0;
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return (
    0.5 *
    (2 * p1 +
      (p2 - p0) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
      (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
  );
}

/** Point on a loft's outer surface. */
export function loftPoint(o: LoftOptions, a: number, v: number): THREE.Vector3 {
  const e = 2 / (o.pow ?? 2);
  const s = Math.sin(a);
  const c = Math.cos(a);
  const sx = Math.sign(s) * Math.abs(s) ** e;
  const cz = Math.sign(c) * Math.abs(c) ** e;
  const d = o.disp?.(a, v) ?? 0;
  const half = Math.max(0, catmull(o.rings, v, 1)) + d;
  const depth = Math.max(0, catmull(o.rings, v, c >= 0 ? 2 : 3)) + d;
  return new THREE.Vector3(
    sx * half,
    catmull(o.rings, v, 0) + (o.lift?.(a, v) ?? 0),
    cz * depth + catmull(o.rings, v, 4),
  );
}

export function loft(o: LoftOptions): THREE.BufferGeometry {
  const [a0, a1] = o.arc ?? [-Math.PI, Math.PI];
  const full = !o.arc;
  const nu = o.nu ?? 64;
  const nv = o.nv ?? 24;
  const thick = o.thick ?? 0;
  const uvScale = o.uv ?? 4;
  const row = nu + 1;
  const total = row * (nv + 1);

  const outer = new Float32Array(total * 3);
  const uvs = new Float32Array(total * 2);
  const shades = new Float32Array(total);
  let widest = 0;
  for (const r of o.rings) widest = Math.max(widest, r[1], r[2]);
  const prev = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) {
    const a = a0 + ((a1 - a0) * i) / nu;
    let along = 0;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv;
      const p = loftPoint(o, a, v);
      if (j > 0) along += p.distanceTo(prev);
      prev.copy(p);
      const n = j * row + i;
      outer.set([p.x, p.y, p.z], n * 3);
      uvs.set([a * widest * uvScale, along * uvScale], n * 2);
      shades[n] = o.shade?.(a, v) ?? 1;
    }
  }

  const flip = o.rings[0][0] > o.rings[o.rings.length - 1][0];
  const index: number[] = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * row + i;
      const b = a + 1;
      const c = b + row;
      const d = a + row;
      if (flip) index.push(a, c, b, a, d, c);
      else index.push(a, b, c, a, c, d);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(outer, 3));
  shell.setIndex(index);
  shell.computeVertexNormals();
  const normal = shell.getAttribute('normal') as THREE.BufferAttribute;
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  if (full) {
    for (let j = 0; j <= nv; j++) {
      n1.fromBufferAttribute(normal, j * row);
      n2.fromBufferAttribute(normal, j * row + nu);
      n1.add(n2).normalize();
      normal.setXYZ(j * row, n1.x, n1.y, n1.z);
      normal.setXYZ(j * row + nu, n1.x, n1.y, n1.z);
    }
  }
  // Smooth the tip where a dome closes to a point.
  for (const j of [0, nv]) {
    const ring = o.rings[j === 0 ? 0 : o.rings.length - 1];
    if (ring[1] > 1e-4 || ring[2] > 1e-4) continue;
    n1.set(0, 0, 0);
    for (let i = 0; i <= nu; i++) {
      n1.add(n2.fromBufferAttribute(normal, j * row + i));
    }
    n1.normalize();
    for (let i = 0; i <= nu; i++) normal.setXYZ(j * row + i, n1.x, n1.y, n1.z);
  }

  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const faces: number[] = [];
  const put = (n: number, inner: boolean, nx: number, ny: number, nz: number, tone: number) => {
    const k = inner ? thick : 0;
    pos.push(
      outer[n * 3] - normal.getX(n) * k,
      outer[n * 3 + 1] - normal.getY(n) * k,
      outer[n * 3 + 2] - normal.getZ(n) * k,
    );
    nor.push(nx, ny, nz);
    uv.push(uvs[n * 2], uvs[n * 2 + 1]);
    const c = shades[n] * tone;
    col.push(c, c, c);
  };
  for (let n = 0; n < total; n++) {
    put(n, false, normal.getX(n), normal.getY(n), normal.getZ(n), 1);
  }
  for (const n of index) faces.push(n);
  if (thick > 0) {
    for (let n = 0; n < total; n++) {
      put(n, true, -normal.getX(n), -normal.getY(n), -normal.getZ(n), 0.45);
    }
    for (let i = 0; i < index.length; i += 3) {
      faces.push(index[i] + total, index[i + 2] + total, index[i + 1] + total);
    }
    // Close the edges between the outer and inner surfaces.
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const wall = (a: number, b: number, sx: number, sy: number, sz: number) => {
      e1.set(
        outer[b * 3] - outer[a * 3],
        outer[b * 3 + 1] - outer[a * 3 + 1],
        outer[b * 3 + 2] - outer[a * 3 + 2],
      );
      e2.set(-normal.getX(a), -normal.getY(a), -normal.getZ(a));
      e1.cross(e2).normalize();
      const outward = e1.x * sx + e1.y * sy + e1.z * sz >= 0;
      if (!outward) e1.negate();
      const quad: [number, boolean][] = outward
        ? [[a, false], [b, false], [b, true], [a, false], [b, true], [a, true]]
        : [[a, false], [b, true], [b, false], [a, false], [a, true], [b, true]];
      for (const [n, inner] of quad) {
        faces.push(pos.length / 3);
        put(n, inner, e1.x, e1.y, e1.z, 1);
      }
    };
    const away = (from: number, to: number): Vec3 => [
      outer[from * 3] - outer[to * 3],
      outer[from * 3 + 1] - outer[to * 3 + 1],
      outer[from * 3 + 2] - outer[to * 3 + 2],
    ];
    for (let i = 0; i < nu; i++) {
      wall(i, i + 1, ...away(i, i + row));
      const top = nv * row + i;
      wall(top, top + 1, ...away(top, top - row));
    }
    if (!full) {
      for (let j = 0; j < nv; j++) {
        const left = j * row;
        wall(left, left + row, ...away(left, left + 1));
        wall(left + nu, left + nu + row, ...away(left + nu, left + nu - 1));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(faces);
  return geo;
}

/** Rolled rim following one end of a loft (v = 0 or 1). */
export function loftRim(o: LoftOptions, v: 0 | 1, radius: number): THREE.BufferGeometry {
  const [a0, a1] = o.arc ?? [-Math.PI, Math.PI];
  const count = Math.max(12, Math.round((o.nu ?? 64) / 2));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < count + (o.arc ? 1 : 0); i++) {
    pts.push(loftPoint(o, a0 + ((a1 - a0) * i) / count, v));
  }
  return sweep(pts, () => radius, {closed: !o.arc, seg: count, sides: 8});
}

// ---------------------------------------------------------------------------
// Sweep and blade
// ---------------------------------------------------------------------------

export function sweep(
  points: THREE.Vector3[] | Vec3[],
  radius: (t: number) => number,
  {closed = false, seg = 40, sides = 12, uv = 4, flat = 1} = {},
): THREE.BufferGeometry {
  const pts = points.map((p) =>
    p instanceof THREE.Vector3 ? p : new THREE.Vector3(...p),
  );
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  const frames = curve.computeFrenetFrames(seg, closed);
  const length = curve.getLength();
  const pos: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const c = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = Math.max(1e-5, radius(t));
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      v.copy(c)
        .addScaledVector(N, Math.cos(a) * r)
        .addScaledVector(B, Math.sin(a) * r * flat);
      pos.push(v.x, v.y, v.z);
      uvs.push(a * r * uv, t * length * uv);
      if (i < seg && j < sides) {
        const p = i * (sides + 1) + j;
        const q = p + sides + 1;
        index.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal');
  for (let i = 0; i <= seg; i++) {
    const p = i * (sides + 1);
    v.fromBufferAttribute(n, p);
    v.x += n.getX(p + sides);
    v.y += n.getY(p + sides);
    v.z += n.getZ(p + sides);
    v.normalize();
    n.setXYZ(p, v.x, v.y, v.z);
    n.setXYZ(p + sides, v.x, v.y, v.z);
  }
  return normalize(geo);
}

/** Double-edged blade rising along +Y with its flat facing +Z. */
export function blade(o: {
  length: number;
  /** Half width at t = 0..1. */
  width: (t: number) => number;
  /** Half thickness at t = 0..1. */
  thickness: (t: number) => number;
  /** Groove depth and half width, as fractions of thickness and width. */
  fuller?: {depth: number; width: number; end: number};
}): THREE.BufferGeometry {
  const seg = 72;
  const f = o.fuller;
  const section = (t: number): [number, number][] => {
    const w = o.width(t);
    const h = o.thickness(t);
    const groove = f ? 1 - smoothstep(f.end - 0.12, f.end, t) : 0;
    const ridge = f ? w * THREE.MathUtils.lerp(0.02, f.width, groove) : w * 0.02;
    const floor = h * (1 - (f?.depth ?? 0) * groove);
    return [
      [w, 0],
      [w * 0.86, h * 0.3],
      [ridge, h],
      [ridge * 0.6, floor],
      [-ridge * 0.6, floor],
      [-ridge, h],
      [-w * 0.86, h * 0.3],
      [-w, 0],
    ];
  };
  const strips: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    for (let k = 0; k < 7; k++) {
      const pos: number[] = [];
      const uv: number[] = [];
      const index: number[] = [];
      for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        const s = section(t);
        for (const e of [0, 1]) {
          const [x, z] = s[k + e];
          pos.push(x * side, t * o.length, z * side);
          uv.push(x * 6, t * o.length * 6);
        }
        if (i < seg) {
          const p = i * 2;
          index.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      strips.push(g);
    }
  }
  return merge(...strips);
}

// ---------------------------------------------------------------------------
// Distance-field sculpting
// ---------------------------------------------------------------------------

export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Distance to a capsule that tapers from ra to rb. */
export function capsule(
  x: number, y: number, z: number,
  a: Vec3, b: Vec3, ra: number, rb: number,
): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const t = Math.min(1, Math.max(0,
    (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
}

/** Meshes the zero surface of `f` (negative inside) using surface nets. */
export function sdfMesh(
  f: (x: number, y: number, z: number) => number,
  min: Vec3,
  max: Vec3,
  step: number,
  uvScale = 4,
  /** Sharper texture projection, at the cost of three times the vertices. */
  crisp = false,
): THREE.BufferGeometry {
  const n = [0, 1, 2].map((k) => Math.ceil((max[k] - min[k]) / step) + 1);
  const [nx, ny, nz] = n;
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  // Blocks far from the surface get one sample instead of one per point.
  const size = 5;
  const reach = ((size - 1) / 2) * Math.sqrt(3) * step * 1.6;
  for (let k0 = 0; k0 < nz; k0 += size) {
    for (let j0 = 0; j0 < ny; j0 += size) {
      for (let i0 = 0; i0 < nx; i0 += size) {
        const mid = (size - 1) / 2;
        const d = f(min[0] + (i0 + mid) * step, min[1] + (j0 + mid) * step, min[2] + (k0 + mid) * step);
        const far = Math.abs(d) > reach + step;
        for (let k = k0; k < Math.min(nz, k0 + size); k++) {
          for (let j = j0; j < Math.min(ny, j0 + size); j++) {
            for (let i = i0; i < Math.min(nx, i0 + size); i++) {
              field[id(i, j, k)] = far ? d : f(min[0] + i * step, min[1] + j * step, min[2] + k * step);
            }
          }
        }
      }
    }
  }
  const verts: number[] = [];
  const cell = new Int32Array(field.length).fill(-1);
  const vals = new Float32Array(8);
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        const at = id(i, j, k);
        for (let c = 0; c < 8; c++) {
          vals[c] = field[at + (c & 1) + ((c >> 1) & 1) * nx + (c >> 2) * nx * ny];
          if (vals[c] < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let sx = 0, sy = 0, sz = 0, hits = 0;
        for (let c = 0; c < 8; c++) {
          for (const bit of [1, 2, 4]) {
            const d = c | bit;
            if (d === c || vals[c] < 0 === vals[d] < 0) continue;
            const t = vals[c] / (vals[c] - vals[d]);
            sx += corner[c][0] + (corner[d][0] - corner[c][0]) * t;
            sy += corner[c][1] + (corner[d][1] - corner[c][1]) * t;
            sz += corner[c][2] + (corner[d][2] - corner[c][2]) * t;
            hits++;
          }
        }
        cell[id(i, j, k)] = verts.length / 3;
        verts.push(
          min[0] + (i + sx / hits) * step,
          min[1] + (j + sy / hits) * step,
          min[2] + (k + sz / hits) * step,
        );
      }
    }
  }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const here = field[id(i, j, k)] < 0;
        if (here !== field[id(i + 1, j, k)] < 0) {
          quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)],
            cell[id(i, j, k)], cell[id(i, j - 1, k)], !here);
        }
        if (here !== field[id(i, j + 1, k)] < 0) {
          quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)],
            cell[id(i, j, k)], cell[id(i, j, k - 1)], !here);
        }
        if (here !== field[id(i, j, k + 1)] < 0) {
          quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)],
            cell[id(i, j, k)], cell[id(i - 1, j, k)], !here);
        }
      }
    }
  }
  // Normals come from the field itself, so the surface shades smoothly.
  const normals = new Float32Array(verts.length);
  const e = step * 0.5;
  const g = new THREE.Vector3();
  for (let i = 0; i < verts.length; i += 3) {
    const [x, y, z] = [verts[i], verts[i + 1], verts[i + 2]];
    g.set(
      f(x + e, y, z) - f(x - e, y, z),
      f(x, y + e, z) - f(x, y - e, z),
      f(x, y, z + e) - f(x, y, z - e),
    ).normalize();
    normals.set([g.x, g.y, g.z], i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(index);
  if (crisp) return boxUV(geo, uvScale);
  const uv = new Float32Array((verts.length / 3) * 2);
  for (let i = 0; i < verts.length / 3; i++) {
    const [x, y, z] = [verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]];
    uv.set([(x + z) * uvScale, (y + z * 0.4) * uvScale], i * 2);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return normalize(geo);
}
