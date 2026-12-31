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
  const names=[...Object.values(ADDRESSES),...WORKSHOP_GROUPS.flatMap(groupJobs).map(j=>j.action),...CREW_WALL.map(p=>p.action),...Object.values(DEPARTMENT_ROUTES).map(r=>r.action),...Array.from({length:14},(_,i)=>onSiteToday(new Date(2026,11,20+i))).flat()];
  expect([...new Set(names)].filter(n=>!known.has(n))).toEqual([]);
 });
 it('the game answers every button the menus draw, next job, resume and How to among them',()=>{
  const drawn=readdirSync('src/ui').filter(f=>f.endsWith('.ts')).flatMap(f=>[...readFileSync('src/ui/'+f,'utf8').matchAll(/data-action="([a-z0-9-]+)"/g)].map(m=>m[1]));
  for(const must of ['open-next','resume-shift','job-guide'])expect(drawn).toContain(must);expect([...new Set(drawn)].filter(n=>!known.has(n))).toEqual([]);
 });
 it('an address never looks for a card on the page',()=>{const main=readFileSync('src/main.ts','utf8');expect(main).toContain('app.openByName(action)');expect(main).not.toMatch(/data-action/);});
});
