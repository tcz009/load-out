/** Original arcade career and site stages, not a real event design or installation sequence. */
export const CAPSTONE_KEY='loadout.barrier-capstone.v1';
export const CAPSTONE_SITE_KEY='loadout.barrier-capstone.mojo.v1';
export const CAPSTONE_MASTERY_KEY='loadout.barrier-capstone.mastery.v1';
export const CAPSTONE_BEST_KEY='loadout.barrier-capstone.best-stars.v1';
export const capstoneStars=(s:CapstoneState)=>s.phase!=='complete'?0:s.mistakes===0?3:s.mistakes<=3?2:1;
export const FINAL_MOJO_KEY='loadout.barrier-final-mojo.v1.complete';
export const CAPSTONE_FAMILIES=[
 {id:'shield',name:'SteelShield perimeter',crew:2,batches:4,zone:'Outer fence',description:'Dispatch four perimeter teams; establish the empty festival boundary.'},
 {id:'heras',name:'Heras crew compounds',crew:2,batches:3,zone:'Backstage compounds',description:'Match separate bases and mesh panels to the game compound drawing.'},
 {id:'chapter',name:'Chapter 8 crossing',crew:1,batches:3,zone:'Site access crossing',description:'Keep the crossing lane open in the fictional site puzzle.'},
 {id:'met',name:'Met service barriers',crew:2,batches:3,zone:'Service compound',description:'Build the kit-bay returns and leave the marked delivery route.'},
 {id:'ped',name:'Pedestrian queues',crew:1,batches:4,zone:'Festival entrance',description:'Fit both queue lines and match the entrance arrows.'},
] as const;
export type CapstoneFamily=typeof CAPSTONE_FAMILIES[number];
export type CapstoneState={phase:'setup'|'mojo'|'getout'|'complete';installed:number[];step:'delivery'|'crew'|'fit'|'inspect'|'collect';mistakes:number};
export type CapstoneAction={type:'fit'|'collect'|'mojo-finished'}|{type:'delivery';zone:string}|{type:'crew';count:1|2}|{type:'inspect';matches:boolean};
export function initialCapstone():CapstoneState{return{phase:'setup',installed:CAPSTONE_FAMILIES.map(()=>0),step:'delivery',mistakes:0};}
export function capstoneCurrent(s:CapstoneState){if(s.phase==='setup'){const next=CAPSTONE_FAMILIES.findIndex((f,i)=>s.installed[i]<f.batches);return s.step==='inspect'?(next===-1?CAPSTONE_FAMILIES.length-1:next-1):next;}if(s.phase==='getout'){for(let i=s.installed.length-1;i>=0;i--)if(s.installed[i]>0)return i;}return -1;}
export function capstoneStep(s:CapstoneState,a:CapstoneAction):{state:CapstoneState;issue?:string}{
 const ok=(p:Partial<CapstoneState>)=>({state:{...s,...p}}),bad=(issue:string)=>({state:{...s,mistakes:s.mistakes+1},issue});
 if(s.phase==='mojo'&&a.type==='mojo-finished')return ok({phase:'getout',step:'collect'});
 const i=capstoneCurrent(s),f=CAPSTONE_FAMILIES[i];if(!f)return bad('Finish the current game stage first.');
 if(s.phase==='setup'){
  if(s.step==='delivery'&&a.type==='delivery')return a.zone===f.zone?ok({step:'crew'}):bad('That delivery belongs at the marked '+f.zone+' zone.');
  if(s.step==='crew'&&a.type==='crew')return a.count===f.crew?ok({step:'fit'}):bad('Match the crew shown on the game drawing.');
  if(s.step==='fit'&&a.type==='fit'){const installed=[...s.installed];installed[i]++;const finished=installed[i]===f.batches;return ok({installed,step:finished?'inspect':'fit'});}
  if(s.step==='inspect'&&a.type==='inspect')return a.matches?ok({step:'delivery',phase:i===CAPSTONE_FAMILIES.length-1?'mojo':'setup'}):bad('The virtual run still needs its drawing check.');
 }
 if(s.phase==='getout'&&s.step==='collect'&&a.type==='collect'){const installed=[...s.installed];installed[i]--;return ok({installed,phase:installed.every(n=>n===0)?'complete':'getout'});}
 return bad('Finish the current game action first.');
}
export function capstoneValid(s:unknown):s is CapstoneState{
 if(!s||typeof s!=='object')return false;const v=s as CapstoneState;
 if(!['setup','mojo','getout','complete'].includes(v.phase)||!Array.isArray(v.installed)||v.installed.length!==CAPSTONE_FAMILIES.length||v.installed.some((n,i)=>!Number.isInteger(n)||n<0||n>CAPSTONE_FAMILIES[i].batches)||!Number.isInteger(v.mistakes)||v.mistakes<0)return false;
 if(v.phase==='setup'){const i=capstoneCurrent(v);return i>=0&&['delivery','crew','fit','inspect'].includes(v.step)&&v.installed.slice(i+1).every(n=>n===0)&&(v.step==='inspect'?v.installed[i]===CAPSTONE_FAMILIES[i].batches:v.step==='fit'||v.installed[i]===0);}
 if(v.phase==='mojo')return v.step==='delivery'&&v.installed.every((n,i)=>n===CAPSTONE_FAMILIES[i].batches);
 if(v.phase==='getout'){const i=capstoneCurrent(v);return i>=0&&v.step==='collect'&&v.installed.slice(0,i).every((n,j)=>n===CAPSTONE_FAMILIES[j].batches);}
 return v.step==='collect'&&v.installed.every(n=>n===0);
}
export function readCapstone(storage:Pick<Storage,'getItem'>=localStorage):CapstoneState{try{const s=JSON.parse(storage.getItem(CAPSTONE_KEY)||'null');return capstoneValid(s)?s:initialCapstone();}catch{return initialCapstone();}}
export function saveCapstone(s:CapstoneState,storage:Pick<Storage,'setItem'|'getItem'>=localStorage){try{storage.setItem(CAPSTONE_KEY,JSON.stringify(s));if(s.phase==='complete'){storage.setItem(CAPSTONE_MASTERY_KEY,'true');storage.setItem(CAPSTONE_BEST_KEY,String(Math.max(capstoneStars(s),Number(storage.getItem(CAPSTONE_BEST_KEY))||0)));}}catch{}}
export function capstoneDone(storage:Pick<Storage,'getItem'>=localStorage){try{return storage.getItem(CAPSTONE_MASTERY_KEY)==='true'||readCapstone(storage).phase==='complete';}catch{return false;}}
export function finalMojoDone(storage:Pick<Storage,'getItem'>=localStorage){try{return storage.getItem(FINAL_MOJO_KEY)==='true';}catch{return false;}}
export function markFinalMojo(storage:Pick<Storage,'setItem'>=localStorage){try{storage.setItem(FINAL_MOJO_KEY,'true');}catch{}}
