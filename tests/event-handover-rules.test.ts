import {describe,it,expect} from 'vitest';
import {eventCanSealCrossings,eventCanOpen,eventCanReleasePlant,eventHandoverStep,type EventHandoverState} from '../src/barrier/event-handover-rules';
const ready:EventHandoverState={stackDelivered:true,fixedRunsComplete:true,lastTruckAway:true,vehicleGateClosed:true,primaryParked:true,helperParked:true,plantIdle:true,finalPedComplete:true,allShowKitReady:true};
describe('shared fictional event sequence',()=>{
 it('holds every missing prerequisite, and never seals on a moving machine',()=>{
  expect(eventCanOpen(ready)).toBe(true);
  for(const key of Object.keys(ready) as (keyof EventHandoverState)[])expect(eventCanOpen({...ready,[key]:false})).toBe(false);
  for(const key of ['lastTruckAway','vehicleGateClosed','primaryParked','helperParked','plantIdle'] as const)expect(eventCanSealCrossings({...ready,[key]:false})).toBe(false);
  expect(eventHandoverStep({...ready,stackDelivered:false})).toBe('deliver-ped-stack');
  expect(eventHandoverStep({...ready,finalPedComplete:false})).toBe('fit-final-ped');
 });
 it('requires audience clear, cleaning complete and reopened crossings',()=>{
  const state={audienceClear:true,cleaningComplete:true,pedCrossingsOpen:true};
  expect(eventCanReleasePlant(state)).toBe(true);
  for(const key of Object.keys(state) as (keyof typeof state)[])expect(eventCanReleasePlant({...state,[key]:false})).toBe(false);
 });
});
