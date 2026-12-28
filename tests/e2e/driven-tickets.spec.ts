import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {driveTicket,startTicket} from './ticket-player';
/** The forklift and scissor lift tickets, driven through the real screen. */
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
const KEY='loadout.plant-tickets.v1',done={bestMistakes:0,plays:1};
const open=async(page:Page,saved:object)=>{await boot(page);await page.evaluate(([k,v])=>localStorage.setItem(k,v),[KEY,JSON.stringify(saved)]);await openWorkshopJob(page,'open-plant-yard');};
const saved=(page:Page)=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)??'{}'),KEY);
const yard=(page:Page)=>page.locator('.plant-yard'),run=(page:Page)=>page.locator('.ticket-run');
test('forklift: practice then assessment, upright, and an old save keeps what it had',async({page},info)=>{
 test.setTimeout(600_000);await page.setViewportSize({width:390,height:844});const old={height:{practice:{bestMistakes:0,plays:4},assessment:{bestMistakes:2,plays:3}},crane:{practice:done}};await open(page,old);
 await expect(yard(page).locator('[data-ticket=forklift][data-plant-stage=assessment]')).toBeDisabled();
 await startTicket(page,'forklift','practice');await driveTicket(page,'forklift','practice','mixed');await expect(yard(page)).toHaveAttribute('data-result','pass');
 await run(page).locator('[data-tr=next]').click();await expect(run(page)).toHaveAttribute('data-stage','assessment',{timeout:90_000});await expect(run(page)).toHaveAttribute('data-rendered','true');
 await driveTicket(page,'forklift','assessment','mixed');await page.screenshot({path:info.outputPath('forklift-assessment.png')});await expect(run(page)).toHaveAttribute('data-passed','true');
 const now=await saved(page);expect(now.height).toEqual(old.height);expect(now.crane).toEqual(old.crane);expect(now.forklift.assessment.plays).toBe(1);expect(now.forklift.assessment.bestMistakes).toBeLessThanOrEqual(2);
 await run(page).locator('[data-tr=leave]').click();await expect(yard(page)).toHaveAttribute('data-mode','hub');await expect(yard(page).locator('[data-ticket=forklift][data-plant-stage=contract]')).toBeEnabled();await expect(run(page)).toHaveCount(0);
});
test('scissor lift: assessment on its side, by keyboard',async({page},info)=>{
 test.setTimeout(420_000);await page.setViewportSize({width:844,height:390});await open(page,{height:{practice:done,assessment:done},scissor:{practice:done}});
 await startTicket(page,'scissor','assessment');await driveTicket(page,'scissor','assessment','keys');await page.screenshot({path:info.outputPath('scissor-assessment.png')});
 await expect(run(page)).toHaveAttribute('data-passed','true');expect((await saved(page)).scissor.assessment.plays).toBe(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('the crew can do the whole of it, but that never earns the ticket',async({page})=>{
 test.setTimeout(420_000);await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('loadout.crew-speed.v1','3'));const old={height:{practice:done,assessment:done},forklift:{practice:done},scissor:{practice:done}};await open(page,old);
 for(const machine of ['forklift','scissor'] as const){
  await startTicket(page,machine,'assessment');await run(page).locator('[data-tr=start]').click();await run(page).locator('[data-pt=crew-whole]').click();
  await expect(run(page)).toHaveAttribute('data-phase','done',{timeout:150_000});await expect(run(page)).toHaveAttribute('data-passed','true');await expect(run(page)).toHaveAttribute('data-faults','');
  await run(page).locator('[data-tr=leave]').click();expect(await saved(page)).toEqual(old);
 }
});
test('Escape and Back go to the courses and leave nothing running',async({page})=>{
 await open(page,{});await startTicket(page,'forklift','practice');await run(page).locator('[data-tr=start]').click();await page.keyboard.press('Escape');await expect(yard(page)).toHaveAttribute('data-mode','hub');await expect(run(page)).toHaveCount(0);
 await startTicket(page,'forklift','practice');await run(page).locator('[data-pt=exit]').click();await expect(yard(page)).toHaveAttribute('data-mode','hub');expect(await saved(page)).toEqual({});
});
