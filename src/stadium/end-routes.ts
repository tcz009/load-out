import {route,type AssistStep,type Pt} from '../plant/forklift-motion';
import {AHEAD,CARGO,EMPTY,LANE_A,LANE_B,LANE_W,LORRY,LOW,TRAVEL,TUNNEL,WEST} from './end-plan';
import type {Mark} from '../plant/traffic';
/** The lines the working forklifts keep to. With a load they cannot see past they
 * go tail first and nose in for the last bit; otherwise they drive forwards. */
const RUN=3.5;
const back=(path:Pt[],speed=1.7):AssistStep=>({kind:'drive',path,reverse:true,speed}),on=(path:Pt[],speed=2.4):AssistStep=>({kind:'drive',path,speed}),fork=(top:number):AssistStep=>({kind:'fork',top});
/** A place on lane A: a stillage in front of the stand (seen from the floor), or one in the rows or on the lorry (from the stand side). */
export type Place={x:number;z:number;/** turn of the stillage from square */yaw?:number;end:'stand'|'row'};
/** Where the front axle is with the forks home in it. */
export const homeAt=(p:Place,ahead=AHEAD):Pt=>{const h=(p.yaw??0),s=p.end==='stand'?-1:1;return {x:p.x+Math.sin(h)*s*ahead,z:p.z+Math.cos(h)*s*ahead};};
/** Straight out along its own line as far as a lane. */
const meet=(p:Place,lane:number):Pt=>{const t=(lane-p.z)/Math.cos(p.yaw??0);return {x:p.x+Math.sin(p.yaw??0)*t,z:lane};};
/** From one place on lane A to another. `blind`: tail first along the lane. */
export function shuttle(from:Pt,fromLane:Pt,to:Place,blind=false,mark=homeAt(to)):AssistStep[]{
 const q=meet(to,LANE_A),e=q.x>=fromLane.x?1:-1;
 if(!blind&&Math.abs(q.x-fromLane.x)>2.9){const end={x:fromLane.x-e*RUN,z:LANE_A};return [back(route([from,fromLane,end])),on(route([end,q,mark]),2.6)];}
 const end={x:q.x+e*RUN,z:LANE_A};return [back(route([from,fromLane,end])),on(route([end,q,mark]),2)];
}
export const shuttleFrom=(from:Place)=>[homeAt(from),meet(from,LANE_A)] as const;
/** Square in front of the lorry, before the forks go up. */
export const LORRY_FRONT=LORRY.z+LORRY.hz+AHEAD+CARGO.hz+.12;
/** Across the lane from the lorry: straight back out and wait there, so whoever has a load on gets the lane. */
export const ACROSS=-1.6;
export const across=(from:Pt):AssistStep[]=>[back(route([from,{x:from.x,z:ACROSS}]))];
/** And in again from there, forwards all the way. */
export const fromAcross=(from:Pt,to:Place):AssistStep[]=>[on(route([from,{x:from.x,z:LANE_A},meet(to,LANE_A),homeAt(to)]),2.4)];
/** Up, on to the bed, down, and straight back out again. */
export const ontoBed=(bed:{x:number;z:number},/** a load not right home on the forks hangs out this much further */out=0):AssistStep[]=>{const front=LORRY_FRONT+out,home=bed.z+AHEAD+out;return [fork(LORRY.y+CARGO.slab+.11),on([{x:bed.x,z:front},{x:bed.x,z:front-.6},{x:bed.x,z:home}],.8),{kind:'drop'},back([{x:bed.x,z:home},{x:bed.x,z:front-.4},{x:bed.x,z:front}],1),fork(LOW)];};
export const toLorry=(from:Pt,fromLane:Pt,bed:{x:number;z:number},blind:boolean):AssistStep[]=>[...shuttle(from,fromLane,{x:bed.x,z:bed.z,end:'row'},blind,{x:bed.x,z:LORRY_FRONT}),...ontoBed(bed)];
/** The other firm's round: a column of their block, up the west end, out by the way out. */
export const intoBlock=(start:Pt,x:number,z:number):AssistStep[]=>[on(route([start,{x,z:LANE_W},{x,z:z+AHEAD}])),{kind:'pick'},fork(TRAVEL),back(route([{x,z:z+AHEAD},{x,z:LANE_W},{x:x+RUN,z:LANE_W}])),
 on(route([{x:x+RUN,z:LANE_W},{x:WEST,z:LANE_W},{x:WEST,z:LANE_B},{x:TUNNEL.out,z:LANE_B}]))];
/** Outside, where nobody can see: round and back in. */
export const roundOutside=():AssistStep[]=>[on(route([{x:TUNNEL.out,z:LANE_B},{x:TUNNEL.back+1,z:LANE_B},{x:TUNNEL.back+1,z:LANE_W},{x:TUNNEL.out-1,z:LANE_W}]),1.8)];
/** Once round the floor with nothing on. */
export const lap=(x:number):AssistStep[]=>[on(route([{x,z:LANE_W},{x:WEST,z:LANE_W},{x:WEST,z:LANE_B},{x:TUNNEL.back+1,z:LANE_B},{x:TUNNEL.back+1,z:LANE_W},{x:TUNNEL.out-1,z:LANE_W}]))];
/** Somewhere a machine can wait without shutting anybody in: on the straights of the one-way round. */
export const waits=(m:Mark)=>{const east=Math.abs(m.z-LANE_B)<.3&&Math.sin(m.h)>.98,west=Math.abs(m.z-LANE_W)<.3&&Math.sin(m.h)<-.98;return east||west&&(m.x>33||m.x<14.5&&m.x>WEST+6);};
/** On the ground in front of the lorry. */
export const atLorry=(m:{x:number;z:number})=>m.x>LORRY.x-5&&m.x<LORRY.x+6&&m.z>LANE_B+1.6&&m.z<LORRY_FRONT-.5;
/** The end of lane A where machines turn in to the lorry. One at a time. */
export const lorryEnd=(m:{x:number;z:number})=>m.x>15.6&&m.z>LORRY_FRONT-3&&m.z<LANE_A+4;

/** Rule 70: with nothing on, the forks come up a bit once they are out of whatever they were in, and are down again to go in or to park. Off the lorry they stay where they are until it has backed clear. */
export function forksUp(steps:readonly AssistStep[],load:boolean):AssistStep[]{
 let high=false;return steps.map((s,i)=>{
  if(s.kind==='fork')high=s.top>.8;else if(s.kind==='pick')load=true;else if(s.kind==='drop')load=false;if(s.kind!=='drive'||s.forks||load||high)return s;
  const next=steps[i+1];return {...s,forks:{top:EMPTY,...s.reverse?{from:1.25}:{},...!next?{end:LOW,by:1.6}:next.kind==='pick'?{end:LOW,by:2.8}:{}}};});
}
