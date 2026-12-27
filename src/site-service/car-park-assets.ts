import {PUBLIC_BASE_URL} from '../assets/public-base';
/** Exact approved native assets, not primitive approximations. Shared registry
 * for the site-service car park slice. */
const model=(id:string)=>PUBLIC_BASE_URL+'assets/site-service-kit/'+id+'.glb';
export const CAR_PARK_ASSETS={cone:model('traffic-cone-750'),bollard:model('site-bollard-portable'),cage:model('traffic-kit-stillage'),gate:model('parking-barrier-arm'),hatchback:model('car-hatchback'),estate:model('car-estate')} as const;
