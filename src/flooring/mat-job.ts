import {comingAt,stepClear} from '../plant/banksman';
import {F25,ForkliftMotion,at,forward,overlaps,stillageSolids,wrapAngle,type ForkInput,type ForkPose,type ForkliftSave,type Pt,type Solid,type StillagePose} from '../plant/forklift-motion';
import {StageWalk,walkable} from '../changeover/stage-walk';
import {pedestrianClear,pedestrianOutside,type PedestrianSolid} from '../render/pedestrian-nav';
import {inFront,into,letOut,roadOf,stepAside} from '../plant/keep-apart';
import {SITE_WALK} from '../render/pedestrian-actors';
import {BED_TOP,COLS,END,GUESS,HALF_ROAD,HAND_HEIGHT,LOADS,MAT_CARGO,PALLET_TOP,PITCH,REACH,SITE,THICK,TILES,TRUCK,YARD,needs,rowOf,slotOf,tileSpot} from './mat-plan';
/** The whole matting job with nothing drawn: drive the pallets in, lay outwards
 * from them, join the mats, take the empties home. The screen, the crew who do
 * it for the player, and the tests all play this one copy. */
export const SAVE_KEY='loadout.matting-run.v1';
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** A mat's place: nothing there, down but not joined, or joined. */
export type Tile=0|2|3;
export type Load={at:'truck'|'forks'|'down';x:number;y:number;z:number;yaw:number;left:number;/** the empty this one is stacked on, and how it sits there */on?:{k:number;x:number;z:number;yaw:number}};
export type MatSave={v:1;phase:'brief'|'work'|'result';time:number;tiles:Tile[];loads:Load[];fork:ForkliftSave;aboard:boolean;me:Pt;/** seconds the crew stood waiting for mats */short:number;bumps:number;/** laid by the player, and how many of those went straight in */mine:number;clean:number;stars:number;tip:number};
const startFork=():ForkliftSave=>({pose:{x:1.4,z:slotOf(LOADS-1).z,heading:Math.PI/2,speed:0,steer:0,roll:0,fork:.18,tilt:0,shift:0},hold:{x:0,z:0,yaw:0},carrying:false,trimmed:false});
export function freshSave(keep:{stars:number;tip:number}={stars:0,tip:0}):MatSave{
 return {v:1,phase:'brief',time:0,tiles:Array.from({length:TILES},()=>0 as Tile),loads:Array.from({length:LOADS},(_,k)=>({at:'truck' as const,...slotOf(k),left:GUESS.perLoad})),fork:startFork(),aboard:true,me:{x:-2.6,z:-3},short:0,bumps:0,mine:0,clean:0,stars:keep.stars,tip:keep.tip};
}
/** An empty stacked on another goes wherever that one goes. */
function settleStack(loads:readonly Load[]){for(const l of loads){const o=l.on,b=o&&loads[o.k];if(!o||!b)continue;const p=at({x:b.x,z:b.z,heading:b.yaw},o.x,o.z);l.at=b.at;l.x=p.x;l.y=b.y+PALLET_TOP;l.z=p.z;l.yaw=b.yaw+o.yaw;}}
/** How far a stacked pallet may hang over the one below. GUESS */
const OVERHANG=.1;
const num=(v:unknown,a:number,b:number,d:number)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d;
const open=(tiles:readonly Tile[],i:number)=>tiles[i]===0&&needs(i).every(n=>tiles[n]>0);
/** Reads a save, whatever is in it. A mat that was in somebody's hands is laid for them. Anything that does not add up starts the job again. */
export function readSave(text:string|null):MatSave{
 let o:Partial<MatSave>|null=null;try{o=JSON.parse(text??'null') as Partial<MatSave>;}catch{/* not ours */}const base=freshSave();if(!o||typeof o!=='object'||o.v!==1)return base;
 const s=freshSave({stars:Math.round(num(o.stars,0,3,0)),tip:num(o.tip,0,GUESS.tip,0)});if(o.phase!=='work'&&o.phase!=='result')return s;
 const was=freshSave({stars:s.stars,tip:s.tip});s.phase=o.phase;s.time=num(o.time,0,36000,0);s.short=num(o.short,0,36000,0);s.bumps=Math.round(num(o.bumps,0,999,0));s.mine=Math.round(num(o.mine,0,TILES,0));s.clean=Math.round(num(o.clean,0,s.mine,0));s.aboard=o.aboard!==false;s.me={x:num(o.me?.x,-9,10,0),z:num(o.me?.z,-18,END+3,-3)};
 if(!Array.isArray(o.tiles)||o.tiles.length!==TILES||!Array.isArray(o.loads)||o.loads.length!==LOADS)return was;
 // In laying order, so nothing is ever down without the mats it hangs on.
 for(let i=0;i<TILES;i++)if(o.tiles[i]&&needs(i).every(n=>s.tiles[n]))s.tiles[i]=3;
 for(let k=0;k<LOADS;k++){const l=o.loads[k],q=s.loads[k];if(!l||!['truck','forks','down'].includes(l.at))return was;Object.assign(q,{at:l.at,x:num(l.x,-9,11,q.x),y:num(l.y,0,2.4,q.y),z:num(l.z,-18,END,q.z),yaw:num(l.yaw,-7,7,q.yaw),left:Math.round(num(l.left,0,GUESS.perLoad,0))});}
 for(let k=0;k<LOADS;k++){const q=(o.loads[k] as Load).on,b=q&&s.loads[q.k];if(q&&b&&q.k!==k&&!s.loads[k].left&&!b.left&&!(o.loads[q.k] as Load).on)s.loads[k].on={k:q.k,x:num(q.x,-.2,.2,0),z:num(q.z,-.2,.2,0),yaw:num(q.yaw,-4,4,0)};}settleStack(s.loads);
 let hands=TILES-s.tiles.filter(Boolean).length-s.loads.reduce((n,l)=>n+l.left,0);if(hands<0||hands>GUESS.crew+1)return was;
 while(hands-->0){const i=s.tiles.findIndex((_,n)=>open(s.tiles,n));if(i<0)return was;s.tiles[i]=3;}
 const f=o.fork,p=f?.pose;if(!f||!p||![p.x,p.z,p.heading,p.fork].every(Number.isFinite)||s.loads.filter(l=>l.at==='forks'&&!l.on).length!==(f.carrying?1:0))return was;
 s.fork={pose:{...startFork().pose,x:num(p.x,-9,11,0),z:num(p.z,-18,END,0),heading:num(p.heading,-7,7,0),fork:num(p.fork,F25.minTop,F25.maxTop,.18),tilt:num(p.tilt,-.06,.1,0),shift:num(p.shift,-.14,.14,0)},hold:{x:num(f.hold?.x,-.3,.3,0),z:num(f.hold?.z,1.5,2.7,REACH),yaw:num(f.hold?.yaw,-4,4,0)},carrying:!!f.carrying,trimmed:!!f.trimmed};if(f.carrying)s.aboard=true;return s;
}
export type Mode='drive'|'walk'|'carry'|'kick'|'join'|'none';
export type JobInput={drive?:ForkInput;/** which way to walk, in the world, 0 to 1 long */want?:Pt;/** the button is held down */hold?:boolean};
export type Ready={act:'down'|'up'|'take'|'put'|'kick'|'join';verb:string;label:string;hold?:boolean};
export type Cue='lift'|'set'|'home'|'take'|'put'|'clunk'|'kick'|'key'|'over'|'lay'|'join'|'down'|'up'|'bump'|'soft'|'short'|'late'|'done'|'no';
export type JobEvent={cue:Cue;say:string};
/** Somebody on the crew, and what they are doing. */
export type Hand={walk:StageWalk;job:'idle'|'fetch'|'take'|'carry'|'lay'|'join'|'clear';tile:number;src:number;t:number;rest:number;tries:number;then:'idle'|'carry';/** where they are off to, however often they have to go round somebody on the way */goal:{to:Pt;face:Pt}|null;/** until they look for the way again */ask:number;/** keeping out of somebody's way just now */giving:boolean;/** seconds they have not got on */kept:number;was:Pt&{heading:number}};
/** How long the crew take over each part of a mat. Steady, so there is always laying left for the player's own hands. */
/** A site walk for everybody, a bit slower with a mat in the hands, and how fast they come round. */
const LADEN=.9,TURN=3;
/** What somebody takes up, in front of their own middle: the mat on its edge is as wide as its place and two lips. */
const MAT_HALF=.63,HELD_TO=.46,DOWN_TO=1.6,MAT_FALLS=1.7;
/** Room to come round in with a mat, and between two of them at a pallet. */
const CIRCLE=.78,ELBOWS=1.55;
const TIME={take:1.8,lay:2.9,join:1+1.3*GUESS.keys} as const;
/** Where the crew stand to watch the first vehicle go by. */
const VERGE=3.3;
/** How far in front of the feet the middle of a mat is as it goes down. */
export const OUT=.96;
/** The most a wheel is off anything firm while it is eased out of a corner. */
const CORNER=.6;
/** Refused once each way with no more room than this between: metres. */
const SHUNT=1.2;
const box=(id:string,p:Pt,h=.16):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:h,halfZ:h});
const STILL:ForkInput={throttle:0,steer:0,lift:0};
/** Which way round somebody faces a mat: from behind it first, then its left, then the far sides. */
const SIDES:readonly Pt[]=[{x:0,z:-1},{x:-1,z:0},{x:1,z:0},{x:0,z:1}];
export class MatJob{
 readonly motion:ForkliftMotion;readonly me:StageWalk;readonly crew:Hand[];events:JobEvent[]=[];
 /** Player on foot: the mat in their hands, or the one they have just put down. */
 hands=-1;put:{tile:number;x:number;z:number;yaw:number;keys:number;turn:number;clean:boolean;wide:boolean;side:Pt}|null=null;
 /** why the machine will not do what was asked */issue='';/** seconds the held load has been still at a height the crew can reach */steady=0;/** the crew have nothing to lay */waiting=false;
 /** Somebody passing through who is not on the crew: solid to everybody. */
 guest:PedestrianSolid|null=null;
 /** Refused both ways from one place, a wheel stood on the very edge of the grass and the grass or a pallet the other way: it may ease over the corner, or it would be there for good. */private easing=false;private refused:{x:number;z:number;ways:number;grass:boolean;/** it has been over the corner */over:boolean}|null=null;
 private issueT=0;private bumped=0;private told=false;private lateTold=false;private streak=0;
 constructor(readonly s:MatSave){
  this.motion=new ForkliftMotion(0,0,0,MAT_CARGO);this.motion.terrain={rest:()=>({y:0,pitch:0,roll:0}),blocked:(a,b)=>{const off=this.soft(b);return off>this.soft(a)+1e-6&&!(off<CORNER&&(this.easing||this.squared))?'the grass':null;}};this.motion.restore(s.fork);
  this.me=new StageWalk(s.me,SITE_WALK,TURN);this.crew=[{x:-2.6,z:-2.2},{x:-3.6,z:-2.9}].slice(0,GUESS.crew).map(p=>({walk:new StageWalk(this.clearSpot(p),SITE_WALK,TURN),job:'idle' as const,tile:-1,src:-1,t:0,rest:0,tries:0,then:'idle' as const,goal:null,ask:0,giving:false,kept:0,was:{...p,heading:0}}));for(const h of this.crew)h.walk.heading=Math.PI/2;
  if(!s.aboard){const p=this.clearSpot(s.me);this.me.x=p.x;this.me.z=p.z;}
 }
 // ---- what is where ----------------------------------------------------------
 get laid(){return this.s.tiles.filter(t=>t===3).length;}get held():Load|null{return this.s.loads.find(l=>l.at==='forks'&&!l.on)??null;}
 get mode():Mode{if(this.s.phase!=='work')return 'none';if(this.s.aboard)return 'drive';if(this.put)return this.put.x||this.put.z||this.put.yaw?'kick':'join';return this.hands>=0?'carry':'walk';}
 get late(){return this.s.time>GUESS.due;}
 /** Firm under a wheel or a pallet: hardstanding, or a mat that is down. */
 firm(p:Pt,slack=.06):boolean{if(p.z<=slack)return true;const c=Math.floor(p.x/PITCH+COLS/2),r=Math.floor(p.z/PITCH),on=(r:number,c:number)=>r>=0&&c>=0&&c<COLS&&!!this.s.tiles[r*COLS+c];if(on(r,c))return true;return ([[slack,0],[-slack,0],[0,slack],[0,-slack]] as const).some(([x,z])=>on(Math.floor((p.z+z)/PITCH),Math.floor((p.x+x)/PITCH+COLS/2)));}
 /** How far the wheels are off anything firm, all four together. */
 soft(p:ForkPose){let off=0;for(const [x,z] of [[.56,F25.frontAxle],[-.56,F25.frontAxle],[.5,F25.frontAxle-F25.wheelbase],[-.5,F25.frontAxle-F25.wheelbase]]){const w=at(p,x,z);if(this.firm(w))continue;let d=w.z;for(let i=0;i<TILES;i++)if(this.s.tiles[i]){const t=tileSpot(i);d=Math.min(d,Math.hypot(Math.max(0,Math.abs(w.x-t.x)-PITCH/2),Math.max(0,Math.abs(w.z-t.z)-PITCH/2)));}off+=d;}return off;}
 /** Would a pallet stand on firm ground here? */
 stands(p:Pt&{yaw?:number},h=.5){const c=Math.cos(p.yaw??0),n=Math.sin(p.yaw??0);return [[0,0],[h,h],[h,-h],[-h,h],[-h,-h]].every(([x,z])=>this.firm({x:p.x+x*c+z*n,z:p.z-x*n+z*c},.02));}
 private cargo(l:Load){return {...MAT_CARGO,loaded:l.left?PALLET_TOP+l.left*THICK:PALLET_TOP*(l.at==='forks'&&this.above(l)?2:1)-.005};}
 /** The empty standing on this one. */
 above(l:Load):Load|null{const k=this.s.loads.indexOf(l);return this.s.loads.find(o=>o.on?.k===k)??null;}
 /** Empties that another empty can be stood on. */
 get bases():Load[]{const h=this.held;return !h||h.left||this.above(h)?[]:this.s.loads.filter(l=>l!==h&&!l.left&&!l.on&&!this.above(l));}
 body():Solid[]{const p=this.motion.pose,b=at(p,0,(F25.rear+F25.face)/2),t=at(p,p.shift,(F25.face+F25.tip)/2);return [{id:'the forklift',...b,hx:F25.half,hz:(F25.face-F25.rear)/2,yaw:p.heading,y1:2.1},...this.held||p.fork>1.75?[]:[{id:'the forks',...t,hx:.36,hz:(F25.tip-F25.face)/2,yaw:p.heading,y1:p.fork}]];}
 /** What somebody on foot has to walk round. Nobody ever goes under a load. */
 around(who:Hand|'me'|'guest',people=true):PedestrianSolid[]{
  const out:Solid[]=[...SITE,...this.body()];for(const l of this.s.loads)if(l.at!=='truck')out.push({id:'a pallet',x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw});
  const list=walkable(out);if(people){if(who!=='me'&&!this.s.aboard)list.push(box('you',this.me));if(this.guest&&who!=='guest')list.push(this.guest);for(const h of this.crew)if(h!==who)list.push(box('the crew',h.walk));}return list;
 }
 /** Where a guest steps to when the machine is being driven at them. */
 dodge(q:Pt):Pt|null{const p=this.motion.pose,c=this.held?MAT_CARGO:null,out=REACH-F25.frontAxle;return Math.abs(p.speed)>.12&&comingAt(p,c,out,q,1.3,.5)?stepClear(q,p,c,out,[...SITE,...this.s.loads.filter(l=>l.at==='down').map(l=>({id:'a pallet',x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw}))]):null;}
 private clearSpot(p:Pt):Pt{const solids=this.crew?this.around('me'):walkable([...SITE,...this.body()]);for(let r=0;r<6;r+=.3)for(let a=0;a<16;a++){const q={x:p.x+Math.sin(a*.3927)*r,z:p.z+Math.cos(a*.3927)*r};if(q.x>YARD.x0+.4&&pedestrianClear(q,solids))return q;}return p;}
 /** Mats can be taken from it now. */
 usable(l:Load){return l.left>0&&(l.at==='down'||l.at==='forks'&&this.steady>.5);}
 /** The forks are at the crew's hands, whether or not the machine has stopped. */
 get reachable(){const f=this.motion.pose.fork;return f>=HAND_HEIGHT.low&&f<=HAND_HEIGHT.high;}
 private covered(i:number){const t={...tileSpot(i),hx:PITCH/2-.05,hz:PITCH/2-.05,yaw:0};return [...this.body(),...this.s.loads.filter(l=>l.at!=='truck').map(l=>({x:l.x,z:l.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:l.yaw}))].some(b=>overlaps({x:b.x,z:b.z,hx:b.hx,hz:b.hz,yaw:b.yaw??0},t));}
 /** Places a mat could go down this minute. `mine`: the player may take over their own. */
 openTiles(mine=false):number[]{const taken=new Set(this.crew.map(h=>h.tile));if(!mine&&this.hands>=0)taken.add(this.hands);if(this.put)taken.add(this.put.tile);return this.s.tiles.flatMap((_,i)=>open(this.s.tiles,i)&&!taken.has(i)&&!this.covered(i)?[i]:[]);}
 /** Places nobody has a mat for yet, whether or not one can go down there this moment: a mat can be fetched for them already. */
 get spare():number[]{return this.s.tiles.flatMap((t,i)=>t===0&&!this.crew.some(c=>c.tile===i)?[i]:[]);}
 /** The load, or the machine, is over the next place a mat goes. */
 get inTheWay(){return this.s.tiles.some((_,i)=>open(this.s.tiles,i)&&this.covered(i))&&!this.openTiles().length&&!this.crew.some(h=>h.tile>=0);}
 say(cue:Cue,say=''){this.events.push({cue,say});}
 // ---- time -------------------------------------------------------------------
 step(dt:number,input:JobInput={}){
  const s=this.s;if(s.phase==='result'&&dt>0)this.standBack(dt);if(s.phase!=='work'||!(dt>0))return;s.time+=dt;this.issueT-=dt;if(this.issueT<=0)this.issue='';if(this.late&&!this.lateTold){this.lateTold=true;this.say('late','First vehicle is at the gate. Keep going.');}
  this.drive(dt,s.aboard?input.drive??STILL:STILL);this.leaveOne(dt);for(const h of this.crew)this.work(dt,h);if(!s.aboard)this.foot(dt,input);
  // Waiting is only the crew's time once the first mats have been brought to them.
  const begun=s.loads.some(l=>l.at!=='truck'||l.left<GUESS.perLoad)&&(this.laid>0||this.steady>0),idle=begun&&!(this.held?.left&&this.motion.pose.z>-7)&&this.openTiles().length>0&&!s.loads.some(l=>this.usable(l)&&l.left>0)&&this.crew.some(h=>h.job==='idle');if(idle){s.short+=dt;if(!this.told&&s.short>1.5){this.told=true;this.say('short','Crew are out of mats. Get that next pallet in.');}}else if(s.loads.some(l=>l.at==='down'&&l.left>2))this.told=false;this.waiting=idle;
  if(this.laid===TILES&&s.loads.every(l=>l.at==='truck'&&!l.left)&&this.motion.pose.fork>0){s.phase='result';const r=score(s);s.stars=Math.max(s.stars,r.stars);s.tip=Math.max(s.tip,r.tip);this.say('done','Road’s down. Here comes the first one.');}
 }
 /** Everybody off the road before anything comes up it. */
 private standBack(dt:number){const all:[StageWalk,Hand|'me',Pt][]=[...this.crew.map((h,i):[StageWalk,Hand,Pt]=>[h.walk,h,{x:VERGE,z:4.2+i*1.5}]),...this.s.aboard?[]:[[this.me,'me',{x:VERGE,z:7.4}] as [StageWalk,'me',Pt]]];for(const [w,who,p] of all){const solids=this.around(who);if(!w.route)w.goTo(p,{x:0,z:p.z-1.5},solids);w.step(dt,{x:0,z:0},solids);}}
 get roadClear(){return [...this.crew.map(h=>h.walk),...this.s.aboard?[]:[this.me]].every(w=>Math.abs(w.x)>2.2);}
 // ---- the forklift -------------------------------------------------------------
 /** The pallet the forks are for: the one on them, or whatever stands nearest in front. */
 target():Load|null{const h=this.held;if(h)return h;const p=this.motion.pose,f=forward(p.heading);let best:Load|null=null,least=9;for(const l of this.s.loads){if(l.on)continue;const dx=l.x-p.x,dz=l.z-p.z,along=dx*f.x+dz*f.z,across=Math.abs(dx*f.z-dz*f.x),k=along<.6?99:Math.max(0,along-2)+across*2.2;if(k<least){least=k;best=l;}}return best;}
 private drive(dt:number,input:ForkInput){
  const m=this.motion,p=m.pose,l=this.target(),bases=this.bases,others=this.s.loads.filter(o=>o!==l&&!(o.on&&o.at==='forks')),solids:Solid[]=[...SITE,...others.flatMap(o=>stillageSolids(o,this.cargo(o))),...this.crew.map(h=>({id:'the crew',x:h.walk.x,z:h.walk.z,hx:.24,hz:.24,y1:1.85})),...this.guest?[{id:this.guest.id,x:this.guest.x,z:this.guest.z,hx:this.guest.halfX,hz:this.guest.halfZ,y1:1.85}]:[],...this.s.aboard?[]:[{id:'you',x:this.me.x,z:this.me.z,hx:.24,hz:.24,y1:1.85}]];
  let go=input;const deny=(t:string)=>{if(this.issue!==t){this.issue=t;this.say('no',t);}this.issueT=1.6;};
  if(m.carrying&&input.lift<0&&p.fork-MAT_CARGO.slab<.03&&!this.stands(m.carried())){go={...input,lift:0};deny(this.laid?'No mats there yet. Set it down on the part that’s laid.':'Not on the grass. The crew take the first ones off the forks.');}
  if(l)m.cargo=this.cargo(l);const was0={x:p.x,z:p.z},was=l?{...l}:null,r=m.step(go,dt,solids,[BED_TOP,...bases.map(b=>{const off=wrapAngle((b.yaw-m.carried().yaw)*4)/4,h=Math.abs(off)<.15?MAT_CARGO.hx+OVERHANG:0;return {id:'pallet'+this.s.loads.indexOf(b),x:b.x,z:b.z,hx:h,hz:h,yaw:b.yaw,y:b.y+PALLET_TOP,label:'other empty'};})],l as StillagePose|null);this.bumped-=dt;
  this.ease(was0,input.throttle);
  if(l&&r.stillage)Object.assign(l,{x:r.stillage.x,y:r.stillage.y,z:r.stillage.z,yaw:r.stillage.yaw});
  if(r.event==='pickup'&&l){l.at='forks';this.say('lift',l.left?was!.at==='truck'?'Got it. Back out and bring it to the edge.':'':this.above(l)?'Both up. Back on the truck with them.':this.bases.some(b=>b.at==='down')?'Empty’s up. Stack it on the other one, or run it back.':'Empty’s up. Back on the truck with it.');}
  if(r.event==='drop'&&l){const b=bases.find(b=>Math.abs(l.y-b.y-PALLET_TOP)<.004&&Math.hypot(b.x-l.x,b.z-l.z)<.5);l.at=l.y>.5?'truck':'down';if(b){const q=at({x:0,z:0,heading:-b.yaw},l.x-b.x,l.z-b.z);l.on={k:this.s.loads.indexOf(b),x:q.x,z:q.z,yaw:wrapAngle(l.yaw-b.yaw)};}
   const pair=this.above(l);if(b&&l.at==='down')this.say('set','Stacked. Get under the bottom one and take the pair.');else if(pair&&l.at==='truck')this.say('home','Both back in one go.');else this.say(l.at==='truck'?'home':'set',l.at==='truck'?l.left?'':'That’s one back on the truck.':l.left?'Down. Crew have got plenty now.':'');}
  settleStack(this.s.loads);
  if(r.event==='bump'&&this.bumped<=0){this.bumped=1.4;if(m.bump==='the grass')this.say('soft','Soft ground. Keep the wheels on the mats.');else{this.s.bumps++;this.say('bump','Mind '+(m.bump==='stillage'||m.bump==='stillage-channel'?'the pallet':m.bump)+'!');}}
  if(r.issue&&input.lift)deny(r.issue);
  this.steady=m.carrying&&!!this.held?.left&&Math.abs(p.speed)<.05&&!input.lift&&this.reachable&&p.z>-7&&Math.cos(p.heading)>.7?this.steady+dt:0;
 }
 /** Straight in front of an empty that is lying at a slant by the edge: it can be fetched, whatever corner a wheel cuts on the way. */
 private get squared(){const l=this.target();if(!l||l.left||l.at!=='down'||this.held)return false;const e=this.motion.entry(l);return Math.abs(e.yaw)<.1&&Math.abs(e.across)<.15&&e.inserted>-2.8;}
 private ease(was:Pt,throttle:number){
  const m=this.motion,p=m.pose,q=this.refused,off=this.soft(p);if(q&&this.easing&&off>1e-6)q.over=true;if(q&&gap(q,p)>(this.easing?2.5:SHUNT)||this.easing&&q?.over&&gap(q,p)>.6&&off<1e-6){this.refused=null;this.easing=false;}
  if(Math.abs(throttle)<.05||!m.bump||p.speed||gap(was,p)>1e-6)return;const o=this.refused??={x:p.x,z:p.z,ways:0,grass:false,over:false};o.ways|=throttle>0?1:2;if(m.bump==='the grass')o.grass=true;if(o.ways===3&&o.grass&&!this.easing){this.easing=true;o.x=p.x;o.z=p.z;}
 }
 // ---- nobody through anybody (rule 2) -------------------------------------------
 private walkOf(who:Hand|'me'){return who==='me'?this.me:who.walk;}
 private others(who:Hand|'me'):(Hand|'me')[]{return [...this.s.aboard||who==='me'?[]:['me' as const],...this.crew.filter(h=>h!==who)];}
 private laden(who:Hand|'me'){return who==='me'?this.hands>=0:who.job==='carry'||who.job==='clear'&&who.then==='carry';}
 private fallen=0;private mine=0;/** seconds the player has wanted on and not got on: whoever is near clears the whole circle round them */pressed=0;
 /** The floor somebody takes up as they stand, with their arms and whatever is in them. */
 taken(who:Hand|'me',as?:'carry'|'lay'):PedestrianSolid[]{
  const w=this.walkOf(who),id=who==='me'?'you':'the crew',out=[inFront(w,id,.25,-.15,.15)],how=as??(who==='me'?this.put?this.fallen<.5?'lay':this.mode==='join'&&!w.busy?'kneel':'':this.hands>=0?'carry':'':this.laden(who)?'carry':who.job==='lay'?who.t<MAT_FALLS*this.brisk?'lay':'kneel':who.job==='join'?'kneel':who.job==='take'?'take':'');
  if(how==='carry')out.push(inFront(w,id,MAT_HALF,.12,HELD_TO));else if(how==='lay')out.push(inFront(w,id,MAT_HALF,.12,DOWN_TO));else if(how==='kneel')out.push(inFront(w,id,.3,.1,.52));else if(how==='take')out.push(inFront(w,id,.36,.1,.48));return out;
 }
 private touching(who:Hand|'me',as?:'carry'|'lay',spare=.03){const mine=this.taken(who,as);let d=0;for(const o of this.others(who))if(gap(this.walkOf(o),this.walkOf(who))<3.2)d=Math.max(d,into(mine,this.taken(o),spare));return d;}
 /** Who has the way: the player, then whoever has a mat and a place for it, then the one who was here first. */
 private hasTheWay(o:Hand|'me',h:Hand){const rank=(q:Hand)=>this.laden(q)?q.tile<0?1:2:0;return o==='me'||(rank(o)===rank(h)?this.crew.indexOf(o)<this.crew.indexOf(h):rank(o)>rank(h));}
 private wish:Pt={x:0,z:0};
 /** What everybody with the way over this one is about to need. */
 private roads(h:Hand):PedestrianSolid[]{const mine=this.laden(h)?.36:.04,all=this.laden(h)?.5:.04;return this.others(h).flatMap(o=>{if(!this.hasTheWay(o,h))return [];const w=this.walkOf(o),wide=(this.laden(o)?MAT_HALF:.25)+mine,n=Math.hypot(this.wish.x,this.wish.z);if(gap(w,h.walk)>4.5)return [];
  const way=o==='me'&&!w.route?n>.12?[{x:w.x+this.wish.x/n*1.5,z:w.z+this.wish.z/n*1.5}]:[]:w.busy&&(o==='me'||!o.giving)?w.route!:[],next=way[0],road=roadOf(w,way,wide,2);if(o!=='me'&&o.job==='carry'&&o.goal&&!o.giving&&gap(w,o.goal.to)<2){const g=o.goal,at1={...g.to,heading:Math.atan2(g.face.x-g.to.x,g.face.z-g.to.z)};road.push(...[inFront(at1,'their way',MAT_HALF,-.2,DOWN_TO)].map(b=>({...b,halfX:b.halfX+all,halfZ:b.halfZ+all})));}
  if(o==='me'&&this.pressed>.3)road.push({id:'their way',x:w.x,z:w.z,halfX:CIRCLE+.1+mine,halfZ:CIRCLE+.1+mine});
  // About to have a mat in their hands, or to put it down: that much floor in front of them is theirs already.
  if(o==='me'&&(this.mode==='walk'&&this.nearLoad()||this.mode==='carry'&&this.miss&&Math.hypot(this.miss.x,this.miss.z)<.9))road.push(...this.taken('me',this.mode==='walk'?'carry':'lay').map(b=>({...b,id:'their way',halfX:b.halfX+all,halfZ:b.halfZ+all})));if(next&&this.laden(o)&&Math.abs(wrapAngle(Math.atan2(next.x-w.x,next.z-w.z)-w.heading))>.4)road.push({id:'their way',x:w.x,z:w.z,halfX:CIRCLE+mine-.2,halfZ:CIRCLE+mine-.2});return road;});}
 /** Everything somebody walks round, the others with what they have in their hands. The player goes straight on: crew on the move give way to them. */
 ways(who:Hand|'me'):PedestrianSolid[]{const w=this.walkOf(who),by=this.laden(who)?.5:.04;return [...this.around(who),...letOut(w,this.others(who).filter(o=>who!=='me'||o==='me'||o.job!=='idle'&&o.job!=='fetch'&&o.job!=='carry').flatMap(o=>{const q=this.walkOf(o);return this.laden(o)&&!(o==='me'&&this.put)?[{id:'their circle',x:q.x,z:q.z,halfX:.52,halfZ:.52}]:this.taken(o);}),by)];}
 private go(h:Hand,to:Pt,face:Pt){h.goal={to:{x:to.x,z:to.z},face};h.ask=0;h.giving=false;h.kept=0;this.lead(h,0);return h.giving||!!h.walk.route;}
 private there(h:Hand){return !h.giving&&!!h.goal&&h.walk.arrived&&h.walk.facing&&gap(h.walk,h.goal.to)<.13;}
 /** Which way somebody comes round when the short way is blocked, and how long it has been. */
 private round=new Map<Hand|'me',{t:number;way:number}>();
 /** On to where they are going, round everybody; off to one side while somebody with the way comes by; or stood where they are till there is room. */
 private lead(h:Hand,dt:number){
  const w=h.walk;h.ask-=dt;h.kept=h.giving||h.goal&&!this.there(h)&&gap(h.was,w)<.1*dt&&Math.abs(wrapAngle(w.heading-h.was.heading))<.1*dt?h.kept+dt:0;h.was={x:w.x,z:w.z,heading:w.heading};if(h.ask>0)return;h.ask=.25;const road=this.roads(h);if(h.goal&&!h.giving&&w.arrived&&gap(w,h.goal.to)<.13&&pedestrianClear(w,road))return;
  const walls=this.ways(h),face=h.goal?.face??{x:w.x+Math.sin(w.heading),z:w.z+Math.cos(w.heading)};
  if(road.length&&!pedestrianClear(w,road)){if(h.giving&&w.busy&&pedestrianClear(w.route!.at(-1)!,road)&&h.kept<.5)return;const off=stepAside(w,road,walls);if(off&&w.goTo(off,null,walls)){h.giving=true;h.ask=.5;return;}}
  if(!h.goal){if(h.giving&&!w.busy){h.giving=false;w.stop();}return;}
  if((pedestrianClear(h.goal.to,road)&&w.goTo(h.goal.to,h.goal.face,[...walls,...road]))||h.kept>3&&w.goTo(h.goal.to,h.goal.face,walls)){h.giving=false;return;}
  // As near as they can get, clear of whoever has the way, and wait there.
  const near=pedestrianOutside(h.goal.to,[...walls,...road]);h.giving=true;if(!near||gap(near,w)<.4||gap(near,h.goal.to)>gap(w,h.goal.to)-.2||!w.goTo(near,h.goal.face,[...walls,...road]))w.goTo(w,face,[]);
 }
 /** One step. What would put them, or the mat in their hands, into somebody is not taken. */
 private tread(who:Hand|'me',step:()=>void):boolean{
  const w=this.walkOf(who),was={x:w.x,z:w.z,heading:w.heading},before=this.touching(who);step();const now={x:w.x,z:w.z,heading:w.heading},ok=()=>{const d=this.touching(who);return d<=0||d<=before+1e-9;};
  const by=wrapAngle(now.heading-was.heading),o=this.round.get(who)??{t:0,way:0};this.round.set(who,o);
  if(o.way&&by*o.way<0){Object.assign(w,was,{heading:wrapAngle(was.heading-by)});if(ok())return false;o.way=0;o.t=0;Object.assign(w,now);}else if(o.way)o.way=0;
  if(ok()){o.t=0;return true;}if(Math.abs(by)>1e-6){o.t+=Math.abs(by)/TURN;if(o.t>.2){o.t=0;o.way=-Math.sign(by);}}
  Object.assign(w,was,{heading:now.heading});if(ok())return false;Object.assign(w,now,{heading:was.heading});if(ok())return true;Object.assign(w,was);w.halt();return false;
 }
 // ---- the crew -----------------------------------------------------------------
 /** Beside a pallet, clear of everybody, on the way to where the mat is going. */
 beside(l:Load,from:Pt,to:Pt,solids:readonly PedestrianSolid[],who?:Hand):Pt|null{
  const r=MAT_CARGO.hx+.40,all:Pt[]=[];for(const a of [-r,r])for(const b of [-.36,.36])for(const [x,z] of [[a,b],[b,a]]){const q=at({x:l.x,z:l.z,heading:l.yaw},x,z);if(pedestrianClear(q,solids)&&(!who||!this.crowded(who,q)))all.push(q);}
  return all.sort((p,q)=>gap(p,from)+gap(p,to)*.6-gap(q,from)-gap(q,to)*.6)[0]??null;
 }
 /** Nobody walks up to a pallet beside somebody who has not turned away from it yet. */
 private crowded(h:Hand,q:Pt){return this.others(h).some(o=>o==='me'?this.mode==='walk'&&gap(this.me,q)<ELBOWS:gap(o.walk,q)<(this.laden(o)?1.3:.9)||(o.job==='fetch'||o.job==='take')&&!!o.goal&&gap(o.goal.to,q)<ELBOWS);}
 private waitedOn(h:Hand){return !this.s.aboard&&this.mode==='walk'&&!!this.nearLoad()&&this.spare.length>0&&into(this.taken('me','carry'),this.taken(h))>0;}
 /** Where to stand to put a mat down in its place. */
 before(i:number,from:Pt,solids:readonly PedestrianSolid[]):Pt|null{const t=tileSpot(i),ok=SIDES.map((d,k)=>({p:{x:t.x+d.x*OUT,z:t.z+d.z*OUT},k})).filter(o=>pedestrianClear(o.p,solids));return ok.sort((a,b)=>(a.k>1?3:a.k*.4)+gap(a.p,from)*.25-(b.k>1?3:b.k*.4)-gap(b.p,from)*.25)[0]?.p??null;}
 /** Straight off the forks, before any pallet is down: only a patch for it to stand on is wanted, and quick, with the machine held there. */
 private get patching(){return !this.s.loads.some(l=>l.at==='down')&&this.s.tiles.filter(Boolean).length<8;}
 get brisk(){return this.patching?.4:this.held?.left&&this.motion.pose.z>-7?.45:1;}
 /** Down to one place a mat can go, with the player on foot and empty-handed: the crew leave it to them, for as long as it takes to walk to the mats and pick one up. Stood there with a mat and no place for it, the next one is theirs. */
 private get forYou(){return this.kept>0&&this.kept<this.keep||!this.s.aboard&&this.hands>=TILES;}
 private kept=0;private keep=0;
 private leaveOne(dt:number){
  const s=this.s,near=s.aboard||this.mode!=='walk'||this.openTiles().length!==1?[]:s.loads.filter(l=>this.usable(l)).map(l=>gap(l,this.me));
  if(!near.length){this.kept=0;return;}if(!this.kept)this.keep=Math.min(...near)/SITE_WALK+4;this.kept+=dt;
 }
 private work(dt:number,h:Hand){
  const s=this.s,w=h.walk,solids=this.around(h),l=h.src>=0?s.loads[h.src]:null,set=(job:Hand['job'])=>{h.job=job;h.t=0;h.tries=0;},drop=()=>{h.tile=h.src=-1;h.goal=null;w.stop();set('idle');h.rest=.2;};h.rest-=dt;h.t+=dt;
  // Somebody driving at them: out of the way first.
  const p=this.motion.pose,moving=Math.abs(p.speed)>.12;if(moving&&['idle','fetch','carry','clear'].includes(h.job)&&comingAt(p,this.held?MAT_CARGO:null,REACH-F25.frontAxle,w,1.1,.42)&&(h.job!=='clear'||!w.busy)){const q=stepClear(w,p,this.held?MAT_CARGO:null,REACH-F25.frontAxle,[...SITE,...s.loads.filter(o=>o.at==='down').map(o=>({id:'a pallet',x:o.x,z:o.z,hx:MAT_CARGO.hx,hz:MAT_CARGO.hz,yaw:o.yaw}))]);if(q&&w.goTo(q,null,solids)){h.goal=null;h.giving=false;if(h.job!=='clear')h.then=h.job==='carry'?'carry':'idle';if(h.then==='idle'){h.tile=h.src=-1;}set('clear');}}
  if(h.job==='idle'){
   if(h.rest<=0){h.rest=.2;const first=(i:number)=>rowOf(i)+(i%COLS)*.34+(this.patching&&(rowOf(i)>1||i%COLS>1)?9:0),tile=this.forYou?-1:this.openTiles().sort((a,b)=>first(a)-first(b))[0]??-1,at=tile<0?null:tileSpot(tile);
    if(at){const src=s.loads.map((o,k)=>({o,k})).filter(({o,k})=>this.usable(o)&&o.left>this.crew.filter(c=>c.src===k&&(c.job==='fetch'||c.job==='take')).length).sort((a,b)=>gap(a.o,at)-gap(b.o,at))[0];const q=src&&this.beside(src.o,w,at,this.ways(h),h);if(src&&q&&this.go(h,q,src.o)){h.tile=tile;h.src=src.k;set('fetch');}}
    // The road is down: off it, and leave it clear for the last pallet and the first vehicle.
    if(tile<0&&s.tiles.every(t=>t===3)&&Math.abs(w.x)<HALF_ROAD+.3){const z=4.2+this.crew.indexOf(h)*1.5;if(!h.goal)this.go(h,{x:VERGE,z},{x:0,z:z-1.5});}
    else if(h.job==='idle'&&this.there(h)){h.goal=null;w.stop();}}
  }else if(h.job==='fetch'){
   if(!l||!this.usable(l))drop();else if(this.there(h)){if(this.touching(h)<=0&&!this.waitedOn(h))set('take');}else if(!h.goal||h.kept>1){if(h.t>.25){h.t=0;const q=this.beside(l,w,tileSpot(h.tile),this.ways(h),h);if((!q||!this.go(h,q,l))&&++h.tries>8)drop();}}
  }else if(h.job==='take'){if(!l||!this.usable(l))drop();
   // The player has come up for one and these arms are in the way: theirs first, unless this one is as good as off.
   else if(this.waitedOn(h)&&(h.t<TIME.take*this.brisk-.7||h.t>TIME.take*this.brisk+.2)){set('fetch');h.goal=null;}
   else if(h.t>=TIME.take*this.brisk&&this.touching(h,'carry')<=0){l.left--;h.src=-1;set('carry');h.goal=null;w.stop();h.t=1;if(l.left===0&&l.at==='down')this.say('take','That pallet’s empty. Take it back when you can.');else this.say('take');}
  }else if(h.job==='carry'){
   // Mat in hand and no place for it yet: the next that opens.
   if(h.tile<0||s.tiles[h.tile]){h.tile=this.openTiles()[0]??-1;if(h.tile>=0){h.goal=null;h.tries=0;h.t=1;}}
   if(h.tile<0){if(h.goal){h.goal=null;w.stop();}}else if(this.there(h)&&gap(w,tileSpot(h.tile))<OUT+.1){if(this.touching(h,'lay')<=0)set('lay');}else if(!h.goal||h.kept>1||this.there(h)){if(h.t>.25){h.t=0;const q=this.before(h.tile,w,this.ways(h));if(!q||!this.go(h,q,tileSpot(h.tile)))h.tries++;/* Somebody or something is on it: another place will do. */if(h.tries>8){h.tries=0;const other=this.openTiles()[0];if(other!==undefined){h.tile=other;h.goal=null;}}}}
  }else if(h.job==='lay'){if(h.t>=TIME.lay*this.brisk){s.tiles[h.tile]=2;this.say('lay');set('join');}
  }else if(h.job==='join'){if(h.t>=TIME.join*this.brisk){s.tiles[h.tile]=3;this.say('join');drop();h.rest=0;}
  }else if(!w.busy&&h.t>.5){w.stop();h.goal=null;set(h.then);if(h.then==='idle')h.tile=h.src=-1;}
  if(h.job==='idle'||h.job==='fetch'||h.job==='carry')this.lead(h,dt);this.tread(h,()=>w.step(dt,{x:0,z:0},solids,h.job==='carry'?LADEN:1));
 }
 // ---- the player on foot -------------------------------------------------------
 /** The place the mat in the player's hands is for. */
 private aim(){const h=this.me.hands(OUT);let free=this.openTiles(true);
  // Stood there with a mat while one of the crew has only set off for theirs: that place is the player's, and the crew find another.
  if(!free.length&&this.hands>=TILES){const c=this.crew.find(o=>o.job==='fetch'&&open(this.s.tiles,o.tile)&&!this.covered(o.tile));if(c){c.tile=c.src=-1;c.goal=null;c.walk.stop();c.job='idle';c.t=0;c.rest=.2;free=this.openTiles(true);}
   // Or one of them has a mat for it and cannot get there for the player.
   else{const b=this.crew.find(o=>o.job==='carry'&&o.kept>1&&open(this.s.tiles,o.tile)&&!this.covered(o.tile));if(b){b.tile=-1;b.goal=null;b.walk.stop();free=this.openTiles(true);}}}
  if(free.length){const d=(i:number)=>gap(tileSpot(i),h),best=free.reduce((a,b)=>d(b)<d(a)?b:a);if(this.hands>=TILES||!free.includes(this.hands)||d(best)<d(this.hands)-.25)this.hands=best;}else if(!open(this.s.tiles,this.hands)||this.crew.some(c=>c.tile===this.hands))this.hands=TILES;}
 /** How far the mat in the player's hands is from its place. */
 get miss(){if(this.hands<0||this.hands>=TILES)return null;const h=this.me.hands(OUT),t=tileSpot(this.hands),q=Math.PI/2;return {x:h.x-t.x,z:h.z-t.z,yaw:wrapAngle(this.me.heading-Math.round(this.me.heading/q)*q)};}
 private foot(dt:number,input:JobInput){
  const p=this.put;if(this.hands>=0&&!p)this.aim();this.fallen=p?this.fallen+dt:0;const me=this.me,want=p?{x:0,z:0}:input.want??{x:0,z:0},solids=this.around('me'),pace=p||this.hands>=0?LADEN:1;this.wish=want;
  // Up against somebody they go along them, as they would along a wall.
  const at0={x:me.x,z:me.z,heading:me.heading},moved=this.tread('me',()=>me.step(dt,want,solids,pace));
  // On a way that was clear when they set off: held up on it, they look again.
  this.mine=me.busy&&gap(at0,me)<.1*dt&&Math.abs(me.speed)<.1?this.mine+dt:0;if((me.busy||me.route&&!me.facing||Math.hypot(want.x,want.z)>.12)&&gap(at0,me)<.1*dt&&Math.abs(wrapAngle(me.heading-at0.heading))<.1*dt)this.pressed+=dt;else this.pressed=Math.max(0,this.pressed-dt*.5);if(this.mine>.4){this.mine=0;const to=me.route!.at(-1)!;if(!p||!me.goTo(to,p?tileSpot(p.tile):null,this.ways('me')))me.stop();}
  if(!moved&&Math.hypot(want.x,want.z)>.12)for(const a of [.5,-.5,1,-1]){const c=Math.cos(a),n=Math.sin(a);if(this.tread('me',()=>me.step(dt,{x:want.x*c+want.z*n,z:want.z*c-want.x*n},solids,pace)))break;}
  if(p&&this.mode==='join'&&!(p.keys<=0)){
   if(input.hold){p.turn=Math.min(1.3,p.turn+dt/.62);if(p.turn>=1.3)this.turned(false);}
   else if(p.turn>=.82)this.turned(p.turn<1.16);else p.turn=Math.max(0,p.turn-dt*3);
  }
 }
 private turned(sweet:boolean){const p=this.put!;p.turn=0;p.keys--;if(!sweet)p.clean=false;this.say(sweet?'key':'over',sweet?'':'Bit far. Let go on the green.');if(!p.keys)this.finish();}
 private finish(){const p=this.put!;this.s.tiles[p.tile]=3;this.s.mine++;if(p.clean){this.s.clean++;this.streak++;}else this.streak=0;this.put=null;this.hands=-1;this.me.stop();this.say('join',p.clean?this.streak>2?this.streak+' clean ones on the trot.':'Lovely. Dead flush.':'That’s in.');}
 /** Where the fasteners being turned are: along the edge that meets a mat already down. */
 keySpot(k:number):Pt|null{const p=this.put;if(!p)return null;const t=tileSpot(p.tile),d=p.side,u=(k%2?1:-1)*.28;return {x:t.x+d.x*PITCH/2+Math.abs(d.z)*u,z:t.z+d.z*PITCH/2+Math.abs(d.x)*u};}
 private side(from:Pt,i:number):Pt|null{const t=tileSpot(i),ways=needs(i).map(n=>{const q=tileSpot(n);return {x:Math.sign(q.x-t.x),z:Math.sign(q.z-t.z)};});return ways.sort((a,b)=>gap({x:t.x+a.x,z:t.z+a.z},from)-gap({x:t.x+b.x,z:t.z+b.z},from))[0]??null;}
 /** Next to the machine, either side, where a driver climbs up. */
 steps(){const p=this.motion.pose;return [at(p,1.06,.15),at(p,-1.06,.15)];}
 nearLoad():Load|null{const d=(l:Load)=>{const q=at({x:0,z:0,heading:-l.yaw},this.me.x-l.x,this.me.z-l.z);return Math.hypot(Math.max(0,Math.abs(q.x)-MAT_CARGO.hx),Math.max(0,Math.abs(q.z)-MAT_CARGO.hz));};return this.s.loads.filter(l=>this.usable(l)&&d(l)<.62).sort((a,b)=>d(a)-d(b))[0]??null;}
 ready():Ready|null{
  const m=this.mode,p=this.motion.pose;if(m==='drive')return Math.abs(p.speed)<.06&&!this.held&&p.fork<.5&&this.s.tiles.some(t=>t===0)&&this.s.loads.some(l=>l.at==='down'&&l.left>0)&&this.steps().some(q=>pedestrianClear(q,this.around('me')))?{act:'down',verb:'GET DOWN',label:'lay some mats'}:null;
  if(m==='kick')return this.me.busy?null:{act:'kick',verb:'KICK',label:'it home'};if(m==='join')return this.me.busy?null:{act:'join',verb:'HOLD',label:'let go on green',hold:true};
  if(m==='carry'){const e=this.miss;return e&&Math.hypot(e.x,e.z)<.62&&this.touching('me','lay',0)<=0?{act:'put',verb:'DROP IT',label:Math.hypot(e.x,e.z)<.17&&Math.abs(e.yaw)<.2?'bang on':'in the gap'}:null;}
  if(m!=='walk')return null;const l=this.nearLoad(),cab=this.steps().some(q=>gap(q,this.me)<.75);if(l&&this.spare.length&&this.touching('me','carry',0)<=0)return {act:'take',verb:'TAKE ONE',label:l.left+' left'};return cab?{act:'up',verb:'GET IN',label:'forklift'}:null;
 }
 press(){
  const r=this.ready();if(!r)return;const me=this.me,s=this.s;
  if(r.act==='down'){const q=this.steps().filter(o=>pedestrianClear(o,this.around('me'))).sort((a,b)=>b.z-a.z)[0];Object.assign(me,q);me.stop();me.heading=this.motion.pose.heading;s.aboard=false;this.motion.pose.speed=0;this.say('down');}
  else if(r.act==='up'){s.aboard=true;me.stop();this.say('up');}
  else if(r.act==='take'){const l=this.nearLoad()!,t=this.openTiles();l.left--;this.hands=t.length?t.reduce((a,b)=>gap(tileSpot(b),me)<gap(tileSpot(a),me)?b:a):TILES;me.stop();this.say('take',l.left===0?'Last one off that pallet.':'');}
  else if(r.act==='put'){
   const e=this.miss!,i=this.hands,t=tileSpot(i),good=Math.hypot(e.x,e.z)<.17&&Math.abs(e.yaw)<.2,q=Math.PI/2,h=forward(Math.round(me.heading/q)*q),side=this.side(me,i),k=.3/Math.max(.3,Math.hypot(e.x,e.z));
   this.put={tile:i,x:good?0:e.x*k,z:good?0:e.z*k,yaw:good?0:clamp(e.yaw,-.4,.4)||.01,keys:side?GUESS.keys:0,turn:0,clean:good,wide:!good,side:side??{x:0,z:-1}};this.hands=-1;const stand=side??{x:-h.x,z:-h.z},to={x:t.x+stand.x*OUT,z:t.z+stand.z*OUT};if(!me.goTo(to,t,this.around('me')))me.goTo(me,t,this.around('me'));
   this.say(good?'clunk':'put',good?'Bang on.':'Bit off. Kick it home.');if(good)this.home();}
  else if(r.act==='kick'){const o=this.put!;o.x*=.36;o.z*=.36;o.yaw*=.36;if(Math.hypot(o.x,o.z)<.05&&Math.abs(o.yaw)<.09){o.x=o.z=o.yaw=0;this.say('clunk','In.');this.home();}else this.say('kick');}
 }
 /** Down flush. The very first mat has nothing to join on to. */
 private home(){const p=this.put!;s2(this.s,p.tile);if(p.keys<=0)this.finish();}
 /** Everything as it stands, for the save. Mats in hands are counted by what is missing. */
 save():MatSave{const s=this.s;s.fork=this.motion.save();s.me={x:this.me.x,z:this.me.z};return s;}
}
const s2=(s:MatSave,i:number)=>{s.tiles[i]=2;};
export const TRUCK_SIDE=TRUCK.x-TRUCK.hx;
export type Score={stars:number;total:number;tip:number;late:number;lines:{text:string;points:number}[]};
export function score(s:MatSave):Score{
 const late=Math.max(0,Math.round(s.time-GUESS.due)),lines:Score['lines']=[],wait=Math.round(s.short);let total=100;const off=(text:string,n:number)=>{if(n>0){lines.push({text,points:-n});total-=n;}};
 off('Crew stood waiting for mats, '+wait+' s',Math.min(30,Math.floor(wait/3)));off(s.bumps+(s.bumps===1?' bump':' bumps'),Math.min(30,s.bumps*5));off('First vehicle held '+late+' s',Math.min(40,Math.ceil(late/6)));
 if(s.clean){const n=Math.min(15,s.clean*2);lines.push({text:s.clean+(s.clean===1?' mat':' mats')+' you laid dead flush',points:n});total+=n;}
 total=Math.max(0,total);return {stars:total>=90?3:total>=65?2:1,total,tip:Math.round(GUESS.tip*clamp(total/110,0,1)),late,lines};
}
