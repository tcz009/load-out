/** Delivery Round, crew side: one crate at a time between a work table and the
 * parked cart. Fictional game staging, not manual-handling guidance.
 * Intended home: src/site-access/. Source base: v3.4.40 / 120a3e0. */
import * as T from 'three';
import {STRIDE,gaitSwing,smooth} from '../barrier/mojo-motion';
import type {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {at,penetration,wrapAngle} from '../plant/forklift-motion';
import {pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';

export type CrateId='signs'|'clamps';
export type Pose={x:number;z:number;heading:number};
export type Place='depot'|'bed'|'crew'|'site';
export type Stock=Record<CrateId,Place>;
export type Solid={name:string;x:number;z:number;hx:number;hz:number;yaw:number;y0:number;y1:number};
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
export const CRATES:readonly CrateId[]=['signs','clamps'];
/** Metres. `bed` is the top of the cart's raised bed ribs, measured on the model:
 * a crate at the first proof's .84655 would sink 12 mm into them. `top` is the
 * table. The rest is the first proof's work area, relative to a work point the cart parks on facing +z. */
export const HANDOFF={bed:.859,top:.84655,high:1.27,crate:{hx:.28,hz:.235,h:.325},onBed:{x:0,z:-1.18},reach:.73,
 table:{x:-2.8,z:-.97,hx:.32,hz:.82},slot:{signs:-1.37,clamps:-.57} as Record<CrateId,number>,
 mark:-2.07,south:-3.15,behind:-1.96,wait:{x:-3.8,z:-2.2,heading:Math.PI/2},park:{x:.35,z:.35,heading:.17,speed:.03}} as const;
const H=HANDOFF,WEST=-Math.PI/2,SOUTH=Math.PI,GRIP=[-.18,.18] as const;
export const parked=(cart:Pose&{speed?:number},work:Pose)=>Math.abs(cart.x-work.x)<=H.park.x&&Math.abs(cart.z-work.z)<=H.park.z&&Math.abs(wrapAngle(cart.heading-work.heading))<=H.park.heading&&Math.abs(cart.speed??0)<H.park.speed;
export function cartSolids(p:Pose):Solid[]{return ([['base',0,-.048,.815,1.548,0,H.bed],['left rail',-.61,-.98,.0375,.575,.84155,1.16155],['right rail',.61,-.98,.0375,.575,.84155,1.16155],['tail rail',0,-1.53,.59,.035,.84155,1.16155],['cab',0,.10,.66,.70,H.bed,2.01155]] as const).map(([name,x,z,hx,hz,y0,y1])=>({name,...at(p,x,z),hx,hz,yaw:p.heading,y0,y1}));}
export const tableSolid=(w:Pose):Solid=>({name:'stock-table',x:w.x+H.table.x,z:w.z+H.table.z,hx:H.table.hx,hz:H.table.hz,yaw:0,y0:0,y1:H.top});
export const slotPose=(w:Pose,id:CrateId):Pose=>({x:w.x+H.table.x,z:w.z+H.slot[id],heading:WEST});
export const bedPose=(cart:Pose):Pose=>({...at(cart,H.onBed.x,H.onBed.z),heading:cart.heading});
export const waitPose=(w:Pose):Pose=>({x:w.x+H.wait.x,z:w.z+H.wait.z,heading:H.wait.heading});
const crateSolid=(id:CrateId,p:Pose,y:number):Solid=>({name:'crate-'+id,x:p.x,z:p.z,hx:H.crate.hx,hz:H.crate.hz,yaw:p.heading,y0:y,y1:y+H.crate.h});
/** Every crate in exactly one place, and never two in hand or on the bed. */
export function validStock(s:unknown):s is Stock{if(!s||typeof s!=='object')return false;const v=s as Stock,k=Object.keys(v);return k.length===CRATES.length&&CRATES.every(id=>['depot','bed','crew','site'].includes(v[id]))&&CRATES.filter(id=>v[id]==='bed'||v[id]==='crew').length<=1;}

export type Task={kind:'load'|'unload';id:CrateId;cart:Pose;work:Pose};
export type Phase='idle'|'approach'|'grip'|'lift'|'carry'|'lower'|'release'|'return'|'blocked';
type Script=Generator<void,void,number>;
export class CrewHandoff{
 phase:Phase='idle';reason='';stock:Stock;holding:CrateId|null=null;
 private settled:Stock;private script:Script|null=null;private solids:Solid[]=[];private me:Pose;private hands:T.Vector3[]=[];private lean=0;
 constructor(private actor:Actor,private crates:Record<CrateId,T.Object3D>,stock:Stock,start:Pose){if(!validStock(stock)||CRATES.some(id=>stock[id]==='crew'))throw Error('Invalid crate stock');this.stock={...stock};this.settled={...stock};this.me={...start};this.stand();}
 /** Safe to save at any moment. A crate in hand is still at the end it left. */
 checkpoint():Stock{return {...this.settled};}
 get busy(){return this.script!==null&&this.phase!=='blocked';}
 /** Which crate, which way, and where the cart really stopped. */
 begin(t:Task&{cart:Pose&{speed?:number}}):boolean{
  const from=t.kind==='load'?'depot':'bed',w=waitPose(t.work);
  if(this.script||!parked(t.cart,t.work)||this.stock[t.id]!==from||t.kind==='load'&&CRATES.some(id=>this.stock[id]==='bed'))return false;
  if(Math.hypot(this.me.x-w.x,this.me.z-w.z)>.02)return false;
  // The crate must already be where the stock says: nothing is snapped into place.
  const o=this.crates[t.id],e=t.kind==='load'?slotPose(t.work,t.id):bedPose(t.cart);if(o.position.distanceTo(new T.Vector3(e.x,t.kind==='load'?H.top:H.bed,e.z))>.005||Math.abs(wrapAngle(o.rotation.y-e.heading))>.01)return false;
  const other=CRATES.find(id=>id!==t.id)!,here=this.stock[other]===(t.kind==='load'?'depot':'site');
  this.solids=[tableSolid(t.work),...cartSolids(t.cart),...here?[crateSolid(other,slotPose(t.work,other),H.top)]:[]];
  this.script=this.run(t);this.script.next();return true;
 }
 /** Advances real time. Returns false once nothing is left to show. */
 tick(dt:number):boolean{if(!this.busy)return false;for(let left=Math.min(dt,.25);left>1e-9&&this.busy;left-=1/60)if(this.script!.next(Math.min(1/60,left)).done){this.script=null;this.phase='idle';}return true;}

 private *run(t:Task):Script{
  const w=t.work,table=slotPose(w,t.id),bed=bedPose(t.cart),south=w.z+H.south,mark=w.x+H.mark;
  const back={...at(t.cart,0,H.south),heading:0},stand=at(t.cart,0,H.behind),wait=waitPose(w);
  this.phase='approach';yield* this.walk(wait.x,south);
  if(t.kind==='load'){
   yield* this.walk(mark,south);yield* this.walk(mark,table.z);yield* this.turn(WEST);
   yield* this.take(t.id,'depot');
   yield* this.walk(mark,south);yield* this.walk(back.x,back.z);yield* this.walk(stand.x,stand.z);yield* this.turn(t.cart.heading);
   yield* this.put(t.id,bed,'bed');
   yield* this.walk(back.x,back.z);
  }else{
   yield* this.walk(back.x,back.z);yield* this.walk(stand.x,stand.z);yield* this.turn(t.cart.heading);
   yield* this.take(t.id,'bed');
   yield* this.walk(back.x,back.z);yield* this.walk(mark,south);yield* this.walk(mark,table.z);yield* this.turn(WEST);
   yield* this.put(t.id,table,'site');
   yield* this.walk(mark,south);
  }
  yield* this.walk(wait.x,south);yield* this.walk(wait.x,wait.z);yield* this.turn(wait.heading);this.stand();
 }
 private stop(reason:string){this.phase='blocked';this.reason=reason;}
 /** Moves only if the person and the crate in hand both stay clear. */
 private try(next:Pose,crate?:{p:Pose;y:number}):boolean{
  const id=this.holding,box=(p:Pose,hx:number,hz:number)=>({x:p.x,z:p.z,hx,hz,yaw:p.heading}),held=id?crate??{p:this.held(next),y:this.crates[id].position.y}:null;
  for(const s of this.solids){if(penetration(box(next,.25,.25),s)>1e-8){this.stop('crew at '+s.name);return false;}
   if(held&&Math.min(held.y+H.crate.h,s.y1)-Math.max(held.y,s.y0)>.003&&penetration(box(held.p,H.crate.hx,H.crate.hz),s)>1e-6){this.stop('crate at '+s.name);return false;}}
  this.me=next;if(held){const o=this.crates[id!];o.position.set(held.p.x,held.y,held.p.z);o.rotation.y=held.p.heading;}return true;
 }
 private held(p:Pose):Pose{return {...at(p,0,H.reach),heading:p.heading};}
 private grips(o:T.Object3D){o.updateWorldMatrix(true,false);const r=this.actor.root;r.updateWorldMatrix(true,false);return GRIP.map(x=>r.worldToLocal(o.localToWorld(new T.Vector3(x,.17,-H.crate.hz))));}
 private rest(swing=0){return ([-1,1] as const).map(s=>new T.Vector3(s*.235,.87,.03-s*swing*.15));}
 private show(phase:number,walking:boolean,stride=0,swing=0){
  const r=this.actor.root;r.position.set(this.me.x,0,this.me.z);r.rotation.y=this.me.heading;r.updateMatrixWorld(true);
  if(this.holding)this.hands=this.grips(this.crates[this.holding]);else if(walking||!this.hands.length)this.hands=this.rest(swing);
  // The small knee bend cancels the walk's bounce, so a carried crate stays level.
  this.actor.pose(phase,walking,walking?Math.abs(Math.sin(phase))*.025/.22:0,1,.76,{hands:this.hands,lean:this.lean,gait:{x:0,z:stride}});r.updateMatrixWorld(true);
 }
 private stand(){this.hands=this.holding?this.hands:this.rest();this.show(0,false);}
 private *over(seconds:number,step:(u:number)=>boolean|void):Script{let e=0;while(e<seconds){e+=yield;if(step(Math.min(1,e/seconds))===false){while(true)yield;}}}
 /** Turns on the spot, stepping round with one boot down at all times. */
 private *turn(heading:number):Script{
  const a={...this.me},d=wrapAngle(heading-a.heading);if(Math.abs(d)<1e-6)return;const n=Math.max(1,Math.round(Math.abs(d)/.55));
  yield* this.over(Math.abs(d)/(this.holding?2.1:3),u=>{if(!this.try({...a,heading:a.heading+d*smooth(u)}))return false;this.show(Math.PI*(.5+n*smooth(u)),true);});
  this.me.heading=wrapAngle(heading);this.show(0,false);
 }
 /** Faces the way it is going first, then walks there forwards in whole steps. */
 private *walk(x:number,z:number):Script{
  const a={...this.me},len=Math.hypot(x-a.x,z-a.z);if(len<1e-6)return;const heading=Math.atan2(x-a.x,z-a.z);
  const nav:PedestrianSolid[]=this.solids.filter(s=>s.y0<.1).map(s=>({id:s.name,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,yaw:s.yaw}));
  if(!pedestrianSegmentClear(a,{x,z},nav)){this.stop('no clear walk to '+x.toFixed(2)+', '+z.toFixed(2));while(true)yield;}
  yield* this.turn(heading);const b={...this.me},n=Math.max(1,Math.round(len/(2*STRIDE))),stride=len/(2*n),carry=this.holding?1.05:1.45;
  yield* this.over(.12,u=>this.show(Math.PI*(.5+.5*u),true));
  // A short leg still takes a whole step's time, with a swing to match its stride.
  yield* this.over(Math.max(len/carry,n*.3),u=>{if(!this.try({x:b.x+(x-b.x)*u,z:b.z+(z-b.z)*u,heading:b.heading}))return false;const phase=Math.PI*(1+n*u);this.show(phase,true,stride,gaitSwing(phase)*Math.min(1,stride/STRIDE));});
  yield* this.over(.12,u=>this.show(Math.PI*(1+n+.5*u),true));this.show(0,false);
 }
 private *take(id:CrateId,from:Place):Script{
  if(this.stock[id]!==from){this.stop('crate '+id+' is not at '+from);while(true)yield;}
  const c=this.crates[id],rest=this.rest(),y=c.position.y,own={x:c.position.x,z:c.position.z,heading:c.rotation.y};this.phase='grip';
  yield* this.over(.45,u=>{const k=smooth(u),g=this.grips(c);this.lean=.13*k;this.hands=rest.map((v,i)=>v.clone().lerp(g[i]!,k));this.show(0,false);});
  this.holding=id;this.stock[id]='crew';this.phase='lift';
  yield* this.over(.8,u=>{if(!this.try({...this.me},{p:own,y:y+(H.high-y)*smooth(u)}))return false;this.show(0,false);});
  yield* this.shift(own,this.held(this.me));this.phase='carry';
 }
 private *put(id:CrateId,goal:Pose,to:Place):Script{
  const c=this.crates[id];yield* this.shift(this.held(this.me),goal);this.phase='lower';
  yield* this.over(.8,u=>{if(!this.try({...this.me},{p:goal,y:H.high+((to==='bed'?H.bed:H.top)-H.high)*smooth(u)}))return false;this.show(0,false);});
  this.phase='release';this.holding=null;this.stock[id]=to;this.settled={...this.stock};const from=this.grips(c),rest=this.rest();
  yield* this.over(.4,u=>{const k=smooth(u);this.lean=.13*(1-k);this.hands=from.map((v,i)=>v.clone().lerp(rest[i]!,k));this.show(0,false);});this.phase='return';
 }
 private *shift(a:Pose,b:Pose):Script{const d=wrapAngle(b.heading-a.heading);yield* this.over(.3,u=>{const k=smooth(u);if(!this.try({...this.me},{p:{x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,heading:a.heading+d*k},y:H.high}))return false;this.show(0,false);});}
}
