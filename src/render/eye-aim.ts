import * as THREE from 'three';

/**
 * Where everybody's eyes point, in the game and in films. Every finished face was made with its eyes turned in a little
 * (see "Eyes" in scripts/crew-3d/README.md), so aiming each eye by itself at a near thing crosses them. Here both eyes
 * always turn together, never further in than the face was made, and ease up to their limit instead of hitting it.
 */

/** Eyes that ease out while somebody looks at you. `jim`: Tommy chose it on 30 December, from two pictures of him.
 *  `on`: the people in EASED, whose painted eyes can then move too. OFF until Tommy has said yes to their picture sheet.
 *  Lee, Sam, Jake, the medic and the sound man are not in it: nobody can see the difference on them, so they stay as approved. */
export const NEW_EYES = { jim: true, on: false };
/** By the name of the face's material. */
export const EASED: readonly string[] = ['Terry_Head', 'Maya_Head', 'Rigger_Head', 'DJ_Head', 'Colin_Head', 'Rosa_Head'];

/** Eyes as they were made. `inward`: how far each iris sits towards the nose at rest, as a share of half the opening, their left first.
 *  `half`: what moves an iris by half the opening, in the unit this person's eyes are moved in (radians for a ball, metres for a drawn eye). */
export interface EyeBuild { inward: readonly [number, number]; half: number }
/** Jim's are real balls, six degrees in at rest. */
export const JIM_EYES: EyeBuild = { inward: [0.28, 0.28], half: 1 / 1.05 };

/** Looking at you, an iris sits no further in than this. The best looking of the approved faces are under it at rest. */
export const STRAIGHT = 0.2;
/** Furthest the eyes go by themselves, as a share of half the opening: to a side, up and down. The head does the rest. */
export const FURTHEST = { side: 0.35, up: 0.21, down: 0.21 };
/** Radians to a share of half the opening, the same for everybody: measured on Jim. */
export const PER_RADIAN = 1.05;

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
/** As asked for up to seven tenths of the way, then slower and slower towards the limit. */
export function softLimit(value: number, most: number): number {
  const free = most * 0.7, over = Math.abs(value) - free; if (over <= 0) return value;
  return Math.sign(value) * (free + (most - free) * Math.tanh(over / (most - free)));
}

/** What the eyes are asked for: a side (plus is their left) and up, as shares of half the opening; how much they mean it, 0 at rest and 1 looking at somebody; how far away that is, in metres. */
export interface Look { side: number; up: number; keen: number; away?: number }
/** How far each eye moves from rest, in the person's own unit: x to their left, y up. Nought in, nought out: an approved face at rest is not touched. */
export function aimEyes(build: EyeBuild, look: Look, left: THREE.Vector2, right: THREE.Vector2, eased = NEW_EYES.on): void {
  const side = softLimit(look.side, FURTHEST.side), up = softLimit(look.up, look.up > 0 ? FURTHEST.up : FURTHEST.down);
  // Eyes made turned in come out to where they look straight. Something right under their nose is the one time turned in is right.
  const ease = eased ? Math.max(smooth(look.keen), smooth(Math.abs(side) / 0.3)) * smooth(((look.away ?? 9) - 0.4) / 0.8) : 0;
  const out = (i: 0 | 1) => Math.max(0, build.inward[i] - STRAIGHT) * ease;
  left.set((side + out(0)) * build.half, up * build.half); right.set((side - out(1)) * build.half, up * build.half);
}

const IN = new THREE.Matrix4(), TO = new THREE.Vector3();
/** What to ask of the eyes to look at a place in the world. `head` is the head as it is now, `ahead` how the head bone was turned when the face looked along +Z, `middle` the point between the eyes in the head's own space. */
export function lookAt(target: THREE.Vector3, head: THREE.Matrix4, ahead: THREE.Quaternion, middle: THREE.Vector3): Look & { yaw: number } {
  TO.copy(target).applyMatrix4(IN.copy(head).invert()).sub(middle).applyQuaternion(ahead); const away = TO.length() || 1, yaw = Math.atan2(TO.x, TO.z);
  return { side: yaw * PER_RADIAN, up: Math.asin(TO.y / away) * PER_RADIAN, keen: 1, away: away * head.getMaxScaleOnAxis(), yaw };
}
