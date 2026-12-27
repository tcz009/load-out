import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('cold saved Festival checkpoint loads completed kit, continues real guided show, and replays',async({page},info)=>{
 test.setTimeout(540000);await page.emulateMedia({reducedMotion:'reduce'});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);
 // Saved state from the exact first 25 checkpoints of the complete guided
 // run (two manual signature tasks, 23 crew). No actions after that are seeded.
 await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:25,hardwareChecked:true,mode:'guided',manualSteps:2,crewSteps:23,untrackedSteps:0})));
 await openWorkshopJob(page,'open-field-to-festival');
 const job=page.getByTestId('field-to-festival'),next=job.getByTestId('f2f-next'),place=job.getByTestId('f2f-place-control'),assist=job.getByTestId('f2f-assist');
 const step=(n:number)=>expect(job).toHaveAttribute('data-step',String(n),{timeout:180000});
 const press=async(b:typeof next)=>{await expect(b).toBeVisible({timeout:120000});await expect(b).toBeEnabled({timeout:120000});await b.click();};
 const pick=async()=>{await press(next);await press(place);};
 await step(25);await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 await expect(job).toHaveAttribute('data-required-kit-ready','true');await expect(job).toHaveAttribute('data-manual-steps','2');await expect(job).toHaveAttribute('data-crew-steps','23');
 if(await job.getAttribute('data-mode')!=='guided')await press(job.locator('[data-f2f=guided]'));
 await press(assist);await step(34);await pick();await step(35);await press(assist);await step(38);await pick();await step(39);await pick();await step(40);await pick();await step(41);await press(assist);await step(44);await pick();await step(45);
 await expect(job).toHaveAttribute('data-visual-template-count','107');await expect(job).toHaveAttribute('data-manual-steps','7');await expect(job).toHaveAttribute('data-crew-steps','38');
 await expect(job.getByTestId('f2f-result')).toContainText('You placed 7 · Crew placed 38');
 await expect.poll(async()=>Number(await job.getAttribute('data-show-time')||0),{timeout:30000}).toBeGreaterThan(1);
 await job.getByTestId('field-to-festival-canvas').screenshot({path:info.outputPath('late-resume-stage.png')});
 page.once('dialog',d=>d.accept());await press(job.locator('[data-f2f=restart]'));await step(0);await press(job.locator('[data-f2f=manual]'));await pick();await step(1);
 expect(errors).toEqual([]);
});
