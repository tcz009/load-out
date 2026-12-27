import {newPower,arrive,begin,finish,crewRadio,caseBeside,look,solidsOf,crewAt,why,imbalance,type Pose,type Order,type PowerSite} from './quiet-power';import {MEASURED_FROM,STEPS} from './quiet-power-data';import type {PedestrianSolid} from '../render/pedestrian-nav';
/** Fictional stationary radio kit round. No communications frequencies,
 * infrastructure coverage, operational deployment or real training. */
export const SIG={stand:'radio-stand-01',case:'radio-case-01',head:'radio-head-01',lid:'radio-lid-01',a:'site-radio-crew-a',b:'site-radio-crew-b'} as const;
export const SIG_ART={stand:'comms-repeater-stand.glb',case:'comms-repeater-case.glb'} as const;
export const SIG_SHA={stand:MEASURED_FROM['comms-repeater-stand'],case:MEASURED_FROM['comms-repeater-case']};
export const STAND:Pose={x:0,z:0,heading:0},CASE=caseBeside(STAND),HEAD_HOME={x:2.0,y:.022,z:1.05};
export const SIG_CREW=[{x:2.4,z:2.0},{x:2.2,z:-2.4}];
export const SIG_STEPS=['open','spread','fit','raise','connect','check','disconnect','lower','unfit','fold','shut','complete'] as const;export type SigStep=typeof SIG_STEPS[number];
export const samePose=(a:Pose,b:Pose)=>Math.hypot(a.x-b.x,a.z-b.z)<1e-6&&Math.abs(Math.atan2(Math.sin(a.heading-b.heading),Math.cos(a.heading-b.heading)))<1e-6;
export function initialSignal(){let s=arrive(newPower(),SIG.stand,'radio-aerial',STAND);s=arrive(s,SIG.case,'radio-case',CASE);return s;}
export function signalOrder(step:SigStep):Order|null{if(step==='check'||step==='complete')return null;const kind=['open','connect','disconnect','shut'].includes(step)?'radio-case':'radio-aerial',q=STEPS.find(s=>s.kind===kind&&s.id===step)!;return {do:'step',unit:kind==='radio-case'?SIG.case:SIG.stand,step,crew:q.crew===2?[SIG.a,SIG.b]:[SIG.a]};}
export function beginSignal(s:PowerSite,step:SigStep){const o=signalOrder(step);if(!o)throw Error('No active original radio order');const r=begin(s,o);if(r.refused||!r.id)throw Error(r.refused??'Original signal order refused');return {site:r.site,id:r.id,order:o};}
export function finishSignal(s:PowerSite,id:string){const r=finish(s,id);if(r.refused)throw Error(r.refused);return r.site;}
export function signalStock(s:PowerSite){return Object.keys(s.units).length===2&&s.units[SIG.stand]?.kind==='radio-aerial'&&s.units[SIG.case]?.kind==='radio-case'&&samePose(s.units[SIG.stand].pose,STAND)&&samePose(s.units[SIG.case].pose,CASE)&&Object.keys(s.leads).length===0&&Object.keys(s.sources).length===0&&Object.keys(s.loads).length===0&&Math.abs(imbalance(s))<1e-7&&!s.units[SIG.stand].fault&&!s.units[SIG.case].fault;}
export function signalReady(s:PowerSite){return signalStock(s)&&!Object.keys(s.jobs).length&&s.units[SIG.stand].state==='raised'&&s.units[SIG.case].state==='ready'&&crewRadio(s)==='strong'&&look(s,SIG.case).show.includes('Lamp_Ready')&&look(s,SIG.case).show.includes('Coax');}
export function signalReturned(s:PowerSite,checked:boolean){return checked&&signalStock(s)&&!Object.keys(s.jobs).length&&s.units[SIG.stand].state==='folded'&&s.units[SIG.case].state==='shut'&&crewRadio(s)==='none';}
export function nextSignal(s:PowerSite,step:SigStep,checked:boolean){if(!signalStock(s)||Object.keys(s.jobs).length)return null;const a=s.units[SIG.stand].state,c=s.units[SIG.case].state;
 if(step==='open'&&a==='folded'&&c==='open')return 'spread';if(step==='spread'&&a==='spread'&&c==='open')return 'fit';if(step==='fit'&&a==='placed'&&c==='open')return 'raise';if(step==='raise'&&a==='raised'&&c==='open')return 'connect';if(step==='connect'&&signalReady(s))return 'check';if(step==='check'&&checked&&signalReady(s))return 'disconnect';if(step==='disconnect'&&checked&&a==='raised'&&c==='open'&&crewRadio(s)==='none')return 'lower';if(step==='lower'&&checked&&a==='placed'&&c==='open')return 'unfit';if(step==='unfit'&&checked&&a==='spread'&&c==='open')return 'fold';if(step==='fold'&&checked&&a==='folded'&&c==='open')return 'shut';if(step==='shut'&&signalReturned(s,checked))return 'complete';return null;}
/** Use exact prepared model footprints. High guy-line pieces above the actor
 * torso don't block ground paths; the lower physical line segments do. */
export function signalSolids(s:PowerSite):PedestrianSolid[]{return Object.values(s.units).flatMap(u=>solidsOf(u)).filter(q=>q.y1>.025&&q.y0<1.82).map(q=>({id:q.id,x:q.x,z:q.z,halfX:q.hx,halfZ:q.hz,yaw:q.yaw}));}
export {crewAt,look,crewRadio,why};
