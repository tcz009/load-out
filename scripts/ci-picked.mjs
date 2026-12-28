// Share the picked browser tests out over parallel jobs, longest first, so a
// long list does not run one test after another on a single machine. Each job
// still runs its tests singly, with the same settings and limits.
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const MAX={'iphone-chromium':4,'iphone-webkit':2}, PART_SECONDS=300;
const output=resolve(process.argv[2]??'.ci-picked');
const files=(process.env.SPECS??'').split(/\s+/).filter(Boolean), match=process.env.MATCH||'.';
assert(files.length>0,'name at least one browser test file');
const list=args=>{
  const stdout=execFileSync(process.execPath,['node_modules/playwright/cli.js','test','--list','--reporter=list','--pass-with-no-tests',...args],{encoding:'utf8',maxBuffer:8*1024*1024,timeout:60_000});
  return stdout.split('\n').map(x=>x.trim()).filter(x=>/^\[iphone-(chromium|webkit)\] › /.test(x));
};
const all=list(['-g',match,...files]);
assert(all.length>0,'no test matches these files and this name');
assert.equal(new Set(all).size,all.length,'duplicate test IDs');
// Only the sharing out uses these times. A new test counts as an average one.
const measured=JSON.parse(readFileSync(new URL('./ci-duration-baseline.json',import.meta.url),'utf8'));
const weight=entry=>measured[entry.replace(/\.spec\.ts:\d+:\d+ ›/,'.spec.ts ›')]||(entry.startsWith('[iphone-chromium]')?130:60);
mkdirSync(output,{recursive:true});
const include=[], seen=[];
for(const [project,max] of Object.entries(MAX)){
  const mine=all.filter(e=>e.startsWith(`[${project}]`)).sort((a,b)=>weight(b)-weight(a)||a.localeCompare(b));
  const total=mine.reduce((sum,e)=>sum+weight(e),0);
  const parts=Array.from({length:Math.min(max,mine.length,Math.ceil(total/PART_SECONDS))},()=>({cost:0,items:[]}));
  for(const entry of mine){
    const part=parts.reduce((a,b)=>b.cost<a.cost?b:a);
    part.items.push(entry);part.cost+=weight(entry);
  }
  parts.forEach(({cost,items},i)=>{
    const name=`${project}-${i+1}`, path=resolve(output,`${name}.txt`);
    writeFileSync(path,items.join('\n')+'\n');
    const actual=list(['--test-list',path]);
    assert.deepEqual(actual.toSorted(),items.toSorted(),`Playwright list selection mismatch for ${name}`);
    seen.push(...actual);
    include.push({project,part:i+1,parts:parts.length,name});
    console.log(`${name}: ${items.length} tests, about ${Math.round(cost/60)} min`);
  });
}
assert.deepEqual(seen.toSorted(),all.toSorted(),'every picked test must run exactly once');
if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`matrix=${JSON.stringify({include})}\n`);
