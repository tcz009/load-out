/** Local, game-only shift progression; no real site-safety certification. */
export const BARRIER_FAMILIES=['ped','mojo','chapter','met','heras'] as const;
export type BarrierFamily=typeof BARRIER_FAMILIES[number];
export type BarrierLevel=1|2|3;
export const BARRIER_PROGRESS_KEY='loadout.barrier-shifts.v1';
export const barrierKey=(family:BarrierFamily,level:BarrierLevel)=>level===1?family:family+'-'+level;
export function barrierProgress(raw:unknown):string[]{
 const valid=BARRIER_FAMILIES.flatMap(f=>[1,2,3].map(n=>barrierKey(f,n as BarrierLevel)));
 return Array.isArray(raw)?valid.filter(id=>raw.includes(id)):[];
}
export function readBarrierProgress(storage:Pick<Storage,'getItem'>=localStorage){
 try{return barrierProgress(JSON.parse(storage.getItem(BARRIER_PROGRESS_KEY)||'[]'));}catch{return [];}
}
export function barrierUnlocked(family:BarrierFamily,level:BarrierLevel,progress:readonly string[]){
 return level===1||progress.includes(barrierKey(family,(level-1) as BarrierLevel));
}
export function recordBarrierProgress(family:BarrierFamily,level:BarrierLevel,storage:Pick<Storage,'getItem'|'setItem'>=localStorage){
 const progress=readBarrierProgress(storage),id=barrierKey(family,level);
 if(!barrierUnlocked(family,level,progress))return progress;
 if(!progress.includes(id)){progress.push(id);try{storage.setItem(BARRIER_PROGRESS_KEY,JSON.stringify(barrierProgress(progress)));}catch{/* private mode */}}
 return progress;
}
export function barrierOrientation(yaw:number){return Math.abs(Math.sin(yaw))>.5?'cross':'along';}
export type BayChoice='build'|'lane'|'wrong';
export function validBarrierPlacement(bay:BayChoice|null,orientation:'along'|'cross',yaw:number,kind:string){
 if(bay!=='build')return bay===null?'Choose the marked build bay.':'Keep the access lane clear and use the marked build bay.';
 if(kind!=='foot'&&orientation!==barrierOrientation(yaw))return 'Turn the piece to match the plan before fitting it.';
 return null;
}
