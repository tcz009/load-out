import {test,expect,type Page} from '@playwright/test';
import {boot,openWorkshopJob,openLocker} from './helpers';
import type {Stage,TicketId} from '../../src/plant/training';
import {driveTicket,startTicket} from './ticket-player';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
async function play(page:Page,id:TicketId,stage:Stage){
 const root=page.locator('.plant-yard'),run=page.locator('.ticket-run');
 await startTicket(page,id,stage);await expect(root).toHaveAttribute('data-mode','course');await driveTicket(page,id,stage);
 await page.screenshot({path:test.info().outputPath(id+'-'+stage+'.png')});
 await expect(root).toHaveAttribute('data-result','pass');expect(Number(await root.getAttribute('data-mistakes'))).toBeLessThanOrEqual(stage==='practice'?99:2);
 await run.locator('[data-tr=leave]').click({timeout:20_000});await expect(root).toHaveAttribute('data-mode','hub');
}
test('Height assessment unlocks access platform tickets; mobile advanced course and career reload',async({page},info)=>{
 test.setTimeout(600_000);
 await boot(page);await openWorkshopJob(page,'open-plant-yard');
 const root=page.locator('.plant-yard');
 await expect(root).toHaveAttribute('data-mode','hub');
 // The hidden Home renderer must not compete with the training yard for GPU.
 const hiddenFrames=await page.evaluate(async()=>{
   const app=(window as any).__loadout,render=app.scene.render;
   let frames=0;app.scene.render=function(){frames++;return render.apply(this,arguments);};
   try{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return frames;}
   finally{app.scene.render=render;}
 });
 expect(hiddenFrames).toBe(0);
 await expect(root.locator('[data-plant-ticket]')).toHaveCount(6);
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=practice]')).toBeDisabled();
 await expect(root.locator('[data-ticket=cherry][data-plant-stage=practice]')).toBeDisabled();
 await expect(root.locator('[data-ticket=height][data-plant-stage=assessment]')).toBeDisabled();
 await play(page,'height','practice');await play(page,'height','assessment');
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=practice]')).toBeEnabled();
 await expect(root.locator('[data-ticket=cherry][data-plant-stage=practice]')).toBeEnabled();
 await play(page,'scissor','practice');await play(page,'scissor','assessment');
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=contract]')).toBeEnabled();
 await startTicket(page,'scissor','contract');
 await page.screenshot({path:info.outputPath('scissor-advanced.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.locator('.ticket-run [data-pt=exit]').click({timeout:20_000});
 await root.locator('[data-plant-ui=exit]').click({timeout:20_000});
 await expect(page.locator('#screen-workshop [data-action=open-plant-yard]')).toBeVisible();
 await openLocker(page);
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(2);
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);
 await openLocker(page);
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(2);
 await page.locator('.nav-item[data-nav=career]').click();
 await page.locator('#screen-career [data-action=open-plant-yard]').click();
 await expect(root.locator('[data-ticket=scissor][data-plant-stage=contract]')).toBeEnabled();
 await page.screenshot({path:info.outputPath('plant-tickets-earned.png')});
});
test('Crane training and practical assessment unlock heavy shift and persist to Crew',async({page})=>{
 test.setTimeout(420_000);
 await boot(page);await page.locator('.nav-item[data-nav=career]').click();
 await page.locator('#screen-career [data-action=open-plant-yard]').click();
 const root=page.locator('.plant-yard');
 await expect(root.locator('[data-ticket=crane][data-plant-stage=practice]')).toBeEnabled();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=assessment]')).toBeDisabled();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeDisabled();
 await play(page,'crane','practice');await play(page,'crane','assessment');
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeEnabled();
 await root.locator('[data-plant-ui=exit]').click({timeout:20_000});
 await expect(page.locator('#screen-career [data-action=open-plant-yard]')).toBeVisible();
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);
 await openLocker(page);
 await expect(page.locator('.plant-ticket-chip.done')).toHaveCount(1);
 await page.locator('#screen-crew [data-action=open-plant-yard]').click();
 await expect(root.locator('[data-ticket=crane][data-plant-stage=contract]')).toBeEnabled();
});
