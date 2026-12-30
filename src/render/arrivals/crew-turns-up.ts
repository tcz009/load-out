import * as THREE from 'three';
import { walkPhase } from '../../barrier/mojo-motion';
import { actorLimbPose } from '../../living-festival/actor-geometry';
import type { CrewActor, CrewSkin } from '../crew-skin';
import { planWalk, type StepPoint } from '../crew-steps';
import type { Portrait } from './portrait';
import { EndLine, nextBeat, type EndBeat, type Floor } from './beats';

/**
 * The end of a job, with one of the crew instead of Jim. Any job can use it: it needs somebody, their way of turning up,
 * and a line of their own that is already in crew-voices.json. How they come is a Way, so the next one is only a new Way.
 */
export interface Way {
  readonly seconds: number;
  /** Puts them `time` seconds into it and poses them. Called with `seconds` for as long as they stay. */
  place(actor: CrewActor, time: number, dt: number): void;
  /** Where their hands are when they have come, if not at their sides, and where the thumb goes up. Right hand first. */
  readonly hands?: { rest: readonly [THREE.Vector3, THREE.Vector3]; raised: THREE.Vector3; /** Which way the left hand points while it goes on holding something. */ hold: THREE.Vector3 };
}

/** On foot, round the corners of `route`, stopping to face `yaw`. */
export function onFoot(route: readonly StepPoint[], yaw: number, pace?: number): Way & { at(time: number): StepPoint } {
  const [a, b] = route, walk = planWalk(route, Math.atan2(b.x - a.x, b.z - a.z), yaw, pace);
  return { seconds: walk.seconds, at: (time) => walk.at(time), place(actor, time) {
    const f = walk.at(time);
    actor.root.position.set(f.x, 0, f.z); actor.root.rotation.y = f.yaw; actor.pose(walkPhase(f.gone), f.moving, 0, 0);
  } };
}

export type TurnUpStage = 'waiting' | 'coming' | EndBeat;
/** Nobody waits longer than this for Jim to finish, or longer than TRY when nobody is speaking and the line still cannot be had. */
const PATIENCE = 3, TRY = 0.5;

const RAISED = new THREE.Vector3(-0.25, 1.24, 0.33), UP = new THREE.Vector3(0, 1, 0);

/** A plain figure's hand is a round end and nothing more: this closes it and gives it a thumb to put up. */
function plainThumb(actor: CrewActor): (up: number) => void {
  const hand = actor.hands[0], skin = hand.material, fist = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), skin), thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, 0.05, 4, 9), skin);
  fist.scale.set(0.036, 0.043, 0.049); fist.position.set(0.006, 0.012, 0.036); thumb.position.set(0.004, 0.074, 0.03); thumb.rotation.x = -0.14;
  const both = new THREE.Group(); both.add(fist, thumb); both.visible = false; hand.add(both);
  const [x, y, z] = actorLimbPose(1, 0, false).hand, rest = new THREE.Vector3(x, y, z), raised = RAISED;
  return (up) => { both.visible = up > 0.01; if (up <= 0.01) return; const u = up * up * (3 - 2 * up); both.scale.setScalar(0.4 + 0.6 * u); actor.pose(0, false, 0, u, 0, { hands: [raised, rest] }); };
}

export class CrewTurnsUp {
  stage: TurnUpStage = 'waiting';
  /** Seconds into the present stage. */
  wait = 0;
  private time = 0;
  private stood = 0;
  private thumb = 0;
  private plain: ((up: number) => void) | null = null;
  private readonly line: EndLine;

  constructor(readonly actor: CrewActor, private readonly way: Way, private readonly options: { floor: Floor; line: string; /** Their finished 3D body, if they have one and it is here. */ skin?: () => CrewSkin | null; /** Or the figure dressed as them, for as long as there is no such body. */ figure?: Portrait; reducedMotion: boolean; /** Out of sight until they set off, unless the job has them on show already. */ shown?: boolean }) {
    this.line = new EndLine(options.floor, options.line);
    if (!options.shown) actor.root.visible = false;
  }

  start(): void {
    if (this.stage !== 'waiting') return;
    this.actor.root.visible = true; this.go('coming');
    if (this.options.reducedMotion) this.time = this.way.seconds;
  }
  /** Seconds into turning up, for a job that moves something along with them. */
  get elapsed(): number { return this.time; }
  get here(): boolean { return this.stage !== 'waiting' && this.stage !== 'coming'; }
  get over(): boolean { return this.stage === 'staying'; }
  get talking(): boolean { return this.line.on; }

  /** The player has seen enough: they are simply there, and quiet. */
  skip(): void { if (this.over) return; this.line.stop(); this.actor.root.visible = true; this.time = this.way.seconds; this.thumb = 0; this.go('staying'); }

  /** Before whatever draws them, once a frame. */
  update(dt: number): void {
    if (this.stage === 'waiting') return;
    this.wait += dt;
    if (this.stage === 'coming') { this.time = Math.min(this.way.seconds, this.time + dt); if (this.time >= this.way.seconds) this.go('stopped'); }
    else {
      const next = nextBeat(this.stage, this.wait, this.line.on);
      if (next === 'talking') {
        // Only once the line has really been taken, or there is no chance of it.
        this.stood += dt;
        if (this.line.ask() || this.stood > (this.line.held ? PATIENCE : TRY)) this.go('talking');
      } else if (next) this.go(next);
    }
    this.way.place(this.actor, this.time, dt);
    const up = this.stage === 'thumbs up' && this.wait < 2.1 ? 1 : 0;
    this.thumb = this.options.reducedMotion ? up : THREE.MathUtils.clamp(this.thumb + (up ? dt : -dt) / 0.32, 0, 1);
    const skin = this.options.skin?.(), figure = this.options.figure;
    if (skin) skin.thumbsUp = this.thumb;
    else if (figure) {
      if (this.thumb) {
        const u = this.thumb * this.thumb * (3 - 2 * this.thumb), [x, y, z] = actorLimbPose(1, 0, false).hand, set = this.way.hands;
        if (set) figure.actor.pose(0, false, 0, 1, 0, { hands: [set.rest[0].clone().lerp(set.raised, u), set.rest[1]] }); else figure.actor.pose(0, false, 0, u, 0, { hands: [RAISED, new THREE.Vector3(x, y, z)] });
        figure.hold(0, u > 0.35 ? 'thumb' : 'rest'); figure.settle([u > 0.35 ? UP : null, set?.hold ?? null]);
      }
      else if (this.here && !this.way.hands) { figure.hold(0, 'rest'); figure.hold(1, 'rest'); }
      // Loud enough to be a word, and no wider than anybody opens it.
      const want = Math.min(1, Math.max(0, this.line.loud - 0.03) * 5); figure.open += (want - figure.open) * Math.min(1, dt * 22); figure.update(dt);
    } else if (this.thumb || this.plain) (this.plain ??= plainThumb(this.actor))(this.thumb);
  }

  /** Leaving: their voice goes with them. */
  dispose(): void { this.line.stop(); }
  private go(stage: TurnUpStage): void { this.stage = stage; this.wait = 0; }
}
