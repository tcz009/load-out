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
/** The rest of the yard: one thumb on the stick and one on the levers, then the crew on the hardest one with the phone on its side. */
/** The cherry picker's thumb play needs a normal picture rate and has its own file, cherry-thumbs.spec.ts. */
const REST=['telehandler','cherry','height','crane'] as const;
for(const machine of REST)test(machine+': the assessment '+(machine==='cherry'?'by mouse and keys':'by thumb')+', and the crew can do the last stage',async({page,browserName},info)=>{
 test.setTimeout(900_000);await page.setViewportSize({width:390,height:844});const old={height:{practice:done,assessment:done},[machine]:{practice:done}};await open(page,old);
 await startTicket(page,machine,'assessment');/* WebKit cannot be handed several fingers by a test: there it is one on the stick, and the keys */await driveTicket(page,machine,'assessment',browserName==='chromium'&&machine!=='cherry'?'touch':'mixed');await page.screenshot({path:info.outputPath(machine+'-assessment.png')});await expect(run(page)).toHaveAttribute('data-passed','true');
 const now=await saved(page);expect(now[machine].assessment.plays).toBe(1);expect(now[machine].practice).toEqual(done);await run(page).locator('[data-tr=leave]').click();
 await page.setViewportSize({width:844,height:390});await startTicket(page,machine,'contract');await run(page).locator('[data-tr=start]').click();await run(page).locator('[data-pt=crew-whole]').click();
 await expect(run(page)).toHaveAttribute('data-phase','done',{timeout:240_000});await expect(run(page)).toHaveAttribute('data-passed','true');await expect(run(page)).toHaveAttribute('data-faults','');expect(await saved(page)).toEqual(now);
});
test('Escape and Back go to the courses and leave nothing running',async({page})=>{
 await open(page,{});await startTicket(page,'forklift','practice');await run(page).locator('[data-tr=start]').click();await page.keyboard.press('Escape');await expect(yard(page)).toHaveAttribute('data-mode','hub');await expect(run(page)).toHaveCount(0);
 await startTicket(page,'forklift','practice');await run(page).locator('[data-pt=exit]').click();await expect(yard(page)).toHaveAttribute('data-mode','hub');expect(await saved(page)).toEqual({});
});
test('the forklift stick means the same from start to finish, in every view, forwards and backwards',async({page})=>{
 test.setTimeout(300_000);await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>localStorage.setItem('loadout.crew-speed.v1','3'));await open(page,{forklift:{practice:done,assessment:done}});await startTicket(page,'forklift','contract');const r=run(page);
 // The crew pick the tall load up. It is the one nobody can see past, so it is driven backwards.
 await r.locator('[data-tr=start]').click();await r.locator('[data-pt=crew-next]').click();await expect(r).toHaveAttribute('data-part','out',{timeout:90_000});await expect(r).toHaveAttribute('data-assist','false',{timeout:30_000});
 const now=()=>r.evaluate(e=>{const d=(e as HTMLElement).dataset;return {z:Number(d.fork!.split(',')[1]),steer:Number(d.fork!.split(',')[5]),speed:Number(d.fork!.split(',')[4]),facing:Math.abs(Number(d.facing)),view:d.view};});
 // On Creep, or a slow browser is across the yard and into the cones before it has looked.
 await r.locator('[data-pt=creep]').click();
 /* as far back as it goes with room to spare */const BEHIND=-3.2,home=(await now()).z,quick={intervals:[50]};let from=home;
 for(const view of ['chase','cab','forks','top'])for(const go of ['s','w']){
  if(go==='s')from=(await now()).z;
  await expect(r).toHaveAttribute('data-view',view);await page.keyboard.down(go);await expect.poll(async()=>(await now()).speed*(go==='s'?-1:1),{message:view+' '+go+' moves',...quick}).toBeGreaterThan(.1);await expect(r).toHaveAttribute('data-phase','run');
  // Let go of the wheel and take it again, which is when it used to change over.
  for(const [key,side] of [['d',1],['a',-1]] as const){await page.keyboard.down(key);await expect.poll(async()=>(await now()).steer*side,{message:view+' '+go+' '+key,...quick}).toBeGreaterThan(.1);await page.keyboard.up(key);await page.waitForTimeout(250);}
  if(view==='chase')expect((await now()).facing).toBeLessThan(1);
  // Forwards is quicker than backwards and there is a fence in front, so it backs up far enough to come forward again however slow the browser is.
  if(go==='s'){const back=Math.max(BEHIND,home-1.35*(from-(await now()).z)-.3);await expect.poll(async()=>(await now()).z,{message:view+' room to come forward',timeout:60_000,...quick}).toBeLessThan(back);}await page.keyboard.up(go);if(go==='w')await r.locator('[data-pt=view]').click();
 }
});
