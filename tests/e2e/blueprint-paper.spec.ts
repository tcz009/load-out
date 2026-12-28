import {test,expect} from '@playwright/test';import {writeFileSync} from 'node:fs';import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('real Drawing School saves notes and opens a printable virtual truss pack',async({page,browserName},info)=>{
 test.setTimeout(180000);await boot(page);await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-open-drawing-school').click();const desk=page.getByTestId('truss-drawing-school');await expect(desk).toBeVisible();
 const pieces=await page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);expect(pieces).toBeGreaterThan(0);
 await page.getByTestId('drawing-name').fill('Cockney virtual truss test');await page.getByTestId('drawing-notes').fill('Virtual crew note: review the game kit list.');await page.getByTestId('drawing-save').click();await expect(desk.locator('.ds-caption')).toContainText('saved');
 await page.screenshot({path:info.outputPath('mobile-drawing-pack-controls.png')});
 await page.getByTestId('drawing-more').click();const open=page.waitForEvent('popup');await page.getByTestId('drawing-pack').click();const preview=await open;await preview.waitForLoadState('domcontentloaded');await expect(preview.locator('.sheet').first()).toBeVisible();await expect(preview.getByRole('button',{name:'Print / Save as PDF'})).toBeVisible();
 await expect(preview.locator('.sheet').first()).toContainText(`${pieces} virtual pieces shown / ${pieces} placed`);await expect(preview.locator('body')).toContainText('Virtual crew note: review the game kit list.');
 const n=await preview.locator('.sheet').count();expect(n).toBeGreaterThanOrEqual(3);for(const sheet of await preview.locator('.sheet').all())await expect(sheet).toContainText('GAME PLAN ONLY');
 await preview.setViewportSize({width:1440,height:1024});for(let i=0;i<n;i++)await preview.locator('.sheet').nth(i).screenshot({path:info.outputPath(`actual-paper-${i+1}.png`)});writeFileSync(info.outputPath('actual-blueprint-pack.html'),await preview.content());
 if(browserName==='chromium')await preview.pdf({path:info.outputPath('actual-blueprint-pack.pdf'),preferCSSPageSize:true,printBackground:true});
 await preview.close();await page.getByTestId('drawing-close').click();await page.getByTestId('truss-studio-drawing').click();await expect(page.getByTestId('drawing-notes')).toHaveValue('Virtual crew note: review the game kit list.');
 await page.getByTestId('drawing-close').click();await page.getByTestId('truss-exit').click();await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-open-studio').click();await page.getByTestId('truss-studio-drawing').click();await expect(page.getByTestId('drawing-notes')).toHaveValue('Virtual crew note: review the game kit list.');
});
