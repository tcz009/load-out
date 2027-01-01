import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
test('Restart asks first: Cancel keeps the festival build, OK clears it',async({page})=>{
 test.setTimeout(120000);await boot(page);
 await page.evaluate(()=>localStorage.setItem('loadout.field-to-festival.v1',JSON.stringify({step:7,hardwareChecked:false,mode:'guided',manualSteps:1,crewSteps:6,untrackedSteps:0})));
 await openWorkshopJob(page,'open-field-to-festival');const job=page.getByTestId('field-to-festival'),restart=job.locator('[data-f2f=restart]');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.field-to-festival.v1')!).step);
 await expect(job).toHaveAttribute('data-step','7');await expect(job).toHaveAttribute('data-required-kit-ready','true',{timeout:60000});
 let asked='';page.once('dialog',d=>{asked=d.message();void d.dismiss();});await restart.click();
 expect(asked).toContain('Restart this festival?');await expect(job).toHaveAttribute('data-step','7');expect(await saved()).toBe(7);
 page.once('dialog',d=>void d.accept());await restart.click();await expect(job).toHaveAttribute('data-step','0');expect(await saved()).toBe(0);
 asked='';page.once('dialog',d=>{asked=d.message();void d.dismiss();});await restart.click();await page.waitForTimeout(300);expect(asked,'an untouched field has nothing to lose').toBe('');
});
test('Home tells a new player Main Stage is locked and leads to a shift they can start',async({page})=>{
 await boot(page);const card=page.locator('#screen-home [data-action="open-main-stage-build"]');
 await expect(card).toContainText('Unlocks after 15 more Barrier Crew shifts');await expect(card).not.toContainText('Start');
 await card.click();const hub=page.locator('.bc-hub'),notice=hub.locator('[data-ws-load-status=locked]');
 await expect(notice).toContainText('Complete 15 earlier shifts to unlock Main Stage');await expect(notice).toBeInViewport();
 const next=page.locator(':focus');await expect(next).toHaveAttribute('data-job','mojo');await expect(next).toBeEnabled();await expect(next).toBeInViewport();
 await next.click();await expect(hub.locator('.bc-shift')).toHaveAttribute('data-stock-count','4',{timeout:30_000});
});
test('Slow connection: the shift list opens without waiting for any 3D model, and a picked shift says it is loading',async({page})=>{
 let release=()=>{};const held=new Promise<void>(done=>{release=done;});
 await boot(page);await page.route('**/*.glb*',async route=>{await held;await route.continue().catch(()=>{});});
 await page.locator('#screen-home [data-action="open-main-stage-build"]').click();const hub=page.locator('.bc-hub');
 await expect(hub.locator('[data-ws-load-status=locked]')).toBeInViewport();
 await page.locator(':focus').click();await expect(hub.locator('[role=status]').filter({hasText:'Loading Front of Stage'})).toBeInViewport();
 release();await expect(hub.locator('.bc-shift')).toHaveAttribute('data-stock-count','4',{timeout:30_000});await expect(hub.locator('[role=status]').filter({hasText:'Loading Front of Stage'})).toHaveCount(0);
});
test('Home offers Start once Main Stage has been earned',async({page})=>{
 await seedBarrierPrerequisites(page,'working-site');await boot(page);const card=page.locator('#screen-home [data-action="open-main-stage-build"]');
 await expect(card).toHaveAttribute('data-main-stage','ready');await expect(card).toContainText('Start');
});
/** Worst share of any visible button hidden behind the caption, and how many
 * times a caption was actually seen, over the first seconds of a job. */
async function captionCover(page:Page,ms:number){
 return page.evaluate(async ms=>{let worst=0,seen=0,name='';const end=performance.now()+ms;
  while(performance.now()<end){await new Promise(r=>setTimeout(r,100));const c=document.querySelector<HTMLElement>('#gaffer-subtitle')!;if(c.dataset.visible!=='true')continue;const a=c.getBoundingClientRect();if(a.top<0||a.bottom>innerHeight)worst=1;seen++;
   for(const b of document.querySelectorAll<HTMLElement>('button,select,input')){if(b.closest('[inert]'))continue;const r=b.getBoundingClientRect();if(r.width<2||r.height<2)continue;const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);if(!hit||!b.contains(hit))continue;
    const w=Math.min(a.right,r.right)-Math.max(a.left,r.left),h=Math.min(a.bottom,r.bottom)-Math.max(a.top,r.top),share=w>0&&h>0?w*h/(r.width*r.height):0;if(share>worst){worst=share;name=(b.textContent||'').trim().slice(0,40);}}}
  return {worst,seen,name};},ms);
}
for(const action of ['open-power-crew','open-cable-crew','open-flooring-crew','open-seating-crew'])test(action+': Jim\'s opening caption leaves every button in view',async({page})=>{
 await boot(page);await openWorkshopJob(page,action);
 // Cable Crew's first version is behind the new job's card.
 if(action==='open-cable-crew')await page.locator('.cable-run [data-sl=old]').click({timeout:60000});
 if(action==='open-flooring-crew')await page.locator('.mat-run [data-sl=old]').click({timeout:60000});
 // Flooring and Seating open on a shift menu; Jim briefs once one is picked.
 if(/flooring|seating/.test(action))await page.locator('button[data-job]:enabled').first().click();
 await expect(page.locator('#gaffer-subtitle')).toHaveAttribute('data-visible','true',{timeout:20000});await page.waitForTimeout(60);const result=await captionCover(page,3000);
 expect(result.seen,'a caption was shown').toBeGreaterThan(3);expect(result.worst,'covered: '+result.name).toBeLessThan(.02);
});
