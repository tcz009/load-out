import {build} from 'esbuild';
import {expect,test} from '@playwright/test';
import {openWorkshopJob} from './helpers';

/** The people of tests/flatbed-person.ts, with their hands on the real job's own stick, lever and big button. The clock of the game is
 * run on without waiting for the pictures in between; every step is as long as in normal play and their hands are no quicker. */
const people=async()=>(await build({stdin:{contents:"import {PLAYERS,playOn} from './tests/flatbed-person';window.flatbedPerson=(f,n,who,seed)=>playOn(f,n,PLAYERS[who],seed,(g,i={})=>{g.joystick.throttle=i.throttle??0;g.joystick.steer=-(i.steer??0);g.lever.value=i.lift??0;f.step(1/60);});",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'iife',write:false})).outputFiles[0]!.text;
const open=async(page:any,n:number)=>{
 await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady===true);await openWorkshopJob(page,'open-forklift-frenzy');
 await page.evaluate((n:number)=>(window as any).__loadout.forklift.startLevel(n),n);await page.waitForFunction(()=>(window as any).__loadout.forklift.getDebugState().driver&&(window as any).__loadout.forklift.banksman,undefined,{timeout:60_000});
};
for(const seed of [1,2,3])test(`Flatbed Challenge: a clumsy player finishes shift 11, go ${seed}`,async({page})=>{
 test.setTimeout(240_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await open(page,10);await page.addScriptTag({content:await people()});
 const run=await page.evaluate((seed:number)=>{const f=(window as any).__loadout.forklift,update=f.update.bind(f),render=f.renderer.render;f.update=()=>{};f.renderer.render=()=>{};f.step=update;
  try{const r=(window as any).flatbedPerson(f,10,'clumsy',seed);return {done:r.done,t:r.t,damage:r.damage,why:r.why};}finally{f.renderer.render=render;f.update=update;}},seed);
 console.log(`TABLE shift 11 clumsy in the browser, go ${seed}: ${JSON.stringify(run)}`);
 expect(run.done,run.why).toBe(true);expect(run.t).toBeLessThan(600);expect(run.damage).toBe(0);
 // The big button sends it, and the ending runs to the score.
 await page.waitForTimeout(300);await page.locator('#ff-send').click();await page.waitForFunction(()=>(window as any).__loadout.forklift.finishing,undefined,{timeout:10_000});expect(errors).toEqual([]);
});
test('Flatbed Challenge: somebody drives the forklift, and only their arms are seen from the seat',async({page})=>{
 test.setTimeout(120_000);await open(page,0);const driver=()=>page.evaluate(()=>(window as any).__loadout.forklift.getDebugState().driver);
 expect(await driver()).toMatchObject({who:'rigger',bodyVisible:true});
 await page.evaluate(()=>{const f=(window as any).__loadout.forklift;f.cameraMode='cab';});await page.waitForFunction(()=>(window as any).__loadout.forklift.getDebugState().driver.bodyVisible===false,undefined,{timeout:15_000});
 // From the seat the picture rides with the machine: driving on does not leave the eyes behind.
 const seat=()=>page.evaluate(()=>{const f=(window as any).__loadout.forklift,k=f.fork,x=f.camera.position.x-k.x,z=f.camera.position.z-k.z;return x*Math.sin(k.heading)+z*Math.cos(k.heading);});
 await page.waitForTimeout(1500);const was=await seat();await page.evaluate(()=>(window as any).__loadout.forklift.held.add('drive-forward'));await page.waitForTimeout(1500);expect(Math.abs(await seat()-was)).toBeLessThan(.12);await page.evaluate(()=>(window as any).__loadout.forklift.held.clear());
 await page.evaluate(()=>{(window as any).__loadout.forklift.cameraMode='follow';});await page.waitForFunction(()=>(window as any).__loadout.forklift.getDebugState().driver.bodyVisible===true,undefined,{timeout:15_000});
});
