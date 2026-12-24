/** Fictional pixel-map, graph and test-feedback puzzles, not electrical or installation guidance. */
export type LedContractId='pixel-map'|'twin-feed'|'show-recovery';
export type LedContract={id:LedContractId;title:string;brief:string;previous?:LedContractId};
export const LED_CONTRACTS:readonly LedContract[]=[{id:'pixel-map',title:'Pixel Map Rescue',brief:'A scrambled test image: swap virtual sources and correct their orientation.'},{id:'twin-feed',title:'Twin Feed Challenge',brief:'Draw two independent four-cabinet paths within the game link budget.',previous:'pixel-map'},{id:'show-recovery',title:'Festival Live Recovery',brief:'Remap and route, diagnose a failed virtual link, then recover a faulty tile.',previous:'twin-feed'}];
export const label=(i:number)=>(i<4?'A':'B')+(i%4+1);
export type Mapping={source:number;turn:number};
export type FeedPlan={starts:readonly [number,number];ends:readonly [number,number];blocked:readonly (readonly [number,number])[];caption:string};
export const FEED_PLANS:readonly FeedPlan[]=[{starts:[0,7],ends:[1,6],blocked:[[0,1],[5,6]],caption:'Two independent links around a blocked span.'},{starts:[3,4],ends:[2,5],blocked:[[3,2],[5,6]],caption:'Mirrored source positions with a closed crossing.'},{starts:[0,3],ends:[1,2],blocked:[[0,1],[3,2]],caption:'Both source inputs along the top; use opposite lower returns.'}];
const maps:readonly (readonly number[])[]=[[2,1,0,3,4,7,6,5],[0,6,2,7,4,5,1,3],[4,0,2,3,1,6,5,7]];
const rotations:readonly (readonly number[])[]=[[0,1,0,0,2,0,0,3],[1,0,3,0,0,2,0,0],[0,0,1,2,0,0,3,0]];
export type LedContractPhase='map'|'route'|'diagnose'|'repair-link'|'repair-cabinet'|'verify'|'complete';
export type ContractState={id:LedContractId;variant:number;phase:LedContractPhase;mapping:readonly Mapping[];paths:readonly [readonly number[],readonly number[]];feed:0|1;selected:number|null;moves:number;mistakes:number;faultIndex:0|1;spareLinks:number;spareCabinets:number};
export function feedPlan(s:ContractState){return FEED_PLANS[s.variant%FEED_PLANS.length];}
export function newContract(id:LedContractId,variant:number):ContractState{const v=Math.max(0,variant|0)%FEED_PLANS.length,p=FEED_PLANS[v];return {id,variant:v,phase:id==='twin-feed'?'route':'map',mapping:maps[v].map((source,i)=>({source,turn:rotations[v][i]})),paths:[[p.starts[0]],[p.starts[1]]],feed:0,selected:null,moves:0,mistakes:0,faultIndex:0,spareLinks:1,spareCabinets:1};}
export const correctMappings=(s:ContractState)=>s.mapping.filter((m,i)=>m.source===i&&m.turn===0).length;
const adjacent=(a:number,b:number)=>Math.abs(a%4-b%4)+Math.abs(Math.floor(a/4)-Math.floor(b/4))===1;
const blocked=(p:FeedPlan,a:number,b:number)=>p.blocked.some(e=>e[0]===a&&e[1]===b||e[0]===b&&e[1]===a);
export const routeCount=(s:ContractState)=>s.paths[0].length+s.paths[1].length;
export function validRoutes(s:ContractState){const p=feedPlan(s);return routeCount(s)===8&&new Set(s.paths.flat()).size===8&&s.paths.every((r,i)=>r.length===4&&r[0]===p.starts[i]&&r.at(-1)===p.ends[i]&&r.every((n,j)=>Number.isInteger(n)&&n>=0&&n<8&&(j===0||adjacent(r[j-1],n)&&!blocked(p,r[j-1],n))));}
export type ContractFault={kind:'link';feed:0|1;from:number;to:number;affected:readonly number[]}|{kind:'cabinet';tile:number};
export function activeFault(s:ContractState):ContractFault{if(s.faultIndex===1){const tile=s.paths[1-(s.variant%2)][1+s.variant%2];return {kind:'cabinet',tile};}const feed=(s.variant%2) as 0|1,path=s.paths[feed],index=s.variant===1?1:2;return {kind:'link',feed,from:path[index-1],to:path[index],affected:path.slice(index)};}
export type ContractAction={type:'cabinet';index:number}|{type:'rotate'}|{type:'feed';feed:0|1}|{type:'undo'}|{type:'test-map'}|{type:'test-route'}|{type:'diagnose';kind:'link'|'cabinet'}|{type:'retest'};
export function contractStep(s:ContractState,a:ContractAction):{state:ContractState;issue?:string;replace?:number}{const fail=(issue:string)=>({state:{...s,mistakes:s.mistakes+1},issue}),ok=(patch:Partial<ContractState>,move=true)=>({state:{...s,...patch,moves:s.moves+(move?1:0)}});const p=feedPlan(s);
 if(a.type==='cabinet'&&(!Number.isInteger(a.index)||a.index<0||a.index>7))return fail('Select a cabinet on the game drawing.');
 if(s.phase==='map'){
  if(a.type==='cabinet'){if(s.selected===null)return ok({selected:a.index},false);if(s.selected===a.index)return ok({selected:null},false);const mapping=s.mapping.map((m,i)=>i===a.index?{...m,source:s.mapping[s.selected!].source}:i===s.selected?{...m,source:s.mapping[a.index].source}:m);return ok({mapping,selected:null});}
  if(a.type==='rotate'){if(s.selected===null)return fail('Select the turned cabinet before rotating its test image.');return ok({mapping:s.mapping.map((m,i)=>i===s.selected?{...m,turn:(m.turn+1)%4}:m)});}
  if(a.type==='test-map'){if(correctMappings(s)!==8)return fail('The test image is not aligned. Match each feed label and point its arrow up.');return ok({phase:s.id==='pixel-map'?'complete':'route',selected:null});}
 }
 if(s.phase==='route'){
  if(a.type==='feed')return ok({feed:a.feed},false);
  if(a.type==='undo'){const path=s.paths[s.feed];if(path.length===1)return fail('This input has no links to undo.');const paths=s.paths.map((r,i)=>i===s.feed?r.slice(0,-1):r) as unknown as ContractState['paths'];return ok({paths});}
  if(a.type==='cabinet'){const path=s.paths[s.feed],last=path.at(-1)!;if(path.length>=4||last===p.ends[s.feed])return fail('This feed has reached its game capacity or endpoint. Undo to reroute.');if(s.paths.some(r=>r.includes(a.index)))return fail('Both feeds must remain independent. Choose an unused cabinet.');if(a.index===p.ends[1-s.feed]||!adjacent(last,a.index)||blocked(p,last,a.index))return fail('That virtual link is unavailable. Choose an adjacent cabinet through the plan.');if((a.index===p.ends[s.feed])!==(path.length===3))return fail('The fourth cabinet must be this feed’s designated endpoint.');const paths=s.paths.map((r,i)=>i===s.feed?[...r,a.index]:r) as unknown as ContractState['paths'];return ok({paths});}
  if(a.type==='test-route'){if(!validRoutes(s))return fail('Both feeds need four connected cabinets, their correct endpoints and no shared or closed links.');return ok({phase:s.id==='twin-feed'?'complete':'diagnose',selected:null});}
 }
 if(s.phase==='diagnose'&&a.type==='diagnose'){const fault=activeFault(s);if(a.kind!==fault.kind)return fail('Check the test pattern and affected cabinets before selecting the game fault.');return ok({phase:a.kind==='link'?'repair-link':'repair-cabinet'});}
 if(s.phase==='repair-link'&&a.type==='cabinet'){const fault=activeFault(s);if(fault.kind!=='link'||a.index!==fault.to||s.spareLinks!==1)return fail('Choose the first dark cabinet on the affected path; later tiles are only downstream.');return ok({phase:'verify',spareLinks:0});}
 if(s.phase==='repair-cabinet'&&a.type==='cabinet'){const fault=activeFault(s);if(fault.kind!=='cabinet'||a.index!==fault.tile||s.spareCabinets!==1)return fail('Choose the cabinet with the incorrect test colours, not a healthy neighbour.');return {...ok({phase:'verify',spareCabinets:0}),replace:a.index};}
 if(s.phase==='verify'&&a.type==='retest'){return ok(s.faultIndex===0?{phase:'diagnose',faultIndex:1}:{phase:'complete'});}
 return fail('Finish the current game test first.');}
export const LED_PROGRESS_KEY='loadout.led.contracts.v1';
export type LedRecord={stars:number;bestMoves:number;bestMistakes:number;attempts:number};
export type LedProgress=Partial<Record<LedContractId,LedRecord>>;
export function readLedProgress(storage:Pick<Storage,'getItem'>=localStorage):LedProgress{try{const raw=JSON.parse(storage.getItem(LED_PROGRESS_KEY)||'{}'),res:LedProgress={};for(const c of LED_CONTRACTS){const r=raw?.[c.id];if(r&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=3&&Number.isInteger(r.bestMoves)&&r.bestMoves>=1&&r.bestMoves<=100000&&Number.isInteger(r.bestMistakes)&&r.bestMistakes>=0&&r.bestMistakes<=100000&&Number.isInteger(r.attempts)&&r.attempts>=1&&r.attempts<=100000)res[c.id]=r;}return res;}catch{return {};}}
export function ledUnlocked(id:LedContractId,p:LedProgress){const c=LED_CONTRACTS.find(c=>c.id===id);return !!c&&(!c.previous||!!p[c.previous]);}
export function recordLedProgress(s:ContractState,storage:Pick<Storage,'getItem'|'setItem'>=localStorage){const p=readLedProgress(storage);if(s.phase!=='complete'||!ledUnlocked(s.id,p)||!Number.isInteger(s.moves)||s.moves<1||s.moves>100000||!Number.isInteger(s.mistakes)||s.mistakes<0||s.mistakes>100000)return p;const stars=s.mistakes===0?3:s.mistakes<=3?2:1,prev=p[s.id];p[s.id]={stars:Math.max(prev?.stars??0,stars),bestMoves:Math.min(prev?.bestMoves??s.moves,s.moves),bestMistakes:Math.min(prev?.bestMistakes??s.mistakes,s.mistakes),attempts:Math.min(100000,(prev?.attempts??0)+1)};try{storage.setItem(LED_PROGRESS_KEY,JSON.stringify(p));}catch{/* local results optional */}return p;}
