import {penetration} from '../plant/forklift-motion';
import {PEDESTRIAN_RADIUS,PedestrianWalker,pedestrianClear,pedestrianOutside,pedestrianRecovery,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {SITE_WALK} from '../render/pedestrian-actors';
import {Pusher} from './chair-push';
import {BIN_HOME,BIN_OUT,BROOM_HOME,CARTS,CHAIR,CLEANER,CURTAIN,HALL,HEAP,REST,SETTINGS,SPAWN,STACK,SWITCH,TROLLEY_HOME,bayOf,chairSolid,crewOf,fixedSolids,highOf,noTally,setSpotsOf,shiftOf,spotsOf,stackSolid,stacksFor,stacksOut,stagesOf,type Point,type Pose,type Settings,type Shift,type Slot,type StageId,type Tally} from './chair-plan';
/** Chair Clear-up, played out with no drawing at all: who stands where, what is
 * in whose hands, how a stack leans and sways, and what counts as done. The
 * whole hall is one plain object, so it can be saved, tested and read back. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),PI=Math.PI;
export const turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** A point `x` to the left and `z` ahead of something that faces `yaw`. */
export const ahead=(p:Pose,x:number,z:number):Point=>({x:p.x+x*Math.cos(p.yaw)+z*Math.sin(p.yaw),z:p.z-x*Math.sin(p.yaw)+z*Math.cos(p.yaw)});
export const inside=(p:Pose,q:Point):Point=>{const x=q.x-p.x,z=q.z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw);return {x:x*c-z*s,z:x*s+z*c};};

export type At='floor'|'you'|'crew-0'|'crew-1'|'stack'|'row';
export type Chair=Pose&{id:number;tip?:boolean;at:At};
/** `dx` and `dz` are how far this chair sits off the one below it. */
export type Item={id:number;dx:number;dz:number};
/** `slot` is a taped place, or 'trolley-0' for the player's stack mover, and -1 and -2 for the others'. */
export type Stack={slot:string;items:Item[]};
/** A stack mover: where its frame meets the floor, and how far it is tipped back, in radians. */
export type Cart=Pose&{tilt:number};
export type Hall={
 shift:1|2|3;stage:StageId;me:Pose;chairs:Chair[];stacks:Stack[];trolley:Cart;bin:Pose;push:''|'trolley'|'bin';
 /** Rubbish not in the sack yet, by its number in the plan. */litter:number[];/** Which of it has come off its chair, and where it lies. */fallen:(Point&{id:number})[];sack:number;binned:number;
 bits:(Point&{kind:string;turn:number;/** in front of the broom, this far to its left */on?:number})[];broom:boolean;/** The curtain is pulled. */open:boolean;/** Stacks counted so far. */counted:string[];/** The count came up short. */short:boolean;
 crew:(Pose&{hand:number;cart:Cart;push:boolean})[];tally:Tally;
};
/** Metres a second, the player no faster than anybody else: a site walk, slower with a chair, slower again with two or a stack on the mover. `turn` is radians a second on the spot. */
export const PACE={walk:SITE_WALK,one:1.45,two:1.25,broom:1.35,mover:1.5,full:1.35,bin:1.3,back:.85,turn:3.4} as const;
/** What a corner, a stop or a knock does to a load, set so that it sways as much at a walk as it is meant to. */
const GIVE=2.1/PACE.full;
/** How fast a mover comes round, in radians a second: whoever holds it walks the outside of the turn. */
const SWING={full:1.1,empty:1.35} as const;
/** Facing the way they are going before they stride out. */
const facing=(off:number)=>clamp(Math.cos(clamp(off,-PI/2,PI/2)),.12,1);
/** Half the width of the broom head. */
export const BROOM=.7;
export const SACK=8,BIN={hx:.34,hz:.42,handle:-.8} as const;
/** The stack mover, measured on the model. `dock` is from its frame to the middle of the stack,
 * `arms` how far they reach in under the seat. Tipped back by `balance` the stack rides on the
 * wheels; let go short of `short` and it sits down again, past `far` and the top chairs shift. */
export const MOVER={hx:.27,back:-.21,front:.05,arms:.62,dock:.43,axle:{y:.11,z:-.10},handle:{x:.09,y:1.27,z:-.055},balance:.46,ride:.42,short:.32,far:.62} as const;
/** How far behind the frame the person stands: they step back as it tips towards them. */
export const behind=(tilt:number)=>.53+tilt*1.15;
export const handleOf=(c:Cart):Point=>ahead(c,0,-behind(c.tilt));
export const SQUARE=.05,CATCH=.17,LEAN_MAX=.3,SPILL=.26;
const REACH=.98,STAND=.22;

export function newHall(shift:Shift,o:Settings=SETTINGS):Hall{
 return {shift:shift.id,stage:stagesOf(shift,o)[0].id,me:{...SPAWN},chairs:shift.chairs.map(c=>({id:c.id,x:c.x,z:c.z,yaw:c.yaw,...c.tip?{tip:true}:{},at:'floor' as At})),stacks:[],trolley:{...TROLLEY_HOME,tilt:0},bin:{...BIN_HOME},push:'',
  litter:shift.litter.map(l=>l.id),fallen:[],sack:0,binned:0,bits:shift.bits.map(b=>({x:b.x,z:b.z,kind:b.kind,turn:b.turn})),broom:false,open:false,counted:[],short:false,crew:REST.slice(0,shift.crew).map((p,i)=>({...p,hand:0,cart:{...CARTS[i],tilt:0},push:false})),tally:noTally()};
}
// ---- places ---------------------------------------------------------------------
export type Dock={id:string;/** the taped place */slot:Slot;/** where the frame of the mover goes */pose:Pose;/** where to line up from */from:Point};
/** Where the stack mover stands to take or leave each taped stack, always behind the chairs. */
export function docksOf(kind:'spot'|'bay'|'set',shift:Shift,o:Settings=SETTINGS):Dock[]{
 return (kind==='spot'?spotsOf(shift,o):kind==='bay'?bayOf(shift,o):setSpotsOf(shift,o)).map(slot=>({id:slot.id,slot,pose:{...ahead(slot,0,-MOVER.dock),yaw:slot.yaw},from:ahead(slot,0,-MOVER.dock-1.15)}));
}
export const slotPose=(slot:string,h:Hall,shift:Shift,o:Settings=SETTINGS):Pose=>{
 if(slot.startsWith('trolley')){const c=cartOf(h,slot);return {...ahead(c,0,MOVER.dock),yaw:c.yaw};}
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
  ...CART_IDS.slice(0,1+h.crew.length).filter(id=>id!==skip).map(id=>cartSolid(h,id)),...skip==='bin'?[]:[{id:'bin',x:h.bin.x,z:h.bin.z,halfX:BIN.hx,halfZ:BIN.hz,yaw:h.bin.yaw}]];
}
export const CART_IDS=['trolley-0','trolley-1','trolley-2'] as const;
export const cartOf=(h:Hall,id:string):Cart=>id==='trolley-0'?h.trolley:h.crew[Number(id.slice(8))-1].cart;
/** How much floor a mover covers, front to back: more as a stack on it leans over. */
const covers=(tilt:number,load:boolean)=>load?{z0:Math.min(MOVER.back,.06-.75*Math.min(1,tilt/MOVER.balance)),z1:.8}:{z0:MOVER.back,z1:MOVER.arms};
function cartSolid(h:Hall,id:string):PedestrianSolid{const c=cartOf(h,id),load=h.stacks.some(s=>s.slot===id&&s.items.length>0),r=covers(c.tilt,load),p=ahead(c,0,(r.z0+r.z1)/2);return {id,x:p.x,z:p.z,halfX:load?STACK.hx:MOVER.hx,halfZ:(r.z1-r.z0)/2,yaw:c.yaw};}
/** Square on behind a stack, near enough for the arms to be going in under its seat. */
function under(c:Pose,s:Pose){const q=inside(s,c),z=q.z+MOVER.dock;return Math.abs(q.x)<.13&&Math.abs(turned(c.yaw-s.yaw))<.22&&z>-.75&&z<.12;}
const person=(p:Point,id:string):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:STAND,halfZ:STAND});
/** One stride, sliding along whatever is in the way. Every stride taken is clear from end to end. */
export function slide(from:Point,dx:number,dz:number,solids:readonly PedestrianSolid[]):Point{
 const l=Math.hypot(dx,dz);if(l<1e-6)return from;const a=Math.atan2(dx,dz);
 for(const t of [0,.25,-.25,.5,-.5,.8,-.8,1.1,-1.1,1.4,-1.4]){const k=l*Math.cos(t),to={x:from.x+Math.sin(a+t)*k,z:from.z+Math.cos(a+t)*k};if(pedestrianSegmentClear(from,to,solids))return to;}return from;
}
// ---- what the hands can do ---------------------------------------------------------
export type OfferId='litter'|'tip'|'lift'|'two'|'square'|'trolley'|'load'|'unload'|'curtain'|'broom'|'shovel'|'take'|'bin'|'stand'|'switch';
export type Offer={id:OfferId;label:string;hold:number;/** the chair, piece of rubbish or stack */of?:number|string};
const OFFERS:Record<OfferId,[string,number]>={litter:['PICK UP',.16],tip:['TIP IT IN',.7],lift:['LIFT',.18],two:['TAKE TWO',.28],square:['SQUARE UP',.6],trolley:['PUSH',.12],load:['TIP BACK',.8],unload:['STAND IT',.8],curtain:['PULL',.9],broom:['BROOM',.18],shovel:['SHOVEL',.9],take:['TAKE ONE',.18],bin:['TIP BACK',.3],stand:['STAND IT',.3],switch:['LIGHTS OFF',.5]};
export type Aim={kind:'stack'|'row';/** taped place, or the number of the row place */to:string;/** where the chair in hand is, off square, in the world */x:number;z:number;/** below zero while it hangs; 0 to 1 on its way down */drop:number;/** 0 as the chair starts across, 1 once the person is close enough to hold it over the place */near?:number;t:number};
export type Input={/** which way to go in the hall, up to 1 long */x:number;z:number;/** the hand button is down */act:boolean;/** metres a finger has dragged the chair since last time */dx?:number;dz?:number;/** the finger has let go of it */release?:boolean;/** the other button: put it down, or let go */letGo?:boolean};
export type Event={kind:'step'|'litter'|'tip'|'lift'|'clean'|'crooked'|'miss'|'full'|'topple'|'drop'|'put'|'shed'|'swap'|'square'|'grab'|'let-go'|'load'|'unload'|'over'|'back'|'curtain'|'count'|'short'|'broom'|'heap'|'sweep'|'slip'|'shovel'|'bin'|'stand'|'switch'|'knock'|'spill'|'crew'|'stage'|'no-room'|'done';at?:Point;n?:number;id?:string};
type Worker={/** how long this one trip has taken, and how many had to be given up */long:number;given:number;walker:PedestrianWalker;goal:number;to:string;wait:number;stuck:number;push:Pusher;seen:number;/** which way their last stride went */way:number;/** the mover they are walking clear, how far it has come and how long that has taken */clear:{rig:Rig;gone:number;t:number;held:number}|null};
/** One stack mover and whoever has hold of it. */
/** Seconds before a trip with a mover, a carry, or a turn at the stacks is given up. Each is well over twice what one takes. */
/** How far off its middle somebody stands to walk a mover sideways. */
const BESIDE=.62;
export const PATIENCE={push:60,carry:30,turn:12} as const;
export type Rig={readonly id:string;readonly cart:Cart;readonly me:Pose;/** forward speed, and how fast it swings round */speed:number;swing:number;back:boolean;jolt:number;/** how far the load leans over: across and along, in radians */sway:{x:number;z:number;vx:number;vz:number};knock:number;/** the place it is going to */to:string;/** the stack is on its way over, from this taped place */tipping:string;over:boolean;/** 0 to 1 as hands come on to the handle */join:number;/** one of the crew walking it clear from beside it: who, and where they stand from it */aside:{who:number;x:number;z:number}|null;/** seconds nobody has been able to get behind it */lost:number;from:Point};

export class ChairJob{
 events:Event[]=[];aim:Aim|null=null;/** 0 to 1 through the job under the button */held=0;done=false;
 /** The player's own mover first, then the crew's. */readonly rigs:Rig[];
 get ride(){return this.rigs[0];}get speed(){return this.ride.speed;}set speed(n:number){this.ride.speed=n;}get swing(){return this.ride.swing;}get sway(){return this.ride.sway;}
 wobble=0;private vel={x:0,z:0};private latch=false;private shy:{to:string;t:number}|null=null;private countWait=0;private workers:Worker[]=[];/** goes up whenever something other than a person moves */rev=0;private slots:Slot[];
 constructor(readonly h:Hall,readonly o:Settings=SETTINGS){this.slots=[...spotsOf(this.shift,o),...bayOf(this.shift,o),...setSpotsOf(this.shift,o)];this.workers=h.crew.map(()=>({long:0,given:0,walker:new PedestrianWalker(),goal:0,to:'',wait:0,stuck:0,push:new Pusher(),seen:0,way:0,clear:null}));
  this.rigs=[h.me,...h.crew].map((me,i)=>({id:CART_IDS[i],cart:cartOf(h,CART_IDS[i]),me,speed:0,swing:0,back:false,jolt:0,sway:{x:0,z:0,vx:0,vz:0},knock:0,to:'',tipping:'',over:false,join:1,aside:null,lost:0,from:me}));this.free();}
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
 private still(skip=''):PedestrianSolid[]{const h=this.h,b=h.bin,key=this.rev+','+h.open+','+this.rigs?.map(({id,cart:t})=>skip===id?'':t.x+','+t.z+','+t.yaw+','+t.tilt).join(',')+','+(skip==='bin'?'':b.x+','+b.z+','+b.yaw),k=this.kept.get(skip);if(k?.key===key)return k.list;const list=hallSolids(h,this.shift,this.o,skip);this.kept.set(skip,{key,list});return list;}
 /** What the bin would run into there, or null for clear floor. */
 private binBlocks(p:Pose,solids=this.solids('bin')):string|null{
  const r={x:p.x,z:p.z,hx:BIN.hx,hz:BIN.hz,yaw:p.yaw};for(const s of solids)if(penetration(r,{x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0})>0)return s.id;
  const q=ahead(p,0,BIN.handle);for(const s of solids)if(!pedestrianClear(q,[s]))return s.id;return null;
 }
 /** The stack, chair or person a mover or whoever is behind it would run into, or null for clear floor.
  * Only the arms may go in under a stack, and only square on from behind. */
 blocks(r:Rig,p:Pose,tilt=r.cart.tilt,solids=this.around(r),/** how much room a person takes: the same as when they walk */round=PEDESTRIAN_RADIUS):string|null{
  const load=!!this.load(r),c=covers(tilt,load),box=(z0:number,z1:number,hx:number)=>{const q=ahead(p,0,(z0+z1)/2);return {x:q.x,z:q.z,hx,hz:(z1-z0)/2,yaw:p.yaw};},body=load?box(c.z0,c.z1,STACK.hx):box(MOVER.back,MOVER.front,MOVER.hx),arms=load?null:box(MOVER.front,MOVER.arms,MOVER.hx),q=r.aside?{x:p.x+r.aside.x,z:p.z+r.aside.z}:ahead(p,0,-behind(tilt));
  const solid=(b:typeof body):PedestrianSolid=>({id:'mover',x:b.x,z:b.z,halfX:b.hx,halfZ:b.hz,yaw:b.yaw}),near=[solid(body),...arms?[solid(arms)]:[]];
  for(const s of solids){
   // People are round here too, just as they are when they walk up to it.
   if(s.id==='you'||s.id.startsWith('crew-')){if(!pedestrianClear(s,near,round)||!pedestrianClear(q,[s],round))return s.id;continue;}
   const o={x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0};if(penetration(body,o)>0||arms&&!(s.id.startsWith('stack-')&&under(p,{x:s.x,z:s.z,yaw:s.yaw??0}))&&penetration(arms,o)>0||!pedestrianClear(q,[s]))return s.id;}return null;
 }
 /** Everything a mover must keep clear of. */
 private around(r:Rig):PedestrianSolid[]{const out=[...this.still(r.id)];const who=r.aside?this.h.crew[r.aside.who]:r.me;[this.h.me,...this.h.crew].forEach((p,i)=>{if(p!==who)out.push(person(p,i?'crew-'+(i-1):'you'));});return out;}
 solidsFor(r:Rig|null){return r?this.around(r):this.solids('bin');}
 /** Who takes the next full stack: they share them out, one each. Either may take any, only the crew wait longer out of turn. */turn:'you'|'crew'='you';
 theirs(){return this.turn==='crew'&&this.h.crew.length>0&&this.h.stage==='chairs'&&loose(this.h).length>0;}
 /** The player's mover still has its arms in at a stack, or stands right behind one. */
 tucked(){return !!this.tuckedAt();}
 /** Which way is out of there, whichever way the mover faces by now. */
 wayOut(){const s=this.tuckedAt(),p=s&&this.poseOf(s.slot);return p?turned(p.yaw+PI):null;}
 private tuckedAt(){const t=this.h.trolley;return this.h.stacks.find(s=>{if(!s.items.length||s.slot.startsWith('trolley'))return false;const q=inside(this.poseOf(s.slot),t);return Math.abs(q.x)<.6&&q.z<.4&&q.z>-2.15;});}
 /** The player's own mover was left standing where one of the crew has to put a stack down. */
 inWay(){const h=this.h,t=h.trolley;return h.stage==='chairs'&&h.push!=='trolley'&&!this.load(this.ride)&&this.rigs.some(r=>{if(r===this.ride||!this.pushes(r)||!this.load(r))return false;const d=this.dock(r);return !!d&&(gap(t,d.from)<1.4||gap(t,d.pose)<1.4);});}
 pushes(r:Rig){return r===this.ride?this.h.push==='trolley':this.h.crew[this.rigs.indexOf(r)-1].push;}
 /** The stack on a mover. */
 load(r:Rig){return this.stackAt(r.id);}
 /** Bare floor near a point for a chair to land on: clear of kit, people and the trolley's handle. */
 private floorNear(at:Point,yaw:number,tip:boolean,from=0):Pose|null{
  const solids=[...this.solids(),person(this.h.me,'you'),...this.rigs.map(r=>person(ahead(r.cart,0,-behind(0)-.1),'handle')),...this.slots.filter(s=>!s.id.startsWith('set')||this.h.stage==='rows').map(s=>stackSolid(s,s.id))],hz=(tip?.42:CHAIR.hz)+.04;
  // Never on anybody's feet: the same body the walking rule uses, and a little over.
  const people=[this.h.me,...this.h.crew];
  for(let r=from;r<4;r+=.2)for(let i=0;i<(r?16:1);i++){const p={x:at.x+Math.sin(i*PI/8)*r,z:at.z+Math.cos(i*PI/8)*r,yaw},box:PedestrianSolid={id:'here',x:p.x,z:p.z,halfX:CHAIR.hx,halfZ:hz-.04,yaw};if(!people.every(w=>pedestrianClear(w,[box],.3)))continue;if(p.x<CURTAIN.x+.6||Math.abs(p.x)>HALL.x1-.8||p.z>HALL.z1-.9||p.z<-5.2)continue;if(solids.every(s=>penetration({...p,hx:CHAIR.hx+.04,hz},{x:s.x,z:s.z,hx:s.halfX,hz:s.halfZ,yaw:s.yaw??0})<=0))return p;}
  return null;
 }
 private fall(c:Chair,at:Point){const p=this.floorNear(at,c.yaw+1.1,true,.2)??this.floorNear(at,c.yaw,false,0)??{...ahead(this.h.me,0,-1),yaw:c.yaw};Object.assign(c,p,{at:'floor',tip:true});this.rev++;}
 // ---- stacks
 /** A mover is standing over that bare tape. */
 private over(id:string){const o=stackSolid(this.poseOf(id),''),a={x:o.x,z:o.z,hx:o.halfX+.03,hz:o.halfZ+.03,yaw:o.yaw??0};return this.rigs?.some(r=>{const c=cartSolid(this.h,r.id);return penetration(a,{x:c.x,z:c.z,hx:c.halfX,hz:c.halfZ,yaw:c.yaw??0})>0;});}
 /** Taped places a chair can go to now: a stack with room, or bare tape if another stack may be begun. */
 places():string[]{
  if(this.h.stage!=='chairs'&&this.h.stage!=='count')return [];const full=this.h.stacks.filter(s=>s.items.length),open=full.filter(s=>!s.slot.startsWith('trolley')&&s.items.length<this.high).map(s=>s.slot);
  // One on the go for each pair of hands: finish a stack before starting the next.
  if(full.length<stacksFor(this.shift,this.o)&&open.length<1+this.h.crew.length){const kind=this.o.movedBy==='carried'?'bay':'spot';for(const s of this.slots)if(s.id.startsWith(kind)&&!full.some(f=>f.slot===s.id)&&!this.over(s.id))open.push(s.id);}return open;
 }
 get high(){return highOf(this.shift,this.o);}
 /** Row places still bare. */
 marks():number[]{return this.h.stage!=='rows'?[]:this.shift.rows.map((_,i)=>i).filter(i=>!this.h.chairs.some(c=>c.at==='row'&&gap(c,this.shift.rows[i])<.3));}
 /** A load may go once nothing more can be added to it. */
 ready(s:Stack|undefined){return !!s&&s.items.length>0&&(s.items.length>=this.high||!this.h.chairs.some(c=>c.at==='floor'&&visible(this.h,c.id)||c.at==='you'||c.at.startsWith('crew')));}
 /** The stacks brought back out for the rows: the last ones in the bay. */
 marked():string[]{const bay=bayOf(this.shift,this.o),n=stacksOut(this.shift,this.o),first=bay.length-n;return this.h.stage==='rows'?bay.slice(first).map(s=>s.id):[];}
 get loaded(){return this.h.stacks.filter(s=>s.slot==='trolley-0'&&s.items.length);}
 /** Where a mover is wanted next, or null when there is nothing for it to do. Two never go for one stack. */
 dock(r:Rig=this.ride):Dock|null{
  const h=this.h;if(h.stage!=='chairs'&&h.stage!=='rows')return null;const load=this.load(r),taken=this.rigs.filter(o=>o!==r&&this.pushes(o)).flatMap(o=>[o.to,o.tipping]),mine=r===this.ride,bare=(d:Dock)=>!this.stackAt(d.id)?.items.length;
  const kind=load?h.stage==='rows'?'set':'bay':h.stage==='rows'?'bay':'spot',marked=kind==='bay'&&!load?this.marked():null;
  let l=docksOf(kind,this.shift,this.o).filter(d=>!taken.includes(d.id)&&(load?bare(d)||d.id===r.tipping:marked?marked.includes(d.id)&&!bare(d):this.ready(this.stackAt(d.id))));if(!mine&&!load)l=l.reverse();
  // A mover left standing in front of a place: use the next one along.
  const shut=(d:Dock)=>this.rigs.some(o=>o!==r&&!this.pushes(o)&&(gap(o.cart,d.from)<1.05||gap(o.cart,d.pose)<1.05));l=[...l.filter(d=>!shut(d)),...l.filter(shut)];
  const d=l.find(d=>d.id===r.to&&(!shut(d)||shut(l[0])))??l[0]??null;r.to=d?.id??'';return d;
 }
 /** How a mover sits against its place. */
 fit(d:Dock,r:Rig=this.ride){const q=inside(d.pose,r.cart),turn=Math.abs(turned(r.cart.yaw-d.pose.yaw)),load=!!this.load(r);return {across:q.x,along:q.z,turn,on:Math.abs(q.x)<.12&&turn<.16&&(load?Math.abs(q.z)<.24:q.z>-.1&&q.z<.1)};}
 /** What the hands can do with a mover just now. */
 grip(r:Rig):'load'|'unload'|null{if(r.tipping)return 'load';const d=this.dock(r);return d&&Math.abs(r.speed)<.5&&this.fit(d,r).on?this.load(r)?'unload':'load':null;}
 // ---- offers
 offer():Offer|null{
  const h=this.h,me=h.me,make=(id:OfferId,of?:number|string):Offer=>({id,label:OFFERS[id][0],hold:OFFERS[id][1],...of===undefined?{}:{of}}),near=(p:Point,r=REACH)=>gap(me,p)<r;if(this.done||this.aim)return null;
  if(h.push==='trolley'){const r=this.ride,g=this.grip(r);return g?{...make(g,r.tipping||r.to),...r.tipping&&r.cart.tilt>=MOVER.balance-.06?{label:'LET GO'}:{}}:null;}
  if(h.push==='bin')return gap(h.bin,BIN_OUT)<.42&&Math.abs(this.speed)<.6?make('stand'):null;
  const nearest=(p:Point)=>gap(me,p)-.22*Math.cos(Math.atan2(p.x-me.x,p.z-me.z)-me.yaw),pick=<A extends Point>(l:readonly A[],r=REACH)=>l.filter(p=>near(p,r)).sort((a,b)=>nearest(a)-nearest(b))[0];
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
  if((h.stage==='chairs'||h.stage==='rows')&&this.o.movedBy==='trolley'&&(this.loaded.length||this.dock()||this.tucked()||this.inWay())){const q=handleOf(h.trolley);if(gap(me,q)<.8&&!this.ride.aside&&!this.blocks(this.ride,h.trolley)&&pedestrianSegmentClear(me,q,this.solids()))return make('trolley');}
  if(h.stage==='sweep'){if(!h.broom)return near(BROOM_HOME,1)?make('broom'):null;return this.swept===h.bits.length&&near(HEAP,1.5)?make('shovel'):null;}
  if(h.stage==='bin'){const q=ahead(h.bin,0,BIN.handle);if((gap(me,q)<.85||near(h.bin,1.1))&&!this.binBlocks(h.bin))return make('bin');}
  if(h.stage==='lights'&&near(SWITCH,1))return make('switch');
  return null;
 }
 get swept(){return this.h.bits.filter(b=>inHeap(b)).length;}
 // ---- one step
 step(dt:number,input:Input){
  if(this.done||dt<=0)return;const h=this.h;h.tally.time+=dt;this.wobble=Math.max(0,this.wobble-dt*.55);if(this.shy&&(this.shy.t-=dt)<=0)this.shy=null;
  if(input.letGo)this.letGo();if(!input.act)this.latch=false;const act=input.act&&!this.latch;
  if(this.aim)this.steady(dt,input,act);
  else{
   const r=this.ride,busy=h.push==='trolley'&&this.heave(r,dt,act);if(!busy){if(h.push)this.drive(r,dt,input);else this.walk(dt,input);}
   const o=this.offer();
   if(h.push==='trolley'){const load=this.load(r);this.held=busy&&load?clamp(r.tipping?r.cart.tilt/MOVER.balance:1-r.cart.tilt/MOVER.balance,0,1):0;}
   else if(o&&act){this.held=Math.min(1,this.held+dt/o.hold);if(this.held>=1){this.held=0;this.latch=true;this.act(o);}}else this.held=Math.max(0,this.held-dt*2);
  }
  this.wedged(dt);for(const r of this.rigs){this.swing2(r,dt,this.pushes(r));if(!this.pushes(r)&&r.cart.tilt>0){r.cart.tilt=Math.max(0,r.cart.tilt-dt*1.2);this.rev++;}}this.count(dt);h.crew.forEach((_,i)=>this.work(i,dt));this.progress();
 }
 /** The other button: put down whatever is in hand. */
 letGo(){
  const h=this.h;if(this.done)return;if(h.push){this.drop(this.ride);h.push='';this.say({kind:'let-go'});return;}
  const c=this.hands.at(-1);if(!c||this.aim&&this.aim.drop>=0)return;const p=this.floorNear(ahead(h.me,0,.78),h.me.yaw,false);if(!p||gap(p,h.me)>1.7)return this.say({kind:'no-room'});this.aim=null;Object.assign(c,p,{at:'floor',tip:undefined});delete c.tip;this.shy={to:'*',t:.6};this.say({kind:'put',at:p});
 }
 private walk(dt:number,input:Input){
  const h=this.h,m=Math.min(1,Math.hypot(input.x,input.z)),n=this.hands.length,off=m>.05?turned(Math.atan2(input.x,input.z)-h.me.yaw):0,top=h.broom?PACE.broom*facing(off*1.2):(n>1?PACE.two:n?PACE.one:PACE.walk)*facing(off),l=Math.hypot(input.x,input.z)||1,want={x:input.x/l*m*top,z:input.z/l*m*top},k=Math.min(1,dt*(m?9:12)),was={...this.vel};
  this.vel.x+=(want.x-this.vel.x)*k;this.vel.z+=(want.z-this.vel.z)*k;if(!m&&Math.hypot(this.vel.x,this.vel.z)<.05)this.vel.x=this.vel.z=0;
  if(m>.05){const d=turned(Math.atan2(input.x,input.z)-h.me.yaw);const by=h.broom?clamp(d*3,-3.2,3.2)*dt:clamp(d,-dt*PACE.turn,dt*PACE.turn);h.me.yaw=turned(h.me.yaw+by);if(n>1)this.wobble+=Math.abs(by)*.12;if(h.broom)this.flick+=Math.max(0,Math.abs(by)-1.2*dt);}
  const solids=this.solids();if(!pedestrianClear(h.me,solids)){const out=pedestrianRecovery(h.me,solids,dt*2);if(out)Object.assign(h.me,out);return;}
  const p=slide(h.me,this.vel.x*dt,this.vel.z*dt,solids),moved=gap(p,h.me)/dt;h.me.x=p.x;h.me.z=p.z;const pace=Math.hypot(this.vel.x,this.vel.z);
  if(pace>.3&&moved<pace*.35){if(n>1&&pace>.8)this.wobble+=.22;this.vel.x*=.4;this.vel.z*=.4;}
  if(h.broom)this.sweep(dt);
  if(n>1){this.wobble+=Math.hypot(this.vel.x-was.x,this.vel.z-was.z)*.21;if(this.wobble>1){const c=this.hands[1];this.wobble=0;this.fall(c,ahead(h.me,.5,.9));h.tally.drops++;this.say({kind:'drop',at:c});}}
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
  const a=this.aim!,h=this.h,p=this.aimPose()!;const d=turned(Math.atan2(p.x-h.me.x,p.z-h.me.z)-h.me.yaw);h.me.yaw=turned(h.me.yaw+clamp(d,-dt*PACE.turn,dt*PACE.turn));
  // Square on to the nearest side and in close, so the arms reach: up to the stack, never on it.
  {const q=inside(p,h.me),ex=STACK.hx+.275,ez=STACK.hz+.275,k=Math.abs(q.x)/ex>Math.abs(q.z)/ez?{x:Math.sign(q.x)*ex,z:clamp(q.z,-.06,.06)}:{x:clamp(q.x,-.06,.06),z:Math.sign(q.z)*ez},o=ahead(p,k.x,k.z),l=gap(o,h.me);
   if(l>.01){const u=Math.min(1,dt*1.5/l),s=[...this.solids(),a.kind==='row'?chairSolid({...p,id:0}):stackSolid(p,'')],to={x:h.me.x+(o.x-h.me.x)*u,z:h.me.z+(o.z-h.me.z)*u};if(pedestrianClear(to,s,.267)&&pedestrianSegmentClear(h.me,to,s,.267))Object.assign(h.me,to);}
   if(a.near!==undefined)a.near=Math.min(1,a.near+dt/(l<.14?.16:.7));}
  if(a.drop>=0){a.drop+=dt/.16;if(a.drop>=1)this.land();return;}
  a.t+=dt;a.x+=input.x*.5*dt+(input.dx??0);a.z+=input.z*.5*dt+(input.dz??0);const o=this.off();
  if(Math.hypot(a.x,a.z)>.46){this.shy={to:a.to,t:1.1};this.aim=null;this.rev++;return;}
  if(!act&&!input.release)return;if(act)this.latch=true;if(Math.hypot(o.x,o.z)>CATCH){this.say({kind:'miss'});return;}
  if([...h.crew].some(c=>!pedestrianClear(c,[a.kind==='row'?chairSolid({...p,id:0}):stackSolid(p,'')]))){this.say({kind:'full',id:'crew'});return;}
  if(a.kind==='stack'&&!this.stackAt(a.to)&&this.over(a.to)){this.say({kind:'full',id:'crew'});return;}
  a.x=o.x;a.z=o.z;a.drop=0;
 }
 private land(){
  const a=this.aim!,h=this.h,p=this.aimPose()!,e=inside({x:0,z:0,yaw:p.yaw},{x:a.x,z:a.z}),miss=Math.hypot(a.x,a.z),clean=miss<SQUARE,k=clean?.25:1;this.aim=null;this.vel={x:0,z:0};
  if(a.kind==='row'){const c=this.hands.at(-1)!;Object.assign(c,{x:p.x+a.x*k,z:p.z+a.z*k,yaw:p.yaw+(clean?0:clamp(e.x*1.6,-.25,.25)),at:'row'});if(clean)h.tally.clean++;else h.tally.crooked++;this.say({kind:clean?'clean':'crooked',at:p,n:1});return;}
  let s=this.stackAt(a.to);if(s&&s.items.length>=this.high||!this.places().includes(a.to)){this.say({kind:'full'});return;}if(!s){s={slot:a.to,items:[]};h.stacks.push(s);}
  const lot=this.hands.slice(0,this.high-s.items.length);lot.forEach((c,i)=>{s!.items.push(s!.items.length&&!i?{id:c.id,dx:e.x*k,dz:e.z*k}:{id:c.id,dx:0,dz:0});Object.assign(c,{at:'stack'});delete c.tip;});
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
   case 'trolley':case 'bin':{h.push=o.id;this.grab(this.ride);this.vel={x:0,z:0};this.say({kind:o.id==='bin'?'bin':'grab'});break;}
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
 private grab(r:Rig){r.speed=r.swing=0;r.back=false;r.join=0;r.from={x:r.me.x,z:r.me.z};r.to='';}
 /** Hands off. A stack only part way over sits down where it was. */
 private drop(r:Rig){const l=this.load(r);if(r.tipping&&l){l.slot=r.tipping;r.cart.tilt=0;}r.tipping='';r.speed=r.swing=0;this.rev++;}
 /** Every mover back where it started. */
 private park(){const h=this.h;[h.trolley,...h.crew.map(c=>c.cart)].forEach((c,i)=>Object.assign(c,i?CARTS[i-1]:TROLLEY_HOME,{tilt:0}));for(const r of this.rigs){r.speed=r.swing=0;r.tipping='';}this.rev++;}
 private follow(r:Rig,dt:number){
  const bin=r===this.ride&&this.h.push==='bin',b=bin?this.h.bin:r.cart,q=bin?ahead(b,0,BIN.handle):handleOf(r.cart);const off=turned(b.yaw-r.me.yaw),was=r.join;r.join=Math.min(Math.abs(off)>.06?.98:1,r.join+dt/Math.max(.35,gap(r.from,q)*1.5/PACE.walk));
  if(was<1){const u=r.join*r.join*(3-2*r.join);const to={x:r.from.x+(q.x-r.from.x)*u,z:r.from.z+(q.z-r.from.z)*u},l=bin?this.solids('bin'):this.around(r);
   // Somebody has stepped in between: wait for them to pass.
   if(pedestrianClear(to,l)||!pedestrianClear(r.me,l)){r.me.x=to.x;r.me.z=to.z;}else r.join=was;
   r.me.yaw=turned(r.me.yaw+clamp(off,-dt*PACE.turn,dt*PACE.turn));}else{r.me.x=q.x;r.me.z=q.z;r.me.yaw=b.yaw;}
 }
 /** Leaning a mover over or standing it up, if there is room for whoever holds it. */
 private lean(r:Rig,by:number){const t=clamp(r.cart.tilt+by,0,.72);if(t!==r.cart.tilt&&this.blocks(r,r.cart,t)&&!this.blocks(r,r.cart))return false;r.cart.tilt=t;return true;}
 /** The last few centimetres: the frame squares itself to the tape. True once it is there. */
 private settle(r:Rig,d:Dock,dt:number){const t=r.cart,k=Math.min(1,dt*9,dt*.6/Math.max(1e-6,gap(t,d.pose)+Math.abs(turned(d.pose.yaw-t.yaw)))),n={x:t.x+(d.pose.x-t.x)*k,z:t.z+(d.pose.z-t.z)*k,yaw:turned(t.yaw+turned(d.pose.yaw-t.yaw)*k)};r.speed=r.swing=0;if(!this.blocks(r,n))Object.assign(t,n);return gap(t,d.pose)<.012&&Math.abs(turned(d.pose.yaw-t.yaw))<.02;}
 /** Tipping a stack back on to the wheels, and standing it up again. True while that is going on, when nothing rolls. */
 private heave(r:Rig,dt:number,act:boolean):boolean{
  if(r.join<1){this.follow(r,dt);return true;}
  const c=r.cart,mine=r===this.ride;let l=this.load(r);
  if(r.tipping&&l){
   r.speed=0;if(act)this.lean(r,dt*.55);
   else if(c.tilt<MOVER.short){c.tilt=Math.max(0,c.tilt-dt*1.1);if(!c.tilt){l.slot=r.tipping;r.tipping='';if(mine)this.say({kind:'back'});this.rev++;}}
   else{r.tipping='';if(mine)this.say({kind:'load',at:c});}
   if(c.tilt>MOVER.far&&!r.over){r.over=true;const top=l.items.slice(-3);top.forEach(i=>{i.dz-=.035;});if(mine)this.say({kind:'over'});}
   this.follow(r,dt);return true;
  }
  const g=act||l&&c.tilt<MOVER.balance-.1?this.grip(r):null,d=g?this.dock(r):null;
  if(d&&act){
   if(!l){if(this.lean(r,-dt*.9)&&this.settle(r,d,dt)&&c.tilt<=0){l=this.stackAt(d.id)!;l.slot=r.id;this.rev++;
     // Somebody is right beside it: wait until they are clear.
     if(this.blocks(r,c)){l.slot=d.id;this.rev++;this.follow(r,dt);return true;}
     r.tipping=d.id;r.over=false;r.sway={x:0,z:0,vx:0,vz:0};this.rev++;}}
   else{this.settle(r,d,dt);c.tilt=Math.max(0,c.tilt-dt*.6);if(!c.tilt){Object.assign(c,d.pose);l.slot=d.id;r.to='';this.turn=mine?'crew':'you';if(mine){this.latch=true;this.say({kind:'unload',at:d.pose});}this.rev++;}}
   this.follow(r,dt);return true;
  }
  const want=l?MOVER.balance:MOVER.ride;this.lean(r,clamp(want-c.tilt,-dt*.9,dt*.9));return false;
 }
 private drive(r:Rig,dt:number,input:Input){
  // Both hands on and facing the way it goes, before anything rolls.
  if(r.join<1){this.follow(r,dt);return;}
  const h=this.h,mine=r===this.ride,bin=mine&&h.push==='bin',b:Pose=bin?h.bin:r.cart,m=Math.min(1,Math.hypot(input.x,input.z)),full=!bin&&!!this.load(r),way=Math.atan2(input.x,input.z),d=turned(way-b.yaw),dock=bin?null:this.dock(r),f=dock?this.fit(dock,r):null;
  // The arms are in under a stack: straight in, or straight back out.
  const inside=!bin&&!full&&h.stacks.some(s=>s.items.length>0&&!s.slot.startsWith('trolley')&&under(b,this.poseOf(s.slot))&&gap(b,this.poseOf(s.slot))<MOVER.dock+.56);
  let want=0,turn=0;r.knock=Math.max(0,r.knock-dt);
  if(m>.05&&inside)want=Math.abs(d)<1.2&&dock&&f&&f.along<.05&&f.along>-1?.7*m*Math.cos(d):Math.abs(d)<1.2?0:-PACE.back*m;
  else if(m>.05){if(r.back?Math.abs(d)<1.45:Math.abs(d)>2.2&&r.speed<.4)r.back=!r.back;
   if(r.back){want=-PACE.back*m;turn=clamp(turned(d+PI)*2.4,-SWING.full,SWING.full)*clamp(Math.abs(r.speed)*2,.15,1);}
   else{want=(full?PACE.full:bin?PACE.bin:PACE.mover)*m*Math.max(0,Math.cos(clamp(d,-PI/2,PI/2)))**1.5;turn=clamp(d*3,-1,1)*(full?SWING.full:SWING.empty)*(.35+.65*m);}
  }else r.back=false;
  // Lined up with the mark, the load is eased to a stop on it, not past it.
  if(full&&f&&want>0&&Math.abs(f.across)<.3&&f.turn<.5&&f.along>-.8&&f.along<.3)want=Math.min(want,Math.max(0,-f.along*2+.06));
  const was=r.speed,rate=want*r.speed<0||Math.abs(want)<Math.abs(r.speed)?full?2.6:3.6:full?1.8:2.6;r.speed+=clamp(want-r.speed,-rate*dt,rate*dt);r.swing+=(turn-r.swing)*Math.min(1,dt*(full?6:9));
  // A light hand on the other side for the last metre.
  let drift={x:0,z:0,yaw:0};if(dock&&f&&r.speed>.05&&f.along<.3&&f.along>-1.3&&Math.abs(f.across)<.45&&f.turn<.6){const k=Math.min(1,dt*2.4);drift={x:-f.across*Math.cos(dock.pose.yaw)*k,z:f.across*Math.sin(dock.pose.yaw)*k,yaw:turned(dock.pose.yaw-b.yaw)*k};}
  const solids=bin?this.solids('bin'):this.around(r),put=(s:number,y:number,g:number,k:number):Pose=>{const yaw=turned(b.yaw+(y*dt+drift.yaw*g)*k);return {x:b.x+(Math.sin(yaw)*s*dt+drift.x*g)*k,z:b.z+(Math.cos(yaw)*s*dt+drift.z*g)*k,yaw};},
   // It comes round no faster than whoever holds it can walk round the outside.
   at=(s:number,y:number,g=1):Pose=>{const p=put(s,y,g,1),hold=bin?BIN.handle:-behind(r.cart.tilt),l=gap(ahead(p,0,hold),ahead(b,0,hold)),most=PACE.walk*1.04*dt;return l>most?put(s,y,g,most/l):p;};
  // No room to turn, but room ahead: it carries straight on along the wall until there is, and that is no knock.
  let hit='',on=false;[at(r.speed,r.swing),at(r.speed,r.swing,0),at(r.speed,0,0),at(0,r.swing,0)].some((p,i)=>{const x=bin?this.binBlocks(p,solids):this.blocks(r,p,r.cart.tilt,solids);if(!x){Object.assign(b,p);on=i<3;return true;}hit||=x;return false;});
  if(hit&&on){r.swing=0;r.speed=clamp(r.speed,-.9,.9);hit='';}
  if(hit){const hard=Math.abs(r.speed),dead=f&&(f.on||inside);r.speed*=.2;if(hard>.6&&r.knock<=0&&!dead){r.knock=1;r.sway.vz+=Math.min(2.2,hard*GIVE)*(full?.62:0)*Math.sign(was);if(mine){if(!hit.startsWith('crew'))h.tally.knocks++;this.say({kind:'knock',id:hit,n:hard});}}}
  this.follow(r,dt);r.jolt=(r.speed-was)/dt;
 }
 private flick=0;
 /** A tall load leans out on a corner, forward on a stop, and springs back late. */
 private idle=0;
 private swing2(r:Rig,dt:number,push:boolean){
  const s=r.sway,o=this.load(r);if(!o){s.x=s.z=s.vx=s.vz=0;return;}const tall=o.items.length/8;
  const ax=push?-r.speed*r.swing*GIVE:0,az=push?-clamp(r.jolt*GIVE,-4,4)*.5:0,n=2;for(let i=0;i<n;i++){const t=dt/n;s.vx+=(ax*1.5*tall-34*s.x-3.4*s.vx)*t;s.vz+=(az*1.2*tall-34*s.z-3.4*s.vz)*t;s.x+=s.vx*t;s.z+=s.vz*t;}r.jolt=0;
  if(r!==this.ride)return;const l=leanOf(o);if(o.items.length>2&&Math.hypot(s.x+l.x*.22*(Math.sign(s.x*l.x)||1),s.z+l.z*.22)>SPILL){const p=this.poseOf(o.slot);let k=2;while(k--&&o.items.length>1)this.fall(this.chair(o.items.pop()!.id),ahead(p,-Math.sign(s.x)*1.1,0));s.x*=.3;s.z*=.3;s.vx=s.vz=0;r.speed*=.3;this.h.tally.spills++;this.say({kind:'spill',at:p});}
 }
 /** One of the crew with a mover of their own: the same frame, the same tilt, the same floor to keep clear of. */
 private haul(i:number,dt:number,go:(p:Point,near:number)=>boolean):boolean{
  const c=this.h.crew[i],w=this.workers[i],r=this.rigs[i+1];
  if(!c.push){
   // An empty mover left standing about is always fetched home, whoever else is pushing: it may be what they are waiting for.
   const d=this.dock(r),others=this.rigs.some(o=>o!==r&&this.pushes(o)),/* With a stack of its own to go for it still cannot stand about for ever while somebody else is pushing: it may be in front of their bay. */left=!this.load(r)&&gap(r.cart,CARTS[i])>.6,stray=left&&!d,late=left&&!!d&&others&&w.seen>8;if(!d&&!this.load(r)&&!stray){w.seen=0;return false;}
   // The player gets first go at a stack that has only just been finished.
   w.seen+=dt;if(!this.load(r)&&w.seen<(stray?2:this.h.stage==='rows'||this.theirs()?.8:7))return false;
   // One mover on the go at a time, so nobody has to back up for anybody.
   if(!stray&&!late&&(w.given||others))return false;
   if(this.blocks(r,r.cart)){w.seen=-3;return false;}
   w.goal=0;w.to='';const q=handleOf(r.cart);if(!go(q,.3)){if(w.stuck>4){w.stuck=0;w.seen=-6;}return true;}
   c.push=true;this.grab(r);w.push=new Pusher();w.long=0;return true;
  }
  if((w.long+=dt)>PATIENCE.push)return this.giveUp(i);
  const n=w.push.next(dt,this,r);if(n.letGo){this.drop(r);c.push=false;w.seen=0;w.wait=.3;return true;}
  const had=!!this.load(r);if(!this.heave(r,dt,n.act))this.drive(r,dt,{...n,x:n.x*.85,z:n.z*.85});
  // Picked one up or set one down: that is getting on with it.
  if(had!==!!this.load(r))w.long=0;return true;
 }
 // ---- a mover nobody can get behind
 /** Seconds since the player's own mover last got anywhere with theirs up against it. */
 private against=0;private rode:Point={x:0,z:0};
 private wait=0;private wedged(step:number){
  this.wait+=step;if(this.wait<.25)return;const dt=this.wait;this.wait=0;
  const h=this.h,t=h.trolley;if(h.push==='trolley'&&gap(t,this.rode)<.12&&this.rigs.some(r=>this.inFront(r)))this.against+=dt;else{this.against=0;this.rode={x:t.x,z:t.z};}
  for(const r of this.rigs){const by=this.pushes(r)||r.aside||this.load(r)?null:this.blocks(r,r.cart);r.lost=by&&/^(stack|trolley|post|kerb|wall|bin)/.test(by)?r.lost+dt:0;}
 }
 /** One of the crew's, left standing right by the player's. */
 private inFront(r:Rig){return r!==this.ride&&!this.pushes(r)&&!this.load(r)&&gap(r.cart,this.h.trolley)<1.7;}
 /** It has to be walked clear from the side: its handle is in against something, or the player's mover has stood against it for a while. */
 private stuckFast(r:Rig){return !r.aside&&(r.lost>2||this.against>4&&this.inFront(r));}
 /** Stand beside it with both hands on the handle and walk it out, a metre or two, to where anybody can get behind it. True while they are at it. */
 private walkClear(i:number,dt:number,go:(p:Point,near:number)=>boolean):boolean{
  const c=this.h.crew[i],w=this.workers[i],k=w.clear;
  if(!k){
   const r=this.rigs.filter(r=>this.stuckFast(r)&&!this.workers.some(o=>o.clear?.rig===r)).sort((a,b)=>gap(a.cart,c)-gap(b.cart,c))[0];if(!r)return false;w.clear={rig:r,gone:0,t:0,held:0};w.goal=0;w.to='';return true;
  }
  const r=k.rig,b=r.cart,done=(rest:number)=>{r.aside=null;r.lost=-rest;w.clear=null;w.seen=0;w.wait=.3;this.against=0;this.rev++;return true;};k.t+=dt;if(k.t>25||this.pushes(r)||this.load(r))return done(k.t>25?6:0);
  if(!r.aside){
   // The side with the most room to walk it out to.
   const solids=this.around(r).filter(s=>s.id!=='crew-'+i),mine=this.solids().filter(s=>s.id!=='crew-'+i),old=r.aside;let best:{x:number;z:number}|null=null,far=0;
   for(let n=2;n<=14;n++){const a=b.yaw+n*PI/8,o={x:Math.sin(a)*BESIDE,z:Math.cos(a)*BESIDE},at={x:b.x+o.x,z:b.z+o.z};if(!pedestrianClear(at,mine)||!pedestrianClear(at,[person(this.h.me,'you')]))continue;
    r.aside={who:i,...o};let l=0;while(l<1.6&&!this.blocks(r,{x:b.x+Math.sin(a)*l,z:b.z+Math.cos(a)*l,yaw:b.yaw},b.tilt,solids))l+=.1;r.aside=old;const near=l-gap(at,c)*.05;if(l>.3&&near>far){far=near;best=o;}}
   if(!best){w.clear=null;r.lost=-3;this.against=0;return false;}
   const at={x:b.x+best.x,z:b.z+best.z};if(!go(at,.3)){if(w.stuck>3){w.stuck=0;return done(4);}return true;}
   const l=gap(at,c),s=Math.min(1,PACE.walk*.6*dt/Math.max(l,1e-6));c.x+=(at.x-c.x)*s;c.z+=(at.z-c.z)*s;const off=turned(Math.atan2(b.x-c.x,b.z-c.z)-c.yaw);c.yaw=turned(c.yaw+clamp(off,-dt*PACE.turn,dt*PACE.turn));
   if(l<.02&&Math.abs(off)<.1){r.aside={who:i,x:c.x-b.x,z:c.z-b.z};r.join=0;}return true;
  }
  if(r.join<1){r.join=Math.min(1,r.join+dt/.45);return true;}
  const a=Math.atan2(r.aside.x,r.aside.z),l=PACE.back*.7*dt,solids=this.around(r);let on=false;for(const t of [0,.3,-.3,.6,-.6,.9,-.9]){const x=Math.sin(a+t)*l,z=Math.cos(a+t)*l,p={x:b.x+x,z:b.z+z,yaw:b.yaw};if(this.blocks(r,p,b.tilt,solids))continue;b.x=p.x;b.z=p.z;c.x+=x;c.z+=z;k.gone+=l;on=true;break;}
  k.held=on?0:k.held+dt;this.rev++;const side=r.aside;r.aside=null;const free=!this.blocks(r,b,0,this.around(r).filter(s=>s.id!=='crew-'+i));r.aside=side;
  if(k.held>1.5||k.gone>2.4||free&&k.gone>.5&&(r===this.ride||gap(b,this.h.trolley)>1.9))return done(k.held>1.5?4:0);return true;
 }
 /** Nobody waits for ever on one person. A trip that will not come off is given up where they are: what they had goes down on the floor for anybody to pick up, and they leave that sort of trip to the others for the rest of the step. */
 private giveUp(i:number):true{
  const c=this.h.crew[i],w=this.workers[i],r=this.rigs[i+1],l=c.push?this.load(r):undefined;w.given++;w.long=0;w.wait=.8;w.goal=0;w.to='';
  if(c.push){this.drop(r);c.push=false;if(l&&l.slot===r.id){const at={x:r.cart.x,z:r.cart.z};this.h.stacks=this.h.stacks.filter(s=>s!==l);for(const k of [...l.items].reverse())this.fall(this.chair(k.id),at);}}
  else if(c.hand){const o=this.chair(c.hand);c.hand=0;this.fall(o,ahead(c,0,.8));}
  this.turn='you';this.rev++;return true;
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
 private clearUnder(){const solids=this.solids(),trolley=solids.filter(s=>s.id.startsWith('trolley'));for(const b of [...this.h.bits,...this.h.fallen])for(let i=0;i<40&&!(pedestrianClear(b,solids,.7)&&pedestrianClear(b,trolley,1.3));i++){const l=gap(b,HEAP)||1;b.x+=(HEAP.x-b.x)/l*.2;b.z+=(HEAP.z-b.z)/l*.2;}}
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
  const go=(p:Point,near:number)=>{const goal=pedestrianOutside(p,solids);if(!goal)return false;const to=w.walker.step(c,goal,solids,dt*(c.hand?PACE.one:PACE.walk)*facing(turned(w.way-c.yaw)));if(pedestrianSegmentClear(c,to,solids)){const d=gap(c,to);if(d>1e-4){w.way=Math.atan2(to.x-c.x,to.z-c.z);c.yaw=turned(c.yaw+clamp(turned(w.way-c.yaw),-dt*PACE.turn,dt*PACE.turn));w.stuck=0;}else w.stuck+=dt;c.x=to.x;c.z=to.z;}else w.stuck+=dt;return gap(c,p)<near;},face=(p:Point)=>{c.yaw=turned(c.yaw+clamp(turned(Math.atan2(p.x-c.x,p.z-c.z)-c.yaw),-dt*PACE.turn,dt*PACE.turn));};
  if(!c.push&&!pedestrianClear(c,solids)){const out=pedestrianRecovery(c,solids,dt*1.5);if(out)Object.assign(c,out);return;}
  // The cleaners each take what is nearest them, and leave the player plenty.
  if(w.clear&&h.stage!=='chairs'&&h.stage!=='rows'){w.clear.rig.aside=null;w.clear=null;}
  if(c.push&&h.stage!=='chairs'&&h.stage!=='rows'){this.drop(this.rigs[i+1]);c.push=false;}
  // Told it is their go at a stack and nobody has moved: it is the player's again.
  if(!i)this.idle=this.turn==='crew'&&!h.crew.some(o=>o.push)&&this.rigs.slice(1).some(r=>this.dock(r))?this.idle+dt:0;if(this.idle>PATIENCE.turn){this.idle=0;this.turn='you';}
  if(crewOf(h.stage,this.shift,this.o)==='cleaners'&&(h.stage==='litter'||h.stage==='sweep')){
   const taken=this.workers.filter((_,k)=>k!==i).map(t=>t.to),near=<T extends Point>(l:T[])=>l.filter(p=>gap(p,h.me)>1.6).sort((a,b)=>gap(a,c)-gap(b,c))[0],floor=h.stage==='litter'?h.litter.length>3?h.litter.map(id=>({...this.litterAt(id),key:'l'+id})):[]:h.bits.length>4?h.bits.filter(b=>b.on===undefined&&gap(b,HEAP)>1.4).map(b=>({x:b.x,z:b.z,key:'b'+b.x+','+b.z})):[];
   if(w.stuck>2.5){w.stuck=0;w.to='';w.wait=.8;}
   const mine=floor.find(p=>p.key===w.to);if(!mine){w.wait=0;w.to=near(floor.filter(p=>!taken.includes(p.key)))?.key??'';if(!w.to&&gap(c,REST[i])>.35)go(REST[i],.3);return;}
   if(w.wait>0){w.wait-=dt;if(w.wait<=0){w.to='';if(h.stage==='litter'){const id=+mine.key.slice(1);h.litter=h.litter.filter(l=>l!==id);h.fallen=h.fallen.filter(f=>f.id!==id);}else h.bits=h.bits.filter(b=>'b'+b.x+','+b.z!==mine.key);h.binned++;this.rev++;}return;}
   if(go(mine,.62)){face(mine);w.wait=.5;}return;
  }
  if(w.clear||!c.push&&!c.hand&&w.wait<=0&&(h.stage==='chairs'||h.stage==='rows')&&this.rigs.some(r=>this.stuckFast(r))){if(this.walkClear(i,dt,go))return;}
  if(c.push||!c.hand&&w.wait<=0&&this.o.movedBy==='trolley'&&(h.stage==='chairs'||h.stage==='rows')){if(this.haul(i,dt,go))return;}
  if(h.stage!=='chairs'){w.goal=0;w.to='';if(gap(c,REST[i])>.35)go(REST[i],.3);else c.yaw=turned(c.yaw+clamp(turned(REST[i].yaw-c.yaw),-dt*4,dt*4));return;}
  if(w.stuck>2.5){w.stuck=0;w.goal=0;w.to='';w.wait=.8;}
  if(w.wait>0){w.wait-=dt;if(w.wait>0)return;
   if(!c.hand&&w.goal){const o=this.chair(w.goal);w.goal=0;if(o.at==='floor'&&gap(o,c)<1.15){o.at=('crew-'+i) as At;delete o.tip;this.shedLitter(o);c.hand=o.id;this.rev++;}return;}
   if(c.hand&&w.to){const to=w.to;w.to='';if(this.aim?.to===to||!this.places().includes(to))return;let s=this.stackAt(to);if(!s){if(!pedestrianClear(h.me,[stackSolid(this.poseOf(to),'')])||h.crew.some(o=>!pedestrianClear(o,[stackSolid(this.poseOf(to),'')])))return;s={slot:to,items:[]};h.stacks.push(s);}s.items.push({id:c.hand,dx:0,dz:0});this.chair(c.hand).at='stack';c.hand=0;this.say({kind:'crew',at:this.poseOf(to),n:s.items.length});return;}
  }
  const taken=this.workers.filter((_,k)=>k!==i);
  if(!c.hand)w.long=0;else if(w.to&&(w.long+=dt)>PATIENCE.carry){this.giveUp(i);return;}
  if(!c.hand&&w.given>1){go(REST[i],.35);return;}
  if(!c.hand){const mine=w.goal?this.chair(w.goal):null;if(!mine||mine.at!=='floor'){const l=loose(h).filter(o=>!taken.some(t=>t.goal===o.id)&&gap(o,h.me)>1.4).sort((a,b)=>gap(a,c)-gap(b,c))[0];w.goal=l?.id??0;if(!l)go(REST[i],.35);return;}if(go(mine,1)){face(mine);w.wait=.45;}return;}
  // They work from the far end of the tape, so nobody queues for one stack.
  if(!w.to||!this.places().includes(w.to)||this.aim?.to===w.to){const l=this.places().filter(p=>p!==this.aim?.to&&!taken.some(t=>t.to===p&&(this.stackAt(p)?.items.length??0)>=this.high-1));w.to=l.sort((a,b)=>Number(!!this.stackAt(b))-Number(!!this.stackAt(a))||(a<b?1:-1))[0]??'';if(!w.to)return;}
  const p=this.poseOf(w.to);if(go(ahead(p,0,-.75),.35)||gap(c,p)<.95){face(p);w.wait=.5;}
 }
 // ---- help that always gets there
 /** The step in hand, done: for the crew when they cannot find a way through. */
 wrapUp(){
  const h=this.h,s=this.shift;if(this.done)return;this.aim=null;h.crew.forEach((c,i)=>{this.drop(this.rigs[i+1]);c.push=false;});this.held=0;this.drop(this.ride);h.push='';this.vel={x:0,z:0};
  const shelve=(list:Chair[])=>{const bay=bayOf(s,this.o);h.stacks=[];list.forEach((c,i)=>{const slot=bay[Math.floor(i/this.high)].id;let k=this.stackAt(slot);if(!k)h.stacks.push(k={slot,items:[]});k.items.push({id:c.id,dx:0,dz:0});c.at='stack';delete c.tip;});for(const c of h.crew)c.hand=0;};
  if(h.stage==='litter'){h.binned+=h.sack+h.litter.length;h.litter=[];h.fallen=[];h.sack=0;}
  else if(h.stage==='chairs'||h.stage==='count'){if(h.stage==='count')h.open=true;for(const c of h.chairs)this.shedLitter(c);shelve(h.chairs.filter(c=>visible(h,c.id)));this.park();if(h.stage==='count')h.counted=h.stacks.map(k=>k.slot);}
  else if(h.stage==='sweep'){h.binned+=h.bits.length;h.bits=[];h.broom=false;}
  else if(h.stage==='rows'){const n=s.rows.length;s.rows.forEach((r,i)=>{Object.assign(h.chairs[i],r,{at:'row'});delete h.chairs[i].tip;});shelve(h.chairs.slice(n));this.park();}
  else if(h.stage==='bin')Object.assign(h.bin,BIN_OUT);
  else{this.say({kind:'switch'});this.done=true;this.say({kind:'done'});return;}
  this.events=this.events.filter(e=>e.kind!=='shed');this.rev++;this.free();h.crew.forEach(c=>{const l=this.still();if(!pedestrianClear(c,l)){const p=pedestrianOutside(c,l);if(p)Object.assign(c,p);}});this.say({kind:'step'});this.progress();
 }
 // ---- what comes next
 /** Somebody is still taking a mover home: worth a short wait, never a long one. */
 private hauling(){return this.h.crew.some((c,k)=>c.push&&this.workers[k].long<15);}
 private progress(){
  const h=this.h,n=this.hands.length,out=h.crew.some(c=>c.hand);let next=false;
  if(h.stage==='litter')next=!h.litter.length&&!h.sack;
  else if(h.stage==='chairs')next=!n&&!out&&!loose(h).length&&!h.push&&!this.tucked()&&!this.hauling()&&h.stacks.length>0&&h.stacks.every(s=>s.slot.startsWith('bay'));
  else if(h.stage==='count')next=!n&&h.stacks.reduce((k,s)=>k+s.items.length,0)===this.shift.total&&h.counted.length===h.stacks.length;
  else if(h.stage==='sweep')next=!h.bits.length;
  else if(h.stage==='rows')next=!n&&!this.marks().length&&!h.push&&!this.hauling();
  else if(h.stage==='bin')next=!h.push&&gap(h.bin,BIN_OUT)<.05;
  if(!next)return;const l=this.stages,i=l.findIndex(s=>s.id===h.stage);if(i+1>=l.length)return;const was=crewOf(h.stage,this.shift,this.o);h.stage=l[i+1].id;for(const w of this.workers)w.given=w.long=0;const now=crewOf(h.stage,this.shift,this.o);if(h.stage==='sweep'||h.stage==='litter'&&now==='cleaners')this.clearUnder();this.held=0;this.latch=true;
  // A different pair of boots: the next crew start from where they come in.
  if(was!==now){h.broom=false;if(h.stacks.every(s=>!s.slot.startsWith('trolley')))this.park();this.speed=0;this.vel={x:0,z:0};Object.assign(h.me,now==='cleaners'?CLEANER:SPAWN);this.free();this.say({kind:'swap',id:now});}
  this.say({kind:'stage',id:h.stage});this.progress();
 }
}
export const inHeap=(b:Point)=>Math.abs(b.x-HEAP.x)<HEAP.half&&Math.abs(b.z-HEAP.z)<HEAP.half;
export const RADIUS=PEDESTRIAN_RADIUS;
