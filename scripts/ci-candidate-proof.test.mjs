import test from 'node:test';
import assert from 'node:assert/strict';
import { verifiedCandidate, requiredJobs, FULL_SHARDS } from './ci-candidate-proof.mjs';
const repo='tcz009/load-out',sha='a'.repeat(40);
const ctx={repository:repo,sha,currentRunId:'99'};
const run={id:10,status:'completed',conclusion:'success',head_sha:sha,event:'push',head_branch:'release/v2.9.0',head_repository:{full_name:repo},repository:{full_name:repo}};
const jobs=requiredJobs.map(name=>({name,status:'completed',conclusion:'success'}));
test('only all 14 shards, build, cache, container and final gate establish proof',()=>{
 assert.equal(requiredJobs.filter(x=>x.startsWith('Full regression')).length,FULL_SHARDS);
 assert.equal(verifiedCandidate(run,jobs,ctx),true);
 for(const job of jobs){
  assert.equal(verifiedCandidate(run,jobs.filter(j=>j!==job),ctx),false,job.name);
  assert.equal(verifiedCandidate(run,jobs.map(j=>j===job?{...j,conclusion:'skipped'}:j),ctx),false,job.name);
 }
 assert.equal(verifiedCandidate(run,[...jobs,jobs[0]],ctx),false);
});
test('never trust another revision, repo, running/failed workflow, PR or wrong branch',()=>{
 for(const bad of [
  {head_sha:'b'.repeat(40)},{status:'in_progress'},{conclusion:'failure'},
  {head_repository:{full_name:'other/load-out'}},{repository:{full_name:'other/load-out'}},
  {event:'pull_request'},{head_branch:'main'},{head_branch:'feature/random'},{id:99}
 ])assert.equal(verifiedCandidate({...run,...bad},jobs,ctx),false,JSON.stringify(bad));
 assert.equal(verifiedCandidate({...run,event:'workflow_dispatch'},jobs,ctx),true);
});
