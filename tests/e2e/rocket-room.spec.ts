import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
test('Rocket Great Hall and second arena use editable period kit and save the real 3D room',async({page},info)=>{
 test.setTimeout(180000);await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await page.evaluate(()=>{const a=(window as any).__loadout.audio;a.setSettings({voiceEnabled:false,subtitles:false,banterFrequency:'off'});a.stopVoice();});await openWorkshopJob(page,'open-truss-master');
 for(const room of ['rocket-great-hall-inspired','rocket-classics-inspired']){
  await page.getByTestId('truss-room-'+room).click();
  await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length)).toBe(room==='rocket-great-hall-inspired'?38:30);
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.kitModelFor({id:'dj-turntable-1210'}))),{timeout:30000}).toBe(true);
  const shell=room==='rocket-great-hall-inspired'?'rocket-great-hall-architecture':'rocket-classics-architecture';
  expect(await page.evaluate(name=>Boolean((window as any).__loadout.truss.scene.roomShell.getObjectByName(name)),shell)).toBe(true);
  await page.screenshot({path:info.outputPath(room+'-phone-build.png')});
  await page.getByTestId('truss-studio-toggle').click();await expect(page.getByTestId('truss-studio-validation')).toHaveAttribute('data-valid','true');
  await page.getByTestId('truss-studio-save').click();await page.getByTestId('truss-room-show').click();
  await expect.poll(()=>page.evaluate(()=>Boolean((window as any).__loadout.truss.scene.roomGlow?.getObjectByName('room-crowd-bodies')))).toBe(true);
  await page.screenshot({path:info.outputPath(room+'-phone-show.png')});
  await page.getByTestId('truss-hub-btn').click();
 }
 await page.getByTestId('truss-open-studio').click();
 if(await page.getByTestId('truss-studio-toggle').getAttribute('aria-expanded')==='false')await page.getByTestId('truss-studio-toggle').click();
 await page.getByTestId('truss-studio-library').click();await page.getByTestId('truss-studio-library-list').getByRole('button').filter({hasText:'The Wonky Floorboard · great hall'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.truss.engine.pieces.length)).toBe(38);
 await expect(page.getByTestId('truss-studio-toggle')).toContainText('The Wonky Floorboard · great hall');expect(errors).toEqual([]);
});
