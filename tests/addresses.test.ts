import {readFileSync,readdirSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {ADDRESSES,actionAt} from '../src/ui/addresses';
import {CREW_WALL} from '../src/ui/crew-wall';
import {DEPARTMENT_ROUTES} from '../src/ui/career-path';
import {onSiteToday} from '../src/ui/on-site-today';
import {WORKSHOP_GROUPS,groupJobs} from '../src/ui/workshop-menu';
const app=readFileSync('src/ui/app.ts','utf8'),known=new Set([...app.slice(app.indexOf('private handleAction(')).matchAll(/case '([a-z0-9-]+)':/g)].map(m=>m[1]));
describe('ways into a job',()=>{
 it('reads an address, and nothing that only looks like one',()=>{expect(actionAt('#cable-crew')).toBe('open-cable-crew');for(const no of ['','#','#cable','#constructor','#toString'])expect(actionAt(no)).toBeUndefined();});
 it('the game answers every name a card, a person, the career, today or an address opens',()=>{
  expect(known.size).toBeGreaterThan(50);
  const names=['open-next','open-flagship','open-nye-riverside','confirm-start','career-plant-course','open-advanced-site','open-advanced-rigging','open-advanced-production',...Object.values(ADDRESSES),...WORKSHOP_GROUPS.flatMap(groupJobs).map(j=>j.action),...CREW_WALL.map(p=>p.action),...Object.values(DEPARTMENT_ROUTES).map(r=>r.action),...Array.from({length:14},(_,i)=>onSiteToday(new Date(2026,11,20+i))).flat()];
  expect([...new Set(names)].filter(n=>!known.has(n))).toEqual([]);
 });
 it('the game answers every button the menus draw, next job, resume and How to among them',()=>{
  const drawn=readdirSync('src/ui').filter(f=>f.endsWith('.ts')).flatMap(f=>[...readFileSync('src/ui/'+f,'utf8').matchAll(/data-action="([a-z0-9-]+)"/g)].map(m=>m[1]));
  for(const must of ['open-next','resume-shift','job-guide'])expect(drawn).toContain(must);expect([...new Set(drawn)].filter(n=>!known.has(n))).toEqual([]);
 });
 it('a card inside a job, a result card too, names only jobs the game answers, and its own code answers every other button',()=>{
  const files=readdirSync('src',{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.ts')&&!/^(dev|ui)\/|generated/.test(f)).map(f=>({f,dir:f.split('/')[0],text:readFileSync('src/'+f,'utf8')}));
  const answers=files.map(x=>({dir:x.dir,text:x.text.replace(/data-[a-z0-9-]+=\\?["'][^"'\\]*\\?["']/g,'')})),jobs=new Set(WORKSHOP_GROUPS.flatMap(groupJobs).map(j=>j.action));let drawn=0;const dead:string[]=[],elsewhere:string[]=[];
  for(const {f,dir,text} of files)for(const b of text.matchAll(/<button\b[^>]*?>/g))for(const [,name,value] of b[0].matchAll(/data-([a-z0-9-]+)="([a-z][a-z0-9-]*)"/g)){
   // The barrier questions are answered by what they say in data-challenge, not by this name.
   if(name==='testid'||name==='bc'&&value==='challenge')continue;drawn++;if(jobs.has(value)){elsewhere.push(value);continue;}
   const answered=new RegExp(`['"\`]${value}['"\`]|\\b${value}:|=\\\\?["']?${value}["']?\\]`);if(!answers.some(a=>a.dir===dir&&answered.test(a.text)))dead.push(f+': '+name+'='+value);
  }
  expect(drawn).toBeGreaterThan(300);expect(elsewhere.filter(n=>!known.has(n))).toEqual([]);expect([...new Set(dead)]).toEqual([]);
 });
 it('an address never looks for a card on the page',()=>{const main=readFileSync('src/main.ts','utf8');expect(main).toContain('app.openByName(action)');expect(main).not.toMatch(/data-action/);});
});
