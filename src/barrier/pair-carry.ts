import {SITE_WALK} from '../render/pedestrian-actors';
import {V3} from './section-carry';
import {FINGERS,SECTION,RIM,RAISING,halfRim,leafGrip,raising,sectionGrip} from './arena-holds';
import {pedestrianClear,pedestrianRoute,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
/** Two people and the piece between them, from where it lies to where it goes.
 * The people set the pace: they walk to it, draw it to them, carry it round
 * whatever stands in the way and set it down. Nobody goes quicker than a walk
 * and the piece never leaves without them. Game movement only. */
export type Held={x:number;z:number;/** the pair stand on the side this points to */yaw:number;/** height it lies at */y:number;/** how far from its middle they stand before they draw it out */reach:number;/** folded flat for the carry, opened or closed here */opens:boolean};
export type CarryStage='Approach'|'Take hold'|'Fold down'|'Lift together'|'Carry together'|'Set down'|'Unfold section';
/** Metres from the middle of the piece to the pair while they carry it. */
export const CARRY_REACH=.43;
/** How a piece is carried. The older crews hold everything as in PLAIN. */
export type How={/** along it and out from its middle, where each stands */spread?:number;reach:number;/** how high its underside is */high:number;/** a folded section by its rim: drawn out by the near edge, then one each side */rim?:boolean;/** half as wide as that section is */half?:number;/** they stand it up by hand where it goes: they make do with this much room to step back, and do not dawdle at the stack */step?:number;/** it stays level with the pile until it is clear of it */clear?:boolean};
export const PLAIN:How={reach:CARRY_REACH,high:.63};
export const BY_THE_RIM:How={spread:SECTION.side,reach:SECTION.front,high:.95,rim:true,clear:true},/** Something that stays upright, a hand's breadth off the ground: where they stand goes by what they hold. */standing=(place:{spread:number;reach:number}):How=>({...place,high:.1,clear:true});
/** The same for a section of another width. */
export const byTheRim=(width:number,step?:number):How=>({...BY_THE_RIM,...step===undefined?{}:{step},half:halfRim(width),spread:BY_THE_RIM.spread!+halfRim(width)-RIM.x});
/** From the middle of a folded section to somebody who has it by its near edge. */
export const AT_THE_EDGE=SECTION.edge;
const STAGE=.9,HOLD=.4,LIFT=.45,OPEN=.55,DRAW=.8,PATIENCE=2.5;
/** From the floor to carrying height, or back, with their knees. */
const HEAVE=1.3;
/** From the edge of a folded section to the rail of its leaf, or back: a short step, and their hands with it. */
const OVER=.3;
/** Crew who stand it up by hand do not stop between moves: they step back while it slides to them, step in while they push it out, and lift or lower it meanwhile. Metres a second of the step; how much of the lift is done before it slides; how far it still has to slide when they start to lower it. */
const STEPPING=.9,EARLY=.25,LATE=.9,/** letting it down goes quicker than standing it up */DOWN=1.1,/** and they have it at the height of the pile when they get there */PILE=1.5;
/** Nobody takes a step with a section lower than this, metres: their feet go right first, both boots down for a moment, and then they bend their knees; coming up they step off once it is back up here. And seconds: the moment, and the way down or up from there. */
export const STAND=.56;const PLANT=.2,BEND=.8;
const smooth=(n:number)=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const ahead=(h:Held,d:number):PedestrianPoint=>({x:h.x+Math.sin(h.yaw)*d,z:h.z+Math.cos(h.yaw)*d});
/** How far along the piece each of them stands from its middle. */
export const handSpread=(width:number)=>width*.38+.2;
/** The base plate of a section as it is drawn: how high, and where it ends behind and in front of the middle. */
export const PLATE={top:.061,back:-.55,front:.66,under(at:{x:number;z:number;yaw:number},width:number,x:number,z:number){const c=Math.cos(at.yaw),s=Math.sin(at.yaw),dx=x-at.x,dz=z-at.z,lx=dx*c-dz*s,lz=dx*s+dz*c;return Math.abs(lx)<=width/2&&lz>=this.back&&lz<=this.front?this.top:0;}} as const;
/** Whether the pair can stand and step back in front of where a piece goes. A section is put down by its near edge, so its neighbours are not in the way. */
export const roomInFront=(h:{x:number;z:number;yaw:number},width:number,solids:readonly PedestrianSolid[],how=PLAIN)=>{const wide=how.spread??handSpread(width),stand=how.rim?AT_THE_EDGE:how.reach,back=how.step??STAGE;return [[stand,wide],[back,how.rim?0:wide],[stand+back,wide]].every(([d,far])=>[-1,0,1].every(side=>{const a=side*far,s=Math.sin(h.yaw),c=Math.cos(h.yaw);return pedestrianClear({x:h.x+c*a+s*d,z:h.z-s*a+c*d},solids);}));};
const SLIPS=[[0,0],[0,2.2],[0,-2.2],[2.2,0],[-2.2,0]] as const;
type Leg={x:number;z:number;/** null: turned along the way they are going */yaw:number|null;/** which of the two ways along it */along?:number};
export class PairCarry{
 stage:CarryStage='Approach';x:number;z:number;y:number;yaw:number;done=false;walking=false;gripped=false;
 /** 0 folded flat, 1 standing open. */open:number;/** How far they have turned their hands over on the leaf. */turned=1;/** They are at the leaf, not at the folded section. */leaf=false;/** Seconds since they set off, for the camera. */time=0;/** Times somebody could not keep up and the other did not wait any longer. */stalls=0;
 /** How far they have still to step in, or have stepped back. */private gone=0;
 private reach:number;private clock=0;private late=0;private legs:Leg[];private all:number;private sides:[number,number];private spread:number;/** Moments on the chosen way when one of them has no room to stand. */tight=0;
 constructor(private from:Held,private to:Held,private wide:number,people:readonly PedestrianPoint[],solids:readonly PedestrianSolid[],private how=PLAIN){
  this.x=from.x;this.z=from.z;this.y=from.y;this.yaw=from.yaw;this.reach=from.reach;this.open=from.opens?1:0;this.leaf=!!how.rim&&from.opens;this.spread=how.spread??handSpread(wide);
  // Each takes the end that saves the two of them crossing.
  const walk=(s:number)=>people.reduce((d,p,i)=>{const g=this.spot(i?-s:s);return d+Math.hypot(p.x-g.x,p.z-g.z);},0);this.sides=walk(-1)<=walk(1)?[-1,1]:[1,-1];
  this.legs=how===PLAIN?this.plan(solids,[.75,.6,.45,.3],STAGE,STAGE)!:this.best(solids);this.all=this.legs.length;
 }
 /** `slip`: how far to the side of where it comes from, and of where it goes, they turn it, to carry it the last bit sideways. */
 private plan(solids:readonly PedestrianSolid[],radii:readonly number[],back:number,front:number,slip:readonly [number,number]=[0,0]):Leg[]{
  const {from,to}=this,R=this.how.reach,start=ahead(from,from.reach-R),end=ahead(to,to.reach-R),out=ahead(from,from.reach-R+back),near=ahead(to,to.reach-R+front),aside=(p:PedestrianPoint,h:Held,by:number)=>({x:p.x+Math.cos(h.yaw)*by,z:p.z-Math.sin(h.yaw)*by}),off=aside(out,from,slip[0]),on=aside(near,to,slip[1]);
  let way:PedestrianPoint[]|null=null;for(const r of radii)if(way=pedestrianRoute(off,on,solids,r))break;
  return [{...start,yaw:from.yaw},{...out,yaw:from.yaw},...slip[0]?[{...off,yaw:from.yaw}]:[],...(way??[off,on]).slice(1,-1).map(p=>({...p,yaw:null})),{...on,yaw:null},...slip[1]?[{...on,yaw:to.yaw}]:[],{...near,yaw:to.yaw},{...end,yaw:to.yaw}];
 }
 /** The way on which both of them always have somewhere to stand, however the piece swings: the first that has, or else the one with the least trouble. */
 private best(solids:readonly PedestrianSolid[]):Leg[]{
  let least=Infinity,pick:Leg[]|null=null;const mine={x:this.x,z:this.z,yaw:this.yaw,reach:this.reach,walls:solids.filter(b=>b.id!=='mate')};
  for(const slip of this.how.step===undefined?[[0,0]] as const:SLIPS)for(const [back,front] of [[STAGE,STAGE],[STAGE,1.3],[1.3,STAGE],[1.3,1.3],[STAGE,.5],[.5,STAGE],[.5,.5],...this.how.step===undefined?[]:[[STAGE,.3],[.3,STAGE],[.5,.3],[.3,.5]]])for(const r of [[.75],[.6],[1.2],[.95],[.45],[.3]])for(const turned of [false,true]){
   const legs=this.plan(solids,r,back,front,slip);let yaw=this.from.yaw,at:PedestrianPoint=legs[1],first=turned;
   for(const leg of legs.slice(2,-2)){if(leg.yaw!==null){yaw=leg.yaw;at=leg;continue;}const dx=leg.x-at.x,dz=leg.z-at.z;at=leg;if(Math.hypot(dx,dz)<.05)continue;const a=Math.atan2(dx,dz)+Math.PI/2,b=a+Math.PI,near=Math.abs(turn(a-yaw))<=Math.abs(turn(b-yaw));yaw=leg.along=near!==first?a:b;first=false;}
   // Walk it through once and count where one of them would be in something.
   this.legs=legs.map(l=>({...l}));this.reach=this.how.reach;Object.assign(this,ahead(this.from,this.from.reach-this.how.reach));let bad=0;
   for(let n=0;n<600;n++){const done=this.along(.06);for(const side of [-1,1])if(!pedestrianClear(this.spot(side),mine.walls))bad++;if(done)break;}
   this.x=mine.x;this.z=mine.z;this.yaw=mine.yaw;this.reach=mine.reach;
   if(bad<least){least=bad;pick=legs;}if(!bad)return legs;
  }
  this.tight=least;return pick!;
 }
 private grip(side:number):PedestrianPoint{const s=Math.sin(this.yaw),c=Math.cos(this.yaw),a=side*this.spread;return {x:this.x+c*a+s*this.reach,z:this.z-s*a+c*this.reach};}
 /** How far they have the near edge of a section in their hands, 1, or its sides, 0. */
 get end(){return this.how.rim?Math.max(0,Math.min(1,(this.reach-this.how.reach)/(AT_THE_EDGE-this.how.reach))):0;}
 /** Metres of the way still to go. */
 private left(){let d=0,at:PedestrianPoint=this;for(const l of this.legs){d+=Math.hypot(l.x-at.x,l.z-at.z);at=l;}return d;}
 private get brisk(){return this.how.step!==undefined;}
 /** From its middle to where they stand. */
 get out(){return this.reach;}
 private spot(side:number):PedestrianPoint&{y?:number}{const {rim,half}=this.how;return !rim?this.grip(side):this.leaf?leafGrip(V3(this.x,this.y,this.z),this.yaw,this.open,this.turned,side,0,half).place:sectionGrip(V3(this.x,this.y,this.z),this.yaw,this.end,side,0,half).place;}
 /** Which side of it person 0 or 1 is on: -1 or 1. */
 side(i:number){return this.sides[i];}
 /** Where person 0 or 1 has to be now. */
 place(i:number){return this.spot(this.sides[i]);}
 /** How high what they walk on is at a place: the base plate of a section that is being put down is there to stand on, and not to put a toe through. */
 readonly floor=(x:number,z:number)=>this.leaf||this.stage==='Set down'?PLATE.under(this.leaf?this:this.to,this.wide,x,z):0;
 /** One small step. `there(i)`: that person is at their place. */
 step(dt:number,there:boolean){
  this.time+=dt;this.walking=false;
  if(this.stage==='Approach'){if(!there)return;this.stage='Take hold';this.clock=0;this.gripped=true;}
  // Wait for whoever is behind, but never for ever.
  if(!there&&this.stage==='Carry together'){this.late+=dt;if(this.late<PATIENCE)return;this.stalls++;}this.late=0;
  this.clock+=dt;const next=(stage:CarryStage)=>{this.stage=stage;this.clock=0;};
  if(this.stage==='Take hold'){if(this.clock>=HOLD)next(this.from.opens?'Fold down':'Lift together');}
  else if(this.stage==='Fold down'&&this.how.rim){
   // Down the way it went up; then let go and a step in to its edge.
   const fast=this.brisk?DOWN:1,left=RAISING-this.clock*fast,down=this.open===0;Object.assign(this,raising(Math.max(0,left)));if(down){this.leaf=false;this.gripped=false;if(this.clock>=RAISING/fast+OVER&&this.ready(there,dt)){this.gripped=true;next('Lift together');}}
  }else if(this.stage==='Fold down'){this.open=1-smooth(this.clock/OPEN);if(this.clock>=OPEN){this.open=0;next('Lift together');}}
  else if(this.stage==='Lift together'){
   const high=this.over(this.from),low=this.low(this.from);if(low&&this.clock<BEND){this.y=this.from.y+(STAND-this.from.y)*smooth(this.clock/BEND);return;}
   const up=this.clock-(low?BEND:0);if(low)this.level(high,dt*.6);else this.y=this.from.y+(high-this.from.y)*smooth(this.clock/this.heave(this.from));
   if(this.brisk){
    const room=Math.hypot(this.legs[1].x-this.legs[0].x,this.legs[1].z-this.legs[0].z);if(!low&&this.clock<this.heave(this.from)*EARLY)return;
    if(this.gone<room){this.gone=Math.min(room,this.gone+STEPPING*dt);this.walking=true;}const here=this.draw(this.from,this.how.reach,dt,this.gone);
    if(here&&(low||up>=this.heave(this.from))){this.legs.shift();next('Carry together');}
   }else if(this.clock>=this.heave(this.from)&&this.draw(this.from,this.how.reach,dt))next('Carry together');
  }else if(this.stage==='Carry together'){
   const H=this.how.high;if(!this.how.clear)this.level(H,dt*.4);
   // Over a pile it keeps the pile's height, going and coming.
   else if(this.legs.length===1){this.level(this.over(this.to),dt*.6);if(Math.abs(this.y-this.over(this.to))>.01)return;}
   else if(this.brisk&&this.left()<PILE)this.level(this.over(this.to),dt*.6);
   else if(this.legs.length<=this.all-2||this.from.reach<=this.how.reach+.01)this.level(H,dt*.6);
   this.walking=true;const end=this.along(dt);
   // The last steps in are also the push.
   if(this.brisk&&this.legs.length===1&&this.to.reach>this.how.reach&&Math.abs(this.y-this.over(this.to))<=.01){this.gone=Math.hypot(this.legs[0].x-this.x,this.legs[0].z-this.z);this.legs=[];next('Set down');}
   else if(end){this.walking=false;this.gone=0;next('Set down');}
  }else if(this.stage==='Set down'){
   const high=this.over(this.to);
   if(this.brisk){
    if(this.gone>0){this.gone=Math.max(0,this.gone-STEPPING*dt);this.walking=true;}const left=this.to.reach-this.reach;if(left>0||this.x!==this.to.x||this.z!==this.to.z)this.draw(this.to,this.to.reach,dt,this.gone);
    if(this.low(this.to)){
     // Lined up on their feet, no lower than their hands hang; then down in one go with the boots where they are.
     if(left>1e-6||this.gone>0){this.clock=0;this.level(STAND,dt*.6);return;}if(this.clock<PLANT){this.level(STAND,dt*.6);return;}
     const t=this.clock-PLANT;this.y=Math.min(this.y,this.to.y+(STAND-this.to.y)*(1-smooth(t/BEND)));if(this.y<FINGERS){this.gripped=false;if(this.to.opens&&!this.leaf){this.leaf=true;this.turned=0;}}if(t>=BEND){this.y=this.to.y;if(this.to.opens)next('Unfold section');else this.done=true;}return;
    }
    if(left>LATE){this.clock=0;this.y+=Math.min(Math.max(0,high-this.y),dt*.6);return;}
   }else if(this.reach<this.to.reach){this.y+=Math.min(Math.max(0,high-this.y),dt*.6);this.clock=0;this.draw(this.to,this.to.reach,dt);return;}
   this.y=high+(this.to.y-high)*smooth(this.clock/this.heave(this.to));if(this.how.rim&&this.y<FINGERS){this.gripped=false;/* and on to its leaf */if(this.brisk&&this.to.opens&&!this.leaf&&this.gone===0&&this.reach>=this.to.reach){this.leaf=true;this.turned=0;}}if(this.clock>=this.heave(this.to)&&this.gone===0&&this.reach>=this.to.reach){this.y=this.to.y;if(this.to.opens)next('Unfold section');else this.done=true;}
  }else if(this.stage==='Unfold section'&&this.how.rim){
   // Nobody lifts it until both have hold of its rail.
   if(!this.leaf){this.leaf=true;this.turned=0;this.gripped=false;}
   if(!this.gripped){if(this.clock>=OVER/2&&this.ready(there,dt))this.gripped=true;this.clock=Math.min(this.clock,OVER/2);return;}
   const t=this.clock-OVER;Object.assign(this,raising(Math.max(0,t)));if(t>=RAISING){this.open=1;this.done=true;}
  }else if(this.stage==='Unfold section'){this.open=smooth(this.clock/OPEN);if(this.clock>=OPEN){this.open=1;this.done=true;}}
 }
 /** Both there, or the other one has waited long enough. */
 private ready(there:boolean,dt:number){if(there)return true;this.wait+=dt;if(this.wait<PATIENCE)return false;this.wait=0;this.stalls++;return true;}
 private wait=0;
 /** How high it is held above the place it comes from or goes to. A section slides on the pile it lies on. */
 private over(h:Held){return this.how.rim&&h.y>.05&&h.reach>this.how.reach+.01?h.y+.012:Math.max(this.how.high,h.y+(this.how.clear&&h.y>0?.03:.1));}
 /** On the floor or near it, and held by the rim: they bend down for it with their boots planted. */
 private low(h:Held){return this.brisk&&!!this.how.rim&&h.y<.3&&this.over(h)>STAND;}
 private heave(h:Held){return this.how.rim?Math.max(LIFT,HEAVE*Math.abs(this.over(h)-h.y)/this.how.high):LIFT;}
 private level(y:number,by:number){this.y+=Math.sign(y-this.y)*Math.min(Math.abs(y-this.y),by);}
 /** They stand still and the piece comes to them, or goes from them on to the carrier. */
 private draw(h:Held,to:number,dt:number,gone=0){const pace=this.brisk?.95:this.how.rim?.6:DRAW,d=to-this.reach,s=Math.sign(d)*Math.min(Math.abs(d),pace*dt);this.reach+=s;const p=ahead(h,h.reach+gone-this.reach);this.x=p.x;this.z=p.z;return Math.abs(d)<=pace*dt;}
 private along(dt:number){
  const arm=Math.hypot(this.spread,this.how.reach);let left=SITE_WALK*dt;
  while(this.legs.length&&left>1e-6){
   const leg=this.legs[0],dx=leg.x-this.x,dz=leg.z-this.z,far=Math.hypot(dx,dz);let want=this.yaw;
   if(leg.yaw!==null)want=leg.yaw;else if(leg.along!==undefined)want=leg.along;else if(far>.05){const a=Math.atan2(dx,dz)+Math.PI/2,b=a+Math.PI;want=Math.abs(turn(a-this.yaw))<=Math.abs(turn(b-this.yaw))?a:b;}
   const off=turn(want-this.yaw),swing=Math.min(Math.abs(off)*arm,left*(far>.01?.6:1));this.yaw+=Math.sign(off)*swing/arm;left-=swing;
   const go=Math.min(far,left);if(far>1e-6){this.x+=dx/far*go;this.z+=dz/far*go;}left-=go;
   if(far-go>1e-6)return false;if(leg.yaw!==null&&Math.abs(off)*arm-swing>1e-6)return false;this.x=leg.x;this.z=leg.z;this.legs.shift();
  }
  return !this.legs.length;
 }
}
