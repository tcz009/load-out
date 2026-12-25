import {test,expect} from '@playwright/test';
import {boot} from './helpers';
test.use({serviceWorkers:'block'});
test('Operations Manual opens from Crew Workshop, searches actual records, previews only on explicit selection and exports',async({page},info)=>{
 test.setTimeout(240000);await boot(page);
 const before=await page.evaluate(()=>localStorage.getItem('loadout.save.v1'));await page.locator('[data-action="nav-workshop"]').first().click();
 await page.locator('[data-action="open-operations-index"]').click();
 const root=page.getByTestId('ops-manual'),query=page.getByTestId('ops-search'),tab=(id:string)=>root.locator('[data-ops="tab"][data-id="'+id+'"]');
 await expect(root).toBeVisible();await expect(root.locator('[data-ops="tab"]')).toHaveCount(7);await expect(tab('kit')).toHaveAttribute('aria-pressed','true');
 await query.fill('trestle');await expect(root.locator('.ops-card').first()).toContainText(/trestle/i);await expect(root.locator('.ops-card').first()).toContainText(/hire:/i);await page.screenshot({path:info.outputPath('operations-kit.png')});
 await root.locator('[data-ops="clear"]').click();await tab('jobs').click();await query.fill('Drone Show Crew');await expect(root.locator('.ops-card').first()).toContainText(/Drone Show Crew/i);await expect(root.locator('.ops-card').first().locator('[data-ops="action"]')).toBeVisible();await page.screenshot({path:info.outputPath('operations-jobs.png')});
 await root.locator('[data-ops="clear"]').click();await tab('connections').click();await expect(root.locator('.ops-card').first()).toBeVisible();await page.screenshot({path:info.outputPath('operations-connections.png')});
 await tab('sounds').click();let listen=root.locator('[data-ops="audio"]').first();if(await listen.count()){await listen.click();await expect(root.locator('audio')).toBeVisible();expect(await root.locator('audio').evaluate(a=>(a as HTMLAudioElement).paused)).toBe(true);await root.locator('[data-ops="stop-audio"]').click();await expect(root.locator('audio')).toHaveCount(0);await page.screenshot({path:info.outputPath('operations-sounds.png')});}
 await tab('voices').click();if(await root.locator('.ops-card').count())await page.screenshot({path:info.outputPath('operations-voices.png')});
 await tab('films').click();await query.fill('blueprint');await expect(root.locator('.ops-card').first()).toContainText(/blueprint/i);await page.screenshot({path:info.outputPath('operations-films.png')});
 const download=page.waitForEvent('download');await root.locator('[data-ops=export-json]').click();expect((await download).suggestedFilename()).toBe('load-out-operations-index.json');
 await root.locator('[data-ops="exit"]').click();await expect(root).toHaveCount(0);expect(await page.evaluate(()=>localStorage.getItem('loadout.save.v1'))).toBe(before);
 await page.locator('[data-action="menu-help"]').click();await page.locator('#modal-root [data-action="open-operations-index"]').click();await expect(root).toBeVisible();await tab('films').click();await query.fill('blueprint');await root.locator('[data-ops="film"]').first().click();
 await expect(root).toHaveCount(0);await expect(page.locator('[data-help-videos]')).toBeVisible();await expect(page.locator('[data-help-video-player] video')).toHaveAttribute('src',/blueprint-drawing-school\.mp4$/);expect(await page.locator('[data-help-video-player] video').evaluate(v=>(v as HTMLVideoElement).paused)).toBe(true);
});
test('Operations Manual on desktop fits without horizontal overflow and opens actual Kit Showroom',async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width:1440,height:900});await boot(page);await page.locator('[data-action="nav-workshop"]').first().click();await page.locator('[data-action="open-operations-index"]').click();
 const root=page.getByTestId('ops-manual');await expect(root).toBeVisible();expect(await root.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(1);await page.screenshot({path:info.outputPath('operations-desktop.png')});
 await root.locator('[data-ops="shortcut"][data-id="open-kit-showroom"]').click();await expect(root).toHaveCount(0);await expect(page.locator('.ks-root')).toBeVisible({timeout:60000});
});
