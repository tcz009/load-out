import * as THREE from 'three';
import type { FleetGlb } from './fleet-glb';

/** The blue double arrow the supplied vehicles carry, as its vertex colour. */
const isMark = (r: number, g: number, b: number) => r < 0.05 && g < 0.15 && b > 0.5;
/** How far the arrows may lie inside the outer skin of the panel. */
const SKIN = 0.06;

/**
 * The arrows on the sides of the load bay are part of the fixed body in the supplied files, so they stay in the air
 * when a side panel is cut away. This lifts them off the body into meshes of their own and says which side each is on,
 * for the caller to show with the panel. The arrows on the cab doors stay where they are.
 */
export function liftSideMarks(glb: FleetGlb, left: readonly string[], right: readonly string[]): { left: string[]; right: string[] } {
  const out = { left: [] as string[], right: [] as string[] };
  glb.root.updateMatrixWorld(true);
  const home = glb.root.matrixWorld.clone().invert();
  const panels = [...left, ...right].map((name) => glb.node(name)).filter((node): node is THREE.Object3D => !!node);
  const within = (mesh: THREE.Object3D) => { for (let o: THREE.Object3D | null = mesh; o; o = o.parent) if (panels.includes(o)) return true; return false; };
  const p = new THREE.Vector3();
  const bounds = (names: readonly string[]) => {
    const box = new THREE.Box3();
    for (const name of names) glb.node(name)?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const at = o.geometry.getAttribute('position');
      const to = home.clone().multiply(o.matrixWorld);
      for (let i = 0; i < at.count; i += 1) box.expandByPoint(p.fromBufferAttribute(at, i).applyMatrix4(to));
    });
    return box;
  };
  const sides = [{ key: 'left' as const, sign: -1, box: bounds(left) }, { key: 'right' as const, sign: 1, box: bounds(right) }].filter((side) => !side.box.isEmpty());
  const meshes: THREE.Mesh[] = [];
  glb.root.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.index && o.geometry.getAttribute('color') && !within(o)) meshes.push(o); });
  for (const mesh of meshes) {
    const at = mesh.geometry.getAttribute('position');
    const colour = mesh.geometry.getAttribute('color');
    const index = mesh.geometry.index!;
    const to = home.clone().multiply(mesh.matrixWorld);
    const sideOf = (i: number) => {
      if (!isMark(colour.getX(i), colour.getY(i), colour.getZ(i))) return null;
      p.fromBufferAttribute(at, i).applyMatrix4(to);
      return sides.find(({ sign, box }) => p.x * sign > (sign < 0 ? -box.min.x : box.max.x) - SKIN && p.y > box.min.y && p.y < box.max.y && p.z > box.min.z && p.z < box.max.z)?.key ?? null;
    };
    const kept: number[] = [];
    const lifted = { left: [] as number[], right: [] as number[] };
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const side = sideOf(corners[0]!);
      (side && corners.every((c) => sideOf(c) === side) ? lifted[side] : kept).push(...corners);
    }
    for (const key of ['left', 'right'] as const) {
      if (!lifted[key].length) continue;
      const mark = new THREE.Mesh(mesh.geometry.clone().setIndex(lifted[key]), mesh.material);
      mark.name = `Mark_${key}_${out[key].length}`;
      mark.position.copy(mesh.position);
      mark.quaternion.copy(mesh.quaternion);
      mark.scale.copy(mesh.scale);
      mark.castShadow = mesh.castShadow;
      mark.receiveShadow = mesh.receiveShadow;
      mesh.parent!.add(mark);
      glb.nodes.set(mark.name, mark);
      out[key].push(mark.name);
    }
    if (out.left.length + out.right.length && kept.length < index.count) {
      const old = mesh.geometry;
      mesh.geometry = old.clone().setIndex(kept);
      old.dispose();
    }
  }
  return out;
}
