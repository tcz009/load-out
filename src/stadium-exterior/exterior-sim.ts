import {pedestrianRoute,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {SiteMotion,TICK,ease,person,turnTo,type Actor,type Task} from '../stadium/site-motion';
import {BATCHES,BATCH_SIZE,SEGMENTS,crossingFor,type Action,type Batch,type ExteriorState} from './exterior-plan';
import {AISLE_N,AISLE_S,CREW,FORK,GATE,GUESTS,LOOP_LENGTH,RACK,REFUGE,SHELTER,SITES,STATIC_SOLIDS,STATION,STOPS,TRUCK,WRAP,banksmanSpot,crewHome,forkHome,guestWaypoints,padSlots,panelSolid,rackSlot,truckPose,type PanelPose,type Site} from './exterior-layout';
/** Deterministic site choreography with no renderer. The save state commits on
 * the player's click; this only plays the physical work that got there. */
export type Fork={site:Site;x:number;z:number;yaw:number;lift:number;roll:number;lane:'N'|'S';rack:Batch|null};
/** `turn` keeps the stillage's own facing when it changes hands. */
export type Rack={at:Site|'truck'|'fork';x:number;y:number;z:number;yaw:number;turn:number};
export type Panel={rack:Batch|null;bay:number;slot:string|null;x:number;y:number;z:number;yaw:number;free:boolean};
const inShelter=()=>({x:SHELTER.x,z:SHELTER.z});
export class ExteriorSim extends SiteMotion{
 truck={s:STOPS.yard as number,v:0,x:0,z:0,yaw:0,roll:0,door:0,board:false};
 forks:Record<Site,Fork>={yard:this.newFork('yard'),bay:this.newFork('bay')};
 racks=new Map<Batch,Rack>();panels:Panel[]=[];
 crew=Array.from({length:CREW},(_,i)=>person('crew-'+i,crewHome(i).x,crewHome(i).z));
 banksman=person('banksman',0,0,0,false);fan=person('fan',SHELTER.x,SHELTER.z,0,false);courier=person('courier',SHELTER.x,SHELTER.z,0,false);
 guests=Array.from({length:GUESTS},(_,i)=>person('guest-'+i,0,0,0,false));
 focus:{x:number;z:number;w:number}={x:-24,z:-1,w:24};
 guestsWalking=0;
 private slots=new Map<string,PanelPose>();
 constructor(state:ExteriorState){super();for(const p of SEGMENTS)padSlots(p).forEach((q,i)=>this.slots.set(p.id+'-'+i,q));this.settle(state);}
 private newFork(site:Site):Fork{const h=forkHome(site);return {site,x:h.x,z:h.z,yaw:-SITES[site].wrap*Math.PI/2,lift:0,roll:0,lane:'N',rack:null};}
 /** Rebuild the resting scene for a new, loaded or replayed save. */
 settle(s:ExteriorState){
  this.clearTasks();this.guestsWalking=0;
  this.forks={yard:this.newFork('yard'),bay:this.newFork('bay')};
  const atBay=s.transport==='stadium'||s.phase==='return';
  Object.assign(this.truck,{s:atBay?STOPS.bay:s.transport==='crossing'?STOPS.line:STOPS.yard,v:0,door:0,board:false});this.placeTruck();
  for(const b of BATCHES){const loaded=s.active===b&&s.transport!=='yard',site:Site=s.delivered.includes(b)&&!s.returned.includes(b)?'bay':'yard',p=rackSlot(site,b);this.racks.set(b,{at:loaded?'truck':site,x:p.x,y:0,z:p.z,yaw:0,turn:loaded?-Math.PI/2:0});}
  this.panels=BATCHES.flatMap(b=>Array.from({length:BATCH_SIZE},(_,bay)=>({rack:b as Batch|null,bay,slot:null as string|null,x:0,y:0,z:0,yaw:0,free:false})));
  for(const a of s.history){
   if(a.type==='fit')this.pick(a.id).forEach((p,i)=>{p.rack=null;p.slot=a.id+'-'+i;});
   if(a.type==='remove')this.collect(a.id).forEach(([p,b,bay])=>{p.slot=null;p.rack=b;p.bay=bay;});
  }
  this.attach();
  this.crew.forEach((c,i)=>Object.assign(c,person(c.id,crewHome(i).x,crewHome(i).z)));
  for(const g of this.guests)g.visible=false;
  for(const w of [this.fan,this.courier])Object.assign(w,person(w.id,SHELTER.x,SHELTER.z,0,false));
  Object.assign(this.banksman,person('banksman',0,0,0,false));
  if(s.banksmanReady){const site:Site=atBay?'bay':'yard',p=banksmanSpot(site);Object.assign(this.banksman,person('banksman',p.x,p.z,-Math.PI/2),{signal:1});this.truck.board=true;}
  if(s.transport==='crossing'){const w=this.marker(s.active);Object.assign(w,person(w.id,REFUGE.x,REFUGE.z));}
  this.look(s.phase==='delivery'?atBay?'bay':'yard':s.phase==='return'?'bay':'plaza');
  if(s.phase==='complete')this.look('yard');
  if(s.phase==='arrival'||s.phase==='egress')this.queue.push(()=>this.crowd(s.phase==='egress'));
 }
 apply(a:Action,next:ExteriorState){
  const q=(f:()=>Task)=>this.queue.push(f),done=()=>next.delivered.length;
  if(a.type==='spot')q(()=>this.spot(next.phase==='return'||next.transport==='stadium'?'bay':'yard'));
  if(a.type==='load')q(()=>this.load('yard',a.batch));
  if(a.type==='travel')q(()=>this.travel(a.batch));
  if(a.type==='hold')q(()=>this.proceed(next.active!));
  if(a.type==='deliver'){q(()=>this.unload('bay',a.batch));q(()=>this.driveTo(STOPS.yard,'Flatbed returning to the yard'));}
  if(a.type==='assist')for(const b of BATCHES.slice(done()-2,done())){
   q(()=>this.spot('yard'));q(()=>this.load('yard',b));q(()=>this.travel(b));if(crossingFor(b))q(()=>this.proceed(b));q(()=>this.spot('bay'));q(()=>this.unload('bay',b));q(()=>this.driveTo(STOPS.yard,'Flatbed returning to the yard'));}
  if(a.type==='fit')q(()=>this.fit(a.id));
  if(a.type==='remove')q(()=>this.strike(a.id));
  if(a.type==='return'||a.type==='assist-return'){
   const n=a.type==='return'?1:2,list=next.returned.slice(-n);
   list.forEach((b,i)=>{if(a.type==='assist-return')q(()=>this.spot('bay'));q(()=>this.load('bay',b));q(()=>this.driveTo(STOPS.yard,'Stillage '+b+' heading back to the yard'));q(()=>this.spot('yard'));q(()=>this.unload('yard',b));
    if(i<n-1||next.phase!=='complete')q(()=>this.driveTo(STOPS.bay,'Flatbed back to the arena bay'));});
  }
  if(a.type==='remove'&&next.phase==='return')q(()=>this.driveTo(STOPS.bay,'Flatbed to the arena bay for the return'));
  if((next.phase==='arrival'||next.phase==='egress')&&a.type==='fit')q(()=>this.crowd(next.phase==='egress'));
 }
 protected people(){return [this.banksman,this.fan,this.courier,...this.crew,...this.guests];}
 protected hardObjects():readonly PedestrianSolid[]{return [...STATIC_SOLIDS,...this.vehicleSolids(),...[...this.racks].filter(([,r])=>r.at==='yard'||r.at==='bay').map(([b,r])=>({id:'rack-'+b,x:r.x,z:r.z,...RACK})),...this.panels.flatMap((p,i)=>p.slot&&!p.free?[panelSolid('panel-'+i,p)]:[])];}
 vehicleSolids():PedestrianSolid[]{
  const at=(id:string,o:{x:number;z:number;yaw:number},c:number,halfX:number,halfZ:number)=>({id,x:o.x+Math.sin(o.yaw)*c,z:o.z+Math.cos(o.yaw)*c,halfX,halfZ,yaw:o.yaw});
  return [at('truck',this.truck,TRUCK.centre,TRUCK.halfX,TRUCK.halfZ),...(['yard','bay'] as const).map(k=>this.forks[k]).flatMap(f=>[at('fork-'+f.site,f,FORK.centre,FORK.halfX,FORK.halfZ),...(f.rack?[at('forked-'+f.site,f,FORK.reach,RACK.halfX,RACK.halfZ)]:[])])];
 }
 private marker(b:Batch|null){return crossingFor(b)==='Delivery bike marker'?this.courier:this.fan;}
 private placeTruck(){Object.assign(this.truck,truckPose(this.truck.s));}
 /** Loads follow whatever is actually holding them. */
 protected override attach(){
  const t=this.truck,sin=Math.sin(t.yaw),cos=Math.cos(t.yaw);
  for(const r of this.racks.values())if(r.at==='truck')Object.assign(r,{x:t.x+cos*TRUCK.rackSide,y:TRUCK.deckY,z:t.z-sin*TRUCK.rackSide,yaw:t.yaw+r.turn});
  for(const f of [this.forks.yard,this.forks.bay])if(f.rack){const r=this.racks.get(f.rack)!;Object.assign(r,{x:f.x+Math.sin(f.yaw)*FORK.reach,y:f.lift,z:f.z+Math.cos(f.yaw)*FORK.reach,yaw:f.yaw+r.turn});}
  for(const p of this.panels){
   if(p.rack){if(!p.free)Object.assign(p,this.stowed(p.rack,p.bay));}
   else if(p.slot&&!p.free)Object.assign(p,this.slots.get(p.slot)!,{y:0});
  }
 }
 private stowed(b:Batch,n:number){const r=this.racks.get(b)!,o=(n-1.5)*.2;return {x:r.x+Math.sin(r.yaw)*o,y:r.y+.17,z:r.z+Math.cos(r.yaw)*o,yaw:r.yaw};}
 /** Panels are interchangeable: take from the last bay, refill the first gap. */
 private pick(id:string){const count=SEGMENTS.find(p=>p.id===id)!.count,out:Panel[]=[];for(const b of [...BATCHES].reverse())for(const p of this.panels)if(out.length<count&&p.rack===b&&!out.includes(p)&&this.racks.get(b)!.at==='bay')out.push(p);return out;}
 private collect(id:string):[Panel,Batch,number][]{const list=this.panels.filter(p=>p.slot?.startsWith(id+'-')),room=BATCHES.filter(b=>this.racks.get(b)!.at==='bay').flatMap(b=>Array.from({length:BATCH_SIZE},(_,n)=>[b,n] as const).filter(([,n])=>!this.panels.some(p=>p.rack===b&&p.bay===n)));return list.map((p,i)=>[p,...room[i]]);}
 private look(where:Site|'plaza'|'truck'|'whole'){this.focus=where==='plaza'?{x:8,z:15,w:54}:where==='whole'?{x:-1,z:4,w:84}:where==='truck'?{x:this.truck.x,z:this.truck.z+1,w:28}:{x:SITES[where].cx-SITES[where].wrap*-1.2,z:-1.9,w:25};}
 // --- vehicles ---------------------------------------------------------
 private *driveTo(stop:number,label:string):Task{
  this.activity=label;const t=this.truck,distance=(((stop-t.s)%LOOP_LENGTH)+LOOP_LENGTH)%LOOP_LENGTH;t.board=false;yield* this.join(['banksman']);yield* this.wait(.6);
  let left=distance;
  while(left>1e-3){t.v=Math.min(t.v+3.2*TICK,8.5,Math.sqrt(2*3*left)+.02);const d=Math.min(left,t.v*TICK);left-=d;t.s+=d;t.roll+=d/.34;this.placeTruck();this.look('truck');yield;}
  t.v=0;t.s=stop;this.placeTruck();
 }
 private *forkMove(f:Fork,x:number,z:number,speed=3.6):Task{
  const dx=x-f.x,dz=z-f.z,length=Math.hypot(dx,dz);if(length<.01)return;
  let yaw=Math.atan2(dx,dz),sign=1;if(Math.abs(turnTo(f.yaw,yaw))>Math.PI/2+.05){yaw+=Math.PI;sign=-1;}
  yield* this.forkTurn(f,yaw);const from={x:f.x,z:f.z};let done=0,v=0;
  while(done<length){v=Math.min(v+4*TICK,speed,Math.sqrt(2*4*(length-done))+.03);done=Math.min(length,done+v*TICK);f.roll+=sign*v*TICK/.28;f.x=from.x+dx*done/length;f.z=from.z+dz*done/length;yield;}
 }
 private *forkTurn(f:Fork,yaw:number):Task{for(let d=turnTo(f.yaw,yaw);Math.abs(d)>1e-3;d=turnTo(f.yaw,yaw)){f.yaw+=Math.max(-1.9*TICK,Math.min(1.9*TICK,d));yield;}f.yaw=yaw;}
 private *forkLift(f:Fork,h:number):Task{while(Math.abs(h-f.lift)>1e-3){f.lift+=Math.max(-1.1*TICK,Math.min(1.1*TICK,h-f.lift));yield;}f.lift=h;}
 private *forkAisle(f:Fork,x:number,lane:'N'|'S'):Task{
  const side=SITES[f.site].cx+SITES[f.site].wrap*WRAP;
  if(f.lane!==lane){yield* this.forkMove(f,side,f.z);yield* this.forkMove(f,side,lane==='N'?AISLE_N:AISLE_S);f.lane=lane;}
  yield* this.forkMove(f,x,f.z);
 }
 private *forkRack(f:Fork,b:Batch,take:boolean):Task{
  const p=rackSlot(f.site,b),north=p.row===0,yaw=north?0:Math.PI,z=p.z+(north?-1:1)*FORK.reach;
  yield* this.forkAisle(f,p.x,north?'N':'S');yield* this.forkTurn(f,yaw);
  if(take)yield* this.forkLift(f,0);
  yield* this.forkMove(f,p.x,z,1.8);
  if(take){this.grab(f,b);yield* this.forkLift(f,.16);}
  else{yield* this.forkLift(f,0);f.rack=null;Object.assign(this.racks.get(b)!,{at:f.site,x:p.x,y:0,z:p.z});}
  yield* this.forkMove(f,p.x,north?AISLE_N:AISLE_S,2);
 }
 private *forkDeck(f:Fork,b:Batch,take:boolean):Task{
  const x=SITES[f.site].cx,z=this.truck.z-TRUCK.rackSide+FORK.reach;
  yield* this.forkAisle(f,x,'N');yield* this.forkTurn(f,Math.PI);yield* this.forkLift(f,take?TRUCK.deckY:TRUCK.deckY+.14);yield* this.forkMove(f,x,z,1.6);
  if(take){this.grab(f,b);yield* this.forkLift(f,TRUCK.deckY+.14);}
  else{yield* this.forkLift(f,TRUCK.deckY);const r=this.racks.get(b)!;f.rack=null;r.at='truck';r.turn=r.yaw-this.truck.yaw;}
  yield* this.forkMove(f,x,AISLE_N,2);yield* this.forkLift(f,take?.16:0);
 }
 private grab(f:Fork,b:Batch){const r=this.racks.get(b)!;f.rack=b;r.at='fork';r.turn=r.yaw-f.yaw;}
 private *forkPark(f:Fork):Task{const h=forkHome(f.site);yield* this.forkAisle(f,h.x,'N');yield* this.forkTurn(f,-SITES[f.site].wrap*Math.PI/2);}
 // --- banksman ---------------------------------------------------------
 /** Truck-local point in world space. */
 private beside(x:number,z:number){const t=this.truck,s=Math.sin(t.yaw),c=Math.cos(t.yaw);return {x:t.x+c*x+s*z,z:t.z-s*x+c*z};}
 private *step2(a:Actor,from:PedestrianPoint&{y:number},to:PedestrianPoint&{y:number},seconds:number):Task{yield* this.tween(seconds,t=>{a.x=from.x+(to.x-from.x)*t;a.y=from.y+(to.y-from.y)*t;a.z=from.z+(to.z-from.z)*t;a.gait+=.13;a.moving=true;});}
 private *spot(site:Site):Task{
  this.look(site);this.activity='Banksman climbing down from the cab';const b=this.banksman,t=this.truck;if(b.visible)return;
  yield* this.tween(.5,k=>{t.door=k;});
  const seat={...this.beside(-.55,3.8),y:.82},sill={...this.beside(-1.3,3.8),y:.62},ground={...this.beside(-1.72,3.75),y:0};
  Object.assign(b,person('banksman',seat.x,seat.z,t.yaw-Math.PI/2),{y:seat.y});
  yield* this.step2(b,seat,sill,.6);yield* this.step2(b,sill,ground,.55);
  this.run('door',this.tween(.5,k=>{t.door=1-k;}));this.activity='Banksman walking to the marshalling point';
  yield* this.walk(b,banksmanSpot(site),2);yield* this.turn(b,-Math.PI/2);yield* this.tween(.3,k=>{b.signal=k;});t.board=true;yield* this.wait(.55);
 }
 private *board():Task{
  const b=this.banksman,t=this.truck;if(!b.visible)return;
  const seat={...this.beside(-.55,3.8),y:.82},sill={...this.beside(-1.3,3.8),y:.62},ground={...this.beside(-1.72,3.75),y:0};
  b.signal=0;yield* this.walk(b,ground,2);yield* this.tween(.4,k=>{t.door=k;});
  yield* this.turn(b,t.yaw+Math.PI/2);yield* this.step2(b,ground,sill,.55);yield* this.step2(b,sill,seat,.5);b.visible=false;yield* this.tween(.4,k=>{t.door=1-k;});
 }
 private *load(site:Site,b:Batch):Task{const f=this.forks[site];this.look(site);this.activity='Forklift loading stillage '+b;yield* this.join(['fork-'+site]);yield* this.forkRack(f,b,true);yield* this.forkDeck(f,b,false);this.truck.board=false;this.run('banksman',this.board());this.run('fork-'+site,this.forkPark(f));this.activity='Load on · banksman back to the cab';yield* this.join(['banksman']);}
 private *unload(site:Site,b:Batch):Task{const f=this.forks[site];this.look(site);this.activity='Forklift unloading stillage '+b;yield* this.join(['fork-'+site]);yield* this.forkDeck(f,b,true);this.truck.board=false;this.run('banksman',this.board());this.run('fork-'+site,this.forkStow(f,b));yield* this.join(['banksman']);}
 private *forkStow(f:Fork,b:Batch):Task{yield* this.forkRack(f,b,false);yield* this.forkPark(f);}
 // --- crossing ---------------------------------------------------------
 private *travel(b:Batch):Task{
  if(!crossingFor(b)){yield* this.driveTo(STOPS.bay,'Flatbed driving to the arena bay');return;}
  const w=this.marker(b);if(!w.visible){Object.assign(w,person(w.id,inShelter().x,inShelter().z));}
  this.run(w.id,this.walk(w,REFUGE,2));yield* this.driveTo(STOPS.line,'Flatbed pulling up to the crossing');yield* this.join([w.id]);
 }
 private *proceed(b:Batch):Task{
  const w=this.marker(b);this.activity='Holding while '+(w===this.fan?'the fan':'the delivery bike')+' crosses';this.run(w.id,this.across(w),false);
  while(w.z<-5.4&&this.jobs.some(j=>j.owner===w.id))yield;yield* this.driveTo(STOPS.bay,'Crossing clear · flatbed to the arena bay');
 }
 private *across(w:Actor):Task{const door={x:STATION.x,z:STATION.z+STATION.d/2+.8};yield* this.walk(w,{x:SHELTER.x,z:11.6},2);yield* this.walk(w,door,2,.27);yield* this.walk(w,{x:STATION.x,z:STATION.z},2);w.visible=false;}
 // --- barrier crew -----------------------------------------------------
 private rackSide(b:Batch,k:number,off:number){const p=rackSlot('bay',b);return {x:p.x+(k%4-1.5)*.62,z:p.z+(p.row===0?-1:1)*(RACK.halfZ+off)};}
 private slotSide(q:PanelPose,off:number){return q.yaw?{x:q.x-off,z:q.z}:{x:q.x,z:q.z-off};}
 private held(a:Actor){const s=Math.sin(a.yaw),c=Math.cos(a.yaw);return {x:a.x-c*.42,y:.16,z:a.z+s*.42,yaw:a.yaw+Math.PI/2};}
 private *haul(a:Actor,p:Panel,path:PedestrianPoint[],last:PedestrianPoint):Task{
  const self=this;function* legs():Task{for(const q of path)yield* self.walk(a,q,2.1,.68);yield* self.walk(a,last,1.6);}
  for(const g=legs();!g.next().done;){Object.assign(p,this.held(a));yield;}
 }
 private readonly gateIn={x:GATE.x,z:GATE.z-1.1};private readonly gateOut={x:GATE.x,z:GATE.z+1.1};
 private *carryOut(a:Actor,p:Panel,b:Batch,k:number,slot:string,delay:number):Task{
  yield* this.wait(delay);const q=this.slots.get(slot)!;yield* this.walk(a,this.rackSide(b,k,.36));
  p.free=true;a.carry=true;yield* this.turn(a,Math.atan2(p.x-a.x,p.z-a.z));yield* this.handle(p,.45,()=>this.held(a),.55);p.rack=null;
  const off=this.rackSide(b,k,1.25);yield* this.haul(a,p,[],off);yield* this.haul(a,p,[this.gateIn,this.gateOut,this.slotSide(q,1.3)],this.slotSide(q,.62));
  yield* this.handle(p,.45,()=>({...q,y:0}),.1);p.slot=slot;p.free=false;a.carry=false;
 }
 private *carryBack(a:Actor,p:Panel,b:Batch,bay:number,k:number,delay:number):Task{
  yield* this.wait(delay);const q=this.slots.get(p.slot!)!;yield* this.walk(a,this.slotSide(q,.62));a.carry=true;p.free=true;yield* this.handle(p,.45,()=>this.held(a),.1);p.slot=null;
  yield* this.haul(a,p,[],this.slotSide(q,1.3));yield* this.haul(a,p,[this.gateOut,this.gateIn,this.rackSide(b,k,1.25)],this.rackSide(b,k,.36));
  p.rack=b;p.bay=bay;yield* this.handle(p,.45,()=>this.stowed(b,bay),.55);p.free=false;a.carry=false;
 }
 private *stand(a:Actor,i:number):Task{const h=crewHome(i);yield* this.walk(a,h,2);yield* this.turn(a,0);}
 /** Crew nearest the gate leave first; idle crew walk back rather than reset. */
 private *fit(id:string):Task{
  const seg=SEGMENTS.find(p=>p.id===id)!;yield* this.join(['fork-yard','fork-bay']);this.look('plaza');this.activity='Crew carrying '+seg.count+' barriers to '+seg.label;
  const picks=this.pick(id);picks.forEach((p,i)=>this.run('crew-'+i,this.carryOut(this.crew[i],p,p.rack!,i,id+'-'+i,i*.4)));
  yield* this.join(picks.map((_,i)=>'crew-'+i));picks.forEach((_,i)=>this.run('crew-'+i,this.stand(this.crew[i],i),false));
 }
 private *strike(id:string):Task{
  const seg=SEGMENTS.find(p=>p.id===id)!;yield* this.join(['fork-yard','fork-bay']);this.look('plaza');this.activity='Crew returning '+seg.label+' to the stillages';
  const picks=this.collect(id);picks.forEach(([p,b,bay],i)=>this.run('crew-'+i,this.carryBack(this.crew[i],p,b,bay,i,i*.4)));
  yield* this.join(picks.map((_,i)=>'crew-'+i));picks.forEach((_,i)=>this.run('crew-'+i,this.stand(this.crew[i],i),false));
 }
 // --- guests -----------------------------------------------------------
 private *crowd(out:boolean):Task{
  this.look('plaza');this.activity=out?'Guests walking back to the station':'Guests walking in to the arena';
  yield* this.join(this.crew.map(c=>c.id));this.guestsWalking=this.guests.length;const solids=this.solids();
  this.guests.forEach((g,i)=>this.run(g.id,this.guest(g,i,out,solids)));yield* this.join(this.guests.map(g=>g.id));
 }
 private *guest(g:Actor,i:number,out:boolean,solids:readonly PedestrianSolid[]):Task{
  const points=guestWaypoints(i,out),path:PedestrianPoint[]=[points[0]];
  Object.assign(g,person(g.id,points[0].x,points[0].z,out?0:0,false));yield* this.wait(.2+i*.42);
  for(let k=1;k<points.length;k++){const leg=pedestrianRoute(points[k-1],points[k],solids);if(leg)path.push(...leg.slice(1));else{this.stalls++;path.push(points[k]);}}
  g.visible=true;
  for(const q of path.slice(1))for(let d=Math.hypot(q.x-g.x,q.z-g.z);d>1e-4;d=Math.hypot(q.x-g.x,q.z-g.z)){const m=Math.min(d,2.2*TICK);this.stride(g,{x:g.x+(q.x-g.x)*m/d,z:g.z+(q.z-g.z)*m/d});yield;}
  g.visible=false;this.guestsWalking--;
 }
}
