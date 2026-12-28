import {expect,type Page} from '@playwright/test';
/** Real native shared keyboard/touch-pad controls, observing only published pose. */
export async function stationDriver(page:Page){
 const root=page.locator('.stadium-exterior');
 const action=(a:string,id?:string)=>root.locator('button[data-sx="'+a+'"]'+(id?'[data-id="'+id+'"]':''));
 const state=async()=>({...JSON.parse((await root.getAttribute('data-manual-pose'))??'{}'),phase:await root.getAttribute('data-transport'),vehicle:await root.getAttribute('data-manual-vehicle'),carrying:(await root.getAttribute('data-manual-carrying'))==='true'}) as {phase:string|null,vehicle:string|null,carrying:boolean,tag:string,returning:boolean,fork:{x:number;z:number;heading:number;fork:number;speed:number},truck:{z:number;speed:number},cargo:{x:number;z:number;y:number},bay:{x:number;z:number},approach:{z:number},pocket:{inserted:number;engaged:boolean;level:number}|null,loaded:boolean,done:boolean,board:number,closing:string|null};
 const wait=async(fn:(s:Awaited<ReturnType<typeof state>>)=>boolean)=>{await expect.poll(async()=>fn(await state()),{timeout:100000,intervals:[80,100,150]}).toBe(true);};
 const drive=async(keys:string[],fn:(s:Awaited<ReturnType<typeof state>>)=>boolean)=>{for(const k of keys)await page.keyboard.down(k);try{await wait(fn);}finally{for(const k of keys)await page.keyboard.up(k);}};
 const creep=async(on:boolean)=>{const b=root.locator('[data-pt=creep]');if((await b.getAttribute('aria-pressed')==='true')!==on)await b.click();};
 const curve=async(goal:number)=>{
  const stick=root.locator('.pt-stick');await stick.scrollIntoViewIfNeeded();const b=await stick.boundingBox();if(!b)throw new Error('Native stick not visible');const x=b.x+b.width/2,y=b.y+b.height/2;
  await page.mouse.move(x,y);await page.mouse.down();
  const arc=async(angle:number)=>{const start=Date.now();while(Date.now()-start<25000){const d=angle-(await state()).fork.heading;if(Math.abs(d)<.038)return;await page.mouse.move(x+Math.max(-1,Math.min(1,d*4))*46,y+24);await page.waitForTimeout(55);}throw new Error('actual stick curve did not reach heading');};
  try{await arc(goal);await arc(0);}finally{await page.mouse.up();}await wait(s=>Math.abs(s.fork.speed)<.015);
 };
 const pocket=async()=>{
  const align=async(target:number)=>{const stick=root.locator('.pt-stick');await stick.scrollIntoViewIfNeeded();const b=await stick.boundingBox();if(!b)throw new Error('Native stick not visible');const x=b.x+b.width/2,y=b.y+b.height/2,reverse=(await state()).pocket!.inserted>target;
   await page.mouse.move(x,y);await page.mouse.down();try{await page.mouse.move(x,y+(reverse?18:-18));await wait(s=>!!s.pocket&&(reverse?s.pocket.inserted<=target:s.pocket.inserted>=target));}finally{await page.mouse.up();}await wait(s=>Math.abs(s.fork.speed)<.015);};
  if((await state()).pocket!.inserted<.36){await drive(['w'],s=>!!s.pocket&&s.pocket.inserted>=.36);await wait(s=>Math.abs(s.fork.speed)<.015);}
  for(let i=0;i<6;i++){const e=(await state()).pocket!;if(e.engaged)return;if(Math.abs(e.level)>.07){await drive([e.level>0?'f':'r'],s=>!!s.pocket&&Math.abs(s.pocket.level)<.035);continue;}
   if(e.inserted>1.09)await align(1.02);else if(e.inserted<.92)await align(.96);else {await wait(s=>!!s.pocket&&s.pocket.engaged);return;}}
  await expect.poll(async()=>!!(await state()).pocket?.engaged).toBe(true);
 };
 return {root,action,state,wait,drive,creep,curve,pocket};
}
export async function completeStationDelivery(page:Page,n:number){
 const {root,action,state,wait,drive,creep,curve,pocket}=await stationDriver(page);
 // The pose is only published once the vehicles are in, so wait for that before reading it.
 await expect(root).toHaveAttribute('data-manual-pose',/"bay"/,{timeout:60000});
 const tag=String(n+1).padStart(2,'0'),{bay,approach}=await state(),bayZ=bay.z,bayX=bay.x;
 await expect(root).toHaveAttribute('data-manual-native',/DS35:glb.*F25 x1/,{timeout:60000});
 await action('batch',tag).click();await action('spot').click();await wait(s=>s.board>=.999);await creep(true);
 await pocket();await drive(['r'],s=>s.fork.fork>.46&&s.carrying);
 if((await state()).cargo.z<-10.6){await creep(false);await drive(['w'],s=>s.cargo.z>-10.6);await wait(s=>Math.abs(s.fork.speed)<.015);await creep(true);}
 await drive(['r'],s=>s.fork.fork>1.33&&s.carrying);await drive(['w'],s=>s.cargo.z>-7.19);await wait(s=>Math.abs(s.fork.speed)<.015);await drive(['f'],s=>s.loaded);
 await drive(['s','f'],s=>s.fork.z<-12.16);await drive(['f'],s=>!!s.closing||s.phase==='flatbed');await wait(s=>s.phase==='flatbed');await creep(false);
 await drive(['w'],s=>s.phase!=='flatbed');if((await state()).phase==='crossing')await action('hold').click();if((await state()).vehicle!=='arena'){if(await root.locator('.pt-stick').isVisible())await drive(['w'],s=>s.vehicle==='arena');else await wait(s=>s.vehicle==='arena');}await action('spot').click();await wait(s=>s.board>=.999);await creep(true);
 await drive(['r'],s=>s.fork.fork>1.20);await pocket();await drive(['r'],s=>s.fork.fork>1.33&&s.carrying);
 await drive(['s'],s=>s.cargo.z<4.62);await wait(s=>Math.abs(s.fork.speed)<.015);await drive(['f'],s=>s.fork.fork<.46);await creep(false);
 if((await state()).cargo.z>approach.z){await drive(['s'],s=>s.cargo.z<approach.z);await wait(s=>Math.abs(s.fork.speed)<.015);}
 await curve(n%2?-1.37:1.37);if((await state()).cargo.z<bayZ-.65){await drive(['w'],s=>s.cargo.z>bayZ-.35);await wait(s=>Math.abs(s.fork.speed)<.015);}
 expect(Math.abs((await state()).cargo.x-bayX)).toBeLessThan(.65);await creep(true);
 await drive(['f'],s=>!s.carrying&&s.cargo.y===0);await drive(['s','f'],s=>s.fork.z<s.cargo.z-3.65);await wait(s=>s.done);
 await expect(root.locator('.sx-stats').first()).toContainText((n+1)+'/10');
}
export async function completeStationReturn(page:Page,n:number){
 const {action,drive,wait}=await stationDriver(page);await action('return-next').click();await wait(s=>s.returning);await drive(['s'],s=>s.truck.z<=-5.19);await wait(s=>!s.returning&&s.tag===String(n+1).padStart(2,'0')&&s.vehicle==='yard');
}
