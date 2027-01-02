import {addReel,arrive,newSite,lineEnd,type Site} from './utilities';
import {follow,pieceEnd,metres,misfit,type PieceKind,type Pose,type Run,type End} from './utility-lines';
import {PIECES,UNITS,REEL} from './utilities-data';
/** Stationary game-only yard, position is derived from connector mates rather
 * than choosing a decorative hose path after the tanks have been placed. */
export const INITIAL_BOWSER=1200, WATER_ROUND_GOALS={tank:UNITS['water-bowser'].max!,barrier:UNITS['water-barrier'].max!} as const;
export type Target='tank'|'barrier';
export const SOURCE_POSE:Pose={x:0,z:0,heading:0},REEL_HOME={x:2.9,z:-.40,heading:0},REEL_WORK={x:2.25,z:.73,heading:0},STEP_HOME={x:2.8,z:4.45,heading:-Math.PI/2},CART_HOME={x:4.9,z:2.75,heading:Math.PI},CREW_HOME=[{x:2.55,z:-1.45},{x:1.45,z:5.1}] as const;
export const FILL_SOURCES={tank:'point/out2',barrier:'point/out1'} as const;
export const TARGET_KIND={tank:'water-bowser',barrier:'water-barrier'} as const;
export const FILL_STEPS={tank:[['drop-source',false],['rise-hatch',false]],barrier:[['drop-source',false],['bend',true],['hose',false],['rise-cap',false]]} as const;
function piecesFrom(out:End,target:Target){let end=out;const pieces=[];for(const [kind,mirror] of FILL_STEPS[target]){const p=follow(end,kind,mirror);if(misfit(end,pieceEnd(p,'in')))throw new Error('Fill hose cannot join: '+kind);pieces.push(p);end=pieceEnd(p,'end');}return {pieces,end};}
function poseOfTarget(out:End,target:Target):Pose{
 const {end}=piecesFrom(out,target),heading=target==='tank'?-Math.PI/2:0,at=UNITS[TARGET_KIND[target]].ends.fill.at;
 return {x:end.x-Math.cos(heading)*at[0]-Math.sin(heading)*at[2],z:end.z+Math.sin(heading)*at[0]-Math.cos(heading)*at[2],heading};
}
export function initialWaterRound(){let site=arrive(addReel(newSite({tuning:{requireFillConnection:true}}),'reel'),'point','water-point',SOURCE_POSE);site=arrive(site,'tank','water-bowser',poseOfTarget(lineEnd(site,FILL_SOURCES.tank)!, 'tank'),{level:INITIAL_BOWSER});site=arrive(site,'barrier','water-barrier',poseOfTarget(lineEnd(site,FILL_SOURCES.barrier)!,'barrier'));return site;}
export function fillRun(site:Site,target:Target):Run{
 const {pieces,end}=piecesFrom(lineEnd(site,FILL_SOURCES[target])!,target),sink=lineEnd(site,target+'/fill')!;if(misfit(end,sink))throw new Error('Fill geometry moved away from the actual inlet.');const length=metres(pieces);if(length>REEL.metres)throw new Error('Too much hose.');return {moves:target==='tank'?[]:['right','straight'],pieces,metres:length,miss:{x:0,z:0,distance:0}};
}
export function transformAt(base:Pose,x:number,z:number){return {x:base.x+Math.cos(base.heading)*x+Math.sin(base.heading)*z,z:base.z-Math.sin(base.heading)*x+Math.cos(base.heading)*z};}
export function stepPlaced(site:Site):Pose{return {...transformAt(site.units.tank.pose,1.2,-.4),heading:site.units.tank.pose.heading};}
export const ART_IDS=['water-source-cabinet','welfare-water-bowser','traffic-barrier-water','welfare-water-hose-reel','welfare-water-hose-drop-bowser','welfare-water-hose-2m','welfare-water-hose-bend','welfare-water-hose-rise-hatch','welfare-water-hose-rise-cap','welfare-bowser-step','welfare-water-hose-ground-plain'] as const;
export const ART_URLS=Object.fromEntries(ART_IDS.map(id=>[id,(import.meta.env?.BASE_URL??'/')+'assets/site-service/water-round/'+id+'.glb'])) as Record<(typeof ART_IDS)[number],string>;
