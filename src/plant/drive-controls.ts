import {thumbAxes} from '../forklift/drive-input';
import type {ForkInput} from './forklift-motion';
import './drive-controls.css';
/** The game's one set of driving controls: a stick that comes to the thumb, a
 * spring-back lift lever that works as fast as it is pushed, mast rockers,
 * keyboard, and one finger to look round or two to zoom. Every job that hands
 * the player a machine uses this one, so they all drive alike. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const hold=(act:string,label:string,text:string)=>'<button type="button" data-pt-hold="'+act+'" aria-label="'+label+'">'+text+'</button>';
/** The see-through area under the left thumb. It holds no picture of its own. */
export const DRIVE_PAD='<div class="pt-drive" hidden><div class="pt-zone" aria-hidden="true"></div><div class="pt-stick" role="group" aria-label="Drive and steer. Drag from where you touch. Keyboard W A S D"><i>▲</i><i>▼</i><i>◀</i><i>▶</i><b></b></div><div class="pt-mid"><p class="pt-gauge" aria-live="off"></p><div><button type="button" data-pt="creep" aria-pressed="false">Creep<kbd>E</kbd></button><button type="button" data-pt="horn">Horn<kbd>H</kbd></button><button type="button" data-pt="assist" aria-pressed="false">Assist<kbd>B</kbd></button></div></div><div class="pt-levers"><div class="pt-mast pt-trim" role="group" aria-label="Mast tilt and side shift">'+hold('tilt-back','Tilt mast back','◀<small>TILT BACK<kbd>T</kbd></small>')+hold('tilt-forward','Tilt mast forward','▶<small>TILT FWD<kbd>G</kbd></small>')+hold('shift-left','Side shift left','←<small>SHIFT L<kbd>Z</kbd></small>')+hold('shift-right','Side shift right','→<small>SHIFT R<kbd>C</kbd></small>')+'</div><div class="pt-mast pt-lift" role="group" aria-label="Fork lift lever. Slide up to raise, down to lower; further is faster">'+hold('up','Raise forks','▲<small>LIFT<kbd>R</kbd></small>')+hold('down','Lower forks','▼<small>LOWER<kbd>F</kbd></small>')+'<b class="pt-lever-knob" aria-hidden="true"></b></div></div></div>';
/** The same pad for a machine with a boom: a second lever for reach stands beside
 * the first, in the place side-shift has on a mast. Z brings it in, C sends it out. */
export const BOOM_PAD=DRIVE_PAD.replace(/<button[^>]*data-pt-hold="shift-(?:left|right)".*?<\/button>/g,'').replace('pt-trim"','pt-trim pt-tips"').replace(/Mast tilt and side shift/,'Fork tilt').replace(/Tilt mast/g,'Tilt forks')
 .replace('<div class="pt-mast pt-lift"','<div class="pt-mast pt-lift pt-reach" role="group" aria-label="Boom reach lever. Slide up to extend, down to retract; further is faster">'+hold('out','Extend boom','▲<small>EXTEND<kbd>C</kbd></small>')+hold('in','Retract boom','▼<small>RETRACT<kbd>Z</kbd></small>')+'<b class="pt-lever-knob" aria-hidden="true"></b></div><div class="pt-mast pt-lift"').replace('Fork lift lever','Boom lever').replace('Raise forks','Raise boom').replace('Lower forks','Lower boom');
/** For somebody on foot, or anything with only one lever: the stick, and the lever on its own. */
export const FOOT_PAD=(lever:string,up:string,down:string)=>DRIVE_PAD.replace(/<div class="pt-mid">.*?<\/div><\/div>/,'').replace(/<div class="pt-mast pt-trim".*?<\/div>/,'').replace(/aria-label="Fork lift lever[^"]*"/,'aria-label="'+lever+'"').replace('Raise forks',up).replace('Lower forks',down).replace('>LIFT<','>UP<').replace('>LOWER<','>DOWN<');
/** Where the thumb is on a spring-back lever, as -1 (down) to 1 (up). The
 * middle of either button already gives full speed; nearer the centre is finer. */
export function leverValue(y:number,top:number,height:number){
 const v=clamp((top+height/2-y)/Math.max(1,height*.25),-1,1),dead=.12,n=Math.abs(v);
 return n<=dead?0:Math.sign(v)*((n-dead)/(1-dead))**1.3;
}
/** Where the stick's middle sits so that it is under the thumb and still all on screen. */
export function stickHome(x:number,y:number,half:number,b:{left:number;right:number;top:number;bottom:number}){
 return {x:clamp(x,b.left+half,Math.max(b.left+half,b.right-half)),y:clamp(y,b.top+half,Math.max(b.top+half,b.bottom-half))};
}
/** Puts a stick under the thumb, wherever in its area the thumb came down. */
export function placeStick(pad:HTMLElement,x:number,y:number,area:{left:number;right:number;top:number;bottom:number}){
 pad.style.translate='';const r=pad.getBoundingClientRect(),half=r.width/2;if(area.right<=area.left||!half)return;
 const c=stickHome(x,y,half,area);pad.style.translate=Math.round(c.x-r.left-half)+'px '+Math.round(c.y-r.top-half)+'px';
}
/** Draws a `.pt-lift` lever: first button up, second down, then its knob. */
export function showLever(el:HTMLElement,value:number,held:boolean){
 el.style.setProperty('--lever',value.toFixed(3));el.classList.toggle('on',held);el.children[0].classList.toggle('on',value>0);el.children[1].classList.toggle('on',value<0);
}
export type DriveHost={
 driving():boolean;
 /** Any control was touched: the machine is the player's. */
 manual():void;
 /** A shortcut or an on-screen button: view, creep, horn, assist, exit and the job's own. */
 press(act:string,value:string,byKey:boolean):void;
 escape():void;
 /** The page is going away or was hidden. */
 leaving():void;
};
type Lever={id:number;value:number;el:HTMLElement|null};
export class DriveControls{
 creep=false;look={yaw:0,pitch:0,zoom:1};
 private lookPointer:{id:number;x:number;y:number}|null=null;
 private keys=new Set<string>();private codes=new Map<string,string>();private held=new Map<number,{act:string;el:HTMLElement}>();private lever:Lever={id:-1,value:0,el:null};private reach:Lever={id:-1,value:0,el:null};private pinch=new Map<number,{x:number;y:number}>();private stick={id:-1,x:0,y:0,ox:0,oz:0,steer:0,throttle:0};
 constructor(private root:HTMLElement,view:HTMLElement,canvas:HTMLElement,signal:AbortSignal,private host:DriveHost){
  const on=<K extends keyof WindowEventMap>(k:K,f:(e:WindowEventMap[K])=>void,o={})=>window.addEventListener(k,f,{signal,...o});
  root.addEventListener('click',e=>{const b=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-pt]');if(b&&!b.disabled)host.press(b.dataset.pt!,b.dataset.value??'',e.detail===0);},{signal});
  root.addEventListener('contextmenu',e=>e.preventDefault(),{signal});
  root.addEventListener('pointerdown',e=>{
   if(e.pointerType==='mouse'&&e.button!==0)return;const t=e.target as HTMLElement,h=t.closest<HTMLElement>('[data-pt-hold]'),s=t.closest<HTMLElement>('.pt-stick'),zone=t.classList.contains('pt-zone');
   if(h?.closest('.pt-lift')){e.preventDefault();const l=h.closest('.pt-reach')?this.reach:this.lever;if(l.id>=0)return;l.id=e.pointerId;l.el=h.closest<HTMLElement>('.pt-lift');try{h.setPointerCapture(e.pointerId);}catch{/* optional */}this.pull(e.clientY,l);host.manual();}
   else if(h){e.preventDefault();this.held.set(e.pointerId,{act:h.dataset.ptHold!,el:h});h.classList.add('on');try{h.setPointerCapture(e.pointerId);}catch{/* optional */}host.manual();}
   else if((s||zone&&e.pointerType!=='mouse')&&this.stick.id<0){e.preventDefault();Object.assign(this.stick,{id:e.pointerId,ox:e.clientX,oz:e.clientY});const pad=s??root.querySelector<HTMLElement>('.pt-stick');if(pad&&e.pointerType!=='mouse')this.bring(pad,e.clientX,e.clientY);try{pad?.setPointerCapture(e.pointerId);}catch{/* optional */}pad?.classList.add('on');host.manual();}
   else if(t===canvas||zone||t.tagName==='CANVAS'&&t.parentElement===canvas){
    if(e.pointerType==='touch'){this.pinch.set(e.pointerId,{x:e.clientX,y:e.clientY});if(this.pinch.size===2)this.lookPointer=null;}
    if(!this.lookPointer&&this.pinch.size<2)this.lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};try{t.setPointerCapture(e.pointerId);}catch{/* optional */}
   }
  },{signal});
  on('pointermove',e=>{
   if(e.pointerId===this.stick.id){Object.assign(this.stick,thumbAxes(e.clientX-this.stick.ox,e.clientY-this.stick.oz,46));this.knob();}
   else if(e.pointerId===this.lever.id)this.pull(e.clientY);
   else if(e.pointerId===this.reach.id)this.pull(e.clientY,this.reach);
   else if(this.pinch.size>1&&this.pinch.has(e.pointerId)){
    const apart=()=>{const [a,b]=[...this.pinch.values()];return Math.max(20,Math.hypot(a.x-b.x,a.y-b.y));},was=apart();this.pinch.set(e.pointerId,{x:e.clientX,y:e.clientY});this.look.zoom=clamp(this.look.zoom*was/apart(),.55,1.9);
   }
   else if(this.lookPointer?.id===e.pointerId){this.look.yaw-=(e.clientX-this.lookPointer.x)*.006;this.look.pitch=clamp(this.look.pitch+(e.clientY-this.lookPointer.y)*.003,-.6,1);this.lookPointer.x=e.clientX;this.lookPointer.y=e.clientY;}
  });
  const up=(e:PointerEvent)=>{const h=this.held.get(e.pointerId);if(h){this.held.delete(e.pointerId);if(![...this.held.values()].some(o=>o.el===h.el))h.el.classList.remove('on');}if(e.pointerId===this.lever.id)this.drop();if(e.pointerId===this.reach.id)this.drop(this.reach);this.pinch.delete(e.pointerId);if(e.pointerId===this.stick.id)this.rest();if(this.lookPointer?.id===e.pointerId)this.lookPointer=null;};
  on('pointerup',up);on('pointercancel',up);on('blur',this.clear);document.addEventListener('visibilitychange',()=>{this.clear();if(document.hidden)host.leaving();},{signal});on('pagehide',()=>host.leaving());
  view.addEventListener('wheel',e=>{e.preventDefault();this.look.zoom=clamp(this.look.zoom*Math.exp(clamp(e.deltaY,-120,120)*.0015),.55,1.9);},{signal,passive:false});
  on('keydown',e=>{
   // A held Enter presses a button once, not over and over.
   const k=e.key.toLowerCase();if(e.repeat&&(k==='enter'||k===' ')&&(e.target as HTMLElement).closest?.('[data-pt]')){e.preventDefault();return;}if(k==='escape'){e.preventDefault();host.escape();return;}if(!host.driving()||e.metaKey||e.ctrlKey||e.altKey||(e.target as HTMLElement).tagName==='INPUT')return;
   const lever=(e.target as HTMLElement).closest?.<HTMLElement>('[data-pt-hold]');if(lever&&(k==='enter'||k===' ')){e.preventDefault();this.keys.add('hold-'+lever.dataset.ptHold);host.manual();return;}
   if(['arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(['w','a','s','d','r','f','t','g','z','c','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){this.keys.add(k);this.codes.set(e.code,k);host.manual();}
   if(e.repeat)return;const act=({v:'view',e:'creep',h:'horn',b:'assist'} as Record<string,string>)[k];if(act)host.press(act,'',false);
  });
  // With Option or Shift down a key comes up under another name, so it is let go by its place.
  on('keyup',e=>{const k=e.key.toLowerCase();if(k==='meta'||k==='control')this.keys.clear();this.keys.delete(this.codes.get(e.code)??k);this.keys.delete(k);if(k==='enter'||k===' ')for(const h of [...this.keys])if(h.startsWith('hold-'))this.keys.delete(h);});
 }
 /** The player is turning the camera at this moment. */
 get looking(){return !!this.lookPointer||this.pinch.size>1;}
 resetLook(){this.look={yaw:0,pitch:0,zoom:1};}
 clear=()=>{this.keys.clear();for(const h of this.held.values())h.el.classList.remove('on');this.held.clear();this.drop();this.drop(this.reach);this.rest();this.pinch.clear();this.lookPointer=null;};
 private bring(pad:HTMLElement,x:number,y:number){placeStick(pad,x,y,(pad.closest('.pt-drive')?.querySelector('.pt-zone')??this.root).getBoundingClientRect());}
 private rest(){Object.assign(this.stick,{id:-1,x:0,y:0,steer:0,throttle:0});const pad=this.root.querySelector<HTMLElement>('.pt-stick');if(pad){pad.classList.remove('on');pad.style.translate='';}this.knob();}
 private pull(y:number,l=this.lever){if(!l.el)return;const r=l.el.getBoundingClientRect();l.value=leverValue(y,r.top,r.height);showLever(l.el,l.value,true);}
 private drop(l=this.lever){if(l.el)showLever(l.el,0,false);Object.assign(l,{id:-1,value:0,el:null});}
 private knob(){
  const pad=this.root.querySelector<HTMLElement>('.pt-stick'),el=pad?.querySelector<HTMLElement>('b');if(!pad||!el)return;
  el.style.transform='translate(calc(-50% + '+this.stick.x*38+'px),calc(-50% + '+this.stick.y*38+'px))';
  pad.style.setProperty('--push',Math.min(1,Math.hypot(this.stick.x,this.stick.y)).toFixed(2));pad.style.setProperty('--way',Math.atan2(this.stick.x,-this.stick.y).toFixed(3)+'rad');
 }
 /** `reach` is only there for a machine with the boom pad: + sends it out. */
 read():ForkInput&{reach:number}{const k=this.keys,h=new Set([...this.held.values()].map(o=>o.act)),ax=(a:string,b:string)=>Number(k.has(a)||k.has(b));
  return {throttle:clamp(ax('w','arrowup')-ax('s','arrowdown')+this.stick.throttle,-1,1),steer:clamp(ax('d','arrowright')-ax('a','arrowleft')+this.stick.steer,-1,1),lift:clamp(Number(k.has('r')||k.has('hold-up'))-Number(k.has('f')||k.has('hold-down'))+this.lever.value,-1,1),creep:this.creep,
   reach:clamp(Number(k.has('c')||k.has('hold-out'))-Number(k.has('z')||k.has('hold-in'))+this.reach.value,-1,1),
   // Same keys and buttons as Forklift Frenzy; + is back and to the machine's left.
   tilt:Number(k.has('t')||k.has('hold-tilt-back')||h.has('tilt-back'))-Number(k.has('g')||k.has('hold-tilt-forward')||h.has('tilt-forward')),shift:Number(k.has('z')||k.has('hold-shift-left')||h.has('shift-left'))-Number(k.has('c')||k.has('hold-shift-right')||h.has('shift-right'))};}
}
/** The open sound panel sits under the prompt and captions, however tall they are. */
export function placeSoundPanel(root:HTMLElement){
 const el=root.querySelector<HTMLElement>('.pt-sound');if(!el||el.hidden)return;const top=root.querySelector('.pt-top')!.getBoundingClientRect();
 // The stylesheet keeps it below this line. Written only when it moves: clearing and
 // resetting it every picture left the panel on top of the strip in WebKit.
 const b=el.getBoundingClientRect(),under=b.left<top.right&&b.right>top.left?Math.ceil(top.bottom+6-root.getBoundingClientRect().top)+'px':'0px';if(el.style.getPropertyValue('--under')!==under)el.style.setProperty('--under',under);
}
/** Metres the wanted view may move in one frame and still be the same shot. */
export const NEW_SHOT=2.5;
/** The one short line under the controls. */
export function driveGauge(p:{speed:number;fork:number;tilt:number;shift:number},trimmed:boolean,assist:boolean,/** F25 jobs say what is holding the machine back: the Creep button, or the forks up */creep?:boolean):string{
 const read=[(creep?'CREEP ':p.speed>.03?'FWD ':p.speed<-.03?'REV ':'STOP ')+Math.abs(p.speed).toFixed(1)+'\u00a0m/s',(creep===false&&p.fork>.9?'FORKS UP, SLOW ':'FORKS ')+Math.max(0,p.fork-.06).toFixed(2)+'\u00a0m'];
 if(Math.abs(p.tilt)>.004)read.push('TILT '+(p.tilt>0?'BACK ':'FWD ')+Math.max(1,Math.round(Math.abs(p.tilt)*57.3))+'°');
 if(trimmed&&Math.abs(p.shift)>.004)read.push('SHIFT '+(p.shift>0?'L ':'R ')+Math.round(Math.abs(p.shift)*100)+' cm');
 if(assist)read.push('ASSIST');return read.map(t=>'<span>'+t+'</span>').join(' ');
}
