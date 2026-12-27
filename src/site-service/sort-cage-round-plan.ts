import {newSorting,begin,finish,counted,cageLook,signLook,dividersFor,solidsOf,why,type Sorting,type Pose,type Order} from './sort-it-out';
import {SOLIDS,MEASURED_FROM} from './sort-it-out-data';
import type {PedestrianSolid} from '../render/pedestrian-nav';
/** One fictional weekend game recycling round. One logical load corresponds
 * to exactly one authored Fill_1 native bundle; no real waste loads/weights. */
export const SORT_ID={cage:'recycling-card-cage-01',load:'recycling-card-load-01',bay:'recycling-card-bay-01',crew:'site-recycle-crew-01',sign:'recycling-compound-sign-01'} as const;
export const SORT_ART={cage:'recycling-cage.glb',divider:'recycling-bay-divider.glb',sign:'recycling-compound-sign.glb'} as const;
export const SORT_SHA={cage:MEASURED_FROM['recycling-cage'],divider:MEASURED_FROM['recycling-bay-divider'],sign:MEASURED_FROM['recycling-compound-sign']};
export const SORT_STEPS=['wheel','open','empty','shut','return','complete'] as const;
export type SortStep=typeof SORT_STEPS[number];
export const CAGE_HOME:Pose={x:0,z:4.3,heading:Math.PI},CAGE_DOCK:Pose={x:0,z:.65,heading:Math.PI},CARD_BAY={id:SORT_ID.bay,pose:{x:0,z:-2,heading:0},stream:'card' as const,width:4.4,depth:2.4,levels:1},SIGN={x:3.9,z:-2.8,heading:0},CREW_HOME={x:0,z:6.0},LOAD_BAY={x:0,y:-.202,z:-1.95};
export const SORT_DIVIDERS=dividersFor(CARD_BAY);
export const STORED_BUNDLE_ID=SORT_ID.load;
/** Exact original pack has no initial loaded-cage parameter. One authored
 * starting load is declared here, not manufactured by a player interaction. */
export function initialSortRound(){const s=newSorting({cages:[{id:SORT_ID.cage,pose:CAGE_HOME,stream:'card'}],bays:[CARD_BAY],blocked:SOLIDS.sign.map(q=>({x:SIGN.x+q.x,z:SIGN.z+q.z,hx:q.hx,hz:q.hz,yaw:q.yaw})),tuning:{bin:1,hand:1}});s.cages[SORT_ID.cage].pieces=1;s.total.card=1;return s;}
export const atPose=(a:Pose,b:Pose)=>Math.hypot(a.x-b.x,a.z-b.z)<.00001&&Math.abs(Math.atan2(Math.sin(a.heading-b.heading),Math.cos(a.heading-b.heading)))<.00001;
export function sortBalanced(s:Sorting){const c=counted(s);return c.card===1&&s.total.card===1&&c.cans===0&&c.food===0&&c.general===0&&s.total.cans===0&&s.total.food===0&&s.total.general===0&&s.gone.card===0;}
export function orderFor(step:SortStep):Order|null{const crew=SORT_ID.crew,cage=SORT_ID.cage,bay=SORT_ID.bay;
 if(step==='wheel')return {do:'move',unit:cage,to:CAGE_DOCK,crew};
 if(step==='open')return {do:'cage',cage,on:true,crew};
 if(step==='empty')return {do:'empty',cage,bay,crew};
 if(step==='shut')return {do:'cage',cage,on:false,crew};
 if(step==='return')return {do:'move',unit:cage,to:CAGE_HOME,crew};
 return null;}
export function beginSort(s:Sorting,step:SortStep){const o=orderFor(step);if(!o)throw Error('No active recycling order');const r=begin(s,o);if(r.refused||!r.id)throw Error(r.refused??'Original game order refused');return {site:r.site,id:r.id};}
export function finishSort(s:Sorting,id:string){const r=finish(s,id);if(r.refused)throw Error(r.refused);return r.site;}
/** Check the actual sampled cage route against the original pack's solids
 * and reservations; repeated validation does not mutate original state. */
export function canWheel(s:Sorting,to:Pose){return !why({...s,jobs:{}},{do:'move',unit:SORT_ID.cage,to,crew:SORT_ID.crew});}
export function nextSort(s:Sorting,step:SortStep){const c=s.cages[SORT_ID.cage],b=s.bays[SORT_ID.bay];if(!sortBalanced(s)||Object.keys(s.jobs).length||b.flag||b.bales.length||Object.keys(s.cages).length!==1)return null;
 if(step==='wheel'&&atPose(c.pose,CAGE_DOCK)&&!c.open&&c.pieces===1&&b.loose===0)return 'open';
 if(step==='open'&&atPose(c.pose,CAGE_DOCK)&&c.open&&c.pieces===1&&b.loose===0)return 'empty';
 if(step==='empty'&&atPose(c.pose,CAGE_DOCK)&&c.open&&c.pieces===0&&b.loose===1)return 'shut';
 if(step==='shut'&&atPose(c.pose,CAGE_DOCK)&&!c.open&&c.pieces===0&&b.loose===1)return 'return';
 if(step==='return'&&sortReturned(s))return 'complete';return null;}
export function sortReturned(s:Sorting){const c=s.cages[SORT_ID.cage],b=s.bays[SORT_ID.bay];return sortBalanced(s)&&atPose(c.pose,CAGE_HOME)&&!c.open&&!c.pieces&&b.loose===1&&!b.flag&&!b.bales.length&&Object.keys(s.jobs).length===0;}
export function sortSolids(s:Sorting,pose?:Pose,skipCage=false):PedestrianSolid[]{const state=pose?{...s,cages:{...s.cages,[SORT_ID.cage]:{...s.cages[SORT_ID.cage],pose}}}:s;return [...solidsOf(state,skipCage?SORT_ID.cage:undefined),...s.blocked.map((p,i)=>({...p,id:SORT_ID.sign+':'+i}))].map(q=>({id:q.id,x:q.x,z:q.z,halfX:q.hx,halfZ:q.hz,yaw:q.yaw}));}
export const stockLook=(s:Sorting,t=0)=>cageLook(s,SORT_ID.cage,t);
export const boardLook=(s:Sorting)=>signLook(s,[null,SORT_ID.bay,null,null]);
