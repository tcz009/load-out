import './panel-glass.css';
import {GlassControls} from '../plant/glass-controls';
/** The jobs that keep their controls in a panel. While you work, the picture is the whole screen and only what you
 * press stands on it, as glass; the rest of the panel is one tap away, behind Details. Before and after, and wherever
 * `live` says no, the panel is as it always was. A job switches it on with one line; nothing it draws itself is changed. */
export type PanelParts={/** is this live play? read again whenever the job's own data- attributes change */live:(d:DOMStringMap)=>boolean;
 /** the parts of the panel you work with */play:string;/** what to do now: shown while it is new, then only the title stays */words:string;/** a word of advice or a warning, solid while there is one */notes?:string;/** the job has crew buttons to fold */crew?:boolean;/** opens with the whole panel out, until something in it is pressed */brief?:boolean};
/** Where the picture is free of controls, in view pixels; the scene frames its shot in there (clear-view.ts). */
type Box=[x:number,y:number,w:number,h:number];
const EDGE=8,EASE=260;
export class PanelGlass{
 private readonly more=document.createElement('button');private readonly view:HTMLElement;private readonly panel:HTMLElement;private readonly head:HTMLElement;private box?:Box;private shape='';private raf=0;private ease=0;
 constructor(private readonly root:HTMLElement,private readonly parts:PanelParts,signal:AbortSignal){
  const d=root.dataset,find=(s:string)=>root.querySelector<HTMLElement>(s)!;this.view=find('.vt-view');this.panel=find('.vt-panel');this.head=find('.vt-head');
  for(const e of this.panel.children)(e as HTMLElement).dataset.glass=e.matches('.vt-views')?'row':e.matches(parts.play)?'play':e.matches(parts.words)?'words':parts.notes&&e.matches(parts.notes)?'note':e.matches('.pt-crew')?'crew':'more';
  root.classList.add('glass-panel');new GlassControls(root,{head:'.vt-head',solo:!parts.crew,words:parts.words.split(',').map(s=>'.vt-panel>'+s)},signal);
  Object.assign(this.more,{type:'button',className:'glass-more',textContent:'Details'});this.more.setAttribute('aria-label','Job details');(root.querySelector('.glass-crew')??this.head.firstElementChild!).after(this.more);
  this.more.addEventListener('click',()=>this.sheet(d.sheet!=='true'),{signal});this.view.addEventListener('pointerdown',()=>this.sheet(false),{signal});
  if(parts.brief)this.panel.addEventListener('click',e=>{if((e.target as Element).closest('[data-glass=play] button'))this.sheet(false);},{signal});
  this.sheet(false);
  const look=()=>{const live=String(parts.live(d));if(d.live!==live){d.live=live;this.sheet(live==='true'&&!!parts.brief);this.settle(true);}},soon=()=>this.settle();this.view.addEventListener('viewsize',()=>this.measure(),{signal});
  const state=new MutationObserver(()=>{look();soon();});state.observe(root,{attributes:true,attributeFilter:['class','data-phase','data-stage','data-mode','data-hands','data-crew','data-turn','data-crew-open','data-ready','data-finished','data-running','data-show-phase','data-film-active','data-story-phase','data-tea','data-sheet']});
  const size=new ResizeObserver(soon),inside=new MutationObserver(soon);size.observe(root);size.observe(this.head);for(const e of this.panel.querySelectorAll<HTMLElement>(':scope>:is([data-glass=play],[data-glass=note])')){size.observe(e);inside.observe(e,{childList:true,attributes:true,attributeFilter:['hidden','data-kind']});}
  signal.addEventListener('abort',()=>{state.disconnect();inside.disconnect();size.disconnect();cancelAnimationFrame(this.raf);cancelAnimationFrame(this.ease);});look();
 }
 private sheet(on:boolean){const d=this.root.dataset;if(d.sheet===String(on))return;d.sheet=String(on);this.more.setAttribute('aria-expanded',String(on));if(!on)this.panel.scrollTop=0;}
 /** Once the page has laid itself out: where do the controls stand now? `cut` goes straight there. */
 private settle(cut=false){if(cut)this.box=undefined;if(!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;this.measure();});}
 private measure(){
  const {root,view}=this,d=root.dataset;if(d.live!=='true'){cancelAnimationFrame(this.ease);if(view.dataset.clear){delete view.dataset.clear;delete d.clear;view.dispatchEvent(new Event('clearview'));}return;}
  // A turned phone is a new picture: no gliding across from the old one.
  const W=root.clientWidth,H=root.clientHeight,shape=W+'x'+H;if(shape!==this.shape){this.shape=shape;this.box=undefined;}
  const seen=(e:Element)=>{const r=e.getBoundingClientRect();return r.width&&r.height&&getComputedStyle(e).visibility!=='hidden'?r:null;},put=(k:string,n:number)=>root.style.setProperty(k,Math.round(n)+'px');
  // The camera buttons stand in the top row where there is room for them, and under it where there is not.
  const keys=[...this.head.querySelectorAll('button')].map(seen).filter(r=>r!==null),left=keys.filter(r=>r.x<W/2),right=keys.filter(r=>r.x>=W/2);
  put('--row-l',Math.max(EDGE,...left.map(r=>r.right+4)));put('--row-r',W-Math.min(W-EDGE,...right.map(r=>r.x-4)));const bottom=Math.max(EDGE,...keys.map(r=>r.bottom));put('--row-t',bottom+4);
  const row=root.querySelector('.drone-views,.pontoon-views,.stadium-views,.tour-cameras,.vt-views,.ce-tools,.rv-look'),rr=row&&seen(row),top=Math.max(bottom,rr?rr.bottom:0)+4;put('--under',top);
  if(d.sheet==='true')return;
  // Upright the controls stand along the bottom; sideways down the right, with the stick on the left.
  const wide=W>H,pads=[...this.panel.querySelectorAll(':scope>:is([data-glass=play],[data-glass=note]),.sp-stick')].map(e=>({stick:e.matches('.sp-stick'),r:seen(e)})).filter(p=>p.r);let x=0,x1=W,y1=H;
  for(const {stick,r} of pads)if(!wide)y1=Math.min(y1,r!.y-4);else if(stick)x=Math.max(x,r!.right+4);else x1=Math.min(x1,r!.x-4);
  this.go([x,top,Math.max(120,x1-x),Math.max(90,y1-top)].map(Math.round) as Box);
 }
 private go(to:Box){
  const from=this.box;this.box=to;if(from&&from.every((n,i)=>n===to[i]))return;cancelAnimationFrame(this.ease);this.root.dataset.clear=to.join();
  const set=(b:Box)=>{this.view.dataset.clear=b.join();this.view.dispatchEvent(new Event('clearview'));};
  if(!from||matchMedia('(prefers-reduced-motion:reduce)').matches){set(to);return;}
  const start=this.view.dataset.clear!.split(',').map(Number),t0=performance.now(),step=(now:number)=>{const k=Math.min(1,Math.max(0,(now-t0)/EASE)),e=k*k*(3-2*k);set(start.map((n,i)=>n+(to[i]-n)*e) as Box);if(k<1)this.ease=requestAnimationFrame(step);};this.ease=requestAnimationFrame(step);
 }
}
