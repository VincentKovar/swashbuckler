// tslint:disable
/* eslint-disable */
import * as THREE from 'three';
import type {LightingMode} from './types';

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let cachedSteelMaps: PbrTextureSet | null = null;
let cachedGoldMaps: PbrTextureSet | null = null;
let cachedSilverEtchedMaps: PbrTextureSet | null = null;
let cachedLeatherMaps: PbrTextureSet | null = null;
let cachedChainmailMaps: PbrTextureSet | null = null;
let cachedEtchedTrimMaps: PbrTextureSet | null = null;
let cachedFabricMaps: PbrTextureSet | null = null;
let cachedFurMaps: PbrTextureSet | null = null;
let cachedCarbonExoMaps: PbrTextureSet | null = null;
let cachedCourtyardFloorMaps: PbrTextureSet | null = null;
let cachedCourtyardSandMaps: PbrTextureSet | null = null;
let cachedCourtyardWallMaps: PbrTextureSet | null = null;
let cachedWetAlleyCobbleMaps: PbrTextureSet | null = null;
let cachedHalfTimberMaps: PbrTextureSet | null = null;
let cachedShipDeckMaps: PbrTextureSet | null = null;
let cachedSailCanvasMaps: PbrTextureSet | null = null;
let cachedOceanMaps: PbrTextureSet | null = null;
let cachedLibraryParquetMaps: PbrTextureSet | null = null;
let cachedLibraryCarpetTex: THREE.CanvasTexture | null = null;
let cachedStainedGlassTex: THREE.CanvasTexture | null = null;
let cachedBookSpineTex: THREE.CanvasTexture | null = null;
let cachedCelestialOrbTex: THREE.CanvasTexture | null = null;
let cachedGlacialIceMaps: PbrTextureSet | null = null;
let cachedVolcanicBasaltMaps: PbrTextureSet | null = null;
let cachedTitaniumDeckMaps: PbrTextureSet | null = null;
let cachedPlanetTex: THREE.CanvasTexture | null = null;
let cachedNebulaTex: THREE.CanvasTexture | null = null;

/**
 * Generates procedural hammered-steel PBR textures:
 * - map: forged steel sheen with subtle tonal mottling & micro-scratches
 * - bumpMap: layered anvil hammer dimples + fine blade/combat wear scratches
 * - roughnessMap: mirror-bright ridges with matte worn recesses for rich specular breakup
 */
export function getHammeredSteelMaps(): PbrTextureSet {
  if (cachedSteelMaps) return cachedSteelMaps;

  const size = 512;
  const rng = mulberry32(1337);

  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base polished steel tone
  aCtx.fillStyle = '#c8d1dc';
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Base low roughness (bright specular steel ~0.22)
  rCtx.fillStyle = '#3c3c3c';
  rCtx.fillRect(0, 0, size, size);

  // 1. Subtle hammered peen dimples (tiled smoothly across edges)
  for (let i = 0; i < 420; i++) {
    const cx = rng() * size;
    const cy = rng() * size;
    const rad = 10 + rng() * 24;
    const depth = 0.08 + rng() * 0.14;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + rad < 0 || x - rad > size || y + rad < 0 || y - rad > size) {
          continue;
        }

        // Bump dimple: darker concave center, lighter hammered rim
        const bGrad = bCtx.createRadialGradient(x, y, 0, x, y, rad);
        bGrad.addColorStop(0, `rgba(40, 40, 40, ${depth * 1.4})`);
        bGrad.addColorStop(0.7, `rgba(128, 128, 128, 0)`);
        bGrad.addColorStop(0.92, `rgba(215, 215, 215, ${depth * 0.9})`);
        bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
        bCtx.fillStyle = bGrad;
        bCtx.beginPath();
        bCtx.arc(x, y, rad, 0, Math.PI * 2);
        bCtx.fill();

        // Albedo subtle forge shading
        const aGrad = aCtx.createRadialGradient(x, y, 0, x, y, rad);
        aGrad.addColorStop(0, `rgba(90, 102, 118, ${depth * 0.7})`);
        aGrad.addColorStop(0.85, `rgba(235, 242, 250, ${depth * 0.45})`);
        aGrad.addColorStop(1, 'rgba(200, 208, 218, 0)');
        aCtx.fillStyle = aGrad;
        aCtx.beginPath();
        aCtx.arc(x, y, rad, 0, Math.PI * 2);
        aCtx.fill();

        // Roughness: slightly rougher inside dimple valley, brighter on rim
        const rGrad = rCtx.createRadialGradient(x, y, 0, x, y, rad);
        rGrad.addColorStop(0, `rgba(115, 115, 115, ${depth * 1.6})`);
        rGrad.addColorStop(0.85, `rgba(38, 38, 38, ${depth * 0.9})`);
        rGrad.addColorStop(1, 'rgba(60, 60, 60, 0)');
        rCtx.fillStyle = rGrad;
        rCtx.beginPath();
        rCtx.arc(x, y, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  // 2. Fine brushed metal grain & combat micro-scratches
  for (let i = 0; i < 650; i++) {
    const x1 = rng() * size;
    const y1 = rng() * size;
    const angle = rng() * Math.PI * 2;
    const len = 10 + rng() * 56;
    const x2 = x1 + Math.cos(angle) * len;
    const y2 = y1 + Math.sin(angle) * len;
    const isDeep = rng() > 0.86;

    aCtx.strokeStyle = isDeep
      ? 'rgba(245, 250, 255, 0.28)'
      : 'rgba(130, 142, 158, 0.12)';
    aCtx.lineWidth = isDeep ? 1.2 : 0.7;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    bCtx.strokeStyle = isDeep
      ? 'rgba(30, 30, 30, 0.45)'
      : 'rgba(100, 100, 100, 0.18)';
    bCtx.lineWidth = isDeep ? 1.3 : 0.7;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = isDeep
      ? 'rgba(155, 155, 155, 0.45)'
      : 'rgba(95, 95, 95, 0.2)';
    rCtx.lineWidth = isDeep ? 1.2 : 0.8;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedSteelMaps = {
    map: setup(albedoCanvas, true),
    bumpMap: setup(bumpCanvas, false),
    roughnessMap: setup(roughCanvas, false),
  };
  return cachedSteelMaps;
}

/**
 * Burnished antique gold / brass PBR maps for hilt guards, pommels, and knightly trim.
 */
export function getGildedMetalMaps(): PbrTextureSet {
  if (cachedGoldMaps) return cachedGoldMaps;
  const steel = getHammeredSteelMaps();

  const size = 256;
  const rng = mulberry32(2049);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d9a841';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 6 + rng() * 18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(
      0,
      rng() > 0.45 ? 'rgba(255, 224, 128, 0.25)' : 'rgba(120, 74, 18, 0.22)',
    );
    g.addColorStop(1, 'rgba(217, 168, 65, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  cachedGoldMaps = {
    map,
    bumpMap: steel.bumpMap,
    roughnessMap: steel.roughnessMap,
  };
  return cachedGoldMaps;
}

/**
 * Supple chestnut stitched saddle-leather PBR texture set for the player's
 * articulated fencing glove: natural leather pores, subtle palm creases,
 * and crisp double-row wax-thread stitching along seams.
 */
export function getStitchedLeatherMaps(): PbrTextureSet {
  if (cachedLeatherMaps) return cachedLeatherMaps;

  const size = 512;
  const rng = mulberry32(3197);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Rich chestnut glove leather base
  aCtx.fillStyle = '#5a331d';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  // Satin worn leather roughness (~0.56)
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, size, size);

  // Subtle tanned leather mottling
  for (let i = 0; i < 160; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 18 + rng() * 52;
    const light = rng() > 0.45;
    const grad = aCtx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(
      0,
      light ? 'rgba(132, 82, 46, 0.22)' : 'rgba(42, 20, 10, 0.22)',
    );
    grad.addColorStop(1, 'rgba(90, 51, 29, 0)');
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Fine pebbled leather grain cells
  for (let i = 0; i < 2800; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 1.4 + rng() * 2.2;
    const bright = rng() > 0.5;
    aCtx.fillStyle = bright
      ? 'rgba(155, 105, 68, 0.14)'
      : 'rgba(32, 16, 8, 0.16)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = bright
      ? 'rgba(178, 178, 178, 0.25)'
      : 'rgba(72, 72, 72, 0.25)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Soft knuckle-flex leather creases
  for (let i = 0; i < 18; i++) {
    const y = 32 + i * 26 + (rng() - 0.5) * 8;
    aCtx.strokeStyle = 'rgba(34, 16, 8, 0.22)';
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.bezierCurveTo(size * 0.33, y + 6, size * 0.66, y - 6, size, y);
    aCtx.stroke();

    bCtx.strokeStyle = 'rgba(45, 45, 45, 0.35)';
    bCtx.lineWidth = 2.0;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.bezierCurveTo(size * 0.33, y + 6, size * 0.66, y - 6, size, y);
    bCtx.stroke();
  }

  // Double-row wax-thread saddle stitching seams
  const seamXs = [128, 384];
  for (const sx of seamXs) {
    // Dark recessed leather seam groove
    aCtx.strokeStyle = '#241108';
    aCtx.lineWidth = 3.5;
    aCtx.beginPath();
    aCtx.moveTo(sx, 0);
    aCtx.lineTo(sx, size);
    aCtx.stroke();

    bCtx.strokeStyle = '#181818';
    bCtx.lineWidth = 4.5;
    bCtx.beginPath();
    bCtx.moveTo(sx, 0);
    bCtx.lineTo(sx, size);
    bCtx.stroke();

    // Twin golden-ivory thread dashes on both sides of the seam
    for (const side of [-9, 9]) {
      for (let y = 6; y < size; y += 16) {
        // Needle puncture hole
        aCtx.fillStyle = '#1e0e06';
        aCtx.fillRect(sx + side - 1.5, y - 1, 3, 2);
        // Raised wax-linen stitch thread
        aCtx.strokeStyle = '#e8cfa0';
        aCtx.lineWidth = 2.4;
        aCtx.beginPath();
        aCtx.moveTo(sx + side, y);
        aCtx.lineTo(sx + side, y + 9);
        aCtx.stroke();

        bCtx.strokeStyle = '#f5f5f5';
        bCtx.lineWidth = 2.8;
        bCtx.beginPath();
        bCtx.moveTo(sx + side, y);
        bCtx.lineTo(sx + side, y + 9);
        bCtx.stroke();

        rCtx.strokeStyle = '#dcdcdc';
        rCtx.lineWidth = 2.6;
        rCtx.beginPath();
        rCtx.moveTo(sx + side, y);
        rCtx.lineTo(sx + side, y + 9);
        rCtx.stroke();
      }
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedLeatherMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedLeatherMaps;
}

/**
 * Interlocking European 4-in-1 riveted steel chainmail PBR maps
 * for knight armor joints (neck aventail, armpits, elbows, hips, knees).
 */
export function getChainmailMaps(): PbrTextureSet {
  if (cachedChainmailMaps) return cachedChainmailMaps;

  const size = 256;
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark cloth backing beneath rings
  aCtx.fillStyle = '#181c24';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#121212';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  const stepX = 16;
  const stepY = 12;
  for (let row = -1; row <= size / stepY + 1; row++) {
    const offsetX = (row % 2) * (stepX * 0.5);
    const tilt = row % 2 === 0 ? 0.35 : -0.35;
    for (let col = -1; col <= size / stepX + 1; col++) {
      const cx = col * stepX + offsetX;
      const cy = row * stepY;

      aCtx.save();
      aCtx.translate(cx, cy);
      aCtx.rotate(tilt);
      // Shadow underside of ring
      aCtx.strokeStyle = '#384152';
      aCtx.lineWidth = 3.2;
      aCtx.beginPath();
      aCtx.ellipse(0, 1, 6.2, 4.4, 0, 0, Math.PI * 2);
      aCtx.stroke();
      // Gleaming steel ring top
      aCtx.strokeStyle = '#9aa7b8';
      aCtx.lineWidth = 2.1;
      aCtx.beginPath();
      aCtx.ellipse(0, 0, 6.0, 4.2, 0, 0, Math.PI * 2);
      aCtx.stroke();
      aCtx.restore();

      bCtx.save();
      bCtx.translate(cx, cy);
      bCtx.rotate(tilt);
      bCtx.strokeStyle = '#e8e8e8';
      bCtx.lineWidth = 2.8;
      bCtx.beginPath();
      bCtx.ellipse(0, 0, 6.0, 4.2, 0, 0, Math.PI * 2);
      bCtx.stroke();
      bCtx.restore();

      rCtx.save();
      rCtx.translate(cx, cy);
      rCtx.rotate(tilt);
      rCtx.strokeStyle = '#484848';
      rCtx.lineWidth = 2.6;
      rCtx.beginPath();
      rCtx.ellipse(0, 0, 6.0, 4.2, 0, 0, Math.PI * 2);
      rCtx.stroke();
      rCtx.restore();
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.5, 3.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedChainmailMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedChainmailMaps;
}

/**
 * Ornate etched gold filigree / Gothic scrollwork trim PBR maps for
 * Sir Aldric's armor borders, visor ridges, and swept-hilt sword engraving.
 */
export function getEtchedTrimMaps(): PbrTextureSet {
  if (cachedEtchedTrimMaps) return cachedEtchedTrimMaps;

  const size = 256;
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Antique burnished gold base
  aCtx.fillStyle = '#ddb048';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);

  // Etched dark niello border rails + repeating vine-scroll wave motifs
  for (let y = 16; y < size; y += 64) {
    aCtx.strokeStyle = '#5c3c12';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.moveTo(0, y + 32);
    aCtx.lineTo(size, y + 32);
    aCtx.stroke();

    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 3.5;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.moveTo(0, y + 32);
    bCtx.lineTo(size, y + 32);
    bCtx.stroke();

    // Repeating Renaissance scrollwork S-volutes
    for (let x = 0; x < size; x += 32) {
      aCtx.strokeStyle = '#6b4715';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      aCtx.arc(x + 8, y + 16, 8, Math.PI * 0.2, Math.PI * 1.4);
      aCtx.stroke();
      aCtx.beginPath();
      aCtx.arc(x + 24, y + 16, 8, Math.PI * 1.2, Math.PI * 2.4);
      aCtx.stroke();

      // Highlighted embossed gold bead
      aCtx.fillStyle = '#ffe794';
      aCtx.beginPath();
      aCtx.arc(x + 16, y + 16, 3.2, 0, Math.PI * 2);
      aCtx.fill();

      bCtx.strokeStyle = '#282828';
      bCtx.lineWidth = 2.5;
      bCtx.beginPath();
      bCtx.arc(x + 8, y + 16, 8, Math.PI * 0.2, Math.PI * 1.4);
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.arc(x + 24, y + 16, 8, Math.PI * 1.2, Math.PI * 2.4);
      bCtx.stroke();
      bCtx.fillStyle = '#ffffff';
      bCtx.beginPath();
      bCtx.arc(x + 16, y + 16, 3.4, 0, Math.PI * 2);
      bCtx.fill();

      rCtx.strokeStyle = '#a8a8a8';
      rCtx.lineWidth = 2.4;
      rCtx.beginPath();
      rCtx.arc(x + 8, y + 16, 8, Math.PI * 0.2, Math.PI * 1.4);
      rCtx.stroke();
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedEtchedTrimMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedEtchedTrimMaps;
}

/**
 * Authentic silver-steel engraved Gothic filigree trim PBR maps (niello-darkened
 * scroll engraving on bright burnished steel for Sir Aldric's armor borders
 * and the player's ornate steel swept-hilt sword).
 */
export function getSilverEtchedMaps(): PbrTextureSet {
  if (cachedSilverEtchedMaps) return cachedSilverEtchedMaps;
  const base = getEtchedTrimMaps();

  const size = 256;
  const aCanvas = document.createElement('canvas');
  aCanvas.width = size;
  aCanvas.height = size;
  const aCtx = aCanvas.getContext('2d')!;

  aCtx.fillStyle = '#d4dbe3';
  aCtx.fillRect(0, 0, size, size);

  for (let y = 16; y < size; y += 64) {
    aCtx.strokeStyle = '#333a44';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.moveTo(0, y + 32);
    aCtx.lineTo(size, y + 32);
    aCtx.stroke();

    for (let x = 0; x < size; x += 32) {
      aCtx.strokeStyle = '#404854';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      aCtx.arc(x + 8, y + 16, 8, Math.PI * 0.2, Math.PI * 1.4);
      aCtx.stroke();
      aCtx.beginPath();
      aCtx.arc(x + 24, y + 16, 8, Math.PI * 1.2, Math.PI * 2.4);
      aCtx.stroke();

      aCtx.fillStyle = '#f8fafc';
      aCtx.beginPath();
      aCtx.arc(x + 16, y + 16, 3.0, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(aCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  cachedSilverEtchedMaps = {
    map,
    bumpMap: base.bumpMap,
    roughnessMap: base.roughnessMap,
  };
  return cachedSilverEtchedMaps;
}

/**
 * Sun-bleached pale sandy dirt & fine pebbles PBR texture set for the
 * timber-framed central courtyard dueling lane.
 */
export function getCourtyardSandMaps(): PbrTextureSet {
  if (cachedCourtyardSandMaps) return cachedCourtyardSandMaps;

  const size = 512;
  const rng = mulberry32(4923);
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Sun-warmed pale sandstone dirt base
  aCtx.fillStyle = '#ccb693';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, size, size);

  // Subtle foot-scuffed sand drifts and tonal variation
  for (let i = 0; i < 110; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 20 + rng() * 58;
    const ry = 12 + rng() * 34;
    const light = rng() > 0.45;
    const g = aCtx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(
      0,
      light ? 'rgba(238, 222, 194, 0.34)' : 'rgba(138, 114, 82, 0.28)',
    );
    g.addColorStop(1, 'rgba(204, 182, 147, 0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 0, x, y, rx);
    bg.addColorStop(
      0,
      light ? 'rgba(185, 185, 185, 0.3)' : 'rgba(72, 72, 72, 0.3)',
    );
    bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Fine sand grains & scattered courtyard pebbles
  for (let i = 0; i < 3600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = rng() > 0.94 ? 2.6 + rng() * 2.4 : 1.0 + rng() * 1.1;
    const bright = rng() > 0.5;
    aCtx.fillStyle = bright
      ? 'rgba(250, 240, 220, 0.22)'
      : 'rgba(92, 74, 52, 0.28)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = bright
      ? 'rgba(235, 235, 235, 0.38)'
      : 'rgba(38, 38, 38, 0.38)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedCourtyardSandMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedCourtyardSandMaps;
}

/**
 * Rich woven damask / velvet cloth PBR maps (neutral grayscale albedo so
 * material `color` tints it cleanly into plum, burgundy, navy, or charcoal).
 */
export function getBrocadeVelvetMaps(): PbrTextureSet {
  if (cachedFabricMaps) return cachedFabricMaps;

  const size = 256;
  const rng = mulberry32(5521);
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#cfcfcf';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Fine cross-hatch woven textile threads
  for (let i = 0; i < size; i += 4) {
    aCtx.strokeStyle =
      i % 8 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i);
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, size);
    aCtx.stroke();

    bCtx.strokeStyle =
      i % 8 === 0 ? 'rgba(180,180,180,0.22)' : 'rgba(70,70,70,0.22)';
    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(size, i);
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, size);
    bCtx.stroke();
  }

  // Subtle baroque damask diamond brocade motif
  for (let y = 0; y < size; y += 64) {
    for (let x = 0; x < size; x += 64) {
      aCtx.strokeStyle = 'rgba(255,255,255,0.12)';
      aCtx.lineWidth = 2;
      aCtx.beginPath();
      aCtx.moveTo(x + 32, y + 6);
      aCtx.quadraticCurveTo(x + 58, y + 32, x + 32, y + 58);
      aCtx.quadraticCurveTo(x + 6, y + 32, x + 32, y + 6);
      aCtx.stroke();

      bCtx.strokeStyle = 'rgba(220,220,220,0.35)';
      bCtx.lineWidth = 2.4;
      bCtx.beginPath();
      bCtx.moveTo(x + 32, y + 6);
      bCtx.quadraticCurveTo(x + 58, y + 32, x + 32, y + 58);
      bCtx.quadraticCurveTo(x + 6, y + 32, x + 32, y + 6);
      bCtx.stroke();

      rCtx.fillStyle = 'rgba(145,145,145,0.35)';
      rCtx.beginPath();
      rCtx.arc(x + 32, y + 32, 11, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  for (let i = 0; i < 900; i++) {
    const px = rng() * size;
    const py = rng() * size;
    aCtx.fillStyle =
      rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    aCtx.fillRect(px, py, 2, 2);
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedFabricMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedFabricMaps;
}

/**
 * Layered shaggy northern wolf-fur pelt PBR textures for Warden Kael's mantle.
 */
export function getFurPeltMaps(): PbrTextureSet {
  if (cachedFurMaps) return cachedFurMaps;

  const size = 256;
  const rng = mulberry32(8812);
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#9b9690';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 10 + rng() * 18;
    const drift = (rng() - 0.5) * 6;
    const bright = rng();
    aCtx.strokeStyle =
      bright > 0.65
        ? 'rgba(236, 234, 230, 0.72)'
        : bright > 0.25
          ? 'rgba(130, 126, 122, 0.65)'
          : 'rgba(54, 52, 50, 0.65)';
    aCtx.lineWidth = 1.4 + rng() * 1.4;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.quadraticCurveTo(x + drift * 0.5, y + len * 0.5, x + drift, y + len);
    aCtx.stroke();

    bCtx.strokeStyle =
      bright > 0.5 ? 'rgba(235,235,235,0.65)' : 'rgba(65,65,65,0.5)';
    bCtx.lineWidth = 1.8;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + drift, y + len);
    bCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 2.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedFurMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedFurMaps;
}

/**
 * Brushed dark titanium & hex-mesh composite armor PBR maps for Commander Kyron.
 */
export function getCarbonExoMaps(): PbrTextureSet {
  if (cachedCarbonExoMaps) return cachedCarbonExoMaps;

  const size = 256;
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#253142';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#424242';
  rCtx.fillRect(0, 0, size, size);

  // Sleek micro-hex carbon weave
  const r = 10;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);
  for (let row = -1; row <= size / dy + 1; row++) {
    for (let col = -1; col <= size / dx + 1; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
      aCtx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      aCtx.lineWidth = 1.1;
      bCtx.strokeStyle = 'rgba(40, 40, 40, 0.7)';
      bCtx.lineWidth = 1.4;
      aCtx.beginPath();
      bCtx.beginPath();
      for (let s = 0; s < 6; s++) {
        const ang = (s * Math.PI) / 3;
        const px = cx + Math.cos(ang) * (r - 1);
        const py = cy + Math.sin(ang) * (r - 1);
        if (s === 0) {
          aCtx.moveTo(px, py);
          bCtx.moveTo(px, py);
        } else {
          aCtx.lineTo(px, py);
          bCtx.lineTo(px, py);
        }
      }
      aCtx.closePath();
      bCtx.closePath();
      aCtx.stroke();
      bCtx.stroke();
    }
  }

  // Machined seam panel lines
  aCtx.strokeStyle = '#0f172a';
  aCtx.lineWidth = 3;
  aCtx.strokeRect(12, 12, size - 24, size - 24);
  bCtx.strokeStyle = '#141414';
  bCtx.lineWidth = 4;
  bCtx.strokeRect(12, 12, size - 24, size - 24);
  rCtx.strokeStyle = '#a0a0a0';
  rCtx.lineWidth = 4;
  rCtx.strokeRect(12, 12, size - 24, size - 24);

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 2.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedCarbonExoMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedCarbonExoMaps;
}

/**
 * Detailed weathered medieval courtyard flagstone floor with packed dirt,
 * chipped stone edges, mortar cracks, and moss accents.
 */
export function getWeatheredCourtyardFloorMaps(): PbrTextureSet {
  if (cachedCourtyardFloorMaps) return cachedCourtyardFloorMaps;

  const size = 512;
  const rng = mulberry32(7109);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Earthy packed dirt & dark mortar base
  aCtx.fillStyle = '#3b3228';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#222222';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const rh = size / rows;
  const rw = size / cols;
  const tmpColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.48);
    for (let c = -1; c <= cols + 1; c++) {
      const gap = 4 + rng() * 3.5;
      const x = c * rw + offset + gap * 0.5;
      const y = r * rh + gap * 0.5;
      const w = rw - gap;
      const h = rh - gap;

      // Stone color variety (warm limestone, weathered slate, dusty ochre)
      const huePick = rng();
      if (huePick < 0.35) tmpColor.set('#7a7266');
      else if (huePick < 0.7) tmpColor.set('#69635a');
      else tmpColor.set('#827768');
      tmpColor.multiplyScalar(0.84 + rng() * 0.28);

      aCtx.fillStyle = `#${tmpColor.getHexString()}`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 6);
      aCtx.fill();

      // Raised bevelled flagstone in bump map
      const bVal = 175 + Math.floor(rng() * 50);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 5);
      bCtx.fill();

      // Weathered stone roughness (moderately matte, worn centers slightly smoother)
      const rVal = 165 + Math.floor(rng() * 45);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 5);
      rCtx.fill();

      // Subtle cracks across some flagstones
      if (rng() > 0.58) {
        const sx = x + rng() * w;
        const sy = y + rng() * h;
        const ex = x + rng() * w;
        const ey = y + rng() * h;
        aCtx.strokeStyle = 'rgba(32, 26, 20, 0.55)';
        aCtx.lineWidth = 1.4;
        aCtx.beginPath();
        aCtx.moveTo(sx, sy);
        aCtx.lineTo((sx + ex) * 0.5 + (rng() - 0.5) * 14, (sy + ey) * 0.5 + (rng() - 0.5) * 14);
        aCtx.lineTo(ex, ey);
        aCtx.stroke();

        bCtx.strokeStyle = 'rgba(20, 20, 20, 0.8)';
        bCtx.lineWidth = 1.6;
        bCtx.beginPath();
        bCtx.moveTo(sx, sy);
        bCtx.lineTo(ex, ey);
        bCtx.stroke();
      }
    }
  }

  // Packed dirt blotches & mossy crevice clumps
  for (let i = 0; i < 65; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 14 + rng() * 34;
    const isMoss = rng() > 0.68;

    const grad = aCtx.createRadialGradient(x, y, 0, x, y, rad);
    if (isMoss) {
      grad.addColorStop(0, 'rgba(54, 78, 42, 0.55)');
      grad.addColorStop(1, 'rgba(54, 78, 42, 0)');
    } else {
      grad.addColorStop(0, 'rgba(72, 54, 36, 0.52)');
      grad.addColorStop(1, 'rgba(72, 54, 36, 0)');
    }
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    // Dirt & moss are very rough
    const rGrad = rCtx.createRadialGradient(x, y, 0, x, y, rad);
    rGrad.addColorStop(0, 'rgba(245, 245, 245, 0.6)');
    rGrad.addColorStop(1, 'rgba(245, 245, 245, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Fine stone grit & pebbles
  for (let i = 0; i < 3200; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const bright = rng() > 0.5;
    aCtx.fillStyle = bright
      ? 'rgba(235, 226, 210, 0.08)'
      : 'rgba(22, 18, 14, 0.14)';
    aCtx.fillRect(px, py, 2, 2);
    bCtx.fillStyle = bright
      ? 'rgba(245, 245, 245, 0.16)'
      : 'rgba(25, 25, 25, 0.16)';
    bCtx.fillRect(px, py, 2, 2);
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 8);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedCourtyardFloorMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedCourtyardFloorMaps;
}

/**
 * Weathered medieval ashlar stone wall & arch texture set with grime streaks,
 * earthy base dirt, mossy mortar seams, and deep carved block relief.
 */
export function getWeatheredCourtyardWallMaps(): PbrTextureSet {
  if (cachedCourtyardWallMaps) return cachedCourtyardWallMaps;

  const size = 512;
  const rng = mulberry32(8421);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Deep recessed mortar
  aCtx.fillStyle = '#2a2621';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1d1d1d';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rh = size / rows;
  const rw = size / cols;
  const tmpColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const x = c * rw + offset + 3;
      const y = r * rh + 3;
      const w = rw - 6;
      const h = rh - 6;

      tmpColor.set(rng() > 0.4 ? '#787166' : '#6a655d');
      tmpColor.multiplyScalar(0.8 + rng() * 0.34);

      aCtx.fillStyle = `#${tmpColor.getHexString()}`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 4);
      aCtx.fill();

      const bVal = 170 + Math.floor(rng() * 55);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 3);
      bCtx.fill();

      const rVal = 180 + Math.floor(rng() * 45);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, w, h);
    }
  }

  // Vertical rain-weathering & mossy grime streaks
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size * 0.5;
    const w = 10 + rng() * 26;
    const h = 90 + rng() * 240;
    const isMoss = rng() > 0.62;
    const grad = aCtx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(
      0,
      isMoss ? 'rgba(48, 72, 38, 0.38)' : 'rgba(34, 28, 22, 0.36)',
    );
    grad.addColorStop(1, 'rgba(34, 28, 22, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(x, y, w, h);
  }

  // Fine mineral pitting
  for (let i = 0; i < 2400; i++) {
    const px = rng() * size;
    const py = rng() * size;
    aCtx.fillStyle =
      rng() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(18,15,12,0.12)';
    aCtx.fillRect(px, py, 2, 2);
    bCtx.fillStyle =
      rng() > 0.5 ? 'rgba(235,235,235,0.14)' : 'rgba(30,30,30,0.18)';
    bCtx.fillRect(px, py, 2, 2);
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedCourtyardWallMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedCourtyardWallMaps;
}

/**
 * Rain-slicked medieval granite cobblestone PBR maps for the Moonlit Alley:
 * - map: dark blue-slate fan/row cobbles with wet mortar & glossy puddle darkening
 * - bumpMap: domed cobble crowns with flat water-filled puddle pools
 * - roughnessMap: sharp contrast between damp matte stones and mirror-smooth rain puddles
 */
export function getWetAlleyCobbleMaps(): PbrTextureSet {
  if (cachedWetAlleyCobbleMaps) return cachedWetAlleyCobbleMaps;

  const size = 512;
  const rng = mulberry32(9142);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Wet dark silt mortar between cobblestones
  aCtx.fillStyle = '#141821';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#505050';
  rCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rh = size / rows;
  const rw = size / cols;
  const tmpColor = new THREE.Color();

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const gap = 4.5 + rng() * 2.5;
      const x = c * rw + offset + gap * 0.5;
      const y = r * rh + gap * 0.5;
      const w = rw - gap;
      const h = rh - gap;

      const pick = rng();
      if (pick < 0.4) tmpColor.set('#374152');
      else if (pick < 0.75) tmpColor.set('#2c3444');
      else tmpColor.set('#444b59');
      tmpColor.multiplyScalar(0.82 + rng() * 0.34);

      aCtx.fillStyle = `#${tmpColor.getHexString()}`;
      aCtx.beginPath();
      aCtx.roundRect(x, y, w, h, 9);
      aCtx.fill();

      // Domed wet cobble highlight in bump map
      const cx = x + w * 0.5;
      const cy = y + h * 0.5;
      const bGrad = bCtx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(w, h) * 0.65);
      bGrad.addColorStop(0, '#f2f2f2');
      bGrad.addColorStop(0.75, '#a8a8a8');
      bGrad.addColorStop(1, '#363636');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 8);
      bCtx.fill();

      // Damp granite roughness (0.35 - 0.58)
      const rVal = 88 + Math.floor(rng() * 58);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.beginPath();
      rCtx.roundRect(x, y, w, h, 8);
      rCtx.fill();
    }
  }

  // Irregular mirror-smooth rain puddles pooling across cobbles
  for (let i = 0; i < 14; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rx = 38 + rng() * 76;
    const ry = 28 + rng() * 64;

    // Slight cool moonlit darkening in albedo
    const aGrad = aCtx.createRadialGradient(px, py, 4, px, py, rx);
    aGrad.addColorStop(0, 'rgba(18, 28, 46, 0.52)');
    aGrad.addColorStop(0.75, 'rgba(22, 34, 54, 0.28)');
    aGrad.addColorStop(1, 'rgba(18, 28, 46, 0)');
    aCtx.fillStyle = aGrad;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    // Flatten bump inside standing water puddle
    const bGrad = bCtx.createRadialGradient(px, py, 2, px, py, rx);
    bGrad.addColorStop(0, 'rgba(128, 128, 128, 0.92)');
    bGrad.addColorStop(0.7, 'rgba(128, 128, 128, 0.55)');
    bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();

    // Ultra-low mirror roughness inside puddles (~0.05) for crisp moonlight & lantern sheen
    const rGrad = rCtx.createRadialGradient(px, py, 2, px, py, rx);
    rGrad.addColorStop(0, 'rgba(10, 10, 10, 0.96)');
    rGrad.addColorStop(0.72, 'rgba(18, 18, 18, 0.8)');
    rGrad.addColorStop(1, 'rgba(10, 10, 10, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 9);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedWetAlleyCobbleMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedWetAlleyCobbleMaps;
}

/**
 * Medieval European half-timbered plaster & dark oak beam facade PBR maps
 * for the overhanging upper stories of the Moonlit Alley.
 */
export function getHalfTimberWallMaps(): PbrTextureSet {
  if (cachedHalfTimberMaps) return cachedHalfTimberMaps;

  const size = 512;
  const rng = mulberry32(6129);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Aged moonlit lime-stucco plaster base
  aCtx.fillStyle = '#5e5b61';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle damp plaster mottling & rain streaks
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 18 + rng() * 48;
    const grad = aCtx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(
      0,
      rng() > 0.5 ? 'rgba(130, 126, 134, 0.2)' : 'rgba(34, 32, 38, 0.25)',
    );
    grad.addColorStop(1, 'rgba(94, 91, 97, 0)');
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Raised dark weathered oak framing beams (horizontal sills, vertical studs, diagonal braces)
  const drawBeam = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    aCtx.strokeStyle = '#291c15';
    aCtx.lineWidth = w;
    aCtx.beginPath();
    aCtx.moveTo(x1, y1);
    aCtx.lineTo(x2, y2);
    aCtx.stroke();

    bCtx.strokeStyle = '#e5e5e5';
    bCtx.lineWidth = w + 2;
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();

    rCtx.strokeStyle = '#9a9a9a';
    rCtx.lineWidth = w;
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.stroke();
  };

  drawBeam(0, 16, size, 16, 30);
  drawBeam(0, size * 0.5, size, size * 0.5, 28);
  drawBeam(0, size - 16, size, size - 16, 30);
  for (const vx of [14, 172, 340, size - 14]) {
    drawBeam(vx, 0, vx, size, 24);
  }
  // Classic medieval X-bracing & chevron struts
  drawBeam(14, 16, 172, size * 0.5, 18);
  drawBeam(340, size * 0.5, size - 14, 16, 18);
  drawBeam(14, size - 16, 172, size * 0.5, 18);
  drawBeam(340, size * 0.5, size - 14, size - 16, 18);

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.5);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedHalfTimberMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedHalfTimberMaps;
}

/**
 * Salt-bleached weathered 18th-century oak ship deck planking PBR maps:
 * - map: warm sun-faded teak/oak planks with black pitch-tar caulking, trunnel pegs & damp spray darkening
 * - bumpMap: recessed caulking grooves, woodgrain fibers & plank edge bevels
 * - roughnessMap: wet sea-spray sheen patches contrasting against sun-dried rough timber
 */
export function getShipDeckPlankMaps(): PbrTextureSet {
  if (cachedShipDeckMaps) return cachedShipDeckMaps;

  const size = 512;
  const rng = mulberry32(7318);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark tarred caulking pitch base
  aCtx.fillStyle = '#18110b';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1e1e1e';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const pw = size / planks;
  const tmpColor = new THREE.Color();

  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    const baseTone = rng();
    if (baseTone < 0.35) tmpColor.set('#6e5138');
    else if (baseTone < 0.7) tmpColor.set('#5e442f');
    else tmpColor.set('#7a5d43');
    tmpColor.multiplyScalar(0.84 + rng() * 0.28);

    aCtx.fillStyle = `#${tmpColor.getHexString()}`;
    aCtx.fillRect(x + 2.5, 0, pw - 5, size);

    bCtx.fillStyle = '#b4b4b4';
    bCtx.fillRect(x + 3, 0, pw - 6, size);

    const roughBase = 148 + Math.floor(rng() * 52);
    rCtx.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
    rCtx.fillRect(x + 2.5, 0, pw - 5, size);

    // Rich longitudinal woodgrain fibers & knots
    for (let g = 0; g < 26; g++) {
      const gx = x + 4 + rng() * (pw - 8);
      const dark = rng() > 0.45;
      aCtx.strokeStyle = dark
        ? 'rgba(30, 18, 10, 0.22)'
        : 'rgba(185, 160, 128, 0.16)';
      aCtx.lineWidth = 1 + rng() * 1.6;
      aCtx.beginPath();
      aCtx.moveTo(gx, 0);
      aCtx.bezierCurveTo(
        gx + (rng() - 0.5) * 6,
        size * 0.33,
        gx + (rng() - 0.5) * 6,
        size * 0.66,
        gx,
        size,
      );
      aCtx.stroke();

      bCtx.strokeStyle = dark
        ? 'rgba(72, 72, 72, 0.32)'
        : 'rgba(218, 218, 218, 0.28)';
      bCtx.lineWidth = 1.4;
      bCtx.beginPath();
      bCtx.moveTo(gx, 0);
      bCtx.lineTo(gx, size);
      bCtx.stroke();
    }

    // Plank butt joints & paired iron/oak trunnel deck nails
    for (const jFrac of [0.22 + (p % 3) * 0.24, 0.72 + ((p + 1) % 2) * 0.16]) {
      const jy = Math.floor((jFrac % 1) * size);
      aCtx.fillStyle = '#150e09';
      aCtx.fillRect(x + 2, jy, pw - 4, 3.5);
      bCtx.fillStyle = '#181818';
      bCtx.fillRect(x + 2, jy, pw - 4, 4);

      for (const nx of [x + 12, x + pw - 12]) {
        for (const ny of [jy - 9, jy + 11]) {
          aCtx.fillStyle = '#231912';
          aCtx.beginPath();
          aCtx.arc(nx, (ny + size) % size, 3.2, 0, Math.PI * 2);
          aCtx.fill();
          bCtx.fillStyle = '#383838';
          bCtx.beginPath();
          bCtx.arc(nx, (ny + size) % size, 3.2, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }
  }

  // Sea-spray damp patches that catch glistening sunlight across the planks
  for (let i = 0; i < 12; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const rx = 45 + rng() * 90;
    const ry = 35 + rng() * 80;
    const aGrad = aCtx.createRadialGradient(px, py, 6, px, py, rx);
    aGrad.addColorStop(0, 'rgba(28, 20, 14, 0.32)');
    aGrad.addColorStop(1, 'rgba(28, 20, 14, 0)');
    aCtx.fillStyle = aGrad;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    const rGrad = rCtx.createRadialGradient(px, py, 4, px, py, rx);
    rGrad.addColorStop(0, 'rgba(30, 30, 30, 0.85)');
    rGrad.addColorStop(0.7, 'rgba(65, 65, 65, 0.45)');
    rGrad.addColorStop(1, 'rgba(120, 120, 120, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3.5, 7);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedShipDeckMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedShipDeckMaps;
}

/**
 * Heavy sun-stained stitched nautical sailcloth canvas PBR maps for billowing ship sails.
 */
export function getSailCanvasMaps(): PbrTextureSet {
  if (cachedSailCanvasMaps) return cachedSailCanvasMaps;

  const size = 512;
  const rng = mulberry32(4904);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Sun-weathered warm unbleached linen base
  aCtx.fillStyle = '#d4c6a8';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Coarse canvas weave
  for (let i = 0; i < size; i += 4) {
    aCtx.strokeStyle =
      i % 8 === 0 ? 'rgba(90, 72, 48, 0.08)' : 'rgba(255, 250, 238, 0.08)';
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(0, i);
    aCtx.lineTo(size, i);
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i, size);
    aCtx.stroke();
  }

  // Vertical stitched sailcloth panel seams + horizontal reefing bands
  for (let x = 64; x < size; x += 64) {
    aCtx.strokeStyle = 'rgba(72, 54, 34, 0.35)';
    aCtx.lineWidth = 3;
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, size);
    aCtx.stroke();

    bCtx.strokeStyle = '#d8d8d8';
    bCtx.lineWidth = 4;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }

  for (const ry of [128, 256, 384]) {
    aCtx.fillStyle = 'rgba(110, 90, 62, 0.22)';
    aCtx.fillRect(0, ry - 6, size, 12);
    bCtx.fillStyle = '#c4c4c4';
    bCtx.fillRect(0, ry - 5, size, 10);
  }

  // Salt & sea-weathering mottling near lower sail edge
  for (let i = 0; i < 60; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 22 + rng() * 64;
    const g = aCtx.createRadialGradient(x, y, 2, x, y, rad);
    g.addColorStop(
      0,
      rng() > 0.45 ? 'rgba(116, 92, 60, 0.22)' : 'rgba(248, 240, 220, 0.2)',
    );
    g.addColorStop(1, 'rgba(212, 198, 168, 0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.5, 1.2);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedSailCanvasMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedSailCanvasMaps;
}

/**
 * Rippled deep Caribbean/Atlantic ocean water micro-surface bump & foam-veined map.
 */
export function getOceanSurfaceMaps(): PbrTextureSet {
  if (cachedOceanMaps) return cachedOceanMaps;

  const size = 512;
  const rng = mulberry32(2831);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#0d445c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#242424';
  rCtx.fillRect(0, 0, size, size);

  // Overlapping wind-driven choppy wavelets & sunlit turquoise swells
  for (let i = 0; i < 240; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 24 + rng() * 72;
    const ry = 8 + rng() * 20;
    const bright = rng() > 0.45;
    const g = aCtx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(
      0,
      bright ? 'rgba(32, 138, 168, 0.36)' : 'rgba(6, 30, 48, 0.42)',
    );
    g.addColorStop(1, 'rgba(13, 68, 92, 0)');
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.35, 0, Math.PI * 2);
    aCtx.fill();

    const bg = bCtx.createRadialGradient(x, y, 2, x, y, rx);
    bg.addColorStop(
      0,
      bright ? 'rgba(235, 235, 235, 0.45)' : 'rgba(25, 25, 25, 0.45)',
    );
    bg.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Delicate sea-foam webbing streaks
  for (let i = 0; i < 75; i++) {
    const x = rng() * size;
    const y = rng() * size;
    aCtx.strokeStyle = 'rgba(218, 245, 255, 0.22)';
    aCtx.lineWidth = 1.5 + rng() * 2.4;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.quadraticCurveTo(x + 28, y + (rng() - 0.5) * 18, x + 56, y + (rng() - 0.5) * 12);
    aCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedOceanMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedOceanMaps;
}

/**
 * Polished dark walnut/oak herringbone parquet floor PBR maps for the Gothic Library.
 */
export function getLibraryParquetMaps(): PbrTextureSet {
  if (cachedLibraryParquetMaps) return cachedLibraryParquetMaps;

  const size = 512;
  const rng = mulberry32(6811);
  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#1b100a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#888888';
  rCtx.fillRect(0, 0, size, size);

  const cell = 64;
  const tmpColor = new THREE.Color();

  for (let gy = 0; gy < size / cell; gy++) {
    for (let gx = 0; gx < size / cell; gx++) {
      const horiz = (gx + gy) % 2 === 0;
      const strips = 4;
      for (let s = 0; s < strips; s++) {
        const pick = rng();
        if (pick < 0.35) tmpColor.set('#4a2d1b');
        else if (pick < 0.72) tmpColor.set('#3d2314');
        else tmpColor.set('#593823');
        tmpColor.multiplyScalar(0.86 + rng() * 0.24);

        const x = horiz ? gx * cell + 1.5 : gx * cell + s * (cell / strips) + 1.5;
        const y = horiz ? gy * cell + s * (cell / strips) + 1.5 : gy * cell + 1.5;
        const w = horiz ? cell - 3 : cell / strips - 3;
        const h = horiz ? cell / strips - 3 : cell - 3;

        aCtx.fillStyle = `#${tmpColor.getHexString()}`;
        aCtx.fillRect(x, y, w, h);

        bCtx.fillStyle = '#bcbcbc';
        bCtx.fillRect(x + 0.5, y + 0.5, w - 1, h - 1);

        const rv = 72 + Math.floor(rng() * 36);
        rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rCtx.fillRect(x, y, w, h);
      }
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 9);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedLibraryParquetMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedLibraryParquetMaps;
}

/**
 * Ornate woven crimson & antique-gold Persian/Dark-Academia runner carpet texture.
 */
export function getLibraryCarpetTexture(): THREE.CanvasTexture {
  if (cachedLibraryCarpetTex) return cachedLibraryCarpetTex;

  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep burgundy-crimson woven wool base
  ctx.fillStyle = '#5a121d';
  ctx.fillRect(0, 0, w, h);

  // Outer gold & navy decorative borders
  ctx.strokeStyle = '#c89b3c';
  ctx.lineWidth = 18;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.strokeStyle = '#1b2338';
  ctx.lineWidth = 24;
  ctx.strokeRect(48, 48, w - 96, h - 96);

  ctx.strokeStyle = '#dfba62';
  ctx.lineWidth = 6;
  ctx.strokeRect(72, 72, w - 144, h - 144);

  // Repeating geometric gold border medallions
  ctx.fillStyle = '#d4a64a';
  for (let y = 70; y < h - 60; y += 44) {
    ctx.beginPath();
    ctx.arc(48, y, 6, 0, Math.PI * 2);
    ctx.arc(w - 48, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central filigree diamond medallions down the runner
  for (const cy of [256, 512, 768]) {
    ctx.save();
    ctx.translate(w * 0.5, cy);
    ctx.strokeStyle = '#d8aa4c';
    ctx.fillStyle = '#251a2e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, -108);
    ctx.lineTo(92, 0);
    ctx.lineTo(0, 108);
    ctx.lineTo(-92, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f3d486';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle fabric weave noise
  for (let y = 0; y < h; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,220,180,0.04)';
    ctx.fillRect(0, y, w, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedLibraryCarpetTex = tex;
  return tex;
}

/**
 * Radiant jewel-toned Gothic stained-glass cathedral lancet/rose texture
 * with amber gold, sapphire cobalt, ruby crimson, and dark lead caming.
 */
export function getStainedGlassTexture(): THREE.CanvasTexture {
  if (cachedStainedGlassTex) return cachedStainedGlassTex;

  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(256, 200, 20, 256, 256, 320);
  bg.addColorStop(0, '#fde68a');
  bg.addColorStop(0.35, '#f59e0b');
  bg.addColorStop(0.7, '#2563eb');
  bg.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diamond leaded glass lattice
  const palette = ['#fbbf24', '#3b82f6', '#dc2626', '#10b981', '#a855f7', '#f59e0b'];
  const step = 42;
  for (let row = -1; row < h / step + 2; row++) {
    for (let col = -1; col < w / step + 2; col++) {
      const cx = col * step + (row % 2 === 0 ? 0 : step * 0.5);
      const cy = row * step;
      const dist = Math.hypot(cx - 256, cy - 220);
      const colIdx = Math.floor(dist / 38 + Math.abs(col + row)) % palette.length;
      ctx.fillStyle = palette[colIdx];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(cx, cy - step * 0.5);
      ctx.lineTo(cx + step * 0.5, cy);
      ctx.lineTo(cx, cy + step * 0.5);
      ctx.lineTo(cx - step * 0.5, cy);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#111015';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  // Central luminous Gothic rose mandala rings
  ctx.strokeStyle = '#0d0c12';
  ctx.lineWidth = 10;
  for (const r of [64, 128, 192]) {
    ctx.beginPath();
    ctx.arc(256, 220, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(256, 220);
    ctx.lineTo(256 + Math.cos(ang) * 210, 220 + Math.sin(ang) * 210);
    ctx.stroke();
  }

  // Hot golden sunburst center
  const sun = ctx.createRadialGradient(256, 220, 4, 256, 220, 72);
  sun.addColorStop(0, 'rgba(255, 253, 232, 0.96)');
  sun.addColorStop(0.5, 'rgba(251, 191, 36, 0.75)');
  sun.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(256, 220, 72, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedStainedGlassTex = tex;
  return tex;
}

/**
 * Detailed Antique Leather Book Binding Texture (neutral grayscale albedo +
 * gold-foil raised spine bands so instanced books tint cleanly into rich hues).
 */
export function getBookSpineTexture(): THREE.CanvasTexture {
  if (cachedBookSpineTex) return cachedBookSpineTex;

  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich leather spine gradient (darker edges for rounded spine illusion)
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#8a8a8a');
  g.addColorStop(0.25, '#e2e2e2');
  g.addColorStop(0.5, '#f2f2f2');
  g.addColorStop(0.75, '#dcdcdc');
  g.addColorStop(1, '#7c7c7c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Raised gold-leaf spine bands & ornate title cartouche plate
  for (const y of [24, 58, 178, 214, 236]) {
    ctx.fillStyle = '#ffe596';
    ctx.fillRect(4, y, w - 8, 6);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(4, y + 6, w - 8, 3);
  }
  // Ornate title label box on upper spine
  ctx.strokeStyle = '#ffdf80';
  ctx.lineWidth = 4;
  ctx.strokeRect(16, 78, w - 32, 62);
  ctx.fillStyle = 'rgba(255, 230, 150, 0.72)';
  ctx.fillRect(28, 96, w - 56, 7);
  ctx.fillRect(36, 114, w - 72, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedBookSpineTex = tex;
  return tex;
}

/**
 * Luminous Swirling Astral Celestial Star-Chart Texture for the Library Table's
 * Arcane Armillary Orb.
 */
export function getCelestialOrbTexture(): THREE.CanvasTexture {
  if (cachedCelestialOrbTex) return cachedCelestialOrbTex;

  const w = 512;
  const h = 256;
  const rng = mulberry32(9753);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c1c3b');
  grad.addColorStop(0.5, '#133a6b');
  grad.addColorStop(1, '#09152c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Swirling celestial turquoise & golden nebula bands
  for (let i = 0; i < 24; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const r = 28 + rng() * 68;
    const ng = ctx.createRadialGradient(x, y, 2, x, y, r);
    const gold = rng() > 0.65;
    ng.addColorStop(
      0,
      gold ? 'rgba(253, 224, 71, 0.55)' : 'rgba(56, 189, 248, 0.55)',
    );
    ng.addColorStop(1, 'rgba(19, 58, 107, 0)');
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden celestial ecliptic & latitude meridian lines
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 2;
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let x = 0; x < w; x += 42.66) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Constellation star nodes & connecting filaments
  const pts: [number, number][] = [];
  for (let i = 0; i < 75; i++) {
    const sx = rng() * w;
    const sy = 16 + rng() * (h - 32);
    pts.push([sx, sy]);
    ctx.fillStyle = rng() > 0.3 ? '#fef9c3' : '#7dd3fc';
    ctx.beginPath();
    ctx.arc(sx, sy, 1.5 + rng() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < pts.length - 1; i += 3) {
    if (Math.hypot(pts[i][0] - pts[i + 1][0], pts[i][1] - pts[i + 1][1]) < 95) {
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedCelestialOrbTex = tex;
  return tex;
}

/**
 * Cracked Deep-Sapphire Glacier Ice Floor PBR maps for the Icy Caverns:
 * - map: deep translucent glacier blue laced with bright frost fissures & snow patches
 * - bumpMap: deep fracture grooves & wind-scoured snow ripples
 * - roughnessMap: mirror-smooth clear ice contrasting against powdery snowdrifts
 */
export function getGlacialIceFloorMaps(): PbrTextureSet {
  if (cachedGlacialIceMaps) return cachedGlacialIceMaps;

  const size = 512;
  const rng = mulberry32(5581);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Deep translucent glacial sapphire base
  aCtx.fillStyle = '#1b4768';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#1e1e1e';
  rCtx.fillRect(0, 0, size, size);

  // Sub-surface luminous glacier depth pools
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 28 + rng() * 88;
    const light = rng() > 0.42;
    const grad = aCtx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(
      0,
      light ? 'rgba(92, 186, 232, 0.34)' : 'rgba(10, 32, 56, 0.45)',
    );
    grad.addColorStop(1, 'rgba(27, 71, 104, 0)');
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Network of sharp jagged glacial stress cracks & frost veins
  for (let c = 0; c < 34; c++) {
    let x = rng() * size;
    let y = rng() * size;
    const steps = 4 + Math.floor(rng() * 5);
    const brightCrack = rng() > 0.35;

    aCtx.strokeStyle = brightCrack
      ? 'rgba(218, 245, 255, 0.72)'
      : 'rgba(125, 211, 252, 0.45)';
    aCtx.lineWidth = brightCrack ? 2.2 : 1.3;
    bCtx.strokeStyle = '#141414';
    bCtx.lineWidth = 3.2;
    rCtx.strokeStyle = '#9a9a9a';
    rCtx.lineWidth = 3.0;

    aCtx.beginPath();
    bCtx.beginPath();
    rCtx.beginPath();
    aCtx.moveTo(x, y);
    bCtx.moveTo(x, y);
    rCtx.moveTo(x, y);

    for (let s = 0; s < steps; s++) {
      x += (rng() - 0.5) * 95;
      y += (rng() - 0.5) * 95;
      aCtx.lineTo(x, y);
      bCtx.lineTo(x, y);
      rCtx.lineTo(x, y);
    }
    aCtx.stroke();
    bCtx.stroke();
    rCtx.stroke();
  }

  // Frost-dusted snow patches for realistic roughness variation
  for (let i = 0; i < 20; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = 24 + rng() * 68;
    const ry = 18 + rng() * 48;

    const aGrad = aCtx.createRadialGradient(x, y, 2, x, y, rx);
    aGrad.addColorStop(0, 'rgba(226, 242, 252, 0.58)');
    aGrad.addColorStop(0.7, 'rgba(186, 224, 246, 0.24)');
    aGrad.addColorStop(1, 'rgba(186, 224, 246, 0)');
    aCtx.fillStyle = aGrad;
    aCtx.beginPath();
    aCtx.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    aCtx.fill();

    const rGrad = rCtx.createRadialGradient(x, y, 2, x, y, rx);
    rGrad.addColorStop(0, 'rgba(220, 220, 220, 0.88)');
    rGrad.addColorStop(1, 'rgba(30, 30, 30, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 7);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedGlacialIceMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedGlacialIceMaps;
}

/**
 * Dark Volcanic Polar Basalt Rock with Frosted Crevices PBR maps.
 */
export function getVolcanicBasaltMaps(): PbrTextureSet {
  if (cachedVolcanicBasaltMaps) return cachedVolcanicBasaltMaps;

  const size = 512;
  const rng = mulberry32(3917);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  aCtx.fillStyle = '#253140';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#686868';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Angular faceted rock fracture blocks
  for (let i = 0; i < 120; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 28 + rng() * 68;
    const h = 34 + rng() * 88;
    const shade = 26 + Math.floor(rng() * 34);
    aCtx.fillStyle = `rgb(${shade}, ${shade + 11}, ${shade + 24})`;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + w * 0.85, y + (rng() - 0.5) * 18);
    aCtx.lineTo(x + w, y + h);
    aCtx.lineTo(x + (rng() - 0.5) * 16, y + h * 0.9);
    aCtx.closePath();
    aCtx.fill();

    const bVal = 70 + Math.floor(rng() * 140);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fill();
  }

  // Hoarfrost & rime-ice seams clinging to upper basalt ledges
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    aCtx.strokeStyle = 'rgba(196, 232, 250, 0.34)';
    aCtx.lineWidth = 2 + rng() * 3;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + 28 + rng() * 44, y + (rng() - 0.5) * 14);
    aCtx.stroke();
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedVolcanicBasaltMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedVolcanicBasaltMaps;
}

/**
 * Machined Brushed-Titanium & Hex-Carbon Bridge Deck PBR maps for the Orbital Nexus Bridge:
 * - map: dark gunmetal titanium deck panels with micro-brushed sheen, inset bolts & subtle cyan tech trim
 * - bumpMap: crisp machined bevel seams & non-slip hex tread recesses
 * - roughnessMap: mirror-smooth brushed deck centers contrasting with matte panel grooves
 */
export function getTitaniumBridgeDeckMaps(): PbrTextureSet {
  if (cachedTitaniumDeckMaps) return cachedTitaniumDeckMaps;

  const size = 512;
  const rng = mulberry32(9912);

  const aCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  const rCanvas = document.createElement('canvas');
  aCanvas.width = bCanvas.width = rCanvas.width = size;
  aCanvas.height = bCanvas.height = rCanvas.height = size;

  const aCtx = aCanvas.getContext('2d')!;
  const bCtx = bCanvas.getContext('2d')!;
  const rCtx = rCanvas.getContext('2d')!;

  // Dark recessed deck sub-frame seams
  aCtx.fillStyle = '#0c121c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  const step = 128;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const x = gx * step;
      const y = gy * step;
      const shade = 26 + Math.floor(rng() * 14);

      // Machined titanium plate body
      aCtx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 20})`;
      aCtx.beginPath();
      aCtx.roundRect(x + 4, y + 4, step - 8, step - 8, 6);
      aCtx.fill();

      // Brushed metal horizontal micro-streaks
      for (let i = 0; i < 16; i++) {
        const sy = y + 8 + rng() * (step - 16);
        aCtx.strokeStyle =
          rng() > 0.5
            ? 'rgba(180, 215, 245, 0.06)'
            : 'rgba(6, 10, 18, 0.14)';
        aCtx.lineWidth = 1.2;
        aCtx.beginPath();
        aCtx.moveTo(x + 8, sy);
        aCtx.lineTo(x + step - 8, sy);
        aCtx.stroke();
      }

      // Inner chamfered accent border & corner hex fasteners
      aCtx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      aCtx.lineWidth = 1.5;
      aCtx.strokeRect(x + 12, y + 12, step - 24, step - 24);

      for (const [bx, by] of [
        [x + 16, y + 16],
        [x + step - 16, y + 16],
        [x + 16, y + step - 16],
        [x + step - 16, y + step - 16],
      ]) {
        aCtx.fillStyle = '#475569';
        aCtx.beginPath();
        aCtx.arc(bx, by, 3, 0, Math.PI * 2);
        aCtx.fill();
      }

      // Bump map raised plate + crisp seam bevel
      bCtx.fillStyle = '#c8c8c8';
      bCtx.beginPath();
      bCtx.roundRect(x + 5, y + 5, step - 10, step - 10, 5);
      bCtx.fill();
      bCtx.strokeStyle = '#606060';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(x + 12, y + 12, step - 24, step - 24);

      // Sleek low-roughness metallic reflection (0.16 - 0.28) so plasma blades gleam on the deck
      const rv = 42 + Math.floor(rng() * 28);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.beginPath();
      rCtx.roundRect(x + 5, y + 5, step - 10, step - 10, 5);
      rCtx.fill();
    }
  }

  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.5, 9);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedTitaniumDeckMaps = {
    map: setup(aCanvas, true),
    bumpMap: setup(bCanvas, false),
    roughnessMap: setup(rCanvas, false),
  };
  return cachedTitaniumDeckMaps;
}

/**
 * Swirling Banded Sapphire-Teal Gas/Ice Giant Planet texture for the Orbital Bridge Vista.
 */
export function getSpacePlanetTexture(): THREE.CanvasTexture {
  if (cachedPlanetTex) return cachedPlanetTex;

  const w = 512;
  const h = 256;
  const rng = mulberry32(4177);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#0f2547');
  grad.addColorStop(0.22, '#1d4d7c');
  grad.addColorStop(0.42, '#2a7f9e');
  grad.addColorStop(0.55, '#6ecbe0');
  grad.addColorStop(0.7, '#1f5482');
  grad.addColorStop(0.86, '#263868');
  grad.addColorStop(1.0, '#0c1934');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Flowing atmospheric cloud belts & storm eddies
  for (let i = 0; i < 65; i++) {
    const y = rng() * h;
    const bandH = 3 + rng() * 14;
    const bright = rng() > 0.45;
    ctx.fillStyle = bright
      ? `rgba(186, 236, 255, ${0.08 + rng() * 0.16})`
      : `rgba(12, 24, 52, ${0.12 + rng() * 0.18})`;
    ctx.fillRect(0, y, w, bandH);
  }
  for (let i = 0; i < 18; i++) {
    const x = rng() * w;
    const y = 30 + rng() * (h - 60);
    const rx = 18 + rng() * 44;
    const ry = 6 + rng() * 14;
    const sg = ctx.createRadialGradient(x, y, 2, x, y, rx);
    sg.addColorStop(0, 'rgba(224, 248, 255, 0.36)');
    sg.addColorStop(1, 'rgba(224, 248, 255, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedPlanetTex = tex;
  return tex;
}

/**
 * Rich Deep-Space Cosmic Nebula & Starfield Backdrop Texture.
 */
export function getNebulaBackdropTexture(): THREE.CanvasTexture {
  if (cachedNebulaTex) return cachedNebulaTex;

  const w = 1024;
  const h = 512;
  const rng = mulberry32(7731);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Deep midnight-indigo void base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#030612');
  bg.addColorStop(0.5, '#070f24');
  bg.addColorStop(1, '#040914');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Sweeping cosmic nebula clouds (emerald-teal, cobalt-indigo & subtle golden-violet dust)
  const clouds = [
    {x: 240, y: 210, r: 240, c: 'rgba(16, 185, 129, 0.16)'},
    {x: 560, y: 170, r: 290, c: 'rgba(56, 189, 248, 0.18)'},
    {x: 780, y: 260, r: 260, c: 'rgba(99, 102, 241, 0.2)'},
    {x: 420, y: 310, r: 220, c: 'rgba(139, 92, 246, 0.16)'},
    {x: 680, y: 140, r: 170, c: 'rgba(250, 204, 21, 0.1)'},
  ];
  for (const cl of clouds) {
    const g = ctx.createRadialGradient(cl.x, cl.y, 12, cl.x, cl.y, cl.r);
    g.addColorStop(0, cl.c);
    g.addColorStop(1, 'rgba(3, 6, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Crisp multi-tinted distant stars
  for (let i = 0; i < 420; i++) {
    const sx = rng() * w;
    const sy = rng() * h;
    const sr = 0.6 + rng() * 1.9;
    const pick = rng();
    ctx.fillStyle =
      pick < 0.6
        ? `rgba(224, 242, 254, ${0.4 + rng() * 0.6})`
        : pick < 0.85
          ? `rgba(167, 243, 208, ${0.45 + rng() * 0.55})`
          : `rgba(254, 240, 138, ${0.5 + rng() * 0.5})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedNebulaTex = tex;
  return tex;
}

/**
 * Generates a rich procedural equirectangular reflection environment texture
 * tailored to the active lighting mode so metallic PBR shaders (plate armor,
 * blades, hilts) reflect crisp sky gradients, bright sun/moon specular hotspots,
 * warm torchlight bounce, and cool stone horizon bands.
 */
export function createReflectiveEnvTexture(
  lightingMode: LightingMode,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palette =
    lightingMode === 'noon'
      ? {
          zenith: '#7bb6eb',
          horizon: '#f5efe2',
          ground: '#4a4339',
          sunColor: '#ffffff',
          sunGlow: '#fff4cc',
          sunPos: [0.68, 0.24],
          torchGlow: 'rgba(255, 196, 112, 0.35)',
        }
      : lightingMode === 'sunset'
        ? {
            zenith: '#9db4cc',
            horizon: '#f5e4c3',
            ground: '#4a4136',
            sunColor: '#ffffff',
            sunGlow: '#ffe7b3',
            sunPos: [0.22, 0.28],
            torchGlow: 'rgba(255, 214, 150, 0.42)',
          }
        : lightingMode === 'midnight'
          ? {
              zenith: '#0c1833',
              horizon: '#355080',
              ground: '#1e2430',
              sunColor: '#e6f0ff',
              sunGlow: '#8db5ff',
              sunPos: [0.64, 0.28],
              torchGlow: 'rgba(255, 160, 62, 0.65)',
            }
          : {
              zenith: '#8c9ca6',
              horizon: '#cad4da',
              ground: '#4b5257',
              sunColor: '#ffffff',
              sunGlow: '#dce6ec',
              sunPos: [0.55, 0.3],
              torchGlow: 'rgba(255, 190, 96, 0.45)',
            };

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0.0, palette.zenith);
  skyGrad.addColorStop(0.46, palette.horizon);
  skyGrad.addColorStop(0.54, palette.ground);
  skyGrad.addColorStop(1.0, '#181512');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Bright studio-like specular key highlight (Sun / Moon)
  const sx = w * palette.sunPos[0];
  const sy = h * palette.sunPos[1];
  const sunGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 62);
  sunGrad.addColorStop(0, palette.sunColor);
  sunGrad.addColorStop(0.22, palette.sunGlow);
  sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sx, sy, 62, 0, Math.PI * 2);
  ctx.fill();

  // Secondary rim highlight for crisp metallic edge separation
  const rx = w * ((palette.sunPos[0] + 0.5) % 1);
  const ry = h * 0.34;
  const rimGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, 54);
  rimGrad.addColorStop(0, 'rgba(220, 238, 255, 0.72)');
  rimGrad.addColorStop(1, 'rgba(220, 238, 255, 0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(rx, ry, 54, 0, Math.PI * 2);
  ctx.fill();

  // Warm torch bounce pools along the horizon for glowing reflections on plate armor
  for (const tx of [0.16, 0.42, 0.84]) {
    const gx = w * tx;
    const gy = h * 0.52;
    const tGrad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 44);
    tGrad.addColorStop(0, palette.torchGlow);
    tGrad.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
