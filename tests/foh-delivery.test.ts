import { expect, test } from 'vitest';
import { FOH_SCENARIO, FOH_PARK_Z, TELE_CHALLENGES, boundedPose, handlePallet, initialJob, move, readTeleProgress, socket, type Job, type Pose } from '../src/telehandler/job';

const shift = (job:Job, changes:Partial<Pose>) => move(job,{...job.pose,...changes});
function liftOne(job:Job){
  job=shift(job,{z:FOH_SCENARIO.pickup-3});
  job=handlePallet(job);expect(job.phase).toBe('carry');
  const before=job;
  job=shift(job,{z:FOH_SCENARIO.stop});
  expect(handlePallet(job).phase).toBe('carry'); // cannot claim delivery from ground level
  expect(job.delivered).toBe(before.delivered);
  job=shift(job,{lift:35});job=shift(job,{extension:.835});job=shift(job,{lift:23.4});
  expect(socket(job.pose).y).toBeGreaterThan(FOH_SCENARIO.targetTop);
  job=handlePallet(job);expect(job.phase).toBe('retract');
  job=shift(job,{extension:0});expect(job.phase).toBe('return');
  expect(handlePallet(job)).toBe(job); // no duplicate pallet handover
  return job;
}
test('FOH exercise delivers two distinct desk cases upstairs and returns the machine after each',()=>{
  let job=initialJob(FOH_SCENARIO.id);expect(TELE_CHALLENGES).toContain(FOH_SCENARIO);expect(job.delivered).toBe(0);
  job=liftOne(job);expect(job.delivered).toBe(1);
  const blocked=shift(job,{z:FOH_PARK_Z});expect(blocked.phase).toBe('return');expect(blocked.pose.z).toBeCloseTo(job.pose.z);
  job=shift(job,{lift:0});job=shift(job,{z:FOH_PARK_Z});expect(job.phase).toBe('collect');expect(job.delivered).toBe(1);
  job=liftOne(job);expect(job.delivered).toBe(2);
  job=shift(job,{lift:0});job=shift(job,{z:FOH_PARK_Z+1});expect(job.phase).toBe('return');
  job=shift(job,{z:FOH_PARK_Z});expect(job.phase).toBe('complete');expect(job.delivered).toBe(2);
  expect(shift(job,{z:0})).toBe(job);expect(handlePallet(job)).toBe(job);
});
test('new FOH challenge preserves older limits and progress',()=>{
  const pose={z:0,lift:45,extension:0};expect(boundedPose(pose).lift).toBe(25);expect(boundedPose(pose,FOH_SCENARIO).lift).toBe(35);
  const data={TH001:{best:30,completions:2},TH005:{best:110,completions:1},invalid:{best:0,completions:3}};
  expect(readTeleProgress({getItem:()=>JSON.stringify(data)})).toEqual({TH001:data.TH001,TH005:data.TH005});
});
