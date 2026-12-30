import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Original scenic artist transport. Fictional hire stock and game envelopes,
 * not operating specifications. The cargo dock remains the existing asset. */
export const TOURING_TRANSPORT_KIT=[
 {id:'touring-sleeper-coach',name:'Artist sleeper tour coach',short:'Sleeper coach',dims:[3.07,3.87,13.35],hireCredits:490,notes:'Three-axle artist sleeper coach with privacy glass and luggage bays. Distinct from the equipment lorry.'},
 {id:'touring-sleeper-double-deck',name:'Double-deck sleeper tour coach',short:'Double-deck coach',dims:[3.07,4.23,13.35],hireCredits:680,notes:'Tall double-deck touring coach with separate upper and lower glazing.'},
 {id:'touring-loading-bay',name:'Marked equipment loading bay',short:'Loading bay 01',dims:[3.8,.10,15.8],hireCredits:120,notes:'Independent, numbered virtual hardstanding for equipment transfers. Keep the bay clear of other scenery.'}
] as const;
export type TouringTransportId=typeof TOURING_TRANSPORT_KIT[number]['id'];
export const touringTransportItem=(id:string)=>TOURING_TRANSPORT_KIT.find(p=>p.id===id);
export const TOURING_TRANSPORT_MODELS:Record<string,string>=Object.fromEntries(TOURING_TRANSPORT_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/touring-transport/models/${p.id}.glb`]));
export const TOURING_TRANSPORT_THUMBNAILS:Record<string,string>=Object.fromEntries(TOURING_TRANSPORT_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/touring-transport/images/${p.id}.png`)]));
