import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect,test,type Page} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
/** The screens after the first one. Jobs share a few layouts, so each layout has one or more jobs here. The crew's
 * own buttons take a job on, move by move. Every time the screen shows something it has not shown before, all four phone
 * sizes are measured: can a finger reach every button, is any line covered, has the ? its own room. */
test.describe.configure({retries:0});
/** The fullest screen of each job is kept here, and the last test puts them together: one sheet for each size. */
const SHOTS=join(tmpdir(),'later-screens');
const WAYS=[[390,844],[320,568],[844,390],[667,375]] as const;
type Job={name:string;/** Pressed in turn, for a job that has no crew button. */route?:string[];action?:string;card?:string;saved?:Record<string,string>};
const barrier=(name:string,card=`[data-logistics-job="${name}"]`):Job=>({name,card});
/** Safari only looks again at the jobs where Chromium found something. */
const WEBKIT=['arena-mega-exit','shield-stillage','plant-drop','rubbish-round','led-flown'];
const JOBS:readonly Job[]=[
 {...barrier('heras-3','[data-job="heras-3"]'),route:['[data-bc=pick]','[data-bay=build]','[data-plan-orientation=cross] [data-challenge=turn]','[data-bc=fit]']},barrier('arena-mega-exit'),barrier('shield-stillage'),barrier('artic-hard','[data-artic-job="artic-hard"]'),barrier('full-festival','[data-bch="full-festival"]'),
 ...['plant-drop','rubbish-round','tour-day','exhibition-crew','led-flown','chippy-crew','followspot','fizzy-pop-run','red-can-round','water-round','sort-cage-round','yellow-folding','stadium-exterior'].map(n=>({name:n,action:'open-'+n})),
 {name:'field-to-festival',action:'open-field-to-festival',saved:{'loadout.field-to-festival.v1':JSON.stringify({step:25,hardwareChecked:true,mode:'guided',manualSteps:2,crewSteps:23,untrackedSteps:0})}},
];
/** What stands on the screen now, without its numbers, so a counter going up is not a new screen. */
const look=(page:Page)=>page.evaluate(()=>{const root=[...document.querySelectorAll<HTMLElement>('#app > [role=dialog]')].at(-1)??document.body;
 const seen=[...root.querySelectorAll<HTMLElement>('button,input,p,h2,h3,small,strong,b,span')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&(e.matches('button,input')||[...e.childNodes].some(n=>n.nodeType===3&&n.nodeValue!.trim())));
 const names=[...new Set(seen.map(e=>e.tagName+'.'+String(e.className).split(' ')[0]+[...e.attributes].filter(a=>/^data-/.test(a.name)&&a.value.length<20&&!/\d/.test(a.value)).map(a=>a.name+a.value).join('')))].sort();
 return {names,words:(root.innerText??'').length,root:root.className};});
const measure=(page:Page)=>page.evaluate(()=>{
 const root=[...document.querySelectorAll<HTMLElement>('#app > [role=dialog]')].at(-1)??document.body,out:string[]=[];
 const name=(e:Element)=>e.tagName.toLowerCase()+'.'+String(e.className).trim().split(/\s+/).join('.')+' "'+((e.getAttribute('aria-label')??e.textContent)??'').trim().replace(/\s+/g,' ').slice(0,36)+'"';
 const seen=(e:Element)=>{if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;for(let p:Element|null=e;p;p=p.parentElement)if(+getComputedStyle(p).opacity<.1)return false;return true;};
 /** The part of a box that panels and the screen leave to see; `roll` is true when a finger can scroll to the rest. */
 const part=(e:Element,r:DOMRect)=>{let l=Math.max(0,r.left),t=Math.max(0,r.top),R=Math.min(innerWidth,r.right),B=Math.min(innerHeight,r.bottom),roll=false;for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(s.overflowX==='visible'&&s.overflowY==='visible')continue;const c=p.getBoundingClientRect();if(/auto|scroll/.test(s.overflowX+s.overflowY)&&(p.scrollHeight>p.clientHeight+1||p.scrollWidth>p.clientWidth+1))roll=true;l=Math.max(l,c.left);t=Math.max(t,c.top);R=Math.min(R,c.right);B=Math.min(B,c.bottom);}return {l,t,R,B,roll,w:R-l,h:B-t};};
 for(const e of root.querySelectorAll('button,input,select,a[href]')){if(!seen(e)||(e as HTMLButtonElement).disabled)continue;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)continue;const p=part(e,r);
  if(p.w<r.width-2||p.h<r.height-2){if(!p.roll)out.push('CUT '+name(e)+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));continue;}
  const at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(at&&!e.contains(at)&&!at.contains(e))out.push('NO REACH '+name(e)+' under '+name(at));else if(at&&at!==e&&at.contains(e)&&getComputedStyle(e).pointerEvents!=='none')out.push('NO REACH '+name(e)+' touch goes to '+name(at));}
 // Words: is each line's middle the top thing there? Panels that let touches through count as well.
 const all=document.createElement('style');all.textContent='#app *{pointer-events:auto!important}';document.head.append(all);
 const hides=(a:Element,x:number,y:number)=>{const s=getComputedStyle(a);if(a.matches('canvas,video')||+s.opacity<.1)return false;if(a.matches('img,svg'))return true;const c=/rgba\(.*, ([\d.]+)\)$/.exec(s.backgroundColor);if(!c||+c[1]>.3||s.backgroundImage!=='none')return true;
  return [...a.childNodes].some(k=>{if(k.nodeType!==3||!k.nodeValue!.trim())return false;const g=document.createRange();g.selectNodeContents(k);return [...g.getClientRects()].some(q=>x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom);});};
 const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 for(let n=walk.nextNode();n;n=walk.nextNode()){const e=n.parentElement!;if(!n.nodeValue?.trim()||e.closest('script,style,canvas,svg')||!seen(e))continue;const g=document.createRange();g.selectNodeContents(n);
  for(const r of g.getClientRects()){if(r.width<3||r.height<3)continue;const p=part(e,r);if(p.w<r.width-3||p.h<r.height-3){if(!p.roll)out.push('WORDS CUT '+name(e));continue;}
   for(const f of [.1,.5,.9]){const x=r.x+r.width*f,y=r.y+r.height/2;const at=document.elementsFromPoint(x,y).slice(0,12);const up=at.findIndex(a=>a===e||e.contains(a)||a.contains(e)),by=at.slice(0,up<0?at.length:up).find(a=>!a.contains(e)&&!e.closest('button')?.contains(a)&&hides(a,x,y));if(by){out.push('WORDS UNDER '+name(e)+' under '+name(by)+' ink '+[r.left,r.top,r.right,r.bottom].map(Math.round));break;}}}}
 all.remove();
 const ask=document.querySelector<HTMLElement>('.job-guide-button');if(ask&&!ask.checkVisibility())out.push('NOTE the ? is hidden');
 return [...new Set(out)];});
/** The next thing to press: the crew's own button first, then the button the job puts forward, then whatever was pressed least. */
const pick=(page:Page,times:Record<string,number>)=>page.evaluate(times=>{
 const root=[...document.querySelectorAll<HTMLElement>('#app > [role=dialog]')].at(-1);if(!root)return null;document.querySelectorAll('[data-next-press]').forEach(e=>e.removeAttribute('data-next-press'));
 const words=(b:Element)=>(b.textContent+' '+(b.getAttribute('aria-label')??'')).replace(/\s+/g,' ').trim(),label=(b:HTMLElement)=>words(b).replace(/\d+/g,'#').slice(0,44);
 const all=[...root.querySelectorAll<HTMLButtonElement>('button')].filter(b=>!b.disabled&&b.checkVisibility()&&!b.matches('.job-guide-button')&&!/restart|start again|back to|← |exit|close|leave|quit|camera|\bview\b|menu|sound|voice|music|♪|how to|speed|whole job|do it myself|i’ll do it|replay|skip|undo|remove|reset|\bcab\b|horn|shifts|full shift|see it all|overview|‹|\bjobs\b|drawing & |fly camera/i.test(words(b)));
 const rank=(b:HTMLElement)=>(/next move|crew does one|crew (does|do) it|let the crew|crew help|assist|start|begin|let’s/i.test(words(b))?0:/primary|main|\bgo\b/.test(b.className+' '+Object.values(b.dataset).join(' '))?2:4)+(times[label(b)]??0)*1.5;
 const b=all.sort((x,y)=>rank(x)-rank(y))[0];if(!b)return null;b.setAttribute('data-next-press','');return label(b);},times);
for(const job of JOBS)test('later screens of '+job.name,async({page},info)=>{
 test.skip(info.project.name==='iphone-webkit'&&!WEBKIT.includes(job.name),'nothing found in Chromium');test.setTimeout(330000);const until=Date.now()+170000,found=new Set<string>(),shown=new Set<string>(),times:Record<string,number>={};const shots:Record<string,number>={};let most=0,screens=0,turn=0;
 await page.emulateMedia({reducedMotion:'reduce'});if(job.saved)await page.addInitScript(s=>{for(const [k,v] of Object.entries(s))localStorage.setItem(k,v);},job.saved);
 if(job.card)await seedBarrierPrerequisites(page,job.name);await page.setViewportSize({width:390,height:844});await boot(page);
 if(job.card){await openWorkshopJob(page,'open-barrier-shift');await expect(page.locator('.bc-hub')).toBeVisible({timeout:60000});await page.locator('.bc-hub '+job.card).first().evaluate(b=>{for(let d=b.closest('details');d;d=d.parentElement?.closest('details')??null)d.open=true;(b as HTMLElement).click();});await expect(page.locator('.bc-hub-menu')).toBeHidden({timeout:60000});}
 else await openWorkshopJob(page,job.action!);
 await expect(page.locator('#app > [role=dialog]').last()).toBeVisible({timeout:60000});
 const trail:string[]=[];
 const home=(await look(page)).root.split(' ')[0];
 while(Date.now()<until&&screens<16){
  await page.waitForTimeout(900);const now=await look(page);if(now.root.split(' ')[0]!==home){trail.push('left for '+now.root);break;}const fresh=now.names.filter(n=>!shown.has(n)),fuller=now.words>most*1.15;
  if(fresh.length>1||fuller){most=Math.max(most,now.words);now.names.forEach(n=>shown.add(n));screens++;trail.push('#'+screens);
   for(const [width,height] of WAYS){await page.setViewportSize({width,height});await page.waitForTimeout(400);const size=width+'x'+height,hits=await measure(page),real=hits.filter(h=>!h.startsWith('NOTE'));
    for(const hit of hits){found.add(size+' · '+hit+' · #'+screens);console.log('NOW '+job.name+' · '+size+' · '+hit+' · #'+screens);}
    if(real.length&&(shots[size]=(shots[size]??0)+1)<=4){mkdirSync(SHOTS,{recursive:true});writeFileSync(join(SHOTS,size+'_'+job.name+' screen '+screens+'.jpg'),await page.screenshot({type:'jpeg',quality:72}));}}
   await page.setViewportSize({width:390,height:844});await page.waitForTimeout(250);}
  const way=job.route;let gone=false;
  if(way){for(let i=0;i<way.length&&!gone;i++){const s=way[(turn+i)%way.length]!,b=page.locator(s).first();if(await b.isVisible()&&await b.isEnabled()){await b.click({timeout:5000}).then(()=>{trail.push(s);gone=true;},()=>undefined);turn=(turn+i+1)%way.length;}}}
  if(gone)continue;
  const next=await pick(page,times);if(!next){if(trail.at(-1)!=='wait')trail.push('wait');continue;}
  const held=(times[next]??0)>1;times[next]=(times[next]??0)+1;trail.push(next);
  await page.locator('[data-next-press]').first().click({timeout:5000,...(held?{delay:2500}:{})}).catch(()=>trail.push('(not pressed)'));
 }
 console.log('TRAIL '+job.name+': '+trail.join(' > ').slice(0,3000));
 // The same fault on many screens is one fault: keep the first screen it was on.
 const once=new Map<string,string>();for(const f of found){const key=f.replace(/ · #\d+$/,'').replace(/\d+(?=[^x]*$)/g,'#');if(!once.has(key))once.set(key,f);}
 for(const f of once.values())console.log('LATER '+job.name+' · '+f);
 /* What is found is told, not failed: this measures. */expect(screens,'screens seen').toBeGreaterThan(0);
});
test('later screens of all, one sheet for each size',async({page},info)=>{
 test.setTimeout(180000);mkdirSync(SHOTS,{recursive:true});const files=readdirSync(SHOTS).sort();
 for(const [width,height] of WAYS){const mine=files.filter(f=>f.startsWith(width+'x'+height+'_'));if(!mine.length)continue;const across=width>height?3:5,w=width>height?560:320;
  await page.setViewportSize({width:across*(w+12)+12,height:900});
  await page.setContent('<body style="margin:12px;background:#222;color:#fff;font:16px sans-serif;display:grid;grid-template-columns:repeat('+across+','+w+'px);gap:12px">'+mine.map(f=>'<figure style="margin:0"><figcaption>'+f.replace(/^.*_|\.jpg$/g,'')+'</figcaption><img style="width:100%" src="data:image/jpeg;base64,'+readFileSync(join(SHOTS,f)).toString('base64')+'"></figure>').join('')+'</body>');
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  await info.attach('sheet-'+width+'x'+height,{body:await page.screenshot({type:'jpeg',quality:78,fullPage:true}),contentType:'image/jpeg'});}
});
