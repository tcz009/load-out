import {SITE_WALK} from '../render/pedestrian-actors';
import {pedestrianClear,pedestrianRoute,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
/** Two people and the piece between them, from where it lies to where it goes.
 * The people set the pace: they walk to it, draw it to them, carry it round
 * whatever stands in the way and set it down. Nobody goes quicker than a walk
 * and the piece never leaves without them. Game movement only. */
export type Held={x:number;z:number;/** the pair stand on the side this points to */yaw:number;/** height it lies at */y:number;/** how far from its middle they stand before they draw it out */reach:number;/** folded flat for the carry, opened or closed here */opens:boolean};
export type CarryStage='Approach'|'Take hold'|'Fold down'|'Lift together'|'Carry together'|'Set down'|'Unfold section';
/** Metres from the middle of the piece to the pair while they carry it. */
export const CARRY_REACH=.43;
const CARRY_Y=.63,STAGE=.9,HOLD=.4,LIFT=.45,OPEN=.55,DRAW=.8,PATIENCE=2.5;
const smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const ahead=(h:Held,d:number):PedestrianPoint=>({x:h.x+Math.sin(h.yaw)*d,z:h.z+Math.cos(h.yaw)*d});
/** How far along the piece each of them stands from its middle. */
export const handSpread=(width:number)=>width*.38+.2;
/** Whether the pair can stand and step back in front of where a piece goes. */
export const roomInFront=(h:{x:number;z:number;yaw:number},width:number,solids:readonly PedestrianSolid[])=>[CARRY_REACH,STAGE,CARRY_REACH+STAGE].every(d=>[-1,0,1].every(side=>{const a=side*handSpread(width),s=Math.sin(h.yaw),c=Math.cos(h.yaw);return pedestrianClear({x:h.x+c*a+s*d,z:h.z-s*a+c*d},solids);}));
type Leg={x:number;z:number;/** null: turned along the way they are going */yaw:number|null};
export class PairCarry{
 stage:CarryStage='Approach';x:number;z:number;y:number;yaw:number;done=false;walking=false;gripped=false;
 /** 0 folded flat, 1 standing open. */open:number;/** Seconds since they set off, for the camera. */time=0;/** Times somebody could not keep up and the other did not wait any longer. */stalls=0;
 private reach:number;private clock=0;private late=0;private legs:Leg[];private sides:[number,number];private spread:number;
 constructor(private from:Held,private to:Held,width:number,people:readonly PedestrianPoint[],solids:readonly PedestrianSolid[]){
  this.x=from.x;this.z=from.z;this.y=from.y;this.yaw=from.yaw;this.reach=from.reach;this.open=from.opens?1:0;this.spread=handSpread(width);
  // Each takes the end that saves the two of them crossing.
  const walk=(s:number)=>people.reduce((d,p,i)=>{const g=this.grip(i?-s:s);return d+Math.hypot(p.x-g.x,p.z-g.z);},0);this.sides=walk(-1)<=walk(1)?[-1,1]:[1,-1];
  const start=ahead(from,from.reach-CARRY_REACH),end=ahead(to,to.reach-CARRY_REACH),out=ahead(from,from.reach-CARRY_REACH+STAGE),near=ahead(to,to.reach-CARRY_REACH+STAGE);
  let way:PedestrianPoint[]|null=null;for(const r of [.75,.6,.45,.3])if(way=pedestrianRoute(out,near,solids,r))break;
  this.legs=[{...start,yaw:from.yaw},{...out,yaw:from.yaw},...(way??[out,near]).slice(1,-1).map(p=>({...p,yaw:null})),{...near,yaw:null},{...near,yaw:to.yaw},{...end,yaw:to.yaw}];
 }
 private grip(side:number):PedestrianPoint{const s=Math.sin(this.yaw),c=Math.cos(this.yaw),a=side*this.spread;return {x:this.x+c*a+s*this.reach,z:this.z-s*a+c*this.reach};}
 /** Where person 0 or 1 has to be now. */
 place(i:number){return this.grip(this.sides[i]);}
 /** One small step. `there(i)`: that person is at their place. */
 step(dt:number,there:boolean){
  this.time+=dt;this.walking=false;
  if(this.stage==='Approach'){if(!there)return;this.stage='Take hold';this.clock=0;this.gripped=true;}
  // Wait for whoever is behind, but never for ever.
  if(!there&&this.stage==='Carry together'){this.late+=dt;if(this.late<PATIENCE)return;this.stalls++;}this.late=0;
  this.clock+=dt;const next=(stage:CarryStage)=>{this.stage=stage;this.clock=0;};
  if(this.stage==='Take hold'){if(this.clock>=HOLD)next(this.from.opens?'Fold down':'Lift together');}
  else if(this.stage==='Fold down'){this.open=1-smooth(this.clock/OPEN);if(this.clock>=OPEN){this.open=0;next('Lift together');}}
  else if(this.stage==='Lift together'){
   const high=Math.max(CARRY_Y,this.from.y+.1);this.y=this.from.y+(high-this.from.y)*smooth(this.clock/LIFT);
   if(this.clock>=LIFT&&this.draw(this.from,CARRY_REACH,dt))next('Carry together');
  }else if(this.stage==='Carry together'){
   this.y+=Math.sign(CARRY_Y-this.y)*Math.min(Math.abs(CARRY_Y-this.y),dt*.4);this.walking=true;if(this.along(dt)){this.walking=false;next('Set down');}
  }else if(this.stage==='Set down'){
   const high=Math.max(CARRY_Y,this.to.y+.1);
   if(this.reach<this.to.reach){this.y+=Math.min(Math.max(0,high-this.y),dt*.6);this.clock=0;this.draw(this.to,this.to.reach,dt);return;}
   this.y=high+(this.to.y-high)*smooth(this.clock/LIFT);if(this.clock>=LIFT){this.y=this.to.y;if(this.to.opens)next('Unfold section');else this.done=true;}
  }else if(this.stage==='Unfold section'){this.open=smooth(this.clock/OPEN);if(this.clock>=OPEN){this.open=1;this.done=true;}}
 }
 /** They stand still and the piece comes to them, or goes from them on to the carrier. */
 private draw(h:Held,to:number,dt:number){const d=to-this.reach,s=Math.sign(d)*Math.min(Math.abs(d),DRAW*dt);this.reach+=s;const p=ahead(h,h.reach-this.reach);this.x=p.x;this.z=p.z;return Math.abs(d)<=DRAW*dt;}
 private along(dt:number){
  const arm=Math.hypot(this.spread,CARRY_REACH);let left=SITE_WALK*dt;
  while(this.legs.length&&left>1e-6){
   const leg=this.legs[0],dx=leg.x-this.x,dz=leg.z-this.z,far=Math.hypot(dx,dz);let want=this.yaw;
   if(leg.yaw!==null)want=leg.yaw;else if(far>.05){const a=Math.atan2(dx,dz)+Math.PI/2,b=a+Math.PI;want=Math.abs(turn(a-this.yaw))<=Math.abs(turn(b-this.yaw))?a:b;}
   const off=turn(want-this.yaw),swing=Math.min(Math.abs(off)*arm,left*(far>.01?.6:1));this.yaw+=Math.sign(off)*swing/arm;left-=swing;
   const go=Math.min(far,left);if(far>1e-6){this.x+=dx/far*go;this.z+=dz/far*go;}left-=go;
   if(far-go>1e-6)return false;if(leg.yaw!==null&&Math.abs(off)*arm-swing>1e-6)return false;this.x=leg.x;this.z=leg.z;this.legs.shift();
  }
  return !this.legs.length;
 }
}
