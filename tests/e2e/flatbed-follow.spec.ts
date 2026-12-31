import {expect,test} from '@playwright/test';
/** The follow view follows the machine. On every third shift Jim drives a truck of their own round the yard, and the view used to turn away to watch. */
for(const [way,width,height] of [['upright',390,844],['sideways',844,390]] as const)for(const shift of [3,6,9])
 test(`shift ${shift} ${way}: hands off for three seconds and the forklift is still in the picture`,async({page})=>{
  test.setTimeout(220_000);await page.setViewportSize({width,height});await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady&&(window as any).__loadout?.openForkliftFrenzy,null,{timeout:60_000});
  await page.evaluate(n=>{const l=(window as any).__loadout;l.openForkliftFrenzy();l.forklift.startLevel(n-1);},shift);
  // A touch of the pedal starts the shift; after that nobody touches anything.
  await page.keyboard.down('w');await page.waitForTimeout(350);await page.keyboard.up('w');
  await page.waitForFunction(()=>(window as any).__loadout.forklift.jimDrive?.away,null,{timeout:120_000});
  const far=()=>page.evaluate(async()=>{const f=(window as any).__loadout.forklift,v=f.camera.position.clone();let worst=0;const end=f.elapsed+3;
   while(f.elapsed<end){v.set(f.fork.x,1.1,f.fork.z).project(f.camera);worst=Math.max(worst,Math.abs(v.x),Math.abs(v.y),v.z>1?9:0);await new Promise(requestAnimationFrame);}
   return {worst,mode:f.cameraMode,away:f.jimDrive.away};});
  const seen=await far();expect(seen.mode).toBe('follow');expect(seen.away).toBe(true);expect(seen.worst).toBeLessThan(.6);
 });
