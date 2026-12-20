/**
 * LOAD OUT v2.0 artwork registry — shared types.
 *
 * The canonical, machine-readable data lives in
 * `public/assets/asset-manifest.json`. `scripts/generate-asset-register.mjs`
 * derives `src/assets/asset-manifest.generated.ts` and the register /
 * requirements docs from it. Do not edit the generated TypeScript by hand.
 */

export const ASSET_FORMATS = ['png', 'webp', 'svg', 'glb', 'gltf'] as const;
export type AssetFormat = (typeof ASSET_FORMATS)[number];

export const ASSET_KINDS = ['image', 'model'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

/** Images that can be rasterised or drawn by every browser the PWA targets. */
export const IMAGE_FORMATS: readonly AssetFormat[] = ['png', 'webp', 'svg'];
/** 3D formats that can be parsed by Three.js GLTFLoader. */
export const MODEL_FORMATS: readonly AssetFormat[] = ['glb', 'gltf'];

export const ASSET_STATUSES = ['production', 'fallback', 'placeholder', 'planned'] as const;
/**
 * - `production`: original shipped artwork, or final replacement art signed off.
 * - `fallback`: usable vector / backup artwork made for v2.0. Not final replacement art.
 * - `placeholder`: deliberately labelled placeholder art. Must say PLACEHOLDER on the image.
 * - `planned`: a slot with a target path and no shipped file yet.
 */
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_PRIORITIES = ['P0', 'P1', 'P2', 'P3'] as const;
/** Replacement priority: P0 = launch-critical, P3 = nice-to-have polish. */
export type AssetPriority = (typeof ASSET_PRIORITIES)[number];

export const ASSET_CATEGORIES = [
  'brand',
  'icon',
  'menu',
  'background',
  'control',
  'ui',
  'character',
  'equipment',
  'vehicle',
  'reward',
  'loading',
  'environment',
  'promo',
  'particle',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export type AssetTransparency = 'required' | 'optional' | 'opaque';

export interface AssetDimensions {
  width: number;
  height: number;
}

/**
 * 3D hand-off fields. Every model entry (Gaffer, vehicles, planned models) must
 * carry all of these so an external modeller can supply a drop-in GLB without
 * reading the game source.
 */
export interface AssetModelSpec {
  /** Physical size in game units, including the axis spans that matter. */
  physicalDimensions: string;
  /** Handedness, up axis, forward axis and unit convention. */
  coordinateSystem: string;
  /** Export scale relative to one game unit; do not bake global scale. */
  scale: string;
  /** Where the root pivot sits. */
  pivot: string;
  /** What world/local position (0, 0, 0) means. */
  origin: string;
  /** Baked clips, or how the runtime animates nodes instead. */
  animations: string;
  /** Skeleton bones (or "none — rigid node hierarchy"). */
  bones: string;
  /** Named nodes the runtime looks up, with their purpose. */
  nodes: string;
  /** Material slots, textures and vertex-colour conventions. */
  materials: string;
  /** Collision convention expected by the game or its replacement. */
  collision: string;
  /** Child parts the model must expose for attachment. */
  attachments: string;
  /** Loading / cargo anchor points and the axes they use. */
  loadingPoints: string;
  /** Trailer / hitch / coupling / mounting connection points. */
  connectionPoints: string;
  /** Triangle / draw-call budget for the supplied replacement. */
  budget: string;
  /** Source module or loader that consumes the model. */
  runtime: string;
  [key: string]: string;
}

export interface AssetEntry {
  /** Stable, dot-delimited ID. Never rename: UI and tests resolve by ID. */
  id: string;
  displayName: string;
  category: AssetCategory;
  kind: AssetKind;
  format: AssetFormat;
  status: AssetStatus;
  priority: AssetPriority;
  /**
   * URL path relative to the public root (e.g. `assets/brand/x.svg`,
   * `icons/icon-512.png`). For `bundled: true` entries this is the repo path
   * handled by Vite (e.g. `src/render/equipment-thumbs/x.png`).
   * Absent on `planned` entries.
   */
  path?: string;
  /** Expected public-root path for a `planned` slot, e.g. `assets/.../x.webp`. */
  targetPath?: string;
  /** True when Vite hashes and serves the file from source (import.meta.glob). */
  bundled?: boolean;
  /** Pixel dimensions of the currently shipped image. Omitted for models. */
  dimensions?: AssetDimensions;
  /** Display aspect ratio, e.g. `16:5` or `1:1`. */
  aspect?: string;
  /** Supply resolution the replacement artist should deliver. */
  recommendedResolution?: AssetDimensions;
  /** Whether alpha is required, optional, or the asset must be fully opaque. */
  transparency?: AssetTransparency;
  /** Hard byte budget for the shipped/replacement file. */
  maxBytes: number;
  /** Screens or surfaces that consume the asset. */
  screens: string[];
  /** What the asset is for. */
  purpose: string;
  /** Short creative direction for a replacement artist (falls back to purpose). */
  direction?: string;
  /** Per-asset replacement note; the full workflow is in the replacement guide. */
  replacement: string;
  /** Per-asset revision ("0.0.0" while planned). Bump when bytes change. */
  version: string;
  /** Provenance and usage terms. */
  license: string;
  /** Where the current file came from (existing original, v2.0 fallback, ...). */
  source?: string;
  /** ID of the entry to serve when this one is planned or fails to load. */
  fallback?: string;
  /** Free-form search tags. */
  tags?: string[];
  /** Required for `kind: 'model'`. */
  model?: AssetModelSpec;
  /** Optional note shown in the register. */
  notes?: string;
}

export interface AssetManifest {
  schemaVersion: number;
  /** Cache token for every asset URL; bump whenever any shipped entry changes. */
  manifestVersion: string;
  game: string;
  targetGameVersion: string;
  /** Query parameter used for cache busting (default `v`). */
  cacheBustParam: string;
  updated: string;
  assets: AssetEntry[];
}

/** Lightweight runtime override (CDN URL, blob URL, data URI, preview build...). */
export interface AssetOverride {
  url: string;
  /** Optional cache token for this override; defaults to the registry token. */
  version?: string;
  format?: AssetFormat;
}

export type AssetSource = 'primary' | 'fallback' | 'override' | 'placeholder' | 'unavailable';

export interface ResolvedAsset {
  /** The ID that was asked for. */
  id: string;
  /** The manifest entry for the requested ID. */
  entry: AssetEntry;
  /** The entry that supplied the resolved URL (may be a fallback). */
  resolvedEntry: AssetEntry;
  /** URL ready for `<img src>`, CSS or fetch, including the `?v=` token. */
  url: string;
  /** URL before the cache token is appended. Used for failure bookkeeping. */
  rawUrl: string;
  source: AssetSource;
  /** False only for a model with no shipped/fetchable source. */
  available: boolean;
  /** True when the URL came from the fallback chain rather than the requested ID. */
  viaFallback: boolean;
  /** True when `url` is a generated data-URI placeholder. */
  placeholder: boolean;
  /** Cache token that was applied (empty for data:/blob: URLs). */
  cacheToken: string;
}

export interface AssetLoadContext {
  /** Requested asset ID. */
  id: string;
  /** Entry that supplied this URL (may be a fallback). */
  entry: AssetEntry;
  /** Resolved URL including the cache token. */
  url: string;
  signal?: AbortSignal;
}

export type ImageAssetLoader = (url: string, context: AssetLoadContext) => Promise<unknown>;
export type ModelAssetLoader = (url: string, context: AssetLoadContext) => Promise<unknown>;

export interface AssetLoaders {
  image: ImageAssetLoader;
  model: ModelAssetLoader;
}

export interface LoadedAsset<T = unknown> {
  id: string;
  entry: AssetEntry;
  resolvedEntry: AssetEntry;
  url: string;
  rawUrl: string;
  source: AssetSource;
  viaFallback: boolean;
  /** True when no file could be loaded and a labelled data-URI placeholder is returned. */
  usedPlaceholder: boolean;
  /** Loader result. Undefined when `usedPlaceholder` is true; use `url` directly. */
  value: T | undefined;
  cacheToken: string;
}

export interface AssetUrlOptions {
  /** Override the cache token for this call only. */
  cacheToken?: string;
}

export interface LoadAssetOptions extends AssetUrlOptions {
  signal?: AbortSignal;
  /** Override the loader for this call (tests, custom model parsers, etc.). */
  loader?: ImageAssetLoader | ModelAssetLoader;
}

export interface AssetListFilter {
  category?: AssetCategory;
  kind?: AssetKind;
  status?: AssetStatus;
  priority?: AssetPriority;
}

export interface AssetRegistryOptions {
  /** Alternate manifest (defaults to the generated v2.0 manifest). */
  manifest?: AssetManifest;
  /** Base URL that public-root paths resolve against. Defaults to document.baseURI in a browser. */
  baseUrl?: string;
  /** Start with a different cache token (e.g. a CI build stamp). */
  cacheToken?: string;
  /** Bundled (Vite-hashed) URL map; defaults to sources in `bundled.ts`. */
  bundledUrls?: Record<string, string>;
  /** Loader overrides; useful for tests and headless environments. */
  loaders?: Partial<AssetLoaders>;
  /** Custom placeholder factory for image assets. */
  placeholder?: (entry: AssetEntry) => string;
}

export interface FailedAttempt {
  id: string;
  url: string;
  error: unknown;
}

/** A manifest entry failed structural validation. */
export class AssetValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid asset entry: ${issues.join('; ')}`);
    this.name = 'AssetValidationError';
    this.issues = issues;
  }
}

/** An ID is not present in the manifest or runtime registrations. */
export class UnknownAssetError extends Error {
  readonly assetId: string;
  constructor(assetId: string) {
    super(`Unknown asset ID "${assetId}". See docs/ASSET-REGISTER.md for valid IDs.`);
    this.name = 'UnknownAssetError';
    this.assetId = assetId;
  }
}

/** No usable source: a planned/model asset with no fallback, or every load attempt failed. */
export class AssetUnavailableError extends Error {
  readonly assetId: string;
  readonly attempts: FailedAttempt[];
  constructor(assetId: string, attempts: FailedAttempt[] = []) {
    const tried = attempts.length ? ` Tried: ${attempts.map((a) => a.url).join(', ')}` : '';
    super(`Asset "${assetId}" is not available and has no usable fallback.${tried}`);
    this.name = 'AssetUnavailableError';
    this.assetId = assetId;
    this.attempts = attempts;
  }
}
