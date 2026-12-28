import {penetration} from '../plant/forklift-motion';
import {PEDESTRIAN_RADIUS,PedestrianWalker,pedestrianClear,pedestrianOutside,pedestrianRecovery,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {BIN_HOME,BIN_OUT,BROOM_HOME,CHAIR,CLEANER,CURTAIN,HALL,HEAP,REST,SETTINGS,SPAWN,STACK,SWITCH,TROLLEY_HOME,bayOf,chairSolid,crewOf,fixedSolids,noTally,setSpotsOf,shiftOf,spotsOf,stackSolid,stacksFor,stacksOut,stagesOf,type Point,type Pose,type Settings,type Shift,type Slot,type StageId,type Tally} from './chair-plan';
/** Chair Clear-up, played out with no drawing at all: who stands where, what is
 * in whose hands, how a stack leans and sways, and what counts as done. The
 * whole hall is one plain object, so it can be saved, tested and read back. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),PI=Math.PI;
export const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** A point `x` to the left and `z` ahead of something that faces `yaw`. */
export const ahead=(p:Pose,x:number,z:number):Point=>({x:p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),z:p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw)});
const inside=(p:Pose,q:Point):Point=>{const x=q.x-p.x,z=q.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);return {x:x*c-z*s,z:x*s+z*c};};

export type At='floor'|'you'|'crew-0'|'crew-1'|'stack'|'row';
export type Chair=Pose&{id:number;tip?:boolean;at:At};
/** `dx` and `dz` are how far this chair sits off the one below it. */
export type Item={id:number;dx:number;dz:number};
/** `slot` is a taped place, or 'trolley-0' and 'trolley-1' for the two sides of the deck. */
export type Stack={slot:string;items:Item[]};
export type Hall={
 shift:1|2|3;stage:StageId;me:Pose;chairs:Chair[];stacks:Stack[];trolley:Pose;bin:Pose;push:''|'trolley'|'bin';
 /** Rubbish not in the sack yet, by its number in the plan. */litter:number[];/** Which of it has come off its chair, and where it lies. */fallen:(Point&{id:number})[];sack:number;binned:number;
 bits:(Point&{kind:string;turn:number;/** in front of the broom, this far to its left */on?:number})[];broom:boolean;/** The curtain is pulled. */open:boolean;/** Stacks counted so far. */counted:string[];/** The count came up short. */short:boolean;
 crew:(Pose&{hand:number})[];tally:Tally;
};
/** Half the width of the broom head. */
export const BROOM=.7;
export const SACK=8,TROLLEY={hx:.75,hz:.5,handle:-.92,side:.39} as const,BIN={hx:.34,hz:.42,handle:-.8} as const;
/** How far the deck stands from the middle of the stacks when it is in place. */
export const DOCK=.96;
export const SQUARE=.05,CATCH=.17,LEAN_MAX=.3,SPILL=.26;
const REACH=.98,STAND=.22;

export function newHall(shift:Shift,o:Settings=SETTINGS):Hall{
 return {shift:shift.id,stage:stagesOf(shift,o)[0].id,me:{...SPAWN},chairs:shift.chairs.map(c=>({id:c.id,x:c.x,z:c.z,yaw:c.yaw,...c.tip?{tip:true}:{},at:'floor' as At})),stacks:[],trolley:{...TROLLEY_HOME},bin:{...BIN_HOME},push:'',
  litter:shift.litter.map(l=>l.id),fallen:[],sack:0,binned:0,bits:shift.bits.map(b=>({x:b.x,z:b.z,kind:b.kind,turn:b.turn})),broom:false,open:false,counted:[],short:false,crew:REST.slice(0,shift.crew).map(p=>({...p,hand:0})),tally:noTally()};
}
// ---- places ---------------------------------------------------------------------
export type Dock={id:string;/** the two taped places, left out if there is no such place */slots:(Slot|undefined)[];pose:Pose;/** where to line up from */from:Point};
/** Taped places in twos, and where the trolley stands to serve each pair. */
export function docksOf(kind:'spot'|'bay'|'set',shift:Shift,o:Settings=SETTINGS):Dock[]{
 const list=kind==='spot'?spotsOf(shift,o):kind==='bay'?bayOf(shift,o):setSpotsOf(shift,o),out:Dock[]=[];
 for(let i=0;i<list.length;i+=2){const a=list[i],b=list[i+1],step=list[1]?{x:list[1].x-list[0].x,z:list[1].z-list[0].z}:{x:.78*Math.cos(a.yaw),z:-.78*Math.sin(a.yaw)},mid={x:a.x+step.x/2,z:a.z+step.z/2,yaw:a.yaw},at=ahead(mid,0,DOCK);out.push({id:kind+'-dock-'+(i/2+1),slots:[a,b],pose:{...at,yaw:turned(a.yaw+PI)},from:ahead(mid,0,DOCK+1.15)});}
 return out;
}
export const slotPose=(slot:string,h:Hall,shift:Shift,o:Settings=SETTINGS):Pose=>{
 if(slot.startsWith('trolley')){const p=ahead(h.trolley,slot==='trolley-0'?TROLLEY.side:-TROLLEY.side,0);return {...p,yaw:turned(h.trolley.yaw+PI)};}
 return [...spotsOf(shift,o),...bayOf(shift,o),...setSpotsOf(shift,o)].find(s=>s.id===slot)!;
};
/** How far the top of a stack has crept from its bottom. */
export const leanOf=(s:Stack):Point=>s.items.reduce((n,i)=>({x:n.x+i.dx,z:n.z+i.dz}),{x:0,z:0});
export const visible=(h:Hall,id:number)=>h.open||id!==h.chairs.length;
export const loose=(h:Hall)=>h.chairs.filter(c=>c.at==='floor'&&visible(h,c.id));
/** Everything solid on the floor, people left out. `skip` leaves out what is being pushed. */
export function hallSolids(h:Hall,shift:Shift,o:Settings=SETTINGS,skip=''):PedestrianSolid[]{
 return [...fixedSolids(h.open),...h.chairs.filter(c=>c.at==='floor'||c.at==='row').map(chairSolid),
  ...h.stacks.filter(s=>!s.slot.startsWith('trolley')&&s.items.length).map(s=>stackSolid(slotPose(s.slot,h,shift,o),'stack-'+s.slot)),
  ...skip==='trolley'?[]:[{id:'trolley',x:h.trolley.x,z:h.trolley.z,halfX:TROLLEY.hx,halfZ:TROLLEY.hz,yaw:h.trolley.yaw}],...skip==='bin'?[]:[{id:'bin',x:h.bin.x,z:h.bin.z,halfX:BIN.hx,halfZ:BIN.hz,yaw:h.bin.yaw}]];
}
const person=(p:Point,id:string):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:STAND,halfZ:STAND});
/** One stride, sliding along whatever is in the way. Every stride taken is clear from end to end. */
export function slide(from:Point,dx:number,dz:number,solids:readonly PedestrianSolid[]):Point{
 const l=Math.hypot(dx,dz);if(l<1e-6)return from;const a=Math.atan2(dx,dz);
 for(const t of [0,.25,-.25,.5,-.5,.8,-.8,1.1,-1.1,1.4,-1.4]){const k=l*Math.cos(t),to={x:from.x+Math.sin(a+t)*k,z:from.z+Math.cos(a+t)*k};if(pedestrianSegmentClear(from,to,solids))return to;}return from;
}
// ---- what the hands can do ---------------------------------------------------------
export type OfferId='litter'|'tip'|'lift'|'two'|'square'|'trolley'|'load'|'unload'|'curtain'|'broom'|'shovel'|'take'|'bin'|'stand'|'switch';
export type Offer={id:OfferId;label:string;hold:number;/** the chair, piece of rubbish or stack */of?:number|string};
const OFFERS:Record<OfferId,[string,number]>={litter:['PICK UP',.16],tip:['TIP IT IN',.7],lift:['LIFT',.18],two:['TAKE TWO',.28],square:['SQUARE UP',.6],trolley:['PUSH',.12],load:['SLIDE ON',.8],unload:['SLIDE OFF',.8],curtain:['PULL',.9],broom:['BROOM',.18],shovel:['SHOVEL',.9],take:['TAKE ONE',.18],bin:['TIP BACK',.3],stand:['STAND IT',.3],switch:['LIGHTS OFF',.5]};
export type Aim={kind:'stack'|'row';/** taped place, or the number of the row place */to:string;/** where the chair in hand is, off square, in the world */x:number;z:number;/** below zero while it hangs; 0 to 1 on its way down */drop:number;/** 0 as the chair starts across, 1 once the person is close enough to hold it over the place */near?:number;t:number};
export type Input={/** which way to go in the hall, up to 1 long */x:number;z:number;/** the hand button is down */act:boolean;/** metres a finger has dragged the chair since last time */dx?:number;dz?:number;/** the finger has let go of it */release?:boolean;/** the other button: put it down, or let go */letGo?:boolean};
export type Event={kind:'step'|'litter'|'tip'|'lift'|'clean'|'crooked'|'miss'|'full'|'topple'|'drop'|'put'|'shed'|'swap'|'square'|'grab'|'let-go'|'load'|'unload'|'curtain'|'count'|'short'|'broom'|'heap'|'sweep'|'slip'|'shovel'|'bin'|'stand'|'switch'|'knock'|'spill'|'crew'|'stage'|'no-room'|'done';at?:Point;n?:number;id?:string};
type Worker={walker:PedestrianWalker;goal:number;to:string;wait:number;stuck:number};

export class ChairJob{
 events:Event[]=[];aim:Aim|null=null;/** 0 to 1 through the job under the button */held=0;done=false;
 /** Forward speed of whatever is being pushed, and how fast it is swinging round. */speed=0;swing=0;
 /** How far a tall load leans over on the trolley: across and along, in radians. */
 sway={x:0,z:0,vx:0,vz:0};wobble=0;private vel={x:0,z:0};private latch=false;private back=false;private shy:{to:string;t:number}|null=null;private knockWait=0;private countWait=0;private workers:Worker[]=[];/** goes up whenever something other than a person moves */rev=0;private slots:Slot[];
 constructor(readonly h:Hall,readonly o:Settings=SETTINGS){this.slots=[...spotsOf(this.shift,o),...bayOf(this.shift,o),...setSpotsOf(this.shift,o)];this.workers=h.crew.map(()=>({walker:new PedestrianWalker(),goal:0,to:'',wait:0,stuck:0}));this.free();}
 get shift(){return shiftOf(this.h.shift);}
 get hands(){return this.h.chairs.filter(c=>c.at==='you');}
 get stages(){return stagesOf(this.shift,this.o);}
 chair(id:number){return this.h.chairs[id-1];}
 stackAt(slot:string){return this.h.stacks.find(s=>s.slot===slot);}
 poseOf(slot:string){return slotPose(slot,this.h,this.shift,this.o);}
 private say(e:Event){this.events.push(e);if(e.kind!=='step')this.rev++;}
 /** A save made in a spot that is no longer clear steps out to the nearest clear floor. */
 private free(){const s=this.solids();if(!pedestrianClear(this.h.me,s)){const p=pedestrianOutside(this.h.me,s);if(p)Object.assign(this.h.me,p);}}
 // ---- solid things
 /** What the player must not walk through. */
 solids(skip=''):PedestrianSolid[]{return [...this.still(skip),...this.h.crew.map((c,i)=>person(c,'crew-'+i))];}
 private kept=new Map<string,{key:string;list:PedestrianSolid[]}>();
 /** The same list as `hallSolids`, made again only when something has moved. */
 private still(skip=''):PedestrianSolid[]{const h=this.h,t=h.trolley,b=h.bin,key=this.rev+','+h.open+','+(skip==='trolley'?'':t.x+','+t.z+','+t.yaw)+','+(skip==='bin'?'':b.x+','+b.z+','+b.yaw),k=this.kept.get(skip);if(k?.key===key)return k.list;const list=hallSolids(h,this.shift,this.o,skip);this.kept.set(skip,{key,list});return list;}
 /** The stack, chair or person that would be under the thing being pushed, or null for clear floor. */
 blocks(kind:'trolley'|'bin',p:Pose,solids=this.solids(kind)):string|null{
  const size=kind==='trolley'?TROLLEY:BIN,r={x:p.x,z:p.z,hx:size.hx,hz:size.hz,yaw:p.yaw};for(const s of solids)if(penetration(r,{x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0})>0)return s.id;
  const q=ahead(p,0,size.handle);for(const s of solids)if(!pedestrianClear(q,[s]))return s.id;return null;
 }
 /** Bare floor near a point for a chair to land on: clear of kit, people and the trolley's handle. */
 private floorNear(at:Point,yaw:number,tip:boolean,from=0):Pose|null{
  const solids=[...this.solids(),person(this.h.me,'you'),person(ahead(this.h.trolley,0,TROLLEY.handle-.1),'handle'),...this.slots.filter(s=>!s.id.startsWith('set')||this.h.stage==='rows').map(s=>stackSolid(s,s.id))],hz=(tip?.42:CHAIR.hz)+.04;
  // Never on anybody's feet: the same body the walking rule uses, and a little over.
  const people=[this.h.me,...this.h.crew];
  for(let r=from;r<4;r+=.2)for(let i=0;i<(r?16:1);i++){const p={x:at.x+Math.sin(i*PI/8)*r,z:at.z+Math.cos(i*PI/8)*r,yaw},box:PedestrianSolid={id:'here',x:p.x,z:p.z,halfX:CHAIR.hx,halfZ:hz-.04,yaw};if(!people.every(w=>pedestrianClear(w,[box],.3)))continue;if(p.x<CURTAIN.x+.6||Math.abs(p.x)>HALL.x1-.8||p.z>HALL.z1-.9||p.z<-5.2)continue;if(solids.every(s=>penetration({...p,hx:CHAIR.hx+.04,hz},{x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0})<=0))return p;}
  return null;
 }
 private fall(c:Chair,at:Point){const p=this.floorNear(at,c.yaw+1.1,true,.2)??this.floorNear(at,c.yaw,false,0)??{...ahead(this.h.me,0,-1),yaw:c.yaw};Object.assign(c,p,{at:'floor',tip:true});this.rev++;}
 // ---- stacks
 /** Taped places a chair can go to now: a stack with room, or bare tape if another stack may be begun. */
 places():string[]{
  if(this.h.stage!=='chairs'&&this.h.stage!=='count')return [];const full=this.h.stacks.filter(s=>s.items.length),open=full.filter(s=>!s.slot.startsWith('trolley')&&s.items.length<this.o.stackHeight).map(s=>s.slot);
  // One on the go for each pair of hands: finish a stack before starting the next.
  if(full.length<stacksFor(this.shift,this.o)&&open.length<1+this.h.crew.length){const kind=this.o.movedBy==='carried'?'bay':'spot';for(const s of this.slots)if(s.id.startsWith(kind)&&!full.some(f=>f.slot===s.id))open.push(s.id);}return open;
 }
 /** Row places still bare. */
 marks():number[]{return this.h.stage!=='rows'?[]:this.shift.rows.map((_,i)=>i).filter(i=>!this.h.chairs.some(c=>c.at==='row'&&gap(c,this.shift.rows[i])<.3));}
 /** A load may go once nothing more can be added to it. */
 ready(s:Stack|undefined){return !!s&&s.items.length>0&&(s.items.length>=this.o.stackHeight||!this.h.chairs.some(c=>c.at==='floor'&&visible(this.h,c.id)||c.at==='you'||c.at.startsWith('crew')));}
 /** The stacks brought back out for the rows: the last ones in the bay. */
 marked():string[]{const bay=bayOf(this.shift,this.o),n=stacksOut(this.shift,this.o),first=Math.floor((bay.length-n)/2)*2;return this.h.stage==='rows'?bay.slice(first).map(s=>s.id):[];}
 get loaded(){return this.h.stacks.filter(s=>s.slot.startsWith('trolley')&&s.items.length);}
 /** Where the trolley is wanted next, or null when there is nothing for it to do. */
 dock():Dock|null{
  const h=this.h,has=(d:Dock)=>d.slots.map(s=>s&&this.stackAt(s.id)).filter((s):s is Stack=>!!s&&s.items.length>0),room=(d:Dock)=>d.slots.filter(s=>s&&!this.stackAt(s.id)?.items.length).length>=this.loaded.length;
  if(h.stage==='rows'){if(this.loaded.length)return docksOf('set',this.shift,this.o).find(room)??null;const m=this.marked();return docksOf('bay',this.shift,this.o).find(d=>has(d).some(s=>m.includes(s.slot)))??null;}
  if(h.stage!=='chairs')return null;
  if(this.loaded.length)return docksOf('bay',this.shift,this.o).find(room)??null;
  return docksOf('spot',this.shift,this.o).find(d=>{const l=has(d);return l.length>0&&l.every(s=>this.ready(s))&&(l.length===2||!this.moreFor(d));})??null;
 }
 /** Could the other place of this pair still be filled? */
 private moreFor(d:Dock){return d.slots.some(s=>s&&!this.stackAt(s.id)?.items.length&&this.places().includes(s.id))&&this.h.chairs.some(c=>c.at==='floor'&&visible(this.h,c.id)||c.at==='you'||c.at.startsWith('crew'));}
 /** How the trolley sits against a dock. */
 fit(d:Dock){const q=inside(d.pose,this.h.trolley),turn=Math.abs(turned(this.h.trolley.yaw-d.pose.yaw));return {across:q.x,along:q.z,turn,on:Math.abs(q.x)<.17&&q.z>-.32&&q.z<.5&&turn<.2};}
 // ---- offers
 offer():Offer|null{
  const h=this.h,me=h.me,make=(id:OfferId,of?:number|string):Offer=>({id,label:OFFERS[id][0],hold:OFFERS[id][1],...of===undefined?{}:{of}}),near=(p:Point,r=REACH)=>gap(me,p)<r;if(this.done||this.aim)return null;
  if(h.push==='trolley'){const d=this.dock();return d&&Math.abs(this.speed)<.5&&this.fit(d).on?make(this.loaded.length?'unload':'load',d.id):null;}
  if(h.push==='bin')return gap(h.bin,BIN_OUT)<.42&&Math.abs(this.speed)<.6?make('stand'):null;
  const facing=(p:Point)=>gap(me,p)-.22*Math.cos(Math.atan2(p.x-me.x,p.z-me.z)-me.yaw),pick=<A extends Point>(l:readonly A[],r=REACH)=>l.filter(p=>near(p,r)).sort((a,b)=>facing(a)-facing(b))[0];
  const n=this.hands.length;
  if(h.stage==='litter'){
   if(h.sack&&(h.sack>=SACK||!h.litter.length)&&near(h.bin,1.15))return make('tip');if(h.sack>=SACK)return null;
   const l=pick(this.shift.litter.filter(l=>h.litter.includes(l.id)).map(l=>({...this.litterAt(l.id),of:l.id})));if(l)return make('litter',l.of);return h.sack&&near(h.bin,1.15)?make('tip'):null;
  }
  if(h.stage==='chairs'||h.stage==='count'){
   const c=n<2?pick(loose(h)):undefined;if(c)return n?make('two',c.id):{...make('lift',c.id),...this.o.chairsLink?{label:'UNCLIP',hold:1}:{}};if(n)return null;
   if(!h.open&&(h.short||h.stage==='chairs')&&near(CURTAIN.handle,.85)&&me.x>CURTAIN.x)return make('curtain');
   const bad=h.stacks.filter(s=>!s.slot.startsWith('trolley')&&Math.hypot(leanOf(s).x,leanOf(s).z)>.09).map(s=>({...this.poseOf(s.slot),of:s.slot})),b=pick(bad);if(b)return make('square',b.of);
  }
  if(h.stage==='rows'&&n<2&&loose(h).length){const c=pick(loose(h));if(c)return n?make('two',c.id):make('lift',c.id);}
  if(h.stage==='rows'&&n<2&&this.marks().length>n){const s=pick(h.stacks.filter(s=>s.slot.startsWith('set')&&s.items.length).map(s=>({...this.poseOf(s.slot),of:s.slot})));if(s)return {...make('take',s.of),...n?{label:'TAKE TWO'}:{}};}
  if(n)return null;
  if((h.stage==='chairs'||h.stage==='rows')&&this.o.movedBy==='trolley'&&this.dock()){const q=ahead(h.trolley,0,TROLLEY.handle);if(gap(me,q)<.8&&!this.blocks('trolley',h.trolley)&&pedestrianSegmentClear(me,q,this.solids()))return make('trolley');}
  if(h.stage==='sweep'){if(!h.broom)return near(BROOM_HOME,1)?make('broom'):null;return this.swept===h.bits.length&&near(HEAP,1.5)?make('shovel'):null;}
  if(h.stage==='bin'){const q=ahead(h.bin,0,BIN.handle);if((gap(me,q)<.85||near(h.bin,1.1))&&!this.blocks('bin',h.bin))return make('bin');}
  if(h.stage==='lights'&&near(SWITCH,1))return make('switch');
  return null;
 }
 get swept(){return this.h.bits.filter(b=>inHeap(b)).length;}
 // ---- one step
 step(dt:number,input:Input){
  if(this.done||dt<=0)return;const h=this.h;h.tally.time+=dt;this.knockWait=Math.max(0,this.knockWait-dt);this.wobble=Math.max(0,this.wobble-dt*.55);if(this.shy&&(this.shy.t-=dt)<=0)this.shy=null;
  if(input.letGo)this.letGo();if(!input.act)this.latch=false;const act=input.act&&!this.latch;
  if(this.aim)this.steady(dt,input,act);
  else{
   if(h.push)this.drive(dt,input);else this.walk(dt,input);
   const o=this.offer();if(o&&act){this.held=Math.min(1,this.held+dt/o.hold);if(o.id==='load'||o.id==='unload')this.settle(dt);if(this.held>=1){this.held=0;this.latch=true;this.act(o);}}else this.held=Math.max(0,this.held-dt*2);
  }
  this.swing2(dt);this.count(dt);h.crew.forEach((_,i)=>this.work(i,dt));this.progress();
 }
 /** The other button: put down whatever is in hand. */
 letGo(){
  const h=this.h;if(this.done)return;if(h.push){h.push='';this.speed=0;this.swing=0;this.say({kind:'let-go'});return;}
  const c=this.hands.at(-1);if(!c||this.aim&&this.aim.drop>=0)return;const p=this.floorNear(ahead(h.me,0,.78),h.me.yaw,false);if(!p||gap(p,h.me)>1.7)return this.say({kind:'no-room'});this.aim=null;Object.assign(c,p,{at:'floor',tip:undefined});delete c.tip;this.shy={to:'*',t:.6};this.say({kind:'put',at:p});
 }
 private walk(dt:number,input:Input){
  const h=this.h,m=Math.min(1,Math.hypot(input.x,input.z)),n=this.hands.length,top=(h.broom?2.5*(m>.05?Math.max(.12,Math.cos(clamp(turned(Math.atan2(input.x,input.z)-h.me.yaw)*1.2,-PI/2,PI/2))):1):n>1?2:n?2.4:2.8),l=Math.hypot(input.x,input.z)||1,want={x:input.x/l*m*top,z:input.z/l*m*top},k=Math.min(1,dt*(m?9:12)),was={...this.vel};
  this.vel.x+=(want.x-this.vel.x)*k;this.vel.z+=(want.z-this.vel.z)*k;if(!m&&Math.hypot(this.vel.x,this.vel.z)<.05)this.vel.x=this.vel.z=0;
  if(m>.05){const d=turned(Math.atan2(input.x,input.z)-h.me.yaw);const by=h.broom?clamp(d*3,-3.2,3.2)*dt:clamp(d,-dt*9,dt*9);h.me.yaw=turned(h.me.yaw+by);if(h.broom)this.flick+=Math.max(0,Math.abs(by)-1.2*dt);}
  const solids=this.solids();if(!pedestrianClear(h.me,solids)){const out=pedestrianRecovery(h.me,solids,dt*2);if(out)Object.assign(h.me,out);return;}
  const p=slide(h.me,this.vel.x*dt,this.vel.z*dt,solids),moved=gap(p,h.me)/dt;h.me.x=p.x;h.me.z=p.z;const pace=Math.hypot(this.vel.x,this.vel.z);
  if(pace>.3&&moved<pace*.35){if(n>1&&pace>1.2)this.wobble+=.35;this.vel.x*=.4;this.vel.z*=.4;}
  if(h.broom)this.sweep(dt);
  if(n>1){this.wobble+=Math.hypot(this.vel.x-was.x,this.vel.z-was.z)*.15;if(this.wobble>1){const c=this.hands[1];this.wobble=0;this.fall(c,ahead(h.me,.5,.9));h.tally.drops++;this.say({kind:'drop',at:c});}}
  if(n&&!(this.shy?.to==='*'))this.reachFor(input,m);
 }
 /** Walk up to a stack with a chair and it comes up over the top by itself. */
 private reachFor(input:Input,m:number){
  const h=this.h,me=h.me,toward=(p:Point)=>{const a=Math.atan2(p.x-me.x,p.z-me.z);return m>.2?Math.cos(a-Math.atan2(input.x,input.z)):Math.cos(a-me.yaw);};
  const list=[...this.places().map(to=>({kind:'stack' as const,to,p:this.poseOf(to)})),...this.marks().map(i=>({kind:'row' as const,to:String(i),p:this.shift.rows[i]}))].filter(o=>gap(me,o.p)<1.02&&toward(o.p)>.5&&this.shy?.to!==o.to&&pedestrianClear(me,[o.kind==='row'?chairSolid({...o.p,id:0}):stackSolid(o.p,'')])).sort((a,b)=>gap(me,a.p)-toward(a.p)*.4-gap(me,b.p)+toward(b.p)*.4-(this.begun(a)?.45:0)+(this.begun(b)?.45:0));
  const o=list[0];if(!o)return;const a=Math.atan2(me.x-o.p.x,me.z-o.p.z),side=Math.sin(a*3+me.x*5)>0?1:-1;this.vel={x:0,z:0};this.latch=true;this.held=0;this.aim={kind:o.kind,to:o.to,x:Math.sin(a)*.15+Math.cos(a)*.11*side,z:Math.cos(a)*.15-Math.sin(a)*.11*side,drop:-1,t:0,near:0};this.rev++;
 }
 private begun(o:{kind:string;to:string}){return o.kind==='stack'&&!!this.stackAt(o.to)?.items.length;}
 aimPose(){return this.aim?this.aim.kind==='row'?this.shift.rows[Number(this.aim.to)]:this.poseOf(this.aim.to):null;}
 /** How far off square the chair in hand is right now, arms and all. */
 off():Point{const a=this.aim;if(!a)return {x:0,z:0};const w=this.hands.length>1&&a.kind==='stack'?.03:.015;return {x:a.x+Math.sin(a.t*2.3)*w,z:a.z+Math.sin(a.t*1.7+1)*w*.8};}
 private steady(dt:number,input:Input,act:boolean){
  const a=this.aim!,h=this.h,p=this.aimPose()!;const d=turned(Math.atan2(p.x-h.me.x,p.z-h.me.z)-h.me.yaw);h.me.yaw=turned(h.me.yaw+clamp(d,-dt*7,dt*7));
  // Square on to the nearest side and in close, so the arms reach: up to the stack, never on it.
  {const q=inside(p,h.me),ex=STACK.hx+.275,ez=STACK.hz+.275,k=Math.abs(q.x)/ex>Math.abs(q.z)/ez?{x:Math.sign(q.x)*ex,z:clamp(q.z,-.06,.06)}:{x:clamp(q.x,-.06,.06),z:Math.sign(q.z)*ez},o=ahead(p,k.x,k.z),l=gap(o,h.me);
   if(l>.01){const u=Math.min(1,dt*1.5/l),s=[...this.solids(),a.kind==='row'?chairSolid({...p,id:0}):stackSolid(p,'')],to={x:h.me.x+(o.x-h.me.x)*u,z:h.me.z+(o.z-h.me.z)*u};if(pedestrianClear(to,s,.267)&&pedestrianSegmentClear(h.me,to,s,.267))Object.assign(h.me,to);}
   if(a.near!==undefined)a.near=Math.min(1,a.near+dt/(l<.14?.16:.7));}
  if(a.drop>=0){a.drop+=dt/.16;if(a.drop>=1)this.land();return;}
  a.t+=dt;a.x+=input.x*.5*dt+(input.dx??0);a.z+=input.z*.5*dt+(input.dz??0);const o=this.off();
  if(Math.hypot(a.x,a.z)>.46){this.shy={to:a.to,t:1.1};this.aim=null;this.rev++;return;}
  if(!act&&!input.release)return;if(act)this.latch=true;if(Math.hypot(o.x,o.z)>CATCH){this.say({kind:'miss'});return;}
  if([...h.crew].some(c=>!pedestrianClear(c,[a.kind==='row'?chairSolid({...p,id:0}):stackSolid(p,'')]))){this.say({kind:'full',id:'crew'});return;}
  a.x=o.x;a.z=o.z;a.drop=0;
 }
 private land(){
  const a=this.aim!,h=this.h,p=this.aimPose()!,e=inside({x:0,z:0,yaw:p.yaw},{x:a.x,z:a.z}),miss=Math.hypot(a.x,a.z),clean=miss<SQUARE,k=clean?.25:1;this.aim=null;this.vel={x:0,z:0};
  if(a.kind==='row'){const c=this.hands.at(-1)!;Object.assign(c,{x:p.x+a.x*k,z:p.z+a.z*k,yaw:p.yaw+(clean?0:clamp(e.x*1.6,-.25,.25)),at:'row'});if(clean)h.tally.clean++;else h.tally.crooked++;this.say({kind:clean?'clean':'crooked',at:p,n:1});return;}
  let s=this.stackAt(a.to);if(s&&s.items.length>=this.o.stackHeight||!this.places().includes(a.to)){this.say({kind:'full'});return;}if(!s){s={slot:a.to,items:[]};h.stacks.push(s);}
  const lot=this.hands.slice(0,this.o.stackHeight-s.items.length);lot.forEach((c,i)=>{s!.items.push(s!.items.length&&!i?{id:c.id,dx:e.x*k,dz:e.z*k}:{id:c.id,dx:0,dz:0});Object.assign(c,{at:'stack'});delete c.tip;});
  if(clean)h.tally.clean++;else h.tally.crooked++;this.say({kind:clean?'clean':'crooked',at:p,n:s.items.length});this.topple(s,p);
 }
 /** Too far out of true and the top slides off. */
 private topple(s:Stack,p:Pose){let fell=0;while(s.items.length>1){const l=leanOf(s);if(Math.hypot(l.x,l.z)<=LEAN_MAX)break;const i=s.items.pop()!;this.fall(this.chair(i.id),ahead(p,l.x*3,l.z*3));fell++;}if(fell){this.h.tally.spills++;this.say({kind:'topple',at:p,n:fell});}}
 private act(o:Offer){
  const h=this.h;
  switch(o.id){
   case 'litter':h.litter=h.litter.filter(i=>i!==o.of);h.fallen=h.fallen.filter(f=>f.id!==o.of);h.sack++;this.say({kind:'litter',n:h.sack});break;
   case 'tip':h.binned+=h.sack;h.sack=0;this.say({kind:'tip',at:h.bin});break;
   case 'lift':case 'two':{const c=this.chair(o.of as number);c.at='you';delete c.tip;this.shedLitter(c);this.say({kind:'lift',n:this.hands.length});break;}
   case 'take':{const s=this.stackAt(o.of as string)!,i=s.items.pop()!;this.chair(i.id).at='you';if(!s.items.length)h.stacks.splice(h.stacks.indexOf(s),1);this.shy={to:'*',t:.2};this.say({kind:'lift',n:this.hands.length});break;}
   case 'square':for(const i of this.stackAt(o.of as string)!.items)i.dx=i.dz=0;this.say({kind:'square'});break;
   case 'trolley':case 'bin':{h.push=o.id;this.speed=0;this.swing=0;this.back=false;this.vel={x:0,z:0};this.follow();this.say({kind:o.id==='bin'?'bin':'grab'});break;}
   case 'load':case 'unload':{
    const d=this.dock()!,sides=['trolley-0','trolley-1'],side=(s:Slot)=>inside(d.pose,s).x>0?0:1,slots=d.slots.filter((s):s is Slot=>!!s);
    if(o.id==='load')for(const s of slots){const st=this.stackAt(s.id);if(st&&(h.stage!=='rows'||this.marked().includes(s.id)))st.slot=sides[side(s)];}
    else for(const st of [...this.loaded]){const free=slots.filter(s=>!this.stackAt(s.id)?.items.length);st.slot=(free.find(s=>sides[side(s)]===st.slot)??free[0]).id;}
    Object.assign(h.trolley,d.pose);this.follow();this.say({kind:o.id,at:d.pose});break;}
   case 'curtain':h.open=true;this.say({kind:'curtain',at:CURTAIN.handle});break;
   case 'broom':h.broom=true;this.say({kind:'broom'});break;
   case 'shovel':h.binned+=h.bits.length;h.bits=[];h.broom=false;this.say({kind:'shovel',at:HEAP});break;
   case 'stand':h.push='';this.speed=0;Object.assign(h.bin,BIN_OUT,{yaw:h.bin.yaw});this.free();this.say({kind:'stand'});break;
   case 'switch':this.say({kind:'switch'});this.done=true;this.say({kind:'done'});break;
  }
 }
 /** Rubbish nobody cleared first falls on the floor when the chair is lifted. */
 private shedLitter(c:Chair){for(const l of this.shift.litter)if(l.chair===c.id&&this.h.litter.includes(l.id)){if(this.o.seatRubbish==='sack'){this.h.litter=this.h.litter.filter(i=>i!==l.id);this.h.binned++;}else if(!this.h.fallen.some(f=>f.id===l.id)){const p=ahead(c,l.dx*3,.34);this.h.fallen.push({id:l.id,x:clamp(p.x,-5.6,4.4),z:clamp(p.z,-4.6,3.9)});}this.say({kind:'shed',n:l.id,at:{x:c.x,z:c.z}});}}
 /** Where a piece of rubbish is: on its chair, or on the floor where it fell. */
 litterAt(id:number):Point{return this.h.fallen.find(f=>f.id===id)??this.chair(this.shift.litter.find(l=>l.id===id)!.chair);}
 // ---- pushing
 private follow(){const h=this.h,b=h.push==='bin'?h.bin:h.trolley,q=ahead(b,0,h.push==='bin'?BIN.handle:TROLLEY.handle);h.me.x=q.x;h.me.z=q.z;h.me.yaw=b.yaw;}
 /** The last few centimetres while the stacks slide across: the deck squares itself to the tape. */
 private settle(dt:number){const d=this.dock(),t=this.h.trolley;if(!d)return;const k=Math.min(1,dt*4),n={x:t.x+(d.pose.x-t.x)*k,z:t.z+(d.pose.z-t.z)*k,yaw:turned(t.yaw+turned(d.pose.yaw-t.yaw)*k)};this.speed=0;if(!this.blocks('trolley',n)){Object.assign(t,n);this.follow();}}
 private drive(dt:number,input:Input){
  const h=this.h,kind=h.push as 'trolley'|'bin',b=kind==='bin'?h.bin:h.trolley,m=Math.min(1,Math.hypot(input.x,input.z)),full=this.loaded.length>0&&kind==='trolley',way=Math.atan2(input.x,input.z),d=turned(way-b.yaw);
  let want=0,turn=0;
  if(m>.05){if(this.back?Math.abs(d)<1.45:Math.abs(d)>2.2&&this.speed<.4)this.back=!this.back;
   if(this.back){want=-1.05*m;turn=clamp(turned(d+PI)*2.4,-.95,.95)*clamp(Math.abs(this.speed)*2,.15,1);}
   else{want=(full?2:2.5)*m*Math.max(0,Math.cos(clamp(d,-PI/2,PI/2)))**1.5;turn=clamp(d*3,-1,1)*(full?1.45:1.9)*(.35+.65*m);}
  }else this.back=false;
  const was=this.speed,rate=want*this.speed<0||Math.abs(want)<Math.abs(this.speed)?full?2.6:3.6:full?1.7:2.6;this.speed+=clamp(want-this.speed,-rate*dt,rate*dt);this.swing+=(turn-this.swing)*Math.min(1,dt*(full?6:9));
  // A light hand on the other side for the last metre.
  const dock=kind==='trolley'?this.dock():null;let drift={x:0,z:0,yaw:0};if(dock&&this.speed>.05){const f=this.fit(dock);if(f.along<1.2&&f.along>-1.3&&Math.abs(f.across)<.45&&f.turn<.6){const k=Math.min(1,dt*1.6);drift={x:-f.across*Math.cos(dock.pose.yaw)*k,z:f.across*Math.sin(dock.pose.yaw)*k,yaw:turned(dock.pose.yaw-b.yaw)*k};}}
  const solids=this.solids(kind),at=(s:number,y:number,g=1):Pose=>{const yaw=turned(b.yaw+y*dt+drift.yaw*g);return {x:b.x+Math.sin(yaw)*s*dt+drift.x*g,z:b.z+Math.cos(yaw)*s*dt+drift.z*g,yaw};};
  // No room to turn, but room ahead: it carries straight on along the wall until there is, and that is no knock.
  let hit='',on=false;[at(this.speed,this.swing),at(this.speed,this.swing,0),at(this.speed,0,0),at(0,this.swing,0)].some((p,i)=>{const x=this.blocks(kind,p,solids);if(!x){Object.assign(b,p);on=i<3;return true;}hit||=x;return false;});
  if(hit&&on){this.swing=0;this.speed=clamp(this.speed,-.9,.9);hit='';}
  if(hit){const hard=Math.abs(this.speed),dead=dock&&this.fit(dock).on;this.speed*=.2;if(hard>.8&&this.knockWait<=0&&!dead){this.knockWait=1;if(!hit.startsWith('crew'))h.tally.knocks++;this.sway.vz+=Math.min(2.2,hard)*(full?.62:0)*Math.sign(was);this.say({kind:'knock',id:hit,n:hard});}}
  this.follow();this.jolt=(this.speed-was)/dt;
 }
 private jolt=0;private flick=0;
 /** A tall load leans out on a corner, forward on a stop, and springs back late. */
 private swing2(dt:number){
  const s=this.sway,on=this.loaded,push=this.h.push==='trolley',tall=on.reduce((n,o)=>Math.max(n,o.items.length),0)/8;if(!on.length){s.x=s.z=s.vx=s.vz=0;return;}
  const ax=push?-this.speed*this.swing:0,az=push?-clamp(this.jolt,-4,4)*.5:0,n=2;for(let i=0;i<n;i++){const t=dt/n;s.vx+=(ax*1.5*tall-34*s.x-3.4*s.vx)*t;s.vz+=(az*1.2*tall-34*s.z-3.4*s.vz)*t;s.x+=s.vx*t;s.z+=s.vz*t;}this.jolt=0;
  for(const o of on){const l=leanOf(o);if(o.items.length>2&&Math.hypot(s.x+l.x*.22*(Math.sign(s.x*l.x)||1),s.z+l.z*.22)>SPILL){const p=this.poseOf(o.slot);let k=2;while(k--&&o.items.length>1)this.fall(this.chair(o.items.pop()!.id),ahead(p,-Math.sign(s.x)*1.1,0));s.x*=.3;s.z*=.3;s.vx=s.vz=0;this.speed*=.3;this.h.tally.spills++;this.say({kind:'spill',at:p});break;}}
 }
 // ---- sweeping
 /** The pile rides in front of the brush. Swing round too fast and some of it is left behind. */
 private sweep(dt:number){
  const h=this.h,in0=this.swept;this.flick=Math.max(0,this.flick-dt*.8);const riding=h.bits.filter(b=>b.on!==undefined);
  if(this.flick>1.1&&riding.length){this.flick=.6;const b=riding[riding.length-1];delete b.on;this.settleBit(b);this.say({kind:'slip'});}
  for(const b of h.bits){
   if(b.on===undefined){const q=inside(h.me,b);if(inHeap(b)||this.flick>1||Math.abs(q.x)>BROOM||q.z<-.25||q.z>.95)continue;b.on=q.x;this.say({kind:'sweep',n:riding.length+1});}
   b.on=(b.on??0)*(1-Math.min(1,dt*.5));const w=ahead(h.me,b.on,.84+.12*Math.sin(b.turn*9));b.x=clamp(w.x,HALL.x0+.15,HALL.x1-.15);b.z=clamp(w.z,-5.9,HALL.z1-.15);if(inHeap(b)){delete b.on;}
  }
  if(this.swept>in0)this.say({kind:'heap',n:this.swept});
 }
 private settleBit(b:Point){const solids=this.solids();for(let i=0;i<40&&!pedestrianClear(b,solids,.5);i++){const l=gap(b,HEAP)||1;b.x+=(HEAP.x-b.x)/l*.2;b.z+=(HEAP.z-b.z)/l*.2;}}
 /** Nothing is left lying where a broom could not get behind it. */
 private clearUnder(){const solids=this.solids(),trolley=solids.filter(s=>s.id==='trolley');for(const b of [...this.h.bits,...this.h.fallen])for(let i=0;i<40&&!(pedestrianClear(b,solids,.7)&&pedestrianClear(b,trolley,1.3));i++){const l=gap(b,HEAP)||1;b.x+=(HEAP.x-b.x)/l*.2;b.z+=(HEAP.z-b.z)/l*.2;}}
 // ---- counting the bay
 private count(dt:number){
  const h=this.h;if(h.stage!=='count')return;this.countWait-=dt;if(this.countWait>0||this.hands.length)return;
  const s=h.stacks.filter(s=>s.slot.startsWith('bay')&&s.items.length&&!h.counted.includes(s.slot)).find(s=>gap(this.poseOf(s.slot),h.me)<1.75);
  if(s){h.counted.push(s.slot);this.countWait=.42;this.say({kind:'count',at:this.poseOf(s.slot),n:this.counted});if(h.counted.length===h.stacks.length&&this.counted<this.shift.total&&!h.short){h.short=true;this.say({kind:'short',n:this.shift.total-this.counted});}}
 }
 get counted(){return this.h.stacks.filter(s=>this.h.counted.includes(s.slot)).reduce((n,s)=>n+s.items.length,0);}
 // ---- the rest of the crew
 private work(i:number,dt:number){
  const h=this.h,c=h.crew[i],w=this.workers[i],solids=[...this.still(),person(h.me,'you'),...h.crew.flatMap((o,k)=>k===i?[]:[person(o,'crew-'+k)])];
  const go=(p:Point,near:number)=>{const goal=pedestrianOutside(p,solids);if(!goal)return false;const to=w.walker.step(c,goal,solids,dt*1.35);if(pedestrianSegmentClear(c,to,solids)){const d=gap(c,to);if(d>1e-4){c.yaw=turned(c.yaw+clamp(turned(Math.atan2(to.x-c.x,to.z-c.z)-c.yaw),-dt*7,dt*7));w.stuck=0;}else w.stuck+=dt;c.x=to.x;c.z=to.z;}else w.stuck+=dt;return gap(c,p)<near;},face=(p:Point)=>{c.yaw=turned(c.yaw+clamp(turned(Math.atan2(p.x-c.x,p.z-c.z)-c.yaw),-dt*7,dt*7));};
  if(!pedestrianClear(c,solids)){const out=pedestrianRecovery(c,solids,dt*1.5);if(out)Object.assign(c,out);return;}
  // The cleaners each take what is nearest them, and leave the player plenty.
  if(crewOf(h.stage,this.shift,this.o)==='cleaners'&&(h.stage==='litter'||h.stage==='sweep')){
   const taken=this.workers.filter((_,k)=>k!==i).map(t=>t.to),near=<T extends Point>(l:T[])=>l.filter(p=>gap(p,h.me)>1.6).sort((a,b)=>gap(a,c)-gap(b,c))[0],floor=h.stage==='litter'?h.litter.length>3?h.litter.map(id=>({...this.litterAt(id),key:'l'+id})):[]:h.bits.length>4?h.bits.filter(b=>b.on===undefined&&gap(b,HEAP)>1.4).map(b=>({x:b.x,z:b.z,key:'b'+b.x+','+b.z})):[];
   if(w.stuck>2.5){w.stuck=0;w.to='';w.wait=.8;}
   const mine=floor.find(p=>p.key===w.to);if(!mine){w.wait=0;w.to=near(floor.filter(p=>!taken.includes(p.key)))?.key??'';if(!w.to&&gap(c,REST[i])>.35)go(REST[i],.3);return;}
   if(w.wait>0){w.wait-=dt;if(w.wait<=0){w.to='';if(h.stage==='litter'){const id=+mine.key.slice(1);h.litter=h.litter.filter(l=>l!==id);h.fallen=h.fallen.filter(f=>f.id!==id);}else h.bits=h.bits.filter(b=>'b'+b.x+','+b.z!==mine.key);h.binned++;this.rev++;}return;}
   if(go(mine,.62)){face(mine);w.wait=.5;}return;
  }
  if(h.stage!=='chairs'){w.goal=0;w.to='';if(gap(c,REST[i])>.35)go(REST[i],.3);else c.yaw=turned(c.yaw+clamp(turned(REST[i].yaw-c.yaw),-dt*4,dt*4));return;}
  if(w.stuck>2.5){w.stuck=0;w.goal=0;w.to='';w.wait=.8;}
  if(w.wait>0){w.wait-=dt;if(w.wait>0)return;
   if(!c.hand&&w.goal){const o=this.chair(w.goal);w.goal=0;if(o.at==='floor'&&gap(o,c)<1.15){o.at=('crew-'+i) as At;delete o.tip;this.shedLitter(o);c.hand=o.id;this.rev++;}return;}
   if(c.hand&&w.to){const to=w.to;w.to='';if(this.aim?.to===to||!this.places().includes(to))return;let s=this.stackAt(to);if(!s){if(!pedestrianClear(h.me,[stackSolid(this.poseOf(to),'')])||h.crew.some(o=>!pedestrianClear(o,[stackSolid(this.poseOf(to),'')])))return;s={slot:to,items:[]};h.stacks.push(s);}s.items.push({id:c.hand,dx:0,dz:0});this.chair(c.hand).at='stack';c.hand=0;this.say({kind:'crew',at:this.poseOf(to),n:s.items.length});return;}
  }
  const taken=this.workers.filter((_,k)=>k!==i);
  if(!c.hand){const mine=w.goal?this.chair(w.goal):null;if(!mine||mine.at!=='floor'){const l=loose(h).filter(o=>!taken.some(t=>t.goal===o.id)&&gap(o,h.me)>1.4).sort((a,b)=>gap(a,c)-gap(b,c))[0];w.goal=l?.id??0;if(!l)go(REST[i],.35);return;}if(go(mine,1)){face(mine);w.wait=.45;}return;}
  // They work from the far end of the tape, so nobody queues for one stack.
  if(!w.to||!this.places().includes(w.to)||this.aim?.to===w.to){const l=this.places().filter(p=>p!==this.aim?.to&&!taken.some(t=>t.to===p&&(this.stackAt(p)?.items.length??0)>=this.o.stackHeight-1));w.to=l.sort((a,b)=>Number(!!this.stackAt(b))-Number(!!this.stackAt(a))||(a<b?1:-1))[0]??'';if(!w.to)return;}
  const p=this.poseOf(w.to);if(go(ahead(p,0,-.75),.35)||gap(c,p)<.95){face(p);w.wait=.5;}
 }
 // ---- help that always gets there
 /** The step in hand, done: for the crew when they cannot find a way through. */
 wrapUp(){
  const h=this.h,s=this.shift;if(this.done)return;this.aim=null;this.held=0;h.push='';this.speed=0;this.swing=0;this.vel={x:0,z:0};
  const shelve=(list:Chair[])=>{const bay=bayOf(s,this.o);h.stacks=[];list.forEach((c,i)=>{const slot=bay[Math.floor(i/this.o.stackHeight)].id;let k=this.stackAt(slot);if(!k)h.stacks.push(k={slot,items:[]});k.items.push({id:c.id,dx:0,dz:0});c.at='stack';delete c.tip;});for(const c of h.crew)c.hand=0;};
  if(h.stage==='litter'){h.binned+=h.sack+h.litter.length;h.litter=[];h.fallen=[];h.sack=0;}
  else if(h.stage==='chairs'||h.stage==='count'){if(h.stage==='count')h.open=true;for(const c of h.chairs)this.shedLitter(c);shelve(h.chairs.filter(c=>visible(h,c.id)));Object.assign(h.trolley,TROLLEY_HOME);if(h.stage==='count')h.counted=h.stacks.map(k=>k.slot);}
  else if(h.stage==='sweep'){h.binned+=h.bits.length;h.bits=[];h.broom=false;}
  else if(h.stage==='rows'){const n=s.rows.length;s.rows.forEach((r,i)=>{Object.assign(h.chairs[i],r,{at:'row'});delete h.chairs[i].tip;});shelve(h.chairs.slice(n));Object.assign(h.trolley,TROLLEY_HOME);}
  else if(h.stage==='bin')Object.assign(h.bin,BIN_OUT);
  else{this.say({kind:'switch'});this.done=true;this.say({kind:'done'});return;}
  this.events=this.events.filter(e=>e.kind!=='shed');this.rev++;this.free();h.crew.forEach(c=>{const l=this.still();if(!pedestrianClear(c,l)){const p=pedestrianOutside(c,l);if(p)Object.assign(c,p);}});this.say({kind:'step'});this.progress();
 }
 // ---- what comes next
 private progress(){
  const h=this.h,n=this.hands.length,out=h.crew.some(c=>c.hand);let next=false;
  if(h.stage==='litter')next=!h.litter.length&&!h.sack;
  else if(h.stage==='chairs')next=!n&&!out&&!loose(h).length&&!h.push&&h.stacks.length>0&&h.stacks.every(s=>s.slot.startsWith('bay'));
  else if(h.stage==='count')next=!n&&h.stacks.reduce((k,s)=>k+s.items.length,0)===this.shift.total&&h.counted.length===h.stacks.length;
  else if(h.stage==='sweep')next=!h.bits.length;
  else if(h.stage==='rows')next=!n&&!this.marks().length&&!h.push;
  else if(h.stage==='bin')next=!h.push&&gap(h.bin,BIN_OUT)<.05;
  if(!next)return;const l=this.stages,i=l.findIndex(s=>s.id===h.stage);if(i+1>=l.length)return;const was=crewOf(h.stage,this.shift,this.o);h.stage=l[i+1].id;const now=crewOf(h.stage,this.shift,this.o);if(h.stage==='sweep'||h.stage==='litter'&&now==='cleaners')this.clearUnder();this.held=0;this.latch=true;
  // A different pair of boots: the next crew start from where they come in.
  if(was!==now){h.broom=false;this.speed=0;this.vel={x:0,z:0};Object.assign(h.me,now==='cleaners'?CLEANER:SPAWN);this.free();this.say({kind:'swap',id:now});}
  this.say({kind:'stage',id:h.stage});this.progress();
 }
}
export const inHeap=(b:Point)=>Math.abs(b.x-HEAP.x)<HEAP.half&&Math.abs(b.z-HEAP.z)<HEAP.half;
export const RADIUS=PEDESTRIAN_RADIUS;
