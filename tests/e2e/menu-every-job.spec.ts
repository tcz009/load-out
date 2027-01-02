import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {ADDRESSES} from '../../src/ui/addresses';
import {WORKSHOP_GROUPS,groupJobs} from '../../src/ui/workshop-menu';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
test.use({serviceWorkers:'block'});
/** Every job the menu had before the new look (30 December), by the same action name. A job may move to another group,
 *  but it must still be on a card the player can tap, and the tap must open it. */
const JOBS=[
 ['open-advanced-production','open-advanced-rigging','open-advanced-site','open-barrier-shift','open-cable-crew','open-car-park','open-chair-clear-up'],
 ['open-changeover','open-chippy-crew','open-dispatch-picker','open-drone-crew','open-empties','open-exhibition-contracts','open-exhibition-crew','open-first-rig'],
 ['open-field-to-festival','open-fizzy-pop-run','open-flooring-crew','open-followspot','open-forklift-frenzy','open-kit-showroom','open-lamp-focus'],
 ['open-led-flown','open-led-ground-stack','open-led-technician','open-lighting-rig','open-nye-crew','open-nye-riverside','open-own-event'],
 ['open-patch-crew','open-plant-drop','open-plant-yard','open-pontoon-crew','open-power-crew','open-red-can-round','open-rig-prep'],
 ['open-roof-lamps','open-rubbish-round','open-scenic-shift','open-seating-crew','open-show-control','open-signal-round','open-site-access'],
 ['open-sort-cage-round','open-soundcheck','open-stadium-changeover','open-stadium-exterior','open-stadium-pyro','open-telehandler','open-toilet-compound'],
 ['open-tour-day','open-truss-hoists','open-truss-master','open-vehicle-showroom','open-venue-takeover','open-water-round','open-yellow-folding']];
/** The page still answers, and the ? of a job that has a guide can be seen and tapped. A page stuck in a loop never answers. */
const alive=async(page:Page,job:string)=>expect.poll(()=>Promise.race([page.evaluate(()=>new Promise<string>(ok=>requestAnimationFrame(()=>{const b=document.querySelector<HTMLElement>('.job-guide-button');if(!b)return ok('fine');if(!b.checkVisibility())return ok('its ? is hidden');const r=b.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);ok(top===b?'fine':'its ? is under '+(top?.className||top?.tagName));}))),new Promise<string>(ok=>setTimeout(()=>ok('the page is stuck'),20000))]),{message:job+' answers and shows its ?',timeout:60000}).toBe('fine');
const SIZES=[['',null],[' sideways',{width:844,height:390}]] as const;
for(const [how,size] of SIZES)for(const [part,jobs] of JOBS.entries())test('every old way into a job still opens it'+how+', part '+(part+1),async({page})=>{
 test.setTimeout(jobs.length*60000);if(size)await page.setViewportSize(size);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const job of jobs)await test.step(job,async()=>{
  await boot(page);errors.length=0; // Safari reports files the last job was still fetching when this page was left.
  await openWorkshopJob(page,job);
  await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('.has-overlay,#modal-root:not([hidden])')||!document.querySelector('#menu-layer')?.getClientRects().length)),{message:job+' opens',timeout:50000}).toBe(true);
  await alive(page,job);expect(errors,job).toEqual([]);
 });
});
/** Every direct address the game knows, whichever way the phone is held. All of them are tried, and every dead one is named. */
for(const [how,size] of SIZES)test('every direct address opens its job'+how,async({page})=>{
 const all=Object.entries(ADDRESSES),dead:string[]=[];test.setTimeout(60000+all.length*75000);if(size)await page.setViewportSize(size);
 for(const [name,action] of all)await test.step(name,async()=>{
  try{
   await boot(page);await page.evaluate(h=>{location.hash=h;},name);
   // The show needs a bar that has been hung first. A new player is told so.
   if(action==='open-first-stage')await expect(page.getByText('Hang your bar in the hall first.')).toBeVisible({timeout:20000});
   else await expect.poll(()=>page.evaluate(()=>document.querySelector('#app')!.classList.contains('has-overlay')?(window as any).__loadout.overlayReturnAction:'nothing opened'),{timeout:50000}).toBe(action);
   await alive(page,name);
  }catch(e){dead.push(name+': '+String(e).replace(/\u001b\[[0-9;]*m/g,'').split('\n').filter(l=>/Error|Received/.test(l)).join(' ').slice(0,200));}
 });
 console.log('ADDRESSES tried: '+all.map(([n])=>n).join(', '));expect(dead,'addresses that do not open their job').toEqual([]);
});
test('the Living Festival has its own card and says what to do when no event is open',async({page})=>{
 test.setTimeout(120000);await boot(page);await openWorkshopJob(page,'open-living-festival');
 await expect(page.getByTestId('creative-event')).toHaveAttribute('data-ready','true',{timeout:90000});
 await expect(page.getByText('Build your event and open the gates.')).toBeVisible({timeout:10000});
});

/** No page reload here: the player backs out while a job is still fetching its models and sound, and opens another at once. */
for(const [name,route] of [['Stadium Pyro',['open-stadium-changeover','open-stadium-pyro','open-telehandler','open-stadium-pyro','open-toilet-compound']],
 ['Truss and Hoists',['open-changeover','open-truss-hoists','open-lamp-focus','open-truss-hoists','open-telehandler']]] as const)
test('leaving a job while it is still loading and opening another, '+name,async({page})=>{
 test.setTimeout(240000);
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 await boot(page);await page.locator('[data-action="nav-workshop"]').first().click();
 for(const [i,job] of route.entries())await test.step(i+' '+job,async()=>{
  await openWorkshopJob(page,job);await expect(page.locator('#app')).toHaveClass(/has-overlay/,{timeout:50000});
  if(i===route.length-1)return;
  await page.locator('#app > [role=dialog] button:is([data-pt=exit],[data-rv=exit],[data-stadium=exit],[data-tel-action=exit],[data-nye-action=exit]):visible').first().click();
  await expect(page.locator('#app')).not.toHaveClass(/has-overlay/,{timeout:20000});await expect(page.locator('#screen-workshop')).toBeVisible();
 });
 // The last one has to come up properly: a real picture on its own canvas, and nothing said about a missing file.
 await expect(page.locator('#app > [role=dialog] canvas').first()).toBeVisible({timeout:60000});await page.waitForTimeout(5000);
 expect(errors).toEqual([]);
});

/** Whatever the ? lies on, or lies under: words by their own ink, buttons by their box. Nothing that is not on the screen counts. */
const underTheGuide=(page:Page)=>page.evaluate(()=>{
 const b=document.querySelector<HTMLElement>('.job-guide-button'),out:string[]=[];if(!b)return {seen:'none',out};if(!b.checkVisibility())return {seen:'hidden',out};
 const g=b.getBoundingClientRect(),name=(e:Element)=>(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):e.tagName.toLowerCase())+' "'+(e.textContent??'').trim().replace(/\s+/g,' ').slice(0,34)+'"';
 const hits=(r:DOMRect)=>r.width>1&&r.height>1&&Math.min(r.right,g.right)-Math.max(r.left,g.left)>1&&Math.min(r.bottom,g.bottom)-Math.max(r.top,g.top)>1;
 const seen=(e:Element)=>{if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;for(let p:Element|null=e;p;p=p.parentElement){if(+getComputedStyle(p).opacity<.05)return false;if(getComputedStyle(p).overflow!=='visible'&&!hits(p.getBoundingClientRect()))return false;}return true;};
 if(g.left<0||g.top<0||g.right>innerWidth||g.bottom>innerHeight)out.push('the edge of the screen');
 const top=document.elementFromPoint(g.x+g.width/2,g.y+g.height/2);if(top!==b&&!document.querySelector('dialog[open]'))out.push('is under '+(top?name(top):'nothing'));
 const root=b.closest('[role=dialog]')??document.body;
 for(const e of root.querySelectorAll('button,input,select'))if(e!==b&&hits(e.getBoundingClientRect())&&seen(e))out.push('button '+name(e));
 const words=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 for(let n=words.nextNode();n;n=words.nextNode()){const e=n.parentElement!;if(!n.nodeValue?.trim()||e===b||e.closest('button,script,style,canvas'))continue;const r=document.createRange();r.selectNodeContents(n);if([...r.getClientRects()].some(hits)&&seen(e))out.push('words '+name(e));}
 return {seen:'yes',out:[...new Set(out)]};
});
/** These open on a list of shifts to scroll through, not on a start card. Their first shift has a test of its own below. */
const FIRST_SHIFT:Record<string,string>={'open-barrier-shift':'.bc-hub button[data-job]:enabled','open-plant-yard':'[data-plant-stage]:enabled','open-toilet-compound':'.tc-shift:enabled','open-truss-master':'.tm-level-card:enabled','open-forklift-frenzy':'[data-ff=level]:enabled'},LISTS=Object.keys(FIRST_SHIFT);
const WAYS=[[390,844],[320,568],[844,390],[667,375]] as const;
/** Works its way from the first card into the job itself, by the buttons a player would press, and measures at every stop. */
async function guideRoom(page:Page,job:string,found:string[]){
 const stops:string[]=[];
 for(let press=0;press<5;press++){
  await page.waitForTimeout(press?3500:1500);
  let seen='none';
  for(const [width,height] of WAYS){await page.setViewportSize({width,height});await page.waitForTimeout(450);const at=await underTheGuide(page);seen=at.seen;for(const hit of at.out)found.push([job,'stop '+press,width+'x'+height,hit].join(' · '));}
  stops.push(press+' ?='+seen);if(press===4)break;
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);
  const pick=()=>page.evaluate(()=>{
   const root=[...document.querySelectorAll<HTMLElement>('#app > [role=dialog]')].at(-1);if(!root)return null;
   const ok=(b:HTMLButtonElement)=>!b.disabled&&b.checkVisibility()&&!b.matches('.shut,.job-guide-button')&&!/restart|again|back|exit|clear|view|menu|sound|♪|how to|crew does|old|preview|next move|whole job/i.test(b.textContent+' '+(b.getAttribute('aria-label')??''));
   const all=[...root.querySelectorAll<HTMLButtonElement>('button')].filter(ok);
   const b=all.find(x=>x.matches('[data-sl=start],[data-rv=start],[data-tel-action=go],[data-em-action=start],[data-contract-action=start],[data-lf=manager-start],[data-action=start-free],[data-ff=level]'))??all.find(x=>/^(▶\s*)?(start|begin|shift 1|let’s|let's|clock|go to|open the|sign|accept|ready|play|practice|training|day|conference call|pop-up get-in)/i.test((x.textContent??'').trim()));
   if(!b)return null;b.setAttribute('data-guide-next','');return (b.textContent??'').trim().replace(/\s+/g,' ').slice(0,30);});
  const next=await pick();if(!next)break;
  // The button everybody presses first: whole on the screen, whole inside its card, and nothing lying on it.
  if(!press&&!LISTS.includes(job))for(const [width,height] of WAYS){
   await page.setViewportSize({width,height});await page.waitForTimeout(450);
   const cut=await page.evaluate(()=>{const b=document.querySelector<HTMLElement>('[data-guide-next]');if(!b?.checkVisibility())return 'is gone';const r=b.getBoundingClientRect(),t=1;
    if(r.left<-t||r.top<-t||r.right>innerWidth+t||r.bottom>innerHeight+t)return 'is cut by the screen, '+[r.left,r.top,r.right,r.bottom].map(Math.round);
    for(let p=b.parentElement;p;p=p.parentElement)if(getComputedStyle(p).overflow!=='visible'){const c=p.getBoundingClientRect();if(r.left<c.left-t||r.top<c.top-t||r.right>c.right+t||r.bottom>c.bottom+t)return 'is cut by .'+String(p.className).split(' ').join('.')+', '+[r.top,r.bottom,c.top,c.bottom].map(Math.round);}
    for(const [x,y] of [[.5,.5],[.5,.1],[.5,.9]]){const e=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);if(!e||!b.contains(e))return 'is under '+(e?.className||e?.tagName);}return '';});
   if(cut)found.push([job,'START',width+'x'+height,'"'+next+'" '+cut].join(' · '));
  }
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);
  await page.locator('[data-guide-next]').first().click({timeout:8000}).then(()=>stops.push('pressed "'+next+'"'),()=>stops.push('could not press "'+next+'"'));
  await page.evaluate(()=>document.querySelectorAll('[data-guide-next]').forEach(e=>e.removeAttribute('data-guide-next')));
 }
 console.log('ROOM '+job+': '+stops.join(', '));
}
const CARDS=[...new Set(WORKSHOP_GROUPS.flatMap(groupJobs).map(j=>j.action))],PARTS=8;
for(let part=0;part<PARTS;part++)test('the ? has its own room in every job and Start stands whole, part '+(part+1),async({page})=>{
 const jobs=CARDS.filter((_,i)=>i%PARTS===part),found:string[]=[];test.setTimeout(jobs.length*130000);
 for(const job of jobs)await test.step(job,async()=>{
  await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,job);
  await expect.poll(()=>page.evaluate(()=>Boolean(document.querySelector('.has-overlay,#modal-root:not([hidden])')||!document.querySelector('#menu-layer')?.getClientRects().length)),{message:job+' opens',timeout:50000}).toBe(true);
  await guideRoom(page,job,found);
 });
 for(const f of found)console.log('OVERLAP '+f);expect(found,'what the ? lies on').toEqual([]);
});
/** The barrier shifts sit behind their own list, one card each. */
for(let part=0;part<3;part++)test('the ? has its own room in every barrier shift and Start stands whole, part '+(part+1),async({page})=>{
 const found:string[]=[];test.setTimeout(1100000);await seedBarrierPrerequisites(page,'full-festival');
 const open=async()=>{await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-barrier-shift');await expect(page.locator('.bc-hub')).toBeVisible({timeout:50000});};
 await open();const cards=await page.locator('.bc-hub').evaluate(h=>[...h.querySelectorAll('button[data-job],button[data-logistics-job],button[data-artic-job],button[data-bch="working-site"],button[data-bch="full-festival"]')].map(b=>{const a=[...b.attributes].find(x=>/^data-(job|logistics-job|artic-job|bch)$/.test(x.name))!;return `[${a.name}="${a.value}"]`;}));
 expect(cards.length).toBeGreaterThan(10);
 for(const card of cards.filter((_,i)=>i%3===part))await test.step(card,async()=>{
  await open();const button=page.locator('.bc-hub '+card).first();
  if(!await button.isEnabled()){console.log('ROOM '+card+': still locked');return;}
  await button.evaluate(b=>{for(let d=b.closest('details');d;d=d.parentElement?.closest('details')??null)d.open=true;(b as HTMLElement).click();});await expect(page.locator('.bc-hub-menu')).toBeHidden({timeout:50000});
  await guideRoom(page,card,found);
 });
 for(const f of found)console.log('OVERLAP '+f);expect(found,'what the ? lies on').toEqual([]);
});
/** A list of shifts: the first one shows itself at the first look, scrolls whole into view, and opens when it is pressed. */
/* A fresh browser page for each list: twenty loads in one page stopped GitHub's WebKit dead after eleven. */
for(const job of LISTS)test('the first shift of every list shows at once, scrolls into view and opens: '+job,async({page})=>{
 const found:string[]=[];test.setTimeout(WAYS.length*60000);
 // A new player every time: a shift begun at the last size would open again where it was left, without its list.
 await page.addInitScript(()=>localStorage.clear());
 for(const [width,height] of WAYS)await test.step(job+' '+width+'x'+height,async()=>{
  const where=job+' · '+width+'x'+height+' · ';await page.setViewportSize({width,height});await boot(page);await openWorkshopJob(page,job);const b=page.locator(FIRST_SHIFT[job]).first();await expect(b).toBeAttached({timeout:50000});await page.waitForTimeout(1500);
  /** How much of it is on the screen and not cut off by a panel, and whether a finger in the middle of that lands on it. */
  const look=()=>b.evaluate(e=>{const r=e.getBoundingClientRect();let top=Math.max(0,r.top),bottom=Math.min(innerHeight,r.bottom);for(let p=e.parentElement;p;p=p.parentElement)if(getComputedStyle(p).overflowY!=='visible'){const c=p.getBoundingClientRect();top=Math.max(top,c.top);bottom=Math.min(bottom,c.bottom);}const at=document.elementFromPoint(r.x+r.width/2,(top+bottom)/2);return {shows:Math.round(bottom-top),tall:Math.round(r.height),y:Math.round(r.top),hit:Boolean(at&&e.contains(at))};});
  const first=await look();console.log('LIST '+where+JSON.stringify(first));if(first.shows<16)found.push(where+'nothing of the first shift shows at the first look, it starts at '+first.y);
  await b.scrollIntoViewIfNeeded();await page.waitForTimeout(400);const then=await look();if(then.shows<then.tall-2)found.push(where+'does not scroll whole into view, '+then.shows+' of '+then.tall);if(!then.hit)found.push(where+'something lies on it');
  await b.click({timeout:8000}).catch(()=>{found.push(where+'cannot be pressed');});await expect(b).toBeHidden({timeout:50000}).catch(()=>{found.push(where+'does not open');});
 });
 for(const f of found)console.log('OVERLAP '+f);expect(found,'lists whose first shift is out of reach').toEqual([]);
});
