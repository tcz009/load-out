import type {CDPSession,Page} from '@playwright/test';
import {OnTheWay,look} from './quick-eyes';
import {LampHand,aimAt} from '../../src/plant/lamp-focus';
import {Crosser} from '../../src/scissor/scissor-plan';
import {BoomAssist} from '../../src/boom/boom-assist';
import {BoomMotion,basketOf} from '../../src/boom/boom-motion';
import {BAY,SHIFTS,guideSolid,lampById,solidsOf,type ShiftPlan} from '../../src/boom/boom-plan';
import type {Solid} from '../../src/plant/forklift-motion';
import type {Spot} from '../../src/plant/platform-lift';
export type Beat='drive'|'parked'|'raise'|'up'|'seated'|'act'|'mark'|'done'|'lower'|'home'|'finale';
/** Two thumbs on a phone, or a mouse and the keyboard where a browser cannot be sent real touches. */
export class Thumbs{
 private cdp:Promise<CDPSession>|null=null;private down=new Map<number,{x:number;y:number}>();private keys=new Set<string>();private box=new Map<string,{x:number;y:number;width:number;height:number}>();private mouse='';readonly moves=new OnTheWay();/** the browser is slow, so a tap on a key is too coarse to place a basket with */slow=false;/** driving: a place the thumb has already left is never sent late, as a real one only ever is where it is */fresh=false;/** the last move was not sent: the machine still has the one before */kept=false;
 constructor(private page:Page,private touch:boolean){}
 private async at(sel:string){let b=this.box.get(sel);if(!b){b=(await this.page.locator('.roof-lamps '+sel).boundingBox())??undefined;if(!b)throw Error('Not on screen: '+sel);this.box.set(sel,b);}return b;}
 /** After the layout changes, look again. */
 forget(){this.box.clear();}
 private async finger(id:number,to:{x:number;y:number}|null){
  const cdp=await(this.cdp??=this.page.context().newCDPSession(this.page)),was=this.down.has(id);if(!to&&!was)return;if(to)this.down.set(id,to);else this.down.delete(id);
  if(this.fresh&&this.slow&&to&&was&&id<3&&this.moves.busy)return this.kept=true;this.kept=false;
  const points=[...this.down].map(([i,p])=>({id:i,x:p.x,y:p.y,radiusX:12,radiusY:12})),type=to&&!was?'touchStart' as const:this.down.size?'touchMove' as const:'touchEnd' as const;
  const go=()=>cdp.send('Input.dispatchTouchEvent',{/* a lifted finger is simply missing from the next move; only the last one ends the touch */type,touchPoints:points});await this.moves.send(go);
 }
 private async key(k:string,on:boolean){if(on===this.keys.has(k))return;if(on){this.keys.add(k);await this.page.keyboard.down(k);}else{this.keys.delete(k);await this.page.keyboard.up(k);}}
 /** A key can only be on or off, so a gentle push is a quick tap. */
 private pulse=(v:number)=>Math.abs(v)>.55||Math.abs(v)>.03&&Date.now()%240<240*Math.min(1,Math.abs(v)*1.5);
 async stick(steer:number,throttle:number){
  const n=Math.hypot(steer,throttle),b=await this.at('.pt-stick'),c={x:b.x+b.width/2,y:b.y+b.height/2};if(n<.02){if(this.touch)await this.finger(1,null);else if(this.mouse==='stick')await this.drop();return;}
  const m=Math.min(1,n)**(1/1.22)*.915+.085,to={x:c.x+steer/n*m*46,y:c.y-throttle/n*m*46};if(this.touch){const first=this.down.has(1)?null:this.finger(1,c);await Promise.all([first,this.finger(1,to)]);}else await this.take('stick',c,to);
 }
 private async drop(){if(this.mouse){this.mouse='';await this.moves.rest();await this.page.mouse.up();}}
 /** The one mouse holds the stick or the lever, never both. */
 private async take(what:string,from:{x:number;y:number},to:{x:number;y:number}){if(this.mouse!==what){await this.drop();await this.page.mouse.move(from.x,from.y);await this.page.mouse.down();this.mouse=what;}await this.moves.send(()=>this.page.mouse.move(to.x,to.y));}
 async lift(v:number){
  if(!this.touch&&this.slow){await this.key('r',false);await this.key('f',false);if(Math.abs(v)<.02){if(this.mouse==='lift')await this.drop();return;}const b=await this.at('.pt-lift'),x=b.x+b.width/2,y=b.y+b.height/2;return this.take('lift',{x,y},{x,y:y-Math.sign(v)*(.12+.88*Math.min(1,Math.abs(v))**(1/1.3))*b.height*.25});}
  if(!this.touch){await this.key('r',v>0&&this.pulse(v));await this.key('f',v<0&&this.pulse(v));return;}if(Math.abs(v)<.02)return this.finger(2,null);
  const b=await this.at('.pt-lift'),y=b.y+b.height/2-Math.sign(v)*(.12+.88*Math.min(1,Math.abs(v))**(1/1.3))*b.height*.25;await this.finger(2,{x:b.x+b.width/2,y});
 }
 async reach(v:number){
  if(!this.touch){await this.key('g',v>0&&this.pulse(v));await this.key('t',v<0&&this.pulse(v));return;}if(Math.abs(v)<.2)return this.finger(3,null);if(this.down.has(3))return;const b=await this.at('[data-pt-hold='+(v>0?'tilt-forward':'tilt-back')+']');await this.finger(3,{x:b.x+b.width/2,y:b.y+b.height/2});
 }
 async hold(on:boolean){if(!this.touch)return this.key(' ',on);if(!on)return this.finger(4,null);if(this.down.has(4))return;const b=await this.at('.sl-clamp');await this.finger(4,{x:b.x+b.width/2,y:b.y+b.height/2});}
 /** One finger across the picture. */
 async drag(dx:number,dy:number,cx:number,cy:number){const n=6,p=(i:number)=>({x:cx-dx/2+dx*i/n,y:cy-dy/2+dy*i/n});if(this.touch){for(let i=0;i<=n;i++)await this.finger(5,p(i));await this.finger(5,null);return;}const a=p(0);await this.page.mouse.move(a.x,a.y);await this.page.mouse.down();for(let i=1;i<=n;i++){const q=p(i);await this.moves.send(()=>this.page.mouse.move(q.x,q.y));}await this.moves.rest();await this.page.mouse.up();}
 async letGo(){for(const id of [...this.down.keys()])await this.finger(id,null);await this.moves.rest();await this.drop();for(const k of [...this.keys])await this.key(k,false);}
}
/** The smallest push the stick and the lever here answer to: under .02 is hands off. */
const LEAST=.03;
/** The cherry picker ticket: one lamp, its own box to go home to, and cones. */
export type OneLamp={shift:ShiftPlan;home:Spot;cones:readonly Solid[]};
/** Plays the shift that is open, start to finish, the way a person does. It
 * reads only what the scene publishes about itself and never presses "Crew does it". */
export async function playShift(page:Page,o:{touch?:boolean;on?:(beat:Beat,lamp:number,act:string)=>Promise<void>;limit?:number;ticket?:OneLamp}={}){
 const job=page.locator('.roof-lamps'),read=()=>look(page,'.roof-lamps'),end=Date.now()+(o.limit??420000),hands=new Thumbs(page,!!o.touch);
 const m=new BoomMotion(BAY);let brain=new BoomAssist(2.5),task='',lag=0,last=Date.now(),still='',since=last,up='',old:{slew:number;floor:number;r:number}|null=null;/** what the thumbs asked for, so that a slow browser can be driven by where the machine will be when the next move lands */const asked:{at:number;steer:number;throttle:number;lift:number}[]=[],ahead=new BoomMotion(BAY);let pace=1,clock=-1;let cross:Crosser|null=null,crossFor='';const said=new Set<string>(),tell=async(b:Beat,l:number,a='')=>{if(o.on&&!said.has(b+l+a)){said.add(b+l+a);if(hands.slow&&b!=='act')await hands.letGo();await o.on(b,l,a);last=Date.now();}};
 try{while(Date.now()<end){
  const s=await read(),now=Date.now(),gone=Math.max(.001,(now-last)/1000),dt=Math.min(2,gone);/* true time, or a slow browser waits ten times too long before it thinks again */last=now;lag+=(Math.min(2,gone)-lag)*.2;hands.slow=lag>.2;hands.fresh=!!o.ticket&&s.up!=='true';if(s.phase===(o.ticket?'done':'result')){await hands.letGo();await tell('finale',0);return;}
  const shift=o.ticket?.shift??SHIFTS[Number(s.shift)-1],id=Number(s.lamp),lamp=id?lampById(id):null,park=lamp?shift.parks[shift.from[Number(s.done??0)]]:null;if(s.phase+id!==task){task=s.phase+id;brain=new BoomAssist(2.5);}
  if(up!==s.up+s.focus){up=s.up+s.focus;hands.forget();}
  const [x,z,heading,speed,steer,slew,raise,reach]=s.boom.split(',').map(Number);Object.assign(m.pose,{x,z,heading,speed,steer,slew,raise,reach,turn:0});const b=basketOf(m.pose),[bx,floor,bz,bh]=s.basket.split(',').map(Number);m.pose.turn=Math.atan2(Math.sin(bh-heading-slew),Math.cos(bh-heading-slew));Object.assign(m.pose,old?{round:(slew-old.slew)/gone,rise:(floor-old.floor)/gone,out:(b.r-old.r)/gone}:{});old={slew,floor,r:b.r};void bx;void bz;
  if(still!==s.boom+s.aim+s.held){still=s.boom+s.aim+s.held;since=now;}else if(now-since>40000)throw new Error('Jammed: '+JSON.stringify(s));
  if(shift.walk&&crossFor!==String(s.shift)){crossFor=String(s.shift);cross=new Crosser(shift.walk);}if(cross&&s.crew){const [cx,cz,go,faces]=s.crew.split(',').map(Number),p=cross.path,u=((cx-p.from.x)*(p.to.x-p.from.x)+(cz-p.from.z)*(p.to.z-p.from.z))/cross.length;if(faces)cross.dir=faces<0?-1:1;else if(Math.abs(u-cross.u)>.005)cross.dir=u>cross.u?1:-1;cross.u=u;const ended=u<.02||u>cross.length-.02;cross.wait=!go&&ended?1:0;cross.blocked=!go&&!ended;}
  if(s.focus==='true'&&lamp){
   await hands.stick(0,0);await hands.lift(0);await hands.reach(0);
   // Hands off, and let the basket come to rest before touching the lamp.
   let at=s.basket,rest=false;for(let i=0;i<40&&!rest;i++){await page.waitForTimeout(80+lag*1000);const q=await read();if(q.focus!=='true')break;rest=q.basket===at;at=q.basket;}if(!rest){last=Date.now();old=null;continue;}
   const act=s.act;await tell('seated',id);
   if(act==='clamp'){
    const box=(await job.locator('canvas').boundingBox())!,a=aimAt(lamp),cx=box.x+box.width*.5,cy=box.y+box.height*.4;
    for(let i=0;i<16;i++){const q=await read();if(q.focus!=='true'||q.act!=='clamp')break;const [pan,tilt]=q.aim.split(',').map(Number);if(Number(q.miss)<shift.spot*.6)break;await hands.drag(Math.max(-130,Math.min(130,(a.pan-pan)/.0019)),Math.max(-110,Math.min(110,(a.tilt-tilt)/.0019)),cx,cy);await page.waitForTimeout(450+lag*1000);}
    await tell('mark',id);await hands.hold(true);
    let seen=Date.now();for(let i=0;i<120;i++){const q=await read(),/* a nudge lasts until the next look, so a slow look needs a gentler one */look=Math.max(.05,(Date.now()-seen)/1000*1.6);seen=Date.now();if(q.focus!=='true'||q.act!=='clamp'||Number(q.lamp)!==id)break;const [pan,tilt]=q.aim.split(',').map(Number),px=(a.pan-pan)/.2/look*.4,py=(a.tilt-tilt)/.13/look*.4;if(Number(q.held)>.45)await tell('act',id,act);
     // The left thumb keeps nudging while the right one holds.
     if(Number(q.miss)>shift.spot*.35)await hands.stick(Math.max(-1,Math.min(1,px)),-Math.max(-1,Math.min(1,py)));else await hands.stick(0,0);await page.waitForTimeout(40);}
    await hands.stick(0,0);
   }else{await hands.hold(true);for(let i=0;i<200;i++){const q=await read();if(q.act!==act||q.focus!=='true'||Number(q.lamp)!==id)break;if(Number(q.held)>.45)await tell('act',id,act);await page.waitForTimeout(40);}}
   await hands.hold(false);last=Date.now();old=null;continue;
  }
  const post=(park??shift.parks[shift.from[shift.from.length-1]]).guide,todo={park,lamp,hand:lamp?new LampHand(lamp,aimAt(lamp)):null,act:null,shift,solids:[...solidsOf(shift),guideSolid(post),...o.ticket?.cones??[]],crosser:cross,...o.ticket?{home:o.ticket.home}:{}};let out=brain.next(dt,m,todo);
  // Steering by a picture a second old swings from lock to lock: so think on to where it is by the time this move lands.
  if(o.ticket){const t=Number(s.clock);if(clock>=0&&gone>.05)pace+=(Math.min(1.2,(t-clock)/gone)-pace)*.2;clock=t;
   if(hands.slow&&s.up!=='true'){const late=Math.min(2.5,hands.moves.trip);Object.assign(ahead.pose,m.pose);for(let q=0;q<late;q+=.04){const at=now/1000+q-late,h=[...asked].reverse().find(a=>a.at<=at);ahead.step(.04*pace,{throttle:h?.throttle??0,steer:h?.steer??0,lift:h?.lift??0,sway:0,push:0,reach:0},[]);}Object.assign(m.pose,ahead.pose);}}
  // The way is worked out in one go, however seldom a slow browser lets us look.
  while(out.thinking)out=brain.next(0,m,todo);
  // Tired of shuffling is not the same as no way: only a fresh look from here that finds none is a fault.
  if(out.lost){brain=new BoomAssist(2.5);out=brain.next(0,m,todo);while(out.thinking)out=brain.next(0,m,todo);}if(out.lost)throw new Error('No way: '+JSON.stringify(s));
  const i=out.input,high=s.up==='true',ease=high?Math.max(.12,Math.min(1,.15/lag)):Math.max(.35,Math.min(1,.4/lag));let a=high?i.sway*ease:i.steer,f=(high?i.push:i.throttle)*ease,l=i.lift*(lamp?ease:1);
  // But never so gently that the stick does not feel it, or the last few centimetres are never made.
  if(high){const n=Math.hypot(i.sway,i.push),e=Math.hypot(a,f);if(n>.02&&e<LEAST){a*=LEAST/e;f*=LEAST/e;}if(Math.abs(i.lift)>.02&&Math.abs(l)<LEAST)l=Math.sign(i.lift)*LEAST;}
  // What is seen late is done gently; and one mouse does the bigger of the two moves first.
  if(high&&!o.touch&&hands.slow&&Math.abs(l)>.02&&Math.hypot(a,f)>.02){if(Math.abs(l)>=Math.hypot(a,f))a=f=0;else l=0;}// Each touch waits for a picture, so all fingers of one look go off together.
  if(o.touch)await Promise.all([hands.lift(l),hands.reach(i.reach),hands.stick(a,f)]);else{await hands.lift(l);await hands.reach(i.reach);await hands.stick(a,f);}
  // Only what was really sent counts: the machine never heard of a move that was skipped.
  if(!hands.kept){asked.push({at:now/1000,steer:high?0:a,throttle:high?0:f,lift:l});if(asked.length>60)asked.shift();}hands.kept=false;
  if(Math.abs(speed)>.8)await tell(lamp?'drive':'home',id);if(lamp&&i.lift>.12)await tell(floor>3.4?'up':high?'raise':'parked',id);if(i.lift<-.12&&high&&!lamp)await tell('lower',id);await page.waitForTimeout(22);
 }}finally{await hands.letGo().catch(()=>{});}
 throw new Error('Out of time: '+JSON.stringify(await read()));
}
