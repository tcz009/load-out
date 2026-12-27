import {expect,test,type Page} from '@playwright/test';
import {F25,ForkliftAssist,ForkliftMotion,axle} from '../../src/plant/forklift-motion';
import {LEG_FOR_PHASE,assistPlan,type Leg} from '../../src/barrier/pit-team-plan';
/** Into the test report, or the log when a film is being recorded. */
const note=(description:string)=>{try{test.info().annotations.push({type:'backed off',description});}catch{console.log('backed off: '+description);}};
/** Plays the forklift the way a person does: looks at the screen state, drags
 * the on-screen stick with the pointer and holds R / F for the mast. It never
 * uses the Assist button, calls the game or changes its state.
 * `screen` uses only what is drawn on the display (stick, LIFT and LOWER);
 * `keys` uses only the keyboard, holding W A S D the way a person does. When the
 * machine is stopped against something it lets go, backs off with S and comes in
 * again, three times at most in one leg. Each time is written to the report. */
export type Hands='mixed'|'screen'|'keys';
export async function driveLeg(page:Page,tick?:()=>Promise<void>,limit=240000,hands:Hands='mixed'):Promise<string[]>{
 const shift=page.locator('.pit-team'),box=(await page.locator('.pt-stick').boundingBox())!,cx=box.x+box.width/2,cy=box.y+box.height/2;
 const read=()=>shift.evaluate(e=>{const h=e as HTMLElement;return {...h.dataset,step:h.querySelector('.pt-step')!.textContent??'',driving:!(h.querySelector('.pt-drive') as HTMLElement).hidden} as unknown as Record<string,string>&{driving:boolean};});
 const seen:string[]=[],start=(await read()).phase,leg:Leg=LEG_FOR_PHASE[start]!,m=new ForkliftMotion(0,0,0);let assist:ForkliftAssist|null=null,plan='',lift=0,last=Date.now(),still='',since=last,backs=0;const end=last+limit;
 const down=new Set<string>();
 const tap=async(k:string,on:boolean)=>{if(on===down.has(k))return;if(on){await page.keyboard.down(k);down.add(k);}else{await page.keyboard.up(k);down.delete(k);}};
 // Holds a key until the wheel has come round or the speed is reached, then
 // lets go: what a person does with W A S D. `wheel` is where the wheel is.
 let wheel=0;const axis=async(steer:number,throttle:number,speed:number,dt:number)=>{
  const turn=Math.abs(steer-wheel)<.06?(Math.abs(steer)>.5?Math.sign(steer):0):Math.sign(steer-wheel),go=Math.abs(throttle)>.02&&speed*Math.sign(throttle)<Math.abs(throttle)*(throttle>0?F25.forward:F25.reverse)?Math.sign(throttle):0;
  await tap('d',turn>0);await tap('a',turn<0);await tap('w',go>0);await tap('s',go<0);wheel+=(turn-wheel)*Math.min(1,dt*5);
 };
 const mast=async(d:number)=>{if(d===lift)return;
  if(hands==='screen'){await page.mouse.up();if(d){const b=(await page.locator('[data-pt-hold='+(d>0?'up':'down')+']').boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);}else await page.mouse.move(cx,cy);await page.mouse.down();lift=d;return;}
  if(lift)await page.keyboard.up(lift>0?'r':'f');if(d)await page.keyboard.down(d>0?'r':'f');lift=d;};
 if(hands!=='keys'){await page.mouse.move(cx,cy);await page.mouse.down();}
 try{
  while(Date.now()<end){
   const s=await read(),now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;if(seen.at(-1)!==s.step)seen.push(s.step);
   if(!s.driving||s.phase!==start)return seen;
   if(tick)await tick();
   const [x,z,heading,fork,speed]=s.fork.split(',').map(Number),[sx,sz,sy,yaw]=s.stillage.split(',').map(Number),stillage={x:sx,z:sz,y:sy,yaw};
   Object.assign(m.pose,{x,z,heading,fork,speed});m.carrying=s.carrying==='true';
   const key=leg+s.part;if(key!==plan){assist=new ForkliftAssist(assistPlan(leg,s.part as 'fetch',stillage,axle(m.pose)));plan=key;}
   const wait=s.truck==='moving'||(leg==='load'||leg==='unload'&&s.part==='fetch')&&s.truck!=='ready'&&assist!.step?.kind!=='drive';
   if(assist!.step?.kind==='fork'&&Math.abs((assist!.step as {top:number}).top-fork)<.025)m.pose.fork=(assist!.step as {top:number}).top;
   // Fail promptly when trying to work but nothing on the machine moves.
   if(wait||still!==s.fork){still=s.fork;since=now;}else if(now-since>20000&&assist!.step)throw new Error('Jammed on '+leg+' '+s.part+': '+s.step+' '+s.fork+' / '+s.stillage);
   // Hard up against something: straight back out, then line up afresh.
   if(hands==='keys'&&!wait&&now-since>1500&&down.has('w')&&!m.carrying&&assist!.step?.kind==='drive'&&backs<3){
    backs++;note(leg+' '+s.part+' at '+s.fork+': '+s.step);
    for(const k of [...down])await tap(k,false);await page.waitForTimeout(250);await tap('s',true);let far=0;for(const until=Date.now()+8000;far<1.3&&Date.now()<until;){await page.waitForTimeout(40);const [u,v]=(await read()).fork.split(',').map(Number);far=Math.hypot(u-x,v-z);}
    await tap('s',false);expect(far,'came free with S from '+s.fork).toBeGreaterThan(1.2);await page.waitForTimeout(400);wheel=0;plan='';last=since=Date.now();continue;
   }
   const i=wait?{throttle:0,steer:0,lift:0}:assist!.input(m,stillage,dt);
   await mast(Math.abs(i.lift)>.05?Math.sign(i.lift):0);
   if(hands==='keys'){await axis(i.steer,i.throttle,speed,dt);await page.waitForTimeout(16);continue;}
   if(hands==='screen'&&lift){await page.waitForTimeout(16);continue;}
   let {steer,throttle}=i;steer=Math.max(-.97,Math.min(.97,steer));const room=Math.sqrt(1-steer*steer);throttle=Math.max(-room,Math.min(room,throttle));
   const k=Math.hypot(steer,throttle),n=k<.02?0:.085+.915*Math.min(1,k)**(1/1.22),r=k?46*n/k:0;
   await page.mouse.move(cx+steer*r,cy-throttle*r);await page.waitForTimeout(16);
  }
  throw new Error('Leg '+leg+' not finished. Last: '+seen.at(-1)+' '+JSON.stringify(await read()));
 }finally{await mast(0);for(const k of [...down])await tap(k,false);if(hands!=='keys')await page.mouse.up();}
}
export async function idle(page:Page,timeout=60000){await expect(page.locator('.pit-team')).toHaveAttribute('data-busy','false',{timeout});}
