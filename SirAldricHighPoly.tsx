/**
 * Sir Aldric: a gothic plate knight sculpted in code.
 *
 * Joint positions and blade anchors match what Game.tsx animates, so the
 * armor can change freely without affecting combat timing.
 */
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {forged, scanned} from './artMaterials';
import {buildGauntletFist, buildGauntletOpen, FIST_TO_HANGING_ARM} from './hands';
import {getChainmailMaps} from './PbrMaterials';
import {
  blade,
  bump,
  fract,
  loft,
  type LoftOptions,
  loftPoint,
  loftRim,
  merge,
  mirrorX,
  place,
  seededRandom,
  smoothstep,
  sweep,
  type Vec3,
} from './sculpt';

/**
 * Hierarchical articulated joint refs shared across all 6 high-poly duelists
 * for fluid multi-joint wind-up, strike, parry, counterbalance, and plume physics.
 */
export interface KnightJointRefs {
  upperTorso: THREE.Group | null;
  head: THREE.Group | null;
  plume: THREE.Group | null;
  swordElbow: THREE.Group | null;
  swordWrist: THREE.Group | null;
  offShoulder: THREE.Group | null;
  offElbow: THREE.Group | null;
  bladeBase: THREE.Object3D | null;
  bladeTip: THREE.Object3D | null;
}

const PLATE = 0.0035;
/** Sharp raised ridges, `n` per full turn. */
const flutes = (a: number, n: number) => Math.abs(Math.cos((a * n) / 2)) ** 7;
/** Darkens the parts of a plate that sit under its neighbor. */
const tucked = (v: number, from = 0, to = 0.3) => 0.55 + 0.45 * smoothstep(from, to, v);

/** Splits a limb into overlapping bands along its length. */
const lames = (v: number, n: number, depth: number) => depth * fract(v * n);

/** Small domed rivet or roundel facing +Y. */
const dome = (r: number, h: number, n = 14) =>
  loft({rings: [[0, r, r, r], [h * 0.6, r * 0.82, r * 0.82, r * 0.82], [h, 0, 0, 0]], nu: n, nv: 5});

/** Fluted scallop roundel facing +Y, used at elbows, knees and armpits. */
function roundel(r: number, h: number, rays: number) {
  const o: LoftOptions = {
    rings: [[0, r, r, r], [h * 0.45, r * 0.8, r * 0.8, r * 0.8], [h * 0.8, r * 0.42, r * 0.42, r * 0.42], [h, 0, 0, 0]],
    nu: rays * 6,
    nv: 9,
    disp: (a, v) => (flutes(a, rays) * 0.09 - 0.03) * r * (1 - v),
    lift: (a, v) => flutes(a, rays) * h * 0.22 * Math.sin(Math.PI * v),
  };
  return {
    steel: loft(o),
    brass: merge(loftRim(o, 0, 0.0022), place(dome(r * 0.17, h * 0.4), [0, h * 0.96, 0])),
  };
}

type Parts = {steel: THREE.BufferGeometry[]; brass: THREE.BufferGeometry[]};
const parts = (): Parts => ({steel: [], brass: []});

function addPlate(to: Parts, o: LoftOptions, rim: 0 | 1 | null = null, r = 0.0032, brass = true) {
  to.steel.push(loft(o));
  if (rim !== null) (brass ? to.brass : to.steel).push(loftRim(o, rim, r));
}

function buildLeg() {
  const p = parts();
  const mail = [
    loft({rings: [[0.0, 0.043, 0.045, 0.045], [0.4, 0.062, 0.064, 0.06], [0.69, 0.07, 0.076, 0.07]], nv: 30, uv: 7}),
  ];
  // Greave: shin ridge, calf swell and a flared ankle.
  addPlate(p, {
    rings: [
      [-0.02, 0.053, 0.062, 0.054], [0.03, 0.045, 0.051, 0.05], [0.11, 0.053, 0.055, 0.067],
      [0.2, 0.067, 0.063, 0.088], [0.28, 0.069, 0.066, 0.083], [0.345, 0.064, 0.068, 0.066],
    ],
    nu: 56, nv: 24,
    disp: (a, v) => 0.007 * bump(a, 0.16) * Math.sin(Math.PI * Math.min(1, v + 0.12)),
    shade: (_a, v) => 0.7 + 0.3 * smoothstep(0, 0.12, v) - 0.35 * smoothstep(0.9, 1, v),
  }, 0, 0.0034);
  // Seam and hinges where the greave closes around the calf.
  for (const y of [0.09, 0.24]) {
    p.brass.push(place(dome(0.006, 0.004), [0.063, y, -0.012], [0, 0, -Math.PI / 2]));
  }
  // Knee: center cop with two articulating lames either side.
  const knee = (y0: number, y1: number, x: number, z: number, ridge: number): LoftOptions => ({
    rings: [[y0, x * 0.93, z * 0.9, z * 0.75], [(y0 + y1) / 2, x, z, z * 0.8], [y1, x * 0.93, z * 0.9, z * 0.75]],
    arc: [-1.95, 1.95],
    nu: 36, nv: 8, thick: PLATE,
    disp: (a, v) => ridge * bump(a, 0.22) * Math.sin(Math.PI * v),
    shade: (_a, v) => 0.62 + 0.38 * Math.sin(Math.PI * v),
  });
  addPlate(p, knee(0.315, 0.365, 0.073, 0.081, 0.004));
  addPlate(p, knee(0.345, 0.452, 0.081, 0.101, 0.02));
  addPlate(p, knee(0.432, 0.482, 0.08, 0.088, 0.005));
  const wing = roundel(0.058, 0.017, 12);
  p.steel.push(place(wing.steel, [0.079, 0.398, 0.004], [0, 0, -Math.PI / 2]));
  p.brass.push(place(wing.brass, [0.079, 0.398, 0.004], [0, 0, -Math.PI / 2]));
  // Cuisse with a raised central ridge. It ends under the skirt, clear of the hip plates.
  addPlate(p, {
    rings: [
      [0.462, 0.078, 0.085, 0.074], [0.53, 0.089, 0.098, 0.084], [0.585, 0.092, 0.1, 0.087], [0.64, 0.08, 0.092, 0.078],
    ],
    nu: 78, nv: 14,
    disp: (a, v) => 0.006 * bump(a, 0.2) + 0.0022 * flutes(a, 26) * (1 - v) * bump(a, 1.1),
    shade: (_a, v) => 0.95 - 0.5 * smoothstep(0.5, 1, v),
  }, 0, 0.003);

  // Sabaton: pointed foot armor, built heel to toe and laid flat.
  const foot = parts();
  const shoe: LoftOptions = {
    rings: [
      [-0.205, 0, 0.0, 0.0], [-0.2, 0.012, 0.004, 0.022], [-0.19, 0.024, 0.01, 0.028], [-0.16, 0.041, 0.019, 0.03],
      [-0.1, 0.05, 0.033, 0.03], [-0.04, 0.05, 0.05, 0.03], [0.02, 0.048, 0.067, 0.03],
      [0.065, 0.042, 0.066, 0.03], [0.09, 0.026, 0.05, 0.028], [0.098, 0.0, 0.03, 0.02],
    ],
    nu: 40, nv: 84, pow: 2.3,
    disp: (a, v) => (Math.abs(a) < 1.9 && v < 0.66 ? 0.0036 * (1 - fract(v * 12)) * (1 - smoothstep(1.4, 1.9, Math.abs(a))) : 0) + 0.004 * bump(a, 0.2) * (v < 0.7 ? 1 : 0),
    shade: (a, v) => (v < 0.66 ? 0.7 + 0.3 * (1 - fract(v * 12)) : 1) * (Math.abs(a) > 2 ? 0.4 : 1),
  };
  foot.steel.push(place(loft(shoe), [0, 0.031, 0], [-Math.PI / 2, 0, 0]));
  return {
    steel: merge(...p.steel), brass: merge(...p.brass), mail: merge(...mail), foot: merge(...foot.steel),
  };
}

function buildHips() {
  const p = parts();
  const count = 4;
  for (let i = 0; i < count; i++) {
    const y = 0.045 - i * 0.043;
    const w = 0.176 + i * 0.021;
    addPlate(p, {
      rings: [[y - 0.058, w + 0.024, (w + 0.024) * 0.79, (w + 0.024) * 0.77], [y - 0.026, w + 0.015, (w + 0.015) * 0.77, (w + 0.015) * 0.75], [y, w, w * 0.75, w * 0.74]],
      nu: 72, nv: 5, thick: i === count - 1 ? PLATE : 0,
      disp: (a, v) => 0.004 * bump(a, 0.12) * (1 - v),
      lift: (a, v) => (0.012 * bump(a, 0.28) - 0.004) * (1 - v),
      shade: (_a, v) => tucked(1 - v, 0, 0.45),
    }, 0, i === count - 1 ? 0.0042 : 0.0024, i === count - 1);
  }
  // Crimson pleated skirt under the plates.
  const skirtRing = (y: number, x: number): number[] => [y, x, x * 0.8, x * 0.78];
  const pleat = (a: number, v: number) => (1 - v) * (0.011 * Math.sin(a * 21) + 0.005 * Math.sin(a * 9 + 1.3));
  const cloth = loft({
    rings: [skirtRing(-0.35, 0.292), skirtRing(-0.24, 0.268), skirtRing(-0.14, 0.251), skirtRing(-0.05, 0.208)],
    nu: 168, nv: 14,
    disp: pleat,
    lift: (a, v) => (1 - v) * 0.008 * Math.sin(a * 21 + 0.8),
    shade: (a, v) => (0.72 + 0.28 * Math.sin(a * 21)) * (0.55 + 0.45 * smoothstep(1, 0.4, v)),
  });
  const clothTrim = loftRim({rings: [skirtRing(-0.342, 0.2935), skirtRing(0, 0.19)], disp: pleat, lift: (a) => 0.008 * Math.sin(a * 21 + 0.8), nu: 336}, 0, 0.0042);
  p.brass.push(clothTrim);
  // Pointed tassets hanging over the skirt.
  const tasset: LoftOptions = {
    rings: [[-0.315, 0.302, 0.246, 0.246], [-0.22, 0.286, 0.232, 0.232], [-0.115, 0.258, 0.206, 0.206]],
    arc: [0.2, 1.12], nu: 40, nv: 16,
    disp: (a, v) => 0.0085 * bump(a - 0.66, 0.24) + 0.0036 * flutes(a - 0.66, 38) * (1 - v * 0.8),
    lift: (a, v) => (1 - v) * (0.12 * Math.abs(a - 0.66) - 0.03),
    shade: (_a, v) => tucked(1 - v, 0, 0.22),
  };
  const plate = loft({...tasset, thick: PLATE});
  const rim = loftRim(tasset, 0, 0.0034);
  p.steel.push(plate, mirrorX(plate));
  p.brass.push(rim, mirrorX(rim));
  for (const a of [0.42, 0.9]) {
    const at = loftPoint(tasset, a, 0.88);
    for (const side of [1, -1]) {
      p.brass.push(place(dome(0.0078, 0.006), [at.x * side, at.y, at.z], [Math.PI / 2, 0, -a * side]));
    }
  }
  const mail = loft({
    rings: [[-0.2, 0.236, 0.185, 0.18], [-0.05, 0.196, 0.148, 0.144], [0.1, 0.15, 0.108, 0.104]], nu: 48, nv: 6, uv: 7,
    shade: () => 0.6,
  });
  return {steel: merge(...p.steel), brass: merge(...p.brass), cloth, mail};
}

const CUIRASS: number[][] = [
  [0.04, 0.17, 0.124, 0.118], [0.12, 0.158, 0.118, 0.11], [0.2, 0.163, 0.132, 0.112], [0.31, 0.197, 0.172, 0.134],
  [0.42, 0.227, 0.196, 0.152], [0.52, 0.228, 0.178, 0.154], [0.6, 0.188, 0.138, 0.134], [0.665, 0.122, 0.108, 0.108],
];

function buildTorso() {
  const p = parts();
  const keel = (a: number, v: number) => 0.013 * bump(a, 0.13) * Math.sin(Math.PI * Math.min(1, v * 1.05));
  addPlate(p, {
    rings: CUIRASS, nu: 154, nv: 40,
    disp: (a, v) => keel(a, v) + (Math.abs(a) < 1.4
      ? 0.0042 * flutes(a * (1.15 - 0.25 * v), 22) * smoothstep(0.42, 0.56, v) * (1 - smoothstep(0.76, 0.88, v)) * (1 - smoothstep(1, 1.35, Math.abs(a)))
      : 0.0035 * flutes(a, 16) * smoothstep(0.15, 0.3, v) * (1 - smoothstep(0.7, 0.85, v))),
    shade: (a, v) => (0.72 + 0.28 * smoothstep(0, 0.2, v)) * (1 - 0.45 * smoothstep(0.86, 1, v)) * (1 - 0.35 * bump(Math.abs(a) - Math.PI / 2, 0.3) * smoothstep(0.5, 0.8, v)),
  });
  // Plackart: a second, pointed plate over the belly with fanned flutes.
  const plackart: LoftOptions = {
    rings: CUIRASS.slice(0, 5).map(([y, x, f, b]) => [y * 0.88 + 0.004, x + 0.0065, f + 0.0085, b + 0.006]),
    arc: [-1.5, 1.5], nu: 130, nv: 28,
    disp: (a, v) => keel(a, v * 0.7) + 0.0052 * flutes(a * (1.7 - 0.8 * v), 26) * smoothstep(0.12, 0.35, v) * (1 - smoothstep(0.86, 0.97, v)),
    lift: (a, v) => v * v * (0.085 * bump(a, 0.32) - 0.062 * Math.abs(a) + 0.012 * Math.abs(Math.sin(a * 5))),
    shade: (_a, v) => 0.75 + 0.25 * smoothstep(0, 0.2, v),
  };
  addPlate(p, plackart, 1, 0.0038);
  // Turned neck and arm edges, and rivets.
  p.steel.push(sweep([[-0.13, 0.605, 0.098], [-0.07, 0.572, 0.153], [0, 0.56, 0.176], [0.07, 0.572, 0.153], [0.13, 0.605, 0.098]], (t) => 0.0075 * Math.sin(Math.PI * (0.12 + 0.76 * t)), {seg: 40}));
  for (const a of [-1.2, -0.8, -0.4, 0.4, 0.8, 1.2]) {
    const at = loftPoint(plackart, a, 0.93);
    p.brass.push(place(dome(0.0052, 0.004), [at.x, at.y, at.z], [Math.PI / 2, 0, -a]));
  }
  // Gorget: three stacked collar lames.
  for (let i = 0; i < 3; i++) {
    const y = 0.6 + i * 0.042;
    const w = 0.185 - i * 0.035;
    addPlate(p, {
      rings: [[y, w, w * 0.86, w * 0.8], [y + 0.035, w * 0.82, w * 0.75, w * 0.7], [y + 0.066, w * 0.73, w * 0.7, w * 0.65]],
      nu: 56, nv: 6,
      disp: (a, v) => 0.006 * bump(a, 0.14) * (1 - v * 0.6),
      lift: (a, v) => -0.02 * bump(a, 0.4) * (1 - v),
      shade: (_a, v) => tucked(1 - v, 0, 0.5),
    }, i === 2 ? 1 : 0, 0.0028, i === 0);
  }
  const mail = merge(
    ...[1, -1].map((side) => place(new THREE.SphereGeometry(0.1, 28, 20), [side * 0.265, 0.53, 0], [0, 0, side * 0.3], [1, 1.12, 1])),
    loft({rings: [[0.6, 0.12, 0.1, 0.1], [0.78, 0.09, 0.09, 0.09]], nu: 40, nv: 8, uv: 7}),
  );
  // Sword belt with a buckle.
  const beltRings = [[0.026, 0.199, 0.153, 0.146], [0.066, 0.19, 0.147, 0.14]];
  const belt = loft({rings: beltRings, nu: 90, nv: 4, thick: 0.004, uv: 6});
  const buckle = sweep([[-0.027, 0.074, 0.159], [0.027, 0.074, 0.159], [0.027, 0.018, 0.162], [-0.027, 0.018, 0.162]], () => 0.0042, {closed: true, seg: 40, sides: 8});
  p.brass.push(buckle, sweep([[-0.024, 0.046, 0.161], [0.03, 0.046, 0.165]], () => 0.0028, {seg: 4, sides: 8}));
  return {steel: merge(...p.steel), brass: merge(...p.brass), mail, belt};
}

function buildPauldron() {
  const p = parts();
  // Built for the +X shoulder; the other side is mirrored.
  for (let i = 3; i >= 1; i--) {
    const y = 0.012 - i * 0.042;
    addPlate(p, {
      rings: [[y - 0.052, 0.118 - i * 0.012, 0.134 - i * 0.013, 0.128 - i * 0.013], [y - 0.01, 0.132 - i * 0.009, 0.15 - i * 0.01, 0.143 - i * 0.01], [y + 0.03, 0.128 - i * 0.008, 0.146 - i * 0.01, 0.139 - i * 0.01]],
      arc: [Math.PI / 2 - 1.75, Math.PI / 2 + 1.75], nu: 40, nv: 6, thick: PLATE,
      disp: (a) => 0.006 * bump(a - Math.PI / 2, 0.18),
      lift: (a, v) => -0.02 * bump(a - Math.PI / 2, 0.35) * (1 - v),
      shade: (_a, v) => tucked(1 - v, 0, 0.5),
    }, 0, 0.0024, i === 3);
  }
  const cap: LoftOptions = {
    rings: [
      [-0.05, 0.132, 0.158, 0.15], [-0.01, 0.142, 0.17, 0.16], [0.045, 0.126, 0.152, 0.142],
      [0.085, 0.088, 0.108, 0.1], [0.106, 0.04, 0.05, 0.046], [0.112, 0, 0, 0],
    ],
    nu: 132, nv: 24,
    disp: (a, v) => (0.0075 * bump(a - Math.PI / 2, 0.16) + 0.0048 * flutes(a, 24) * smoothstep(0.05, 0.25, v)) * (1 - smoothstep(0.62, 0.95, v)),
    lift: (a, v) => (1 - v) ** 3 * (0.012 * Math.cos(a * 6) - 0.012 * Math.sin(a)),
    shade: (_a, v) => 0.8 + 0.2 * smoothstep(0, 0.15, v),
  };
  addPlate(p, cap, 0, 0.0052);
  // Upright haute-piece that guards the neck.
  const guard: LoftOptions = {
    rings: [[0.045, 0.102, 0.125, 0.12], [0.085, 0.104, 0.124, 0.118], [0.135, 0.115, 0.13, 0.12]],
    arc: [-Math.PI / 2 - 0.85, -Math.PI / 2 + 0.95], nu: 28, nv: 6, thick: PLATE,
    lift: (a, v) => -v * 0.06 * (a + Math.PI / 2) ** 2,
  };
  addPlate(p, guard, 1, 0.0036);
  // Roundel guarding the armpit.
  const disc = roundel(0.052, 0.016, 14);
  p.steel.push(place(disc.steel, [-0.075, -0.075, 0.158], [Math.PI / 2 - 0.12, 0, 0.12]));
  p.brass.push(place(disc.brass, [-0.075, -0.075, 0.158], [Math.PI / 2 - 0.12, 0, 0.12]));
  return {steel: merge(...p.steel), brass: merge(...p.brass)};
}

function buildHelmet() {
  const p = parts();
  const skull: LoftOptions = {
    rings: [
      [-0.125, 0.098, 0.098, 0.128], [-0.085, 0.098, 0.1, 0.12], [-0.03, 0.11, 0.112, 0.135], [0.04, 0.121, 0.124, 0.15],
      [0.1, 0.119, 0.126, 0.15], [0.15, 0.1, 0.108, 0.13], [0.19, 0.066, 0.074, 0.09], [0.212, 0.03, 0.034, 0.042], [0.218, 0, 0, 0],
    ],
    nu: 110, nv: 44,
    disp: (a, v) => 0.017 * (bump(a, 0.075) + bump(Math.PI - Math.abs(a), 0.075)) * smoothstep(0.45, 0.7, v) * (1 - smoothstep(0.93, 1, v))
      + 0.0032 * flutes(a, 22) * smoothstep(0.42, 0.5, v) * (1 - smoothstep(0.72, 0.86, v)) * smoothstep(1.7, 2.1, Math.abs(a)),
    lift: (a, v) => -0.022 * (1 - v) ** 4 * Math.abs(Math.cos(a)),
    shade: (_a, v) => 0.65 + 0.35 * smoothstep(0, 0.25, v),
  };
  addPlate(p, skull, 0, 0.0044);
  // Pointed visor in two halves with an eye slit between them.
  const breath = (a: number) => 0.0045 * flutes(a, 20) * smoothstep(0.35, 0.6, Math.abs(a));
  const lower: LoftOptions = {
    rings: [[-0.108, 0.103, 0.118, 0.1], [-0.07, 0.112, 0.157, 0.1], [-0.025, 0.121, 0.208, 0.1], [0.008, 0.126, 0.197, 0.1], [0.032, 0.128, 0.172, 0.1]],
    arc: [-1.62, 1.62], nu: 84, nv: 24, pow: 1.62, thick: PLATE,
    disp: (a, v) => breath(a) * Math.sin(Math.PI * v) * 0.9,
    shade: (_a, v) => 0.68 + 0.32 * smoothstep(0, 0.3, v),
  };
  addPlate(p, lower, 1, 0.0034);
  const upper: LoftOptions = {
    rings: [[0.048, 0.129, 0.172, 0.1], [0.075, 0.128, 0.158, 0.1], [0.112, 0.124, 0.136, 0.1]],
    arc: [-1.62, 1.62], nu: 56, nv: 6, pow: 1.75, thick: PLATE,
    lift: (a, v) => v * 0.026 * bump(a, 0.3),
  };
  addPlate(p, upper, 0, 0.0034);
  p.brass.push(loftRim(upper, 1, 0.0028));
  const dark: THREE.BufferGeometry[] = [
    loft({rings: [[0.01, 0.121, 0.155, 0.1], [0.075, 0.121, 0.15, 0.1]], arc: [-1.6, 1.6], nu: 50, nv: 2, pow: 1.7}),
  ];
  for (const side of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const a = side * (0.42 + i * 0.11);
      const at = loftPoint(lower, a, 0.42);
      dark.push(place(new THREE.SphereGeometry(1, 8, 8), [at.x, at.y, at.z], [0, a, 0], [0.0026, 0.0145, 0.0022]));
    }
    const pivot = roundel(0.023, 0.012, 8);
    p.steel.push(place(pivot.steel, [side * 0.131, 0.042, -0.012], [0, 0, (-side * Math.PI) / 2]));
    p.brass.push(place(pivot.brass, [side * 0.131, 0.042, -0.012], [0, 0, (-side * Math.PI) / 2]));
  }
  p.brass.push(loft({rings: [[0.2, 0.021, 0.021, 0.021], [0.222, 0.013, 0.013, 0.013], [0.245, 0.018, 0.018, 0.018], [0.25, 0.01, 0.01, 0.01]], nu: 20, nv: 14}));
  return {steel: merge(...p.steel), brass: merge(...p.brass), dark: merge(...dark)};
}

/** Ostrich plume: seven feathers made of curling barbs. */
export function buildPlume(color: Vec3 = [0.5, 0.018, 0.02], seed = 31) {
  const rng = seededRandom(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color();
  const p = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const across = new THREE.Vector3();
  const droop = new THREE.Vector3(0, -1, -0.35);
  for (let f = 0; f < 7; f++) {
    const spread = (f - 3) / 3;
    const long = 1 - Math.abs(spread) * 0.22 + rng() * 0.08;
    const spine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spread * 0.018, 0.085 * long, -0.02),
      new THREE.Vector3(spread * 0.05, 0.132 * long, -0.11 * long),
      new THREE.Vector3(spread * 0.082, 0.075 * long, -0.215 * long),
      new THREE.Vector3(spread * 0.1, -0.05 * long, -0.275 * long),
      new THREE.Vector3(spread * 0.09, -0.16 * long, -0.262 * long),
    ]);
    const barbs = 150;
    for (let i = 0; i < barbs; i++) {
      const t = 0.06 + (0.94 * i) / barbs;
      spine.getPointAt(t, p);
      spine.getTangentAt(t, tangent);
      const width = 0.056 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)) ** 0.6;
      for (const side of [1, -1]) {
        across.set(side, 0.35 - rng() * 0.5, (rng() - 0.5) * 0.7).addScaledVector(tangent, 0.75).normalize();
        const len = width * (0.75 + rng() * 0.5);
        const tone = 0.55 + rng() * 0.5;
        let last = p.clone();
        for (let s = 1; s <= 3; s++) {
          const u = s / 3;
          const next = p.clone().addScaledVector(across, len * u).addScaledVector(droop, len * u * u * 0.75);
          const wide = 0.0042 * (1 - u * 0.75);
          const wide0 = 0.0042 * (1 - (u - 1 / 3) * 0.75);
          for (const [q, w] of [[last, wide0], [next, wide], [last, -wide0], [last, -wide0], [next, wide], [next, -wide]] as [THREE.Vector3, number][]) {
            pos.push(q.x + tangent.x * w, q.y + tangent.y * w, q.z + tangent.z * w);
          }
          for (const g of [u - 1 / 3, u, u - 1 / 3, u - 1 / 3, u, u]) {
            base.setRGB(...color).multiplyScalar(tone * (0.45 + 0.9 * g));
            col.push(base.r, base.g, base.b);
          }
          last = next;
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildArm() {
  const upper = parts();
  addPlate(upper, {
    rings: [[-0.225, 0.05, 0.054, 0.05], [-0.16, 0.058, 0.064, 0.06], [-0.09, 0.06, 0.065, 0.063], [-0.02, 0.054, 0.058, 0.056]],
    nu: 40, nv: 32,
    disp: (a, v) => 0.0042 * bump(a - Math.PI / 2, 0.22) + lames(1 - v, 4, 0.0036),
    shade: (_a, v) => 0.68 + 0.32 * fract((1 - v) * 4),
  }, 0, 0.0028);
  const lower = parts();
  // Elbow: pointed cop at the back with a fluted fan on the outside.
  const cop: LoftOptions = {
    rings: [[0, 0.063, 0.067, 0.067], [0.024, 0.061, 0.065, 0.065], [0.05, 0.043, 0.046, 0.046], [0.074, 0, 0, 0]],
    nu: 40, nv: 12,
    disp: (a, v) => 0.005 * (bump(a, 0.18) + bump(Math.PI - Math.abs(a), 0.18)) * (1 - v),
  };
  lower.steel.push(place(loft({...cop, thick: PLATE}), [0, 0, 0.006], [-Math.PI / 2, 0, 0]));
  lower.brass.push(place(loftRim(cop, 0, 0.003), [0, 0, 0.006], [-Math.PI / 2, 0, 0]));
  const fan = roundel(0.05, 0.015, 12);
  lower.steel.push(place(fan.steel, [0.061, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 1.15]));
  lower.brass.push(place(fan.brass, [0.061, 0, 0], [0, 0, -Math.PI / 2], [1, 1, 1.15]));
  addPlate(lower, {
    rings: [[-0.185, 0.034, 0.036, 0.036], [-0.12, 0.044, 0.046, 0.046], [-0.06, 0.054, 0.055, 0.056], [-0.028, 0.052, 0.053, 0.054]],
    nu: 40, nv: 12,
    disp: (a) => 0.004 * bump(a - Math.PI / 2, 0.24),
    shade: (_a, v) => 0.95 - 0.4 * smoothstep(0.75, 1, v),
  }, 1, 0.0026);
  // Flared gauntlet cuff, pointed toward the elbow.
  const cuff: LoftOptions = {
    rings: [[-0.212, 0.034, 0.036, 0.036], [-0.18, 0.039, 0.041, 0.041], [-0.13, 0.055, 0.058, 0.058], [-0.092, 0.064, 0.067, 0.067]],
    nu: 70, nv: 12, thick: PLATE,
    disp: (a, v) => 0.003 * flutes(a, 14) * smoothstep(0.2, 0.5, v),
    lift: (a, v) => v * 0.03 * bump(a - Math.PI / 2, 0.7),
    shade: (_a, v) => 0.8 + 0.2 * v,
  };
  addPlate(lower, cuff, 1, 0.0034);
  const mail = merge(
    loft({rings: [[-0.09, 0.044, 0.046, 0.046], [0, 0.052, 0.056, 0.054], [0.075, 0.046, 0.05, 0.048]], nu: 36, nv: 12, uv: 7}),
  );
  return {
    upperSteel: merge(...upper.steel), upperBrass: merge(...upper.brass),
    lowerSteel: merge(...lower.steel), lowerBrass: merge(...lower.brass), mail,
  };
}

function buildBroadsword() {
  const steel = blade({
    length: 1.15,
    width: (t) => 0.029 * (1 - 0.28 * t) * Math.sqrt(1 - smoothstep(0.86, 1, t) * 0.999),
    thickness: (t) => 0.0052 * (1 - 0.45 * t) * (1 - smoothstep(0.9, 1, t) * 0.9),
    fuller: {depth: 0.55, width: 0.36, end: 0.68},
  });
  const brass = merge(
    sweep([[-0.152, 0.036, 0], [-0.1, 0.016, 0], [0, 0.004, 0], [0.1, 0.016, 0], [0.152, 0.036, 0]], (t) => 0.0088 + 0.0035 * Math.abs(t - 0.5) * 2, {seg: 48, sides: 14, flat: 0.8}),
    place(new THREE.SphereGeometry(0.0165, 20, 16), [-0.156, 0.038, 0]),
    place(new THREE.SphereGeometry(0.0165, 20, 16), [0.156, 0.038, 0]),
    loft({rings: [[-0.014, 0.021, 0.017, 0.017], [0.004, 0.034, 0.02, 0.02], [0.026, 0.022, 0.011, 0.011], [0.034, 0.004, 0.006, 0.006]], nu: 40, nv: 18}),
    // Faceted pommel.
    loft({rings: [[-0.232, 0, 0, 0], [-0.227, 0.016, 0.016, 0.016], [-0.205, 0.031, 0.026, 0.026], [-0.182, 0.026, 0.022, 0.022], [-0.166, 0.014, 0.013, 0.013]], nu: 64, nv: 26, disp: (a, v) => 0.0024 * flutes(a, 8) * Math.sin(Math.PI * v)}),
  );
  const grip = loft({
    rings: [[-0.17, 0.0125, 0.0125, 0.0125], [-0.08, 0.018, 0.0165, 0.0165], [-0.01, 0.0145, 0.014, 0.014]], nu: 20, nv: 90, uv: 9,
    disp: (a, v) => 0.0013 * Math.sin(a + v * 95),
    shade: (a, v) => 0.75 + 0.25 * Math.sin(a + v * 95),
  });
  return {steel, brass, grip};
}

let cached: ReturnType<typeof buildAll> | null = null;

function buildAll() {
  const pauldron = buildPauldron();
  const arm = buildArm();
  const fist = buildGauntletFist();
  for (const g of [fist.glove, fist.plates]) g.applyMatrix4(FIST_TO_HANGING_ARM);
  return {
    leg: buildLeg(),
    hips: buildHips(),
    torso: buildTorso(),
    pauldron,
    pauldronR: {steel: mirrorX(pauldron.steel), brass: mirrorX(pauldron.brass)},
    helmet: buildHelmet(),
    plume: buildPlume(),
    arm,
    armR: {
      upperSteel: mirrorX(arm.upperSteel), upperBrass: mirrorX(arm.upperBrass),
      lowerSteel: mirrorX(arm.lowerSteel), lowerBrass: mirrorX(arm.lowerBrass), mail: arm.mail,
    },
    fist,
    open: buildGauntletOpen(),
    sword: buildBroadsword(),
  };
}

export function getAldricGeometry() {
  cached ??= buildAll();
  return cached;
}

function useKnightMaterials() {
  return useMemo(() => {
    const mail = getChainmailMaps();
    return {
      steel: forged('#aeb3ba', 0.25),
      bladeSteel: forged('#dde3ea', 0.17),
      brass: forged('#c8963e', 0.27),
      mail: new THREE.MeshStandardMaterial({
        color: '#8d949c', map: mail.map, bumpMap: mail.bumpMap, bumpScale: 1.6,
        roughness: 0.5, metalness: 0.85, vertexColors: true,
      }),
      cloth: new THREE.MeshPhysicalMaterial({
        color: '#8e1420', roughness: 0.88, sheen: 0.9, sheenRoughness: 0.5,
        sheenColor: new THREE.Color('#e0606a'), vertexColors: true, side: THREE.DoubleSide,
      }),
      leather: scanned('leather', {color: '#c79a72', roughness: 1}),
      glove: scanned('leather', {color: '#5c4a3c', roughness: 0.95}),
      plume: new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide}),
      dark: new THREE.MeshStandardMaterial({color: '#050506', roughness: 1}),
    };
  }, []);
}

/** One sculpted mesh that casts and receives shadows. */
function Part({geo, mat, ...props}: {geo: THREE.BufferGeometry; mat: THREE.Material; [key: string]: any}) {
  return <mesh geometry={geo} material={mat} castShadow receiveShadow {...props} />;
}

export function SirAldricHighPolyRig({
  swordArmRef,
  jointsRef,
}: {
  swordArmRef: React.MutableRefObject<THREE.Group | null>;
  jointsRef?: React.MutableRefObject<KnightJointRefs>;
}) {
  const g = useMemo(getAldricGeometry, []);
  const m = useKnightMaterials();
  const joint = (name: keyof KnightJointRefs) => (el: any) => {
    if (jointsRef) jointsRef.current[name] = el;
  };

  const upperArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.upperSteel} mat={m.steel} />
      <Part geo={arm.upperBrass} mat={m.brass} />
    </>
  );
  const lowerArm = (arm: typeof g.arm) => (
    <>
      <Part geo={arm.mail} mat={m.mail} />
      <Part geo={arm.lowerSteel} mat={m.steel} />
      <Part geo={arm.lowerBrass} mat={m.brass} />
    </>
  );

  return (
    <group>
      {/* Legs, planted at y = 0 */}
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.146, 0, side < 0 ? 0.014 : -0.014]}
          rotation={[0, side * 0.16, 0]}>
          <Part geo={g.leg.foot} mat={m.steel} />
          <group position={[0, 0.092, 0]} rotation={[side < 0 ? 0.015 : -0.015, 0, side * -0.015]} scale={[side, 1, 1]}>
            <Part geo={g.leg.mail} mat={m.mail} />
            <Part geo={g.leg.steel} mat={m.steel} />
            <Part geo={g.leg.brass} mat={m.brass} />
          </group>
        </group>
      ))}

      {/* Hips stay with the legs so torso twist never shears the skirt */}
      <group position={[0, 0.9, 0]}>
        <Part geo={g.hips.mail} mat={m.mail} />
        <Part geo={g.hips.cloth} mat={m.cloth} />
        <Part geo={g.hips.steel} mat={m.steel} />
        <Part geo={g.hips.brass} mat={m.brass} />
      </group>

      {/* Upper body pivots at the waist */}
      <group position={[0, 0.9, 0]} ref={joint('upperTorso')}>
        <Part geo={g.torso.steel} mat={m.steel} />
        <Part geo={g.torso.brass} mat={m.brass} />
        <Part geo={g.torso.mail} mat={m.mail} />
        <Part geo={g.torso.belt} mat={m.leather} />
        {[-1, 1].map((side) => {
          const p = side > 0 ? g.pauldron : g.pauldronR;
          return (
            <group key={side} position={[side * 0.283, 0.56, 0]} rotation={[0, 0, side * -0.24]}>
              <Part geo={p.steel} mat={m.steel} />
              <Part geo={p.brass} mat={m.brass} />
            </group>
          );
        })}

        <group position={[0, 0.82, 0]} ref={joint('head')}>
          <Part geo={g.helmet.steel} mat={m.steel} />
          <Part geo={g.helmet.brass} mat={m.brass} />
          <mesh geometry={g.helmet.dark} material={m.dark} />
          <group position={[0, 0.235, 0]} ref={joint('plume')}>
            <Part geo={g.plume} mat={m.plume} />
          </group>
        </group>

        {/* Off-hand balance arm */}
        <group position={[0.315, 0.53, 0]} ref={joint('offShoulder')}>
          {upperArm(g.arm)}
          <group position={[0, -0.27, 0]} ref={joint('offElbow')}>
            {lowerArm(g.arm)}
            <group position={[0, -0.215, 0]}>
              <Part geo={g.open.glove} mat={m.glove} />
              <Part geo={g.open.plates} mat={m.steel} />
            </group>
          </group>
        </group>

        {/* Sword arm */}
        <group ref={swordArmRef} position={[-0.315, 0.53, 0.04]}>
          {upperArm(g.armR)}
          <group position={[0, -0.27, 0]} ref={joint('swordElbow')}>
            {lowerArm(g.armR)}
            <group position={[0, -0.285, 0.01]} ref={joint('swordWrist')}>
              <group position={[0, 0.015, 0.012]}>
                <Part geo={g.fist.glove} mat={m.glove} />
                <Part geo={g.fist.plates} mat={m.steel} />
              </group>
              <group position={[0, 0.015, 0.042]} rotation={[Math.PI / 2, 0, 0]}>
                <group position={[0, 0.03, 0]}>
                  <Part geo={g.sword.brass} mat={m.brass} />
                  <Part geo={g.sword.grip} mat={m.leather} />
                </group>
                <Part geo={g.sword.steel} mat={m.bladeSteel} position={[0, 0.06, 0]} />
                {/* Blade trail anchors */}
                <object3D position={[0, 0.14, 0]} ref={joint('bladeBase')} />
                <object3D position={[0, 1.21, 0]} ref={joint('bladeTip')} />
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
