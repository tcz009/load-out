import {expect,type Locator,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {initialDrone} from '../../src/drone/drone-state';
import {initialPontoon} from '../../src/pontoon/pontoon-state';
import {STADIUM_KEY,initialStadium,movePitch,pitchAction} from '../../src/stadium/stadium-changeover-state';
/* Tommy, 2 January: "We wanna see as much of the screen as possible". The jobs that had their controls in a panel beside the
 * picture: while you work the picture is the whole screen and the controls stand on it. A picture of every moment is kept. */
const BEFORE=false,SIZES=[[390,844],[844,390],[320,568],[667,375],[568,320]] as const,LONG={timeout:120000};
type Moment={name:string;save?:[string,object][];go?(s:Locator,p:Page):Promise<unknown>;/** the panel stays as it was */solid?:boolean};
type Job={name:string;open:string;root:string;ready:string;moments:Moment[]};
const pitch=()=>{let s=initialStadium();for(let i=0;i<20;i++){const p=pitchAction(s);if(!p)break;s=movePitch(s,p.id);}return s;};
const pyro={version:1,stage:'setup',done:[],cue:0,byHand:0,mistakes:0,lit:0,ending:null,hands:true,bang:0,bumps:0,onTime:0},river={version:1,done:[],cue:0,byHand:0,mistakes:0};
const toilet={version:1,shift:1,stage:'blocks',done:[],at:{},finished:[],hands:true,byHand:0,bang:0,knocks:0,over:0,turned:0},rubbish={version:1,shift:1,stage:'bags',done:[],at:null,finished:[],stars:{},hands:true,byHand:0,bang:0,knocks:0,spills:0,slams:0,seconds:0};
const PK='loadout-stadium-pyro-v1',RK='loadout-nye-riverside-v1',venue=(step:number)=>{const r={family:'stadium',seed:20261222,step};return ['loadout.venue-takeover.v1',{active:r,layouts:[r]}] as [string,object];};
const is=(a:string,v:string|RegExp)=>(s:Locator)=>expect(s).toHaveAttribute(a,v,LONG);
const JOBS:Job[]=[
 {name:'Drone Show',open:'open-drone-crew',root:'.drone-job',ready:'.drone-view[data-kit=glb]',moments:[{name:'case',go:s=>s.locator('[data-drone-action=select]').first().click()},{name:'show',save:[['loadout-drone-show-v1',{...initialDrone(),phase:'show',stock:Array(6).fill('ready'),cue:1}]]}]},
 {name:'Riverside',open:'open-nye-riverside',root:'.rv-job',ready:'[data-ready=true]',moments:[{name:'kit',save:[[RK,{...river,stage:'flames'}]]},{name:'desk',save:[[RK,{...river,stage:'midnight'}]]},{name:'show',save:[[RK,{...river,stage:'show'}]]}]},
 {name:'Stadium Pyro',open:'open-stadium-pyro',root:'.sp-job',ready:'[data-ready=true]',moments:[{name:'hands',save:[[PK,pyro]],go:is('data-hands','push')},{name:'watch',save:[[PK,{...pyro,hands:false}]]},{name:'desk',save:[[PK,{...pyro,stage:'walk-out'}]]}]},
 {name:'Pontoon',open:'open-pontoon-crew',root:'.pontoon-job',ready:'[data-ready=true]',moments:[{name:'plan',save:[['loadout-pontoon-crew-v1',{...initialPontoon(),phase:'platform',stock:[...Array(2).fill('built'),...Array(9).fill('shore')]}]]},{name:'strike',save:[['loadout-pontoon-crew-v1',{...initialPontoon(),phase:'strike',stock:Array(11).fill('built')}]]}]},
 {name:'Rubbish on foot',open:'open-rubbish-round',root:'.rr-job',ready:'[data-ready=true]',moments:[{name:'bag',save:[['loadout-rubbish-round-v1',rubbish]],go:is('data-hands','walk')}]},
 {name:'Toilets on foot',open:'open-toilet-compound',root:'.tc-job',ready:'[data-ready=true]',moments:[{name:'carry',save:[['loadout-toilet-compound-v1',toilet]],go:is('data-hands',/^(?!wait|watch)/)},{name:'watch',save:[['loadout-toilet-compound-v1',{...toilet,hands:false}]]}]},
 {name:'Stadium Changeover',open:'open-stadium-changeover',root:'.stadium-job',ready:'[data-ready=true]',moments:[{name:'pitch'},{name:'board',save:[[STADIUM_KEY,pitch()]],go:s=>s.locator('[data-stadium=stock]').first().click()}]},
 {name:'Full Shift',open:'open-tour-day',root:'.tour-job',ready:'[data-ready=true]',moments:[{name:'rig',go:s=>s.locator('[data-tour-action=select]').first().click()}]},
 {name:'Own Your Event',open:'open-own-event',root:'.ce-job',ready:'[data-ready=true]',moments:[{name:'build',solid:true},{name:'show',go:async s=>{for(let i=0;i<3;i++){await s.locator('[data-ce-action=guide]').click();await s.locator('[data-ce-action=confirm-target]').click();await expect(s).toHaveAttribute('data-busy','false',LONG);}await s.locator('[data-ce-action=go]').click();await expect(s).toHaveAttribute('data-running','true',LONG);}}]},
 {name:'Event Takeover',open:'open-venue-takeover',root:'[data-testid=venue-takeover]',ready:'[data-ready=true]',moments:[{name:'pick',save:[venue(4)]},{name:'drive',save:[venue(1)],go:async s=>{await s.locator('[data-vt=pick][data-id=flooring-heavy-pallet-loaded]').click();await expect(s.locator('.vt-drive')).toBeVisible();}}]},
];
/** What cannot be touched, is too small, lies on something else or leaves the screen; and whether the picture is all of it. */
const faults=(s:Locator)=>s.evaluate(root=>{
 const out:string[]=[],seen=(e:Element)=>e.getClientRects().length>0&&e.checkVisibility({checkVisibilityCSS:true}),name=(e:Element)=>(e.getAttribute('aria-label')??e.textContent??'').trim().slice(0,26)||e.className,view=root.querySelector('.vt-view')!.getBoundingClientRect();
 if(Math.abs(view.x)>1||Math.abs(view.y)>1||Math.abs(view.width-innerWidth)>1||Math.abs(view.height-innerHeight)>1)out.push('the picture is only '+[view.x,view.y,view.width,view.height].map(Math.round));
 // A long list rolls: only what shows of it counts.
 const cut=(e:Element)=>{const r=e.getBoundingClientRect();let b={x:r.x,y:r.y,r:r.right,b:r.bottom};for(let p=e.parentElement;p&&p!==root;p=p.parentElement)if(/auto|scroll/.test(getComputedStyle(p).overflowY)){const q=p.getBoundingClientRect();b={x:Math.max(b.x,q.x),y:Math.max(b.y,q.y),r:Math.min(b.r,q.right),b:Math.min(b.b,q.bottom)};}return b;};
 const all=[...root.querySelectorAll('button:not(.rv-mark),select,.sp-stick')].filter(seen).map(e=>({e,n:name(e),b:cut(e),r:e.getBoundingClientRect()})).filter(a=>a.b.r>a.b.x+1&&a.b.b>a.b.y+1);
 all.forEach((a,i)=>{if(a.b.x<-.5||a.b.y<-.5||a.b.r>innerWidth+.5||a.b.b>innerHeight+.5)out.push(a.n+' leaves the screen');if(Math.min(a.r.width,a.r.height)<43.5)out.push(a.n+' only '+Math.round(a.r.width)+'x'+Math.round(a.r.height));
  for(const c of all.slice(i+1))if(Math.min(a.b.r,c.b.r)-Math.max(a.b.x,c.b.x)>.5&&Math.min(a.b.b,c.b.b)-Math.max(a.b.y,c.b.y)>.5)out.push(a.n+' lies on '+c.n);});
 // The numbers to tap stand in the clear part.
 for(const m of [...root.querySelectorAll('.rv-mark')].filter(seen)){const r=m.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(at&&!m.contains(at)&&!at.closest('.rv-mark'))out.push('number '+name(m)+' under '+(at.className||at.tagName));}
 // So does what the camera is on.
 const c=(root as HTMLElement).dataset.clear?.split(',').map(Number);if(!c)out.push('no clear part');else{if(c[2]<150||c[3]<110)out.push('the clear part is only '+c);for(const a of all)if(!a.e.closest('.vt-view')&&Math.min(a.b.r,c[0]+c[2])-Math.max(a.b.x,c[0])>1&&Math.min(a.b.b,c[1]+c[3])-Math.max(a.b.y,c[1])>1)out.push(a.n+' stands in the clear part');}
 return [...new Set(out)];
});
/** With Crew pressed its three buttons take a finger, and lie on nothing else. */
const crewOut=async(s:Locator)=>{const crew=s.locator('.glass-crew');if(!await crew.isVisible()||await s.getAttribute('data-crew-open')==='true')return [];await crew.click();
 const bad=await s.evaluate(root=>{const out:string[]=[],box=(e:Element)=>e.getBoundingClientRect(),all=[...root.querySelectorAll('button:not(.rv-mark),.sp-stick')].filter(e=>e.checkVisibility({checkVisibilityCSS:true})&&box(e).width>0),crew=all.filter(e=>e.matches('.crew-bar button,.pt-crew button')&&!(e as HTMLButtonElement).disabled);if(!crew.length)out.push('Crew opens nothing');
  for(const e of crew){const r=box(e),n=(e.textContent??'').trim().slice(0,20),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!at||!e.contains(at))out.push(n+' cannot be pressed, '+(at?.className||at?.tagName)+' is there');if(Math.min(r.width,r.height)<43.5)out.push(n+' only '+Math.round(r.width)+'x'+Math.round(r.height));
   for(const o of all){const q=box(o);if(o!==e&&Math.min(r.right,q.right)-Math.max(r.x,q.x)>1&&Math.min(r.bottom,q.bottom)-Math.max(r.y,q.y)>1)out.push(n+' lies on '+((o.textContent??'').trim().slice(0,20)||o.className));}}
  return out.map(f=>'crew open, '+f);});await crew.click({timeout:5000}).catch(()=>{});return [...new Set(bad)];};
/** The part with no controls on it must show something: an empty canvas is one flat colour. */
export const EMPTY=.8;/* real ones reached .70, empty ones began at .85 */
const empty=async(s:Locator,shot:Buffer)=>{const flat=await s.evaluate(async(root,b64)=>{const view=root.querySelector<HTMLElement>('.vt-view')!,v=view.getBoundingClientRect(),c=view.dataset.clear?.split(',').map(Number)??[0,0,v.width,v.height];
  const map=await createImageBitmap(new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))])),k=map.width/innerWidth,cv=document.createElement('canvas');cv.width=map.width;cv.height=map.height;const g=cv.getContext('2d')!;g.drawImage(map,0,0);
  const d=g.getImageData(Math.round((v.x+c[0])*k),Math.round((v.y+c[1])*k),Math.max(1,Math.round(c[2]*k)),Math.max(1,Math.round(c[3]*k))).data,mid=[0,1,2].map(i=>{const a:number[]=[];for(let p=i;p<d.length;p+=16)a.push(d[p]);return a.sort((x,y)=>x-y)[a.length>>1];});
  let same=0,n=0;for(let p=0;p<d.length;p+=16){n++;if(Math.abs(d[p]-mid[0])<4&&Math.abs(d[p+1]-mid[1])<4&&Math.abs(d[p+2]-mid[2])<4)same++;}return same/n;},shot.toString('base64'));return flat>EMPTY?['the picture is empty, '+Math.round(flat*100)+'% of it is one colour']:[];};
/** Each spec names its own tests: GitHub's list of every test only finds those that stand in a spec file. */
export const look=(name:string)=>{const job=JOBS.find(j=>j.name===name)!;return async({page}:{page:Page},info:TestInfo)=>{
 info.setTimeout(600000);const bad:string[]=[],errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateMedia({reducedMotion:'reduce'});
 for(const m of job.moments){
  await page.setViewportSize({width:390,height:844});await boot(page,{folded:true});await page.evaluate(all=>{for(const [k,v] of all)localStorage.setItem(k,JSON.stringify(v));},m.save??[]);await openWorkshopJob(page,job.open);
  const s=page.locator(job.root).first();await expect(s).toBeVisible(LONG);await expect(job.ready.startsWith('.')?page.locator(job.ready):page.locator(job.root+job.ready)).toBeVisible(LONG);await m.go?.(s,page);
  if(!m.solid&&!BEFORE)await expect(s).toHaveAttribute('data-words','small',{timeout:20000});await page.waitForTimeout(1500);
  for(const [w,h] of SIZES){await page.setViewportSize({width:w,height:h});await page.waitForTimeout(900);/* a slow machine: the page has laid itself out and drawn */await page.evaluate(()=>new Promise<void>(done=>{let n=4;const tick=()=>n--?requestAnimationFrame(tick):done();tick();}));await page.waitForTimeout(300);
   const path=info.outputPath([job.name,m.name,w+'x'+h].join('_').replace(/ /g,'-')+'.jpg');const shot=await page.screenshot({path,type:'jpeg',quality:85});await info.attach(m.name+' '+w+'x'+h,{path,contentType:'image/jpeg'});
   if(!BEFORE)for(const f of await empty(s,shot))bad.push(m.name+' '+w+'x'+h+': '+f);
   if(!BEFORE&&!m.solid)for(const f of [...await faults(s),...await crewOut(s)])bad.push(m.name+' '+w+'x'+h+': '+f);}
 }
 for(const b of bad)console.log('FAULT '+job.name+' '+b);expect(bad).toEqual([]);expect(errors).toEqual([]);
};};
