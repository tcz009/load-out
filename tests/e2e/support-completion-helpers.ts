import {expect,type Page} from '@playwright/test';
import {SUPPORT_COMPLETIONS_KEY,type SupportJobId} from '../../src/site-service/support-completions';
import {workshopJob} from './helpers';
import {createDefaultSave} from '../../src/game/save';
/** Read-only evidence of native gameplay's own persistence, no test-side writes. */
export const supportHistory=(page:Page)=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)??'null'),SUPPORT_COMPLETIONS_KEY);
export async function expectSupportClear(page:Page,id:SupportJobId,count:number){
 expect(await supportHistory(page)).toEqual(count?{version:1,completedRuns:{[id]:count}}:null);
}
export async function expectSupportBadge(page:Page,id:SupportJobId,count:number){
 const card=await workshopJob(page,id),badge=card.locator('[data-support-completed]');
 if(!count)await expect(badge).toHaveCount(0);else{await expect(badge).toHaveAttribute('data-support-completed',String(count));await expect(badge).toHaveText(`✓ Completed · ${count} ${count===1?'clear':'clears'}`);}
}
export async function supportCareerState(page:Page){return page.evaluate(defaultSave=>{
 const main=JSON.parse(localStorage.getItem('loadout.save.v1')??'null')??defaultSave;
 const career=main?{stars:main.stars,records:main.records,daily:main.daily,stats:main.stats,achievements:main.achievements,modes:main.modes,festivalClears:main.festivalClears}:null;
 return {career,training:localStorage.getItem('loadout.event-builder.training.v1'),events:localStorage.getItem('loadout.event-results.v1'),plant:localStorage.getItem('loadout.plant-tickets.v1'),crew:localStorage.getItem('loadout.crew-contracts.v1')};
 },createDefaultSave());}
