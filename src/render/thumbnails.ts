import { EQUIPMENT } from '../game/equipment';
import { assetUrl, hasAsset } from '../assets';

export type ThumbnailMap = Record<string, string>;

/**
 * Equipment thumbnails resolve through the v2.0 asset registry
 * (`equipment.thumb.<id>`).
 *
 * The bundled originals in src/render/equipment-thumbs/ stay content-hashed by
 * Vite through src/assets/bundled.ts, so no WebGL work happens on boot. A
 * replacement supplied under public/assets/equipment/thumbs/ is picked up by
 * updating the manifest entry path — no code change needed. A missing or
 * failing thumbnail falls back to the registry's labelled placeholder rather
 * than leaving a broken image.
 */
export function renderEquipmentThumbnails(): ThumbnailMap {
  const result: ThumbnailMap = {};
  for (const { id } of EQUIPMENT) {
    const assetId = `equipment.thumb.${id}`;
    if (hasAsset(assetId)) result[id] = assetUrl(assetId);
  }
  return result;
}
