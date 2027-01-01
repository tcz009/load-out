import {expect,test} from '@playwright/test';
import {stat} from 'node:fs/promises';
import {boot,openWorkshopJob,openSetup} from './helpers';
import {operateAndStrike,ledgerState} from './creative-show-helpers';
test.use({serviceWorkers:'block',acceptDownloads:true});
test('Director previews a configured route, exports real completed event film and restores strike save',async({page},info)=>{
 test.setTimeout(180000);
 await page.emulateMedia({reducedMotion:'reduce'});
 await boot(page);await page.evaluate(()=>{const a=(window as any).__loadout.audio;a.setSettings({voiceEnabled:false,subtitles:true,banterFrequency:'normal'});a.stopVoice();});await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),action=(name:string,id?:string)=>root.locator('[data-ce-action="'+name+'"]'+(id?'[data-id="'+id+'"]':'')),field=(name:string)=>root.locator('[data-ce="'+name+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();
 await openSetup(page);await action('instant').click();
 const place=async(id:string,x:number,z:number)=>{await action('pick',id).click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:60000});};
 await place('set-lounge',0,-12);await place('set-power',15,0);await place('set-pit',0,-2);
 await action('go').click();await operateAndStrike(root);await expect(root).toHaveAttribute('data-show-phase','complete');await expect(root).toHaveAttribute('data-installed','0');
 const before=await page.evaluate(()=>localStorage.getItem('loadout.own-event.v1')),ledger=await ledgerState(page);
 await field('film-event-name').fill('Tommy’s Community Festival');await field('film-venue-name').fill('Riverside Park, London');
 await field('film-route').selectOption('custom');await root.locator('.ce-custom-shots>summary').click();await field('film-shot-1').selectOption('fly-in');await field('film-shot-2').selectOption('detail');await field('film-shot-3').selectOption('night-reveal');await field('film-duration').selectOption('8');
 await page.emulateMedia({reducedMotion:'no-preference'});
 // Verify cancellation using the actual public buttons in one browser task. The
 // finite preview must not expire during a screenshot or renderer-stalled RPC.
 const cancelling=await root.evaluate(el=>{
  const preview=el.querySelector<HTMLButtonElement>('[data-ce-action="preview-film"]')!,cancel=el.querySelector<HTMLButtonElement>('[data-ce-action="cancel-film"]')!,overlay=el.querySelector<HTMLElement>('.ce-film-title')!;
  preview.click();
  const active={busy:el.getAttribute('data-busy'),cancelVisible:!cancel.hidden&&!cancel.disabled&&cancel.getClientRects().length>0,titleVisible:!overlay.hidden&&overlay.getClientRects().length>0,event:el.querySelector('[data-ce="film-title-overlay"]')?.textContent,venue:el.querySelector('[data-ce="film-venue-overlay"]')?.textContent,voicePlaying:(window as any).__loadout.audio.getVoiceState().playing};
  if(active.cancelVisible)cancel.click();return active;
 });
 expect(cancelling).toEqual({busy:'true',cancelVisible:true,titleVisible:true,event:'Tommy’s Community Festival',venue:'Riverside Park, London',voicePlaying:false});
 await expect(root).toHaveAttribute('data-busy','false');await expect(field('film-status')).toContainText('cancelled');await expect(root.locator('.ce-film-title')).toBeHidden();
 expect(await page.evaluate(()=>localStorage.getItem('loadout.own-event.v1'))).toBe(before);expect(await ledgerState(page)).toEqual(ledger);
 // Capture an independent, normally completed route preview, rather than
 // putting screenshot capture in the critical path of cancellation.
 await field('film-duration').selectOption('12');await action('preview-film').click();
 await expect(root.locator('.ce-film-title')).toBeVisible();await expect(field('film-title-overlay')).toHaveText('Tommy’s Community Festival');await expect(field('film-venue-overlay')).toHaveText('Riverside Park, London');
 expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().playing)).toBe(false);
 await expect.poll(()=>field('film-progress').evaluate((p:HTMLProgressElement)=>p.value)).toBeGreaterThan(0);await page.screenshot({path:info.outputPath('director-preview.png')});
 await expect(root).toHaveAttribute('data-busy','false',{timeout:30000});await expect(field('film-status')).toContainText('Route preview complete');await expect(root.locator('.ce-film-title')).toBeHidden();
 expect(await page.evaluate(()=>localStorage.getItem('loadout.own-event.v1'))).toBe(before);expect(await ledgerState(page)).toEqual(ledger);await field('film-duration').selectOption('8');
 const supported=await page.evaluate(()=>typeof HTMLCanvasElement.prototype.captureStream==='function'&&typeof MediaRecorder!=='undefined'&&['video/mp4;codecs=avc1.42001f','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].some(m=>MediaRecorder.isTypeSupported(m)));
 test.skip(!supported,'This browser lacks MediaRecorder canvas export.');
 // Model the slow software renderer encountered by CI: first real frame
 // compositing is deliberately expensive before recorder.start. The exported
 // video must still retain its full selected duration, not lose startup time.
 await page.evaluate(()=>{
  const original=CanvasRenderingContext2D.prototype.drawImage;
  (window as any).__directorSlowFrameExercised=false;
  CanvasRenderingContext2D.prototype.drawImage=function(this:CanvasRenderingContext2D,...args:unknown[]){
   if(this.canvas.width===1280&&this.canvas.height===720&&args[0] instanceof HTMLCanvasElement){
    CanvasRenderingContext2D.prototype.drawImage=original;
    const until=performance.now()+2600;while(performance.now()<until){}(window as any).__directorSlowFrameExercised=true;
   }
   return Reflect.apply(original,this,args);
  } as typeof original;
 });
 await action('make-film').click();expect(await page.evaluate(()=>(window as any).__directorSlowFrameExercised)).toBe(true);await expect(root.locator('.ce-film-title')).toBeVisible();await expect(field('film-progress')).toBeVisible();expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().playing)).toBe(false);
 await page.waitForTimeout(1800);await page.screenshot({path:info.outputPath('director-recording.png')});
 await expect(action('download-film')).toBeVisible({timeout:30000});await expect(field('film-status')).toContainText('saved on this device');await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().lastEvent)).toBe('gaffer.v3.director.saved');
 await expect(root).toHaveAttribute('data-show-phase','complete');await expect(root).toHaveAttribute('data-installed','0');await action('watch-film').click();await expect(field('film-player')).toBeVisible();expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().playing)).toBe(false);await expect.poll(()=>field('film-player').evaluate((v:HTMLVideoElement)=>v.readyState>=1&&Number.isFinite(v.duration)),{timeout:10000}).toBe(true);const metadata=await field('film-player').evaluate((v:HTMLVideoElement)=>({duration:v.duration,width:v.videoWidth,height:v.videoHeight}));expect(metadata.duration).toBeGreaterThan(7);expect(metadata.duration).toBeLessThan(10);expect(metadata.width).toBe(1280);expect(metadata.height).toBe(720);console.log('Actual recorded metadata',JSON.stringify(metadata));await action('watch-film').click();expect(await page.evaluate(()=>localStorage.getItem('loadout.own-event.v1'))).toBe(before);expect(await ledgerState(page)).toEqual(ledger);
 const dlPromise=page.waitForEvent('download');await action('download-film').click();await expect(root.locator('[data-ce=crew-brief]')).toHaveAttribute('data-hook','gaffer.v3.director.download');await expect(root.locator('[data-ce=crew-brief]')).toContainText('CREW BRIEF');expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().playing)).toBe(false);const dl=await dlPromise;expect(dl.suggestedFilename()).toMatch(/^load-out-tommy-s-community-festival-aftermovie\.(mp4|webm)$/);
 const output=info.outputPath(dl.suggestedFilename());await dl.saveAs(output);expect((await stat(output)).size).toBeGreaterThan(30000);
 await page.reload();await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});await expect(action('download-film')).toBeVisible();await expect(field('film-status')).toContainText('saved on this device');expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().lastEvent)).not.toBe('gaffer.v3.director.saved');expect(await ledgerState(page)).toEqual(ledger);
});
