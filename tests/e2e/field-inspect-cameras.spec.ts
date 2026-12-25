import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Field medical, main supply and cable-crossing inspections frame actual game kit',async({page},info)=>{
 test.setTimeout(180000);await boot(page);
 await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:40,hardwareChecked:true,mode:'guided',manualSteps:5,crewSteps:35})));
 await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival');await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 const frame=()=>page.evaluate(()=>(window as any).__loadout.festivalJob.renderer.info.render.frame);
 for(const [name,id] of [['medical','f2f-medical'],['power','f2f-power'],['cables','f2f-cable-inspect']]){
  const prior=await frame();await job.getByTestId(id).click();await expect.poll(frame,{timeout:30000}).toBeGreaterThan(prior);await page.waitForTimeout(400);
  console.log(name,await page.evaluate(()=>(window as any).__loadout.festivalJob.camera.position.toArray()));
  await job.getByTestId('field-to-festival-canvas').screenshot({path:info.outputPath(`${name}-canvas.png`)});await page.screenshot({path:info.outputPath(`${name}-phone.png`)});
 }
});
