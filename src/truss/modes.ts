/**
 * Truss Master — the nine game modes, their run setup, star rules and daily
 * blueprint selection. Pure logic: the overlay reads these and drives the
 * ConstructionEngine; nothing here touches the DOM.
 */
import { canonicalizePlacement, getComponent, requireComponent } from './components';
import { ConstructionEngine, solveWithHints } from './engine';
import { getLevel, LEVELS } from './levels';
import { normalizedPieces } from './placement';
import type { LevelDef, PlacedPiece } from './types';
import { hashString } from './types';

export type TrussModeId =
  | 'build'
  | 'missing'
  | 'fix'
  | 'clock'
  | 'limited'
  | 'memory'
  | 'getout'
  | 'free'
  | 'daily';

export interface TrussModeDef {
  id: TrussModeId;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  /** True when the mode runs against a blueprint/level. */
  needsLevel: boolean;
  starred: boolean;
  timed: boolean;
  exitRequired: boolean;
  /** 'full' exposes the whole palette; 'stock' only shows and counts stock. */
  inventory: 'full' | 'stock';
  rules: string[];
  accent: string;
}

export const TRUSS_MODES: readonly TrussModeDef[] = Object.freeze([
  {
    id: 'build',
    name: 'Build It',
    tagline: 'The blueprint, the palette, your rig.',
    description: 'The classic build: assemble the blueprint from an unlimited palette. Untimed — take your time and chase three stars with no hints and barely a wrong tap.',
    icon: '🔧',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'full',
    rules: ['Untimed', 'Full palette', '3★ = no hints, ≤ 2 wrong taps'],
    accent: '#2f8cff',
  },
  {
    id: 'missing',
    name: 'Missing Piece',
    tagline: 'Most of the rig is up. Finish the last few parts.',
    description: 'The crew already built most of the structure. Your job is the last few pieces — the stock ledger holds exactly what is missing and nothing else.',
    icon: '🧩',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'stock',
    rules: ['Pre-built rig', 'Only the missing pieces in stock', '3★ = no hints, ≤ 2 wrong taps'],
    accent: '#19b6a8',
  },
  {
    id: 'fix',
    name: 'Fix It',
    tagline: 'Someone built it wrong. Put it right.',
    description: 'Two mistakes are hiding in the rig: a wrong fixture and a beam that is too short. Compare with the blueprint, pull the faulty parts and rebuild them properly.',
    icon: '🛠️',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'full',
    rules: ['2 deliberate faults', 'Remove the wrong parts, place the right ones', '3★ = no hints, ≤ 2 wrong taps'],
    accent: '#ff8a22',
  },
  {
    id: 'clock',
    name: 'Against the Clock',
    tagline: 'Beat the timer. Three stars for speed.',
    description: 'Same blueprint, but the countdown is running. The rig completes the moment it matches the blueprint — stars come from how much time is left on the clock.',
    icon: '⏱️',
    needsLevel: true,
    starred: true,
    timed: true,
    exitRequired: false,
    inventory: 'full',
    rules: ['Countdown', 'Auto-complete on target match', '3★ = finish with 50%+ time left'],
    accent: '#ff5a87',
  },
  {
    id: 'limited',
    name: 'Limited Stock',
    tagline: 'Only the parts on the manifest. No spares.',
    description: 'The pallet holds exactly the parts the blueprint needs — no more. Every piece you put down comes out of stock and comes back when you remove it. Plan the build, not just the next tap.',
    icon: '📦',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'stock',
    rules: ['Stock = exact blueprint quantities', 'Palette shows what is left', 'Removing a part returns it to stock'],
    accent: '#c58b2a',
  },
  {
    id: 'memory',
    name: 'Memory Build',
    tagline: 'Study the blueprint, then build it from memory.',
    description: 'The blueprint is shown for a few seconds, then hidden. Build what you remember. Peeking at the reference costs a peek — three stars means no peeks at all.',
    icon: '🧠',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'full',
    rules: ['Blueprint preview, then hidden', 'Peek costs a peek', '3★ = zero peeks, ≤ 2 wrong taps'],
    accent: '#7648ff',
  },
  {
    id: 'getout',
    name: 'Get Out',
    tagline: 'Finish the rig, then get off site before the gates lock.',
    description: 'The site is closing. Build the rig against the countdown, then hit GET OUT the moment it is complete. If the clock runs out while you are still admiring your work, you lose.',
    icon: '🏃',
    needsLevel: true,
    starred: true,
    timed: true,
    exitRequired: true,
    inventory: 'full',
    rules: ['Countdown', 'Completion arms the GET OUT button', 'Must press GET OUT before time runs out', '3★ = get out with 50%+ time left'],
    accent: '#e0483e',
  },
  {
    id: 'free',
    name: 'Free Build',
    tagline: 'No blueprint. No timer. Just build.',
    description: 'An empty site and the full catalogue. Build a rig for fun, then save it to Blueprint Studio and turn it into a challenge for later.',
    icon: '🎨',
    needsLevel: false,
    starred: false,
    timed: false,
    exitRequired: false,
    inventory: 'full',
    rules: ['Empty site', 'No target, no timer, no stars', 'Save your rig to Blueprint Studio'],
    accent: '#3bb273',
  },
  {
    id: 'daily',
    name: 'Daily Blueprint',
    tagline: 'One seeded blueprint a day. Same rig for everyone.',
    description: 'A new blueprint every local calendar day, picked by date hash so every crew gets the same rig. One ranked attempt per day — replays are welcome but unranked.',
    icon: '📅',
    needsLevel: true,
    starred: true,
    timed: false,
    exitRequired: false,
    inventory: 'full',
    rules: ['Date-seeded blueprint', 'One ranked attempt per day', 'Streak counts consecutive days'],
    accent: '#0e9fb8',
  },
]);

const MODE_BY_ID = new Map<TrussModeId, TrussModeDef>(TRUSS_MODES.map((m) => [m.id, m]));

export function getMode(id: TrussModeId): TrussModeDef {
  return MODE_BY_ID.get(id) ?? TRUSS_MODES[0];
}

export function isTrussModeId(value: string): value is TrussModeId {
  return MODE_BY_ID.has(value as TrussModeId);
}

/* -------------------------------------------------------------------------- */
/* Run configuration                                                          */
/* -------------------------------------------------------------------------- */

export interface ModeRunConfig {
  mode: TrussModeId;
  level: LevelDef;
  target: PlacedPiece[];
  initialPieces: PlacedPiece[];
  initialStock: Record<string, number> | null;
  timed: boolean;
  timeLimitSec: number;
  exitRequired: boolean;
  /** Seconds the blueprint is shown before it is hidden (Memory Build). */
  previewSec: number;
  blueprintHiddenAtStart: boolean;
  starsEnabled: boolean;
  showGhostAtStart: boolean;
  dailyDate?: string;
  faults: FixFault[];
}

export function countStock(pieces: PlacedPiece[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of pieces) out[p.componentId] = (out[p.componentId] ?? 0) + 1;
  return out;
}

/* ---- Missing Piece plan --------------------------------------------------- */

export interface MissingPlan {
  initialPieces: PlacedPiece[];
  stock: Record<string, number>;
  missing: PlacedPiece[];
}

const missingPlanCache = new Map<string, MissingPlan>();

/**
 * Choose the last few pieces of the build order as the missing ones. Because
 * the target is a valid build sequence, any prefix is a valid rig and the
 * suffix can be rebuilt in order. We still prove it with the real hint solver.
 */
export function getMissingPlan(level: LevelDef): MissingPlan {
  const cached = missingPlanCache.get(level.id);
  if (cached) return cached;
  const target = normalizedPieces(level.pieces);
  const n = target.length;
  let chosen: MissingPlan | null = null;
  const kMax = Math.min(5, Math.max(2, Math.ceil(n * 0.22)), Math.max(1, n - 1));
  for (let k = kMax; k >= 1; k -= 1) {
    const initialPieces = target.slice(0, n - k);
    const missing = target.slice(n - k);
    const stock = countStock(missing);
    if (Object.keys(stock).length === 0) continue;
    const probe = new ConstructionEngine({ grid: level.grid, target, initialPieces, stock });
    const result = solveWithHints(probe, target);
    if (result.solved) {
      chosen = { initialPieces, stock, missing };
      break;
    }
  }
  if (!chosen) {
    // Fallback: full build with stock equal to the blueprint (still a stock puzzle).
    chosen = { initialPieces: [], stock: countStock(target), missing: target };
  }
  missingPlanCache.set(level.id, chosen);
  return chosen;
}

/* ---- Fix It plan ---------------------------------------------------------- */

export interface FixFault {
  /** Index in the target list that was corrupted. */
  index: number;
  expected: PlacedPiece;
  actual: PlacedPiece;
  note: string;
  kind: 'fixture' | 'truss' | 'extra';
}

export interface FixPlan {
  initialPieces: PlacedPiece[];
  faults: FixFault[];
}

const fixPlanCache = new Map<string, FixPlan>();

const FIXTURE_SWAP: Record<string, string> = {
  'light-par': 'light-beam',
  'light-beam': 'light-par',
};

function shortenTrussId(componentId: string): string | null {
  const comp = getComponent(componentId);
  if (!comp || comp.category !== 'truss' || !comp.span) return null;
  const spans = [8, 6, 5, 4, 3, 2, 1];
  const idx = spans.indexOf(comp.span);
  if (idx < 0 || idx + 1 >= spans.length) return null;
  const shorter = spans[idx + 1];
  const label: Record<number, string> = { 1: '0.5', 2: '1', 3: '1.5', 4: '2', 5: '2.5', 6: '3', 8: '4' };
  return `${comp.family}-${label[shorter]}`;
}

/**
 * Inject two deliberate faults into a finished blueprint:
 *  1. a light fixture is swapped for the other fixture type;
 *  2. a truss section is replaced by the next size down (a beam that is too short).
 * Removing both wrong pieces and placing the two blueprint parts solves the run.
 */
export function getFixPlan(level: LevelDef): FixPlan {
  const cached = fixPlanCache.get(level.id);
  if (cached) return cached;
  const target = normalizedPieces(level.pieces);
  const faults: FixFault[] = [];
  const initial = target.map((p) => ({ ...p, anchor: [...p.anchor] as [number, number, number] }));
  const used = new Set<number>();

  // 1. Fixture swap.
  let fixtureIdx = -1;
  for (let i = 0; i < target.length; i += 1) {
    if (FIXTURE_SWAP[target[i].componentId]) {
      fixtureIdx = i;
      break;
    }
  }
  if (fixtureIdx < 0) {
    for (let i = 0; i < target.length; i += 1) {
      if (target[i].componentId === 'led-panel') {
        fixtureIdx = i;
        break;
      }
    }
    if (fixtureIdx >= 0) {
      const expected = target[fixtureIdx];
      const actual = canonicalizePlacement(requireComponent('light-par'), { ...expected, componentId: 'light-par' });
      initial[fixtureIdx] = actual;
      used.add(fixtureIdx);
      faults.push({ index: fixtureIdx, expected, actual, note: 'An LED panel has been swapped for a par wash.', kind: 'fixture' });
    }
  } else {
    const expected = target[fixtureIdx];
    const replacement = FIXTURE_SWAP[expected.componentId];
    const actual = canonicalizePlacement(requireComponent(replacement), { ...expected, componentId: replacement });
    initial[fixtureIdx] = actual;
    used.add(fixtureIdx);
    faults.push({
      index: fixtureIdx,
      expected,
      actual,
      note: expected.componentId === 'light-par' ? 'A par wash has been swapped for a beam head.' : 'A beam head has been swapped for a par wash.',
      kind: 'fixture',
    });
  }

  // 2. Short truss fault — prefer the last truss that has a shorter catalogue sibling.
  for (let i = target.length - 1; i >= 0; i -= 1) {
    if (used.has(i)) continue;
    const expected = target[i];
    const comp = getComponent(expected.componentId);
    if (!comp || comp.category !== 'truss') continue;
    const shorter = shortenTrussId(expected.componentId);
    if (!shorter) continue;
    const actual = canonicalizePlacement(requireComponent(shorter), { ...expected, componentId: shorter });
    initial[i] = actual;
    used.add(i);
    faults.push({
      index: i,
      expected,
      actual,
      note: `${comp.name} has been replaced with a ${requireComponent(shorter).name} — 0.5 m too short.`,
      kind: 'truss',
    });
    break;
  }

  const plan: FixPlan = { initialPieces: initial, faults };
  fixPlanCache.set(level.id, plan);
  return plan;
}

/* ---- Daily Blueprint ------------------------------------------------------ */

export function dateKeyOf(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function dailyIndexFor(dateKey: string, count = LEVELS.length): number {
  return hashString(`loadout-truss-daily:${dateKey}`) % Math.max(1, count);
}

/** The date-seeded blueprint. Same date -> same level, for every crew. */
export function getDailyLevel(dateKey: string): LevelDef {
  const base = LEVELS[dailyIndexFor(dateKey)];
  return {
    ...base,
    id: `daily-${dateKey}`,
    order: undefined,
    name: `Daily Blueprint · ${base.name}`,
    tagline: `${dateKey} — ${base.tagline}`,
    kind: 'daily',
  };
}

/* ---- Building the run config ---------------------------------------------- */

export interface RunConfigOptions {
  /** Local YYYY-MM-DD for Daily Blueprint. Defaults to today. */
  dateKey?: string;
}

export function buildRunConfig(modeId: TrussModeId, level: LevelDef, options: RunConfigOptions = {}): ModeRunConfig {
  const mode = getMode(modeId);
  const target = normalizedPieces(level.pieces);
  const timeLimitSec = Math.max(30, level.par?.timeSec || Math.round(30 + target.length * 6));
  const base: ModeRunConfig = {
    mode: modeId,
    level,
    target,
    initialPieces: [],
    initialStock: null,
    timed: false,
    timeLimitSec,
    exitRequired: false,
    previewSec: 0,
    blueprintHiddenAtStart: false,
    starsEnabled: mode.starred,
    showGhostAtStart: true,
    faults: [],
  };

  switch (modeId) {
    case 'build':
      return base;
    case 'clock':
      return { ...base, timed: true };
    case 'getout':
      return { ...base, timed: true, exitRequired: true };
    case 'limited':
      return { ...base, initialStock: countStock(target) };
    case 'missing': {
      const plan = getMissingPlan(level);
      return { ...base, initialPieces: plan.initialPieces, initialStock: { ...plan.stock } };
    }
    case 'fix': {
      const plan = getFixPlan(level);
      return { ...base, initialPieces: plan.initialPieces, faults: plan.faults };
    }
    case 'memory': {
      const previewSec = Math.min(14, Math.max(5, Math.round(4 + target.length * 0.14)));
      return { ...base, previewSec, blueprintHiddenAtStart: true, showGhostAtStart: false };
    }
    case 'free':
      return { ...base, target: [], starsEnabled: false, showGhostAtStart: false };
    case 'daily': {
      const dateKey = options.dateKey ?? dateKeyOf(new Date());
      return { ...base, dailyDate: dateKey };
    }
  }
}

/** The level used for a "Play challenge" run generated from a Studio design. */
export function studioChallengeLevel(design: {
  id: string;
  name: string;
  description?: string;
  grid: LevelDef['grid'];
  pieces: PlacedPiece[];
  theme?: LevelDef['theme'];
}): LevelDef {
  const pieces = normalizedPieces(design.pieces);
  const timeSec = Math.max(60, Math.round(30 + pieces.length * 6));
  return {
    schema: 'loadout.truss.level',
    version: 1,
    id: `studio-${design.id}`,
    name: design.name || 'Studio Challenge',
    tagline: 'Your design, your challenge.',
    description: design.description || 'A blueprint designed in Blueprint Studio.',
    difficulty: 2,
    theme: design.theme ?? 'warehouse',
    grid: { ...design.grid },
    pieces,
    par: { timeSec, buildSeconds: timeSec },
    kind: 'studio',
  };
}

/** Convenience: the level a mode opens from the hub. */
export function levelForMode(modeId: TrussModeId, dateKey: string, lastLevelId?: string): LevelDef {
  if (modeId === 'daily') return getDailyLevel(dateKey);
  if (lastLevelId) {
    const found = getLevel(lastLevelId);
    if (found) return found;
  }
  return LEVELS[0];
}

/* -------------------------------------------------------------------------- */
/* Stars, scoring, results                                                    */
/* -------------------------------------------------------------------------- */

export interface RunStats {
  hints: number;
  errors: number;
  peeks: number;
  elapsedSec: number;
  remainingSec: number;
  completed: boolean;
  /** Get Out only: true once the player has pressed GET OUT. */
  exited: boolean;
}

export function emptyRunStats(timeLimitSec: number): RunStats {
  return { hints: 0, errors: 0, peeks: 0, elapsedSec: 0, remainingSec: timeLimitSec, completed: false, exited: false };
}

/**
 * Star rules. 0 stars means the run did not finish (or has no star rating).
 *  - Build It / Missing Piece / Fix It / Limited Stock / Daily: 3★ no hints + ≤2
 *    wrong taps, 2★ ≤1 hint and ≤5 wrong taps, otherwise 1★.
 *  - Against the Clock / Get Out: 3★ with 50%+ time left, 2★ with 20%+, else 1★.
 *  - Memory Build: 3★ zero peeks, 2★ at most one peek, otherwise 1★.
 *  - Free Build: no stars.
 */
export function computeStars(cfg: Pick<ModeRunConfig, 'mode' | 'timed' | 'exitRequired' | 'starsEnabled' | 'timeLimitSec'>, stats: RunStats): number {
  if (!cfg.starsEnabled) return 0;
  if (!stats.completed) return 0;
  if (cfg.mode === 'getout' && !stats.exited) return 0;
  if (cfg.mode === 'clock' || cfg.mode === 'getout') {
    const ratio = cfg.timeLimitSec > 0 ? stats.remainingSec / cfg.timeLimitSec : 0;
    return ratio >= 0.5 ? 3 : ratio >= 0.2 ? 2 : 1;
  }
  if (cfg.mode === 'memory') {
    const attempts = stats.hints + stats.peeks;
    if (attempts === 0 && stats.errors <= 2) return 3;
    if (attempts <= 2 && stats.errors <= 6) return 2;
    return 1;
  }
  if (stats.hints === 0 && stats.errors <= 2) return 3;
  if (stats.hints <= 1 && stats.errors <= 5) return 2;
  return 1;
}

export function scoreRun(
  cfg: Pick<ModeRunConfig, 'mode' | 'timed' | 'starsEnabled' | 'timeLimitSec'>,
  stats: RunStats,
  stars: number,
): number {
  if (!cfg.starsEnabled || !stats.completed || stars <= 0) return 0;
  const base = 600 + stars * 300;
  const penalties = stats.hints * 100 + stats.peeks * 75 + stats.errors * 25;
  const timeBonus = cfg.timed
    ? Math.round(Math.max(0, stats.remainingSec) * 4)
    : Math.round(Math.max(0, cfg.timeLimitSec - stats.elapsedSec) * 2);
  return Math.max(100, base + Math.min(600, timeBonus) - penalties);
}

/** Human-readable summary of the star rules for HUD / results. */
export function starRuleText(cfg: Pick<ModeRunConfig, 'mode' | 'timed' | 'exitRequired'>): string {
  if (cfg.mode === 'free') return 'Sandbox — no stars, no timer. Save it to Blueprint Studio.';
  if (cfg.mode === 'memory') return '3★: zero peeks, ≤ 2 wrong taps · 2★: ≤ 2 peeks or attempts.';
  if (cfg.mode === 'clock') return '3★: finish with 50%+ on the clock · 2★: 20%+.';
  if (cfg.mode === 'getout') return '3★: GET OUT with 50%+ left · 2★: 20%+. Finish, then get out!';
  return '3★: no hints, ≤ 2 wrong taps · 2★: ≤ 1 hint, ≤ 5 wrong taps.';
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}
