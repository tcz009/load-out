import type * as T from 'three';
import {BANKSMAN,armsFor,nextSign,type Need,type Sign} from '../plant/banksman';
import {walkPhase} from '../barrier/mojo-motion';
import {STEPS,planWalk,type StepPoint,type WalkPlan} from '../render/crew-steps';
import type {CrewActor} from '../barrier/section-carry';
import {depth,machineBoxes,wrap,type Box,type Machine,type Pose,type Seat} from './flatbed-yard';
import type {Lorry} from './flatbed-load';
import {CELL_M} from './jim-spot';

/** A load this tall hides the way ahead once it is up (rules 9 and 63 of the rule book: a banksman, to the side, where the driver can see them). GUESS: the height. */
export const TALL=.75;
/** Room a person takes, and the room the machine has to leave before they set off. */
const BODY=.3,ROOM=.55,/** along from the edge of the lane: the load or the machine, whichever is wider */OFF=1.45,/** out from the bed */OUT=.62;
export interface Work{machine:Machine;pose:Pose;speed:number;steer:number;forks:number;seat:Seat|null;lorry:Lorry|null;/** which one */index:number;/** where along the bed the load is heading */z:number;/** half the load along the bed */half:number;need:Need|null}
const person=(p:StepPoint,room:number):Box=>({x:p.x,z:p.z,yaw:0,hw:room,hd:room,y0:0,y1:1.8,id:'banksman'});

/** They step in beside the bed only once the machine is square to it and this near; until then the lane is the driver's. GUESS: how near. */
const NEAR=3.2,SQUARE=.2;
/** Waits past the tail, outside every lane, where the driver sees them, and walks up and down the loading side of the lorry, always on the tail side of the load, and never into or in front of the machine. Plain maths. */
export class Banksman{
 at:StepPoint&{yaw:number};sign:Sign|null=null;gone=0;moving=false;private walk:WalkPlan|null=null;private time=0;private lorry=0;private steady=0;
 constructor(private readonly lorries:readonly Lorry[]){this.at={...this.home(0),yaw:-Math.PI/2};}
 private side(i:number){const l=this.lorries[i]!;return l.x-Math.max(l.state.W*CELL_M/2,l.board??0)-OUT;}
 /** Past the tail, out of everybody's way. */
 home(i:number):StepPoint{const l=this.lorries[i]!;return {x:this.side(i),z:-l.state.D*CELL_M/2-1.5};}
 /** Beside the lane of a load going on at `z`, on its tail side and never in the lane. */
 stand(i:number,z:number,half:number,hw:number):StepPoint{const home=this.home(i);return {x:home.x,z:Math.max(home.z,z-Math.max(half,hw)-OFF)};}
 get box():Box{return person(this.at,BODY);}
 private clear(to:StepPoint,w:Work):boolean{
  const boxes=machineBoxes(w.machine,w.pose,0,w.seat).map(b=>({...b,y0:0,y1:2})),n=Math.max(1,Math.ceil(Math.hypot(to.x-this.at.x,to.z-this.at.z)/.3));
  for(let i=1;i<=n;i++){const q=person({x:this.at.x+(to.x-this.at.x)*i/n,z:this.at.z+(to.z-this.at.z)*i/n},ROOM);if(boxes.some(b=>depth(q,b)>0))return false;}return true;
 }
 step(dt:number,w:Work):void{
  const wanted=!!w.lorry&&!!w.need,close=wanted&&w.need!.left<NEAR&&Math.abs(wrap(w.pose.heading-Math.PI/2))<SQUARE;if(wanted)this.lorry=w.index;
  const home=this.home(this.lorry),over=Math.abs(this.at.x-home.x)>.3,want=close?this.stand(this.lorry,w.z,w.half,w.machine.hw):home,far=Math.hypot(want.x-this.at.x,want.z-this.at.z);
  if(this.walk){
   this.time+=dt;const f=this.walk.at(this.time),was=this.at;
   // Something has come across: stand still until it has gone by.
   if(f.moving&&Math.hypot(f.x-was.x,f.z-was.z)>1e-5&&!this.clear({x:was.x+(f.x-was.x)*8,z:was.z+(f.z-was.z)*8},w)){this.time-=dt;this.moving=false;}
   else{this.at={x:f.x,z:f.z,yaw:f.yaw};this.gone=f.gone;this.moving=f.moving;if(this.time>=this.walk.seconds){this.walk=null;this.moving=false;}}
  }else{
   this.steady=far>.45?this.steady+dt:0;
   // Off the moment the place has settled, and only while there is a clear way.
   if(this.steady>.35&&this.clear(want,w)){this.steady=0;this.time=0;this.gone=0;const behind=Math.min(...this.lorries.map((_,i)=>this.home(i).z))-1.15;
    // To the other lorry it is round behind the tails, past Jim.
    this.walk=planWalk([{x:this.at.x,z:this.at.z},...(over?[{x:this.at.x,z:behind},{x:want.x,z:behind}]:[]),want],this.at.yaw,-Math.PI/2,STEPS.pace);}
  }
  const n=w.need;this.sign=wanted&&n&&!this.walk&&n.left<BANKSMAN.from?nextSign(n,this.sign):null;
 }
 pose(a:CrewActor,time:number,V:new(x:number,y:number,z:number)=>T.Vector3,still=false):void{
  a.root.position.set(this.at.x,0,this.at.z);a.root.rotation.set(0,this.at.yaw,0);
  // They face the machine, and it comes in facing the bed: its right is their left.
  if(this.sign){const [r,l]=armsFor(this.sign,still?.3:time,this.sign==='left'?-1:1);a.pose(walkPhase(this.gone),false,0,1,0,{hands:[new V(...r),new V(...l)]});}
  else a.pose(walkPhase(this.gone),this.moving,0,0);
 }
}
