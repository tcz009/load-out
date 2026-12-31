import {proportionalDriveSpeed,thumbAxes} from '../forklift/drive-input';
import type {Block} from './riverside-moves';
/** Pushing kit and running about by hand: the forklift jobs' thumb stick and
 * keys, with a wheeled unit or your own two feet on the other end. No drawing. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),turned=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export type HandInput={throttle:number;steer:number;spray:boolean};
export type Body={x:number;z:number;yaw:number;speed:number};
export type Round=Readonly<{x:number;z:number;r:number}>;
export type Gait=Readonly<{forward:number;back:number;turn:number}>;
export const PUSH:Gait={forward:2.7,back:1.3,turn:1.9},CARRY:Gait={forward:2.7,back:1.2,turn:2.5},RUN:Gait={forward:3.7,back:1.6,turn:2.7};
/** One step of steering. It will turn on the spot, slower at full pace. */
export function drive(b:Body,input:HandInput,g:Gait,dt:number):Body{
 const speed=proportionalDriveSpeed(b.speed,input.throttle,dt,5.5,7,g.forward,g.back,false),yaw=turned(b.yaw-input.steer*g.turn*(1-.3*Math.abs(speed)/g.forward)*dt);
 return {x:b.x+Math.sin(yaw)*speed*dt,z:b.z+Math.cos(yaw)*speed*dt,yaw,speed};
}
/** Slide off whatever is solid. `reach` is how far behind the piece its pusher
 * stands, `long` how far a piece longer than it is wide runs to the front and back
 * of its middle. Returns the new place and how hard it was hit, 0 for a clean step. */
export function clear(b:Body,rounds:readonly Round[],blocks:readonly Block[],size:number,reach=0,long=0):{body:Body;hit:number}{
 let {x,z}=b,hit=0;const f=[Math.sin(b.yaw),Math.cos(b.yaw)];
 for(const [back,r] of [...long?[[-long,size],[long,size]]:[[0,size]],...reach?[[reach,.27]]:[]]){
  const px=()=>x-f[0]*back,pz=()=>z-f[1]*back,shove=(dx:number,dz:number)=>{x+=dx;z+=dz;const l=Math.hypot(dx,dz)||1,into=-(f[0]*dx+f[1]*dz)/l*b.speed;hit=Math.max(hit,into);};
  for(const o of rounds){const dx=px()-o.x,dz=pz()-o.z,d=Math.hypot(dx,dz),gap=r+o.r-d;if(gap>0)shove(d>.001?dx/d*gap:gap,d>.001?dz/d*gap:0);}
  for(const o of blocks){const X=px(),Z=pz();if(X<=o.x0-r||X>=o.x1+r||Z<=o.z0-r||Z>=o.z1+r)continue;const ways=[[o.x0-r-X,0],[o.x1+r-X,0],[0,o.z0-r-Z],[0,o.z1+r-Z]].sort((p,q)=>Math.hypot(p[0],p[1])-Math.hypot(q[0],q[1]));shove(ways[0][0],ways[0][1]);}
 }
 return {body:{...b,x,z,speed:hit>.2?b.speed*.35:b.speed},hit};
}
export type Goal=Readonly<{x:number;z:number;yaw:number}>;
export type Fit={off:number;turn:number;on:boolean;bang:boolean};
/** How well a piece sits on its tape. Forgiving: close enough counts, and the
 * crew square it up; `bang` is for getting it right yourself. */
export function fit(b:Body,g:Goal):Fit{const off=Math.hypot(b.x-g.x,b.z-g.z),turn=Math.abs(turned(b.yaw-g.yaw));return {off,turn,on:off<.42&&turn<.6,bang:off<.2&&turn<.24};}
/** The last metre: a light hand on the other side, so nobody shuffles to and fro. */
export function guide(b:Body,g:Goal,dt:number):Body{
 const f=fit(b,g);if(f.off>1.15||f.turn>.95||Math.abs(b.speed)<.08)return b;const k=Math.min(1,dt*1.5),across=(b.x-g.x)*Math.cos(g.yaw)-(b.z-g.z)*Math.sin(g.yaw);
 return {...b,x:b.x-across*Math.cos(g.yaw)*k,z:b.z+across*Math.sin(g.yaw)*k,yaw:turned(b.yaw+turned(g.yaw-b.yaw)*k)};
}
/** Is this in front of the nozzle? Wide and short: it is a game, not a drill. */
export const inSpray=(b:Body,x:number,z:number)=>{const dx=x-b.x,dz=z-b.z,d=Math.hypot(dx,dz);return d<2.7&&Math.abs(turned(Math.atan2(dx,dz)-b.yaw))<(d<1.3?.7:.42);};
/** How the controller's press landed, seconds after Jim's go. */
export const pressGrade=(late:number):'bang on'|'good'|'late'=>late<=.5?'bang on':late<=1.1?'good':'late';

export const HAND_PAD='<div class="sp-stick" role="group" aria-label="Push and steer. Drag from where you touch, or use W A S D or the arrow keys"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><b></b></div>';
const KEYS:Record<string,string>={w:'up',arrowup:'up',s:'down',arrowdown:'down',a:'left',arrowleft:'left',d:'right',arrowright:'right',' ':'spray'};
/** Reads one stick, one held button and the keyboard. The pad may be redrawn
 * at any time, so it is found by where the finger lands. */
export class HandStick{
 private keys=new Set<string>();private stick={id:-1,x:0,y:0,ox:0,oy:0,steer:0,throttle:0};private button=-1;
 constructor(private readonly root:HTMLElement,signal:AbortSignal,private readonly on:()=>boolean){
  root.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;const t=e.target as HTMLElement,s=t.closest<HTMLElement>('.sp-stick'),b=t.closest<HTMLElement>('.sp-spray');
   if(s&&this.stick.id<0){e.preventDefault();Object.assign(this.stick,{id:e.pointerId,ox:e.clientX,oy:e.clientY});}else if(b){e.preventDefault();this.button=e.pointerId;b.classList.add('on');}},{signal});
  root.addEventListener('contextmenu',e=>{if((e.target as HTMLElement).closest('.sp-hands'))e.preventDefault();},{signal});
  window.addEventListener('pointermove',e=>{if(e.pointerId!==this.stick.id)return;Object.assign(this.stick,thumbAxes(e.clientX-this.stick.ox,e.clientY-this.stick.oy,44));this.knob();},{signal});
  const up=(e:PointerEvent)=>{if(e.pointerId===this.stick.id)this.rest();if(e.pointerId===this.button){this.button=-1;root.querySelector('.sp-spray')?.classList.remove('on');}};window.addEventListener('pointerup',up,{signal});window.addEventListener('pointercancel',up,{signal});
  window.addEventListener('keydown',e=>{const k=KEYS[e.key.toLowerCase()];if(!k||e.metaKey||e.ctrlKey||e.altKey||!this.on())return;if(k==='spray'&&(e.target as HTMLElement).closest?.('button:not(.sp-spray)'))return;e.preventDefault();this.keys.add(k);},{signal});
  window.addEventListener('keyup',e=>{const k=KEYS[e.key.toLowerCase()];if(k)this.keys.delete(k);},{signal});
  window.addEventListener('blur',()=>this.clear(),{signal});document.addEventListener('visibilitychange',()=>this.clear(),{signal});
 }
 private rest(){Object.assign(this.stick,{id:-1,x:0,y:0,steer:0,throttle:0});this.knob();}
 clear(){this.keys.clear();this.button=-1;this.rest();}
 private knob(){const el=this.root.querySelector<HTMLElement>('.sp-stick b');if(el)el.style.transform='translate(calc(-50% + '+this.stick.x*36+'px),calc(-50% + '+this.stick.y*36+'px))';}
 read():HandInput{const k=this.keys,ax=(a:string,b:string)=>Number(k.has(a))-Number(k.has(b));return {throttle:clamp(ax('up','down')+this.stick.throttle,-1,1),steer:clamp(ax('right','left')+this.stick.steer,-1,1),spray:this.button>=0||k.has('spray')};}
}
