import {howToHtml} from './job-guide';
import {assetUrl} from '../assets/registry';
/** A big build on Home: its picture, what it is, and what tapping it does. */
export function bigCardHtml(c:{action:string;data?:string;picture:string;title:string;detail:string;go:string;progress?:number;detailData?:string;goData?:string}){
 return `<div class="job-tile"><button type="button" class="big-card" ${c.data??''} data-action="${c.action}"><span class="big-card-art" aria-hidden="true"><img src="${c.picture}" width="480" height="300" alt="" loading="lazy" decoding="async"></span><span class="big-card-copy"><strong>${c.title}</strong><small ${c.detailData??''}>${c.detail}</small>${c.progress===undefined?'':`<span class="menu-bar" aria-hidden="true"><i style="width:${c.progress}%"></i></span>`}<b ${c.goData??''}>${c.go}</b></span></button>${howToHtml(c.action,c.title)}</div>`;
}
/** The New Year's Eve job is on Home from 20 December to 6 January only; it
 * stays in Jobs all year. */
export function newYearSeason(now:Date){const m=now.getMonth(),d=now.getDate();return m===11&&d>=20||m===0&&d<=6;}
export function newYearCardHtml(now:Date){
 if(!newYearSeason(now))return '';
 return bigCardHtml({action:'open-nye-riverside',data:'data-testid="home-season"',picture:assetUrl('ui.job.nye-riverside'),title:'NYE Pyro Crew',detail:'Dress the riverside, set fifteen flames, then wait for Jim’s call at midnight.',go:'Start shift'});
}
/** One real existing game entry, not a new mode. All resume information is
 * projected from the same 45-checkpoint Field to Festival save. */
export function flagshipCardHtml(step:number,max:number){
 const total=Number.isFinite(max)?Math.max(1,Math.floor(max)):45;
 const placed=Number.isFinite(step)?Math.max(0,Math.min(total,Math.floor(step))):0;
 const started=placed>0,complete=placed===total;
 const label=complete?'Revisit show':started?'Resume build':'Start show build';
 const detail=complete?'Your finished festival is saved.':started?`${placed} of ${total} built. Carry on where you left off.`:'From a bare field to two live stages.';
 return bigCardHtml({action:'open-flagship',data:`data-testid="home-flagship" data-field-step="${placed}"`,picture:assetUrl('ui.home.flagship-preview'),title:'Field to Festival',detail,go:label,progress:started&&!complete?Math.round(placed/total*100):undefined});
}
