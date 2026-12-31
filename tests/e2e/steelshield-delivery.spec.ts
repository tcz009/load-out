import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {LOGISTICS_JOBS} from '../../src/barrier/logistics-plan';
const job=LOGISTICS_JOBS.find(j=>j.id==='shield-stillage')!;
const open=async(page:Page,hands:'drive'|'watch',state?:object)=>{
 await page.addInitScript(h=>localStorage.setItem('loadout.steelshield.hands.v1',h),hands);
 await page.setViewportSize({width:390,height:844});await seedBarrierPrerequisites(page,'shield-stillage');
 if(state)await page.addInitScript(s=>localStorage.setItem('loadout.barrier-logistics.v1.shield-stillage',JSON.stringify(s)),state);
 await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="shield-stillage"]').click();
 const shift=page.locator('.bl-shift');await expect(shift).toHaveAttribute('data-fleet-ready','true',{timeout:60000});return shift;
};
/** Every value an attribute passes through while the machines work, in order. */
const watch=(page:Page)=>page.evaluate(()=>{const el=document.querySelector<HTMLElement>('.bl-shift')!,seen:string[]=[];(window as any).__seen=seen;const note=()=>{const v=[el.dataset.lorry,el.dataset.lorryForklift,el.dataset.stillages].join(' | ');if(seen[seen.length-1]!==v)seen.push(v);};note();new MutationObserver(note).observe(el,{attributes:true});});
const seen=(page:Page)=>page.evaluate(()=>(window as any).__seen as string[]);

test('SteelShield lorry brings its own forklift, and both stillages come off before the pair can start',async({page},info)=>{
 test.setTimeout(180000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const shift=await open(page,'watch');await watch(page);
 await expect(shift).toHaveAttribute('data-lorry','parked',{timeout:30000});await expect(shift).toHaveAttribute('data-lorry-forklift','on-lorry');await expect(shift).toHaveAttribute('data-stillages','lorry lorry');
 // Nothing comes off until the right lorry is taken in.
 await shift.locator('.bl-console [data-bl=delivery][data-value=Artic]').click();await expect(shift.locator('.bl-brief')).toContainText('wrong delivery');await expect(shift).toHaveAttribute('data-phase','delivery');
 await shift.locator('.bl-console [data-bl=delivery][data-value=Rigid]').click();await expect(shift).toHaveAttribute('data-busy','true');await expect(shift.locator('.bl-console [data-bl=pair]').first()).toBeDisabled();
 await expect(shift).toHaveAttribute('data-stillages',/forks/,{timeout:60000});await page.screenshot({path:info.outputPath('stillage-on-forks.png')});
 await expect(shift).toHaveAttribute('data-busy','false',{timeout:60000});await expect(shift).toHaveAttribute('data-stillages','ground ground');
 const trail=await seen(page),down=trail.findIndex(v=>v.includes('on-ground')),rear=trail.findIndex(v=>v.endsWith('forks ground')||v.endsWith('forks lorry')||v.endsWith('forks forks'));
 expect(down).toBeGreaterThan(0);expect(rear).toBeGreaterThan(down);
 await shift.locator('.bl-console [data-bl=pair][data-value="2"]').click();await shift.locator('.bl-console [data-bl=select][data-value=shield-high]').click();await shift.locator('.bl-console [data-bl=fit][data-value=A1]').click();
 await expect(shift).toHaveAttribute('data-motion-stage','Walk it up',{timeout:60000});await page.screenshot({path:info.outputPath('walk-it-up.png')});
 await expect(shift).toHaveAttribute('data-busy','false',{timeout:60000});await expect(shift).toHaveAttribute('data-placed','1');await expect(shift).toHaveAttribute('data-pedestrian-violations','0');expect(errors).toEqual([]);
});

test('SteelShield load-out puts both stillages on, then the forklift, and only then does the lorry leave',async({page},info)=>{
 test.setTimeout(180000);
 const shift=await open(page,'watch',{phase:'dispatch',crew:true,placed:[],installed:[],bolts:job.slots.length,kind:null,active:null,mistakes:0,turn:0,handover:true});
 await expect(shift).toHaveAttribute('data-phase','dispatch');await expect(shift).toHaveAttribute('data-stillages','ground ground');await watch(page);
 await shift.locator('.bl-console [data-bl=dispatch]').click();await expect(shift).toHaveAttribute('data-lorry-forklift','on-lorry',{timeout:60000});await page.screenshot({path:info.outputPath('forklift-back-on.png')});
 await expect(shift).toHaveAttribute('data-lorry','away',{timeout:60000});await expect(shift).toHaveAttribute('data-busy','false',{timeout:20000});await expect(shift).toHaveAttribute('data-phase','complete');
 const trail=await seen(page),loaded=trail.findIndex(v=>v.endsWith('lorry lorry')),hung=trail.findIndex(v=>v.includes('on-lorry')),gone=trail.findIndex(v=>v.startsWith('leaving'));
 expect(loaded).toBeGreaterThan(0);expect(hung).toBeGreaterThan(loaded);expect(gone).toBeGreaterThan(hung);
});

test('the player drives it down off the lorry, and the assist can finish both stillages and park',async({page},info)=>{
 test.setTimeout(300000);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 const shift=await open(page,'drive');await expect(shift).toHaveAttribute('data-lorry','parked',{timeout:30000});
 await expect(shift.locator('.bl-hands [data-value=drive]')).toHaveAttribute('aria-pressed','true');
 await expect(shift.locator('.bl-wheel')).toBeHidden();
 await shift.locator('.bl-console [data-bl=delivery][data-value=Rigid]').click();await expect(shift).toHaveAttribute('data-driving','true',{timeout:30000});
 const pad=shift.locator('.bl-wheel'),num=async(i:number)=>Number((await shift.getAttribute('data-fork'))!.split(',')[i]);
 // Hanging on the lorry it cannot be driven; the lift lever lets the wheels down.
 await page.keyboard.down('s');await page.waitForTimeout(500);await page.keyboard.up('s');await expect(shift).toHaveAttribute('data-drive','hung');await expect(pad.locator('.pt-step')).toContainText('LIFT');
 const lift=pad.locator('[data-pt-hold=up]'),box=(await lift.boundingBox())!;await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await expect(shift).toHaveAttribute('data-drive','work',{timeout:20000});await page.mouse.up();await expect(shift).toHaveAttribute('data-lorry-forklift','on-ground');
 const z=await num(1);await page.keyboard.down('s');await expect.poll(async()=>await num(1)-z,{timeout:15000}).toBeGreaterThan(1);await page.keyboard.up('s');await page.screenshot({path:info.outputPath('reversing-off.png')});
 // Every view and lever is on the screen at phone size.
 for(const b of ['view','crew-whole','creep','horn','site'])await expect(pad.locator('[data-pt='+b+']')).toBeInViewport();
 for(const view of ['CAB','FORKS','TOP','CHASE']){await pad.locator('[data-pt=view]').click();await expect(pad.locator('[data-pt=view]')).toContainText(view);}
 await pad.locator('[data-pt=crew-whole]').click();await expect(shift).toHaveAttribute('data-assist','true');
 await expect(shift).toHaveAttribute('data-carrying','true',{timeout:90000});await page.screenshot({path:info.outputPath('stillage-on-players-forks.png')});
 await expect(shift).toHaveAttribute('data-stillages','ground ground',{timeout:200000});await expect(shift).not.toHaveAttribute('data-driving','true',{timeout:60000});
 // Whole job is the whole job: the crew go straight on to walking the panels in, until the player takes it back.
 await expect(shift).toHaveAttribute('data-turn','whole');await expect(shift).toHaveAttribute('data-phase',/^(pair|build)$/);
 await shift.locator('.bl-console [data-pt=crew-whole]').click();await expect(shift).toHaveAttribute('data-turn','you');await expect(shift).toHaveAttribute('data-busy','false',{timeout:60000});expect(errors).toEqual([]);
});
test('every crew button takes the finger while the forklift is driven, both ways up',async({page})=>{
 test.setTimeout(180000);const shift=await open(page,'drive');await expect(shift).toHaveAttribute('data-lorry','parked',{timeout:30000});
 await shift.locator('.bl-console [data-bl=delivery][data-value=Rigid]').click();await expect(shift).toHaveAttribute('data-driving','true',{timeout:30000});
 const under=()=>page.evaluate(()=>{const out:string[]=[],all=[...document.querySelectorAll<HTMLButtonElement>('.bl-wheel button,.job-guide-button')].filter(b=>!b.disabled&&b.checkVisibility());
  for(const b of all){const r=b.getBoundingClientRect();if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)out.push(b.textContent+' off the screen');
   for(const [x,y] of [[.5,.5],[.1,.5],[.9,.5],[.5,.15],[.5,.85]] as const){const at=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);if(!at||!b.contains(at)){out.push(b.textContent+' under '+(at?.className||at?.tagName)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));break;}}}
  return {out,crew:all.filter(b=>b.closest('.pt-crew')).length};});
 for(const [width,height] of [[390,844],[320,568],[375,667],[844,390],[667,375],[568,320]] as const){await page.setViewportSize({width,height});await expect.poll(under,{message:width+'x'+height,timeout:15000}).toEqual({out:[],crew:3});}
});
