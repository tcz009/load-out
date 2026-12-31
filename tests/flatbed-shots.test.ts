import {describe,expect,it} from 'vitest';
import {game} from './flatbed-play';
import * as T from 'three';
import {cutOff,hidden,leavingShot,looksAlong,strapsShot,whole} from '../src/forklift/flatbed-shots';
import {atGate} from '../src/forklift/gate-man';
import {GateDrawn,SendOff} from '../src/forklift/flatbed-send-off';
import {sizeOf} from '../src/forklift/flatbed-away';
import {Banksman} from '../src/forklift/flatbed-banksman';
import {KERB} from '../src/forklift/flatbed-yard';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
describe('watching the lorry go',()=>{
 it('knows whole, cut off and out of the picture',()=>{
  const s={eye:{x:0,y:1.5,z:0},look:{x:0,y:1,z:8},fov:50};
  expect(cutOff(s,1,{x:0,z:8})).toBe(0);expect(cutOff(s,1,{x:0,z:-5})).toBe(0);expect(cutOff(s,1,{x:20,z:8})).toBe(0);
  expect(cutOff(s,1,{x:3.7,z:8})).toBeGreaterThan(0);expect(cutOff(s,1,{x:0,z:1.5})).toBeGreaterThan(.5);
 });
 it('knows when the machine stands in front of the bed',()=>{
  const s={eye:{x:-8,y:5,z:0},look:{x:0,y:1.5,z:0},fov:45},bed={x:0,z:0,hw:1.2,hd:4};
  expect(hidden(s,2,{bed,machine:{x:-4,z:0}})).toBeGreaterThan(.1);expect(hidden(s,2,{bed,machine:{x:-4,z:9}})).toBe(0);expect(hidden(s,2,{bed,machine:{x:6,z:0}})).toBe(0);
 });
 it.each(FORKLIFT_LEVELS.map((l,i)=>[l.number,i] as const))('shift %i: Jim, Terry and Lee are whole or out of the picture, and the machine is not in front of the straps',(_,n)=>{
  const g=game(n),off=new SendOff(g.trucks.map((t:any)=>({x:t.x,size:sizeOf(t.spec.grid)}))),terry=new Banksman(g.lorries()),gate=new GateDrawn(new T.Group(),off.gate,'#ffffff');
  for(let i=0;i<g.trucks.length;i++)for(const [aspect,tall] of [[.636,true],[2.16,false],[1.775,false]] as const)for(const z of [-2.5,0,2.5]){
   const x=g.trucks[i].x,{w,d}=sizeOf(g.trucks[i].spec.grid),line=off.away[i]!.line,people=[g.jimSpot,terry.home(i),atGate(gate,1)],q={bed:{x,z:0,hw:w,hd:d},machine:{x:x-w-3.4,z}};
   const shots={
    straps:{...strapsShot(x,d,tall,z),looks:null},leaving:{...leavingShot(x,line[0]!,tall),looks:looksAlong(line,KERB.x1)}};
   for(const [name,s] of Object.entries(shots)){
    const looks=s.looks??[s.look],count=(eye:any)=>looks.filter(look=>people.some(p=>cutOff({eye,look,fov:s.fov},aspect,p)>.12)).length,eye=whole(s,looks,aspect,people,q),cut=count(eye),behind=hidden({...s,eye},aspect,q);
    if(process.env.SHOTS)console.log('SHOT',n+1,i,aspect,z,name,'cut',count(s.eye),'->',cut,'hidden',hidden(s,aspect,q).toFixed(2),'->',behind.toFixed(2),'moved',eye.x-s.eye.x,eye.y-s.eye.y,eye.z-s.eye.z);
    // While the picture turns, its edge has to go past somebody once: one of the seven.
    expect(cut,`${name}, lorry ${i} at ${aspect}`).toBeLessThanOrEqual(name==='leaving'?1:0);
    if(name==='straps')expect(behind,`straps, lorry ${i} at ${aspect}, machine at ${z}`).toBeLessThan(.1);
   }
  }
 });
});
