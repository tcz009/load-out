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
 {id:'concert',label:'Concert load-in',brief:'Protect the pitch first with groundsheet and white flooring. Football banks out, stand kit into stillages, stage and PA/LED in. Watch the old pitch give way to the concert.',target:concert},
 {id:'baseball',label:'Baseball conversion',brief:'Return the concert stock, move the west banks to their marked outer game positions and bring in the tagged baseball kits.',target:baseball},
 {id:'monster',label:'Monster trucks',brief:'Return the baseball kits, then place the fictional dirt course and marker packs. Reveal the arena.',target:monster},
 {id:'athletics',label:'Athletics meet',brief:'Return the motorsport packs, collect the pitch protection and reveal the running track with the banks out. Confirm the clear game plan.',target:athletics},
 {id:'football',label:'Football returns',brief:'Protect the pitch again, recover every stored bank and scaffold kit, move the west banks home, restore football and uncover the pitch.',target:BASE_STOCK},
] as const;
/** Ordered fictional game checkpoints; actual site procedures are not represented. */
export const PITCH_PROTECTION_STOCK=[
 {id:'P1',label:'Groundsheet bundle'}, {id:'P2',label:'White flooring pallet batch'}
] as const;
const cover=[
 {id:'deliver-underlay',label:'Forklift delivers groundsheet bundle'},
 {id:'lay-underlay',label:'Crew lays groundsheet'},
 {id:'return-underlay-carrier',label:'Forklift returns empty carrier'},
 {id:'deliver-floor',label:'Forklift delivers white flooring'},
 {id:'lay-floor',label:'Crew lays white flooring'},
 {id:'return-floor-carrier',label:'Forklift returns empty flooring pallet'}
] as const;
const uncover=[
 {id:'lift-floor',label:'Crew lifts white flooring'},
 {id:'collect-floor',label:'Forklift collects flooring pallet'},
 {id:'lift-underlay',label:'Crew gathers groundsheet'},
 {id:'collect-underlay',label:'Forklift collects groundsheet bundle'}
] as const;
export const PITCH_ACTIONS=[...cover,...uncover,...cover,...uncover] as const;
export type PitchAction=typeof PITCH_ACTIONS[number]['id'];
export const PITCH_ROUNDS=[{id:'cover-summer',label:'Protect before summer',from:0,to:6},{id:'uncover-athletics',label:'Uncover for athletics',from:6,to:10},{id:'cover-football',label:'Protect for rebuild',from:10,to:16},{id:'uncover-football',label:'Uncover restored football',from:16,to:20}] as const;
const finalPitch=[6,6,6,10,20] as const;
export function pitchInventory(cursor:number){
 const n=cursor>=10?cursor-10:cursor;
 return {underlay:n===0||n>=10?'truck':n===1?'staged':n<9?'laid':'staged',
  flooring:n<4||n>=8?'truck':n===4||n===7?'staged':'laid',
  carrier:n===1||n===2||n===4||n===5||n===7||n===9?'pitch':'yard',
  underlayLaid:n>=2&&n<=8,whiteLaid:n>=5&&n<=6} as const;
}

type Move={id:StockId,to:Location};
export type StadiumState={version:1;stage:number;stock:Stock;mode:'build'|'show'|'complete';moves:Move[];history:{moves:Move[];errors:number;assists:number;score:number}[];errors:number;assists:number;pitchCursor:number};
export const STADIUM_KEY='loadout.stadium-summer.v1';
export function initialStadium():StadiumState{return {version:1,stage:0,stock:{...BASE_STOCK},mode:'build',moves:[],history:[],errors:0,assists:0,pitchCursor:0};}
/** Handing moves to the crew never costs anything; only a wrong move does. */
const score=(errors:number)=>Math.max(1,100-errors*8);
function stockMoves(s:StadiumState):Move[]{
 if(s.mode!=='build')return [];
 const target=STADIUM_STAGES[s.stage].target;
 const remaining=STADIUM_STOCK.filter(k=>s.stock[k.id]!==target[k.id]).map(k=>({id:k.id,to:target[k.id]}));
 // Clear old event-floor stock before introducing replacements. Other bank moves
 // can be completed in any order; this is a fictional puzzle rule.
 const clearing=remaining.filter(m=>s.stock[m.id]==='field'&&m.to==='truck');
 return clearing.length?clearing:remaining;
}
export function pitchAction(s:StadiumState){
 if(s.mode!=='build')return undefined;
 if(s.stage===0&&s.pitchCursor<6||s.stage===3&&!stockMoves(s).length&&s.pitchCursor<10||s.stage===4&&(s.pitchCursor<16||!stockMoves(s).length&&s.pitchCursor<20))return PITCH_ACTIONS[s.pitchCursor];
 return undefined;
}
export function movePitch(s:StadiumState,id:PitchAction):StadiumState{
 const expected=pitchAction(s);if(!expected||!PITCH_ACTIONS.some(a=>a.id===id))return s;
 return expected.id!==id?{...s,errors:Math.min(999,s.errors+1)}:{...s,pitchCursor:s.pitchCursor+1};
}
export function availableMoves(s:StadiumState):Move[]{return pitchAction(s)?[]:stockMoves(s);}
export function stageReady(s:StadiumState){return s.mode==='build'&&!pitchAction(s)&&stockMoves(s).length===0&&s.pitchCursor===finalPitch[s.stage];}

export function moveStock(s:StadiumState,id:StockId,to:Location,assist=false):StadiumState{
 if(s.mode!=='build'||!STADIUM_STOCK.some(k=>k.id===id)||!Object.hasOwn(LOCATIONS,to))return s;
 if(!availableMoves(s).some(m=>m.id===id&&m.to===to))return {...s,errors:Math.min(999,s.errors+1)};
 return {...s,stock:{...s.stock,[id]:to},moves:[...s.moves,{id,to}],assists:s.assists+(assist?1:0)};
}
/** The end with no crane, taken down by hand in shift 1: these three are out whatever else is still on the floor. */
export const HANDS_ON_STOCK:readonly StockId[]=['S1','S2','R2'];
const byHand=(s:StadiumState,m:Move)=>s.mode==='build'&&s.stage===0&&HANDS_ON_STOCK.includes(m.id)&&s.stock[m.id]!==m.to&&STADIUM_STAGES[0].target[m.id]===m.to;
export function clearByHand(s:StadiumState):StadiumState{
 const moves=HANDS_ON_STOCK.map(id=>({id,to:STADIUM_STAGES[0].target[id]})).filter(m=>byHand(s,m));if(!moves.length||pitchAction(s))return s;
 return {...s,stock:{...s.stock,...Object.fromEntries(moves.map(m=>[m.id,m.to]))},moves:[...s.moves,...moves]};
}
export function confirmStage(s:StadiumState):StadiumState{
 if(!stageReady(s))return s;
 return {...s,mode:'show'};
}
export function nextStage(s:StadiumState):StadiumState{
 if(s.mode!=='show')return s;
 const history=[...s.history,{moves:s.moves,errors:s.errors,assists:s.assists,score:score(s.errors)}];
 return s.stage===STADIUM_STAGES.length-1?{...s,history,mode:'complete'}:{...s,stage:s.stage+1,mode:'build',moves:[],history,errors:0,assists:0};
}
export const stageScore=(s:StadiumState)=>score(s.errors);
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
  for(const m of moves){if(!m||!stockMoves(s).some(v=>v.id===m.id&&v.to===m.to)&&!byHand(s,m))return false;s={...s,stock:{...s.stock,[m.id]:m.to},moves:[...s.moves,m]};}
  s={...s,errors,assists};return true;
 };
 for(const h of r.history){if(!h||!replay(h.moves,h.errors,h.assists)||stockMoves(s).length)return reset;s={...s,pitchCursor:finalPitch[s.stage]};s=nextStage(confirmStage(s));}
 if(s.mode==='complete')return r.mode==='complete'&&(r.pitchCursor===undefined||r.pitchCursor===20)?s:reset;
 if(r.stage!==s.stage||r.mode==='complete'||!replay(r.moves,r.errors,r.assists))return reset;
 // Existing saves predate pitch protection. Assume the cover state appropriate
 // to their existing completed stock work, never replay or erase prior grades.
 const remaining=stockMoves(s).length;
 const migrated=s.stage===0?(r.mode==='show'||s.moves.length?6:0):s.stage<=2?6:s.stage===3?(r.mode==='show'?10:6):(r.mode==='show'?20:s.moves.length?16:10);
 const cursor=r.pitchCursor===undefined?migrated:r.pitchCursor;
 const valid=Number.isInteger(cursor)&&(s.stage===0?cursor>=0&&cursor<=6&&(!s.moves.length||cursor===6):s.stage<=2?cursor===6:s.stage===3?cursor>=6&&cursor<=10&&(cursor===6||!remaining):cursor>=10&&cursor<=20&&(!s.moves.length||cursor>=16)&&(cursor<=16||!remaining));
 if(!valid)return reset;s={...s,pitchCursor:cursor};
 if(r.mode==='show'){if(!stageReady(s))return reset;s=confirmStage(s);}
 return s;
}
export function readStadium(storage:Pick<Storage,'getItem'>=localStorage){try{return normalizeStadium(JSON.parse(storage.getItem(STADIUM_KEY)||'null'));}catch{return initialStadium();}}
export function saveStadium(s:StadiumState,storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(STADIUM_KEY,JSON.stringify(s));return true;}catch{return false;}}
