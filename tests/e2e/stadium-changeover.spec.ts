import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {BASE_STOCK,STADIUM_KEY,STADIUM_STAGES,STADIUM_STOCK,availableMoves,pitchAction,pitchInventory,type StadiumState} from '../../src/stadium/stadium-changeover-state';
test.use({serviceWorkers:'block'});
test('actual stadium client protects pitch throughout five events, saves and accounts all original stock',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
 await boot(page);await openWorkshopJob(page,'open-stadium-changeover');
 const root=page.getByTestId('stadium-changeover'),btn=(action:string,id?:string)=>root.locator('[data-stadium="'+action+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root.locator('canvas')).toBeVisible();const drawn=()=>expect.poll(()=>root.locator('canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL().length),{timeout:30000}).toBeGreaterThan(5000);await drawn();
 await btn('plan').click();await page.screenshot({path:info.outputPath('stadium-original-football.png')});
 const state=async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!) as StadiumState,STADIUM_KEY);
 await btn('pitch','lay-floor').click();await expect(root.locator('[data-stadium-value=message]')).toContainText('Wrong sequence');await btn('pitch','deliver-underlay').click();await btn('pitch-view').click();await drawn();await page.screenshot({path:info.outputPath('stadium-forklift-pitch-delivery.png')});await btn('plan').click();await btn('pitch','lay-underlay').click();
 await expect(root).toHaveAttribute('data-pitch-cover','terram');await drawn();await page.screenshot({path:info.outputPath('stadium-terram-underlay.png')});
 await btn('exit').click();await expect(root).toHaveCount(0);
 await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-pitch-cover','terram');
 await btn('plan').click();
 for(const [i,stage] of STADIUM_STAGES.entries()){
  await expect(root).toHaveAttribute('data-stage',stage.id);
  for(let guard=0;guard<40;guard++){
   const s=await state(),p=pitchAction(s),m=availableMoves(s)[0];
   if(p){await btn('pitch',p.id).click();if(s.pitchCursor===4||s.pitchCursor===14){await expect(root).toHaveAttribute('data-pitch-cover','white');await drawn();await page.screenshot({path:info.outputPath(s.pitchCursor===4?'stadium-white-flooring.png':'stadium-football-recover.png')});}}else if(m){await btn('stock',m.id).click();await btn('destination',m.to).click();}else break;
  }
  await expect.poll(async()=> (await state()).stock).toEqual(stage.target);await btn('confirm').click();await expect(root).toHaveAttribute('data-mode','show');await expect(root).toHaveAttribute('data-pitch-cover',i<3?'white':'uncovered');
  await drawn();await page.screenshot({path:info.outputPath('stadium-'+stage.id+'-show.png')});
  if(stage.id==='concert'){await btn('exit').click();await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-mode','show');await drawn();}
  await btn('next').click();
 }
 await expect(root).toHaveAttribute('data-mode','complete');const done=await state();expect(done.stock).toEqual(BASE_STOCK);expect(done.history).toHaveLength(5);expect(Object.keys(done.stock)).toHaveLength(STADIUM_STOCK.length);expect(done.history[0].score).toBe(92);expect(done.history.slice(1).every(h=>h.score===100)).toBe(true);
 expect(pitchInventory(done.pitchCursor)).toMatchObject({underlay:'truck',flooring:'truck',carrier:'yard'});
 await expect(root.locator('[data-stadium-value=controls]')).toContainText('15 / 15 original stock + 2 / 2 protection');await btn('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-mode','complete');expect(await state()).toEqual(done);
});
