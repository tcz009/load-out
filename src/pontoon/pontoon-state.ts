export const KEY='loadout-pontoon-crew-v1';
export const MODULES=6;
export const KIT=['Access gangway','Riverside rail','Outer rail','PA system','Show lighting'] as const;
export const N=MODULES+KIT.length;
export type Phase='unload'|'platform'|'dress'|'ready'|'show'|'strike'|'dispatch'|'complete';
export type Place='truck'|'shore'|'built'|'packed';
export type PontoonState={version:1;phase:Phase;stock:Place[];mistakes:number;sent:boolean};
export function initialPontoon():PontoonState{return {version:1,phase:'unload',stock:Array.from({length:N},()=> 'truck'),mistakes:0,sent:false};}
export const label=(i:number)=>i<MODULES?'Pontoon '+(i+1):KIT[i-MODULES];
export function adjacent(a:number,b:number){return Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3))===1;}
function connected(stock:Place[]){
 const remaining=Array.from({length:MODULES},(_,i)=>i).filter(i=>stock[i]==='built');
 const reached=remaining.filter(i=>i%3===0);
 for(let k=0;k<MODULES;k++)for(const i of remaining)if(!reached.includes(i)&&reached.some(j=>adjacent(i,j)))reached.push(i);
 return remaining.every(i=>reached.includes(i));
}
const bad=(s:PontoonState)=>({...s,mistakes:s.mistakes+1});
export function unload(s:PontoonState):PontoonState{
 if(s.phase!=='unload')return s;
 const group=s.stock.flatMap((p,i)=>p==='truck'?[i]:[]).slice(0,4);
 const stock=s.stock.map((p,i)=>group.includes(i)?'shore':p);
 return {...s,stock,phase:stock.includes('truck')?'unload':'platform'};
}
export function place(s:PontoonState,i:number):PontoonState{
 if(!Number.isInteger(i)||i<0||i>=N||s.stock[i]!=='shore')return s;
 if(s.phase==='platform'){
  if(i>=MODULES)return bad(s);
  if(i%3!==0&&!s.stock.some((p,j)=>j<MODULES&&p==='built'&&adjacent(i,j)))return bad(s);
 }else if(s.phase==='dress'){
  if(i<MODULES)return bad(s);
  if(i>=9&&s.stock.slice(6,9).some(p=>p!=='built'))return bad(s);
 }else return s;
 const stock=s.stock.map((p,j)=>j===i?'built':p);
 return {...s,stock,phase:stock.every(p=>p==='built')?'ready':stock.slice(0,MODULES).every(p=>p==='built')?'dress':'platform'};
}
export function start(s:PontoonState):PontoonState{return s.phase==='ready'?{...s,phase:'show'}:s;}
export function strike(s:PontoonState):PontoonState{return s.phase==='show'?{...s,phase:'strike'}:s;}
export function pack(s:PontoonState,i:number):PontoonState{
 if(s.phase!=='strike'||!Number.isInteger(i)||i<0||i>=N||s.stock[i]!=='built')return s;
 if(i<MODULES&&s.stock.slice(MODULES).includes('built'))return bad(s);
 const stock=s.stock.map((p,j)=>j===i?'packed':p);
 if(!connected(stock))return bad(s);
 return {...s,stock,phase:stock.every(p=>p==='packed')?'dispatch':'strike'};
}
export function send(s:PontoonState):PontoonState{return s.phase==='dispatch'&&s.stock.every(p=>p==='packed')?{...s,phase:'complete',sent:true}:s;}
export function valid(x:unknown):x is PontoonState{
 if(!x||typeof x!=='object')return false;const s=x as PontoonState;
 if(s.version!==1||!Array.isArray(s.stock)||s.stock.length!==N||!Number.isSafeInteger(s.mistakes)||s.mistakes<0||typeof s.sent!=='boolean')return false;
 const st=s.stock,base=st.slice(0,MODULES),kit=st.slice(MODULES);
 if(s.sent!==(s.phase==='complete')||!connected(st))return false;
 switch(s.phase){
 case 'unload': return st.every(p=>p==='truck'||p==='shore')&&st.includes('truck');
 case 'platform': return base.every(p=>p==='shore'||p==='built')&&base.includes('shore')&&kit.every(p=>p==='shore');
 case 'dress': return base.every(p=>p==='built')&&kit.every(p=>p==='shore'||p==='built')&&kit.includes('shore')&&(!kit.slice(3).includes('built')||kit.slice(0,3).every(p=>p==='built'));
 case 'ready':case 'show':return st.every(p=>p==='built');
 case 'strike':return st.every(p=>p==='built'||p==='packed')&&st.includes('built')&&(!base.includes('packed')||kit.every(p=>p==='packed'));
 case 'dispatch':case 'complete':return st.every(p=>p==='packed');
 default:return false;
 }
}
export function load(){try{const s=JSON.parse(localStorage.getItem(KEY)??'null');return valid(s)?s:initialPontoon();}catch{return initialPontoon();}}
export function save(s:PontoonState){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{/* storage disabled */}}
