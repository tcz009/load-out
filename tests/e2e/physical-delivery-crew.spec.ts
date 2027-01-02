import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {SAVE_KEY,WORK,type Snapshot,type WorkId} from '../../src/site-access/physical-cart-state';
import type {Stock} from '../../src/site-access/site-access-handoff';
/* The four handovers of the 3D Delivery Round. The drives between them are not
 * what this is about, so each bay is opened from a save with the cart parked. */
const ROUND:[button:string,bay:WorkId,who:string,stock:Stock,after:Stock][]=[
 ['load-signs','depot','sam',{signs:'depot',clamps:'depot'},{signs:'bed',clamps:'depot'}],
 ['unload','signs','lee',{signs:'bed',clamps:'depot'},{signs:'site',clamps:'depot'}],
 ['load-clamps','depot','sam',{signs:'site',clamps:'depot'},{signs:'site',clamps:'bed'}],
 ['unload','clamps','terry',{signs:'site',clamps:'bed'},{signs:'site',clamps:'site'}],
];
test('Sam, Lee and Terry hand the crates over, upright and sideways',async({page},info)=>{
 test.setTimeout(600000);await page.addInitScript(()=>localStorage.setItem('loadout.site-shifts.v1',JSON.stringify({induction:3,delivery:3})));
 await boot(page);await openWorkshopJob(page,'open-site-access');const root=page.locator('.physical-access-round'),hub=page.locator('.site-shift-hub'),menu=async()=>{await expect(hub.locator('.bc-hub-menu')).toBeVisible({timeout:60000});};
 for(const [i,[button,bay,who,stock,after]] of ROUND.entries()){
  await menu();const save:Snapshot={version:1,cart:{...WORK[bay],speed:0,steer:0,roll:0},stock,distance:100,mistakes:0,complete:false};await page.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,JSON.stringify(save)] as const);
  await hub.locator('[data-shifts=physical-delivery]').click();await expect(root).toBeVisible({timeout:60000});await expect(root).toHaveAttribute('data-crew3d','sam,lee,terry');await expect(root).toHaveAttribute('data-stock',JSON.stringify(stock));
  await root.locator('[data-pt='+button+']').click();
  for(const moment of i%2?['Let the tail board down','Carry the crate to the table']:['Lift the crate','Carry the crate to the cart']){
   await expect(root).toHaveAttribute('data-task',moment,{timeout:60000});await page.waitForTimeout(700);
   for(const [w,h] of [[390,844],[844,390]] as const){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(400);await info.attach('delivery-'+(i+1)+who+'-'+moment.split(' ')[0].toLowerCase()+'-'+w+'x'+h,{body:await page.screenshot(),contentType:'image/png'});}await page.setViewportSize({width:390,height:844});}
  await expect(root).toHaveAttribute('data-phase','drive',{timeout:90000});await expect(root).toHaveAttribute('data-stock',JSON.stringify(after));expect(Number(await root.getAttribute('data-hand-error'))).toBeLessThan(.02);
  await root.locator('[data-pt=shifts]').click();await expect(root).toHaveCount(0);
 }
});
