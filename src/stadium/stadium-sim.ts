import {pedestrianClear,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {SiteMotion,TICK,person,turnTo,type Actor,type Task} from './site-motion';
import {STADIUM_STOCK,pitchInventory,type Location,type PitchAction,type StadiumState,type StockId} from './stadium-changeover-state';
import {CREW_COUNT,FORKLIFT,PALLET,PITCH,ROLL,STADIUM_SOLIDS,TILE,bankItem,bankLocal,bankPose,crewHome,goalFrame,goalLocal,items,kitPallets,pallets,slotPose,standby,type Art,type Drop,type Item,type KitId,type SetPose} from './stadium-kits';
/** Renderer-free choreography for the summer changeover. The save commits on the
 * player's tap; this plays the forklift and crew work that the tap ordered. */
export type LiveItem={def:Item;at:'pallet'|'set'|'hand';x:number;y:number;z:number;yaw:number;roll:number;k:number;hold:number};
export type LivePallet={x:number;y:number;z:number;yaw:number;at:'yard'|'fork'|'pitch';turn:number};
type Bundle={list:LiveItem[];step:number};
const isBank=(id:string):id is 'W1'|'W2'=>id==='W1'||id==='W2';
/** Long and wide pieces ride above head height, clear of the rest of the crew. */
const OVERHEAD=new Set<Art>(['sheet','deck','prop','tread','truss','bar','ledger','terram','clay','turf','roof','lid','bench']);
const grows=(i:Item)=>i.art in ROLL||i.art==='bag'||i.art==='heap';
export class StadiumSim extends SiteMotion{
 crew=Array.from({length:CREW_COUNT},(_,i)=>person('crew-'+i,crewHome(i).x,crewHome(i).z,-Math.PI/2));
 fork={x:FORKLIFT.aisle as number,z:FORKLIFT.lane as number,y:0,yaw:0,lift:0,roll:0,load:null as number|null};
 items:LiveItem[]=items.map(def=>({def,at:'pallet',x:0,y:0,z:0,yaw:0,roll:0,k:0,hold:0}));
 pallets:LivePallet[]=pallets.map(()=>({x:0,y:0,z:0,yaw:0,at:'yard',turn:0}));
 bank={W1:0,W2:0};goals=0;pitchLines=true;waits=0;
 constructor(s:StadiumState){super();this.settle(s);}
 protected people(){return this.crew;}
 private of(kit:string){return this.items.filter(i=>i.def.kit===kit);}
 // --- resting state ------------------------------------------------------
 /** Stand every piece exactly where a new, loaded or restarted save has it. */
 settle(s:StadiumState){
  this.clearTasks();const n=s.pitchCursor>=10?s.pitchCursor-10:s.pitchCursor,v=pitchInventory(s.pitchCursor);
  Object.assign(this.fork,{x:FORKLIFT.aisle,z:FORKLIFT.lane,y:0,yaw:0,lift:0,load:null});
  this.goals=n>=2&&n<=9?1:0;this.pitchLines=s.stock.F1==='field';
  pallets.forEach((p,i)=>{const o=slotPose(p.slot);Object.assign(this.pallets[i],{...o,y:0,at:'yard',turn:0});});
  if(n===1||n===2||n===9)this.dropPallet(kitPallets('P1')[0]);
  if(n===4||n===5||n===7)for(const p of kitPallets('P2'))this.dropPallet(p);
  for(const w of ['W1','W2'] as const)this.bank[w]=s.stock[w]==='outer'?1:0;
  for(const i of this.items){const k=i.def.kit;this.rest(i,k==='P1'?v.underlayLaid:k==='P2'?v.whiteLaid:this.installed(k,s.stock[k]));}
  this.crew.forEach((c,i)=>Object.assign(c,person(c.id,crewHome(i).x,crewHome(i).z,-Math.PI/2)));
 }
 private installed(id:StockId,at:Location){return at==='inner'||at==='outer'||at==='field'&&id!=='W1';}
 private rest(i:LiveItem,set:boolean){i.at=set?'set':'pallet';i.k=set?1:0;Object.assign(i,set?this.setPose(i):this.stowPose(i));}
 private dropPallet(i:number){const d=pallets[i].drop;Object.assign(this.pallets[i],{x:d.x,z:d.z,y:0,yaw:d.kind==='lane'?-Math.PI/2:d.z<0?Math.PI:0,at:'pitch'});}
 /** Floor height underfoot: turf, white flooring or scenic dirt. */
 surface(x:number,z:number){
  if(Math.abs(x)>PITCH.halfX||Math.abs(z)>PITCH.halfZ)return 0;let y=0;
  for(const t of this.tiles)if(t.k>.5&&Math.abs(x-t.x)<TILE.x/2&&Math.abs(z-t.z)<TILE.z/2)y=.28*t.k;
  return Math.max(y,this.floor[0]?.k>.5&&this.floor[0].at==='set'?.09:.04);
 }
 private tiles=this.items.filter(i=>i.def.art==='bag');private floor=this.of('P2');
 private setPose(i:LiveItem):SetPose{
  const d=i.def;if(isBank(d.kit)){const l=bankLocal.get(d)!;return bankItem(d.kit,{art:d.art,row:d.row,...l},this.bank[d.kit]);}
  if(d.goal){const f=goalFrame(d.goal,this.goals),l=goalLocal.get(d)!,s=Math.sin(f.yaw),c=Math.cos(f.yaw);return {x:f.x+c*l.x+s*l.z,y:l.y+(this.goals>0&&this.goals<1?.12:0),z:f.z-s*l.x+c*l.z,yaw:f.yaw+l.yaw,roll:l.roll??0};}
  return {...d.set,roll:d.set.roll??0};
 }
 private stowPose(i:LiveItem):SetPose{const q=this.pallets[i.def.pallet],t=i.def.stow,s=Math.sin(q.yaw),c=Math.cos(q.yaw);return {x:q.x+c*t.x+s*t.z,y:q.y+t.y,z:q.z-s*t.x+c*t.z,yaw:q.yaw+t.yaw,roll:t.roll??0};}
 protected override attach(){
  const f=this.fork;f.y=this.surface(f.x,f.z);
  if(f.load!==null){const q=this.pallets[f.load];Object.assign(q,{x:f.x+Math.sin(f.yaw)*FORKLIFT.reach,z:f.z+Math.cos(f.yaw)*FORKLIFT.reach,y:f.y+f.lift,yaw:f.yaw+q.turn});
   for(const i of this.items)if(i.at==='pallet'&&i.def.pallet===f.load)Object.assign(i,this.stowPose(i));}
  for(const c of this.crew){const y=this.surface(c.x,c.z);c.y+=Math.max(-1.4*TICK,Math.min(1.4*TICK,y-c.y));}
 }
 /** Where the work is: hands on kit, else crew walking to a job, else the forklift. */
 focus():PedestrianPoint{const carry=this.crew.filter(c=>c.carry),w=carry.length?carry:this.crew.filter(c=>this.jobs.some(j=>j.owner===c.id&&j.blocking));return w.length?{x:w.reduce((n,c)=>n+c.x,0)/w.length,z:w.reduce((n,c)=>n+c.z,0)/w.length}:{x:this.fork.x,z:this.fork.z};}
 // --- solids ---------------------------------------------------------------
 protected hardObjects():readonly PedestrianSolid[]{
  const out:PedestrianSolid[]=[...STADIUM_SOLIDS,...this.forkSolids()];
  this.pallets.forEach((q,i)=>{if(q.at!=='fork')out.push({id:'pallet-'+i,x:q.x,z:q.z,halfX:PALLET.halfX,halfZ:PALLET.halfZ,yaw:q.yaw});});
  for(const [n,i] of this.items.entries())if(i.at==='set'&&i.def.solid)out.push({id:'kit-'+n,x:i.x,z:i.z,halfX:i.def.solid[0],halfZ:i.def.solid[1],yaw:i.yaw});
  // Goal frames: posts and side nets, with a real open mouth between them.
  const goal=this.of1;for(const side of [1,-1] as const)if(goal.some(i=>i.def.goal===side&&i.at==='set')&&(this.goals===0||this.goals===1)){const f=goalFrame(side,this.goals),s=Math.sin(f.yaw),c=Math.cos(f.yaw);for(const x of [-2.15,2.15])out.push({id:'goal'+side+x,x:f.x+c*x-s*.6,z:f.z-s*x-c*.6,halfX:.06,halfZ:.62,yaw:f.yaw});}
  return out;
 }
 private of1=this.of('F1');
 forkSolids():PedestrianSolid[]{const f=this.fork,at=(id:string,c:number,halfX:number,halfZ:number)=>({id,x:f.x+Math.sin(f.yaw)*c,z:f.z+Math.cos(f.yaw)*c,halfX,halfZ,yaw:f.yaw});return [at('forklift',.77,FORKLIFT.halfX,2.2),...(f.load!==null?[at('fork-load',FORKLIFT.reach,PALLET.halfX,PALLET.halfZ)]:[])];}
 // --- orders ---------------------------------------------------------------
 move(id:StockId,to:Location){
  if(isBank(id)){this.queue.push(()=>this.rollBank(id,to==='outer'?1:0));return;}
  const out=to==='field'||to==='inner';this.queue.push(()=>out?this.install(id):this.recover(id));
 }
 pitch(a:PitchAction){
  const P1=kitPallets('P1'),P2=kitPallets('P2'),q=(f:()=>Task)=>this.queue.push(f);
  if(a==='deliver-underlay')q(()=>this.fetch(P1,'Forklift bringing the Terram rolls'));
  if(a==='lay-underlay'){q(()=>this.carryGoals(1));q(()=>this.crewWork('P1',true,'Crew rolling out the Terram underlay'));}
  if(a==='return-underlay-carrier')q(()=>this.stow(P1,'Forklift taking the empty Terram carrier back'));
  if(a==='deliver-floor')q(()=>this.fetch(P2,'Forklift bringing the white flooring'));
  if(a==='lay-floor')q(()=>this.crewWork('P2',true,'Crew laying white flooring, sheet by sheet'));
  if(a==='return-floor-carrier')q(()=>this.stow(P2,'Forklift taking the empty flooring pallets back'));
  if(a==='lift-floor'){q(()=>this.fetch(P2,'Forklift bringing the flooring pallets out'));q(()=>this.crewWork('P2',false,'Crew lifting the white flooring'));}
  if(a==='collect-floor')q(()=>this.stow(P2,'Forklift collecting the white flooring'));
  if(a==='lift-underlay'){q(()=>this.fetch(P1,'Forklift bringing the Terram carrier out'));q(()=>this.crewWork('P1',false,'Crew rolling the Terram back up'));}
  if(a==='collect-underlay'){q(()=>this.stow(P1,'Forklift collecting the Terram rolls'));q(()=>this.carryGoals(0));}
 }
 private *install(id:KitId):Task{
  const label=STADIUM_STOCK.find(k=>k.id===id)!.label,list=kitPallets(id);
  yield* this.fetch(list,'Forklift bringing out '+id+' · '+label);yield* this.crewWork(id,true,'Crew building '+label);
  if(id==='F1')this.pitchLines=true;yield* this.stow(list,'Forklift returning the empty '+id+' pallet');
 }
 private *recover(id:KitId):Task{
  const label=STADIUM_STOCK.find(k=>k.id===id)!.label,list=kitPallets(id);
  yield* this.fetch(list,'Forklift bringing the empty '+id+' pallet');yield* this.crewWork(id,false,'Crew stripping '+label);
  if(id==='F1')this.pitchLines=false;yield* this.stow(list,'Forklift returning '+id+' to its tagged bay');
 }
 // --- forklift ---------------------------------------------------------------
 private route(d:Drop):PedestrianPoint[]{
  const g={x:FORKLIFT.aisle,z:FORKLIFT.lane};
  if(d.kind==='side')return [g,{x:d.x,z:FORKLIFT.lane},{x:d.x,z:d.z-Math.sign(d.z)*FORKLIFT.reach}];
  const end={x:d.x+FORKLIFT.reach,z:d.z};return Math.abs(d.z-FORKLIFT.lane)<.01?[g,end]:[g,{x:FORKLIFT.shift,z:FORKLIFT.lane},{x:FORKLIFT.shift,z:d.z},end];
 }
 /** The driver stops for anyone in the way instead of driving through them. */
 private blocked(sign:number){const f=this.fork,s=Math.sin(f.yaw),c=Math.cos(f.yaw),nose=f.load===null?3:4.4;return this.crew.some(p=>{const dx=p.x-f.x,dz=p.z-f.z,z=dx*s+dz*c,x=dx*c-dz*s;return Math.abs(x)<1.85&&(sign>0?z>0&&z<nose+1.3:z<0&&z>-2.9);});}
 private *drive(x:number,z:number,speed=5):Task{
  const f=this.fork,dx=x-f.x,dz=z-f.z,length=Math.hypot(dx,dz);if(length<.01)return;
  let yaw=Math.atan2(dx,dz),sign=1;if(Math.abs(turnTo(f.yaw,yaw))>Math.PI/2+.05){yaw+=Math.PI;sign=-1;}
  yield* this.pivot(yaw);const from={x:f.x,z:f.z};let done=0,v=0;
  while(done<length){if(this.blocked(sign)){v=0;this.waits+=TICK;yield;continue;}v=Math.min(v+4*TICK,speed,Math.sqrt(8*(length-done))+.03);done=Math.min(length,done+v*TICK);f.roll+=sign*v*TICK/.28;f.x=from.x+dx*done/length;f.z=from.z+dz*done/length;yield;}
 }
 private *pivot(yaw:number):Task{const f=this.fork;for(let d=turnTo(f.yaw,yaw);Math.abs(d)>1e-3;d=turnTo(f.yaw,yaw)){f.yaw+=Math.max(-1.9*TICK,Math.min(1.9*TICK,d));yield;}f.yaw=yaw;}
 private *lift(h:number):Task{const f=this.fork;while(Math.abs(h-f.lift)>1e-3){f.lift+=Math.max(-TICK,Math.min(TICK,h-f.lift));yield;}f.lift=h;}
 private *engage(i:number,take:boolean):Task{const f=this.fork;if(take){const q=this.pallets[i];q.turn=q.yaw-f.yaw;q.at='fork';f.load=i;yield* this.lift(.2);}else{yield* this.lift(0);this.pallets[i].at=this.pallets[i].x>KERB?'yard':'pitch';f.load=null;}}
 /** Nose square to a yard slot, take or leave the pallet, back into the aisle. */
 private *slot(i:number,take:boolean):Task{const s=slotPose(pallets[i].slot);yield* this.drive(FORKLIFT.aisle,s.z);yield* this.pivot(Math.PI/2);yield* this.drive(s.x-FORKLIFT.reach,s.z,1.8);yield* this.engage(i,take);yield* this.drive(FORKLIFT.aisle,s.z,2.2);}
 private *drop(i:number,take:boolean):Task{
  const d=pallets[i].drop,path=this.route(d),end=path.at(-1)!,face=d.kind==='lane'?-Math.PI/2:d.z<0?Math.PI:0,s=Math.sin(face),c=Math.cos(face);
  yield* this.drive(path[0].x,path[0].z);for(const q of path.slice(1,-1))yield* this.drive(q.x,q.z);
  const near={x:end.x-s*3,z:end.z-c*3};if(d.kind==='lane'&&path.length===2)yield* this.drive(near.x,near.z);yield* this.pivot(face);
  yield* this.drive(end.x,end.z,1.8);yield* this.engage(i,take);
  for(const q of [...path.slice(0,-1)].reverse())yield* this.drive(q.x,q.z,q===path.at(-2)&&path.length>2?2.2:5);
 }
 private *fetch(list:readonly number[],label:string):Task{this.activity=label;this.dismiss();for(const i of list){yield* this.slot(i,true);yield* this.drop(i,false);}}
 private *stow(list:readonly number[],label:string):Task{this.activity=label;this.dismiss();for(const i of [...list].reverse()){yield* this.drop(i,true);yield* this.slot(i,false);}yield* this.drive(FORKLIFT.aisle,FORKLIFT.lane);}
 // --- crew -------------------------------------------------------------------
 /** Off the working floor: wait by the touchline, or walk home when all is done. */
 private dismiss(){const home=!this.queue.length;this.crew.forEach((c,i)=>{if(!this.jobs.some(j=>j.owner===c.id&&j.blocking))this.run(c.id,this.rest2(c,home?crewHome(i):standby(i)),false);});}
 private *rest2(c:Actor,p:PedestrianPoint):Task{yield* this.walk(c,p,2.2);yield* this.turn(c,-Math.PI/2);}
 private bundles(kit:string):Bundle[]{const m=new Map<string,Bundle>();for(const i of this.of(kit)){const b=m.get(i.def.bundle)??{list:[],step:i.def.step};m.set(i.def.bundle,b);b.list.push(i);}return [...m.values()].sort((a,b)=>a.step-b.step);}
 /** Every piece leaves its pallet in someone's hands and is set down in order;
  * `build` false plays the same rules backwards onto the pallet. */
 private *crewWork(kit:string,build:boolean,label:string):Task{
  this.activity=label;const all=this.bundles(kit),left=new Map<number,number>();if(!build)all.reverse();for(const b of all)left.set(b.step,(left.get(b.step)??0)+1);
  const ready=(step:number)=>[...left].every(([s,n])=>!n||(build?s>=step:s<=step)),done=(b:Bundle)=>left.set(b.step,left.get(b.step)!-1);let next=0;const self=this;
  function* worker(c:Actor,n:number):Task{yield* self.wait(n*.25);while(next<all.length){const k=next++,b=all[k];if(build)yield* self.place(c,b,k,()=>ready(b.step),()=>done(b));else yield* self.strike(c,b,k,()=>ready(b.step),()=>done(b));}yield* self.rest2(c,standby(n));}
  const used=this.crew.slice(0,Math.min(this.crew.length,all.length));used.forEach((c,n)=>this.run(c.id,worker(c,n)));yield* this.join(used.map(c=>c.id));this.dismiss();
 }
 /** A clear standing place around the pallet, spread between the crew. */
 private contact(pallet:number,k:number):PedestrianPoint{
  const q=this.pallets[pallet],s=Math.sin(q.yaw),c=Math.cos(q.yaw),solids=this.solids(),spots=([[-1.05,1.66],[-.35,1.66],[.35,1.66],[1.05,1.66],[-1.81,.7],[1.81,.7],[-1.81,-.2],[1.81,-.2],[-.7,-1.66],[.7,-1.66]] as const).map(([x,z])=>({x:q.x+c*x+s*z,z:q.z-s*x+c*z})).filter(p=>pedestrianClear(p,solids,.3));
  return spots[k%Math.max(1,spots.length)]??{x:q.x,z:q.z+2.2};
 }
 /** Loads swing round at a walking turn, not a spin. */
 protected override face(a:Actor,dx:number,dz:number){const d=turnTo(a.yaw,Math.atan2(dx,dz)),m=a.carry?.075:.16;a.yaw+=Math.max(-m,Math.min(m,d));}
 private held(c:Actor,i:LiveItem):SetPose{const over=OVERHEAD.has(i.def.art),ahead=over?.15:i.def.art==='led'?.42:.6;return {x:c.x+Math.sin(c.yaw)*ahead,y:c.y+(over?1.8+i.hold*.03:.55+i.hold*(i.def.art==='seat'?.12:.1)),z:c.z+Math.cos(c.yaw)*ahead,yaw:c.yaw,roll:i.def.set.roll??0};}
 /** Wide pieces go up and across, or across and down: never through anyone. */
 private *pass(i:LiveItem,seconds:number,to:()=>SetPose,hop:number):Task{
  if(!OVERHEAD.has(i.def.art)){yield* this.shift(i,seconds,to,hop);return;}
  const up=to().y>i.y,at={x:i.x,y:i.y,z:i.z};yield* this.shift(i,seconds*.6,()=>up?{...to(),x:at.x,z:at.z}:{...to(),y:at.y},0);yield* this.shift(i,seconds*.6,to,0);
 }
 private empty(c:Actor){c.carry=false;c.overhead=false;}
 /** Whatever is still in someone's hands follows them through every step. */
 private *carry(c:Actor,list:readonly LiveItem[],work:Task):Task{for(;;){const end=work.next().done;for(const i of list)Object.assign(i,this.held(c,i));if(end)return;yield;}}
 private *shift(i:LiveItem,seconds:number,to:()=>SetPose,hop:number):Task{const roll=i.roll;let t=0;const g=this.handle(i,seconds,to,hop);while(!g.next().done){t=Math.min(1,t+TICK/seconds);i.roll=roll+((to().roll??0)-roll)*t;yield;}i.roll=to().roll??0;}
 private *grab(c:Actor,list:LiveItem[],from:PedestrianPoint):Task{yield* this.turn(c,Math.atan2(from.x-c.x,from.z-c.z));c.carry=true;list.forEach((i,n)=>{i.at='hand';i.hold=n;});c.overhead=OVERHEAD.has(list[0].def.art);const all=list.map(i=>this.pass(i,.4,()=>this.held(c,i),.25));while(all.map(g=>g.next().done).some(d=>!d))yield;}
 private near(i:LiveItem){return i.def.stand;}
 private *place(c:Actor,b:Bundle,k:number,ready:()=>boolean,done:()=>void):Task{
  const first=b.list[0].def,q=this.pallets[first.pallet];yield* this.walk(c,this.contact(first.pallet,k),2.6);yield* this.grab(c,b.list,q);
  yield* this.carry(c,b.list,this.walk(c,first.out,2.4));while(!ready()){for(const i of b.list)Object.assign(i,this.held(c,i));yield;}
  const rest=[...b.list];
  while(rest.length){const i=rest.shift()!;yield* this.carry(c,[i,...rest],this.walk(c,this.near(i),2));const to=this.setPose(i),high=to.y>1.7;yield* this.carry(c,[i,...rest],this.turn(c,Math.atan2(to.x-c.x,to.z-c.z)));yield* this.carry(c,rest,this.pass(i,high?1.5:i.def.art==='sheet'?.32:.4,()=>to,high?0:.08));i.at='set';Object.assign(i,to);if(grows(i.def)){c.overhead=false;yield* this.spread(c,i,1);}else i.k=1;}
  this.empty(c);const away=b.list.at(-1)!.def.out;if(first.art!=='terram'&&first.art!=='sheet')yield* this.walk(c,away,2.2);done();
 }
 private *strike(c:Actor,b:Bundle,k:number,ready:()=>boolean,done:()=>void):Task{
  const list=[...b.list].reverse(),first=list[0].def;yield* this.walk(c,first.art in ROLL&&first.art!=='roof'?this.rollEnd(first,1):first.out,2.6);while(!ready())yield;
  const got:LiveItem[]=[];
  for(const i of list){if(grows(i.def))yield* this.spread(c,i,0);else yield* this.carry(c,got,this.walk(c,this.near(i),2));const from={x:i.x,z:i.z,y:i.y};yield* this.carry(c,got,this.turn(c,Math.atan2(from.x-c.x,from.z-c.z)));c.carry=true;i.at='hand';c.overhead=OVERHEAD.has(i.def.art);i.k=0;i.hold=got.length;yield* this.carry(c,got,this.pass(i,from.y>1.7?1.5:.32,()=>this.held(c,i),0));got.push(i);}
  yield* this.carry(c,got,this.walk(c,list.at(-1)!.def.out,2.2));done();
  const spot=this.contact(first.pallet,k),q=this.pallets[first.pallet];yield* this.carry(c,got,this.walk(c,spot,2.4));yield* this.carry(c,got,this.turn(c,Math.atan2(q.x-c.x,q.z-c.z)));
  const all=got.map(i=>this.pass(i,.42,()=>this.stowPose(i),.3));while(all.map(g=>g.next().done).some(d=>!d))yield;for(const i of got)this.rest(i,false);this.empty(c);
 }
 /** Where someone walks to push (or gather) a roll that is `k` unrolled. */
 private rollEnd(d:Item,k:number):PedestrianPoint{const r=ROLL[d.art]!,l=r.length*k-.55;return {x:d.set.x+Math.sin(d.set.yaw)*l,z:d.set.z+Math.cos(d.set.yaw)*l};}
 /** Rolls unroll under a walking crew member; bags empty where they are tipped. */
 private *spread(c:Actor,i:LiveItem,to:0|1):Task{
  const r=ROLL[i.def.art];
  if(!r||i.def.art==='roof'){yield* this.tween(i.def.art==='roof'?3:1.6,t=>{i.k=to?t:1-t;});return;}
  c.carry=true;const speed=2.6*TICK/r.length;
  if(!to)yield* this.walk(c,this.rollEnd(i.def,1),2.6);
  while(to?i.k<1:i.k>0){i.k=to?Math.min(1,i.k+speed):Math.max(0,i.k-speed);const p=this.rollEnd(i.def,i.k);this.stride(c,p);yield;}
 }
 /** Eight crew walk both goals between the goal line and the touchline. */
 private *carryGoals(to:0|1):Task{
  if(this.goals===to)return;if(!this.of1.some(i=>i.at==='set')){this.goals=to;return;}
  this.activity=to?'Crew walking the goals clear of the pitch':'Crew walking the goals back to the goal lines';
  const spots=[[-1.6,.5],[1.6,.5],[-1.6,-1.7],[1.6,-1.7]] as const,team=this.crew.slice(0,8),at=(n:number,k:number)=>{const f=goalFrame(n<4?1:-1,k),[x,z]=spots[n%4],s=Math.sin(f.yaw),c=Math.cos(f.yaw);return {x:f.x+c*x+s*z,z:f.z-s*x+c*z};};
  const from=this.goals;team.forEach((c,n)=>this.run(c.id,this.walk(c,at(n,from),2.8)));yield* this.join(team.map(c=>c.id));for(const c of team)c.carry=true;
  yield* this.tween(13,t=>{this.goals=from+(to-from)*t;for(const i of this.of1)if(i.at==='set')Object.assign(i,this.setPose(i));team.forEach((c,n)=>this.stride(c,at(n,this.goals)));});
  this.goals=to;for(const i of this.of1)if(i.at==='set')Object.assign(i,this.setPose(i));for(const c of team)this.empty(c);this.dismiss();
 }
 /** Four crew push a west bank while its rows telescope together. */
 private *rollBank(id:'W1'|'W2',to:0|1):Task{
  this.activity=to?'Crew retracting '+id+' clear of the running track':'Crew rolling '+id+' back to the football position';
  const team=this.crew.slice(0,4),from=this.bank[id],at=(n:number,k:number)=>{const b=bankPose(id,k),x=(n-1.5)*2.4,z=1.15,s=Math.sin(b.yaw),c=Math.cos(b.yaw);return {x:b.x+c*x+s*z,z:b.z-s*x+c*z};};
  this.dismiss();team.forEach((c,n)=>this.run(c.id,this.walk(c,at(n,from),2.8)));yield* this.join(team.map(c=>c.id));for(const c of team){c.carry=true;yield* this.turn(c,-Math.PI/2);}
  const bank=this.of(id);
  yield* this.tween(6,t=>{this.bank[id]=from+(to-from)*t;for(const i of bank)Object.assign(i,this.setPose(i));team.forEach((c,n)=>this.stride(c,at(n,this.bank[id])));});
  this.bank[id]=to;for(const i of bank)Object.assign(i,this.setPose(i));for(const c of team)this.empty(c);this.dismiss();
 }
}
const KERB=42;
