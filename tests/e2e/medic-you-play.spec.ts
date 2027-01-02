import {expect,test,type Page} from '@playwright/test';
import {boot,openSetup,openWorkshopJob,outOfReach} from './helpers';
import {operation} from './creative-show-helpers';
import {playMedic} from './medic-thumb';
test.use({serviceWorkers:'block'});
/** From the normal menu: a small event of your own, its gates opened, and the call on its board. */
async function toTheCall(page:Page){
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),field=(a:string)=>root.locator('[data-ce="'+a+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();await openSetup(page);await root.locator('[data-ce-action=instant]').click();
 for(const [id,x,z] of [['set-lounge',0,-12],['set-power',15,0],['set-pit',0,-2]] as const){await root.locator('[data-ce-action=pick][data-id='+id+']').click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await root.locator('[data-ce-action=confirm-target]').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});}
 await root.locator('[data-ce-action=go]').click();await operation(root,'open').click();return root;
}
test('you are Nia: found, sat down, given water and waved back, by thumb from the menu to the end',async({page},info)=>{
 test.setTimeout(420000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const root=await toTheCall(page),open=root.locator('[data-lf=medic-play]');await open.click();const job=page.getByTestId('medic-job');
 const seen=await playMedic(page,{each:async phase=>{if(phase==='hello')expect(await outOfReach(page,'.medic-job button')).toEqual([]);/* what she said stays in the step it was said in */if(phase==='lead'||phase==='later')await expect(job.locator('.pt-voice')).toBeHidden();}});
 expect(seen.filter(p=>['find','lead','lower','water','offer','drink','dance','done'].includes(p))).toEqual(['find','lead','lower','water','offer','drink','dance','done']);
 await expect(job).toHaveAttribute('data-skin','true');await page.screenshot({path:info.outputPath('medic-done.png')});expect(await outOfReach(page,'.medic-job button')).toEqual([]);
 await job.locator('[data-md=again]').click();await expect(job).toHaveAttribute('data-phase','find');await job.locator('[data-pt=exit]').click();await expect(job).toHaveCount(0);
 // The page has its picture back, and the festival still runs.
 await expect(root.locator('canvas')).toBeVisible();await expect(open).toBeFocused();await root.locator('[data-lf=toggle]').click();await expect(root.locator('.ce-living')).toHaveAttribute('data-ticks',/[1-9]/,{timeout:20000});expect(errors).toEqual([]);
});
for(const [w,h] of [[320,568],[844,390]])test('fits '+w+' by '+h+', plays by keyboard, and can be left half way',async({page},info)=>{
 test.setTimeout(240000);const root=await toTheCall(page);await root.locator('[data-lf=medic-play]').click();const job=page.getByTestId('medic-job');await expect(job).toHaveAttribute('data-rendered','true',{timeout:90000});await page.setViewportSize({width:w,height:h});
 await page.waitForTimeout(400);expect(await outOfReach(page,'.medic-job button')).toEqual([]);await page.keyboard.down('w');await expect(job).toHaveAttribute('data-phase','hello',{timeout:60000});await page.keyboard.up('w');
 const act=job.locator('.md-act');await expect(act).toBeVisible();expect(await outOfReach(page,'.medic-job button')).toEqual([]);const b=(await act.boundingBox())!;expect(Math.min(b.width,b.height)).toBeGreaterThanOrEqual(44);await page.screenshot({path:info.outputPath('medic-'+w+'.png')});
 await page.keyboard.press('Space');await expect(job).toHaveAttribute('data-phase','lead',{timeout:30000});expect(await job.evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(0);await page.keyboard.press('Escape');await expect(job).toHaveCount(0);await expect(root.locator('canvas')).toBeVisible();
});
