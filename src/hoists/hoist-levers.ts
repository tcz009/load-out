import {leverValue,showLever} from '../plant/drive-controls';
/** One spring-back lever for each hoist, beside the shared lift lever that works
 * them all. Same feel and look as every other lever in the game; several can be
 * held at once. Keys: 1 to 4 pick a hoist and 0 all of them, then R and F. */
export class HoistLevers{
 readonly root=document.createElement('div');values:number[]=[];/** hoist the keys work: 0 is all of them */picked=0;
 private held=new Map<number,number>();private rows:{lever:HTMLElement;read:HTMLElement;text:string}[]=[];
 constructor(private onTouch:()=>void,signal:AbortSignal){
  this.root.className='th-levers';this.root.setAttribute('role','group');this.root.setAttribute('aria-label','One lever for each hoist');
  this.root.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;const el=(e.target as HTMLElement).closest<HTMLElement>('[data-hoist]');if(!el)return;e.preventDefault();e.stopPropagation();const i=Number(el.dataset.hoist);if([...this.held.values()].includes(i))return;this.held.set(e.pointerId,i);try{el.setPointerCapture(e.pointerId);}catch{/* optional */}this.pull(i,e.clientY);this.onTouch();},{signal});
  window.addEventListener('pointermove',e=>{const i=this.held.get(e.pointerId);if(i!==undefined)this.pull(i,e.clientY);},{signal});
  const up=(e:PointerEvent)=>{const i=this.held.get(e.pointerId);if(i===undefined)return;this.held.delete(e.pointerId);this.set(i,0,false);};window.addEventListener('pointerup',up,{signal});window.addEventListener('pointercancel',up,{signal});
 }
 /** As many levers as there are hoists. */
 build(count:number){
  this.clear();this.picked=0;this.values=Array(count).fill(0);this.root.innerHTML=this.values.map((_,i)=>'<div class="th-lever"><output class="th-read" aria-label="Hoist '+(i+1)+'"></output><div class="pt-mast pt-lift" data-hoist="'+i+'" role="group" aria-label="Hoist '+(i+1)+' lever. Slide up to raise, down to lower"><button type="button" tabindex="-1" aria-label="Raise hoist '+(i+1)+'">▲</button><button type="button" tabindex="-1" aria-label="Lower hoist '+(i+1)+'">▼</button><b class="pt-lever-knob" aria-hidden="true"></b></div><small>'+(i+1)+'</small></div>').join('');
  this.rows=[...this.root.children].map(r=>({lever:r.querySelector<HTMLElement>('.pt-lift')!,read:r.querySelector<HTMLElement>('.th-read')!,text:''}));this.root.style.setProperty('--n',String(count));this.pick(0);
 }
 pick(i:number){if(i>this.rows.length)return;this.picked=i;this.rows.forEach((r,k)=>r.lever.parentElement!.classList.toggle('picked',k===i-1));}
 clear=()=>{this.held.clear();this.rows.forEach((_,i)=>this.set(i,0,false));};
 /** What each hoist is doing, over its lever. */
 show(i:number,text:string,state:''|'slack'|'good'|'off'){const r=this.rows[i];if(!r)return;const key=text+state;if(r.text===key)return;r.text=key;r.read.textContent=text;r.read.dataset.state=state;}
 /** Draws a lever that something else is working. */
 mirror(i:number,v:number){const r=this.rows[i];if(r&&![...this.held.values()].includes(i))showLever(r.lever,v,Math.abs(v)>.01);}
 private pull(i:number,y:number){const r=this.rows[i].lever.getBoundingClientRect();this.set(i,leverValue(y,r.top,r.height),true);}
 private set(i:number,v:number,held:boolean){this.values[i]=v;const r=this.rows[i];if(r)showLever(r.lever,v,held);}
}
