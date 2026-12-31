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
// Real seconds per test on GitHub (full run 52809781549, and picked runs of
// 29-30 December 2026 for what it had not reached), keyed by project, file and
// title: line numbers are stripped so edits keep the same time.
// Only the sharing out uses this. Every discovered test is still mandatory.
const measured=JSON.parse(readFileSync(new URL('./ci-duration-baseline.json',import.meta.url),'utf8'));
const stableID=entry=>entry.replace(/\.spec\.ts:\d+:\d+ ›/,".spec.ts ›");
const projectKey=entry=>entry.split(']')[0];
const fileKey=id=>id.match(/^\[iphone-\w+\] › \S+/)[0];
const otherBrowser=id=>id.startsWith('[iphone-chromium]')?id.replace('chromium','webkit'):id.replace('webkit','chromium');
const files=new Map();
for(const [id,s] of Object.entries(measured)){const k=fileKey(id);files.set(k,[...(files.get(k)??[]),s]);}
const mean=list=>list.reduce((a,b)=>a+b,0)/list.length;
// A test with no time yet: the same test in the other browser, then the usual
// length in its file, then two minutes (the usual is one). Guess long, not
// short: a guess of 18 s for ten-minute jobs is what overfilled five parts.
const guessed=[];
const guess=id=>{
 const twin=measured[otherBrowser(id)];if(twin)return Math.ceil(twin*1.2);
 const file=files.get(fileKey(id))??files.get(fileKey(otherBrowser(id)));
 return file?Math.max(30,Math.ceil(mean(file)*1.2)):120;
};
const weights=new Map(all.map(entry=>{
 const id=stableID(entry),seen=measured[id];
 if(Number.isFinite(seen)&&seen>0)return [entry,Math.max(2,seen)];
 const s=guess(id);guessed.push(`${s} s  ${id}`);return [entry,s];
}));
const weight=entry=>weights.get(entry);
const costs=bins.map(()=>0);
// Both browsers in every part: seed each with one long test of each, then give
// every remaining test, longest first, to the part with the least to do. No
// retries or worker changes; the exact Playwright selection is checked below.
const remaining=[];
const put=(entry,i)=>{bins[i].push(entry);costs[i]+=weight(entry);};
const leastBusy=ok=>costs.map((cost,i)=>({i,cost})).filter(({i})=>ok(i)).sort((a,b)=>a.cost-b.cost||a.i-b.i)[0].i;
for(const entries of groups.values()){
 assert(entries.length>=FULL_SHARDS,'every part needs both browser engines');
 const sorted=[...entries].sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b));
 for(const entry of sorted.slice(0,FULL_SHARDS))put(entry,leastBusy(i=>!bins[i].some(e=>projectKey(e)===projectKey(entry))));
 remaining.push(...sorted.slice(FULL_SHARDS));
}
for(const entry of remaining.sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b)))put(entry,leastBusy(()=>true));
assert(bins.every(b=>new Set(b.map(projectKey)).size===2),'every part must contain both engines');
console.log('Estimated minutes by part: '+costs.map(c=>(c/60).toFixed(1)).join(', '));
if(guessed.length)console.log(`No time yet for ${guessed.length} of ${all.length} tests, so these are guesses:\n`+guessed.join('\n'));
// Parts are stopped at 90 minutes, and a slow machine can take half as long again.
const longest=Math.max(...costs)/60;
if(longest>60)console.log(`::warning title=Full regression parts are too long::The longest of ${FULL_SHARDS} parts is estimated at ${longest.toFixed(0)} minutes. Raise FULL_SHARDS in scripts/ci-candidate-proof.mjs and the list in ci.yml.`);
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
console.log(`Verified all ${all.length} tests selected exactly once across ${FULL_SHARDS} shards, both browsers in each: ${bins.map(b=>b.length).join(', ')}.`);
