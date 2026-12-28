import {expect,test,type Locator,type Page} from '@playwright/test';
import {DIESEL,GAS,SCISSOR,STAGE,newPair,nextSwap,onStage,parkedInBay,strapsLeft,swapStep,trailerStep,type PairState} from '../../src/site-service/forklift-pair';
import type {StepId} from '../../src/site-service/plant-drop-steps';
import {boot,openWorkshopJob} from './helpers';
import {driveByKeys} from './plant-drop-player';
const KEY='loadout.plant-drop.forklift-pair.v1';
async function open(page:Page,size={width:390,height:844}){await page.setViewportSize(size);await boot(page);await openWorkshopJob(page,'open-plant-drop');const s=page.locator('.plant-drop');await expect(s).toHaveAttribute('data-rendered','true',{timeout:30000});return s;}
const go=(page:Page)=>page.locator('.plant-drop .pt-actions [data-pt=go]').click();
/** The save half way: three machines in, the bottle swapped, both loads delivered.
 * Made by the job's own rules, never by hand. */
function halfDone():PairState{
 let s=newPair();const must=(id:StepId,target?:string)=>{const r=trailerStep(s,id,target);if(r.refused)throw new Error(id+': '+r.refused);s=r.state;};
 s={...s,yard:{...s.yard,lorry:'parked'}};for(const id of ['set-legs','unlatch','drop-ramps','unfold-toes'] as const)must(id);
 for(const k of [GAS,DIESEL,SCISSOR] as const){must('open-lockers');for(const q of strapsLeft(s,k,'locker'))must('release-strap',q.ring);must('close-lockers');if(k===SCISSOR)must('lower-neck');must('drive-off',k);must('parked-in-yard',k);}
 for(let id=nextSwap(s);id;id=nextSwap(s)){const r=swapStep(s,id);if(r.refused)throw new Error(id+': '+r.refused);s=r.state;}
 return {...s,worked:[GAS,DIESEL],loads:s.loads.map(l=>({...l,at:'stage' as const,pose:{x:STAGE[l.id].x,z:STAGE[l.id].z,y:0,yaw:Math.PI}}))};
}
/** Everything in a save but the last few centimetres of where things were parked. */
const facts=(s:PairState)=>({yard:{...s.yard,laneClear:true},cradle:s.cradle,bottles:s.bottles,loads:s.loads.map(l=>l.id+' '+l.at),worked:s.worked,atWheel:s.atWheel});
/** Plays on from here with the keyboard and the one job button, until `until` comes up. */
async function play(page:Page,s:Locator,until:string){
 const seen:string[]=[],from=Date.now(),notes=test.info().annotations;let told=notes.length;
 // One line for each thing done, so a run that is cut off shows how far it got and how fast the game was going.
 const log=async()=>console.log(seen.at(-1)+' · game '+await s.getAttribute('data-clock')+' s · real '+((Date.now()-from)/1000).toFixed(0)+' s'+notes.slice(told,told=notes.length).map(n=>' · '+n.type+': '+n.description).join(''));
 while(true){
  await expect(s).toHaveAttribute('data-busy','false',{timeout:180000});const [task,machine]=await s.evaluate(e=>[(e as HTMLElement).dataset.task!,(e as HTMLElement).dataset.machine!]);
  await expect(s).toHaveAttribute('data-stock','true');if(task===until)return seen;
  if(await s.getAttribute('data-driving')==='true'){seen.push('drive '+task+' '+machine);await driveByKeys(page);await log();continue;}
  seen.push(task+(machine?' '+machine:''));if(seen.length>34)throw new Error('Going round in circles: '+seen.join(', '));await go(page);await page.waitForTimeout(150);await log();
 }
}
// The whole job is 850 game seconds of work, and GitHub's Chromium plays the game at half
// speed. So it is played in two halves at normal game speed, Assist never used, the count
// right at every stage. The second starts from the very save the first must end with.
test('Forklift Pair by keyboard, first half from the Workshop menu: three machines in, bottle swapped, two loads delivered',async({page})=>{
 test.setTimeout(1500000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const s=await open(page,{width:1440,height:900});await expect(s).toHaveAttribute('data-task','arrive');
 const seen=await play(page,s,'return');for(const d of ['off lower-3','off lower-2','work lower-3','work lower-2'])expect(seen).toContain('drive '+d);
 const end=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)!) as PairState,KEY);expect(facts(end)).toEqual(facts(halfDone()));
 for(const k of [GAS,DIESEL] as const)expect(parkedInBay(k,end.forks[k]!.pose),k+' in its bay').toBe(true);for(const l of end.loads)expect(onStage(l.id,l.pose),l.id+' on the stage').toBe(true);
 await expect(s.locator('.pt-stock')).toHaveText(/Machines on lorry 0\/3 · straps on 0\/12 · full gas \d\/\d · loads at stage 2\/2/);expect(errors).toEqual([]);
});
test('Forklift Pair by keyboard, second half: three machines home on the lorry, strapped, and away',async({page})=>{
 test.setTimeout(1500000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v);},[KEY,JSON.stringify(halfDone())]);const s=await open(page,{width:1440,height:900});await expect(s).toHaveAttribute('data-task','return');
 const seen=await play(page,s,'complete');for(const d of ['on lower-2','on lower-3'])expect(seen).toContain('drive '+d);
 await expect(s.locator('.pt-stock')).toHaveText(/Machines on lorry 3\/3 · straps on 12\/12 · full gas \d\/\d · loads at stage 2\/2/);await expect(s).toHaveAttribute('data-stock','true');expect(errors).toEqual([]);
 await page.locator('.plant-drop .pt-actions [data-pt=exit]').click();await expect(s).toHaveCount(0);
});
test('Forklift Pair, left and reopened half way through the straps: every strap is where it was',async({page})=>{
 test.setTimeout(240000);const s=await open(page);await expect(s).toHaveAttribute('data-task','open',{timeout:60000});await expect(s).toHaveAttribute('data-busy','false',{timeout:60000});await go(page);await expect(s).toHaveAttribute('data-task','unstrap',{timeout:90000});await expect(s).toHaveAttribute('data-busy','false',{timeout:30000});await go(page);
 await expect(s.locator('.pt-stock')).toContainText(/straps on (8|9|10|11)\/12/,{timeout:60000});await page.locator('.plant-drop [data-pt=exit]').first().click();
 const straps=()=>page.evaluate(k=>JSON.stringify(JSON.parse(localStorage.getItem(k)!).yard.straps),KEY),was=await straps();await page.reload();await page.waitForFunction(()=>(window as unknown as {__loadoutReady?:boolean}).__loadoutReady===true);await openWorkshopJob(page,'open-plant-drop');await expect(s).toHaveAttribute('data-rendered','true',{timeout:30000});expect(await straps()).toBe(was);await expect(s).toHaveAttribute('data-stock','true');
});
