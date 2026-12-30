import {STORES} from './restock-data';
import {planWalk,STEPS,type StepPoint} from '../render/crew-steps';
import {BANKSMAN,approach,comingAt,footprint,nextSign,stepClear,type Sign} from '../plant/banksman';
import {POP_CARGO,axle,overlaps,wrapAngle,type ForkPose,type Solid,type StillagePose} from '../plant/forklift-motion';
import {pedestrianRoute} from '../render/pedestrian-nav';
import {DECK_Y,END_ON,FLOOR_Y,GOODS_IN_Z,LOW_LIFT,PICK_Z,PLATE,RESTOCK_BAR,RESTOCK_COLD,RESTOCK_STORAGE,SLOTS,TRUCK_Z} from './restock-plan';
/** Everybody in the Fizzy Pop Run who is on their own two feet, the two pallet
 * trucks, the lorry's doors and its tail lift. Plain game maths, no drawing:
 * nobody and nothing is ever moved except by walking it, wheeling it or lifting
 * it, so a test can follow every step. Game only, not guidance for real work. */
/** What is ours until Tommy says so. GUESS, every one of them. */
export const GUESS={
 /** Colin rides the tail lift with the pallet. */ride:3.3,
 /** A pallet truck of the lorry's own and one of the bar's. */trucks:2,
 hinge:1.5,doors:2.2,jack:.7,
} as const;
/** Off the pallet truck's model. Forks point its own +z; it turns about its load wheels. */
export const CART={wheel:.8,steer:-.42,tip:.96,front:-.05,back:-.44,half:.306,handle:{x:.13,y:1,z:-.57},raise:.045,/** how far apart its own forks are drawn, to go in the end of a pallet */narrow:.9} as const;
/** Where somebody stands to it: behind the handle, or beside it where the plate is too short. */
const BEHIND=.47,BESIDE={x:.54,z:-.55,face:1.15} as const;
export const PERSON=.27;
type P=StepPoint;
export type Cart={x:number;y:number;z:number;yaw:number;pitch:number;/** forks: 0 down, 1 up */up:number;load:number;ahead:number;turn:number;half:number};
export type Mate={id:'colin'|'rosa'|'terry';x:number;y:number;z:number;yaw:number;/** 0 to 1: both hands on the pallet truck's handle */grip:number;/** working the lift or the doors from the ground */button:boolean;/** in the cab, where nobody can see in */cab:boolean;/** waiting for the machine to get out of the way, in seconds */held:number};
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
export const BAR_HOME:Spot={x:3.1,z:GOODS_IN_Z,h:-Q};
/** The banksman stands past the end of the bay, to one side, where a driver looking back sees them all the way in. */
export const BANKSMAN_SPOT={x:2.4,z:12.8} as const;
/** Where Rosa sees the lorry off from, along from the counter. */
export const BAR_WAIT={x:-5.2,z:6.3} as const;
/** Metres a second with an empty pallet truck and with a loaded one: a walk, and a walk with a load. */
const PUSH={top:STEPS.pace,laden:STEPS.laden,accel:1.5} as const;
export type CrewEvent={do:'parked'|'open'|'staged'|'shut'|'aboard'|'left'|'stored'|'home'|'bar';k:number};
export class RestockCrew{
 readonly lorry={offset:12,hinge:1,doors:0,lift:DECK_Y,here:false};
 readonly carts:[Cart,Cart]=[{...this.cartAt({x:slot(0).x,z:-3.42,h:Math.PI}),load:-1,ahead:0,turn:0,half:CART.half},{...this.cartAt(BAR_HOME),load:-1,ahead:0,turn:0,half:.34}];
 readonly pallets:PalletAt[]=SLOTS.map((_,i)=>({...slot(i),y:FLOOR_Y,yaw:Q*3,pitch:0,where:'lorry'}));
 readonly colin:Mate={id:'colin',...CAB,y:0,yaw:0,grip:0,button:false,cab:true,held:0};
 readonly rosa:Mate={id:'rosa',x:0,y:0,z:0,yaw:0,grip:1,button:false,cab:false,held:0};
 readonly terry:Mate={id:'terry',...BANKSMAN_SPOT,y:0,yaw:Math.PI,grip:0,button:false,cab:false,held:0};
 readonly events:CrewEvent[]=[];
 machine:Machine|null=null;sign:Sign|null=null;/** which of the banksman's own sides the machine has to go to */to=1;
 /** Moving just now, for the sounds. */lifting=false;rolling=[false,false];
 private want={lorry:false,unload:-1,close:false,leave:false};private stores:{k:number;at:StillagePose}|null=null;
 private side=[1,1];private beside=[1,0];private runs:Run[];
 constructor(){this.stand(1,this.rosa);this.runs=[this.unload(),this.restock(),this.guide()];for(const r of this.runs)r.next();}
 // ---- what the job asks of them ---------------------------------------------------
 call(){this.want.lorry=true;}
 bring(k:number){this.want.unload=k;}
 closeUp(){this.want.close=true;}
 leave(){this.want.leave=true;}
 put(k:number,at:StillagePose){this.stores={k,at};}
 get mates(){return [this.colin,this.rosa,this.terry] as const;}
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
  for(const m of this.mates)if(!m.cab)m.y=this.floor(m.x,m.z);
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
  let s=back?way.long:0,v=0;const end=back?0:way.long,c=this.carts[i];
  while(Math.abs(end-s)>1e-4){const dt=yield,left=Math.abs(end-s),next=Math.min(v+PUSH.accel*dt,c.load<0?PUSH.top:PUSH.laden,Math.max(.12,Math.sqrt(2*PUSH.accel*.8*left))),go=Math.min(left,next*dt),h=way.spot(s).h,round=Math.abs(wrapAngle(way.spot(s+Math.sign(end-s)*go).h-h))*1.9,/* on the outside of a bend they have further to walk than the wheels */to=s+Math.sign(end-s)*go*Math.min(1,STEPS.pace*1.08*dt/(go+round)),p=way.spot(to);
   if(!wait?.(p)&&this.careful(m,i,()=>{this.point(c,p);this.stand(i,m);})){s=to;v=next;m.held=0;this.rolling[i]=true;}else{v=0;m.held+=dt;this.rolling[i]=false;}}
  this.rolling[i]=false;
 }
 /** Walks the handle round. The load wheels stay where they are. */
 private *swing(i:number,m:Mate,h:number,/** where to stand by the end of it */beside=this.beside[i]):Run{
  const c=this.carts[i],o=this.wheel(c),from=c.yaw,d=wrapAngle(h-from),was=this.beside[i],seconds=Math.abs(d)*1.84/STEPS.pace*1.75;let t=0;
  while(t<seconds){const dt=yield,yaw=from+d*ease((t+dt)/seconds);if(this.careful(m,i,()=>{this.point(c,{...o,h:yaw});this.beside[i]=lerp(was,beside,ease((t+dt)/seconds));this.stand(i,m);})){t+=dt;m.held=0;this.rolling[i]=true;}else m.held+=dt;}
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
   const s=slot(k),home=under(s.z),way=lane(s.x,RIDE,home+1.3,home);
   if(k){
    yield* this.until(c,()=>this.want.unload===k);yield* this.board(s.x>0?1:-1);yield* this.roll(0,c,way);
   }else yield* this.roll(0,c,new Way([this.wheel(this.carts[0]),{x:s.x,z:home,h:Math.PI}]));
   yield* this.jack(0,1,k,ENDWISE,Q);yield* this.roll(0,c,way,true);yield* this.raise(LOW_LIFT);
   yield* this.roll(0,c,new Way([{x:0,z:SET,h:Math.PI},{x:0,z:RIDE,h:Math.PI}]),true);yield* this.jack(0,0);this.pallets[k].where='lift';
   yield* this.roll(0,c,new Way([{x:0,z:OUT,h:Math.PI},{x:0,z:SET,h:Math.PI}]),true);yield* this.swing(0,c,-Q,0);
   yield* this.roll(0,c,new Way([{x:ASIDE,z:OUT,h:-Q},{x:0,z:OUT,h:-Q}]),true);this.say('staged',k);
  }
  yield* this.until(c,()=>this.want.close);yield* this.board(1);yield* this.roll(0,c,new Way([{x:0,z:RIDE,h:Math.PI},{x:0,z:-3.4,h:Math.PI}]));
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
 // ---- Rosa: from the bay to the bar's own stock ----------------------------------------
 private *restock():Run{
  const r=this.rosa;
  for(let n=0;n<SLOTS.length;n++){
   yield* this.until(null,()=>!!this.stores);const {k,at}=this.stores!;this.stores=null;
   const p=this.pallets[k],a=[0,1,2,3].map(q=>at.yaw+q*Q).reduce((x,y)=>Math.abs(wrapAngle(y+Q))<Math.abs(wrapAngle(x+Q))?y:x),h=-Q+wrapAngle(a+Q),end=Math.abs(Math.sin(p.yaw-h))>.7,off=end?ENDWISE:SIDEWAYS,home:Spot={x:at.x+Math.sin(h)*(CART.wheel-off),z:at.z+Math.cos(h)*(CART.wheel-off),h};
   yield* this.roll(1,r,new Way([...bend(BAR_HOME,ahead(home,-1.12)),home]));yield* this.jack(1,1,k,off,wrapAngle(p.yaw-h));
   const [sx,sz]=RESTOCK_STORAGE[k],there:Spot={x:sx-(CART.wheel-off),z:sz,h:-Q};yield* this.roll(1,r,new Way(bend(home,there)));yield* this.jack(1,0);p.where='store';this.say('stored',k);
   // Back across the machine's lane only when there is nothing in it.
   let over=false;yield* this.roll(1,r,new Way([BAR_HOME,there]),true,q=>{if(over||q.x<-3.2)return false;over=!this.laneBusy();return !over;});this.say('home',k);
  }
  // The machine has finished by now. Round it, and round the stock, to the front of the bar.
  yield* this.hold(r,false);const all=[...this.solids(-1).filter(s=>s.id!=='rosa'),...FIXED],m=this.machine;if(m)all.push(...footprint(axle(m.pose),m.pose.heading,null,PICKED,.1).map((f,i)=>({...f,id:'machine '+i})),...forksOf(m,.1).map(f=>({...f,id:'forks'})));
  const way=pedestrianRoute(r,BAR_WAIT,all.map(s=>({id:s.id,x:s.x,z:s.z,halfX:s.hx+.05,halfZ:s.hz+.05,yaw:s.yaw})));if(way)yield* this.walk(r,way.slice(1),Math.atan2(0-BAR_WAIT.x,-6-BAR_WAIT.z));this.say('bar');
 }
 private laneBusy(){const m=this.machine;if(!m)return false;const p=m.pose,c=Math.cos(p.heading),front=m.carrying?HOME+L:2.66,a=p.z+c*front,b=p.z-c*1.15,go=c*p.speed*2.4,z0=Math.min(a,b)+Math.min(0,go),z1=Math.max(a,b)+Math.max(0,go);return Math.abs(p.x)<4.5&&z0<GOODS_IN_Z+.7&&z1>GOODS_IN_Z-.7;}
 // ---- Terry: the banksman ----------------------------------------------------------------
 private *guide():Run{
  const t=this.terry;
  for(;;){const dt=yield,m=this.machine;t.held=0;if(!m)continue;const solids=this.solids(-1).filter(s=>s.id!=='terry');
   if(comingAt(m.pose,m.carrying?END_ON:null,PICKED,t,1.4,.45)){const q=stepClear(t,m.pose,m.carrying?END_ON:null,PICKED,solids);if(q){this.sign='stop';yield* this.walk(t,[q],Math.atan2(m.pose.x-q.x,m.pose.z-q.z),.8);continue;}}
   else if(Math.hypot(t.x-BANKSMAN_SPOT.x,t.z-BANKSMAN_SPOT.z)>.3&&!comingAt(m.pose,m.carrying?END_ON:null,PICKED,BANKSMAN_SPOT,2.5,.6)){yield* this.walk(t,[BANKSMAN_SPOT],Math.PI,1.5);continue;}
   this.sign=this.signal();const face=wrapAngle(Math.atan2(m.pose.x-t.x,m.pose.z-t.z)-t.yaw);t.yaw=wrapAngle(t.yaw+clamp(face*3,-1.6,1.6)*dt);}
 }
 private signal():Sign|null{
  const m=this.machine!,g=m.cargo,p=m.pose;if(!m.carrying||!g)return null;
  // Backed in, which is how it goes: metres still to come, and how far off the middle it is.
  if(Math.cos(p.heading)<-.6){const left=GOODS_IN_Z-g.z;if(left>BANKSMAN.from||left<-3||Math.abs(g.x)>5)return null;const off=Math.abs(g.x)>.4?Math.sign(g.x):0;this.to=Math.sign(-off*Math.cos(this.terry.yaw))||1;const on=Math.abs(left)<.4&&Math.abs(g.x)<.5;
   if(on&&(left<.25||Math.abs(p.speed)<.03))return 'stop';return nextSign({left,ask:off&&left>.6?-off:0,speed:p.speed,on,lost:left<-.4},this.sign);}
  const a=approach(p,g,{x:0,z:GOODS_IN_Z},0);if(!a.near)return null;const s=nextSign(a,this.sign);this.to=s==='right'?-1:1;return s;
 }
 // ---- what there is to run into ----------------------------------------------------------
 /** Everybody and everything of theirs, for the machine. `mine` is the pallet it is after or has on. */
 solids(mine:number):Solid[]{
  const out:Solid[]=[];for(const m of this.mates)if(!m.cab)out.push(this.body(m));
  for(const [i,c] of this.carts.entries())for(const s of cartShapes(c,i))out.push(s);
  this.pallets.forEach((p,k)=>{if(k!==mine&&p.where!=='lorry')out.push(palletShape(p,k));});return out;
 }
 step(dt:number){
  this.lifting=false;for(const r of this.runs)r.next(dt);this.settle();
 }
}
/** From the machine's own middle, and from its front axle, to the middle of a pallet that is home on the forks. */
export const HOME=2.66+L-1.08,PICKED=HOME-.78;
const forksOf=(m:Machine,room:number)=>{const f=m.pose.heading,z=2.09;return [{x:m.pose.x+Math.sin(f)*z,z:m.pose.z+Math.cos(f)*z,hx:.42+room,hz:.57+room,yaw:f}];};
const plate=(y:number):Shape=>({id:'tail lift',x:0,z:(PLATE.inner+PLATE.edge+PLATE.lip)/2,hx:PLATE.hx,hz:(PLATE.edge+PLATE.lip-PLATE.inner)/2,yaw:0,y0:0,y1:y});
/** The frame, and the forks in front of it. */
export function cartShapes(c:Cart,i:number):Shape[]{const at=(z0:number,z1:number,y1:number,id:string):Shape=>{const m=(z0+z1)/2;return {id:id+(i?' of the bar':' of the lorry'),of:'cart'+i,x:c.x+Math.sin(c.yaw)*m,z:c.z+Math.cos(c.yaw)*m,hx:c.half,hz:(z1-z0)/2,yaw:c.yaw,y0:c.y,y1:c.y+y1};};return [at(CART.back,CART.front,.42,'pallet truck'),at(CART.front,CART.tip,.17,'pallet truck forks')];}
export const palletShape=(p:PalletAt,k:number):Shape=>({id:'pallet '+(k+1),of:'pallet'+k,x:p.x,z:p.z,hx:L,hz:W,yaw:p.yaw,y0:p.y,y1:p.y+POP_CARGO.loaded});
/** What stands still: the bar, the cold store, and the lorry's own walls, floor and front. */
export const FIXED:readonly Shape[]=[{id:'bar trailer',...RESTOCK_BAR,y0:0,y1:3.2},{id:'cold store',...RESTOCK_COLD,yaw:0,y0:0,y1:2.7}];
export const LORRY_WALLS:readonly Shape[]=[{id:'lorry wall',x:-1.2,z:-5.7,hx:.09,hz:4.15,yaw:0,y0:0,y1:3.7},{id:'lorry wall',x:1.2,z:-5.7,hx:.09,hz:4.15,yaw:0,y0:0,y1:3.7},{id:'lorry front',x:0,z:-10.9,hx:1.3,hz:1.1,yaw:0,y0:0,y1:3.7}];
