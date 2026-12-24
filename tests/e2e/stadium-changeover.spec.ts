import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {BASE_STOCK,STADIUM_KEY,STADIUM_STAGES,STADIUM_STOCK,availableMoves,type StadiumState} from '../../src/stadium/stadium-changeover-state';
test.use({serviceWorkers:'block'});
test('actual stadium client converts five events, saves and accounts all original stock',async({page},info)=>{
 test.setTimeout(240000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});
 await boot(page);await openWorkshopJob(page,'open-stadium-changeover');
 const root=page.getByTestId('stadium-changeover'),btn=(action:string,id?:string)=>root.locator('[data-stadium="'+action+'"]'+(id?'[data-id="'+id+'"]':''));
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root.locator('canvas')).toBeVisible();const drawn=()=>expect.poll(()=>root.locator('canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL().length),{timeout:30000}).toBeGreaterThan(5000);await drawn();
 await btn('plan').click();await page.screenshot({path:info.outputPath('stadium-original-football.png')});await btn('overview').click();
 const state=async()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)!) as StadiumState,STADIUM_KEY);
 await btn('stock','F1').click();await btn('destination','store').click();await expect(root.locator('[data-stadium-value=message]')).toContainText('Incorrect destination');
 await btn('destination','truck').click();await expect.poll(async()=> (await state()).stock.F1).toBe('truck');
 await btn('exit').click();await expect(root).toHaveCount(0);
 await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect.poll(async()=> (await state()).stock.F1).toBe('truck');
 for(const stage of STADIUM_STAGES){
  await expect(root).toHaveAttribute('data-stage',stage.id);
  while(await root.getAttribute('data-remaining')!=='0'){const m=availableMoves(await state())[0];expect(m).toBeDefined();await btn('stock',m.id).click();await btn('destination',m.to).click();}
  await expect.poll(async()=> (await state()).stock).toEqual(stage.target);await btn('confirm').click();await expect(root).toHaveAttribute('data-mode','show');
  await drawn();await page.screenshot({path:info.outputPath('stadium-'+stage.id+'-show.png')});
  if(stage.id==='concert'){await btn('exit').click();await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-mode','show');await drawn();}
  await btn('next').click();
 }
 await expect(root).toHaveAttribute('data-mode','complete');const done=await state();expect(done.stock).toEqual(BASE_STOCK);expect(done.history).toHaveLength(5);expect(Object.keys(done.stock)).toHaveLength(STADIUM_STOCK.length);expect(done.history[0].score).toBe(92);expect(done.history.slice(1).every(h=>h.score===100)).toBe(true);
 await expect(root.locator('[data-stadium-value=controls]')).toContainText('15 / 15');await btn('exit').click();await page.reload();await boot(page);await openWorkshopJob(page,'open-stadium-changeover');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-mode','complete');expect(await state()).toEqual(done);
});
