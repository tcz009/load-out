import {test,expect} from '@playwright/test';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,cpSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
/** Proof only, never joined: whole Flooring shifts on plain objects, no page. By hand in one browser's job, the rest in the other's. */
const all=(name:string,parts:string[][],env:Record<string,string>,old=false)=>{const d=mkdtempSync(join(tmpdir(),'mats-')),src=resolve('tests/seeds-proof');for(const f of [name,'stub'])copyFileSync(join(src,f+'.txt'),join(d,f+'.ts'));
 let root=resolve('.');if(old){root=join(d,'was');cpSync('src',join(root,'src'),{recursive:true});cpSync('tests',join(root,'tests'),{recursive:true});copyFileSync(join(src,'mat-job-old.txt'),join(root,'src/flooring/mat-job.ts'));}
 execFileSync('node_modules/.bin/esbuild',[join(d,name+'.ts'),'--bundle','--platform=node','--format=cjs','--outfile='+join(d,'x.cjs'),'--define:import.meta.env={}','--alias:@j='+root,'--alias:@playwright/test='+join(d,'stub.ts'),'--log-level=error'],{env:{...process.env,NODE_PATH:resolve('node_modules')}});
 const left=[...parts];const one=async():Promise<string>=>{let out='';for(let p=left.shift();p;p=left.shift())out+=await new Promise<string>(done=>{const c=spawn('node',[join(d,'x.cjs'),...p!],{env:{...process.env,...env,NO_COLOR:'1',FORCE_COLOR:'0'}});let t='';c.stdout.on('data',b=>{t+=String(b).replace(/\x1b\[[0-9;]*m/g,'');process.stdout.write(b);});c.stderr.on('data',b=>{t+=b;process.stdout.write(b);});c.on('close',k=>done(t+'\nexit '+k+'\n'));});return out;};
 return Promise.all([one(),one(),one()]).then(o=>o.join(''));};
const parts=(a:number,b:number)=>{const r:string[][]=[];for(let s=a;s<=b;s+=4)r.push([String(s),String(Math.min(b,s+3))]);return r;};
for(const [a,b] of [[105,200],[1,104]] as const){
 test('mats by hand '+a+' to '+b,async({},info)=>{test.skip(!info.project.name.includes('chromium'));test.setTimeout(3000000);const o=await all('hand',parts(a,b),{W:'1',C:'1',V:'1'});expect((o.match(/^\d+ fps \d+ done/gm)??[]).length).toBe(b-a+1);expect(o).not.toMatch(/inside\/run (?!0\.00)/);});
 test('mats by crew '+a+' to '+b,async({},info)=>{test.skip(!info.project.name.includes('webkit'));test.setTimeout(3000000);const o=await all('crew',parts(a,b),{V:'1',N:'99'});expect(o).not.toMatch(/exit [^0]/);expect((o.match(/^CREW/gm)??[]).length).toBe(parts(a,b).length);expect(o).not.toMatch(/inside\/run (?!0\.00)/);});}
test('mats by pointer, twenty',async({},info)=>{test.skip(!info.project.name.includes('webkit'));test.setTimeout(3000000);const o=await all('ptr20',[[]],{});expect(o).toContain('PTR 20/20');});
test('mats trace 176, now and before',async({},info)=>{test.skip(!info.project.name.includes('webkit'));test.setTimeout(3000000);for(const old of [false,true]){console.log(old?'BEFORE':'NOW');await all('crew',[['176','176']],{V:'2',N:'99',TRACE:'1'},old);}console.log('BEFORE, ALL');await all('crew',parts(1,200),{V:'1',N:'99',TRACE:'1'},true);});
test('mats untold 140, now and before',async({},info)=>{test.skip(!info.project.name.includes('chromium'));test.setTimeout(3000000);for(const old of [false,true]){console.log(old?'BEFORE':'NOW');await all('hand',[['140','140']],{V:'1',UT:'1'},old);}console.log('BEFORE, 105 TO 200');await all('hand',parts(105,200),{V:'1',C:'1'},true);});
