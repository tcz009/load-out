/** A fictional stadium conversion puzzle. Tagged inventory is virtual game
 * stock, not actual stadium construction/scaffold or transport guidance. */
export const STADIUM_STOCK=[
 {id:'N1',label:'North seat bank 1 · 24 seats',kind:'seat',home:'inner'},{id:'N2',label:'North seat bank 2 · 24 seats',kind:'seat',home:'inner'},
 {id:'S1',label:'South seat bank 1 · 24 seats',kind:'seat',home:'inner'},{id:'S2',label:'South seat bank 2 · 24 seats',kind:'seat',home:'inner'},
 {id:'W1',label:'West seat bank 1 · 24 seats',kind:'seat',home:'inner'},{id:'W2',label:'West seat bank 2 · 24 seats',kind:'seat',home:'inner'},
 {id:'R1',label:'North scaffold kit',kind:'rig',home:'inner'},{id:'R2',label:'South scaffold kit',kind:'rig',home:'inner'},
 {id:'F1',label:'Football pitch kit',kind:'football',home:'field'},
 {id:'C1',label:'Concert stage pack',kind:'stage',home:'truck'},{id:'C2',label:'Concert PA / LED pack',kind:'pa',home:'truck'},
 {id:'B1',label:'Baseball infield kit',kind:'baseball',home:'truck'},{id:'B2',label:'Baseball dugout pack',kind:'dugout',home:'truck'},
 {id:'M1',label:'Motorsport scenic dirt pack',kind:'dirt',home:'truck'},{id:'M2',label:'Course marker pack',kind:'markers',home:'truck'},
] as const;
export type StockId=typeof STADIUM_STOCK[number]['id'];
export type Location='inner'|'outer'|'store'|'field'|'truck';
export const LOCATIONS:Record<Location,string>={inner:'Football position',outer:'Retracted bank',store:'Tagged stillage bay',field:'Event floor',truck:'Truck return bay'};
export type Stock=Record<StockId,Location>;
export const BASE_STOCK=Object.fromEntries(STADIUM_STOCK.map(s=>[s.id,s.home])) as Stock;
const open:Stock={...BASE_STOCK,N1:'store',N2:'store',S1:'store',S2:'store',R1:'store',R2:'store',F1:'truck'};
const concert:Stock={...open,C1:'field',C2:'field'};
const baseball:Stock={...open,W1:'outer',W2:'outer',B1:'field',B2:'field'};
const monster:Stock={...open,W1:'outer',W2:'outer',M1:'field',M2:'field'};
const athletics:Stock={...open,W1:'outer',W2:'outer'};
export const STADIUM_STAGES=[
 {id:'concert',label:'Concert load-in',brief:'Football banks out, stand kit into stillages, stage and PA/LED in. Watch the old pitch give way to the concert.',target:concert},
 {id:'baseball',label:'Baseball conversion',brief:'Return the concert stock, move the west banks to their marked outer game positions and bring in the tagged baseball kits.',target:baseball},
 {id:'monster',label:'Monster trucks',brief:'Return the baseball kits, then place the fictional dirt course and marker packs. Reveal the arena.',target:monster},
 {id:'athletics',label:'Athletics meet',brief:'Return the motorsport packs to reveal the running track with the banks out. Confirm the clear game plan.',target:athletics},
 {id:'football',label:'Football returns',brief:'Recover every stored bank and scaffold kit, move the west banks home and bring back the marked pitch kit.',target:BASE_STOCK},
] as const;
type Move={id:StockId,to:Location};
export type StadiumState={version:1;stage:number;stock:Stock;mode:'build'|'show'|'complete';moves:Move[];history:{moves:Move[];errors:number;assists:number;score:number}[];errors:number;assists:number};
export const STADIUM_KEY='loadout.stadium-summer.v1';
export function initialStadium():StadiumState{return {version:1,stage:0,stock:{...BASE_STOCK},mode:'build',moves:[],history:[],errors:0,assists:0};}
const score=(errors:number,assists:number)=>Math.max(1,100-errors*8-assists*3);
export function availableMoves(s:StadiumState):Move[]{
 if(s.mode!=='build')return [];
 const target=STADIUM_STAGES[s.stage].target;
 const remaining=STADIUM_STOCK.filter(k=>s.stock[k.id]!==target[k.id]).map(k=>({id:k.id,to:target[k.id]}));
 // Clear old event-floor stock before introducing replacements. Other bank moves
 // can be completed in any order; this is a fictional puzzle rule.
 const clearing=remaining.filter(m=>s.stock[m.id]==='field'&&m.to==='truck');
 return clearing.length?clearing:remaining;
}
export function stageReady(s:StadiumState){return s.mode==='build'&&availableMoves(s).length===0;}
export function moveStock(s:StadiumState,id:StockId,to:Location,assist=false):StadiumState{
 if(s.mode!=='build'||!STADIUM_STOCK.some(k=>k.id===id)||!Object.hasOwn(LOCATIONS,to))return s;
 if(!availableMoves(s).some(m=>m.id===id&&m.to===to))return {...s,errors:Math.min(999,s.errors+1)};
 return {...s,stock:{...s.stock,[id]:to},moves:[...s.moves,{id,to}],assists:s.assists+(assist?1:0)};
}
export function confirmStage(s:StadiumState):StadiumState{
 if(!stageReady(s))return s;
 return {...s,mode:'show'};
}
export function nextStage(s:StadiumState):StadiumState{
 if(s.mode!=='show')return s;
 const history=[...s.history,{moves:s.moves,errors:s.errors,assists:s.assists,score:score(s.errors,s.assists)}];
 return s.stage===STADIUM_STAGES.length-1?{...s,history,mode:'complete'}:{...s,stage:s.stage+1,mode:'build',moves:[],history,errors:0,assists:0};
}
export const stageScore=(s:StadiumState)=>score(s.errors,s.assists);
export function summerScore(s:StadiumState){return s.history.length?Math.round(s.history.reduce((n,h)=>n+h.score,0)/s.history.length):0;}
/** Rebuild exact installed stock from bounded move history; ignore derived
 * serialized scores and stock. Existing other game saves remain untouched. */
export function normalizeStadium(raw:unknown):StadiumState{
 const reset=initialStadium();if(!raw||typeof raw!=='object')return reset;
 const r=raw as StadiumState,validCount=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=999;
 if(r.version!==1||!Array.isArray(r.history)||r.history.length>5||!Array.isArray(r.moves)||!['build','show','complete'].includes(r.mode))return reset;
 let s=reset;
 const replay=(moves:Move[],errors:number,assists:number)=>{
  if(!Array.isArray(moves)||moves.length>STADIUM_STOCK.length||!validCount(errors)||!validCount(assists)||assists>moves.length)return false;
  for(const m of moves){if(!m||!availableMoves(s).some(v=>v.id===m.id&&v.to===m.to))return false;s=moveStock(s,m.id,m.to);}
  s={...s,errors,assists};return true;
 };
 for(const h of r.history){if(!h||!replay(h.moves,h.errors,h.assists)||!stageReady(s))return reset;s=nextStage(confirmStage(s));}
 if(s.mode==='complete')return r.mode==='complete'?s:reset;
 if(r.stage!==s.stage||r.mode==='complete'||!replay(r.moves,r.errors,r.assists))return reset;
 if(r.mode==='show'){if(!stageReady(s))return reset;s=confirmStage(s);}
 return s;
}
export function readStadium(storage:Pick<Storage,'getItem'>=localStorage){try{return normalizeStadium(JSON.parse(storage.getItem(STADIUM_KEY)||'null'));}catch{return initialStadium();}}
export function saveStadium(s:StadiumState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(STADIUM_KEY,JSON.stringify(s));return true;}catch{return false;}}
