import * as T from 'three';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {CrewWalk,wrists} from '../barrier/section-carry';
import {StageWalk} from '../changeover/stage-walk';
import type {AudioEngine} from '../game/audio';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {SITE_WALK} from '../render/pedestrian-actors';
/** The two on the ground in the first version of Flooring Crew. They take a sheet off the stack between them, walk it to its
 * place at a carrying pace, put it down, and walk back for the next. */
export const FIRST_WHO=['lee','maya'] as const satisfies readonly CrewSkinId[];
export type FirstModels=readonly (CrewTemplate|null)[];
export const loadFirstModels=():Promise<FirstModels>=>Promise.all(FIRST_WHO.map(loadCrewSkin));
type Pt={x:number;z:number};type Size={pos:{x:number;y:number;z:number};width:number;depth:number};
export type Spot=Pt&{face:Pt};
/** One of the two: where they stand, which way they look, and their two hands. */
export type Hold=Pt&{yaw:number;hands:[T.Vector3,T.Vector3]};
export type Carry={x:number;y:number;z:number;people:[Hold,Hold]};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);},mix=(a:number,b:number,u:number)=>a+(b-a)*u;
/** The stack: its middle, and the side of the pallet they work from. */
const STACK={x:-3.3,z:2.35,side:-2.2} as const;
/** Metres a second with a sheet between two, seconds to take hold and to put it down, and how high it is carried. */
export const LADEN=1.45,TAKE=.6,DOWN=.7,HIGH=.78;
/** From the edge of the sheet to the middle of whoever holds it. */
const OFF=.34;
/** Clear of the stack, square off it, before they turn for the walkway. */
const clear=(s:Size):Pt=>({x:STACK.side+s.width/2+.12,z:STACK.z});
/** Waiting beside the stack for the next sheet; clear of the crane when it is the crane's job. */
export function restSpots(next:Size|null):Spot[]{
 if(!next)return [2,3.1].map(z=>({x:-4.86,z,face:{x:0,z}}));
 const x=Math.max(STACK.side+.32,STACK.x+next.width/2+OFF);return [-.45,.45].map(d=>({x,z:STACK.z+d,face:{x:STACK.x,z:STACK.z+d}}));
}
const legs=(from:Pt,s:Size)=>{const c=clear(s);return {c,a:Math.hypot(c.x-from.x,c.z-from.z),b:Math.hypot(s.pos.x-c.x,s.pos.z-c.z)};};
export const carrySeconds=(from:Pt,s:Size)=>{const l=legs(from,s);return TAKE+(l.a+l.b)/LADEN+DOWN;};
/** The sheet and the two people `t` seconds after they bent down to it. */
export function carryAt(from:{x:number;y:number;z:number},s:Size,t:number):Carry{
 const l=legs(from,s),far=l.a+l.b,gone=clamp((t-TAKE)*LADEN,0,far),off=gone<l.a?gone/l.a:1,on=gone<l.a?0:(gone-l.a)/l.b,round=ease(off),lower=ease((t-TAKE-far/LADEN)/DOWN);
 const x=gone<l.a?mix(from.x,l.c.x,off):mix(l.c.x,s.pos.x,on),z=gone<l.a?mix(from.z,l.c.z,off):mix(l.c.z,s.pos.z,on),y=mix(mix(from.y,HIGH,round),s.pos.y,lower);
 // They pull it off by its near edge, then come round to a side each.
 const [home]=restSpots(s),start=home.x-from.x,way=Math.atan2(s.pos.x-l.c.x,s.pos.z-l.c.z);
 const people=[-1,1].map((k):Hold=>{
  const px=x+mix(start,0,round),pz=z+k*mix(.45,s.depth/2+OFF,round),square=k>0?Math.PI:0,turn=Math.atan2(Math.sin(way-square),Math.cos(way-square));
  // Half turned the way they are going, as anybody is with one end of a sheet.
  const yaw=mix(k>0?Math.PI*1.5:-Math.PI/2,square,round)+clamp(turn,-.55,.55)*ease(gone-l.a)*(1-ease(gone-far+1));
  const hand=(q:number)=>V(x+mix(s.width/2-.03,q*.27,round),y+.03,z+mix(k*(.45+q*.22),k*(s.depth/2-.03),round));return {x:px,z:pz,yaw,hands:[hand(-1),hand(1)]};}) as [Hold,Hold];
 return {x,y,z,people};
}
export class FirstCrew{
 private crew:ReturnType<typeof makeMojoCrew>;private faces:CrewCast;private gait=new CrewWalk();private walks:StageWalk[];private held:Carry|null=null;private soft:{g:number;l:number;n:number;y:number}[];
 constructor(scene:T.Object3D,audio:AudioEngine,models:FirstModels,spots:readonly Spot[]){
  this.crew=makeMojoCrew('crew',spots.length as 1|2);this.faces=new CrewCast(audio);this.crew.actors.forEach((a,i)=>{scene.add(a.root);this.faces.add(FIRST_WHO[i],a,models[i]??null,19+i*24);});
  this.walks=spots.map(p=>{const w=new StageWalk(p,SITE_WALK,3);w.heading=Math.atan2(p.face.x-p.x,p.face.z-p.z);return w;});this.soft=spots.map(()=>({g:0,l:0,n:0,y:0}));this.step(0);
 }
 /** Both back beside the stack and facing it. */
 get ready(){return !!this.held||this.walks.every(w=>!w.busy&&w.facing);}
 carry(c:Carry|null){if(!c&&this.held)this.walks.forEach((w,i)=>{const p=this.held!.people[i];w.stop();w.x=p.x;w.z=p.z;w.heading=p.yaw;});this.held=c;}
 rest(spots:readonly Spot[]){this.walks.forEach((w,i)=>w.goTo(spots[i],spots[i].face,[]));}
 /** `ground`: how high the floor is there. */
 step(dt:number,ground:(x:number,z:number)=>number=()=>0){
  this.gait.dt=dt;this.crew.actors.forEach((a,i)=>{const w=this.walks[i],h=this.held?.people[i],s=this.soft[i],k=(n:number)=>dt>0?Math.min(1,dt*n):1;if(!h)w.step(dt,{x:0,z:0},[]);const x=h?.x??w.x,z=h?.z??w.z;
   s.y+=(ground(x,z)-s.y)*k(12);a.root.position.set(x,s.y,z);a.root.rotation.y=h?.yaw??w.heading;const low=h?1-clamp((h.hands[0].y-.05)/.72,0,1):0;s.g+=((h?1:0)-s.g)*k(8);s.l+=(low*2-s.l)*k(8);s.n+=((h?.05+.23*low:0)-s.n)*k(6);a.root.updateMatrixWorld();
   if(h)this.gait.pose(a,s.l,s.g,1,wrists(a,h.hands),s.n);else this.gait.pose(a,s.l,0,1,undefined,s.n);});
  this.faces.update(dt);
 }
 dispose(){this.faces.dispose();this.crew.dispose();}
}
