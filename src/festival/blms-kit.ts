import {smallPicture} from '../assets/small-picture';
import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Original fictional monitoring inventory. Appearance only, not rated equipment, installation guidance or a real readout. */
export const BLMS_KIT=[
 {id:'blms-sensor-barrier',name:'BLMS-style sensor pit barrier',dims:[1.031,1.203,1.231],hireCredits:38,notes:'Sensor-equipped perforated black game barrier, silver floorplate and visible rear sensor props. Does not certify front-of-stage protection.'},
 {id:'blms-junction',name:'BLMS junction box',dims:[.256,.189,.29],hireCredits:16,notes:'Compact fictional sensor-signal junction, decorative connectors and handle.'},
 {id:'blms-controller',name:'BLMS monitoring controller',dims:[.6483,.943,.538],hireCredits:110,notes:'Transport-style controller and raised visual screen with fictional link indicators. No live readings or safety calculations.'},
 {id:'blms-flightcase',name:'BLMS transport flightcase',dims:[.696,.481,.5112],hireCredits:22,notes:'Closed independent protection case with detailed ball corners, latches and recessed handles. No extra electronics counted.'},
] as const;
export type BlmsId=typeof BLMS_KIT[number]['id'];
export const blmsKitItem=(id:string)=>BLMS_KIT.find(p=>p.id===id);
export const BLMS_MODEL_URLS=Object.fromEntries(BLMS_KIT.map(p=>[p.id,PUBLIC_BASE_URL+'assets/blms-kit/models/'+p.id+'.glb'])) as Record<BlmsId,string>;
export const BLMS_THUMBNAILS=Object.fromEntries(BLMS_KIT.map(p=>[p.id,smallPicture(PUBLIC_BASE_URL+'assets/blms-kit/images/'+p.id+'.png')])) as Record<BlmsId,string>;
