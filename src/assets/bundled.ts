/**
 * Vite-resolved URLs for assets that live in `src/` and are bundled with content
 * hashes (the 45 equipment thumbnails and the Gaffer GLB).
 *
 * Manifest entries for these files set `"bundled": true` and keep the repo path
 * in `path` (e.g. `src/render/equipment-thumbs/steeldeck_4x2.png`). The registry
 * looks the path up here to get the correct dev/prod URL.
 */

const thumbModules = import.meta.glob<string>('../render/equipment-thumbs/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
});

function toRepoPath(globKey: string): string {
  // globKey looks like '../render/equipment-thumbs/steeldeck_4x2.webp'. The registry names
  // the full-quality PNG beside it, which is not sent to players.
  return `src/${globKey.replace(/^\.\.\//, '').replace(/\.webp$/, '.png')}`;
}

export const BUNDLED_ASSET_URLS: Readonly<Record<string, string>> = (() => {
  const map: Record<string, string> = {};
  for (const [key, url] of Object.entries(thumbModules)) {
    map[toRepoPath(key)] = url;
  }
  map['src/render/gaffer-rig.glb'] = new URL('../render/gaffer-rig.glb', import.meta.url).href;
  return Object.freeze(map);
})();
