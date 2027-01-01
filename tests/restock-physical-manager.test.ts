import {describe,it,expect} from 'vitest';
import {createRestockCrewBoard,RESTOCK_CREW,RESTOCK_SUPPLIER_TASK,restockForkTask,restockBarTask,restockPalletId,restockMoveOrder,restockOperationKeys,restockStageKeys,restockBarKeys,restockAsset,restockPalletChecked,restockForkClear,restockStoredPose,restockHandoverReady} from '../src/site-service/restock-crew-board';
import {newRoom,deliver,begin,pickUp,finish,cancel,drive,tally,type Stockroom,type Order} from '../src/site-service/restock';
import {RESTOCK_STORAGE,SLOTS} from '../src/site-service/restock-plan';
import {SHOW_CONTROL_CORE,SITE_TERRY} from '../src/living-festival/crew-roster';
import type {PhysicalManagerBoard,WorkLease} from '../src/living-festival/physical-manager';
const slots=SLOTS;
const owner={eventId:'festival-supply',runId:'run-1'};
function initial(){let room=newRoom({stores:{truck:{kind:'truck',doors:'driving',away:true}},bays:[1,2,3,4].map(i=>'bar-'+i)});for(let i=0;i<4;i++){const result=deliver(room,restockPalletId(i),'pop',{in:'slot',store:'truck',slot:slots[i]});expect(result.refused).toBeNull();room=result.room;}return room;}
const reserve=(b:PhysicalManagerBoard,task:string,person:string)=>{const r=b.reserve(task,person);expect(r.refusal).toBeNull();return r.lease!;};
const operation=(b:PhysicalManagerBoard,w:WorkLease,id:string,keys:readonly string[])=>{const r=b.reserveOperation(w,id,keys);expect(r.refusal).toBeNull();return r.lease!;};
function doOrder(board:PhysicalManagerBoard,work:WorkLease,room:Stockroom,order:Order){const pre=begin(room,order);expect(pre.refused).toBeNull();const op=operation(board,work,pre.id!,restockOperationKeys(room,order));expect(board.arrive(op)).toBe(true);const finished=finish(pre.room,pre.id!);expect(finished.refused).toBeNull();expect(board.finishOperation(op)).toBe(true);return finished.room;}
function parked(board:PhysicalManagerBoard,room:Stockroom){const supplier=reserve(board,RESTOCK_SUPPLIER_TASK,RESTOCK_CREW.cold.id),arrive=operation(board,supplier,'arrive',[restockAsset('truck')]);const driving=drive(room,'truck',false);expect(driving.refused).toBeNull();expect(board.arrive(arrive)).toBe(true);expect(board.finishOperation(arrive)).toBe(true);room=doOrder(board,supplier,driving.room,{do:'doors',store:'truck',to:'loading',crew:'cold-driver'});return {supplier,room};}

describe('managed physical Restock packages retain actual stock identities',()=>{
 it('uses distinct stable names and role-qualified actual actor slots',()=>{
  const prior=[...SHOW_CONTROL_CORE.map(p=>p.name),SITE_TERRY.name,'Ravi','Nia','Alex','Jo'];const existingIds=[...SHOW_CONTROL_CORE.map(p=>p.id),SITE_TERRY.id];
  expect(new Set(Object.values(RESTOCK_CREW).map(p=>p.name)).size).toBe(3);expect(Object.values(RESTOCK_CREW).every(p=>!prior.includes(p.name)&&!existingIds.includes(p.id))).toBe(true);
  expect(Object.values(RESTOCK_CREW).map(p=>p.role)).toEqual(['Delivery driver','Forklift driver','Bar crew']);const board=createRestockCrewBoard(owner,initial(),4);
  expect(board.reserve(RESTOCK_SUPPLIER_TASK,RESTOCK_CREW.fork.id).refusal).toMatch(/wrong crew/i);expect(board.snapshot().tasks).toHaveLength(9);expect(board.snapshot().claims).toEqual([]);
 });
 it('uses the same actual pallet through cold staging, manual pickup, wrong-drop retry, reverse clearance, bar storage and supplier departure',()=>{
  let room=initial();const board=createRestockCrewBoard(owner,room,4),a=parked(board,room);room=a.room;const supplier=a.supplier;expect(tally(room).pop).toBe(96);
  for(let i=0;i<4;i++){
   const id=restockPalletId(i),forkTask=restockForkTask(id),barTask=restockBarTask(id),move=restockMoveOrder(i);
   // Pure preflight cannot change stock or create a ghost local order.
   const preflight=begin(room,move);expect(preflight.refused).toBeNull();expect(Object.keys(room.jobs)).toEqual([]);expect(room.pallets[id].at.in).toBe('slot');
   const stage=operation(board,supplier,'stage-'+id,restockStageKeys(i));expect(board.arrive(stage)).toBe(true);expect(board.reserve(forkTask,RESTOCK_CREW.fork.id).refusal).toMatch(/reserved/i);expect(board.reserve(barTask,RESTOCK_CREW.bar.id).refusal).toMatch(/reserved/i);expect(board.finishOperation(stage)).toBe(true);
   const fork=reserve(board,forkTask,RESTOCK_CREW.fork.id);let work=begin(room,move);expect(work.refused).toBeNull();let op=operation(board,fork,work.id!,restockOperationKeys(room,move));room=work.room;expect(board.snapshot().tasks.find(t=>t.id===forkTask)?.status).toBe('assigned');expect(board.finishOperation(op)).toBe(false);
   let picked=pickUp(room,work.id!);expect(picked.refused).toBeNull();expect(board.arrive(op)).toBe(true);room=picked.room;expect(room.pallets[id].at).toEqual({in:'fork',crew:'fork-driver'});
   if(i===0){
    const oldOp=op,oldId=work.id!;const wrong=cancel(room,oldId,{x:2.4,z:6.2});expect(wrong.refused).toBeNull();expect(board.cancelOperation(oldOp)).toBe(true);room=wrong.room;expect(room.pallets[id].at).toEqual({in:'floor',x:2.4,z:6.2});expect(tally(room).pop).toBe(96);
    expect(board.snapshot().claims).toContain('restock:pallet:'+id);expect(board.reserve(barTask,RESTOCK_CREW.bar.id).refusal).toMatch(/reserved/i);expect(board.complete(fork,false)).toBe(false);
    work=begin(room,move);expect(work.refused).toBeNull();expect(work.id).not.toBe(oldId);op=operation(board,fork,work.id!,restockOperationKeys(room,move));room=work.room;
    expect(board.cancelOperation(oldOp)).toBe(false);expect(board.finishOperation(oldOp)).toBe(false);expect(board.arrive(oldOp)).toBe(false);expect(board.snapshot().operations).toBe(1);
    picked=pickUp(room,work.id!);expect(picked.refused).toBeNull();expect(board.arrive(op)).toBe(true);room=picked.room;
   }
   const dropped=finish(room,work.id!);expect(dropped.refused).toBeNull();expect(board.finishOperation(op)).toBe(true);room=dropped.room;expect(restockPalletChecked(room,i)).toBe(true);expect(tally(room).pop).toBe(96);
   // A logical drop is not safe handover: the actual player must withdraw.
   for(const [inserted,distance,speed,carrying] of [[-.1,3.5,0,false],[-.3,3.3,0,false],[.02,8.05,.002,false],[.02,8.05,0,true],[-.3,4,.002,false],[-.3,4,0,true]] as const)expect(restockForkClear(room,i,inserted,distance,speed,carrying)).toBe(false);
   expect(board.complete(fork,restockForkClear(room,i,-.1,3.5,0,false))).toBe(false);expect(board.reserve(barTask,RESTOCK_CREW.bar.id).refusal).toMatch(/reserved/i);expect(board.snapshot().claims).toContain('restock:vehicle:F25');
   // 1 January, in a test: backed right out and turned side on, 8 m away, and still told to reverse clear.
   expect(restockForkClear(room,i,.02,8.05,0,false)).toBe(true);
   expect(board.complete(fork,restockForkClear(room,i,-.3,4,0,false))).toBe(true);expect(board.snapshot().claims).not.toContain('restock:vehicle:F25');
   const bar=reserve(board,barTask,RESTOCK_CREW.bar.id),transfer=operation(board,bar,'store-'+id,restockBarKeys(i));expect(board.arrive(transfer)).toBe(true);expect(board.snapshot().claims).toContain('restock:pallet:'+id);expect(board.snapshot().claims).toContain('restock:pallet-jack');
   const [sx,sz]=RESTOCK_STORAGE[i],at={x:sx,y:0,z:sz,yaw:Math.PI*1.5};for(const off of [{x:0},{y:.1},{z:sz+.2},{yaw:.4}])expect(restockStoredPose(i,{...at,...off})).toBe(false);expect(board.complete(bar,false)).toBe(false);
   for(const yaw of [0,Math.PI/2,-Math.PI/2])expect(restockStoredPose(i,{...at,yaw}),'square, whichever end').toBe(true);expect(board.finishOperation(transfer)).toBe(true);expect(board.complete(bar,restockPalletChecked(room,i)&&restockStoredPose(i,at))).toBe(true);expect(board.snapshot().claims).not.toContain('restock:pallet:'+id);expect(board.snapshot().claims).toContain('restock:truck');
  }
  expect(restockHandoverReady(room,4,4,false)).toBe(false);expect(board.allComplete).toBe(false);expect(board.complete(supplier,false)).toBe(false);
  room=doOrder(board,supplier,room,{do:'doors',store:'truck',to:'driving',crew:'cold-driver'});const depart=operation(board,supplier,'depart',[restockAsset('truck')]);expect(board.arrive(depart)).toBe(true);const away=drive(room,'truck',true);expect(away.refused).toBeNull();expect(board.finishOperation(depart)).toBe(true);room=away.room;
  expect(restockHandoverReady(room,4,4,false)).toBe(true);expect(board.complete(supplier,restockHandoverReady(room,4,4,false))).toBe(true);expect(board.allComplete).toBe(true);expect(board.snapshot().claims).toEqual([]);expect(board.snapshot().operations).toBe(0);expect(tally(room).pop).toBe(96);
  expect(Object.values(room.pallets).map(p=>[p.id,p.count,p.wrapped,p.at])).toEqual([1,2,3,4].map(i=>['pop-'+i,24,true,{in:'bay',bay:'bar-'+i}]));
 });
 it('aborts an actual picked pallet without fabricating a floor drop, job completion or fresh event ownership',()=>{
  let room=initial();const board=createRestockCrewBoard(owner,room,4),a=parked(board,room);room=a.room;
  const stage=operation(board,a.supplier,'stage-pop-1',restockStageKeys(0));expect(board.arrive(stage)).toBe(true);expect(board.finishOperation(stage)).toBe(true);
  const fork=reserve(board,restockForkTask('pop-1'),RESTOCK_CREW.fork.id),move=restockMoveOrder(0),work=begin(room,move),op=operation(board,fork,work.id!,restockOperationKeys(room,move));room=work.room;const picked=pickUp(room,work.id!);expect(picked.refused).toBeNull();expect(board.arrive(op)).toBe(true);room=picked.room;
  board.dispose();board.dispose();expect(board.snapshot().claims).toEqual([]);expect(board.snapshot().operations).toBe(0);expect(board.allComplete).toBe(false);expect(board.complete(fork,true)).toBe(false);expect(board.finishOperation(op)).toBe(false);expect(room.pallets['pop-1'].at.in).toBe('fork');expect(tally(room).pop).toBe(96);
  const freshRoom=initial(),fresh=createRestockCrewBoard({eventId:owner.eventId,runId:'run-2'},freshRoom,4);expect(fresh.snapshot().tasks.every(t=>t.status==='open')).toBe(true);expect(freshRoom.pallets['pop-1'].at.in).toBe('slot');expect(fresh.cancelOperation(op)).toBe(false);expect(fresh.complete(fork,true)).toBe(false);expect(fresh.snapshot().claims).toEqual([]);
 });
});
