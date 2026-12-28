import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import * as THREE from 'three';
import { FLATBEDS } from '../src/forklift/forklift-data';
import { buildFlatbed, type FlatbedRig } from '../src/forklift/forklift-rigs';
import { VEHICLES } from '../src/game/vehicles';
import type { FleetGlb, FleetWheelPair } from '../src/render/fleet-glb';
import { GROUND_Y, VehicleRig } from '../src/render/vehicle-model';

/**
 * Wheels must be round and touch the road at every angle, not only parked.
 * The lorry artwork is stretched unevenly to fit the playable bay, so a parked
 * picture proves nothing: these tests turn every wheel right round.
 */
const ROOT = resolve(__dirname, '..');
const STEPS = Array.from({ length: 24 }, (_, i) => i * 15);

interface Lorry { id: string; root: THREE.Object3D; glb: FleetGlb; ground: number }
const careers: { rig: VehicleRig; lorry: Lorry }[] = [];
const beds: { rig: FlatbedRig; lorry: Lorry }[] = [];
const all = (): Lorry[] => [...careers, ...beds].map((x) => x.lorry);

beforeAll(async () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
  vi.stubGlobal('fetch', vi.fn(async (input: string | URL | Request) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.pathname : new URL(input.url).pathname;
    const file = join(ROOT, 'public', raw.split('?')[0]!.slice(1));
    return existsSync(file) ? new Response(readFileSync(file)) : new Response('', { status: 404 });
  }));
  for (const vehicle of VEHICLES) {
    const rig = new VehicleRig(vehicle, { primary: vehicle.cabColor, stripe: vehicle.stripeColor });
    await rig.loadFleetModel();
    careers.push({ rig, lorry: { id: vehicle.id, root: rig.root, glb: rig.fleetModel!, ground: GROUND_Y } });
  }
  for (const [id, spec] of Object.entries(FLATBEDS)) {
    const rig = buildFlatbed(spec);
    await rig.loadFleetModel();
    beds.push({ rig, lorry: { id: `flatbed ${id}`, root: rig.root, glb: rig.fleetModel!, ground: 0 } });
  }
}, 90000);

afterAll(() => {
  for (const { rig } of careers) rig.dispose();
  for (const { rig } of beds) rig.dispose();
  vi.unstubAllGlobals();
});

/** True height, length and lowest point, vertex by vertex. */
function measure(wheel: THREE.Object3D) {
  wheel.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(wheel, true);
  return { height: box.max.y - box.min.y, length: box.max.z - box.min.z, low: box.min.y, width: box.max.x - box.min.x };
}

function expectRound(lorry: Lorry, pair: FleetWheelPair, ground: number, what: string) {
  const worst = { ratio: 0, contact: 0 };
  for (const deg of STEPS) {
    lorry.glb.rotate(pair.wheel.name, 'x', THREE.MathUtils.degToRad(deg));
    const m = measure(pair.wheel);
    worst.ratio = Math.max(worst.ratio, Math.abs(m.height / m.length - 1));
    worst.contact = Math.max(worst.contact, Math.abs(m.low - ground));
  }
  lorry.glb.rotate(pair.wheel.name, 'x', 0);
  expect.soft(worst.ratio, `${what} ${pair.tag} out of round`).toBeLessThan(0.02);
  expect.soft(worst.contact, `${what} ${pair.tag} off the road`).toBeLessThan(0.02);
  return worst;
}

describe('lorry and flatbed wheels', () => {
  it('stay round and on the road through a whole turn', () => {
    expect(careers).toHaveLength(5);
    expect(beds).toHaveLength(6);
    const lines: string[] = [];
    for (const lorry of all()) {
      expect(lorry.glb.wheels.length).toBeGreaterThanOrEqual(4);
      let ratio = 0, contact = 0;
      for (const pair of lorry.glb.wheels) {
        const worst = expectRound(lorry, pair, lorry.ground, lorry.id);
        ratio = Math.max(ratio, worst.ratio); contact = Math.max(contact, worst.contact);
      }
      const m = measure(lorry.glb.wheels[0]!.wheel);
      lines.push(`${lorry.id}: ${lorry.glb.wheels.length} wheels, tyre ${m.height.toFixed(3)} x ${m.length.toFixed(3)} m, ${m.width.toFixed(2)} wide, worst out of round ${(ratio * 100).toFixed(2)}%, worst off the road ${(contact * 100).toFixed(2)} cm`);
    }
    if (process.env.WHEEL_REPORT) writeFileSync(process.env.WHEEL_REPORT, `${lines.join('\n')}\n`);
  });

  it('stay round when a job stretches the whole lorry', () => {
    // Artic unload, the festival site and the barrier survey each scale the rig unevenly.
    for (const scale of [[0.5, 0.5, 0.77], [0.75, 0.75, 0.77], [0.55, 0.5, 0.5]] as [number, number, number][]) {
      for (const lorry of all()) {
        lorry.root.scale.set(...scale);
        for (const pair of lorry.glb.wheels) expectRound(lorry, pair, lorry.ground * scale[1], `${lorry.id} at ${scale}`);
        lorry.root.scale.setScalar(1);
      }
    }
  });

  it('steer without skewing', () => {
    for (const lorry of all()) {
      for (const pair of lorry.glb.wheels.filter((w) => w.tag.startsWith('Front'))) {
        for (const lock of [-0.6, -0.3, 0.3, 0.6]) {
          lorry.glb.rotate(pair.steer!.name, 'y', lock);
          for (const deg of [0, 45, 90, 135]) {
            lorry.glb.rotate(pair.wheel.name, 'x', THREE.MathUtils.degToRad(deg));
            pair.steer!.updateWorldMatrix(true, true);
            // Rolling direction and height stay square and equal, whatever the lock.
            const e = pair.wheel.matrixWorld.elements;
            const x = new THREE.Vector3(e[0], e[1], e[2]), y = new THREE.Vector3(e[4], e[5], e[6]), z = new THREE.Vector3(e[8], e[9], e[10]);
            expect.soft(y.length() / z.length(), `${lorry.id} ${pair.tag}`).toBeCloseTo(1, 4);
            for (const [a, b] of [[x, y], [y, z], [x, z]] as const) expect.soft(a.angleTo(b), `${lorry.id} ${pair.tag}`).toBeCloseTo(Math.PI / 2, 4);
            expect.soft(Math.abs(measure(pair.wheel).low - lorry.ground), `${lorry.id} ${pair.tag}`).toBeLessThan(0.02);
          }
        }
        lorry.glb.rotate(pair.steer!.name, 'y', 0);
        lorry.glb.rotate(pair.wheel.name, 'x', 0);
      }
    }
  });
});

/** How far the tread has gone past the road contact, from the turn the wheel really made. */
function treadTravel(pair: FleetWheelPair, turned: number) { return turned * tyreRadius(pair.wheel); }
/** Furthest the drawn tyre reaches from its axle line, the same at any angle. */
function tyreRadius(wheel: THREE.Object3D) {
  wheel.updateWorldMatrix(true, true);
  const hub = wheel.getWorldPosition(new THREE.Vector3()), axle = new THREE.Vector3(1, 0, 0).transformDirection(wheel.matrixWorld), v = new THREE.Vector3();
  let radius = 0;
  wheel.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    const points = mesh.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i += 1) {
      v.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld).sub(hub);
      radius = Math.max(radius, v.addScaledVector(axle, -v.dot(axle)).length());
    }
  });
  return radius;
}
function angleOf(pair: FleetWheelPair) { return 2 * Math.atan2(pair.wheel.quaternion.x, pair.wheel.quaternion.w); }

describe('wheels follow the road', () => {
  it('turn a lorry\'s wheels by the distance it moves, both ways, and hold still when it does', () => {
    for (const { rig, lorry } of careers) {
      for (const [scale, yaw] of [[1, 0], [0.62, Math.PI], [0.66, Math.PI / 2]] as const) {
        rig.root.position.set(0, 0, 0); rig.root.rotation.y = yaw; rig.root.scale.setScalar(scale);
        rig.setDoorOpenness(0, true);
        rig.setDriving(true);
        const roof = lorry.glb.node('Roof')!;
        expect(roof.visible, lorry.id).toBe(true);
        const before = lorry.glb.wheels.map(angleOf);
        for (let i = 0; i < 5; i += 1) rig.update(1 / 60);
        lorry.glb.wheels.forEach((pair, i) => expect(angleOf(pair), `${lorry.id} standing`).toBeCloseTo(before[i]!, 6));
        const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
        for (const step of [0.02, 0.05, 0.11, -0.04]) {
          const was = lorry.glb.wheels.map(angleOf);
          rig.root.position.addScaledVector(forward, step);
          rig.update(1 / 60);
          lorry.glb.wheels.forEach((pair, i) => {
            const turned = Math.atan2(Math.sin(angleOf(pair) - was[i]!), Math.cos(angleOf(pair) - was[i]!));
            expect.soft(treadTravel(pair, turned), `${lorry.id} ${pair.tag}`).toBeCloseTo(step, 3);
          });
        }
        // Forwards means the top of the tyre leads.
        const pair = lorry.glb.wheels[0]!, top = new THREE.Vector3();
        pair.wheel.updateWorldMatrix(true, false);
        const hub = pair.wheel.getWorldPosition(new THREE.Vector3());
        const mark = pair.wheel.worldToLocal(hub.clone().add(new THREE.Vector3(0, 0.1, 0)));
        rig.root.position.addScaledVector(forward, 0.03); rig.update(1 / 60);
        pair.wheel.updateWorldMatrix(true, false);
        top.copy(mark).applyMatrix4(pair.wheel.matrixWorld).sub(pair.wheel.getWorldPosition(new THREE.Vector3()));
        expect(top.dot(forward), lorry.id).toBeGreaterThan(0);
        rig.setDriving(false);
        expect(roof.visible, lorry.id).toBe(false);
        rig.root.position.z += 9; rig.update(1 / 60); // put back by the scene: not driven
        rig.root.position.set(0, 0, 0); rig.root.rotation.y = 0; rig.root.scale.setScalar(1);
      }
    }
  });

  it('turn a flatbed\'s wheels by the distance it is told, front and trailer alike', () => {
    for (const { rig, lorry } of beds) {
      rig.root.scale.setScalar(0.64);
      rig.setWheelTravel(0);
      const was = lorry.glb.wheels.map(angleOf);
      rig.setWheelTravel(0.2);
      lorry.glb.wheels.forEach((pair, i) => expect.soft(treadTravel(pair, angleOf(pair) - was[i]!), `${lorry.id} ${pair.tag}`).toBeCloseTo(0.2, 3));
      rig.setWheelTravel(0); rig.root.scale.setScalar(1);
    }
  });
});
