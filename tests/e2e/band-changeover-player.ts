import type {Locator,Page} from '@playwright/test';
import {wrapAngle} from '../../src/plant/forklift-motion';
import {RiserPilot} from '../../src/changeover/changeover-assist';
import {SHIFTS,allRisers} from '../../src/changeover/changeover-plan';
import {solidsNow,type ChangeSave} from '../../src/changeover/changeover-state';
import {RiserMotion,still,type RiserInput} from '../../src/changeover/riser-motion';
export type Beat='clear'|'off'|'on'|'set'|'box'|'check'|'prop'|'stand'|'strip'|'finale';
/** Somebody who sees the riser only now and then pushes it gently, for their
 * pushes last longer. `every`: seconds between two looks. */
export const gentle=(o:RiserInput,every:number):RiserInput=>{const k=Math.min(1,.4/every);return {...o,throttle:o.throttle*k,steer:o.steer*k,side:o.side*k};};
/** Plays the shift that is open, start to finish, the way a person does: a tap
 * on the real mic, plug or brake in the picture, and a thumb on the stick to
 * push and steer. It reads only what the scene publishes about itself and never
 * presses "Crew does it".
 * One question to the page per push of the stick: slower than about half a second
 * a decision and nobody could steer a riser, however well the game runs. */
export async function playShift(page:Page,on:(beat:Beat)=>Promise<void>=async()=>{},limit=600000,/** on foot they only ever walk at the pointer and press the one button: nothing in the picture is touched */pointer=false){
 const job=page.locator('.changeover'),read=()=>job.evaluate(e=>({...(e as HTMLElement).dataset,creep:String(e.querySelector('.pt-mid [data-pt=creep]')?.getAttribute('aria-pressed')==='true')}) as Record<string,string>),end=Date.now()+limit;
 let stick:{x:number;y:number}|null=null,held=false,thumb={x:0,y:0};const drop=async()=>{if(held){held=false;await page.mouse.up();}},keys=new Set<string>(),key=async(k:string,down:boolean)=>{if(down===keys.has(k))return;if(down){keys.add(k);await page.keyboard.down(k);}else{keys.delete(k);await page.keyboard.up(k);}};
 const push=async(steer:number,throttle:number)=>{
  const n=Math.hypot(steer,throttle);if(n<.02){await drop();return;}if(!stick){const b=(await job.locator('.pt-stick').boundingBox())!;stick={x:b.x+b.width/2,y:b.y+b.height/2};}
  if(!held){await page.mouse.move(stick.x,stick.y);await page.mouse.down();held=true;thumb={x:1e9,y:1e9};}const m=Math.min(1,n)**(1/1.22)*.915+.085,x=stick.x+steer/n*m*46,y=stick.y-throttle/n*m*46;if(Math.hypot(x-thumb.x,y-thumb.y)<1.5)return;thumb={x,y};await page.mouse.move(x,y);
 };
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.band-changeover.v1')!)) as Promise<ChangeSave>,said=new Set<string>(),tell=async(b:Beat)=>{if(!said.has(b)){said.add(b);await on(b);last=Date.now();}};
 let drawn=-1;const shown=()=>page.evaluate(()=>(window as unknown as {coFrames:number}).coFrames),/** what the job says, and what a thumb on the button would really touch */inWay=()=>job.evaluate(e=>{const b=e.querySelector<HTMLElement>('.co-act')!,r=b.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return 'says "'+e.querySelector('.pt-step')?.textContent+'", button '+(b.hidden?'hidden':b.textContent)+' under '+(t?.className||t?.tagName);});
 /** Presses the one button. When Playwright gives up on it, a thumb goes down on the same spot, and what came of that is printed: a slow page is the test's business, a button that does nothing is the game's. */
 const pressed=()=>page.evaluate(()=>(window as unknown as {coPressed:number}).coPressed),presses:string[]=[],act=async(b:Locator)=>{const was=await pressed();try{await b.click({timeout:2000});}catch(e){const why=String(e).split('\n').filter(l=>/Timeout|intercept|stable|visible|enabled|detached/.test(l)).slice(-2).join(' ').trim(),r=await b.boundingBox(),before=await state();if(!r){presses.push('gone again before the press');return;}
  if(await pressed()>was){presses.push('landed late');return;}await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await page.waitForTimeout(400);presses.push('gave up ('+why+'), thumb '+(await pressed()>was?'reached the button':'did not reach it')+', job '+(await state()===before?'the same':'went on'));}};
 const state=()=>job.evaluate(e=>{const d=(e as HTMLElement).dataset;return d.phase!+d.hold+d.targets+d.going+d.me;});await page.evaluate(()=>{const w=window as unknown as {coPressed?:number};if(w.coPressed===undefined){w.coPressed=0;document.addEventListener('click',e=>{if((e.target as HTMLElement).closest?.('.co-act'))w.coPressed!++;},true);}});
 let last=Date.now(),every=.2,pilot=null as RiserPilot|null,m=null as RiserMotion|null,solids:ReturnType<typeof solidsNow>=[],still0='',since=last,tapped='',tapAt=0;
 // What it was doing and when, printed on GitHub and when a play fails, with how fast the page drew.
 const t0=last,log:string[]=[];let doing='';await page.evaluate(()=>{const w=window as unknown as {coFrames?:number};if(w.coFrames===undefined){w.coFrames=0;const f=()=>{w.coFrames!++;requestAnimationFrame(f);};f();}});let frames=0,framesAt=last,hands=0;
 const note=async(s:Record<string,string>,now:number)=>{const what=s.phase+' '+(s.mode==='push'?s.active:s.hold||s.mode)+' '+s.targets.split(' ').length;if(what===doing)return;doing=what;const n=await page.evaluate(()=>(window as unknown as {coFrames:number}).coFrames);log.push(((now-t0)/1000).toFixed(0)+'s '+what+' @'+((n-frames)*1000/Math.max(1,now-framesAt)).toFixed(0)+'fps'+(hands?' '+((now-framesAt)/hands/1000).toFixed(2)+'s a decision before':''));hands=0;frames=n;framesAt=now;};
 try{while(Date.now()<end){
  const s=await read(),now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;if(s.phase==='result'){await drop();for(const k of [...keys])await key(k,false);await tell('finale');if(process.env.CI){console.log('timeline: '+log.join(' | '));if(presses.length)console.log('presses: '+presses.join(' | '));}return;}
  await note(s,now);
  if(said.size<20&&s.phase!=='brief')await tell(s.phase as Beat);const now0=s.me+s.riser+s.hold+s.phase+s.targets;if(now0!==still0){still0=now0;since=now;drawn=-1;}else if(drawn<0)drawn=await shown();else if(now-since>30000)throw new Error('Jammed: '+JSON.stringify(s)+' drawn meanwhile '+(await shown()-drawn)+' pictures, '+await inWay()+' presses: '+presses.join(' | ')+' timeline: '+log.join(' | '));
  if(s.mode==='push'&&s.grip!=='true'){await page.waitForTimeout(80);continue;}
  if(s.mode==='push'&&s.riser){
   const plan=allRisers(SHIFTS[Number(s.shift)-1]).find(r=>r.id===s.active)!,[x,z,heading,vx,vz,turn,castor]=s.riser.split(',').map(Number);if(pilot?.plan!==plan){pilot=new RiserPilot(plan);m=new RiserMotion(still(x,z,heading),plan.body);solids=solidsNow(await save(),plan.id);}
   Object.assign(m!.pose,{x,z,heading,vx,vz,turn,castor});const o=pilot.next(dt,m!,solids);if(pilot.lost)throw new Error('No way: '+JSON.stringify(s));
   if(pilot.done||Math.hypot(plan.to.x-x,plan.to.z-z)<.05&&Math.abs(wrapAngle(plan.to.heading-heading))<.03){await push(0,0);await key('z',false);await key('c',false);const b=job.locator('.co-act');if(await b.isVisible())await act(b);await page.waitForTimeout(150);continue;}
   if((s.creep==='true')!==!!o.creep)await page.keyboard.press('e');const g=gentle(o,every);await push(g.steer,g.throttle);await key('z',o.side>.25);await key('c',o.side<-.25);hands++;every+=((Date.now()-now)/1000-every)*.3;continue;
  }
  if(pointer&&s.mode==='walk'){
   await key('z',false);await key('c',false);pilot=null;const b=job.locator('.co-act');if(!s.going&&await b.isVisible()){await drop();await act(b);await page.waitForTimeout(200);continue;}
   if(s.going||!s.lead){await drop();await page.waitForTimeout(80);continue;}const [x,z]=s.me.split(',').map(Number),[lx,lz]=s.lead.split(',').map(Number),yaw=Number(s.yaw),dx=lx-x,dz=lz-z,d=Math.hypot(dx,dz)||1;await push((-dx*Math.cos(yaw)+dz*Math.sin(yaw))/d,(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d);await page.waitForTimeout(40);continue;
  }
  await drop();await key('z',false);await key('c',false);pilot=null;
  if(s.mode==='box'){await tell('box');const a=await save(),set=SHIFTS[a.shift-1].set.find(i=>'set:'+i.id===a.hold?.id);if(!set)continue;const spot=s.spots.split(' ').find(t=>t.startsWith('sock:'+set.socket+'@'));if(spot){await page.waitForTimeout(700);const fresh=(await read()).spots.split(' ').find(t=>t.startsWith('sock:'+set.socket+'@'));if(fresh)await tapAtSpot(fresh);await page.waitForTimeout(300);}continue;}
  if(s.going||!s.targets){await page.waitForTimeout(80);continue;}
  // Touch the nearest wanted thing that is in the picture; walk on a little if none of them is.
  const [px,pz]=s.me.split(',').map(Number),box=(await job.locator('canvas').boundingBox())!,seen=s.spots.split(' ').filter(t=>t&&!t.endsWith('!')&&!t.startsWith('brake:'+s.active+':')||t.startsWith('brake')&&s.targets.includes(t.split('@')[0])).map(t=>{const [thing,q]=t.replace('!','').split('@'),[x,y]=q.split(',').map(Number);return {thing,x,y};}).filter(t=>t.x>12&&t.x<box.width-12&&t.y>box.height*.13&&t.y<box.height*.97&&s.targets.split(' ').includes(t.thing));void px;void pz;
  let hit=false;for(const t of seen){if(await covered(t.x,t.y))continue;if(tapped===t.thing+s.hold+s.targets&&now-tapAt<2500)break;tapped=t.thing+s.hold+s.targets;tapAt=now;await page.mouse.click(box.x+t.x,box.y+t.y);hit=true;await page.waitForTimeout(180);break;}
  if(!hit){const b=job.locator('.co-act');if(await b.isVisible()){await act(b);await page.waitForTimeout(200);}else if(now-tapAt>2500)await stroll(s);else await page.waitForTimeout(80);}
 }}finally{await drop().catch(()=>{});for(const k of [...keys])await key(k,false).catch(()=>{});}
 throw new Error('Out of time: '+JSON.stringify(await read())+' presses: '+presses.join(' | ')+' timeline: '+log.join(' | '));
 async function tapAtSpot(t:string){const box=(await job.locator('canvas').boundingBox())!,[x,y]=t.replace('!','').split('@')[1].split(',').map(Number);await page.mouse.click(box.x+x,box.y+y);}
 /** Another control lies over that point. */
 async function covered(x:number,y:number){return job.evaluate((e,[x,y])=>{const r=e.querySelector('canvas')!.getBoundingClientRect(),t=document.elementFromPoint(r.left+x,r.top+y);return !(t instanceof HTMLCanvasElement||t?.classList.contains('pt-zone'));},[x,y] as const);}
 /** The wanted thing is behind or off to one side: walk towards it on the stick. */
 async function stroll(s:Record<string,string>){
  const a=await save(),{targets}=await import('../../src/changeover/changeover-state'),t=targets(a)[0];if(!t){await page.waitForTimeout(100);return;}/* The yellow pointer knows the way round what stands in between. */const [x,z]=s.me.split(',').map(Number),[tx,tz]=s.lead?s.lead.split(',').map(Number):[t.x,t.z],yaw=Number(s.yaw),dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz)||1,ahead=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/d,right=-(dx*Math.cos(yaw)-dz*Math.sin(yaw))/d;await push(right,ahead);await page.waitForTimeout(500);await drop();
 }
}
