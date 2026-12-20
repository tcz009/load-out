import * as THREE from 'three';
import { equipmentDef } from '../game/equipment';
import { pieceDims } from '../game/orientation';
import type { PlacedPiece } from '../game/types';
import type { VehicleRig } from './vehicle-model';

/** Decorative completion cue only: never used to score or validate a load. */
export class CargoStraps {
  private readonly root = new THREE.Group();
  private readonly geo = new THREE.BoxGeometry(1, 1, 1);
  private readonly webbing = new THREE.MeshBasicMaterial({ color: '#ff9f31' });
  private readonly delta = new THREE.Vector3();
  private readonly axis = new THREE.Vector3(1, 0, 0);
  private readonly rows: Array<{ points: THREE.Vector3[]; links: THREE.Mesh[] }> = [];

  constructor(rig: VehicleRig, pieces: readonly PlacedPiece[], renderedTops: ReadonlyMap<string, number>) {
    this.root.name = 'cargo-straps';
    const loads = pieces.map(p => ({ p, dim: pieceDims(equipmentDef(p.typeId), p.up, p.yaw) }));
    const used = new Set<number>();
    for (const target of [rig.D * 0.3, rig.D * 0.7]) {
      const rows = Array.from({ length: rig.D }, (_, i) => i + 0.5)
        .filter(z => !used.has(z)).sort((a, b) => Math.abs(a - target) - Math.abs(b - target));
      for (const z of rows) {
        const load = loads.filter(({ p, dim }) => p.pos[2] < z && z < p.pos[2] + dim[2]);
        if (!load.length) continue;
        used.add(z);
        const left = Math.max(0.11, Math.min(...load.map(({p}) => p.pos[0])) + 0.055);
        const right = Math.min(rig.W - 0.11, Math.max(...load.map(({p, dim}) => p.pos[0] + dim[0])) - 0.055);
        const top = Math.max(...load.map(({p, dim}) => renderedTops.get(p.uid) ?? p.pos[1] + dim[1])) + 0.04;
        const points = [
          new THREE.Vector3(0.05, 0.12, z), new THREE.Vector3(left, top, z),
          new THREE.Vector3((left + right) / 2, top, z), new THREE.Vector3(right, top, z),
          new THREE.Vector3(rig.W - 0.05, 0.12, z),
        ];
        const links = points.slice(1).map(() => new THREE.Mesh(this.geo, this.webbing));
        this.root.add(...links);
        this.rows.push({ points, links });
        break;
      }
    }
    rig.root.add(this.root);
  }

  update(progress: number): void {
    for (const { points, links } of this.rows) {
      points[2].y = points[1].y + 0.58 * (1 - progress) ** 2;
      links.forEach((link, i) => {
        const a = points[i];
        const b = points[i + 1];
        this.delta.subVectors(b, a);
        link.position.copy(a).lerp(b, 0.5);
        link.scale.set(this.delta.length() + 0.012, 0.045, 0.145);
        link.quaternion.setFromUnitVectors(this.axis, this.delta.normalize());
      });
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    this.geo.dispose();
    this.webbing.dispose();
  }
}
