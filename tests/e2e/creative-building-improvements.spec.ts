import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {operation,operateAndStrike} from './creative-show-helpers';

test.use({serviceWorkers:'block'});
test('park builder repeats a real fence, guides optional guest areas and records a non-paid badge',async({page},info)=>{
 test.setTimeout(240000);
 await page.emulateMedia({reducedMotion:'reduce'});await boot(page);await openWorkshopJob(page,'open-own-event');
 const root=page.getByTestId('creative-event'),a=(id:string)=>root.locator('[data-ce-action="'+id+'"]'),search=root.locator('[data-ce=search]'),guide=a('guide');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(a('instant')).toHaveAttribute('aria-pressed','true');
 expect(await root.locator('[data-ce=palette] button').first().getAttribute('data-id')).toBe('set-lounge');
 await a('nav-manage').click();await expect(root.locator('[data-ce=manage-help]')).toContainText('Quick build');
 await a('nav-build').click();
 const place=async()=>{await expect(a('confirm-target')).toBeEnabled({timeout:90000});await a('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 // Essential kit is still the ordinary suggested-and-confirmed build.
 for(let i=0;i<3;i++){await guide.click();await place();}
 await expect(root.locator('.ce-checklist [data-done=true]')).toHaveCount(3);
 await expect(root.locator('.ce-panel>.ce-milestones summary')).toContainText('0/3');
 await expect(root.locator('.ce-panel>.ce-milestones summary')).toBeInViewport();
 await root.locator('.ce-milestones summary').click();
 for(const [i,label] of ['Add food stall','Add welcome area','Add welfare hub'].entries()){
  if(await root.locator('.ce-milestones').getAttribute('open')===null)await root.locator('.ce-milestones summary').click();
  await expect(a('bonus-kit')).toHaveText(label);await a('bonus-kit').click();await place();
  await expect(root.locator('.ce-milestones summary')).toContainText(i===2?'finish to earn':String(i+1)+'/3');
 }
 await search.fill('heras_fence');await root.locator('[data-ce-action=pick][data-id=heras_fence]').click();
 await root.locator('[data-ce=quantity]').fill('2');await root.locator('[data-ce=quantity]').press('Tab');
 for(const [axis,value] of [['x',-18],['z',20]] as const){const el=root.locator('[data-ce='+axis+']');await el.fill(String(value));await el.press('Tab');}
 // Force an ordinary legal position if occupied by guest area.
 if(!await a('confirm-target').isEnabled())await guide.click();
 await place();await expect(root).toHaveAttribute('data-items','7');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-event.v1')||'{}'));
 const first=await read(),fence=first.items.at(-1);
 await expect(a('repeat-last')).toContainText('Heras');
 await a('repeat-last').click();await expect(root).toHaveAttribute('data-items','7');
 expect((await read()).items).toEqual(first.items);
 await place();await expect(root).toHaveAttribute('data-items','8');
 const placed=await read(),copy=placed.items.at(-1);
 expect(copy.key).not.toBe(fence.key);expect(copy.assetId).toBe(fence.assetId);expect(copy.quantity).toBe(fence.quantity);
 expect([copy.x,copy.z]).not.toEqual([fence.x,fence.z]);expect(placed.items.find((i:any)=>i.key===fence.key)).toEqual(fence);
 await page.screenshot({path:info.outputPath('festival-builder-copy.png')});
 await guide.click();await expect(root).toHaveAttribute('data-running','true');
 await expect(root.locator('[data-ce=earned-badge]')).toContainText('Finish the show');
 await operateAndStrike(root);
 await expect(root.locator('[data-ce=earned-badge]')).toContainText('Saved on this project');
 const ledger=await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.event-results.v1')||'{}'));
 expect(ledger.results.find((r:any)=>r.projectId===placed.projectId)).toMatchObject({festivalHost:true,career:false});
 expect(ledger.rewarded).toEqual([]);expect(ledger.settlements??[]).toEqual([]);
 await a('stop').click();await expect(root.locator('.ce-milestones summary')).toContainText('saved');
});
