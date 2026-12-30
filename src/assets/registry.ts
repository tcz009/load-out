/**
 * LOAD OUT v2.0 artwork registry.
 *
 * One small runtime that turns stable asset IDs into cache-busted URLs, applies
 * runtime overrides, follows fallbacks when an asset is planned or fails to
 * load, and loads images / models with pluggable loaders.
 *
 *   import { assetUrl, getAsset, loadAsset } from './assets';
 *
 *   img.src = assetUrl('brand.logo.wordmark');      // assets/...svg?v=2.0.0
 *   const info = getAsset('character.gaffer.portrait');
 *   const loaded = await loadAsset('model.gaffer');  // fetch -> ArrayBuffer
 *
 * The registry never writes to localStorage or the save file, so existing
 * saves and cached game state are untouched.
 */
import { BUNDLED_ASSET_URLS } from './bundled';
import { smallPicture } from './small-picture';
import { ASSET_MANIFEST as GENERATED_MANIFEST } from './asset-manifest.generated';
import { DEFAULT_ASSET_LOADERS } from './loaders';
import { createPlaceholderDataUri } from './placeholder';
import { validateAssetEntry, validateManifest } from './validate';
import {
  AssetUnavailableError,
  AssetValidationError,
  UnknownAssetError,
  IMAGE_FORMATS,
  MODEL_FORMATS,
  type AssetEntry,
  type AssetListFilter,
  type AssetLoadContext,
  type AssetLoaders,
  type AssetManifest,
  type AssetOverride,
  type AssetRegistryOptions,
  type AssetSource,
  type AssetUrlOptions,
  type FailedAttempt,
  type LoadAssetOptions,
  type LoadedAsset,
  type ResolvedAsset,
} from './types';

/** The manifest generated from public/assets/asset-manifest.json. */
export const DEFAULT_ASSET_MANIFEST: AssetManifest = GENERATED_MANIFEST;
export const MANIFEST_VERSION: string = DEFAULT_ASSET_MANIFEST.manifestVersion;

interface Candidate {
  entry: AssetEntry;
  rawUrl: string;
  isOverride: boolean;
  token?: string;
}

function isCacheableUrl(url: string): boolean {
  return !/^(?:data|blob):/i.test(url);
}

/**
 * Append (or replace) the cache-busting query parameter. data: and blob: URLs
 * are returned untouched because they are already content-addressed / in-memory.
 */
export function withCacheToken(rawUrl: string, token: string, param = 'v'): string {
  if (!token || !isCacheableUrl(rawUrl)) return rawUrl;
  const hashAt = rawUrl.indexOf('#');
  const hash = hashAt >= 0 ? rawUrl.slice(hashAt) : '';
  const beforeHash = hashAt >= 0 ? rawUrl.slice(0, hashAt) : rawUrl;
  const queryAt = beforeHash.indexOf('?');
  const path = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash;
  const query = queryAt >= 0 ? beforeHash.slice(queryAt + 1) : '';
  const parts = query
    .split('&')
    .filter(Boolean)
    .filter((part) => {
      const key = part.split('=')[0];
      try {
        return decodeURIComponent(key) !== param;
      } catch {
        return key !== param;
      }
    });
  parts.push(`${param}=${encodeURIComponent(token)}`);
  return `${path}?${parts.join('&')}${hash}`;
}

/** Remove the cache-busting parameter from a URL, leaving any other query intact. */
function stripCacheToken(url: string, param: string): string {
  const hashAt = url.indexOf('#');
  const hash = hashAt >= 0 ? url.slice(hashAt) : '';
  const beforeHash = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const queryAt = beforeHash.indexOf('?');
  if (queryAt < 0) return url;
  const path = beforeHash.slice(0, queryAt);
  const parts = beforeHash
    .slice(queryAt + 1)
    .split('&')
    .filter(Boolean)
    .filter((part) => {
      const key = part.split('=')[0];
      try {
        return decodeURIComponent(key) !== param;
      } catch {
        return key !== param;
      }
    });
  return `${path}${parts.length ? `?${parts.join('&')}` : ''}${hash}`;
}

function defaultBaseUrl(): string | undefined {
  if (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI) {
    return document.baseURI;
  }
  return undefined;
}

function cloneOverride(override: AssetOverride | string): AssetOverride {
  return typeof override === 'string' ? { url: override } : { ...override };
}

export class AssetRegistry {
  readonly manifest: AssetManifest;
  private readonly baseline: Map<string, AssetEntry> = new Map();
  private readonly catalog: Map<string, AssetEntry> = new Map();
  private readonly overrides: Map<string, AssetOverride> = new Map();
  /** Raw URLs (before ?v=) that failed to load; skipped on the next resolution. */
  private readonly missingUrls: Set<string> = new Set();
  private readonly bundledUrls: Record<string, string>;
  private readonly loaders: AssetLoaders;
  private readonly placeholderFactory: (entry: AssetEntry) => string;
  private readonly baseUrl: string | undefined;
  private readonly manifestDefaultToken: string;
  private tokenOverride: string | undefined;

  constructor(options: AssetRegistryOptions = {}) {
    this.manifest = options.manifest ?? DEFAULT_ASSET_MANIFEST;
    const issues = validateManifest(this.manifest);
    if (issues.length > 0) throw new AssetValidationError(issues);
    for (const entry of this.manifest.assets) {
      this.baseline.set(entry.id, entry);
      this.catalog.set(entry.id, entry);
    }
    this.baseUrl = 'baseUrl' in options ? options.baseUrl : defaultBaseUrl();
    this.bundledUrls = options.bundledUrls ?? BUNDLED_ASSET_URLS;
    this.loaders = { ...DEFAULT_ASSET_LOADERS, ...(options.loaders ?? {}) };
    this.placeholderFactory = options.placeholder ?? ((entry) => createPlaceholderDataUri(entry));
    this.manifestDefaultToken = this.manifest.manifestVersion;
    this.tokenOverride = options.cacheToken;
  }

  // ----- catalogue ---------------------------------------------------------

  /** Current cache token: runtime override or manifestVersion. */
  get cacheToken(): string {
    return this.tokenOverride ?? this.manifestDefaultToken;
  }

  /** Override the cache token at runtime (e.g. CI build stamp). `undefined` resets it. */
  setCacheToken(token: string | undefined): void {
    this.tokenOverride = token && token.trim() ? token.trim() : undefined;
  }

  hasAsset(id: string): boolean {
    return this.catalog.has(id);
  }

  /** Return the manifest entry for an ID. Throws UnknownAssetError when absent. */
  getAsset(id: string): AssetEntry {
    const entry = this.catalog.get(id);
    if (!entry) throw new UnknownAssetError(id);
    return entry;
  }

  listAssets(filter: AssetListFilter = {}): AssetEntry[] {
    const result: AssetEntry[] = [];
    for (const entry of this.catalog.values()) {
      if (filter.category && entry.category !== filter.category) continue;
      if (filter.kind && entry.kind !== filter.kind) continue;
      if (filter.status && entry.status !== filter.status) continue;
      if (filter.priority && entry.priority !== filter.priority) continue;
      result.push(entry);
    }
    return result;
  }

  /**
   * Register new entries at runtime (or replace existing ones with the same ID).
   * Does not mutate the JSON manifest; call `resetRuntime()` to undo.
   */
  registerAssets(entries: AssetEntry[]): void {
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new AssetValidationError(['registerAssets expects a non-empty array of entries']);
    }
    const next = new Map(this.catalog);
    for (const entry of entries) {
      const issues = validateAssetEntry(entry);
      if (issues.length > 0) {
        const label = entry && typeof entry.id === 'string' ? entry.id : '<entry>';
        throw new AssetValidationError(issues.map((issue) => `${label}: ${issue}`));
      }
      next.set(entry.id, entry);
    }
    // Referential checks against the merged catalogue.
    for (const entry of entries) {
      if (!entry.fallback) continue;
      const fallback = next.get(entry.fallback);
      if (!fallback) throw new AssetValidationError([`${entry.id}: fallback "${entry.fallback}" does not exist`]);
      if (fallback.kind !== entry.kind) {
        throw new AssetValidationError([`${entry.id}: fallback "${entry.fallback}" must have the same kind`]);
      }
      if (fallback.status === 'planned') {
        throw new AssetValidationError([`${entry.id}: fallback "${entry.fallback}" cannot itself be planned`]);
      }
      const seen = new Set<string>([entry.id]);
      let cursor: string | undefined = entry.fallback;
      while (cursor) {
        if (seen.has(cursor)) throw new AssetValidationError([`${entry.id}: fallback chain contains a cycle at "${cursor}"`]);
        seen.add(cursor);
        const link: AssetEntry | undefined = next.get(cursor);
        cursor = link?.fallback;
      }
    }
    for (const entry of entries) {
      this.catalog.set(entry.id, entry);
    }
  }

  registerAsset(entry: AssetEntry): void {
    this.registerAssets([entry]);
  }

  // ----- overrides ---------------------------------------------------------

  /**
   * Point an asset ID at a different URL for this session (CDN, blob URL, data
   * URI, preview render...). Resolution puts overrides first, then the shipped
   * file, then the fallback chain.
   */
  overrideAsset(id: string, override: AssetOverride | string): void {
    this.getAsset(id); // UnknownAssetError for typos; override cannot invent IDs.
    const next = cloneOverride(override);
    if (typeof next.url !== 'string' || next.url.trim().length === 0) {
      throw new AssetValidationError([`${id}: override.url must be a non-empty string`]);
    }
    if (next.version !== undefined && next.version.trim().length === 0) delete next.version;
    if (next.format !== undefined && ![...IMAGE_FORMATS, ...MODEL_FORMATS].includes(next.format)) {
      throw new AssetValidationError([`${id}: override.format is not a supported format`]);
    }
    this.overrides.set(id, next);
    this.missingUrls.clear();
  }

  clearAssetOverride(id: string): void {
    this.overrides.delete(id);
    this.missingUrls.clear();
  }

  clearAssetOverrides(): void {
    this.overrides.clear();
    this.missingUrls.clear();
  }

  hasOverride(id: string): boolean {
    return this.overrides.has(id);
  }

  // ----- runtime failure bookkeeping --------------------------------------

  /** Forget every recorded load failure so original URLs are tried again. */
  clearAssetMisses(): void {
    this.missingUrls.clear();
  }

  /**
   * Report that an asset URL failed in the wild (e.g. from an `<img onerror>`),
   * mark it missing and return the next resolution (fallback or placeholder).
   */
  reportAssetFailure(id: string, failedUrl?: string): ResolvedAsset {
    const entry = this.getAsset(id);
    const current = this.resolveAsset(id);
    if (failedUrl && isCacheableUrl(failedUrl)) {
      const stripped = stripCacheToken(failedUrl, this.manifest.cacheBustParam);
      let matched = false;
      for (const candidate of this.candidates(entry)) {
        if (candidate.rawUrl === failedUrl || candidate.rawUrl === stripped) {
          this.missingUrls.add(candidate.rawUrl);
          matched = true;
        }
      }
      if (!matched) this.missingUrls.add(stripped);
    } else if (current.available && !current.placeholder && current.rawUrl) {
      this.missingUrls.add(current.rawUrl);
    }
    return this.resolveAsset(id);
  }

  /** Restore manifest-only catalogue, clear overrides, failures and token override. */
  resetRuntime(): void {
    this.catalog.clear();
    for (const [id, entry] of this.baseline) this.catalog.set(id, entry);
    this.overrides.clear();
    this.missingUrls.clear();
    this.tokenOverride = undefined;
  }

  // ----- resolution --------------------------------------------------------

  private rawUrlFor(entry: AssetEntry): string | undefined {
    if (!entry.path) return undefined;
    if (entry.bundled) return this.bundledUrls[entry.path];
    // Shipped PNGs have a small copy beside them; a picture added at run time does not.
    return this.joinBase(this.baseline.get(entry.id) === entry ? smallPicture(entry.path) : entry.path);
  }

  private joinBase(path: string): string {
    const clean = path.replace(/^\/+/, '');
    if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(clean)) return clean;
    const base = this.baseUrl;
    if (!base) return `/${clean}`;
    if (/^[a-z][a-z0-9+.-]*:/i.test(base) || base.startsWith('//')) {
      try {
        return new URL(clean, base.endsWith('/') || base.endsWith('.html') ? base : `${base}/`).href;
      } catch {
        return `/${clean}`;
      }
    }
    return `${base.endsWith('/') ? base : `${base}/`}${clean}`;
  }

  /** Yield candidate URLs in priority order: override, primary, fallback chain. */
  private *candidates(requested: AssetEntry): Generator<Candidate> {
    const seen = new Set<string>();
    let current: AssetEntry | undefined = requested;
    let depth = 0;
    while (current && depth < 32 && !seen.has(current.id)) {
      seen.add(current.id);
      const override = this.overrides.get(current.id);
      if (override) {
        yield { entry: current, rawUrl: override.url, isOverride: true, token: override.version };
      }
      if (current.status !== 'planned' && current.path) {
        const rawUrl = this.rawUrlFor(current);
        if (rawUrl) yield { entry: current, rawUrl, isOverride: false };
      }
      current = current.fallback ? this.catalog.get(current.fallback) : undefined;
      depth += 1;
    }
  }

  /**
   * Resolve an ID to a URL without loading it. Never throws for a *known*
   * planned or broken asset: image slots fall back to a labelled data-URI
   * placeholder and models report `available: false` so callers can use their
   * procedural fallback.
   */
  resolveAsset(id: string, options: AssetUrlOptions = {}): ResolvedAsset {
    const entry = this.getAsset(id);
    const token = options.cacheToken ?? this.cacheToken;
    const param = this.manifest.cacheBustParam;

    for (const candidate of this.candidates(entry)) {
      if (this.missingUrls.has(candidate.rawUrl)) continue;
      const source: AssetSource = candidate.isOverride
        ? 'override'
        : candidate.entry.id === id
          ? 'primary'
          : 'fallback';
      const appliedToken = candidate.token ?? token;
      const cacheable = isCacheableUrl(candidate.rawUrl);
      return {
        id,
        entry,
        resolvedEntry: candidate.entry,
        rawUrl: candidate.rawUrl,
        url: withCacheToken(candidate.rawUrl, appliedToken, param),
        source,
        available: true,
        viaFallback: candidate.entry.id !== id,
        placeholder: false,
        cacheToken: cacheable ? appliedToken : '',
      };
    }

    if (entry.kind === 'image') {
      const url = this.placeholderFactory(entry);
      return {
        id,
        entry,
        resolvedEntry: entry,
        rawUrl: url,
        url,
        source: 'placeholder',
        available: true,
        viaFallback: false,
        placeholder: true,
        cacheToken: '',
      };
    }

    return {
      id,
      entry,
      resolvedEntry: entry,
      rawUrl: '',
      url: '',
      source: 'unavailable',
      available: false,
      viaFallback: false,
      placeholder: false,
      cacheToken: '',
    };
  }

  /**
   * Cache-busted URL for an asset. Throws UnknownAssetError for an unknown ID and
   * AssetUnavailableError for a model with no shipped/fetchable source. Image
   * slots always return something usable (real URL, fallback URL or placeholder).
   */
  assetUrl(id: string, options: AssetUrlOptions = {}): string {
    const resolved = this.resolveAsset(id, options);
    if (!resolved.available) throw new AssetUnavailableError(id);
    return resolved.url;
  }

  // ----- loading -----------------------------------------------------------

  /**
   * Load an asset using the kind's loader (image -> HTMLImageElement by default,
   * model -> ArrayBuffer by default). Tries override -> primary -> fallback
   * chain. A failed candidate is remembered so later `assetUrl()` calls skip it.
   * Images end at a labelled placeholder when everything fails; models throw
   * AssetUnavailableError so the caller can keep its procedural fallback.
   */
  async loadAsset<T = unknown>(id: string, options: LoadAssetOptions = {}): Promise<LoadedAsset<T>> {
    const entry = this.getAsset(id);
    const token = options.cacheToken ?? this.cacheToken;
    const attempts: FailedAttempt[] = [];
    const maxAttempts = 24;

    for (let pass = 0; pass < maxAttempts; pass += 1) {
      const resolved = this.resolveAsset(id, { cacheToken: token });
      if (!resolved.available) break;

      if (resolved.placeholder || resolved.source === 'placeholder') {
        return {
          id,
          entry,
          resolvedEntry: entry,
          url: resolved.url,
          rawUrl: resolved.rawUrl,
          source: 'placeholder',
          viaFallback: false,
          usedPlaceholder: true,
          value: undefined,
          cacheToken: '',
        };
      }

      const loader = options.loader ?? this.loaders[entry.kind];
      try {
        if (!loader) throw new Error(`No loader configured for kind "${entry.kind}"`);
        const context: AssetLoadContext = {
          id,
          entry: resolved.resolvedEntry,
          url: resolved.url,
          signal: options.signal,
        };
        const value = await loader(resolved.url, context);
        return {
          id,
          entry,
          resolvedEntry: resolved.resolvedEntry,
          url: resolved.url,
          rawUrl: resolved.rawUrl,
          source: resolved.source,
          viaFallback: resolved.viaFallback,
          usedPlaceholder: false,
          value: value as T,
          cacheToken: resolved.cacheToken,
        };
      } catch (error) {
        if (options.signal?.aborted) throw error;
        attempts.push({ id: resolved.resolvedEntry.id, url: resolved.url, error });
        if (isCacheableUrl(resolved.rawUrl)) this.missingUrls.add(resolved.rawUrl);
      }
    }

    if (entry.kind === 'image') {
      // resolveAsset() normally returns the placeholder before we get here; this
      // is a safety net if a custom placeholder factory itself misbehaves.
      const url = this.placeholderFactory(entry);
      return {
        id,
        entry,
        resolvedEntry: entry,
        url,
        rawUrl: url,
        source: 'placeholder',
        viaFallback: false,
        usedPlaceholder: true,
        value: undefined,
        cacheToken: '',
      };
    }

    throw new AssetUnavailableError(id, attempts);
  }

  /** Load several assets in parallel. Rejects if any model is unavailable. */
  loadAssets(ids: string[], options: LoadAssetOptions = {}): Promise<LoadedAsset[]> {
    return Promise.all(ids.map((id) => this.loadAsset(id, options)));
  }
}

// ----- default singleton + convenience API ---------------------------------

/**
 * Base URL: document.baseURI in a browser (so relative Vite bases and subpath
 * deployments work), root-relative in Node/tests.
 */
export const assetRegistry: AssetRegistry = new AssetRegistry({
  baseUrl: defaultBaseUrl(),
});

/** Cache-busted URL for an asset ID. See AssetRegistry.assetUrl. */
export function assetUrl(id: string, options?: AssetUrlOptions): string {
  return assetRegistry.assetUrl(id, options);
}

/** Manifest entry for an asset ID. Throws UnknownAssetError when unknown. */
export function getAsset(id: string): AssetEntry {
  return assetRegistry.getAsset(id);
}

/** Resolve an ID without loading it (override -> primary -> fallback -> placeholder). */
export function resolveAsset(id: string, options?: AssetUrlOptions): ResolvedAsset {
  return assetRegistry.resolveAsset(id, options);
}

/** Load an asset through the registry with fallback handling. */
export function loadAsset<T = unknown>(id: string, options?: LoadAssetOptions): Promise<LoadedAsset<T>> {
  return assetRegistry.loadAsset<T>(id, options);
}

export function loadAssets(ids: string[], options?: LoadAssetOptions): Promise<LoadedAsset[]> {
  return assetRegistry.loadAssets(ids, options);
}

export function hasAsset(id: string): boolean {
  return assetRegistry.hasAsset(id);
}

export function listAssets(filter?: AssetListFilter): AssetEntry[] {
  return assetRegistry.listAssets(filter);
}

export function registerAsset(entry: AssetEntry): void {
  assetRegistry.registerAsset(entry);
}

export function registerAssets(entries: AssetEntry[]): void {
  assetRegistry.registerAssets(entries);
}

export function overrideAsset(id: string, override: AssetOverride | string): void {
  assetRegistry.overrideAsset(id, override);
}

export function clearAssetOverride(id: string): void {
  assetRegistry.clearAssetOverride(id);
}

export function clearAssetOverrides(): void {
  assetRegistry.clearAssetOverrides();
}

/** Report a failed URL (e.g. `<img onerror>`) and get the next resolution. */
export function reportAssetFailure(id: string, failedUrl?: string): ResolvedAsset {
  return assetRegistry.reportAssetFailure(id, failedUrl);
}

/** Create an isolated registry (tests, previews, multiple manifests). */
export function createAssetRegistry(options: AssetRegistryOptions = {}): AssetRegistry {
  return new AssetRegistry(options);
}

export { AssetUnavailableError, AssetValidationError, UnknownAssetError } from './types';
export type {
  AssetEntry,
  AssetFormat,
  AssetKind,
  AssetListFilter,
  AssetLoaders,
  AssetManifest,
  AssetOverride,
  AssetRegistryOptions,
  AssetSource,
  AssetUrlOptions,
  FailedAttempt,
  LoadAssetOptions,
  LoadedAsset,
  ResolvedAsset,
} from './types';
