import {browserStorage,type StorageLike} from '../game/save';

/** Separate, versioned Workshop history. No loading-career stars, credits,
 * training tickets, checkpoint or in-progress state are granted here. */
export const SUPPORT_COMPLETIONS_KEY='loadout.support-completions.v1';
export const SUPPORT_JOB_IDS=['open-car-park','open-fizzy-pop-run','open-water-round','open-red-can-round','open-yellow-folding','open-sort-cage-round','open-signal-round'] as const;
export type SupportJobId=typeof SUPPORT_JOB_IDS[number];
export type SupportCompletions=Partial<Record<SupportJobId,number>>;
type StoragePort=Pick<StorageLike,'getItem'|'setItem'>;
const isRecord=(v:unknown):v is Record<string,unknown>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
export const isSupportJob=(action:string):action is SupportJobId=>SUPPORT_JOB_IDS.some(id=>id===action);

/** Null means unreadable or incompatible; leave that saved data untouched. */
function readLedger(storage:StoragePort|null):SupportCompletions|null{
 if(!storage)return null;
 try{
  const raw=storage.getItem(SUPPORT_COMPLETIONS_KEY);if(raw===null)return {};
  const value:unknown=JSON.parse(raw);
  if(!isRecord(value)||value.version!==1||!isRecord(value.completedRuns))return null;
  const result:SupportCompletions={};
  for(const [id,count] of Object.entries(value.completedRuns)){
   if(!isSupportJob(id)||typeof count!=='number'||!Number.isSafeInteger(count)||count<1)return null;
   result[id]=count;
  }
  return result;
 }catch{return null;}
}
export function readSupportCompletions(storage:StoragePort|null=browserStorage()):SupportCompletions{return readLedger(storage)??{};}
/** Only invoked by a terminal scene's completed-run gate. Never write other saves. */
export function recordSupportCompletion(job:SupportJobId,storage:StoragePort|null=browserStorage()):boolean{
 if(!isSupportJob(job)||!storage)return false;
 const ledger=readLedger(storage);if(ledger===null)return false;
 const count=ledger[job]??0;if(count>=Number.MAX_SAFE_INTEGER)return false;
 try{storage.setItem(SUPPORT_COMPLETIONS_KEY,JSON.stringify({version:1,completedRuns:{...ledger,[job]:count+1}}));return true;}catch{return false;}
}
/** One notification per real scene run. Replaying an actual support round starts
 * a fresh run; exiting or resetting before the terminal gate cannot count. */
export class SupportCompletionRun{
 private reported=false;
 finish(record:()=>void):void{if(this.reported)return;this.reported=true;record();}
 reset():void{this.reported=false;}
}
