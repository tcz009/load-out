import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
const KEY='loadout-stadium-pyro-v1';
test('Stadium Pyro Crew: steer a unit onto its tape, match numbers, save and resume, the call, still alight, and the sneaky ending',async({page},info)=>{
 test.setTimeout(900000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('stadium-pyro-job'),button=(name:string)=>root.getByRole('button',{name,exact:true});
 const at=async(stage:string,more:object={})=>{await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({version:1,stage,done:[],cue:0,byHand:0,mistakes:0,lit:0,ending:null,hands:false,bang:0,bumps:0,onTime:0,...more})]);await openWorkshopJob(page,'open-stadium-pyro');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});};
 const leave=async()=>{await root.locator('[data-rv="exit"]').first().click();await expect(root).toHaveCount(0);};
 // Hands on: number 13 comes down the ramp, then it is the player's to push. The crew will finish it if asked.
 await at('setup',{hands:true});await expect(root).toHaveAttribute('data-hands','push',{timeout:60000});const metres=async()=>parseFloat((await root.locator('.sp-info b').textContent())!);
 // The pad is drawn one picture before its number is: wait for the number itself.
 await expect.poll(metres).toBeGreaterThan(0);const far=await metres();const stick=(await root.locator('.sp-stick').boundingBox())!;expect(Math.min(stick.width,stick.height)).toBeGreaterThanOrEqual(100);
 await page.keyboard.down('w');await expect.poll(metres,{timeout:20000}).toBeLessThan(far-.4);await page.keyboard.up('w');await page.screenshot({path:info.outputPath('stadium-hands.png')});await root.locator('[data-pt=crew-next]').click();await expect(root).not.toHaveAttribute('data-done','0',{timeout:60000});await leave();
 // Just watching: the number on the chip is the only one the van will give up.
 await at('setup',{done:['flame-13','flame-11','flame-15','flame-12'],byHand:4});
 const wanted=(await root.locator('.rv-next b').textContent())!.trim(),box=(await root.locator('.rv-mark').first().boundingBox())!;expect(Math.min(box.width,box.height)).toBeGreaterThanOrEqual(43.5);
 await root.locator('.rv-mark',{hasText:wanted}).click();await expect(root).toHaveAttribute('data-done','5',{timeout:200000});
 const next=(await root.locator('.rv-next b').textContent())!.trim();await root.locator('.rv-mark').filter({hasNotText:next}).first().click();await expect(root).toHaveAttribute('data-mistakes','1');await expect(root.locator('.rv-message')).toContainText(next);
 await page.screenshot({path:info.outputPath('stadium-setup.png')});await leave();expect(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!).done.length,KEY)).toBe(5);
 // Off the line, then the controller's five cues as Jim calls them.
 await at('stand-back');await expect(root).toHaveAttribute('data-flames','15');await button('CREW STAND BACK').click();await button('CONTROLLER HAS IT').click();await expect(root).toHaveAttribute('data-stage','walk-out');
 // The first call waits until the whole crew has walked clear, which takes a slow machine much longer.
 for(let c=0;c<5;c++){await expect(root.locator('.rv-desk')).toHaveAttribute('data-light','go',{timeout:c?20000:120000});await button('Cue '+(c+1)).click();}
 await expect(root).toHaveAttribute('data-stage','hold',{timeout:20000});await page.screenshot({path:info.outputPath('stadium-show.png')});await button('CONTROLLER HAS FINISHED').click();
 // Only the unit with a flame on it counts; one that is out is a wrong pick.
 await expect(root).toHaveAttribute('data-stage','still-alight');await expect(root.locator('.rv-mark')).toHaveCount(5);await root.locator('.rv-mark',{hasText:'02'}).click();await expect(root).toHaveAttribute('data-mistakes','1');await root.locator('.rv-mark',{hasText:'01'}).click();await expect(root).toHaveAttribute('data-done','1',{timeout:200000});await leave();
 // All loaded: number eight slips back in for the match.
 await at('home');await expect(root).toHaveAttribute('data-flames','0');await root.locator('[data-rv="sneak"]').click();await expect(root).toHaveAttribute('data-ending','football',{timeout:60000});await expect(root.locator('.rv-view')).toHaveAttribute('data-seated','true',{timeout:60000});await page.screenshot({path:info.outputPath('stadium-football.png')});
 await leave();
});
test('Stadium Pyro Crew: a call waits while the guide is read, and is not missed',async({page})=>{
 test.setTimeout(300000);await page.emulateMedia({reducedMotion:'reduce'});await boot(page);const root=page.getByTestId('stadium-pyro-job');
 await page.evaluate(([k,s])=>localStorage.setItem(k,s),[KEY,JSON.stringify({version:1,stage:'walk-out',done:[],cue:0,byHand:0,mistakes:0,lit:0,ending:null,hands:false,bang:0,bumps:0,onTime:0})]);await openWorkshopJob(page,'open-stadium-pyro');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 const desk=root.locator('.rv-desk'),guide=page.locator('dialog.job-guide');await expect(desk).toHaveAttribute('data-light','standby',{timeout:120000});
 await root.evaluate(e=>{const seen:string[]=(window as any).seen=[];new MutationObserver(()=>{const t=e.querySelector('.rv-message')?.textContent??'';if(t&&seen.at(-1)!==t)seen.push(t);}).observe(e,{childList:true,subtree:true,characterData:true});});
 await root.locator('.job-guide-button').click();await expect(guide).toBeVisible();await page.waitForTimeout(9000);await guide.locator('.primary-button').click();await expect(guide).toHaveCount(0);
 await expect(desk).toHaveAttribute('data-light','go',{timeout:20000});expect(await page.evaluate(()=>(window as any).seen.filter((t:string)=>t.startsWith('Missed it')))).toEqual([]);
 await root.getByRole('button',{name:'Cue 1',exact:true}).click();await expect(root.locator('.rv-message')).not.toContainText('Missed');await expect(desk).toHaveAttribute('data-light','go',{timeout:30000});
});
