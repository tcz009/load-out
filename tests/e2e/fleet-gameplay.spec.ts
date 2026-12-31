import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';

/**
 * Targeted gameplay smoke for the supplied DeepSeek Fleet v1.1 GLBs.
 * Proves every active machine / lorry and all five career vehicles actually
 * render from GLB in the built game, and that 404 / corrupt files leave the
 * procedural rig playing with zero uncaught errors.
 */

const FORKLIFT_CODES = ['F25', 'F25', 'E18', 'F25', 'H30', 'RT', 'H30', 'RT', 'H30', 'RT'];
const FLATBED_CODES: string[][] = [
  ['DS35'], ['DS35'], ['FB75'], ['FB75'], ['FB75'], ['FB18'], ['FB18'], ['FB18', 'FB26'], ['AF44'], ['SF44'],
];

// Block the PWA service worker so route interception can simulate a missing or
// corrupt GLB; the happy-path tests still load every GLB straight from the
// production preview server.
test.use({ serviceWorkers: 'block' });

async function ready(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
}

async function forkliftState(page: Page) {
  return page.evaluate(() => {
    const ff = (window as any).__loadout.forklift;
    return ff.getDebugState();
  });
}

test.describe('Fleet v1.1 gameplay GLB integration', () => {
  test('loads all four machines and six flatbeds across the ten shifts, never T9', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await ready(page);
    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    // Open the first shift through the real UI, the rest through the debug method.
    await page.locator('.ff-level[data-index="0"]').click();
    await page.waitForFunction(() => (window as any).__loadout.forklift?.mode === 'play', undefined, { timeout: 30_000 });

    const seenMachines = new Set<string>();
    const seenFlatbeds = new Set<string>();
    let checkedForkContact = false;
    for (let index = 0; index < 10; index += 1) {
      if (index > 0) await page.evaluate((i) => (window as any).__loadout.forklift.startLevel(i), index);
      await expect.poll(async () => {
        const state = await forkliftState(page);
        return {
          levelIndex: state.levelIndex,
          machine: state.fleet.forklift?.status,
          flatbeds: state.fleet.flatbeds.map((truck: { status: string }) => truck.status),
        };
      }, { timeout: 30_000 }).toEqual({
        levelIndex: index,
        machine: 'glb',
        flatbeds: Array(FLATBED_CODES[index]!.length).fill('glb'),
      });

      const state = await forkliftState(page);
      const machine = state.fleet.forklift;
      expect(machine.reason, `shift ${index} machine reason`).toBeNull();
      expect(machine.hiddenProcedural, `shift ${index} hidden procedural`).toBeGreaterThan(0);
      expect(machine.code).toBe(FORKLIFT_CODES[index]);
      expect(state.fleet.flatbeds.map((truck: any) => truck.code)).toEqual(FLATBED_CODES[index]);
      for (const truck of state.fleet.flatbeds) {
        expect(truck.reason, `shift ${index} ${truck.id} reason`).toBeNull();
        expect(truck.hiddenProcedural).toBeGreaterThan(0);
      }
      seenMachines.add(machine.code);
      for (const truck of state.fleet.flatbeds) seenFlatbeds.add(truck.code);

      // Only the GLB root is visible under the rig; every procedural root is hidden.
      const visibility = await page.evaluate(() => {
        const ff = (window as any).__loadout.forklift;
        const rig = ff.rig;
        const glbAttached = Boolean(rig.fleetModel && rig.fleetModel.root.parent === rig.root);
        // The work lamps of the night shift are meant to be there, next to the machine itself.
        const rigVisible = rig.root.children.filter((child: any) => child.visible && child.name !== 'machine-lamps').length;
        const rigChildren = rig.root.children.length;
        const trucks = ff.trucks.map((truck: any) => ({
          attached: Boolean(truck.rig.fleetModel && truck.rig.fleetModel.root.parent === truck.rig.root),
          visible: truck.rig.root.children.filter((child: any) => child.visible).length,
          children: truck.rig.root.children.length,
        }));
        return { glbAttached, rigVisible, rigChildren, trucks };
      });
      expect(visibility.glbAttached, `shift ${index} machine attached`).toBe(true);
      expect(visibility.rigVisible, `shift ${index} visible roots`).toBe(1);
      expect(visibility.rigChildren, `shift ${index} child count`).toBeGreaterThan(1);
      for (const truck of visibility.trucks) {
        expect(truck.attached, `shift ${index} flatbed attached`).toBe(true);
        expect(truck.visible, `shift ${index} flatbed visible roots`).toBe(1);
      }
      if (!checkedForkContact) {
        checkedForkContact = true;
        // Fork contact surface sits on the old procedural curve: 0.3175 + lift * liftTravel.
        const contact = await page.evaluate(() => {
          const rig = (window as any).__loadout.forklift.rig;
          const socket = rig.forkSocket();
          rig.syncFleet({ steer: 0, roll: 0, lift: 0, tilt: 0, shift: 0 });
          rig.root.updateMatrixWorld(true);
          const y0 = socket.matrixWorld.elements[13];
          rig.syncFleet({ steer: 0, roll: 0, lift: 0.5, tilt: 0, shift: 0 });
          rig.root.updateMatrixWorld(true);
          const yHalf = socket.matrixWorld.elements[13];
          return { y0, yHalf, liftTravel: rig.liftTravel };
        });
        expect(contact.y0).toBeCloseTo(0.3175, 3);
        expect(contact.yHalf - contact.y0).toBeCloseTo(0.5 * contact.liftTravel, 3);
      }
    }
    expect([...seenMachines].sort()).toEqual(['E18', 'F25', 'H30', 'RT']);
    expect([...seenFlatbeds].sort()).toEqual(['AF44', 'DS35', 'FB18', 'FB26', 'FB75', 'SF44']);
    expect(seenMachines.has('T9')).toBe(false);
    expect(errors).toEqual([]);
  });

  test('renders career Job001 PV35 from GLB and stays procedural when GLBs 404 or are corrupt', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await ready(page);

    // --- Career Job001 happy path: PV35 renders from GLB with cutaway. ---
    await page.locator('[data-action="open-next"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 30_000 });
    await expect.poll(async () => page.evaluate(() => {
      const a = (window as any).__loadout;
      return a.scene?.getFleetDebugState?.();
    }), { timeout: 30_000 }).toMatchObject({
      vehicleId: 'transit',
      fleet: expect.objectContaining({
        code: 'PV35', assetId: 'model.vehicle.transit', status: 'glb', reason: null,
      }),
    });
    const career = await page.evaluate(() => {
      const a = (window as any).__loadout;
      const rig = a.scene.activeVehicle;
      const glb = rig.fleetModel;
      glb.root.updateMatrixWorld(true);
      const names = ['vehicle-body', 'vehicle-wall-1', 'vehicle-departure-roof'];
      return {
        state: rig.getFleetState(),
        grid: [rig.W, rig.H, rig.D],
        proceduralVisible: names.map((name) => rig.root.getObjectByName(name)?.visible),
        roofVisible: glb.node('Roof').visible,
        doorVisible: glb.node('Door1').visible,
        sliderVisible: glb.node('Slider1_0').visible,
        attached: glb.root.parent === rig.root,
      };
    });
    expect(career.grid).toEqual([4, 4, 5]);
    expect(career.state.hiddenProcedural).toBeGreaterThan(0);
    expect(career.proceduralVisible).toEqual([false, false, false]);
    expect(career.attached).toBe(true);
    expect(career.roofVisible).toBe(false);
    expect(career.sliderVisible).toBe(true); // source-right wall = game -X, the far side
    // Let the rear doors finish opening (headless is slow) before checking the cutaway.
    await page.waitForFunction(() => {
      const rig = (window as any).__loadout.scene?.activeVehicle;
      return !rig || rig.doorOpen > 0.985;
    }, undefined, { timeout: 15_000 });
    expect(await page.evaluate(() => {
      const rig = (window as any).__loadout.scene.activeVehicle;
      return rig.fleetModel.node('Door1').visible;
    })).toBe(false);
    expect(await page.evaluate(() => (window as any).__loadout.scene.activeVehicle.fleetModel.node('Roof').visible)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('missing and corrupt GLBs keep the procedural rig playing with no uncaught errors', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    // First shift: every GLB request 404s. Career PV35 request is corrupt below.
    const corrupt = new Set<string>();
    await page.route('**/assets/models/**/*.glb*', async (route) => {
      const url = route.request().url();
      if (corrupt.has('on')) {
        await route.fulfill({ status: 200, contentType: 'model/gltf-binary', body: Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]) });
      } else {
        await route.fulfill({ status: 404, contentType: 'text/plain', body: 'missing' });
      }
      void url;
    });
    await ready(page);
    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    await page.locator('.ff-level[data-index="0"]').click();
    await page.waitForFunction(() => (window as any).__loadout.forklift?.mode === 'play', undefined, { timeout: 30_000 });
    await expect.poll(async () => {
      const state = await forkliftState(page);
      return {
        machine: state.fleet.forklift?.status,
        flatbed: state.fleet.flatbeds[0]?.status,
      };
    }, { timeout: 30_000 }).toEqual({ machine: 'fallback', flatbed: 'fallback' });
    const fallback = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const rig = ff.rig;
      const truck = ff.trucks[0];
      const machineRoots = rig.root.children.filter((child: any) => child !== ff.guide);
      return {
        machineReason: rig.fleet.reason,
        flatbedReason: truck.rig.fleet.reason,
        machineModel: rig.fleetModel,
        flatbedModel: truck.rig.fleetModel,
        machineProceduralVisible: machineRoots.filter((child: any) => child.visible).length,
        machineChildren: machineRoots.length,
        truckProceduralVisible: truck.rig.root.children.filter((child: any) => child.visible).length,
        truckChildren: truck.rig.root.children.length,
        socket: rig.forkSocket(),
        deck: truck.rig.deckSurfaceY(0, 0.5),
      };
    });
    expect(fallback.machineReason).toMatch(/404|unavailable/i);
    expect(fallback.flatbedReason).toMatch(/404|unavailable/i);
    expect(fallback.machineModel).toBeNull();
    expect(fallback.flatbedModel).toBeNull();
    expect(fallback.machineProceduralVisible).toBe(fallback.machineChildren);
    expect(fallback.truckProceduralVisible).toBe(fallback.truckChildren);
    expect(fallback.socket).toBeNull();
    expect(fallback.deck).toBe(1.07);
    // Gameplay still runs: lift the forks and confirm the procedural carriage moves.
    // Poll the actual game state instead of a fixed WebKit frame budget; CI's slower
    // WebKit can need more than 450 ms before the held-key lift is applied.
    // The fallback board still animates and must finish opening before lift.
    await expect.poll(async () => (await forkliftState(page)).dropsides[0].phase, { timeout: 30_000 }).toBe('down');
    await page.keyboard.down('r');
    try {
      await expect.poll(async () => page.evaluate(() => (window as any).__loadout.forklift.fork.lift), { timeout: 15_000 }).toBeGreaterThan(0.05);
    } finally { await page.keyboard.up('r'); }
    const carried = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      return { lift: ff.fork.lift, carriageY: ff.rig.carriage.position.y, active: ff.mode };
    });
    expect(carried.active).toBe('play');
    expect(carried.lift).toBeGreaterThan(0.05);
    expect(carried.carriageY).toBeGreaterThan(0.34);

    // Corrupt GLB: start a fresh shift with garbage bytes served as 200.
    corrupt.add('on');
    await page.evaluate(() => (window as any).__loadout.forklift.startLevel(1));
    await expect.poll(async () => {
      const state = await forkliftState(page);
      return { level: state.levelIndex, machine: state.fleet.forklift?.status };
    }, { timeout: 30_000 }).toEqual({ level: 1, machine: 'fallback' });
    const corruptReason = await page.evaluate(() => (window as any).__loadout.forklift.getDebugState().fleet.forklift.reason);
    expect(corruptReason).toMatch(/parse|truncated|could not/i);

    // Career: reload with corrupt GLBs so the home-screen Transit rig (which is
    // reused by Job001) fetches the corrupt PV35 file -> procedural Transit stays.
    await page.reload();
    await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
    await page.locator('[data-action="open-next"]').click();
    await page.locator('[data-action="confirm-start"]').click();
    await page.waitForFunction(() => (window as any).__loadout.getDebugState().screen === 'game', undefined, { timeout: 30_000 });
    await expect.poll(async () => page.evaluate(() => (window as any).__loadout.scene?.getFleetDebugState?.().fleet?.status), { timeout: 30_000 }).toBe('fallback');
    const careerFallback = await page.evaluate(() => {
      const a = (window as any).__loadout;
      const rig = a.scene.activeVehicle;
      return {
        fleet: rig.getFleetState(),
        model: rig.fleetModel,
        body: rig.root.getObjectByName('vehicle-body')?.visible,
        farWall: rig.root.getObjectByName('vehicle-wall--1')?.visible,
        nearWall: rig.root.getObjectByName('vehicle-wall-1')?.visible,
      };
    });
    expect(careerFallback.fleet.reason).toMatch(/parse|truncated|could not/i);
    expect(careerFallback.model).toBeNull();
    expect(careerFallback.body).toBe(true);
    expect(careerFallback.farWall).toBe(true);
    expect(careerFallback.nearWall).toBe(false);
    expect(errors).toEqual([]);
  });
});
