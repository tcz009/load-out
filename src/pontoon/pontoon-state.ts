import { hasPreviewCompletion, retainPreviewCompletion } from '../game/preview-completion';
export const KEY='loadout-pontoon-crew-v1';
const ACTIVE_KEY='loadout-pontoon-active-variant-v1';
export const MODULES=6;
export const KIT=['Access gangway','Riverside rail','Outer rail','PA system','Show lighting'] as const;
export const N=MODULES+KIT.length;
export const PONTOON_VARIANTS=[
 {id:'classic',name:'Riverside Live',detail:'Original six-float platform and three deliveries.'},
 {id:'single-quay',name:'Single quay access',detail:'One marked access bay. Select the scheduled load, and build and recover a continuous route from that bay.'},
 {id:'night-turnaround',name:'Night turnaround',detail:'Alternate numbered plan and split four-way delivery. Finish the show and return each tagged load in its dispatch order.'}
] as const;
export type PontoonVariant=typeof PONTOON_VARIANTS[number]['id'];
export const isPontoonVariant=(x:unknown):x is PontoonVariant=>PONTOON_VARIANTS.some(v=>v.id===x);
export type Phase='unload'|'platform'|'dress'|'ready'|'show'|'strike'|'dispatch'|'complete';
export type Place='truck'|'shore'|'built'|'packed';
export type PontoonState={version:1;phase:Phase;stock:Place[];mistakes:number;sent:boolean;variant?:Exclude<PontoonVariant,'classic'>;sentBatches?:number[]};
export const variantOf=(s:PontoonState):PontoonVariant=>s.variant??'classic';
export function initialPontoon(variant:PontoonVariant='classic'):PontoonState{return {version:1,phase:'unload',stock:Array.from({length:N},()=> 'truck'),mistakes:0,sent:false,...(variant==='classic'?{}:{variant,sentBatches:[]})};}
export const label=(i:number)=>i<MODULES?'Pontoon '+(i+1):KIT[i-MODULES];
/** Grid ordinal per numbered game float. Night layout swaps numbered rows,
 * keeping the same freestanding scene footprint and exact six-piece stock. */
export const slotOf=(i:number,variant:PontoonVariant='classic')=>variant==='night-turnaround'?[3,0,4,1,5,2][i]:i;
export const accessSlots=(variant:PontoonVariant='classic')=>variant==='single-quay'?[0]:variant==='night-turnaround'?[1]:[0,3];
export function adjacent(a:number,b:number,variant:PontoonVariant='classic'){const x=slotOf(a,variant),y=slotOf(b,variant);return Math.abs(x%3-y%3)+Math.abs(Math.floor(x/3)-Math.floor(y/3))===1;}
export function batchesFor(variant:PontoonVariant):readonly (readonly number[])[]{
 return variant==='single-quay'?[[0,3,6],[1,4,7,8],[2,5,9,10]]:variant==='night-turnaround'?[[1,6,7],[3,0,8],[5,2,4],[9,10]]:[[0,1,2,3],[4,5,6,7],[8,9,10]];
}
export function nextBatch(s:PontoonState){return batchesFor(variantOf(s)).findIndex(group=>group.some(i=>s.stock[i]==='truck'));}
export function nextReturnBatch(s:PontoonState){const groups=batchesFor(variantOf(s));return groups.map((_,i)=>i).reverse().find(i=>!(s.sentBatches??[]).includes(i));}
function connected(stock:Place[],variant:PontoonVariant){
 const remaining=Array.from({length:MODULES},(_,i)=>i).filter(i=>stock[i]==='built');
 const reached=remaining.filter(i=>accessSlots(variant).includes(i));
 for(let k=0;k<MODULES;k++)for(const i of remaining)if(!reached.includes(i)&&reached.some(j=>adjacent(i,j,variant)))reached.push(i);
 return remaining.every(i=>reached.includes(i));
}
const bad=(s:PontoonState)=>({...s,mistakes:s.mistakes+1});
export function unload(s:PontoonState,batch?:number):PontoonState{
 if(s.phase!=='unload')return s;
 const index=nextBatch(s),variant=variantOf(s);if(index<0)return s;
 if(variant!=='classic'&&batch!==index)return bad(s);
 const group=batchesFor(variant)[index],stock=s.stock.map((p,i)=>group.includes(i)?'shore':p);
 return {...s,stock,phase:stock.includes('truck')?'unload':'platform'};
}
export function place(s:PontoonState,i:number):PontoonState{
 if(!Number.isInteger(i)||i<0||i>=N||s.stock[i]!=='shore')return s;
 const variant=variantOf(s);
 if(s.phase==='platform'){
  if(i>=MODULES)return bad(s);
  if(!accessSlots(variant).includes(i)&&!s.stock.some((p,j)=>j<MODULES&&p==='built'&&adjacent(i,j,variant)))return bad(s);
 }else if(s.phase==='dress'){
  if(i<MODULES)return bad(s);
  if(i>=9&&s.stock.slice(6,9).some(p=>p!=='built'))return bad(s);
  if(variant==='night-turnaround'&&i===9&&s.stock[10]!=='built')return bad(s);
 }else return s;
 const stock=s.stock.map((p,j)=>j===i?'built':p);
 return {...s,stock,phase:stock.every(p=>p==='built')?'ready':stock.slice(0,MODULES).every(p=>p==='built')?'dress':'platform'};
}
export function start(s:PontoonState):PontoonState{return s.phase==='ready'?{...s,phase:'show'}:s;}
export function strike(s:PontoonState):PontoonState{return s.phase==='show'?{...s,phase:'strike'}:s;}
export function pack(s:PontoonState,i:number):PontoonState{
 if(s.phase!=='strike'||!Number.isInteger(i)||i<0||i>=N||s.stock[i]!=='built')return s;
 const variant=variantOf(s);
 if(i<MODULES&&s.stock.slice(MODULES).includes('built'))return bad(s);
 if(variant==='night-turnaround'&&i===10&&s.stock[9]==='built')return bad(s);
 const stock=s.stock.map((p,j)=>j===i?'packed':p);
 if(!connected(stock,variant))return bad(s);
 return {...s,stock,phase:stock.every(p=>p==='packed')?'dispatch':'strike'};
}
export function send(s:PontoonState,batch?:number):PontoonState{
 if(s.phase!=='dispatch'||!s.stock.every(p=>p==='packed'))return s;
 if(variantOf(s)==='classic')return {...s,phase:'complete',sent:true};
 const target=nextReturnBatch(s);if(batch!==target||target===undefined)return bad(s);
 const sentBatches=[...(s.sentBatches??[]),target],done=sentBatches.length===batchesFor(variantOf(s)).length;
 return {...s,sentBatches,phase:done?'complete':'dispatch',sent:done};
}
export function valid(x:unknown):x is PontoonState{
 if(!x||typeof x!=='object')return false;const s=x as PontoonState;
 if(s.version!==1||s.variant!==undefined&&!['single-quay','night-turnaround'].includes(s.variant)||!Array.isArray(s.stock)||s.stock.length!==N||!Number.isSafeInteger(s.mistakes)||s.mistakes<0||typeof s.sent!=='boolean')return false;
 const variant=variantOf(s),st=s.stock,base=st.slice(0,MODULES),kit=st.slice(MODULES),groups=batchesFor(variant);
 if(variant==='classic'){if(s.sentBatches!==undefined)return false;}else if(!Array.isArray(s.sentBatches)||s.sentBatches.length>groups.length||s.sentBatches.some((n,i)=>n!==groups.length-i-1)||s.phase!=='dispatch'&&s.phase!=='complete'&&s.sentBatches.length!==0||s.phase==='complete'&&s.sentBatches.length!==groups.length||s.phase==='dispatch'&&s.sentBatches.length===groups.length)return false;
 if(s.sent!==(s.phase==='complete')||!connected(st,variant))return false;
 switch(s.phase){
 case 'unload': return st.every(p=>p==='truck'||p==='shore')&&st.includes('truck')&&groups.every(group=>group.every(i=>st[i]===st[group[0]]))&&groups.every((g,i)=>st[g[0]]!=='shore'||groups.slice(0,i).every(prev=>st[prev[0]]==='shore'));
 case 'platform': return base.every(p=>p==='shore'||p==='built')&&base.includes('shore')&&kit.every(p=>p==='shore');
 case 'dress': return base.every(p=>p==='built')&&kit.every(p=>p==='shore'||p==='built')&&kit.includes('shore')&&(!kit.slice(3).includes('built')||kit.slice(0,3).every(p=>p==='built'))&&(variant!=='night-turnaround'||st[9]!=='built'||st[10]==='built');
 case 'ready':case 'show':return st.every(p=>p==='built');
 case 'strike':return st.every(p=>p==='built'||p==='packed')&&st.includes('built')&&(!base.includes('packed')||kit.every(p=>p==='packed'))&&(variant!=='night-turnaround'||st[10]!=='packed'||st[9]==='packed');
 case 'dispatch':case 'complete':return st.every(p=>p==='packed');
 default:return false;
 }
}
const keyFor=(variant:PontoonVariant)=>variant==='classic'?KEY:KEY+'-'+variant;
export function load(variant?:PontoonVariant){try{const active=localStorage.getItem(ACTIVE_KEY),selected=variant??(isPontoonVariant(active)?active:'classic');const s=JSON.parse(localStorage.getItem(keyFor(selected))??'null');return valid(s)&&variantOf(s)===selected?s:initialPontoon(selected);}catch{return initialPontoon(variant);}}
export function save(s:PontoonState){try{const variant=variantOf(s);retainPreviewCompletion(localStorage,keyFor(variant),s.phase==='complete',x=>valid(x)&&variantOf(x)===variant&&x.phase==='complete');localStorage.setItem(keyFor(variant),JSON.stringify(s));localStorage.setItem(ACTIVE_KEY,variant);}catch{/* storage disabled */}}

export function isPontoonCompleted(v:PontoonVariant, storage?:Pick<Storage,'getItem'>):boolean{try{return hasPreviewCompletion(storage??localStorage,keyFor(v),s=>valid(s)&&variantOf(s)===v&&s.phase==='complete');}catch{return false;}}
