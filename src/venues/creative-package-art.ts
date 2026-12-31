import {PUBLIC_BASE_URL} from '../assets/public-base';

/** Baked from the installed CreativeScene geometry at each package's default
 *  quantity, not a representative loose kit part. Regenerate after changing
 *  build-set geometry with scripts/bake-creative-package-thumbnails.mjs. */
export const CREATIVE_PACKAGE_IDS = [
 'set-headline','set-scaffold-platform','set-arena','set-lounge',
 'set-production','set-pa-screens','set-backline','set-seats','set-expo','set-expo-drape',
 'set-expo-island','set-indoor-power','set-power','set-pit',
] as const;
export const CREATIVE_PACKAGE_THUMBNAILS: Readonly<Partial<Record<string,string>>> =
 Object.fromEntries(CREATIVE_PACKAGE_IDS.map(id=>[id,PUBLIC_BASE_URL+'assets/creative-packages/'+id+'.webp']));
