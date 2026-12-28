import {ForkliftMotion,F25,wrapAngle,stillageSolids,penetration,type CargoProfile,type ForkInput,type StillagePose,type Solid,type Support,type ForkliftSave} from '../plant/forklift-motion';
import {proportionalDriveSpeed} from '../forklift/drive-input';
import {FLEET_BED_TOP as BED_TOP,DROPSIDE_TRAVEL_SEC} from '../forklift/flatbed-sizes';
import {BATCHES,crossingFor,type Action,type Batch,type ExteriorState} from './exterior-plan';

/** Fictional game carrier and existing native virtual extended-fork fitting.
 * PED GLB 2.30 x .971 x 1.2162; measured outer feet and open centre channels.
 * This is game art/physics only, not a real machinery specification. */
export const PED_CARGO:CargoProfile={hx:1.15,hz:.486,slab:.148,height:1.217,loaded:1.217,foot:.048,footX:1.06,footZ:.40,tineAt:.29,channelBottom:0,channelWalls:[[-1.06,.028],[1.06,.028]],engageMin:.83,engageMax:1.16,forkTip:3.30};
export const STATION={truckX:-18.3,yardZ:-5.2,endZ:8.2,crossZ:0,deckHalfX:1.25,deckHalfZ:2.5,stockZ:-9.5,forkZ:-13.05,bayZ:3.0,bayRowPitch:9,bayFirstZ:-1.2,baySide:4.5,approachLead:5.6,followGap:6.85,heading:0};
const {truckX,yardZ,endZ,crossZ,deckHalfX,deckHalfZ,stockZ,forkZ,bayZ,followGap}=STATION;
export function stockFor(batch:Batch):StillagePose{return {x:truckX,z:stockZ-BATCHES.indexOf(batch)*7.6,y:0,yaw:0};}
export function bayFor(batch:Batch):StillagePose{const i=BATCHES.indexOf(batch);return {x:truckX+(i%2?STATION.baySide:-STATION.baySide),z:STATION.bayFirstZ-i*STATION.bayRowPitch,y:0,yaw:0};}
/** One uniquely numbered virtual row per bay, alternating sides. Never
 * oppose another already occupied rack in the same turning envelope. */
export function approachFor(batch:Batch){return {x:truckX,z:bayFor(batch).z+STATION.approachLead};}
export const stationSouth=Math.min(stockFor('10').z,bayFor('10').z)-8;
const yardMin=stationSouth;
const IDLE:ForkInput={throttle:0,steer:0,lift:0};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Exact native DS35 fitted source Tailboard dimensions and its own Operate
 * keyframe. We deliberately do not fold beyond the clip into the rear trim. */
export const BOARD_ANGLE=-2*Math.atan2(.8747889399528503,.48450422286987305);
const SX=2.5/(1.978+.095),SY=1.07/.89,SZ=5/(3.52+.18);
export function rearBoardEnvelope(progress:number){
 const a=BOARD_ANGLE*clamp(progress,0,1),c=Math.cos(a),s=Math.sin(a),ys:number[]=[],zs:number[]=[];
 for(const y of [.003,.453])for(const z of [-.0445,.0445]){
  ys.push(BED_TOP+SY*(y*c-z*s));
  zs.push(-deckHalfZ+SZ*(y*s+z*c));
 }
 return {hx:1.07*SX,z0:Math.min(...zs),z1:Math.max(...zs),y0:Math.min(...ys),y1:Math.max(...ys)};
}
export type StationVehicle='yard'|'truck'|'arena'|'hold'|'done';
export type StationTruck={x:number;z:number;heading:number;speed:number;steer:number;roll:number};
export type ReturnStage='back'|'turn1'|'turn2'|'align';
export type StationSave={version:3;transport:ExteriorState['transport'];delivered:number;fork:ForkliftSave;truck:StationTruck;cargo:StillagePose;loaded:boolean;done:boolean;arenaReady:boolean;board:number;closing:'load'|'deliver'|null;activeTag:Batch;returning:boolean;returnStage:ReturnStage;returnLane:number;turnAngle:number;racks:Record<Batch,StillagePose>};
export class StationDrive{
 /** One persistent native F25, including while the player is driving the van. */
 readonly forklift=new ForkliftMotion(truckX,forkZ,0,PED_CARGO);
 readonly truck:StationTruck={x:truckX,z:yardZ,heading:0,speed:0,steer:0,roll:0};
 readonly racks=Object.fromEntries(BATCHES.map(b=>[b,stockFor(b)])) as Record<Batch,StillagePose>;
 activeTag:Batch='01';returning=false;returnStage:ReturnStage='back';returnLane=truckX;turnAngle=1.15;
 get cargo(){return this.racks[this.activeTag];}
 set cargo(v:StillagePose){this.racks[this.activeTag]=v;}
 loaded=false;done=false;arenaReady=false;board=0;closing:'load'|'deliver'|null=null;issue='';event='';motion=0;
 followInput:ForkInput=IDLE;
 private contactNote='';private contactTime=0;
 constructor(s:ExteriorState,saved?:StationSave|null){
  this.forklift.pose.fork=PED_CARGO.slab-.004;
  if(saved?.version===3&&saved.transport===s.transport&&saved.delivered===s.delivered.length&&this.valid(saved)){
   this.forklift.restore(saved.fork);Object.assign(this.truck,saved.truck,{speed:0,steer:0});this.activeTag=saved.activeTag;for(const b of BATCHES)this.racks[b]={...saved.racks[b]};this.returning=saved.returning;this.returnStage=saved.returnStage;this.returnLane=saved.returnLane;this.turnAngle=saved.turnAngle;this.cargo={...saved.cargo};this.loaded=saved.loaded;this.done=saved.done;this.arenaReady=saved.arenaReady;this.board=saved.board;this.closing=saved.closing;return;
  }
  // Existing button-era saves retain their validated ledger, resuming at its
  // declared checkpoint rather than retroactively awarding physical work.
  if(s.delivered.length){this.done=true;this.truck.z=endZ;this.cargo={x:truckX,z:bayZ,y:0,yaw:0};this.forklift.pose.z=bayZ-3.9;return;}
  if(s.transport!=='yard'){this.loaded=true;this.truck.z=s.transport==='crossing'?crossZ:s.transport==='stadium'?endZ:yardZ;this.cargo=this.bedCargo();this.forklift.pose.z=this.truck.z-followGap;this.arenaReady=s.transport==='stadium';}
 }
 protected valid(q:StationSave){
  const v=q.fork,p=v?.pose,h=v?.hold;
  return !!p&&!!h&&typeof v.carrying==='boolean'&&Object.values(p).every(n=>typeof n==='number'&&Number.isFinite(n))&&Object.values(h).every(n=>typeof n==='number'&&Number.isFinite(n))&&p.x>=-26&&p.x<=-11&&p.z>=yardMin&&p.z<=15.8&&p.fork>=F25.minTop&&p.fork<=F25.maxTop&&!!q.truck&&Object.values(q.truck).every(n=>typeof n==='number'&&Number.isFinite(n))&&q.truck.x>=truckX-.7&&q.truck.x<=truckX+.7&&q.truck.z>=yardZ-.6&&q.truck.z<=endZ+.05&&!!q.cargo&&Object.values(q.cargo).every(n=>typeof n==='number'&&Number.isFinite(n))&&q.cargo.x>=-26&&q.cargo.x<=-11&&q.cargo.z>=yardMin&&q.cargo.z<=15.8&&q.cargo.y>=0&&q.cargo.y<2.2&&typeof q.loaded==='boolean'&&typeof q.done==='boolean'&&typeof q.arenaReady==='boolean'&&Number.isFinite(q.board)&&q.board>=0&&q.board<=1&&(q.closing===null||q.closing==='load'||q.closing==='deliver')&&BATCHES.includes(q.activeTag)&&typeof q.returning==='boolean'&&['back','turn1','turn2','align'].includes(q.returnStage)&&Number.isFinite(q.returnLane)&&Number.isFinite(q.turnAngle)&&!!q.racks&&BATCHES.every(b=>{const r=q.racks[b];return !!r&&Object.values(r).every(n=>typeof n==='number'&&Number.isFinite(n))&&r.x>=-26&&r.x<=-11&&r.z>=yardMin&&r.z<=15.8&&r.y>=0&&r.y<2.2;});
 }
 snapshot(s:ExteriorState):StationSave{return {version:3,transport:s.transport,delivered:s.delivered.length,activeTag:this.activeTag,returning:this.returning,returnStage:this.returnStage,returnLane:this.returnLane,turnAngle:this.turnAngle,racks:Object.fromEntries(BATCHES.map(b=>[b,{...this.racks[b]}])) as Record<Batch,StillagePose>,fork:this.forklift.save(),truck:{...this.truck},cargo:{...this.cargo},loaded:this.loaded,done:this.done,arenaReady:this.arenaReady,board:this.board,closing:this.closing};}
 tag(_s:ExteriorState):Batch{return this.activeTag;}
 get localGap(){return this.truck.z-this.forklift.pose.z;}
 get arrived(){return this.arenaReady;}
 private settleArena(){if(this.truck.z>=endZ-.02&&Math.abs(this.localGap-followGap)<.17&&Math.abs(this.forklift.pose.speed)<.06)this.arenaReady=true;}
 vehicle(s:ExteriorState):StationVehicle{
  if(this.done)return 'done';if(this.returning)return 'truck';if(s.transport==='crossing')return 'hold';
  if(s.transport==='flatbed'||s.transport==='stadium'&&!this.arrived)return 'truck';
  return s.transport==='stadium'?'arena':'yard';
 }
 private bedCargo():StillagePose{return {x:this.truck.x,z:this.truck.z-1.98,y:BED_TOP,yaw:0};}
 deck():Support{return {id:'ds35-deck',x:this.truck.x,z:this.truck.z,hx:deckHalfX,hz:deckHalfZ,yaw:this.truck.heading,y:BED_TOP,label:'van deck'};}
 private localSolid(id:string,lx:number,lz:number,hx:number,hz:number,y0:number,y1:number):Solid{const t=this.truck,c=Math.cos(t.heading),s=Math.sin(t.heading);return {id,x:t.x+lx*c+lz*s,z:t.z-lx*s+lz*c,hx,hz,yaw:t.heading,y0,y1};}
 solids():Solid[]{
  const b=rearBoardEnvelope(this.board);
  return [
   this.localSolid('van deck',0,0,deckHalfX,deckHalfZ,0,BED_TOP-.012),
   this.localSolid('van cab',0,deckHalfZ+1.25,deckHalfX,1.25,0,3.2),
   this.localSolid('van rear trim',0,-2.59,1.30,.10,.59,.99),
   this.localSolid('native tailboard',0,(b.z0+b.z1)/2,b.hx,(b.z1-b.z0)/2,b.y0,b.y1),
   this.localSolid('left sideboard',-1.29,0,.055,2.48,BED_TOP,1.62),
   this.localSolid('right sideboard',1.29,0,.055,2.48,BED_TOP,1.62),
   {id:'west apron edge',x:-26.5,z:(yardMin+16)/2,hx:.5,hz:(16-yardMin)/2},
   {id:'east apron edge',x:-11,z:(yardMin+16)/2,hx:.5,hz:(16-yardMin)/2},
   {id:'yard end',x:-18.7,z:yardMin,hx:8,hz:.35},
   {id:'arena end',x:-18.7,z:16.1,hx:8,hz:.35},
   ...BATCHES.filter(b=>b!==this.activeTag||this.returning).flatMap(b=>stillageSolids(this.racks[b],PED_CARGO).map(o=>({...o,id:'tag '+b+' stock'})))
  ];
 }
 /** Observed pocket state for this fictional game HUD; the same authoritatively
  * checked engagement that governs a real game pickup. No added auto-movement. */
 pocket(s:ExteriorState){
  const v=this.vehicle(s),m=this.forklift;
  return !m.carrying&&(v==='yard'&&!this.loaded||v==='arena'&&this.loaded)?m.entry(this.cargo):null;
 }
 protected pocketCue(s:ExteriorState){
  const e=this.pocket(s);if(!e||!e.square||Math.abs(e.level)>.13||e.inserted<.05)return '';
  if(e.inserted>=PED_CARGO.engageMax)return 'Game pocket overshot · ease back towards the ready indicator.';
  if(e.engaged)return 'Game pocket READY · release the stick, then lift.';
  return 'Game pocket approach · creep towards the ready indicator.';
 }
 canSpot(s:ExteriorState){const v=this.vehicle(s);return !this.done&&!this.closing&&(v==='yard'||v==='arena');}
 canDrive(s:ExteriorState,tagSelected:boolean){
  const v=this.vehicle(s);if(this.returning)return this.truck.z>yardZ+.02&&this.board<.001;return v==='truck'&&this.truck.z<endZ-.02&&this.board<.001||
   (v==='yard'||v==='arena')&&s.banksmanReady&&tagSelected&&!this.closing&&this.board>=.999;
 }
 prompt(s:ExteriorState,tagSelected:boolean){
  switch(this.vehicle(s)){
   case 'done':return 'Tag '+(s.delivered.at(-1)??this.tag(s))+' physically unloaded. '+(s.delivered.length<10?'Return the empty van and same F25 to collect the next tag.':'All ten physical arrivals complete.');
   case 'hold':return 'Crossing marker: van stopped. Same forklift follows in the service lane. Confirm game hold.';
   case 'truck':
    if(this.returning)return this.truck.z>yardZ+.02?'Reverse the empty DS35 to the yard. Your same F25 returns beside it.':'Van back in yard. Wait for the same F25 to reach the next physical tag.';
    if(this.truck.z>=endZ-.02)return 'Van parked. Wait for the same forklift to finish following and stop.';
    return this.truck.z<crossZ&&s.transport==='flatbed'&&crossingFor(this.tag(s))?'Drive the loaded DS35 to the marker; your F25 follows.':'Drive the loaded DS35 to the arena bay; your F25 follows.';
   case 'yard':case 'arena':{
    const v=this.vehicle(s),f=this.forklift;
    if(!tagSelected)return 'Select the next tagged stillage.';
    if(!s.banksmanReady)return v==='yard'?'Ask the game banksman for the ready marker.':'Same forklift at the arena. Confirm ready marker.';
    if(this.closing)return 'Plant clear. The native rear board is closing.';
    if(this.board<.999)return 'Native rear board opening. Wait for the marked clear position.';
    const pocketCue=this.pocketCue(s);if(pocketCue)return pocketCue;
    if(v==='yard'){
     if(this.loaded)return 'Load on van deck. Reverse the F25 to the clear mark; lower forks and stop.';
     if(f.carrying)return 'Raise the stillage over the rear deck; drive in and lower onto the marked bay.';
     return 'Line up the fitted game forks with the tagged carrier and lift it.';
    }
    if(f.carrying)return 'Match the gold game approach stripe, then line up with the lit bay '+this.activeTag+'.';
    if(this.loaded)return 'Raise forks to the tagged rear deck stillage and lift it clear.';
    return 'Load staged. Reverse the F25 clear and stop.';
   }
  }
 }
 protected updateBoard(open:boolean,dt:number){const q=dt/DROPSIDE_TRAVEL_SEC;this.board=clamp(this.board+(open?q:-q),0,1);}
 protected follow(dt:number){
  const p=this.forklift.pose,oldX=p.x,oldZ=p.z,targetZ=this.truck.z-followGap,dz=targetZ-p.z,dx=this.truck.x-p.x;
  const demand=clamp(this.truck.speed+dz*1.5,-1.4,2.65);
  const desired=Math.atan2(clamp(dx*.6,-.32,.32)*Math.sign(demand||1),1),err=wrapAngle(desired-p.heading);
  const speed=Math.abs(dz)<.045&&Math.abs(this.truck.speed)<.04?0:demand;
  const steer=speed?clamp(-err*Math.sign(speed)*3.2,-1,1):0;
  this.followInput={throttle:clamp(speed/(speed>=0?F25.forward:F25.reverse),-1,1),steer,lift:Math.abs(p.fork-.22)>.025?clamp((.22-p.fork)*5,-1,1):0};
  // Existing F25 swept motion, not a pose tween. No contact bypass or
  // substitution: the same object retains its roll, operator and mast.
  const r=this.forklift.step(this.followInput,dt,this.solids(),[this.deck()],this.cargo);
  if(r.event==='bump')this.issue='Following plant stopped at a virtual obstruction.';
  this.motion+=Math.hypot(p.x-oldX,p.z-oldZ);
 }
 protected truckBlocked(x:number,z:number,yaw:number){
  const box={x:x+Math.sin(yaw)*1.1,z:z+Math.cos(yaw)*1.1,hx:1.35,hz:3.7,yaw};
  return BATCHES.some(b=>b!==this.activeTag||this.returning?penetration(box,{...this.racks[b],hx:PED_CARGO.hx,hz:PED_CARGO.hz})>.012:false);
 }
 startReturn(s:ExteriorState){
  if(!this.done||s.delivered.length>=BATCHES.length||s.phase!=='delivery')return false;
  this.done=false;this.returning=true;this.returnStage='back';this.returnLane=this.forklift.pose.x;this.turnAngle=clamp(1.495+(Math.abs(this.returnLane-truckX)-4.5)/4.5,.85,1.75);this.event='return-start';this.contactNote='';this.contactTime=0;return true;
 }
 private driveReturn(s:ExteriorState,input:ForkInput,dt:number){
  const t=this.truck,p=this.forklift.pose,next=BATCHES[s.delivered.length]!,stock=stockFor(next),oldX=p.x,oldZ=p.z;
  t.steer+=(clamp(input.steer,-1,1)-t.steer)*Math.min(1,dt*5);t.speed=proportionalDriveSpeed(t.speed,Math.min(0,input.throttle),dt,1.9,4,0,2.2,false);
  const nx=t.x+Math.sin(t.heading)*t.speed*dt,nz=clamp(t.z+Math.cos(t.heading)*t.speed*dt,yardZ,endZ),nh=clamp(t.heading+t.speed*t.steer*.1*dt,-.13,.13);
  if(Math.abs(nx-truckX)>.5||this.truckBlocked(nx,nz,nh)){this.issue='The empty van has reached the marked return lane edge.';t.speed=0;}
  else{const run=nz-t.z;t.z=nz;t.x=nx;t.heading=nh;t.roll+=run/.38;this.motion+=Math.abs(run);}
  if(t.z<=yardZ+.0001)t.speed=0;
  const side=Math.sign(this.returnLane-truckX)||1,target=stock.z-.85;
  let u:ForkInput=IDLE;
  if(this.returnStage==='back'){
   // The staged rack is north of the already cleared plant. Back down the
   // side lane before coming round behind the next real stock rack.
   const dz=p.z-target,spd=-clamp(dz*1.5,0,1.65),err=wrapAngle(Math.atan2(clamp((this.returnLane-p.x)*-.6,-.22,.22),1)-p.heading);
   u={throttle:spd/F25.reverse,steer:clamp(err*3.1,-1,1),lift:Math.abs(p.fork-.144)>.015?clamp((.144-p.fork)*6,-1,1):0};
   if(dz<.075&&Math.abs(p.speed)<.07){this.returnStage='turn1';}
  }else if(this.returnStage==='turn1'||this.returnStage==='turn2'){
   const goal=this.returnStage==='turn1'?side*this.turnAngle:0,err=wrapAngle(goal-p.heading);
   if(Math.abs(err)<.035){this.returnStage=this.returnStage==='turn1'?'turn2':'align';}
   u={throttle:-.72,steer:clamp(err*4,-1,1),lift:0};
  }else{
   // Finish the actual arc and brake. No coordinate overwrite. Any small
   // final alignment is the player's own next virtual loading manoeuvre.
   u=IDLE;
  }
  this.followInput=u;const r=this.forklift.step(u,dt,this.solids(),[],null);
  if(r.event==='bump')this.issue='Returning forklift stopped at a virtual contact.';
  this.motion+=Math.hypot(p.x-oldX,p.z-oldZ);
  if(this.returnStage==='align'&&Math.abs(p.speed)<.06&&t.z<=yardZ+.02){
   this.activeTag=next;this.returning=false;this.loaded=false;this.arenaReady=false;this.board=0;this.closing=null;this.event='next-stock-ready';
  }
 }
 private driveTruck(s:ExteriorState,input:ForkInput,dt:number):Action|null{
  const t=this.truck,tag=this.tag(s),hasMarker=!!crossingFor(tag),limit=s.transport==='flatbed'&&hasMarker?crossZ:endZ;
  if(t.z>=limit-1e-5){t.speed=0;this.follow(dt);if(s.transport==='stadium')this.settleArena();if(s.transport==='flatbed')return {type:'travel',batch:tag,bay:tag};return null;}
  const u=this.canDrive(s,true)?input:IDLE;t.steer+=(clamp(u.steer,-1,1)-t.steer)*Math.min(1,dt*5);
  // Limit the convoy if the same empty plant is still catching up. Reversing
  // cannot close the actual game gap through the forklift.
  const fwd=this.localGap>followGap+1.2?.7:2.35;
  t.speed=proportionalDriveSpeed(t.speed,u.throttle,dt,1.8,4,fwd,1.2,!!u.creep);
  const c=Math.cos(t.heading),sin=Math.sin(t.heading),dx=this.cargo.x-t.x,dz=this.cargo.z-t.z,lx=dx*c-dz*sin,lz=dx*sin+dz*c,localYaw=this.cargo.yaw-t.heading;
  const nextZ=t.z+c*t.speed*dt,nextX=t.x+sin*t.speed*dt,nextHeading=clamp(t.heading+t.speed*t.steer*.12*dt,-.16,.16);
  if(Math.abs(nextX-truckX)>.55||nextZ-this.forklift.pose.z<6.15||this.truckBlocked(nextX,nextZ,nextHeading)){this.issue='Convoy waiting in its marked game lane.';t.speed=0;}
  else{const run=clamp(nextZ,yardZ-.3,limit)-t.z;t.z=clamp(nextZ,yardZ-.3,limit);t.x=nextX;t.heading=nextHeading;t.roll+=run/.38;this.motion+=Math.abs(run);}
  this.cargo={x:t.x+lx*Math.cos(t.heading)+lz*Math.sin(t.heading),z:t.z-lx*Math.sin(t.heading)+lz*Math.cos(t.heading),y:BED_TOP,yaw:localYaw+t.heading};
  if(t.z>=limit-1e-5)t.speed=0;
  this.follow(dt);if(s.transport==='stadium')this.settleArena();
  if(t.z>=limit-1e-5&&s.transport==='flatbed')return {type:'travel',batch:tag,bay:tag};
  return null;
 }
 step(s:ExteriorState,selected:boolean,input:ForkInput,dt:number):Action|null{
  dt=clamp(dt,0,.05);const v=this.vehicle(s),tag=this.tag(s);this.issue='';this.event='';this.contactTime=Math.max(0,this.contactTime-dt);
  if(v==='done')return null;if(this.returning){this.driveReturn(s,input,dt);return null;}if(v==='hold'){this.follow(dt);return null;}if(v==='truck')return this.driveTruck(s,input,dt);
  this.followInput=IDLE;
  if(this.closing){this.updateBoard(false,dt);if(this.board>0)return null;const action=this.closing;this.closing=null;if(action==='deliver')this.done=true;return {type:action,batch:tag,bay:tag};}
  if(!s.banksmanReady||!selected)return null;
  if(this.board<1){this.updateBoard(true,dt);return null;}
  const m=this.forklift,oldX=m.pose.x,oldZ=m.pose.z;
  const track=v==='arena'||!this.loaded||m.carrying;
  m.bump=null;
  const r=m.step(input,dt,this.solids(),[this.deck()],track?this.cargo:null);
  if(r.stillage)this.cargo=r.stillage;this.event=r.event??'';if(m.bump){this.contactNote='Game movement blocked by '+m.bump+'. Choose another game angle.';this.contactTime=1.6;}
  const e=this.pocket(s);this.issue=r.issue??(this.contactTime>0?this.contactNote:'');
  // Overtravel and undertravel are not interchangeable. Keep the measured
  // virtual engagement band; show truthful feedback even at zero speed.
  if(e&&e.square&&e.inserted>=PED_CARGO.engageMax&&Math.abs(e.level)<.14)this.issue=this.pocketCue(s)||this.issue;
  this.motion+=Math.hypot(m.pose.x-oldX,m.pose.z-oldZ);
  if(r.event==='drop'&&v==='yard'&&Math.abs(this.cargo.y-BED_TOP)<.03){this.loaded=true;this.event='deck-loaded';}
  if(v==='yard'&&this.loaded&&m.pose.z<this.truck.z-followGap+.11&&m.pose.fork<.32&&Math.abs(m.pose.speed)<.08){this.closing='load';return null;}
  if(v==='arena'&&r.event==='pickup')this.loaded=false;
  if(v==='arena'&&r.event==='drop'&&Math.abs(this.cargo.y-BED_TOP)<.03)this.loaded=true;
  const bay=bayFor(tag);
  if(v==='arena'&&!this.loaded&&!m.carrying&&this.cargo.y<.04&&Math.abs(this.cargo.x-bay.x)<.65&&Math.abs(this.cargo.z-bay.z)<.8&&Math.abs(wrapAngle(this.cargo.yaw))<.22&&m.pose.z<this.cargo.z-3.55&&Math.abs(m.pose.speed)<.08){this.closing='deliver';return null;}
  return null;
 }
}
