import * as THREE from 'three';
import { makeMojoCrew } from '../../barrier/mojo-crew-actor';
import { paintedGeometry, paintedMaterial } from '../../plant/fuse';

/**
 * Crew who have no finished 3D body yet, drawn close enough to talk to. Each is the shared figure (so every job's poses
 * work on it) with a face, hands and clothes made to match their approved picture. When somebody's real 3D body is
 * ready it takes over through crew-cast.ts, and their entry here can go.
 */
export type Hold = 'rest' | 'grip' | 'thumb';
type Crew = ReturnType<typeof makeMojoCrew>;
type Paint = (shape: THREE.BufferGeometry, colour: number, at?: readonly [number, number, number], turn?: readonly [number, number, number]) => THREE.Mesh;
export interface Look {
  skin: number; sleeve: number; cuff: number; trouser: number; boot: number; sole: number; iris: number; brow: number; lips: number;
  /** Wider than the shared figure: 1 is as it is. */
  build: number;
  /** How the brows sit, radians: up at the outside is plus. */
  browTilt: number; browThick: number; nose: number;
  /** Clothes, hat, hair and kit. `body` moves with the trunk and `head` with the head; both share its space. */
  dress(body: Paint, head: Paint): void;
  /** Anything round the top of a leg, in the leg's own space: one long from hip (-.5) to knee (.5). */
  leg?(part: Paint, side: number): void;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ball = (x: number, y: number, z: number, n = 16) => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)).scale(x, y, z);
/** A round bar through the points given. */
const bar = (r: number, ...points: [number, number, number][]) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), points.length * 5, r, 7);
/** A flat strap through the points. */
const strap = (wide: number, thick: number, ...points: [number, number, number][]) => {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => V(...p))), shape = new THREE.Shape([[-wide, -thick], [wide, -thick], [wide, thick], [-wide, thick]].map(([x, y]) => new THREE.Vector2(x / 2, y / 2)));
  return new THREE.ExtrudeGeometry(shape, { steps: points.length * 5, extrudePath: curve, bevelEnabled: false });
};
/** Rings of an upright shape: height, half width, half depth, and how far forward its middle is. */
const lathe = (rows: readonly (readonly [number, number, number, number?])[], n = 22, from = 0, to = Math.PI * 2) => {
  const at: number[] = [], index: number[] = [];
  for (const [y, x, z, f = 0] of rows) for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; at.push(Math.sin(a) * x, y, Math.cos(a) * z + f); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * (n + 1) + i, b = a + n + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
};
/** The same rows with a smooth curve between them. */
const smooth = (rows: readonly (readonly [number, number, number, number?])[]) => new THREE.CatmullRomCurve3(rows.map(([y, x, z]) => V(x, y, z))).getPoints(rows.length * 4).map((v, i, all) => { const f = (i / (all.length - 1)) * (rows.length - 1), a = rows[Math.floor(f)][3] ?? 0, b = rows[Math.min(rows.length - 1, Math.ceil(f))][3] ?? 0; return [v.y, Math.max(0.0005, v.x), Math.max(0.0005, v.z), a + (b - a) * (f % 1)] as const; });
/** An arm or leg one unit long, rounded off so that two meet in a joint. */
const limb = (from: number, to: number, long: number) => {
  const p: THREE.Vector2[] = [], end = (r: number, y: number, s: number) => [1.5, 1.05, 0.6, 0.2].map((a) => new THREE.Vector2(r * Math.cos(a), y + (s * r * Math.sin(a)) / long));
  p.push(...end(from, -0.5, -1), ...end(to, 0.5, 1).reverse()); return new THREE.LatheGeometry(p, 16);
};
const ring = (radius: number, high: number, y: number, long: number) => new THREE.TorusGeometry(radius, 0.008, 5, 20).rotateX(Math.PI / 2).scale(1, high / 0.016 / long, 1).translate(0, y, 0);

/** Middle of the head in the trunk's space: a little larger than life, as Jim's and Maya's are. */
const HEAD = { y: 1.592 } as const;
/** The head from chin to crown, from its middle: height, half width, half depth, how far forward. */
const SKULL = [[-0.152, 0.004, 0.004, 0.034], [-0.149, 0.03, 0.032, 0.034], [-0.139, 0.054, 0.056, 0.03], [-0.12, 0.076, 0.079, 0.023], [-0.095, 0.092, 0.096, 0.015], [-0.065, 0.102, 0.107, 0.009], [-0.03, 0.109, 0.115, 0.004], [0.01, 0.113, 0.12, 0], [0.05, 0.111, 0.119, -0.002], [0.085, 0.099, 0.107, -0.004], [0.115, 0.076, 0.084, -0.005], [0.135, 0.046, 0.052, -0.005], [0.144, 0.004, 0.004, -0.005]] as const;
/** Where the face is at a height and a distance from its middle. */
const front = (x: number, y: number, out = 0) => {
  const h = y - HEAD.y; let i = 0; while (i < SKULL.length - 2 && SKULL[i + 1][0] < h) i++;
  const a = SKULL[i], b = SKULL[i + 1], k = THREE.MathUtils.clamp((h - a[0]) / (b[0] - a[0]), 0, 1), at = (n: 1 | 2 | 3) => a[n] + (b[n] - a[n]) * k;
  return at(3) + at(2) * Math.sqrt(Math.max(0.05, 1 - (x / at(1)) ** 2)) + out;
};

/** A hand from its wrist: fingers along +y, thumb on the +z side, and it closes towards `side`. */
function handShape(hold: Hold, side: number, skin: THREE.Material): THREE.BufferGeometry {
  const g = new THREE.Group(), part = (s: THREE.BufferGeometry) => { const m = new THREE.Mesh(s, skin); g.add(m); };
  part(ball(0.03, 0.03, 0.028)); part(ball(0.019, 0.044, 0.038).translate(0, 0.046, 0));
  for (let i = 0; i < 4; i++) {
    const z = 0.0275 - i * 0.0185, long = [0.93, 1, 0.95, 0.8][i], r = 0.0102 - (i === 3 ? 0.001 : 0);
    if (hold === 'rest') part(bar(r, [0, 0.07, z], [side * 0.006, 0.07 + 0.03 * long, z], [side * 0.02, 0.07 + 0.055 * long, z * 0.94]));
    else part(bar(r, [0, 0.068, z], [side * 0.012, 0.096, z], [side * 0.043, 0.098, z], [side * 0.058, 0.074, z], [side * 0.042, 0.052, z], [side * 0.022, 0.055, z]));
  }
  if (hold === 'rest') part(bar(0.0115, [side * 0.004, 0.022, 0.026], [side * 0.012, 0.05, 0.048], [side * 0.02, 0.079, 0.052]));
  else if (hold === 'grip') part(bar(0.0118, [side * 0.004, 0.024, 0.026], [side * 0.03, 0.042, 0.047], [side * 0.052, 0.074, 0.044]));
  else part(bar(0.0128, [side * 0.006, 0.03, 0.026], [side * 0.013, 0.043, 0.056], [side * 0.013, 0.046, 0.086], [side * 0.012, 0.042, 0.106]));
  return paintedGeometry(g);
}

/** The middle of a closed hand, where whatever it holds runs through, from its wrist in the hand's own space. */
export const PALM = { side: 0.03, along: 0.073 } as const;

export class Portrait {
  readonly actor: Crew['actors'][number];
  /** 0 shut, 1 wide open. */
  open = 0;
  private readonly crew: Crew;
  private readonly paint = paintedMaterial(0.72, 0.02);
  private readonly shapes: THREE.BufferGeometry[] = [];
  private readonly hands: Record<Hold, THREE.BufferGeometry>[];
  private readonly fores: THREE.Mesh[];
  private readonly lids: THREE.Mesh; private readonly jaw: THREE.Mesh; private readonly smile: THREE.Mesh;
  private blink = 1.4;

  constructor(look: Look) {
    this.crew = makeMojoCrew('crew', 1); const actor = this.actor = this.crew.actors[0], torso = actor.root.children[0];
    const keep = (g: THREE.BufferGeometry) => { this.shapes.push(g); return g; }, colours = new Map<number, THREE.MeshStandardMaterial>(), colour = (c: number) => { let m = colours.get(c); if (!m) colours.set(c, m = new THREE.MeshStandardMaterial({ color: c })); return m; };
    const painter = (into: THREE.Object3D): Paint => (shape, c, at, turn) => { const m = new THREE.Mesh(shape, colour(c)); if (at) m.position.set(...at); if (turn) m.rotation.set(...turn); into.add(m); return m; };
    const whole = (fill: (p: Paint) => void) => { const g = new THREE.Group(); fill(painter(g)); const out = keep(paintedGeometry(g)); g.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); return out; };
    const show = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, this.paint); m.castShadow = m.receiveShadow = true; torso.add(m); return m; };
    torso.clear();
    show(whole((p) => { look.dress(p, p); this.face(p, look); }));
    // Eyelids and mouth are apart, as they move. Both are drawn about the point they open from.
    this.lids = show(whole((p) => { for (const s of [-1, 1]) p(ball(0.0305, 0.0305, 0.017), look.skin, [s * 0.043, 0, front(0.043, HEAD.y + 0.002, -0.001)]); })); this.lids.position.y = HEAD.y + 0.002; this.lids.visible = false;
    const my = HEAD.y - 0.075, mz = front(0, my);
    this.smile = show(whole((p) => { p(bar(0.0046, [-0.03, 0.004, front(0.03, my + 0.004) - mz], [-0.015, -0.004, front(0.015, my) - mz], [0.012, -0.004, front(0.012, my) - mz], [0.035, 0.009, front(0.035, my + 0.009) - mz]), look.lips); })); this.smile.position.set(0, my, mz + 0.002);
    this.jaw = show(whole((p) => { p(ball(0.028, 0.0195, 0.012), look.lips); p(ball(0.0245, 0.0165, 0.0125), 0x4a1518, [0, 0, 0.0012]); p(ball(0.021, 0.0052, 0.011), 0xf4f1ea, [0, 0.0095, 0.0032]); p(ball(0.015, 0.006, 0.01), 0xb5575a, [0, -0.0085, 0.0036]); })); this.jaw.position.set(0.002, my - 0.002, mz + 0.001); this.jaw.visible = false;
    const named = (n: string) => actor.root.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && o.name === n), b = look.build, wear = (m: THREE.Mesh, g: THREE.BufferGeometry) => { m.geometry = g; m.material = this.paint; m.receiveShadow = true; };
    const upper = whole((p) => { p(limb(0.062 * b, 0.049 * b, 0.27), look.sleeve); }), fore = whole((p) => { p(limb(0.043 * b, 0.031 * b, 0.27), look.skin); p(ring(0.043 * b, 0.05, -0.36, 0.27), look.cuff); p(ring(0.045 * b, 0.03, -0.25, 0.27), look.cuff); p(ball(0.05 * b, 0.16, 0.05 * b), look.sleeve, [0, -0.46, 0]); });
    for (const m of named('upperArm')) wear(m, upper);
    this.fores = named('forearm'); for (const m of this.fores) wear(m, fore);
    named('thigh').forEach((m, i) => wear(m, whole((p) => { p(limb(0.086 * b, 0.066 * b, 0.38), look.trouser); look.leg?.(p, i ? 1 : -1); })));
    const shin = whole((p) => { p(limb(0.064 * b, 0.062 * b, 0.33), look.trouser); p(ring(0.064 * b, 0.03, 0.44, 0.33), look.trouser); }); for (const m of named('shin')) wear(m, shin);
    const boot = whole((p) => { p(new THREE.BoxGeometry(0.108, 0.028, 0.25), look.sole, [0, 0.014, 0.045]); p(ball(0.056, 0.058, 0.075), look.boot, [0, 0.05, 0.102]); p(ball(0.05, 0.05, 0.1), look.boot, [0, 0.055, 0.03]); p(new THREE.CylinderGeometry(0.05, 0.053, 0.11, 14), look.boot, [0, 0.105, -0.022]); for (const y of [0.09, 0.115, 0.14]) p(bar(0.0035, [-0.022, y, 0.088 - (y - 0.09) * 1.15], [0, y + 0.006, 0.094 - (y - 0.09) * 1.15], [0.022, y, 0.088 - (y - 0.09) * 1.15]), look.sole); }); for (const m of actor.boots) wear(m, boot);
    const skin = colour(look.skin); this.hands = [-1, 1].map((s) => ({ rest: keep(handShape('rest', s, skin)), grip: keep(handShape('grip', s, skin)), thumb: keep(handShape('thumb', s, skin)) }));
    actor.hands.forEach((m, i) => wear(m, this.hands[i].rest)); for (const m of colours.values()) m.dispose(); this.settle();
  }

  private face(p: Paint, look: Look): void {
    const { y } = HEAD, darker = new THREE.Color(look.skin).multiplyScalar(0.86).getHex(), warm = new THREE.Color(look.skin).lerp(new THREE.Color(0xd4503f), 0.26).getHex();
    p(lathe(SKULL, 32), look.skin, [0, y, 0]); p(new THREE.CylinderGeometry(0.05 * look.build, 0.068 * look.build, 0.16, 18), look.skin, [0, 1.405, -0.008]);
    for (const s of [-1, 1]) {
      p(ball(0.014, 0.034, 0.024), look.skin, [s * 0.114, y - 0.008, -0.004]); p(ball(0.006, 0.02, 0.013), warm, [s * 0.1255, y - 0.008, 0.002]);
      const ex = s * 0.043, ey = y + 0.002, ez = front(0.043, ey);
      p(ball(0.0265, 0.0235, 0.0145, 18), 0xfbf8f2, [ex, ey, ez]); p(ball(0.0158, 0.0165, 0.006), look.iris, [ex - s * 0.002, ey - 0.001, ez + 0.0108]); p(ball(0.0085, 0.009, 0.005), 0x140f0d, [ex - s * 0.002, ey - 0.001, ez + 0.0136]); p(ball(0.0034, 0.0034, 0.003), 0xffffff, [ex + 0.004, ey + 0.006, ez + 0.0172]);
      p(bar(0.0036, [ex - s * 0.028, ey + 0.002, ez + 0.003], [ex - s * 0.013, ey + 0.0135, ez + 0.0135], [ex + s * 0.01, ey + 0.0145, ez + 0.012], [ex + s * 0.031, ey + 0.004, ez - 0.002]), 0x2b1b16);
      p(ball(0.0275, 0.0125, 0.0158), look.skin, [ex, ey + 0.0185, ez - 0.0005], [0.25, 0, 0]);
      const by = ey + 0.041, t = look.browTilt; p(bar(look.browThick, [s * 0.017, by - t * 0.022, front(0.017, by, 0.003)], [s * 0.043, by + 0.006 + t * 0.004, front(0.043, by, 0.004)], [s * 0.07, by + t * 0.022 - 0.003, front(0.07, by, 0.003)]), look.brow);
    }
    const n = look.nose; p(ball(0.019 * n, 0.016 * n, 0.021 * n), n > 1.2 ? warm : look.skin, [0, y - 0.03, front(0, y - 0.03, 0.004)]); for (const s of [-1, 1]) p(ball(0.01 * n, 0.009 * n, 0.011 * n), darker, [s * 0.015 * n, y - 0.034, front(0.015, y - 0.034, 0.001)]);
  }

  /** What a hand is doing. The first is the right one. */
  hold(hand: 0 | 1, what: Hold): void { this.actor.hands[hand].geometry = this.hands[hand][what]; }

  /** After every pose: hands go on the ends of the arms. `along` is what a closed hand has hold of, in the actor's own space. */
  settle(along: readonly [THREE.Vector3 | null, THREE.Vector3 | null] = [null, null]): void {
    this.actor.hands.forEach((hand, i) => {
      const fore = V(0, 1, 0).applyQuaternion(this.fores[i].quaternion), given = along[i];
      const z = (given ? given.clone() : V(0, 0.72, 0.7)).normalize(), y = given ? fore.clone().addScaledVector(z, -fore.dot(z)).normalize() : fore; if (!given) z.addScaledVector(y, -z.dot(y)).normalize();
      hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
    });
  }
  /** Where the middle of a closed hand is, in the actor's own space. */
  palm(hand: 0 | 1): THREE.Vector3 { const h = this.actor.hands[hand]; return V((hand ? 1 : -1) * PALM.side, PALM.along, 0).applyQuaternion(h.quaternion).add(h.position); }
  /** Face: blinks by itself, and the mouth goes by `open`. */
  update(dt: number): void {
    this.blink -= dt; if (this.blink < 0) this.blink = 2.2 + Math.random() * 2.6; this.lids.visible = this.blink < 0.11;
    const o = THREE.MathUtils.clamp(this.open, 0, 1); this.jaw.visible = o > 0.06; this.smile.visible = !this.jaw.visible; this.jaw.scale.set(1.08 - 0.24 * o, 0.3 + 0.85 * o, 1); this.jaw.position.y = HEAD.y - 0.073 - 0.008 * o;
  }
  dispose(): void { this.crew.dispose(); this.actor.root.removeFromParent(); for (const g of this.shapes) g.dispose(); this.paint.dispose(); }
}

const TRUNK = [[0.955, 0.152, 0.105], [1.02, 0.15, 0.106], [1.11, 0.17, 0.118], [1.2, 0.186, 0.127], [1.29, 0.2, 0.12], [1.335, 0.172, 0.1], [1.362, 0.105, 0.078], [1.378, 0.066, 0.06]] as const;
const HIPS = [[0.785, 0.03, 0.03], [0.79, 0.135, 0.094], [0.85, 0.158, 0.108], [0.94, 0.152, 0.107], [0.965, 0.146, 0.102]] as const;

/** The rigger, from the approved picture: climbing helmet, short fair hair, black top, full harness. The badge on the helmet is left off. */
export const RIGGER: Look = {
  skin: 0xe6a98a, sleeve: 0x24252a, cuff: 0x2e3036, trouser: 0x6b6a70, boot: 0x1d1d20, sole: 0x2c2c30, iris: 0x8a4a1c, brow: 0x9c7038, lips: 0xb9685c, build: 1, browTilt: 0.35, browThick: 0.0062, nose: 1,
  dress(p) {
    const web = 0x1b1c20, red = 0xc02a2e, steel = 0xb8bec6, amber = 0xe07a28, hemp = 0xb59a6c, y = HEAD.y;
    p(lathe(smooth(TRUNK), 28), 0x24252a); p(lathe(smooth(HIPS), 28), 0x6b6a70); p(bar(0.006, [-0.058, 1.383, 0.02], [-0.036, 1.366, 0.062], [0, 1.36, 0.071], [0.036, 1.366, 0.062], [0.058, 1.383, 0.02]), 0x2e3036);
    // Harness: over the shoulders to a ring on the chest, down to the belt, and round.
    for (const s of [-1, 1]) {
      p(strap(0.05, 0.012, [s * 0.1, 1.33, -0.1], [s * 0.112, 1.374, -0.02], [s * 0.106, 1.342, 0.088], [s * 0.066, 1.25, 0.136], [s * 0.02, 1.178, 0.136]), web);
      p(strap(0.066, 0.008, [s * 0.1, 1.33, -0.096], [s * 0.112, 1.37, -0.02], [s * 0.107, 1.339, 0.084], [s * 0.084, 1.287, 0.122]), red);
      p(strap(0.05, 0.012, [s * 0.1, 1.33, -0.1], [s * 0.05, 1.2, -0.134], [s * 0.02, 1.05, -0.118]), web); p(new THREE.BoxGeometry(0.052, 0.02, 0.014), red, [s * 0.066, 1.25, 0.142], [-0.2, 0, s * 0.55]);
      p(new THREE.TorusGeometry(0.021, 0.0042, 6, 16), steel, [s * 0.158, 0.978, 0.05], [0, s * 1.2, 0]);
    }
    const rows = (up: number, out: number) => [[0.948 - up, 0.158 + out, 0.112 + out], [0.952 + up, 0.158 + out, 0.112 + out]] as const;
    p(lathe(rows(0.034, 0.002)), red); p(lathe(rows(0.024, 0.006)), web); p(new THREE.BoxGeometry(0.052, 0.044, 0.012), steel, [0, 0.95, 0.122]); p(new THREE.BoxGeometry(0.034, 0.026, 0.014), web, [0, 0.95, 0.1225]);
    p(new THREE.BoxGeometry(0.034, 0.21, 0.012), web, [0, 1.075, 0.125], [-0.06, 0, 0]); for (const h of [1.1, 1.112, 1.0]) p(new THREE.BoxGeometry(0.036, 0.005, 0.014), red, [0, h, 0.127], [-0.06, 0, 0]); p(new THREE.TorusGeometry(0.026, 0.0052, 7, 18).scale(1, 1.2, 1), steel, [0, 1.186, 0.146]);
    // On the belt: rope one side, spanner and a clip the other.
    for (const [x, d] of [[0, 0], [0.012, 0.03], [-0.01, 0.05]] as const) p(bar(0.0085, [-0.176 + x, 0.92, 0.036], [-0.2 + x, 0.85, 0.058], [-0.2 + x, 0.73 - d, 0.05], [-0.19 + x, 0.71 - d, 0.02], [-0.196 + x, 0.78, -0.006], [-0.176 + x, 0.92, 0.026]), hemp);
    p(new THREE.CylinderGeometry(0.024, 0.024, 0.05, 10), hemp, [-0.19, 0.865, 0.034]); p(new THREE.TorusGeometry(0.018, 0.004, 6, 14).scale(0.8, 1.6, 1), amber, [0.176, 0.9, 0.05], [0, 1.2, 0]);
    p(new THREE.BoxGeometry(0.03, 0.09, 0.07), web, [0.182, 0.86, -0.01]); p(new THREE.BoxGeometry(0.006, 0.12, 0.016), steel, [0.19, 0.83, 0.05]); p(new THREE.TorusGeometry(0.013, 0.005, 6, 10, 4.6), steel, [0.19, 0.765, 0.05], [0, Math.PI / 2, 0]);
    // Hair, longer at the front on one side, then the helmet with its vents and chin strap.
    p(lathe([[y - 0.03, 0.115, 0.118, -0.006], [y + 0.03, 0.12, 0.126, -0.004], [y + 0.08, 0.108, 0.114, -0.004]], 22, 0.95, Math.PI * 2 - 0.95), 0xb98f56);
    for (const [i, x] of [-0.088, -0.068, -0.046, -0.022, 0.002].entries()) p(bar(0.0125 - i * 0.0011, [x + 0.05, y + 0.082, front(0.02, y + 0.082, 0.004)], [x + 0.014, y + 0.07, front(Math.min(0.09, Math.abs(x + 0.014)), y + 0.07, 0.006)], [x - 0.012, y + 0.046 - i * 0.001, front(Math.min(0.1, Math.abs(x - 0.012)), y + 0.046, 0.006)], [x - 0.022, y + 0.014 + i * 0.008, front(Math.min(0.104, Math.abs(x - 0.022)), y + 0.014, 0.005)]), i % 2 ? 0xd0a463 : 0xc4955a);
    const hat = 0xf2f1ec, rim = y + 0.062;
    p(lathe(smooth([[rim, 0.136, 0.158, 0.004], [rim + 0.012, 0.137, 0.158, 0.003], [rim + 0.04, 0.133, 0.15, 0], [rim + 0.075, 0.115, 0.129, -0.002], [rim + 0.102, 0.083, 0.094, -0.004], [rim + 0.117, 0.042, 0.05, -0.005], [rim + 0.121, 0.001, 0.001, -0.005]]), 36), hat); p(lathe([[rim + 0.004, 0.1, 0.11], [rim - 0.001, 0.134, 0.155, 0.004]], 30), 0x222327); p(lathe([[rim - 0.004, 0.134, 0.156, 0.004], [rim + 0.003, 0.1385, 0.1605, 0.004]], 30), 0x222327);
    for (const x of [-0.034, 0, 0.034]) p(bar(0.0045, [x, rim + 0.05, 0.142 - Math.abs(x) * 0.25], [x * 0.92, rim + 0.093, 0.1 - Math.abs(x) * 0.25], [x * 0.8, rim + 0.117, 0.03], [x * 0.85, rim + 0.106, -0.07]), 0xe2e1dc);
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) p(ball(0.004, 0.012, 0.007), 0x26272b, [s * (0.126 - i * 0.002), rim + 0.05 + i * 0.003, 0.034 - i * 0.026], [0, 0, s * 0.5]); p(ball(0.008, 0.02, 0.022), 0x26272b, [s * 0.132, rim + 0.026, 0.045]);
      p(bar(0.0052, [s * 0.123, rim, 0.05], [s * 0.112, y - 0.04, 0.052], [s * 0.094, y - 0.1, 0.05], [s * 0.05, y - 0.15, 0.052], [0, y - 0.158, 0.058]), web); p(bar(0.0046, [s * 0.126, rim, -0.045], [s * 0.12, y - 0.045, 0.0], [s * 0.096, y - 0.098, 0.046]), web); }
    p(new THREE.BoxGeometry(0.016, 0.026, 0.014), 0x2c2d31, [0.086, y - 0.118, 0.054], [0, 0.7, 0.6]);
    // Freckles.
    for (const [x, h] of [[0.028, -0.026], [0.04, -0.032], [0.052, -0.026], [0.062, -0.034], [0.046, -0.042], [0.034, -0.04], [0.071, -0.027], [0.058, -0.046]]) for (const s of [-1, 1]) p(ball(0.0019, 0.0019, 0.0012, 6), 0xbf7656, [s * x, y + h, front(x, y + h, 0.0035)]);
  },
  leg(p) { p(ring(0.088, 0.045, -0.06, 0.38), 0x1b1c20); p(ring(0.0875, 0.008, -0.13, 0.38), 0xc02a2e); },
};

const wider = (rows: readonly (readonly [number, number, number])[], k: number, out = 0) => rows.map(([y, x, z]) => [y, x * k + out, z * (k + 0.06) + out] as const);
/** Colin, who drives the trucks, from the approved picture: flat cap, big beard, red checked shirt with the sleeves rolled, orange vest. */
export const COLIN: Look = {
  skin: 0xdd9c7b, sleeve: 0xae2a2c, cuff: 0x8c1f22, trouser: 0x4c6a8c, boot: 0xc08a3c, sole: 0x9a7748, iris: 0x96732c, brow: 0x4a3c34, lips: 0xb8705f, build: 1.25, browTilt: -0.3, browThick: 0.0098, nose: 1.65,
  dress(p) {
    const red = 0xae2a2c, black = 0x2a1f20, orange = 0xf07a1e, grey = 0xc3c7cc, tweed = 0x7a7066, hair = 0x6a5a50, y = HEAD.y, k = 1.25;
    p(lathe(smooth(wider(TRUNK, k)), 28), red); p(lathe(smooth(HIPS.map(([h, x, z]) => [h, x * 1.2, z * 1.25] as const)), 28), 0x4c6a8c);
    const wrap = (rows: readonly (readonly [number, number, number])[], open: number) => lathe(rows, 26, open, Math.PI * 2 - open), body = TRUNK.slice(0, 6), at = (h: number, out: number): [number, number, number] => { const i = Math.max(0, body.findIndex((r) => r[0] >= h) - 1), a = body[i], b = body[i + 1], u = (h - a[0]) / (b[0] - a[0]); return wider([[h, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]], k, out)[0] as [number, number, number]; };
    // The checks: dark bands up and across the front of the shirt, and the buttons.
    for (const h of [1.0, 1.07, 1.14, 1.21, 1.28]) p(lathe([at(h - 0.014, 0.0025), at(h + 0.014, 0.0025)], 12, -0.6, 0.6), black);
    for (const x of [-0.052, 0.052]) p(strap(0.026, 0.004, [x, 0.97, 0.146], [x, 1.1, 0.163], [x, 1.2, 0.172], [x * 0.9, 1.29, 0.16]), black); for (const h of [1.02, 1.11, 1.2]) p(ball(0.006, 0.006, 0.004, 8), 0x5b5148, [0, h, at(h, 0.004)[2]]);
    p(wrap([...wider(body, k, 0.013)], 0.42), orange); for (const h of [1.03, 1.13]) p(wrap([at(h - 0.02, 0.0165), at(h + 0.02, 0.0165)], 0.43), grey);
    for (const s of [-1, 1]) { p(strap(0.05, 0.006, [s * 0.15, 1.15, 0.153], [s * 0.158, 1.25, 0.144], [s * 0.15, 1.34, 0.1], [s * 0.14, 1.372, 0.02]), grey); p(strap(0.036, 0.01, [s * 0.066, 1.388, -0.056], [s * 0.09, 1.388, 0.01], [s * 0.066, 1.37, 0.082], [s * 0.03, 1.34, 0.122]), 0x8c1f22); }
    p(new THREE.CylinderGeometry(0.075, 0.09, 0.05, 16), red, [0, 1.375, -0.004]);
    // Hair at the sides, a beard all round the jaw, and a moustache over the top lip.
    p(lathe([[y - 0.05, 0.111, 0.114, -0.006], [y + 0.03, 0.119, 0.124, -0.004], [y + 0.07, 0.113, 0.118, -0.004]], 22, 1.25, Math.PI * 2 - 1.25), 0x87796e);
    p(lathe(smooth([[y - 0.205, 0.004, 0.004, 0.052], [y - 0.196, 0.045, 0.036, 0.05], [y - 0.165, 0.083, 0.07, 0.042], [y - 0.13, 0.104, 0.09, 0.031], [y - 0.1, 0.112, 0.1, 0.019], [y - 0.088, 0.107, 0.096, 0.016]]), 28), hair);
    for (const s of [-1, 1]) { p(bar(0.02, [s * 0.103, y + 0.01, 0.018], [s * 0.103, y - 0.05, 0.03], [s * 0.095, y - 0.1, 0.046], [s * 0.062, y - 0.13, 0.082], [0, y - 0.14, 0.1]), hair); p(bar(0.0135, [s * 0.002, y - 0.052, front(0, y - 0.052, 0.008)], [s * 0.026, y - 0.055, front(0.026, y - 0.055, 0.008)], [s * 0.05, y - 0.068, front(0.05, y - 0.068, 0.007)], [s * 0.066, y - 0.092, front(0.066, y - 0.092, 0.006)]), hair); }
    for (const x of [-0.036, -0.02, -0.004, 0.012, 0.028]) p(bar(0.0055, [x * 1.1, y - 0.143, 0.124 - Math.abs(x) * 0.5], [x, y - 0.168, 0.113 - Math.abs(x) * 0.6], [x * 0.7, y - 0.19, 0.091 - Math.abs(x) * 0.5]), 0x9a8e84);
    // The cap: full at the back, down to a short peak.
    p(lathe(smooth([[y + 0.052, 0.119, 0.13, 0.002], [y + 0.075, 0.131, 0.145, 0.004], [y + 0.105, 0.132, 0.148, 0.006], [y + 0.135, 0.105, 0.122, 0.004], [y + 0.153, 0.05, 0.06, 0], [y + 0.156, 0.002, 0.002, 0]]), 30), tweed);
    p(lathe([[y + 0.054, 0.112, 0.124, 0.002], [y + 0.047, 0.116, 0.168, 0.004], [y + 0.055, 0.12, 0.172, 0.004], [y + 0.084, 0.12, 0.14, 0.006]], 20, -1.15, 1.15), 0x6c6259); p(ball(0.008, 0.005, 0.008, 8), 0x6c6259, [0, y + 0.157, 0]);
  },
};
