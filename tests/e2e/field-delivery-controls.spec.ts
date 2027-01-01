import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
test('Field longer telehandler journey uses real thumb input, precision, stop and landing',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium','Native CDP touch movement');test.setTimeout(240000);
 await boot(page);await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:7,mode:'guided',manualSteps:1,crewSteps:6})));
 await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival'),next=job.getByTestId('f2f-next'),place=job.getByTestId('f2f-place-control');
 await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await next.click();await expect(place).toBeDisabled();
 expect(Number(await job.getAttribute('data-delivery-distance'))).toBeGreaterThan(25);
 const joystick=job.locator('[data-f2f-stick]');await joystick.scrollIntoViewIfNeeded();const box=(await joystick.boundingBox())!,x=box.x+box.width/2,y=box.y+box.height/2;
 const touch=await page.context().newCDPSession(page);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+9,y:y-18,id:1}]});await expect(job).toHaveAttribute('data-field-motion','forward');await page.waitForTimeout(350);
 await touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});await expect(job).toHaveAttribute('data-field-motion','stopped');const stopped=await job.getAttribute('data-tele-at');await page.waitForTimeout(500);expect(await job.getAttribute('data-tele-at')).toBe(stopped);
 await job.locator('[data-f2f=precision]').click();await expect(job.locator('[data-f2f=precision]')).toHaveAttribute('aria-pressed','true');await job.locator('[data-f2f=precision]').click();
 // Restart the saved delivery before the uninterrupted real forward journey.
 await job.locator('.f2f-head [data-f2f=exit]').click();await openWorkshopJob(page,'open-field-to-festival');await expect(job).toHaveAttribute('data-step','7');await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await next.click();
 await page.screenshot({path:info.outputPath('field-telehandler-controls.png')});
 await page.keyboard.down('ArrowUp');try{await expect(place).toBeEnabled({timeout:120000});}finally{await page.keyboard.up('ArrowUp');}
 expect(Number(await job.getAttribute('data-delivery-distance'))).toBeLessThanOrEqual(1.71);await expect(job).toHaveAttribute('data-field-motion','stopped');await page.screenshot({path:info.outputPath('field-telehandler-landing.png')});
 await place.click();await expect(job).toHaveAttribute('data-step','8');await expect(job.getByTestId('f2f-drive')).toBeHidden();
});
test('the drive pad and the stick fit inside the panel on every phone',async({page},info)=>{
 test.setTimeout(240000);await boot(page);await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:7,mode:'guided',manualSteps:1,crewSteps:6})));await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival');
 await expect(job).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await job.getByTestId('f2f-next').click();await expect(job.getByTestId('f2f-drive')).toBeVisible({timeout:60000});
 for(const [width,height] of [[390,844],[430,932],[375,667],[320,568],[844,390],[667,375]] as const){await page.setViewportSize({width,height});await page.waitForTimeout(300);
  /* Safari changes the rules a moment before the page has its new width: measure once it has settled. Anything that stays wrong still fails. */
  const look=()=>job.evaluate(root=>{const drive=root.querySelector<HTMLElement>('[data-testid=f2f-drive]')!;drive.scrollIntoView({block:'nearest'});const p=drive.getBoundingClientRect(),out:string[]=[],all=[...drive.querySelectorAll<HTMLElement>('button,[data-f2f-stick]')].map(e=>({n:e.textContent!.trim()||'stick',r:e.getBoundingClientRect()}));
   for(const {n,r} of all){if(r.left<p.left-.5||r.right>p.right+.5||r.top<p.top-.5||r.bottom>p.bottom+.5)out.push(n+' outside');if(r.width<43.5||r.height<43.5)out.push(n+' small '+r.width.toFixed(0)+'x'+r.height.toFixed(0));if(r.top<0||r.bottom>innerHeight)out.push(n+' off the screen');}
   for(let i=0;i<all.length;i++)for(let k=i+1;k<all.length;k++){const a=all[i].r,b=all[k].r;if(a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5)out.push(all[i].n+' over '+all[k].n);}return out;});
  let bad=await look();for(let i=0;i<6&&bad.length;i++){await page.waitForTimeout(500);bad=await look();}
  await info.attach('drive-pad-'+width+'.jpg',{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});expect(bad,width+'x'+height).toEqual([]);}
});
