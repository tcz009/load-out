import {readFileSync} from 'node:fs';
import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block'});
test('guided festival uses seven signature tasks and real crew batches, resumes exactly, and leaves the manual mode available',async({page},info)=>{
 // Loaded Mac software rendering plus a cold prefix reload can exceed five minutes.
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-field-to-festival');
 const job=page.getByTestId('field-to-festival'),next=job.getByTestId('f2f-next'),place=job.getByTestId('f2f-place-control'),assist=job.getByTestId('f2f-assist');
 const action=(id:string)=>job.locator('[data-f2f="'+id+'"]');const step=(n:number)=>expect(job).toHaveAttribute('data-step',String(n),{timeout:90000});
 const press=async(b:typeof next)=>{await expect(b).toBeVisible({timeout:90000});await expect(b).toBeEnabled({timeout:90000});await b.click();};
 const pick=async()=>{await press(next);await press(place);};
 await step(0);await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await expect(job).toHaveAttribute('data-mode','manual');await press(action('guided'));await expect(job).toHaveAttribute('data-mode','guided');
 await expect(next).toHaveText('Pick up site plan');await expect(assist).toBeHidden();await pick();await step(1);
 await press(assist);await step(7);await expect(assist).toBeHidden();await expect(next).toHaveText('Collect telehandler delivery');
 await press(next);await expect(place).toBeDisabled();
 await page.keyboard.down('ArrowUp');try{await expect(place).toBeEnabled({timeout:120000});}finally{await page.keyboard.up('ArrowUp');}
 await press(place);await step(8);await expect(job).toHaveAttribute('data-hardware-checked','false');
 await expect(assist).toBeHidden();await expect(next).toBeHidden();await press(job.getByTestId('f2f-hardware'));await expect(job).toHaveAttribute('data-hardware-checked','true');
 await press(action('manual'));await step(8);await expect(next).toBeVisible();await press(action('guided'));await expect(next).toBeHidden();await press(assist);
 await step(25);await expect(job).toHaveAttribute('data-crew-steps','23');
 await page.screenshot({path:info.outputPath('guided-AV-complete.png')});
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-field-to-festival');await step(25);
 // Workshop may explicitly select manual, so choose Guided again; prior exact
 // checkpoint, hardware and credited work must survive either entry.
 if(await job.getAttribute('data-mode')!=='guided')await press(action('guided'));
 await expect(job).toHaveAttribute('data-hardware-checked','true');await expect(job).toHaveAttribute('data-manual-steps','2');
 await press(assist);await step(34);await expect(next).toHaveText('Set up medical point');await pick();await step(35);await expect(job.getByTestId('f2f-medical')).toContainText('placed');await press(job.getByTestId('f2f-medical'));await page.screenshot({path:info.outputPath('guided-medical-point.png')});await press(assist);await step(38);await expect(next).toHaveText('Place generator & main feed');/* this lot's words, not the food vans' still standing */await expect(job.getByTestId('f2f-gaffer')).toContainText(/feed|generator/);await pick();await step(39);await expect(next).toHaveText('Lay cable ramps & lounge feed');await pick();await step(40);await expect(job.getByTestId('f2f-power')).toContainText('six cable ramps');await press(job.getByTestId('f2f-power'));await page.screenshot({path:info.outputPath('guided-power-ramps.png')});await press(job.getByTestId('f2f-cable-inspect'));await page.screenshot({path:info.outputPath('guided-cable-crossing.png')});await expect(assist).toBeHidden();await expect(next).toHaveText('Pick up first stage barrier run');
 await pick();await step(41);await press(assist);await step(44);await expect(next).toHaveText('Power up & open the show');await pick();await step(45);
 await expect(job).toHaveAttribute('data-finished','true');await expect(job).toHaveAttribute('data-manual-steps','7');await expect(job).toHaveAttribute('data-crew-steps','38');
 await expect(job.getByTestId('f2f-result')).toContainText('You placed 7 · Crew placed 38');await expect.poll(async()=>Number(await job.getAttribute('data-show-time')||0),{timeout:30000}).toBeGreaterThan(1);await page.screenshot({path:info.outputPath('guided-show-complete.png')});await job.getByTestId('field-to-festival-canvas').screenshot({path:info.outputPath('actual-final-headline-stage.png')});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.field-to-festival.results.v1')||'null'));
 expect((await saved()).completions).toBe(1);
 // Actual user-triggered PNG export from the freshly completed scene. Capture
 // from a different selected camera, then verify that camera and save survive.
 await press(action('lounge'));const before=await page.evaluate(()=>{const j=(window as any).__loadout.festivalJob;return {camera:j.camera.position.toArray(),size:[j.renderer.domElement.width,j.renderer.domElement.height],save:localStorage.getItem('loadout.field-to-festival.v1'),results:localStorage.getItem('loadout.field-to-festival.results.v1')};});
 const downloaded=page.waitForEvent('download');await press(job.getByTestId('f2f-show-card'));const file=await downloaded;expect(file.suggestedFilename()).toBe('LOAD-OUT-The-Night-Itself.png');const path=info.outputPath('actual-show-card.png');await file.saveAs(path);const png=readFileSync(path);expect(png.readUInt32BE(16)).toBe(1200);expect(png.readUInt32BE(20)).toBe(1500);expect(png.length).toBeGreaterThan(50000);
 await expect(job.getByTestId('f2f-show-card-status')).toContainText('download started');
 const after=await page.evaluate(()=>{const j=(window as any).__loadout.festivalJob;return {camera:j.camera.position.toArray(),size:[j.renderer.domElement.width,j.renderer.domElement.height],save:localStorage.getItem('loadout.field-to-festival.v1'),results:localStorage.getItem('loadout.field-to-festival.results.v1')};});// OrbitControls can round the same camera position by ~1e-15 on WebKit.
 expect(after.size).toEqual(before.size);expect(after.save).toEqual(before.save);expect(after.results).toEqual(before.results);after.camera.forEach((v:number,i:number)=>expect(v).toBeCloseTo(before.camera[i],9));
 await press(action('continue'));const tour=page.getByTestId('tour-day');await expect(tour).toBeVisible({timeout:90000});await expect(tour.locator('[data-tour=heading]')).toHaveText('The Full Shift');await tour.locator('[data-tour-action=exit]').click();await openWorkshopJob(page,'open-field-to-festival');await step(45);await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});expect((await saved()).completions).toBe(1);
 page.once('dialog',d=>d.accept());await press(action('restart'));await step(0);expect((await saved()).completions).toBe(1);
 await press(action('manual'));await expect(next).toHaveText(/Pick up kit/);await pick();await step(1);await expect(job).toHaveAttribute('data-manual-steps','1');
 expect(errors).toEqual([]);
});
