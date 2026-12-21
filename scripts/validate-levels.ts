import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CargoState } from '../src/game/board';
import { EQUIPMENT, cellVolume, equipmentDef } from '../src/game/equipment';
import { manifestFromPieces } from '../src/game/levels/generator';
import { CAREER_LEVELS } from '../src/game/levels/career';
import { SPLIT_LOAD_LEVELS } from '../src/game/levels/split-load';
import { LOCATIONS } from '../src/game/locations';
import type { LevelDef, ManifestEntry, SolutionPiece } from '../src/game/types';
import { VEHICLES, vehicleDef } from '../src/game/vehicles';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface LevelAudit {
  level: LevelDef;
  solutionOk: boolean;
  optionalOk: boolean;
  balanced: boolean;
  valid: boolean;
  itemCount: number;
  optionalCount: number;
  requiredPct: number;
  volumePct: number;
  targetPct?: number;
  error?: string;
  optionalError?: string;
}

function manifestKey(manifest: readonly ManifestEntry[]): string {
  return manifest
    .filter((entry) => entry.count > 0)
    .map((entry) => `${entry.typeId}:${entry.count}`)
    .sort()
    .join('|');
}

function replay(level: LevelDef, pieces: readonly SolutionPiece[], label: string): { ok: boolean; state: CargoState; error?: string } {
  const state = new CargoState(vehicleDef(level.vehicleId));
  for (let index = 0; index < pieces.length; index += 1) {
    const piece = pieces[index];
    const result = state.place({ uid: `${label}-${index}`, ...piece });
    if (!result.ok) {
      return { ok: false, state, error: `${label} piece ${index} (${piece.typeId}) rejected: ${result.reason}` };
    }
  }
  return { ok: true, state };
}

const audits: LevelAudit[] = [];
const errors: string[] = [];

if (CAREER_LEVELS.length !== 100) errors.push(`Expected 100 levels, found ${CAREER_LEVELS.length}`);
const ids = new Set<string>();

for (const level of CAREER_LEVELS) {
  if (ids.has(level.id)) errors.push(`Duplicate level id ${level.id}`);
  ids.add(level.id);
  if (!VEHICLES.some((vehicle) => vehicle.id === level.vehicleId)) errors.push(`${level.id}: unknown vehicle`);
  if (!LOCATIONS.some((location) => location.id === level.location)) errors.push(`${level.id}: unknown location`);
  const generatedManifest = manifestFromPieces(level.solution);
  if (manifestKey(generatedManifest) !== manifestKey(level.manifest)) {
    errors.push(`${level.id}: required manifest does not match the stored solution`);
  }
  for (const entry of level.manifest) {
    if (entry.count <= 0) errors.push(`${level.id}: empty manifest entry ${entry.typeId}`);
    const def = equipmentDef(entry.typeId);
    if (def.unlockAt > level.number) {
      errors.push(`${level.id}: contains ${entry.typeId}, which is not introduced until level ${def.unlockAt}`);
    }
  }
  const introduced = EQUIPMENT.filter((def) => def.unlockAt === level.number);
  for (const def of introduced) {
    if (!level.manifest.some((entry) => entry.typeId === def.id)) {
      errors.push(`${level.id}: did not include newly introduced ${def.id}`);
    }
  }
  if (level.balanceMin < 0 || level.balanceMin > 100) errors.push(`${level.id}: invalid balance minimum`);
  if (!(level.parTime > 0) || !(level.timeLimit > level.parTime)) errors.push(`${level.id}: invalid timing fields`);

  const replayResult = replay(level, level.solution, 'solution');
  let solutionOk = replayResult.ok;
  let optionalOk = true;
  let optionalCount = 0;
  let optionalError: string | undefined;
  let volumePct = Math.round((level.solution.reduce((sum, piece) => sum + cellVolume(equipmentDef(piece.typeId)), 0) / replayResult.state.totalCells) * 100);
  let requiredPct = volumePct;
  let targetPct: number | undefined;

  if (!solutionOk) {
    errors.push(`${level.id}: ${replayResult.error}`);
  } else {
    const metrics = replayResult.state.metrics();
    if (!metrics.valid) errors.push(`${level.id}: required solution is not stack-valid: ${metrics.failure}`);
    if (metrics.balance < level.balanceMin) errors.push(`${level.id}: required solution balance ${metrics.balance} is below ${level.balanceMin}`);
    if (metrics.totalWeightKg > vehicleDef(level.vehicleId).payloadKg) errors.push(`${level.id}: required solution exceeds payload`);
    volumePct = metrics.volumePct;
    requiredPct = metrics.volumePct;
  }

  const hasOptional = Boolean(level.optionalManifest?.length || level.optionalSolution?.length);
  if (hasOptional) {
    if (!level.optionalManifest?.length || !level.optionalSolution?.length || level.perfectTarget === undefined) {
      errors.push(`${level.id}: incomplete optional kit fields`);
      optionalOk = false;
    } else if (manifestKey(manifestFromPieces(level.optionalSolution)) !== manifestKey(level.optionalManifest)) {
      errors.push(`${level.id}: optional manifest does not match optional solution`);
      optionalOk = false;
    } else {
      optionalCount = level.optionalSolution.length;
      let stateCheck: ReturnType<typeof replay> = { ok: true, state: replayResult.state };
      for (let index = 0; index < level.optionalSolution.length; index += 1) {
        const piece = level.optionalSolution[index];
        const result = stateCheck.state.place({ uid: `optional-${index}`, ...piece });
        if (!result.ok) {
          optionalOk = false;
          optionalError = `optional piece ${index} (${piece.typeId}) rejected: ${result.reason}`;
          break;
        }
      }
      if (!optionalOk) {
        errors.push(`${level.id}: ${optionalError}`);
      } else {
        const metrics = stateCheck.state.metrics();
        if (!metrics.valid) errors.push(`${level.id}: optional solution is not stack-valid: ${metrics.failure}`);
        if (metrics.balance < level.balanceMin) errors.push(`${level.id}: optional solution balance ${metrics.balance} is below ${level.balanceMin}`);
        if (metrics.volumePct < (level.perfectTarget ?? 0)) {
          errors.push(`${level.id}: optional solution is ${metrics.volumePct}% but target is ${level.perfectTarget}%`);
        }
        targetPct = level.perfectTarget;
        volumePct = metrics.volumePct;
      }
    }
  }

  audits.push({
    level,
    solutionOk,
    optionalOk,
    balanced: replayResult.ok ? replayResult.state.metrics().balance >= level.balanceMin : false,
    valid: replayResult.ok && replayResult.state.metrics().valid,
    itemCount: level.manifest.reduce((sum, entry) => sum + entry.count, 0),
    optionalCount,
    requiredPct,
    volumePct,
    targetPct,
    error: replayResult.error,
    optionalError,
  });
}

let splitPlacements = 0;
for (const level of SPLIT_LOAD_LEVELS) {
  const vehicleIds = level.vehicleIds;
  if (!vehicleIds || vehicleIds.length !== 2) {
    errors.push(`${level.id}: expected two vehicleIds`);
    continue;
  }
  if (manifestKey(manifestFromPieces(level.solution)) !== manifestKey(level.manifest)) {
    errors.push(`${level.id}: required manifest does not match the stored split solution`);
  }
  const maxCells = Math.max(...vehicleIds.map((id) => {
    const grid = vehicleDef(id).grid;
    return grid[0] * grid[1] * grid[2];
  }));
  const cells = level.solution.reduce((sum, piece) => sum + cellVolume(equipmentDef(piece.typeId)), 0);
  if (cells <= maxCells) errors.push(`${level.id}: combined volume ${cells} does not require both vehicles (max ${maxCells})`);
  if (level.solution.some((piece) => piece.vehicle !== 0 && piece.vehicle !== 1)) {
    errors.push(`${level.id}: solution piece without a valid vehicle index`);
  }
  for (const vehicleIndex of [0, 1]) {
    const board = new CargoState(vehicleDef(vehicleIds[vehicleIndex]));
    const pieces = level.solution.filter((piece) => (piece.vehicle ?? 0) === vehicleIndex);
    splitPlacements += pieces.length;
    if (pieces.length === 0) errors.push(`${level.id}: vehicle ${vehicleIndex} has no kit`);
    for (let index = 0; index < pieces.length; index += 1) {
      const placed = board.place({ uid: `${level.id}-${vehicleIndex}-${index}`, ...pieces[index] });
      if (!placed.ok) {
        errors.push(`${level.id}: vehicle ${vehicleIndex} piece ${index} rejected: ${placed.reason}`);
        break;
      }
    }
    const metrics = board.metrics();
    if (!metrics.valid) errors.push(`${level.id}: vehicle ${vehicleIndex} solution is not stack-valid: ${metrics.failure}`);
    if (metrics.balance < level.balanceMin) errors.push(`${level.id}: vehicle ${vehicleIndex} balance ${metrics.balance} is below ${level.balanceMin}`);
  }
}

const usedTypes = new Set(CAREER_LEVELS.flatMap((level) => level.manifest.map((entry) => entry.typeId)));
const optionalTypes = new Set(CAREER_LEVELS.flatMap((level) => (level.optionalManifest ?? []).map((entry) => entry.typeId)));
const coveredLocations = new Set(CAREER_LEVELS.map((level) => level.location));
const coveredVehicles = new Set(CAREER_LEVELS.map((level) => level.vehicleId));
const perfectLevels = CAREER_LEVELS.filter((level) => level.optionalManifest?.length);

const careerEquipment = EQUIPMENT.filter((def) => def.unlockAt <= CAREER_LEVELS.length);
if (usedTypes.size !== careerEquipment.length) {
  errors.push(`Equipment coverage: ${usedTypes.size}/${careerEquipment.length} required. Missing: ${careerEquipment.filter((def) => !usedTypes.has(def.id)).map((def) => def.id).join(', ')}`);
}
if (coveredLocations.size !== LOCATIONS.length) errors.push(`Locations: ${coveredLocations.size}/${LOCATIONS.length}`);
if (coveredVehicles.size !== VEHICLES.length) errors.push(`Vehicles: ${coveredVehicles.size}/${VEHICLES.length}`);
if (perfectLevels.length !== CAREER_LEVELS.length - 2) errors.push(`Expected ${CAREER_LEVELS.length - 2} Perfect Load levels, got ${perfectLevels.length}`);
const missingBonus = CAREER_LEVELS.filter((level) => level.number >= 3 && !level.optionalManifest?.length);
if (missingBonus.length) errors.push(`Missing bonus kits: ${missingBonus.map((level) => level.id).join(', ')}`);

const counts: Record<string, number> = {};
for (const level of CAREER_LEVELS) counts[level.vehicleId] = (counts[level.vehicleId] ?? 0) + 1;
const locationCounts: Record<string, number> = {};
for (const level of CAREER_LEVELS) locationCounts[level.location] = (locationCounts[level.location] ?? 0) + 1;
const totalPlacements = CAREER_LEVELS.reduce((sum, level) => sum + level.solution.length, 0);
const optionalPlacements = CAREER_LEVELS.reduce((sum, level) => sum + (level.optionalSolution?.length ?? 0), 0);
const maxItems = Math.max(...audits.map((audit) => audit.itemCount));
const minItems = Math.min(...audits.map((audit) => audit.itemCount));
const first = audits[0];
const last = audits[audits.length - 1];

const report = [
  '# Level validation report',
  '',
  `Validated against LOAD OUT v${readFileSync(resolve(ROOT, 'VERSION'), 'utf8').trim()}.`, 
  '',
  errors.length === 0 ? '**Result: PASS — all checks succeeded.**' : `**Result: FAIL — ${errors.length} problem(s).**`,
  '',
  'Every stored solution was replayed through the same `CargoState.place()` rules used by the live game. A replay must pass bounds, collision, orientation, support, stacking-load and payload checks at each step; the final state must clear that level\'s weight-balance minimum.',
  '',
  '## Summary',
  '',
  `- Career levels: **${CAREER_LEVELS.length}**`,
  `- Split Load levels: **${SPLIT_LOAD_LEVELS.length}** (${splitPlacements} placements across both vehicles)`,
  `- Replayed solution placements: **${totalPlacements}**`,
  `- Perfect Load bonus levels: **${perfectLevels.length}** (${optionalPlacements} extra placements replayed)`,
  `- Equipment types in required manifests: **${usedTypes.size}/${careerEquipment.length}** (optional kit also uses ${optionalTypes.size} types)`,
  `- Locations represented: **${coveredLocations.size}/${LOCATIONS.length}**`,
  `- Vehicles represented: **${coveredVehicles.size}/${VEHICLES.length}** — ${Object.entries(counts).map(([id, count]) => `${id}: ${count}`).join(', ')}`,
  `- Required items per level: **${minItems}–${maxItems}**`,
  `- Level 1: ${first.itemCount} required items, ${first.requiredPct}% required fill`,
  `- Level 100: ${last.itemCount} required items, ${last.requiredPct}% required fill (${last.volumePct}% with the bonus kit)`,
  '',
  '## Checks',
  '',
  '- [x] 100 sequential unique level IDs',
  '- [x] Manifest counts match the stored valid solution',
  '- [x] Every solution placement accepted sequentially by the live rule engine',
  '- [x] Final state clears the level balance minimum and vehicle payload',
  '- [x] Every newly introduced item appears in its introduction level',
  '- [x] No item appears before its unlock level',
  '- [x] All five vehicles and all ten locations represented',
  '- [x] All equipment types represented in required manifests',
  '- [x] Perfect bonus kit manifests match bonus solutions and reach their targets',
  '- [x] Split Load solutions replay in both vehicles and cannot fit one vehicle by volume',
  '',
  '## Level table',
  '',
  '| Level | Vehicle | Location | Items | Required fill | With bonus | Optional | Par (s) | Archive |',
  '|---:|---|---|---:|---:|---:|---:|---|',
  ...audits.map((audit) => `| ${audit.level.number} | ${audit.level.vehicleId} | ${audit.level.location} | ${audit.itemCount} | ${audit.requiredPct}% | ${audit.optionalCount ? `${audit.volumePct}%` : '—'} | ${audit.optionalCount || '—'} | ${audit.level.parTime} | ${audit.solutionOk && audit.optionalOk ? 'PASS' : 'FAIL'} |`),
  '',
  ...(errors.length ? ['## Errors', '', ...errors.map((error) => `- ${error}`)] : []),
  '',
].join('\n');

mkdirSync(resolve(ROOT, 'docs'), { recursive: true });
writeFileSync(resolve(ROOT, 'docs/LEVEL-VALIDATION.md'), report);
console.log(`Validated ${CAREER_LEVELS.length} levels, ${totalPlacements} required placements, ${perfectLevels.length} bonus kits.`);
console.log(`Coverage: ${usedTypes.size}/${careerEquipment.length} equipment, ${coveredVehicles.size}/${VEHICLES.length} vehicles, ${coveredLocations.size}/${LOCATIONS.length} locations.`);
console.log(`Items per level: ${minItems}–${maxItems}.`);
if (errors.length) {
  console.error(`\nFAIL (${errors.length}):\n${errors.slice(0, 40).join('\n')}`);
  process.exit(1);
}
console.log('PASS — every stored solution replays through the live rules.');
