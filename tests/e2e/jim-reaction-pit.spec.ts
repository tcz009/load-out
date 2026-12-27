import {test,expect} from '@playwright/test';
import {createHash} from 'node:crypto';
import {writeFileSync,readFileSync} from 'node:fs';
import {boot,openWorkshopJob} from './helpers';
const approved=JSON.parse(readFileSync(new URL('../../docs/review/jim-reactive-recordings-20261225.json',import.meta.url),'utf8')) as {takes:{event:string;caption:string;file:string;sha256Mastered:string}[]};

// Only the software-cloud runner has a longer wall-clock wait budget.
// The physical simulation, controls and all contact/audio assertions are unchanged.
const cloudWall=process.env.LOADOUT_QA_SOFTWARE_RENDERER==='1'?3:1;
test.use({serviceWorkers:'block',viewport:{width:390,height:844}});
test('real Pit Team cab hands and authentic Jim collision reaction coexist without capturing controls',async({page},info)=>{
 test.setTimeout(270000*cloudWall);
 const errors:string[]=[],audioResponses:{url:string;status:number}[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().includes('/audio/packs/gaffer/reactions/'))audioResponses.push({url:r.url(),status:r.status()});});
 // Observe the real HTML media element without modifying its playback, source or timing.
 await page.addInitScript(()=>{const w=window as any;w.reactionMedia=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(...a){if(this.src.includes('/audio/packs/gaffer/reactions/')){const src=this.src,x={src,started:false,progress:0,ended:false};w.reactionMedia.push(x);this.addEventListener('playing',()=>{if(this.src===src)x.started=true;},{once:true});this.addEventListener('timeupdate',()=>{if(this.src===src)x.progress=Math.max(x.progress,this.currentTime);});this.addEventListener('ended',()=>{if(this.src===src)x.ended=true;},{once:true});}return play.apply(this,a);};});
 await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('[data-logistics-job="pit-stillage"]').click();const shift=page.locator('.pit-team');await expect(shift).toHaveAttribute('data-rendered','true',{timeout:45000*cloudWall});await expect(shift).toHaveAttribute('data-phase','delivery');await expect(shift).toHaveAttribute('data-truck','ready',{timeout:90000*cloudWall});
 const operator=()=>shift.evaluate(el=>JSON.parse((el as HTMLElement).dataset.operator!));
 await shift.locator('[data-pt=view]').click();await expect(shift.locator('[data-pt=view]')).toContainText('CAB');
 await page.waitForFunction(()=>{const q=JSON.parse(document.querySelector<HTMLElement>('.pit-team')!.dataset.operator!);return q?.headVisible===false&&!q.bodyVisible&&!q.legsVisible&&q.leftGripError<.003;},null,{timeout:15000*cloudWall});
 const idleHands=await operator();expect(idleHands.movedTriangles).toBe(228);await page.screenshot({path:info.outputPath('pit-cab-idle-hands.png')});
 try{await page.keyboard.down('t');await page.waitForFunction(()=>{const q=JSON.parse(document.querySelector<HTMLElement>('.pit-team')!.dataset.operator!);return q?.active==='tilt'&&q.reach>.95&&q.rightGripError<.015;},null,{timeout:20000*cloudWall});}finally{await page.keyboard.up('t');}
 await page.waitForFunction(()=>{const q=JSON.parse(document.querySelector<HTMLElement>('.pit-team')!.dataset.operator!);return q?.active===null&&q.reach<.003;},null,{timeout:15000*cloudWall});const returnedHands=await operator();expect(returnedHands.rightGripError).toBeLessThan(.003);
 const audio=()=>page.evaluate(()=>((window as any).__loadoutAudioDebug()).voice);
 await page.waitForFunction(()=>(window as any).__loadoutAudioDebug?.().voice.busy===false,null,{timeout:45000*cloudWall});const before=await audio();
 const start=await shift.getAttribute('data-fork'),first=await shift.locator('.pt-step').innerText();
 await page.keyboard.down('w');let observed:any=null;
 try{await page.waitForFunction(()=>((window as any).__loadoutAudioDebug?.().voice.currentEvent??'').startsWith('gaffer.reaction.'),null,{timeout:90000*cloudWall});observed=await audio();await expect(shift.locator('.pt-voice')).toBeVisible();const warning=await shift.locator('.pt-step').innerText(),hit=await shift.getAttribute('data-fork');
  const collisionHands=await operator();expect(collisionHands).toMatchObject({headVisible:false,bodyVisible:false,legsVisible:false,movedTriangles:228,active:null});expect(collisionHands.leftGripError).toBeLessThan(.003);expect(collisionHands.rightGripError).toBeLessThan(.003);const cue=approved.takes.find(x=>x.event===observed.currentEvent)!;expect(cue).toBeTruthy();expect(observed.currentCaption).toBe(cue.caption);expect(observed.currentFile).toBe('reactions/'+cue.file);expect(observed.textOnly).toBe(false);expect(observed.fallback).toBe('none');expect(warning).not.toBe(first);expect(warning).toMatch(/Mind that|site limit|Back off/);
  expect(Math.hypot(...hit!.split(',').slice(0,2).map((x,i)=>Number(x)-Number(start!.split(',')[i])))).toBeGreaterThan(.5);
  await expect.poll(()=>page.evaluate(()=>((window as any).reactionMedia as any[]).some(x=>x.started&&x.progress>.5)),{timeout:8000*cloudWall}).toBe(true);
  const layout=await shift.evaluate(el=>{const voice=el.querySelector('.pt-voice')!,r=voice.getBoundingClientRect(),selector=['.pt-stick','[data-pt-hold="up"]','[data-pt-hold="down"]','[data-pt-hold="tilt-back"]','[data-pt-hold="shift-left"]'];return {pointerEvents:getComputedStyle(el.querySelector('.pt-top')!).pointerEvents,voiceBottom:r.bottom,controls:selector.flatMap(s=>{const a=el.querySelector(s);if(!a)return [];const b=a.getBoundingClientRect(),t=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return [{selector:s,top:b.top,hit:t===a||a.contains(t)}];})};});
  expect(layout.pointerEvents).toBe('none');expect(layout.controls.length).toBeGreaterThanOrEqual(3);expect(layout.controls.every(c=>c.hit&&layout.voiceBottom<=c.top)).toBe(true);
  await page.screenshot({path:info.outputPath('pit-jim-authentic-collision.png')});
  await page.waitForTimeout(700);await page.keyboard.up('w');const backedStart=await shift.getAttribute('data-fork');await page.keyboard.down('s');await expect.poll(async()=>{const s=(await shift.getAttribute('data-fork'))!.split(',').map(Number);return Math.hypot(s[0]-Number(backedStart!.split(',')[0]),s[1]-Number(backedStart!.split(',')[1]));},{timeout:10000*cloudWall}).toBeGreaterThan(.2);await page.keyboard.up('s');
  await expect.poll(()=>page.evaluate(()=>((window as any).reactionMedia as any[]).some(x=>x.ended&&x.progress>1)),{timeout:12000*cloudWall}).toBe(true);
  const media=await page.evaluate(()=>(window as any).reactionMedia);expect(media).toHaveLength(1);const after=await audio();expect(after.deliveries).toBe(before.deliveries+1);expect(after.errors).toBe(before.errors);expect(after.fallbacks).toBe(before.fallbacks);expect(after.auditions).toBe(before.auditions);expect(errors).toEqual([]);
  const file=await page.request.get(new URL('audio/packs/gaffer/reactions/'+cue.file,page.url()).href);expect(file.ok()).toBe(true);const actualSha=createHash('sha256').update(await file.body()).digest('hex');expect(actualSha).toBe(cue.sha256Mastered);expect(audioResponses.some(x=>x.url.endsWith(cue.file)&&[200,206].includes(x.status))).toBe(true);
  writeFileSync(info.outputPath('pit-jim-authentic-proof.json'),JSON.stringify({fixture:'fresh normal Pit Team from Workshop menu, actual cab and T lever followed by native collision, mobile portrait Chrome emulation; no state injection',idleHands,returnedHands,collisionHands,start,hit,warning,cue,before,observed,after,layout,media,audioResponses,actualSha,errors},null,2));
 }finally{await page.keyboard.up('w');await page.keyboard.up('s');}
});
