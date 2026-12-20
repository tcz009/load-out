import { EQUIPMENT } from '../game/equipment';

export type ThumbnailMap = Record<string, string>;

const images = import.meta.glob<string>('./equipment-thumbs/*.png', { eager: true, import: 'default', query: '?url' });

/** The CLI bakes these from the exact 3D cargo models. No WebGL work on boot. */
export function renderEquipmentThumbnails(): ThumbnailMap {
  const result: ThumbnailMap = {};
  for (const { id } of EQUIPMENT) {
    const url = images[`./equipment-thumbs/${id}.png`];
    // New kit without a baked thumbnail still gets the existing labelled badge.
    if (url) result[id] = url;
  }
  return result;
}
