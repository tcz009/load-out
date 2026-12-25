import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {boot} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('completed legacy field photo uses its saved counts, not any unrelated result',async({page},info)=>{
 test.setTimeout(180000);await boot(page);
 await page.evaluate(()=>{localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:45,hardwareChecked:true,mode:'manual',manualSteps:3,crewSteps:4}));localStorage.setItem('loadout.field-to-festival.results.v1',JSON.stringify({completions:9,latest:{mode:'guided',manualSteps:7,crewSteps:38,untrackedSteps:0,completedAt:1690000000000}}));});
 const oldResult=await page.evaluate(()=>localStorage.getItem('loadout.field-to-festival.results.v1'));
 const card=page.getByTestId('home-flagship');await card.focus();await card.press('Enter');const job=page.getByTestId('field-to-festival');await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await expect(job).toHaveAttribute('data-finished','true');await expect(job.getByTestId('f2f-result')).toContainText('You placed 3 · Crew placed 4 · Earlier saved 38');
 const save=job.getByTestId('f2f-show-card');await expect(save).toBeEnabled();
 const event=page.waitForEvent('download');await save.focus();await save.press('Enter');const file=await event;const p=info.outputPath('legacy-show-card.png');await file.saveAs(p);const png=readFileSync(p);expect(png.readUInt32BE(16)).toBe(1200);expect(png.readUInt32BE(20)).toBe(1500);expect(png.length).toBeGreaterThan(50000);
 expect(await page.evaluate(()=>localStorage.getItem('loadout.field-to-festival.results.v1'))).toBe(oldResult);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.field-to-festival.v1')||'{}'))).not.toHaveProperty('completedAt');
 await job.locator('.f2f-head [data-f2f=exit]').click();await expect(job).toHaveCount(0);
});
