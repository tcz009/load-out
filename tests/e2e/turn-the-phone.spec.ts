import {expect,test,type Locator,type Page} from '@playwright/test';
import {applyPlacementHint,boot,debugState,openWorkshopJob,startFirstLevel,openSetup} from './helpers';
import {byHand} from './wheelie-player';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';
import {PED_ENTRY_ID} from '../../src/barrier/ped-entry-plan';
/** Turning the phone with a thumb on a control: it lets go, and the same thumb
 * does nothing until it has been lifted. What a real iPhone sends by itself when
 * it is turned is not covered here. */
test.use({serviceWorkers:'block',trace:{mode:'retain-on-failure',snapshots:false,screenshots:true,sources:true}});
const UP={width:390,height:844},SIDE={width:844,height:390};
/** A finger on the glass: like a real one it stays with what it went down on, or
 * with whatever took hold of it. WebKit has no other way in for a test. */
async function glass(page:Page){
 await page.addInitScript(()=>{
  const by=new Map<number,Element>(),E=Element.prototype,set=E.setPointerCapture,has=E.hasPointerCapture,off=E.releasePointerCapture,ours=(id:number)=>id>=900,tell=(t:Element,type:string,id:number,x=0,y=0)=>t.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,clientX:x,clientY:y,button:type==='pointermove'?-1:0,buttons:type==='pointerup'?0:1,bubbles:true,cancelable:true,composed:true}));
  E.setPointerCapture=function(id){if(!ours(id))return set.call(this,id);by.set(id,this);tell(this,'gotpointercapture',id);};E.hasPointerCapture=function(id){return ours(id)?by.get(id)===this:has.call(this,id);};
  E.releasePointerCapture=function(id){if(!ours(id))return off.call(this,id);if(by.get(id)!==this)return;by.delete(id);tell(this,'lostpointercapture',id);};
  const on=new Map<number,Element>();(window as any).__finger=(type:string,id:number,x:number,y:number)=>{if(type==='pointerdown')on.set(id,document.elementFromPoint(x,y)!);const t=by.get(id)??on.get(id)!;tell(t,type,id,x,y);if(type==='pointerup'){by.get(id)?.releasePointerCapture(id);on.delete(id);}};
 });
}
let last=900;
const finger=(page:Page,id=++last)=>{const send=(type:string)=>(x:number,y:number)=>page.evaluate(([t,i,x,y])=>(window as any).__finger(t,i,x,y),[type,id,x,y] as const);return {down:send('pointerdown'),move:send('pointermove'),up:send('pointerup')};};
const middle=async(l:Locator)=>{const b=(await l.boundingBox())!;return [b.x+b.width/2,b.y+b.height/2] as const;};
/** Whether a stick's knob or a lever stands away from its middle. */
const pushed=(l:Locator)=>l.evaluate(e=>{const s=(e as HTMLElement).style,far=[...s.transform.matchAll(/(-?[\d.]+)px/g)].map(m=>Math.abs(Number(m[1])));return Math.max(0,...far)>1||Math.abs(parseFloat(s.getPropertyValue('--lever'))||0)>.01;});
const errors=(page:Page)=>{const all:string[]=[];page.on('pageerror',e=>all.push(e.message));return all;};
/** Standing still: the same twice, half a second apart. */
const still=async(read:()=>Promise<string>)=>expect.poll(async()=>{const a=await read();await new Promise(r=>setTimeout(r,500));return await read()===a;},{timeout:20000}).toBe(true);
/** The job's own 3D picture is no bigger than the box it is shown in. In one job it
 * stayed 806 high in a box of 205: the canvas itself was holding the box open. */
const fits=(part:Locator)=>expect.poll(()=>part.evaluate(e=>{
 const seen=(c:HTMLCanvasElement)=>c.clientWidth>0&&c.clientHeight>0&&getComputedStyle(c).visibility!=='hidden';let job:Element|null=e,all:HTMLCanvasElement[]=[];while(job&&!(all=[...job.querySelectorAll('canvas')].filter(seen)).length)job=job.parentElement;
 if(!all.length)return 'no picture';const c=all.reduce((a,b)=>b.clientWidth*b.clientHeight>a.clientWidth*a.clientHeight?b:a);let box=c.parentElement!;while(box.parentElement&&getComputedStyle(box).overflowY==='visible')box=box.parentElement;
 return c.clientHeight<=box.clientHeight+2&&c.clientWidth<=box.clientWidth+2?'fits':c.clientWidth+'x'+c.clientHeight+' in '+(box.className||box.tagName)+' '+box.clientWidth+'x'+box.clientHeight;}),{timeout:10000}).toBe('fits');
/** Push it, change the height, turn one way, push again, turn the other way. */
async function turns(page:Page,part:Locator,knob:Locator,read:()=>Promise<string>,reach=30){
 await page.setViewportSize(UP);await page.waitForTimeout(400);await expect(part).toBeVisible();expect(await pushed(knob)).toBe(false);
 for(const [now,then] of [[UP,SIDE],[SIDE,UP]]){
  const f=finger(page);let [x,y]=await middle(part);await f.down(x,y);await f.move(x,y-reach);await expect.poll(()=>pushed(knob)).toBe(true);const from=await read();await expect.poll(read,{timeout:20000}).not.toBe(from);
  // The address bar comes and goes: only the height changes, and the push goes on.
  await page.setViewportSize({width:now.width,height:now.height-50});await page.waitForTimeout(300);expect(await pushed(knob)).toBe(true);await page.setViewportSize(now);await page.waitForTimeout(300);expect(await pushed(knob)).toBe(true);
  await page.setViewportSize(then);await expect.poll(()=>pushed(knob)).toBe(false);await still(read);await fits(part);
  // The same thumb, wherever it goes, and then off the glass.
  const stood=await read();[x,y]=await middle(part);await f.move(x,y-reach);await f.move(x+reach,y+reach);await page.waitForTimeout(700);expect(await pushed(knob)).toBe(false);expect(await read()).toBe(stood);await f.up(x,y);expect(await pushed(knob)).toBe(false);
 }
 const f=finger(page),[x,y]=await middle(part);await f.down(x,y);await f.move(x,y-reach);await expect.poll(()=>pushed(knob)).toBe(true);await f.up(x,y-reach);await expect.poll(()=>pushed(knob)).toBe(false);
}
const data=(l:Locator,...keys:string[])=>()=>l.evaluate((e,keys)=>keys.map(k=>(e as HTMLElement).dataset[k]).join(' '),keys);
test('Forklift Frenzy: the stick and a held arrow let go when the phone is turned',async({page,browserName})=>{
 test.setTimeout(240000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);await openWorkshopJob(page,'open-forklift-frenzy');await page.locator('.ff-level[data-index="0"]').click();const stick=page.locator('.ff-stick');
 const at=()=>page.evaluate(()=>{const f=(window as any).__loadout.forklift.fork;return [f.x,f.z].map((n:number)=>n.toFixed(2)).join(' ');}),speed=()=>page.evaluate(()=>(window as any).__loadout.forklift.fork.speed as number);
 await turns(page,stick,stick.locator('.ff-knob'),at);
 // A real touch, with whatever the browser itself does about it.
 if(browserName==='chromium'){const cdp=await page.context().newCDPSession(page),touch=(type:string,x=0,y=0)=>cdp.send('Input.dispatchTouchEvent',{type:type as 'touchStart',touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]});
  let [x,y]=await middle(stick);await touch('touchStart',x,y);await touch('touchMove',x,y-30);await expect.poll(speed).toBeGreaterThan(.2);await page.setViewportSize(SIDE);await expect.poll(speed).toBe(0);[x,y]=await middle(stick);await touch('touchMove',x,y-30);await page.waitForTimeout(600);expect(await speed()).toBe(0);await touch('touchEnd');
  await touch('touchStart',x,y);await touch('touchMove',x,y-30);await expect.poll(speed).toBeGreaterThan(.2);await touch('touchEnd');await expect.poll(speed).toBe(0);await page.setViewportSize(UP);await cdp.detach();}
 await page.getByRole('button',{name:'Switch stick or direction buttons'}).click();const back=page.getByRole('button',{name:'Hold reverse'});
 for(const to of [SIDE,UP]){const f=finger(page),[x,y]=await middle(back);await f.down(x,y);await expect.poll(speed).toBeLessThan(-.1);await page.setViewportSize(to);await expect.poll(speed).toBe(0);await expect(back).not.toHaveClass(/is-held/);const [X,Y]=await middle(back);await f.move(X,Y);await page.waitForTimeout(500);expect(await speed()).toBe(0);await f.up(X,Y);}
 expect(bad).toEqual([]);
});
test('Pit Team: the stick and the lift lever let go when the phone is turned',async({page})=>{
 test.setTimeout(300000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();const s=page.locator('.pit-team');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});
 const fork=(from:number,to:number)=>async()=>((await s.getAttribute('data-fork'))??'').split(',').slice(from,to).join(' '),stick=s.locator('.pt-stick');await turns(page,stick,stick.locator('b'),fork(0,2));
 const lift=s.locator('.pt-lift').first();await turns(page,lift,lift,fork(3,4),36);expect(bad).toEqual([]);
});
test('Working Site: the stick lets go when the phone is turned',async({page})=>{
 test.setTimeout(300000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await seedBarrierPrerequisites(page,'working-site');await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-bch=working-site]').click();const s=page.locator('.ws-shift');
 for(const k of ['machine-art','helper-art','truck-art'])await expect(s).toHaveAttribute('data-'+k,'glb',{timeout:90000});await expect(s).toHaveAttribute('data-rendered','true');const stick=s.locator('.ws-stick');await turns(page,stick,stick.locator('i'),data(s,'x','z'));expect(bad).toEqual([]);
});
test('Truss and Hoists: a hoist lever lets go when the phone is turned, and the hoist stops',async({page})=>{
 test.setTimeout(240000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);const lamps=[[-4,-3.6,-1.15],[-1.2,-1,-1.3],[2.3,1.9,-1.2]].map(([x,mx,mz])=>({x,aim:{pan:Math.atan2(mx-x,-mz),tilt:.75},miss:.02}));
 await page.evaluate(v=>localStorage.setItem('loadout.truss-hoists.v1',v),JSON.stringify({v:1,shift:2,phase:'work',step:16,pin:0,hooks:[2.6,2.6,2.6],hookMiss:[.01,.01,.01],lamps,final:{height:0,level:0},tally:{bumps:0,cuts:0,glances:0,refused:0,under:0,touches:0,tilts:0,time:0},stars:[3,0,0]}));
 await openWorkshopJob(page,'open-truss-hoists');const s=page.locator('.truss-hoists');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await expect(s).toHaveAttribute('data-do','fly');await expect(s).toHaveAttribute('data-under','false',{timeout:60000});
 const lever=s.locator('.th-lever .pt-lift').first();await turns(page,lever,lever,data(s,'rig'),24);expect(bad).toEqual([]);
});
test('Rubbish Round and Field to Festival: their own sticks let go when the phone is turned',async({page})=>{
 test.setTimeout(420000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);await openWorkshopJob(page,'open-rubbish-round');const r=page.getByTestId('rubbish-round-job');await expect(r).toHaveAttribute('data-ready','true',{timeout:60000});await r.locator('.tc-shift').first().click();await expect(r).toHaveAttribute('data-hands','walk',{timeout:60000});
 // Where they stand and face. Not the arrow on the ground: that moves by itself, round other people.
 const pad=r.locator('.sp-stick');await turns(page,pad,pad.locator('b'),data(r.locator('[data-clock]').first(),'you'));
 await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-field-to-festival');const f=page.getByTestId('field-to-festival'),press=async(b:Locator)=>{await expect(b).toBeEnabled({timeout:90000});await b.click();};await expect(f).toHaveAttribute('data-visual-kit-ready','true',{timeout:120000});
 await press(f.locator('[data-f2f=guided]'));await press(f.getByTestId('f2f-next'));await press(f.getByTestId('f2f-place-control'));await expect(f).toHaveAttribute('data-step','1',{timeout:90000});await press(f.getByTestId('f2f-assist'));await expect(f).toHaveAttribute('data-step','7',{timeout:90000});await press(f.getByTestId('f2f-next'));
 const stick=f.locator('[data-f2f-stick]');await turns(page,stick,stick.locator('[data-f2f-knob]'),data(f,'teleAt'));expect(bad).toEqual([]);
});
test('Big Wheelie: turning the phone on the slope stops the light, and it stays',async({page})=>{
 test.setTimeout(420000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);await openWorkshopJob(page,'open-nye-crew');const s=page.getByTestId('nye-job');await expect(s).toHaveAttribute('data-ready','true',{timeout:60000});await expect(s.locator('.nye-view')).toHaveAttribute('data-trucks','4',{timeout:60000});
 // Off the lorry and a metre up the walkway. It used to run backwards from here.
 await byHand(page,t=>t.at?.kind==='push'&&t.at.to==='THE BLOCK'&&t.at.body.z>-18,240000);const stick=s.locator('.sp-stick');await expect.poll(()=>pushed(stick.locator('b'))).toBe(false);
 await turns(page,stick,stick.locator('b'),()=>s.evaluate(e=>{const b=JSON.parse((e as HTMLElement).dataset.at!).body;return b.x+' '+b.z;}),16);expect(bad).toEqual([]);
});
test('Load a lorry: turning the phone puts the dragged case back where it was, still in hand',async({page})=>{
 test.setTimeout(180000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await startFirstLevel(page);await applyPlacementHint(page);const before=(await debugState(page)).play,was=before.ghost.pos as number[];
 const cell=(x:number,z:number)=>page.evaluate(([x,z,y])=>(window as any).__loadout.debugProjectCell(x,z,y),[x,z,was[1]] as const);
 // Nobody drags what is not on the screen yet: a slow phone can still be on its first picture.
 const frame=()=>page.evaluate(()=>(window as any).__loadout.scene.renderer.info.render.frame as number),drawn=async()=>{const n=await frame();await expect.poll(frame,{timeout:30000}).toBeGreaterThan(n+1);};
 for(const to of [SIDE,UP]){await drawn();const f=finger(page),a=await cell(was[0],was[2]);await f.down(a.x,a.y);let moved=false;for(const [x,z] of [[was[0]+2,was[2]],[was[0]-2,was[2]],[was[0],was[2]+3],[was[0],was[2]-3]]){const b=await cell(x,z);if(!b.inside)continue;await f.move(b.x,b.y);if(String((await debugState(page)).play.ghost.pos)!==String(was)){moved=true;break;}}expect(moved,'the case followed the finger').toBe(true);
  await page.setViewportSize(to);await expect.poll(async()=>String((await debugState(page)).play.ghost?.pos)).toBe(String(was));await fits(page.locator('#game-canvas'));const b=await cell(was[0],was[2]);await f.move(b.x,b.y);await f.up(b.x,b.y);await page.waitForTimeout(300);const now=(await debugState(page)).play;expect(now.placed).toHaveLength(before.placed.length);expect(now.selected?.typeId).toBe(before.selected.typeId);expect(String(now.ghost.pos)).toBe(String(was));}
 await page.keyboard.press('Enter');await expect.poll(async()=>(await debugState(page)).play.placed.length).toBe(before.placed.length+1);expect(bad).toEqual([]);
});
test('Barriers: turning the phone never places the piece being dragged, and it stays in hand',async({page})=>{
 test.setTimeout(300000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await page.addInitScript(k=>localStorage.setItem(k,JSON.stringify(['mojo','ped','ped-2','ped-3'])),BARRIER_PROGRESS_KEY);await page.goto('/');await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub');
 const drag=async(view:Locator,placed:Locator)=>{for(const to of [SIDE,UP]){const f=finger(page),aim=async()=>{const b=(await view.boundingBox())!;return [b.x+Number(await view.getAttribute('data-target-x')),b.y+Number(await view.getAttribute('data-target-y'))] as const;};await page.waitForTimeout(500);await view.scrollIntoViewIfNeeded();let [x,y]=await aim();await f.down(x-20,y+14);await f.move(x,y);await page.setViewportSize(to);await page.waitForTimeout(600);await fits(view);[x,y]=await aim();await f.move(x,y);await f.up(x,y);await page.waitForTimeout(800);await expect(placed).toHaveAttribute('data-placed','0');}};
 await hub.locator('[data-job=mojo-2]').click();const m=hub.locator('.bc-shift');await expect(m).toHaveAttribute('data-placed','0',{timeout:60000});await m.locator('[data-bc=pick]').click();await drag(m.locator('.bc-view'),m);await m.locator('[data-bay=build]').click();await m.locator('[data-bc=fit]').click();await expect(m).toHaveAttribute('data-placed','1',{timeout:45000});await m.getByRole('button',{name:'Back to shifts'}).click();
 await hub.locator('[data-ped-specialist="'+PED_ENTRY_ID+'"]').click();const s=page.locator('.pe-shift'),btn=(id:string)=>s.locator('[data-pe="'+id+'"]');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await btn('delivery').click();await expect(s).toHaveAttribute('data-phase','build',{timeout:45000});await btn('pick').click();await btn('turn').click();
 await drag(s.locator('.bc-view'),s);await btn('bay').filter({hasText:'Marked bay'}).click();await btn('fit').click();await expect(s).toHaveAttribute('data-placed','1',{timeout:45000});expect(bad).toEqual([]);
});
test('Toilet Compound, Stadium Pyro and Riverside: turned to and fro, the picture follows and Safari has nothing to complain of',async({page})=>{
 test.setTimeout(240000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});
 for(const id of ['open-toilet-compound','open-stadium-pyro','open-nye-riverside']){await page.setViewportSize(UP);await boot(page);await openWorkshopJob(page,id);const view=page.locator('.rv-view');await expect(view.locator('canvas').first()).toBeVisible({timeout:60000});await page.waitForTimeout(1500);
  for(const to of [SIDE,UP,SIDE,UP]){await page.setViewportSize(to);await page.waitForTimeout(400);await fits(view);}expect(bad,id).toEqual([]);await page.goto('/');}
});
/** Every driving button on show is a thumb wide, with its words inside it. */
const roomy=(job:Locator)=>job.evaluate(e=>[...e.querySelectorAll<HTMLElement>('.pt-drive button')].filter(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden').flatMap(b=>{
 const r=b.getBoundingClientRect(),words=document.createRange();words.selectNodeContents(b);const w=words.getBoundingClientRect(),name=b.dataset.pt??b.dataset.ptHold??b.textContent!.trim();
 return [...r.width<43?[name+' is '+Math.round(r.width)+' wide']:[],...w.left<r.left-1||w.right>r.right+1?[name+': words '+Math.round(w.width)+' in '+Math.round(r.width)]:[]];}));
test('Rubbish Round and Pit Team: the driving buttons keep their width and their words when the phone is turned',async({page})=>{
 test.setTimeout(300000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize(UP);await boot(page);
 const toAndFro=async(job:Locator,name:string)=>{await expect(job.locator('.pt-mid button').first()).toBeVisible({timeout:60000});const slips:string[]=[];for(let k=0;k<8;k++)for(const [way,size] of [['sideways',SIDE],['upright',UP]] as const){await page.setViewportSize(size);await page.waitForTimeout(400);for(const b of await roomy(job))slips.push(name+', turn '+(k+1)+' '+way+': '+b);}expect.soft(slips).toEqual([]);};
 await page.evaluate(()=>localStorage.setItem('loadout-rubbish-round-v1',JSON.stringify({version:1,shift:1,stage:'reverse',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0})));
 await openWorkshopJob(page,'open-rubbish-round');const r=page.getByTestId('rubbish-round-job');await expect(r).toHaveAttribute('data-hands','drive',{timeout:60000});await toAndFro(r,'Rubbish Round');
 await page.goto('/');await page.waitForFunction(()=>window.__loadoutReady===true);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();const s=page.locator('.pit-team');await expect(s).toHaveAttribute('data-rendered','true',{timeout:60000});await toAndFro(s,'Pit Team');expect(bad).toEqual([]);
});
test('Own event: turning the phone puts the dragged item back where it was',async({page})=>{
 test.setTimeout(240000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await glass(page);await boot(page);await openWorkshopJob(page,'open-own-event');const root=page.getByTestId('creative-event'),act=(n:string,id?:string)=>root.locator('[data-ce-action="'+n+'"]'+(id?'[data-id="'+id+'"]':'')),field=(n:string)=>root.locator('[data-ce="'+n+'"]');await expect(root).toHaveAttribute('data-ready','true',{timeout:60000});
 if(await root.locator('.ce-management').getAttribute('open')===null)await root.locator('.ce-management>summary').click();await openSetup(page);await act('instant').click();await act('overhead').click();await act('pick','set-power').click();await expect(root).toHaveAttribute('data-preview','true',{timeout:30000});
 const at=async()=>(await field('x').inputValue())+' '+(await field('z').inputValue()),was=await at(),canvas=root.locator('canvas').first();
 for(const to of [SIDE,UP]){await canvas.scrollIntoViewIfNeeded();const f=finger(page),b=(await canvas.boundingBox())!,x=b.x+b.width*.5,y=b.y+b.height*.41;await f.down(x,y);for(let i=1;i<=4;i++)await f.move(x+b.width*.05*i,y+b.height*.02*i);await expect.poll(at).not.toBe(was);await page.setViewportSize(to);await expect.poll(at).toBe(was);await fits(canvas);await f.move(x,y);await f.up(x,y);await page.waitForTimeout(400);expect(await at()).toBe(was);await expect(root).toHaveAttribute('data-preview','true');}
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.own-event.v1')??'{}').items??[])).toEqual([]);expect(bad).toEqual([]);
});
test('Station to Stadium: the picture follows its box when the phone is turned, both ways',async({page})=>{
 test.setTimeout(180000);const bad=errors(page);await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize(UP);await boot(page);await openWorkshopJob(page,'open-stadium-exterior');const s=page.locator('.stadium-exterior');await expect(s).toHaveAttribute('data-crew','true',{timeout:60000});
 const view=s.locator('.sx-view');await expect(view.locator('canvas')).toBeVisible();await fits(view);for(const to of [SIDE,UP]){await page.setViewportSize(to);await fits(view);}expect(bad).toEqual([]);
});
