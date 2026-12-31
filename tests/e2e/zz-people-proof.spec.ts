import {createHash} from 'node:crypto';
import {test,expect,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Pictures and figures only, never joined. The job is moved on by hand, 1/30 s at a time, so slow graphics change nothing. */
const SIZES=[['tall',390,844],['wide',844,390]] as const;
test.use({trace:'off',video:'off',screenshot:'off'});test.describe.configure({retries:0});
test.beforeEach(({},info)=>{test.skip(info.project.name!=='iphone-chromium','pictures in one browser');});
async function keep(info:TestInfo,name:string,body:Buffer){await info.attach(name+'.jpg',{body,contentType:'image/jpeg'});console.log('PICTURE '+name+' '+createHash('sha1').update(body).digest('hex'));}
const shot=async(page:Page,info:TestInfo,name:string)=>keep(info,name,await page.screenshot({type:'jpeg',quality:80}));
/** Close pictures side by side on one sheet: each is taken `every` steps after the last. `from` is to their right, up and in front of them. */
const sheet=async(page:Page,info:TestInfo,name:string,o:{who:number;from:number[];up:number;half:number;n?:number;every?:number})=>{const url=await page.evaluate(o=>(window as any).SHEET(o),o);await keep(info,name,Buffer.from(url.split(',')[1],'base64'));};
/** In the page: `STEP(n)` moves the job on; `SHEET` draws the close pictures; `GO` holds the figures. */
const TOOLS=`(()=>{
 const T0={t:performance.now()},real=performance.now.bind(performance);
 window.TAKE=(kind,job)=>{window.K=kind;window.J=job;const r=J.renderer,draw=r.render.bind(r);window.DRAW=draw;r.render=()=>{};
  if(J.quality)J.quality.frame=()=>{};if(kind==='ticket'){cancelAnimationFrame(J.raf);T0.t=real();J.last=T0.t;}else{const b=L.barrierShift;b.update=()=>{};}
  window.GO=[0,1].map(()=>({turn:0,pace:0,slide:[],off:0,steps:0}));window.WAS=[null,null];window.SECONDS=0;};
 const one=()=>{if(K==='ticket'){T0.t+=1000/30;performance.now=()=>T0.t;try{J.loop();}finally{performance.now=real;}cancelAnimationFrame(J.raf);}else J.update(1/30,1/30);SECONDS+=1/30;look();};
 window.STEP=(n=1)=>{for(let i=0;i<n;i++)one();};
 window.SHOW=()=>{J.renderer.render=DRAW;if(K==='ticket')one();else{J.redraw=true;J.paint();}J.renderer.render=()=>{};};
 window.ACT=i=>K==='ticket'?{skin:J.cast.skin(i),root:J.crew.actors[i].root}:{skin:J.proper.skin(i?'colin':'jake'),root:J.crew[i].root};
 const look=()=>{const d=1/30;for(const i of [0,1]){const {skin:k,root:r}=ACT(i);if(!k||!r.visible){WAS[i]=null;continue;}const P=r.position.constructor;k.root.updateWorldMatrix(true,true);const m=J.motion&&J.motion.pose,ride=k.riding,own=v=>{if(!ride)return v;const c=Math.cos(m.heading),s=Math.sin(m.heading),x=v.x-m.x,z=v.z-m.z;return new P(x*c-z*s,v.y-(m.floor||0),x*s+z*c);};
   const now={yaw:r.rotation.y-(ride?m.heading:0),at:own(r.getWorldPosition(new P())),toes:['toeL','toeR'].map(n=>own(k.root.getObjectByName(n).getWorldPosition(new P()))),down:['L','R'].map(s=>!!k.targets[s].planted)},w=WAS[i];WAS[i]=now;if(!w)continue;const g=GO[i],v=Math.hypot(now.at.x-w.at.x,now.at.z-w.at.z)/d;if(v>4)continue;
   g.steps++;g.turn=Math.max(g.turn,Math.abs(Math.atan2(Math.sin(now.yaw-w.yaw),Math.cos(now.yaw-w.yaw)))/d);g.pace=Math.max(g.pace,v);now.toes.forEach((f,n)=>{if(now.down[n]&&w.down[n])g.slide.push(Math.hypot(f.x-w.toes[n].x,f.z-w.toes[n].z)/d);});
   for(const s of ['L','R']){const h=k.grips[s];if(h.weight>=1&&h.fingers)g.off=Math.max(g.off,k.fist(s,new P()).distanceTo(k.actor.root.localToWorld(h.at.clone())));}}};
 window.FIGURES=()=>GO.map(g=>{const l=g.slide.sort((a,b)=>a-b),q=n=>l.length?+l[Math.min(l.length-1,Math.floor(l.length*n))].toFixed(3):null;return {steps:g.steps,turnMost:+g.turn.toFixed(2),paceMost:+g.pace.toFixed(2),planted:l.length,slideMiddle:q(.5),slide95:q(.95),slideMost:q(1),handOffMost:+g.off.toFixed(3)};});
 window.SHEET=async({who,from,up,half,n=1,every=6})=>{const S=420,c=document.createElement('canvas'),wide=Math.min(n,3);c.width=S*wide;c.height=S*Math.ceil(n/3);const x=c.getContext('2d'),r=J.renderer,P=J.scene.position.constructor;
  for(let i=0;i<n;i++){if(i)STEP(every);const q=ACT(Math.max(0,who)).root,at=new P(),yaw=q.rotation.y;q.getWorldPosition(at);if(who<0){const o=ACT(1).root.getWorldPosition(new P());at.lerp(o,.5);}at.y+=up;const s=Math.sin(yaw),k=Math.cos(yaw),cam=J.camera.clone();cam.position.set(at.x+from[0]*k+from[2]*s,at.y+from[1],at.z-from[0]*s+from[2]*k);cam.up.set(0,1,0);cam.lookAt(at);
   if(cam.isOrthographicCamera)Object.assign(cam,{left:-half,right:half,top:half,bottom:-half,near:-20,far:60,zoom:1});else Object.assign(cam,{fov:2*Math.atan(half/Math.hypot(...from))*180/Math.PI,aspect:1,near:.05,far:200});cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   const w=r.domElement.width,h=r.domElement.height,dpr=r.getPixelRatio();r.setPixelRatio(1);r.setSize(S,S,false);DRAW(J.scene,cam);x.drawImage(r.domElement,S*(i%3),S*Math.floor(i/3));r.setPixelRatio(dpr);r.setSize(w/dpr,h/dpr,false);}
  return c.toDataURL('image/jpeg',.86);};
})();`;
const until=(page:Page,test:string,most=9000)=>page.evaluate(([t,most])=>{const ok=new Function('return '+t) as()=>boolean;for(let i=0;i<(most as number);i++){if(ok())return SECONDS_();(window as any).STEP();}return -1;function SECONDS_(){return (window as any).SECONDS as number;}},[test,most] as const);
const step=(page:Page,n:number)=>page.evaluate(n=>(window as any).STEP(n),n),show=(page:Page)=>page.evaluate(()=>(window as any).SHOW());
for(const machine of ['forklift','scissor'] as const)for(const [shape,width,height] of SIZES)test('ticket '+machine+' '+shape,async({page},info)=>{
 test.setTimeout(900_000);page.setDefaultTimeout(90_000);const bad:string[]=[];page.on('pageerror',e=>bad.push(e.message));await page.setViewportSize({width,height});
 const done={bestMistakes:0,plays:1},all={practice:done,assessment:done,contract:done};await page.addInitScript(v=>localStorage.setItem('loadout.plant-tickets.v1',v),JSON.stringify({height:all,forklift:all,scissor:all}));
 await boot(page);await openWorkshopJob(page,'open-plant-yard');await page.locator('.plant-yard [data-ticket="'+machine+'"][data-plant-stage="contract"]').click();await expect(page.locator('.ticket-run')).toHaveAttribute('data-rendered','true',{timeout:120_000});
 await page.waitForFunction(()=>{const j=(window as any).__loadout?.plantYard?.driven;return !!j?.cast?.skin?.(0)&&!!j?.cast?.skin?.(1);},null,{timeout:120_000});
 await page.evaluate('window.L=window.__loadout;'+TOOLS+'TAKE("ticket",L.plantYard.driven)');const pic=(n:string)=>show(page).then(()=>shot(page,info,[machine,shape,n].join('-'))),near=(n:string,o:Parameters<typeof sheet>[3])=>sheet(page,info,[machine,shape,n].join('-'),o),tall=shape==='tall';
 await step(page,20);await page.locator('.ticket-run [data-tr=start]').click();await step(page,3);await page.locator('.ticket-run [data-pt=crew-whole]:visible').click();
 const walk=async()=>{expect.soft(await until(page,'J.crosser&&J.crosser.walking')).toBeGreaterThan(-1);await step(page,24);await pic('walk');if(tall){await near('walk-front',{who:1,from:[1.1,.5,2.4],up:1,half:1.1,n:6,every:5});await near('walk-side',{who:1,from:[2.6,.3,.3],up:1,half:1.1,n:6,every:5});}};
 if(machine==='forklift'){
  await walk();
  // Every sign held for a second by the script, one after the other, so that no picture is taken while it changes.
  expect.soft(await until(page,'!!J.sign&&J.arms>=1')).toBeGreaterThan(-1);await page.evaluate(()=>{const w=window as any;w.SAY=w.J.sign;Object.defineProperty(w.J,'sign',{configurable:true,get:()=>w.SAY,set(){}});});
  for(const sign of ['come','slow','stop','left','right']){await page.evaluate(s=>{(window as any).SAY=s;},sign);await step(page,30);const hips=await page.evaluate(()=>{const {J}=window as any,k=J.cast.skin(0);k.root.updateWorldMatrix(true,true);const v=k.root.position.clone();k.root.getObjectByName('hips').getWorldPosition(v);return v.y.toFixed(3);});console.log('FIGURE sign '+shape+' '+sign+' hips at '+hips);await pic('sign-'+sign);for(const [side,x] of [['one',.9],['other',-1.5]] as const)await near('sign-'+sign+'-'+side,{who:0,from:[x,.4,2.2],up:1.1,half:1.1,n:3,every:4});}
  await page.evaluate(()=>{const {J}=window as any;delete J.sign;J.sign=null;});
 }else{
  await until(page,'J.part==="drive"&&Math.abs(J.motion.pose.speed)>.2');await pic('levers');await near('levers-near',{who:0,from:[-1,.7,1.3],up:1.05,half:.6});await near('levers-hands',{who:0,from:[-.75,.75,.35],up:1.02,half:.32});await near('levers-back',{who:0,from:[1.6,.8,-2],up:.9,half:1.15});
  if(tall)await page.evaluate(()=>{(window as any).WALKED=false;});
  let walked=false;if(await until(page,'(J.crosser&&J.crosser.walking)||!!J.rig.lampWork')>-1&&!(await page.evaluate(()=>!!(window as any).J.rig.lampWork))){await walk();walked=true;}
  expect.soft(await until(page,'!!J.rig.lampWork')).toBeGreaterThan(-1);await near('to-the-lamp',{who:0,from:[-1.7,.5,-.9],up:1,half:1.2,n:6,every:6});await step(page,12);await pic('lamp');await near('lamp-two-hands',{who:0,from:[-1.6,.35,-.6],up:1.1,half:1});await near('lamp-hands-close',{who:0,from:[.9,.5,-.7],up:1.45,half:.5});
  // The lamp at the lowest, middle and highest the job allows, from the side; the lift is put there by the script, and back again.
  const was=await page.evaluate(()=>{const {J}=window as any;J.turn.off();return J.motion.pose.floor as number;});
  for(const under of [1.39,1.58,1.77]){const on=await page.evaluate(n=>{const w=window as any,{J}=w,m=J.venue.lamps.get(J.c.lamp).tilt,v=J.camera.position.clone();m.getWorldPosition(v);J.motion.pose.floor=v.y-n;w.STEP(45);return !!J.rig.lampWork;},under);console.log('FIGURE scissor '+shape+' lamp '+under+' m up, hands on it: '+on);for(const [side,x] of [['one',-1.7],['other',1.7]] as const)await near('lamp-at-'+under+'-'+side,{who:0,from:[x,.35,-.1],up:1.3,half:.85});}
  await page.evaluate(n=>{const w=window as any;w.J.motion.pose.floor=n;w.STEP(45);},was);
  const rail=await page.evaluate(()=>{const w=window as any,{J}=w;J.turn.off();for(const way of [1,-1])for(const tip of [0,-1,1])for(let n=0;n<120&&J.part==='lamp'&&J.hand;n++){J.hand.swing(way*.03,tip*.02);w.STEP();if(J.atLamp?.rail.some(Boolean)){for(let m=0;m<12;m++){J.hand?.swing(way*.004,0);w.STEP();}if(J.atLamp?.rail.some(Boolean))return J.atLamp.rail.join();}}return '';});
  console.log('FIGURE '+machine+' '+shape+' hand on the rail, the lamp swung by the script: '+(rail||'not reached'));if(rail){await pic('lamp-rail');await near('lamp-rail-near',{who:0,from:[-1.6,.35,-.6],up:1.1,half:1});await near('lamp-rail-other-side',{who:0,from:[1.6,.45,-.6],up:1.1,half:1});}
  await page.evaluate(()=>{const {J}=window as any;if(!J.turn.on)J.turn.press('crew-whole');});
  if(!walked&&await until(page,'(J.crosser&&J.crosser.walking)||J.phase==="done"')>-1&&await page.evaluate(()=>(window as any).J.phase!=='done'))await walk();
 }
 expect.soft(await until(page,'J.phase==="done"',14000)).toBeGreaterThan(-1);console.log('FIGURE '+machine+' '+shape+' person 0 and 1 up to the end '+JSON.stringify(await page.evaluate(()=>(window as any).FIGURES())));
 await step(page,30);await pic('end');await near('end-wave',{who:machine==='forklift'?0:1,from:[.6,.2,2.4],up:1.1,half:1.1,n:3,every:7});console.log('FIGURE '+machine+' '+shape+' passed '+await page.evaluate(()=>(window as any).J.passed)+' faults '+await page.evaluate(()=>(window as any).J.faults.length));expect(bad).toEqual([]);
});
