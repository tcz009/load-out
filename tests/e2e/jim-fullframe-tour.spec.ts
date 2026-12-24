import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {boot,openWorkshopJob} from './helpers';
const fixtures=JSON.parse(readFileSync('tests/fixtures/jim-fullframe-states.json','utf8'));
test.use({serviceWorkers:'block'});
for(const kind of ['early','overtime','depart'] as const)test('Full Shift '+kind+' uses the original compact comms video once at its real trigger',async({page},info)=>{
 test.setTimeout(180000);
 await page.addInitScript(state=>localStorage.setItem('loadout.full-shift.prototype.v1',JSON.stringify(state)),fixtures[kind]);
 // Record each actual playing transition in one browser task. The 2.2s departure
 // clip can finish between separate Playwright calls on software-rendered CI.
 await page.addInitScript(()=>{
  const seen=new WeakSet<Element>();const snapshots:unknown[]=[];
  Object.defineProperty(window,'__tourCommsSnapshots',{value:snapshots});
  new MutationObserver(()=>{
   const clips=document.querySelectorAll('[data-testid=gaffer-cinematic][data-state=playing]');
   for(const el of clips){
    if(seen.has(el))continue;seen.add(el);
    const video=el.querySelector('video');const width=video?.getBoundingClientRect().width??0;
    snapshots.push({kind:el.getAttribute('data-kind'),medium:el.getAttribute('data-medium'),count:clips.length,legacy:document.querySelectorAll('.gc-panel,.jim-reaction').length,host:el.parentElement?.getAttribute('data-tour'),compact:width>0&&width<=54,nonmodal:!el.hasAttribute('aria-modal'),visible:el.getBoundingClientRect().height>0&&getComputedStyle(el).visibility==='visible'});
   }
  }).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-state']});
 });
 await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day');await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 if(kind==='depart'){await expect(job.locator('[data-tour="advance"]')).toBeEnabled({timeout:15000});await job.locator('[data-tour="advance"]').click();}
 const snapshots=()=>page.evaluate(()=>Reflect.get(window,'__tourCommsSnapshots'));
 await expect.poll(snapshots,{timeout:30000}).toEqual([{kind,medium:'video',count:1,legacy:0,host:'gaffer-media',compact:true,nonmodal:true,visible:true}]);
 await expect(job.locator('.tour-view')).toBeVisible();
 await page.screenshot({path:info.outputPath(kind+'.png')});
 // This short cue may naturally expire while the screenshot is being captured.
 // Verify that it actually clears; Skip interaction is covered by the entry tests.
 await expect(page.getByTestId('gaffer-cinematic')).toHaveCount(0,{timeout:15000});
 await expect(job.locator('[data-tour-action=exit]')).toBeEnabled();
 expect(await snapshots()).toHaveLength(1);
});
