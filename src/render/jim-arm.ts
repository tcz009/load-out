import * as THREE from 'three';
import type { Side } from './jim-gait';
import { aimBone, turnBone } from './jim-walk';

const FINGERS = new THREE.Vector3(0, 1, 0);
const CURL = [1.2, 1.5, 0.85];
/** The thumb stuck up, read from the middle of Jim's ThumbsUp clip: three joints. */
const THUMB_OUT = [[-0.579, 0.064, 0.339, 0.738], [0.041, -0.071, 0.019, 0.996], [-0.057, -0.057, 0.069, 0.994]].map(([x, y, z, w]) => new THREE.Quaternion(x, y, z, w).normalize());
/** A shut fist: how far the knuckles bend, the most and least the middle joints do, the last joint's share of that, and how far above the palm a fingertip stops, as a part of the bit between its joints. */
const FIST = { knuckle: 1.5, least: 1.3, most: 2.05, last: 0.55, rest: 0.72 };

/** Hand turned so that its thumb and fingers point these two ways, at right angles to each other. */
export function handFrame(thumb: THREE.Vector3, fingers: THREE.Vector3): THREE.Quaternion {
  const y = thumb.clone().normalize(), z = fingers.clone().addScaledVector(y, -fingers.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
}

/** One of Jim's arms, bent so that his hand closes round something. Works on the pose the clips have just made. */
export class JimArm {
  readonly bones: THREE.Object3D[];
  private readonly fingers: { bone: THREE.Object3D; grip: THREE.Quaternion; share: number }[] = [];
  private readonly back: THREE.Quaternion;
  /** Middle of a closed fist, from the wrist joint. */
  private readonly fist: THREE.Vector3;
  private readonly elbow: THREE.Vector3;
  /** Each finger shut on this person's own palm, then the thumb up. */
  private readonly shut: THREE.Quaternion[] = [];

  constructor(private readonly model: THREE.Object3D, side: Side) {
    const bone = (name: string) => model.getObjectByName(`${name}${side}`)!, m = side === 'L' ? 1 : -1;
    // Which way his hand faces, in its own joint: along the fingers, up to the thumb, and out of the palm.
    const thumb = new THREE.Vector3(0.648 * m, 0, -0.762), palm = new THREE.Vector3(-0.762 * m, 0, -0.648);
    this.back = handFrame(thumb, FINGERS).invert();
    this.fist = FINGERS.clone().multiplyScalar(0.088).addScaledVector(palm, 0.034);
    this.elbow = new THREE.Vector3(0.55 * m, -1, -0.35);
    this.bones = ['upper_arm', 'forearm', 'forearm_twist', 'hand'].map(bone);
    for (const [n, name] of ['index', 'middle', 'ring', 'pinky'].entries()) for (const joint of [1, 2, 3]) {
      this.fingers.push({ bone: bone(`${name}${joint}`), share: 1, grip: new THREE.Quaternion().setFromAxisAngle(thumb.clone().multiplyScalar(-m), CURL[joint - 1] + n * 0.03) });
    }
    // Long fingers fold further than short ones before the tips are on the palm.
    for (let f = 0; f < 4; f++) {
      const [a, b] = [this.fingers[f * 3 + 1].bone.position.length(), this.fingers[f * 3 + 2].bone.position.length()], knuckle = FIST.knuckle + f * 0.02; let fold = FIST.least;
      const tip = (t: number) => a * Math.sin(knuckle) + b * (Math.sin(knuckle + t) + Math.sin(knuckle + t * (1 + FIST.last)));
      while (fold < FIST.most && tip(fold) > b * FIST.rest) fold += 0.02;
      for (const bend of [knuckle, fold, fold * FIST.last]) this.shut.push(new THREE.Quaternion().setFromAxisAngle(thumb.clone().normalize().multiplyScalar(-m), bend));
    }
    this.shut.push(...THUMB_OUT);
    const across = new THREE.Vector3(0.35, 0.2 * m, 0.9 * m).normalize();
    for (const joint of [1, 2, 3]) this.fingers.push({ bone: bone(`thumb${joint}`), share: 0.8, grip: new THREE.Quaternion().setFromAxisAngle(across, joint === 1 ? 0.1 : -0.3) });
  }

  /** Every joint it moves, so that its owner can give the clips their own pose back. */
  get moves(): THREE.Object3D[] { return [...this.bones, ...this.fingers.map((f) => f.bone)]; }

  /** Where the middle of his closed fist really is, in the world. */
  middle(out: THREE.Vector3): THREE.Vector3 { return this.bones[3].localToWorld(out.copy(this.fist)); }

  curl(amount: number): void { for (const f of this.fingers) f.bone.quaternion.slerp(f.grip, amount * f.share); }
  /** The right hand shuts with its thumb stuck out, the thumb exactly as Jim's is in his ThumbsUp clip. */
  thumbOut(amount: number): void { this.fingers.forEach((f, i) => f.bone.quaternion.slerp(this.shut[i], amount)); }

  /** `at` is the middle of what he holds and `turn` a handFrame, both in the space between his boots. */
  hold(at: THREE.Vector3, turn: THREE.Quaternion, weight = 1, elbowWay = this.elbow): void {
    const [upper, fore, twist, hand] = this.bones, whole = this.model.getWorldQuaternion(new THREE.Quaternion());
    const clip = this.bones.map((b) => b.quaternion.clone());
    const handTurn = whole.clone().multiply(turn).multiply(this.back);
    const size = this.model.getWorldScale(new THREE.Vector3()).x;
    const wrist = this.model.localToWorld(at.clone()).sub(this.fist.clone().applyQuaternion(handTurn).multiplyScalar(size));
    const place = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3()), facing = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion());
    const shoulder = place(upper), elbow = place(fore), end = place(hand), foreBefore = facing(fore);
    const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(end), line = wrist.sub(shoulder), d = Math.min(line.length(), (a + b) * 0.998);
    line.normalize();
    const pole = elbowWay.clone().applyQuaternion(whole); pole.addScaledVector(line, -pole.dot(line)).normalize();
    const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(Math.max(0, a * a - along * along));
    const newElbow = shoulder.clone().addScaledVector(line, along).addScaledVector(pole, out), newEnd = shoulder.clone().addScaledVector(line, d);
    const axis = end.clone().sub(shoulder).normalize(), was = elbow.clone().sub(shoulder); was.addScaledVector(axis, -was.dot(axis)).normalize();
    const wasSide = new THREE.Vector3().crossVectors(axis, was), nowSide = new THREE.Vector3().crossVectors(line, pole);
    aimBone(upper, elbow.clone().sub(shoulder), wasSide, newElbow.clone().sub(shoulder), nowSide, facing(upper));
    aimBone(fore, end.clone().sub(elbow), wasSide, newEnd.clone().sub(newElbow), nowSide, foreBefore);
    // Half of any turn of the wrist happens along the forearm, as it does in a real arm.
    const local = facing(twist).invert().multiply(handTurn), share = 2 * Math.atan2(local.y, local.w);
    twist.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(FINGERS, Math.atan2(Math.sin(share), Math.cos(share)) * 0.5));
    twist.updateMatrixWorld(true);
    turnBone(hand, handTurn);
    if (weight < 1) { this.bones.forEach((bone, i) => bone.quaternion.slerpQuaternions(clip[i], bone.quaternion.clone(), weight)); upper.updateMatrixWorld(true); }
  }
}
