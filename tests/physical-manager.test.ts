import {describe,it,expect} from 'vitest';
import {PhysicalManagerBoard,type PhysicalTaskSpec} from '../src/living-festival/physical-manager';
import {advanceManager,finishManagerJob,activeJob,type ManagerState} from '../src/living-festival/manager';
import {SECURITY_LEE,SITE_TERRY,SHOW_CONTROL_CORE} from '../src/living-festival/crew-roster';
import {createCarParkCrewBoard,carParkOperationKeys,CAR_PARK_TASKS} from '../src/site-service/car-park-crew-board';
import {initialCarPark} from '../src/site-service/car-park-slice-plan';
import {begin,finish,cancel,whereIs,type Order} from '../src/site-service/car-park';
const owner={eventId:'festival-a',runId:'run-1'};
const siteSpec:PhysicalTaskSpec={id:'site',title:'Site kit',detail:'Place kit',role:SITE_TERRY.role,personId:SITE_TERRY.id,resources:['cage','item:cone']};
const gateSpec:PhysicalTaskSpec={id:'gate',title:'Gate',detail:'Secure gate',role:SECURITY_LEE.role,personId:SECURITY_LEE.id,resources:['gate','bay']};
const board=()=>new PhysicalManagerBoard(owner,[SITE_TERRY,SECURITY_LEE],[siteSpec,gateSpec]);
const take=(b:PhysicalManagerBoard,id='site',person=SITE_TERRY.id)=>{const r=b.reserve(id,person);expect(r.refusal).toBeNull();return r.lease!;};
const op=(b:PhysicalManagerBoard,work:ReturnType<typeof take>,id='j1',keys=['cage'])=>{const r=b.reserveOperation(work,id,keys);expect(r.refusal).toBeNull();return r.lease!;};

describe('event-owned physical manager calls',()=>{
 it('retains canonical Lee and Sam; chooses distinct site worker without changing a role',()=>{
  expect(SHOW_CONTROL_CORE.map(x=>[x.id,x.name,x.role])).toEqual([['person-0','Jim','Gaffer'],['person-1','Maya','Stage manager'],['person-2','Sam','Safety officer'],['person-3','Lee','Security lead']]);
  expect(SECURITY_LEE.name).toBe('Lee');expect(SITE_TERRY.role).toBe('Site crew');expect(SHOW_CONTROL_CORE.some(x=>x.name===SITE_TERRY.name||x.id===SITE_TERRY.id)).toBe(false);
 });
 it('uses named role, refuses duplicate crew and unrelated resource owners without mutating them',()=>{
  const b=new PhysicalManagerBoard(owner,[SITE_TERRY,SECURITY_LEE],[siteSpec,gateSpec,{...siteSpec,id:'site2',resources:['other']},{...gateSpec,id:'conflict',resources:['cage']}]);
  expect(b.reserve('site',SECURITY_LEE.id).refusal).toMatch(/wrong crew/i);expect(b.snapshot().claims).toEqual([]);
  const w=take(b);expect(b.reserve('site',SITE_TERRY.id).lease).toBe(w);expect(b.reserve('site2',SITE_TERRY.id).refusal).toMatch(/already on a job/i);expect(b.reserve('conflict',SECURITY_LEE.id).refusal).toMatch(/reserved/i);
  expect(b.snapshot().tasks.map(j=>j.status)).toEqual(['assigned','open','open','open']);
  expect(b.snapshot().claims).toEqual(['cage','crew:site-terry','item:cone']);
 });
 it('requires actual operation arrival, successful reducer proof, no pending work; never marks a timer as finished',()=>{
  const b=board(),w=take(b),o=op(b,w);expect(b.snapshot().tasks[0].status).toBe('assigned');expect(b.complete(w,true)).toBe(false);expect(b.finishOperation(o)).toBe(false);expect(b.arrive(o)).toBe(true);expect(b.snapshot().tasks[0].status).toBe('on-site');expect(b.complete(w,true)).toBe(false);
  expect(b.finishOperation(o)).toBe(true);expect(b.finishOperation(o)).toBe(false);expect(b.complete(w,false)).toBe(false);expect(b.snapshot().claims).toContain('crew:site-terry');
  const another=op(b,w,'j2',['item:cone']);expect(b.arrive(another)).toBe(true);expect(b.finishOperation(another)).toBe(true);expect(b.complete(w,true)).toBe(true);expect(b.complete(w,true)).toBe(false);expect(b.snapshot().tasks[0].status).toBe('complete');expect(b.snapshot().claims).toEqual([]);
  const state:ManagerState={jobs:[{id:'physical',title:'Physical',detail:'Real reducer',role:'Security lead',destination:'entry',release:0,deadline:2,status:'on-site',physical:true,personId:SECURITY_LEE.id}],commands:[]};
  finishManagerJob(state.jobs[0],1);advanceManager(state,5);expect(state.jobs[0].status).toBe('on-site');expect(activeJob(state,SECURITY_LEE.id)).toBe(state.jobs[0]);
 });
 it('blocks cross-package operation claims but permits own nested package resource and maintains the other claim',()=>{
  const b=board(),s=take(b),g=take(b,'gate',SECURITY_LEE.id),o=op(b,s,'local',['cage','+extra']);
  expect(b.reserveOperation(g,'gate-1',['cage']).refusal).toMatch(/reserved/i);expect(b.reserveOperation(s,'dup',['extra']).refusal).toMatch(/busy/i);
  expect(b.arrive(o)).toBe(true);expect(b.finishOperation(o)).toBe(true);expect(b.snapshot().claims).not.toContain('extra');
  expect(b.snapshot().claims).toContain('gate');expect(b.snapshot().claims).toContain('crew:site-terry');
 });
 it('rolls back untouched package after route preflight; stale and double release cannot affect a fresh owner or lease',()=>{
  const b=board(),w=take(b),o=op(b,w);expect(b.cancelOperation(o)).toBe(true);expect(b.cancelOperation(o)).toBe(false);expect(b.releaseUnstarted(w)).toBe(true);expect(b.snapshot().tasks[0].status).toBe('open');expect(b.snapshot().claims).toEqual([]);
  const second=take(b),current=op(b,second);expect(second).not.toBe(w);expect(b.releaseUnstarted(w)).toBe(false);expect(b.arrive(o)).toBe(false);expect(b.cancelOperation(o)).toBe(false);expect(b.snapshot().operations).toBe(1);
  const other=new PhysicalManagerBoard({eventId:'festival-b',runId:'run-1'},[SITE_TERRY,SECURITY_LEE],[siteSpec,gateSpec]);const independent=take(other);expect(other.releaseUnstarted(second)).toBe(false);expect(b.releaseUnstarted(independent)).toBe(false);expect(other.snapshot().claims).toContain('cage');
  expect(b.cancelOperation(current)).toBe(true);expect(b.releaseUnstarted(second)).toBe(true);expect(other.snapshot().claims).toContain('cage');
 });
 it('keeps the assigned worker and stock between actual reducer operations, releases all on abort',()=>{
  let p=initialCarPark();const b=createCarParkCrewBoard(owner,p),w=take(b,CAR_PARK_TASKS.site);
  const cage:Order={do:'cage',on:true,crew:'site'},c=begin(p,cage);expect(c.refused).toBeNull();const first=op(b,w,c.id!,carParkOperationKeys(cage,p));p=c.park;expect(b.arrive(first)).toBe(true);const open=finish(p,c.id!);expect(open.refused).toBeNull();p=open.park;expect(b.finishOperation(first)).toBe(true);
  const cones:Order={do:'take',from:'cage',slot:3,count:4,crew:'site'},t=begin(p,cones);const loading=op(b,w,t.id!,carParkOperationKeys(cones,p));p=t.park;expect(b.arrive(loading)).toBe(true);const held=finish(p,t.id!);expect(held.refused).toBeNull();p=held.park;expect(b.finishOperation(loading)).toBe(true);expect(p.hands.site).toHaveLength(4);expect(b.releaseUnstarted(w)).toBe(false);expect(b.snapshot().claims).toContain('crew:site-terry');
  const place:Order={do:'place',at:{x:-3.6,z:3.3,heading:0},crew:'site'},placing=begin(p,place);const pending=op(b,w,placing.id!,carParkOperationKeys(place,p));p=placing.park;const blocked=structuredClone(p);blocked.blocked.push({x:-3.6,z:3.3,hx:.5,hz:.5});expect(finish(blocked,placing.id!).refused).not.toBeNull();const cancelled=cancel(p,placing.id!);expect(cancelled.refused).toBeNull();p=cancelled.park;expect(b.cancelOperation(pending)).toBe(true);expect(p.hands.site).toHaveLength(4);expect(Object.values(whereIs(p)).every(x=>x.length===1)).toBe(true);expect(Object.keys(p.jobs)).toHaveLength(0);expect(b.snapshot().claims).toContain('crew:site-terry');
  b.dispose();b.dispose();expect(b.snapshot().claims).toEqual([]);expect(b.snapshot().operations).toBe(0);expect(b.snapshot().tasks.map(j=>j.status)).toEqual(['open','open']);expect(b.allComplete).toBe(false);expect(b.arrive(pending)).toBe(false);expect(b.complete(w,true)).toBe(false);expect(b.reserve(CAR_PARK_TASKS.site,SITE_TERRY.id).refusal).toMatch(/ended/i);
 });
});
