import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {startTicket} from './ticket-player';
import {TICKET_IDS,type TicketId} from '../../src/plant/training';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
/** What each machine says about itself, and the key that moves it first. */
const MOVES:Record<TicketId,{says:string;key:string}>={height:{says:'tower',key:'w'},forklift:{says:'fork',key:'w'},telehandler:{says:'tele',key:'w'},scissor:{says:'lift',key:'w'},cherry:{says:'boom',key:'w'},crane:{says:'legs',key:' '}};
test('all six machines are really there and answer the first touch',async({page},info)=>{
 test.setTimeout(300_000);await page.setViewportSize({width:390,height:844});await boot(page);
 await page.evaluate(()=>localStorage.setItem('loadout.plant-tickets.v1',JSON.stringify({height:{practice:{bestMistakes:0,plays:1},assessment:{bestMistakes:0,plays:1}}})));
 await openWorkshopJob(page,'open-plant-yard');const root=page.locator('.plant-yard'),run=page.locator('.ticket-run');
 for(const id of TICKET_IDS){
  await startTicket(page,id,'practice');await run.locator('[data-tr=start]').click();await expect(run).toHaveAttribute('data-phase','run');
  const {says,key}=MOVES[id],name='data-'+says,before=await run.getAttribute(name);expect(before,id).toBeTruthy();
  await page.keyboard.down(key);await expect.poll(()=>run.getAttribute(name),{message:id}).not.toBe(before);await page.keyboard.up(key);
  await page.screenshot({path:info.outputPath('plant-'+id+'.png')});expect(Number(await run.getAttribute('data-calls')),id).toBeLessThan(260);
  // Nothing of the old board is left.
  await expect(root.locator('[data-plant-action]')).toHaveCount(0);await page.keyboard.press('Escape');await expect(root).toHaveAttribute('data-mode','hub');
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
