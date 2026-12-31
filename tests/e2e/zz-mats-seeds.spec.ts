import {test,expect} from '@playwright/test';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
/** Proof only, never joined: whole Flooring shifts on plain objects, no page. By hand in one browser's job, the rest in the other's. */
const all=(name:string,parts:string[][],env:Record<string,string>)=>{const d=mkdtempSync(join(tmpdir(),'mats-')),src=resolve('tests/seeds-proof');for(const f of [name,'stub'])copyFileSync(join(src,f+'.txt'),join(d,f+'.ts'));
 execFileSync('node_modules/.bin/esbuild',[join(d,name+'.ts'),'--bundle','--platform=node','--format=cjs','--outfile='+join(d,'x.cjs'),'--define:import.meta.env={}','--alias:@j='+resolve('.'),'--alias:@playwright/test='+join(d,'stub.ts'),'--log-level=error'],{env:{...process.env,NODE_PATH:resolve('node_modules')}});
 const left=[...parts];const one=async():Promise<string>=>{let out='';for(let p=left.shift();p;p=left.shift())out+=await new Promise<string>(done=>{const c=spawn('node',[join(d,'x.cjs'),...p!],{env:{...process.env,...env}});let t='';c.stdout.on('data',b=>{t+=b;process.stdout.write(b);});c.stderr.on('data',b=>{t+=b;process.stdout.write(b);});c.on('close',k=>done(t+'\nexit '+k+'\n'));});return out;};
 return Promise.all([one(),one(),one()]).then(o=>o.join(''));};
const parts=(a:number,b:number)=>{const r:string[][]=[];for(let s=a;s<=b;s+=4)r.push([String(s),String(Math.min(b,s+3))]);return r;};
for(const [a,b] of [[105,200],[1,104]] as const){
 test('mats by hand '+a+' to '+b,async({},info)=>{test.skip(!info.project.name.includes('chromium'));test.setTimeout(3000000);const o=await all('hand',parts(a,b),{W:'1',C:'1',V:'1'});expect((o.match(/^\d+ fps \d+ done/gm)??[]).length).toBe(b-a+1);});
 test('mats by crew '+a+' to '+b,async({},info)=>{test.skip(!info.project.name.includes('webkit'));test.setTimeout(3000000);const o=await all('crew',parts(a,b),{V:'1',N:'99'});expect(o).not.toMatch(/exit [^0]/);expect((o.match(/^CREW/gm)??[]).length).toBe(parts(a,b).length);});}
test('mats by pointer, twenty',async({},info)=>{test.skip(!info.project.name.includes('webkit'));test.setTimeout(3000000);const o=await all('ptr20',[[]],{});expect(o).toContain('PTR 20/20');});
