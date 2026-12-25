import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ASSET_FORMATS,
  ASSET_MANIFEST,
  AssetRegistry,
  assetRegistry,
  AssetUnavailableError,
  AssetValidationError,
  createAssetRegistry,
  createPlaceholderDataUri,
  createPlaceholderSvg,
  DEFAULT_ASSET_LOADERS,
  getAsset,
  assetUrl,
  hasAsset,
  listAssets,
  loadAsset,
  MANIFEST_VERSION,
  MODEL_SPEC_FIELDS,
  overrideAsset,
  clearAssetOverride,
  registerAsset,
  reportAssetFailure,
  resolveAsset,
  UnknownAssetError,
  validateAssetEntry,
  withCacheToken,
  type AssetEntry,
  type AssetLoadContext,
  type AssetManifest,
  type AssetModelSpec,
  type AssetRegistryOptions,
} from '../src/assets';
import {
  renderGeneratedTs,
  renderRegister,
  renderRequirements,
} from '../scripts/generate-asset-register';
import { EQUIPMENT } from '../src/game/equipment';
import { VEHICLES } from '../src/game/vehicles';
import { LOCATIONS } from '../src/game/locations';
import { FORKLIFTS, FLATBEDS } from '../src/forklift/forklift-data';
import { renderEquipmentThumbnails } from '../src/render/thumbnails';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const MANIFEST_PATH = join(ROOT, 'public/assets/asset-manifest.json');
const REGISTER_PATH = join(ROOT, 'docs/ASSET-REGISTER.md');
const REQUIREMENTS_PATH = join(ROOT, 'docs/ARTWORK-REQUIREMENTS.md');
const GENERATED_TS_PATH = join(ROOT, 'src/assets/asset-manifest.generated.ts');
const BASE = 'https://game.test/load-out/';

const manifestOnDisk = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8')) as AssetManifest;
const shippedEntries = manifestOnDisk.assets.filter((entry) => entry.status !== 'planned');
const plannedEntries = manifestOnDisk.assets.filter((entry) => entry.status === 'planned');
const imageEntries = manifestOnDisk.assets.filter((entry) => entry.kind === 'image');
const modelEntries = manifestOnDisk.assets.filter((entry) => entry.kind === 'model');

function cloneManifest(): AssetManifest {
  return JSON.parse(JSON.stringify(manifestOnDisk)) as AssetManifest;
}

function repoPathFor(entry: AssetEntry): string {
  return entry.bundled ? entry.path! : join('public', entry.path!);
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

function ratioOf(width: number, height: number): string {
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
}

function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24 || buffer.toString('ascii', 1, 4) !== 'PNG') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function webpDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 30 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  }
  if (chunk === 'VP8 ') {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return null;
}

function svgDimensions(text: string): { width: number; height: number } | null {
  const viewBox = /viewBox="\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(text);
  if (viewBox) return { width: Math.round(Number(viewBox[3])), height: Math.round(Number(viewBox[4])) };
  const width = /\bwidth="(\d+)(?:px)?"/.exec(text);
  const height = /\bheight="(\d+)(?:px)?"/.exec(text);
  if (width && height) return { width: Number(width[1]), height: Number(height[1]) };
  return null;
}

function actualImageDimensions(entry: AssetEntry): { width: number; height: number } | null {
  const file = join(ROOT, repoPathFor(entry));
  if (entry.format === 'png') return pngDimensions(readFileSync(file));
  if (entry.format === 'webp') return webpDimensions(readFileSync(file));
  if (entry.format === 'svg') return svgDimensions(readFileSync(file, 'utf8'));
  return null;
}

function runtimeImageEntry(overrides: Partial<AssetEntry> = {}): AssetEntry {
  return {
    id: 'ui.test.banner',
    displayName: 'Runtime test banner',
    category: 'ui',
    kind: 'image',
    format: 'png',
    status: 'production',
    priority: 'P3',
    path: 'assets/ui/runtime-banner.png',
    dimensions: { width: 64, height: 64 },
    aspect: '1:1',
    recommendedResolution: { width: 64, height: 64 },
    transparency: 'required',
    maxBytes: 4096,
    screens: ['test'],
    purpose: 'Runtime registration test asset.',
    replacement: 'Test only — not a real asset.',
    version: '1.0.0',
    license: 'Test only',
    ...overrides,
  };
}

function runtimeModelEntry(overrides: Partial<AssetEntry> = {}): AssetEntry {
  const model = Object.fromEntries(MODEL_SPEC_FIELDS.map((field) => [field, `test ${field}`])) as unknown as AssetModelSpec;
  return {
    id: 'model.test.robot',
    displayName: 'Runtime test robot',
    category: 'vehicle',
    kind: 'model',
    format: 'glb',
    status: 'production',
    priority: 'P3',
    path: 'assets/models/test-robot.glb',
    maxBytes: 4096,
    screens: ['test'],
    purpose: 'Runtime model registration test asset.',
    replacement: 'Test only — not a real asset.',
    version: '1.0.0',
    license: 'Test only',
    model,
    ...overrides,
  };
}

function makeRegistry(options: AssetRegistryOptions = {}): AssetRegistry {
  const { loaders, ...rest } = options;
  return createAssetRegistry({
    manifest: cloneManifest(),
    baseUrl: BASE,
    ...rest,
    loaders: {
      image: async (url) => ({ kind: 'image', url }),
      model: async (url) => ({ kind: 'model', url }),
      ...(loaders ?? {}),
    },
  });
}

// ===========================================================================
// Manifest integrity
// ===========================================================================

describe('asset manifest integrity', () => {
  it('keeps the on-disk JSON, the generated TypeScript accessor and the docs in sync', () => {
    expect(ASSET_MANIFEST).toEqual(manifestOnDisk);
    expect(MANIFEST_VERSION).toBe(manifestOnDisk.manifestVersion);
    expect(manifestOnDisk.manifestVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifestOnDisk.schemaVersion).toBe(1);
    expect(manifestOnDisk.cacheBustParam).toBe('v');

    expect(readFileSync(GENERATED_TS_PATH, 'utf8')).toBe(renderGeneratedTs(manifestOnDisk));
    expect(readFileSync(REGISTER_PATH, 'utf8')).toBe(renderRegister(manifestOnDisk));
    expect(readFileSync(REQUIREMENTS_PATH, 'utf8')).toBe(renderRequirements(manifestOnDisk));
  });

  it('has unique, stable IDs and validates every entry against the schema', () => {
    const ids = manifestOnDisk.assets.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(100);

    for (const entry of manifestOnDisk.assets) {
      expect(entry.id, 'IDs are lowercase dot-delimited').toMatch(/^[a-z][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)+$/);
      expect(validateAssetEntry(entry), `validateAssetEntry(${entry.id})`).toEqual([]);
    }
    // validateManifest performs cross-entry checks (references, cycles, path collisions).
    expect(validateAssetEntry(manifestOnDisk.assets[0])).toEqual([]);
    expect(() => new AssetRegistry({ manifest: manifestOnDisk })).not.toThrow();
  });

  it('documents every required register field on every asset', () => {
    const register = readFileSync(REGISTER_PATH, 'utf8');
    for (const label of [
      'Status:', 'Priority:', 'Version:', 'Location / filename:', 'Purpose:', 'Screens:',
      'Recommended resolution:', 'Format / transparency / max size:', 'Replacement instructions:',
      'License:', 'Creative direction:',
    ]) {
      expect(register, `register should contain field "${label}"`).toContain(`**${label}**`);
    }
    for (const entry of manifestOnDisk.assets) {
      expect(entry.displayName.length, entry.id).toBeGreaterThan(0);
      expect(entry.purpose.length, entry.id).toBeGreaterThan(10);
      expect(entry.replacement.length, entry.id).toBeGreaterThan(10);
      expect(entry.license.length, entry.id).toBeGreaterThan(10);
      expect(entry.screens.length, entry.id).toBeGreaterThan(0);
      expect(entry.maxBytes, entry.id).toBeGreaterThan(0);
      expect(entry.version, entry.id).toMatch(/^\d+\.\d+\.\d+$/);
      expect(ASSET_FORMATS, entry.id).toContain(entry.format);
      expect(register, `${entry.id} should appear in the register`).toContain(`\`${entry.id}\``);
      expect(readFileSync(REQUIREMENTS_PATH, 'utf8'), `${entry.id} should appear in the shopping list`).toContain(`\`${entry.id}\``);

      if (entry.kind === 'image') {
        expect(entry.dimensions?.width, entry.id).toBeGreaterThan(0);
        expect(entry.dimensions?.height, entry.id).toBeGreaterThan(0);
        expect(entry.aspect, entry.id).toBe(ratioOf(entry.dimensions!.width, entry.dimensions!.height));
        expect(entry.recommendedResolution?.width, entry.id).toBeGreaterThan(0);
        expect(entry.recommendedResolution?.height, entry.id).toBeGreaterThan(0);
        expect(['required', 'optional', 'opaque'], entry.id).toContain(entry.transparency);
      } else {
        expect(entry.model, entry.id).toBeDefined();
        for (const field of MODEL_SPEC_FIELDS) {
          expect(String(entry.model![field] ?? '').length, `${entry.id} model.${field}`).toBeGreaterThan(3);
        }
        expect(register, `${entry.id} 3D contract table`).toContain(`**3D contract — \`${entry.id}\`**`);
      }
    }
  });

  it('ships every declared file and stays within the byte budget', () => {
    let totalBytes = 0;
    for (const entry of shippedEntries) {
      const file = join(ROOT, repoPathFor(entry));
      expect(existsSync(file), `missing shipped file for ${entry.id}: ${repoPathFor(entry)}`).toBe(true);
      const bytes = statSync(file).size;
      totalBytes += bytes;
      expect(bytes, `${entry.id} is empty`).toBeGreaterThan(0);
      expect(bytes, `${entry.id} (${bytes} bytes) exceeds maxBytes (${entry.maxBytes})`).toBeLessThanOrEqual(entry.maxBytes);
    }
    expect(totalBytes).toBeGreaterThan(1_000_000);

    for (const entry of plannedEntries) {
      expect(entry.path, `${entry.id} must not declare a shipped path while planned`).toBeUndefined();
      expect(entry.targetPath, `${entry.id} needs a target path`).toMatch(/^assets\//);
      expect(entry.version, `${entry.id} is planned`).toBe('0.0.0');
      expect(existsSync(join(ROOT, 'public', entry.targetPath!)), `${entry.id} target should not exist yet`).toBe(false);
    }
  });

  it('matches shipped image dimensions to the declared dimensions and aspect', () => {
    for (const entry of imageEntries.filter((item) => item.status !== 'planned')) {
      const actual = actualImageDimensions(entry);
      expect(actual, `could not read dimensions for ${entry.id}`).not.toBeNull();
      expect(actual, `${entry.id} actual pixels should match manifest dimensions`).toEqual(entry.dimensions);
      expect(entry.aspect).toBe(ratioOf(actual!.width, actual!.height));
    }
  });

  it('ships a valid GLB for the Gaffer with the node contract GafferRig relies on', () => {
    expect(entryExists('model.gaffer')).toBe(true);
    const entry = manifestOnDisk.assets.find((item) => item.id === 'model.gaffer')!;
    expect(entry.status).toBe('production');
    expect(entry.bundled).toBe(true);
    expect(entry.path).toBe('src/render/gaffer-rig.glb');

    const buffer = readFileSync(join(ROOT, entry.path!));
    expect(buffer.toString('ascii', 0, 4)).toBe('glTF');
    expect(buffer.readUInt32LE(4)).toBe(2);
    const jsonLength = buffer.readUInt32LE(12);
    expect(buffer.readUInt32LE(16)).toBe(0x4e4f534a); // 'JSON' chunk type
    const gltf = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8')) as {
      nodes: Array<{ name?: string }>;
      buffers?: Array<{ uri?: string }>;
      images?: Array<{ uri?: string }>;
    };
    const nodeNames = new Set(gltf.nodes.map((node) => node.name));
    const required = [
      'gaffer', 'gaffer_body', 'gaffer_head', 'gaffer_arm_left', 'gaffer_arm_right',
      'gaffer_eye_left', 'gaffer_eye_right', 'brow_left', 'brow_right', 'mouth', 'teeth',
    ];
    for (const name of required) {
      expect(nodeNames.has(name), `Gaffer GLB node "${name}"`).toBe(true);
      expect(entry.model!.nodes, `register model.nodes should name "${name}"`).toContain(name);
    }
    // Everything is embedded: no external URIs a replacement could forget to ship.
    expect((gltf.buffers ?? []).every((b) => typeof b.uri !== 'string')).toBe(true);
    expect((gltf.images ?? []).every((image) => typeof image.uri !== 'string')).toBe(true);
  });

  it('covers every equipment item, vehicle, location, forklift and flatbed by ID', () => {
    const ids = new Set(manifestOnDisk.assets.map((entry) => entry.id));
    expect(EQUIPMENT).toHaveLength(119);
    for (const equipment of EQUIPMENT) expect(ids.has(`equipment.thumb.${equipment.id}`), equipment.id).toBe(true);
    for (const vehicle of VEHICLES) expect(ids.has(`model.vehicle.${vehicle.id}`), vehicle.id).toBe(true);
    for (const location of LOCATIONS) expect(ids.has(`env.backdrop.${location.id}`), location.id).toBe(true);
    for (const forklift of FORKLIFTS) expect(ids.has(`model.forklift.${forklift.id}`), forklift.id).toBe(true);
    for (const flatbed of Object.keys(FLATBEDS)) {
      expect(ids.has(`model.flatbed.${flatbed.replace(/^forklift-/, '')}`), flatbed).toBe(true);
    }
    expect(ids.has('brand.logo.wordmark')).toBe(true);
    expect(ids.has('character.gaffer.portrait')).toBe(true);
    expect(ids.has('reward.badge.placeholder')).toBe(true);
  });

  it('keeps fallback references valid, same-kind, shipped and expected', () => {
    const byId = new Map(manifestOnDisk.assets.map((entry) => [entry.id, entry]));
    for (const entry of manifestOnDisk.assets) {
      if (!entry.fallback) continue;
      const fallback = byId.get(entry.fallback);
      expect(fallback, `${entry.id} fallback ${entry.fallback}`).toBeDefined();
      expect(fallback!.kind, `${entry.id} fallback kind`).toBe(entry.kind);
      expect(fallback!.status, `${entry.id} fallback must be servable`).not.toBe('planned');
      // No cycles.
      const seen = new Set<string>([entry.id]);
      let cursor: string | undefined = entry.fallback;
      while (cursor) {
        expect(seen.has(cursor), `${entry.id} fallback cycle at ${cursor}`).toBe(false);
        seen.add(cursor);
        cursor = byId.get(cursor)?.fallback;
      }
    }
    expect(byId.get('character.gaffer.expressions')!.fallback).toBe('character.gaffer.portrait');
    expect(byId.get('reward.badge.achievements')!.fallback).toBe('reward.badge.placeholder');
    expect(byId.get('reward.badge.rank-set')!.fallback).toBe('reward.badge.placeholder');
  });

  it('accepts the documented planned-to-shipped edit and rejects leaving both path and targetPath', () => {
    const planned = manifestOnDisk.assets.find((entry) => entry.id === 'bg.menu.home')!;
    expect(validateAssetEntry(planned)).toEqual([]);
    const shipped: AssetEntry = {
      ...planned,
      status: 'production',
      path: planned.targetPath,
      version: '1.0.0',
      license: 'Delivered for LOAD OUT v2.0 by Test Artist; Cockney Entertainment may ship, modify and market it.',
      source: 'Test delivery.',
      notes: undefined,
    };
    delete shipped.targetPath;
    expect(validateAssetEntry(shipped)).toEqual([]);
    // The most common edit mistake: adding path but forgetting to remove targetPath.
    expect(validateAssetEntry({ ...shipped, targetPath: planned.targetPath })).not.toEqual([]);
    // Forgetting to move out of planned/0.0.0 is also rejected.
    expect(validateAssetEntry({ ...shipped, status: 'planned', version: '0.0.0' })).not.toEqual([]);
  });

  it('resolves every equipment thumbnail through the registry (thumbnails.ts integration)', () => {
    const thumbs = renderEquipmentThumbnails();
    expect(Object.keys(thumbs)).toHaveLength(EQUIPMENT.length);
    for (const equipment of EQUIPMENT) {
      const url = thumbs[equipment.id];
      expect(url, equipment.id).toBeTruthy();
      expect(url.endsWith(`?v=${MANIFEST_VERSION}`), `${equipment.id}: ${url}`).toBe(true);
      expect(url.startsWith('data:'), equipment.id).toBe(false);
    }
    expect(thumbs.steeldeck_4x2).toBe(assetUrl('equipment.thumb.steeldeck_4x2'));
    expect(thumbs.flight_small).toBe(assetUrl('equipment.thumb.flight_small'));
  });

  it('reports concrete issues for broken manifests instead of accepting them', () => {
    const duplicate = cloneManifest();
    duplicate.assets.push({ ...duplicate.assets[0] });
    expect(() => new AssetRegistry({ manifest: duplicate })).toThrow(AssetValidationError);

    const badFallback = cloneManifest();
    badFallback.assets[0] = { ...badFallback.assets[0], fallback: 'does.not.exist' };
    expect(() => new AssetRegistry({ manifest: badFallback })).toThrow(/fallback "does\.not\.exist" does not exist/);

    const plannedWithPath = cloneManifest();
    const plannedIndex = plannedWithPath.assets.findIndex((entry) => entry.status === 'planned');
    plannedWithPath.assets[plannedIndex] = { ...plannedWithPath.assets[plannedIndex], path: 'assets/leak.webp' };
    expect(validateAssetEntry(plannedWithPath.assets[plannedIndex])).not.toEqual([]);

    const badPath = cloneManifest();
    badPath.assets[0] = { ...badPath.assets[0], path: '../secrets.svg' };
    expect(() => new AssetRegistry({ manifest: badPath })).toThrow(AssetValidationError);
  });
});

function entryExists(id: string): boolean {
  return manifestOnDisk.assets.some((entry) => entry.id === id);
}

// ===========================================================================
// Registry API: defaults, resolution, cache busting
// ===========================================================================

describe('asset registry resolution and cache busting', () => {
  it('resolves default URLs with the manifest version query', () => {
    // In Node there is no document.baseURI, so the default registry uses root-relative paths.
    expect(assetUrl('brand.logo.wordmark')).toBe(`/assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
    expect(assetUrl('character.gaffer.portrait')).toBe(`/assets/characters/gaffer-portrait.webp?v=${MANIFEST_VERSION}`);
    expect(getAsset('brand.logo.wordmark').displayName).toBe('LOAD OUT wordmark lockup');
    expect(hasAsset('brand.logo.wordmark')).toBe(true);
    expect(hasAsset('nope.not.real')).toBe(false);
    expect(() => getAsset('nope.not.real')).toThrow(UnknownAssetError);
    expect(() => assetUrl('nope.not.real')).toThrow(UnknownAssetError);
  });

  it('resolves bundled Vite assets (equipment thumbnails and the Gaffer GLB) with a cache token', () => {
    const thumbUrl = assetUrl('equipment.thumb.steeldeck_4x2');
    expect(thumbUrl).toContain('steeldeck_4x2');
    expect(thumbUrl.endsWith(`?v=${MANIFEST_VERSION}`)).toBe(true);
    const gafferUrl = assetUrl('model.gaffer');
    expect(gafferUrl).toContain('gaffer-rig');
    expect(gafferUrl.endsWith(`?v=${MANIFEST_VERSION}`)).toBe(true);
    expect(resolveAsset('model.gaffer').source).toBe('primary');
  });

  it('joins public paths against a base URL and supports per-call cache tokens', () => {
    const registry = makeRegistry();
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
    expect(registry.assetUrl('brand.logo.wordmark', { cacheToken: 'preview-7' })).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=preview-7`);
    // Per-call token does not leak into the registry.
    expect(registry.assetUrl('brand.logo.wordmark')).toContain(`?v=${MANIFEST_VERSION}`);
    expect(registry.assetUrl('icon.app.512')).toBe(`${BASE}icons/icon-512.png?v=${MANIFEST_VERSION}`);
  });

  it('invalidates every shipped asset URL when manifestVersion (or the runtime token) changes', () => {
    const first = makeRegistry({ manifest: { ...cloneManifest(), manifestVersion: '2.8.0' } });
    const second = makeRegistry({ manifest: { ...cloneManifest(), manifestVersion: '2.0.1' } });
    for (const entry of shippedEntries) {
      const a = first.assetUrl(entry.id);
      const b = second.assetUrl(entry.id);
      expect(a, entry.id).not.toBe(b);
      expect(a).toContain('v=2.8.0');
      expect(b).toContain('v=2.0.1');
    }

    first.setCacheToken('deploy-204');
    expect(first.cacheToken).toBe('deploy-204');
    expect(first.assetUrl('brand.logo.wordmark')).toContain('?v=deploy-204');
    first.setCacheToken(undefined);
    expect(first.assetUrl('brand.logo.wordmark')).toContain('?v=2.8.0');
  });

  it('honours a custom cacheBustParam and appends/replaces query tokens safely', () => {
    const manifest = cloneManifest();
    manifest.cacheBustParam = 'rev';
    const registry = makeRegistry({ manifest });
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`${BASE}assets/brand/load-out-wordmark.webp?rev=${MANIFEST_VERSION}`);

    expect(withCacheToken('/a.png', '3', 'v')).toBe('/a.png?v=3');
    expect(withCacheToken('/a.png?w=1200', '3', 'v')).toBe('/a.png?w=1200&v=3');
    expect(withCacheToken('/a.png?v=old&w=1200#hero', '3', 'v')).toBe('/a.png?w=1200&v=3#hero');
    expect(withCacheToken('data:image/png;base64,AAAA', '3', 'v')).toBe('data:image/png;base64,AAAA');
    expect(withCacheToken('blob:https://game.test/abc', '3', 'v')).toBe('blob:https://game.test/abc');
    expect(withCacheToken('/a.png', '', 'v')).toBe('/a.png');
  });

  it('filters listAssets by status, kind, category and priority', () => {
    expect(listAssets({ status: 'planned' })).toHaveLength(plannedEntries.length);
    expect(listAssets({ kind: 'model' })).toHaveLength(modelEntries.length);
    expect(listAssets({ status: 'production' })).toHaveLength(manifestOnDisk.assets.filter((entry) => entry.status === 'production').length);
    expect(listAssets({ status: 'production' })).toHaveLength(325);
    expect(listAssets({ category: 'background', status: 'production' }).map(entry=>entry.id)).toContain('ui.home.flagship-preview');
    expect(listAssets({ category: 'equipment' })).toHaveLength(289);
    expect(listAssets({ category: 'equipment' }).map(entry => entry.id)).toEqual(expect.arrayContaining(['equipment.thumb.room-banquet-table','equipment.thumb.room-dancefloor-panel','equipment.thumb.room-trestle-table','equipment.thumb.room-poseur-table','equipment.thumb.room-buffet-table','equipment.thumb.room-dj-console','equipment.thumb.room-horn-sub','equipment.thumb.room-horn-top','equipment.thumb.room-laser-fixture','equipment.thumb.room-stage-riser','equipment.thumb.room-laser-stand','equipment.thumb.steelshield-panel-high','equipment.thumb.steelshield-panel-low','equipment.thumb.steelshield-pedestrian-gate','equipment.thumb.steelshield-vehicle-gate','equipment.thumb.steelshield-transport-stillage','equipment.thumb.mojo-transport-stillage','equipment.thumb.stage-hardware-tin','equipment.thumb.pit-straight-1m','equipment.thumb.pit-dolly-loaded','equipment.thumb.queue-belt-chrome-red','equipment.thumb.prolight-mirror-ball','equipment.thumb.prolight-gobo-projector','equipment.thumb.prolight-co2-plume','equipment.thumb.cleaning-litter-bin','equipment.thumb.cleaning-wheelie-bin','equipment.thumb.cleaning-skip','equipment.thumb.cleaning-cart','equipment.package.set-lounge','equipment.package.set-pit','equipment.package.set-power','equipment.thumb.cable-ramp-pallet','equipment.thumb.pallet-euro','equipment.thumb.pallet-steel','equipment.thumb.pit-cable-gate','equipment.thumb.pit-mega-exit','equipment.thumb.pit-g3-black-1m','equipment.thumb.pit-straight-half-silver','equipment.thumb.pit-g3-black-half','equipment.thumb.mojo-high-fence','equipment.thumb.blms-controller']));
    expect(listAssets({ priority: 'P0' }).every((entry) => entry.priority === 'P0')).toBe(true);
    expect(listAssets({ category: 'equipment', status: 'production' })).toHaveLength(289);
  });
});

// ===========================================================================
// Fallbacks and generated placeholders
// ===========================================================================

describe('fallbacks and placeholders', () => {
  it('serves a fallback asset when a planned image slot has one', () => {
    const registry = makeRegistry();
    const resolved = registry.resolveAsset('character.gaffer.expressions');
    expect(resolved.available).toBe(true);
    expect(resolved.source).toBe('fallback');
    expect(resolved.viaFallback).toBe(true);
    expect(resolved.placeholder).toBe(false);
    expect(resolved.resolvedEntry.id).toBe('character.gaffer.portrait');
    expect(resolved.url).toBe(`${BASE}assets/characters/gaffer-portrait.webp?v=${MANIFEST_VERSION}`);
    expect(registry.assetUrl('character.gaffer.expressions')).toBe(resolved.url);

    const rank = registry.resolveAsset('reward.badge.rank-set');
    expect(rank.resolvedEntry.id).toBe('reward.badge.placeholder');
    expect(rank.url).toContain(`badge-placeholder.svg?v=${MANIFEST_VERSION}`);
  });

  it('generates a labelled data-URI placeholder for planned images without a fallback', () => {
    const registry = makeRegistry();
    const resolved = registry.resolveAsset('bg.menu.home');
    expect(resolved.available).toBe(true);
    expect(resolved.source).toBe('placeholder');
    expect(resolved.placeholder).toBe(true);
    expect(resolved.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(resolved.url).toBe(registry.assetUrl('bg.menu.home'));

    const svg = decodeURIComponent(resolved.url.split(',')[1]);
    expect(svg).toContain('PLACEHOLDER — ARTWORK NOT YET SUPPLIED');
    expect(svg).toContain('Home screen hero backdrop');
    expect(svg).toContain('bg.menu.home');
    expect(svg).toContain('ARTWORK SLOT');
    // Deterministic for the same entry.
    expect(createPlaceholderDataUri(getAsset('bg.menu.home'))).toBe(resolved.url);
    expect(createPlaceholderSvg(getAsset('bg.menu.home'))).toContain('Home screen hero backdrop');
  });

  it('reports planned models as unavailable and throws rather than inventing a URL', () => {
    const planned = runtimeModelEntry({ id: 'model.test.planned', status: 'planned', path: undefined, targetPath: 'assets/models/test-planned.glb', version: '0.0.0' });
    const registry = makeRegistry({ manifest: { ...cloneManifest(), assets: [...cloneManifest().assets, planned] } });
    const resolved = registry.resolveAsset('model.test.planned');
    expect(resolved.available).toBe(false);
    expect(resolved.source).toBe('unavailable');
    expect(resolved.url).toBe('');
    expect(resolved.viaFallback).toBe(false);
    expect(() => registry.assetUrl('model.test.planned')).toThrow(AssetUnavailableError);
  });

  it('reports a failed image URL, falls back to the next source and can be reset', () => {
    const registry = makeRegistry();
    // Shipped fallback with no manifest fallback: a failure moves it to the generated placeholder.
    const after = registry.reportAssetFailure('brand.logo.wordmark');
    expect(after.source).toBe('placeholder');
    expect(after.placeholder).toBe(true);
    expect(registry.assetUrl('brand.logo.wordmark').startsWith('data:image/svg+xml')).toBe(true);

    registry.clearAssetMisses();
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);

    // A runtime entry with a fallback moves to that fallback instead of the placeholder.
    registry.registerAsset(runtimeImageEntry({
      id: 'ui.test.fallbacksync',
      path: 'assets/ui/never-there.png',
      fallback: 'brand.logo.wordmark',
    }));
    const fallen = registry.reportAssetFailure('ui.test.fallbacksync');
    expect(fallen.source).toBe('fallback');
    expect(fallen.resolvedEntry.id).toBe('brand.logo.wordmark');
    expect(fallen.url).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);

    // A failed <img> URL (with its ?v= token) is matched back to the raw candidate URL.
    registry.registerAsset(runtimeImageEntry({
      id: 'ui.test.failedurl',
      path: 'assets/ui/failed-primary.png',
      fallback: 'brand.logo.wordmark',
    }));
    const byUrl = registry.reportAssetFailure('ui.test.failedurl', `${BASE}assets/ui/failed-primary.png?v=${MANIFEST_VERSION}`);
    expect(byUrl.source).toBe('fallback');
    expect(byUrl.resolvedEntry.id).toBe('brand.logo.wordmark');

    // A failed override is skipped in favour of the shipped primary.
    registry.overrideAsset('brand.logo.wordmark', 'https://cdn.test/missing.webp');
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`https://cdn.test/missing.webp?v=${MANIFEST_VERSION}`);
    const afterOverrideFailure = registry.reportAssetFailure('brand.logo.wordmark');
    expect(afterOverrideFailure.source).toBe('primary');
    expect(afterOverrideFailure.url).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
  });
});

// ===========================================================================
// Overrides, runtime registration and reset
// ===========================================================================

describe('overrides and runtime registration', () => {
  it('prefers runtime overrides over the shipped file and clears them cleanly', () => {
    const registry = makeRegistry();
    registry.overrideAsset('brand.logo.wordmark', 'https://cdn.test/wordmark.webp');
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`https://cdn.test/wordmark.webp?v=${MANIFEST_VERSION}`);
    expect(registry.resolveAsset('brand.logo.wordmark').source).toBe('override');
    expect(registry.hasOverride('brand.logo.wordmark')).toBe(true);

    registry.overrideAsset('brand.logo.wordmark', { url: 'https://cdn.test/wordmark.webp', version: '9.9.9' });
    expect(registry.assetUrl('brand.logo.wordmark')).toBe('https://cdn.test/wordmark.webp?v=9.9.9');

    registry.overrideAsset('brand.logo.wordmark', 'https://cdn.test/wordmark.webp?w=1200#hero');
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`https://cdn.test/wordmark.webp?w=1200&v=${MANIFEST_VERSION}#hero`);

    registry.clearAssetOverride('brand.logo.wordmark');
    expect(registry.hasOverride('brand.logo.wordmark')).toBe(false);
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
  });

  it('lets an override fill a planned slot or point at a data URI without adding a query', () => {
    const registry = makeRegistry();
    registry.overrideAsset('bg.menu.home', 'https://cdn.test/home.webp');
    const resolved = registry.resolveAsset('bg.menu.home');
    expect(resolved.source).toBe('override');
    expect(resolved.available).toBe(true);
    expect(resolved.url).toBe(`https://cdn.test/home.webp?v=${MANIFEST_VERSION}`);

    registry.overrideAsset('character.gaffer.expressions', 'data:image/svg+xml;base64,PHN2Zy8+');
    expect(registry.assetUrl('character.gaffer.expressions')).toBe('data:image/svg+xml;base64,PHN2Zy8+');
    expect(registry.resolveAsset('character.gaffer.expressions').source).toBe('override');

    // An override can also make a planned 3D model resolvable for a preview build.
    registry.registerAsset(runtimeModelEntry({ id: 'model.test.planned-override', status: 'planned', path: undefined, targetPath: 'assets/models/test-planned.glb', version: '0.0.0' }));
    expect(registry.resolveAsset('model.test.planned-override').available).toBe(false);
    registry.overrideAsset('model.test.planned-override', 'https://cdn.test/transit.glb');
    expect(registry.resolveAsset('model.test.planned-override').source).toBe('override');
    expect(registry.assetUrl('model.test.planned-override')).toBe(`https://cdn.test/transit.glb?v=${MANIFEST_VERSION}`);

    registry.clearAssetOverrides();
    expect(registry.assetUrl('bg.menu.home').startsWith('data:image/svg+xml')).toBe(true);
    expect(registry.resolveAsset('character.gaffer.expressions').resolvedEntry.id).toBe('character.gaffer.portrait');
  });

  it('rejects overrides for unknown IDs or empty URLs', () => {
    const registry = makeRegistry();
    expect(() => registry.overrideAsset('nope.not.real', 'https://cdn.test/x.png')).toThrow(UnknownAssetError);
    expect(() => registry.overrideAsset('brand.logo.wordmark', { url: '   ' })).toThrow(AssetValidationError);
    expect(() => registry.overrideAsset('brand.logo.wordmark', { url: 'https://cdn.test/x.png', format: 'gif' as never })).toThrow(AssetValidationError);
  });

  it('registers new runtime entries and replaces existing ones by ID', () => {
    const registry = makeRegistry();
    const entry = runtimeImageEntry();
    registry.registerAsset(entry);
    expect(registry.hasAsset(entry.id)).toBe(true);
    expect(registry.getAsset(entry.id)).toEqual(entry);
    expect(registry.assetUrl(entry.id)).toBe(`${BASE}assets/ui/runtime-banner.png?v=${MANIFEST_VERSION}`);
    expect(registry.listAssets({ category: 'ui' }).some((item) => item.id === entry.id)).toBe(true);

    registry.registerAsset({ ...entry, version: '1.1.0', path: 'assets/ui/runtime-banner-v2.png' });
    expect(registry.getAsset(entry.id).version).toBe('1.1.0');
    expect(registry.assetUrl(entry.id)).toContain(`runtime-banner-v2.png?v=${MANIFEST_VERSION}`);

    registry.resetRuntime();
    expect(registry.hasAsset(entry.id)).toBe(false);
    expect(registry.assetUrl('brand.logo.wordmark')).toContain(`load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
  });

  it('rejects invalid runtime registrations and fallback cycles', () => {
    const registry = makeRegistry();
    expect(() => registry.registerAsset(runtimeImageEntry({ id: 'Bad ID' }))).toThrow(AssetValidationError);
    expect(() => registry.registerAsset(runtimeImageEntry({ kind: 'model' }))).toThrow(AssetValidationError);
    expect(() => registry.registerAsset(runtimeImageEntry({ aspect: 'wide' }))).toThrow(AssetValidationError);
    expect(() => registry.registerAsset(runtimeImageEntry({ fallback: 'does.not.exist' }))).toThrow(AssetValidationError);
    expect(() => registry.registerAsset(runtimeImageEntry({ status: 'planned' }))).toThrow(AssetValidationError);
    expect(() => registry.registerAssets([
      runtimeImageEntry({ id: 'ui.test.cycle.a', fallback: 'ui.test.cycle.b' }),
      runtimeImageEntry({ id: 'ui.test.cycle.b', fallback: 'ui.test.cycle.a' }),
    ])).toThrow(/cycle/);
    // A failed batch must not leave half the entries registered.
    expect(registry.hasAsset('ui.test.cycle.a')).toBe(false);
  });
});

// ===========================================================================
// loadAsset: loaders, fallback chain, failure bookkeeping
// ===========================================================================

describe('loadAsset loading behaviour', () => {
  it('loads an image through the injected loader and passes the resolved URL and context', async () => {
    const calls: AssetLoadContext[] = [];
    const controller = new AbortController();
    const registry = makeRegistry({
      loaders: {
        image: async (url, context) => {
          calls.push(context);
          return { kind: 'image', url };
        },
      },
    });
    const loaded = await registry.loadAsset<{ kind: string; url: string }>('brand.logo.wordmark', { signal: controller.signal });
    expect(loaded.value).toEqual({ kind: 'image', url: `${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}` });
    expect(loaded.usedPlaceholder).toBe(false);
    expect(loaded.source).toBe('primary');
    expect(loaded.viaFallback).toBe(false);
    expect(loaded.cacheToken).toBe(MANIFEST_VERSION);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ id: 'brand.logo.wordmark', entry: expect.objectContaining({ id: 'brand.logo.wordmark' }) });
    expect(calls[0].url).toBe(loaded.url);
    expect(calls[0].signal).toBe(controller.signal);
  });

  it('loads planned assets through their manifest fallback', async () => {
    const registry = makeRegistry();
    const loaded = await registry.loadAsset('character.gaffer.expressions');
    expect(loaded.viaFallback).toBe(true);
    expect(loaded.resolvedEntry.id).toBe('character.gaffer.portrait');
    expect(loaded.source).toBe('fallback');
    expect(loaded.usedPlaceholder).toBe(false);
    expect(loaded.url).toBe(`${BASE}assets/characters/gaffer-portrait.webp?v=${MANIFEST_VERSION}`);
  });

  it('retries the fallback chain after a loader failure and remembers the failed URL', async () => {
    const calls: string[] = [];
    const registry = makeRegistry({
      loaders: {
        image: async (url) => {
          calls.push(url);
          if (url.includes('broken.png')) throw new Error('404 not found');
          return { url };
        },
      },
    });
    registry.registerAsset(runtimeImageEntry({
      id: 'ui.test.brokenprimary',
      path: 'assets/ui/broken.png',
      fallback: 'brand.logo.wordmark',
    }));

    const loaded = await registry.loadAsset<{ url: string }>('ui.test.brokenprimary');
    expect(calls).toEqual([
      `${BASE}assets/ui/broken.png?v=${MANIFEST_VERSION}`,
      `${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`,
    ]);
    expect(loaded.viaFallback).toBe(true);
    expect(loaded.resolvedEntry.id).toBe('brand.logo.wordmark');
    expect(loaded.value?.url).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);

    // Later synchronous calls skip the failed primary, no extra loader work needed.
    expect(registry.assetUrl('ui.test.brokenprimary')).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
    expect(registry.resolveAsset('ui.test.brokenprimary').source).toBe('fallback');

    registry.clearAssetMisses();
    expect(registry.assetUrl('ui.test.brokenprimary')).toBe(`${BASE}assets/ui/broken.png?v=${MANIFEST_VERSION}`);
  });

  it('returns a labelled placeholder with no value when every image source fails', async () => {
    const imageLoader = vi.fn(async () => {
      throw new Error('offline');
    });
    const registry = makeRegistry({ loaders: { image: imageLoader } });
    const loaded = await registry.loadAsset('brand.logo.wordmark');
    expect(loaded.usedPlaceholder).toBe(true);
    expect(loaded.source).toBe('placeholder');
    expect(loaded.value).toBeUndefined();
    expect(loaded.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(loaded.url.split(',')[1])).toContain('PLACEHOLDER — ARTWORK NOT YET SUPPLIED');
    expect(imageLoader).toHaveBeenCalledTimes(1);
    expect(registry.assetUrl('brand.logo.wordmark')).toBe(loaded.url);
  });

  it('loads models through the model loader and returns the loader value', async () => {
    const registry = makeRegistry();
    const loaded = await registry.loadAsset<{ kind: string; url: string }>('model.gaffer');
    expect(loaded.source).toBe('primary');
    expect(loaded.usedPlaceholder).toBe(false);
    expect(loaded.resolvedEntry.id).toBe('model.gaffer');
    expect(loaded.url).toContain('gaffer-rig');
    expect(loaded.url.endsWith(`?v=${MANIFEST_VERSION}`)).toBe(true);
    expect(loaded.value).toEqual({ kind: 'model', url: loaded.url });
  });

  it('throws AssetUnavailableError with attempts when a model has no working source', async () => {
    const registry = makeRegistry({
      loaders: {
        model: async () => {
          throw new Error('bad glb');
        },
      },
    });
    registry.registerAsset(runtimeModelEntry());

    let caught: unknown;
    try {
      await registry.loadAsset('model.test.robot');
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AssetUnavailableError);
    const failure = caught as AssetUnavailableError;
    expect(failure.assetId).toBe('model.test.robot');
    expect(failure.attempts).toHaveLength(1);
    expect(failure.attempts[0].url).toBe(`${BASE}assets/models/test-robot.glb?v=${MANIFEST_VERSION}`);
    expect(registry.resolveAsset('model.test.robot')).toMatchObject({ available: false, source: 'unavailable', url: '' });
    expect(() => registry.assetUrl('model.test.robot')).toThrow(AssetUnavailableError);

    // A planned model never reaches a loader and rejects the same way.
    registry.registerAsset(runtimeModelEntry({ id: 'model.test.planned-load', status: 'planned', path: undefined, targetPath: 'assets/models/test-planned.glb', version: '0.0.0' }));
    await expect(registry.loadAsset('model.test.planned-load')).rejects.toBeInstanceOf(AssetUnavailableError);
  });

  it('does not fall back when the caller aborts, and supports a per-call loader override', async () => {
    const aborted = new AbortController();
    aborted.abort();
    const imageLoader = vi.fn(async (_url: string, context: AssetLoadContext) => {
      expect(context.signal).toBe(aborted.signal);
      throw Object.assign(new Error('aborted'), { name: 'AbortError' });
    });
    const registry = makeRegistry({ loaders: { image: imageLoader } });
    await expect(registry.loadAsset('character.gaffer.expressions', { signal: aborted.signal })).rejects.toThrow(/aborted/);
    expect(imageLoader).toHaveBeenCalledTimes(1);

    const customLoader = vi.fn(async (url: string) => ({ custom: url }));
    const fresh = makeRegistry();
    const loaded = await fresh.loadAsset<{ custom: string }>('model.gaffer', { loader: customLoader });
    expect(loaded.value?.custom).toBe(loaded.url);
    expect(customLoader).toHaveBeenCalledTimes(1);
  });

  it('loads several assets in parallel with loadAssets and ships browser loaders by default', async () => {
    const registry = makeRegistry();
    const loaded = await registry.loadAssets(['brand.logo.wordmark', 'character.gaffer.portrait']);
    expect(loaded.map((item) => item.id)).toEqual(['brand.logo.wordmark', 'character.gaffer.portrait']);

    // Default loaders exist (the browser path); in Node they fail and the image falls back safely.
    expect(DEFAULT_ASSET_LOADERS.image).toBeTypeOf('function');
    expect(DEFAULT_ASSET_LOADERS.model).toBeTypeOf('function');
    const bare = createAssetRegistry({ manifest: cloneManifest(), baseUrl: BASE });
    const fallback = await bare.loadAsset('brand.logo.wordmark');
    expect(fallback.usedPlaceholder).toBe(true);
  });
});

describe('default browser loaders', () => {
  it('loads images via the default Image loader and falls back when it errors', async () => {
    class FakeImage {
      decoding = '';
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private source = '';
      get src(): string {
        return this.source;
      }
      set src(value: string) {
        this.source = value;
        queueMicrotask(() => {
          if (value.includes('missing')) this.onerror?.();
          else this.onload?.();
        });
      }
    }
    vi.stubGlobal('Image', FakeImage);
    try {
      const registry = createAssetRegistry({ manifest: cloneManifest(), baseUrl: BASE });
      const loaded = await registry.loadAsset<FakeImage>('brand.logo.wordmark');
      expect(loaded.value).toBeInstanceOf(FakeImage);
      expect(loaded.value?.src).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
      expect(loaded.source).toBe('primary');
      expect(loaded.usedPlaceholder).toBe(false);

      // Default loader error -> labelled placeholder when the entry has no fallback.
      registry.registerAsset(runtimeImageEntry({ id: 'ui.test.missingimg', path: 'assets/ui/missing.png' }));
      const placeholder = await registry.loadAsset('ui.test.missingimg');
      expect(placeholder.usedPlaceholder).toBe(true);
      expect(placeholder.source).toBe('placeholder');
      expect(placeholder.url.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);

      // A failing override is skipped and the shipped primary is tried next.
      registry.overrideAsset('brand.logo.wordmark', 'https://cdn.test/missing.webp');
      const recovered = await registry.loadAsset<FakeImage>('brand.logo.wordmark');
      expect(recovered.source).toBe('primary');
      expect(recovered.url).toBe(`${BASE}assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);
      expect(recovered.usedPlaceholder).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('loads models via the default fetch loader and reports HTTP failures', async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => ({
      ok: true,
      status: 200,
      arrayBuffer: async () => new ArrayBuffer(8),
    }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const registry = createAssetRegistry({ manifest: cloneManifest(), baseUrl: BASE });
      const loaded = await registry.loadAsset<ArrayBuffer>('model.gaffer');
      expect(loaded.value).toBeInstanceOf(ArrayBuffer);
      expect(loaded.value?.byteLength).toBe(8);
      expect(loaded.source).toBe('primary');
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe(loaded.url);
      expect(init?.signal).toBeUndefined();

      fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 500, arrayBuffer: async () => new ArrayBuffer(0) }));
      await expect(registry.loadAsset('model.gaffer')).rejects.toBeInstanceOf(AssetUnavailableError);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

// ===========================================================================
// Convenience exports bind to the shared singleton; reset anything we touch.
// ===========================================================================

describe('default registry convenience exports', () => {
  it('binds override, register and report helpers to the shared registry', () => {
    try {
      overrideAsset('brand.logo.wordmark', 'https://cdn.test/singleton.svg');
      expect(assetUrl('brand.logo.wordmark')).toBe(`https://cdn.test/singleton.svg?v=${MANIFEST_VERSION}`);
      clearAssetOverride('brand.logo.wordmark');
      expect(assetUrl('brand.logo.wordmark')).toBe(`/assets/brand/load-out-wordmark.webp?v=${MANIFEST_VERSION}`);

      registerAsset(runtimeImageEntry({ id: 'ui.test.singleton' }));
      expect(hasAsset('ui.test.singleton')).toBe(true);
      registerAsset(runtimeImageEntry({ id: 'ui.test.singleton.fallback', path: 'assets/ui/missing-singleton.png', fallback: 'brand.logo.wordmark' }));
      const resolved = reportAssetFailure('ui.test.singleton.fallback');
      expect(resolved.source).toBe('fallback');
      expect(resolved.resolvedEntry.id).toBe('brand.logo.wordmark');
      expect(loadAsset).toBeTypeOf('function');
    } finally {
      // Restore the singleton for any later test file in the same worker.
      assetRegistry.resetRuntime();
    }
  });
});
