import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob,skipVisibleGafferCinematic} from './helpers';
test('phone-size forklift thumb drive: partial speed, diagonal steering, cancellation, precision and legacy controls',async({page},info)=>{
 test.setTimeout(120000);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await page.locator('.ff-level[data-index="0"]').click();await skipVisibleGafferCinematic(page);
 const stick=page.locator('.ff-stick'),bb=(await stick.boundingBox())!,cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;
 const sample=()=>page.evaluate(()=>{const f=(window as any).__loadout.forklift;return {fork:{...f.fork},input:{...f.input},active:f.joystick.pointer!==null,creep:f.isCreeping(),full:f.spec.maxSpeed};});
 const send=async(type:string,x:number,y:number,id=42)=>page.evaluate(({type,x,y,id})=>{const el=document.elementFromPoint(x,y)||document.querySelector('.ff-stick')!;el.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,button:0,bubbles:true,cancelable:true}));},{type,x,y,id});
 // Real pointer events via touch emulation. Both axes are simultaneous.
 const session=await page.context().newCDPSession(page).catch(()=>null);
 if(session){
  const touch=async(type:'touchStart'|'touchMove'|'touchEnd',x=cx,y=cy)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]});
  await touch('touchStart');await touch('touchMove',cx-10,cy-19);
  await expect.poll(async()=> (await sample()).input.throttle).toBeGreaterThan(.18);
  await expect.poll(async()=> (await sample()).input.steer).toBeLessThan(-.08);
  await expect.poll(async()=>Math.abs((await sample()).fork.speed)).toBeGreaterThan(.25);
  await page.waitForTimeout(900);const partial=await sample();expect(partial.fork.speed).toBeLessThan(partial.full*.65);
  await page.screenshot({path:info.outputPath('forklift-thumb-drive.png')});
  await touch('touchEnd');await expect.poll(async()=> (await sample()).fork.speed).toBe(0);
 }else{
  await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx-10,cy-19);await expect.poll(async()=> (await sample()).input.throttle).toBeGreaterThan(.18);await page.mouse.up();await expect.poll(async()=> (await sample()).fork.speed).toBe(0);
 }
 await page.getByRole('button',{name:'Creep speed'}).click();await expect(page.getByRole('button',{name:'Creep speed'})).toHaveAttribute('aria-pressed','true');
 await send('pointerdown',cx,cy);await send('pointermove',cx,cy+38);await expect.poll(async()=> (await sample()).input.throttle).toBeLessThan(-.5);await expect.poll(async()=> (await sample()).fork.speed).toBeLessThan(-.05);
 await send('pointercancel',cx,cy+38);await expect.poll(async()=> (await sample()).fork.speed).toBe(0);expect((await sample()).active).toBe(false);
 await page.getByRole('button',{name:'Fork View'}).click();await expect(page.getByRole('button',{name:'Creep speed'})).toContainText('AUTO');await page.getByRole('button',{name:'Follow camera'}).click();await expect(page.getByRole('button',{name:'Follow camera'})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Switch stick or direction buttons'}).click();await expect(stick).toBeHidden();const up=page.getByRole('button',{name:'Hold forward'});await expect(up).toBeVisible();await up.focus();await page.keyboard.down('Space');try{await expect.poll(async()=> (await sample()).input.throttle).toBe(1);}finally{await page.keyboard.up('Space');}
 await expect.poll(async()=> (await sample()).fork.speed).toBe(0);
 await page.screenshot({path:info.outputPath('forklift-direction-buttons.png')});
 await page.getByRole('button',{name:'Raise forks'}).focus();await page.keyboard.down('Enter');try{await expect.poll(async()=> (await sample()).fork.lift).toBeGreaterThan(.1);}finally{await page.keyboard.up('Enter');}
 await page.keyboard.down('w');await expect.poll(async()=> (await sample()).input.throttle).toBe(1);await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await expect.poll(async()=> (await sample()).fork.speed).toBe(0);await page.keyboard.up('w');
 await page.keyboard.down('w');await expect.poll(async()=> (await sample()).input.throttle).toBe(1);await page.getByRole('button',{name:'Pause shift'}).click();await expect.poll(async()=> (await sample()).fork.speed).toBe(0);await page.keyboard.up('w');await page.getByRole('button',{name:'Resume shift'}).click();expect((await sample()).fork.speed).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
