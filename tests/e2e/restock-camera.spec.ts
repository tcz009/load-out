import {test,expect} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {backOff,driveToBar} from './restock-driver';
/** Phone-size emulation; genuine touch taps on camera/creep controls and native
 * keyboard hold for physical pickup. No state injection or accelerated clock. */
test('restock: external cameras preserve driver, misplaced pallet is recovered',async({page},info)=>{
 test.setTimeout(800_000);
 const failures:string[]=[];page.on('pageerror',e=>failures.push(e.message));
 await boot(page);await openWorkshopJob(page,'open-fizzy-pop-run');
 const root=page.locator('.restock-shift');await expect(root).toBeVisible({timeout:60_000});
 const data=()=>root.evaluate(e=>({...((e as HTMLElement).dataset)}));
 const phase=(p:string)=>expect(root).toHaveAttribute('data-phase',p,{timeout:180_000});
 const action=()=>root.locator('[data-rs=action]').tap();
 const view=()=>root.locator('[data-rs=view]').tap();
 const until=async(key:string,field:string,op:'>'|'<'|'=',value:number|string)=>{
  await page.keyboard.down(key);try{await page.waitForFunction(({field,op,value})=>{const d=(document.querySelector('.restock-shift') as HTMLElement)?.dataset,actual=d?.[field];return actual!==undefined&&(op==='='?actual===String(value):op==='>'?Number(actual)>Number(value):Number(actual)<Number(value));},{field,op,value},{timeout:120_000});}finally{await page.keyboard.up(key);}
 };
 const stop=()=>page.waitForFunction(()=>Math.abs(Number((document.querySelector('.restock-shift') as HTMLElement)?.dataset.speed))<.025,undefined,{timeout:45_000});
 const snap=async(name:string)=>{console.log(name,JSON.stringify(await data()));await page.screenshot({path:info.outputPath(name+'.png')});};
 await action();await phase('ready');await action();await phase('pickup');
 await expect(root).toHaveAttribute('data-operator-visible','true');
 const fit=await root.evaluate(e=>{const a=e.querySelector('.rs-status')!.getBoundingClientRect(),b=e.querySelector('.pt-stick')!.getBoundingClientRect(),buttons=[...e.querySelectorAll('.pt-drive button')].map(x=>x.getBoundingClientRect());return {gap:b.top-a.bottom,all44:buttons.every(r=>r.width>=44&&r.height>=44),overflow:document.documentElement.scrollWidth-innerWidth};});
 expect(fit.gap).toBeGreaterThan(0);expect(fit.all44).toBe(true);expect(fit.overflow).toBeLessThanOrEqual(0);console.log('phone-fit',fit);
 await snap('01-phone-pickup');
 await until('r','forkHeight','>',.234);await root.locator('[data-rs=creep]').tap();await until('w','inserted','>',.985);await stop();
 await view();await expect(root).toHaveAttribute('data-view','forks');await snap('02-phone-forks-home');
 await view();await expect(root).toHaveAttribute('data-view','cab');await expect(root).toHaveAttribute('data-operator-visible','false');await expect(root).toHaveAttribute('data-hands-visible','true');await snap('03-phone-cab');
 // Held sideways, from the seat: the picture goes into the report, for somebody to look at the hands.
 const upright=page.viewportSize()!;await page.setViewportSize({width:844,height:390});await page.waitForTimeout(1500);await info.attach('seat-sideways',{body:await page.screenshot(),contentType:'image/png'});await page.setViewportSize(upright);await page.waitForTimeout(500);
 await view();await expect(root).toHaveAttribute('data-view','rear');await expect(root).toHaveAttribute('data-operator-visible','true');
 await until('r','phase','=','carry');await until('r','forkHeight','>',.36);await expect(root).toHaveAttribute('data-operator-visible','true');await snap('04-phone-rear-driver-visible');
 await root.locator('[data-rs=creep]').tap();
 // Deliberately set the SAME pallet down outside goods-in, then recover it.
 await until('s','palletZ','>',2.5);await stop();await until('f','phase','=','pickup');
 await expect(root).toHaveAttribute('data-total','96');await expect(root).toHaveAttribute('data-delivered','0');await expect(root).toHaveAttribute('data-ledger-at','floor');await expect(root).toHaveAttribute('data-active-id','pop-1');await snap('05-phone-wrong-drop-not-checked');
 await until('r','phase','=','carry');await expect(root).toHaveAttribute('data-ledger-at','fork');await until('r','forkHeight','>',.36);await driveToBar(page,0);await snap('06-phone-recovered-to-bar');
 await view();await expect(root).toHaveAttribute('data-view','top');await snap('07-phone-top-drop');
 await until('f','phase','=','clear');await expect(root).toHaveAttribute('data-delivered','1');await expect(root).toHaveAttribute('data-ledger-at','bay');await backOff(page,0);
 await phase('store');await page.waitForFunction(()=>{const d=(document.querySelector('.restock-shift') as HTMLElement)?.dataset;return d?.phase==='store'&&Number(d.palletX)>-15.5;},undefined,{timeout:60_000});await snap('08-phone-real-bar-stock-route');
 await expect(root).toHaveAttribute('data-stage-index','1',{timeout:120_000});await expect(root).toHaveAttribute('data-total','96');await expect(root).toHaveAttribute('data-delivered','1');await expect(root).toHaveAttribute('data-active-id','pop-2');await expect(root).toHaveAttribute('data-operator-visible','true');await snap('09-phone-one-delivered');
 expect(failures).toEqual([]);
});
