import {boot,openWorkshopJob} from './helpers';
import {expect,test,type Page} from '@playwright/test';
import {SAVE_KEY,stepsOf,type Progress} from '../../src/soundcheck/soundcheck-plan';
/** Soundcheck played by hand: listen, judge, walk out with the keys, put it right with a finger, set the level, and the end. */
const open=async(page:Page,at?:Partial<Progress>)=>{
 if(at)await page.addInitScript(([k,v])=>{if(!sessionStorage.getItem('put')){sessionStorage.setItem('put','1');localStorage.setItem(k,v);}},[SAVE_KEY,JSON.stringify({day:0,step:0,mended:false,mistakes:0,done:false,...at})] as const);
 await boot(page);await openWorkshopJob(page,'open-soundcheck');const root=page.locator('.wc-shift');await expect(root).toHaveAttribute('data-rendered','true',{timeout:60000});return root;
};
/** Follow the right place on the pad with the mouse until this stage is over. */
const byHand=async(page:Page,phase:'set'|'fix')=>{
 const root=page.locator('.wc-shift'),pad=root.locator('.wc-pad');await expect(root).toHaveAttribute('data-phase',phase,{timeout:30000});const hit=(await pad.boundingBox())!,y=hit.y+hit.height/2,step=await root.getAttribute('data-step');await page.mouse.move(hit.x+hit.width/2,y);await page.mouse.down();
 await expect(async()=>{const now=await root.evaluate(e=>({phase:e.dataset.phase,step:e.dataset.step,right:e.querySelector<HTMLElement>('.wc-pad')?.dataset.right}));if(now.phase!==phase||now.step!==step)return;if(now.right)await page.mouse.move(hit.x+20+Number(now.right)*(hit.width-40),y);throw Error('still at it');}).toPass({timeout:90000,intervals:[60]});await page.mouse.up();
};
/** The crew take one move: the walk, and whatever goes with it. */
const next=async(page:Page)=>{await page.locator('.wc-shift [data-pt=crew-next]').click();await expect(page.locator('.wc-shift')).toHaveAttribute('data-turn','you',{timeout:90000});};
test('Soundcheck: hear it, find it, fix it by hand, and carry on where you left it',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});let root=await open(page);const say=root.getByTestId('wc-message');
 expect(stepsOf(0)[0]).toMatchObject({ch:'drums',fault:'thin'});await expect(root.locator('[data-wc=fix]')).toBeDisabled();await root.locator('[data-ch=drums]').click();await expect(say).toContainText('thin and far away',{timeout:20000});await page.screenshot({path:info.outputPath('listen.png')});
 await root.locator('[data-wc=fine]').click();await expect(say).toContainText('Listen again');await expect(root.locator('[data-wc=fix]')).toBeEnabled({timeout:20000});await root.locator('[data-wc=fix]').click();await expect(root).toHaveAttribute('data-phase','out');
 /* on foot: the stick moves them, and the button comes up only when they are there */const was=await root.getAttribute('data-me');await page.keyboard.down('w');await expect.poll(()=>root.getAttribute('data-me')).not.toBe(was);await page.keyboard.up('w');
 await next(page);await expect(root).toHaveAttribute('data-phase','set',{timeout:30000});await page.reload();root=await open(page);await expect(root).toHaveAttribute('data-phase','set');await byHand(page,'set');await expect(root).toHaveAttribute('data-step','1');await expect(root).toHaveAttribute('data-phase','ask');
 await root.getByRole('button',{name:'Back to Home'}).click();await expect(root).toHaveCount(0);expect(errors).toEqual([]);
});
test('Soundcheck: the last one in the band, the plug by hand, and somebody comes to say so',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:844,height:390});const last=stepsOf(0).length-1,bad=stepsOf(0)[last].ch,root=await open(page,{step:last}),say=root.getByTestId('wc-message');
 await expect(root).toHaveAttribute('data-phase','hunt');await root.locator('[data-ch=bass]').click();await expect(root.locator('[data-wc=fix]')).toBeEnabled({timeout:20000});await root.locator('[data-wc=fix]').click();await expect(say).toContainText('is fine');
 await root.locator('[data-ch='+bad+']').click();await expect(root.locator('[data-wc=fix]')).toBeEnabled({timeout:20000});await root.locator('[data-wc=fix]').click();await expect(root).toHaveAttribute('data-phase','out');
 await root.locator('[data-pt=crew-next]').click();await expect(root).toHaveAttribute('data-phase','fix',{timeout:60000});await byHand(page,'fix');await expect(root).toHaveAttribute('data-turn','you');await page.screenshot({path:info.outputPath('mended.png')});
 await next(page);await byHand(page,'set');await expect(root).toHaveAttribute('data-phase','complete',{timeout:90000});await page.screenshot({path:info.outputPath('ready.png')});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await root.getByRole('button',{name:'Next day'}).click();await expect(root).toHaveAttribute('data-day','1');await expect(root).toHaveAttribute('data-phase','ask');expect(errors).toEqual([]);
});
