import type * as T from 'three';
import type {DayLook,Foot,LookArt,Mark,Moving} from '../render/day-look/day-look';
import type {Flag} from '../render/day-look/air';
import {lookSteps,lookTime,type LookStep} from '../render/day-look/look-switch';
import type {CableCast} from './cable-cast';
import {PATH,SITE,TRUNK} from './cable-plan';
import type {CableProps} from './cable-props';
import type {CableVenue} from './cable-venue';
/** The light trial on Cable Crew: which things stand where, and where the marks go. */
export type CableLookArt={make:typeof DayLook;art:LookArt;steps:LookStep[]};
/** Nothing is fetched unless it is asked for, and if any of it will not come the job looks as it always has. */
export async function loadCableLook():Promise<CableLookArt|null>{const steps=lookSteps(location.search);if(!steps.length)return null;try{const m=await import('../render/day-look/day-look');return {make:m.DayLook,art:await m.loadLookArt(),steps};}catch{return null;}}
const PZ=(PATH.z0+PATH.z1)/2;
/** Used sparingly: a wheel track from the lorry, boots where people stand, a mucky patch by the generator. */
const GROUND:Mark[]=[
 ...Array.from({length:5},(_,i):Mark=>({mark:'tyre',at:[3.9+i*.12,.012,27.9+i*.98],size:[.42,1],turn:.12})),...Array.from({length:5},(_,i):Mark=>({mark:'tyre',at:[5.5+i*.12,.012,27.7+i*.98],size:[.42,1],turn:.12})),
 {mark:'skids',at:[3.1,.014,PZ+.7],size:[1.5,1.5],turn:.5},{mark:'skid',at:[-7.4,.014,PZ-.5],size:[1.3,1.3],turn:-.35},
 ...([[-.25,3.3,.2,0],[.02,3.75,.15,1],[-3.05,29.9,2.9,0],[-3.3,29.5,3.05,1],[-.6,25.2,1.3,0],[-.15,25.35,1.45,1]] as const).map(([x,z,turn,k]):Mark=>({mark:k?'boot-right':'boot-left',at:[x,.012,z],size:[.3,.3],turn})),
 {mark:'mud',at:[-1.1,.012,28.3],size:[.8,.8],turn:1},{mark:'mud',at:[4.7,.012,31.7],size:[.7,.7]},{mark:'dry-mud',at:[1.9,.014,PZ+1.7],size:[.34,.34],turn:2},{mark:'dry-mud',at:[-5.2,.014,PZ-1.4],size:[.3,.3],turn:.6},
];
const s=TRUNK.hx+.0014,CASE:Mark[]=[{mark:'scuff',at:[-s,.33,.42],size:[.2,.2],face:'left'},{mark:'scratch',at:[-s,.56,-.41],size:[.17,.17],face:'left',turn:.4},{mark:'tape',at:[-s,.26,.02],size:[.17,.17],face:'left',turn:.06},{mark:'scuff',at:[s,.35,-.4],size:[.22,.22],face:'right',turn:1},{mark:'scratch',at:[s,.55,.4],size:[.18,.18],face:'right'},{mark:'dry-mud',at:[s,.27,.4],size:[.14,.14],face:'right'}];
/** The big top all over, and the roofs of the two bars. */
const TENTS=[{x:-24,z:8,r:13,above:0},{x:18.5,z:11,r:5.5,above:1.95},{x:-18,z:30,r:5.5,above:1.95}];
/** Either side of the way in, and on the two front corners of the stage. */
const FLAGS=[{at:[9.75,3.3,PATH.z0-.5],colour:0xf08a24},{at:[9.75,3.3,PATH.z1+.5],colour:0xf08a24},{at:[-7.75,7.75,37.2],colour:0xffce49,size:1.5},{at:[7.05,7.75,37.2],colour:0xffce49,size:1.5}] satisfies Flag[];
export function cableLook(b:CableLookArt,scene:T.Scene,renderer:T.WebGLRenderer,venue:CableVenue,props:CableProps,calm:boolean){
 const still:Foot[]=SITE.filter(p=>p.art!=='gate').map(p=>({x:p.x,z:p.z,hx:p.hx,hz:p.art==='ped'||p.art==='front'?p.hz*.5:p.hz,yaw:p.yaw}));still.push({x:-.8,z:40.4,hx:7.7,hz:4,yaw:0});
 return new b.make({scene,renderer,light:{when:lookTime(location.search),where:'outdoors',sun:venue.sun,fill:venue.hemi,sky:venue.sky},grounds:[{mesh:venue.grass,kind:'field'},{mesh:venue.path,kind:'tarmac',edge:(venue.path.geometry as T.PlaneGeometry).parameters.height}],kit:[venue.root],cases:[props.caseRoot],clean:[props.root],still,moving:10,leaves:[venue.leaves],tents:TENTS,flags:FLAGS,calm,ground:GROUND,on:[{to:props.caseRoot,marks:CASE}]},b.art,b.steps);
}
const list:Moving[]=[];
export function lookThings(props:CableProps,cast:CableCast,/** the forklift, while it is about */fork?:T.Object3D|null):readonly Moving[]{
 list.length=0;const c=props.caseRoot;list.push({x:c.position.x,z:c.position.z,y:0,hx:TRUNK.hx,hz:TRUNK.hz,yaw:c.rotation.y,show:true});
 for(const r of props.rampRoots)list.push({x:r.position.x,z:r.position.z,y:r.position.y,hx:.51,hz:.3,yaw:r.rotation.y,show:true});
 for(const a of [cast.player,cast.mate,...cast.gateman.actors])list.push({x:a.root.position.x,z:a.root.position.z,y:a.root.position.y,hx:.24,hz:.2,yaw:a.root.rotation.y,show:a.root.visible});
 if(fork)list.push({x:fork.position.x,z:fork.position.z,y:fork.position.y,hx:.62,hz:1.15,yaw:fork.rotation.y,show:fork.visible});return list;
}
