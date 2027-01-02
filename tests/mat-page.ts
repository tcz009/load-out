import {vi} from 'vitest';
import type {Page} from '@playwright/test';
import {nextTask} from '../src/flooring/mat-assist';
import {MatJob,SAVE_KEY,type MatSave} from '../src/flooring/mat-job';
import {TILES,tileSpot} from '../src/flooring/mat-plan';
/** Flooring Crew as the browser player sees it, without a browser: the real job, the
 * keys it presses, what the screen says about itself, and a clock of its own. A slow
 * machine is a low `fps`: the job then moves in the same big steps as it does there. */
export function matPage(save:MatSave,fps:number,seed:number,meddle:(j:MatJob)=>void=()=>{}){
 const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;},j=new MatJob(save),keys=new Set<string>(),store:Record<string,string>={},d:Record<string,string>={};
 let clock=0,next:((t:number)=>void)[]=[],holding=false,tap=0,keepIn=0,over=false;const f=(...n:number[])=>n.map(v=>v.toFixed(3)).join(','),keep=()=>{store[SAVE_KEY]=JSON.stringify(j.save());};
 const act={get hidden(){return !j.ready();}},verb={get textContent(){return j.ready()?.verb??'';}},label={get textContent(){return j.ready()?.label??'';}},hint={get textContent(){return j.issue;}};
 const root={dataset:d,isConnected:true,querySelector:(q:string)=>q==='.co-act'?act:q==='.pt-step'?hint:q.includes('small')?label:verb};
 const tell=()=>{const s=j.s,p=j.motion.pose,t=nextTask(j);Object.assign(d,{phase:s.phase,mode:j.mode,aboard:String(s.aboard),fork:f(p.x,p.z,p.heading,p.fork,p.speed),me:f(j.me.x,j.me.z,j.me.heading),yaw:'0',crew:j.crew.map(h=>h.job+'@'+f(h.walk.x,h.walk.z)).join(' '),loads:s.loads.map(l=>l.at+':'+l.left+'@'+f(l.x,l.y,l.z,l.yaw)).join(' '),laid:String(j.laid),bumps:String(s.bumps),task:t.do+t.k,slot:j.mode==='carry'&&j.hands<TILES?f(tileSpot(j.hands).x,tileSpot(j.hands).z):'',matTurn:(j.put?.turn??0).toFixed(3),ready:j.ready()?.act??''});};
 const frame=()=>{const on=(k:string)=>Number(keys.has(k)),raw={throttle:on('w')-on('s'),steer:on('d')-on('a'),lift:on('r')-on('f')};let left=Math.min(.3,(.6+rnd()*.8)/fps);clock+=left*1000;keepIn-=left;
  while(left>1e-6){const dt=Math.min(left,1/40);left-=dt;tap=Math.max(0,tap-dt);j.step(dt,{drive:raw,want:{x:-raw.steer,z:raw.throttle},hold:holding||tap>0});}
  j.events=[];meddle(j);if(keepIn<=0){keepIn=1;keep();}tell();const now=next;next=[];for(const go of now)go(clock);};
 vi.spyOn(Date,'now').mockImplementation(()=>clock);vi.stubGlobal('performance',{now:()=>clock});vi.stubGlobal('localStorage',{getItem:(k:string)=>store[k]??null});vi.stubGlobal('document',{querySelector:()=>root});vi.stubGlobal('requestAnimationFrame',(go:(t:number)=>void)=>next.push(go));
 vi.stubGlobal('KeyboardEvent',class{constructor(readonly type:string,readonly o:{key:string}){}});vi.stubGlobal('window',{dispatchEvent:(e:{type:string;o:{key:string}})=>{const down=e.type==='keydown';if(e.o.key===' '){holding=down;if(down)j.press();else tap=.62;keep();}else if(down)keys.add(e.o.key);else keys.delete(e.o.key);}});
 keep();tell();
 const page={evaluate:async(fn:(a:unknown)=>unknown,a:unknown)=>{clock+=30;return fn(a);},locator:()=>({evaluate:async(fn:(e:unknown,a:unknown)=>unknown,a:unknown)=>{clock+=30;return fn(root,a);},getAttribute:async(n:string)=>d[n.slice(5)]??null})} as unknown as Page;
 /** Pictures come for as long as the player is at it. */
 const play=async(player:Promise<void>)=>{const end=player.finally(()=>{over=true;});end.catch(()=>{});while(!over){if(next.length)frame();await new Promise(r=>setImmediate(r));}await end;};
 return {page,job:j,play,get minutes(){return clock/60000;}};
}
