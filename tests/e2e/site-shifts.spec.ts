import {expect,test,type Locator,type Page} from '@playwright/test';
import {openWorkshopJob} from './helpers';
import {KIOSK_PARTS} from '../../src/site-access/chippy-state';
/** The completion footer changes canvas size. Verify real composited pixels rather than
 * assuming a ready state implies a visible 3D scene. */
async function expectPainted(page:Page,canvas:Locator){
 await expect.poll(async()=>{const png=await canvas.screenshot();return page.evaluate(async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d')!;ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,c.width,c.height).data;const colours=new Set<number>();for(let y=Math.floor(c.height*.25);y<c.height*.78;y+=5)for(let x=Math.floor(c.width*.1);x<c.width*.9;x+=5){const i=(y*c.width+x)*4;colours.add((pixels[i]>>4)*256+(pixels[i+1]>>4)*16+(pixels[i+2]>>4));}return colours.size;},png.toString('base64'));},{timeout:12_000}).toBeGreaterThan(8);
}

test('Site Access tiered delivery and clearance drives, rejects errors and unlocks harder shifts',async({page},info)=>{
 test.setTimeout(180_000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-site-access');
 const initial=page.locator('.sa-shift');await expect(initial).toBeVisible({timeout:60_000});
 await initial.locator('[data-sa=shifts]').click();const hub=page.locator('.site-shift-hub');await expect(hub.locator('[data-shift=delivery]')).toBeDisabled();await hub.locator('[data-shifts=exit]').click();
 // The separate site-access.spec drives and completes the original induction. Simulate an
 // existing player's persisted legacy qualification here, and verify migration to the new hub.
 await page.evaluate(()=>localStorage.setItem('loadout.event-builder.training.v1',JSON.stringify(['Site access'])));
 await openWorkshopJob(page,'open-site-access');await expect(hub.locator('[data-shift=delivery]')).toBeEnabled();await hub.locator('[data-shift=delivery]').click();
 const shift=page.locator('.access-round');const action=(name:string,id?:string)=>shift.locator('[data-action-crew="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 const drive=async (...dirs:string[])=>{for(const d of dirs)await action('drive',d).click();};
 await expect(shift).toBeVisible();await action('load','signs').click();await drive('down','down','down');
 await expect(shift).toHaveAttribute('data-cell','2:2');await expect(shift).toHaveAttribute('data-errors','1');await action('unload').click();await expect(shift).toHaveAttribute('data-returned','0');
 await expectPainted(page,shift.locator('canvas'));await page.screenshot({path:info.outputPath('site-delivery-detour.png')});
 await drive('right','down','down','down','right');await action('unload').click();await expect(shift).toHaveAttribute('data-returned','1');
 await drive('left','up','up','up','up','left','up');await action('load','clamps').click();await drive('down','right','down','down','down','left','left','left','down');await action('unload').click();
 await drive('up','right','right','right','up','up','up','left','up');await expect(shift).toHaveAttribute('data-phase','ready');await expect(shift).toHaveAttribute('data-returned','2');
 await shift.locator('[data-sc=shifts]').click();await expect(hub.locator('[data-shift=clearance]')).toBeEnabled();await hub.locator('[data-shift=clearance]').click();
 await expect(shift).toHaveAttribute('data-job','clearance');await action('load','stillage').click();await expect(shift).toHaveAttribute('data-errors','1');
 await drive('down','down');await action('load','stillage').click();await drive('up','up');await action('unload').click();
 await drive('down','down','down','left','down');await action('load','ramp').click();await drive('up','right','up','up','up');await action('unload').click();
 await expect(shift).toHaveAttribute('data-phase','ready');await expectPainted(page,shift.locator('canvas'));await page.screenshot({path:info.outputPath('site-clearance-complete.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await shift.locator('[data-sc=exit]').click();await expect(hub).toHaveCount(0);
});
test('Chippy Crew builds, checks aisle, strikes every component into its own return bay',async({page},info)=>{
 test.setTimeout(150_000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-site-access');await page.locator('.sa-shift [data-sa=shifts]').click();
 const hub=page.locator('.site-shift-hub');await hub.locator('[data-shifts=chippy]').click();await expect(hub.locator('[data-shift=chippy-strike]')).toBeDisabled();await hub.locator('[data-shift=chippy-build]').click();
 const shift=page.locator('.chippy-shift');const action=(name:string,id?:string)=>shift.locator('[data-action-crew="'+name+'"]'+(id?'[data-id="'+id+'"]':''));
 await action('fit','fascia').click();await expect(shift).toHaveAttribute('data-installed','0');await expect(shift).toHaveAttribute('data-errors','1');
 for(const id of ['barriers','floor','frame','right','counter','back','left','fascia','display'])await action('fit',id).click();
 await expect(shift).toHaveAttribute('data-phase','inspection');await expectPainted(page,shift.locator('canvas'));await page.screenshot({path:info.outputPath('chippy-protected-build.png')});await action('inspect','blocked').click();await expect(shift).toHaveAttribute('data-phase','inspection');
 await action('inspect','clear').click();await expect(shift).toHaveAttribute('data-phase','open');await expectPainted(page,shift.locator('canvas'));await page.screenshot({path:info.outputPath('chippy-pop-up-open.png')});
 await action('next').click();await action('select','barriers').click();await expect(shift).toHaveAttribute('data-selected','');await action('select','display').click();await action('pack','long').click();await expect(shift).toHaveAttribute('data-returned','0');
 await action('pack','case').click();
 for(const id of ['fascia','right','counter','left','back','frame','floor','barriers']){await action('select',id).click();await action('pack',KIOSK_PARTS.find(p=>p.id===id)!.pack).click();}
 await expect(shift).toHaveAttribute('data-phase','ready');await expect(shift).toHaveAttribute('data-returned','9');await expect(shift).toHaveAttribute('data-installed','0');await expect(action('restart')).toBeVisible();
 await expectPainted(page,shift.locator('canvas'));await page.screenshot({path:info.outputPath('chippy-night-strike-complete.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await shift.locator('[data-sc=shifts]').click();await expect(hub.locator('[data-shift=chippy-strike]')).toBeEnabled();await hub.locator('[data-shift=chippy-strike]').click();await expect(shift).toHaveAttribute('data-installed','9');await shift.locator('[data-sc=exit]').click();await expect(hub).toHaveCount(0);
});
test('Chippy Crew direct workshop entry opens its two shifts and returns to site menu',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-chippy-crew');
 const hub=page.locator('.site-shift-hub');await expect(hub).toBeVisible({timeout:60000});
 await expect(hub.locator('[data-shift=chippy-build]')).toBeEnabled();await expect(hub.locator('[data-shift=chippy-strike]')).toBeDisabled();await hub.locator('[data-shift=chippy-build]').click();
 await expect(page.locator('.chippy-shift')).toBeVisible();await page.locator('.chippy-shift [data-sc=exit]').click();await expect(page.locator('#screen-workshop [data-action=open-chippy-crew]')).toBeVisible();
});
