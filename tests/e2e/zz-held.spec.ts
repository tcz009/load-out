import {test,expect} from '@playwright/test';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
/** Proof only, never joined: whole ends on plain objects, no page. The pointer player in one browser's job, the ordinary one in the other's. */
const all=(parts:string[][],env:Record<string,string>)=>{const d=mkdtempSync(join(tmpdir(),'held-')),src=resolve('tests/seeds-proof');for(const f of ['guard','stubv'])copyFileSync(join(src,f+'.txt'),join(d,f+'.ts'));
 execFileSync('node_modules/.bin/esbuild',[join(d,'guard.ts'),'--bundle','--platform=node','--format=cjs','--outfile='+join(d,'x.cjs'),'--define:import.meta.env={}','--alias:@j='+resolve('.'),'--alias:vitest='+join(d,'stubv.ts'),'--log-level=error'],{env:{...process.env,NODE_PATH:resolve('node_modules')}});
 const left=[...parts],until=Date.now()+2500000;const one=async():Promise<string>=>{let out='';for(let p=left.shift();p&&Date.now()<until;p=left.shift())out+=await new Promise<string>(done=>{const c=spawn('node',[join(d,'x.cjs'),...p!],{env:{...process.env,...env}});let t='';c.stdout.on('data',b=>{t+=b;process.stdout.write(b);});c.stderr.on('data',b=>{t+=b;process.stdout.write(b);});c.on('close',k=>done(t+'\nexit '+k+'\n'));});return out;};
 return Promise.all([one(),one(),one()]).then(o=>o.join(''));};
const each=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>[String(a+i),String(a+i)]);
for(const [ptr,who] of [['1','chromium'],['0','webkit']] as const)test('held, '+(ptr==='1'?'pointer':'ordinary'),async({},info)=>{test.skip(!info.project.name.includes(who));test.setTimeout(3300000);const o=await all(each(Number(1),Number(400)),{PTR:ptr}),n=(o.match(/^END /gm)??[]).length;console.log('SHIFTS '+n+' held '+(o.match(/ HELD /g)??[]).length+' solid '+(o.match(/ SOLID /g)??[]).length);expect(o).not.toMatch(/exit [^0]/);expect(n).toBeGreaterThan(20);});
