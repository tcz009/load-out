import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {THEATRE_NAME} from '../../src/truss/theatre-name';

test('KOKO real exterior reuses the room renderer, offers day/dusk and returns to untouched studio',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-truss-master');
 await page.getByTestId('truss-room-koko-theatre-2025').click();
 const state=()=>page.evaluate(()=>{const s=(window as any).__loadout.truss;const {updatedAt,...design}=s.currentDesign();return {pieces:s.engine.pieces,design,saved:localStorage.getItem('loadout.truss.studio.v1')};});
 const before=await state();await page.evaluate(()=>{(window as any).__kokoRenderer=(window as any).__loadout.truss.scene.renderer;});
 const response=page.waitForResponse(r=>r.url().includes('koko-exterior.glb')&&r.ok(),{timeout:60000});
 await page.getByTestId('truss-koko-exterior').click();await response;
 const exterior=page.getByTestId('koko-exterior');await expect(exterior).toHaveAttribute('data-loaded','true',{timeout:60000});
 await expect(exterior.getByRole('heading',{name:THEATRE_NAME})).toBeVisible();
 expect(await page.evaluate(()=>document.querySelectorAll('.tm-canvas').length)).toBe(1);
 expect(await page.evaluate(()=>(window as any).__kokoRenderer===(window as any).__loadout.truss.scene.renderer)).toBe(true);
 await page.waitForTimeout(250);await page.screenshot({path:info.outputPath('koko-outside-day-phone.png')});
 await page.getByTestId('koko-night').click();await expect(page.getByTestId('koko-night')).toHaveAttribute('aria-pressed','true');
 await page.waitForTimeout(250);await page.screenshot({path:info.outputPath('koko-outside-dusk-phone.png')});
 await page.setViewportSize({width:1440,height:900});await page.getByTestId('koko-reset').click();await page.waitForTimeout(250);
 await page.screenshot({path:info.outputPath('koko-outside-dusk-desktop.png')});
 await page.getByTestId('koko-return').click();await expect(exterior).toHaveCount(0);expect(await state()).toEqual(before);
 await page.setViewportSize({width:390,height:844});
 await page.getByTestId('truss-koko-exterior').click();await expect(exterior).toHaveAttribute('data-loaded','true');
 await page.keyboard.press('Escape');await expect(exterior).toHaveCount(0);expect(await state()).toEqual(before);
 expect(errors).toEqual([]);
});
