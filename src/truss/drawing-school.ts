import { BARRIER_ANGLE_STEP } from '../barrier/pit-placement';
import { COMPONENTS, getComponent, orientationCount, PALETTE_GROUPS } from './components';
import { keyOfCanonical, placementExtent } from './placement';
import { roomFootprint, roomKitFor, roomPiecePose, roomPlacementError, roomPreset, historicalPrintworks, isDrumsheds } from './room-blueprint';
import { gameDrawingPack } from './blueprint-paper';
import { drawingSheetSvg, equipmentCsv, equipmentList, dimensionsOf } from './drawings';
import { validateDesign, type DesignDef } from './studio';
import type { ConstructionEngine } from './engine';
import type { PlacedPiece } from './types';
import { CREATIVE_BY_ID } from '../venues/creative-plan';
import './drawing-school.css';
import './blueprint-steps.css';

const esc=(v:unknown)=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export const drawingDistance=(a:readonly [number,number],b:readonly [number,number])=>Math.hypot(a[0]-b[0],a[1]-b[1])*.5;
export function drawingPlacement(engine:ConstructionEngine,design:DesignDef,id:string,x:number,z:number,y:number,rotation:number):{piece?:PlacedPiece;error?:string}{
 const comp=getComponent(id),g=design.grid;
 if(!comp||![x,z,y,rotation].every(Number.isInteger)||x<0||z<0||y<0||x>=g.width||z>=g.depth||y>=g.height)return {error:'Choose a grid point inside the drawing.'};
 const room=roomPreset(design.tags);
 if(room&&roomKitFor(room).includes(id)){
  const p=roomPiecePose(id,x,z,rotation%orientationCount(comp.orientationMode),engine.pieces,room);
  const issue=roomPlacementError(p,engine.pieces,g,room);
  if(issue)return {error:issue};
  const check=engine.check(p);
  return check.ok&&check.placement?{piece:check.placement}:{error:'That part cannot be placed there.'};
 }
 // Exact drawing coordinates only. Never silently snap to another position/elevation.
 const candidates=engine.getCandidates(id).filter(c=>c.placement.anchor[0]===x&&c.placement.anchor[1]===y&&c.placement.anchor[2]===z);
 if(!candidates.length)return {error:engine.explainNoPlacement(id,[x,y,z])+' Check the elevation and connection position.'};
 return {piece:candidates[((rotation%candidates.length)+candidates.length)%candidates.length].placement};
}
export function drawingRect(p:PlacedPiece){
 const r=roomFootprint(p);
 if(r)return {x:r.left*2,z:r.near*2,w:(r.right-r.left)*2,h:(r.far-r.near)*2};
 const c=getComponent(p.componentId);if(!c)return {x:p.anchor[0]-.3,z:p.anchor[2]-.3,w:.6,h:.6};
 const e=placementExtent(c,p),w=Math.max(.65,e.max[0]-e.min[0]),h=Math.max(.65,e.max[2]-e.min[2]);
 return {x:(e.min[0]+e.max[0]-w)/2,z:(e.min[2]+e.max[2]-h)/2,w,h};
}
const colour=(group:string)=>({lighting:'#f2b94b',audio:'#8ed6f5',stage:'#f4a77a',room:'#bce2a0',sitekit:'#f5cf69',support:'#ccd6e5',box:'#cbdbe7',rigging:'#d1b8e7'} as Record<string,string>)[group]??'#c4d2e3';
type Host={
 root:HTMLElement;design:()=>DesignDef;engine:()=>ConstructionEngine;place:(p:PlacedPiece)=>boolean;
 select:(key:string|null)=>void;rotate:()=>void;remove:()=>void;undo:()=>void;redo:()=>void;
 save:()=>boolean;rename:(name:string)=>void;annotate:(notes:string)=>void;
 /** The shared step bar, and what each step does. `buildIt` says why when it cannot. */
 steps:()=>string;designIt:()=>void;tryIt:()=>void;buildIt:()=>string|null;takeIt:()=>void;download:(file:string,data:string,mime:string)=>void;close:()=>void;
};
export class DrawingSchool {
 readonly el=document.createElement('section');
 private id='';private y=0;private rotation=0;private layer='all';private labels=true;private zoom=1;private selected:string|null=null;
 private mode:'place'|'select'|'measure'='place';private measure:Array<[number,number]>=[];private message='Choose kit, then a grid point. Every square is 0.5 m.';
 private x=2;private z=2;private measured=false;private placed=false;private saved=false;private scroll:HTMLElement;private resize:ResizeObserver;
 constructor(private h:Host){
  this.el.className='tm-drawing-school';this.el.setAttribute('role','dialog');this.el.setAttribute('aria-label','Blueprint Drawing School');this.el.setAttribute('aria-modal','true');this.el.dataset.testid='truss-drawing-school';
  const d=h.design(),room=roomPreset(d.tags);this.id=room?roomKitFor(room)[0]:'base-plate';
  this.el.innerHTML=`<header class="ds-header"><div><small>LOAD OUT · BLUEPRINT SCHOOL</small><h2>Drawing desk</h2></div><div class="ds-steps"></div><button data-ds="close" data-testid="drawing-close">3D view →</button></header>
   <div class="ds-workspace"><aside class="ds-controls"><div class="ds-lesson"></div><label>Drawing name<input data-ds-input="name" data-testid="drawing-name" maxlength="60" value="${esc(d.name)}"></label><label>Kit to draw<select data-ds-input="kit" data-testid="drawing-kit"></select></label>
    <div class="ds-row"><label>Elevation (m)<select data-ds-input="height" data-testid="drawing-height"></select></label><label>Orientation<button data-ds="turn" data-testid="drawing-turn">Turn option 1</button></label></div>
    <div class="ds-row"><label>X (m)<input data-ds-input="x" data-testid="drawing-x" type="number" min="0" step=".5" value="1"></label><label>Z (m)<input data-ds-input="z" data-testid="drawing-z" type="number" min="0" step=".5" value="1"></label><button data-ds="place" data-testid="drawing-place">Place</button></div>
    <div class="ds-row ds-modes"><button data-ds="mode" data-mode="place">Draw kit</button><button data-ds="mode" data-mode="select">Select</button><button data-ds="mode" data-mode="measure" data-testid="drawing-measure">Measure</button></div>
    <label>Drawing layer<select data-ds-input="layer"><option value="all">All kit</option>${PALETTE_GROUPS.map(g=>`<option value="${g.id}">${esc(g.label)}</option>`).join('')}</select></label>
    <div class="ds-row"><button data-ds="labels">Labels</button><button data-ds="zoom-out">−</button><button data-ds="zoom-in">＋</button><button data-ds="fit">Fit</button></div>
    <div class="ds-row"><button data-ds="undo">Undo</button><button data-ds="redo">Redo</button><button data-ds="delete" data-testid="drawing-delete">Delete</button></div>
   </aside><main class="ds-paper"><div class="ds-sheet-head"><strong></strong><span></span></div><div class="ds-scroll"></div><div class="ds-caption" role="status" aria-live="polite"></div></main>
   <aside class="ds-summary"><h3>Kit schedule</h3><div class="ds-quantity"></div><div class="ds-equipment"></div><div class="ds-validation"></div><label class="ds-notes">Crew notes (game only)<textarea data-ds-input="notes" data-testid="drawing-notes" maxlength="1200" rows="3" placeholder="Write notes for your virtual crew">${esc(d.drawingNotes??'')}</textarea></label></aside></div>
   <footer class="ds-footer"><span>Game drawings only · not certified construction plans</span><div><button data-ds="save" data-testid="drawing-save">Save design</button><button data-ds="more" data-testid="drawing-more" aria-expanded="false">More ▾</button><button class="ds-more" hidden data-ds="pack" data-testid="drawing-pack">Print the plan</button><button class="ds-more" hidden data-ds="svg" data-testid="drawing-svg">Save as picture</button><button class="ds-more" hidden data-ds="csv">Kit list</button></div></footer>`;
  this.scroll=this.el.querySelector('.ds-scroll')!;
  this.el.addEventListener('click',this.click);
  this.el.addEventListener('input',this.coordinateInput);
  this.el.addEventListener('change',this.change);
  this.el.addEventListener('keydown',this.keydown);
  const allowed=room?new Set(roomKitFor(room)):null;
  const kit=this.el.querySelector<HTMLSelectElement>('[data-ds-input=kit]')!;
  for(const group of PALETTE_GROUPS){
   const parts=COMPONENTS.filter(c=>allowed?allowed.has(c.id):c.paletteGroup===group.id&&(!['festival','showkit','dressing','room'].includes(c.paletteGroup)||c.id==='room-trestle-table'));
   const filtered=allowed?parts.filter(c=>c.paletteGroup===group.id):parts;
   if(!filtered.length)continue;
   const opt=document.createElement('optgroup');opt.label=group.label;
   for(const p of filtered){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;opt.append(o);}
   kit.append(opt);
  }
  kit.value=this.id;
  this.el.querySelector('[data-ds-input=height]')!.innerHTML=Array.from({length:d.grid.height},(_,i)=>`<option value="${i}">${(i*.5).toFixed(1)}</option>`).join('');
  h.root.classList.add('ds-open');h.root.append(this.el);this.resize=new ResizeObserver(()=>this.fitPlan());this.resize.observe(this.scroll);this.refresh();this.el.querySelector<HTMLButtonElement>('[data-ds=close]')!.focus();
 }
 dispose(){this.resize.disconnect();this.el.remove();this.h.root.classList.remove('ds-open');}
 private fitPlan(){const svg=this.scroll.querySelector<SVGSVGElement>('svg.ds-plan');if(!svg)return;const g=this.h.design().grid,w=this.scroll.clientWidth,h=this.scroll.clientHeight;if(w&&h){svg.style.width=Math.floor(Math.min(w,h*(g.width+3)/(g.depth+3))*this.zoom)+'px';svg.style.marginInline=this.zoom===1?'auto':'0';}}
 private keydown=(e:KeyboardEvent)=>{if(e.key==='Tab'){const buttons=[...this.el.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,[tabindex="0"]')];const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};
 private coordinateInput=(e:Event)=>{
  const t=e.target as HTMLInputElement;
  if(t.dataset.dsInput==='x')this.x=Math.round(t.valueAsNumber*2);
  else if(t.dataset.dsInput==='z')this.z=Math.round(t.valueAsNumber*2);
  else if(t.dataset.dsInput==='notes'){this.h.annotate(t.value);this.saved=false;}
 };
 private change=(e:Event)=>{
  const t=e.target as HTMLInputElement;
  switch(t.dataset.dsInput){case 'name':this.h.rename(t.value);this.saved=false;break;case 'kit':if(this.id!==t.value){this.id=t.value;this.rotation=0;}this.mode='place';this.message='Select an anchor on the grid, or type X and Z.';break;
   case 'height':this.y=Number(t.value);this.rotation=0;break;case 'layer':this.layer=t.value;break;
   case 'x':case 'z':this.coordinateInput(e);if(Number.isFinite(t.valueAsNumber))t.value=String(Math.round(t.valueAsNumber*2)*.5);return;default:return;}
  this.refresh();
 };
 private click=(e:MouseEvent)=>{
  const target=e.target as Element,b=target.closest<HTMLElement>('[data-ds]');
  if(b){
   switch(b.dataset.ds){
    case 'close':this.h.close();return;case 'mode':this.mode=b.dataset.mode as typeof this.mode;this.selected=null;this.h.select(null);this.message=this.mode==='measure'?'Tap two grid points to measure their distance.':this.mode==='select'?'Tap a placed symbol to edit it.':'Pick kit and a grid point.';if(this.mode==='measure')this.measure=[];break;
    case 'turn':if(this.mode==='select'&&this.selected){this.h.rotate();this.selected=null;this.h.select(null);}else this.rotation=(this.rotation+1)%orientationCount(getComponent(this.id)?.orientationMode??'cube');break;
    case 'place':{
     // Safari may dispatch the number-field change only after a button receives focus.
     // Read both live inputs instead of relying on blur order; avoid rebuilding the drawing during blur.
     const x=this.el.querySelector<HTMLInputElement>('[data-ds-input=x]')!,z=this.el.querySelector<HTMLInputElement>('[data-ds-input=z]')!;
     this.x=Math.round(x.valueAsNumber*2);this.z=Math.round(z.valueAsNumber*2);this.mode='place';this.place(this.x,this.z);break;
    }
    case 'labels':this.labels=!this.labels;break;case 'zoom-in':this.zoom=(historicalPrintworks(roomPreset(this.h.design().tags))||isDrumsheds(roomPreset(this.h.design().tags)))?Math.min(12,this.zoom*1.6):Math.min(3,this.zoom+.5);break;case 'zoom-out':this.zoom=(historicalPrintworks(roomPreset(this.h.design().tags))||isDrumsheds(roomPreset(this.h.design().tags)))?Math.max(1,this.zoom/1.6):Math.max(1,this.zoom-.5);break;case 'fit':this.zoom=1;break;
    case 'undo':this.h.undo();this.selected=null;break;case 'redo':this.h.redo();this.selected=null;break;
    case 'delete':if(this.selected){this.h.remove();this.selected=null;this.message='Selected part removed.';}break;
    case 'save':if(this.h.save()){this.saved=true;this.message='Design saved in your Blueprint library.';}break;
    case 'pack':{const d=this.h.design(),pack=gameDrawingPack(d,this.layer,d.drawingNotes??'');
      // A self-contained vector page, downloaded on fallback. All private game
      // notes remain local; this opens only the player's own generated drawing.
      const url=URL.createObjectURL(new Blob([pack.html],{type:'text/html;charset=utf-8'}));let preview:Window|null=null;
      try{preview=window.open(url,'_blank');if(preview)preview.opener=null;}catch{preview=null;}
      if(!preview){URL.revokeObjectURL(url);this.h.download(d.id+'-A3-game-plan.html',pack.html,'text/html');this.message='Print pack downloaded. Open it and choose Print / Save as PDF.';}
      else{setTimeout(()=>URL.revokeObjectURL(url),60_000);this.message='A3 game print preview opened in a new tab.';}break;}
    case 'svg':{const d=this.h.design();const historic=historicalPrintworks(roomPreset(d.tags))||isDrumsheds(roomPreset(d.tags));
     const plan=this.scroll.querySelector<SVGSVGElement>('svg.ds-plan');
     if(historic&&plan){
      const copy=plan.cloneNode(true) as SVGSVGElement;copy.removeAttribute('style');copy.removeAttribute('class');
      copy.setAttribute('width',String((d.grid.width+3)*25));copy.setAttribute('height',String((d.grid.depth+3)*25));
      const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=d.name+' — historical dimensions, fictional event layout';copy.prepend(title);
      const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='.ds-grid{fill:none}.ds-grid .minor{stroke:#c9d6e4;stroke-width:.035}.ds-grid .major{stroke:#9eb6cb;stroke-width:.07}';copy.prepend(style);
      this.h.download(d.id+'-drawing.svg',new XMLSerializer().serializeToString(copy),'image/svg+xml');
     }else this.h.download(d.id+'-drawing.svg',drawingSheetSvg(d.pieces,d.name),'image/svg+xml');this.message='Drawing sheet exported. Open or print from a browser.';break;}
    case 'csv':{const d=this.h.design();this.h.download(d.id+'-equipment.csv',equipmentCsv(d.pieces),'text/csv');break;}
    case 'more':{const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));b.textContent=open?'Less ▴':'More ▾';this.el.querySelectorAll<HTMLElement>('.ds-more').forEach(e=>e.hidden=!open);break;}
    case 'blueprint-design':this.h.designIt();this.message='Choose kit, then a grid point. Every square is 0.5 m.';break;
    case 'blueprint-try':this.h.tryIt();if(!this.el.isConnected)return;break;
    case 'blueprint-event':this.h.takeIt();if(!this.el.isConnected)return;break;
    case 'blueprint-build':{const why=this.h.buildIt();if(!why)return;this.h.tryIt();if(!this.el.isConnected)return;this.message=why;break;}
   }
   this.refresh();return;
  }
  const svg=target.closest<SVGSVGElement>('svg.ds-plan');if(!svg)return;
  // The editable SVG uses the default xMidYMid meet viewBox. Map the
  // rendered client rectangle explicitly; Safari can retain a stale CTM
  // immediately after replacing the SVG during an orientation/mode update.
  const rect=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;
  const scale=Math.min(rect.width/vb.width,rect.height/vb.height);if(!Number.isFinite(scale)||scale<=0)return;
  const x=Math.round(vb.x+(e.clientX-rect.left-(rect.width-vb.width*scale)/2)/scale),z=Math.round(vb.y+(e.clientY-rect.top-(rect.height-vb.height*scale)/2)/scale);
  if(this.mode==='select'){
   const key=target.closest<SVGElement>('[data-piece]')?.dataset.piece??null;
   this.selected=key;this.h.select(key);this.message=key?'Selected. Turn or delete, or switch to Draw kit.':'No symbol selected.';
  }else if(this.mode==='measure'){
   if(this.measure.length===2)this.measure=[];this.measure.push([x,z]);if(this.measure.length===2){this.measured=true;this.message='Distance: '+drawingDistance(this.measure[0],this.measure[1]).toFixed(2)+' m.';}
  }else{this.x=x;this.z=z;this.place(x,z);}
  this.refresh();
 };
 private place(x:number,z:number){
  const result=drawingPlacement(this.h.engine(),this.h.design(),this.id,x,z,this.y,this.rotation);
  if(!result.piece){this.message=result.error??'Try another point.';return;}
  if(this.h.place(result.piece)){this.placed=true;this.saved=false;this.message='Placed '+getComponent(this.id)?.name+' at '+(x*.5).toFixed(1)+' m, '+(z*.5).toFixed(1)+' m.';}
 }
 private refresh(){
  const d=this.h.design(),g=d.grid,v=validateDesign(d),dim=dimensionsOf(d.pieces),eq=equipmentList(d.pieces),room=roomPreset(d.tags);
  this.el.querySelector('.ds-sheet-head strong')!.textContent=d.name;
  this.el.querySelector('.ds-sheet-head span')!.textContent='PLAN · '+(g.width*.5)+' × '+(g.depth*.5)+' m · 0.5 m grid';
  this.el.querySelector('.ds-lesson')!.innerHTML=`<b>Drawing school</b><small>${this.placed?'✓':'1.'} Place a kit symbol on the grid</small><small>${this.measured?'✓':'2.'} Measure between two points</small><small>${this.saved?'✓':'3.'} Save your design; switch to 3D</small>`;
  this.el.querySelector('.ds-caption')!.textContent=this.message;
  const hire=eq.reduce((total,l)=>total+(CREATIVE_BY_ID[l.componentId]?.price??0)*l.quantity,0);
  this.el.querySelector('.ds-quantity')!.textContent=d.pieces.length+' parts · '+dim.widthM.toFixed(1)+' × '+dim.depthM.toFixed(1)+(room?'':' × '+dim.heightM.toFixed(1))+' m · '+hire.toLocaleString('en-GB')+' game hire credits';
  this.el.querySelector('.ds-equipment')!.innerHTML=eq.map((l,i)=>`<div><span class="ds-symbol">${String(i+1).padStart(2,'0')}</span> <b>${l.quantity}×</b> ${esc(l.name)} <small>· ${(CREATIVE_BY_ID[l.componentId]?.price??0)*l.quantity}cr</small></div>`).join('')||'<small>No kit yet.</small>';
  this.el.querySelector('.ds-validation')!.textContent=v.ok?'Game layout ready.':v.errors[0]??'Draft not yet validated.';
  this.el.querySelector('.ds-steps')!.innerHTML=this.h.steps();
  this.el.querySelector<HTMLButtonElement>('[data-ds=delete]')!.disabled=!this.selected;
  this.el.querySelector<HTMLButtonElement>('[data-ds=undo]')!.disabled=!this.h.engine().canUndo;
  this.el.querySelector<HTMLButtonElement>('[data-ds=redo]')!.disabled=!this.h.engine().canRedo;
  this.el.querySelector('[data-ds=turn]')!.textContent=this.mode==='select'?'Turn selected':getComponent(this.id)?.orientationMode==='fine-yaw'?'Turn '+(this.rotation*BARRIER_ANGLE_STEP).toFixed(2)+'°':'Turn option '+(this.rotation+1);
  this.el.querySelectorAll<HTMLElement>('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===this.mode)));
  this.el.querySelector<HTMLInputElement>('[data-ds-input=x]')!.value=String(this.x*.5);
  this.el.querySelector<HTMLInputElement>('[data-ds-input=z]')!.value=String(this.z*.5);
  const paths=Array.from({length:g.width+1},(_,i)=>`<path d="M${i} 0 V${g.depth}" class="${i%2?'minor':'major'}"/>`).join('')+Array.from({length:g.depth+1},(_,i)=>`<path d="M0 ${i} H${g.width}" class="${i%2?'minor':'major'}"/>`).join('');
  const pieces=[...d.pieces].sort((a,b)=>a.anchor[1]-b.anchor[1]).map(p=>{
   const c=getComponent(p.componentId)!;if(this.layer!=='all'&&c.paletteGroup!==this.layer)return '';
   const f=drawingRect(p),key=keyOfCanonical(p),selected=key===this.selected;
   return `<g data-piece="${esc(key)}"><title>${esc(c.name)} · ${p.anchor[1]*.5} m</title>${p.componentId==='room-banquet-table'||p.componentId==='room-poseur-table'?`<ellipse cx="${f.x+f.w/2}" cy="${f.z+f.h/2}" rx="${f.w/2}" ry="${f.h/2}" fill="${colour(c.paletteGroup)}" fill-opacity=".78" stroke="${selected?'#ffce45':'#4b637d'}" stroke-width="${selected?.28:.12}"/>`:`<rect x="${f.x}" y="${f.z}" width="${f.w}" height="${f.h}" fill="${colour(c.paletteGroup)}" fill-opacity=".78" stroke="${selected?'#ffce45':'#4b637d'}" stroke-width="${selected?.28:.12}" rx=".08"/>`}${this.labels?'':`<circle cx="${p.anchor[0]}" cy="${p.anchor[2]}" r=".15" fill="#142d4d"/>`}${this.labels?`<text x="${f.x+f.w/2}" y="${f.z+f.h/2}" font-size="${Math.min(.65,f.w*.62)}" text-anchor="middle" dominant-baseline="central" fill="#16314e" font-weight="bold">${String(eq.findIndex(l=>l.componentId===p.componentId)+1).padStart(2,'0')}</text>`:''}</g>`;
  }).join('');
  const m=this.measure.length===2?`<path d="M${this.measure[0][0]} ${this.measure[0][1]} L${this.measure[1][0]} ${this.measure[1][1]}" stroke="#ec8124" stroke-width=".2" stroke-dasharray=".4 .2"/><text x="${(this.measure[0][0]+this.measure[1][0])/2}" y="${(this.measure[0][1]+this.measure[1][1])/2-.35}" text-anchor="middle" font-size=".75" fill="#a44c09" font-weight="bold">${drawingDistance(this.measure[0],this.measure[1]).toFixed(2)} m</text>`:'';
  this.scroll.innerHTML=`<svg class="ds-plan" data-testid="drawing-plan" xmlns="http://www.w3.org/2000/svg" viewBox="-1.5 -1.5 ${g.width+3} ${g.depth+3}" style="width:${this.zoom*100}%" aria-label="Editable scaled plan"><rect x="0" y="0" width="${g.width}" height="${g.depth}" fill="#f2f6fb" stroke="#7192b3" stroke-width=".17"/><g class="ds-grid">${paths}</g>${room?`<rect x="0" y="${g.depth-2}" width="${g.width}" height="2" fill="#78b6ee" opacity=".22"/>${room.aisle?`<rect x="${g.width/2-1.2}" y="6" width="2.4" height="${g.depth-6}" fill="#78b6ee" opacity=".22"/>`:''}`:''}${pieces}${m}${this.measure.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r=".25" fill="#ec8124"/>`).join('')}<g font-size=".7" fill="#3a6086"><text x="${g.width/2}" y="-0.5" text-anchor="middle">${g.width*.5} m</text><text transform="translate(-.5 ${g.depth/2}) rotate(-90)" text-anchor="middle">${g.depth*.5} m</text></g></svg>`;
  this.fitPlan();
 }
}
