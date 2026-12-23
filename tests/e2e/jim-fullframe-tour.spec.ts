import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {boot,openWorkshopJob} from './helpers';
const fixtures=JSON.parse(readFileSync('tests/fixtures/jim-fullframe-states.json','utf8'));
test.use({serviceWorkers:'block'});
for(const kind of ['early','overtime','depart'] as const)test('Full Shift '+kind+' uses the original compact comms video once at its real trigger',async({page},info)=>{
 test.setTimeout(180000);
 await page.addInitScript(state=>localStorage.setItem('loadout.full-shift.prototype.v1',JSON.stringify(state)),fixtures[kind]);
 await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day');await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 if(kind==='depart'){await expect(job.locator('[data-tour="advance"]')).toBeEnabled({timeout:15000});await job.locator('[data-tour="advance"]').click();}
 const clip=page.locator('[data-testid=gaffer-cinematic][data-state=playing]');await expect(clip).toBeVisible({timeout:30000});
 await expect(clip).toHaveAttribute('data-kind',kind);await expect(clip).toHaveAttribute('data-medium','video');await expect(clip).toHaveCount(1);
 await expect(page.locator('.gc-panel,.jim-reaction')).toHaveCount(0);
 expect(await clip.evaluate(el=>({host:el.parentElement?.getAttribute('data-tour'),compact:el.querySelector('video')!.getBoundingClientRect().width<=54,nonmodal:!el.hasAttribute('aria-modal')}))).toEqual({host:'gaffer-media',compact:true,nonmodal:true});
 await expect(job.locator('.tour-view')).toBeVisible();
 await page.screenshot({path:info.outputPath(kind+'.png')});
 // This short cue may naturally expire while the screenshot is being captured.
 // Verify that it actually clears; Skip interaction is covered by the entry tests.
 await expect(page.getByTestId('gaffer-cinematic')).toHaveCount(0,{timeout:15000});
 await expect(job.locator('[data-tour-action=exit]')).toBeEnabled();
});
