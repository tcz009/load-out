import {openWorkshopJob} from './helpers';
import { expect, test, type Page } from '@playwright/test';

/**
 * Fleet v2.3 bay-fit / SF44 alignment — real browser verification.
 *
 * Loads the shipped GLBs in the built game and checks the machine-readable fit
 * report exposed by the scene and Forklift Frenzy:
 *   scene.getFleetFitReport()      -> { scope: 'career',    rows: FleetFitReport[] }
 *   forklift.getFleetFitReport()   -> { scope: 'forklift',  rows: FleetFitReport[] }
 * It also proves the forklift blocking envelope around each flatbed is the
 * unchanged grid-derived rectangle the flatbed silhouette is now fitted into.
 */

test.use({ serviceWorkers: 'block' });

const CAREER = [
  { level: 1, id: 'transit', code: 'PV35', grid: [4, 4, 5] },
  { level: 9, id: 'luton', code: 'LU35', grid: [4, 4, 7] },
  { level: 21, id: 'rigid7_5', code: 'BX75', grid: [4, 5, 9] },
  { level: 41, id: 'rigid18', code: 'BX18', grid: [5, 5, 11] },
  { level: 61, id: 'artic44', code: 'AB44', grid: [5, 6, 15] },
] as const;

const SHIFT_CODES: string[][] = [
  ['DS35'], ['DS35'], ['FB75'], ['FB75'], ['FB75'], ['FB18'], ['FB18'], ['FB18', 'FB26'], ['AF44'], ['SF44'],
];

async function ready(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__loadoutReady === true, undefined, { timeout: 60_000 });
}

interface FitRow {
  kind: string;
  id: string;
  code: string;
  measured: boolean;
  ok: boolean;
  grid: number[];
  bay: { min: number[]; max: number[] };
  bounds: { min: number[]; max: number[] } | null;
  envelope: { min: number[]; max: number[] };
  transform: { scale: number[]; position: number[]; rotationY: number } | null;
  deckY: number;
  deckActualY: number | null;
  groundY: number;
  upperDeck: { y: number; startZ: number; endZ: number } | null;
  wheelContactDelta: number | null;
  wheelContact: { tag: string; bottomY: number; delta: number }[];
  doorClearance: { closedMinZ: number; closedMaxZ: number; beyondGridZ: number; openHidden: boolean } | null;
  cargoSupport: { x: number[]; z: number[]; edgeSupported: boolean; shortfall: number[] };
  cargoPlacement: { levels: number; pieces: number; supportedPieces: number; x: number[]; y: number[]; z: number[] } | null;
  overhang: { front: number; rear: number; side: number; belowGround: number } | null;
  checks: { name: string; ok: boolean; tolerance: number; actual: number }[];
}

test.describe('Fleet v2.3 bay fit and flatbed alignment', () => {
  test('career: all five trucks report grounded wheels, bay-aligned decks and clear doors', async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await ready(page);

    for (const expected of CAREER) {
      await page.evaluate((level) => (window as any).__loadout.debugStartCareer(level), expected.level);
      await page.waitForFunction(() => {
        const report = (window as any).__loadout.scene.getFleetFitReport();
        return report && report.rows.length === 1 && report.rows[0].measured === true;
      }, undefined, { timeout: 60_000 });

      const report = await page.evaluate(() => (window as any).__loadout.scene.getFleetFitReport());
      expect(report.scope).toBe('career');
      expect(report.rows).toHaveLength(1);
      const row = report.rows[0] as FitRow;
      expect(row.kind).toBe('career');
      expect(row.id).toBe(expected.id);
      expect(row.code).toBe(expected.code);
      expect(row.measured).toBe(true);
      expect(row.ok, `${expected.code} failed checks: ${JSON.stringify(row.checks.filter((c) => !c.ok))}`).toBe(true);
      expect(row.grid).toEqual([...expected.grid]);
      expect(row.bay).toEqual({ min: [0, 0, 0], max: [...expected.grid] });
      expect(row.deckActualY).toBeCloseTo(0, 2);
      expect(row.deckY).toBe(0);
      expect(row.groundY).toBe(-1.1);
      // Grounded wheels: every wheel bottom on GROUND_Y (the v1.1 fit sank 0.57-1.87 m below it).
      expect(row.wheelContact.length).toBeGreaterThanOrEqual(4);
      expect(row.wheelContactDelta).toBeLessThanOrEqual(0.02);
      for (const contact of row.wheelContact) {
        expect(contact.bottomY, `${expected.code} ${contact.tag}`).toBeCloseTo(-1.1, 2);
        expect(Math.abs(contact.delta)).toBeLessThanOrEqual(0.02);
      }
      // Cargo support covers the whole bay and shipped placements stay inside it.
      expect(row.cargoSupport.shortfall).toEqual([0, 0, 0, 0]);
      expect(row.cargoSupport.edgeSupported).toBe(true);
      expect(row.cargoSupport.x).toEqual([0, expected.grid[0]]);
      expect(row.cargoSupport.z).toEqual([0, expected.grid[2]]);
      expect(row.cargoPlacement!.supportedPieces).toBe(row.cargoPlacement!.pieces);
      expect(row.cargoPlacement!.pieces).toBeGreaterThan(40);
      // Closed doors sit behind the bay; the loading pose hides every leaf.
      expect(row.doorClearance).not.toBeNull();
      expect(row.doorClearance!.closedMinZ).toBeGreaterThanOrEqual(expected.grid[2] - 0.02);
      expect(row.doorClearance!.beyondGridZ).toBeLessThanOrEqual(0.6);
      expect(row.doorClearance!.openHidden).toBe(true);

      // The same row is exposed on the debug state consumed by QA/diagnostics.
      const debug = await page.evaluate(() => (window as any).__loadout.getDebugState().fleet);
      expect(debug.fit?.code).toBe(expected.code);
      expect(debug.fit?.ok).toBe(true);
      expect(debug.fit?.measured).toBe(true);

      // Live GLB pose: wait for the door-open animation to reach the loading pose
      // (showLevel() starts with doors closed and animates them open), then check
      // the cutaway: roof hidden, all door leaves / roller slats hidden.
      await page.waitForFunction(() => {
        const rig = (window as any).__loadout.scene.activeVehicle;
        return rig && rig.doorOpen >= 1 && rig.doorTarget === 1;
      }, undefined, { timeout: 15_000 });
      const pose = await page.evaluate(() => {
        const rig = (window as any).__loadout.scene.activeVehicle;
        const glb = rig.fleetModel;
        const leaves = [...glb.nodes.keys()].filter((name: string) => /^Door-1$|^Door1$|^Slat\d+$/.test(name));
        return {
          roof: glb.node('Roof').visible,
          doorOpen: rig.doorOpen,
          leaves: leaves.length,
          leavesHidden: leaves.every((name: string) => glb.node(name).visible === false),
          scale: [glb.root.scale.x, glb.root.scale.y, glb.root.scale.z],
        };
      });
      expect(pose.doorOpen).toBe(1);
      expect(pose.leaves).toBeGreaterThan(0);
      expect(pose.leavesHidden).toBe(true);
      expect(pose.roof).toBe(false);
      expect(pose.scale[0]).toBeCloseTo(row.transform!.scale[0], 5);
      expect(pose.scale[1]).toBeCloseTo(row.transform!.scale[1], 5);
      expect(pose.scale[2]).toBeCloseTo(row.transform!.scale[2], 5);
    }
    expect(errors).toEqual([]);
  });

  test('flatbeds: all six report grid fit, SF44 two-level deck and the unchanged blocking envelope', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await ready(page);
    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    // Start shift 1 through the real hub card; later shifts use the debug startLevel.
    await page.locator('.ff-level[data-index="0"]').click();

    const seen = new Set<string>();
    let sf44: FitRow | null = null;

    for (let index = 0; index < 10; index += 1) {
      if (index > 0) await page.evaluate((i) => (window as any).__loadout.forklift.startLevel(i), index);
      await page.waitForFunction(() => {
        const ff = (window as any).__loadout.forklift;
        if (!ff || ff.mode !== 'play' || !ff.trucks.length || !ff.rig) return false;
        const report = ff.getFleetFitReport();
        return ff.trucks.every((t: any) => t.rig.fleet.status === 'glb')
          && ff.rig.fleet.status === 'glb'
          && report.rows.length === ff.trucks.length
          && report.rows.every((row: FitRow) => row.measured === true);
      }, undefined, { timeout: 60_000 });

      const report = await page.evaluate(() => (window as any).__loadout.forklift.getFleetFitReport());
      expect(report.scope).toBe('forklift');
      expect(report.levelId).toBe(`FF${String(index + 1).padStart(3, '0')}`);
      expect(report.rows.map((row: FitRow) => row.code)).toEqual(SHIFT_CODES[index]);

      // debug state exposes the same rows inside fleet.flatbeds[i].fit and fleet.fit
      const debug = await page.evaluate(() => (window as any).__loadout.forklift.getDebugState().fleet);
      expect(debug.flatbeds.map((truck: any) => truck.fit?.code)).toEqual(SHIFT_CODES[index]);
      expect(debug.fit.map((row: FitRow) => row.code)).toEqual(SHIFT_CODES[index]);

      for (const row of report.rows as FitRow[]) {
        seen.add(row.code);
        expect(row.kind).toBe('flatbed');
        expect(row.measured).toBe(true);
        expect(row.ok, `${row.code} failed checks: ${JSON.stringify(row.checks.filter((c) => !c.ok))}`).toBe(true);
        const [W, H, L] = row.grid;
        expect(row.bay.min[0]).toBeCloseTo(-W / 2, 5);
        expect(row.bay.max[0]).toBeCloseTo(W / 2, 5);
        expect(row.bay.min[2]).toBeCloseTo(-L / 2, 5);
        expect(row.bay.max[2]).toBeCloseTo(L / 2, 5);
        // Deck at BED_TOP, wheels grounded, support across the whole grid.
        expect(row.deckY).toBe(1.07);
        expect(row.deckActualY).toBeCloseTo(1.07, 2);
        expect(row.groundY).toBe(0);
        expect(row.wheelContactDelta).toBeLessThanOrEqual(0.02);
        for (const contact of row.wheelContact) expect(contact.bottomY, `${row.code} ${contact.tag}`).toBeCloseTo(0, 2);
        expect(row.cargoSupport.shortfall).toEqual([0, 0, 0, 0]);
        expect(row.cargoSupport.edgeSupported).toBe(true);
        expect(row.cargoPlacement!.supportedPieces).toBe(row.cargoPlacement!.pieces);
        expect(row.cargoPlacement!.pieces).toBeGreaterThan(0);
        // Whole visual silhouette inside the existing forklift blocking envelope.
        expect(row.bounds!.min[0]).toBeGreaterThanOrEqual(row.envelope.min[0] - 0.02);
        expect(row.bounds!.max[0]).toBeLessThanOrEqual(row.envelope.max[0] + 0.02);
        expect(row.bounds!.min[2]).toBeGreaterThanOrEqual(row.envelope.min[2] - 0.02);
        expect(row.bounds!.max[2]).toBeLessThanOrEqual(row.envelope.max[2] + 0.02);
        expect(row.bounds!.min[1]).toBeGreaterThanOrEqual(-0.02);
        expect(row.overhang!.front).toBeLessThanOrEqual(3.15 + 0.02);
        expect(row.overhang!.rear).toBeLessThanOrEqual(0.55 + 0.02);
        expect(row.overhang!.belowGround).toBeLessThanOrEqual(0.02);
        if (row.code === 'SF44') {
          sf44 = row;
          expect(row.upperDeck).not.toBeNull();
          expect(row.upperDeck!.startZ).toBeCloseTo(3.0, 3);
          expect(row.upperDeck!.endZ).toBeGreaterThanOrEqual(L / 2);
          expect(row.upperDeck!.y).toBeCloseTo(1.476, 2);
          expect(row.cargoSupport.z[0]).toBeCloseTo(-L / 2, 3);
          expect(row.cargoSupport.z[1]).toBeGreaterThanOrEqual(L / 2);
        } else {
          expect(row.upperDeck).toBeNull();
          expect(row.cargoSupport.z[0]).toBeCloseTo(-L / 2, 3);
          expect(row.cargoSupport.z[1]).toBeCloseTo(L / 2, 3);
        }
      }

      // The lorry is solid where it is drawn: with the forks up, the face of the machine stops at the
      // edge of the bed and the fork tips stop at the front of the cab.
      const probe = await page.evaluate(() => {
        const ff = (window as any).__loadout.forklift;
        const truck = ff.trucks[0];
        const W = truck.spec.grid[0] * 0.5;
        const L = truck.spec.grid[2] * 0.5;
        const tx = truck.x;
        const tz = truck.z;
        const { face, tip } = ff.getDebugState().machine;
        const run = (x: number, z: number, heading: number) => {
          ff.fork.x = x;
          ff.fork.z = z;
          ff.fork.heading = heading;
          ff.fork.speed = 1.2;
          ff.fork.steer = 0;
          ff.fork.lift = 0.7;
          ff.fork.shift = 0;
          ff.input.throttle = 1;
          ff.input.steer = 0;
          ff.stepForklift(0.05);
          return { startX: x, startZ: z, x: ff.fork.x, z: ff.fork.z, speed: ff.fork.speed };
        };
        return {
          rearOutside: run(tx, tz - L / 2 - 0.15 - face - 0.2, 0),
          sideOutside: run(tx + W / 2 + face + 0.2, tz, -Math.PI / 2),
          // one step more would be inside: blocked, position frozen, speed zeroed
          rearBlocked: run(tx, tz - L / 2 - 0.15 - face - 0.03, 0),
          sideBlocked: run(tx + W / 2 + face + 0.03, tz, -Math.PI / 2),
          frontBlocked: run(tx, tz + L / 2 + 3.15 + tip + 0.03, Math.PI),
        };
      });
      expect(probe.rearOutside.speed).toBeGreaterThan(0);
      expect(probe.rearOutside.z).toBeGreaterThan(probe.rearOutside.startZ + 0.01);
      expect(probe.sideOutside.speed).toBeGreaterThan(0);
      expect(probe.sideOutside.x).toBeLessThan(probe.sideOutside.startX - 0.01);
      expect(probe.rearBlocked.speed).toBe(0);
      expect(probe.rearBlocked.z).toBe(probe.rearBlocked.startZ);
      expect(probe.sideBlocked.speed).toBe(0);
      expect(probe.sideBlocked.x).toBe(probe.sideBlocked.startX);
      expect(probe.frontBlocked.speed).toBe(0);
      expect(probe.frontBlocked.z).toBe(probe.frontBlocked.startZ);
    }

    expect([...seen].sort()).toEqual(['AF44', 'DS35', 'FB18', 'FB26', 'FB75', 'SF44']);
    expect(sf44).not.toBeNull();
    expect(sf44!.upperDeck!.startZ).toBeCloseTo(3.0, 3);
    expect(errors).toEqual([]);
  });

  test('SF44: cargo placed while the GLB is still loading is re-seated onto the raised front deck when the fit lands', async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    // Hold the stepframe GLB in flight so cargo can be released before its fit exists.
    let releaseStepframe!: () => void;
    const gate = new Promise<void>((resolve) => { releaseStepframe = resolve; });
    let stepframeRequests = 0;
    await page.route('**/*stepframe.glb*', async (route) => {
      stepframeRequests += 1;
      await gate;
      await route.continue();
    });

    await ready(page);
    await openWorkshopJob(page,'open-forklift-frenzy');
    await expect(page.locator('.ff-hub')).toBeVisible();
    await page.evaluate(() => (window as any).__loadout.forklift.startLevel(9));
    await page.waitForFunction(() => {
      const ff = (window as any).__loadout.forklift;
      return ff && ff.mode === 'play' && ff.trucks.length === 1 && ff.trucks[0].rig.fleet.status !== 'glb';
    }, undefined, { timeout: 30_000 });
    expect(stepframeRequests).toBeGreaterThanOrEqual(1);

    // Place all 4 FF010 pieces with the same CargoState + surface maths tryRelease
    // uses, while the GLB is still in flight: the front-row deck legs are seated
    // flat at BED_TOP because deckSurfaceY() only knows the raised deck after fit.
    const before = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const truck = ff.trucks[0];
      const CELL = 0.5;
      const placed: { uid: string; loadId: string; y: number; z: number; cellsZ: [number, number] }[] = [];
      for (const cargo of ff.cargos) {
        if (cargo.truck !== 0 || cargo.state !== 'yard') continue;
        // The deck legs go on the raised front.
        const place = cargo.loadId === 'deck_legs' ? { pos: [0, 0, 16], up: 1, yaw: 0 } : truck.state.findBestPlacement(cargo.typeId);
        if (!place) continue;
        const result = truck.state.place({ uid: cargo.uid, typeId: cargo.typeId, pos: place.pos, up: place.up, yaw: place.yaw });
        if (!result.ok) continue;
        const dims = truck.state.dimsOf(cargo.typeId, place.up, place.yaw);
        const wx = truck.x + (place.pos[0] + dims[0] / 2 - truck.state.W / 2) * CELL;
        const wz = truck.z + (place.pos[2] + dims[2] / 2 - truck.state.D / 2) * CELL;
        // The exact line tryRelease uses while the GLB is absent.
        const wy = truck.rig.deckSurfaceY(wz - truck.z, dims[2] * CELL) + (place.pos[1] + dims[1] / 2) * CELL;
        cargo.group.removeFromParent();
        cargo.group.position.set(wx, wy, wz);
        cargo.group.rotation.set(0, (place.yaw * Math.PI) / 2, 0);
        ff.scene.add(cargo.group);
        cargo.state = 'loaded';
        placed.push({ uid: cargo.uid, loadId: cargo.loadId, y: cargo.group.position.y, z: wz, cellsZ: [place.pos[2], place.pos[2] + dims[2]] });
      }
      ff.updateHud();
      return { status: truck.rig.fleet.status, placed, deckAtFront: truck.rig.deckSurfaceY(4.25, 0.5) };
    });
    expect(before.status).not.toBe('glb');
    expect(before.placed).toHaveLength(4);
    expect(before.deckAtFront).toBe(1.07);
    const frontRow = before.placed.filter((piece) => piece.cellsZ[0] >= 16);
    expect(frontRow).toHaveLength(1);
    expect(frontRow[0]!.z).toBeCloseTo(4.25, 2);
    expect(frontRow[0]!.y).toBeCloseTo(1.07 + 0.5, 2); // deck legs seated flat before the fit landed

    // Let the GLB through: its fit activates and re-seats the already-loaded cargo.
    releaseStepframe();
    await page.waitForFunction(() => {
      const ff = (window as any).__loadout.forklift;
      const report = ff.getFleetFitReport();
      return ff.trucks[0].rig.fleet.status === 'glb' && report.rows[0]?.ok === true;
    }, undefined, { timeout: 60_000 });
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => {
      const ff = (window as any).__loadout.forklift;
      const truck = ff.trucks[0];
      return {
        upper: ff.getFleetFitReport().rows[0].upperDeck,
        deckAtFront: truck.rig.deckSurfaceY(4.25, 0.5),
        cargos: ff.cargos.filter((c: any) => c.state === 'loaded').map((c: any) => ({ uid: c.uid, y: c.group.position.y, z: c.group.position.z })),
      };
    });
    expect(after.upper).not.toBeNull();
    expect(after.upper.startZ).toBeCloseTo(3.0, 3);
    expect(after.upper.y).toBeCloseTo(1.476, 2);
    expect(after.deckAtFront).toBeCloseTo(after.upper.y, 3);
    expect(after.cargos).toHaveLength(4);
    for (const cargo of after.cargos) {
      const original = before.placed.find((piece) => piece.uid === cargo.uid)!;
      const expectedDeck = cargo.z > after.upper.startZ ? after.upper.y : 1.07;
      expect(cargo.y - original.y, cargo.uid).toBeCloseTo(expectedDeck - 1.07, 2);
    }
    // The front-row deck-legs bundle moved up by exactly the step (0.406 m) onto the raised deck.
    const front = after.cargos.find((cargo: { uid: string; y: number; z: number }) => cargo.uid === frontRow[0]!.uid)!;
    expect(front.y).toBeCloseTo(after.upper.y + 0.5, 2);
    expect(front.y - frontRow[0]!.y).toBeCloseTo(after.upper.y - 1.07, 3);
    expect(errors).toEqual([]);
  });
});
