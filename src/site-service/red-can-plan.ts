import {arrive,begin,finish,imbalance,newSite,solidsOf,type Site,type Order} from './utilities';
import type {PedestrianSolid} from '../render/pedestrian-nav';
/** Fictional game service tokens. This shift has no real fuel quantities, engine
 * operation, rates, safety procedure, machinery certification or road layout. */
export const CAN_ART={depot:'fuel-depot.glb',rack:'fuel-can-rack.glb',can:'fuel-can.glb'} as const;
export const CAN_SHA={depot:'5254b3959bde15717e16982ec47f628adbc57f4c0b2a4a62693f4c3067ab1273',rack:'3680aaebd7eec122f44dabc594571ce6b1c29569d7f813ec95cdfb39f05749cd',can:'59dd5f37db38708891bf4d0cf4ecbf4a8b030136708351a0598e26189a96e934',generator:'fc607e18f952287b06462c0ca9ade3d01fb3880bcbfd75bf338d095fa4251f3a'} as const;
export const IDS={depot:'fuel-depot-round-01',rack:'fuel-can-rack-round-01',can:'fuel-can-round-01',machine:'generator-service-round-01',crew:'site-service-crew-01'} as const;
export const RED_STEPS=['collect','charge','deliver','return','complete'] as const;export type RedStep=typeof RED_STEPS[number];export type P={x:number;z:number};
export const RACK={x:-3.2,z:-1,heading:0},DEPOT={x:0,z:-1,heading:0},GENERATOR={x:4.0,z:-1,heading:0},CREW_HOME={x:-3.8,z:2.0};
export const RACK_SLOT={x:RACK.x-.6,y:.217,z:RACK.z+.13},DEPOT_SLOT={x:DEPOT.x+.06,y:.1801,z:DEPOT.z+.94};/** Where they stand to work: the can comes to hand on their right, close enough to reach with a bent back and no more. */
export const RACK_STAND={x:RACK_SLOT.x-.35,z:RACK.z+.76};export const DEPOT_STAND={x:DEPOT_SLOT.x-.32,z:DEPOT.z+1.61};export const MACHINE_STAND={x:GENERATOR.x,z:GENERATOR.z+1.69};
export const CHARGE_GAME=12,DEPOT_GAME=36;
// Initial site is explicitly a prepared stationary game service bay, not a training sequence.
export function initialRedRound(){let s=newSite({machines:{[IDS.machine]:{level:0,max:CHARGE_GAME,x:GENERATOR.x,z:GENERATOR.z}}});s=arrive(s,IDS.rack,'can-rack',RACK);s=arrive(s,IDS.depot,'fuel-depot',DEPOT,{level:DEPOT_GAME});s=arrive(s,IDS.can,'fuel-can',{x:RACK_SLOT.x,z:RACK_SLOT.z,heading:0},{level:0,at:{in:'rack',rack:IDS.rack,slot:0}});for(const [unit,part]of [[IDS.rack,'bar'],[IDS.depot,'door']] as const){const b=begin(s,{do:'set',unit,part,on:true,crew:IDS.crew});if(b.refused||!b.id)throw Error('Prepared game station metadata unavailable');const f=finish(b.site,b.id);if(f.refused)throw Error(f.refused);s=f.site;}return s;}
export function redOrder(s:Site,order:Order){const b=begin(s,order);if(b.refused||!b.id)throw Error('Red Can Round rule refused: '+b.refused);return {site:b.site,id:b.id};}
export function finishRed(s:Site,id:string){const r=finish(s,id);if(r.refused)throw Error('Red Can Round handover refused: '+r.refused);return r.site;}
export function nextRed(s:Site,step:RedStep){const can=s.units[IDS.can],depot=s.units[IDS.depot],rack=s.units[IDS.rack],machine=s.machines[IDS.machine],at=can.at;if(Object.keys(s.units).length!==3||Object.keys(s.machines).length!==1||Object.keys(s.jobs).length||Math.abs(imbalance(s,'fuel'))>1e-8||Math.abs(imbalance(s,'water'))>1e-8||!depot.parts.door||!rack.parts.bar||depot.parts.nozzle||can.parts.cap)return null;
 if(step==='collect'&&at?.in==='hands'&&at.crew===IDS.crew&&can.level===0&&depot.level===DEPOT_GAME&&machine.level===0)return 'charge';
 if(step==='charge'&&at?.in==='fill'&&at.unit===IDS.depot&&can.level===CHARGE_GAME&&depot.level===DEPOT_GAME-CHARGE_GAME&&machine.level===0)return 'deliver';
 if(step==='deliver'&&at?.in==='hands'&&at.crew===IDS.crew&&can.level===0&&machine.level===CHARGE_GAME&&s.used.fuel===CHARGE_GAME&&depot.level===DEPOT_GAME-CHARGE_GAME)return 'return';
 if(step==='return'&&redReturned(s))return 'complete';return null;}
export function redReturned(s:Site){const c=s.units[IDS.can],a=c.at;return c.level===0&&a?.in==='rack'&&a.rack===IDS.rack&&a.slot===0&&s.units[IDS.depot].level===DEPOT_GAME-CHARGE_GAME&&s.machines[IDS.machine].level===CHARGE_GAME&&s.used.fuel===CHARGE_GAME&&!c.parts.cap&&!s.units[IDS.depot].parts.nozzle&&Math.abs(imbalance(s,'fuel'))<1e-8&&Object.keys(s.jobs).length===0;}
/** Real visible model footprints and the shared utilities open-state door/bar bounds; separate marked generator game maintenance zone. */
export function redSolids(s:Site):PedestrianSolid[]{const solids:PedestrianSolid[]=[];for(const id of [IDS.rack,IDS.depot])for(const b of solidsOf(s.units[id]))solids.push({id:`${id}:${b.id}`,x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw});solids.push({id:IDS.machine,x:GENERATOR.x,z:GENERATOR.z,halfX:1.693,halfZ:.856});return solids;}
