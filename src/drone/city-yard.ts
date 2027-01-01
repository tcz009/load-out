/** City Celebration yard play: one case at a time over the van's own tail lift,
 * then the send-off. Scenery only. It follows the shift and never answers it:
 * stock, cues, scoring and saves are already settled before anything rolls. */
import * as T from 'three';
import type {VehicleRig} from '../render/vehicle-model';

export type Spot={kind:'deck'|'staged'|'bay';x:number;y:number;z:number};
/** The Luton is drawn on a grid of half metres: at half size its box is 2 m wide and 3.5 m long, like a real one. */
export const VAN={x:4,z:-3,scale:.5} as const;
/** The longest side of a large case, in metres. */export const CASE_LONG=1;
/** Measured on the fitted Luton model, in yard metres. `low` is in the van's own half metres. */
export const YARD={deck:.55,sill:.675,toe:2.07,ramp:2.5,low:-.9,lowTop:.099,ground:.032,pad:.082,aisle:5,onLift:1.375,off:3.2,corridor:1.15,north:-1.2,south:6.3} as const;
/** Half size of the largest case. Every case keeps its long side along the van. */
export const CASE_HALF={x:.281,z:.5} as const;
export const deckSpot=(i:number):Spot=>({kind:'deck',x:i%2?5.66:4.34,y:YARD.deck,z:VAN.z+.6+Math.floor(i/2)*1.08});
export const stagedSpot=(i:number):Spot=>({kind:'staged',x:-8.4+i*1.5,y:YARD.ground,z:-3.05});
export const baySpot=(bay:number):Spot=>({kind:'bay',x:-7.5+(bay%3)*3.1,y:YARD.pad,z:.65+Math.floor(bay/3)*3.5});

type Leg={x:number;z:number}|{lift:'deck'|'ground'};
/** Lanes that stay clear of every case, bay, crew member and the van body. */
export function legs(from:Spot,to:Spot):Leg[]{
 const Y=YARD,out:Leg[]=[],door=[{x:Y.corridor,z:Y.off},{x:Y.aisle,z:Y.off}],rear=(s:Spot)=>s.kind==='bay'&&s.z>3,lane=(s:Spot)=>rear(s)?Y.south:Y.north;
 if(from.kind===to.kind&&from.x===to.x&&from.z===to.z)return [{x:to.x,z:to.z}];
 if(from.kind==='deck')out.push({x:Y.aisle,z:from.z},{lift:'deck'},{x:Y.aisle,z:Y.onLift},{lift:'ground'},{x:Y.aisle,z:Y.off},{x:Y.corridor,z:Y.off});
 else out.push({x:from.x,z:lane(from)});
 if(to.kind==='deck')out.push({x:Y.corridor,z:lane(from)},...door,{lift:'ground'},{x:Y.aisle,z:Y.onLift},{lift:'deck'},{x:Y.aisle,z:to.z},{x:to.x,z:to.z});
 else{if(from.kind==='deck'||lane(from)!==lane(to))out.push({x:Y.corridor,z:from.kind==='deck'?Y.off:lane(from)},{x:Y.corridor,z:lane(to)});out.push({x:to.x,z:lane(to)},{x:to.x,z:to.z});}
 return out;
}
const DRIVE={time:9.2,distance:52};
/** Metres pulled away after `t` seconds of driving. Never goes backwards. */
export const driven=(t:number)=>{const k=T.MathUtils.clamp(t/DRIVE.time,0,1);return DRIVE.distance*k*k*(1.6-.6*k);};

export class CityYard{
 private at:Spot[]=[];private goal:Spot[]=[];private queue:number[]=[];private job:{i:number;to:Spot;legs:Leg[]}|null=null;
 private stage:'idle'|'loading'|'lift'|'doors'|'drive'='idle';private road=0;private fold=-1;
 private readonly v=new T.Vector3();private readonly box=new T.Box3();
 constructor(private van:VehicleRig,private cases:readonly T.Object3D[],private homeZ:number){}
 get leaving(){return this.stage!=='idle';}
 get sendOff(){return this.stage;}
 /** What can be heard right now, read from the movement itself. */
 get motion(){const leg=this.job?.legs[0],lift=this.stage==='lift'||!!leg&&'lift' in leg;return {rolling:!!leg&&!lift,lift,doors:this.stage==='doors',pull:this.stage==='drive'?Math.min(1,this.road/DRIVE.time*1.6):0};}
 get busy(){return !!this.job||this.queue.length>0||this.leaving;}
 get active(){return this.job?.i??-1;}
 private get lift(){const g=this.van.fleetModel;return g?g.node('TailLift')??null:this.van.root.getObjectByName('vehicle-tail-lift')??null;}
 /** World height of the platform top, read from the model that is on screen. */
 liftTop(){const mark=this.van.fleetModel?.node('LiftSurface');if(mark)return mark.getWorldPosition(this.v).y;const o=this.lift;if(!o)return YARD.lowTop;o.updateWorldMatrix(true,true);return this.box.setFromObject(o).max.y;}
 /** True only when the model itself shows a folded lift, at rest, and shut doors. */
 stowed(){
  const g=this.van.fleetModel,lift=this.lift,door=g?g.node('Door1'):this.van.root.getObjectByName('vehicle-door-right');if(!lift||!door)return false;
  this.van.root.updateWorldMatrix(true,true);this.box.setFromObject(lift).getSize(this.v);const still=Math.abs(this.v.y-this.fold)<1e-6,folded=still&&this.v.y>this.v.z*(g?8:2);this.fold=this.v.y;
  this.box.setFromObject(door).getSize(this.v);return folded&&door.visible&&this.v.z<this.v.x*.2;
 }
 /** Everything on its mark at once: opening, restart, show switch, reduced motion. */
 snap(goals:readonly Spot[]){this.queue=[];this.job=null;this.stage='idle';this.road=0;this.goal=goals.map(g=>({...g}));this.at=goals.map(g=>({...g}));this.cases.forEach((c,i)=>this.rest(c,this.at[i]!));this.van.setDriving(false);this.van.root.position.z=this.homeZ;this.van.setTailLiftTarget(YARD.low,true);}
 /** One shift step. A case still waiting its turn simply gets the newer mark. */
 send(i:number,to:Spot){this.goal[i]={...to};if(!this.queue.includes(i))this.queue.push(i);}
 leave(){if(this.stage==='idle')this.stage='loading';}
 /** Finishes case moves unseen, used while the audience view hides the yard. */
 settle(){if(!this.job&&!this.queue.length)return;this.queue=[];this.job=null;this.at=this.goal.map(g=>({...g}));this.cases.forEach((c,i)=>this.rest(c,this.at[i]!));this.van.setTailLiftTarget(YARD.low,true);}
 private rest(c:T.Object3D,s:Spot){c.position.set(s.x,s.y,s.z);c.rotation.set(0,Math.PI/2,0);}
 private support(x:number,z:number,top:number){
  if(x>3.95&&x<6.05){if(z<YARD.sill)return YARD.deck;if(z<=YARD.toe)return top;if(z<YARD.ramp)return T.MathUtils.mapLinear(z,YARD.toe,YARD.ramp,YARD.lowTop,YARD.ground);}
  for(let b=0;b<6;b++){const s=baySpot(b);if(Math.abs(x-s.x)<1.35&&Math.abs(z-s.z-.35)<1.4)return YARD.pad;}
  return YARD.ground;
 }
 /** Sits the case on whatever is under its front and rear castors. */
 private seat(c:T.Object3D,top:number){const h=.4,front=this.support(c.position.x,c.position.z+h,top),rear=this.support(c.position.x,c.position.z-h,top);c.position.y=(front+rear)/2;c.rotation.set(0,Math.PI/2,0);c.rotateOnWorldAxis(this.v.set(1,0,0),Math.atan2(rear-front,2*h));}
 /** Advances the yard and returns true when the picture changed. */
 tick(dt:number):boolean{
  if(!this.busy)return false;
  // The van's own update caps each step, so feed it small ones.
  for(let left=Math.min(dt,.25);left>1e-6;left-=.05)this.step(Math.min(.05,left));
  return true;
 }
 private step(dt:number){
  this.van.update(dt);
  if(!this.job&&this.queue.length){
   // Without the real model there is no real platform, so nothing pretends to ride it.
   if(!this.van.fleetModel){this.settle();return;}
   const i=this.queue.shift()!,to={...this.goal[i]!};this.job={i,to,legs:legs(this.at[i]!,to)};
  }
  if(this.job)this.move(this.job,dt);else if(this.stage!=='idle')this.depart(dt);
 }
 private move(job:NonNullable<CityYard['job']>,dt:number){
  const c=this.cases[job.i]!,next=job.legs[0];
  if(next&&'lift' in next){const y=next.lift==='deck'?0:YARD.low;this.van.setTailLiftTarget(y);const top=this.liftTop();this.seat(c,top);if(Math.abs(top-(next.lift==='deck'?YARD.deck:YARD.lowTop))<.004)job.legs.shift();}
  else if(next){const gap=Math.hypot(next.x-c.position.x,next.z-c.position.z),step=(this.queue.length>1?6:4.2)*dt;if(gap<=step){c.position.x=next.x;c.position.z=next.z;job.legs.shift();}else{c.position.x+=(next.x-c.position.x)*step/gap;c.position.z+=(next.z-c.position.z)*step/gap;}this.seat(c,this.liftTop());}
  if(!job.legs.length){this.at[job.i]=job.to;this.rest(c,job.to);this.job=null;}
 }
 private depart(dt:number){
  if(this.stage==='loading'){if(this.at.some(s=>s.kind!=='deck'))return;this.van.setTailLiftTarget(0);this.stage='lift';}
  else if(this.stage==='lift'){const top=this.liftTop();if(!this.van.fleetModel||Math.abs(top-YARD.deck)<.004){this.van.setDoorOpenness(0);this.stage='doors';}}
  else if(this.stage==='doors'){if(!this.stowed())return;for(const c of this.cases)c.visible=false;this.van.setDriving(true);this.stage='drive';}
  else{this.road+=dt;this.van.root.position.z=this.homeZ-driven(this.road);
   if(this.road>=DRIVE.time){this.van.root.visible=false;this.van.setDriving(false);this.van.root.position.z=this.homeZ;this.stage='idle';}}
 }
}
