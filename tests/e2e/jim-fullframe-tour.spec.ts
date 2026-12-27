import {test,expect} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {boot,openWorkshopJob} from './helpers';
const fixtures=JSON.parse(readFileSync('tests/fixtures/jim-fullframe-states.json','utf8'));
test.use({serviceWorkers:'block'});
for(const kind of ['early','overtime','depart'] as const)test('Full Shift '+kind+' line is spoken by the one Jim beside the loading bay',async({page},info)=>{
 test.setTimeout(180000);
 const cutouts:string[]=[];page.on('request',r=>{if(/\/characters\/(fullframe|cinematics)\//.test(r.url()))cutouts.push(r.url());});
 await page.addInitScript(state=>localStorage.setItem('loadout.full-shift.prototype.v1',JSON.stringify(state)),fixtures[kind]);
 await boot(page);await openWorkshopJob(page,'open-tour-day');
 const job=page.getByTestId('tour-day');await expect(job).toHaveAttribute('data-ready','true',{timeout:90000});
 const jim=()=>page.evaluate(()=>{const world=(window as any).__loadout.tourDayJob.world,actors:any[]=[];let jaw=0;world.traverse((o:any)=>{if(o.name==='jim_v3')actors.push(o);if(o.morphTargetDictionary&&o.morphTargetInfluences)jaw=Math.max(jaw,o.morphTargetInfluences[o.morphTargetDictionary.jawOpen]??0);});
  const j=(window as any).__loadout.tourDayJob,r=actors[0]?.parent.parent;let tall=0;if(r){const p=(y:number)=>{const v=r.position.clone();v.y+=y;return v.project(j.camera).y;};tall=(p(2.05)-p(0))/2*j.view.clientHeight;}
  return {count:actors.length,jaw,tall,at:r?r.position.toArray():null};});
 await expect.poll(async()=>(await jim()).count,{timeout:20000}).toBe(1);const start=await jim();
 if(kind==='depart'){await expect(job.locator('[data-tour="advance"]')).toBeEnabled({timeout:15000});await job.locator('[data-tour="advance"]').click();}
 // Talking, and big enough on a phone to see who is talking.
 await expect.poll(async()=>{const now=await jim();return now.tall>=70&&now.jaw>.1;},{timeout:30000,intervals:[40]}).toBe(true);
 await page.screenshot({path:info.outputPath(kind+'.png')});
 expect((await jim()).at).toEqual(start.at);
 await expect(page.locator('.gc-layer,.tour-job video')).toHaveCount(0);
 await expect(job.locator('[data-tour-action=exit]')).toBeEnabled();
 expect(cutouts).toEqual([]);
});
