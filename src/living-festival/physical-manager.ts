import {assignManager,activeJob,type ManagerJob,type ManagerRole,type ManagerState} from './manager';
import type {NamedCrew} from './crew-roster';

/** The caller owns this event/run. Stand-alone Workshop jobs get their own
 * context, never the globally saved Living Festival practice state. */
export type PhysicalOwner={eventId:string;runId:string};
export type PhysicalTaskSpec={id:string;title:string;detail:string;role:ManagerRole;personId:string;resources:readonly string[]};
export type WorkLease=Readonly<{owner:Readonly<PhysicalOwner>;taskId:string;serial:number}>;
export type OperationLease=Readonly<{work:WorkLease;localId:string;serial:number}>;
type WorkResult={lease:WorkLease;created:boolean;refusal:null}|{lease:null;created:false;refusal:string};
type OperationResult={lease:OperationLease;refusal:null}|{lease:null;refusal:string};
type Work={lease:WorkLease;keys:Set<string>;touched:boolean};
type Operation={lease:OperationLease;keys:Set<string>;arrived:boolean};
const noWork=(refusal:string):WorkResult=>({lease:null,created:false,refusal});
const noOperation=(refusal:string):OperationResult=>({lease:null,refusal});

/** Explicit physical extension of the same role/activeJob/ManagerState model
 * used by Show Control. Only the scene holding the current lease can confirm an
 * actual handover. No ticking, dwell, timers, new actors or saved in-progress work. */
export class PhysicalManagerBoard{
 readonly owner:Readonly<PhysicalOwner>;
 private readonly state:ManagerState;
 private readonly specs:ReadonlyMap<string,PhysicalTaskSpec>;
 private readonly roster:ReadonlyMap<string,NamedCrew>;
 private readonly work=new Map<string,Work>();
 private readonly operations=new Map<OperationLease,Operation>();
 private serial=0;
 private disposed=false;
 constructor(owner:PhysicalOwner,crew:readonly NamedCrew[],specs:readonly PhysicalTaskSpec[]){
  if(!owner.eventId||!owner.runId)throw new Error('Physical board requires an event and run owner.');
  this.owner=Object.freeze({...owner});this.roster=new Map(crew.map(p=>[p.id,{...p}]));this.specs=new Map(specs.map(s=>[s.id,{...s,resources:[...s.resources]}]));
  if(this.roster.size!==crew.length||this.specs.size!==specs.length)throw new Error('Duplicate physical crew/task identity.');
  for(const task of specs)if(this.roster.get(task.personId)?.role!==task.role)throw new Error('Physical task has no matching named worker.');
  this.state={jobs:specs.map(s=>({id:s.id,title:s.title,detail:s.detail,role:s.role,destination:'entry',release:0,deadline:Number.MAX_SAFE_INTEGER,status:'open',physical:true})),commands:[]};
 }
 private current(lease:WorkLease):Work|undefined{const w=this.work.get(lease.taskId);return !this.disposed&&w?.lease===lease?w:undefined;}
 private job(id:string):ManagerJob|undefined{return this.state.jobs.find(j=>j.id===id);}
 private outsideClaims(except?:WorkLease){
  const keys=new Set<string>();for(const w of this.work.values())if(w.lease!==except)for(const key of w.keys)keys.add(key);
  for(const o of this.operations.values())if(o.lease.work!==except)for(const key of o.keys)keys.add(key);return keys;
 }
 private keys(values:readonly string[]){return new Set(values.map(key=>key.replace(/^\+/,'')));}
 /** A package owns a crew member and named equipment from its first physical
  * action until its true handover; the same worker stays busy between actions. */
 reserve(taskId:string,personId:string):WorkResult{
  if(this.disposed)return noWork('This run has ended.');
  const spec=this.specs.get(taskId),person=this.roster.get(personId),job=this.job(taskId);
  if(!spec||!person||!job)return noWork('Unknown crew member or task.');
  if(spec.personId!==person.id||spec.role!==person.role)return noWork('Wrong crew for this physical call.');
  const existing=this.work.get(taskId);if(existing&&job.personId===person.id)return {lease:existing.lease,created:false,refusal:null};
  if(activeJob(this.state,person.id))return noWork('That crew member is already on a job.');
  const keys=this.keys(['crew:'+person.id,...spec.resources]),occupied=this.outsideClaims();
  if([...keys].some(k=>occupied.has(k)))return noWork('That equipment or space is already reserved.');
  const refusal=assignManager(this.state,0,taskId,person.id,person.role);if(refusal)return noWork(refusal);
  const lease:WorkLease=Object.freeze({owner:this.owner,taskId,serial:++this.serial});this.work.set(taskId,{lease,keys,touched:false});
  return {lease,created:true,refusal:null};
 }
 /** The reducer has already validated the local order but hasn't committed it
  * yet. Cross-work conflicts are refused before the scene replaces its state. */
 reserveOperation(work:WorkLease,localId:string,values:readonly string[]):OperationResult{
  if(!this.current(work))return noOperation('That work package is no longer held.');
  const keys=this.keys(values),outside=this.outsideClaims(work);
  if([...keys].some(k=>outside.has(k)))return noOperation('That equipment or space is already reserved.');
  for(const other of this.operations.values())if(other.lease.work===work&&(other.lease.localId===localId||[...keys].some(k=>other.keys.has(k))))return noOperation('That physical operation is already busy.');
  const lease:OperationLease=Object.freeze({work,localId,serial:++this.serial});this.operations.set(lease,{lease,keys,arrived:false});return {lease,refusal:null};
 }
 /** Called by the actual route arrival callback, not by wall-clock time. */
 arrive(operation:OperationLease):boolean{
  const reservation=this.operations.get(operation);if(!reservation)return false;const w=this.current(operation.work),job=this.job(operation.work.taskId);if(!w||!job||!['assigned','on-site'].includes(job.status))return false;
  reservation.arrived=true;job.status='on-site';return true;
 }
 /** The scene commits its pure local reducer first, then releases this action.
  * The package itself remains assigned, including when hands contain stock. */
 finishOperation(lease:OperationLease):boolean{
  const w=this.current(lease.work),op=this.operations.get(lease);if(!w||!op?.arrived)return false;this.operations.delete(lease);w.touched=true;return true;
 }
 cancelOperation(lease:OperationLease):boolean{return !!this.current(lease.work)&&this.operations.delete(lease);}
 /** A failed first preflight may free the untouched package. Once actual stock
  * work has happened, keep its owner across retry rather than lose its crew. */
 releaseUnstarted(lease:WorkLease):boolean{
  const w=this.current(lease),j=this.job(lease.taskId);if(!w||!j||w.touched||[...this.operations.values()].some(o=>o.lease.work===lease))return false;
  this.work.delete(lease.taskId);j.status='open';delete j.personId;delete j.completedAt;return true;
 }
 /** No automatic finish. The actual scene must provide its terminal predicate,
  * with no active suborder and a worker who genuinely reached the work point. */
 complete(lease:WorkLease,physicalProof:boolean):boolean{
  const w=this.current(lease),j=this.job(lease.taskId);if(!w||!j||!physicalProof||!w.touched||j.status!=='on-site'||[...this.operations.values()].some(o=>o.lease.work===lease))return false;
  j.status='complete';this.work.delete(lease.taskId);return true;
 }
 isComplete(taskId:string){return this.job(taskId)?.status==='complete';}
 get allComplete(){return this.state.jobs.every(j=>j.status==='complete');}
 /** Read-only projection for the actual scene HUD. No private actor or input
  * mutation hooks are exposed to browser tests. */
 snapshot(){
  const resources=new Set<string>();for(const w of this.work.values())for(const k of w.keys)resources.add(k);for(const o of this.operations.values())for(const k of o.keys)resources.add(k);
  return {owner:{...this.owner},tasks:this.state.jobs.map(j=>({id:j.id,title:j.title,role:j.role,status:j.status,person:this.roster.get(this.specs.get(j.id)!.personId)!.name,personId:this.specs.get(j.id)!.personId,assigned:j.personId??null})),claims:[...resources].sort(),operations:this.operations.size};
 }
 /** Closing/aborting a standalone shift cannot leave ghost ownership. No
  * success is manufactured and no prior completion history is touched. */
 dispose():void{
  if(this.disposed)return;this.disposed=true;this.operations.clear();this.work.clear();
  for(const j of this.state.jobs)if(j.status==='assigned'||j.status==='on-site'){j.status='open';delete j.personId;}
 }
}
