/**
 * LOAD OUT v2.0 artwork registry — public entry point.
 *
 * Typical use in app code:
 *
 *   import { assetUrl, loadAsset, reportAssetFailure } from './assets';
 *
 *   <img src={assetUrl('brand.logo.wordmark')} alt="LOAD OUT" />
 *   const logo = await loadAsset<HTMLImageElement>('brand.logo.wordmark');
 *
 * Replacement workflow and the full ID list: docs/ASSET-REGISTER.md and
 * docs/ARTWORK-REPLACEMENT-GUIDE.md.
 */
export {
  AssetRegistry,
  assetRegistry,
  assetUrl,
  clearAssetOverride,
  clearAssetOverrides,
  createAssetRegistry,
  DEFAULT_ASSET_MANIFEST,
  getAsset,
  hasAsset,
  listAssets,
  loadAsset,
  loadAssets,
  MANIFEST_VERSION,
  overrideAsset,
  registerAsset,
  registerAssets,
  reportAssetFailure,
  resolveAsset,
  withCacheToken,
} from './registry';

export { ASSET_MANIFEST } from './asset-manifest.generated';
export { DEFAULT_ASSET_LOADERS } from './loaders';
export { createPlaceholderDataUri, createPlaceholderSvg, escapeXml } from './placeholder';
export {
  ASSET_ID_PATTERN,
  isAssetEntry,
  isAssetManifest,
  MODEL_SPEC_FIELDS,
  validateAssetEntry,
  validateManifest,
} from './validate';

export {
  ASSET_CATEGORIES,
  ASSET_FORMATS,
  ASSET_KINDS,
  ASSET_PRIORITIES,
  ASSET_STATUSES,
  AssetUnavailableError,
  AssetValidationError,
  IMAGE_FORMATS,
  MODEL_FORMATS,
  UnknownAssetError,
} from './types';

export type {
  AssetCategory,
  AssetDimensions,
  AssetEntry,
  AssetFormat,
  AssetKind,
  AssetListFilter,
  AssetLoadContext,
  AssetLoaders,
  AssetManifest,
  AssetModelSpec,
  AssetOverride,
  AssetPriority,
  AssetRegistryOptions,
  AssetSource,
  AssetStatus,
  AssetTransparency,
  AssetUrlOptions,
  FailedAttempt,
  ImageAssetLoader,
  LoadAssetOptions,
  LoadedAsset,
  ModelAssetLoader,
  ResolvedAsset,
} from './types';
