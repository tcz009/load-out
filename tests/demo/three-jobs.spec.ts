import {expect,test as base,type Page} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {solveByHints} from '../e2e/helpers';

/** The public page: three jobs, each played to the end, no missing file and nothing fetched from anywhere else. */
const test=base.extend<{watched:Page}>({watched:async({page},use,info)=>{
 const faults:string[]=[],files=new Set<string>(),home=new URL(info.project.use.baseURL!);
 page.on('pageerror',e=>faults.push(e.message));
 page.on('response',r=>{const u=new URL(r.url());if(!/^http/.test(u.protocol))return;if(u.origin!==home.origin)faults.push('went to '+u.origin);else{files.add(u.pathname.replace(home.pathname,''));if(r.status()>=400)faults.push(r.status()+' '+u.pathname);}});
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('./');await expect(page.locator('html')).toHaveClass(/loadout-ready/,{timeout:60000});
 await use(page);
 writeFileSync(info.outputPath('files.txt'),[...files].sort().join('\n'));console.log('FILES '+info.title+' '+[...files].filter(f=>/^assets\/[^/]+\//.test(f)).map(f=>f.split('/').slice(1,-1).join('/')).filter((f,i,a)=>a.indexOf(f)===i).sort().join(' '));
 expect(faults).toEqual([]);
}});
const job=(page:Page,action:string)=>page.locator('#screen-home [data-action="'+action+'"]');

test('Demo menu: three jobs on the page and no way into any other',async({watched:page},info)=>{
 await expect(page).toHaveTitle(/free demo/i);await expect(page.locator('#screen-home .next-job')).toHaveCount(4);
 await expect(job(page,'open-demo-load').nth(0)).toBeEnabled();await expect(job(page,'open-demo-load').nth(1)).toBeDisabled();await expect(job(page,'open-barrier-shift')).toBeVisible();await expect(job(page,'open-toilet-compound')).toBeVisible();
 await expect(page.locator('.menu-nav .nav-item')).toHaveCount(2);
 // Even a button put on the page by hand opens nothing else.
 for(const action of ['open-next','nav-workshop','nav-career','open-main-stage-build','open-cable-crew','open-nye-riverside','open-kit-showroom','open-operations-index','open-level','pick-level','open-mode','resume-delivery']){
  await page.evaluate(a=>{const b=document.createElement('button');b.dataset.action=a;b.dataset.level='L050';b.dataset.mode='tetris';b.id='probe';document.getElementById('screen-home')!.append(b);b.click();b.remove();},action);}
 await page.waitForTimeout(1500);await expect(page.locator('#app')).toHaveAttribute('data-screen','home');await expect(page.locator('#app')).not.toHaveClass(/has-overlay/);await expect(page.locator('#modal-root .modal-title')).toHaveCount(0);
 await page.screenshot({path:info.outputPath('demo-home.png')});
 await page.locator('[data-action="menu-help"]').click();await expect(page.locator('[data-help-mode]')).toHaveCount(0);await page.locator('#modal-root button[data-action="close-modal"]').first().click();await expect(page.locator('#modal-root .modal-title')).toHaveCount(0);
 await page.locator('[data-action="nav-settings"]').click();await expect(page.locator('#screen-settings')).toBeVisible();await expect(page.getByText('Add to home screen')).toHaveCount(0);await page.locator('[data-action="nav-home"]').click();
 expect(await page.evaluate(async()=>'serviceWorker' in navigator?(await navigator.serviceWorker.getRegistrations()).length:0)).toBe(0);
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(400);await page.screenshot({path:info.outputPath('demo-home-sideways.png')});
});
test('Demo lorry game: first load, saved half way, then the second load and back to the demo',async({watched:page},info)=>{
 test.setTimeout(400000);await job(page,'open-demo-load').first().click();await page.locator('[data-action="confirm-start"]').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');await page.waitForTimeout(1000);
 await page.reload();await expect(page.locator('html')).toHaveClass(/loadout-ready/,{timeout:60000});await job(page,'resume-shift').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 const send=async(next:RegExp)=>{await solveByHints(page);await page.locator('#send-btn').click();await expect(page.getByRole('button',{name:next})).toBeVisible({timeout:90000});};
 await send(/Next load/);await page.getByRole('button',{name:/Next load/}).click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');await expect(page.locator('#hud-title')).toContainText('Let There Be Bass');await page.waitForTimeout(1000);
 await page.screenshot({path:info.outputPath('demo-luton.png')});await send(/Back to the demo/);await page.getByRole('button',{name:/Back to the demo/}).click();await expect(job(page,'open-demo-load').nth(1)).toBeEnabled();
});
test('Demo Pit Barriers: opens straight from the page and the crew finish the whole shift',async({watched:page},info)=>{
 test.setTimeout(16*60000);await job(page,'open-barrier-shift').click();const s=page.locator('.pit-team');await expect(s).toHaveAttribute('data-rendered','true',{timeout:90000});await expect(s.locator('[data-pt=exit]').first()).toContainText('Demo');await page.screenshot({path:info.outputPath('demo-pit.png')});
 for(let i=0;i<3;i++)await s.locator('[data-pt=crew-speed]:visible').click();await s.locator('[data-pt=crew-whole]:visible').click();await expect(s).toHaveAttribute('data-phase','complete',{timeout:14*60000});
 await s.getByRole('button',{name:'Back to the demo'}).last().click();await expect(s).toHaveCount(0);await expect(job(page,'open-barrier-shift')).toBeVisible();
});
for(const shift of [1,2,3])test('Demo Toilets: shift '+shift+' by the crew, then back to the demo',async({watched:page},info)=>{
 test.setTimeout(16*60000);if(shift>1){await page.evaluate(n=>localStorage.setItem('loadout-toilet-compound-v1',JSON.stringify({version:1,shift:n-1,stage:'choose',done:[],at:{},finished:[1,2].slice(0,n-1),hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0})),shift);}
 await job(page,'open-toilet-compound').click();const s=page.locator('.tc-job');await expect(s).toHaveAttribute('data-ready','true',{timeout:90000});await s.locator('.tc-shift').nth(shift-1).click();
 for(let i=0;i<3;i++)await s.locator('[data-rv=crew-speed]').click();await s.locator('[data-rv=crew-whole]').click();await expect(s.locator('[data-rv=crew-whole]')).toHaveAttribute('aria-pressed','true');await expect(s).toHaveAttribute('data-stage','complete',{timeout:14*60000});await page.waitForTimeout(8000);await page.screenshot({path:info.outputPath('demo-toilets-'+shift+'.png')});
 await s.locator('[data-rv=exit]').first().click();await expect(s).toHaveCount(0);await expect(job(page,'open-toilet-compound')).toBeVisible();
});
