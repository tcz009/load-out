/**
 * Measures eyes the way a viewer reads them. It draws each eye in plain numbers from where a camera would be, tells iris,
 * white and lid apart, and says where the iris sits in the opening. Works in Node, with no browser and no pictures.
 */
import * as T from 'three';

/** One eye of a finished model, in the model's own metres. `half` is half the opening, `iris` where the iris sits at rest. */
export interface EyeAt { iris: [number, number]; at: [number, number]; half: [number, number]; radius: number }
/** How the eyes are turned while measuring. Drawn eyes slide by `slide` metres, real balls turn by `turn` radians. */
export interface EyePose { slide?: [T.Vector2, T.Vector2]; turn?: [T.Vector2, T.Vector2]; shapes?: Record<string, number> }
export interface EyeSeen {
  /** Iris middle off the middle of the opening, as a share of half its width: plus is towards the nose. */ inward: number;
  /** White on the nose side and on the outer side, as a share of the opening's width. */ nose: number; outer: number;
  /** Share of the iris height hidden at the top and at the bottom. */ lidTop: number; lidBottom: number;
  /** Share of the opening that is iris. */ iris: number;
  /** White seen above and below the iris, as a share of the opening's height. */ above: number; below: number;
  /** Share of the eye that shows through its lid instead of under it. */ through: number;
  /** Height of the opening over its width. */ open: number; pixels: number;
}
const N = 160;

/** Front faces only, nearest first. `pick` says what each point of the surface is. */
export function drawEye(model: T.Object3D, middle: T.Vector3, half: number, camera: T.Vector3, kind: (mesh: T.SkinnedMesh, a: number, b: number, c: number, rest: T.Vector3, toCamera: T.Vector3) => 0 | 1 | 2 | 3): Uint8Array {
  const ahead = middle.clone().sub(camera).normalize(), side = new T.Vector3().crossVectors(ahead, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(side, ahead), reach = half * 1.7, far = middle.distanceTo(camera);
  const what = new Uint8Array(N * N), depth = new Float32Array(N * N).fill(Infinity), p = new T.Vector3(), rest = new T.Vector3(), back = new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh) || /_Far/.test(o.name) || /_Far/.test(o.parent?.name ?? '')) return;
    const at = o.geometry.getAttribute('position'), index = o.geometry.index!, X = new Float32Array(at.count), Y = new Float32Array(at.count), Z = new Float32Array(at.count), near = new Uint8Array(at.count);
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i); if (Math.abs(p.y - middle.y) > 0.2) continue;
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).sub(camera); const d = p.dot(ahead), k = far / d;
      X[i] = ((p.dot(side) * k) / reach + 1) * N / 2; Y[i] = ((p.dot(up) * k) / reach + 1) * N / 2; Z[i] = d; near[i] = d > 0 ? 1 : 0;
    }
    for (let t = 0; t < index.count; t += 3) {
      const a = index.getX(t), b = index.getX(t + 1), c = index.getX(t + 2); if (!near[a] || !near[b] || !near[c]) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(X[a], X[b], X[c]) - 0.5)), x1 = Math.min(N - 1, Math.floor(Math.max(X[a], X[b], X[c]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(Y[a], Y[b], Y[c]) - 0.5)), y1 = Math.min(N - 1, Math.floor(Math.max(Y[a], Y[b], Y[c]) - 0.5)); if (x0 > x1 || y0 > y1) continue;
      const area = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]); if (area <= 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5, u = ((X[b] - px) * (Y[c] - py) - (X[c] - px) * (Y[b] - py)) / area, v = ((X[c] - px) * (Y[a] - py) - (X[a] - px) * (Y[c] - py)) / area, w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue; const d = u * Z[a] + v * Z[b] + w * Z[c], i = y * N + x; if (d >= depth[i]) continue; depth[i] = d;
        rest.set(0, 0, 0); for (const [n, s] of [[a, u], [b, v], [c, w]] as const) rest.addScaledVector(p.fromBufferAttribute(at, n), s);
        what[i] = kind(o, a, b, c, rest, back.copy(camera).sub(rest).normalize());
      }
    }
  });
  return what; // 0 anything else, 1 white, 2 iris, 3 lid
}

/** What the picture of one eye says. `noseIsRight` when the nose is to the right in the picture. */
export function readEye(what: Uint8Array, noseIsRight: boolean, wide: number, reach: number): EyeSeen {
  let n = 0, iris = 0, x0 = N, x1 = -1, y0 = N, y1 = -1, sx = 0, sy = 0; const col = new Uint16Array(N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = what[y * N + x]; if (k !== 1 && k !== 2) continue; n++; col[x]++; if (y < y0) y0 = y; if (y > y1) y1 = y; if (k === 2) { iris++; sx += x; sy += y; } }
  for (let x = 0; x < N; x++) if (col[x] > 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const none = { inward: 0, nose: 0, outer: 0, lidTop: 1, lidBottom: 1, iris: 0, above: 0, below: 0, through: 0, open: 0, pixels: n }; if (!iris || x1 <= x0) return none;
  // Up each column the eye is one piece. A second piece, cut off by lid, is the ball coming through.
  let loose = 0; for (let x = 0; x < N; x++) { let run = 0, longest = 0, all = 0, lid = false; for (let y = 0; y < N; y++) { const k = what[y * N + x]; if (k === 1 || k === 2) { if (lid) { run = 0; lid = false; } run++; all++; longest = Math.max(longest, run); } else if (k === 3 && all) lid = true; } loose += all - longest; }
  // Across the middle of the iris, white to each side of it.
  let ix0 = N, ix1 = -1, iy0 = N, iy1 = -1; const row = Math.round(sy / iris), column = Math.round(sx / iris);
  for (let x = 0; x < N; x++) for (let y = row - 3; y <= row + 3; y++) if (what[y * N + x] === 2) { ix0 = Math.min(ix0, x); ix1 = Math.max(ix1, x); }
  for (let y = 0; y < N; y++) for (let x = column - 3; x <= column + 3; x++) if (what[y * N + x] === 2) { iy0 = Math.min(iy0, y); iy1 = Math.max(iy1, y); }
  const span = x1 - x0 + 1, tall = y1 - y0 + 1, left = (ix0 - x0) / span, right = (x1 - ix1) / span, dots = (wide * 2 / reach) * (N / 2), middle = (ix0 + ix1) / 2, off = (middle - (x0 + x1) / 2) / (span / 2);
  return { inward: noseIsRight ? off : -off, nose: noseIsRight ? right : left, outer: noseIsRight ? left : right, lidTop: Math.max(0, 1 - (iy1 - row) / (dots / 2)), lidBottom: Math.max(0, 1 - (row - iy0) / (dots / 2)), iris: iris / n, above: (y1 - iy1) / tall, below: (iy0 - y0) / tall, through: loose / n, open: tall / span, pixels: n };
}

/** What is wrong with a pair of eyes, in plain words; nothing when they are right. The numbers are explained in README.md under "Eyes". */
export interface Judged { /** An approved face at rest from the same place: eyes may never look worse than that. Leave out for a new person, who has to be made straight. */ approved?: readonly [EyeSeen, EyeSeen]; /** Looking at whoever is watching, not off to a side. */ atYou?: boolean }
export const LIMITS = { extra: 0.008, wall: 0.03, least: 0.05, most: 0.15, apart: 0.05, corner: 0.015, white: 0.5, stare: 0.12, through: 0.02 };
export function faults(seen: readonly [EyeSeen, EyeSeen], { approved, atYou = true }: Judged = {}): string[] {
  const out: string[] = [], mean = (e: readonly [EyeSeen, EyeSeen]) => (e[0].inward + e[1].inward) / 2, L = LIMITS, in_ = mean(seen);
  if (approved ? in_ > Math.max(L.most, mean(approved) + L.extra) : in_ > L.most || seen.some((e) => atYou && e.inward > L.most)) out.push('cross-eyed');
  if (in_ < (approved ? Math.min(L.wall, mean(approved)) : L.wall)) out.push('wall-eyed');
  if (atYou && !approved && Math.abs(seen[0].inward - seen[1].inward) > L.apart) out.push('eyes disagree');
  if (atYou && seen.some((e) => e.nose < L.corner)) out.push('iris in the corner');
  if (seen.some((e, i) => 1 - e.iris > Math.max(L.white, approved ? 1 - approved[i].iris + 0.04 : 0))) out.push('too much white');
  if (seen.some((e, i) => Math.min(e.above, e.below) > Math.max(L.stare, approved ? Math.min(approved[i].above, approved[i].below) + 0.02 : 0))) out.push('startled: white all round');
  if (seen.some((e) => e.through > L.through)) out.push('eye through the lid');
  return out;
}
/** Seconds of one eye's place, 60 to a second: never moving is a dead stare, drifting is as bad. */
export function stareFaults(x: readonly number[], half: number): string[] {
  let jumps = 0, still = 0, moving = false; for (let i = 1; i < x.length; i++) { const v = (Math.abs(x[i] - x[i - 1]) / half) * 60; if (v < 0.1) { still++; moving = false; } else if (v > 0.4 && !moving) { jumps++; moving = true; } }
  const out: string[] = []; if (jumps < x.length / 60 / 6) out.push('dead stare'); if (still < x.length * 0.6) out.push('restless eyes'); return out;
}
