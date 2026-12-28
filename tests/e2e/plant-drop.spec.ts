import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {driveByKeys} from './plant-drop-player';
const KEY='loadout.plant-drop.forklift-pair.v1';
async function open(page:Page,size={width:390,height:844}){await page.setViewportSize(size);await boot(page);await openWorkshopJob(page,'open-plant-drop');const s=page.locator('.plant-drop');await expect(s).toHaveAttribute('data-rendered','true',{timeout:30000});return s;}
const go=(page:Page)=>page.locator('.plant-drop .pt-actions [data-pt=go]').click();
/** One continuous job from the Workshop menu at normal speed: nothing is seeded,
 * Assist is never used, and the count has to be right at every stage. */
test('Forklift Pair, whole job by keyboard: three machines in, two loads delivered, three machines home',async({page})=>{
 test.setTimeout(1500000);const errors:string[]=[],seen:string[]=[];page.on('pageerror',e=>errors.push(e.message));const s=await open(page,{width:1440,height:900});await expect(s).toHaveAttribute('data-task','arrive');
 // One line for each thing done, so a run that is cut off shows how far it got and how fast the game was going.
 const from=Date.now(),log=async()=>console.log(seen.at(-1)+' · game '+await s.getAttribute('data-clock')+' s · real '+((Date.now()-from)/1000).toFixed(0)+' s');
 while(true){
  await expect(s).toHaveAttribute('data-busy','false',{timeout:180000});const [task,machine]=await s.evaluate(e=>[(e as HTMLElement).dataset.task!,(e as HTMLElement).dataset.machine!]);
  if(task==='complete')break;await expect(s).toHaveAttribute('data-stock','true');
  if(await s.getAttribute('data-driving')==='true'){seen.push('drive '+task+' '+machine);await driveByKeys(page);await log();continue;}
  seen.push(task+(machine?' '+machine:''));if(seen.length>34)throw new Error('Going round in circles: '+seen.join(', '));await go(page);await page.waitForTimeout(150);await log();
 }
 for(const d of ['off lower-3','off lower-2','work lower-3','work lower-2','on lower-2','on lower-3'])expect(seen).toContain('drive '+d);
 await expect(s.locator('.pt-stock')).toHaveText(/Machines on lorry 3\/3 · straps on 12\/12 · full gas \d\/\d · loads at stage 2\/2/);await expect(s).toHaveAttribute('data-stock','true');expect(errors).toEqual([]);
 await page.locator('.plant-drop .pt-actions [data-pt=exit]').click();await expect(s).toHaveCount(0);
});
test('Forklift Pair, left and reopened half way through the straps: every strap is where it was',async({page})=>{
 test.setTimeout(240000);const s=await open(page);await expect(s).toHaveAttribute('data-task','open',{timeout:60000});await expect(s).toHaveAttribute('data-busy','false',{timeout:60000});await go(page);await expect(s).toHaveAttribute('data-task','unstrap',{timeout:90000});await expect(s).toHaveAttribute('data-busy','false',{timeout:30000});await go(page);
 await expect(s.locator('.pt-stock')).toContainText(/straps on (8|9|10|11)\/12/,{timeout:60000});await page.locator('.plant-drop [data-pt=exit]').first().click();
 const straps=()=>page.evaluate(k=>JSON.stringify(JSON.parse(localStorage.getItem(k)!).yard.straps),KEY),was=await straps();await page.reload();await page.waitForFunction(()=>(window as unknown as {__loadoutReady?:boolean}).__loadoutReady===true);await openWorkshopJob(page,'open-plant-drop');await expect(s).toHaveAttribute('data-rendered','true',{timeout:30000});expect(await straps()).toBe(was);await expect(s).toHaveAttribute('data-stock','true');
});
