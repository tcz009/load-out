import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('room aftermovie uses editable names, cancels, downloads and restores a local clip',async({page})=>{
 test.setTimeout(180000);
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await page.evaluate(()=>{const a=(window as any).__loadout.audio;a.setSettings({voiceEnabled:false,subtitles:true,banterFrequency:'normal'});a.stopVoice();});
 const supported=await page.evaluate(()=>typeof HTMLCanvasElement.prototype.captureStream==='function'&&typeof MediaRecorder!=='undefined'&&['video/mp4;codecs=avc1.42001f','video/mp4','video/webm'].some(m=>MediaRecorder.isTypeSupported(m)));
 test.skip(!supported,'Video export unsupported in this browser.');
 await openWorkshopJob(page,'open-truss-master');await page.getByTestId('truss-room-gala').click();
 const count=()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length);
 const point=(x:number,z:number)=>page.evaluate(({x,z})=>{const t=(window as any).__loadout.truss,s=t.scene;return s.projectToClient(s.target.clone().set(x,0,z),t.canvas.getBoundingClientRect()) as [number,number];},{x,z});
 for(const [id,x,z] of [['room-banquet-table',8,7],['light-led-uplight-bar',7,3]] as const){
  const before=await count();await page.getByTestId('truss-part-'+id).click();const [px,py]=await point(x,z);await page.mouse.click(px,py);await expect.poll(count).toBe(before+1);
 }
 await page.getByTestId('truss-studio-toggle').click();await page.getByTestId('truss-studio-save').click();
 await page.locator('.tm-room-film-form summary').click();
 await page.getByTestId('truss-room-film-event').fill('Crew awards');
 await page.getByTestId('truss-room-film-venue').fill('Hotel ballroom');
 await page.getByTestId('truss-room-film-director').selectOption('wide');
 await expect.poll(()=>page.evaluate(()=>!(window as any).__loadout.audio.getVoiceState().busy),{timeout:15000}).toBe(true);await page.getByTestId('truss-room-film-record').click();await page.getByTestId('truss-room-film-cancel').click();await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.audio.getVoiceState().lastEvent)).toBe('gaffer.v3.director.cancel');
 await page.locator('.tm-room-film-panel [data-action="studio-room-film-close"]').click();
 await page.getByTestId('truss-room-film-record').click();await expect(page.getByTestId('truss-room-film-download')).toBeVisible({timeout:30000});
 const download=page.waitForEvent('download');await page.getByTestId('truss-room-film-download').click();
 expect((await download).suggestedFilename()).toMatch(/^load-out-crew-awards-aftermovie\.(mp4|webm)$/);
 await page.getByTestId('truss-room-film-save').click();await expect(page.getByText('Saved locally on this device.')).toBeVisible();
 await page.locator('.tm-room-film-panel [data-action="studio-room-film-close"]').click();await page.getByTestId('truss-room-film-read').click();
 await expect(page.getByText('Saved local clip ready to download.')).toBeVisible();
 await expect.poll(count).toBe(2);
});
