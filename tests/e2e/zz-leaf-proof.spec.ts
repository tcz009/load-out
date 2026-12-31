import {createHash} from 'node:crypto';
import {test,expect,type Page,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
/** Standing the leaf up: pictures and figures only, never joined. The job is moved on by hand, 1/30 s at a time, so slow graphics change nothing. */
const SIZES=[['tall',390,844]] as const;
test.use({trace:'off',video:'off',screenshot:'off'});test.describe.configure({retries:0});
test.beforeEach(({},info)=>{test.skip(info.project.name!=='iphone-chromium','pictures in one browser');});
async function keep(info:TestInfo,name:string,body:Buffer){await info.attach(name+'.jpg',{body,contentType:'image/jpeg'});console.log('PICTURE '+name+' '+createHash('sha1').update(body).digest('hex'));}
const shot=async(page:Page,info:TestInfo,name:string)=>keep(info,name,await page.screenshot({type:'jpeg',quality:80}));
/** Close pictures side by side on one sheet: each is taken `every` steps after the last. `from` is to their right, up and in front of them. */
const sheet=async(page:Page,info:TestInfo,name:string,o:{who:number;from:number[];up:number;half:number;n?:number;every?:number;/** metres in front of them where the picture begins: a lorry side nearer than that is left out */clear?:number})=>{const url=await page.evaluate(o=>(window as any).SHEET(o),o);await keep(info,name,Buffer.from(url.split(',')[1],'base64'));};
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
 window.SHEET=async({who,from,up,half,n=1,every=6,clear=1.25})=>{const S=420,c=document.createElement('canvas'),wide=Math.min(n,3);c.width=S*wide;c.height=S*Math.ceil(n/3);const x=c.getContext('2d'),r=J.renderer,P=J.scene.position.constructor;
  for(let i=0;i<n;i++){if(i)STEP(every);const q=ACT(Math.max(0,who)).root,at=new P(),yaw=q.rotation.y;q.getWorldPosition(at);if(who<0){const o=ACT(1).root.getWorldPosition(new P());at.lerp(o,.5);}at.y+=up;const s=Math.sin(yaw),k=Math.cos(yaw),cam=J.camera.clone();cam.position.set(at.x+from[0]*k+from[2]*s,at.y+from[1],at.z-from[0]*s+from[2]*k);cam.up.set(0,1,0);cam.lookAt(at);
   if(cam.isOrthographicCamera)Object.assign(cam,{left:-half,right:half,top:half,bottom:-half,near:Math.hypot(...from)-clear,far:60,zoom:1});else Object.assign(cam,{fov:2*Math.atan(half/Math.hypot(...from))*180/Math.PI,aspect:1,near:Math.max(.05,Math.hypot(...from)-clear),far:200});cam.clearViewOffset();cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   const w=r.domElement.width,h=r.domElement.height,dpr=r.getPixelRatio();r.setPixelRatio(1);r.setSize(S,S,false);DRAW(J.scene,cam);x.drawImage(r.domElement,S*(i%3),S*Math.floor(i/3));r.setPixelRatio(dpr);r.setSize(w/dpr,h/dpr,false);}
  return c.toDataURL('image/jpeg',.86);};
})();`;
const until=(page:Page,test:string,most=9000)=>page.evaluate(([t,most])=>{const ok=new Function('return '+t) as()=>boolean;for(let i=0;i<(most as number);i++){if(ok())return SECONDS_();(window as any).STEP();}return -1;function SECONDS_(){return (window as any).SECONDS as number;}},[test,most] as const);
const step=(page:Page,n:number)=>page.evaluate(n=>(window as any).STEP(n),n),show=(page:Page)=>page.evaluate(()=>(window as any).SHOW());
for(const id of ['festival-drawing-pit','surge-stillage'] as const)for(const [shape,width,height] of SIZES)test('barriers '+id+' '+shape,async({page},info)=>{
 test.setTimeout(1_500_000);page.setDefaultTimeout(90_000);const bad:string[]=[],job=id.split('-')[0];page.on('pageerror',e=>bad.push(e.message));await page.setViewportSize({width,height});await seedBarrierPrerequisites(page,id);await boot(page);await openWorkshopJob(page,'open-barrier-shift');await page.locator('.bc-hub [data-logistics-job="'+id+'"]').click();const s=page.locator('.bl-shift');await expect(s).toHaveAttribute('data-fleet-ready','true',{timeout:120_000});await expect(s).toHaveAttribute('data-people3d','2',{timeout:120_000});
 await page.waitForFunction(()=>{const j=(window as any).__loadout?.barrierShift?.active;return !!j?.proper?.skin?.('jake')&&!!j?.proper?.skin?.('colin');},null,{timeout:120_000});
 await page.evaluate('window.L=window.__loadout;'+TOOLS+'TAKE("shift",L.barrierShift.active)');const pic=(n:string)=>show(page).then(()=>shot(page,info,[job,shape,n].join('-'))),near=(n:string,o:Parameters<typeof sheet>[3])=>sheet(page,info,[job,shape,n].join('-'),o),tall=shape==='tall',C='J.motion&&J.motion.pair&&',at=(slot:string,stage:string)=>C+'J.motion.slot.id==="'+slot+'"&&J.motion.pair.stage==="'+stage+'"';
 await s.locator('[data-pt=crew-whole]:visible').click();const go=async(t:string)=>expect.soft(await until(page,t,9000),t).toBeGreaterThan(-1),t0=await page.evaluate(()=>(window as any).SECONDS);
 const up=(slot:string)=>at(slot,'Unfold section')+'&&J.motion.pair.gripped',rise={who:-1,up:.7,half:1.3,n:9,every:6};
 if(job==='festival'){await go(at('A1','Take hold'));await step(page,10);await near('narrow-take-hold',{who:-1,from:[1.3,1,-2],up:.4,half:.95,clear:.7});await near('narrow-take-hold-front',{who:-1,from:[.6,1.3,1.8],up:.4,half:.8,clear:1});}
 await go(up('A1'));await near('leaf-up-right',{...rise,from:[2.1,.6,-1]});await go(up('A2'));await near('leaf-up-left',{...rise,from:[-2.1,.6,-1]});
 if(job==='festival'){await go(up('A5'));await near('leaf-up-far',{...rise,from:[1.7,1.1,1.6]});}else{await go(up('C1'));await near('leaf-up-far',{...rise,from:[2.1,.6,-1]});}
 console.log('FIGURE '+job+' '+shape+' Jake and Colin '+JSON.stringify(await page.evaluate(()=>(window as any).FIGURES()))+' walked through solids '+await s.getAttribute('data-pedestrian-violations'));expect(bad).toEqual([]);
});
