// Playwright file shards grouped slow Chromium tests together. Split the
// discovered exact test list round-robin across both engines instead. Verify
// Playwright itself selects precisely each expected test before uploading lists.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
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
let offset=0;
for(const entries of groups.values()){
  assert(entries.length>=FULL_SHARDS,'every shard needs both browser engines');
  entries.forEach((entry,i)=>bins[(i+offset)%FULL_SHARDS].push(entry));
  offset=(offset+entries.length)%FULL_SHARDS;
}
// The full normal-motion festival can take many minutes on software-rendered
// Chromium. Keep that exact case, but move it to the least-loaded mixed shard
// instead of stacking it behind the longest round-robin morning of tests.
const weight=entry=>{
 const chrome=entry.startsWith('[iphone-chromium]');
 if(entry.includes('normal-motion full build two drivers'))return chrome?900:360;
 if(entry.includes('Big Job uses one continuous site'))return chrome?720:300;
 if(entry.includes('Full Auto flies camera'))return chrome?420:140;
 if(entry.includes('progressively unlocked shifts')||entry.includes('Mojo progresses from training')||entry.includes('all Barrier Crew training jobs')||entry.includes('all fifteen compact'))return chrome?115:50;
 if(/festival-field-to-festival|festival-guided|festival-late-resume|printworks-history|master-plan-split|job001-polish|venue-takeover|club-venues/.test(entry))return chrome?150:65;
 if(entry.includes('Festival Chaos chains')||entry.includes('Daily Shift is the seeded'))return chrome?200:75;
 return chrome?42:18;
};
const cost=items=>items.reduce((sum,entry)=>sum+weight(entry),0);
// Spread the complete final-site and specialist playthroughs without changing
// test count, project mix, retries, or per-test timeouts. Swap only if the
// higher-loaded shard actually benefits and the recipient remains lighter.
const heavy=bins.flat().filter(entry=>weight(entry)>=300).sort((a,b)=>weight(b)-weight(a));
for(const test of heavy){
 const from=bins.findIndex(items=>items.includes(test)),project=test.split(']')[0];
 const to=bins.map((items,i)=>({i,cost:cost(items)})).filter(b=>b.i!==from).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0].i;
 const swap=bins[to].filter(e=>e.startsWith(project+']')&&weight(e)<weight(test)/2).sort((a,b)=>weight(a)-weight(b))[0];
 if(swap&&cost(bins[to])+weight(test)-weight(swap)<cost(bins[from])){
  bins[from][bins[from].indexOf(test)]=swap;bins[to][bins[to].indexOf(swap)]=test;
 }
}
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
