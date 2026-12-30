import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {BARRIER_MISSIONS} from '../src/barrier/barrier-career';
import {PED_ENTRY_ID} from '../src/barrier/ped-entry-plan';
import {JOBS_INDEX} from '../src/ops-index/jobs-index';
import {EVERY_HOW_TO,HOW_TOS,HOW_TO_BANNED,HOW_TO_MAX_WORDS,HOW_TO_TEXTS,barrierHowTo,howToText,howToWords} from '../src/ui/how-to';
import {HELP_VIDEOS} from '../src/ui/help-videos';
import {LED_JOBS,WORKSHOP_GROUPS} from '../src/ui/workshop-menu';

const SHOWROOMS=['open-vehicle-showroom','open-kit-showroom'];
const actions=[...WORKSHOP_GROUPS.flatMap(g=>g.jobs),...LED_JOBS].map(j=>j.action).filter(a=>!SHOWROOMS.includes(a));

describe('a How to card for every job',()=>{
 it('covers every job on the menus',()=>{expect(actions.filter(a=>!HOW_TOS[a])).toEqual([]);});
 it('covers every job in the Operations Manual',()=>{
  const menu=JOBS_INDEX.filter(r=>r.id.startsWith('workshop:')).map(r=>r.id.slice(9)).filter(a=>!SHOWROOMS.includes(a));
  expect(menu.length).toBeGreaterThan(50);expect(menu.filter(a=>!HOW_TOS[a])).toEqual([]);
 });
 it('covers every barrier shift with the right card',()=>{
  for(const m of BARRIER_MISSIONS)expect(barrierHowTo(m.id),m.id).toBeTruthy();
  expect(barrierHowTo('heras-3')).toBe(barrierHowTo('heras'));expect(barrierHowTo('pit-stillage')).not.toBe(barrierHowTo('mojo'));
  expect(barrierHowTo(PED_ENTRY_ID).from).toContain('two gates');expect(HOW_TO_TEXTS['open-barrier-shift'].why).toBe(HOW_TOS['open-barrier-shift'].why);
 });
 it.each(EVERY_HOW_TO.map(h=>[h.why,h] as const))('%s',(_,h)=>{
  const words=howToWords(h);
  expect(h.steps.length).toBeGreaterThanOrEqual(4);expect(h.steps.length).toBeLessThanOrEqual(5);
  expect(words.split(/\s+/).length,words).toBeLessThanOrEqual(HOW_TO_MAX_WORDS);
  expect(words).not.toMatch(HOW_TO_BANNED);
  for(const line of [h.why,h.from,...h.steps,h.controls,h.good]){expect(line.trim(),line).toMatch(/[.!?]$/);expect(line).not.toMatch(/guess/i);}
  // What the owner has not confirmed stays out of sight.
  const card=JSON.stringify(howToText(h));for(const g of h.guesses??[])expect(card).not.toContain(g);
 });
 it('names only buttons and signs the job really has',()=>{
  // A label is checked against the source of the folder that owns the words.
  const files=import.meta.glob('../src/**/how-to.ts',{eager:true}) as Record<string,Record<string,unknown>>,code=import.meta.glob('../src/**/*.ts',{query:'?raw',import:'default',eager:true}) as Record<string,string>,missing:string[]=[];
  const shared=Object.entries(code).filter(([f])=>/src\/(ui\/app|plant|site-kit|ui\/crew-bar)/.test(f)&&!f.endsWith('how-to.ts')).map(([,t])=>t).join('\n').toLowerCase();
  for(const [file,mod] of Object.entries(files)){
   if(file.includes('/ui/'))continue;const dir=file.replace('how-to.ts',''),own=Object.entries(code).filter(([f])=>f.startsWith(dir)&&!f.endsWith('how-to.ts')).map(([,t])=>t).join('\n').toLowerCase();
   for(const h of Object.values(mod) as {steps:string[]}[])for(const [,label] of JSON.stringify([...(h.steps),(h as unknown as {controls:string}).controls,(h as unknown as {from:string}).from,(h as unknown as {good:string}).good]).matchAll(/\[([^\]"[]+)\]/g)){
    const l=label.toLowerCase(),html=l.replace(/&/g,'&amp;');if(!/^\d$/.test(l)&&![own,shared].some(t=>t.includes(l)||t.includes(html)))missing.push(dir+' '+label);
   }
  }
  expect(missing).toEqual([]);
 });
 it('says so on the four films that show older controls',()=>{
  for(const id of ['vehicle-controls','blueprint-drawing-school','own-your-event-builder','field-to-festival'])expect(HELP_VIDEOS.find(v=>v.id===id)?.description).toContain('Older version. Some controls have changed. See the How to card.');
 });
 it('gives Flooring’s own start card the same steps',()=>{expect(readFileSync('src/flooring/mat-shift.ts','utf8')).toContain('howToStepsHtml(HOW_TO_FLOORING)');});
});
