import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EQUIPMENT_MATERIAL, labelMaterial } from './materials';

export type Vec3Like = [number, number, number];

const tempColor = new THREE.Color();
const tempMatrix = new THREE.Matrix4();
const tempQuaternion = new THREE.Quaternion();
const tempEuler = new THREE.Euler();
const tempPosition = new THREE.Vector3();
const tempScale = new THREE.Vector3(1, 1, 1);

function paintGeometry(geometry: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const baked = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const count = baked.attributes.position.count;
  const colors = new Float32Array(count * 3);
  tempColor.set(color);
  for (let i = 0; i < count; i += 1) {
    colors[i * 3] = tempColor.r;
    colors[i * 3 + 1] = tempColor.g;
    colors[i * 3 + 2] = tempColor.b;
  }
  baked.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Every primitive used here has position, normal and uv. Keep the merge safe if one does not.
  if (!baked.attributes.normal) baked.computeVertexNormals();
  if (!baked.attributes.uv) {
    const uv = new Float32Array(count * 2);
    baked.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  return baked;
}

/**
 * Collects colored primitives into one vertex-coloured mesh. This keeps each piece to one
 * (or two, with a label) draw call while keeping the chunky, multi-colored look.
 */
export class ModelBuilder {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly extras: THREE.Object3D[] = [];

  addGeometry(geometry: THREE.BufferGeometry, color: string, position: Vec3Like = [0, 0, 0], rotation: Vec3Like = [0, 0, 0]): this {
    const baked = paintGeometry(geometry, color);
    tempEuler.set(rotation[0], rotation[1], rotation[2]);
    tempQuaternion.setFromEuler(tempEuler);
    tempPosition.set(position[0], position[1], position[2]);
    tempMatrix.compose(tempPosition, tempQuaternion, tempScale);
    baked.applyMatrix4(tempMatrix);
    this.parts.push(baked);
    geometry.dispose();
    return this;
  }

  box(
    size: Vec3Like,
    position: Vec3Like,
    color: string,
    radius = 0.06,
    rotation: Vec3Like = [0, 0, 0],
    segments = 2,
  ): this {
    const [w, h, d] = size;
    const useRadius = Math.max(0.005, Math.min(radius, Math.min(w, h, d) * 0.48));
    const geometry =
      useRadius > 0.008
        ? new RoundedBoxGeometry(w, h, d, segments, useRadius)
        : new THREE.BoxGeometry(w, h, d);
    return this.addGeometry(geometry, color, position, rotation);
  }

  cylinder(
    radius: number,
    height: number,
    position: Vec3Like,
    color: string,
    rotation: Vec3Like = [0, 0, 0],
    radialSegments = 12,
  ): this {
    const geometry = new THREE.CylinderGeometry(radius, radius, height, radialSegments);
    return this.addGeometry(geometry, color, position, rotation);
  }

  /** A flat textured badge stuck to the surface of the model. */
  badge(
    text: string,
    background: string,
    foreground: string,
    width: number,
    height: number,
    position: Vec3Like,
    rotation: Vec3Like = [0, 0, 0],
  ): this {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      labelMaterial(text, background, foreground),
    );
    mesh.position.set(position[0], position[1], position[2]);
    mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.renderOrder = 2;
    this.extras.push(mesh);
    return this;
  }

  build(name = 'model', material: THREE.MeshStandardMaterial = EQUIPMENT_MATERIAL): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    if (this.parts.length > 0) {
      const merged = mergeGeometries(this.parts, false);
      for (const part of this.parts) part.dispose();
      this.parts.length = 0;
      if (merged) {
        const mesh = new THREE.Mesh(merged, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      }
    }
    for (const extra of this.extras) group.add(extra);
    this.extras.length = 0;
    return group;
  }
}

export function addAtOrigin(group: THREE.Object3D, cell: number): THREE.Object3D {
  group.position.set(0, 0, 0);
  group.scale.setScalar(cell);
  return group;
}

/** Center a piece in the cargo grid at the centre of its occupied cell box. */
export function placePieceGroup(group: THREE.Object3D, pos: Vec3Like, dims: Vec3Like): void {
  group.position.set(pos[0] + dims[0] / 2, pos[1] + dims[1] / 2, pos[2] + dims[2] / 2);
}
