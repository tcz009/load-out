import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EQUIPMENT, cellVolume, equipmentDef } from '../src/game/equipment';
import { extractOptionalKit, generatePacking, type GeneratedPacking } from '../src/game/levels/generator';
import { applyChapterBosses } from '../src/game/levels/chapter-bosses';
import type { LevelDef, ManifestEntry, SolutionPiece } from '../src/game/types';
import { VEHICLE_BY_ID } from '../src/game/vehicles';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const CHAPTERS = [
  {
    name: 'Warehouse Warm-Up',
    location: 'warehouse' as const,
    titles: ['First Day, First Deck', 'Case Closed', 'Mind the Gap', 'Leg Work', 'Long Haul', 'Sound Check', 'Cable Tangle', 'Big Blue Box', 'Let There Be Bass', 'Pallet Cleanser'],
    clients: ['Cockney Events Co.', 'Warehouse 9', 'Thames Stage Hire'],
  },
  {
    name: 'Streetwise Shifts',
    location: 'london_street' as const,
    titles: ['Parking? Never Heard of It', 'Red Bus, Blue Case', 'Curb Your Enthusiasm', 'Drape Escape', 'A Right Royal Load-In', 'Glass Act', 'Small But Mighty', 'Truss Me, It Fits', 'Zebra Crossing', 'Standing Room Only'],
    clients: ['Soho Show Co.', 'Camden Carnival Club', 'East Lane Events'],
  },
  {
    name: 'Show Floor Shuffle',
    location: 'exhibition' as const,
    titles: ['Show Floor Shuffle', 'Ramp It Up', 'Booth or Bust', 'Wiggle Room', 'The Long Run', 'Too Many Lanyards', 'Aisle Be Back', 'Crate Expectations', 'Stack Exchange', 'Line of Duty'],
    clients: ['Bright Ideas Expo', 'Hall 4 Events', 'Exhibition Crew Ltd'],
  },
  {
    name: 'Arena Antics',
    location: 'arena' as const,
    titles: ['Sound of the Underground', 'Cage Rattler', 'Front Row Fixture', 'Seat of Your Pants', 'House Lights Down', 'Fence Club', 'Foot Fault', 'Tube Strike', 'Encore, Encore', 'The Final Countdown'],
    clients: ['The Big Dome', 'North London Noise', 'Arena Live'],
  },
  {
    name: 'Matchday Load-In',
    location: 'stadium' as const,
    titles: ['Matchday Morning', 'Wheel Deal', 'Flag Day', 'Box to Box', 'Half-Time Oranges', 'Extra Time', 'Season Ticket', 'Top of the Table', 'Cup Tie', 'Full-Time Whistle'],
    clients: ['Docklands Rovers', 'Matchday Live', 'North Stand Events'],
  },
  {
    name: 'Festival Fever',
    location: 'festival' as const,
    titles: ['Tent City', 'Main Stage Mambo', 'Bunting Bonanza', 'Sun Cream & Cases', 'Dance Floor Shift', 'Wellies On', 'Backstage Pass', 'Encore in the Sun', 'Big Top, Big Load', 'Last Dance'],
    clients: ['Sunny Field Festivals', 'Meadow Sounds', 'Main Stage Ltd'],
  },
  {
    name: 'Backstage Blitz',
    location: 'backstage' as const,
    titles: ['The Big Trailer', 'Quiet Please', 'Stage Left', 'Curtain Call', 'Green Room Glam', 'Cable City', 'Headliner Hustle', 'Dressing Room Dash', 'Showtime Shuffle', 'One More Number'],
    clients: ['Encore Productions', 'Curtain Up', 'Backstage Bands'],
  },
  {
    name: 'After Dark',
    location: 'night_shift' as const,
    titles: ['Neon Knights', 'Midnight Run', 'After Hours', 'City That Never Sleeps', 'Streetlight Serenade', 'Night Owl', 'Late Licence', 'Lamp Post Lament', 'Dawn Patrol', 'Last Orders'],
    clients: ['After Dark Events', 'Neon Nights', 'Night Owl Shows'],
  },
  {
    name: 'Mud, Sweat & Gaffer',
    location: 'muddy_field' as const,
    titles: ['Slip Sliding Away', 'Muddy Marvellous', 'Puddle Trouble', 'Wellie Good Show', 'Rain Stops Play', "Gaffer's Gumboots", 'Bog Standard', 'Squelch Factor', 'Storm Chasers', 'Dry Clothes, Happy Crew'],
    clients: ['Muddy Boots Fest', 'Rain or Shine', 'Field Day Crew'],
  },
  {
    name: 'Christmas Chaos',
    location: 'christmas' as const,
    titles: ['Sleigh Bells Ring', 'Deck the Halls', 'Panto Season', 'Snow Joke', 'Fairy Light Fright', 'Mince Pie Madness', "Santa's Side Hustle", 'Boxing Day Blues', "The Gaffer's Christmas Do", 'Load Out, Legends'],
    clients: ['North Pole Productions', 'Cockney Christmas Co.', 'Panto HQ'],
  },
];

const BRIEFS = [
  'Keep it square, keep it safe, and mind the paintwork.',
  "The client wants it there yesterday. You've got today.",
  "Lovely jubbly. Let's get this motor loaded.",
  'Tight corners, heavy cases, one very loud deadline.',
  "Team's on its way. Your job: make it fit first time.",
  "The stage won't build itself. Well, not until this lot arrives.",
  "It's all going in. The question is how neatly.",
  'Mind the fragile kit. The Gaffer is watching.',
  'Sensible stacking. Sensible loading. No drama.',
  'A tidy truck is a happy truck.',
  'Load it, stack it, strap it, send it.',
  'One shift. One truck. No excuses.',
  "It fits. Probably. Let's find out.",
  "The doors are open. The kettle's on. Eventually.",
  'Green means go. Red means have another look.',
];

function vehicleForLevel(level: number): string {
  if (level <= 8) return 'transit';
  if (level <= 20) return 'luton';
  if (level <= 40) return 'rigid7_5';
  if (level <= 60) return 'rigid18';
  return 'artic44';
}

function targetPctForLevel(level: number): number {
  // Jobs 1–2 are the gentle tutorial. From job 3 onward the truck should look
  // like a real crew load: about a quarter full early, over half by the 18 t,
  // and around 72% in the final Christmas artics.
  if (level <= 2) {
    const t = (level - 1) / 99;
    return (0.13 + 0.47 * Math.pow(t, 0.9)) * 100;
  }
  const t = (level - 3) / 97;
  return (0.32 + 0.50 * Math.pow(t, 0.86)) * 100;
}

function balanceMinForLevel(level: number): number {
  if (level <= 10) return 25;
  if (level <= 30) return 35;
  if (level <= 60) return 45;
  return 55;
}

function itemsCount(manifest: ManifestEntry[]): number {
  return manifest.reduce((sum, entry) => sum + entry.count, 0);
}

function cellsIn(manifest: ManifestEntry[]): number {
  return manifest.reduce((sum, entry) => sum + cellVolume(equipmentDef(entry.typeId)) * entry.count, 0);
}

function roundTime(seconds: number): number {
  return Math.round(seconds / 5) * 5;
}

function parTimeFor(manifest: ManifestEntry[], optional?: ManifestEntry[]): number {
  const all = [...manifest, ...(optional ?? [])];
  return roundTime(20 + itemsCount(all) * 7.5 + cellsIn(all) * 0.35);
}

const levels: LevelDef[] = [];
let perfectCount = 0;
const seedStats: { level: number; attempts: number; items: number; cells: number }[] = [];

for (let number = 1; number <= 100; number += 1) {
  const chapterIndex = Math.floor((number - 1) / 10);
  const chapter = CHAPTERS[chapterIndex];
  const chapterPos = (number - 1) % 10;
  const vehicleId = vehicleForLevel(number);
  const vehicle = VEHICLE_BY_ID[vehicleId];
  const targetPct = targetPctForLevel(number);
  const balanceMin = balanceMinForLevel(number);

  let chosen: GeneratedPacking | null = null;
  let attempts = 0;
  for (; attempts < 600 && !chosen; attempts += 1) {
    chosen = generatePacking({
      levelNumber: number,
      seed: `LOAD-OUT-CAREER-${number}-${attempts}`,
      vehicle,
      targetPct,
      balanceMin,
      maxItems: 80,
    });
  }
  if (!chosen) throw new Error(`Could not generate level ${number} after ${attempts} attempts`);
  seedStats.push({
    level: number,
    attempts,
    items: itemsCount(chosen.manifest),
    cells: cellsIn(chosen.manifest),
  });

  let optionalSolution: SolutionPiece[] | undefined;
  let optionalManifest: ManifestEntry[] | undefined;
  let perfectTarget: number | undefined;
  if (number >= 3) {
    for (let attempt = 0; attempt < 6 && !optionalManifest; attempt += 1) {
      const introTypes = EQUIPMENT.filter((def) => def.unlockAt === number).map((def) => def.id);
      const extracted = extractOptionalKit(chosen, vehicle, balanceMin, 0.09 + attempt * 0.015, introTypes);
      if (extracted && extracted.optionalSolution.length > 0) {
        chosen = { ...chosen, solution: extracted.solution, manifest: extracted.manifest };
        optionalSolution = extracted.optionalSolution;
        optionalManifest = extracted.optionalManifest;
        perfectTarget = extracted.target;
        perfectCount += 1;
      }
    }
    if (!optionalManifest) throw new Error(`Could not extract a bonus kit for level ${number}`);
  }

  const parTime = parTimeFor(chosen.manifest, optionalManifest);
  const level: LevelDef = {
    id: `L${String(number).padStart(3, '0')}`,
    number,
    title: chapter.titles[chapterPos],
    client: chapter.clients[(chapterIndex + chapterPos) % chapter.clients.length],
    brief: BRIEFS[(number * 3 + chapterIndex) % BRIEFS.length],
    vehicleId,
    location: chapter.location,
    manifest: chosen.manifest,
    parTime,
    timeLimit: roundTime(parTime * 1.65),
    balanceMin,
    solution: chosen.solution,
    ...(optionalSolution && optionalManifest && perfectTarget !== undefined
      ? { optionalSolution, optionalManifest, perfectTarget }
      : {}),
  };
  levels.push(level);
  console.log(
    `L${String(number).padStart(3, '0')} ${vehicle.short.padEnd(10)} ${String(seedStats[seedStats.length - 1].items).padStart(2)} items  ${String(seedStats[seedStats.length - 1].cells).padStart(3)} cells  target ${Math.round(targetPct)}%  ${attempts + 1} tries${optionalManifest ? '  +perfect' : ''}`,
  );
}

if (levels.length !== 100) throw new Error('Expected exactly 100 levels');
if (perfectCount !== 98) throw new Error(`Expected 98 Perfect Load levels (every job after the two tutorials), got ${perfectCount}`);
const bossedLevels = applyChapterBosses(levels);

mkdirSync(resolve(ROOT, 'src/game/levels'), { recursive: true });
const output = `// Generated by scripts/generate-levels.ts. Do not edit by hand.\nimport type { LevelDef } from '../types';\n\nexport const CAREER_LEVELS: LevelDef[] = ${JSON.stringify(bossedLevels, null, 2)};\n\nexport const CAREER_CHAPTERS: string[] = ${JSON.stringify(CHAPTERS.map((chapter) => chapter.name), null, 2)};\n`;
writeFileSync(resolve(ROOT, 'src/game/levels/career.ts'), output);

const summary = `Generated 100 career levels. Perfect Load levels: ${perfectCount}. Retries: ${seedStats.reduce((sum, stat) => sum + stat.attempts, 0)}. Max attempts for one level: ${Math.max(...seedStats.map((stat) => stat.attempts))}.`;
console.log(`\n${summary}`);
writeFileSync(resolve(ROOT, 'src/game/levels/GENERATION-REPORT.txt'), `${summary}\n`);
