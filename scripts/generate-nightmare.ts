import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cellVolume, equipmentDef } from '../src/game/equipment';
import { generatePacking } from '../src/game/levels/generator';
import type { LevelDef, ManifestEntry, SolutionPiece, LocationId } from '../src/game/types';
import { VEHICLE_BY_ID } from '../src/game/vehicles';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

interface NightmareSpec {
  id: string;
  title: string;
  vehicleId: string;
  location: LocationId;
  targetPct: number;
  balanceMin: number;
  twist: NonNullable<LevelDef['twist']>;
  generatorLevel: number;
  brief: string;
  requireFragile?: boolean;
}

const SPECS: NightmareSpec[] = [
  {
    id: 'N001', title: 'The Wrong Motor', vehicleId: 'transit', location: 'london_street',
    targetPct: 34, balanceMin: 45, twist: 'wrong_truck', generatorLevel: 100,
    brief: 'Wrong truck! The driver has brought a Transit instead of the big rigid. Make it fit.',
  },
  {
    id: 'N002', title: 'One More Case', vehicleId: 'rigid18', location: 'backstage',
    targetPct: 55, balanceMin: 45, twist: 'surprise', generatorLevel: 100,
    brief: 'The client has found one more case. It turns up halfway through. Obviously.',
  },
  {
    id: 'N003', title: 'Glass Ceiling', vehicleId: 'rigid18', location: 'arena',
    targetPct: 56, balanceMin: 45, twist: 'fragile_run', generatorLevel: 100,
    brief: 'The lighting order has doubled. Glass, lenses and zero patience for things on top.',
    requireFragile: true,
  },
  {
    id: 'N004', title: 'Tight Squeeze', vehicleId: 'rigid18', location: 'exhibition',
    targetPct: 63, balanceMin: 65, twist: 'tight_balance', generatorLevel: 100,
    brief: 'Same truck, more kit, and the Gaffer wants the centre of gravity dead centre.',
  },
  {
    id: 'N005', title: 'Surprise Delivery', vehicleId: 'artic44', location: 'festival',
    targetPct: 52, balanceMin: 45, twist: 'surprise', generatorLevel: 100,
    brief: 'A completely normal festival load. Nothing unexpected will happen. Probably.',
  },
  {
    id: 'N006', title: "Gaffer's Revenge", vehicleId: 'artic44', location: 'stadium',
    targetPct: 59, balanceMin: 55, twist: 'surprise', generatorLevel: 100,
    brief: 'He remembers what you did with the deck legs. There is extra kit. There is always extra kit.',
  },
  {
    id: 'N007', title: 'Two Left Feet', vehicleId: 'rigid7_5', location: 'night_shift',
    targetPct: 47, balanceMin: 45, twist: 'wrong_truck', generatorLevel: 100,
    brief: 'The 18-tonner has gone to the wrong postcode. A 7.5-tonner is here. You see the problem.',
  },
  {
    id: 'N008', title: 'Fragile Friday', vehicleId: 'artic44', location: 'muddy_field',
    targetPct: 57, balanceMin: 45, twist: 'fragile_run', generatorLevel: 100,
    brief: 'Rain, mud and a trailer full of moving-head cases. Nothing goes on top. Not even a raincoat.',
    requireFragile: true,
  },
  {
    id: 'N009', title: 'Tea Is Getting Cold', vehicleId: 'artic44', location: 'christmas',
    targetPct: 65, balanceMin: 60, twist: 'tight_balance', generatorLevel: 100,
    brief: 'The highest fill yet and a tight balance target. The kettle is a distant dream.',
  },
  {
    id: 'N010', title: 'Panto Overtime', vehicleId: 'rigid18', location: 'christmas',
    targetPct: 58, balanceMin: 45, twist: 'surprise', generatorLevel: 100,
    brief: 'Oh no it isn\u2019t all on the manifest. Oh yes it is. Something else turns up late.',
  },
  {
    id: 'N011', title: 'Wrong Lane, Right Load', vehicleId: 'rigid7_5', location: 'london_street',
    targetPct: 44, balanceMin: 45, twist: 'wrong_truck', generatorLevel: 100,
    brief: 'The delivery address changed and so did the truck. A 7.5-tonne rig has to swallow the lot.',
  },
  {
    id: 'N012', title: 'The Nightmare Finale', vehicleId: 'artic44', location: 'arena',
    targetPct: 67, balanceMin: 60, twist: 'surprise', generatorLevel: 100,
    brief: 'Everything. Every awkward shape. One big trailer. And one last surprise.',
  },
];

function countItems(manifest: ManifestEntry[]): number {
  return manifest.reduce((sum, entry) => sum + entry.count, 0);
}

function cells(manifest: ManifestEntry[]): number {
  return manifest.reduce((sum, entry) => sum + cellVolume(equipmentDef(entry.typeId)) * entry.count, 0);
}

function roundTime(seconds: number): number {
  return Math.round(seconds / 5) * 5;
}

const levels: LevelDef[] = [];

for (const spec of SPECS) {
  const vehicle = VEHICLE_BY_ID[spec.vehicleId];
  let packed = null;
  let attempts = 0;
  for (; attempts < 800 && !packed; attempts += 1) {
    const candidate = generatePacking({
      levelNumber: spec.generatorLevel,
      seed: `LOAD-OUT-NIGHTMARE-${spec.id}-${attempts}`,
      vehicle,
      targetPct: spec.targetPct,
      balanceMin: spec.balanceMin,
    });
    if (!candidate) continue;
    if (spec.requireFragile && !candidate.manifest.some((entry) => equipmentDef(entry.typeId).fragile)) continue;
    packed = candidate;
  }
  if (!packed) throw new Error(`Could not generate ${spec.id}`);
  const solution: SolutionPiece[] = packed.solution;
  let surprise: LevelDef['surprise'];
  if (spec.twist === 'surprise') {
    const candidates = [...packed.manifest].sort((a, b) => cellVolume(equipmentDef(b.typeId)) - cellVolume(equipmentDef(a.typeId)));
    surprise = {
      typeId: candidates[0].typeId,
      revealAtFraction: spec.id === 'N012' ? 0.62 : 0.45,
    };
  }
  const parTime = roundTime(20 + countItems(packed.manifest) * 7.5 + cells(packed.manifest) * 0.35);
  levels.push({
    id: spec.id,
    number: levels.length + 1,
    title: spec.title,
    client: 'The Gaffer',
    brief: spec.brief,
    vehicleId: spec.vehicleId,
    location: spec.location,
    manifest: packed.manifest,
    parTime,
    timeLimit: roundTime(parTime * 1.65),
    balanceMin: spec.balanceMin,
    solution,
    twist: spec.twist,
    ...(surprise ? { surprise } : {}),
  });
  console.log(`${spec.id} ${spec.title.padEnd(26)} ${vehicle.short.padEnd(10)} ${String(countItems(packed.manifest)).padStart(2)} items  ${attempts + 1} tries`);
}

const out = `// Generated by scripts/generate-nightmare.ts. Do not edit by hand.\nimport type { LevelDef } from '../types';\n\nexport const NIGHTMARE_LEVELS: LevelDef[] = ${JSON.stringify(levels, null, 2)};\n`;
writeFileSync(resolve(ROOT, 'src/game/levels/nightmare.ts'), out);
console.log(`\nGenerated ${levels.length} Nightmare Shift levels.`);
