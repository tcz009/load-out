import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Separate event scenery, not registered as load-bearing pit barrier stock.
 * Referenced dimensions are approximate game footprints; no certification. */
export const MOJO_SPECIAL_KIT=[
 {id:'mojo-high-fence',name:'Clear high fence',dims:[1,2.4,1.25],hireCredits:42,kind:'security',notes:'Clear polycarbonate upper panel on a reinforced aluminium-style lower section. A separate scenic hire section, not validated crowd protection.'},
 {id:'mojo-sight-screen',name:'Barrier sight screen section',dims:[1,2.38,1.25],hireCredits:31,kind:'security',notes:'One opaque sight screen shown mounted above one base section as separate scenic kit. Not extra pit-barrier stock or a protective layout.'},
 {id:'mojo-security-walkway',name:'Continuous security walkway',dims:[3,.42,1],hireCredits:48,kind:'security',notes:'Three metre game segment of raised continuous 1m-wide working platform for display behind a line. Adjacent segments repeat edge to edge. No crowd or structural approval.'},
 {id:'mojo-serving-front',name:'Modular serving bar front',dims:[1,1.18,1.2],hireCredits:23,kind:'catering',notes:'Black moulded catering front with stainless serving surface and two rear braces. Food, drink or merchandise scenery only; never crowd control.'},
 {id:'mojo-serving-corner',name:'Hinged serving corner',dims:[.95,1.12,.30],hireCredits:16,kind:'catering',notes:'Two black moulded halves and visible centre hinge in a fixed angled game pose. Catering front only; not crowd control.'},
] as const;
export const mojoSpecialKitItem=(id:string)=>MOJO_SPECIAL_KIT.find(p=>p.id===id);
export const MOJO_SPECIAL_MODEL_URLS:Record<string,string>=Object.fromEntries(MOJO_SPECIAL_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/mojo-special/models/${p.id}.glb`]));
export const MOJO_SPECIAL_THUMBNAILS:Record<string,string>=Object.fromEntries(MOJO_SPECIAL_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/mojo-special/images/${p.id}.png`)]));
