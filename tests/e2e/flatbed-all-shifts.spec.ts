import {expect,test} from '@playwright/test';
/** The crew do every shift from the first load to the lorry on its way out, with pictures of the start, a lift and the ending, both ways up, kept in the report. */
for(let shift=1;shift<=15;shift++)test(`Flatbed Challenge: the crew see shift ${shift} through, both ways up`,async({page},info)=>{
 test.setTimeout(240_000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));const no=String(shift).padStart(2,'0');
 await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady&&(window as any).__loadout?.openForkliftFrenzy,null,{timeout:60_000});
 await page.evaluate(n=>{const l=(window as any).__loadout;l.openForkliftFrenzy();l.forklift.startLevel(n-1);},shift);
 await page.waitForFunction(()=>{const f=(window as any).__loadout.forklift;return f.driver&&f.banksman&&f.lee&&!f.warming;},null,{timeout:60_000});
 const pictures=async(what:string)=>{for(const [way,width,height] of [['sideways',844,390],['upright',390,844]] as const){await page.setViewportSize({width,height});await page.waitForTimeout(1500);
  await info.attach(`flatbed-${no}-${what}-${way}`,{body:await page.screenshot({type:'jpeg',quality:82}),contentType:'image/jpeg'});}};
 /** On with the job without waiting for the pictures in between; every step is as long as in play. */
 const until=(what:'lift'|'leaves')=>page.evaluate(what=>{const f=(window as any).__loadout.forklift,draw=f.renderer.render;f.renderer.render=()=>{};
  const there=()=>what==='lift'?!!f.carry&&f.forkHeight()>.95:f.finishing&&f.sendOff.stage==='leaving'&&f.sendOff.away[f.sendOff.next].along>4;
  try{let i=0;for(;i<40000&&!there();i++)f.update(1/30);return there();}finally{f.renderer.render=draw;}},what);
 await pictures('1-start');await page.locator('[data-pt=crew-whole]').click();
 expect(await until('lift'),'a load is up on the forks').toBe(true);await pictures('2-lift');
 expect(await until('leaves'),'the lorry is on its way').toBe(true);await pictures('3-ending');expect(errors).toEqual([]);
});
