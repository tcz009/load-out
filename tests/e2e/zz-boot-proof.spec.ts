import {createHash} from 'node:crypto';
import {test,expect,type TestInfo} from '@playwright/test';
import {boot,openWorkshopJob} from './helpers';
/** Pictures and figures only, never joined: the boots of Colin and Maya from the side at floor height, in Fizzy Pop Run. */
test.use({trace:'off',video:'off',screenshot:'off'});test.describe.configure({retries:0});
test.beforeEach(({},info)=>{test.skip(info.project.name!=='iphone-chromium','pictures in one browser');});
async function keep(info:TestInfo,name:string,body:Buffer){await info.attach(name+'.jpg',{body,contentType:'image/jpeg'});console.log('PICTURE '+name+' '+createHash('sha1').update(body).digest('hex'));}
const TOOLS=`(()=>{const J=window.J=window.__loadout.restockShift,r=J.renderer,draw=r.render.bind(r),up=J.update.bind(J);r.render=()=>{};J.update=()=>{};J.quality.frame=()=>{};const P=J.scene.position.constructor;window.BEST={};window.SECONDS=0;
 const parts=new Map(),low=k=>{let l=parts.get(k);if(!l){l=[];k.root.traverse(s=>{if(!s.isSkinnedMesh||/_Far/.test(s.name))return;const a=s.geometry.attributes,b=s.skeleton.bones.map(q=>/^(foot|toe)/.test(q.name));for(let i=0;i<a.skinIndex.count;i++){let w=0;for(let q=0;q<4;q++)if(b[a.skinIndex.getComponent(i,q)])w+=a.skinWeight.getComponent(i,q);if(w>.5&&a.position.getY(i)<.06)l.push([s,i]);}});parts.set(k,l);}k.root.updateWorldMatrix(true,true);const p=new P();let y=9,at=null;for(const [s,i] of l){s.localToWorld(s.getVertexPosition(i,p));if(p.y<y){y=p.y;at=p.clone();}}return {y,at};};
 const side=(k,at,floor)=>{const S=560,c=document.createElement('canvas');c.width=S*3;c.height=S;const x=c.getContext('2d'),yaw=k.actor.root.rotation.y,w=r.domElement.width,h=r.domElement.height,d=r.getPixelRatio(),root=k.actor.root.getWorldPosition(new P());
  const others=[];for(let i=0;i<3;i++){const half=i<2?.45:1.05,m=new P(root.x,floor+(i<2?.12:.95),root.z),cam=J.camera.clone(),far=2;cam.clearViewOffset();cam.position.set(m.x+Math.cos(yaw)*far,floor+(i<2?.02:.95),m.z-Math.sin(yaw)*far);cam.up.set(0,1,0);cam.fov=2*Math.atan(half/far)*180/Math.PI;cam.aspect=1;cam.near=.6;cam.far=200;cam.lookAt(m.x,i<2?floor+.02:m.y,m.z);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   if(i===1){const chain=new Set();for(let o=k.actor.root;o;o=o.parent)chain.add(o);const walk=o=>{for(const q of o.children){if(q===k.actor.root||q.isLight||q.isBone)continue;if(chain.has(q))walk(q);else if(q.visible){others.push(q);q.visible=false;}}};walk(J.scene);}
   if(i===2){others.forEach(o=>o.visible=true);others.length=0;}
   r.setPixelRatio(1);r.setSize(S,S,false);draw(J.scene,cam);x.drawImage(r.domElement,S*i,0);const v=new P(m.x,floor,m.z).project(cam),y=(1-v.y)/2*S;x.fillStyle='#f00';x.fillRect(S*i,y,S,1.5);x.fillStyle='#fff';x.fillRect(S*i,0,2,S);}
  r.setPixelRatio(d);r.setSize(w/d,h/d,false);return c.toDataURL('image/jpeg',.88);};
 window.STEP=(n,who)=>{for(let q=0;q<n;q++){up(1/30,1/30);SECONDS+=1/30;for(const id of who){const k=J.cast.skins.skin(id);if(!k||!k.actor.root.visible||k.riding||k.speed<.3)continue;const f=BEST[id]??={frames:0,under5:0,under50:0,y:9,url:'',sheets:0};const floor=k.actor.root.getWorldPosition(new P()).y,a=low(k);f.frames++;const y=a.y-floor;if(y<-.005)f.under5++;if(y<-.05)f.under50++;
   if(y<f.y-.004&&k.sink<.02&&y<-.005&&f.sheets<40){f.sheets++;Object.assign(f,{y,t:SECONDS,floor,speed:k.speed,sink:k.sink,scale:k.root.getWorldScale(new P()).x,low:a.at.toArray(),toes:['toeL','toeR'].map(n=>k.root.getObjectByName(n).getWorldPosition(new P()).y-floor)});f.url=side(k,a.at,floor);}}}};
})()`;
test('boots in Fizzy Pop Run',async({page},info)=>{test.setTimeout(1_500_000);page.setDefaultTimeout(120_000);await page.setViewportSize({width:390,height:844});await boot(page);await openWorkshopJob(page,'open-fizzy-pop-run');
 const s=page.locator('.restock-shift');await expect(s).toHaveAttribute('data-rendered','true',{timeout:120_000});await page.waitForFunction(()=>{const j=(window as any).__loadout?.restockShift;return !!j?.cast?.skins?.skin('colin')&&!!j?.cast?.skins?.skin('maya');},null,{timeout:120_000});
 await s.locator('[data-rs=action]').click();await page.evaluate(TOOLS);
 for(let n=0;n<60;n++)await page.evaluate(()=>(window as any).STEP(30,['colin','maya']));
 const best=await page.evaluate(()=>(window as any).BEST) as Record<string,any>;for(const [id,f] of Object.entries(best)){const {url,...rest}=f;console.log('FIGURE '+id+' '+JSON.stringify(rest));if(url)await keep(info,'boots-'+id,Buffer.from(url.split(',')[1],'base64'));}
 expect(Object.keys(best).sort()).toEqual(['colin','maya']);});
