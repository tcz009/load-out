import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {boot,clipTheFence,openWorkshopJob} from './helpers';
import {BARRIER_PROGRESS_KEY} from '../../src/barrier/barrier-progression';

test('beginner Heras inventory: one worker carries three actual separate feet then two seated native panels',async({page},info)=>{
 test.setTimeout(480000);await page.emulateMedia({reducedMotion:'no-preference'});
 const errors:string[]=[],http:string[]=[],media:string[]=[],trace:any[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());if(/gaffer\.barrier\.heras_(intro|done)\.mp3/.test(r.url()))media.push(r.status()+' '+r.url());});
 await boot(page);await page.evaluate(()=>{const samples:any[]=[];(window as any).__herasVoiceProof=samples;setInterval(()=>{const v=(window as any).__loadout?.audio?.getVoiceState?.();if(v?.active&&!v.textOnly&&/^gaffer\.barrier\.heras_(intro|done)$/.test(v.currentEvent??'')&&!samples.some(s=>s.currentEvent===v.currentEvent))samples.push(v);},80);});await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),card=hub.locator('[data-job=heras]'),shift=hub.locator('.bc-shift');
 await card.tap();await expect(shift).toHaveAttribute('data-heras-inventory-art','canonical-procedural');await expect(shift).toHaveAttribute('data-stock-count','5');await expect(shift).toHaveAttribute('data-crew-count','1');
 // Read-only actual animation observer: use the real rendered native roots,
 // not authored target positions, and don't drive/teleport the crew.
 await page.evaluate(()=>{
  const proof={frames:0,heldFrames:0,inventoryOverlapFrames:0,intendedSocketContactFrames:0,actorTeleportEvents:0,maxActorStep:0,maxHeldStep:0,examples:[] as any[],intendedSocketContacts:[] as any[]};
  (window as any).__herasContinuityProof=proof;
  let prior:{id:string;t:number;actor:number[];held:number[]}|null=null;
  const axes=(yaw:number)=>[[Math.cos(yaw),-Math.sin(yaw)],[Math.sin(yaw),Math.cos(yaw)]];
  const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1];
  const footprint=(root:any)=>{const spec=root?.userData?.herasInventoryContact;return spec?{x:root.position.x,y:root.position.y,z:root.position.z,yaw:root.rotation.y,w:spec.width,d:spec.depth,h:spec.height,asset:spec.assetId,id:root.userData.herasInstanceId}:null;};
  const overlap=(a:any,b:any)=>{
   if(Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)<=.01)return false;
   const aa=axes(a.yaw),bb=axes(b.yaw),delta=[a.x-b.x,a.z-b.z];
   for(const axis of [...aa,...bb]){
    const ra=a.w/2*Math.abs(dot(axis,aa[0]))+a.d/2*Math.abs(dot(axis,aa[1]));
    const rb=b.w/2*Math.abs(dot(axis,bb[0]))+b.d/2*Math.abs(dot(axis,bb[1]));
    if(Math.abs(dot(axis,delta))>=ra+rb-.008)return false;
   }
   return true;
  };
  const point=(o:any)=>[o.position.x,o.position.y,o.position.z],dist=(a:number[],b:number[])=>Math.hypot(...a.map((n,i)=>n-b[i]));
  const sample=(t:number)=>{
   const job=(window as any).__loadout?.barrierShift?.active,move=job?.move,actor=job?.crew?.actors?.[0]?.root,held=move?.panel,a=footprint(held);
   if(job?.canonicalHeras&&move?.solo&&actor&&a){
    proof.frames++;const phase=move.solo.phase,ap=point(actor),hp=point(held);
    if(prior&&prior.id===a.id){
     const step=dist(ap,prior.actor),kit=dist(hp,prior.held),dt=Math.max(.001,(t-prior.t)/1000);
     proof.maxActorStep=Math.max(proof.maxActorStep,step);proof.maxHeldStep=Math.max(proof.maxHeldStep,kit);
     if(step>4.8*dt+.15)proof.actorTeleportEvents++;
    }
    prior={id:a.id,t,actor:ap,held:hp};
    if(['lift','carry','setdown'].includes(phase)){
     proof.heldFrames++;
     for(const root of job.stack??[]){if(root===held)continue;const b=footprint(root);if(!b)continue;
      if(!overlap(a,b))continue;
      // Actual open socket insertion/withdrawal is intentional contact, not
      // a plane crossing a solid. Only exempt a known panel tip within a
      // matching native bore's horizontal clearance and vertical depth.
      // Never exempt ordinary carry, unrelated feet, or panel-panel overlap.
      if((phase==='setdown'||(phase==='lift'&&move.reverse))&&a.asset==='heras_fence'&&b.asset==='fence_foot'){
       const pc=held.userData.herasInventoryContact,fc=root.userData.herasInventoryContact;
       const world=(o:any,p:number[])=>{const c=Math.cos(o.rotation.y),s=Math.sin(o.rotation.y);return [o.position.x+p[0]*c+p[2]*s,o.position.y+p[1],o.position.z-p[0]*s+p[2]*c];};
       const tolerance=Math.min(.012,Math.max(.003,fc.socketRadius-a.d/2+.002));
       const match=pc.posts.flatMap((p:number[],pi:number)=>fc.sockets.map((q:number[],si:number)=>{const post=world(held,p),hole=world(root,q);return {post:pi,socket:si,horizontal:Math.hypot(post[0]-hole[0],post[2]-hole[2]),insertion:hole[1]-post[1]};})).find((v:any)=>v.horizontal<=tolerance&&v.insertion>=-.012&&v.insertion<=fc.socketDepth+.005);
       if(match){proof.intendedSocketContactFrames++;if(proof.intendedSocketContacts.length<30)proof.intendedSocketContacts.push({phase,reverse:move.reverse,panel:a.id,foot:b.id,tolerance,...match});continue;}
      }
      proof.inventoryOverlapFrames++;if(proof.examples.length<15)proof.examples.push({phase,a,b});
     }
    }
   }else prior=null;
   requestAnimationFrame(sample);
  };requestAnimationFrame(sample);
 });
 const voice=()=>page.evaluate(()=>(window as any).__loadout.audio.getVoiceState()),voiceEvidence:any[]=[];
 await expect.poll(async()=>{const v=await voice();return v.currentEvent==='gaffer.barrier.heras_intro'&&v.active&&!v.textOnly;},{timeout:8000}).toBe(true);voiceEvidence.push(await voice());
 const identities=JSON.parse((await shift.getAttribute('data-heras-inventory-ids'))!);expect(identities).toHaveLength(5);expect(new Set(identities.map((x:any)=>x.id)).size).toBe(5);
 expect(identities.filter((x:any)=>x.asset==='fence_foot')).toHaveLength(3);expect(identities.filter((x:any)=>x.asset==='heras_fence')).toHaveLength(2);expect(identities.every((x:any)=>x.source==='native-equipment-model'&&x.mesh)).toBe(true);
 const count=async()=>({stock:JSON.parse((await shift.getAttribute('data-heras-stock'))!),fitted:JSON.parse((await shift.getAttribute('data-heras-fitted'))!),held:await shift.getAttribute('data-heras-held')});
 const snap=async(label:string)=>{const data=await shift.evaluate((el,label)=>({label,dataset:{...(el as HTMLElement).dataset},comms:el.querySelector('[data-testid=barrier-comms]')?.textContent,overflow:document.documentElement.scrollWidth>innerWidth}),label);trace.push(data);writeFileSync(info.outputPath('trace-partial.json'),JSON.stringify({identities,trace,voiceEvidence,media,errors,http},null,2));await page.screenshot({path:info.outputPath(label+'.png')});return data;};
 expect(await count()).toMatchObject({stock:{feet:3,panels:2},fitted:{feet:0,panels:0},held:''});
 await shift.locator('[data-bc=camera]').tap();await expect(shift).toHaveAttribute('data-crew-in-frame','1');await snap('native-inventory-stock-3-feet-2-panels');
 for(let i=0;i<5;i++){
  const kind=i<3?'foot':'heras',asset=i<3?'fence_foot':'heras_fence';
  await shift.locator('[data-bc=pick]').tap();await shift.locator('[data-bc=fit]').tap();
  await expect(shift).toHaveAttribute('data-heras-held',asset);await expect(shift).toHaveAttribute('data-solo-kit',kind);await expect(shift).toHaveAttribute('data-crew-count','1');
  if(i===0||i===3){
   await page.waitForFunction(({kind})=>{const el=document.querySelector<HTMLElement>('.bc-shift');return el?.dataset.soloKit===kind&&el.dataset.soloGripActive==='true'&&el.dataset.crewAction==='Carry piece'&&Number(el.dataset.crewTravel)>35&&Number(el.dataset.crewTravel)<86;},{kind},{timeout:45000});
   await expect(shift).toHaveAttribute('data-crew-in-frame','1');await snap(kind==='foot'?'native-one-man-foot-carry':'native-one-man-panel-carry');
  }
  await expect(shift).toHaveAttribute('data-placed',String(i+1),{timeout:55000});
  expect(await count()).toEqual({stock:{feet:Math.max(0,2-i),panels:i<3?2:4-i},fitted:{feet:Math.min(3,i+1),panels:Math.max(0,i-2)},held:''});
  expect(Number(await shift.getAttribute('data-solo-grip-samples'))).toBeGreaterThan(0);
  expect(Number(await shift.getAttribute('data-heras-wrist-max-error'))).toBeLessThan(.006);
  expect(Number(await shift.getAttribute('data-solo-grip-max-error'))).toBeLessThan(.01);
  expect(Number(await shift.getAttribute('data-solo-min-body-clearance'))).toBeGreaterThan(.30);
  expect(Number(await shift.getAttribute('data-pedestrian-violations'))).toBe(0);
  const posts=Math.max(0,i-2)*2;await expect(shift).toHaveAttribute('data-heras-seated-posts',String(posts));await expect(shift).toHaveAttribute('data-heras-distinct-sockets',String(posts));
  if(posts){expect(Number(await shift.getAttribute('data-heras-seat-max-error'))).toBeLessThan(.012);expect(Number(await shift.getAttribute('data-heras-seat-min-depth'))).toBeGreaterThan(.02);}
  if(i===2||i===3){await shift.locator('[data-bc=camera]').tap();await snap(i===2?'native-all-three-independent-feet':'native-first-panel-two-real-seats');await shift.locator('[data-bc=camera]').tap();}
  else if(i!==4)await snap('native-installed-'+(i+1));
  if(i===3){
   // Exercise the existing reversible single-panel control once, with the
   // second panel still on the rack. No additional stock or new job.
   await shift.locator('[data-bc=undo]').tap();await expect(shift).toHaveAttribute('data-heras-held','heras_fence');
   await expect(shift).toHaveAttribute('data-placed','3',{timeout:60000});
   expect(await count()).toEqual({stock:{feet:0,panels:2},fitted:{feet:3,panels:0},held:''});
   await expect(shift).toHaveAttribute('data-heras-seated-posts','0');await snap('native-undo-panel-returned-with-feet-untouched');
   await shift.locator('[data-bc=pick]').tap();await shift.locator('[data-bc=fit]').tap();await expect(shift).toHaveAttribute('data-placed','4',{timeout:60000});
   await expect(shift).toHaveAttribute('data-heras-seated-posts','2');expect(Number(await shift.getAttribute('data-heras-wrist-max-error'))).toBeLessThan(.006);
   await snap('native-redo-first-panel-seated');
  }
 }
 await clipTheFence(shift,1);
 await expect(shift).toHaveAttribute('data-phase','open');await expect(shift).toContainText('THIS SIDE IS DONE');await expect(shift).toHaveAttribute('data-heras-seated-posts','4');await expect(shift).toHaveAttribute('data-heras-distinct-sockets','4');
 await expect.poll(()=>page.evaluate(()=>((window as any).__herasVoiceProof??[]).some((v:any)=>v.currentEvent==='gaffer.barrier.heras_done'&&v.active&&!v.textOnly)),{timeout:8000}).toBe(true);voiceEvidence.push(...(await page.evaluate(()=>((window as any).__herasVoiceProof??[]).filter((v:any)=>v.currentEvent==='gaffer.barrier.heras_done'))));
 await snap('native-heras-complete-close-all-feet');const continuity=await page.evaluate(()=>(window as any).__herasContinuityProof);writeFileSync(info.outputPath('actual-motion-continuity.json'),JSON.stringify(continuity,null,2));expect(continuity.frames).toBeGreaterThan(40);expect(continuity.heldFrames).toBeGreaterThan(20);expect(continuity.intendedSocketContactFrames).toBeGreaterThan(0);expect(continuity.inventoryOverlapFrames).toBe(0);expect(continuity.actorTeleportEvents).toBe(0);await shift.locator('[data-bc=camera]').tap();await snap('native-heras-complete-site-view');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await shift.locator('[data-bc=exit]').tap();await expect(card).toContainText('COMPLETE');await expect(hub.locator('[data-job=heras-2]')).toBeEnabled();
 expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),BARRIER_PROGRESS_KEY)).toEqual(['heras']);
 expect(errors).toEqual([]);expect(http).toEqual([]);expect(media.some(x=>x.includes('heras_intro'))).toBe(true);expect(media.some(x=>x.includes('heras_done'))).toBe(true);
 writeFileSync(info.outputPath('native-heras-proof.json'),JSON.stringify({fixture:'Fresh normal-time mobile emulated Chromium, ordinary Workshop menu and real touch actions; no injected completion, no time scaling, no fake footage',identities,trace,voiceEvidence,media,errors,http,continuity,earned:['heras']},null,2));
});
