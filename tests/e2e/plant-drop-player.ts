import {test,type Page} from '@playwright/test';
import {F25,ForkliftAssist,ForkliftMotion,axle} from '../../src/plant/forklift-motion';
import {LOAD_FOR,planDeliver,planFetch,planHome,planOff,planOn} from '../../src/site-service/forklift-pair';
/** Into the test report, or the log when a film is being recorded. */
const note=(description:string)=>{try{test.info().annotations.push({type:'backed off',description});}catch{console.log('backed off: '+description);}};
/** Drives the forklift that has the player in its seat until the player is out
 * of it again, with the keyboard alone: W A S D and R / F, held and let go the
 * way a person does. It reads only what the scene publishes about itself. It
 * never presses Assist, calls the game or changes a save. When the machine is
 * stopped against something it backs off and comes in again, three times at
 * most in one drive, and each time is written to the report. */
export async function driveByKeys(page:Page,tick?:(leg:string)=>Promise<void>,limit=300000):Promise<string[]>{
 const shift=page.locator('.plant-drop'),read=()=>shift.evaluate(e=>({...(e as HTMLElement).dataset,step:e.querySelector('.pt-step')!.textContent??''}) as unknown as Record<string,string>);
 const down=new Set<string>(),tap=async(k:string,on:boolean)=>{if(on===down.has(k))return;if(on){await page.keyboard.down(k);down.add(k);}else{await page.keyboard.up(k);down.delete(k);}},seen:string[]=[],m=new ForkliftMotion(0,0,0);
 let assist:ForkliftAssist|null=null,plan='',wheel=0,last=Date.now(),still='',since=last,backs=0,seat='';const end=last+limit;
 try{
  while(Date.now()<end){
   const s=await read(),now=Date.now(),dt=Math.min(.1,(now-last)/1000);last=now;if(seen.at(-1)!==s.leg)seen.push(s.leg);if(s.driving!=='true')return seen;
   // Just climbed in: the scene shows this machine's own position a moment later.
   if(s.machine!==seat){seat=s.machine;await page.waitForTimeout(120);continue;}
   if(tick)await tick(s.leg);
   const k=s.machine as 'lower-3'|'lower-2',[x,z,heading,fork,speed]=s.fork.split(',').map(Number),[lx,lz,ly,yaw]=s.load.split(',').map(Number),load={x:lx,z:lz,y:ly,yaw};
   Object.assign(m.pose,{x,z,heading,fork,speed});m.carrying=s.carrying==='true';
   if(k+s.leg!==plan){plan=k+s.leg;const from=axle(m.pose);assist=new ForkliftAssist(s.leg==='off'?planOff(k,from):s.leg==='on'?planOn(k,from):s.leg==='fetch'?planFetch(k,from,load):s.leg==='deliver'?planDeliver(LOAD_FOR[k],from):planHome(k,from));}
   if(assist!.step?.kind==='fork'&&Math.abs((assist!.step as {top:number}).top-fork)<.025)m.pose.fork=(assist!.step as {top:number}).top;
   if(still!==s.fork){still=s.fork;since=now;}else if(now-since>20000&&assist!.step)throw new Error('Jammed on '+s.leg+': '+s.step+' '+s.fork+' / '+s.load);
   if(now-since>1500&&down.has('w')&&!m.carrying&&assist!.step?.kind==='drive'&&backs<3){
    backs++;note(s.leg+' at '+s.fork+': '+s.step);
    for(const q of [...down])await tap(q,false);await page.waitForTimeout(250);await tap('s',true);
    for(const until=Date.now()+8000;Date.now()<until;){await page.waitForTimeout(40);const [u,v]=(await read()).fork.split(',').map(Number);if(Math.hypot(u-x,v-z)>1.3)break;}
    await tap('s',false);await page.waitForTimeout(400);wheel=0;plan='';last=since=Date.now();continue;
   }
   const i=assist!.input(m,load,dt),turn=Math.abs(i.steer-wheel)<.06?(Math.abs(i.steer)>.5?Math.sign(i.steer):0):Math.sign(i.steer-wheel),go=Math.abs(i.throttle)>.02&&speed*Math.sign(i.throttle)<Math.abs(i.throttle)*(i.throttle>0?F25.forward:F25.reverse)?Math.sign(i.throttle):0,mast=Math.abs(i.lift)>.05?Math.sign(i.lift):0;
   await tap('d',turn>0);await tap('a',turn<0);await tap('w',go>0);await tap('s',go<0);await tap('r',mast>0);await tap('f',mast<0);wheel+=(turn-wheel)*Math.min(1,dt*5);await page.waitForTimeout(16);
  }
  throw new Error('Drive not finished. Last: '+JSON.stringify(await read()));
 }finally{for(const q of [...down])await tap(q,false);}
}
