import {readFileSync} from 'node:fs';
import {beforeAll,describe,expect,it} from 'vitest';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewTemplate} from '../src/render/crew-skin';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {PedestrianActors} from '../src/render/pedestrian-actors';
import {CrewWalk} from '../src/barrier/section-carry';
import {ENTRY_RACK,entryCarry,entryStock} from '../src/barrier/ped-entry-carry';
import {PED_ENTRY_DRAWING,type EntryPiece} from '../src/barrier/ped-entry-plan';

let model:CrewTemplate;beforeAll(async()=>{model=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync(new URL(`../public/${CREW_SKINS.terry}`,import.meta.url))),''));});
type Box={id:string;x:number;z:number;yaw:number;hx:number;hz:number};type Foot={down:boolean;x:number;z:number};const DT=1/60;
const corners=(b:Box)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,k])=>{const x=i*b.hx,z=k*b.hz;return [b.x+x*Math.cos(b.yaw)+z*Math.sin(b.yaw),b.z-x*Math.sin(b.yaw)+z*Math.cos(b.yaw)];});
const cross=(a:Box,b:Box)=>[a.yaw,a.yaw+Math.PI/2,b.yaw,b.yaw+Math.PI/2].every(y=>{const on=(o:Box)=>corners(o).map(c=>c[0]*Math.cos(y)-c[1]*Math.sin(y)),p=on(a),q=on(b);return Math.max(...p)>Math.min(...q)&&Math.max(...q)>Math.min(...p);});
const gap=(p:{x:number;z:number},b:Box)=>{const dx=p.x-b.x,dz=p.z-b.z;return Math.hypot(Math.max(0,Math.abs(dx*Math.cos(b.yaw)-dz*Math.sin(b.yaw))-b.hx),Math.max(0,Math.abs(dx*Math.sin(b.yaw)+dz*Math.cos(b.yaw))-b.hz));};
describe('The entry lanes are built and cleared by one person',()=>{
 for(const part of ['out','home'] as const)it('all eleven pieces '+part+': nothing is walked through, hands stay on, feet stay put',()=>{
  const team=makeMojoCrew('crew',1),a=team.actors[0],skin=new CrewSkin(a,model),people=new PedestrianActors(),gait=new CrewWalk(),fitted=new Set<string>();
  const models=new Map(PED_ENTRY_DRAWING.map(p=>{const g=new T.Group();g.position.copy(entryStock(p));return [p.id,g] as const;}));
  const box=(p:EntryPiece):Box=>{const g=models.get(p.id)!;return {id:p.id,x:g.position.x,z:g.position.z,yaw:g.rotation.y,hx:p.kind==='ped'?1.08:.57,hz:p.kind==='ped'?.03:1.14};};
  const fixed:Box[]=[{id:'rack back',x:ENTRY_RACK.x,z:ENTRY_RACK.z-1.27,yaw:0,hx:1.24,hz:.05},...[-3.2,3.2].map(x=>({id:'arch',x,z:-6.1,yaw:0,hx:.09,hz:.1})),...[-4.7,4.7].map(x=>({id:'kiosk',x,z:-6.92,yaw:0,hx:.74,hz:.72})),...[-3,3].map(x=>({id:'steward',x,z:-4.8,yaw:0,hx:.2,hz:.2}))];
  const order=part==='out'?PED_ENTRY_DRAWING:[...PED_ENTRY_DRAWING].reverse();
  if(part==='home')for(const p of PED_ENTRY_DRAWING){const g=models.get(p.id)!;g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;fitted.add(p.id);}
  a.root.position.set(-6.6,0,3.9);people.move(a.root,a.root.position.clone(),[],0,true);
  let time=0,planted=0,frames=0,least=9,turn=0,slide=0,slideAt='',touch='',hand=0,longest=0,was={yaw:0,feet:[] as {down:boolean;x:number;z:number}[]};
  for(const p of order){
   const g=models.get(p.id)!,others=()=>[...fixed,...PED_ENTRY_DRAWING.filter(q=>q!==p).map(box)],solids=others().map(b=>({id:b.id,x:b.x,z:b.z,yaw:b.yaw,halfX:b.hx,halfZ:b.hz})),at0=time;
   const run=entryCarry({actor:a,gait,model:g,piece:p,home:part==='home',solids,move:(to,q,budget)=>people.move(a.root,to,q,budget)});
   was.yaw=a.root.rotation.y;
   while(true){gait.dt=DT;if(run.next(DT).done)break;time+=DT;expect(time-at0,p.id+' never ends').toBeLessThan(45);a.root.updateWorldMatrix(true,true);skin.update(DT);
    const here=time.toFixed(2)+' '+p.id;
    for(const b of others()){const d=gap(a.root.position,b);if(d<least)least=d;if(d<.17)touch||='person in '+b.id+' at '+here+' gap '+d.toFixed(2);if(cross(box(p),b))touch||='kit touches '+b.id+' at '+here+' person '+a.root.position.toArray().map(n=>n.toFixed(2));}
    if(g.position.distanceTo(entryStock(p))>.3&&Math.hypot(g.position.x-p.x,g.position.z-p.z)>.3)hand=Math.max(hand,Math.abs(Math.hypot(g.position.x-a.root.position.x,g.position.z-a.root.position.z)-(p.kind==='ped'?.4:1.56)));
    turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(a.root.rotation.y-was.yaw),Math.cos(a.root.rotation.y-was.yaw)))/DT);was.yaw=a.root.rotation.y;
    const feet=(skin as unknown as {feet:Record<string,Foot>}).feet,now=['L','R'].map(k=>({...feet[k]}));frames++;if(now.some(f=>f.down))planted++;was.feet.forEach((f,i)=>{const v=Math.hypot(f.x-now[i].x,f.z-now[i].z)/DT;if(f.down&&now[i].down&&v>slide){slide=v;slideAt=here;}});was.feet=now;
   }
   longest=Math.max(longest,time-at0);const end=part==='home'?entryStock(p):new T.Vector3(p.x,0,p.z);expect(g.position.distanceTo(end),p.id).toBeLessThan(.001);expect(Math.abs(Math.sin(g.rotation.y-(part==='home'?0:p.yaw))),p.id+' yaw').toBeLessThan(.001);
  }
  const sum=part+': '+time.toFixed(0)+' s, longest '+longest.toFixed(1)+' s, nearest '+least.toFixed(2)+' m, turn '+turn.toFixed(1)+' rad/s, planted foot '+slide.toFixed(2)+' m/s at '+slideAt+', a foot down '+(100*planted/frames).toFixed(0)+'%, hold '+hand.toFixed(3);
  expect(touch,sum).toBe('');expect(people.violations,sum).toBe(0);expect(turn,sum).toBeLessThan(6.1);expect(slide,sum).toBeLessThan(.3);expect(hand,sum).toBeLessThan(.02);expect(planted/frames,'a foot on the ground '+sum).toBeGreaterThan(.9);console.log(sum);
  skin.dispose();team.dispose();
 },60000);
});
