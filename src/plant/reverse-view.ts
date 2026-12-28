import type {CargoProfile} from './forklift-motion';
/** Looking the way you travel when a tall load is in front of you. Any job on
 * the shared forklift can use it: feed it how far the machine moved, and it says
 * how far the view has come round and which way the stick steers. */
/** Eye height in the seat. Anything that stands higher than this on the forks cannot be seen past. */
export const EYE=1.86;
export const cannotSeePast=(cargo:CargoProfile,fork:number)=>fork-cargo.slab+cargo.loaded>EYE;
/** Metres back before the view turns, the same while shunting at a mark, and metres forward before it comes back. */
export const TURN_VIEW={after:1.2,shunt:3.5,forward:.35,seconds:.95,centred:.12} as const;
const smooth=(u:number)=>u*u*(3-2*u);
export class ReverseView{
 /** Going backwards for long enough to look that way. */
 on=false;
 private run=0;private u=0;private way:1|-1=1;
 /** 0 looking forwards, 1 looking back. */
 get turn(){return smooth(this.u);}
 /** 1: stick right steers right. -1 once the view has turned, so stick right still sends it to the right of the picture. */
 get sense(){return this.way;}
 /** One step of driving. `tall`: something on the forks they cannot see past, in a view that turns. */
 drive(dt:number,speed:number,tall:boolean,stick:number,shunting=false){
  if(!tall){this.on=false;this.run=0;}
  else{
   // Metres gone one way without a change of mind. Standing still changes nothing.
   const d=speed*dt;if(d*this.run<0&&Math.abs(speed)>.05)this.run=0;this.run+=d;
   if(!this.on&&this.run<-(shunting?TURN_VIEW.shunt:TURN_VIEW.after))this.on=true;else if(this.on&&this.run>TURN_VIEW.forward)this.on=false;
  }
  // A bend being steered now is finished the way it was started. The new sense
  // only counts from the next time the stick is let back to the middle.
  if(Math.abs(stick)<TURN_VIEW.centred)this.way=this.on?-1:1;
 }
 /** One picture. */
 look(dt:number,cut=false){const to=this.on?1:0,by=dt/TURN_VIEW.seconds;this.u=cut?to:this.u<to?Math.min(to,this.u+by):Math.max(to,this.u-by);}
 reset(){this.on=false;this.run=this.u=0;this.way=1;}
}
