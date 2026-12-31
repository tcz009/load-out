import type {CDPSession,Page} from '@playwright/test';
import {TrussAssist} from '../../src/hoists/truss-assist';
import {STILL,TrussJob} from '../../src/hoists/truss-job';
import {HOOK,SHIFTS,WORK,beginShift,freshSave,stepsOf,type ShiftPlan,type Step} from '../../src/hoists/truss-plan';
export type Beat=Step['do']|'up'|'over'|'under'|'shackle'|'screw'|'hang'|'down'|'home'|'aim'|'finale';
type Seen={at:string;clock:number;n:number;felt:number;data:Record<string,string>};
type InPage={__thSeen:(s:Seen)=>void;__thWatch?:boolean};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),nums=(t:string)=>t?t.split(',').map(Number):[];
/** Eyes and one finger, as in the Pit Team player: the page tells what each new
 * picture shows as it is drawn, and all timing is in the game's own seconds. A
 * computer that draws three pictures a second is only slower to watch. */
class Player{
 /** Game seconds between two looks, and from giving an input to it being felt. */
 span=.03;delay=.02;private last:Seen|null=null;private wake:(()=>void)|null=null;private clock=-1;private heard=0;private asked=-1;private at={x:0,y:0};/** what the finger is on */on:string|null=null;
 private constructor(readonly page:Page,private cdp:CDPSession|null){}
 static async sit(page:Page){
  const p=new Player(page,page.context().browser()?.browserType().name()==='chromium'?await page.context().newCDPSession(page):null);await page.exposeFunction('__thSeen',(s:Seen)=>{p.last=s;p.wake?.();});
  await page.evaluate(()=>{const w=window as unknown as InPage;let at='',n=0,felt=0;const root=()=>document.querySelector<HTMLElement>('.truss-hoists');for(const k of ['pointermove','pointerdown','pointerup'])window.addEventListener(k,()=>{n++;felt=Number(root()?.dataset.clock??0);},{capture:true,passive:true});
   const see=()=>{const d=root()?.dataset;if(d?.clock!==undefined&&d.clock!==at){at=d.clock;w.__thSeen({at,clock:Number(at),n,felt,data:{...d} as Record<string,string>});}requestAnimationFrame(see);};requestAnimationFrame(see);});
  return p;
 }
 async look():Promise<Seen>{
  if(!this.last)await new Promise<void>((ok,no)=>{const t=setTimeout(()=>no(new Error('No new picture for 40 seconds')),40000);this.wake=()=>{clearTimeout(t);ok();};});const s=this.last!;this.last=null;this.wake=null;
  if(this.clock>=0){const gap=clamp(s.clock-this.clock,0,1);this.span+=(gap-this.span)*.3;if(this.asked>=0&&s.n>this.heard){this.delay+=(clamp(s.felt-this.asked,0,1)-this.delay)*.3;this.asked=-1;}}this.clock=s.clock;this.heard=s.n;return s;
 }
 /** Watch the game go on for so many of its own seconds. */
 async wait(seconds:number){const until=this.clock+seconds;while((await this.look()).clock<until);}
 private point(type:'mouseMoved'|'mousePressed'|'mouseReleased',x:number,y:number,down:boolean):Promise<unknown>{if(this.asked<0)this.asked=this.clock;this.at={x,y};
  if(this.cdp)return this.cdp.send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'&&!down?'none':'left',buttons:down?1:0,clickCount:type==='mouseMoved'?0:1});
  return type==='mouseMoved'?this.page.mouse.move(x,y):type==='mousePressed'?this.page.mouse.down():this.page.mouse.up();}
 async down(on:string,x:number,y:number){await this.lift();await this.point('mouseMoved',x,y,false);await this.point('mousePressed',x,y,true);this.on=on;}
 async move(x:number,y:number){if(Math.abs(x-this.at.x)+Math.abs(y-this.at.y)>.4)await this.point('mouseMoved',x,y,true);}
 async lift(){if(!this.on)return;this.on=null;await this.point('mouseReleased',this.at.x,this.at.y,false);}
 async box(sel:string){const b=(await this.page.locator('.truss-hoists '+sel).first().boundingBox())!;return {...b,cx:b.x+b.width/2,cy:b.y+b.height/2};}
 /** Holds the lift lever up or down. False if it has gone since the last look: the lift got there first. */
 private lever:{cx:number;cy:number;height:number}|null=null;
 async pull(way:number){if(this.on!=='.pt-lift'){const b=await this.page.locator('.truss-hoists .pt-levers .pt-lift').first().boundingBox({timeout:5000}).catch(()=>null);if(!b)return false;this.lever={cx:b.x+b.width/2,cy:b.y+b.height/2,height:b.height};await this.down('.pt-lift',this.lever.cx,this.lever.cy);}const l=this.lever!;await this.move(l.cx,l.cy-way*l.height*.27);return true;}
 async tap(sel:string){const b=await this.box(sel);await this.down(sel,b.cx,b.cy);await this.lift();}
 async leave(){await this.lift().catch(()=>{});await this.cdp?.detach().catch(()=>{});}
}
/** Pushes the trolley by the same rules as "Crew does it", but thinks ahead: it
 * works out where the trolley will be when the stick is felt, and holds what
 * suits the whole stretch until the next look. */
export class Pusher{
 private job:TrussJob;private brain=new TrussAssist();private held={...STILL};/** seconds it has been pushing without letting go */private pushed=0;private was:{clock:number;heading:number}|null=null;
 constructor(plan:ShiftPlan,step:number){this.job=new TrussJob({...beginShift({...freshSave(),stars:[3,3,3]},plan.id),phase:'work',step},plan);}
 next(s:Seen,span:number,delay:number){
  const [x,z,heading,speed]=nums(s.data.push),push=this.job.push!,past=this.was?clamp(s.clock-this.was.clock,.001,1):.02,turned=this.was?Math.atan2(Math.sin(heading-this.was.heading),Math.cos(heading-this.was.heading)):0;this.was={clock:s.clock,heading};
  push.pose={...push.pose,x,z,heading,speed,turn:clamp(turned/past,-1,1)};
  const crew=s.data.crew?s.data.crew.split('|').map(nums):[];this.job.walkers.filter(w=>w.during==='lay').forEach((w,i)=>{const c=crew[i],was=(w.who as {z:number}).z;if(c){const v=Math.sign(c[1]-was);(w as {who:unknown}).who={x:c[0],z:c[1],walking:!!c[2],wait:c[2]?0:1,ahead:(d:number)=>({x:c[0],z:c[1]+(c[2]?(v||1)*d:0)}),solid:()=>({id:'person',x:c[0],z:c[1],hx:.28,hz:.28})};}});
  // A push takes a moment to be felt, longest of all when the finger has only just gone down. Not moving yet is not being stuck.
  this.pushed=this.held.throttle?this.pushed+past:0;const mind=this.brain as unknown as {way:object|null;stuck:number};if(this.pushed<1.5+span+delay)mind.stuck=0;
  // The crew stop dead to work out another way in. So does this: it lets go, and thinks it through in one look once the
  // trolley is still. The look ahead below shares that plan, and must never push on a plan that has not been taken up yet.
  this.brain.next(past,this.job);for(let n=0;n<700&&mind.way&&Math.abs(speed)<=.01;n++)this.brain.next(0,this.job);if(mind.way)return this.held={...STILL};
  const ghost=Object.assign(Object.create(TrussAssist.prototype) as TrussAssist,this.brain),g=ghost as unknown as {moves:object[]};g.moves=g.moves.map(m=>({...m}));
  const real=push.pose,tick=1/40;push.pose={...real};for(let t=0;t<delay;t+=tick)push.step(tick,this.held,[]);let n=0,steer=0,throttle=0;for(let t=0;t<Math.max(span,tick);t+=tick){const i=ghost.next(tick,this.job);push.step(tick,i,[]);n++;steer+=i.steer;throttle+=i.throttle;}push.pose=real;
  // Seldom looking up, nobody runs with it: so many metres a look at most.
  const most=g.moves.length?1:Math.max(.3,.4/(span+delay)/1.35);return this.held={...STILL,steer:steer/n,throttle:clamp(throttle/n,-most,most)};
 }
}
/** Drives the lift by the same rules as "Crew does it", a little ahead of the
 * picture like the trolley's driver. */
class Driver{
 private job:TrussJob;private brain=new TrussAssist();private was=-1;held={...STILL};
 constructor(plan:ShiftPlan,step:number){this.job=new TrussJob({...beginShift({...freshSave(),stars:[3,3,3]},plan.id),phase:'work',step},plan);}
 next(s:Seen,span:number,delay:number){
  const [x,z,heading,floor,speed,steer]=nums(s.data.pose),[mx,mz]=nums(s.data.mate),past=this.was<0?.02:clamp(s.clock-this.was,.001,2),l=this.job.lift;this.was=s.clock;Object.assign(this.job.mate,{x:mx,z:mz});Object.assign(l.pose,{x,z,heading,floor,speed,steer,rise:0});
  // Where it will be when the stick is felt.
  const tick=1/40;for(let t=0;t<delay;t+=tick)l.step(tick,{throttle:this.held.throttle,steer:this.held.steer,lift:0},[]);
  let i=this.brain.next(past,this.job);for(let n=0;n<400&&!i.throttle&&!i.steer&&!i.all&&this.job.rigPart!=='up'&&!this.brain.lost;n++)i=this.brain.next(0,this.job);if(this.brain.lost){this.brain=new TrussAssist();}
  const most=clamp(.4/(span+delay),.3,1);return this.held={...i,throttle:clamp(i.throttle,-most,most)};
 }
}
/** One finger on the hoist levers, in the page itself. Over a slow line each look
 * and each move is a second old, and the truss is past the line before the finger
 * lets go; a person sees it and lets go in the same moment. It works from what
 * the scene publishes, one drawn picture at a time, and it can only touch what is
 * on top at that spot: a covered lever fails. Runs for a few seconds, or until
 * the step is done, and always lets go at the end. */
function workLevers(root:HTMLElement|SVGElement,o:{/** how many steps were done when it was sent */done:string;to:number;/** let go on the way at this height, to be looked at */pause:number;call:boolean;seconds:number}):Promise<void>{
 return new Promise((ok,no)=>{
  const id=11,d=root.dataset,until=performance.now()+o.seconds*1000,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));let on='',clock=Number(d.clock),span=.03,x=0,y=0;
  const send=(type:string,to:EventTarget)=>to.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,button:type==='pointermove'?-1:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));
  const lift=()=>{if(on){send('pointerup',root.querySelector(on)??window);on='';}};
  const top=(el:Element)=>{const b=el.getBoundingClientRect();x=b.x+b.width/2;y=b.y+b.height/2;const t=document.elementFromPoint(x,y);if(!t||!el.contains(t))throw new Error('Covered: '+(el.getAttribute('aria-label')??el.className)+' is under '+(t?.className??'nothing'));return {t,b};};
  const pull=(sel:string,v:number)=>{const el=root.querySelector(sel)!;if(on!==sel){lift();const {t}=top(el);on=sel;/* the knob lies over the buttons and lets a touch through to them */send('pointerdown',t);}const b=el.getBoundingClientRect();y=b.y+b.height/2-Math.sign(v)*Math.min(1.2,Math.abs(v)**(1/1.3)*.88+.12)*b.height*.25;send('pointermove',root.querySelector(on)!);};
  const see=()=>{try{
   if(d.done!==o.done||d.phase!=='work'||performance.now()>until){lift();return ok();}
   const now=Number(d.clock);if(now!==clock){span+=(clamp(now-clock,0,1)-span)*.3;clock=now;
    if(d.under==='true'||d.coming==='true'){lift();const horn=root.querySelector<HTMLElement>('[data-pt=horn]');if(o.call&&d.under!=='true'&&horn?.offsetParent)top(horn).t.dispatchEvent(new MouseEvent('click',{detail:1,clientX:x,clientY:y,bubbles:true,cancelable:true}));}
    else{
     // The big lever for the climb, stopping when a hoist is a hand's width out, well inside what the job marks down; then each by itself, the furthest out first.
     const h=d.hoists!.split(',').map(Number),mean=h.reduce((a,b)=>a+b,0)/h.length;if(mean>o.pause){lift();return ok();}const left=o.to-mean,pace=(m:number)=>clamp(m/(span*2.5+.3)/.36,-1,1),near=Math.abs(left)<.16,want=h.map(v=>(near?o.to:mean)-v),i=want.reduce((b,v,k)=>Math.abs(v)>Math.abs(want[b])?k:b,0),own=/data-hoist="(\d)"/.exec(on),pick=own&&Math.abs(want[Number(own[1])])>.014?Number(own[1]):Math.abs(want[i])>(near?.026:.13)?i:-1;
     if(pick>=0){const v=clamp(pace(want[pick]),-.8,.8);pull('.th-lever [data-hoist="'+pick+'"]',Math.abs(v)<.08?Math.sign(want[pick])*.08:v);}else if(!near)pull('.pt-levers .pt-lift',pace(left));else lift();
    }}
   requestAnimationFrame(see);
  }catch(e){lift();no(e);}};see();
 });
}
/** Plays the shift that is open, start to finish, the way a person does: the
 * stick for the trolley, a drag across the picture for pins, hoists, lights and
 * cable, the round buttons for hammer, clip and hold, and one finger on one hoist
 * lever at a time. It reads only what the scene publishes about itself and never
 * presses "Crew does it". */
export async function playShift(page:Page,on:(beat:Beat,n:number)=>Promise<void>=async()=>{},limit=420000,/** a bar the player drew, when it is not one of the three shifts */own?:ShiftPlan){
 const p=await Player.sit(page),job=page.locator('.truss-hoists'),end=Date.now()+limit,canvas=await p.box('canvas'),seen=new Set<string>();let pusher:Pusher|null=null,driver:Driver|null=null,key='',still='',since=0,s=await p.look(),home={cx:0,cy:0};since=s.clock;
 // Seconds on the job's own clock by what was being done, for the log.
 const spent:Record<string,number>={};let was=s.clock,doing='';
 const tell=async(b:Beat,n:number)=>{const k=b+n;if(!seen.has(k)){seen.add(k);await p.lift();await on(b,n);s=await p.look();}};
 const drag=async(dx:number,dy:number)=>{dx=clamp(dx,-canvas.width*.4,canvas.width*.4);dy=clamp(dy,-canvas.height*.16,canvas.height*.16);const x=canvas.cx-dx/2,y=canvas.y+canvas.height*.42-dy/2;await p.down('canvas',x,y);for(let i=1;i<=4;i++){await p.move(x+dx*i/4,y+dy*i/4);await p.look();}await p.lift();await p.wait(.5);};
 try{for(;Date.now()<end;s=await p.look()){
  const d=s.data;if(doing&&s.clock>was)spent[doing]=(spent[doing]??0)+s.clock-was;was=s.clock;doing=d.do==='rig'?'rig: '+(d.part||'drive'):d.do==='lamp'?d.aim?'lamp: point':'lamp: hang':d.do??'';
  if(d.phase==='result'){console.log('SPLIT '+JSON.stringify(Object.fromEntries(Object.entries(spent).map(([k,v])=>[k,Math.round(v)]))));await p.lift();await tell('finale',0);return;}
  const id=d.shift,plan=own??SHIFTS[Number(id)-1],done=Number(d.done),step=stepsOf(plan)[done];if(key!==id+'.'+done){key=id+'.'+done;await p.lift();pusher=null;driver=null;}
  const mark=[done,d.pose,d.work,d.mate,d.push,d.pin,d.hand,d.hoists,d.crew,d.aim].join();if(still!==mark){still=mark;since=s.clock;}else if(s.clock-since>25)throw new Error('Jammed: '+JSON.stringify(d));
  if(!step||d.do!==step.do)continue;const n=stepsOf(plan).slice(0,done).filter(q=>q.do===step.do).length+1,reach=Number(d.reach);
  if(step.do==='rig'||step.do==='park'){
   if(!d.pose)continue;const [,,,floor,speed]=nums(d.pose);
   if(d.part==='hands'){
    if(!d.work||d.work.startsWith('done'))continue;const [what,...w]=d.work.split(',').map((v,i)=>i?Number(v):v) as [string,number,number,number,number,number,number],[,,,wx,wy,miss]=w,b=({over:'over',under:'under',shackle:'shackle',pin:'screw',hook:'hang'} as Record<string,Beat>)[what];await tell(b,n);
    const free=what==='shackle'||what==='hook',l=free?1:clamp(miss,.05,.24);await drag(wx*l/reach,-wy*l/reach);continue;
   }
   if(d.part==='up'||d.part==='down'){
    if(floor>4)await tell(d.part,n);await p.pull(d.part==='up'?1:-1);continue;
   }
   if(Math.abs(speed)>.4)await tell(step.do,n);driver??=new Driver(plan,done);const o=driver.next(s,p.span,p.delay);
   if(o.all){await p.pull(Math.sign(o.all));continue;}
   const k=Math.hypot(o.steer,o.throttle);if(k<.02){await p.lift();continue;}if(p.on!=='.pt-stick'){home=await p.box('.pt-stick');await p.down('.pt-stick',home.cx,home.cy);}const m=(Math.min(1,k)**(1/1.22)*.915+.085)*46/k;await p.move(home.cx+o.steer*m,home.cy-o.throttle*m);
  }else if(step.do==='lay'){
   if(d.setting==='true'||!d.push){await p.lift();continue;}if(Math.abs(nums(d.push)[3])>.5)await tell('lay',n);
   pusher??=new Pusher(plan,done);const o=pusher.next(s,p.span,p.delay),k=Math.hypot(o.steer,o.throttle);if(k<.02){await p.lift();continue;}
   if(p.on!=='.pt-stick'){home=await p.box('.pt-stick');await p.down('.pt-stick',home.cx,home.cy);}const m=(Math.min(1,k)**(1/1.22)*.915+.085)*46/k;await p.move(home.cx+o.steer*m,home.cy-o.throttle*m);
  }else if(step.do==='pin'){
   if(!d.pin)continue;const [stage,px,py,,,blow]=d.pin.split(',').map((v,i)=>i?Number(v):v) as [string,number,number,number,number,number];await tell('pin',n);
   // Behind the truss the picture is the other way round: right is towards its left end.
   if(stage==='aim'){if(Math.hypot(px,py)>plan.pin.hole*.6)await drag(-px/reach*(step.corner>1?-1:1),py/reach);}
   else if(stage==='drive'){if(blow===0){
    // Waits for the marker to come into the green and hits, all in the page: a slow line to it is not a slow hand.
    await job.evaluate((e,sweet)=>new Promise<void>(ok=>{const hand=e.querySelector('.th-hand')!,hit=e.querySelector<HTMLElement>('.th-hit')!,until=performance.now()+30000,see=()=>{const a=Math.atan2(Number(hand.getAttribute('cy'))-50,Number(hand.getAttribute('cx'))-50)/Math.PI/2+.015;if(!hit.hidden&&Math.abs(a)<sweet){hit.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,pointerType:'touch',button:0,bubbles:true,cancelable:true}));ok();}else if(performance.now()>until)ok();else requestAnimationFrame(see);};see();}),plan.pin.sweet*.7);await p.wait(.4);}}
   else if(stage==='clip'&&blow===0){await tell('home',n);await p.tap('.th-clip');await p.wait(.15);}
  }else if(step.do==='hook'||step.do==='lamp'&&!d.aim){
   if(!d.hand)continue;await tell(step.do,n);if(!s.data.hand)continue;const [off]=nums(s.data.hand),far=Math.abs(off)>HOOK.spot*(p.on==='.th-hold'?1.5:.6);
   if(far){await p.lift();await drag(-off/reach,0);}else if(p.on!=='.th-hold'){const b=await p.box('.th-hold');await p.down('.th-hold',b.cx,b.cy);}
  }else if(step.do==='lamp'){
   const [miss,grip]=nums(d.hand),[pan,tilt,wp,wt]=nums(d.aim),a=Number(d.fov)*Math.PI/180/canvas.height,f=plan.focus;if(miss<f.ring)await tell('aim',n);
   if(miss>f.spot*(grip>0?.95:.5)){await p.lift();await drag((wp-pan)/a,(wt-tilt)/a);}else if(p.on!=='.th-hold'){const b=await p.box('.th-hold');await p.down('.th-hold',b.cx,b.cy);}
  }else if(step.do==='cable'){await tell('cable',n);await drag(canvas.width*.75,0);}
  else{
   const h=nums(d.hoists);if(!h.length)continue;const mean=h.reduce((a,b)=>a+b,0)/h.length;const show=step.do==='float'?.7:3;if(mean>show)await tell(step.do,n);
   await p.lift();await job.evaluate(workLevers,{done:d.done,to:(step.do==='float'?WORK:plan.trim)+.012,pause:seen.has(step.do+n)?99:show,call:step.do==='fly',seconds:12});
  }
 }}finally{await p.leave();}
 throw new Error('Out of time: '+JSON.stringify((await p.look()).data));
}
