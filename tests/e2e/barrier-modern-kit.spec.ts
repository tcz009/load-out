import {expect,test} from '@playwright/test';
import {openWorkshopJob,prepareBasePedStock} from './helpers';

test('all Barrier Crew training jobs use the right articulated crew and detailed kit',async({page},info)=>{
 test.setTimeout(180000);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.goto('/');
 await openWorkshopJob(page,'open-barrier-shift');
 const hub=page.locator('.bc-hub'),shift=hub.locator('.bc-shift');
 for(const [family,art,count] of [['ped','canonical-direct-ped','1'],['mojo','articulated-pit','2'],['chapter','review-glb','1'],['met','review-glb','1'],['heras','detailed-native','1']]){
  await hub.locator('[data-job='+family+']').click();
  await expect(shift).toHaveAttribute('data-crew-count',count);
  await expect(shift).toHaveAttribute('data-crew-in-frame',count);
  await expect(shift).toHaveAttribute('data-kit-art',art);
  await expect(shift.locator('canvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>{const root=document.querySelector('.bc-shift[data-kit-art]')!,footer=root.querySelector('.bc-footer')!,challenge=root.querySelector('.bc-challenge')!,caption=document.querySelector('#gaffer-subtitle')!;return Number.parseFloat(getComputedStyle(caption).bottom)>=footer.getBoundingClientRect().height+challenge.getBoundingClientRect().height+6;})).toBe(true);
  const action=shift.locator('[data-bc=pick]'),a=await action.boundingBox(),v=await shift.locator('.bc-view').boundingBox();expect(a!.y).toBeGreaterThanOrEqual(v!.y+v!.height-1);expect(a!.height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(200);
  await page.screenshot({path:info.outputPath(family+'-initial.png')});
  if(family==='ped'||family==='mojo'){
   await shift.locator('[data-bc=camera]').click();await expect(shift.locator('[data-bc=camera]')).toHaveAttribute('aria-pressed','true');await expect(shift).toHaveAttribute('data-crew-in-frame',count);await page.screenshot({path:info.outputPath(family+'-close.png')});await shift.locator('[data-bc=camera]').click();
  }
  if(family==='ped')await prepareBasePedStock(shift);
  await shift.locator('[data-bc=pick]').click();
  await shift.locator('[data-bc=fit]').click();
  await expect(shift).toHaveAttribute('data-phase','carry');
  if(family==='ped'||family==='mojo')await shift.locator('[data-bc=camera]').click();
  await page.waitForFunction(({stage,crew})=>{const el=document.querySelector<HTMLElement>('.bc-shift'),travel=Number(el?.dataset.crewTravel);return el?.dataset.phase==='carry'&&el.dataset.crewAction===stage&&travel>20&&travel<85&&el.dataset.crewInFrame===crew;},{stage:count==='1'?'Carry piece':'Carry together',crew:count},{timeout:25000});
  await expect(shift).toHaveAttribute('data-crew-in-frame',count);
  await page.screenshot({path:info.outputPath(family+'-paired-carry.png')});
  await expect(shift).toHaveAttribute('data-placed','1',{timeout:25000});
  await shift.locator('[data-bc=exit]').click();
 }
});
