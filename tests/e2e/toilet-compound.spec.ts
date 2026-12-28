import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const KEY='loadout-toilet-compound-v1';
test('Toilet Compound: pick a shift, drive with the real stick, save and resume, fence by hand, cloth last, every door, hand over',async({page},info)=>{
 test.setTimeout(260000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('toilet-compound-job'),button=(name:string)=>root.getByRole('button',{name,exact:true});
 const at=async(stage:string,more:object={})=>{await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({version:1,shift:1,stage,done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0,...more})]);await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});};
 const leave=async()=>{await root.locator('[data-rv="exit"]').first().click();await expect(root).toHaveCount(0);};
 // The shift cards carry the drawing; only the first is open to begin with.
 await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(root.locator('.tc-shift:not([disabled])')).toHaveCount(1);await expect(root.locator('.tc-plan')).toHaveCount(3);await root.locator('.tc-shift').first().click();await expect(root).toHaveAttribute('data-stage','place');
 // On the forks: the same pad as the other forklift jobs, big enough for a thumb, and it drives.
 await expect(root).toHaveAttribute('data-mode','drive');const stick=(await root.locator('.pt-stick').boundingBox())!;expect(Math.min(stick.width,stick.height)).toBeGreaterThanOrEqual(100);for(const b of await root.locator('button:visible').all()){const r=(await b.boundingBox())!;expect(r.height,await b.textContent()??'').toBeGreaterThanOrEqual(43.5);}
 const metres=async()=>parseFloat((await root.locator('.tc-read b').textContent())!),far=await metres();await page.keyboard.down('w');await expect.poll(metres,{timeout:20000}).toBeLessThan(far-1);await page.keyboard.up('w');await page.screenshot({path:info.outputPath('toilets-drive.png')});
 await root.locator('[data-rv=crew-next]').click();
 // Slow machines draw few pictures, but a second of work is still a second.
 const pace=await page.evaluate(async()=>{const el=document.querySelector<HTMLElement>('[data-testid=toilet-compound-job] [data-clock]')!,t0=performance.now(),c0=Number(el.dataset.clock);let n=0;while(performance.now()-t0<4000){await new Promise(requestAnimationFrame);n++;}const sec=(performance.now()-t0)/1000;return {pictures:+(n/sec).toFixed(1),pace:+((Number(el.dataset.clock)-c0)/sec).toFixed(2)};});console.log('toilet compound pace',JSON.stringify(pace));expect(pace.pace).toBeGreaterThan(.7);
 await expect(root).toHaveAttribute('data-done','1',{timeout:90000});await leave();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).done.length,KEY)).toBe(1);
 // Site crew: a block in the player's hands, then handed to the crew.
 await at('blocks');await expect(root).toHaveAttribute('data-hands','carry',{timeout:60000});await page.screenshot({path:info.outputPath('toilets-block.png')});await root.locator('[data-rv=crew-next]').click();await expect.poll(async()=>Number(await root.getAttribute('data-done')),{timeout:60000}).toBeGreaterThan(0);await leave();
 // The last cloth goes up after everything else, then the doors and the hand-over.
 await at('cloth',{hands:false,done:Array.from({length:10},(_,i)=>'cloth-'+(i+1))});await expect(root).toHaveAttribute('data-stage','doors',{timeout:60000});await expect(root).toHaveAttribute('data-stage','complete',{timeout:120000});await page.screenshot({path:info.outputPath('toilets-done.png')});
 await expect(root.locator('.rv-score')).toBeVisible();await expect(button('Shift 2: Back to back')).toBeEnabled();await leave();
});
test('Toilet Compound: next move is ready again straight away, whole job runs load after load, and the speed button only speeds the crew',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('toilet-compound-job'),bar=(k:string)=>root.locator('[data-rv=crew-'+k+']');
 await page.evaluate(k=>{localStorage.removeItem('loadout.crew-speed.v1');localStorage.setItem(k,JSON.stringify({version:1,shift:1,stage:'place',done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0}));},KEY);
 await openWorkshopJob(page,'open-toilet-compound');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 const pace=()=>page.evaluate(async()=>{const el=document.querySelector<HTMLElement>('[data-testid=toilet-compound-job] [data-clock]')!,t=performance.now(),c=Number(el.dataset.clock);await new Promise(r=>setTimeout(r,2500));return (Number(el.dataset.clock)-c)/((performance.now()-t)/1000);});
 for(const k of ['next','whole','speed']){const b=(await bar(k).boundingBox())!;expect(b.height,k).toBeGreaterThanOrEqual(44);expect(b.width,k).toBeGreaterThanOrEqual(60);}
 await bar('speed').click();await bar('speed').click();await expect(root).toHaveAttribute('data-speed','3');expect(await pace(),'normal speed in the player\u2019s own hands').toBeLessThan(1.3);
 await bar('next').click();await expect(bar('next')).toBeDisabled();expect(await pace(),'the crew at three times').toBeGreaterThan(1.9);
 await expect(root).toHaveAttribute('data-crew','false',{timeout:90000});await expect(bar('next')).toBeEnabled({timeout:600});await expect(root).toHaveAttribute('data-done','1');
 await bar('whole').click();await expect(bar('whole')).toHaveAttribute('aria-pressed','true');await expect.poll(async()=>Number(await root.getAttribute('data-done')),{timeout:120000}).toBeGreaterThanOrEqual(3);await page.screenshot({path:info.outputPath('toilets-whole-job.png')});
 await bar('whole').click();await expect(root).toHaveAttribute('data-crew','false');await expect(bar('whole')).toHaveAttribute('aria-pressed','false');await page.waitForTimeout(700);expect(await pace(),'back to normal once taken over').toBeLessThan(1.3);
});
