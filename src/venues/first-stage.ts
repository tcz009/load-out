import * as T from 'three';
import type {DesignDef} from '../truss/studio';
import {newLogistics} from './creative-logistics';
import {fitShot,type Shot} from '../render/fit-shot';
import {FRONT,onSite} from './rig-slots';
import {listBlueprints,newDraft,placementIssue,readProject,snapToSlot,type CreativeDraft,type CreativeItem} from './creative-plan';
/** The practice stage for a player's first bar: everything is in but the lights. One project with one name for ever, so
 * that coming back with another bar never pushes the player's own events off the list. */
export const FIRST_STAGE='event-my-first-stage';
const SEED=42;
/** GUESS: no drums or amplifiers yet, because a pool may be drawn where they would stand. */
const KIT:readonly CreativeItem[]=[
 {key:1,assetId:'set-headline',x:0,z:-16,angle:0,height:0},{key:2,assetId:'set-pa-screens',x:0,z:-16,angle:0,height:0},
 {key:3,assetId:'set-pit',x:0,z:-3.4,angle:0,height:0},{key:4,assetId:'set-power',x:-18,z:-19,angle:0,height:0}];
export const emptyStage=():CreativeDraft=>({...newDraft('park',SEED,true),projectId:FIRST_STAGE,name:'My first stage',instantMode:true,items:KIT.map(i=>({...i}))});
/** Swaps the bar and nothing else: what the player has moved or added there stays. A show still running is over. */
export function firstStage(design:DesignDef,kept:CreativeDraft|null=readProject(FIRST_STAGE)):CreativeDraft{
 const set=listBlueprints([design])[0],add=(d:CreativeDraft)=>{const items=d.items.filter(i=>!i.slot),bar=set&&snapToSlot(items,{key:Math.max(0,...items.map(i=>i.key))+1,assetId:set.id,x:0,z:0,angle:0,height:0});return bar?.slot&&!placementIssue({...d,items},bar,Infinity)?{...d,items:[...items,bar]}:null;};
 const base=kept&&{...kept,running:false,show:undefined,logistics:newLogistics()};return base&&add(base)||add(emptyStage())||emptyStage();
}
/** The whole front of a stage, from the deck to over its bar: what the player sees first when their lights come on. */
export function lightsPoints(stage:{x:number;z:number;angle:number;height:number}){
 return [-8.6,8.6].flatMap(x=>[1.2,FRONT.under+1.9].map(y=>{const p=onSite({x,z:FRONT.z+.4},stage);return new T.Vector3(p.x,stage.height+y,p.z);}));
}
export function lightsShot(stage:{x:number;z:number;angle:number;height:number},aspect:number,fov:number):Shot{
 const a=stage.angle*Math.PI/180;return fitShot(lightsPoints(stage),new T.Vector3(-Math.sin(a),-.05,-Math.cos(a)),fov,aspect,{x:[-.96,.96],y:[-.72,.84]});
}
