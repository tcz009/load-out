import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Original decorative welfare assets for the game. Dimensions are only game
 * footprints; the pack offers no medical care or operational guidance. */
export const MEDICAL_KIT=[
 {id:'medical-tent',name:'Medical welfare tent',dims:[6.2,3.4,6.3],hireCredits:180,notes:'Fictional scenic welfare tent.'},
 {id:'medical-crew',name:'Medical crew pair',dims:[1.6,1.82,.65],hireCredits:80,notes:'Two fictional staff figures for the event scene.'},
 {id:'medical-ambulance',name:'Medical support ambulance',dims:[2.55,2.7,5.9],hireCredits:260,notes:'Decorative game service vehicle; no driving or medical procedures.'}
] as const;
export const medicalKitItem=(id:string)=>MEDICAL_KIT.find(p=>p.id===id);
export const MEDICAL_MODEL_URLS:Record<string,string>=Object.fromEntries(MEDICAL_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/medical-kit/models/${p.id}.glb`]));
export const MEDICAL_THUMBNAILS:Record<string,string>=Object.fromEntries(MEDICAL_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/medical-kit/images/${p.id}.png`)]));
