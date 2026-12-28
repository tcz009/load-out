import {it,vi} from 'vitest';
import {appendFileSync} from 'node:fs';
vi.mock('three',async load=>({...await load<object>(),WebGLRenderer:class{constructor(o?:object){return new ((globalThis as any).__noRenderer)(o);}},PMREMGenerator:class{constructor(){return new ((globalThis as any).__noReflections)();}}}));
import {play} from './solid/run';
import {JOBS} from './solid/jobs';
/** For looking, not a test: JOB='^main-stage$' OUT=/tmp/people.txt npx vitest run tests/solid-probe.test.ts */
if(!process.env.JOB)it.skip('set JOB to measure a job',()=>{});
else for(const job of JOBS.filter(j=>new RegExp(process.env.JOB!).test(j.name)))it(job.name,async()=>{
 const t=Date.now(),r=await play(job);appendFileSync(process.env.OUT??'/dev/stdout','\n=== '+job.name+' '+(r.done?'finished':'NOT FINISHED')+' after '+r.time.toFixed(0)+' s of play, '+r.check.samples+' looks, '+r.check.people.size+' people, '+((Date.now()-t)/1000)+' s real'+(r.error?'\nERROR '+((r.error as Error).stack??r.error).toString().slice(0,1500):'')+(r.warned.length&&(!r.done||process.env.WARN)?'\nWARNED '+[...new Set(r.warned)].slice(0,6).join('\n  '):'')+(r.done?'':'\nSTATE '+JSON.stringify(Object.fromEntries(Object.entries(r.game.root?.dataset??{}).filter(e=>String(e[1]).length<160))))+'\n'+r.check.lines().slice(0,Number(process.env.LINES??40)).join('\n')+'\n');
},600000);
