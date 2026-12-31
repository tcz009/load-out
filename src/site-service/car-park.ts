/** Opening and running a car park: cones, bollards, lift-out posts, flags, the gate, cars and bays. Pure rules; no walking, driving, timing, drawing or saving.
 * Crew orders go begin -> finish, or cancel. Cars move with moveCar. Every cone, bollard, flag and post is one counted item in one place.
 * Fictional game rules; not traffic management guidance. */
import {CAGE_ASSET,CAGE_GATE,CAGE_SLOTS,CARS,CREW,FLAG_DOWN,FLAG_LOOKS,GATE,GATE_ASSET,GATE_LOOKS,ITEMS,POST_ASSET,POST_LOOKS,SOLIDS,VAN_SLOTS,type CarKind,type LooseKind,type ParkSolid} from './car-park-data';
import {at,carBoxes,carInBay,driveLeave,drivePark,firstHit,overlaps,put,turn,type Area,type Bay,type CarStep,type Pose,type Row} from './car-paths';
export type {Bay,CarKind,CarStep,Pose,Row} from './car-paths';
export type Face='wayIn'|'toilets'|'water'|'firstAid';
export type ItemKind=LooseKind|'post';
/** Something standing on the ground. face: what a raised flag says. */
export type Loose=Pose&{id:string;kind:LooseKind;/** knocked over */down:boolean;face:Face|null};
export type SocketState='fitted'|'unlocked'|'bare'|'open';
export type Socket=Pose&{id:string;state:SocketState;post:string|null};
export type GateState='closed'|'unlatched'|'open';
export type Stage='queue'|'checked'|'gate-in'|'inside'|'parking'|'parked'|'empty'|'leaving'|'at-exit'|'gate-out'|'gone';
export type Car={id:string;kind:CarKind;guests:string[];stage:Stage;bay:string|null};
/** Where the level wants something to stand. */
export type Mark={id:string;kind:LooseKind;x:number;z:number;face?:Face};
export type PostStep='unlock'|'lift'|'cover'|'uncover'|'drop'|'lock';
export type GateStep='release'|'raise'|'lower'|'latch';
export type Order=
 |{do:'cage';on:boolean;crew:string}
 |{do:'take';from:'cage'|'van';slot:number;count:number;crew:string}
 |{do:'stow';to:'cage'|'van';slot:number;crew:string}
 |{do:'place';at:Pose;crew:string}
 |{do:'collect';item:string;crew:string}
 |{do:'stand-up';item:string;crew:string}
 |{do:'flag';item:string;/** null pulls it down */face:Face|null;crew:string}
 |{do:'post';socket:string;step:PostStep;crew:string}
 |{do:'rack-post';/** true puts the post in hand on the rack */put:boolean;crew:string}
 |{do:'check';car:string;crew:string}
 |{do:'gate';step:GateStep;/** raise only: hold it up for more than one car */hold?:boolean;crew:string}
 |{do:'patrol';crew:string};
export type Job={id:string;order:Order};
export type Tuning={/** a socket's post stays in while a car is this near, metres */stopNear:number;/** how close to its mark an item counts, metres */markNear:number;/** spare room a car needs either side, metres */carRoom:number};
/** Adjustable game defaults. */
export const TUNING:Tuning={stopNear:6,markNear:.3,carRoom:.1};
export type Park={kinds:Record<string,ItemKind>;ground:Record<string,Loose>;hands:Record<string,string[]>;/** each slot lists its items, bottom first */cage:{pose:Pose;open:boolean;slots:string[][]};van:{pose:Pose;slots:string[][]}|null;sockets:Record<string,Socket>;/** lifted posts waiting on site */rack:string[];gate:{pose:Pose;state:GateState;hold:boolean;/** cars still allowed through this opening */passes:number;/** the car under the arm */zone:string|null};rows:Record<string,Row>;bays:Record<string,Bay>;cars:Record<string,Car>;/** arrival order */queue:string[];/** order at the way out */exits:string[];marks:Mark[];blocked:Area[];jobs:Record<string,Job>;tuning:Tuning;next:number};
export type Result={park:Park;refused:string|null;id?:string;/** people who got out, to join the crowd */guests?:string[]};
/** The kit's shared action for each order, which chooses the crew animation. */
export const ORDER_VERB={cage:'open',take:'take',stow:'put',place:'place',collect:'collect','stand-up':'collect',flag:'raise',post:'open','rack-post':'put',check:'check',gate:'raise',patrol:'drive'} as const satisfies Record<Order['do'],string>;

export function newPark(p:{gate:Pose;cage:Pose;van?:Pose;/** what each cage slot starts with: up to 10 cones or 1 bollard */cageStock?:(readonly [Exclude<LooseKind,'flag'>,number]|null)[];vanStock?:(readonly [Exclude<LooseKind,'flag'>,number]|null)[];flags?:Pose[];sockets?:Pose[];rows?:Row[];bays?:Bay[];marks?:Mark[];blocked?:Area[];tuning?:Partial<Tuning>}):Park{
 const kinds:Record<string,ItemKind>={},seen:Record<string,number>={},make=(k:ItemKind)=>{const id=k+(seen[k]=(seen[k]??0)+1);kinds[id]=k;return id;},fill=(list:(readonly [Exclude<LooseKind,'flag'>,number]|null)[]|undefined,n:number)=>Array.from({length:n},(_,i)=>{const q=list?.[i];return q?Array.from({length:Math.min(q[1],ITEMS[q[0]].stack)},()=>make(q[0])):[];});
 const cage=fill(p.cageStock,CAGE_SLOTS.length),van=fill(p.vanStock,VAN_SLOTS.length),ground:Park['ground']={},sockets:Park['sockets']={};for(const f of p.flags??[]){const id=make('flag');ground[id]={...f,id,kind:'flag',down:false,face:null};}(p.sockets??[]).forEach((q,i)=>{const id='socket'+(i+1);sockets[id]={...q,id,state:'fitted',post:make('post')};});
 return structuredClone({kinds,ground,hands:{},cage:{pose:p.cage,open:false,slots:cage},van:p.van?{pose:p.van,slots:van}:null,sockets,rack:[],gate:{pose:p.gate,state:'closed' as const,hold:false,passes:0,zone:null},rows:Object.fromEntries((p.rows??[]).map(r=>[r.id,r])),bays:Object.fromEntries((p.bays??[]).map(b=>[b.id,b])),cars:{},queue:[],exits:[],marks:p.marks??[],blocked:p.blocked??[],jobs:{},tuning:{...TUNING,...p.tuning},next:1});
}
const no=(park:Park,refused:string):Result=>({park,refused});
/** Every place an item is listed. Each id must appear exactly once. */
export const whereIs=(s:Park):Record<string,string[]>=>{const o:Record<string,string[]>=Object.fromEntries(Object.keys(s.kinds).map(k=>[k,[]])),add=(id:string,w:string)=>(o[id]??=[]).push(w);for(const id of Object.keys(s.ground))add(id,'ground');for(const [c,l] of Object.entries(s.hands))for(const id of l)add(id,'hands:'+c);s.cage.slots.forEach((l,i)=>l.forEach(id=>add(id,'cage:'+(i+1))));s.van?.slots.forEach((l,i)=>l.forEach(id=>add(id,'van:'+(i+1))));for(const q of Object.values(s.sockets))if(q.post)add(q.post,'socket:'+q.id);for(const id of s.rack)add(id,'rack');return o;};
/** Height of each item in a stack above its slot. */
export const stackHeight=(kind:LooseKind,i:number)=>i*ITEMS[kind].pitch;

// ---- solids ----
const LIE={cone:{hx:.205,hz:.375,y1:.41},bollard:{hx:.222,hz:.54,y1:.44},flag:{hx:.4,hz:2.15,y1:.75}} as const;
const looseSolid=(q:Loose):ParkSolid=>{const i=q.down?LIE[q.kind]:ITEMS[q.kind],flagDown=q.kind==='flag'&&!q.down;return {id:q.id,x:q.x,z:q.z,hx:flagDown?.375:i.hx,hz:i.hz,yaw:q.heading,y0:0,y1:flagDown?1.9:i.y1};};
const fixed=(id:string,p:Pose,list:readonly ParkSolid[]):ParkSolid[]=>list.map(b=>({...put(p,b),id:id+':'+b.id,y0:b.y0,y1:b.y1}));
/** The arm at an angle in degrees: a wall until it is nearly up, then nothing in the lane. */
export function armSolid(s:Park,degrees:number):ParkSolid|null{if(degrees>=GATE.clear)return null;const c=Math.cos(degrees*Math.PI/180);return {...put(s.gate.pose,{x:GATE.pivot[0]+(GATE.to-GATE.pivot[0])*c/2,z:(GATE.z[0]+GATE.z[1])/2,hx:Math.abs((GATE.to-GATE.pivot[0])*c/2),hz:(GATE.z[1]-GATE.z[0])/2}),id:'gate:arm',y0:0,y1:2.2};}
const socketSolids=(s:Park):ParkSolid[]=>Object.values(s.sockets).filter(q=>q.state!=='open').map(q=>({id:q.id,x:q.x,z:q.z,hx:q.post?.07:.14,hz:q.post?.07:.14,yaw:q.heading,y0:0,y1:q.post?1.06:.02}));
const standing=(s:Park):Car[]=>Object.values(s.cars).filter(c=>c.bay&&(c.stage==='parked'||c.stage==='empty'));
/** Everything solid for people and vehicles. through: how far a gate or cage job has got, 0 to 1. */
export function solidsOf(s:Park,through=0):ParkSolid[]{
 const out=[...Object.values(s.ground).map(looseSolid),...fixed('cage',s.cage.pose,SOLIDS.cage),...s.van?fixed('van',s.van.pose,SOLIDS.van):[],...fixed('gate',s.gate.pose,SOLIDS.gate),...socketSolids(s).filter(q=>q.y1>.1)],g=CAGE_GATE,a=(cageLook(s,through).joints[g.node])*Math.PI/180,x=(g.x[0]+g.x[1])/2,z=(g.z[0]+g.z[1])/2,c=Math.cos(a),n=Math.sin(a);
 out.push({...put(s.cage.pose,{x:g.pivot[0]+x*c+z*n,z:g.pivot[1]-x*n+z*c,hx:(g.x[1]-g.x[0])/2,hz:(g.z[1]-g.z[0])/2,yaw:a}),id:'cage:door',y0:g.y0,y1:g.y1});const up=gateLook(s,through).joints.Arm,arm=armSolid(s,up);if(arm)out.push(arm);
 /* Its short end sticks out at waist height on the far side of the post. */if(arm){const c=Math.cos(up*Math.PI/180),len=(GATE.pivot[0]-GATE.from)*c;out.push({...put(s.gate.pose,{x:GATE.pivot[0]-len/2,z:(GATE.z[0]+GATE.z[1])/2,hx:len/2,hz:(GATE.z[1]-GATE.z[0])/2}),id:'gate:tail',y0:0,y1:1.1});}
 for(const q of standing(s))carBoxes(q.kind,carInBay(q.kind,s.bays[q.bay!].pose)).forEach((b,i)=>out.push({...b,id:q.id+':'+i,y0:b.y0!,y1:b.y1!}));return out;
}
/** What would stop a car in the lanes and bays: items, posts, open sockets, parked cars and walls. */
const inLane=(s:Park,skip?:string)=>[...Object.values(s.ground).map(looseSolid),...socketSolids(s),...fixed('cage',s.cage.pose,SOLIDS.cage),...s.van?fixed('van',s.van.pose,SOLIDS.van):[],...s.blocked.map((b,i)=>({...b,id:'wall'+i})),...standing(s).filter(c=>c.id!==skip).flatMap(c=>carBoxes(c.kind,carInBay(c.kind,s.bays[c.bay!].pose)).map(b=>({...b,id:c.id})))];
/** The drive a car needs next: into its bay, or out of it. */
export function driveFor(s:Park,id:string):CarStep[]|null{const c=s.cars[id],b=c?.bay?s.bays[c.bay]:undefined;if(!b)return null;const lane=s.rows[b.row].lane;return ['parked','empty','leaving'].includes(c.stage)?driveLeave(c.kind,lane,b.pose):drivePark(c.kind,lane,b.pose);}
function wayBlocked(s:Park,id:string):string|null{const p=driveFor(s,id);if(!p)return 'That bay is too close to the lane.';const hit=firstHit(s.cars[id].kind,p,inLane(s,id),s.tuning.carRoom);if(!hit)return null;const k=s.kinds[hit.id];return s.sockets[hit.id]?s.sockets[hit.id].post?'Lift the post out of the way first.':'Cover the open socket first.':k?'A '+k+' is in the way.':'Something is in the way.';}

// ---- marks ----
const doneBy=(s:Park,m:Mark)=>Object.values(s.ground).find(q=>q.kind===m.kind&&!q.down&&(!m.face||q.face===m.face)&&Math.hypot(q.x-m.x,q.z-m.z)<=s.tuning.markNear);
/** Marks that still need something. An item can only fill one mark. */
export function toDo(s:Park):Mark[]{const used=new Set<string>();return s.marks.filter(m=>{const q=Object.values(s.ground).find(g=>!used.has(g.id)&&doneBy({...s,ground:{[g.id]:g}},m));if(q)used.add(q.id);return !q;});}

// ---- crew orders ----
export const freeBays=(s:Park):string[]=>{const taken=new Set(Object.values(s.cars).map(c=>c.bay));return Object.keys(s.bays).filter(b=>!taken.has(b));};
const holding=(s:Park,crew:string)=>s.hands[crew]??[];
/** What an order holds until it ends. A leading + can be shared by others who also only share it. */
export function holds(o:Order):string[]{const k=['crew:'+o.crew];switch(o.do){case 'cage':k.push('cage');break;case 'take':k.push((o.from==='cage'?'+cage':'van'),o.from+':'+o.slot);break;case 'stow':k.push((o.to==='cage'?'+cage':'van'),o.to+':'+o.slot);break;case 'collect':case 'stand-up':case 'flag':k.push('item:'+o.item);break;case 'post':k.push('socket:'+o.socket);break;case 'rack-post':k.push('rack');break;case 'check':k.push('car:'+o.car);break;case 'gate':k.push('gate');break;case 'patrol':k.push('patrol');}return k;}
const clash=(a:string[],b:string[])=>a.find(x=>b.some(y=>x.replace('+','')===y.replace('+','')&&!(x[0]==='+'&&y[0]==='+')));
const POST_FLOW:Record<PostStep,[SocketState,SocketState]>={unlock:['fitted','unlocked'],lift:['unlocked','bare'],cover:['bare','open'],uncover:['open','bare'],drop:['bare','unlocked'],lock:['unlocked','fitted']};
const GATE_FLOW:Record<GateStep,[GateState,GateState]>={release:['closed','unlatched'],raise:['unlatched','open'],lower:['open','unlatched'],latch:['unlatched','closed']};
const slotSpot=(w:'cage'|'van',slot:number)=>CREW.find(c=>c.kind===w&&c.id==='slot'+slot);
function placeBlocked(s:Park,kind:LooseKind,p:Pose):string|null{const me=looseSolid({...p,id:'new',kind,down:false,face:null}),cars=standing(s).flatMap(c=>carBoxes(c.kind,carInBay(c.kind,s.bays[c.bay!].pose)));return [...inLane(s),...cars,...fixed('gate',s.gate.pose,SOLIDS.gate)].some(b=>overlaps(me,b))?'Something is already there.':overlaps(me,put(s.gate.pose,{x:0,z:.14,hx:1.6,hz:.6}))?'Keep the gate clear.':null;}

/** Why an order cannot start now, in words a player can act on. Null means go ahead. */
export function why(s:Park,o:Order):string|null{
 const mine=holds(o);for(const j of Object.values(s.jobs)){const hit=clash(mine,holds(j.order));if(hit)return hit.startsWith('crew:')?'That crew member is busy.':'Someone else is using that.';}
 const has=holding(s,o.crew),kind=has.length?s.kinds[has[0]]:undefined;
 switch(o.do){
  case 'cage':return has.length?'Put that down first.':s.cage.open===o.on?'It is already like that.':null;
  case 'take':{
   const box=o.from==='cage'?s.cage:s.van,slot=box?.slots[o.slot-1];if(!slot)return 'There is no slot there.';if(o.from==='cage'&&!s.cage.open)return 'Open the cage first.';if(slotSpot(o.from,o.slot)?.from==='none')return 'Nobody can reach that far in.';
   if(!slot.length)return 'That slot is empty.';const k=s.kinds[slot[0]] as LooseKind;if(kind&&kind!==k)return 'Put that down first.';if(!Number.isInteger(o.count)||o.count<1||o.count>slot.length)return 'There are not that many.';return has.length+o.count>ITEMS[k].carry?'That is too many to carry.':null;}
  case 'stow':{
   const box=o.to==='cage'?s.cage:s.van,slot=box?.slots[o.slot-1];if(!slot)return 'There is no slot there.';if(!kind)return 'There is nothing in hand.';if(kind!=='cone'&&kind!=='bollard')return 'That does not go in there.';if(o.to==='cage'&&!s.cage.open)return 'Open the cage first.';if(slotSpot(o.to,o.slot)?.from==='none')return 'Nobody can reach that far in.';
   return slot.length&&s.kinds[slot[0]]!==kind||slot.length+has.length>ITEMS[kind].stack?'That slot is full.':null;}
  case 'place':return !kind?'There is nothing in hand.':kind==='post'?'A post goes back in its socket or on the rack.':placeBlocked(s,kind,o.at);
  case 'collect':{const q=s.ground[o.item];if(!q)return 'That is not on the ground.';if(q.down)return 'Stand it up first.';if(q.face)return 'Pull the flag down first.';if(kind&&(kind!==q.kind||has.length>=ITEMS[q.kind].carry))return kind===q.kind?'That is too many to carry.':'Put that down first.';return null;}
  case 'stand-up':return has.length?'Put that down first.':!s.ground[o.item]?'That is not on the ground.':s.ground[o.item].down?null:'It is already standing.';
  case 'flag':{const q=s.ground[o.item];return has.length?'Put that down first.':q?.kind!=='flag'?'That is not a flag.':q.down?'Stand it up first.':q.face===o.face?'It is already like that.':q.face&&o.face?'Pull the flag down first.':null;}
  case 'post':{
   const q=s.sockets[o.socket];if(!q)return 'There is no socket there.';if(q.state!==POST_FLOW[o.step][0]||o.step==='lift'&&!q.post||o.step==='lock'&&!q.post)return 'That is not the next thing to do.';if(o.step==='drop'?kind!=='post':has.length)return o.step==='drop'?'Bring a post first.':'Put that down first.';
   const near=Object.values(s.cars).some(c=>{const p=waitingAt(s,c);return p&&Math.hypot(p.x-q.x,p.z-q.z)<s.tuning.stopNear;});return near&&o.step==='lift'?'Wait until the car has gone.':null;}
  case 'rack-post':return o.put?kind==='post'?null:'There is no post in hand.':has.length?'Put that down first.':s.rack.length?null:'There are no posts on the rack.';
  case 'check':{const c=s.cars[o.car];if(!c)return 'That car is not here.';if(has.length)return 'Put that down first.';if(c.stage!=='queue')return 'That car has been checked.';if(s.queue[0]!==c.id)return 'Check the first car in the queue.';return freeBays(s).length?null:'The car park is full.';}
  case 'gate':{if(has.length)return 'Put that down first.';if(s.gate.state!==GATE_FLOW[o.step][0])return 'That is not the next thing to do.';return o.step==='lower'&&s.gate.zone?'Wait until the car is clear.':null;}
  case 'patrol':return has.length?'Put that down first.':null;
 }
}
export function begin(park:Park,order:Order):Result{const r=why(park,order);if(r)return no(park,r);const s=structuredClone(park),id='j'+s.next++;s.jobs[id]={id,order:structuredClone(order)};return {park:s,refused:null,id};}
export function finish(park:Park,id:string):Result{
 const j=park.jobs[id];if(!j)return no(park,'That job has already ended.');const s=structuredClone(park),o=s.jobs[id].order;delete s.jobs[id];const hand=s.hands[o.crew]??=[];
 switch(o.do){
  case 'cage':s.cage.open=o.on;break;case 'take':hand.push(...(o.from==='cage'?s.cage:s.van!).slots[o.slot-1].splice(-o.count));break;case 'stow':(o.to==='cage'?s.cage:s.van!).slots[o.slot-1].push(...hand.splice(0));break;
  case 'place':{const kind=s.kinds[hand.at(-1)!] as LooseKind,r=placeBlocked(s,kind,o.at);if(r)return no(park,r);const item=hand.pop()!;s.ground[item]={x:o.at.x,z:o.at.z,heading:o.at.heading,id:item,kind,down:false,face:null};break;}
  case 'collect':if(s.ground[o.item].down)return no(park,'Stand it up first.');delete s.ground[o.item];hand.push(o.item);break;case 'stand-up':s.ground[o.item].down=false;break;case 'flag':s.ground[o.item].face=o.face;break;
  case 'post':{const q=s.sockets[o.socket];q.state=POST_FLOW[o.step][1];if(o.step==='lift'){hand.push(q.post!);q.post=null;}if(o.step==='drop')q.post=hand.pop()!;break;}
  case 'rack-post':if(o.put)s.rack.push(hand.pop()!);else hand.push(s.rack.pop()!);break;
  case 'check':{const c=s.cars[o.car],b=freeBays(s)[0];if(!b)return no(park,'The car park is full.');c.bay=b;c.stage='checked';break;}
  case 'gate':s.gate.state=GATE_FLOW[o.step][1];if(o.step==='raise'){s.gate.hold=!!o.hold;s.gate.passes=1;}if(o.step==='lower'){s.gate.hold=false;s.gate.passes=0;}break;
  case 'patrol':break;
 }
 if(!hand.length)delete s.hands[o.crew];return {park:s,refused:null};
}
/** Stop a job. Nothing has moved until finish, so everything stays or goes back where it was. */
export function cancel(park:Park,id:string):Result{if(!park.jobs[id])return no(park,'That job has already ended.');const s=structuredClone(park);delete s.jobs[id];return {park:s,refused:null};}
/** A vehicle or a crowd knocked something over. Posts do not fall. */
export function knock(park:Park,item:string):Result{if(!park.ground[item])return no(park,'That is not on the ground.');if(park.ground[item].down)return no(park,'It is already over.');const s=structuredClone(park);s.ground[item].down=true;s.ground[item].face=null;return {park:s,refused:null};}

// ---- cars ----
export function carArrives(park:Park,id:string,kind:CarKind,guests:string[]):Result{if(park.cars[id])return no(park,'That car is already here.');if(!guests.length||guests.length>CARS[kind].seats)return no(park,'That is the wrong number of people.');if(guests.some(g=>Object.values(park.cars).some(c=>c.stage!=='gone'&&c.guests.includes(g))))return no(park,'Someone is in two cars.');const s=structuredClone(park);s.cars[id]={id,kind,guests:[...guests],stage:'queue',bay:null};s.queue.push(id);return {park:s,refused:null};}
/** Where a waiting car stops, nose at the line. Cars behind keep a car's length and a bit. */
export function waitingAt(s:Park,c:Car):Pose|null{const line=(list:string[],stop:readonly number[],turnBy:number):Pose|null=>{const i=list.indexOf(c.id);if(i<0)return null;const back=list.slice(0,i).reduce((n,id)=>n+CARS[s.cars[id].kind].nose-CARS[s.cars[id].kind].tail+1.2,0)+CARS[c.kind].nose,p=at(s.gate.pose,stop[0],stop[1]+Math.sign(stop[1])*back);return {...p,heading:turn(s.gate.pose.heading+turnBy)};};return c.stage==='queue'||c.stage==='checked'?line(s.queue,GATE.stopIn,Math.PI):c.stage==='at-exit'?line(s.exits,GATE.stopOut,0):null;}
export type CarMove='enter'|'clear'|'park'|'parked'|'get-out'|'get-in'|'leave'|'reach-exit'|'exit'|'gone';
const MOVES:Record<CarMove,[Stage,Stage]>={enter:['checked','gate-in'],clear:['gate-in','inside'],park:['inside','parking'],parked:['parking','parked'],'get-out':['parked','empty'],'get-in':['empty','parked'],leave:['parked','leaving'],'reach-exit':['leaving','at-exit'],exit:['at-exit','gate-out'],gone:['gate-out','gone']};
/** Why a car cannot make its next move yet. guests is needed for get-in. */
export function whyMove(s:Park,id:string,m:CarMove,guests?:readonly string[]):string|null{
 const c=s.cars[id];if(!c)return 'That car is not here.';if(c.stage!==MOVES[m][0])return c.stage==='queue'&&m==='enter'?'Check the car first.':c.stage==='empty'&&m==='leave'?'Wait for everyone to get back in.':'The car is not ready for that.';
 if(m==='enter'||m==='exit'){if((m==='enter'?s.queue:s.exits)[0]!==id)return 'Wait for the car in front.';if(s.gate.zone)return 'Wait until the car is clear.';if(s.gate.state!=='open'||Object.values(s.jobs).some(j=>j.order.do==='gate'))return 'Wait for the barrier.';if(!s.gate.hold&&s.gate.passes<1)return 'One car at a time. Lower the barrier first.';}
 if(m==='park'||m==='leave'){const row=s.bays[c.bay!].row;if(Object.values(s.cars).some(q=>q.id!==id&&(q.stage==='parking'||q.stage==='leaving')&&s.bays[q.bay!]?.row===row))return 'Wait for the other car.';return wayBlocked(s,id);}
 if(m==='get-in'&&(guests?.length!==c.guests.length||!c.guests.every(g=>guests.includes(g))))return 'Wait for everyone to get back in.';return null;
}
export function moveCar(park:Park,id:string,m:CarMove,guests?:readonly string[]):Result{
 const r=whyMove(park,id,m,guests);if(r)return no(park,r);const s=structuredClone(park),c=s.cars[id];c.stage=MOVES[m][1];
 if(m==='enter'||m==='exit'){(m==='enter'?s.queue:s.exits).shift();s.gate.zone=id;if(!s.gate.hold)s.gate.passes--;}if(m==='clear'||m==='gone')s.gate.zone=null;if(m==='reach-exit'){c.bay=null;s.exits.push(id);}
 return {park:s,refused:null,...(m==='get-out'?{guests:[...c.guests]}:{})};
}

// ---- looks ----
type Look={asset:string;joints:Record<string,number>;show:string[];hide:string[]};
const span=(u:number,a:number,b:number)=>Math.min(1,Math.max(0,(u-a)/(b-a))),job=<D extends Order['do']>(s:Park,d:D)=>Object.values(s.jobs).map(j=>j.order).find((o):o is Extract<Order,{do:D}>=>o.do===d);
export function cageLook(s:Park,through=0):Look{const o=job(s,'cage'),f=o?(o.on?through:1-through):s.cage.open?1:0;return {asset:CAGE_ASSET,joints:{Gate_Latch:-90*span(f,0,.25),Gate_Front:CAGE_GATE.open*span(f,.25,1)},show:[],hide:[]};}
export function gateLook(s:Park,through=0):Look{
 const o=job(s,'gate'),g=s.gate,from=GATE_LOOKS[g.state].joints,to=o?GATE_LOOKS[GATE_FLOW[o.step][1]].joints:from,back=o?.step==='lower',joints=Object.fromEntries(Object.keys(from).map(k=>{const [a,b]=k==='Pin_Hold'?back?[0,.15]:[.85,1]:k==='Arm'&&o?back?[.15,1]:[0,.85]:[0,1];return [k,from[k]+(to[k]-from[k])*(o?span(through,a,b):0)];}));
 const green=g.state==='open'&&!g.zone&&!o&&(g.hold||g.passes>0);return {asset:GATE_ASSET,joints,show:[green?'Lamp_Green':'Lamp_Red'],hide:[green?'Lamp_Red':'Lamp_Green']};
}
/** A socket. The lifted post itself is drawn in hand or on the rack from the same model's Post part. */
export function postLook(s:Park,id:string,through=0):Look{
 const q=s.sockets[id],o=Object.values(s.jobs).map(j=>j.order).find((v):v is Extract<Order,{do:'post'}>=>v.do==='post'&&v.socket===id),u=o?through:0,open=POST_LOOKS.fitted.joints.Socket_Cover,up=POST_LOOKS.lifting.joints.Post;
 const cover=o?.step==='cover'?open*(1-u):o?.step==='uncover'?open*u:q.state==='open'?0:open,post=q.post?o?.step==='lift'?up*u:0:o?.step==='drop'?up*(1-u):0,show=(q.post||o?.step==='drop'&&u>0?['Post']:[]).concat(q.state==='fitted'&&!(o?.step==='unlock'&&u>=1)||o?.step==='lock'&&u>=1?['Padlock']:[]);
 return {asset:POST_ASSET,joints:{Post:post,Socket_Cover:cover},show,hide:['Post','Padlock'].filter(n=>!show.includes(n))};
}
/** A flag. wind: degrees the arm turns, the same for every flag. */
export function flagLook(s:Park,id:string,through=0,wind=0):Look{
 const q=s.ground[id],o=Object.values(s.jobs).map(j=>j.order).find((v):v is Extract<Order,{do:'flag'}>=>v.do==='flag'&&v.item===id),f=o?o.face?through:1-through:q?.face?1:0,face=o?.face??q?.face??null,shown=face&&f>0?FLAG_LOOKS[face].show:[],all=[...FLAG_LOOKS.wayIn.show,...FLAG_LOOKS.wayIn.hide];
 return {asset:ITEMS.flag.asset,joints:{Mast:FLAG_DOWN.stretch+(1-FLAG_DOWN.stretch)*f,Mast_Top:FLAG_DOWN.slide*(1-f)+0,Arm:f>=1?wind:0},show:[...shown],hide:all.filter(n=>!shown.includes(n))};
}
/** Wheel joints for a point on a drive. */
export const wheelsOf=(kind:CarKind,p:Pick<CarStep,'steer'|'driven'>):Record<string,number>=>{const spin=p.driven/CARS[kind].wheel*180/Math.PI;return {Steer_FrontL:p.steer,Steer_FrontR:p.steer,Wheel_FrontL:spin,Wheel_FrontR:spin,Wheel_RearL:spin,Wheel_RearR:spin};};
/** Where someone stands, faces and reaches. kind and id come from the crew list. Null when nowhere clear was found. */
export function crewAt(kind:string,id:string,pose:Pose):{x:number;z:number;heading:number;hand:[number,number,number];posture:'stand'|'stoop'|'crouch';seconds:number}|null{const c=CREW.find(q=>q.kind===kind&&q.id===id);if(!c||c.from==='none')return null;const p=at(pose,c.stand[0],c.stand[1]),h=at(pose,c.hand[0],c.hand[2]);return {...p,heading:turn(c.face+pose.heading),hand:[h.x,c.hand[1],h.z],posture:c.posture,seconds:c.seconds};}
