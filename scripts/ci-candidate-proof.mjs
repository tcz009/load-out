// Reuse a *complete* successful full regression on the exact immutable
// release candidate SHA. No branch/ref approximation or partial success.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const FULL_SHARDS=14;
export const requiredJobs=[
  'Fast checks + production build','Prepare Playwright browser cache',
  ...Array.from({length:FULL_SHARDS},(_,i)=>`Full regression (shard ${i+1}/${FULL_SHARDS})`),
  'Release validation: container health','Release validation gate',
];

export function verifiedCandidate(run,jobs,{sha,repository,currentRunId}){
  if (!run || run.status !== 'completed' || run.conclusion !== 'success' ||
      run.head_sha !== sha || String(run.id) === String(currentRunId) ||
      run.head_repository?.full_name !== repository ||
      run.repository?.full_name !== repository ||
      !['push','workflow_dispatch'].includes(run.event)) return false;
  if (run.event==='push'&&!/^(release\/|fix\/release-)/.test(run.head_branch??'')) return false;
  if (!Array.isArray(jobs)) return false;
  // Jobs endpoint uses the latest attempt, not mixed jobs from older failed attempts.
  return requiredJobs.every(name => {
    const matching=jobs.filter(job=>job.name===name);
    return matching.length===1 && matching[0].status==='completed' && matching[0].conclusion==='success';
  });
}
const api=(route)=>JSON.parse(execFileSync('gh',['api',route],{encoding:'utf8',timeout:15_000,stdio:['ignore','pipe','pipe']}));
function main(){
  let proven='';
  const {GITHUB_EVENT_NAME:event,GITHUB_REF:ref,GITHUB_SHA:sha,GITHUB_REPOSITORY:repository,GITHUB_RUN_ID:currentRunId,GITHUB_OUTPUT:output}=process.env;
  if(event==='push'&&ref==='refs/heads/main'&&/^[0-9a-f]{40}$/.test(sha??'')&&/^[\w.-]+\/[\w.-]+$/.test(repository??'')){
    try {
      // Query by workflow file as well as exact SHA. Any unavailable API or
      // incomplete result takes the normal full regression path.
      const runs=api(`repos/${repository}/actions/workflows/ci.yml/runs?head_sha=${sha}&status=success&per_page=50`).workflow_runs??[];
      for(const run of runs){
        if(run.head_sha!==sha||run.status!=='completed'||run.conclusion!=='success'||String(run.id)===currentRunId)continue;
        if(!['push','workflow_dispatch'].includes(run.event))continue;
        if(run.event==='push'&&!/^(release\/|fix\/release-)/.test(run.head_branch??''))continue;
        if(!Number.isSafeInteger(run.id))continue;
        const jobs=api(`repos/${repository}/actions/runs/${run.id}/jobs?filter=latest&per_page=100`).jobs??[];
        if(verifiedCandidate(run,jobs,{sha,repository,currentRunId})){proven=String(run.id);break;}
      }
    } catch { console.warn('Candidate evidence unavailable; running full regression on main.'); }
  }
  const result=proven||'none';
  console.log(proven?`Exact SHA full regression verified: Actions run ${proven}`:'No exact candidate proof; full regression required for release.');
  if(output)appendFileSync(output,`verified=${proven?'true':'false'}\nproof_run=${result}\n`);
}
if(process.argv[1]===fileURLToPath(import.meta.url))main();
