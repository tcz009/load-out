import {expect,test} from '@playwright/test';
import {writeFileSync} from 'node:fs';

/** Native game-only motion probe. No test hook moves the crew or changes stock.
 * The exact rendered panel triangles are exported for independent offline
 * BVH intersection checks; broad-box flags alone are not a collision claim. */
test('beginner Met: native full rack, actual Undo return, corner and completed shift',async({page},info)=>{
 test.setTimeout(360000);await page.emulateMedia({reducedMotion:'no-preference'});
 const errors:string[]=[],http:string[]=[],media:string[]=[],trace:any[]=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))http.push(r.status()+' '+r.url());if(/gaffer\.barrier\.met_(intro|done)\.mp3/.test(r.url()))media.push(r.status()+' '+r.url());});
 await page.goto('/');await page.waitForFunction(()=>(window as any).__loadoutReady===true,undefined,{timeout:30000});
 await expect(page.locator('#screen-home')).toBeVisible();await page.locator('[data-action="nav-workshop"]').first().tap();
 await page.locator('#screen-workshop [data-action="workshop-group"][data-group="site"]').tap();await page.locator('#screen-workshop [data-action="open-barrier-shift"]').tap();
 const hub=page.locator('.bc-hub'),card=hub.locator('[data-job=met]'),shift=hub.locator('.bc-shift');await card.tap();await expect(shift).toHaveAttribute('data-job','met');await expect(shift).toHaveAttribute('data-stock-count','4');await expect(shift).toHaveAttribute('data-crew-count','1');
 await page.waitForFunction(()=>{const j=(window as any).__loadout?.barrierShift?.active;return j?.stack?.length===4&&j.stack.every((r:any)=>r.children.length>0);});
 const meshCapture=await page.evaluate(()=>{
  const j=(window as any).__loadout.barrierShift.active;
  // Bake actual mesh vertices in posed root coordinates (excluding root's
  // translation and yaw but including every nested transform and scale).
  const capture=(root:any,id:number|string)=>{
   const parts:any[]=[];root.traverse((o:any)=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const p=o.geometry.attributes.position,m=o.matrixWorld.elements,ix=o.geometry.index,ids=ix?Array.from(ix.array):Array.from({length:p.count},(_,i)=>i),verts:number[]=[];
    const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y);
    for(const i of ids){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const wx=m[0]*x+m[4]*y+m[8]*z+m[12]-root.position.x,wy=m[1]*x+m[5]*y+m[9]*z+m[13]-root.position.y,wz=m[2]*x+m[6]*y+m[10]*z+m[14]-root.position.z;verts.push(c*wx-s*wz,wy,s*wx+c*wz);}
    parts.push({name:o.name??'',triangles:verts.length/9,verts});
   });
   const flat=parts.flatMap(p=>p.verts),bound=[0,1,2].map(k=>{const v:number[]=[];for(let i=k;i<flat.length;i+=3)v.push(flat[i]);return [Math.min(...v),Math.max(...v)];});
   return {id,parts,triangleCount:flat.length/9,bound,initialPose:[root.position.x,root.position.y,root.position.z,root.rotation.y],rootScale:[root.scale.x,root.scale.y,root.scale.z]};
  };
  const meshes=j.stack.map((root:any,id:number)=>capture(root,id));
  // Actual scene geometry of authored rack and four display cases, isolated
  // by source position only; never insert or change scene objects.
  const rack=j.scene.children.find((o:any)=>o.isGroup&&Math.abs(o.position.x+3.4)<.0001&&Math.abs(o.position.z-2.8)<.0001&&o.children.length===12);
  const cases=j.scene.children.filter((o:any)=>o.isMesh&&[2.7,3.9].some(x=>Math.abs(o.position.x-x)<.0001)&&[-.55,1.15].some(z=>Math.abs(o.position.z-z)<.0001)&&[.043,.35].some(y=>Math.abs(o.position.y-y)<.0001));
  const obstacles=[...(rack?[capture(rack,'rack')]:[]),...cases.map((o:any,i:number)=>capture(o,'case-'+i))];
  return {job:j.job.id,asset:'review-met-barrier',source:'actual rendered mesh vertices, current game scene',slots:j.job.slots.map((s:any)=>({pos:[s.pos.x,s.pos.y,s.pos.z],yaw:s.yaw,width:s.width,kind:s.kind})),meshes,obstacles};
 });
 expect(meshCapture.meshes).toHaveLength(4);expect(meshCapture.meshes.every((m:any)=>m.triangleCount>0)).toBeTruthy();expect(meshCapture.obstacles.some((m:any)=>m.id==='rack')).toBeTruthy();expect(meshCapture.obstacles.filter((m:any)=>String(m.id).startsWith('case-'))).toHaveLength(8);writeFileSync(info.outputPath('actual-render-meshes.json'),JSON.stringify(meshCapture));
 await page.evaluate((bds:any)=>{
  const proof:any={frames:[],summaries:[],voice:[],frameErrors:[]};(window as any).__metMotionProof=proof;
  let before:any=null,serial=0,active:any=null,finished=false;
  const wrap=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x));const snapshot=(r:any)=>[r.position.x,r.position.y,r.position.z,r.rotation.y];
  const calc=(row:any)=>{const root=row.pose,[x,y,z,yaw]=root,b=bds[row.id],hx=(b[0][1]-b[0][0])/2,hz=(b[2][1]-b[2][0])/2,dx=(b[0][1]+b[0][0])/2,dz=(b[2][1]+b[2][0])/2,c=Math.cos(yaw),s=Math.sin(yaw);return {c:[x+dx*c+dz*s,z-dx*s+dz*c],v:[y+b[1][0],y+b[1][1]],axes:[[c,-s],[s,c]],half:[hx,hz]};};
  const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1];
  const boxOverlap=(a:any,b:any)=>{const A=calc(a),B=calc(b);if(Math.min(A.v[1],B.v[1])-Math.max(A.v[0],B.v[0])<=.006)return false;const d=[A.c[0]-B.c[0],A.c[1]-B.c[1]];return [...A.axes,...B.axes].every(q=>Math.abs(dot(d,q))<A.half[0]*Math.abs(dot(A.axes[0],q))+A.half[1]*Math.abs(dot(A.axes[1],q))+B.half[0]*Math.abs(dot(B.axes[0],q))+B.half[1]*Math.abs(dot(B.axes[1],q))-.004);};
  const sample=(time:number)=>{
   try{
    if(finished)return;
    const j=(window as any).__loadout?.barrierShift?.active,m=j?.move,a=j?.crew?.actors?.[0]?.root;
    if(j?.job?.id!=='met'||!a){requestAnimationFrame(sample);return;}
    const voice=(window as any).__loadout?.audio?.getVoiceState?.();if(voice?.active&&!voice.textOnly&&/^gaffer\.barrier\.met_(intro|done)$/.test(voice.currentEvent??'')&&!proof.voice.some((v:any)=>v.currentEvent===voice.currentEvent))proof.voice.push(voice);
    if(m?.solo&&(!active||active.ref!==m)){active={ref:m,serial:++serial,id:j.stack.indexOf(m.panel),index:m.index,reverse:m.reverse};before=null;}
    if(active){
     const motion=m?.solo;const roots=j.stack.map((r:any,id:number)=>({id,pose:snapshot(r),stock:!j.fitted.includes(r)}));
     const row:any={ms:time,serial:active.serial,id:active.id,index:active.index,reverse:active.reverse,phase:motion?.phase??'settled',moveTime:m?.t??null,elapsed:motion?.elapsed??null,travel:motion?.travel??1,actor:snapshot(a),roots,expectedPickupFacing:motion?.pickup.facing??null,expectedDropFacing:motion?.drop.facing??null,expectedFromYaw:motion?.fromYaw??null,expectedToYaw:motion?.toYaw??null,counts:{fitted:j.fitted.length,pedestrianViolations:j.pedestrians.violations,pedestrianRecoveries:j.pedestrians.recoveries}};
     const held=roots[active.id];row.heldPose=held.pose;row.broadBoxPartnerIds=['lift','carry','setdown'].includes(row.phase)?roots.filter((q:any)=>q.id!==held.id&&boxOverlap(held,q)).map((q:any)=>q.id):[];
     if(before?.serial===row.serial){row.wallDelta=(time-before.ms)/1000;row.moveDelta=row.moveTime!==null&&before.moveTime!==null?row.moveTime-before.moveTime:null;row.actorYawDelta=wrap(row.actor[3]-before.actor[3]);row.heldYawDelta=wrap(row.heldPose[3]-before.heldPose[3]);row.heldDisplacement=Math.hypot(...row.heldPose.slice(0,3).map((v:number,i:number)=>v-before.heldPose[i]));row.actorDisplacement=Math.hypot(...row.actor.slice(0,3).map((v:number,i:number)=>v-before.actor[i]));}
     proof.frames.push(row);before=row;
     if(!motion){active=null;before=null;}
    }
   }catch(err){proof.frameErrors.push(String(err));finished=true;return;}
   requestAnimationFrame(sample);
  };requestAnimationFrame(sample);
  (window as any).__stopMetProof=()=>{finished=true;};
 },meshCapture.meshes.map((m:any)=>m.bound));
 const snap=async(label:string)=>{const data=await shift.evaluate((el,label)=>({label,dataset:{...(el as HTMLElement).dataset},comms:el.querySelector('[data-testid=barrier-comms]')?.textContent,overflow:document.documentElement.scrollWidth>innerWidth}),label);trace.push(data);writeFileSync(info.outputPath('trace-partial.json'),JSON.stringify({trace,media,errors,http},null,2));await page.screenshot({path:info.outputPath(label+'.png')});return data;};
 await shift.locator('[data-bc=camera]').tap();await snap('01-full-rack');
 const fit=async(i:number,label:string,mid=false)=>{await shift.locator('[data-bc=pick]').tap();await shift.locator('[data-bc=fit]').tap();await expect(shift).toHaveAttribute('data-solo-kit','met');if(mid){await page.waitForFunction(()=>{const e=document.querySelector<HTMLElement>('.bc-shift');return e?.dataset.crewAction==='Carry piece'&&e.dataset.soloGripActive==='true'&&Number(e.dataset.crewTravel)>38&&Number(e.dataset.crewTravel)<90;},undefined,{timeout:40000});await snap(label+'-native-hands-carry');}await expect(shift).toHaveAttribute('data-placed',String(i),{timeout:55000});expect(Number(await shift.getAttribute('data-solo-grip-samples'))).toBeGreaterThan(0);expect(Number(await shift.getAttribute('data-solo-grip-max-error'))).toBeLessThan(.01);await snap(label+'-fitted');};
 // Beginner hides Undo when final placement opens the job. Reverse the first
 // piece while rack remains full, then re-fit and finish the last actual turn.
 await fit(1,'02-first-cross',true);await shift.locator('[data-bc=undo]').tap();await expect(shift).toHaveAttribute('data-placed','0',{timeout:55000});await snap('03-first-returned-to-rack');await fit(1,'04-redo-first');await fit(2,'05-second-cross');await fit(3,'06-third-cross');await fit(4,'07-last-corner-along',true);await expect(shift).toHaveAttribute('data-phase','open');await expect(shift).toContainText('BAY READY');
 await page.waitForFunction(()=>((window as any).__metMotionProof.voice??[]).some((v:any)=>v.currentEvent==='gaffer.barrier.met_done'),undefined,{timeout:8000});await shift.locator('[data-bc=camera]').tap();await snap('08-completed-site');
 await page.evaluate(()=>(window as any).__stopMetProof());const proof=await page.evaluate(()=>(window as any).__metMotionProof);
 const perMove=Array.from(new Set(proof.frames.map((f:any)=>f.serial))).map(serial=>{const rows=proof.frames.filter((f:any)=>f.serial===serial);const stepRows=rows.filter((f:any)=>f.moveDelta!==null&&f.moveDelta!==undefined&&f.moveDelta>0&&f.moveDelta<=.075);return {serial,id:rows[0].id,index:rows[0].index,reverse:rows[0].reverse,frames:rows.length,heldFrames:rows.filter((f:any)=>['lift','carry','setdown'].includes(f.phase)).length,maxActorYawDeltaDeg:Math.max(0,...stepRows.map((f:any)=>Math.abs(f.actorYawDelta)*180/Math.PI)),maxHeldYawDeltaDeg:Math.max(0,...stepRows.map((f:any)=>Math.abs(f.heldYawDelta)*180/Math.PI)),maxHeldStep:Math.max(0,...stepRows.map((f:any)=>f.heldDisplacement)),broadBoxFrames:rows.filter((f:any)=>f.broadBoxPartnerIds.length>0).length,snapExamples:stepRows.filter((f:any)=>Math.abs(f.heldYawDelta)>.65||Math.abs(f.actorYawDelta)>.65).slice(0,10)};});
 writeFileSync(info.outputPath('native-met-motion.json'),JSON.stringify({fixture:'Fresh 390x844 touch Chromium, normal-time Workshop entry, first-piece undo/redo, four actual fits including final corner',proof,perMove,trace,media,errors,http},null,2));
 expect(proof.frameErrors).toEqual([]);expect(perMove).toHaveLength(6);expect(perMove.every(m=>m.heldFrames>8)).toBeTruthy();expect(perMove.some(m=>m.reverse)).toBe(true);expect(proof.voice.some((v:any)=>v.currentEvent==='gaffer.barrier.met_done'&&v.active)).toBe(true);
 await shift.locator('[data-bc=exit]').tap();await expect(card).toContainText('COMPLETE');await expect(hub.locator('[data-job=met-2]')).toBeEnabled();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('loadout.barrier-shifts.v1')||'[]'))).toEqual(['met']);expect(errors).toEqual([]);expect(http).toEqual([]);expect(media.some(u=>u.includes('met_intro'))).toBe(true);expect(media.some(u=>u.includes('met_done'))).toBe(true);
 // Fail only after saving the raw evidence and completing the ordinary job.
 // >37° change within one normal engine step is a conservative abrupt-turn flag,
 // not itself a collision classification. Offline exact BVH verifies the mesh.
 expect(perMove.every(m=>m.maxHeldYawDeltaDeg<37.3&&m.maxActorYawDeltaDeg<37.3),'Actual framewise carry/actor yaw discontinuity').toBeTruthy();
});
