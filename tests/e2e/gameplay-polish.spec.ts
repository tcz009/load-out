import {expect,test} from '@playwright/test';
import {boot,openWorkshopJob,openLocker,openSetup} from './helpers';
import {finishStrike,ledgerState,operation,operateAndStrike} from './creative-show-helpers';
import {CORE_DEPARTMENTS} from '../../src/venues/creative-career';
test.use({serviceWorkers:'block'});
test('crew assist builds department in order, keeps telehandler and final GO manual',async({page},info)=>{
 // CI traces reached 38/45 in both attempts: two software-rendered scene
 // loads take ~26s each and every real pointer click can take 4–6s. Budget
 // the full 45-task/save-resume flow separately from bounded actions.
 test.setTimeout(420000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-field-to-festival');
 const root=page.getByTestId('field-to-festival'),next=root.getByTestId('f2f-next'),assist=root.getByTestId('f2f-assist'),place=root.getByTestId('f2f-place-control');
 const click=async(button:typeof next)=>button.click({timeout:20000});
 const step=async(expected:number)=>expect(root).toHaveAttribute('data-step',String(expected),{timeout:30000});
 const build=async(expected:number)=>{await click(assist);await step(expected);};
 await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await click(next);await click(place);await step(1);
 await build(4);await expect(root).toHaveAttribute('data-assist','false');
 await build(7);await expect(assist).toBeHidden();
 // boot() already navigates; don't reload the same page twice on resume.
 await click(page.locator('.f2f-head [data-f2f=exit]'));await boot(page);await openWorkshopJob(page,'open-field-to-festival');await expect(root).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});await step(7);await click(next);
 await expect(root).toHaveAttribute('data-holding','unload');await expect(root.getByTestId('f2f-drive')).toBeVisible();await expect(place).toBeDisabled();
 // The delivery is now a full proportional drive, not three obsolete tap steps.
 expect(Number(await root.getAttribute('data-delivery-distance'))).toBeGreaterThan(25);
 await page.keyboard.down('ArrowUp');try{await expect(place).toBeEnabled({timeout:120000});}finally{await page.keyboard.up('ArrowUp');}
 expect(Number(await root.getAttribute('data-delivery-distance'))).toBeLessThanOrEqual(1.71);await expect(root).toHaveAttribute('data-field-motion','stopped');await click(place);await step(8);await expect(root.getByTestId('f2f-drive')).toBeHidden();
 for(const expected of [13,17,21,25,28,31,35,38,40,44])await build(expected);
 await expect(assist).toBeHidden();await expect(root).toHaveAttribute('data-finished','false');await click(next);await click(place);await step(45);await expect(root).toHaveAttribute('data-finished','true');await expect.poll(async()=>Number(await root.getAttribute('data-show-time')||0)).toBeGreaterThan(.5);await page.screenshot({path:info.outputPath('crew-assist-finale.png')});
});
test('starter park career earns one settlement after strike, ledger persists and mobile controls remain visible',async({page},info)=>{
 test.setTimeout(180000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:320,height:568});await page.addInitScript(({core})=>{localStorage.setItem('loadout.event-builder.training.v1',JSON.stringify(core));localStorage.setItem('loadout.save.v1',JSON.stringify({version:1,stars:{L001:3}}));},{core:CORE_DEPARTMENTS});
 await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),action=(a:string)=>root.locator('[data-ce-action="'+a+'"]'),field=(n:string)=>root.locator('[data-ce="'+n+'"]');
 await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-career-unlocked','true');await expect(root.locator('.ce-management')).not.toHaveAttribute('open','');await page.screenshot({path:info.outputPath('simplified-mobile-start.png')});
 await openSetup(page);await action('career').click();await expect(root.locator('.ce-setup')).not.toHaveAttribute('open');await expect.poll(()=>root.locator('.ce-build').evaluate(e=>e.clientHeight)).toBeGreaterThanOrEqual(80);await openSetup(page);await action('instant').click();
 const place=async(id:string,x:number,z:number)=>{await root.locator('[data-ce-action=pick][data-id='+id+']').click();await field('x').fill(String(x));await field('x').press('Tab');await field('z').fill(String(z));await field('z').press('Tab');await action('confirm-target').click();await expect(root).toHaveAttribute('data-busy','false',{timeout:90000});};
 await place('set-lounge',0,-12);await action('focus').click();await root.locator('.ce-view canvas').click();await expect(root.locator('.ce-selected')).toBeVisible();await expect(field('selected')).toContainText('Live lounge');await action('cancel-view').click();await place('set-power',15,0);await place('set-pit',0,-2);
 const before=await ledgerState(page);
 const go=await action('go').boundingBox();expect(go!.y+go!.height).toBeLessThanOrEqual(568);await action('go').click();
 await expect(root).toHaveAttribute('data-running','true');await expect(root).toHaveAttribute('data-show-phase','live');await expect(field('live-note')).toContainText('Run the show, then pack the kit away');await expect(action('stop')).toBeDisabled();
 expect(await ledgerState(page)).toEqual(before);
 for(const id of ['open','hold','changeover','close'])await operation(root,id).click();
 await expect(root).toHaveAttribute('data-show-phase','strike');await expect(action('stop')).toBeDisabled();expect(await ledgerState(page)).toEqual(before);
 await finishStrike(root);await expect(root).toHaveAttribute('data-installed','0');await expect(field('live-note')).toContainText('Your pay is in');
 const paid=await ledgerState(page);expect(paid.results).toHaveLength(1);expect(paid.results[0]).toMatchObject({plays:1,career:true,family:'park'});
 expect(paid.rewarded).toEqual([]);expect(paid.settlements).toHaveLength(1);
 const receipt=paid.settlements[0].receipt;expect(paid.settlements[0]).toMatchObject({projectId:paid.results[0].projectId,family:'park'});
 expect(receipt).toMatchObject({career:true,metBrief:true,score:100,pieces:80,cost:paid.results[0].cost});expect(receipt.net).toBe(receipt.gross-receipt.cost);expect(receipt.net).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('earned-event-credit.png')});
 await boot(page);await openWorkshopJob(page,'open-own-event');await expect(root).toHaveAttribute('data-ready','true',{timeout:90000});await expect(root).toHaveAttribute('data-show-phase','complete');expect(await ledgerState(page)).toEqual(paid);
 await action('stop').click();await action('go').click();await expect(root).toHaveAttribute('data-running','true');expect(await ledgerState(page)).toEqual(paid);
 await operateAndStrike(root);await expect(root).toHaveAttribute('data-installed','0');expect(await ledgerState(page)).toEqual(paid);
 await action('exit').click();await openLocker(page);await expect(page.locator('.event-ledger')).toContainText(receipt.net.toLocaleString('en-GB')+' bonus cr');await expect(page.locator('.event-ledger')).toContainText('1 show(s)');
});
