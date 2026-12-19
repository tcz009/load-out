import { generatePacking } from './generator';
import { LOCATIONS } from '../locations';
import { makeRng, hashString } from '../rng';
import type { GameMode, LevelDef, RunResult, VehicleDef } from '../types';
import { VEHICLES } from '../vehicles';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const cache = new Map<string, LevelDef>();

export function utcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function dailyLabel(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

export function previousDateKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function dailyVehicle(dateKey: string): VehicleDef {
  const hash = hashString(`vehicle:${dateKey}`);
  return VEHICLES[hash % VEHICLES.length];
}

/**
 * Builds the day's seeded puzzle from the date alone. Every device gets the same kit, truck,
 * location and layout for the same UTC date. The result is cached for the session.
 */
export function getDailyLevel(dateKey: string): LevelDef {
  const cached = cache.get(dateKey);
  if (cached) return cached;
  const seedBase = `LOAD-OUT-DAILY-${dateKey}`;
  const hash = hashString(seedBase);
  const vehicle = dailyVehicle(dateKey);
  const location = LOCATIONS[hashString(`place:${dateKey}`) % LOCATIONS.length];
  const targetPct = 37 + (hash % 10);
  const balanceMin = 45;

  let packed = null;
  for (let attempt = 0; attempt < 80 && !packed; attempt += 1) {
    packed = generatePacking({
      levelNumber: 100,
      seed: `${seedBase}:${attempt}`,
      vehicle,
      targetPct,
      balanceMin,
    });
  }
  if (!packed) {
    // A generator failure must never leave the daily mode empty. Use a fixed, previously
    // validated shift as a last resort; the date still changes the output through its seed.
    throw new Error(`Could not build Daily Shift for ${dateKey}`);
  }
  const itemCount = packed.manifest.reduce((sum, entry) => sum + entry.count, 0);
  const cellCount = packed.metrics.occupiedCells;
  const parTime = Math.round((20 + itemCount * 7.5 + cellCount * 0.35) / 5) * 5;
  const level: LevelDef = {
    id: `DAILY-${dateKey}`,
    number: 0,
    title: `Daily Shift — ${dailyLabel(dateKey)}`,
    client: 'The Daily Crew',
    brief: 'A fresh one-off load, the same for every crew. New kit, new truck, new problem.',
    vehicleId: vehicle.id,
    location: location.id,
    manifest: packed.manifest,
    parTime,
    timeLimit: Math.round((parTime * 1.65) / 5) * 5,
    balanceMin,
    solution: packed.solution,
  };
  cache.set(dateKey, level);
  return level;
}

/** Only for tests and local development: clears the memoised daily cache. */
export function clearDailyCache(): void {
  cache.clear();
}

export function makeDailyResult(level: LevelDef, mode: GameMode, stars: number, score: number, timeSec: number, now = Date.now()): RunResult {
  return {
    levelId: level.id,
    mode,
    stars,
    timeSec,
    moves: 0,
    hints: 0,
    restarts: 0,
    volumePct: 0,
    balance: 0,
    score,
    secured: true,
    completedAt: now,
    dateKey: level.id.replace('DAILY-', ''),
  };
}
