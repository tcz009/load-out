// Playwright file shards grouped slow Chromium tests together. Split the
// discovered exact test list round-robin across both engines instead. Verify
// Playwright itself selects precisely each expected test before uploading lists.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { FULL_SHARDS } from './ci-candidate-proof.mjs';

const output=resolve(process.argv[2]??'.ci-shards');
const list=(args=[])=>{
  const stdout=execFileSync(process.execPath,['node_modules/playwright/cli.js','test','--list','--reporter=list',...args],{encoding:'utf8',maxBuffer:8*1024*1024,timeout:60_000});
  const entries=stdout.split('\n').map(x=>x.trim()).filter(x=>/^\[iphone-(chromium|webkit)\] › /.test(x));
  const total=stdout.match(/Total:\s*(\d+)\s+tests?/);
  assert(total && entries.length===Number(total[1]),'test discovery total must match every listed project case');
  assert.equal(new Set(entries).size,entries.length,'duplicate test IDs');
  return entries;
};
const all=list();
assert(all.length>0);
const bins=Array.from({length:FULL_SHARDS},()=>[]);
const groups=new Map();
for(const entry of all){
  const project=entry.split(']')[0];
  if(!groups.has(project))groups.set(project,[]);
  groups.get(project).push(entry);
}
assert.equal(groups.size,2,'both browser projects must be present');
// Observed per-case wall times from CI run 51775734833, keyed by project,
// file and title (line numbers stripped so edits keep the same estimate).
// Only scheduling uses this data. Every discovered test is still mandatory.
const measured=JSON.parse(readFileSync(new URL('./ci-duration-baseline.json',import.meta.url),'utf8'));
const stableID=entry=>entry.replace(/\.spec\.ts:\d+:\d+ ›/,".spec.ts ›");
const fallbackWeight=entry=>{
 const chrome=entry.startsWith('[iphone-chromium]');
 if(entry.includes('normal-motion full build two drivers'))return chrome?1900:700;
 if(entry.includes('Big Job uses one continuous site'))return chrome?1300:600;
 if(entry.includes('fresh Main Mojo Full Auto'))return chrome?1300:500;
 if(entry.includes('stage-ped-handover.spec.ts'))return chrome?240:110;
 if(entry.includes('ped-entry-specialist.spec.ts'))return chrome?90:45;
 if(entry.includes('site crew tow lights into place'))return chrome?720:300;
 if(entry.includes('working-site-towers.spec.ts'))return chrome?240:100;
 if(entry.includes('Full Auto flies camera'))return chrome?850:350;
 if(entry.includes('guests use signed OUT'))return chrome?700:300;
 // Both six-minute CI attempts were still performing genuine solo Heras strike.
 if(entry.includes('solo-barrier-carry.spec.ts'))return chrome?600:160;
 if(entry.includes('solo-capstone-crew.spec.ts'))return chrome?360:160;
 if(entry.includes('progressively unlocked shifts')||entry.includes('Mojo progresses from training')||entry.includes('all Barrier Crew training jobs')||entry.includes('all fifteen compact'))return chrome?160:60;
 if(/festival-field-to-festival|festival-guided|festival-late-resume|printworks-history|master-plan-split|job001-polish|venue-takeover|club-venues/.test(entry))return chrome?150:65;
 if(entry.includes('Festival Chaos chains')||entry.includes('Daily Shift is the seeded'))return chrome?200:75;
 return chrome?42:18;
};
const weight=entry=>{
 const observed=measured[stableID(entry)];
 const fallback=fallbackWeight(entry);
 // The full normal-motion Chromium case was still working when CI cancelled.
 // Reserve the measured incomplete duration plus the remaining strike.
 if(entry.includes('normal-motion full build two drivers')||entry.includes('Big Job uses one continuous site')||entry.includes('site crew tow lights into place')||entry.includes('fresh Main Mojo Full Auto')||entry.includes('Full Auto flies camera')||entry.includes('guests use signed OUT'))return Math.max(fallback,observed||0);
 return Number.isFinite(observed)&&observed>0?Math.max(5,observed):fallback;
};
const costs=bins.map(()=>0);
const projectKey=entry=>entry.split(']')[0];
// Ensure both browser engines are represented in every shard. Seed them with
// their most expensive cases, then greedily assign every remaining case by
// longest estimated duration to the least-loaded total. No retries or worker
// changes, and final exact Playwright test selection is checked below.
const remaining=[];
for(const entries of groups.values()){
 assert(entries.length>=FULL_SHARDS,'every shard needs both browser engines');
 const sorted=[...entries].sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b));
 for(const entry of sorted.slice(0,FULL_SHARDS)){
  const i=costs.map((cost,i)=>({i,cost})).filter(({i})=>!bins[i].some(e=>projectKey(e)===projectKey(entry))).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0].i;
  bins[i].push(entry);costs[i]+=weight(entry);
 }
 remaining.push(...sorted.slice(FULL_SHARDS));
}
for(const entry of remaining.sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b))){
 const i=costs.map((cost,i)=>({i,cost})).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0].i;
 bins[i].push(entry);costs[i]+=weight(entry);
}
console.log('Estimated wall seconds by shard: '+costs.join(', '));
mkdirSync(output,{recursive:true});
const seen=[];
for(const [i,items] of bins.entries()){
  const path=resolve(output,`shard-${i+1}.txt`);
  writeFileSync(path,items.join('\n')+'\n');
  const actual=list(['--test-list',path]);
  assert.deepEqual(actual.toSorted(),items.toSorted(),`Playwright list selection mismatch for shard ${i+1}`);
  seen.push(...actual);
}
assert.deepEqual(seen.toSorted(),all.toSorted(),'coverage mismatch');
console.log(`Verified all ${all.length} tests selected exactly once across ${FULL_SHARDS} mixed-browser shards: ${bins.map(b=>b.length).join(', ')}.`);
