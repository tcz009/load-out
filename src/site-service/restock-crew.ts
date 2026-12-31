import {STORES} from './restock-data';
import {planWalk,STEPS,type StepPoint} from '../render/crew-steps';
import {approach,comingAt,footprint,nextSign,stepClear,type Sign} from '../plant/banksman';
import {F25,POP_CARGO,axle,overlaps,wrapAngle,type ForkPose,type Solid,type StillagePose} from '../plant/forklift-motion';
import {pedestrianRoute} from '../render/pedestrian-nav';
import {CLUTTER,CROSSING,DECK_Y,DROPS,EDGES,END_ON,FENCES,FLOOR_Y,HOME,LEAVES,LOW_LIFT,PICKED,PICK_Z,PLATE,RAILS,RESTOCK_BAR,RESTOCK_COLD,RESTOCK_STORAGE,SECOND_BAR,SLOTS,TRACK,TRUCK_Z,VAN,dropFor,type Drop} from './restock-plan';
/** Everybody in the Fizzy Pop Run who is on their own two feet, the two pallet
 * trucks, the lorry's doors and its tail lift. Plain game maths, no drawing:
 * nobody and nothing is ever moved except by walking it, wheeling it or lifting
 * it, so a test can follow every step. Game only, not guidance for real work. */
/** What is ours until Tommy says so. GUESS, every one of them. */
export const GUESS={
 /** Colin rides the tail lift with the pallet. */ride:3.3,
 /** A pallet truck of the lorry's own and one at each bar. */trucks:3,
 /** Two of the crew have reason to cross the track while it is in use. */crossing:2,/** and hold back this long after the horn, in seconds */horn:6,
 /** The coffee van comes on by itself after the second drop. */van:true,
 /** Seconds with a pallet truck behind a machine that does not move, before they wheel it back out of the way. */patience:8,
 hinge:1.5,doors:2.2,jack:.7,
} as const;
/** Off the pallet truck's model. Forks point its own +z; it turns about its load wheels. */
export const CART={wheel:.8,steer:-.42,tip:.96,front:-.05,back:-.44,half:.306,handle:{x:.13,y:1,z:-.57},raise:.045,/** how far apart its own forks are drawn, to go in the end of a pallet */narrow:.9} as const;
/** Where somebody stands to it: behind the handle, or beside it where the plate is too short. */
const BEHIND=.47,BESIDE={x:.54,z:-.55,face:1.15} as const;
export const PERSON=.27;
type P=StepPoint;
export type Cart={x:number;y:number;z:number;yaw:number;pitch:number;/** forks: 0 down, 1 up */up:number;load:number;ahead:number;turn:number;half:number};
export type Mate={id:'colin'|'rosa'|'terry'|'jake'|'maya';x:number;y:number;z:number;yaw:number;/** 0 to 1: both hands on the pallet truck's handle */grip:number;/** working the lift or the doors from the ground */button:boolean;/** in the cab, where nobody can see in */cab:boolean;/** waiting for the machine to get out of the way, in seconds */held:number};
export type PalletAt={x:number;y:number;z:number;yaw:number;pitch:number;where:'lorry'|'cart'|'lift'|'machine'|'bay'|'store'};
export type Machine={pose:ForkPose;cargo:StillagePose|null;carrying:boolean};
export type Shape={id:string;x:number;z:number;hx:number;hz:number;yaw:number;y0:number;y1:number;of?:string};
type Run=Generator<undefined,void,number>;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u,ease=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u);};
const Q=Math.PI/2;
// ---- the ways a pallet truck goes -------------------------------------------------
type Spot={x:number;z:number;h:number};
/** A line for the load wheels. The truck always points along it, as those wheels do not turn. */
export class Way{
 readonly at:Spot[]=[];readonly long:number;private far:number[]=[0];
 constructor(points:readonly Spot[]){for(const p of points){const l=this.at.at(-1);if(l&&Math.hypot(p.x-l.x,p.z-l.z)<1e-6)continue;if(l)this.far.push(this.far.at(-1)!+Math.hypot(p.x-l.x,p.z-l.z));this.at.push(p);}this.long=this.far.at(-1)!;}
 spot(s:number):Spot{s=clamp(s,0,this.long);let i=1;while(i<this.at.length-1&&this.far[i]<s)i++;const a=this.at[i-1],b=this.at[i]??a,u=b===a?0:(s-this.far[i-1])/(this.far[i]-this.far[i-1]);return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),h:a.h+wrapAngle(b.h-a.h)*u};}
}
const ahead=(p:Spot,d:number):Spot=>({x:p.x+Math.sin(p.h)*d,z:p.z+Math.cos(p.h)*d,h:p.h});
/** Leaves one place the way it faces there, and comes into the other the way it is to face. */
export function bend(a:Spot,b:Spot):Spot[]{
 const d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(2,Math.ceil(d/.05)),out:Spot[]=[];
 for(let i=0;i<=n;i++){const u=i/n,u2=u*u,u3=u2*u,p=(k:'x'|'z',f:(n:number)=>number)=>(2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*d*f(a.h)+(3*u2-2*u3)*b[k]+(u3-u2)*d*f(b.h),v=(k:'x'|'z',f:(n:number)=>number)=>(6*u2-6*u)*a[k]+(3*u2-4*u+1)*d*f(a.h)+(6*u-6*u2)*b[k]+(3*u2-2*u)*d*f(b.h);out.push({x:p('x',Math.sin),z:p('z',Math.cos),h:i===0?a.h:i===n?b.h:Math.atan2(v('x',Math.sin),v('z',Math.cos))});}
 return out;
}
/** Along the lorry the lane swings over in a stretch with nothing either side of it. */
function lane(x:number,from:number,over:number,to:number):Way{const out:Spot[]=[],n=48,d=over-from;for(let i=0;i<=n;i++){const u=i/n;out.push({x:x*u*u*(3-2*u),z:from+d*u,h:Math.PI-Math.atan(x*6*u*(1-u)/Math.abs(d))});}out.push({x,z:to,h:Math.PI});return new Way(out);}
// ---- places -----------------------------------------------------------------------
const slot=(i:number)=>{const s=STORES.truck.slots.find(s=>s.id===SLOTS[i])!;return {x:-s.at[0],z:TRUCK_Z-s.at[2]};};
const L=POP_CARGO.hx,W=POP_CARGO.hz,/** pallet truck's middle to the pallet's, forks home from its end and from its side */ENDWISE=L-CART.front,SIDEWAYS=W-CART.front;
/** Load wheels, for a pallet with its middle here, unloading. */
const under=(z:number)=>z+ENDWISE-CART.wheel;
/** Pallet and truck together on the plate, and the truck clear in front of the lift. */
const RIDE=under(PLATE.inner+L+.02),SET=under(PICK_Z),OUT=PICK_Z+L+CART.tip-CART.wheel+.27,ASIDE=1.4;
/** Colin beside the lift's controls, and where they get in and out of the cab: the far side, which the lorry hides. */
const CONTROLS={x:-1.75,z:.25},CAB={x:-1.88,z:-11.3},CORNER={x:-1.88,z:-1.9};
/** Each bar's pallet truck, by its load wheels: west of the bay, pointing across it at the stock row. */
export const BAR_HOME:Readonly<Record<Drop['id'],Spot>>={one:{x:DROPS.one.x-3.1,z:DROPS.one.z,h:Q},two:{x:DROPS.two.x-3.1,z:DROPS.two.z,h:Q}};
/** The banksman stands short of the bay and to one side, where a driver nosing in sees them past the load. */
export const BANKSMAN_SPOT:Readonly<Record<Drop['id'],P>>={one:{x:-14.2,z:4.5},two:{x:-17.2,z:14.2}};
/** Something to do for anybody with nobody to wait on: places to look at things, and what way that is. */
type Look=Readonly<{x:number;z:number;yaw:number}>;
const LOOKS:Readonly<Record<'colin',readonly Look[]>&{terry:Record<Drop['id'],readonly Look[]>;rosa:Record<Drop['id'],readonly Look[]>}>={
 colin:[{x:1.75,z:-.75,yaw:-Q},{x:2.5,z:-2.4,yaw:-Q},{x:1.8,z:-1.5,yaw:-.9}],
 terry:{one:[{x:-13.2,z:5.3,yaw:1.1},{x:-14.2,z:4.5,yaw:Math.PI}],two:[{x:-15,z:13.6,yaw:2.3},{x:-17.2,z:14.2,yaw:0}]},
 rosa:{one:[{x:-23.6,z:1.6,yaw:-Q},{x:-23,z:3.6,yaw:.7}],two:[{x:-25.6,z:18.6,yaw:0},{x:-25.8,z:15.4,yaw:-1.2}]}};
/** Where Rosa sees the lorry off from, along from the counter. */
export const BAR_WAIT={x:RESTOCK_BAR.x+4.1,z:RESTOCK_BAR.z-2.9} as const;
/** The two who cross the track: where each goes on the far sides of it, and which side of the crossing they keep to. */
const STROLLS=[{id:'jake',lane:.36,north:[{x:-9.2,z:1.2},{x:-8.6,z:-3.6}],south:[{x:-11.6,z:15.5},{x:-9.4,z:20.5}],from:-1},{id:'maya',lane:-.36,north:[{x:-10.4,z:2.6},{x:-7.4,z:.4}],south:[{x:-10.2,z:17},{x:-13,z:22.5}],from:1}] as const;
/** Metres a second with an empty pallet truck and with a loaded one: a walk, and a walk with a load. */
const PUSH={top:STEPS.pace,laden:STEPS.laden,accel:1.5} as const;
export type CrewEvent={do:'parked'|'open'|'staged'|'shut'|'aboard'|'left'|'stored'|'home'|'bar';k:number};
export class RestockCrew{
 readonly lorry={offset:12,hinge:1,doors:0,lift:DECK_Y,here:false};
 readonly carts:[Cart,Cart,Cart]=[{...this.cartAt({x:slot(0).x,z:-3.42,h:Math.PI}),load:-1,ahead:0,turn:0,half:CART.half},{...this.cartAt(BAR_HOME.one),load:-1,ahead:0,turn:0,half:.34},{...this.cartAt(BAR_HOME.two),load:-1,ahead:0,turn:0,half:.34}];
 /** The coffee van, by its middle. */readonly van={x:VAN.from as number,rolling:false};
 readonly pallets:PalletAt[]=SLOTS.map((_,i)=>({...slot(i),y:FLOOR_Y,yaw:Q*3,pitch:0,where:'lorry'}));
 readonly colin:Mate={id:'colin',...CAB,y:0,yaw:0,grip:0,button:false,cab:true,held:0};
 readonly rosa:Mate={id:'rosa',x:0,y:0,z:0,yaw:0,grip:1,button:false,cab:false,held:0};
 readonly terry:Mate={id:'terry',...BANKSMAN_SPOT.one,y:0,yaw:Math.PI,grip:0,button:false,cab:false,held:0};
 /** Two of the crew on their own business, who have to get over the track. */
 readonly walkers:readonly [Mate,Mate]=STROLLS.map(w=>({id:w.id,...(w.from<0?w.north[1]:w.south[1]),y:0,yaw:w.from<0?0:Math.PI,grip:0,button:false,cab:false,held:0} as Mate)) as [Mate,Mate];
 /** What each of them is up to at the crossing. */readonly crossing:['away'|'waiting'|'over','away'|'waiting'|'over']=['away','away'];private horned=0;/** the pallet the machine is on, or going for */due=0;private clock=0;
 readonly events:CrewEvent[]=[];
 machine:Machine|null=null;sign:Sign|null=null;/** which of the banksman's own sides the machine has to go to */to=1;
 /** Moving just now, for the sounds. */lifting=false;rolling=[false,false,false];
 private want={lorry:false,unload:-1,close:false,leave:false};private stores:{k:number;at:StillagePose}|null=null;
 private side=[1,1,1];private beside=[1,0,0];private runs:Run[];
 constructor(){this.stand(1,this.rosa);this.runs=[this.unload(),this.restock(),this.guide(),this.pullOn(),...STROLLS.map((_,i)=>this.stroll(i))];for(const r of this.runs)r.next();}
 // ---- what the job asks of them ---------------------------------------------------
 call(){this.want.lorry=true;}
 bring(k:number){this.want.unload=k;}
 closeUp(){this.want.close=true;}
 leave(){this.want.leave=true;}
 put(k:number,at:StillagePose){this.stores={k,at};this.due=Math.min(SLOTS.length-1,k+1);}
 get mates(){return [this.colin,this.rosa,this.terry] as const;}
 /** Everybody on site on their own two feet. */
 get people():readonly Mate[]{return [...this.mates,...this.walkers];}
 /** Which pallet truck Rosa has, or had last. */rosaAt=1;
 /** The horn: anybody about to cross holds back until the machine is by. */
 horn(){this.horned=this.clock+GUESS.horn;}
 /** Ground there is, wherever somebody or a wheel stands. */
 floor(x:number,z:number):number{
  if(!this.lorry.here)return 0;const y=this.lorry.lift,low=y<.3,out=Math.abs(x)-PLATE.hx;
  if(z<PLATE.inner)return out>.05?0:lerp(FLOOR_Y,DECK_Y,clamp((z-PLATE.inner+.1)/.1,0,1));
  if(z>PLATE.edge+PLATE.lip||out>.18)return 0;if(out>0)return low?y*(1-out/.18):0;
  return z<=PLATE.edge?y:low?y*(1-(z-PLATE.edge)/PLATE.lip):y;
 }
 private cartAt(p:Spot):Pick<Cart,'x'|'y'|'z'|'yaw'|'pitch'|'up'>{const o=ahead(p,-CART.wheel);return {x:o.x,y:0,z:o.z,yaw:p.h,pitch:0,up:0};}
 private point(c:Cart,p:Spot){const o=ahead(p,-CART.wheel);c.x=o.x;c.z=o.z;c.yaw=p.h;}
 private wheel(c:Cart):Spot{return ahead({x:c.x,z:c.z,h:c.yaw},CART.wheel);}
 private local(c:Cart,x:number,z:number):P{const s=Math.sin(c.yaw),k=Math.cos(c.yaw);return {x:c.x+x*k+z*s,z:c.z-x*s+z*k};}
 /** Stands them to the handle: `beside` 0 is behind it, 1 is next to it. */
 private place(i:number,u=this.beside[i]):{x:number;z:number;yaw:number}{const c=this.carts[i],s=this.side[i],end=Math.atan2(BESIDE.x,-(BESIDE.z-CART.handle.z)),a=u*end,r=lerp(BEHIND,Math.hypot(BESIDE.x,BESIDE.z-CART.handle.z),u);return {...this.local(c,s*Math.sin(a)*r,CART.handle.z-Math.cos(a)*r),yaw:c.yaw-s*BESIDE.face*u};}
 private stand(i:number,m:Mate){Object.assign(m,this.place(i));}
 private settle(){
  for(const c of this.carts){const w=this.local(c,0,CART.wheel),s=this.local(c,0,CART.steer),ride=c===this.carts[0]&&!this.lorry.here,a=ride?DECK_Y:this.floor(w.x,w.z),b=ride?DECK_Y:this.floor(s.x,s.z);c.pitch=Math.atan2(b-a,CART.wheel-CART.steer);c.y=b+Math.sin(-c.pitch)*-CART.steer;
   if(c.load>=0){const g=this.pallets[c.load],o=this.local(c,0,c.ahead);Object.assign(g,{x:o.x,z:o.z,yaw:c.yaw+c.turn,/* never through what it stands on, with the truck's own wheels down the flap */y:Math.max(ride?0:this.floor(o.x,o.z),c.y-Math.sin(c.pitch)*c.ahead+CART.raise*c.up),pitch:0,where:'cart'});}}
  for(const m of this.people)if(!m.cab)m.y=this.floor(m.x,m.z);
 }
 // ---- keeping out of the machine's way ----------------------------------------------
 private near(shapes:readonly Shape[],room=.22):boolean{const m=this.machine;if(!m)return false;const f=footprint(axle(m.pose),m.pose.heading,m.carrying?END_ON:null,PICKED,room);f.push(...forksOf(m,room*.3));
  // One the player has put down somewhere is in the way as well, wherever that is.
  if(m.cargo&&!m.carrying)f.push({x:m.cargo.x,z:m.cargo.z,hx:END_ON.hx+room*.3,hz:END_ON.hz+room*.3,yaw:m.cargo.yaw});return shapes.some(s=>f.some(r=>overlaps(r,s)));}
 private shapesOf(i:number):Shape[]{return [...cartShapes(this.carts[i],i),...this.carts[i].load>=0?[palletShape(this.pallets[this.carts[i].load],this.carts[i].load)]:[]];}
 private body(m:Mate):Shape{return {id:m.id,x:m.x,z:m.z,hx:PERSON,hz:PERSON,yaw:0,y0:m.y,y1:m.y+1.75};}
 /** Does it, unless that would put them in the machine's way: then they stop where they are. */
 private careful(m:Mate,i:number,move:()=>void):boolean{
  const c=i<0?null:this.carts[i],was={...m},cart=c&&{...c};const all=()=>[this.body(m),...i<0?[]:this.shapesOf(i)],room=this.near(all())?.03:.22;move();this.settle();
  // Too near already: anything that does not touch is a way out.
  if(this.near(all(),room)){Object.assign(m,was);if(c&&cart)Object.assign(c,cart);this.settle();return false;}return true;
 }
 // ---- the things they do -------------------------------------------------------------
 private *until(m:Mate|null,ok:()=>boolean,/** it is the machine they wait for */machine=false):Run{while(!ok()){const dt=yield;if(m&&machine)m.held+=dt;}if(m)m.held=0;}
 private *over(seconds:number,draw:(u:number)=>void):Run{let t=0;while(t<seconds){t=Math.min(seconds,t+(yield));draw(t/seconds);}}
 private *both(...all:Run[]):Run{let left=all.filter(r=>!r.next().done);while(left.length){const dt=yield;left=left.filter(r=>!r.next(dt).done);}}
 private *walk(m:Mate,route:readonly P[],yaw:number|null,/** seconds in somebody's way before they think again */patience=Infinity):Run{
  const w=planWalk([{x:m.x,z:m.z},...route],m.yaw,yaw);let t=0;while(t<w.seconds){const dt=yield,f=w.at(t+dt);if(this.careful(m,-1,()=>Object.assign(m,{x:f.x,z:f.z,yaw:f.yaw}))){t+=dt;m.held=0;}else if((m.held+=dt)>patience){m.held=0;break;}}m.yaw=wrapAngle(m.yaw);
 }
 private *hold(m:Mate,on:boolean):Run{const a=m.grip;yield* this.over(.45,u=>{m.grip=lerp(a,on?1:0,ease(u));});}
 /** Wheels it along a way. Backwards, it is pulled. */
 private *roll(i:number,m:Mate,way:Way,back=false,wait?:(next:Spot)=>boolean):Run{
  let s=back?way.long:0,v=0;const from=s,end=back?0:way.long,c=this.carts[i];
  while(Math.abs(end-s)>1e-4){const dt=yield,left=Math.abs(end-s),next=Math.min(v+PUSH.accel*dt,c.load<0?PUSH.top:PUSH.laden,Math.max(.12,Math.sqrt(2*PUSH.accel*.8*left))),go=Math.min(left,next*dt),h=way.spot(s).h,round=Math.abs(wrapAngle(way.spot(s+Math.sign(end-s)*go).h-h))*1.9,/* on the outside of a bend they have further to walk than the wheels */to=s+Math.sign(end-s)*go*Math.min(1,STEPS.pace*1.08*dt/(go+round)),p=way.spot(to);
   if(!wait?.(p)&&this.careful(m,i,()=>{this.point(c,p);this.stand(i,m);})){s=to;v=next;m.held=0;this.rolling[i]=true;}else{v=0;m.held+=dt;this.rolling[i]=false;/* the machine is stood in the way, and may be waiting for them just the same: back the way they came, and give it room */
    if(m.held>GUESS.patience&&!wait&&Math.abs(s-from)>.3){const spot=Math.abs(s-from)>2.4?s-Math.sign(end-from)*2.4:from;for(let w=0;w<9&&Math.abs(spot-s)>1e-4;){const dt=yield,to=s+Math.sign(spot-s)*Math.min(Math.abs(spot-s),PUSH.top*.6*dt);if(this.careful(m,i,()=>{this.point(c,way.spot(to));this.stand(i,m);})){s=to;this.rolling[i]=true;}else this.rolling[i]=false;w+=dt;}this.rolling[i]=false;yield* this.over(3,()=>{});m.held=0;}}}
  this.rolling[i]=false;
 }
 /** Walks the handle round. The load wheels stay where they are. */
 private *swing(i:number,m:Mate,h:number,/** where to stand by the end of it */beside=this.beside[i]):Run{
  const c=this.carts[i],o=this.wheel(c),from=c.yaw,d=wrapAngle(h-from),was=this.beside[i],seconds=Math.abs(d)*1.84/STEPS.pace*1.75;let t=0;
  while(t<seconds){const dt=yield,yaw=from+d*ease((t+dt)/seconds);if(this.careful(m,i,()=>{this.point(c,{...o,h:yaw});this.beside[i]=lerp(was,beside,ease((t+dt)/seconds));this.stand(i,m);})){t+=dt;m.held=0;this.rolling[i]=true;}else if((m.held+=dt)>GUESS.patience&&t>0){/* round again the way it came, for the machine to get by */
    for(let w=0;w<9&&t>0;){const dt=yield,u=ease(Math.max(0,t-dt)/seconds);if(this.careful(m,i,()=>{this.point(c,{...o,h:from+d*u});this.beside[i]=lerp(was,beside,u);this.stand(i,m);}))t=Math.max(0,t-dt);w+=dt;}yield* this.over(3,()=>{});m.held=0;}}
  this.rolling[i]=false;
 }
 private *jack(i:number,up:0|1,k=-1,ahead=0,turn=0):Run{const c=this.carts[i];if(up){Object.assign(c,{load:k,ahead,turn});}const a=c.up;yield* this.over(GUESS.jack,u=>{c.up=lerp(a,up,ease(u));});if(!up){this.settle();c.load=-1;}}
 private *raise(to:number):Run{const a=this.lorry.lift,d=Math.abs(to-a)/(DECK_Y-LOW_LIFT)*GUESS.ride;if(d<.01)return;let t=0;while(t<d){const dt=yield;this.lifting=!this.near([plate(this.lorry.lift)],.12);if(!this.lifting){this.colin.held+=dt;continue;}this.colin.held=0;t=Math.min(d,t+dt);this.lorry.lift=lerp(a,to,t/d);}this.lifting=false;}
 private say(what:CrewEvent['do'],k=-1){this.events.push({do:what,k});}
 // ---- Colin: the lorry and everything in it ------------------------------------------
 private *unload():Run{
  const c=this.colin,l=this.lorry;yield* this.until(null,()=>this.want.lorry);
  yield* this.over(6,u=>{l.offset=12*(1-u)*(1-u);});l.here=true;this.say('parked');yield* this.over(.5,()=>{});
  c.cab=false;yield* this.both(this.walk(c,[CORNER,CONTROLS],Q),this.fold(0,7.7));
  c.button=true;yield* this.both(this.over(GUESS.doors,u=>{l.doors=u;}),this.raise(LOW_LIFT));c.button=false;this.say('open');
  yield* this.until(c,()=>this.want.unload===0);
  yield* this.walk(c,[{x:-.5,z:.1}],Math.PI);c.button=true;yield* this.raise(DECK_Y);c.button=false;
  const b=this.place(0);yield* this.walk(c,[{x:b.x,z:b.z}],b.yaw);yield* this.hold(c,true);
  for(let k=0;k<SLOTS.length;k++){
   if(k){yield* this.busy(c,0,LOOKS.colin,()=>this.want.unload===k);}
   const s=slot(k),home=under(s.z),way=lane(s.x,RIDE,home+1.3,home);
   if(k){
    yield* this.board(s.x>0?1:-1);yield* this.roll(0,c,way);
   }else yield* this.roll(0,c,new Way([this.wheel(this.carts[0]),{x:s.x,z:home,h:Math.PI}]));
   yield* this.jack(0,1,k,ENDWISE,Q);yield* this.roll(0,c,way,true);yield* this.raise(LOW_LIFT);
   yield* this.roll(0,c,new Way([{x:0,z:SET,h:Math.PI},{x:0,z:RIDE,h:Math.PI}]),true);yield* this.jack(0,0);this.pallets[k].where='lift';
   yield* this.roll(0,c,new Way([{x:0,z:OUT,h:Math.PI},{x:0,z:SET,h:Math.PI}]),true);yield* this.swing(0,c,-Q,0);
   yield* this.roll(0,c,new Way([{x:ASIDE,z:OUT,h:-Q},{x:0,z:OUT,h:-Q}]),true);this.say('staged',k);
  }
  yield* this.busy(c,0,LOOKS.colin,()=>this.want.close);yield* this.board(1);yield* this.roll(0,c,new Way([{x:0,z:RIDE,h:Math.PI},{x:0,z:-3.4,h:Math.PI}]));
  yield* this.hold(c,false);yield* this.walk(c,[{x:-.5,z:-.1}],-Q);c.button=true;yield* this.raise(LOW_LIFT);c.button=false;yield* this.walk(c,[{x:-1.5,z:-.05},CONTROLS],Q);
  c.button=true;yield* this.both(this.raise(DECK_Y),this.after(1.1,this.over(GUESS.doors,u=>{l.doors=1-u;})));yield* this.fold(1,0);c.button=false;this.say('shut');
  yield* this.walk(c,[CORNER,CAB],Math.PI);c.cab=true;this.say('aboard');yield* this.until(null,()=>this.want.leave);
  l.here=false;yield* this.over(6,u=>{l.offset=16*u*u;});this.say('left');
 }
 private *after(seconds:number,then:Run):Run{yield* this.over(seconds,()=>{});yield* then;}
 private *fold(to:0|1,wait:number):Run{const l=this.lorry,a=l.hinge;yield* this.over(wait,()=>{});yield* this.over(GUESS.hinge,u=>{l.hinge=lerp(a,to,u);this.lifting=true;});}
 /** From beside the lift, on to it with the pallet truck, and up. */
 private *board(side:1|-1):Run{
  const c=this.colin;yield* this.roll(0,c,new Way([{x:ASIDE,z:OUT,h:-Q},{x:0,z:OUT,h:-Q}]));this.side[0]=side;yield* this.swing(0,c,Math.PI,1);
  yield* this.roll(0,c,new Way([{x:0,z:OUT,h:Math.PI},{x:0,z:RIDE,h:Math.PI}]));yield* this.raise(DECK_Y);
 }
 // ---- Nobody stands about ---------------------------------------------------------------
 /** To wherever that is, round whatever stands in between just now. */
 private *goTo(m:Mate,to:P,yaw:number|null,patience=2):Run{
  for(let n=0;n<8&&Math.hypot(m.x-to.x,m.z-to.z)>.06;n++){
   const all:Shape[]=[...this.solids(-1).filter(s=>s.id!==m.id&&(s.y0??0)<1.5) as Shape[],...FIXED];
   if(this.machine)all.push(...footprint(axle(this.machine.pose),this.machine.pose.heading,this.machine.carrying?END_ON:null,PICKED,.1).map((f,i)=>({...f,id:'machine '+i,y0:0,y1:2})),...forksOf(this.machine,.1).map(f=>({...f,id:'forks',y0:0,y1:1})));
   const way=pedestrianRoute(m,to,all.map(s=>({id:s.id,x:s.x,z:s.z,halfX:s.hx+.05,halfZ:s.hz+.05,yaw:s.yaw})));if(way&&way.length>1)yield* this.walk(m,way.slice(1),yaw,patience);else yield* this.over(.6,()=>{});
  }
 }
 /** Looks things over nearby, a few seconds at each, until there is something to
  * do; then back to the pallet truck they left, with both hands on it. */
 private *busy(m:Mate,cart:number,looks:readonly Look[],done:()=>boolean):Run{
  if(done())return;yield* this.hold(m,false);
  for(let n=0;!done();n=(n+1)%looks.length){const l=looks[n];yield* this.goTo(m,l,l.yaw);let t=0;while(!done()&&t<2.4){t+=yield;}}
  const b=this.place(cart);yield* this.goTo(m,b,b.yaw);yield* this.hold(m,true);
 }
 // ---- Rosa: from the bay to each bar's own stock ----------------------------------------
 private *restock():Run{
  const r=this.rosa;let at=1;
  for(let n=0;n<SLOTS.length;n++){
   const d=dropFor(n),cart=d.id==='one'?1:2,home=BAR_HOME[d.id];
   // The other bar next: over there while the machine is away at the lorry.
   if(cart!==at){yield* this.hold(r,false);yield* this.until(r,()=>this.away);const b=this.place(cart);yield* this.goTo(r,b,b.yaw);this.rosaAt=cart;yield* this.hold(r,true);at=cart;}
   yield* this.busy(r,cart,LOOKS.rosa[d.id],()=>!!this.stores||this.down(d));
   yield* this.until(null,()=>!!this.stores);const {k,at:put}=this.stores!;this.stores=null;
   const p=this.pallets[k],a=[0,1,2,3].map(q=>put.yaw+q*Q).reduce((x,y)=>Math.abs(wrapAngle(y-home.h))<Math.abs(wrapAngle(x-home.h))?y:x),h=home.h+wrapAngle(a-home.h),end=Math.abs(Math.sin(p.yaw-h))>.7,off=end?ENDWISE:SIDEWAYS,on:Spot={x:put.x+Math.sin(h)*(CART.wheel-off),z:put.z+Math.cos(h)*(CART.wheel-off),h};
   yield* this.roll(cart,r,new Way([...bend(home,ahead(on,-1.12)),on]));yield* this.jack(cart,1,k,off,wrapAngle(p.yaw-h));
   const [sx,sz]=RESTOCK_STORAGE[k],there:Spot={x:sx+Math.sin(home.h)*(CART.wheel-off),z:sz,h:home.h};yield* this.roll(cart,r,new Way(bend(on,there)));yield* this.jack(cart,0);p.where='store';this.say('stored',k);
   // Back across the bay only when there is nothing coming into it.
   let over=false;yield* this.roll(cart,r,new Way([home,there]),true,()=>{if(over)return false;over=!this.bayBusy(d);return !over;});this.say('home',k);
  }
  // The machine has finished by now. Round it, and round the stock, to the front of the bar.
  yield* this.hold(r,false);yield* this.goTo(r,BAR_WAIT,Math.PI,6);this.say('bar');
 }
 /** Out by the lorry, with the whole site to walk about in. */
 private get away(){const m=this.machine;return !m||m.pose.x>-7||Math.sin(m.pose.heading)*m.pose.speed>.3&&m.pose.x>-15;}
 /** Set down in this bay, and the forks still to come out. */
 private down(d:Drop){const m=this.machine;return !!m?.cargo&&!m.carrying&&dropFor(this.due)===d&&Math.hypot(m.cargo.x-d.x,m.cargo.z-d.z)<1;}
 private bayBusy(d:Drop){
  const m=this.machine;if(!m)return false;const lane={x:d.x+.6,z:d.z,hx:4.4,hz:.75,yaw:0},p=m.pose,a=axle(p);
  return [0,.5,1].some(u=>{const far=p.speed*2.4*u;return footprint({x:a.x+Math.sin(p.heading)*far,z:a.z+Math.cos(p.heading)*far},p.heading,m.carrying?END_ON:BARE_FORKS,m.carrying?PICKED:2.09-F25.frontAxle,0).some(f=>overlaps(f,lane));});
 }
 // ---- Terry: the banksman ----------------------------------------------------------------
 private *guide():Run{
  const t=this.terry;let look=0,seen=0;
  for(;;){const dt=yield,m=this.machine;t.held=0;if(!m)continue;const d=dropFor(this.due),post=BANKSMAN_SPOT[d.id],cargo=m.carrying?END_ON:null;
   if(comingAt(m.pose,cargo,PICKED,t,1.4,.45)){const q=stepClear(t,m.pose,cargo,PICKED,[...this.solids(-1).filter(s=>s.id!=='terry'),...FIXED]);if(q){this.sign='stop';yield* this.walk(t,[q],Math.atan2(m.pose.x-q.x,m.pose.z-q.z),.8);continue;}}
   // A pallet on its way over: at the bay, watching it all the way in. Otherwise about the site.
   const needed=m.carrying&&m.pose.x<-4,off=Math.hypot(t.x-post.x,t.z-post.z);
   if(needed&&off>.3||!needed&&off>9){this.sign=null;if(!comingAt(m.pose,cargo,PICKED,post,2.5,.6)&&(needed||this.away))yield* this.goTo(t,post,null,1.5);seen=0;continue;}
   this.sign=needed?this.signal(d):null;
   if(!needed&&(seen+=dt)>2.6){seen=0;const l=LOOKS.terry[d.id][look++%2];if(!comingAt(m.pose,cargo,PICKED,l,3,.6))yield* this.goTo(t,l,l.yaw,1.5);continue;}
   if(needed){const face=wrapAngle(Math.atan2(m.pose.x-t.x,m.pose.z-t.z)-t.yaw);t.yaw=wrapAngle(t.yaw+clamp(face*3,-1.6,1.6)*dt);}}
 }
 private signal(d:Drop):Sign|null{
  const m=this.machine!,g=m.cargo;if(!m.carrying||!g||Math.hypot(g.x-d.x,g.z-d.z)>9)return null;
  const a=approach(m.pose,g,d,d.h);if(!a.near)return null;const s=nextSign(a,this.sign);
  // The arm goes out to the side the machine has to go to, whichever way Terry faces.
  if(s==='left'||s==='right'){const h=m.pose.heading,side=s==='left'?1:-1;this.to=Math.sign(side*(Math.cos(h)*Math.cos(this.terry.yaw)+Math.sin(h)*Math.sin(this.terry.yaw)))||1;}
  return s;
 }
 // ---- the crossing, and who uses it --------------------------------------------------------
 /** Metres from the machine and its load to the strip people walk on; under nothing when it is on it. */
 private get gapToCrossing(){
  const m=this.machine;if(!m||Math.abs(m.pose.z-TRACK.z)>4.4)return Infinity;let near=Infinity;
  for(const f of [...footprint(axle(m.pose),m.pose.heading,m.carrying?END_ON:null,PICKED,0),...forksOf(m,0)]){const half=Math.abs(Math.sin(f.yaw))*f.hz+Math.abs(Math.cos(f.yaw))*f.hx;near=Math.min(near,Math.abs(f.x-CROSSING.x)-half);}
  return near-CROSSING.half;
 }
 /** May somebody step out? Not in front of a machine that is nearly there, nor just after its horn. */
 private stepOut():boolean{
  const m=this.machine,gap=this.gapToCrossing;if(!m||gap===Infinity)return true;if(gap<.35)return false;
  const v=Math.sin(m.pose.heading)*m.pose.speed,to=Math.sign(CROSSING.x-m.pose.x)*v;
  if(to<.05)return to<-.05||this.clock>this.horned;return this.clock>this.horned&&gap/to>2.6;
 }
 private *stroll(i:number):Run{
  const w=STROLLS[i],m=this.walkers[i],x=CROSSING.x+w.lane;let side:-1|1=w.from;yield* this.over(i*1.5+.5,()=>{});
  for(;;){
   yield* this.goTo(m,{x,z:TRACK.z+side*(CROSSING.edge+.25)},side<0?0:Math.PI);
   this.crossing[i]='waiting';while(!this.stepOut()){const dt=yield;m.held+=dt;}m.held=0;
   this.crossing[i]='over';yield* this.walk(m,[{x,z:TRACK.z-side*(CROSSING.edge+.25)}],null);this.crossing[i]='away';side=side<0?1:-1;
   for(const p of side<0?w.north:w.south){yield* this.goTo(m,p,null);yield* this.over(2.2,()=>{});}
  }
 }
 // ---- the coffee van ------------------------------------------------------------------------
 private *pullOn():Run{
  const v=this.van;yield* this.until(null,()=>this.due>=2&&!!this.machine&&this.machine.pose.x>-12);let speed=0;
  while(VAN.to-v.x>1e-3){const dt=yield,left=VAN.to-v.x,next=Math.min(speed+.8*dt,1.8,Math.max(.1,Math.sqrt(2*.7*left))),x=v.x+Math.min(left,next*dt),there=vanShape(x+.9);
   if(this.near([there],.5)||this.people.some(m=>overlaps({...this.body(m),hx:.5,hz:.5},there))){speed=0;v.rolling=false;continue;}speed=next;v.x=x;v.rolling=true;}
  v.rolling=false;
 }
 // ---- what there is to run into ----------------------------------------------------------
 /** Everybody and everything of theirs, for the machine. `mine` is the pallet it is after or has on. */
 solids(mine:number):Solid[]{
  const out:Solid[]=[];for(const m of this.people)if(!m.cab)out.push(this.body(m));out.push(vanShape(this.van.x));
  for(const [i,c] of this.carts.entries())for(const s of cartShapes(c,i))out.push(s);
  this.pallets.forEach((p,k)=>{if(k!==mine&&p.where!=='lorry')out.push(palletShape(p,k));});return out;
 }
 step(dt:number){
  this.clock+=dt;this.lifting=false;for(const r of this.runs)r.next(dt);this.settle();
 }
}
export {HOME,PICKED};
const BARE_FORKS={...END_ON,hx:.42,hz:.6};
export const vanShape=(x:number):Shape=>({id:'coffee van',x,z:VAN.z,hx:VAN.hx,hz:VAN.hz,yaw:0,y0:0,y1:3.2});
const forksOf=(m:Machine,room:number)=>{const f=m.pose.heading,z=2.09;return [{x:m.pose.x+Math.sin(f)*z,z:m.pose.z+Math.cos(f)*z,hx:.42+room,hz:.57+room,yaw:f}];};
const plate=(y:number):Shape=>({id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge+PLATE.lip)/2,hx:PLATE.hx,hz:(PLATE.edge+PLATE.lip-PLATE.inner)/2,yaw:0,y0:0,y1:y});
/** The frame, and the forks in front of it. */
export function cartShapes(c:Cart,i:number):Shape[]{const at=(z0:number,z1:number,y1:number,id:string):Shape=>{const m=(z0+z1)/2;return {id:id+(i?' of bar '+i:' of the lorry'),of:'cart'+i,x:c.x+Math.sin(c.yaw)*m,z:c.z+Math.cos(c.yaw)*m,hx:c.half,hz:(z1-z0)/2,yaw:c.yaw,y0:c.y,y1:c.y+y1};};return [at(CART.back,CART.front,.42,'pallet truck'),at(CART.front,CART.tip,.17,'pallet truck forks')];}
export const palletShape=(p:PalletAt,k:number):Shape=>({id:'pallet '+(k+1),of:'pallet'+k,x:p.x,z:p.z,hx:L,hz:W,yaw:p.yaw,y0:p.y,y1:p.y+POP_CARGO.loaded});
/** What stands still: the bar, the cold store, and the lorry's own walls, floor and front. */
export const FIXED:readonly Shape[]=[{id:'bar trailer',...RESTOCK_BAR,y0:0,y1:3.2},{id:'second bar',...SECOND_BAR,yaw:0,y0:0,y1:3},{id:'cold store',...RESTOCK_COLD,yaw:0,y0:0,y1:2.7},...[...FENCES,...LEAVES,...RAILS,...CLUTTER,...EDGES].map(b=>({id:b.id,x:b.x,z:b.z,hx:b.hx,hz:b.hz,yaw:0,y0:0,y1:b.y1}))];
export const LORRY_WALLS:readonly Shape[]=[{id:'lorry wall',x:-1.2,z:-5.7,hx:.09,hz:4.15,yaw:0,y0:0,y1:3.7},{id:'lorry wall',x:1.2,z:-5.7,hx:.09,hz:4.15,yaw:0,y0:0,y1:3.7},{id:'lorry front',x:0,z:-10.9,hx:1.3,hz:1.1,yaw:0,y0:0,y1:3.7}];
