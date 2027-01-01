import {test,expect,type Page} from '@playwright/test';
import {boot,openLocker,openSetup} from './helpers';
import {begin,courseFor,step,type Stage} from '../../src/plant/training';
import {solveGoal} from '../plant-course-replay';
test.use({serviceWorkers:'block',reducedMotion:'reduce'});
async function finishHeight(page:Page,stage:Stage){
 const root=page.locator('.plant-yard'),c=courseFor('height',stage);let run=begin(c);
 await expect(root).toHaveAttribute('data-mode','course');
 await root.locator('[data-plant-action=check]').click({timeout:45000});run=step(c,run,'check');
 const key:Record<string,string>={left:'ArrowLeft',right:'ArrowRight',forward:'ArrowUp',back:'ArrowDown',raise:'r',lower:'f',extend:'e',retract:'q','turn-left':'z','turn-right':'x'};
 for(let i=0;i<c.goals.length;i++){for(const a of solveGoal(c,run)){if(key[a])await page.keyboard.press(key[a]);else await root.locator('[data-plant-action='+a+']').click();run=step(c,run,a);}await expect(root).toHaveAttribute('data-index',String(i+1));}
 await expect(root).toHaveAttribute('data-result','pass');
}
test('Career dispatch launches real graded shift and game tickets, saves rewards once, and updates ledger',async({page},info)=>{
 test.setTimeout(180000);await boot(page);await page.locator('[data-action=nav-career]').click();
 const board=page.locator('.career-dispatch');await expect(board).toBeVisible();await expect(board.locator('[data-career-earned]')).toHaveAttribute('data-career-earned','0');
 await board.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('career-next-shifts.png')});
 await board.locator('.paid-route').click();const contract=page.locator('.crew-contracts');await expect(contract).toHaveAttribute('data-contract','seats-change');
 for(const i of [0,1,3,4,5,6])await contract.locator('[data-contract-action=seat][data-id="'+i+'"]').click();
 await contract.locator('[data-contract-action=submit]').click();await expect(contract).toHaveAttribute('data-phase','complete');await expect(contract.locator('[data-shift-reward]')).toHaveAttribute('data-shift-reward','100');
 await page.screenshot({path:info.outputPath('first-clear-crew.png')});await contract.locator('[data-contract-action=menu]').last().click();await contract.locator('[data-contract-action=start][data-id=seats-change]').click();
 for(const i of [0,1,3,4,5,6])await contract.locator('[data-contract-action=seat][data-id="'+i+'"]').click();
 await contract.locator('[data-contract-action=submit]').click();await expect(contract.locator('[data-shift-reward]')).toHaveAttribute('data-shift-reward','0');
 await contract.locator('[data-contract-action=menu]').last().click();await contract.locator('[data-contract-action=exit]').click();
 await expect(board.locator('[data-career-earned]')).toHaveAttribute('data-career-earned','100');
 await expect(board.locator('.paid-route')).toContainText('VIP Switch');
 await board.locator('.ticket-route').click();await finishHeight(page,'practice');
 const plant=page.locator('.plant-yard');await expect(plant).toHaveAttribute('data-reward','0');
 await plant.locator('[data-plant-ui=next]').click();await finishHeight(page,'assessment');await expect(plant).toHaveAttribute('data-reward','150');
 await page.screenshot({path:info.outputPath('first-clear-game-ticket.png')});
 await plant.locator('[data-plant-ui=hub]').click();await plant.locator('[data-plant-ui=exit]').click();
 await expect(board.locator('[data-career-earned]')).toHaveAttribute('data-career-earned','250');
 await openLocker(page);await expect(page.locator('.career-shift-ledger [data-career-earned]')).toHaveAttribute('data-career-earned','250');
 await expect(page.locator('.career-shift-ledger')).toContainText('Working at height · Ticket');
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await page.locator('[data-action=nav-career]').click();await expect(board.locator('[data-career-earned]')).toHaveAttribute('data-career-earned','250');
 // Give this isolated browser the earlier core qualifications and stars, but
 // retain the two awards just earned through real UI. Verify the actual builder
 // opens its career gate and receives exactly those 250 additional hire credits.
 await page.addInitScript(()=>{const raw=JSON.parse(localStorage.getItem('loadout.save.v1')||'{}');localStorage.setItem('loadout.save.v1',JSON.stringify({...raw,version:1,stars:{L001:3}}));const trained=JSON.parse(localStorage.getItem('loadout.event-builder.training.v1')||'[]');localStorage.setItem('loadout.event-builder.training.v1',JSON.stringify([...new Set([...trained,'Forklift','Truss construction','Barriers','Power'])]));});
 await page.reload();await page.waitForFunction(()=>window.__loadoutReady===true);await page.locator('[data-action=nav-career]').click();await board.locator('.career-venue-card [data-action=open-own-event]').click();
 const event=page.locator('[data-testid=creative-event]');await expect(event).toHaveAttribute('data-ready','true',{timeout:60000});await openSetup(page);await event.locator('[data-ce-action=career]').click();
 await expect(event.locator('[data-ce=budget]')).toHaveText('18,700 cr');await page.screenshot({path:info.outputPath('career-hire-budget.png')});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});
