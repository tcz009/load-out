import {createKitCatalog,KIT_INVENTORY_COUNTS} from '../showroom/kit-catalog';
import {WORKSHOP_GROUPS,LED_JOBS} from '../ui/workshop-menu';
import {HELP_VIDEOS,helpVideoUrl} from '../ui/help-videos';
import {CREATIVE_BY_ID} from '../venues/creative-plan';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {JOBS_INDEX} from './jobs-index';
import {MEDIA_INDEX} from './media-index';
import {ROADMAP_INDEX} from './roadmap-index';
import './operations-index.css';

export type OpsRecord=Readonly<{id:string;title:string;category:string;description:string;source:string;status:string;related?:readonly string[];action?:string;credits?:string|number;url?:string;durationSec?:number;variants?:readonly {label:string;source:string;url?:string;durationSec?:number}[];mediaFiles?:readonly string[]}>;
type Tab='kit'|'jobs'|'sounds'|'voices'|'films'|'connections'|'roadmap';
const TABS:ReadonlyArray<{id:Tab;title:string;description:string}>= [
 {id:'kit',title:'Kit',description:'Every registered cargo item, Blueprint component and visual reference.'},
 {id:'jobs',title:'Jobs & progression',description:'Actual game modes, training, career rules, shifts and reward information.'},
 {id:'sounds',title:'Sounds',description:'Registered sound effects and audio metadata. Listen only to available game files.'},
 {id:'voices',title:'Voices',description:'Gaffer recordings, written cues and their known game connections.'},
 {id:'films',title:'Films',description:'Gaffer cut-ins, actual gameplay walkthroughs and distinctly labelled concept films.'},
 {id:'connections',title:'Connections',description:'Follow links between game modes, equipment, qualification paths and media.'},
 {id:'roadmap',title:'Roadmap',description:'Development backlog from the conversation audit. Partial and planned work is NOT additional playable content.'}
];
const PAGE_SIZE=24;
const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const normalize=(s:string)=>s.toLowerCase().trim();
const actionSet=new Set([...WORKSHOP_GROUPS.flatMap(g=>g.jobs.map(j=>j.action)),...LED_JOBS.map(j=>j.action),'nav-home','nav-career','nav-crew','nav-workshop','nav-settings','open-next','open-led-menu']);
export const allowedOpsAction=(action:string)=>actionSet.has(action);
const mediaTab=(r:OpsRecord):Tab=>/film|video/i.test(r.category)?'films':/voice|gaffer|speech|banter|written cue/i.test(r.category)?'voices':'sounds';
const entriesMatch=(r:OpsRecord,q:string)=>!q||q.split(/\s+/).every(word=>normalize([r.id,r.title,r.category,r.description,r.source,r.status,r.credits,...r.related??[]].join(' ')).includes(word));
const kitRecords=():OpsRecord[]=>createKitCatalog().map(k=>({
 id:k.key,title:k.name,category:k.family,description:k.description,source:k.modelUrl??(k.source==='reference'?'Visual reference model':'Native/procedural game art'),
 status:k.kind==='reference'?'Reference only':k.kind==='cargo'?(k.cargoContents?.length?'Packed forklift load':k.catalogOnly?'Catalogue carrier / reference':'Cargo stock'):(k.catalogOnly?'Blueprint / scenic catalogue':'Blueprint component'),
 related:[...(k.contents??[]).map(c=>c.count+' × '+c.componentId),...(k.cargoContents??[]).map(c=>c.count+' × '+c.equipmentId)],action:'open-kit-showroom',
 ...(CREATIVE_BY_ID[k.id]&&k.kind==='blueprint'?{credits:'Game hire: '+CREATIVE_BY_ID[k.id].price+' cr / item'}:k.equipment?.weightKg!==undefined?{credits:'Game item weight: '+k.equipment.weightKg+' kg'}:{})
}));
/** Local project media only. Music is deliberately metadata-only, and URLs
 * cannot navigate to a third-party origin or a non-media endpoint. */
export function opsAudioUrl(record:OpsRecord):string|undefined{
 if(!record.url||/music/i.test(record.category)||!['sounds','voices'].includes(mediaTab(record)))return;
 const raw=record.url,baseUrl=new URL(PUBLIC_BASE_URL,location.href);
 try{const u=new URL(raw,location.href);if(u.origin!==baseUrl.origin||u.username||u.password||!u.pathname.startsWith(new URL('audio/',baseUrl).pathname)||!(/\.(mp3|wav|ogg|m4a)$/i.test(u.pathname)))return;return u.href;}catch{return;}
}
function clipUrl(record:OpsRecord):string|undefined{
 if(!record.url||!/gaffer videos/i.test(record.category))return;
 try{const base=new URL(PUBLIC_BASE_URL,location.href),u=new URL(record.url,location.href);
 if(u.origin===base.origin&&['assets/characters/fullframe/','assets/characters/cinematics/'].some(path=>u.pathname.startsWith(new URL(path,base).pathname))&&/\.(mp4|webm)$/i.test(u.pathname))return u.href;
 }catch{return;}
}
function guideId(r:OpsRecord):string|undefined{
 return HELP_VIDEOS.find(v=>r.id===v.id||r.id.endsWith(':'+v.id)||r.url===helpVideoUrl(v.id,'mp4')||r.title===v.title)?.id;
}
const joinStatus=(r:OpsRecord)=>/preview|prototype|concept|planned|partial|unverified|unknown|reference|catalogue|metadata|optional|registered|legacy|inactive|fallback|text only/i.test(r.status)?'is-muted':'is-live';
export class OperationsIndex{
 readonly root:HTMLElement;
 private tab:Tab='kit';private query='';private page=0;private ac=new AbortController();
 private byTab:Record<Tab,readonly OpsRecord[]>;
 private player?:HTMLMediaElement;private previewing=false;
 private readonly list:HTMLElement;private readonly search:HTMLInputElement;
 constructor(host:HTMLElement,private opts:{onExit:()=>void;onAction:(action:string)=>void;onGuide:(id?:string)=>void;onAudio:(active:boolean)=>void;audioVolume:(kind:'sound'|'voice')=>number}){
 const kit=kitRecords(),jobs:JOBS_INDEX_TYPE=JOBS_INDEX,media:readonly OpsRecord[]=MEDIA_INDEX;
 this.byTab={kit,jobs,roadmap:ROADMAP_INDEX,sounds:media.filter(r=>mediaTab(r)==='sounds'),voices:media.filter(r=>mediaTab(r)==='voices'),films:media.filter(r=>mediaTab(r)==='films'),connections:[...jobs,...media,...kit].filter(r=>Boolean(r.related?.length)||/connection|progression|reward/i.test(r.category))};
 this.root=document.createElement('section');this.root.className='ops-manual';this.root.dataset.testid='ops-manual';
 this.root.innerHTML=`<header class="ops-head"><div><small>LOAD OUT / CREW WORKSHOP</small><h2>Operations Manual</h2><p>Your complete game index · read-only reference</p></div><button type="button" data-ops="exit" class="ops-exit" aria-label="Close operations manual">Back</button></header>
 <div class="ops-tools"><div class="ops-summary"><div><strong>${KIT_INVENTORY_COUNTS.cargo+KIT_INVENTORY_COUNTS.blueprint+KIT_INVENTORY_COUNTS.references}</strong><span>Kit records</span></div><div><strong>${jobs.length}</strong><span>Jobs &amp; rules</span></div><div><strong>${media.length}</strong><span>Media records</span></div></div>
 <div class="ops-search"><label for="ops-query">Search the index</label><div><input id="ops-query" data-testid="ops-search" type="search" placeholder="Try barriers, overtime, drone…" autocomplete="off"><button type="button" data-ops="clear">Clear</button></div></div>
 <nav class="ops-tabs" aria-label="Index sections">${TABS.map(t=>`<button type="button" data-ops="tab" data-id="${t.id}" aria-pressed="${t.id===this.tab}" aria-label="${esc(t.title)}"><span>${esc(t.id==='jobs'?'Jobs':t.id==='connections'?'Links':t.title)}</span><b data-ops-count="${t.id}">0</b></button>`).join('')}</nav>
 </div><aside class="ops-player" data-ops-player hidden aria-label="Audio preview"></aside><main class="ops-list" data-ops-list tabindex="0" aria-label="Index results"></main>`;
 this.list=this.root.querySelector('[data-ops-list]')!;this.search=this.root.querySelector('input')!;
 host.append(this.root);
 this.root.addEventListener('click',this.click,{signal:this.ac.signal});
 this.search.addEventListener('input',()=>{this.query=this.search.value;this.page=0;this.render();},{signal:this.ac.signal});
 this.root.addEventListener('keydown',this.keydown,{signal:this.ac.signal});
 this.render();
 }
 private records(tab=this.tab){return this.byTab[tab].filter(r=>entriesMatch(r,normalize(this.query)));}
 private render(){
 const rows=this.records(),meta=TABS.find(t=>t.id===this.tab)!;
 for(const t of TABS){const b=this.root.querySelector<HTMLElement>('[data-ops-count="'+t.id+'"]')!;b.textContent=String(this.records(t.id).length);b.parentElement!.setAttribute('aria-pressed',String(t.id===this.tab));}
 const pageStart=this.page*PAGE_SIZE;
 const list=rows.slice(pageStart,pageStart+PAGE_SIZE);
 const shortcut=this.tab==='kit'?'<button data-ops="shortcut" data-id="open-kit-showroom">Open Kit Showroom · 3D inventory →</button>':this.tab==='films'?'<button data-ops="guide">Open Help video library →</button>':this.tab==='jobs'?'<button data-ops="shortcut" data-id="nav-career">Career ledger →</button>':'';
 this.list.innerHTML=`<section class="ops-results-head"><div><h3>${esc(meta.title)}</h3><p>${esc(meta.description)}</p></div>${shortcut}<p class="ops-result-count" role="status">${rows.length?esc(pageStart+1)+'–'+esc(Math.min(rows.length,pageStart+PAGE_SIZE))+' of '+esc(rows.length):'No matching records'}${this.query?' · '+esc(this.query):''}</p></section>
 ${this.tab==='connections'?'<p class="ops-note">Connections are documented game relationships, not claims of additional playable jobs. Select a linked title to look it up.</p>':this.tab==='roadmap'?'<p class="ops-note">24 December stocktake. P1 = improve first; P2 = next. These are development ideas and partial features, not completed jobs or committed release dates.</p>':''}
 ${list.length?`<div class="ops-cards">${list.map((r,i)=>this.card(r,pageStart+i)).join('')}</div>`:'<div class="ops-empty"><strong>No matches</strong><p>Try another term or switch sections; counts reflect your search.</p></div>'}
 ${rows.length>PAGE_SIZE?`<div class="ops-pagination"><button data-ops="prev" ${this.page===0?'disabled':''}>‹ Previous</button><span>Page ${this.page+1} of ${Math.ceil(rows.length/PAGE_SIZE)}</span><button data-ops="next" ${pageStart+PAGE_SIZE>=rows.length?'disabled':''}>Next ›</button></div>`:''}<div class="ops-exports"><span>Full index · no personal data</span><button data-ops="export-json">Download JSON</button><button data-ops="export-csv">Download CSV</button></div><p class="ops-foot">Registered game content and documented connections. A registered asset is not automatically a playable job or proof of a live hook. Game points and credits are fictional. No save data is changed here.</p>`;
 this.list.scrollTop=0;
 }
 private card(r:OpsRecord,index:number){
 const audio=opsAudioUrl(r),guide=guideId(r),clip=clipUrl(r);
 const action=r.action&&allowedOpsAction(r.action)?r.action:undefined;
 const buttons=[action?`<button data-ops="action" data-row="${index}">${r.action==='open-kit-showroom'?'Inspect kit':'Open game section'} →</button>`:'',audio?`<button data-ops="audio" data-row="${index}">Listen ▷</button>`:'',guide?`<button data-ops="film" data-row="${index}">Open film ▷</button>`:'',clip?`<button data-ops="clip" data-row="${index}">View silent clip ▷</button>`:''].filter(Boolean).join('');
 const related=r.related??[];const technical=(s:string)=>/^(src|public|tests|docs|scripts)\//.test(s);const rel=related.map((s,i)=>technical(s)?'':`<button data-ops="related" data-row="${index}" data-index="${i}">${esc(s)}</button>`).join('');const refs=related.filter(technical);
 return `<article class="ops-card"><div class="ops-card-top"><span class="ops-category">${esc(r.category)}</span><span class="ops-status ${joinStatus(r)}">${esc(r.status)}</span></div><h4>${esc(r.title)}</h4><p>${esc(r.description)}</p>${r.credits!==undefined?`<div class="ops-credits">${typeof r.credits==='number'?'Registered credits: '+esc(r.credits):esc(r.credits)}</div>`:''}${r.variants?.length?`<small class="ops-variants">${r.variants.length} registered takes / formats${r.durationSec?' · '+esc(r.durationSec.toFixed(1))+' s':''}</small>`:''}${buttons?`<div class="ops-card-action">${buttons}</div>`:''}${rel?`<div class="ops-related"><small>Links &amp; related</small>${rel}</div>`:''}<details class="ops-source"><summary>Source &amp; ID${refs.length?' · '+refs.length+' refs':''}</summary><p>${esc(r.source)}</p><code>${esc(r.id)}</code>${refs.length?`<ul>${refs.map(s=>`<li>${esc(s)}</li>`).join('')}</ul>`:''}</details></article>`;
 }
 private findRelated(value:string){
 const q=normalize(value).replace(/^\d+\s*×\s*/,'');
 for(const t of TABS.filter(t=>t.id!=='connections')){
  const hit=this.byTab[t.id].find(r=>normalize(r.id)===q||normalize(r.title)===q||normalize(r.id.split(':').at(-1)??'')===q);
  if(hit){this.tab=t.id;this.query=hit.title;this.search.value=this.query;this.page=0;this.render();return;}
 }
 this.query=value;this.search.value=value;this.page=0;const t=TABS.find(t=>t.id!=='connections'&&this.records(t.id).length);if(t)this.tab=t.id;this.render();
 }
 private click=(event:MouseEvent)=>{
 const button=(event.target as HTMLElement|null)?.closest<HTMLButtonElement>('button[data-ops]');if(!button||button.disabled)return;
 const command=button.dataset.ops,id=button.dataset.id;const row=this.records()[Number(button.dataset.row)];
 switch(command){
 case 'exit':this.opts.onExit();return;
 case 'clear':this.query='';this.search.value='';this.page=0;this.render();this.search.focus();return;
 case 'tab':if(TABS.some(t=>t.id===id)){this.stopAudio();this.tab=id as Tab;this.page=0;this.render();}return;
 case 'prev':this.page=Math.max(0,this.page-1);this.render();this.list.focus({preventScroll:true});return;
 case 'next':this.page++;this.render();this.list.focus({preventScroll:true});return;
 case 'shortcut':if(id&&allowedOpsAction(id))this.opts.onAction(id);return;
 case 'guide':this.opts.onGuide();return;
 case 'action':if(row?.action&&allowedOpsAction(row.action))this.opts.onAction(row.action);return;
 case 'film':if(row){const guide=guideId(row);if(guide)this.opts.onGuide(guide);}return;
 case 'audio':if(row)this.openAudio(row);return;
 case 'clip':if(row)this.openAudio(row,true);return;
 case 'export-json':this.exportIndex('json');return;
 case 'export-csv':this.exportIndex('csv');return;
 case 'related':if(row){const s=row.related?.[Number(button.dataset.index)];if(s)this.findRelated(s);}return;
 case 'stop-audio':this.stopAudio();return;
 }
 }
 private exportIndex(format:'json'|'csv'){
 const rows=[...this.byTab.kit,...this.byTab.jobs,...this.byTab.sounds,...this.byTab.voices,...this.byTab.films,...this.byTab.roadmap];
 const fields=['id','title','category','description','source','status','related','action','credits','url','durationSec','mediaFiles','variants'] as const;
 const cell=(value:unknown)=>{let text=Array.isArray(value)?(value.some(v=>typeof v==='object')?JSON.stringify(value):value.join(' | ')):String(value??'');if(/^[=+@-]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 const content=format==='json'?JSON.stringify({title:'LOAD OUT Operations Manual',records:rows},null,2):[fields.join(','),...rows.map(r=>fields.map(k=>cell(r[k])).join(','))].join('\r\n');
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:format==='json'?'application/json;charset=utf-8':'text/csv;charset=utf-8'}));link.href=url;link.download='load-out-operations-index.'+format;this.root.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 private openAudio(record:OpsRecord,video=false){
 const resolve=video?clipUrl:opsAudioUrl,url=resolve(record);if(!url)return;
 this.stopAudio();this.previewing=true;this.opts.onAudio(true);
 const player=document.createElement(video?'video':'audio');player.controls=true;player.preload='metadata';player.setAttribute('aria-label',record.title+' media preview');
 player.volume=Math.max(0,Math.min(1,this.opts.audioVolume(mediaTab(record)==='voices'?'voice':'sound')));
 if(player instanceof HTMLVideoElement){player.playsInline=true;player.muted=true;}
 const panel=this.root.querySelector<HTMLElement>('[data-ops-player]')!;
 panel.innerHTML=`<div><strong>${esc(record.title)}</strong><button data-ops="stop-audio">Close player</button></div><p role="status">${video?'Silent game cut-in. Press play to view.':player.volume===0?'Preview respects muted game settings.':'Press play to listen. Game audio is paused while this player is open.'}</p>`;
 const variants=(record.variants??[]).flatMap(v=>{const u=resolve({...record,url:v.url});return u?[{label:v.label,url:u}]:[];});
 if(variants.length>1){const label=document.createElement('label');label.textContent='Take / format ';const select=document.createElement('select');select.setAttribute('aria-label','Select media take or format');for(const v of variants){const option=document.createElement('option');option.value=v.url;option.textContent=v.label;select.append(option);}select.value=url;select.addEventListener('change',()=>{player.pause();player.src=select.value;player.load();},{signal:this.ac.signal});label.append(select);panel.append(label);}
 player.addEventListener('error',()=>{panel.querySelector('p')!.textContent='Media unavailable in this build or connection.';},{signal:this.ac.signal});
 panel.append(player);panel.hidden=false;player.src=url;this.player=player;
 }
 private stopAudio(){if(this.player){this.player.pause();this.player.removeAttribute('src');this.player.load();this.player=undefined;}const panel=this.root.querySelector<HTMLElement>('[data-ops-player]')!;panel.hidden=true;panel.replaceChildren();if(this.previewing){this.previewing=false;this.opts.onAudio(false);}}
 private keydown=(event:KeyboardEvent)=>{
 if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.opts.onExit();return;}
 if(event.key!=='Tab')return;
 const focusable=[...this.root.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,audio[controls],video[controls],summary,[tabindex="0"]')].filter(e=>e.getClientRects().length>0);
 if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1)!;
 if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
 };
 destroy(){this.stopAudio();this.ac.abort();this.root.remove();}
}
type JOBS_INDEX_TYPE=readonly OpsRecord[];
