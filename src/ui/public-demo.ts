import {CAREER_LEVELS} from '../game/levels/career';
import type {LevelDef} from '../game/types';

/** The free browser demo: the lorry game's first two loads, Pit Barriers and the
 * Toilet Compound, from the same source as the full game. Built with
 * `npm run build:demo`; in every other build this is false and nothing here runs. */
export const PUBLIC_DEMO:boolean=typeof __PUBLIC_DEMO__!=='undefined'&&__PUBLIC_DEMO__;
export const DEMO_LEVELS:readonly LevelDef[]=[CAREER_LEVELS[0],CAREER_LEVELS[8]];
export const demoHasLevel=(id:string|undefined,mode:string)=>mode==='career'&&DEMO_LEVELS.some(l=>l.id===id);
export const demoNextLevel=(id:string)=>id===DEMO_LEVELS[0].id?DEMO_LEVELS[1]:undefined;
const OPENS=new Set(['open-demo-load','open-barrier-shift','open-toilet-compound','open-help','nav-home','nav-settings']);
/** Anything that opens a job, a list or a screen is shut unless the demo has it. */
export const demoAllows=(action:string)=>OPENS.has(action)||!/^(open-|pick-|nav-|workshop|resume-delivery)/.test(action);
/** Keeps the demo's own save apart, under the names the first demo used. */
export const demoStorage=<S extends Pick<Storage,'getItem'|'setItem'|'removeItem'>>(s:S|null)=>s&&({
 getItem:(k:string)=>s.getItem('demo.'+k),setItem:(k:string,v:string)=>s.setItem('demo.'+k,v),removeItem:(k:string)=>s.removeItem('demo.'+k)});
export const BACK_TO_MENU=PUBLIC_DEMO?'Back to the demo':'Back to the Workshop';
export const BACK_TO_SHIFTS=PUBLIC_DEMO?'Back to the demo':'Back to shifts';
export const SHIFTS_LABEL=PUBLIC_DEMO?'Demo':'Shifts';

const card=(action:string,eyebrow:string,title:string,note:string,go:string,extra='')=>`<button type="button" class="next-job" data-action="${action}"${extra}>
 <span class="next-job-copy"><span class="eyebrow">${eyebrow}</span><strong>${title}</strong><small>${note}</small></span><span class="next-job-go">${go}</span></button>`;
export function demoJobsHtml(stars:Record<string,number>,resume:string|null,describe:(l:LevelDef)=>{title:string;note:string}):string{
 return `${resume?card('resume-shift','SHIFT IN PROGRESS','Resume shift',resume,'Carry on →'):''}
 <div class="section-heading"><div><span class="eyebrow">FREE DEMO</span><h2>Three jobs to play</h2></div></div>
 ${DEMO_LEVELS.map((l,i)=>{const {title,note}=describe(l),shut=i>0&&!stars[DEMO_LEVELS[0].id],got=stars[l.id]??0;
  return card('open-demo-load',`THE LORRY GAME · LOAD ${i+1} OF ${DEMO_LEVELS.length}`,title,note,shut?'Finish load 1 first':got?`${got}/3 ★ · Replay`:'Open brief →',` data-level="${l.id}"${shut?' disabled':''}`);}).join('')}
 ${card('open-barrier-shift','STAGE BARRIERS','Pit Barriers','Drive the forklift, carry the barriers in, bolt them up','Play →')}
 ${card('open-toilet-compound','SITE CREW','Toilet Compound','Bring them in on the forks, then fence it off','Play →')}
 <p class="home-footnote">The full game is on its way. No account needed. Your progress stays in this browser.</p>`;
}
