/** Keeps the original 45 checkpoint save format and hardware inventory token
 * readable without importing the heavy 3D festival layout into Home. */
export const FIELD_PROGRESS_KEY='loadout.field-to-festival.v1';
export const FIELD_RESULTS_KEY='loadout.field-to-festival.results.v1';
export const FIELD_TASK_COUNT=45;
export const FIELD_HARDWARE_CHECKPOINT=8;
export type FieldMode='guided'|'manual';
export type FieldProgress={step:number;hardwareChecked:boolean};
export type FieldRun=FieldProgress&{mode:FieldMode;manualSteps:number;crewSteps:number;untrackedSteps:number;completedAt?:number;completedMode?:FieldMode};
export function normaliseFieldProgress(raw:unknown,max:number):FieldProgress{
 const v=raw&&typeof raw==='object'?raw as Partial<FieldProgress>:{};
 const step=typeof v.step==='number'&&Number.isFinite(v.step)?Math.max(0,Math.min(max,Math.floor(v.step))):0;
 // Legacy saves after stage foundations are already credited, not replayed.
 return {step,hardwareChecked:step>FIELD_HARDWARE_CHECKPOINT||step===FIELD_HARDWARE_CHECKPOINT&&v.hardwareChecked===true};
}
const safeCount=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
export function normaliseFieldRun(raw:unknown,max=FIELD_TASK_COUNT,override?:FieldMode):FieldRun{
 const base=normaliseFieldProgress(raw,max),v=raw&&typeof raw==='object'?raw as Partial<FieldRun>:{};
 const manualSteps=safeCount(v.manualSteps,base.step),crewSteps=safeCount(v.crewSteps,base.step-manualSteps);
 const done=base.step===max&&typeof v.completedAt==='number'&&Number.isSafeInteger(v.completedAt)&&v.completedAt>0&&v.completedAt<=Date.now()&&(v.completedMode==='guided'||v.completedMode==='manual');
 return {...base,mode:override??(v.mode==='guided'?'guided':'manual'),manualSteps,crewSteps,untrackedSteps:base.step-manualSteps-crewSteps,...(done?{completedAt:v.completedAt,completedMode:v.completedMode}:{})};
}
export function readFieldRun(storage?:Pick<Storage,'getItem'>,override?:FieldMode):FieldRun{
 try{return normaliseFieldRun(JSON.parse((storage??localStorage).getItem(FIELD_PROGRESS_KEY)||'null'),FIELD_TASK_COUNT,override);}
 catch{return normaliseFieldRun(null,FIELD_TASK_COUNT,override);}
}
export function saveFieldRun(run:FieldRun,storage?:Pick<Storage,'setItem'>){
 try{(storage??localStorage).setItem(FIELD_PROGRESS_KEY,JSON.stringify({...run,savedAt:Date.now()}));}catch{/* optional storage */}
}
/** Batches never cross the seven signature manual checkpoints or the hardware
 * check. Each batch runs the original individual placement checkpoints. */
export const FIELD_SIGNATURE_STEPS=[0,7,34,38,39,40,44] as const;
const guidedBatches=[
 {start:1,end:7,label:'Groundworks & perimeter'},
 {start:8,end:25,label:'Stage, AV & backline'},
 {start:25,end:34,label:'Festival site & welfare'},
 {start:35,end:38,label:'Food & beverage'},
 {start:41,end:44,label:'Finish the pit'},
] as const;
export function fieldGuidedBatch(step:number){return guidedBatches.find(b=>step>=b.start&&step<b.end);}
export type FieldResult={mode:FieldMode;manualSteps:number;crewSteps:number;untrackedSteps:number;completedAt:number};
export type FieldResults={completions:number;latest:FieldResult|null};
export function readFieldResults(storage?:Pick<Storage,'getItem'>):FieldResults{
 try{
  const raw=JSON.parse((storage??localStorage).getItem(FIELD_RESULTS_KEY)||'null');
  if(!raw||!Number.isSafeInteger(raw.completions)||raw.completions<1||!raw.latest||!Number.isSafeInteger(raw.latest.completedAt)||raw.latest.completedAt<1)return {completions:0,latest:null};
  const v=normaliseFieldRun({...raw.latest,step:FIELD_TASK_COUNT});
  return {completions:Math.min(raw.completions,1000000),latest:{mode:v.mode,manualSteps:v.manualSteps,crewSteps:v.crewSteps,untrackedSteps:v.untrackedSteps,completedAt:raw.latest.completedAt}};
 }catch{return {completions:0,latest:null};}
}
/** Record a completed transition only (not on opening a completed save). */
export function recordFieldResult(run:FieldRun,storage?:Pick<Storage,'getItem'|'setItem'>){
 if(run.step!==FIELD_TASK_COUNT||!run.hardwareChecked)return;
 try{
  const target=storage??localStorage,old=readFieldResults(target);
  const result:FieldResult={mode:run.mode,manualSteps:run.manualSteps,crewSteps:run.crewSteps,untrackedSteps:run.untrackedSteps,completedAt:run.completedAt??Date.now()};
  target.setItem(FIELD_RESULTS_KEY,JSON.stringify({completions:Math.min(old.completions+1,1000000),latest:result}));
 }catch{/* optional storage */}
}
