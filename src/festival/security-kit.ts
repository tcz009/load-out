import {smallPicture} from '../assets/small-picture';
import {touringTransportItem} from '../touring/touring-transport-kit';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {entranceKitItem,SITE_TRESTLE} from './entrance-kit';
import {medicalKitItem} from './medical-kit';
import {BLMS_KIT,blmsKitItem,BLMS_MODEL_URLS,BLMS_THUMBNAILS} from './blms-kit';
import {cleaningKitItem} from './cleaning-kit';
import {mojoSpecialKitItem} from './mojo-special-kit';
/** Fictional festival staffing and check-in scenery, not operational security
 * advice. The existing cabin is retained with its original asset identity. */
export const SECURITY_KIT=[
 {id:'security-crew',name:'Festival security crew pair',dims:[1.6,1.8,.4],hireCredits:65,notes:'Two decorative event steward figures.'},
 {id:'security-checkin-desk',name:'Security check-in desk',dims:[1.56,1.12,.73],hireCredits:35,notes:'Fictional event desk and generic pass props.'},
 {id:'security-radio-case',name:'Security pass and radio case',dims:[.72,.72,.57],hireCredits:25,notes:'Decorative open case containing generic passes and radios.'}
] as const;
export const SECURITY_SCENERY_KIT=[...SECURITY_KIT,...BLMS_KIT] as const;
export const SECURITY_CABIN={id:'crew-security-cabin',name:'Security gatehouse',dims:[3,3.04,2.73],hireCredits:260,notes:'Existing scenic security gatehouse.'} as const;
export const securityKitItem=(id:string)=>id===SECURITY_CABIN.id?SECURITY_CABIN:SECURITY_KIT.find(p=>p.id===id)??blmsKitItem(id);
export const siteSceneryKitItem=(id:string)=>mojoSpecialKitItem(id)??touringTransportItem(id)??cleaningKitItem(id)??medicalKitItem(id)??securityKitItem(id)??entranceKitItem(id)??(id===SITE_TRESTLE.id?SITE_TRESTLE:undefined);
export const SECURITY_MODEL_URLS:Record<string,string>={...Object.fromEntries(SECURITY_KIT.map(p=>[p.id,`${PUBLIC_BASE_URL}assets/security-kit/models/${p.id}.glb`])),...BLMS_MODEL_URLS};
export const SECURITY_THUMBNAILS:Record<string,string>={...Object.fromEntries(SECURITY_KIT.map(p=>[p.id,smallPicture(`${PUBLIC_BASE_URL}assets/security-kit/images/${p.id}.png`)])),...BLMS_THUMBNAILS};
