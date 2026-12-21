import { describe, expect, it } from 'vitest';
import { CargoState } from '../src/game/board';
import { equipmentDef } from '../src/game/equipment';
import { manifestFromPieces } from '../src/game/levels/generator';
import { SPLIT_LOAD_LEVELS } from '../src/game/levels/split-load';
import { LevelSession } from '../src/game/session';
import { vehicleDef } from '../src/game/vehicles';

function canonicalManifest(manifest: { typeId: string; count: number }[]): string {
  return manifest
    .map((entry) => `${entry.typeId}:${entry.count}`)
    .sort()
    .join('|');
}

function placeAllClean(session: LevelSession, level: (typeof SPLIT_LOAD_LEVELS)[number], start: number): void {
  let step = 0;
  for (const piece of level.solution) {
    expect(session.setActiveVehicle(piece.vehicle ?? 0), `${level.id} vehicle`).toBe(true);
    expect(session.selectType(piece.typeId), `${level.id} ${piece.typeId} select`).toBe(true);
    session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
    const placed = session.placeSelected(start + step * 50 + 50);
    expect(placed.ok, `${level.id} piece ${step}: ${placed.reason}`).toBe(true);
    step += 1;
  }
}

describe('Split Load levels', () => {
  it('has six two-vehicle jobs whose combined load cannot fit one vehicle by volume', () => {
    expect(SPLIT_LOAD_LEVELS.map((level) => level.id)).toEqual(['S001', 'S002', 'S003', 'S004', 'S005', 'S006']);
    expect(SPLIT_LOAD_LEVELS.map((level) => level.number)).toEqual([101, 102, 103, 104, 105, 106]);
    for (const level of SPLIT_LOAD_LEVELS) {
      expect(level.vehicleIds, level.id).toHaveLength(2);
      expect(level.vehicleId, level.id).toBe(level.vehicleIds![0]);
      expect(canonicalManifest(manifestFromPieces(level.solution)), level.id).toBe(canonicalManifest(level.manifest));
      expect(new Set(level.solution.map((piece) => piece.vehicle ?? 0)).size, level.id).toBe(2);
      const cells = level.solution.reduce((sum, piece) => sum + equipmentDef(piece.typeId).dims[0] * equipmentDef(piece.typeId).dims[1] * equipmentDef(piece.typeId).dims[2], 0);
      const bothGrids = level.vehicleIds!.map((id) => vehicleDef(id));
      expect(cells, `${level.id}: volume needs both vehicles`).toBeGreaterThan(Math.max(...bothGrids.map((v) => v.grid[0] * v.grid[1] * v.grid[2])));
      for (const vehicleIndex of [0, 1]) {
        const state = new CargoState(vehicleDef(level.vehicleIds![vehicleIndex]));
        level.solution.filter((piece) => (piece.vehicle ?? 0) === vehicleIndex).forEach((piece, index) => {
          expect([0, 1], level.id).toContain(piece.vehicle);
          const board = state.place({ uid: `probe-${vehicleIndex}-${index}`, typeId: piece.typeId, pos: piece.pos, up: piece.up, yaw: piece.yaw });
          expect(board.ok, `${level.id} ${piece.typeId} in vehicle ${piece.vehicle}`).toBe(true);
        });
        expect(state.metrics().valid, `${level.id} vehicle ${vehicleIndex}`).toBe(true);
      }
    }
  });

  it('loads both vehicles, edits active vehicle state and awards three stars on a clean load', () => {
    for (const level of SPLIT_LOAD_LEVELS) {
      const start = 1_000_000;
      const session = new LevelSession({ mode: 'career', level }, start);
      expect(session.isSplit, level.id).toBe(true);
      expect(session.vehicleId, level.id).toBe(level.vehicleIds![0]);
      expect(session.setActiveVehicle(1), level.id).toBe(true);
      expect(session.vehicleId, level.id).toBe(level.vehicleIds![1]);
      expect(session.setActiveVehicle(0), level.id).toBe(true);
      placeAllClean(session, level, start);
      expect(session.sendCheck(start + 10_000).ok, level.id).toBe(true);
      const completed = session.secureAndComplete(start + 10_000);
      expect(completed?.stars, level.id).toBe(3);
      expect(completed?.balance, level.id).toBeGreaterThanOrEqual(80);
    }
  });

  it('switches to the hinted vehicle and finishes with hints capped at two stars', () => {
    const level = SPLIT_LOAD_LEVELS[0];
    const start = 1_000_000;
    const session = new LevelSession({ mode: 'career', level }, start);
    let step = 0;
    while (session.status === 'playing' && !session.requiredComplete()) {
      expect(session.useHint(), `${level.id} hint ${step}`).toBe(true);
      expect(session.placeSelected(start + step * 50 + 50).ok, `${level.id} place ${step}`).toBe(true);
      step += 1;
      expect(step).toBeLessThan(100);
    }
    expect(session.sendCheck(start + step * 50 + 100).ok).toBe(true);
    expect(session.secureAndComplete(start + step * 50 + 100)?.stars).toBe(2);
  });

  it('saves and restores both vehicle boards, undo history and the active vehicle', () => {
    const level = SPLIT_LOAD_LEVELS[0];
    const start = 1_000_000;
    const session = new LevelSession({ mode: 'career', level }, start);
    let step = 0;
    for (const piece of level.solution.slice(0, 4)) {
      expect(session.setActiveVehicle(piece.vehicle ?? 0)).toBe(true);
      expect(session.selectType(piece.typeId)).toBe(true);
      session.selected = { typeId: piece.typeId, up: piece.up, yaw: piece.yaw, pos: [...piece.pos] };
      expect(session.placeSelected(start + step * 50 + 50).ok).toBe(true);
      step += 1;
    }
    expect(session.setActiveVehicle(1)).toBe(true);
    const raw = session.checkpoint(start + step * 50 + 100);
    expect(raw).not.toBeNull();
    const restored = LevelSession.fromCheckpoint({ mode: 'career', level }, raw, start + step * 50 + 200);
    expect(restored).not.toBeNull();
    expect(restored!.activeVehicle).toBe(1);
    expect(restored!.placedCount(level.solution[0].typeId)).toBe(session.placedCount(level.solution[0].typeId));
    expect([0, 1].map((index) => restored!.vehicleState(index)!.pieces.length))
      .toEqual([0, 1].map((index) => session.vehicleState(index)!.pieces.length));
    expect(restored!.canUndo()).toBe(true);
    expect(restored!.undo()).toBe(true);
  });
});
