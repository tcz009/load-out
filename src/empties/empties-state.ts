/** Fictional backstage storage puzzle. Cell sizes, stacking rules and limits
 * belong to the game only; not actual stacking or venue-safety instructions. */
export type CaseKind='small'|'medium'|'trunk'|'lighting'|'large'|'screen';
export type Point=readonly [number,number];
export const CASES={
 small:{asset:'flight_small',label:'Small FX case',short:'FX',size:[1,1,1],color:'#69baff'},
 medium:{asset:'flight_medium',label:'Medium flight case',short:'KIT',size:[2,1,1],color:'#53a2ee'},
 trunk:{asset:'cable_trunk',label:'Cable trunk',short:'CABLE',size:[2,1,1],color:'#79c8e1'},
 lighting:{asset:'lighting_case',label:'Lighting case',short:'LX',size:[2,2,1],color:'#ef9469'},
 large:{asset:'flight_large',label:'Large flight case',short:'LARGE',size:[2,1,2],color:'#398bcc'},
 screen:{asset:'tv_case',label:'Screen flight case',short:'SCREEN',size:[3,1,2],color:'#b1b8c4'},
} as const; // size is width/depth/height in game cells
export type Stock={kind:CaseKind;count:number;priority?:boolean};
export type Shift={id:string;name:string;rank:string;brief:string;w:number;d:number;door:number;limit:number;corridor:readonly Point[];blocked:readonly Point[];low:readonly Point[];stock:readonly Stock[];goldFloor:number};
const vertical=(x:number,d:number):Point[]=>Array.from({length:d},(_,z)=>[x,z]);
export const SHIFTS:readonly Shift[]=[
 {id:'backroom',name:'The little back room',rank:'01 · LOAD-IN',brief:'The show is on and the empties need a home. Use the space above compatible cases, not the yellow walk lane.',w:5,d:4,door:2,limit:2,corridor:vertical(2,4),blocked:[],low:[],stock:[{kind:'medium',count:4},{kind:'small',count:4},{kind:'lighting',count:2}],goldFloor:10},
 {id:'wings',name:'Wings are getting tight',rank:'02 · CHANGEOVER',brief:'An awkward wall pillar and a low shelf shrink the room. The marked screen case must stay on the floor, beside the walk lane for first-out.',w:6,d:5,door:2,limit:3,corridor:vertical(2,5),blocked:[[0,2],[5,0]],low:[[0,0],[1,0]],stock:[{kind:'lighting',count:3},{kind:'medium',count:4},{kind:'small',count:3},{kind:'large',count:2},{kind:'screen',count:1,priority:true}],goldFloor:16},
 {id:'arena',name:'Arena midnight strike',rank:'03 · HEADLINER',brief:'Extra empties, an L-shaped access route and awkward low ceiling. The crew wants its screen and cable trunks first: keep their tops and aisle-side access free.',w:6,d:6,door:2,limit:3,corridor:[...vertical(2,6),[3,2],[4,2],[5,2]],blocked:[[0,3],[5,0]],low:[[0,0],[1,0],[4,0],[3,0]],stock:[{kind:'lighting',count:4},{kind:'medium',count:4},{kind:'small',count:5},{kind:'large',count:2},{kind:'trunk',count:2,priority:true},{kind:'screen',count:1,priority:true}],goldFloor:24},
];
export type Placed={kind:CaseKind;x:number;z:number;y:number;rot:0|1};
export type Run={id:string;placed:Placed[];moves:number};
export type Result={stars:number;bestFloor:number;bestMoves:number;plays:number};
export type Progress=Record<string,Result>;
export type Candidate={item:Placed;issue:string};
const key=(x:number,z:number)=>x+','+z;
export function footprint(kind:CaseKind,rot:0|1):readonly [number,number,number]{const [w,d,h]=CASES[kind].size;return rot?[d,w,h]:[w,d,h];}
const cells=(p:Placed)=>{const [w,d]=footprint(p.kind,p.rot);return Array.from({length:w*d},(_,i)=>[p.x+i%w,p.z+Math.floor(i/w)] as Point);};
const top=(p:Placed)=>p.y+footprint(p.kind,p.rot)[2];
const contains=(p:Placed,x:number,z:number)=>{const [w,d]=footprint(p.kind,p.rot);return x>=p.x&&x<p.x+w&&z>=p.z&&z<p.z+d;};
export const count=(run:Run,kind:CaseKind)=>run.placed.filter(p=>p.kind===kind).length;
export const total=(shift:Shift)=>shift.stock.reduce((n,s)=>n+s.count,0);
export const firstOut=(shift:Shift,kind:CaseKind)=>shift.stock.some(s=>s.kind===kind&&s.priority);
export const floorUsed=(run:Run)=>new Set(run.placed.filter(p=>p.y===0).flatMap(p=>cells(p).map(([x,z])=>key(x,z)))).size;
export const stackTop=(run:Run,x:number,z:number)=>run.placed.filter(p=>contains(p,x,z)).sort((a,b)=>top(b)-top(a))[0];
export const cellHeight=(run:Run,x:number,z:number)=>{const p=stackTop(run,x,z);return p?top(p):0;};
export const initial=(shift:Shift):Run=>({id:shift.id,placed:[],moves:0});
export function compatible(base:CaseKind,kind:CaseKind):boolean{
 if(base==='screen'||base==='trunk')return false;
 if(kind==='small')return base==='small'||base==='medium'||base==='large';
 return base===kind&&(kind==='medium'||kind==='lighting');
}
export function candidate(shift:Shift,run:Run,kind:CaseKind,x:number,z:number,rot:0|1):Candidate{
 const p:Placed={kind,x,z,rot,y:0};
 const invalid=(issue:string)=>({item:p,issue});
 if(!shift.stock.some(s=>s.kind===kind&&count(run,kind)<s.count))return invalid('No more of this case in the manifest.');
 if(!Number.isInteger(x)||!Number.isInteger(z)||!(rot===0||rot===1))return invalid('Choose a room tile.');
 const footprintCells=cells(p);
 if(footprintCells.some(([a,b])=>a<0||b<0||a>=shift.w||b>=shift.d))return invalid('Turn the case or move it inside the room.');
 const lane=new Set(shift.corridor.map(([a,b])=>key(a,b))),blocked=new Set(shift.blocked.map(([a,b])=>key(a,b))),low=new Set(shift.low.map(([a,b])=>key(a,b)));
 if(footprintCells.some(([a,b])=>lane.has(key(a,b))))return invalid('Keep the marked access lane and doorway clear.');
 if(footprintCells.some(([a,b])=>blocked.has(key(a,b))))return invalid('That fixed pillar takes up this space.');
 const bases=footprintCells.map(([a,b])=>stackTop(run,a,b));
 p.y=Math.max(0,...bases.map(b=>b?top(b):0));
 if(footprintCells.some(([a,b])=>top(p)>(low.has(key(a,b))?1:shift.limit)))return invalid('Too tall for this part of the back room.');
 if(firstOut(shift,kind)){
  if(p.y!==0)return invalid('First-out cases stay on the floor.');
  if(!footprintCells.some(([a,b])=>[[a+1,b],[a-1,b],[a,b+1],[a,b-1]].some(([c,d])=>lane.has(key(c,d)))))return invalid('First-out case must touch the clear access lane.');
 }
 if(p.y){
  const base=bases[0];if(!base||bases.some(b=>b!==base))return invalid('This case needs a single full, level supporting case.');
  if(firstOut(shift,base.kind)||!compatible(base.kind,kind))return invalid('That case top is not compatible or must stay clear.');
  if(kind!=='small'&&footprintCells.length!==cells(base).length)return invalid('Use a matching case footprint.');
 }
 return {item:p,issue:''};
}
export function add(shift:Shift,run:Run,kind:CaseKind,x:number,z:number,rot:0|1):{run:Run;issue:string}{
 const c=candidate(shift,run,kind,x,z,rot);return c.issue?{run,issue:c.issue}:{run:{...run,placed:[...run.placed,c.item],moves:run.moves+1},issue:''};
}
export const undo=(run:Run):Run=>run.placed.length?{...run,placed:run.placed.slice(0,-1),moves:run.moves+1}:run;
export function removeTop(run:Run,x:number,z:number):Run{
 const p=stackTop(run,x,z);if(!p)return run;
 // Don't take a case from beneath another even when its footprint protrudes.
 if(cells(p).some(([a,b])=>stackTop(run,a,b)!==p))return run;
 return {...run,placed:run.placed.filter(q=>q!==p),moves:run.moves+1};
}
export const finished=(shift:Shift,run:Run)=>run.placed.length===total(shift);
export const medal=(shift:Shift,run:Run)=>!finished(shift,run)?0:floorUsed(run)<=shift.goldFloor&&run.moves<=total(shift)+2?3:run.moves<=total(shift)+6?2:1;
export const STORAGE='loadout.empties.v1';
export const ACTIVE='loadout.empties.active.v1';
function get(key:string):unknown{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}}
function set(key:string,val:unknown){try{localStorage.setItem(key,JSON.stringify(val));}catch{/* optional storage */}}
export function readProgress():Progress{
 const raw=get(STORAGE);if(!raw||typeof raw!=='object')return {};
 const p:Progress={};for(const {id} of SHIFTS){const r=(raw as Progress)[id];if(r&&[r.stars,r.bestFloor,r.bestMoves,r.plays].every(Number.isSafeInteger)&&r.stars>=1&&r.stars<=3&&r.bestFloor>=0&&r.bestMoves>=0&&r.plays>0)p[id]=r;}return p;
}
export function record(shift:Shift,run:Run,progress:Progress):Progress{
 const stars=medal(shift,run);if(!stars)return progress;const old=progress[shift.id],r={...progress,[shift.id]:{stars:Math.max(stars,old?.stars??0),bestFloor:Math.min(floorUsed(run),old?.bestFloor??Infinity),bestMoves:Math.min(run.moves,old?.bestMoves??Infinity),plays:(old?.plays??0)+1}};set(STORAGE,r);return r;
}
export const unlocked=(shift:Shift,progress:Progress)=>SHIFTS.indexOf(shift)===0||!!progress[SHIFTS[SHIFTS.indexOf(shift)-1]?.id];
export function normalise(raw:unknown):Run|null{
 if(!raw||typeof raw!=='object')return null;const r=raw as Run,shift=SHIFTS.find(s=>s.id===r.id);
 if(!shift||!Array.isArray(r.placed)||r.placed.length>total(shift)||!Number.isSafeInteger(r.moves)||r.moves<r.placed.length)return null;
 let valid=initial(shift);for(const p of r.placed){if(!p||!Object.hasOwn(CASES,p.kind))return null;const c=candidate(shift,valid,p.kind,p.x,p.z,p.rot);if(c.issue||c.item.y!==p.y)return null;valid={...valid,placed:[...valid.placed,c.item]};}
 return {...valid,moves:r.moves};
}
export const readActive=(id:string)=>normalise(get(ACTIVE+'.'+id));
export const saveActive=(id:string,run:Run|null)=>set(ACTIVE+'.'+id,run);
