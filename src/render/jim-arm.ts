import * as THREE from 'three';
import type { Side } from './jim-gait';
import { aimBone, turnBone } from './jim-walk';

const FINGERS = new THREE.Vector3(0, 1, 0);
const CURL = [1.2, 1.5, 0.85];
/** Index, middle, ring, little finger, thumb: three joints each, read from the middle of Jim's ThumbsUp clip. */
const THUMB_OUT = [[-0.455, 0.04, -0.47, 0.755], [-0.469, 0.09, -0.559, 0.678], [-0.34, 0.065, -0.406, 0.846], [-0.439, 0.013, -0.501, 0.745], [-0.48, 0.029, -0.572, 0.664], [-0.35, 0.021, -0.417, 0.839], [-0.423, -0.015, -0.531, 0.734], [-0.488, -0.034, -0.582, 0.649], [-0.357, -0.025, -0.425, 0.831], [-0.407, -0.045, -0.559, 0.721], [-0.492, -0.101, -0.587, 0.635], [-0.361, -0.074, -0.43, 0.824], [-0.579, 0.064, 0.339, 0.738], [0.041, -0.071, 0.019, 0.996], [-0.057, -0.057, 0.069, 0.994]].map(([x, y, z, w]) => new THREE.Quaternion(x, y, z, w).normalize());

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
    const across = new THREE.Vector3(0.35, 0.2 * m, 0.9 * m).normalize();
    for (const joint of [1, 2, 3]) this.fingers.push({ bone: bone(`thumb${joint}`), share: 0.8, grip: new THREE.Quaternion().setFromAxisAngle(across, joint === 1 ? 0.1 : -0.3) });
  }

  /** Every joint it moves, so that its owner can give the clips their own pose back. */
  get moves(): THREE.Object3D[] { return [...this.bones, ...this.fingers.map((f) => f.bone)]; }

  /** Where the middle of his closed fist really is, in the world. */
  middle(out: THREE.Vector3): THREE.Vector3 { return this.bones[3].localToWorld(out.copy(this.fist)); }

  curl(amount: number): void { for (const f of this.fingers) f.bone.quaternion.slerp(f.grip, amount * f.share); }
  /** The right hand closes with its thumb stuck out, exactly as Jim's does in his ThumbsUp clip. */
  thumbOut(amount: number): void { this.fingers.forEach((f, i) => f.bone.quaternion.slerp(THUMB_OUT[i], amount)); }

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
