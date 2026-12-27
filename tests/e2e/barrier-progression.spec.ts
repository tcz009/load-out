import {expect,test} from '@playwright/test';
import {openWorkshopJob,prepareBasePedStock} from './helpers';
test('Mojo progresses from training through real drag/build, inspection and full strike',async({page},info)=>{
 // A full three-tier build/strike and reload took 247s on CI software WebGL.
 // Keep every real interaction and assertion; allow this lifecycle ample runner headroom.
 test.setTimeout(360000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');
 const hub=page.locator('.bc-hub');await expect(hub.locator('[data-job]')).toHaveCount(15);
 await expect(hub.locator('[data-job=mojo-2]')).toBeDisabled();
 await hub.locator('[data-job=mojo]').click();const shift=hub.locator('.bc-shift');
 for(let i=1;i<=4;i++){await shift.locator('[data-bc=pick]').click();await shift.locator('[data-bc=fit]').click();await expect(shift).toHaveAttribute('data-placed',String(i));}
 await shift.getByRole('button',{name:'Back to shifts'}).click();await expect(hub.locator('[data-job=mojo-2]')).toBeEnabled();await expect(hub.locator('[data-job=mojo-3]')).toBeDisabled();
 const build=async(level:number)=>{
  await hub.locator('[data-job=mojo-'+level+']').click();
  const stock=level===2?6:9;await expect(shift).toHaveAttribute('data-stock-count',String(stock));
  for(let i=1;i<=stock;i++){
   await shift.locator('[data-bc=pick]').click();
   if(i===1&&level===2){await shift.locator('[data-bay=lane]').click();await shift.locator('[data-bc=fit]').click();await expect(shift).toHaveAttribute('data-placed','0');await expect(shift.locator('.bc-challenge-message')).toContainText('access lane');}
   if(i>=5)await shift.locator('[data-challenge=turn]').click();
   if(i===2&&level===2){
    const view=shift.locator('.bc-view'),r=await view.boundingBox(),x=Number(await view.getAttribute('data-target-x')),y=Number(await view.getAttribute('data-target-y'));expect(r).not.toBeNull();
    await page.mouse.move(r!.x+r!.width*.47,r!.y+r!.height*.6);await page.mouse.down();await page.mouse.move(r!.x+x,r!.y+y,{steps:8});await page.mouse.up();
   }else{await shift.locator('[data-bay=build]').click();await shift.locator('[data-bc=fit]').click();}
   await expect(shift).toHaveAttribute('data-placed',String(i));
  }
  await expect(shift).toHaveAttribute('data-phase','inspect');await shift.locator('[data-challenge=inspect][data-correct=no]').click();await expect(shift).toHaveAttribute('data-phase','inspect');await shift.locator('[data-challenge=inspect][data-correct=yes]').click();await expect(shift).toHaveAttribute('data-phase','open');
 };
 await build(2);await page.screenshot({path:info.outputPath('mojo-intermediate.png')});await shift.getByRole('button',{name:'Back to shifts'}).click();
 await expect(hub.locator('[data-job=mojo-3]')).toBeEnabled();await build(3);await page.waitForTimeout(650);await page.screenshot({path:info.outputPath('mojo-stadium-built.png')});await shift.locator('[data-challenge=strike]').click();await expect(shift).toHaveAttribute('data-phase','strike');
 await shift.locator('[data-challenge=return][data-correct=no]').click();await expect(shift).toHaveAttribute('data-placed','9');
 for(let i=8;i>=0;i--){await shift.locator('[data-challenge=return][data-correct=yes]').click();await expect(shift).toHaveAttribute('data-placed',String(i));}
 await expect(shift).toHaveAttribute('data-phase','complete');await expect(shift).toContainText('ALL KIT RETURNED');await page.screenshot({path:info.outputPath('mojo-strike.png')});
 await shift.getByRole('button',{name:'Back to shifts'}).click();await expect(hub.locator('[data-job=mojo-3]')).toContainText('COMPLETE');
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true,undefined,{timeout:30000});await openWorkshopJob(page,'open-barrier-shift');await expect(hub.locator('[data-job=mojo-3]')).toContainText('COMPLETE');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
for(const [family,base,medium,stadium] of [['ped',4,5,7],['chapter',4,6,8],['met',4,5,7],['heras',5,7,11]] as const){
 test(family+' has three progressively unlocked shifts, including full return',async({page},info)=>{
  // CI software WebGL needed 210s just to reach the 11-piece Heras strike; preserve every real return and assertion.
  test.setTimeout(360000);await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');
  const hub=page.locator('.bc-hub'),shift=hub.locator('.bc-shift');
  for(const level of [1,2,3]){
   const card=hub.locator('[data-job='+family+(level===1?'':'-'+level)+']');await expect(card).toBeEnabled();await card.click();
   const stock=level===1?base:level===2?medium:stadium;await expect(shift).toHaveAttribute('data-stock-count',String(stock));if(family==='ped')await prepareBasePedStock(shift);
   for(let i=1;i<=stock;i++){
    const view=shift.locator('.bc-view'),a=await view.boundingBox();const x=Number(await view.getAttribute('data-target-x')),y=Number(await view.getAttribute('data-target-y'));expect(x).toBeGreaterThan(0);expect(x).toBeLessThan(a!.width);expect(y).toBeGreaterThan(0);expect(y).toBeLessThan(a!.height);
    await shift.locator('[data-bc=pick]').click();
    if(level>1){
     await shift.locator('[data-bay=build]').click();
     if(await shift.getAttribute('data-plan-orientation')==='cross'&&await shift.locator('[data-challenge=turn]').count())await shift.locator('[data-challenge=turn]').click();
    }
    await shift.locator('[data-bc=fit]').click();await expect(shift).toHaveAttribute('data-placed',String(i));
   }
   if(level>1){await expect(shift).toHaveAttribute('data-phase','inspect');await shift.locator('[data-challenge=inspect][data-correct=yes]').click();}
   await expect(shift).toHaveAttribute('data-phase','open');
   if(level===3){
    await page.waitForTimeout(650);await page.screenshot({path:info.outputPath(family+'-stadium-built.png')});
    await shift.locator('[data-challenge=strike]').click();
    for(let i=stadium-1;i>=0;i--){await shift.locator('[data-challenge=return][data-correct=yes]').click();await expect(shift).toHaveAttribute('data-placed',String(i));}
    if(family==='ped'){await shift.getByRole('button',{name:'Secure returned pack',exact:true}).click();await shift.getByRole('button',{name:'Collect PED pack',exact:true}).click();}
    await expect(shift).toHaveAttribute('data-phase','complete',{timeout:60000});
   }
   await shift.getByRole('button',{name:'Back to shifts'}).click();await expect(card).toContainText('COMPLETE');
  }
 });
}
