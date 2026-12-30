import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Decorative fictional entrance lanes and amusement scenery, not real crowd
 * operation or amusement ride instructions. Model dimensions are game art. */
export const ENTRANCE_KIT=[
 {id:'entry-lineup-gate',name:'Line-up entrance gate',dims:[1.14,1.21,2.29],hireCredits:45,notes:'Articulated front and rear visual game leaves; fictional admission check.'},
 {id:'entry-turnstile',name:'Gatekeeper-style turnstile',dims:[1.14,1.33,2.29],hireCredits:70,notes:'Articulated cross-shaped visual game rotor; fictional admission count.'},
 {id:'fair-ferris-wheel',name:'Festival Ferris wheel',dims:[17.2,17.5,7.2],hireCredits:720,notes:'Decorative funfair scene model.'},
 {id:'fair-dodgems',name:'Festival dodgems',dims:[14,5.4,10.5],hireCredits:620,notes:'Decorative covered dodgem ride scene.'}
] as const;
export const SITE_TRESTLE={id:'room-trestle-table',name:'Folding trestle table · 6 ft',dims:[1.8,.77,.75],hireCredits:25,notes:'The existing folding table, reused at the festival.'} as const;
export const entranceKitItem=(id:string)=>ENTRANCE_KIT.find(p=>p.id===id);
export const fairgroundItem=(id:string)=>id.startsWith('fair-')&&Boolean(entranceKitItem(id));
export const ENTRANCE_MODEL_URLS:Record<string,string>=Object.fromEntries(ENTRANCE_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/festival-entrance-kit/models/${p.id}.glb`]));
export const ENTRANCE_THUMBNAILS:Record<string,string>=Object.fromEntries(ENTRANCE_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/festival-entrance-kit/images/${p.id}.png`)]));

/** Exact preset size only; does not relax arbitrary imported drawing limits. */
export const FESTIVAL_SITE_GRID={width:64,depth:56,height:40} as const;
export const FESTIVAL_SITE_TAG='site:festival';
