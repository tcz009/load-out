/**
 * Default asset loaders used by the registry in the browser.
 *
 * - `image`: resolves an `HTMLImageElement` (works for PNG, WebP and SVG).
 * - `model`: fetches the binary and returns an `ArrayBuffer`, ready for
 *   `GLTFLoader.parseAsync(buffer, '')` (see src/render/gaffer-model.ts).
 *
 * Tests and headless callers can inject their own loaders via
 * `createAssetRegistry({ loaders: { image, model } })` or the per-call
 * `loadAsset(id, { loader })` option.
 */
import type { AssetLoaders } from './types';

function abortError(): Error {
  if (typeof DOMException !== 'undefined') return new DOMException('The asset load was aborted.', 'AbortError');
  const error = new Error('The asset load was aborted.');
  error.name = 'AbortError';
  return error;
}

function loadImageElement(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('Image is not available in this environment; pass an image loader to loadAsset().'));
      return;
    }
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const image = new Image();
    image.decoding = 'async';
    const cleanup = (): void => {
      image.onload = null;
      image.onerror = null;
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = (): void => {
      cleanup();
      reject(abortError());
    };
    image.onload = (): void => {
      cleanup();
      resolve(image);
    };
    image.onerror = (): void => {
      cleanup();
      reject(new Error(`Failed to load image ${url}`));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    image.src = url;
  });
}

export const DEFAULT_ASSET_LOADERS: AssetLoaders = {
  image: (url, context) => loadImageElement(url, context.signal),
  model: async (url, context) => {
    if (typeof fetch !== 'function') throw new Error('fetch is not available in this environment; pass a model loader to loadAsset().');
    const response = await fetch(url, { signal: context.signal });
    if (!response.ok) throw new Error(`Model request failed (${response.status}) for ${url}`);
    return response.arrayBuffer();
  },
};
