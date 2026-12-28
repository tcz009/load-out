import {assetUrl} from '../assets/registry';
/** The New Year's Eve job is on Home from 20 December to 6 January only; it
 * stays in the Workshop all year. */
export function newYearSeason(now:Date){const m=now.getMonth(),d=now.getDate();return m===11&&d>=20||m===0&&d<=6;}
export function newYearCardHtml(now:Date){
 if(!newYearSeason(now))return '';
 return `<button type="button" class="home-flagship home-season" data-testid="home-season" data-action="open-nye-riverside"><span class="home-flagship-art" aria-hidden="true"><img src="${assetUrl('ui.job.nye-riverside')}" width="240" height="224" alt="" decoding="async"></span><span class="home-flagship-copy"><small>NEW YEAR’S EVE SPECIAL</small><strong>NYE Pyro Crew</strong><span>Dress the riverside, set fifteen flames, then wait for Jim’s call at midnight.</span></span><span class="home-flagship-go">Start shift<b aria-hidden="true">›</b></span></button>`;
}
/** One real existing game entry, not a new mode. All resume information is
 * projected from the same 45-checkpoint Field to Festival save. */
export function flagshipCardHtml(step:number,max:number){
 const total=Number.isFinite(max)?Math.max(1,Math.floor(max)):45;
 const placed=Number.isFinite(step)?Math.max(0,Math.min(total,Math.floor(step))):0;
 const started=placed>0,complete=placed===total;
 const label=complete?'Revisit show':started?'Resume build':'Start show build';
 const status=complete?'NIGHT SHOW COMPLETE':started?'FESTIVAL BUILD SAVED':'FEATURED SHOW · GUIDED BUILD';
 const detail=complete?'Your finished festival is saved. Revisit or choose Restart inside.':started?`${placed} of ${total} checkpoints built · resume right where you left off.`:'From a bare field to two live stages. Lead the crew, drive the telehandler and power up the show.';
 return `<button type="button" class="home-flagship" data-testid="home-flagship" data-action="open-flagship" data-field-step="${placed}"><span class="home-flagship-art" aria-hidden="true"><img src="${assetUrl('ui.home.flagship-preview')}" width="480" height="303" alt="" decoding="async"></span><span class="home-flagship-copy"><small>${status}</small><strong>Field to Festival</strong><span>${detail}</span>${started&&!complete?`<span class="home-flagship-progress" aria-hidden="true"><i style="width:${Math.round(placed/total*100)}%"></i></span>`:''}</span><span class="home-flagship-go">${label}<b aria-hidden="true">›</b></span></button>`;
}
