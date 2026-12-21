# `src/assets` — LOAD OUT artwork registry (v2.2)

The runtime that turns stable asset IDs into cache-busted URLs, overrides, fallbacks and loaded images/models.
Everything is documented for artists and integrators in:

- [`docs/ASSET-REGISTER.md`](../../docs/ASSET-REGISTER.md) — every ID, spec, 3D contract, replacement note
- [`docs/ARTWORK-REQUIREMENTS.md`](../../docs/ARTWORK-REQUIREMENTS.md) — prioritised shopping list
- [`docs/ARTWORK-REPLACEMENT-GUIDE.md`](../../docs/ARTWORK-REPLACEMENT-GUIDE.md) — step-by-step supply, cache-bust, rollback
- [`docs/ART-STYLE-GUIDE.md`](../../docs/ART-STYLE-GUIDE.md) — visual direction

Audio packs have a sibling manifest and register: `public/audio/audio-manifest.json` and [docs/AUDIO-PACKS.md](../../docs/AUDIO-PACKS.md); integration notes: [docs/AUDIO-INTEGRATION.md](../../docs/AUDIO-INTEGRATION.md).

## Files

| File | Role |
|---|---|
| `types.ts` | Manifest / entry / 3D contract / override / loaded-asset types and error classes |
| `validate.ts` | Pure schema + referential validation (shared by registry, generator, tests) |
| `registry.ts` | `AssetRegistry` + default singleton + `assetUrl`, `getAsset`, `loadAsset`, `resolveAsset`, `overrideAsset`, `registerAsset`, `reportAssetFailure` |
| `loaders.ts` | Browser default loaders (`HTMLImageElement` for images, `ArrayBuffer` for models) |
| `bundled.ts` | Vite-resolved URLs for bundled originals: 45 equipment thumbnails + Gaffer GLB |
| `placeholder.ts` | Deterministic labelled data-URI SVG placeholder for missing image slots |
| `asset-manifest.generated.ts` | Typed copy of `public/assets/asset-manifest.json` (generated, do not edit) |
| `index.ts` | Public barrel |

Canonical data: `public/assets/asset-manifest.json`. After editing it run:

```bash
npx tsx scripts/generate-asset-register.ts          # rewrites generated TS + docs
npx tsx scripts/generate-asset-register.ts --check  # CI-style drift check
```

## API cheat sheet

```ts
import {
  assetUrl, getAsset, loadAsset, loadAssets, resolveAsset,
  registerAsset, overrideAsset, clearAssetOverride, reportAssetFailure,
  listAssets, hasAsset, assetRegistry, createAssetRegistry,
} from './assets';
```

| Call | Returns / behaviour |
|---|---|
| `assetUrl(id, { cacheToken? })` | URL with `?v=<cacheToken ?? manifestVersion>`. Throws `UnknownAssetError` / `AssetUnavailableError` (models with no source). Image slots never throw for a known ID — they fall back to the manifest fallback chain or a labelled data-URI placeholder. |
| `getAsset(id)` | The manifest entry (metadata, status, specs, fallback). |
| `resolveAsset(id)` | `{ entry, resolvedEntry, url, rawUrl, source: 'primary' \| 'fallback' \| 'override' \| 'placeholder' \| 'unavailable', available, viaFallback, placeholder, cacheToken }`. Never throws for a known ID. |
| `loadAsset<T>(id, { cacheToken?, signal?, loader? })` | Tries override → primary → fallback chain through the loader. Resolves `{ value, url, source, viaFallback, usedPlaceholder, resolvedEntry, … }`. Images end at a labelled placeholder (`value: undefined`, use `url`); models reject `AssetUnavailableError(attempts)` so callers keep their procedural fallback. |
| `overrideAsset(id, url \| { url, version?, format? })` | Session-only override (preview/CDN/blob/data URI). Put before primary; a failed override is skipped on `reportAssetFailure`. |
| `registerAsset(entry)` / `registerAssets([…])` | Add/replace runtime entries (validated; fallback refs and cycles checked). Does not write the manifest. `assetRegistry.resetRuntime()` restores everything. |
| `reportAssetFailure(id, failedUrl?)` | Call from an `<img onerror>`; marks the URL missing and returns the next resolution (fallback or placeholder). `assetRegistry.clearAssetMisses()` retries originals. |
| `listAssets({ category?, kind?, status?, priority? })` | Filtered entries. |

Cache busting: `manifestVersion` is the global token. Bump it whenever any shipped file's bytes/path change. Per-entry `version` is the content revision. `data:`/`blob:` URLs are never rewritten. See guide §9 for the PWA/nginx details.

## Integration (lead-owned files)

| Where | Change |
|---|---|
| `src/ui/app.ts` | Use `assetUrl('brand.logo.wordmark')` for the hero/boot art, `assetUrl('bg.menu.home')` etc. on screens; attach `reportAssetFailure` to `<img onerror>`. `assetUrl` for images always returns something usable. |
| `src/render/thumbnails.ts` | **Already done** — equipment thumbnails resolve via `assetUrl('equipment.thumb.<id>')`. |
| `src/render/gaffer-model.ts` | **Already done** — GLB URL comes from `assetUrl('model.gaffer')` with the legacy `new URL()` as fail-safe; procedural fallback unchanged. |
| `src/render/vehicle-model.ts` / `src/showroom/**` | Optional: check `resolveAsset('model.vehicle.<id>').available`, then `loadAsset<ArrayBuffer>(id)` → `GLTFLoader.parseAsync(buffer, '')`; keep the procedural `VehicleRig` fallback. |
| `vite.config.ts` | Keep `workbox.ignoreURLParametersMatching: [/.*/]`; add `webp` to `workbox.globPatterns` before the first WebP artwork ships. |
| `README.md` | Link the four artwork docs; no code dependency. |

No save keys, gameplay data or storage are touched by the registry.
