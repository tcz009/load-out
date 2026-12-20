/**
 * Pure validation for manifest entries. No Vite or DOM dependencies, so the
 * registry, the docs generator and the unit tests can all share one source of
 * truth for what a valid entry looks like.
 */
import {
  ASSET_CATEGORIES,
  ASSET_FORMATS,
  ASSET_KINDS,
  ASSET_PRIORITIES,
  ASSET_STATUSES,
  IMAGE_FORMATS,
  MODEL_FORMATS,
  type AssetCategory,
  type AssetEntry,
  type AssetFormat,
  type AssetKind,
  type AssetManifest,
  type AssetPriority,
  type AssetStatus,
  type AssetTransparency,
} from './types';

export const ASSET_ID_PATTERN = /^[a-z][a-z0-9_-]*(\.[a-z0-9][a-z0-9_-]*)+$/;
export const SEMVER_PATTERN = /^\d+\.\d+\.\d+$/;
export const ASPECT_PATTERN = /^\d+(?:\.\d+)?:\d+(?:\.\d+)?$/;
export const CACHE_PARAM_PATTERN = /^[A-Za-z][A-Za-z0-9_-]*$/;
export const TARGET_PATH_PATTERN = /^assets\/[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/;
export const PUBLIC_PATH_PATTERN = /^(?:assets|icons)\/[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/;
export const BUNDLED_PATH_PATTERN = /^src\/[a-z0-9][a-z0-9/_-]*\.[a-z0-9]+$/;

export const TRANSPARENCY_VALUES: readonly AssetTransparency[] = ['required', 'optional', 'opaque'];

/** Model fields every `kind: 'model'` entry must fill in. */
export const MODEL_SPEC_FIELDS = [
  'physicalDimensions',
  'coordinateSystem',
  'scale',
  'pivot',
  'origin',
  'animations',
  'bones',
  'nodes',
  'materials',
  'collision',
  'attachments',
  'loadingPoints',
  'connectionPoints',
  'budget',
  'runtime',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function isLocalPath(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false;
  if (/^[a-z]+:/i.test(value) || value.startsWith('//') || value.startsWith('/')) return false;
  if (value.includes('..') || value.includes('\\') || /[?#]/.test(value)) return false;
  return true;
}

function checkDimensions(value: unknown, label: string, issues: string[]): void {
  if (!isRecord(value)) {
    issues.push(`${label} must be an object with width and height`);
    return;
  }
  if (!isPositiveInt(value.width)) issues.push(`${label}.width must be a positive integer`);
  if (!isPositiveInt(value.height)) issues.push(`${label}.height must be a positive integer`);
}

/**
 * Validate one entry in isolation. Referential checks (fallback exists, kind
 * matches, cycles, duplicate paths) live in `validateManifest`.
 */
export function validateAssetEntry(entry: unknown): string[] {
  const issues: string[] = [];
  if (!isRecord(entry)) return ['entry must be an object'];

  if (!isNonEmptyString(entry.id) || !ASSET_ID_PATTERN.test(entry.id)) {
    issues.push('id must match lowercase dot-delimited segments, e.g. brand.logo.wordmark');
  }
  for (const field of ['displayName', 'purpose', 'replacement', 'license'] as const) {
    if (!isNonEmptyString(entry[field])) issues.push(`${field} must be a non-empty string`);
  }
  if (!ASSET_CATEGORIES.includes(entry.category as AssetCategory)) issues.push(`category must be one of ${ASSET_CATEGORIES.join(', ')}`);
  if (!ASSET_KINDS.includes(entry.kind as AssetKind)) issues.push(`kind must be one of ${ASSET_KINDS.join(', ')}`);
  if (!ASSET_FORMATS.includes(entry.format as AssetFormat)) issues.push(`format must be one of ${ASSET_FORMATS.join(', ')}`);
  if (!ASSET_STATUSES.includes(entry.status as AssetStatus)) issues.push(`status must be one of ${ASSET_STATUSES.join(', ')}`);
  if (!ASSET_PRIORITIES.includes(entry.priority as AssetPriority)) issues.push(`priority must be one of ${ASSET_PRIORITIES.join(', ')}`);

  if (!Array.isArray(entry.screens) || entry.screens.length === 0 || entry.screens.some((s) => !isNonEmptyString(s))) {
    issues.push('screens must be a non-empty array of strings');
  }
  if (!isNonEmptyString(entry.version) || !SEMVER_PATTERN.test(entry.version)) {
    issues.push('version must be a semantic version like 1.0.0');
  }
  if (!isPositiveInt(entry.maxBytes)) issues.push('maxBytes must be a positive integer');

  const kind = entry.kind as AssetKind;
  const format = entry.format as AssetFormat;
  const status = entry.status as AssetStatus;

  if (kind === 'image' && !IMAGE_FORMATS.includes(format)) {
    issues.push(`image entries must use one of ${IMAGE_FORMATS.join(', ')} (got ${String(entry.format)})`);
  }
  if (kind === 'model' && !MODEL_FORMATS.includes(format)) {
    issues.push(`model entries must use one of ${MODEL_FORMATS.join(', ')} (got ${String(entry.format)})`);
  }

  if (status === 'planned') {
    if (entry.path !== undefined) issues.push('planned entries must not have a shipped path (use targetPath)');
    if (!isNonEmptyString(entry.targetPath) || !TARGET_PATH_PATTERN.test(entry.targetPath) || !isLocalPath(entry.targetPath)) {
      issues.push('planned entries need a targetPath under assets/ (no traversal or query)');
    }
    if (entry.version !== '0.0.0') issues.push('planned entries must use version 0.0.0 until a file is delivered');
  } else {
    if (!isNonEmptyString(entry.path) || !isLocalPath(entry.path)) {
      issues.push('shipped entries need a local path with no traversal, query or hash');
    } else if (entry.bundled === true) {
      if (!BUNDLED_PATH_PATTERN.test(entry.path)) issues.push('bundled paths must look like src/render/...');
    } else if (!PUBLIC_PATH_PATTERN.test(entry.path)) {
      issues.push('public paths must start with assets/ or icons/');
    }
    if (entry.targetPath !== undefined) issues.push('shipped entries must not carry a targetPath');
    if (entry.version === '0.0.0') issues.push('shipped entries must have a version greater than 0.0.0');
  }

  if (kind === 'image') {
    checkDimensions(entry.dimensions, 'dimensions', issues);
    if (!isNonEmptyString(entry.aspect) || !ASPECT_PATTERN.test(entry.aspect)) issues.push('aspect must look like 16:9 or 1:1');
    checkDimensions(entry.recommendedResolution, 'recommendedResolution', issues);
    if (!TRANSPARENCY_VALUES.includes(entry.transparency as AssetTransparency)) {
      issues.push(`transparency must be one of ${TRANSPARENCY_VALUES.join(', ')}`);
    }
    if (entry.model !== undefined) issues.push('image entries must not carry a 3D model spec');
  }

  if (kind === 'model') {
    if (!isRecord(entry.model)) {
      issues.push('model entries need a model spec');
    } else {
      for (const field of MODEL_SPEC_FIELDS) {
        if (!isNonEmptyString(entry.model[field])) issues.push(`model.${field} must be a non-empty string`);
      }
    }
  }

  if (entry.fallback !== undefined && !isNonEmptyString(entry.fallback)) issues.push('fallback must be an asset ID string when present');
  if (entry.fallback !== undefined && entry.fallback === entry.id) issues.push('fallback must not point at itself');
  if (entry.tags !== undefined && (!Array.isArray(entry.tags) || entry.tags.some((tag) => !isNonEmptyString(tag)))) {
    issues.push('tags must be an array of strings when present');
  }
  if (entry.direction !== undefined && !isNonEmptyString(entry.direction)) issues.push('direction must be a non-empty string when present');

  return issues;
}

/** Validate a whole manifest: structure, uniqueness, references, cycles, paths. */
export function validateManifest(manifest: unknown): string[] {
  const issues: string[] = [];
  if (!isRecord(manifest)) return ['manifest must be an object'];
  if (manifest.schemaVersion !== 1) issues.push('schemaVersion must be 1');
  if (!isNonEmptyString(manifest.manifestVersion) || !SEMVER_PATTERN.test(manifest.manifestVersion)) {
    issues.push('manifestVersion must be a semantic version like 2.0.0');
  }
  if (!isNonEmptyString(manifest.cacheBustParam) || !CACHE_PARAM_PATTERN.test(manifest.cacheBustParam)) {
    issues.push('cacheBustParam must be a simple query parameter name');
  }
  if (!isNonEmptyString(manifest.game)) issues.push('game must be a non-empty string');
  if (!Array.isArray(manifest.assets) || manifest.assets.length === 0) {
    issues.push('assets must be a non-empty array');
    return issues;
  }

  const entries = manifest.assets as unknown[];
  const byId = new Map<string, Record<string, unknown>>();
  const paths = new Map<string, string>();
  const targetPaths = new Map<string, string>();

  for (const raw of entries) {
    const entryIssues = validateAssetEntry(raw);
    const entry = raw as Record<string, unknown>;
    if (isNonEmptyString(entry.id)) {
      if (byId.has(entry.id)) {
        issues.push(`duplicate asset id "${entry.id}"`);
      } else {
        byId.set(entry.id, entry);
      }
    }
    issues.push(...entryIssues.map((issue) => `${typeof entry.id === 'string' ? entry.id : '<no id>'}: ${issue}`));

    if (isNonEmptyString(entry.path)) {
      const owner = paths.get(entry.path);
      if (owner) issues.push(`path "${entry.path}" is claimed by both "${owner}" and "${String(entry.id)}"`);
      else paths.set(entry.path, String(entry.id));
    }
    if (isNonEmptyString(entry.targetPath)) {
      const owner = targetPaths.get(entry.targetPath);
      if (owner) issues.push(`targetPath "${entry.targetPath}" is claimed by both "${owner}" and "${String(entry.id)}"`);
      else targetPaths.set(entry.targetPath, String(entry.id));
    }
  }

  for (const [targetPath, id] of targetPaths) {
    if (paths.has(targetPath)) issues.push(`targetPath "${targetPath}" (${id}) collides with a shipped file path`);
  }

  for (const [id, entry] of byId) {
    if (!isNonEmptyString(entry.fallback)) continue;
    const fallbackId = entry.fallback;
    const fallback = byId.get(fallbackId);
    if (!fallback) {
      issues.push(`${id}: fallback "${fallbackId}" does not exist in the manifest`);
      continue;
    }
    if (fallback.kind !== entry.kind) {
      issues.push(`${id}: fallback "${fallbackId}" must have the same kind (${String(entry.kind)} vs ${String(fallback.kind)})`);
    }
    if (fallback.status === 'planned') {
      issues.push(`${id}: fallback "${fallbackId}" is itself planned and cannot be served`);
    }
    // Cycle detection along the fallback chain.
    const seen = new Set<string>([id]);
    let cursor: string | undefined = fallbackId;
    while (cursor) {
      if (seen.has(cursor)) {
        issues.push(`${id}: fallback chain contains a cycle at "${cursor}"`);
        break;
      }
      seen.add(cursor);
      const next: Record<string, unknown> | undefined = byId.get(cursor);
      cursor = next && isNonEmptyString(next.fallback) ? next.fallback : undefined;
    }
  }

  // The manifest needs at least one production / fallback / placeholder entry to
  // be useful, and at least one planned slot if the shopping list is populated.
  if (![...byId.values()].some((entry) => entry.status === 'production')) issues.push('manifest should contain at least one production asset');
  if (![...byId.values()].some((entry) => entry.status === 'planned')) issues.push('manifest should contain at least one planned artwork slot');

  return issues;
}

/** Typed entry assertion helper for callers that already validated. */
export function isAssetEntry(value: unknown): value is AssetEntry {
  return validateAssetEntry(value).length === 0;
}

/** Typed manifest assertion helper. */
export function isAssetManifest(value: unknown): value is AssetManifest {
  return validateManifest(value).length === 0;
}
