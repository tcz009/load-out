import type {CDPSession,Page} from '@playwright/test';
import {teleScenario} from '../../src/telehandler/job';
import {TeleShift} from '../../src/telehandler/tele-shift';
import {TeleDriver} from '../tele-driver';
type Spot={x:number;y:number};
/** Real fingers on the glass, several at once. Only Chromium can be handed them. */
export class Fingers{
 private down=new Map<number,Spot>();
 private constructor(private cdp:CDPSession){}
 static async on(page:Page){return new Fingers(await page.context().newCDPSession(page));}
 private points(){return [...this.down].map(([id,p])=>({...p,id}));}
 async put(id:number,p:Spot){const fresh=!this.down.has(id);this.down.set(id,p);await this.cdp.send('Input.dispatchTouchEvent',{type:fresh?'touchStart':'touchMove',touchPoints:this.points()});}
 /** The fingers still down are named; the one left out comes up. */
 async lift(id:number){if(!this.down.delete(id))return;const left=this.points();await this.cdp.send('Input.dispatchTouchEvent',{type:left.length?'touchMove':'touchEnd',touchPoints:left});}
 async all(){this.down.clear();await this.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
}
/** Thumbs on the stick and both boom levers of the telehandler in the job at `root`: real fingers, or one on the stick and the keys R, F, C and Z. */
export async function teleHands(page:Page,root:string,touch=false){
 const fingers=touch?await Fingers.on(page):null,keys=new Set<string>(),key=async(k:string,down:boolean)=>{if(down===keys.has(k))return;if(down){keys.add(k);await page.keyboard.down(k);}else{keys.delete(k);await page.keyboard.up(k);}};
 const mid=async(sel:string)=>{const b=(await page.locator(root+' '+sel).boundingBox())!;return {x:b.x+b.width/2,y:b.y+b.height/2,h:b.height};};
 let stick:Spot|null=null,held=false;const spots:Record<string,{x:number;y:number;h:number}>={};
 const push=async(steer:number,throttle:number)=>{
  const n=Math.hypot(steer,throttle);if(n<.03){if(held){held=false;if(fingers)await fingers.lift(1);else await page.mouse.up();}return;}
  stick??=await mid('.pt-stick');const m=(Math.min(1,n)**(1/1.22)*.915+.085)*46,at={x:stick.x+steer/n*m,y:stick.y-throttle/n*m};
  if(!held){held=true;if(fingers)await fingers.put(1,stick);else{await page.mouse.move(stick.x,stick.y);await page.mouse.down();}}
  if(fingers)await fingers.put(1,at);else await page.mouse.move(at.x,at.y);
 };
 const lever=async(id:number,sel:string,up:string,dn:string,v:number)=>{
  if(!fingers){await key(up,v>.14);await key(dn,v<-.14);return;}
  if(Math.abs(v)<.03){await fingers.lift(id);return;}const b=spots[sel]??=await mid(sel),d=(Math.abs(v)**(1/1.3)*.88+.12)*b.h*.25;await fingers.put(id,{x:b.x,y:b.y-Math.sign(v)*d});
 };
 const rest=async()=>{await push(0,0);await lever(2,'.pt-lift:not(.pt-reach)','r','f',0);await lever(3,'.pt-reach','c','z',0);};
 const letGo=async()=>{await (fingers?fingers.all():held?page.mouse.up():Promise.resolve()).catch(()=>{});for(const k of [...keys])await key(k,false).catch(()=>{});};
 /** The one button that is held, or the space bar. Not on the screen yet: looked for again next time. The same hands as the levers, or a finger lifted by one pair would lift the other's too. */
 let gripped=false;const grip=async(want:boolean)=>{
  if(!fingers){await key(' ',want);return;}if(want===gripped)return;if(!want){gripped=false;await fingers.lift(9);return;}
  const b=await page.locator(root+' .sl-clamp').boundingBox();if(!b)return;gripped=true;await fingers.put(9,{x:b.x+b.width/2,y:b.y+b.height/2});
 };
 return {push,lever,rest,letGo,key,grip};
}
export type Beat='line up'|'forks in'|'pickup'|'carry'|'raise'|'reach'|'landed'|'out'|'home'|'handover'|'finish';
/** Plays the shift that is open to its end through the player's own controls.
 * It reads only what the page publishes about itself. With `touch` it has a
 * thumb on the stick and one on each boom lever; without, one thumb on the
 * stick and the keys R, F, C and Z. */
export async function playShift(page:Page,on:(beat:Beat,delivered:number)=>Promise<void>=async()=>{},opts:{touch?:boolean;limit?:number}={}){
 const job=page.locator('.tele-job'),read=()=>job.evaluate(e=>({...(e as HTMLElement).dataset,note:e.querySelector('[data-tel-guide]')?.textContent??''}) as Record<string,string>),end=Date.now()+(opts.limit??400000);
 const {push,lever,rest,letGo}=await teleHands(page,'.tele-job',opts.touch);
 const said=new Set<string>(),tell=async(b:Beat,n:number)=>{if(said.has(b+n))return;said.add(b+n);await rest();await on(b,n);};
 let s=await read();const shadow=new TeleShift(teleScenario(s.scenario)),driver=new TeleDriver(true);let still='',since=Date.now(),crept=0;
 try{while(Date.now()<end){
  s=await read();const n=Number(s.delivered??0);
  if(s.phase==='complete'){await rest();await tell('finish',n);return;}
  if(s.phase==='handover'){await rest();await tell('handover',n);await job.locator('[data-tel-action=confirm]').click();continue;}
  const [z,lift,reach,x,heading]=s.pose.split(',').map(Number),[speed,steer,tilt]=s.drive.split(',').map(Number),m=shadow.motion;Object.assign(m.pose,{z,lift,reach,x,heading,speed,steer,tilt});
  s.loads.split(';').forEach((t,i)=>{const [lx,ly,lz,yaw]=t.split(',').map(Number);Object.assign(shadow.loads[i],{x:lx,y:ly,z:lz,yaw});});
  const done=s.scenario==='TH005'?n:s.phase==='retract'?1:0;shadow.delivered=done;shadow.phase=s.phase as TeleShift['phase'];m.load=s.carrying==='true'?shadow.job:null;
  const now=Date.now(),mark=s.pose+s.phase;if(mark!==still){still=mark;since=now;}else if(now-since>30000)throw new Error('Stuck: '+JSON.stringify(s));
  const out=driver.next(shadow);if(!!out.creep!==(s.precision==='true')&&now-crept>1200){crept=now;await page.keyboard.press('e');}await push(out.steer,out.throttle);await lever(2,'.pt-lift:not(.pt-reach)','r','f',out.lift);await lever(3,'.pt-reach','c','z',out.reach??0);
  if(s.phase==='collect'){if(Math.abs(speed)>.5)await tell('line up',n);if(m.entry(shadow.job).inserted>.15)await tell('forks in',n);}
  if(s.phase==='carry'){await tell('pickup',n);if(speed>.5)await tell('carry',n);if(reach<.02&&lift>19)await tell('raise',n);if(reach>.35)await tell('reach',n);}
  if(s.phase==='retract'){await tell('landed',n);if(reach<.5)await tell('out',n);}
  if(s.phase==='return'&&speed<-.4)await tell('home',n);
  await page.waitForTimeout(20);
 }}finally{await letGo();}
 throw new Error('Out of time: '+JSON.stringify(await read()));
}
/** Opens the job from the Workshop and starts a shift. */
export async function startShift(page:Page,id:string){const job=page.locator('.tele-job');await job.locator('[data-tel-scenario]').selectOption(id);await job.locator('[data-tel-action=go]').click();}
