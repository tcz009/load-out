/**
 * Generate the typed manifest accessor and the human-readable artwork docs from
 * the canonical machine-readable manifest.
 *
 *   npx tsx scripts/generate-asset-register.ts          # write generated files
 *   npx tsx scripts/generate-asset-register.ts --check  # fail if anything is stale
 *
 * Inputs:  public/assets/asset-manifest.json (edit this, not the outputs)
 * Outputs: src/assets/asset-manifest.generated.ts
 *          docs/ASSET-REGISTER.md
 *          docs/ARTWORK-REQUIREMENTS.md
 *
 * Run after any manifest edit (new file, path change, version bump, new slot).
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { validateManifest } from '../src/assets/validate.ts';
import type { AssetEntry, AssetManifest, AssetModelSpec } from '../src/assets/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = join(ROOT, 'public/assets/asset-manifest.json');
const GENERATED_TS_PATH = join(ROOT, 'src/assets/asset-manifest.generated.ts');
const REGISTER_PATH = join(ROOT, 'docs/ASSET-REGISTER.md');
const REQUIREMENTS_PATH = join(ROOT, 'docs/ARTWORK-REQUIREMENTS.md');

const CATEGORY_ORDER = [
  'brand', 'icon', 'menu', 'background', 'control', 'ui', 'character',
  'equipment', 'vehicle', 'reward', 'loading', 'environment', 'promo', 'particle',
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  brand: 'Brand & logos',
  icon: 'App & UI icons',
  menu: 'Menu & mode cards',
  background: 'Backgrounds',
  control: 'Controls & buttons',
  ui: 'UI panels & frames',
  character: 'Character art & Gaffer 3D',
  equipment: 'Equipment thumbnails',
  vehicle: 'Vehicles, liveries & 3D models',
  reward: 'Badges & rewards',
  loading: 'Loading artwork',
  environment: 'Environment backdrops',
  promo: 'Promo & social artwork',
  particle: 'Particle sprites',
};

const MODEL_FIELD_ORDER = [
  'physicalDimensions', 'coordinateSystem', 'scale', 'pivot', 'origin', 'animations',
  'bones', 'nodes', 'materials', 'collision', 'attachments', 'loadingPoints',
  'connectionPoints', 'budget', 'runtime',
];

const MODEL_FIELD_LABELS: Record<string, string> = {
  physicalDimensions: 'Physical dimensions',
  coordinateSystem: 'Coordinate system',
  scale: 'Scale',
  pivot: 'Pivot',
  origin: 'Origin',
  animations: 'Animations',
  bones: 'Bones',
  nodes: 'Bones / nodes',
  materials: 'Materials',
  collision: 'Collision',
  attachments: 'Attachments',
  loadingPoints: 'Loading points',
  connectionPoints: 'Connection points',
  budget: 'Budget',
  runtime: 'Runtime / consumer',
  textures: 'Textures',
  cargoGrid: 'Cargo grid',
  driveSpec: 'Drive specification',
};

const STATUS_LEGEND: Record<string, string> = {
  production: 'Original shipped artwork, or final replacement art signed off. Safe to use as-is.',
  fallback: 'Usable vector/backup artwork made for v2.0. Shipped and ready to use now, but not final replacement art.',
  placeholder: 'Deliberately labelled placeholder art. The image itself says PLACEHOLDER; do not present it as finished art.',
  planned: 'A slot with a target path and no shipped file yet. `assetUrl()` serves a fallback or a generated placeholder; models report `available: false` so the procedural rig is kept.',
};

const PRIORITY_LEGEND: Record<string, string> = {
  P0: 'Launch-critical identity and hero art. Do these first.',
  P1: 'High-impact v2.0 polish: primary icons, loading, key vehicle/reward art.',
  P2: 'Worthwhile upgrades: environment plates, UI skins, equipment thumbnails, secondary 3D.',
  P3: 'Nice-to-have polish: favicons, optional 3D optimisation, atmosphere sprites.',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function code(value: string): string {
  return value.includes('`') ? `\`\` ${value} \`\`` : `\`${value}\``;
}

function repoPathFor(entry: AssetEntry): string | null {
  if (!entry.path) return null;
  return entry.bundled ? entry.path : `public/${entry.path}`;
}

function actualBytes(entry: AssetEntry): number | null {
  const rel = repoPathFor(entry);
  if (!rel) return null;
  const abs = join(ROOT, rel);
  return existsSync(abs) ? statSync(abs).size : null;
}

function countByStatus(entries: AssetEntry[]): Record<string, number> {
  const counts: Record<string, number> = { production: 0, fallback: 0, placeholder: 0, planned: 0 };
  for (const entry of entries) counts[entry.status] = (counts[entry.status] ?? 0) + 1;
  return counts;
}

function locationLine(entry: AssetEntry, bytes: number | null): string {
  if (entry.status === 'planned') {
    return `Not shipped — target \`public/${entry.targetPath}\` (registry path \`${entry.targetPath}\`)`;
  }
  const rel = repoPathFor(entry)!;
  const size = bytes === null ? '' : `, ${formatBytes(bytes)}`;
  const how = entry.bundled ? 'bundled by Vite from source' : 'served from the public root';
  return `\`${rel}\` (registry path \`${entry.path}\`; ${how}${size})`;
}

function supplyLine(entry: AssetEntry): string {
  const rec = entry.recommendedResolution;
  const size = rec ? `${rec.width} × ${rec.height} px` : 'n/a (3D model)';
  const transparency = entry.transparency ?? 'n/a';
  return `${entry.kind === 'image' ? `${size} · ` : ''}${entry.kind === 'image' ? `${entry.format.toUpperCase()} or better (PNG/WebP/SVG)` : entry.format.toUpperCase()} · transparency: ${transparency} · max ${formatBytes(entry.maxBytes)}`;
}

function plannedSupply(entry: AssetEntry): string {
  const rec = entry.recommendedResolution;
  const dims = rec ? `${rec.width} × ${rec.height} px · ` : '';
  const formats = entry.kind === 'image' ? 'PNG, WebP or SVG accepted' : 'GLB or glTF accepted';
  return `${dims}${entry.format.toUpperCase()} recommended (${formats}) · transparency: ${entry.transparency ?? 'n/a'} · max ${formatBytes(entry.maxBytes)}`;
}

// ---------------------------------------------------------------------------
// ASSET-REGISTER.md
// ---------------------------------------------------------------------------

export function renderRegister(manifest: AssetManifest): string {
  const entries = manifest.assets;
  const counts = countByStatus(entries);
  const lines: string[] = [];
  const push = (...xs: string[]) => lines.push(...xs);

  push(
    '# LOAD OUT v2.0 — Asset Register',
    '',
    '> **Generated file.** Built from `public/assets/asset-manifest.json` by `scripts/generate-asset-register.ts`. Do not edit by hand: change the manifest, then run `npx tsx scripts/generate-asset-register.ts`.',
    '',
    `- **Manifest version:** \`${manifest.manifestVersion}\` · schema v${manifest.schemaVersion} · target game version \`${manifest.targetGameVersion}\` · updated ${manifest.updated}`,
    `- **Assets:** ${entries.length} total — ${counts.production} production, ${counts.fallback} fallback, ${counts.placeholder} placeholder, ${counts.planned} planned`,
    '- **Runtime entry point:** `src/assets/index.ts` (`assetUrl`, `getAsset`, `loadAsset`, `resolveAsset`, `registerAsset`, `overrideAsset`, `reportAssetFailure`)',
    '- **Related docs:** [Artwork replacement guide](./ARTWORK-REPLACEMENT-GUIDE.md) · [Artwork requirements / shopping list](./ARTWORK-REQUIREMENTS.md) · [Art style guide](./ART-STYLE-GUIDE.md) · [Research notes](./RESEARCH-ART-PIPELINE.md)',
    '',
    '## How to read this register',
    '',
    'Every replaceable artwork asset has a **stable ID** (never rename it), a display name, a documented location, a purpose, its current dimensions and aspect, recommended supply resolution, format, transparency, maximum size, associated screens, replacement instructions, version, status and licence. 3D model entries also carry a full **3D contract** table.',
    '',
    '### Status legend',
    '',
    '| Status | Meaning |',
    '|---|---|',
    ...Object.entries(STATUS_LEGEND).map(([k, v]) => `| \`${k}\` | ${v} |`),
    '',
    '### Priority legend',
    '',
    '| Priority | Meaning |',
    '|---|---|',
    ...Object.entries(PRIORITY_LEGEND).map(([k, v]) => `| \`${k}\` | ${v} |`),
    '',
    '### Paths and cache busting',
    '',
    '- **Registry path** (`path` in the manifest) is relative to the public root: `assets/...` or `icons/...` are files under `public/`; `bundled: true` entries live under `src/` and are hashed by Vite (equipment thumbnails and the Gaffer GLB).',
    `- **Cache busting:** \`assetUrl(id)\` appends \`?${manifest.cacheBustParam}=<cacheToken>\`. The token defaults to the top-level \`manifestVersion\` (\`${manifest.manifestVersion}\`). Bump \`manifestVersion\` whenever any shipped file changes; never reuse a version for different bytes. \`data:\` and \`blob:\` URLs are never rewritten.`,
    '- **Fallbacks:** resolution order is runtime override → primary file → `fallback` chain → generated labelled placeholder (images) / `available: false` (models). A URL that fails to load is remembered and skipped on the next call.',
    '- **Per-asset `version`:** content revision of that entry (`0.0.0` while planned). Bump it with `manifestVersion` when the bytes change.',
    '- **Offline / PWA:** `public/assets/**` is copied as-is and precached through Workbox `globPatterns`. `vite.config.ts` sets `ignoreURLParametersMatching: [/.*/]`, so the `?v=` query still matches the precached URL. When the first **WebP** artwork ships, add `webp` to `workbox.globPatterns` (PNG, SVG and GLB are covered today). The manifest JSON is not fetched at runtime — it is compiled into the JS bundle from `src/assets/asset-manifest.generated.ts`.',
    '',
    '## At a glance',
    '',
    '| Category | Assets | Production | Fallback | Placeholder | Planned | Priority mix |',
    '|---|---:|---:|---:|---:|---:|---|',
  );

  for (const category of CATEGORY_ORDER) {
    const list = entries.filter((e) => e.category === category);
    if (!list.length) continue;
    const c = countByStatus(list);
    const mix = ['P0', 'P1', 'P2', 'P3'].map((p) => `${p}:${list.filter((e) => e.priority === p).length}`).join(' ');
    push(`| ${CATEGORY_LABELS[category]} (\`${category}\`) | ${list.length} | ${c.production} | ${c.fallback} | ${c.placeholder} | ${c.planned} | ${mix} |`);
  }
  const totalMix = ['P0', 'P1', 'P2', 'P3'].map((p) => `${p}:${entries.filter((e) => e.priority === p).length}`).join(' ');
  push(`| **Total** | **${entries.length}** | **${counts.production}** | **${counts.fallback}** | **${counts.placeholder}** | **${counts.planned}** | ${totalMix} |`, '');

  // 3D contracts at a glance
  const models = entries.filter((e) => e.kind === 'model');
  push(
    '## 3D model contracts at a glance',
    '',
    'Full 3D contracts (physical dimensions, coordinate system, scale, pivot/origin, animations, bones/nodes, materials, collision, attachments, loading/connection points, budget, runtime) are in each model entry below.',
    '',
    '| Asset ID | Display name | Status | Priority | File / target | Format | Budget |',
    '|---|---|---|---|---|---|---|',
    ...models.map((e) => `| \`${e.id}\` | ${escapeCell(e.displayName)} | \`${e.status}\` | ${e.priority} | ${e.status === 'planned' ? `target \`public/${e.targetPath}\`` : `\`${repoPathFor(e)}\``} | ${e.format.toUpperCase()} | ${escapeCell(e.model?.budget ?? '—')} |`),
    '',
  );

  let categoryNumber = 0;
  for (const category of CATEGORY_ORDER) {
    const list = entries.filter((e) => e.category === category);
    if (!list.length) continue;
    categoryNumber += 1;
    push(`## ${categoryNumber}. ${CATEGORY_LABELS[category]} (\`${category}\`)`, '');
    push('| Asset ID | Display name | Status | Priority | Version | Format | Location / target |', '|---|---|---|---|---|---|---|');
    for (const e of list) {
      const where = e.status === 'planned' ? `target \`public/${e.targetPath}\`` : `\`${repoPathFor(e)}\``;
      push(`| \`${e.id}\` | ${escapeCell(e.displayName)} | \`${e.status}\` | ${e.priority} | ${e.version} | ${e.format.toUpperCase()} | ${where} |`);
    }
    push('');

    for (const e of list) {
      const bytes = actualBytes(e);
      push(`### \`${e.id}\` — ${e.displayName}`, '');
      push(`- **Status:** \`${e.status}\` · **Priority:** ${e.priority} · **Version:** ${e.version}`);
      push(`- **Location / filename:** ${locationLine(e, bytes)}`);
      push(`- **Purpose:** ${e.purpose}`);
      push(`- **Screens:** ${e.screens.map((s) => `\`${s}\``).join(', ')}`);
      if (e.kind === 'image') {
        const dims = e.dimensions!;
        const rec = e.recommendedResolution!;
        const dimsLabel = e.status === 'planned' ? `Target ${dims.width} × ${dims.height} px` : `${dims.width} × ${dims.height} px`;
        push(`- **Dimensions / aspect:** ${dimsLabel} · ${e.aspect}`);
        push(`- **Recommended resolution:** ${rec.width} × ${rec.height} px`);
        const shipped = bytes === null ? 'not shipped yet' : `shipped ${formatBytes(bytes)}`;
        push(`- **Format / transparency / max size:** ${e.format.toUpperCase()} · transparency ${e.transparency} · ${formatBytes(e.maxBytes)} max (${shipped})`);
      } else {
        push(`- **Format / max size:** ${e.format.toUpperCase()} · max ${formatBytes(e.maxBytes)}${bytes === null ? ' · not shipped yet' : ` · shipped ${formatBytes(bytes)}`} · aspect/resolution: n/a (3D model — see contract)`);
      }
      push(`- **Replacement instructions:** ${e.replacement}`);
      push(`- **License:** ${e.license}`);
      if (e.source) push(`- **Source:** ${e.source}`);
      if (e.fallback) push(`- **Fallback:** \`${e.fallback}\` (used when this slot is planned or its file fails to load)`);
      if (e.direction) push(`- **Creative direction:** ${e.direction}`);
      if (e.notes) push(`- **Notes:** ${e.notes}`);
      if (e.tags?.length) push(`- **Tags:** ${e.tags.map((t) => `\`${t}\``).join(', ')}`);
      push('');

      if (e.model) {
        push(`**3D contract — \`${e.id}\`**`, '');
        push('| Field | Requirement |', '|---|---|');
        const seen = new Set<string>();
        for (const key of MODEL_FIELD_ORDER) {
          const value = e.model[key as keyof AssetModelSpec];
          if (typeof value === 'string' && value.trim()) {
            seen.add(key);
            push(`| ${MODEL_FIELD_LABELS[key] ?? key} | ${escapeCell(value)} |`);
          }
        }
        for (const [key, value] of Object.entries(e.model)) {
          if (seen.has(key) || typeof value !== 'string' || !value.trim()) continue;
          push(`| ${MODEL_FIELD_LABELS[key] ?? key} | ${escapeCell(value)} |`);
        }
        push('');
      }
    }
  }

  push(
    '## Runtime API (for integrators)',
    '',
    '```ts',
    "import { assetUrl, getAsset, loadAsset, resolveAsset, overrideAsset, createAssetRegistry } from './assets';",
    '',
    "img.src = assetUrl('brand.logo.wordmark');            // assets/brand/load-out-wordmark.svg?v=2.0.0",
    "const meta = getAsset('character.gaffer.portrait');  // manifest entry",
    "const resolved = resolveAsset('character.gaffer.expressions'); // { url, source, viaFallback, placeholder, ... }",
    "const loaded = await loadAsset('model.gaffer');       // fetch -> ArrayBuffer (or custom loader)",
    "overrideAsset('brand.logo.wordmark', 'https://cdn.example/wordmark.webp'); // session preview",
    '```',
    '',
    'See [ARTWORK-REPLACEMENT-GUIDE.md](./ARTWORK-REPLACEMENT-GUIDE.md) for the full workflow and [src/assets/registry.ts](../src/assets/registry.ts) for JSDoc on every method.',
    '',
  );

  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// ARTWORK-REQUIREMENTS.md
// ---------------------------------------------------------------------------

export function renderRequirements(manifest: AssetManifest): string {
  const entries = manifest.assets;
  const counts = countByStatus(entries);
  const lines: string[] = [];
  const push = (...xs: string[]) => lines.push(...xs);

  push(
    '# LOAD OUT v2.0 — Artwork Requirements (Prioritised Shopping List)',
    '',
    '> **Generated file.** Built from `public/assets/asset-manifest.json` by `scripts/generate-asset-register.ts`. Do not edit by hand: update the manifest, then regenerate. The IDs, specs and fallbacks here match the runtime registry exactly.',
    '',
    `Manifest version \`${manifest.manifestVersion}\` · ${entries.length} assets (${counts.planned} planned slots + ${counts.production + counts.fallback + counts.placeholder} shipped assets that can be upgraded).`,
    '',
    '## How to use this list',
    '',
    '1. Work top-down: **P0 → P1 → P2 → P3**. Every tier is self-contained; P0 and P1 give the biggest visible v2.0 lift.',
    '2. Each brief below is sized and formatted for a 2D artist or an external ChatGPT image session. The full art direction is in [ART-STYLE-GUIDE.md](./ART-STYLE-GUIDE.md); the exact delivery, version-bump and rollback steps are in [ARTWORK-REPLACEMENT-GUIDE.md](./ARTWORK-REPLACEMENT-GUIDE.md).',
    '3. **Shipped assets** (`production`, `fallback`, `placeholder`) already work. Their brief is an optional upgrade; keep the current file as the fallback when you replace it.',
    '4. **Planned slots** are already wired to safe fallbacks: image slots show a clearly labelled data-URI placeholder (or an existing asset when a `fallback` is listed) and 3D model slots report `available: false` so the existing procedural rig stays in charge.',
    '5. A slot is done only when the file exists at the target path, its manifest entry is updated (path, status, version), `manifestVersion` is bumped, the docs are regenerated and `npm run check` passes.',
    '',
    '## Priority summary',
    '',
    '| Priority | Meaning | Total | Planned slots | Shipped (upgrade optional) |',
    '|---|---|---:|---:|---:|',
  );
  for (const p of ['P0', 'P1', 'P2', 'P3']) {
    const list = entries.filter((e) => e.priority === p);
    push(`| **${p}** | ${PRIORITY_LEGEND[p]} | ${list.length} | ${list.filter((e) => e.status === 'planned').length} | ${list.filter((e) => e.status !== 'planned').length} |`);
  }
  push('');

  push(
    '## Coverage check',
    '',
    'Every artwork family the game can show has at least one registry entry:',
    '',
    '| Artwork family | Registry category / IDs | Assets | P0 | P1 | P2 | P3 |',
    '|---|---|---:|---:|---:|---:|---:|',
  );
  for (const category of CATEGORY_ORDER) {
    const list = entries.filter((e) => e.category === category);
    if (!list.length) continue;
    const family = category === 'equipment' ? 'Equipment icons / thumbnails' : CATEGORY_LABELS[category];
    push(`| ${family} | \`${category}.*\` | ${list.length} | ${list.filter((e) => e.priority === 'P0').length} | ${list.filter((e) => e.priority === 'P1').length} | ${list.filter((e) => e.priority === 'P2').length} | ${list.filter((e) => e.priority === 'P3').length} |`);
  }
  push(
    'Family map: **logos** → `brand.*`; **icons / buttons** → `icon.*`, `control.*`, `ui.*`; **menu** → `menu.*`; **backgrounds / loading / env** → `background.*`, `loading.*`, `environment.*`; **character portraits & expressions** → `character.gaffer.portrait`, `character.gaffer.expressions`, `character.gaffer.fullbody`; **equipment icons / thumbnails** → `equipment.thumb.*`; **vehicle liveries / materials** → `vehicle.livery.atlas`, `vehicle.material.atlas`; **badges / rewards** → `reward.*`; **promo** → `promo.*`; **particles** → `particle.*`; **3D models** → `model.gaffer`, `model.vehicle.*`, `model.forklift.*`, `model.flatbed.*`.',
    '',
    '## Shopping list by priority',
    '',
  );

  for (const priority of ['P0', 'P1', 'P2', 'P3']) {
    const list = entries.filter((e) => e.priority === priority);
    if (!list.length) continue;
    push(`### ${priority} — ${PRIORITY_LEGEND[priority]}`, '');
    push(`*${list.length} assets · ${list.filter((e) => e.status === 'planned').length} planned slots · ${list.filter((e) => e.status !== 'planned').length} optional upgrades of shipped assets.*`, '');
    for (const e of list) {
      const today = e.status === 'planned'
        ? 'planned — no file yet'
        : e.status === 'placeholder'
          ? `placeholder shipped — replace with final art${e.path ? ` (\`${repoPathFor(e)}\`)` : ''}`
          : `${e.status} shipped — optional upgrade${e.path ? ` (\`${repoPathFor(e)}\`)` : ''}`;
      push(`#### \`${e.id}\` — ${e.displayName}`, '');
      push(`- **Today:** ${today} · **Version:** ${e.version} · **Screens:** ${e.screens.map((s) => `\`${s}\``).join(', ')}`);
      push(`- **Supply:** ${plannedSupply(e)}`);
      push(`- **Goes to:** ${e.status === 'planned' ? `\`public/${e.targetPath}\` (then set \`path\` to \`${e.targetPath}\`)` : `replace ${code(repoPathFor(e)!)} or add the new file at the path in the register`}`);
      push(`- **Why:** ${e.purpose}`);
      push(`- **Art brief:** ${e.direction ?? e.purpose}`);
      if (e.fallback) push(`- **Fallback until delivered:** \`${e.fallback}\``);
      if (e.notes) push(`- **Notes:** ${e.notes}`);
      push('');
    }
  }

  push(
    '## Not worth replacing (keep as-is)',
    '',
    '- **Procedural 3D gameplay props** (cargo models in `src/render/equipment-models.ts`, yard sets in `src/render/environment-models.ts`, forklift rigs as fallback) have no replacement slot: they are generated in code and already match the equipment thumbnails. The only 3D replacement slots are the models listed above.',
    '- **Voice clips and music** under `public/audio/` are audio assets owned by the audio pipeline, not artwork. They are not covered by this register.',
    '- **Runtime-generated placeholder data URIs** (`src/assets/placeholder.ts`) are deliberately generated in code and never need an art file.',
    '',
    '## Delivery summary',
    '',
    '| Format | Use for | Rule |',
    '|---|---|---|',
    '| SVG | logos, icon sets, 9-slice UI strips | Vector, transparent, no embedded rasters, no external fonts |',
    '| PNG | raster UI with alpha, 9-slice skins, favicons | Lossless, alpha only where the brief asks |',
    '| WebP | backgrounds, hero art, sprite sheets, 3D textures | Lossy quality 82–90 or lossless for sprites; alpha when required |',
    '| GLB | Gaffer, trucks, forklifts, flatbeds | glTF 2.0 binary, +Y up, +Z forward, 1 unit = 1 game unit, node contract respected |',
    '',
    'Hard limits and exact numbers for every asset are in [ASSET-REGISTER.md](./ASSET-REGISTER.md). The manifest (`public/assets/asset-manifest.json`) is the single source of truth; `tests/assets.test.ts` fails if a shipped file is missing, oversized or mismatched with its declared dimensions.',
    '',
  );

  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// Generated TypeScript accessor
// ---------------------------------------------------------------------------

export function renderGeneratedTs(manifest: AssetManifest): string {
  return [
    '/**',
    ' * AUTO-GENERATED from public/assets/asset-manifest.json by',
    ' * scripts/generate-asset-register.ts. Do not edit by hand.',
    ' *',
    ' * Run `npx tsx scripts/generate-asset-register.ts` after editing the manifest.',
    ' */',
    "import type { AssetManifest } from './types';",
    '',
    `export const ASSET_MANIFEST: AssetManifest = ${JSON.stringify(manifest, null, 2)};`,
    '',
  ].join('\n');
}

// ---------------------------------------------------------------------------

function main(): void {
  const check = process.argv.includes('--check');
  const raw = readFileSync(MANIFEST_PATH, 'utf8');
  let manifest: AssetManifest;
  try {
    manifest = JSON.parse(raw) as AssetManifest;
  } catch (error) {
    console.error(`Cannot parse ${MANIFEST_PATH}: ${(error as Error).message}`);
    process.exit(1);
  }

  const issues = validateManifest(manifest);
  if (issues.length > 0) {
    console.error(`Manifest validation failed (${issues.length} issue${issues.length === 1 ? '' : 's'}):`);
    for (const issue of issues) console.error(` - ${issue}`);
    process.exit(1);
  }

  const outputs: Array<{ path: string; content: string; label: string }> = [
    { path: GENERATED_TS_PATH, content: renderGeneratedTs(manifest), label: 'typed manifest' },
    { path: REGISTER_PATH, content: renderRegister(manifest), label: 'ASSET-REGISTER.md' },
    { path: REQUIREMENTS_PATH, content: renderRequirements(manifest), label: 'ARTWORK-REQUIREMENTS.md' },
  ];

  if (check) {
    const stale = outputs.filter((o) => !existsSync(o.path) || readFileSync(o.path, 'utf8') !== o.content);
    if (stale.length > 0) {
      console.error('Generated asset docs are stale. Run: npx tsx scripts/generate-asset-register.ts');
      for (const o of stale) console.error(` - ${o.label} (${o.path.replace(`${ROOT}/`, '')})`);
      process.exit(1);
    }
    console.log(`Asset register check passed: ${manifest.assets.length} assets, ${outputs.length} generated files up to date.`);
    return;
  }

  for (const o of outputs) writeFileSync(o.path, o.content);
  const counts = countByStatus(manifest.assets);
  console.log(`Generated ${outputs.length} files from ${manifest.assets.length} assets (manifest v${manifest.manifestVersion}): ${counts.production} production, ${counts.fallback} fallback, ${counts.placeholder} placeholder, ${counts.planned} planned.`);
  for (const o of outputs) console.log(` - ${o.path.replace(`${ROOT}/`, '')} (${formatBytes(Buffer.byteLength(o.content))})`);
}

const directEntry = process.argv[1] ? resolve(process.argv[1]) : '';
if (directEntry === fileURLToPath(import.meta.url)) main();
