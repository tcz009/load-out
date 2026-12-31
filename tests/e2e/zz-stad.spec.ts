import {test,expect} from '@playwright/test';
import {execFileSync,spawn} from 'node:child_process';
import {copyFileSync,existsSync,mkdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename,join,resolve} from 'node:path';
/** Proof only, never joined: whole ends of the stadium with no crane on plain objects, no page, on one state of the code after another with the same starts.
 * The ordinary player in one browser's job, the one who walks at the pointer in the other's. */
const src=resolve('tests/seeds-proof'),git=(...a:string[])=>execFileSync('git',['-c','safe.directory=*',...a],{maxBuffer:1e9});
/** One state of the source, with the same player and the same guard laid over it. What it did not have yet is lent to it. */
function build(sha:string,flags=''){const d=mkdtempSync(join(tmpdir(),'stad-')),root=join(d,'r');mkdirSync(join(root,'tests'),{recursive:true});git('fetch','--depth','1','https://github.com/tcz009/load-out.git',sha);const tar=join(d,'src.tar');git('archive','-o',tar,'FETCH_HEAD','src');execFileSync('tar',['-x','-f',tar,'-C',root]);
 copyFileSync(join(src,'anybody.txt'),join(root,'tests/stadium-end-anybody.ts'));copyFileSync(join(src,'solid.txt'),join(root,'tests/stadium-end-solid.ts'));
 for(const f of ['stadium/end-way','stadium/end-bowl','render/way-ahead']){const to=join(root,'src',f+'.ts');if(!existsSync(to)){copyFileSync(join(src,basename(f)+'.txt'),to);console.log(sha.slice(0,8)+' is lent '+f);}}
 /* a variant to try: the same file with switches in it */if(flags)copyFileSync(join(src,'end-job-flags.txt'),join(root,'src/stadium/end-job.ts'));
 for(const f of ['guard','stubv'])copyFileSync(join(src,f+'.txt'),join(d,f+'.ts'));
 execFileSync('node_modules/.bin/esbuild',[join(d,'guard.ts'),'--bundle','--platform=node','--format=cjs','--outfile='+join(d,'x.cjs'),'--define:import.meta.env={}','--alias:@j='+root,'--alias:vitest='+join(d,'stubv.ts'),'--log-level=error'],{env:{...process.env,NODE_PATH:resolve('node_modules')}});return join(d,'x.cjs');}
async function all(js:string,from:number,to:number,env:Record<string,string>){let next=from;const until=Date.now()+3000000,one=async()=>{let out='';while(next<=to&&Date.now()<until){const n=String(next++);out+=await new Promise<string>(done=>{const c=spawn('node',[js,n,n],{env:{...process.env,...env,NO_COLOR:'1',FORCE_COLOR:'0'}});let t='';c.stdout.on('data',b=>t+=b);c.stderr.on('data',b=>t+=b);c.on('close',k=>{if(k)t+='\nexit '+k+' start '+n+'\n';process.stdout.write(t);done(t);});});}return out;};return (await Promise.all([one(),one(),one()])).join('');}
function table(name:string,o:string){
 const ends=[...o.matchAll(/^END (\d+) \| .*? \| (\w+) (\d+) \| foot ([\d.]+) piece ([\d.]+) wheel ([\d.]+) lift ([\d.]+) \| nothing (\d+)/gm)].map(m=>({seed:+m[1],over:m[2],t:+m[3],foot:+m[4],piece:+m[5],wheel:+m[6],lift:+m[7]})),n=ends.length,pc=(k:number)=>k+' ('+(100*k/n).toFixed(0)+'%)',done=ends.filter(e=>e.over==='result'),solid=[...o.matchAll(/^ +(\d+) SOLID (.*)$/gm)],inside=solid.filter(m=>/^somebody|^two people|^a piece|in somebody/.test(m[2]));
 const line=(k:string,f:(e:typeof ends[0])=>number)=>console.log('SUM '+name+' | '+k+' over 3: '+pc(ends.filter(e=>f(e)>3).length)+' over 5: '+pc(ends.filter(e=>f(e)>5).length)+' over 10: '+pc(ends.filter(e=>f(e)>10).length)+' over 60: '+pc(ends.filter(e=>f(e)>60).length)+' longest '+Math.max(...ends.map(f)).toFixed(0)+' s');
 console.log('SUM '+name+' | shifts '+n+' | finished '+done.length+' never '+pc(n-done.length)+' starts '+ends.filter(e=>e.over!=='result').map(e=>e.seed).join()+' | average '+(done.reduce((a,e)=>a+e.t,0)/done.length).toFixed(1)+' s slowest '+Math.max(...done.map(e=>e.t)));
 line('anything',e=>Math.max(e.foot,e.piece,e.wheel));line('foot',e=>e.foot);line('piece',e=>e.piece);line('wheel',e=>e.wheel);line('waiting for the mate to lift',e=>e.lift);
 console.log('SUM '+name+' | people: '+pc(new Set(inside.map(m=>m[1])).size)+' any fault: '+pc(new Set(solid.map(m=>m[1])).size));const kinds=new Map<string,number>();for(const m of solid){const k=m[2].split(/ at -?\d| t=/)[0]+' > '+(/ in ([^=]*?) t=/.exec(m[2])?.[1]??'');kinds.set(k,(kinds.get(k)??0)+1);}for(const [k,q] of kinds)console.log('SUM '+name+' |   '+q+' x '+k);return n;}
const J='daacb60845e8be11b8e82d1668d482de079479a8';
/** Name, state, switches. */
const STATES:readonly (readonly [string,string,string])[]=/*states*/[['today',J,''],['two',J,'p2'],['twoin',J,'p2,in'],['all',J,'p2,in,first,rel,fin']]/*states*/;
for(const [name,sha,flags] of STATES)for(const [ptr,who] of [['1','chromium'],['0','webkit']] as const)test('stadium try '+name+' '+(ptr==='1'?'pointer':'ordinary'),async({},info)=>{test.skip(!info.project.name.includes(who));test.setTimeout(3400000);const o=await all(build(sha,flags),1,150,{PTR:ptr,FL:flags,WHERE:'1'}),t=name+' '+(ptr==='1'?'pointer':'ordinary');for(const m of o.matchAll(/^ +\d+ STUCK .*$/gm))console.log('SUM '+t+' '+m[0].slice(0,420));expect(table(t,o)).toBe(150);expect(o).not.toMatch(/exit [^0]/);});
