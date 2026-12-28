import type {SitePad,WorkingState} from './working-site-plan';
import type {PedestrianSolid} from '../render/pedestrian-nav';
const pad=(x:number,z:number,heading:number,cx=x,cz=z,wx=x,wz=-27):SitePad=>({center:{x,z},heading,cargo:{x:cx,z:cz},waypoint:{x:wx,z:wz}});
export const SHOW_PRIMARY_PARK=pad(6,-32,Math.PI/2);
export const SHOW_HELPER_PARK=pad(12,-32,Math.PI/2);
export const PED_STACK_PICKUP=pad(3,-27,Math.PI,3,-32);
export const PED_STACK_DROP=pad(-24,-24.2,Math.PI/2,-18.7,-24.2,-24,-24.2);
// A disabled helper must pull clear of the shared west service road after
// finishing its assigned rack delivery; it cannot idle in the drop bay.
export const PED_STACK_CLEAR=pad(-27.4,-24.2,Math.PI,-27.4,-24.2,-27.4,-24.2);
export type StagePedStack='stock'|'forks'|'site'|'return-forks'|'returned';
export const STAGE_PED_Z=-13;
export const STAGE_PED_SECTIONS:Array<{id:number;x:number;z:number;width:number;final:boolean;side:0|1}>=[];
function run(a:number,b:number,final:boolean,side:0|1){const n=Math.ceil((b-a)/2.3),width=(b-a)/n;for(let i=0;i<n;i++)STAGE_PED_SECTIONS.push({id:STAGE_PED_SECTIONS.length,x:a+(i+.5)*width,z:STAGE_PED_Z,width,final,side});}
run(-48,-37.6,false,0);run(-37.6,-30.4,true,0);run(-30.4,-28,false,0);run(-28,-20,true,0);run(-20,-10.5,false,0);
run(10.5,20,false,1);run(20,28,true,1);run(28,44,false,1);
// The fixed end pieces next to active machine lanes are real later jobs,
 // not obstacles installed before the original specialist carriers are finished.
export function fixedPedCanFit(p:typeof STAGE_PED_SECTIONS[number],regularKitReady:boolean){return !p.final&&(regularKitReady||p.x<-39||p.x>32);}
/** Parts of the stage as drawn that a person cannot walk through: the front steps,
 * both side screens (they hang to under a metre) and the roof tower feet. With the
 * steps and screens there, the only way across is behind the stage. */
export const STAGE_DRESSING_SOLIDS:readonly PedestrianSolid[]=[
 {id:'stage-front-edge',x:0,z:-16.3,halfX:11.5,halfZ:.24},
 {id:'stage-front-steps',x:0,z:-15,halfX:1.4,halfZ:1.8},
 ...[-1,1].map(side=>({id:'stage-side-screen-'+side,x:side*13.5,z:-19,halfX:2.34,halfZ:.13})),
 ...[-1,1].flatMap(side=>[-23.5,-16.5].map(z=>({id:'stage-roof-tower-'+side+z,x:side*11.5,z,halfX:.3,halfZ:.3}))),
];
/** People on the pick-up after the show: the two who fitted them and three more. */
export const STAGE_PED_RECOVERY_CREW=5;
/** The public must be this far from a section, for good, before it is touched. */
export const STAGE_PED_PUBLIC_GAP=12;
/** Pick-up order: 0 across the vehicle roads, 1 past the far side of the west road so
 * nobody has to cross it later, 2 the far east end, 3 the short trips beside the stage,
 * so nobody is left on one long walk at the end while the rest stand about. */
export function stagePedPriority(p:{final:boolean;x:number}):0|1|2|3{return p.final?0:p.x<-28?1:p.x>28?2:3;}
export function stagePedSolids(installed:readonly number[]):PedestrianSolid[]{return STAGE_PED_SECTIONS.filter(p=>installed.includes(p.id)).map(p=>({id:'stage-ped-'+p.id,x:p.x,z:p.z,halfX:p.width/2,halfZ:.31}));}
export function fixedStagePedsComplete(installed:readonly number[]){return STAGE_PED_SECTIONS.every(p=>p.final||installed.includes(p.id));}
export function allStagePedsComplete(installed:readonly number[]){return STAGE_PED_SECTIONS.every(p=>installed.includes(p.id));}
/** Saved crossing pieces are fitted only after the last load-in rigid has left. */
export function stagePedImpliesRigidAway(s:WorkingState){return s.phase==='load-in'&&(s.stagePedInstalled??[]).some(id=>STAGE_PED_SECTIONS[id]?.final);}
export function stagePedCrossingsOpen(installed:readonly number[]){return STAGE_PED_SECTIONS.every(p=>!p.final||!installed.includes(p.id));}
