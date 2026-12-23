/**
 * Materials built on photo-scanned textures (see public/CREDITS.md).
 *
 * Textures load in the background and are cached, so switching arenas never
 * blanks the scene.
 */
import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {seededRandom} from './sculpt';

const BASE = (import.meta as any).env.BASE_URL as string;
const loader = new THREE.TextureLoader();
const cache = new Map<string, THREE.Texture>();

function texture(file: string, color: boolean): THREE.Texture {
  let tex = cache.get(file);
  if (!tex) {
    tex = loader.load(`${BASE}textures/${file}.jpg`);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (color) tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(file, tex);
  }
  return tex;
}

export type Surface = 'wall' | 'trim' | 'paving' | 'dirt' | 'timber' | 'leather';

/** Color, normal, occlusion and roughness maps for a scanned surface. */
export function scanned(
  name: Surface,
  options: THREE.MeshStandardMaterialParameters & {relief?: number} = {},
): THREE.MeshStandardMaterial {
  const {relief = 1, ...rest} = options;
  const arm = texture(`${name}_arm`, false);
  return new THREE.MeshStandardMaterial({
    map: texture(`${name}_diff`, true),
    normalMap: texture(`${name}_nor`, false),
    normalScale: new THREE.Vector2(relief, relief),
    aoMap: arm,
    roughnessMap: arm,
    metalness: 0,
    vertexColors: true,
    ...rest,
  });
}

let wear: THREE.CanvasTexture | null = null;

/** Smudges and fine scratches, so metal reflections break up naturally. */
function metalWear(): THREE.CanvasTexture {
  if (wear) return wear;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rng = seededRandom(77);
  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, size, size);
  const wrapped = (x: number, y: number, r: number, draw: (x: number, y: number) => void) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox > -r && x + ox < size + r && y + oy > -r && y + oy < size + r) {
          draw(x + ox, y + oy);
        }
      }
    }
  };
  for (let i = 0; i < 420; i++) {
    const r = 20 + rng() * 120;
    const tone = rng() > 0.5 ? 200 : 70;
    const alpha = 0.05 + rng() * 0.09;
    wrapped(rng() * size, rng() * size, r, (x, y) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${tone},${tone},${tone},${alpha})`);
      g.addColorStop(1, `rgba(${tone},${tone},${tone},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
  }
  for (let i = 0; i < 900; i++) {
    const angle = rng() * Math.PI;
    const len = 10 + rng() * 70;
    const tone = rng() > 0.4 ? 215 : 60;
    ctx.strokeStyle = `rgba(${tone},${tone},${tone},${0.08 + rng() * 0.22})`;
    ctx.lineWidth = 0.5 + rng() * 0.9;
    wrapped(rng() * size, rng() * size, len, (x, y) => {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      ctx.stroke();
    });
  }
  wear = new THREE.CanvasTexture(canvas);
  wear.wrapS = wear.wrapT = THREE.RepeatWrapping;
  wear.anisotropy = 8;
  return wear;
}

/** Forged metal. Roughness is the average; wear varies it either way. */
export function forged(
  color: THREE.ColorRepresentation,
  roughness: number,
  options: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  const map = metalWear();
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 1,
    roughness: roughness * 2,
    roughnessMap: map,
    bumpMap: map,
    bumpScale: 0.25,
    vertexColors: true,
    ...options,
  });
}

let cloister: Promise<THREE.DataTexture> | undefined;

/** Real abbey cloister used for reflections and soft fill light. */
export function loadCloisterEnvironment(): Promise<THREE.DataTexture> {
  cloister ??= new Promise((resolve, reject) => {
    (new HDRLoader() as any).load(
      `${BASE}env/cloister.hdr`,
      (tex: THREE.DataTexture) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
  return cloister;
}
