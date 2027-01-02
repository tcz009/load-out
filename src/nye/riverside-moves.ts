import * as T from 'three';
import {CrewVerbs,V,lerp,spin,tween,type Actor,type Script} from '../site-service/crew-verbs';
import {DECK,RAMP,VANS,type Point,type Van} from './riverside-plan';
import type {Handle} from './riverside-art';
/** Walking, rolling and carrying on the riverside, on top of the crew verbs the
 * yard jobs share. Kit is held by its handle the whole way, van ramp included. */
export const deckOf=(v:Van)=>DECK*v.scale;
/** Ground, van ramp or van deck under a point, or a cable ramp lying at `bumps`. */
export function groundAt(x:number,z:number,bumps:readonly Point[]=[]):number{
 for(const [bx,bz] of bumps){const d=Math.abs(x-bx);if(d<.47&&Math.abs(z-bz)<.8)return .116*Math.min(1,(.47-d)/.17);}
 for(const v of VANS){if(Math.abs(z-v.z)>.9)continue;const d=(x-v.x)*v.out;if(d>=RAMP||d<-4)continue;return d<=0?deckOf(v):deckOf(v)*(1-d/RAMP);}
 return 0;
}
/** What a job's own ground is like underfoot, and the way round what stands on it. */
export type Site=Readonly<{ground:(x:number,z:number,bumps:readonly Point[])=>number;around:(corners:readonly Point[])=>Point[];/** Radians a second, turning on the spot. */turning?:number}>;
/** What each van covers with its ramp out, with room for shoulders. */
const BODY=6.1,ROUND=.42;
export const VAN_BLOCKS:readonly Block[]=VANS.map(v=>{const a=v.x-v.out*BODY,b=v.x+v.out*(RAMP+.1);return {x0:Math.min(a,b)-ROUND,x1:Math.max(a,b)+ROUND,z0:v.z-1.36-ROUND,z1:v.z+1.36+ROUND};});
export type Block=Readonly<{x0:number;x1:number;z0:number;z1:number}>;
const inside=(p:Point,b:Block)=>p[0]>b.x0&&p[0]<b.x1&&p[1]>b.z0&&p[1]<b.z1;
function crosses(p:Point,q:Point,b:Block):boolean{let lo=0,hi=1;for(const [s,d,a,c] of [[p[0],q[0]-p[0],b.x0,b.x1],[p[1],q[1]-p[1],b.z0,b.z1]]){if(Math.abs(d)<1e-6){if(s<=a||s>=c)return false;continue;}const u=(a-s)/d,w=(c-s)/d;lo=Math.max(lo,Math.min(u,w));hi=Math.min(hi,Math.max(u,w));}return hi-lo>1e-3;}
/** The same corners, going round any van that stands in the way. A leg that
 * starts or ends at a van, on its ramp or beside it, is left as it was drawn. */
export const aroundVans=(corners:readonly Point[])=>aroundBlocks(corners,VAN_BLOCKS);
export function aroundBlocks(corners:readonly Point[],blocks:readonly Block[]):Point[]{
 const out:Point[]=[corners[0]];
 for(const q of corners.slice(1)){
  const p=out.at(-1)!,b=blocks.find(b=>!inside(p,b)&&!inside(q,b)&&crosses(p,q,b));
  if(b){const e=.02,c:Point[]=[[b.x0-e,b.z0-e],[b.x1+e,b.z0-e],[b.x1+e,b.z1+e],[b.x0-e,b.z1+e]],routes=[...c.map(k=>[k]),...c.flatMap((k,i)=>[[k,c[(i+1)%4]],[k,c[(i+3)%4]]])].filter(r=>[p,...r].every((k,i)=>!crosses(k,r[i]??q,b))),far=(r:Point[])=>[p,...r].reduce((n,k,i)=>n+Math.hypot((r[i]??q)[0]-k[0],(r[i]??q)[1]-k[1]),0);
   if(routes.length)out.push(...routes.sort((a,z)=>far(a)-far(z))[0]);}
  out.push(q);
 }
 return out;
}
/** A walked line with its corners rounded, measured by distance. */
export class Track{
 private readonly pts:Point[]=[];private readonly at0:number[]=[0];readonly length:number;
 constructor(corners:readonly Point[],round=.85){
  const c=corners.filter((p,i)=>!i||Math.hypot(p[0]-corners[i-1][0],p[1]-corners[i-1][1])>.02),mix=(a:Point,b:Point,u:number):Point=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u)];
  c.forEach((p,i)=>{const a=c[i-1],b=c[i+1];if(!a||!b){this.pts.push(p);return;}
   const la=Math.hypot(p[0]-a[0],p[1]-a[1]),lb=Math.hypot(b[0]-p[0],b[1]-p[1]),r=Math.min(round,la*.48,lb*.48),s=mix(p,a,r/la),e=mix(p,b,r/lb);
   for(let k=0;k<=8;k++){const u=k/8;this.pts.push(mix(mix(s,p,u),mix(p,e,u),u));}});
  for(let i=1;i<this.pts.length;i++)this.at0.push(this.at0[i-1]+Math.hypot(this.pts[i][0]-this.pts[i-1][0],this.pts[i][1]-this.pts[i-1][1]));
  this.length=this.at0.at(-1)!;
 }
 at(d:number):{x:number;z:number;yaw:number}{
  let i=1;while(i<this.pts.length-1&&this.at0[i]<d)i++;if(this.pts.length<2)return {x:this.pts[0][0],z:this.pts[0][1],yaw:0};
  const a=this.pts[i-1],b=this.pts[i],l=this.at0[i]-this.at0[i-1]||1,u=T.MathUtils.clamp((d-this.at0[i-1])/l,0,1);
  return {x:lerp(a[0],b[0],u),z:lerp(a[1],b[1],u),yaw:Math.atan2(b[0]-a[0],b[1]-a[1])};
 }
 points():readonly Point[]{return this.pts;}
}
const REACH=.4,PI=Math.PI;
const front=(yaw:number)=>V(Math.sin(yaw),0,Math.cos(yaw));
export class RiversideMoves{
 /** Cable ramps lying across the crew's way. */
 bumps:readonly Point[]=[];
 protected ground(x:number,z:number){return this.site.ground(x,z,this.bumps);}
 /** Everybody else on site, so nobody walks through anybody. */
 constructor(readonly verbs:CrewVerbs,protected readonly crew:readonly Actor[],protected readonly loaded:ReadonlySet<Actor>,protected readonly site:Site={ground:groundAt,around:aroundVans}){}
 /** Give way to loaded kit ahead, to a mate going the same way in front, and to
  * the one with the lower number when two set off side by side. */
 private inTheWay(a:Actor,yaw:number){
  const p=a.root.position,f=front(yaw),me=this.crew.indexOf(a);
  return this.crew.some((o,i)=>{if(o===a)return false;const x=o.root.position.x-p.x,z=o.root.position.z-p.z,l=Math.hypot(x,z),kit=this.loaded.has(o);if(l>(kit?1.25:.8))return false;
   const ahead=l>.02?(x*f.x+z*f.z)/l:0;if(ahead>.35)return kit||Math.cos(o.root.rotation.y-yaw)>-.2;return ahead>-.45&&i<me;});
 }
 *walk(a:Actor,corners:readonly Point[],face:number|null=null,speed=2.35,each?:(d:number,track:Track)=>void):Script{
  const p=a.root.position,track=new Track(this.site.around([[p.x,p.z],...corners]));let d=0,held=0;
  while(d<track.length){const dt=yield,q=track.at(d);if(!this.loaded.has(a)&&held<3&&this.inTheWay(a,q.yaw)){held+=dt;this.verbs.step(a);continue;}
   d=Math.min(track.length,d+dt*speed*Math.min(1,.35+(track.length-d)*1.6));const n=track.at(d);p.set(n.x,this.ground(n.x,n.z),n.z);a.root.rotation.y=spin(a.root.rotation.y,n.yaw,Math.min(1,dt*10));each?.(d,track);if(!each)this.verbs.step(a);}
  if(face!==null)yield* this.turn(a,face);
 }
 *turn(a:Actor,to:number,pose=()=>this.verbs.step(a)):Script{const from=a.root.rotation.y,by=Math.abs(Math.atan2(Math.sin(to-from),Math.cos(to-from)));if(by<.05){a.root.rotation.y=to;return;}yield* tween(by/(this.site.turning??5),u=>{a.root.rotation.y=spin(from,to,u);pose();});}
 /** Where this person stands to hold a piece by its handle. */
 behind(kit:T.Object3D,h:Handle):Point{const f=front(kit.rotation.y);return [kit.position.x-f.x*(h.back+REACH),kit.position.z-f.z*(h.back+REACH)];}
 protected set(a:Actor,kit:T.Object3D,h:Handle,x:number,z:number,yaw:number){
  const f=front(yaw),y=this.ground(x,z),ahead=this.ground(x+f.x*.3,z+f.z*.3),back=this.ground(x-f.x*.3,z-f.z*.3);
  kit.rotation.order='YXZ';kit.position.set(x,(ahead+back)/2||y,z);kit.rotation.set(Math.atan2(back-ahead,.6),yaw,0);
  const [ax,az]=this.behind(kit,h);a.root.position.set(ax,this.ground(ax,az),az);a.root.rotation.y=yaw;this.grip(a,kit,h,1);
 }
 protected grip(a:Actor,kit:T.Object3D,h:Handle,reach:number){kit.updateMatrixWorld(true);const k=kit.scale.x;this.verbs.step(a,0,reach,h.height,this.verbs.wrists(a,[kit.localToWorld(V(-h.half/k,h.height/k,-h.back/k)),kit.localToWorld(V(h.half/k,h.height/k,-h.back/k))]));}
 *takeHold(a:Actor,kit:T.Object3D,h:Handle):Script{yield* tween(.22,u=>this.grip(a,kit,h,u));}
 *letGo(a:Actor,kit:T.Object3D,h:Handle):Script{yield* tween(.18,u=>this.grip(a,kit,h,1-u));}
 /** Roll along a line, pushing it ahead or drawing it backwards by the same handle. */
 *roll(a:Actor,kit:T.Object3D,h:Handle,corners:readonly Point[],speed:number,backwards=false,stop=true,hold=()=>false):Script{
  const track=new Track([[kit.position.x,kit.position.z],...corners]);let d=0,yaw=kit.rotation.y;const extra=backwards?PI:0;
  while(d<track.length){const dt=yield;if(hold()){this.set(a,kit,h,kit.position.x,kit.position.z,yaw);continue;}d=Math.min(track.length,d+dt*speed*(stop?Math.min(1,.4+(track.length-d)*1.5):1)*Math.min(1,.45+d*1.6));const q=track.at(d);yaw=spin(yaw,q.yaw+extra,Math.min(1,dt*7));this.set(a,kit,h,q.x,q.z,yaw);}
  const end=track.at(track.length).yaw+extra;yield* this.swing(a,kit,h,end);
 }
 /** Stand waiting with it in hand. */
 still(a:Actor,kit:T.Object3D,h:Handle){this.set(a,kit,h,kit.position.x,kit.position.z,kit.rotation.y);}
 /** Turn a piece on the spot; whoever has the handle walks round with it. */
 *swing(a:Actor,kit:T.Object3D,h:Handle,to:number):Script{const {x,z}=kit.position,from=kit.rotation.y,by=Math.abs(Math.atan2(Math.sin(to-from),Math.cos(to-from)));if(by>.02)yield* tween(Math.max(.12,by/3.1),u=>this.set(a,kit,h,x,z,spin(from,to,u)));else this.set(a,kit,h,x,z,to);}
 /** Bend, take a loose piece in both arms, and stand up with it. */
 *pickUp(a:Actor,kit:T.Object3D,height:number,turn=0):Script{
  const from=kit.position.clone(),yaw=kit.rotation.y;yield* tween(.38,u=>this.bend(a,kit,u,1));
  yield* tween(.42,u=>{const to=this.inArms(a,height);kit.position.lerpVectors(from,to,u);kit.rotation.set(0,spin(yaw,a.root.rotation.y+turn,u),0);this.bend(a,kit,1-u,1);});
 }
 *setDown(a:Actor,kit:T.Object3D,to:T.Vector3,yaw:number):Script{
  const from=kit.position.clone(),was=kit.rotation.y;yield* tween(.45,u=>{kit.position.lerpVectors(from,to,u);kit.rotation.y=spin(was,yaw,u);this.bend(a,kit,u,1);});yield* tween(.32,u=>this.bend(a,kit,1-u,1-u));
 }
 inArms(a:Actor,height:number){const f=front(a.root.rotation.y);return a.root.position.clone().add(V(f.x*.36,height,f.z*.36));}
 private bend(a:Actor,kit:T.Object3D,down:number,reach:number){const y=a.root.rotation.y,s=V(Math.cos(y)*.17,.04,-Math.sin(y)*.17),p=kit.position;this.verbs.step(a,.95*down,reach,.8,this.verbs.wrists(a,[p.clone().sub(s.clone().setY(-.04)),p.clone().add(s)]));}
 carryStep(a:Actor,kit:T.Object3D,height:number,turn=0){kit.position.copy(this.inArms(a,height));kit.rotation.set(0,a.root.rotation.y+turn,0);this.bend(a,kit,0,1);}
}
/** One at a time up a van's ramp, in the order the kit was called, and in that
 * same order along the lane, each keeping its distance from the one in front. */
export class Turnstile{private next=0;private serving=0;private readonly line:(T.Object3D|null)[]=[];
 /** Kit is on the move for this ticket; null once it is out of everybody's way. */
 set(t:number,kit:T.Object3D|null){this.line[t]=kit;}
 crowded(t:number,at:T.Vector3,gap=1.9,past:(o:T.Object3D)=>boolean=()=>false){for(let k=0;k<t;k++){const o=this.line[k];if(o===undefined)return true;if(o&&Math.hypot(o.position.x-at.x,o.position.z-at.z)<gap&&!past(o))return true;}return false;}
 /** Everybody ahead has already gone past this place on the way to the van. */
 mayJoin(t:number,x:number,van:number){for(let k=0;k<t;k++){const o=this.line[k];if(o===undefined||o&&Math.abs(o.position.x-van)+1.9>Math.abs(x-van))return false;}return true;}
 ticket(){return this.next++;}/** Nobody waiting and nobody through. */clear(){this.next=this.serving=0;this.line.length=0;}/** How many are still in front in the line for the van. */ahead(t:number){return t-this.serving;}open(t:number){return this.serving===t;}done(){this.serving++;}*wait(t:number,idle:()=>void):Script{while(!this.open(t)){yield;idle();}}}
