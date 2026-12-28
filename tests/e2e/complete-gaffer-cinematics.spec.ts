import {expect,test} from '@playwright/test';
import {boot,jimOnHisMark,openWorkshopJob,solveByHints} from './helpers';
test.use({serviceWorkers:'block'});
test('Forklift Frenzy has only the one Jim: he briefs from his spot by the lorry on every entry',async({page},info)=>{
 test.setTimeout(180000);
 const cutouts:string[]=[];page.on('request',r=>{if(/\/characters\/(fullframe|cinematics)\/|\/jim-reactions\//.test(r.url()))cutouts.push(r.url());});
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();await openWorkshopJob(page,'open-forklift-frenzy');
 const jim=()=>page.evaluate(()=>{const scene=(window as any).__loadout.forklift.scene,actors:any[]=[];let jaw=0,blocky=0;scene.traverse((o:any)=>{if(o.name==='jim_v3')actors.push(o);if(o.name==='Forklift Gaffer guide')blocky++;if(o.morphTargetDictionary&&o.morphTargetInfluences)jaw=Math.max(jaw,o.morphTargetInfluences[o.morphTargetDictionary.jawOpen]??0);});
  return {count:actors.length,blocky,jaw,at:actors[0]?actors[0].parent.parent.position.toArray():null};});
 for(let i=0;i<2;i++){
  await page.locator('.ff-level[data-index="0"]').click();
  await expect.poll(async()=>(await jim()).count,{timeout:20000}).toBe(1);
  await expect.poll(async()=>(await jim()).jaw,{timeout:10000,intervals:[40]}).toBeGreaterThan(.1);
  await page.screenshot({path:info.outputPath('forklift-one-jim-'+i+'.png')});
  const start=await jim();expect(start.blocky).toBe(0);
  const before=await page.evaluate(()=>(window as any).__loadout.forklift.fork.x);
  await page.keyboard.down('w');await expect.poll(()=>page.evaluate(()=>(window as any).__loadout.forklift.fork.x),{timeout:10000}).not.toBe(before);await page.keyboard.up('w');
  expect((await jim()).at).toEqual(start.at);
  await page.locator('[data-ff=hub]').click();
 }
 expect(cutouts).toEqual([]);
});
test('Strap & Send shows only the one Jim beside the truck, from dispatch to the result sheet',async({page},info)=>{
 test.setTimeout(180000);
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();
 await page.evaluate(()=>(window as any).__loadout.debugSetProgress(1));await page.locator('[data-action=nav-home]').click();await page.locator('[data-action=open-next]').click();await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 await jimOnHisMark(page);
 await solveByHints(page);
 await page.evaluate(()=>{const seen={cutouts:0,resultJims:0,moved:0,talked:false,frames:0,ms:0},t0=performance.now();(window as any).__oneJim=seen;const r=(window as any).__loadout.scene.gafferRig.root,start=r.position.clone();
  const look=()=>{seen.frames++;seen.ms=performance.now()-t0;seen.cutouts=Math.max(seen.cutouts,document.querySelectorAll('[data-testid=gaffer-cinematic],.gc-layer').length);seen.resultJims=Math.max(seen.resultJims,document.querySelectorAll('.result-modal canvas,.result-modal video,.result-modal img').length);seen.moved=Math.max(seen.moved,r.position.distanceTo(start));
   r.traverse((o:any)=>{if(o.morphTargetDictionary&&o.morphTargetInfluences[o.morphTargetDictionary.jawOpen]>.1)seen.talked=true;});requestAnimationFrame(look);};look();});
 await page.locator('[data-action=send]').click();
 await expect(page.locator('.result-modal')).toBeVisible({timeout:45000});
 await page.waitForTimeout(3000);
 // Once the lorry has gone the same Jim walks over to say his piece.
 const jim=await page.evaluate(()=>(window as any).__oneJim),sent=await page.evaluate(()=>(window as any).__loadout.scene.jimDispatch),fps=jim.frames*1000/jim.ms;console.log('one Jim',{...jim,sent,fps:+fps.toFixed(1)});
 expect(jim).toMatchObject({cutouts:0,resultJims:0});expect(jim.moved).toBeLessThan(12);
 // The game sends no Jim when he cannot arrive in time. Only a machine drawing far slower than any phone may use that way out.
 if(sent==='cancelled')expect(fps).toBeLessThan(8);else{expect(jim.talked).toBe(true);expect(jim.moved).toBeGreaterThan(.5);}
 await page.screenshot({path:info.outputPath('one-jim-result.png')});
});
test('a tap opens the results at once while Jim is still on his last line',async({page})=>{
 test.setTimeout(180000);
 await boot(page);await page.locator('[data-action=nav-settings]').click();await page.locator('[data-action=set-quality][data-quality=low]').click();await page.evaluate(()=>(window as any).__loadout.debugSetProgress(1));await page.locator('[data-action=nav-home]').click();await page.locator('[data-action=open-next]').click();await page.locator('[data-action=confirm-start]').click();await page.waitForFunction(()=>(window as any).__loadout.getDebugState().screen==='game');
 await jimOnHisMark(page);
 await solveByHints(page);await page.locator('[data-action=send]').click();
 await page.waitForFunction(()=>String((window as any).__loadout.audio.getVoicePlaybackState().event).startsWith('reward.')||String((window as any).__loadout.audio.getVoicePlaybackState().event)==='level.threeStars'||(window as any).__loadout.scene.jimDispatch==='cancelled',null,{timeout:45000});
 // Too slow a machine to walk Jim to his mark gets the results without the line, so there is nothing to interrupt.
 test.skip(await page.evaluate(()=>(window as any).__loadout.scene.jimDispatch)==='cancelled','This machine draws too slowly for Jim to arrive in time.');
 await expect(page.locator('.result-modal')).toHaveCount(0);
 await page.keyboard.press('Enter');
 await expect(page.locator('.result-modal')).toBeVisible({timeout:1000});
 expect(await page.evaluate(()=>(window as any).__loadout.audio.getVoicePlaybackState().playing)).toBe(true);
});
