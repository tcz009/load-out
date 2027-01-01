import {expect,test,type Page} from '@playwright/test';
import {openWorkshopJob} from './helpers';

/** Setting a canvas's size wipes it. If nothing draws after that in the same frame, the player sees an empty picture. */
const watch=(page:Page)=>page.addInitScript(()=>{
 const log=(window as any).__blank={frames:0,shown:0,drawn:()=>[...document.querySelectorAll('canvas')].some(c=>c.offsetParent&&c.clientWidth>120&&drawn.has(c)&&c.closest('#screen-home')===null)},wiped=new Set<HTMLCanvasElement>(),drawn=new WeakSet<object>();
 for(const side of ['width','height'] as const){const p=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,side)!;
  Object.defineProperty(HTMLCanvasElement.prototype,side,{...p,set(this:HTMLCanvasElement,v:number){p.set!.call(this,v);if(this.isConnected&&drawn.has(this))wiped.add(this);}});}
 // Every way of drawing: a model without an index, or many of one, goes by another call.
 const gl=WebGL2RenderingContext.prototype as any;for(const call of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const draw=gl[call];gl[call]=function(...a:unknown[]){drawn.add(this.canvas);wiped.delete(this.canvas);return draw.apply(this,a);};}
 // A message sent from a frame arrives once that frame is finished.
 const after=new MessageChannel();after.port1.onmessage=()=>{log.frames++;if([...wiped].some(c=>c.isConnected&&c.offsetParent))log.shown++;};
 const tick=()=>{after.port2.postMessage(0);requestAnimationFrame(tick);};requestAnimationFrame(tick);
});
const JOBS:Record<string,(page:Page)=>Promise<void>>={
 'Fizzy Pop Run':async page=>{await openWorkshopJob(page,'open-fizzy-pop-run');await expect(page.locator('.restock-shift canvas')).toBeVisible({timeout:60000});},
 'Big festival':async page=>{await openWorkshopJob(page,'open-field-to-festival');await expect(page.getByTestId('field-to-festival')).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});},
 'Festival Story':async page=>{await openWorkshopJob(page,'open-tour-day');await expect(page.getByTestId('tour-day')).toHaveAttribute('data-ready','true',{timeout:90000});},
 'Toilet Compound':async page=>{await openWorkshopJob(page,'open-toilet-compound');await expect(page.locator('.tc-job')).toHaveAttribute('data-ready','true',{timeout:60000});},
};
/** The rest, opened from the Workshop: ready once something has been drawn in a canvas that can be seen. */
for(const [name,id] of Object.entries({'Cable Crew':'cable-crew','Dispatch Picker':'dispatch-picker','Flooring Crew':'flooring-crew',Followspot:'followspot','Forklift Frenzy':'forklift-frenzy','LED Technician':'led-technician','Stadium Pyro':'stadium-pyro','Patch Crew':'patch-crew','Rig Prep':'rig-prep','Seating Crew':'seating-crew','Show Control':'show-control','Kit Showroom':'kit-showroom','Vehicle Showroom':'vehicle-showroom','Site Access':'site-access','Water Round':'water-round',Soundcheck:'soundcheck','Stadium Changeover':'stadium-changeover',Telehandler:'telehandler','Truss Master':'truss-master'}))
 JOBS[name]=async page=>{await openWorkshopJob(page,'open-'+id);await page.waitForFunction(()=>(window as any).__blank.drawn(),undefined,{timeout:120000});await page.waitForTimeout(2500);};
for(const [name,open] of Object.entries(JOBS))test(name+' shows no empty frame when the phone is turned, or when the quality steps',async({page})=>{
 test.setTimeout(240_000);await watch(page);await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady===true,undefined,{timeout:60000});await open(page);await page.waitForTimeout(1500);
 const shape=page.viewportSize()!,seen=async(what:string,must=true)=>{/* Pictures, not seconds: a slow machine draws only a few in a second. */await page.waitForFunction(()=>(window as any).__blank.frames>=8,undefined,{timeout:30000});const b=await page.evaluate(()=>{const b=(window as any).__blank,was={frames:b.frames,shown:b.shown};b.frames=b.shown=0;return was;});console.log(name,what,JSON.stringify(b));if(must){expect(b.frames).toBeGreaterThanOrEqual(8);expect.soft(b.shown,`${what}: ${b.shown} of ${b.frames} frames were shown empty`).toBe(0);}};
 await seen('opening',false);
 await page.setViewportSize({width:shape.height,height:shape.width});await page.waitForTimeout(1200);await seen('phone turned');
 await page.setViewportSize(shape);await page.waitForTimeout(1200);await seen('phone turned back');
 for(const q of ['low','high']){await page.evaluate(q=>{const app=(window as any).__loadout;app.save.settings.quality=q;app.applyQualityFromSettings();},q);await page.waitForTimeout(900);await seen('quality '+q);}
});
