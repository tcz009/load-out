import {build} from 'esbuild';
import {expect,test} from '@playwright/test';
import {openWorkshopJob} from './helpers';

/** The people of tests/flatbed-person.ts, with their hands on the real job's own stick, lever and big button. The clock of the game is
 * run on without waiting for the pictures in between; every step is as long as in normal play and their hands are no quicker. */
const people=async()=>(await build({stdin:{contents:"import {PLAYERS,playOn} from './tests/flatbed-person';window.flatbedPerson=(f,n,who,seed)=>playOn(f,n,PLAYERS[who],seed,(g,i={})=>{g.joystick.throttle=i.throttle??0;g.joystick.steer=-(i.steer??0);g.lever.value=i.lift??0;f.step(1/60);});",resolveDir:process.cwd(),loader:'ts'},bundle:true,format:'iife',write:false,/* no pictures needed, only the driving */define:{'import.meta.glob':'noPictures','import.meta.url':'"http://127.0.0.1/"','import.meta.env':'{}'},banner:{js:'var noPictures=()=>({});'}})).outputFiles[0]!.text;
const open=async(page:any,n:number)=>{
 await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady===true);await openWorkshopJob(page,'open-forklift-frenzy');
 await page.evaluate((n:number)=>(window as any).__loadout.forklift.startLevel(n),n);await page.waitForFunction(()=>(window as any).__loadout.forklift.getDebugState().driver&&(window as any).__loadout.forklift.banksman&&!(window as any).__loadout.forklift.warming,undefined,{timeout:60_000});
};
for(const seed of [1,2,3])test(`Flatbed Challenge: a clumsy player finishes shift 11, go ${seed}`,async({page})=>{
 test.setTimeout(240_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript({content:await people()});await open(page,10);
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
for(const view of ['follow','cab'])test(`Flatbed Challenge: the tilt buttons say what the mast and the forks do, seen from ${view}`,async({page})=>{
 test.setTimeout(120_000);await open(page,0);await page.evaluate(v=>{(window as any).__loadout.forklift.cameraMode=v;},view);await page.waitForTimeout(1200);
 /** Measured on the drawn machine: the top of the mast along it, and how high the tips of the forks are. */
 const seen=()=>page.evaluate(()=>{const f=(window as any).__loadout.forklift,g=f.rig.fleetModel,V=(x:number,y:number,z:number)=>f.camera.position.clone().set(x,y,z);f.rig.root.updateMatrixWorld(true);const top=f.rig.root.worldToLocal(g.node('MastTilt').localToWorld(V(0,2,0))),tip=g.node('ForkSocket').localToWorld(V(0,0,.6));return {top:top.z,tip:tip.y,tilt:f.fork.tilt};});
 /** Held until the mast is there, not for a time: a slow page moves it more slowly. */
 const hold=async(name:string,to:1|-1)=>{const b=page.getByRole('button',{name});await expect(b).toBeVisible();const box=(await b.boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForFunction(()=>(window as any).__loadout.forklift.input.tilt!==0);await page.waitForFunction(to=>(window as any).__loadout.forklift.fork.tilt*to>=1,to,{timeout:40_000});const active=await page.evaluate(()=>(window as any).__loadout.forklift.getDebugState().driver.active);await page.mouse.up();await page.waitForTimeout(150);return active;};
 const flat=await seen();expect(await hold('Tilt mast back',1),'the hand is on the tilt lever').toBe('tilt');const back=await seen();expect(back.top).toBeLessThan(flat.top-.05);expect(back.tip).toBeGreaterThan(flat.tip+.02);
 await hold('Tilt mast forward',-1);const on=await seen();expect(on.top).toBeGreaterThan(back.top+.05);expect(on.tip).toBeLessThan(back.tip-.02);
});
