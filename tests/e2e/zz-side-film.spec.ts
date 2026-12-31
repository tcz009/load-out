import {createHash} from 'node:crypto';
import {test,expect,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
import {seedBarrierPrerequisites} from './barrier-career-fixtures';
/** A film only, never joined: the pair from the side in the Stadium Surge Run, one section set down and its leaf stood up, and one lifted out of the stillage. 30 pictures a second of the job's own time. */
const LABEL='OLD';
test.use({trace:'off',video:'off',screenshot:'off'});test.describe.configure({retries:0});
test.beforeEach(({},info)=>{test.skip(info.project.name!=='iphone-chromium','pictures in one browser');});
async function keep(info:TestInfo,name:string,body:Buffer){await info.attach(name+'.jpg',{body,contentType:'image/jpeg'});console.log('PICTURE '+name+' '+createHash('sha1').update(body).digest('hex'));}
const TOOLS=`(()=>{const J=window.J=window.__loadout.barrierShift.active,r=J.renderer,draw=r.render.bind(r),up=J.update.bind(J),W=540,H=480,C=4,R=4,P=J.scene.position.constructor;r.render=()=>{};J.update=()=>{};
 window.SHEETS=[];window.SECONDS=0;window.NOTE=[];let c=null,x=null,n=0,name='',hold=null,tail=0;const done={};
 const flush=()=>{if(c&&n)SHEETS.push({name:name+'-'+String(SHEETS.length).padStart(2,'0')+'-'+n,url:c.toDataURL('image/jpeg',.82)});c=null;n=0;};
 const shot=()=>{if(!c){c=document.createElement('canvas');c.width=W*C;c.height=H*R;x=c.getContext('2d');}const pr=r.getPixelRatio(),w=r.domElement.width/pr,h=r.domElement.height/pr;r.setPixelRatio(1);r.setSize(W,H,false);draw(J.scene,hold.cam);const X=n%C*W,Y=Math.floor(n/C)*H;x.drawImage(r.domElement,X,Y,W,H);r.setPixelRatio(pr);r.setSize(w,h,false);
  x.fillStyle='rgba(0,0,0,.6)';x.fillRect(X,Y,W,34);x.fillStyle='#fff';x.font='bold 20px sans-serif';x.fillText('${LABEL}  '+hold.what,X+10,Y+24);n++;if(n===C*R)flush();};
 const aim=(at,yaw,side,what)=>{const cam=J.camera.clone(),ahead=new P(Math.sin(yaw),0,Math.cos(yaw)),across=new P(Math.cos(yaw)*side,0,-Math.sin(yaw)*side),m=new P(at.x,.8,at.z).addScaledVector(ahead,.62);cam.clearViewOffset();cam.up.set(0,1,0);/* a flat camera: the frame is 2.5 m high */Object.assign(cam,{left:-1.25*W/H,right:1.25*W/H,top:1.25,bottom:-1.25,near:1.6,far:200,zoom:1});cam.position.copy(m).addScaledVector(across,3.6).setY(1.4);cam.lookAt(m);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);hold={cam,what};};
 window.STEP=k=>{for(let q=0;q<k;q++){up(1/30,1/30);SECONDS+=1/30;const m=J.motion,p=m&&m.pair,slot=m&&m.slot&&m.slot.id;if(p&&m.kind){const key=slot+' '+p.stage;if(window.LAST!==key){window.LAST=key;NOTE.push(SECONDS.toFixed(2)+' '+key+' '+p.y.toFixed(2));}
   if(slot==='A1'&&p.stage==='Set down'&&!done.down&&!hold){done.down=1;name='down';aim(p.to||p,(p.to||p).yaw,p.side(1),'set down and leaf');}
   if(slot==='C1'&&p.stage==='Take hold'&&!done.lift&&!hold){done.lift=1;name='lift';aim(p,p.yaw,p.side(1),'lift from the stillage');}}
  if(hold){const go=name==='down'?p&&(p.stage==='Set down'||p.stage==='Unfold section'):p&&p.stage!=='Approach'&&(p.stage!=='Carry together'||tail<24);if(name==='lift'&&p&&p.stage==='Carry together')tail++;if(go)shot();else{if(name==='down'&&(done.t=(done.t||0)+1)<15)shot();else{flush();hold=null;}}}
  if(done.lift&&!hold)return true;}return false;};
})()`;
test('the pair from the side',async({page},info)=>{test.setTimeout(1_800_000);page.setDefaultTimeout(120_000);await page.setViewportSize({width:390,height:844});
 await seedBarrierPrerequisites(page,'surge-stillage');await boot(page);await openWorkshopJob(page,'open-barrier-shift');const hub=page.locator('.bc-hub'),s=hub.locator('.bl-shift');await hub.locator('[data-logistics-job="surge-stillage"]').click();await expect(s).toHaveAttribute('data-phase','delivery');
 await page.waitForFunction(()=>{const j=(window as any).__loadout?.barrierShift?.active;return !!j?.fleetReady&&!!j?.proper?.skin('jake')&&!!j?.proper?.skin('colin');},null,{timeout:180_000});
 await page.evaluate(TOOLS);await page.evaluate(()=>{(window as any).J.turn.press('crew-whole');});
 let sheets=0,end=false;for(let n=0;n<900&&!end;n++){end=await page.evaluate(()=>(window as any).STEP(10));const got=await page.evaluate(()=>(window as any).SHEETS.splice(0)) as {name:string;url:string}[];for(const g of got)await keep(info,'film-'+String(sheets++).padStart(2,'0')+'-'+g.name,Buffer.from(g.url.split(',')[1],'base64'));}
 console.log('FIGURE '+JSON.stringify(await page.evaluate(()=>(window as any).NOTE)));expect(end).toBe(true);expect(sheets).toBeGreaterThan(4);});
