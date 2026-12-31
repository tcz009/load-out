import {describe,expect,it} from 'vitest';
import {game} from './flatbed-play';
import {cutOff,lookAfter,looksAlong,whole} from '../src/forklift/flatbed-shots';
import {SendOff} from '../src/forklift/flatbed-send-off';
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
 it.each(FORKLIFT_LEVELS.map((l,i)=>[l.number,i] as const))('shift %i: Jim and Terry are whole or out of the picture as it drives off, both ways up',(_,n)=>{
  const g=game(n),off=new SendOff(g.trucks.map((t:any)=>({x:t.x,size:sizeOf(t.spec.grid)}))),terry=new Banksman(g.lorries());
  for(let i=0;i<g.trucks.length;i++)for(const [aspect,tall] of [[.636,true],[2.16,false],[1.775,false]] as const){
   const x=g.trucks[i].x,line=off.away[i]!.line,looks=looksAlong(line,KERB.x1),shot={eye:{x:x-8,y:tall?7.5:5.4,z:-8.4},look:lookAfter(line[0]!),fov:tall?60:48},people=[g.jimSpot,terry.home(i)];
   const eye=whole(shot,looks,aspect,people,{x,machine:g.fork}),n0=looks.filter(look=>people.some(p=>cutOff({eye,look,fov:shot.fov},aspect,p)>.12)).length;
   const before=looks.filter(look=>people.some(p=>cutOff({...shot,look},aspect,p)>.12)).length;
   if(process.env.SHOTS)console.log('SHOT',n+1,i,aspect,'cut',before,'->',n0,'eye',(eye.x-shot.eye.x),(eye.y-shot.eye.y),(eye.z-shot.eye.z));
   // One of the seven is the moment the edge of the picture goes past somebody as it turns.
   expect(n0,`lorry ${i} at ${aspect}`).toBeLessThanOrEqual(1);
  }
 });
});
