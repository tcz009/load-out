/** Fictional Workshop assessment boards; these are game rules, not operating guidance. */
export type CrewTrack='Seating'|'Cable'|'Power'|'Rigging'|'Patch'|'Soundcheck'|'Show control';
export type Difficulty=0|1|2;
export type TrackContract={id:string;track:CrewTrack;level:Difficulty;title:string;brief:string;phases:readonly Phase[]};
export type SeatPhase={kind:'seats';title:string;layout:readonly string[];standard:number;vip:number;regularStock:number;vipStock:number};
export type RoutePhase={kind:'route';title:string;cols:number;rows:number;blocked:readonly number[];pairs:readonly {from:number;to:number;cross:number;name:string}[];stock:number;gold:number};
export type AllocItem={id:string;label:string;size:number;options:readonly string[];hint?:string;optional?:boolean};
export type AllocBin={id:string;label:string;capacity:number;required?:number};
export type AllocPhase={kind:'allocate';title:string;items:readonly AllocItem[];bins:readonly AllocBin[];goal?:string};
export type Cue={id:string;label:string;depends:readonly string[];detail:string};
export type CuePhase={kind:'cues';title:string;cues:readonly Cue[]};
export type Phase=SeatPhase|RoutePhase|AllocPhase|CuePhase;
const seat=(title:string,layout:string[],standard:number,vip:number,regularStock=8,vipStock=4):SeatPhase=>({kind:'seats',title,layout,standard,vip,regularStock,vipStock});
const route=(title:string,pairs:RoutePhase['pairs'],blocked:number[],stock:number,gold:number):RoutePhase=>({kind:'route',title,cols:6,rows:5,pairs,blocked,stock,gold});
const a=(id:string,label:string,size:number,options:string[],hint?:string,optional?:boolean):AllocItem=>({id,label,size,options,hint,optional});
const b=(id:string,label:string,capacity:number,required?:number):AllocBin=>({id,label,capacity,required});
const allocate=(title:string,items:AllocItem[],bins:AllocBin[],goal?:string):AllocPhase=>({kind:'allocate',title,items,bins,goal});
const cue=(id:string,label:string,depends:string[],detail:string):Cue=>({id,label,depends,detail});
const cues=(title:string,items:Cue[]):CuePhase=>({kind:'cues',title,cues:items});
const tracks:readonly CrewTrack[]=['Seating','Cable','Power','Rigging','Patch','Soundcheck','Show control'];
export const TRACKS=tracks;
const phaseA=seat('Conference floor',['SS.SS','SS.SS','SS.SS'],6,0,6,0);
const phaseB=seat('VIP plan',['VV.SS','VV.SS','SSXSS'],5,3,6,3);
const phaseC=seat('Evening reset',['SS.SS','XX.VV','SS.VV'],4,4,4,4);
const two=route('Two stage links',[{from:0,to:5,cross:2,name:'Main stage'},{from:24,to:29,cross:27,name:'Tent stage'}],[8,9,14,15,20,21],18,12);
const reroute=route('Lane diversion',[{from:0,to:5,cross:3,name:'Main stage'},{from:24,to:29,cross:27,name:'Tent stage'}],[1,2,14,15,20],22,16);
const feed=route('Spare bypass',[{from:0,to:5,cross:9,name:'Main stage link'},{from:24,to:29,cross:28,name:'Tent stage link'}],[1,2,14,15,22],23,16);
const power=allocate('Virtual load board',[a('main','Main light bank',4,['A']),a('side','Tent light bank',3,['B']),a('media','Video rack',2,['A','B']),a('audio','Audio rack',3,['A','B'])],[b('A','Feed A',6),b('B','Feed B',6)],'Allocate all fictional load tokens without exceeding feed caps.');
const reserve=allocate('Late delivery',[a('main','Main light bank',4,['A']),a('side','Tent light bank',3,['B']),a('media','Late video rack',4,['A','R']),a('audio','Audio rack',3,['A','B']),a('fx','FX board',2,['B','R'])],[b('A','Feed A',7),b('B','Feed B',6),b('R','Reserve',4)],'A late rack has arrived. Keep both stages and reserve inside their game caps.');
const outage=allocate('Feed B fault',[a('main','Main light bank',4,['A']),a('side','Tent light bank',3,['R']),a('media','Video rack',2,['A','R']),a('audio','Audio rack',3,['A','R'])],[b('A','Healthy A',6),b('R','Spare R',6)],'Feed B is unavailable. Restore all affected virtual equipment, while keeping Main stage on A.');
const rig=allocate('Check the manifest',[a('s1','Tagged sling A',1,['X']),a('s2','Tagged sling B',1,['X']),a('p1','Pin tin A',1,['H']),a('p2','Pin tin B',1,['H']),a('r1','Unlabelled shackle',1,['X','H']),a('d1','Rejected item · RED TAG',1,['Q'])],[b('X','Rig crate',3,3),b('H','Hardware crate',2,2),b('Q','Reject bay',1,1)],'Match each manifest exactly; do not send the red-tagged piece.');
const mixed=allocate('Two truck manifests',[a('s1','A · sling',1,['A']),a('p1','B · pin tin',1,['B']),a('m1','A · motor case',2,['A']),a('m2','B · motor case',2,['B']),a('spare1','Untagged clamp',1,['A','B']),a('spare2','Untagged sling',1,['A','B']),a('d1','Cracked prop · RED TAG',1,['Q'])],[b('A','Arena manifest',4,4),b('B','Tent manifest',4,4),b('Q','Reject bay',1,1)]);
const split=allocate('Resolve the short shipment',[a('s1','A · tagged sling',1,['A']),a('p1','B · tagged tin',1,['B']),a('m1','A · motor case',2,['A']),a('m2','B · motor case',2,['B']),a('spare1','Shared pin tin',1,['A','B']),a('replacement','Rush-order tin',1,['A','B'],'One fictional replacement slot available.',true),a('d1','Broken prop · RED TAG',1,['Q'])],[b('A','Arena manifest',4,4),b('B','Tent manifest',4,4),b('Q','Reject bay',1,1)],'The two manifests require one more tin. Choose which venue receives the replacement; reject the damaged item.');
const patch=allocate('Client input list',[a('mic','Presenter mic',1,['A1','A2']),a('dj','DJ feed',1,['A1']),a('lx','Light control',1,['L1','L2']),a('vid','Media server',1,['V1'])],[b('A1','Audio 1',1),b('A2','Audio 2',1),b('L1','Lighting 1',1),b('L2','Lighting 2',1),b('V1','Video 1',1)],'Every source gets one compatible game socket. Reserve DJ Audio 1.');
const patchFault=allocate('Channel outage',[a('mic','Presenter mic',1,['A2','A3']),a('dj','DJ feed · keep live',1,['A1']),a('lx','Light control',1,['L1']),a('vid','Media server',1,['V1'])],[b('A1','Audio 1 · LIVE',1),b('A3','Spare Audio 3',1),b('L1','Lighting 1',1),b('V1','Video 1',1)],'Audio 2 failed and has been removed from the available game sockets. Restore presenter without changing DJ.');
const patchAct=allocate('Band input map',[a('mic','Singer',1,['A2','A3']),a('dj','DJ playback · keep live',1,['A1']),a('guitar','Guitar',1,['A3','A4']),a('keys','Keys',1,['A4']),a('lx','Light control',1,['L1']),a('vid','Media server',1,['V1'])],[b('A1','Audio 1',1),b('A2','Audio 2',1),b('A3','Audio 3',1),b('A4','Audio 4',1),b('L1','Lighting 1',1),b('V1','Video 1',1)]);
const radio=allocate('Radio desk',[a('audio','Audio crew',1,['A','M']),a('lx','Lighting crew',1,['L','M']),a('stage','Stage crew',1,['M']),a('runner','Runner link',1,['R'])],[b('A','Audio talkgroup',1),b('L','Lighting talkgroup',1),b('M','Stage manager',1),b('R','Runner talkgroup',1)],'Assign unique fictional talkgroups; Stage manager has only one available route.');
const sound=allocate('Presenter arrives',[a('stage','Stage manager',1,['M']),a('host','Presenter mic',1,['M1','M2']),a('guest','Guest mic',1,['M1']),a('ears','Presenter in-ears',1,['I1','I2']),a('demo','Demo monitor',1,['I2'])],[b('M','Stage radio',1),b('M1','Mic 1',1),b('M2','Mic 2',1),b('I1','Monitor 1',1),b('I2','Monitor 2',1)],'Client: guest must use Mic 1; demo monitor is reserved on Monitor 2.');
const band=allocate('Band changeover',[a('stage','Stage manager',1,['M']),a('host','Singer',1,['M2','M3']),a('guest','Backing vocal',1,['M3']),a('mc','MC · keep live',1,['M1']),a('ears','Singer in-ears',1,['I1','I2']),a('guitar','Guitar monitor',1,['I2']),a('spare','Spare wedge',1,['I3'])],[b('M','Stage radio',1),b('M1','Mic 1',1),b('M2','Mic 2',1),b('M3','Mic 3',1),b('I1','Monitor 1',1),b('I2','Monitor 2',1),b('I3','Monitor 3',1)]);
const baseCues=(title:string)=>cues(title,[cue('a','House open',[],'House state: visitors admitted'),cue('b','Stage standby',['a'],'Prepare stage state'),cue('c','Reveal',['b'],'Run reveal after stage standby'),cue('d','Finale',['c'],'Close the mock cue list')]);
const hold=cues('Stage hold',[cue('a','House open',[],'Admit visitors'),cue('b','Standby',['a'],'Prepare stage'),cue('h','Hold acknowledged',['b'],'Stage manager has called HOLD'),cue('r','Clearance received',['h'],'Virtual stage manager clears hold'),cue('c','Reveal',['r'],'Do not reveal before clearance'),cue('d','Finale',['c'],'Run closing cue')]);
const failed=cues('Screen failure',[cue('a','House open',[],'Admit visitors'),cue('b','Screen check',['a'],'Main virtual screen reports fault'),cue('p','Preview backup',['b'],'Preview spare media path'),cue('r','Select backup',['p'],'Switch to verified spare'),cue('l','Lighting standby',['a'],'Prepare lighting independently'),cue('c','Reveal',['r','l'],'Both simulated systems required'),cue('d','Finale',['c'],'Run closing cue')]);
const contract=(track:CrewTrack,level:Difficulty,id:string,title:string,brief:string,phases:Phase[]):TrackContract=>({track,level,id,title,brief,phases});
export const CONTRACTS:readonly TrackContract[]=[
 contract('Seating',0,'seats-change','Change of Plan','Build six linked chair banks without occupying the aisle.',[phaseA]),
 contract('Seating',1,'seats-vip','VIP Switch','Reallocate the room into standard and VIP areas with finite stock.',[phaseA,phaseB]),
 contract('Seating',2,'seats-double','Double Turnaround','Reconfigure for the evening after the VIP meeting.',[phaseA,phaseB,phaseC]),
 contract('Cable',0,'cable-link','Two Tent Link','Draw two independent routes within the stock limit and marked crossings.',[two]),
 contract('Cable',1,'cable-lane','The Closed Lane','Complete both links, then reroute when a delivery lane closes.',[two,reroute]),
 contract('Cable',2,'cable-repair','Keep the Show Connected','Build, divert and recover a failed simulated route.',[two,reroute,feed]),
 contract('Power',0,'power-balance','Two Stage Balance','Split finite fictional load tokens without overloading virtual feeds.',[power]),
 contract('Power',1,'power-late','Running Late','Handle the late video rack and reserve allocation.',[power,reserve]),
 contract('Power',2,'power-recovery','Lights Out','Restore the mock system after a failed game feed.',[power,reserve,outage]),
 contract('Rigging',0,'rig-shackle','The Missing Shackle','Verify stock, reject the red tag and fill both boxes.',[rig]),
 contract('Rigging',1,'rig-mixed','Mixed Truck','Allocate tagged and shared virtual kit to two trucks.',[rig,mixed]),
 contract('Rigging',2,'rig-split','Split Gig','Fulfil two manifests despite a short shipment using a replacement.',[rig,mixed,split]),
 contract('Patch',0,'patch-input','New Input List','Route a variable input list into available mock ports.',[patch]),
 contract('Patch',1,'patch-silent','The Silent Channel','Recover a failed socket without changing the healthy feed.',[patch,patchFault]),
 contract('Patch',2,'patch-turn','Fast Turnaround','Repatch for the band while keeping existing signals live.',[patch,patchFault,patchAct]),
 contract('Soundcheck',0,'sound-radio','Crew Radio Desk','Allocate distinct virtual talkgroups to avoid collisions.',[radio]),
 contract('Soundcheck',1,'sound-host','Presenter Change','Meet the updated presenter and monitor allocation requirements.',[radio,sound]),
 contract('Soundcheck',2,'sound-band','Band Changeover','Allocate the incoming band without disturbing the MC.',[radio,sound,band]),
 contract('Show control',0,'cue-first','First Cue List','Preview each cue and run only when its dependencies are ready.',[baseCues('Opening cue list')]),
 contract('Show control',1,'cue-hold','Hold the Reveal','Respond to the virtual stage manager and wait for clearance.',[baseCues('Opening cue list'),hold]),
 contract('Show control',2,'cue-fail','One Screen Down','Preview and select the backup feed before the reveal.',[baseCues('Opening cue list'),hold,failed]),
];
export type SeatState={kind:'seats';cells:Record<number,'S'|'V'>};
export type RouteState={kind:'route';paths:number[][]};
export type AllocState={kind:'allocate';assigned:Record<string,string>};
export type CueState={kind:'cues';done:string[];preview:string|null};
export type PhaseState=SeatState|RouteState|AllocState|CueState;
export function initialState(phase:Phase,prior?:PhaseState):PhaseState{
 if(phase.kind==='seats')return {kind:'seats',cells:prior?.kind==='seats'?{...prior.cells}:{}};
 if(phase.kind==='route'){let state:RouteState={kind:'route',paths:phase.pairs.map(p=>[p.from])};if(prior?.kind==='route'){for(let i=0;i<phase.pairs.length;i++){const prev=prior.paths[i];if(!prev||prev[0]!==phase.pairs[i].from)continue;let attempt=state,ok=true;for(const cell of prev.slice(1)){const next=routeCell(phase,attempt,i,cell);if(next.issue){ok=false;break;}attempt=next.state;}if(ok)state=attempt;}}return state;}
 if(phase.kind==='allocate')return {kind:'allocate',assigned:prior?.kind==='allocate'?Object.fromEntries(Object.entries(prior.assigned).filter(([id])=>phase.items.some(it=>it.id===id))):{}};
 return {kind:'cues',done:[],preview:null};
}
export function cellsOf(p:SeatPhase){return p.layout.join('');}
export function countSeats(s:SeatState,kind:'S'|'V'){return Object.values(s.cells).filter(c=>c===kind).length;}
export function toggleSeat(p:SeatPhase,s:SeatState,index:number,choice:'S'|'V'){
 const existing=s.cells[index];if(existing===choice){const cells={...s.cells};delete cells[index];return {state:{...s,cells},issue:''};}
 if(cellsOf(p)[index]!==choice)return {state:s,issue:'Choose a marked bank for this chair type. Keep the aisle and blocked areas clear.'};
 if(countSeats(s,choice)>=(choice==='S'?p.regularStock:p.vipStock))return {state:s,issue:'All banks of this type are in use. Remove one to move it.'};
 return {state:{...s,cells:{...s.cells,[index]:choice}},issue:''};
}
export function routeUsed(s:RouteState){return s.paths.reduce((sum,path)=>sum+path.length,0);}
export function routeCell(p:RoutePhase,s:RouteState,index:number,cell:number){
 const path=s.paths[index],pair=p.pairs[index];if(!path||!pair||!Number.isInteger(cell)||cell<0||cell>=p.cols*p.rows)return {state:s,issue:'Outside drawing.'};
 if(path.at(-1)===pair.to)return {state:s,issue:'Undo the last tile to change this completed link.'};
 if(p.blocked.includes(cell)||s.paths.some((other,i)=>i!==index&&other.includes(cell))||path.includes(cell)||p.pairs.some((other,i)=>i!==index&&[other.from,other.to,other.cross].includes(cell)))return {state:s,issue:'Blocked, occupied, repeated or reserved square.'};
 const last=path.at(-1)!;if(Math.abs(last%p.cols-cell%p.cols)+Math.abs(Math.floor(last/p.cols)-Math.floor(cell/p.cols))!==1)return {state:s,issue:'The cable route must remain connected.'};
 if(routeUsed(s)>=p.stock)return {state:s,issue:'No route tiles left. Undo or find a shorter route.'};
 if(cell===pair.to&&!path.includes(pair.cross))return {state:s,issue:'Use this link’s numbered protected crossing first.'};
 return {state:{...s,paths:s.paths.map((x,i)=>i===index?[...x,cell]:x)},issue:''};
}
export function undoRoute(s:RouteState,index:number){return {...s,paths:s.paths.map((x,i)=>i===index?x.slice(0,Math.max(1,x.length-1)):x)};}
export function binUsage(p:AllocPhase,s:AllocState,id:string){return p.items.reduce((sum,it)=>sum+(s.assigned[it.id]===id?it.size:0),0);}
export function assign(p:AllocPhase,s:AllocState,itemId:string,binId:string){
 const item=p.items.find(it=>it.id===itemId);if(!item)return {state:s,issue:'Unknown item.'};
 if(binId===''){const assigned={...s.assigned};delete assigned[itemId];return {state:{...s,assigned},issue:''};}
 const bin=p.bins.find(it=>it.id===binId);if(!bin||!item.options.includes(binId))return {state:s,issue:'That destination is not compatible with this game item.'};
 if(binUsage(p,s,binId)+(s.assigned[itemId]===binId?0:item.size)>bin.capacity)return {state:s,issue:'That destination has insufficient free capacity. Move a different item first.'};
 return {state:{...s,assigned:{...s.assigned,[itemId]:binId}},issue:''};
}
export function previewCue(p:CuePhase,s:CueState,id:string){if(!p.cues.some(c=>c.id===id)||s.done.includes(id))return {state:s,issue:'Cue unavailable.'};return {state:{...s,preview:id},issue:''};}
export function runCue(p:CuePhase,s:CueState){const cue=p.cues.find(c=>c.id===s.preview);if(!cue||s.done.includes(cue.id))return {state:s,issue:'Preview a pending cue first.'};if(cue.depends.some(id=>!s.done.includes(id)))return {state:s,issue:'Hold. A required earlier cue has not run.'};return {state:{...s,done:[...s.done,cue.id],preview:null},issue:''};}
export function validate(p:Phase,s:PhaseState):string{
 if(p.kind==='seats'&&s.kind==='seats'){if(Object.entries(s.cells).some(([i,k])=>cellsOf(p)[Number(i)]!==k))return 'Remove banks from the wrong zones or blocked locations.';if(countSeats(s,'S')!==p.standard||countSeats(s,'V')!==p.vip)return `The client requires ${p.standard} standard and ${p.vip} VIP banks exactly.`;return '';}
 if(p.kind==='route'&&s.kind==='route'){return routeUsed(s)>p.stock||s.paths.some((x,i)=>x.at(-1)!==p.pairs[i].to||!x.includes(p.pairs[i].cross))?'Finish both connected routes via their designated crossings within stock.':'';}
 if(p.kind==='allocate'&&s.kind==='allocate'){if(p.items.some(it=>!it.optional&&!s.assigned[it.id]||s.assigned[it.id]&&(!it.options.includes(s.assigned[it.id])||!p.bins.some(bin=>bin.id===s.assigned[it.id]))))return 'Resolve every required item and remove incompatible destinations.';if(p.bins.some(b=>binUsage(p,s,b.id)>b.capacity||b.required!==undefined&&binUsage(p,s,b.id)!==b.required))return 'Match exact manifests and keep all destinations within capacity.';return '';}
 if(p.kind==='cues'&&s.kind==='cues')return s.done.length!==p.cues.length?'Finish all queued cues before handover.':'';
 return 'Invalid board.';
}
export type RecordProgress={score:number;attempts:number;bestMoves:number};
export type Progress=Record<string,RecordProgress>;
export const PROGRESS_KEY='loadout.crew-contracts.v1';
export function readProgress(storage:Pick<Storage,'getItem'>=localStorage):Progress{try{const parsed=JSON.parse(storage.getItem(PROGRESS_KEY)||'{}'),result:Progress={};for(const c of CONTRACTS){const r=parsed?.[c.id];if(r&&Number.isInteger(r.score)&&r.score>=1&&r.score<=3&&Number.isInteger(r.attempts)&&r.attempts>=1&&r.attempts<=1000000&&Number.isInteger(r.bestMoves)&&r.bestMoves>=1&&r.bestMoves<=1000000&&unlocked(c,result))result[c.id]=r;}return result;}catch{return {};}}
export function unlocked(c:TrackContract,progress:Progress){return c.level===0||CONTRACTS.some(it=>it.track===c.track&&it.level===c.level-1&&progress[it.id]);}
export function recordProgress(c:TrackContract,score:number,moves:number,storage:Pick<Storage,'getItem'|'setItem'>=localStorage){const progress=readProgress(storage);if(!unlocked(c,progress)||!Number.isInteger(score)||score<1||score>3||!Number.isInteger(moves)||moves<1)return progress;const old=progress[c.id];progress[c.id]={score:Math.max(old?.score??0,score),attempts:Math.min(1_000_000,(old?.attempts??0)+1),bestMoves:Math.min(old?.bestMoves??moves,moves)};try{storage.setItem(PROGRESS_KEY,JSON.stringify(progress));}catch{/* optional persistence */}return progress;}
