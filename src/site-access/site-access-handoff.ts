/** Delivery Round, crew side: one crate at a time between a work table and the
 * parked cart. Fictional game staging, not manual-handling guidance.
 * Intended home: src/site-access/. Source base: v3.4.40 / 120a3e0. */
import * as T from 'three';
import {at,penetration,wrapAngle} from '../plant/forklift-motion';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import type {Grip,Hold,YardHand} from '../site-service/small-crew';
import {TAIL,setTail} from './cart-tail';

export type CrateId='signs'|'clamps';
export type Pose={x:number;z:number;heading:number};
export type Place='depot'|'bed'|'crew'|'site';
export type Stock=Record<CrateId,Place>;
export type Solid={name:string;x:number;z:number;hx:number;hz:number;yaw:number;y0:number;y1:number};
export const CRATES:readonly CrateId[]=['signs','clamps'];
/** Metres. `bed` is the top of the cart's raised bed ribs, measured on the model: a crate at .84655 would sink 12 mm into
 * them. `top` is the table. The rest is relative to a work point the cart parks on facing +z: `mark` is where they stand at
 * the table, `behind` at the bed, `tail` where they stand to let the tail board down or put it up. `carry` is how far in
 * front of them the middle of the crate rides, and how high its underside. */
export const HANDOFF={bed:.859,top:.84655,crate:{hx:.33,hz:.235,h:.325},onBed:{x:0,z:-1.25},carry:{z:.47,y:.89},
 table:{x:-2.8,z:-.97,hx:.32,hz:.82},near:.08,slot:{signs:-1.37,clamps:-.57} as Record<CrateId,number>,
 mark:-2.19,behind:-1.9,tail:-2.15,wait:{x:-3.8,z:-2.2,heading:Math.PI/2},park:{x:.35,z:.35,heading:.17,speed:.03}} as const;
/** The handles on the two ends of a crate, in its own frame. */
export const HANDLE={x:.305,y:.19,z:-.1} as const;
const H=HANDOFF,WEST=-Math.PI/2;
export const parked=(cart:Pose&{speed?:number},work:Pose)=>Math.abs(cart.x-work.x)<=H.park.x&&Math.abs(cart.z-work.z)<=H.park.z&&Math.abs(wrapAngle(cart.heading-work.heading))<=H.park.heading&&Math.abs(cart.speed??0)<H.park.speed;
export function cartSolids(p:Pose):Solid[]{return ([['base',0,-.048,.815,1.548,0,H.bed],['left rail',-.61,-.98,.0375,.575,.84155,1.16155],['right rail',.61,-.98,.0375,.575,.84155,1.16155],['tail rail',0,-1.53,.59,.035,.84155,1.16155],['cab',0,.10,.66,.70,H.bed,2.01155]] as const).map(([name,x,z,hx,hz,y0,y1])=>({name,...at(p,x,z),hx,hz,yaw:p.heading,y0,y1}));}
export const tableSolid=(w:Pose):Solid=>({name:'stock-table',x:w.x+H.table.x,z:w.z+H.table.z,hx:H.table.hx,hz:H.table.hz,yaw:0,y0:0,y1:H.top});
export const slotPose=(w:Pose,id:CrateId):Pose=>({x:w.x+H.table.x+H.near,z:w.z+H.slot[id],heading:WEST});
export const bedPose=(cart:Pose):Pose=>({...at(cart,H.onBed.x,H.onBed.z),heading:cart.heading});
export const waitPose=(w:Pose):Pose=>({x:w.x+H.wait.x,z:w.z+H.wait.z,heading:H.wait.heading});
const crateSolid=(id:CrateId,p:Pose,y:number):Solid=>({name:'crate-'+id,x:p.x,z:p.z,hx:H.crate.hx,hz:H.crate.hz,yaw:p.heading,y0:y,y1:y+H.crate.h});
/** Every crate in exactly one place, and never two in hand or on the bed. */
export function validStock(s:unknown):s is Stock{if(!s||typeof s!=='object')return false;const v=s as Stock,k=Object.keys(v);return k.length===CRATES.length&&CRATES.every(id=>['depot','bed','crew','site'].includes(v[id]))&&CRATES.filter(id=>v[id]==='bed'||v[id]==='crew').length<=1;}

export type Task={kind:'load'|'unload';id:CrateId;cart:Pose;work:Pose};
export type Phase='idle'|'approach'|'grip'|'lift'|'carry'|'lower'|'release'|'return'|'blocked';
type Script=Generator<void,void,number>;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export class CrewHandoff{
 phase:Phase='idle';reason='';stock:Stock;holding:CrateId|null=null;/** what they walk round */ground:PedestrianSolid[]=[];
 private settled:Stock;private script:Script|null=null;private solids:Solid[]=[];
 constructor(private hand:YardHand,private crates:Record<CrateId,T.Object3D>,private cart:T.Object3D,private tail:T.Object3D,stock:Stock){if(!validStock(stock)||CRATES.some(id=>stock[id]==='crew'))throw Error('Invalid crate stock');this.stock={...stock};this.settled={...stock};}
 /** Safe to save at any moment. A crate in hand is still at the end it left. */
 checkpoint():Stock{return {...this.settled};}
 get busy(){return this.script!==null&&this.phase!=='blocked';}
 /** Which crate, which way, and where the cart really stopped. */
 begin(t:Task&{cart:Pose&{speed?:number}}):boolean{
  const from=t.kind==='load'?'depot':'bed',w=waitPose(t.work),me=this.hand.at;
  if(this.script||!parked(t.cart,t.work)||this.stock[t.id]!==from||t.kind==='load'&&CRATES.some(id=>this.stock[id]==='bed'))return false;
  if(Math.hypot(me.x-w.x,me.z-w.z)>.02)return false;
  // The crate must already be where the stock says: nothing is snapped into place.
  const o=this.crates[t.id],e=t.kind==='load'?slotPose(t.work,t.id):bedPose(t.cart);if(o.position.distanceTo(V(e.x,t.kind==='load'?H.top:H.bed,e.z))>.005||Math.abs(wrapAngle(o.rotation.y-e.heading))>.01)return false;
  const other=CRATES.find(id=>id!==t.id)!,here=this.stock[other]===(t.kind==='load'?'depot':'site');
  // The tail board is down whenever a crate goes past it.
  this.solids=[tableSolid(t.work),...cartSolids(t.cart).filter(s=>s.name!=='tail rail'),...here?[crateSolid(other,slotPose(t.work,other),H.top)]:[]];
  this.ground=this.solids.filter(s=>s.y0<.1).map(s=>({id:s.name,x:s.x,z:s.z,halfX:s.hx,halfZ:s.hz,yaw:s.yaw}));
  this.script=this.run(t);try{this.script.next();}catch(e){this.stop(e);}return true;
 }
 /** Advances real time. Returns false once nothing is left to show. */
 tick(dt:number):boolean{if(!this.busy)return false;try{for(let left=Math.min(dt,.25);left>1e-9&&this.busy;left-=1/60)if(this.script!.next(Math.min(1/60,left)).done){this.script=null;this.phase='idle';}}catch(e){this.stop(e);}return true;}
 private stop(e:unknown){this.phase='blocked';this.reason=e instanceof Error?e.message:String(e);}

 private *run(t:Task):Script{
  const h=this.hand,w=t.work,table=slotPose(w,t.id),bed=bedPose(t.cart),mark={x:w.x+H.mark,z:table.z},stand=at(t.cart,0,H.behind),off=at(t.cart,0,H.tail),wait=waitPose(w),grip=this.grip(t.id),face=t.cart.heading,/* round the end of the table, with room for their elbows */round=[{x:w.x-2.75,z:w.z-2.38},{x:w.x-2,z:w.z-1.85}];
  this.phase='approach';
  if(t.kind==='load'){
   yield* h.walk([...round,mark],WEST,'Walk to the crate');yield* this.take(t.id,'depot',grip);
   yield* h.walk([at(t.cart,0,H.tail-.9),stand],face,'Carry the crate to the cart',{grip,carry:this.follow(t.id),speed:1.02});
   yield* this.put(t.id,bed,'bed',grip);yield* this.board(false,off,face);
  }else{
   yield* h.walk([at(t.cart,0,H.tail-.9),off],face,'Walk to the back of the cart');yield* this.board(true,off,face);
   yield* h.walk([stand],face,'Step up to the crate');yield* this.take(t.id,'bed',grip);
   yield* h.walk([mark],WEST,'Carry the crate to the table',{grip,carry:this.follow(t.id),speed:1.02});
   yield* this.put(t.id,table,'site',grip);
  }
  this.phase='return';yield* h.walk([...t.kind==='unload'?[round[1],round[0]]:[],wait],wait.heading,'Walk back to the waiting place');
 }
 /** One fist round the handle on each end. */
 private grip(id:CrateId):Grip{const o=this.crates[id],r=this.hand.actor.root;return ()=>{o.updateWorldMatrix(true,false);r.updateWorldMatrix(true,false);const ends=[-1,1].map((m):Hold=>({at:o.localToWorld(V(m*HANDLE.x,HANDLE.y,HANDLE.z)),thumb:V(0,1,0)})),x=(k:Hold)=>r.worldToLocal(k.at.clone()).x,[R,L]=ends.sort((a,b)=>x(a)-x(b)),far=r.worldToLocal(R.at.clone()).z;return {R,L,lean:.28*T.MathUtils.smoothstep(far,.42,.58),far:.06*T.MathUtils.smoothstep(far,.42,.58)};};}
 /** The crate where it rides in front of them. */
 private held():{p:Pose;y:number}{const a=this.hand.actor.root,p={x:a.position.x,z:a.position.z,heading:a.rotation.y};return {p:{...at(p,0,H.carry.z),heading:p.heading},y:H.carry.y};}
 private follow(id:CrateId){return ()=>{const {p,y}=this.held();this.move(id,p,y);};}
 /** The crate goes there, and never through anything. */
 private move(id:CrateId,p:Pose,y:number){
  for(const s of this.solids)if(Math.min(y+H.crate.h,s.y1)-Math.max(y,s.y0)>.003&&penetration({x:p.x,z:p.z,hx:H.crate.hx,hz:H.crate.hz,yaw:p.heading},s)>1e-6)throw Error('crate at '+s.name);
  const o=this.crates[id];o.position.set(p.x,y,p.z);o.rotation.y=p.heading;o.updateMatrixWorld(true);
 }
 private *shift(id:CrateId,a:{p:Pose;y:number},b:{p:Pose;y:number},seconds:number,label:string,grip:Grip,up:(u:number)=>number):Script{
  const d=wrapAngle(b.p.heading-a.p.heading),mix=T.MathUtils.lerp;yield* this.hand.tween(label,seconds,u=>{this.move(id,{x:mix(a.p.x,b.p.x,u),z:mix(a.p.z,b.p.z,u),heading:a.p.heading+d*u},up(u));this.hand.hands(grip);});
 }
 private *take(id:CrateId,from:Place,grip:Grip):Script{
  if(this.stock[id]!==from)throw Error('crate '+id+' is not at '+from);
  const c=this.crates[id],own={p:{x:c.position.x,z:c.position.z,heading:c.rotation.y},y:c.position.y};this.phase='grip';yield* this.hand.touch(grip,0,'Take hold of the crate');
  this.holding=id;this.stock[id]='crew';this.phase='lift';const to=this.held();
  // Clear of what it stands on first, then in to the body.
  yield* this.shift(id,own,to,1,'Lift the crate',grip,u=>T.MathUtils.lerp(own.y,to.y,Math.min(1,u*4))+.03*Math.sin(Math.PI*u));this.phase='carry';
 }
 private *put(id:CrateId,goal:Pose,to:Place,grip:Grip):Script{
  this.phase='lower';const y=to==='bed'?H.bed:H.top,from=this.held();
  yield* this.shift(id,from,{p:goal,y},1.1,to==='bed'?'Set the crate on the cart':'Set the crate on the table',grip,u=>T.MathUtils.lerp(from.y,y,Math.max(0,u*4-3))+.03*Math.sin(Math.PI*u));
  this.phase='release';this.holding=null;this.stock[id]=to;this.settled={...this.stock};yield* this.hand.release(grip,0,'Let go of the crate');
 }
 /** The tail board, both hands on its top edge all the way down, or up again. */
 private *board(down:boolean,stand:{x:number;z:number},face:number):Script{
  const h=this.hand,t=this.tail,c=this.cart,a=h.actor.root,low=2.2,grip:Grip=()=>{t.updateWorldMatrix(true,false);const side=V(1,0,0).transformDirection(c.matrixWorld),[R,L]=[-1,1].map((m):Hold=>({at:t.localToWorld(V(m*.24,TAIL.top,TAIL.mid)),thumb:side.clone().multiplyScalar(-m),hold:'edge'}));return {R,L,lean:.28};};
  if(Math.hypot(a.position.x-stand.x,a.position.z-stand.z)>.02)yield* h.walk([stand],face,'Step back from the cart',{back:true,speed:.7});
  const from=down?0:low;yield* h.touch(grip,from,down?'Take hold of the tail board':'Reach down for the tail board');
  yield* h.tween(down?'Let the tail board down':'Put the tail board up',1.8,u=>{const k=down?u:1-u;setTail(t,k);h.hands(grip,low*T.MathUtils.smoothstep(k,.45,1));});
  yield* h.release(grip,down?low:0,'Let go of the tail board');
 }
}
