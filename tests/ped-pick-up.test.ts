import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {layoutPedBundle} from '../src/barrier/ped-bundle-layout.mjs';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import type {PedestrianSolid} from '../src/render/pedestrian-nav';
import {PED_PICK_UP_CREW,PedPickUp} from '../src/barrier/ped-pick-up';

let model:CrewTemplate;beforeAll(async()=>{model=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS.terry}`,import.meta.url))),''));});
type Foot={down:boolean;x:number;z:number};const E=Math.PI/2,DT=1/60,slot=(x:number,z:number,yaw=E)=>({pos:new T.Vector3(x,0,z),yaw}),Q=[slot(1.18,2.6),slot(1.18,.34),slot(-2.5,.34),slot(-2.5,2.6)],END=slot(-.68,3.73,0);
const JOBS=[{bay:-3.4,slots:[3.545,1.255,-1.035,-3.325].map(z=>slot(1.18,z))},{bay:-4.05,slots:[...Q,END]},{bay:-4.05,slots:[...Q,slot(1.18,-1.92),slot(-2.5,-1.92),END]}];
type Box={x:number;z:number;yaw:number};const HALF=1.11,DEEP=.03;
const cross=(a:Box,b:Box)=>[a.yaw,a.yaw+E,b.yaw,b.yaw+E].every(y=>{const ax=[Math.cos(y),-Math.sin(y)],r=(o:Box)=>HALF*Math.abs(Math.cos(o.yaw-y))+DEEP*Math.abs(Math.sin(o.yaw-y));return Math.abs((a.x-b.x)*ax[0]+(a.z-b.z)*ax[1])<r(a)+r(b);});
/** Gap from the middle of a person to a barrier. */
const gap=(p:{x:number;z:number},b:Box)=>{const dx=p.x-b.x,dz=p.z-b.z,x=Math.abs(dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw))-HALF,z=Math.abs(dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw))-DEEP;return Math.hypot(Math.max(0,x),Math.max(0,z));};
describe('Five people put the peds away',()=>{
 for(const {bay,slots} of JOBS)it(slots.length+' peds: nobody walks through anybody or anything, and the feet stay put',()=>{
  const n=slots.length,layout=layoutPedBundle(n),teams=[makeMojoCrew('crew',2),makeMojoCrew('crew',2),makeMojoCrew('crew',1)],actors=teams.flatMap(t=>t.actors),skins=actors.map(a=>new CrewSkin(a,model)),people=new PedestrianActors(),B=new T.Vector3(bay,0,2.8);
  const panels=slots.map(s=>{const g=new T.Group();g.position.copy(s.pos);g.rotation.y=s.yaw;return g;}),fitted=new Set(slots.keys()),packed:Box[]=[],order:number[]=[];let nesting:{i:number;t:number}|null=null;
  const solids=(skip:number|null):PedestrianSolid[]=>[...[...fitted].filter(i=>i!==skip&&!run.away.has(i)).map(i=>({id:'up'+i,x:slots[i].pos.x,z:slots[i].pos.z,yaw:slots[i].yaw,halfX:1.13,halfZ:.09})),...packed.map((b,k)=>({id:'pack'+k,x:b.x,z:b.z,halfX:1.143,halfZ:.038}))];
  actors[0].root.position.set(bay,0,5.03);
  const run:PedPickUp=new PedPickUp({actors,slots,bay:B,panel:i=>panels[i],ready:i=>new T.Vector3(bay+layout[n-1-i].position[0],0,4.35),solids,move:(a,to,q,budget)=>people.move(a.root,to,q,budget),still:()=>false,landed:()=>{},nest:i=>{nesting={i,t:0};},idle:()=>!nesting});
  let time=0,least=9,turn=0,slide=0,slideAt='',busy=0,shown=0;const last=actors.map(a=>({yaw:a.root.rotation.y,down:[false,false],seen:false,boots:a.boots.map(b=>b.getWorldPosition(new T.Vector3()))}));
  while(!run.advance(DT)&&time<240){
   time+=DT;
   if(nesting){const w:{i:number;t:number}=nesting;w.t+=DT;const g=panels[w.i],l=layout[n-1-w.i],u=T.MathUtils.clamp((w.t-2.6)/1,0,1),p=actors[0].root;p.position.set(g.position.x,0,T.MathUtils.lerp(p.position.z,4.35+(2.8+l.position[2]-4.35)*u+.5,.2));p.rotation.y=Math.PI;g.rotation.y=0;g.position.z=4.35+(2.8+l.position[2]-4.35)*u;if(u===1){packed.push({x:g.position.x,z:g.position.z,yaw:0});fitted.delete(w.i);order.push(n-1-w.i);nesting=null;}}
   const seen=actors.filter(a=>a.root.visible);if(seen.length===PED_PICK_UP_CREW)busy++;shown=Math.max(shown,seen.length);
   const up=[...fitted].map(i=>({i,x:panels[i].position.x,z:panels[i].position.z,yaw:panels[i].rotation.y}));
   for(const [k,a] of seen.entries()){
    for(const b of seen.slice(k+1))expect(a.root.position.distanceTo(b.root.position),'two people at '+time.toFixed(2)).toBeGreaterThan(.4);
    for(const b of [...up,...packed]){const d=gap(a.root.position,b);least=Math.min(least,d);expect(d,'person in a barrier at '+time.toFixed(2)+' '+a.root.position.x.toFixed(2)+','+a.root.position.z.toFixed(2)).toBeGreaterThan(.2);}
   }
   for(const a of up)if(run.away.has(a.i))for(const b of [...up.filter(b=>b.i!==a.i),...packed])if(cross(a,b))expect.fail('barriers touch at '+time.toFixed(2)+' '+JSON.stringify([a,b,actors.map(q=>[q.root.position.x.toFixed(2),q.root.position.z.toFixed(2),q.root.rotation.y.toFixed(2)])]));
   actors.forEach((a,k)=>{const s=skins[k],was=last[k],feet=(s as unknown as {feet:Record<string,Foot>}).feet;s.update(DT);a.root.updateWorldMatrix(true,true);const boots=['L','R'].map(n=>new T.Vector3(feet[n].x,0,feet[n].z)),down=['L','R'].map(n=>feet[n].down);
    if(a.root.visible&&!(k===0&&nesting)){const w=Math.abs(Math.atan2(Math.sin(a.root.rotation.y-was.yaw),Math.cos(a.root.rotation.y-was.yaw)))/DT;if(w<60)turn=Math.max(turn,w);
     // The finished 3D person's own feet: one that is down keeps to its spot on the ground (the toe still rolls as the heel lifts). Not the one at the pack, who is only stood in for here.
     if(k&&was.seen)boots.forEach((b,i)=>{const v=Math.hypot(b.x-was.boots[i].x,b.z-was.boots[i].z)/DT;if(down[i]&&was.down[i]&&v>slide){slide=v;slideAt=' (person '+k+' at '+time.toFixed(2)+')';}});}
    was.seen=a.root.visible;was.yaw=a.root.rotation.y;was.boots=boots;was.down=down;});
  }
  console.log(n+' peds: '+time.toFixed(1)+' s, all five on it '+(busy*DT).toFixed(1)+' s, closest '+least.toFixed(2)+' m, turn '+turn.toFixed(1)+' rad/s, planted foot '+slide.toFixed(2)+' m/s'+slideAt);
  expect(run.done).toBe(true);expect(order).toEqual([...slots.keys()]);expect(shown).toBe(5);expect(people.violations).toBe(0);expect(turn).toBeLessThan(6.5);expect(slide,'a planted foot slides'+slideAt).toBeLessThan(.3);
  for(const s of skins)s.dispose();for(const t of teams)t.dispose();
 },60000);
});
