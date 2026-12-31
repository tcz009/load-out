import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {describe,expect,it} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CrewWalk} from '../src/barrier/section-carry';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
import {armsFor,type Sign} from '../src/plant/banksman';
/** A signal is given standing up: whoever gives it, and whatever it changes to, the hips stay where they are and it can be read. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),DT=1/60,SIGNS=['come','slow','stop','left','right'] as const satisfies readonly Sign[],BANKSMEN=['maya','lee','sam','jake','colin','terry','rosa','rigger'] as const satisfies readonly CrewSkinId[];
describe('signals to the driver',()=>{
 it.each(BANKSMEN)('%s stands upright and every one of them can be read',async who=>{
  const model=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS[who])),'')),crew=makeMojoCrew('crew',1),a=crew.actors[0],s=new CrewSkin(a,model),w=new CrewWalk(),hands=[V(-.2,1,.3),V(.2,1,.3)],rows:string[]=[];w.dt=DT;let time=0;
  const bone=(n:string)=>a.root.worldToLocal(s.root.getObjectByName(n)!.getWorldPosition(V())),step=(sign:Sign|null)=>{time+=DT;if(sign)armsFor(sign,time,sign==='left'?1:-1).forEach((h,i)=>hands[i].lerp(V(...h),Math.min(1,DT*11)));w.pose(a,0,sign?1:0,.76,sign?hands:undefined);s.update(DT);a.root.updateWorldMatrix(true,true);};
  for(let i=0;i<60;i++)step(null);const stood=bone('hips').y;let sunk=0,worst='',folded=0;const unread:string[]=[];const low=s as unknown as {sink:number;fold:number};
  for(const from of SIGNS)for(const to of SIGNS){for(let i=0;i<40;i++)step(from);
   for(let i=0;i<90;i++){step(to);const d=Math.abs(bone('hips').y-stood);if(d>sunk){sunk=d;worst=from+' to '+to;}folded=Math.max(folded,low.sink,low.fold);}
   {const [r,l]=['R','L'].map(k=>bone('hand'+k)),out=to==='left'?l:r,down=to==='left'?r:l,ok=to==='left'||to==='right'?Math.abs(out.x)>.55&&out.y>1.15&&down.y<1.02&&Math.abs(down.x)<.35:to==='stop'?r.y>1.4&&l.y>1.4:to==='come'?r.z>.2&&l.z>.2&&Math.abs(r.x)<.35&&Math.abs(l.x)<.35:Math.abs(r.x)>.38&&Math.abs(l.x)>.38&&r.y<1.42&&l.y<1.42;if(!ok)unread.push(from+' to '+to);}
   if(from===to){const [r,l]=['R','L'].map(k=>bone('hand'+k)),[sr,sl]=['R','L'].map(k=>s.root.getObjectByName('forearm'+k)!.parent!).map(o=>a.root.worldToLocal(o.getWorldPosition(V()))),want=armsFor(to,time,to==='left'?1:-1),f=(v:T.Vector3)=>v.toArray().map(n=>n.toFixed(2)).join();rows.push(to+' R '+f(r)+' want '+want[0].map(n=>n.toFixed(2))+' L '+f(l)+' want '+want[1].map(n=>n.toFixed(2))+' shoulders '+f(sr)+' '+f(sl)+' hips '+(bone('hips').y-stood).toFixed(3));}}
  if(process.env.SIGNALS)process.stderr.write('> '+who+' hips move '+sunk.toFixed(3)+' at '+worst+' sink or fold '+folded.toFixed(3)+'\n'+rows.map(r=>'>   '+r).join('\n')+'\n');s.dispose();crew.dispose();
  expect(sunk,worst).toBeLessThan(.02);expect(folded).toBeLessThan(.02);expect(unread).toEqual([]);
 },60000);
});
