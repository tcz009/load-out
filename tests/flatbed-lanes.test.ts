import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {game} from './flatbed-play';
import {FORKLIFT_LEVELS} from '../src/forklift/forklift-data';
import {Banksman} from '../src/forklift/flatbed-banksman';
import {bedPlace,type Lorry} from '../src/forklift/flatbed-load';
import {atGate} from '../src/forklift/gate-man';
import {sizeOf} from '../src/forklift/flatbed-away';
import {GateDrawn,SendOff} from '../src/forklift/flatbed-send-off';
import {CELL_M} from '../src/forklift/jim-spot';
import {depth,loadBox,machineOf,type Box} from '../src/forklift/flatbed-yard';

/** A straight run in, about as long as the machine with its forks, and a hand's width either side. */
const RUN=5.2,SPARE=.1;
type Lane=Box&{what:string;truck?:number;z0?:number;half?:number};
/** Every lane a load of this shift has to use: off the ground in the row, and onto every place on its lorry that would take it. */
function lanes(g:any):Lane[]{
 const out:Lane[]=[],hw=machineOf(g.spec.id).hw,lorries:Lorry[]=g.lorries();
 for(const c of g.cargos){
  const b=loadBox(c.uid,c.typeId,g.lying(c)),wide=Math.abs(Math.cos(b.yaw))*b.hw+Math.abs(Math.sin(b.yaw))*b.hd,deep=Math.abs(Math.cos(b.yaw))*b.hd+Math.abs(Math.sin(b.yaw))*b.hw;
  out.push({x:b.x,z:b.z-deep-RUN/2,yaw:0,hw:Math.max(wide,hw)+SPARE,hd:RUN/2,y0:0,y1:2,id:'lane',what:`${c.typeId} off the ground`});
  const l=lorries[c.truck]!,yaw=((Math.round((b.yaw+Math.PI/2)/(Math.PI/2))%4)+4)%4 as 0|1|2|3,dims=l.state.dimsOf(c.typeId,1,yaw),side=l.x-l.state.W*CELL_M/2;
  for(let z=0;z+dims[2]<=l.state.D;z++){if(!l.state.canPlace(c.typeId,[0,0,z],1,yaw).ok)continue;const at=bedPlace(l,[0,0,z],dims),half=dims[2]*CELL_M/2;
   out.push({x:side-RUN/2,z:at.z,yaw:0,hw:RUN/2,hd:Math.max(half,hw)+SPARE,y0:0,y1:2,id:'lane',what:`${c.typeId} onto lorry ${c.truck+1} at ${at.z.toFixed(1)}`,truck:c.truck,z0:at.z,half});}
 }
 return out;
}
describe('the lanes a load has to use, on every shift',()=>{
 it.each(FORKLIFT_LEVELS.map((l,i)=>[l.number,i] as const))('shift %i: nobody and nothing of ours stands in one',(_,n)=>{
  const g=game(n),off=new SendOff(g.trucks.map((t:any)=>({x:t.x,size:sizeOf(t.spec.grid)}))),gate=new GateDrawn(new T.Group(),off.gate,'#ffffff'),terry=new Banksman(g.lorries());
  const body=(p:{x:number;z:number},id:string):Box=>({x:p.x,z:p.z,yaw:0,hw:.3,hd:.3,y0:0,y1:1.8,id}),stock=new Set(g.cargos.map((c:any)=>c.uid));
  const ours:Box[]=[...g.solids().filter((b:Box)=>!stock.has(b.id)&&b.id!=='bed'&&b.id!=='board'&&b.id!=='cab'),gate.solid,...g.jimBoxes(),...g.trucks.map((_:unknown,i:number)=>body(terry.home(i),'Terry waiting at lorry '+(i+1))),body(atGate(gate,0),'Lee'),body(atGate(gate,1),'Lee, gate open')];
  const all=lanes(g),bad=new Set<string>();expect(all.length).toBeGreaterThan(g.cargos.length);
  for(const lane of all){
   for(const b of ours)if(depth(lane,b)>0)bad.add(`${b.id} ${b.x.toFixed(1)},${b.z.toFixed(1)} in the way of ${lane.what}`);
   // And when Terry steps in for this very load, it is beside its lane.
   if(lane.truck!==undefined&&depth(lane,body(terry.stand(lane.truck,lane.z0!,lane.half!,machineOf(g.spec.id).hw),'Terry'))>0)bad.add('Terry, stepped in, in the way of '+lane.what);
  }
  expect([...bad]).toEqual([]);
 });
 it('Terry leaves the lane to the machine until it is square to the bed and close',()=>{
  const g=game(13),l=g.lorries()[0],t=new Banksman(g.lorries()),home={...t.home(0)},work=(heading:number,left:number,x:number)=>({machine:machineOf(g.spec.id),pose:{x,z:1,heading,shift:0},speed:0,steer:0,forks:.3,seat:null,lorry:l,index:0,z:1,half:.5,need:{left,ask:0,speed:0,on:false}});
  for(let i=0;i<600;i++)t.step(1/60,work(.8,2,-5.5));expect(Math.hypot(t.at.x-home.x,t.at.z-home.z),'still turning').toBeLessThan(.05);
  for(let i=0;i<600;i++)t.step(1/60,work(Math.PI/2,6,-8));expect(Math.hypot(t.at.x-home.x,t.at.z-home.z),'still far off').toBeLessThan(.05);
  for(let i=0;i<900;i++)t.step(1/60,work(Math.PI/2,2.5,-5.5));expect(t.at.z,'stepped in').toBeGreaterThan(home.z+1);
 });
});
