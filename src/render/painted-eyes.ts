import * as THREE from 'three';
import type { LiveFace } from './jim-skin';

/**
 * Six of the crew have their irises painted into the face picture, so their eyes could not move. This takes a straight-on
 * copy of each painted eye once, from the person's own picture, and the skin then slides that copy. No model or picture changes.
 */
/** For each eye, their left first: iris, middle and half size in metres; then the size of the iris. tests/crew-eyes.test.ts measures these off the models.
 *  `shine`: how dull a place may be and still count as eye. Terry's irises run into the dull corner, so Terry's goes furthest. */
export const PAINTED: Record<string, { eyes: NonNullable<LiveFace['eyes']>; radius: number; shine?: readonly [number, number] }> = {
  Terry_Head: { eyes: [[0.03988, 1.64336, 0.04948, 1.64288, 0.02335, 0.01778], [-0.04036, 1.64336, -0.04468, 1.64288, 0.02517, 0.01778]], radius: 0.01134, shine: [0.6, 0.88] },
  Maya_Head: { eyes: [[0.05627, 1.48758, 0.06301, 1.48662, 0.03223, 0.01982], [-0.05627, 1.48758, -0.06301, 1.48662, 0.03223, 0.01982]], radius: 0.01655 },
  Lee_Head: { eyes: [[0.05934, 1.7228, 0.06705, 1.7218, 0.03342, 0.02071], [-0.05404, 1.7223, -0.05994, 1.7236, 0.03302, 0.02152]], radius: 0.01631 },
  Sam_Head: { eyes: [[0.04783, 1.59556, 0.05162, 1.59367, 0.02889, 0.02226], [-0.04783, 1.59556, -0.05162, 1.59367, 0.02889, 0.02226]], radius: 0.01373 },
  DJ_Head: { eyes: [[0.06076, 1.41802, 0.0682, 1.41802, 0.03148, 0.02361], [-0.0577, 1.41802, -0.06776, 1.41889, 0.03366, 0.02404]], radius: 0.01705, shine: [0.34, 0.48] },
  Rigger_Head: { eyes: [[0.05151, 1.48767, 0.05868, 1.48677, 0.03001, 0.02016], [-0.05017, 1.48812, -0.05465, 1.48633, 0.02822, 0.02016]], radius: 0.01631 },
};
/** The copy reaches this far past the opening, so an iris can slide without running off it. */
const SPREAD = 1.3, WIDE = 160, SHINE = [0.2, 0.32] as const; // eyes are the only shiny part of a face

/** One straight-on picture of both eyes side by side, their left first. Where it shows anything but eye, it is see-through. */
export function copyEyes(geometry: THREE.BufferGeometry, blink: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, eyes: NonNullable<LiveFace['eyes']>, colour: Sheet, rough: Sheet, shine: readonly [number, number] = SHINE): Uint8ClampedArray {
  const out = new Uint8ClampedArray(WIDE * 2 * WIDE * 4), depth = new Float32Array(WIDE * 2 * WIDE).fill(-Infinity), at = geometry.getAttribute('position'), uv = geometry.getAttribute('uv'), index = geometry.index!;
  const moves = (i: number) => Math.hypot(blink.getX(i), blink.getY(i), blink.getZ(i)) > 0.0012;
  for (let t = 0; t < index.count; t += 3) {
    const v = [index.getX(t), index.getX(t + 1), index.getX(t + 2)], k = at.getX(v[0]) > 0 ? 0 : 1, e = eyes[k]; if (Math.abs(at.getX(v[0]) - e[2]) > e[4] * 2 || Math.abs(at.getY(v[0]) - e[3]) > e[5] * 3 || v.some(moves)) continue;
    const X = v.map((i) => ((at.getX(i) - e[2]) / (e[4] * SPREAD) + 1) * WIDE / 2), Y = v.map((i) => ((at.getY(i) - e[3]) / (e[4] * SPREAD) + 1) * WIDE / 2), area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (area <= 1e-6) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(...Y) - 0.5)); y <= Math.min(WIDE - 1, Math.max(...Y) - 0.5); y++) for (let x = Math.max(0, Math.ceil(Math.min(...X) - 0.5)); x <= Math.min(WIDE - 1, Math.max(...X) - 0.5); x++) {
      const px = x + 0.5, py = y + 0.5, a = ((X[1] - px) * (Y[2] - py) - (X[2] - px) * (Y[1] - py)) / area, b = ((X[2] - px) * (Y[0] - py) - (X[0] - px) * (Y[2] - py)) / area, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue;
      const z = a * at.getZ(v[0]) + b * at.getZ(v[1]) + c * at.getZ(v[2]), i = y * WIDE * 2 + x + k * WIDE; if (z <= depth[i]) continue; depth[i] = z;
      const u = a * uv.getX(v[0]) + b * uv.getX(v[1]) + c * uv.getX(v[2]), w = a * uv.getY(v[0]) + b * uv.getY(v[1]) + c * uv.getY(v[2]);
      for (let n = 0; n < 3; n++) out[i * 4 + n] = taste(colour, u, w, n);
      out[i * 4 + 3] = 255 * (1 - THREE.MathUtils.smoothstep(taste(rough, u, w, 1), shine[0] * 255, shine[1] * 255));
    }
  }
  return out;
}
export interface Sheet { data: Uint8ClampedArray; width: number; height: number }
function taste(s: Sheet, u: number, v: number, n: number): number {
  const x = Math.min(s.width - 1.001, Math.max(0, u * s.width - 0.5)), y = Math.min(s.height - 1.001, Math.max(0, v * s.height - 0.5)), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p: number, q: number) => s.data[(q * s.width + p) * 4 + n];
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}

export interface PaintedFace { eyes: NonNullable<LiveFace['eyes']>; radius: number; shine: readonly [number, number]; copy: THREE.DataTexture }
const made = new WeakMap<THREE.Material, PaintedFace | null>();
/** The moving copy of somebody's painted eyes, made once and shared. Null for anybody else, or where no picture can be read. */
export function paintedEyes(mesh: THREE.Mesh, material: THREE.MeshStandardMaterial): PaintedFace | null {
  const known = made.get(material); if (known !== undefined) return known;
  const face = PAINTED[material.name], n = mesh.morphTargetDictionary?.blink, blink = n === undefined ? undefined : mesh.geometry.morphAttributes.position?.[n]; if (!face || !blink) return null; // the light figure has no lids: the full one is asked first
  const colour = pixels(material.map), rough = pixels(material.roughnessMap); let result: PaintedFace | null = null;
  if (colour && rough) {
    const copy = new THREE.DataTexture(copyEyes(mesh.geometry, blink, face.eyes, colour, rough, face.shine), WIDE * 2, WIDE); copy.colorSpace = THREE.SRGBColorSpace; copy.magFilter = copy.minFilter = THREE.LinearFilter; copy.needsUpdate = true; result = { shine: SHINE, ...face, copy };
  }
  made.set(material, result); return result;
}
function pixels(map: THREE.Texture | null): Sheet | null {
  const image = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined; if (!image?.width || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; const pen = canvas.getContext('2d', { willReadFrequently: true }); if (!pen) return null;
  pen.drawImage(image, 0, 0); return pen.getImageData(0, 0, image.width, image.height);
}

/**
 * Slides the painted iris. Where it was, the white beside it is carried in; where it goes, the copy is laid on. Nothing at
 * all is touched while the eyes are at rest, and only the shiny eyeball is ever painted, so lids, lashes and hair stay in front.
 */
export const PAINTED_EYES = `
{ bool left = vRest.x > 0.0; vec4 at = left ? liveAt[0] : liveAt[1]; vec2 slide = left ? liveSlide[0] : liveSlide[1], size = left ? liveSize[0] : liveSize[1];
  vec2 gone = (vRest.xy - at.xy) / liveIris.x, come = gone - slide / liveIris.x; float inside = length((vRest.xy - at.zw) / size);
  if (dot(slide, slide) > 1e-12 && inside < 1.02) {
    float ball = 1.0 - smoothstep(liveShine.x, liveShine.y, roughnessFactor);
    // How far out in the old iris this point is decides how much white it needs; the white comes from just past the rim, sideways, clear of lid and lash.
    float was = 1.0 - smoothstep(1.08, 1.2, length(gone)), now = 1.0 - smoothstep(1.0, 1.1, length(come));
    vec2 past = vec2((slide.x > 0.0 ? -1.0 : 1.0) * sqrt(max(0.0, 1.5 - gone.y * gone.y)), gone.y); vec4 white = texture2D(liveCopy, paintedAt(at.xy + past * liveIris.x, at, size, left));
    // A narrow corner has no clear white to give: then it comes from the other side of the iris, or from the level of its middle.
    vec4 far = texture2D(liveCopy, paintedAt(at.xy + vec2(-past.x, past.y) * liveIris.x, at, size, left)), low = texture2D(liveCopy, paintedAt(at.xy + vec2(at.z > at.x ? 1.25 : -1.25, 0.0) * liveIris.x, at, size, left));
    white = mix(mix(low, far, smoothstep(0.6, 0.95, far.a)), white, smoothstep(0.6, 0.95, white.a));
    vec2 from = at.xy + come * liveIris.x; vec4 iris = texture2D(liveCopy, paintedAt(from, at, size, left)), twin = texture2D(liveCopy, paintedAt(vec2(2.0 * at.x - from.x, from.y), at, size, left));
    iris = mix(twin, iris, smoothstep(0.6, 0.95, iris.a)); // where hair or lid lay over it, its other half
    float known = smoothstep(0.3, 0.8, iris.a); // under a lid nothing is known of the iris: leave what is there, or a white sliver shows
    vec3 seen = mix(diffuseColor.rgb, white.rgb, was * smoothstep(0.6, 0.95, white.a) * (1.0 - now * (1.0 - smoothstep(0.85, 1.0, known)))); seen = mix(seen, iris.rgb, now * known);
    diffuseColor.rgb = mix(diffuseColor.rgb, seen, ball); } }`;
export const PAINTED_PARTS = `
varying vec3 vRest; uniform vec4 liveAt[2]; uniform vec2 liveSize[2]; uniform vec2 liveIris; uniform vec2 liveShine; uniform vec2 liveSlide[2]; uniform sampler2D liveCopy;
vec2 paintedAt(vec2 p, vec4 at, vec2 size, bool left) { vec2 q = clamp((p - at.zw) / (size.x * ${SPREAD.toFixed(2)}) * 0.5 + 0.5, 0.01, 0.99); return vec2((q.x + (left ? 0.0 : 1.0)) * 0.5, q.y); }`;
