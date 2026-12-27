import {proportionalDriveSpeed} from '../forklift/drive-input';
import {BED_TOP} from '../forklift/forklift-rigs';
import {MAST,wrapAngle,type ForkInput,type StillagePose} from '../plant/forklift-motion';
import {BATCHES,EXTERIOR_KEY,normalExterior,type Action,type ExteriorState} from './exterior-plan';
import {StationDrive,STATION,bayFor,stockFor,type StationSave,type StationVehicle} from './station-drive';

const {truckX,yardZ,endZ,followGap}=STATION;
const idle:ForkInput={throttle:0,steer:0,lift:0};
type Stage='collect'|'seal'|'haul'|'unload'|'finish'|'empty';
export type RecoverySave={version:1;stage:'parked'|Stage;returned:number;drive:StationSave};
const order=[...BATCHES].reverse();
const near=(p:StillagePose,target:StillagePose)=>p.y<.04&&Math.abs(p.x-target.x)<.65&&
 Math.abs(p.z-target.z)<.8&&Math.abs(wrapAngle(p.yaw))<.22;
const finite=(...values:number[])=>values.every(Number.isFinite);

/** Suspend the actual ten arrivals while the player works on the drawings. */
export function parkStation(d:StationDrive,s:ExteriorState):RecoverySave{
 return {version:1,stage:'parked',returned:0,drive:d.snapshot(s)};
}

/** One localStorage write keeps the replayable ledger and physical checkpoint together.
 * Existing readers replay only history. Never infer a rig from a legacy assist. */
export function saveStation(s:ExteriorState,recovery:RecoverySave|null,storage?:Pick<Storage,'setItem'>){
 const value=recovery?{...s,recovery}:s;
 try{
  (storage??localStorage).setItem(EXTERIOR_KEY,JSON.stringify(value));
  return true;
 }catch{return false;}
}
export function readStation(storage?:Pick<Storage,'getItem'>){
 let raw;
 try{raw=JSON.parse((storage??localStorage).getItem(EXTERIOR_KEY)??'null');}catch{raw=null;}
 const state=normalExterior(raw);
 const recovery:RecoverySave|null=raw?.recovery??null;
 return {state,recovery:RecoveryDrive.matches(state,recovery)?recovery:null};
}

export class RecoveryDrive extends StationDrive{
 stage:Stage='collect';
 private feedback=0;
 private contact='';
 private awaitingCommit=false;

 static matches(s:ExteriorState,c:RecoverySave|null):c is RecoverySave{
  if(c?.version!==1||s.phase==='complete'||s.phase==='delivery'||c.returned!==s.returned.length||
   s.delivered.length!==10||s.returned.some((b,i)=>b!==order[i])||s.history.some(a=>a.type==='assist'||a.type==='assist-return'))return false;
  const q=c.drive,k=c.stage;
  if(!q||q.version!==3||q.transport!=='yard'||q.delivered!==10||q.activeTag!==order[c.returned]||
   q.returning||q.closing!==null||q.done!==(k==='parked'))return false;
  if(k==='parked'){
   if(c.returned||s.banksmanReady||q.board!==0)return false;
  }else if(s.phase!=='return'||!['collect','seal','haul','unload','finish','empty'].includes(k))return false;
  try{
   const d=new RecoveryDrive(s,q);
   if(!d.valid(q))return false;
   const p=q.fork.pose,h=q.fork.hold,t=q.truck,r=q.cargo;
   if(!finite(p.heading,p.tilt,p.shift,p.roll,h.x,h.yaw,h.z,t.heading,t.roll,t.steer,t.speed,p.speed,p.steer)||
    !BATCHES.every(b=>finite(q.racks[b].yaw,q.racks[b].pitch??0)))return false;
   if(k==='empty'&&(!c.returned||s.banksmanReady))return false;
   if(k!=='empty'&&k!=='parked'&&k!=='collect'&&!s.banksmanReady)return false;
   if(!s.banksmanReady&&q.board!==0)return false;
   if(Math.abs(t.heading)>.161||Math.abs(t.x-truckX)>.551||Math.abs(p.shift)>MAST.shift||
    p.tilt>MAST.back||p.tilt< -MAST.forward)return false;
   if((k==='collect'||k==='seal'||k==='parked')&&Math.abs(t.z-endZ)>.021)return false;
   if((k==='unload'||k==='finish')&&Math.abs(t.z-yardZ)>.001)return false;
   if((q.fork.carrying||k==='collect'&&q.loaded)&&q.board!==1)return false;
   if((k==='empty'||k==='haul')&&q.board!==0)return false;
   if((k==='seal'||k==='haul')&&!q.loaded)return false;
   if((q.loaded||q.fork.carrying)&&(!s.banksmanReady||k==='finish'||q.fork.carrying&&q.loaded))return false;
   const same=(a:StillagePose,b:StillagePose)=>Math.hypot(a.x-b.x,a.z-b.z,a.y-b.y,a.yaw-b.yaw,(a.pitch??0)-(b.pitch??0))<1e-5;
   if(!same(q.racks[q.activeTag],r)||q.fork.carrying&&!same(d.forklift.carried(),r))return false;
   if(q.loaded){
    const support=d.forklift.support(r,[d.deck()]);
    if(support.blocked||support.id!=='ds35-deck'||Math.abs(r.y-BED_TOP)>.001)return false;
   }
   if(!q.loaded&&!q.fork.carrying&&r.y>.001)return false;
   if(k==='finish'&&(!near(r,stockFor(q.activeTag))||p.z>=r.z-3.55))return false;
   return BATCHES.every(b=>s.returned.includes(b)?near(q.racks[b],stockFor(b)):
    b===q.activeTag&&s.banksmanReady||near(q.racks[b],bayFor(b)));
  }catch{return false;}
 }
 static resume(s:ExteriorState,c:RecoverySave|null){
  if(s.phase!=='return'||!this.matches(s,c))return null;
  const d=new RecoveryDrive(s,c.drive);
  d.done=false;
  d.stage=c.stage==='parked'?'collect':c.stage;
  return d;
 }
 checkpoint(s:ExteriorState):RecoverySave{
  return {version:1,stage:this.stage,returned:s.returned.length,drive:this.snapshot(s)};
 }
 override vehicle(_s:ExteriorState):StationVehicle{
  if(this.done)return 'done';
  if(this.stage==='haul'||this.stage==='empty')return 'truck';
  return this.stage==='unload'||this.stage==='finish'?'yard':'arena';
 }
 override canSpot(s:ExteriorState){return this.stage==='collect'&&!s.banksmanReady;}
 override canDrive(s:ExteriorState,selected:boolean){
  if(this.done||s.phase!=='return'||this.awaitingCommit)return false;
  if(this.stage==='empty')return true;
  if(!selected||!s.banksmanReady)return false;
  if(this.stage==='haul')return this.truck.z>yardZ+.001;
  return (this.stage==='collect'||this.stage==='unload')&&this.board===1;
 }
 override pocket(s:ExteriorState){
  return !this.forklift.carrying&&(this.stage==='collect'&&!this.loaded||this.stage==='unload')?
   this.forklift.entry(this.cargo):null;
 }
 override prompt(s:ExteriorState,selected:boolean){
  const tag=this.activeTag;
  if(this.stage==='empty')return 'Drive the empty van back to the arena for tag '+tag+'.';
  if(!selected)return 'Select arena tag '+tag+'.';
  if(!s.banksmanReady)return 'Confirm the game ready marker for tag '+tag+'.';
  if(this.stage==='seal'||this.stage==='finish')return 'Closing the van board…';
  if(this.stage==='haul')return this.truck.z<=yardZ+.001?'Waiting for the F25 to stop.':'Reverse the loaded van to the yard. The F25 moves with you.';
  if(this.board<1)return 'Opening the van board…';
  const cue=this.pocketCue(s);if(cue)return cue;
  if(this.stage==='collect'){
   if(this.loaded){
    if(this.localGap>followGap+.65)return 'Return to the clear mark behind the van.';
    if(Math.abs(this.forklift.pose.x-this.truck.x)>=.38||Math.abs(this.forklift.pose.heading)>=.12)return 'Line up with the centre stripe behind the van.';
    return 'Tag on deck. Back to the clear mark, lower forks and stop.';
   }
   if(this.forklift.carrying)return 'Take tag '+tag+' to the van deck · '+this.distance(this.truck.x,this.truck.z-2);
   return 'Collect arena rack '+tag+' · '+this.distance(this.cargo.x,this.cargo.z);
  }
  if(this.loaded)return 'Pick up tag '+tag+' from the van deck.';
  if(this.forklift.carrying){
   const target=stockFor(tag);
   return 'Return tag '+tag+' to the gold yard pad · '+this.distance(target.x,target.z);
  }
  return near(this.cargo,stockFor(tag))?'Back clear of the yard rack and stop.':'Pick the rack back up and match yard pad '+tag+'.';
 }
 private distance(x:number,z:number){
  const p=this.forklift.carrying?this.cargo:this.forklift.pose;
  return Math.hypot(x-p.x,z-p.z).toFixed(1)+' m';
 }
 /** The loaded trip preserves the exact deck-local transform. On the empty
  * trip the F25 stays put until the player drives around the stored rack. */
 private convoy(input:ForkInput,dt:number){
  const empty=this.stage==='empty',t=this.truck,r=this.cargo;
  // Allow the player to back away from a side contact in either direction.
  const throttle=input.throttle;
  t.speed=proportionalDriveSpeed(t.speed,throttle,dt,1.8,4,2.35,1.18,!!input.creep);
  t.steer+=(input.steer-t.steer)*Math.min(1,dt*5);
  const sin=Math.sin(t.heading),cos=Math.cos(t.heading);
  const z=Math.max(yardZ,Math.min(endZ,t.z+t.speed*cos*dt));
  const run=z-t.z,x=t.x+run*sin/cos,heading=Math.max(-.16,Math.min(.16,t.heading+run*t.steer*.12));
  if(Math.abs(x-truckX)>.55||this.truckBlocked(x,z,heading)||!empty&&
    (z-this.forklift.pose.z<6.15||run>0&&this.localGap>followGap+1.2)){
   this.issue='Convoy held at the lane edge or an obstruction.';t.speed=0;
  }else{
   if(!empty){
    const a=heading-t.heading,c=Math.cos(a),sn=Math.sin(a),dx=r.x-t.x,dz=r.z-t.z;
    this.cargo={...r,x:x+c*dx+sn*dz,z:z-sn*dx+c*dz,yaw:r.yaw+a};
   }
   t.x=x;t.z=z;t.heading=heading;t.roll+=run/.38;this.motion+=Math.abs(run);
  }
  if(empty){
   if(t.z<=yardZ&&t.speed<0)t.speed=0;
   if(t.z>=endZ-.0001){t.speed=0;this.stage='collect';}
   return;
  }
  if(t.z<=yardZ+.0001||t.z>=endZ&&t.speed>0)t.speed=0;
  this.follow(dt);
  if(t.z<=yardZ+.0001&&Math.abs(this.localGap-followGap)<.17&&Math.abs(this.forklift.pose.speed)<.06)this.stage='unload';
 }
 override step(s:ExteriorState,selected:boolean,input:ForkInput,dt:number):Action|null{
  if(this.done||this.awaitingCommit||s.phase!=='return'||order[s.returned.length]!==this.activeTag)return null;
  dt=Math.min(.05,Math.max(0,dt));this.issue='';this.event='';this.followInput=idle;
  if(this.stage==='empty'){this.convoy(input,dt);return null;}
  if(!selected||!s.banksmanReady)return null;
  if(this.stage==='haul'){this.convoy(input,dt);return null;}
  if(this.stage==='seal'||this.stage==='finish'){
   this.updateBoard(false,dt);
   if(this.board>0)return null;
   if(this.stage==='seal'){this.stage='haul';return null;}
   this.awaitingCommit=true;
   return {type:'return',batch:this.activeTag,bay:this.activeTag};
  }
  if(this.board<1){this.updateBoard(true,dt);return null;}
  const m=this.forklift,p=m.pose,x=p.x,z=p.z;
  m.bump=null;
  const result=m.step(input,dt,this.solids(),[this.deck()],this.cargo);
  if(result.stillage)this.cargo=result.stillage;
  this.event=result.event??'';this.motion+=Math.hypot(p.x-x,p.z-z);
  this.feedback=Math.max(0,this.feedback-dt);
  if(m.bump){this.contact='Movement blocked by '+m.bump+'.';this.feedback=1.6;}
  this.issue=result.issue??(this.feedback?this.contact:'');
  if(result.event==='pickup')this.loaded=false;
  if(result.event==='drop')this.loaded=Math.abs(this.cargo.y-BED_TOP)<.03;
  if(m.carrying||Math.abs(p.speed)>=.001)return null;
  if(this.stage==='collect'&&this.loaded&&this.localGap>=followGap-.1&&this.localGap<=followGap+.65&&Math.abs(p.x-this.truck.x)<.38&&
    Math.abs(p.heading)<.12&&p.fork<.32)this.stage='seal';
  if(this.stage==='unload'&&!this.loaded&&near(this.cargo,stockFor(this.activeTag))&&p.z<this.cargo.z-3.55)this.stage='finish';
  return null;
 }
 /** Advance only after the existing reducer has accepted the one matching return. */
 acceptReturn(s:ExteriorState){
  if(!this.awaitingCommit||s.returned.at(-1)!==this.activeTag)return;
  this.awaitingCommit=false;
  if(s.phase==='complete'){this.done=true;return;}
  this.activeTag=order[s.returned.length];this.stage='empty';this.feedback=0;
 }
}
