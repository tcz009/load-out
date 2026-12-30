import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Original event-cleaning props. Dimensions/credits are fictional game
 * stock, not specifications, waste capacity or real event advice. */
export const CLEANING_KIT=[
 {id:'cleaning-litter-bin',name:'Event litter bin',dims:[.62,1.13,.62],hireCredits:12,kind:'bin',notes:'Open hood and real hollow mouth for a game waste station.'},
 {id:'cleaning-wheelie-bin',name:'Wheelie bin',dims:[.68,1.15,.84],hireCredits:18,kind:'bin',notes:'Two-wheel moulded waste bin with hinged-looking ribbed lid.'},
 {id:'cleaning-skip',name:'Open steel waste skip',dims:[2.04,1.35,3.94],hireCredits:145,kind:'skip',notes:'Open steel skip with real internal compartment and handling lugs.'},
 {id:'cleaning-cart',name:'Cleaning trolley and litter-picker kit',dims:[.96,1.5,1.18],hireCredits:38,kind:'cart',notes:'Wheeled cleaning trolley with sack, broom, dustpan, litter picker and bottles.'},
] as const;
export const cleaningKitItem=(id:string)=>CLEANING_KIT.find(p=>p.id===id);
export const CLEANING_MODEL_URLS:Record<string,string>=Object.fromEntries(CLEANING_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/cleaning-kit/models/${p.id}.glb`]));
export const CLEANING_THUMBNAILS:Record<string,string>=Object.fromEntries(CLEANING_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/cleaning-kit/images/${p.id}.png`)]));
