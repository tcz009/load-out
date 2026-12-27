import {describe,it,expect} from 'vitest';
import {BATCHES,CHANGES,IN_SEGMENTS,OUT_SEGMENTS,crossingFor,initialExterior,exteriorStep,normalExterior,panelsAvailable,scoreExterior,readExterior,EXTERIOR_KEY,type Action,type ExteriorState} from '../src/stadium-exterior/exterior-plan';
import {StationDrive,STATION,bayFor,stockFor} from '../src/stadium-exterior/station-drive';
import {thumbAxes} from '../src/forklift/drive-input';
import {F25,type ForkInput} from '../src/plant/forklift-motion';
import {RecoveryDrive,parkStation,saveStation,readStation} from '../src/stadium-exterior/station-recovery';

// Native 01b609e timeline, 10-reopened-all-staged. Pose sample only, never a player save.
const staged={
 fork:{"x":-13.758898301319727,"z":-86.29238093555367,"heading":-0.03383454860147601,"speed":0,"steer":0,"roll":0,"fork":0.144,"tilt":0,"shift":-0.004283296568162065},
 truck:{"x":-18.3,"z":8.2,"heading":0,"speed":0,"steer":0,"roll":35.26315789473659},
 racks:{
  '01':{"x":-22.720002175673613,"z":-1.205586737930945,"y":0,"yaw":0.03319639189496484},
  '02':{"x":-13.903264236821277,"z":-10.539771213361638,"y":0,"yaw":-0.03213538268370637},
  '03':{"x":-22.692493707495103,"z":-19.571890446164478,"y":0,"yaw":0.03257753203516856},
  '04':{"x":-13.873066487870458,"z":-28.56252240593017,"y":0,"yaw":-0.03160823763391796},
  '05':{"x":-23.03654997537017,"z":-37.81968107206157,"y":0,"yaw":0.031837771871319746},
  '06':{"x":-13.86897506049099,"z":-46.588326871046135,"y":0,"yaw":-0.0338023561851188},
  '07':{"x":-22.750503099633043,"z":-55.5998102747213,"y":0,"yaw":0.03167431530097188},
  '08':{"x":-13.874189731248098,"z":-64.56211072530166,"y":0,"yaw":-0.032147750215830335},
  '09':{"x":-22.72168279011994,"z":-73.56112129924117,"y":0,"yaw":0.03318263678752805},
  '10':{"x":-13.889334280951141,"z":-82.56535948040856,"y":0,"yaw":-0.03383454860173848}
 }
};

function advance(s:ExteriorState,a:Action){
 const result=exteriorStep(s,a);
 if(result.issue)throw Error(result.issue);
 return result.state;
}
// Reducer history and model poses only. No browser state or outbound drive replay.
function fixture(recorded=false){
 let s=initialExterior();
 const apply=(a:Action)=>{s=advance(s,a);};
 for(const batch of BATCHES){
  const tag={batch,bay:batch};
  apply({type:'spot'});apply({type:'load',...tag});apply({type:'travel',...tag});
  if(crossingFor(batch))apply({type:'hold'});
  apply({type:'spot'});apply({type:'deliver',...tag});
 }
 const d=new StationDrive(s);
 for(const b of BATCHES)d.racks[b]=bayFor(b);
 d.activeTag='10';d.done=true;d.arenaReady=true;
 Object.assign(d.forklift.pose,{x:d.cargo.x,z:d.cargo.z-3.75});
 if(recorded){
  Object.assign(d.forklift.pose,staged.fork);
  Object.assign(d.truck,staged.truck);
  for(const b of BATCHES)d.racks[b]={...staged.racks[b]};
 }
 const parked=parkStation(d,s);
 for(const {id,count,turn} of IN_SEGMENTS)apply({type:'fit',id,count,turn});
 apply({type:'advance'});
 for(const p of CHANGES){
  apply({type:'remove',id:p.id});
  const {id,count,turn}=OUT_SEGMENTS.find(q=>q.zone===p.zone&&q.replacement)!;
  apply({type:'fit',id,count,turn});
 }
 apply({type:'advance'});
 for(const p of OUT_SEGMENTS)apply({type:'remove',id:p.id});
 return {s,parked};
}

describe('physical post-show returns',()=>{
 it('keeps actual racks through the drawings and rejects damaged ownership without losing the ledger',()=>{
  const {s,parked}=fixture();
  const store=new Map<string,string>();
  const storage={setItem:(k:string,v:string)=>store.set(k,v),getItem:(k:string)=>store.get(k)??null};
  saveStation(s,parked,storage);
  const q=readStation(storage);
  expect(q.state).toEqual(s);
  expect(RecoveryDrive.resume(q.state,q.recovery)?.activeTag).toBe('10');
  for(const damage of [{activeTag:'01'},{loaded:true},{racks:{}},{fork:null},{cargo:{x:42}}]){
   const bad={...parked,drive:{...parked.drive,...damage}};
   storage.setItem(EXTERIOR_KEY,JSON.stringify({...s,recovery:bad}));
   expect(readStation(storage).recovery).toBeNull();
   expect(readExterior(storage)).toEqual(s);
  }
  storage.setItem(EXTERIOR_KEY,JSON.stringify(s));
  expect(readStation(storage)).toEqual({state:s,recovery:null});
 });
 it('keeps the game stopped without the matching tag and blocks the apron edge',()=>{
  const {s,parked}=fixture(true),d=RecoveryDrive.resume(s,parked)!;
  const u={throttle:-1,steer:0,lift:0};
  const ready=advance(s,{type:'spot'}),before=d.checkpoint(s);
  for(let i=0;i<120;i++){
   d.step(s,true,u,1/60);
   d.step(ready,false,u,1/60);
  }
  expect(d.checkpoint(s)).toEqual(before);
  for(let i=0;i<300;i++)d.step(ready,true,u,1/60);
  expect(d.forklift.bump).toBe('yard end');
  expect(d.issue).toContain('yard end');
  expect(d.cargo).toEqual(staged.racks['10']);
  expect(d.stage).toBe('collect');
  expect(ready.returned).toEqual([]);
 });
 it.each([60,30])('recovers 10 to 01 with swept contact, deck and reopens at %i Hz',hz=>{
  const start=fixture(hz===30);
  let s=start.s,d=RecoveryDrive.resume(s,start.parked)!;
  const reopen=()=>{
   const saved=JSON.parse(JSON.stringify(d.checkpoint(s)));
   const restored=RecoveryDrive.resume(normalExterior(s),saved);
   expect(restored?.racks).toEqual(d.racks);
   expect(restored?.forklift.carrying).toBe(d.forklift.carrying);
   expect(restored?.stage).toBe(d.stage);
   d=restored!;
  };
  const dt=1/hz;
  const step=(u:Partial<ForkInput>={})=>{
   const m=d.forklift,p=m.pose,{x,z}=p;
   const demand={throttle:0,steer:0,lift:0,...u};
   if(hz===30)Object.assign(demand,thumbAxes(demand.steer*46,-demand.throttle*46,46));
   const a=d.step(s,true,demand,dt);
   if(m.bump||Math.hypot(p.x-x,p.z-z)>3.05*dt)throw Error(JSON.stringify([d.activeTag,d.stage,m.bump,p,d.cargo]));
   if(a){
    expect(a).toEqual({type:'return',batch:d.activeTag,bay:d.activeTag});
    expect(d.step(s,true,demand,dt)).toBeNull();
    s=advance(s,a);
    d.acceptReturn(s);
   }
  };
  const until=(u:Partial<ForkInput>,done:()=>boolean)=>{
   for(let i=0;i<6000;i++){if(done())return;step(u);}
   throw Error(JSON.stringify([d.activeTag,d.stage,u,d.issue,d.forklift.pose,d.cargo,d.truck]));
  };
  const stop=()=>until({},()=>Math.abs(d.forklift.pose.speed)<.001);
  // Two opposite steering arcs. No writes to runtime rig transforms.
  const across=(target:number,dir:number)=>{
   const p=d.forklift.pose,dx=target-p.x;
   const throttle=hz===30?.15:.09;
   const limit=hz===30?thumbAxes(46,throttle*46,46).steer:1;
   const peak=Math.sign(dx)*dir*Math.acos(1-Math.abs(dx)*Math.tan(limit*F25.maxSteer)/(2*F25.wheelbase));
   for(const angle of [peak,0]){
    const sign=Math.sign(angle-p.heading),steer=-dir*sign;
    until({steer},()=>Math.abs(p.steer-steer)<.0001);
    until({steer,throttle:throttle*dir},()=>sign*(angle-p.heading)<.001);
    until({steer},()=>!p.speed);
   }
   until({},()=>Math.abs(p.steer)<.0001);
  };
  for(const tag of [...BATCHES].reverse()){
   const home=stockFor(tag);
   expect(d.activeTag).toBe(tag);
   if(d.stage==='empty'){until({throttle:1},()=>d.stage==='collect');}
   s=advance(s,{type:'spot'});
   until({},()=>d.board===1);
   const fork=()=>d.forklift.pose;
   if(tag!=='10')across(d.cargo.x-Math.sin(d.cargo.yaw)*3.5,-1);
   // Track the actual rack centre rather than driving blind after an arc.
   for(let i=0;d.cargo.z-fork().z>3.6&&i<1300;i++){
    step({throttle:.65,steer:3*(fork().heading-d.cargo.yaw)+.45*(fork().x-d.cargo.x+Math.sin(d.cargo.yaw)*(d.cargo.z-fork().z)),creep:true});
   }
   until({throttle:1,creep:true},()=>d.forklift.entry(d.cargo).inserted>=.89);stop();
   until({lift:1},()=>d.forklift.carrying&&fork().fork>.46);
   if(tag==='10'){
    reopen();
    const mixed=d.checkpoint(s);mixed.drive.loaded=true;
    expect(RecoveryDrive.resume(s,mixed)).toBeNull();
   }
   across(STATION.truckX,1);
   for(let i=0;d.cargo.z<2.8&&i<4000;i++){
    const steer=2*fork().heading+.14*(d.cargo.x-STATION.truckX);
    step({throttle:1,steer});
   }
   stop();
   until({lift:1},()=>fork().fork>1.33);
   until({throttle:1,creep:true},()=>d.cargo.z>STATION.endZ-1.99);stop();
   until({lift:-1},()=>d.loaded);
   until({throttle:-1,lift:-1,creep:true},()=>fork().z<STATION.endZ-STATION.followGap-.1);
   until({lift:-1},()=>d.stage==='haul');
   const offset=d.cargo.z-d.truck.z;
   until({throttle:-1},()=>d.truck.z<1);
   if(tag==='09'){
    reopen();
    const mismatch=d.checkpoint(s);mismatch.drive.truck.z+=1;
    expect(RecoveryDrive.resume(s,mismatch)).toBeNull();
   }
   until({throttle:-1},()=>d.stage==='unload');
   expect(d.cargo.z-d.truck.z).toBeCloseTo(offset,5);
   until({},()=>d.board===1);
   until({lift:1},()=>fork().fork>1.20);
   until({throttle:1,creep:true},()=>d.forklift.entry(d.cargo).inserted>=.89);stop();
   until({lift:1},()=>d.forklift.carrying&&fork().fork>1.33);
   until({throttle:-1,creep:true},()=>d.cargo.z<STATION.yardZ-3.65);stop();
   until({lift:-1},()=>fork().fork<.46);
   for(let i=0;d.cargo.z-home.z>.85&&i<4500;i++){
    const steer=-2*fork().heading+.12*(fork().x-home.x);
    step({throttle:-1,steer});
   }
   stop();
   until({throttle:-.35},()=>d.cargo.z<home.z+.04);stop();
   until({lift:-1},()=>!d.forklift.carrying);
   if(tag==='10'){
    const wrong=d.checkpoint(s);wrong.stage='finish';
    wrong.drive.cargo.z+=2;wrong.drive.racks[tag].z+=2;
    expect(RecoveryDrive.resume(s,wrong)).toBeNull();
   }
   until({throttle:-1,creep:true},()=>fork().z<home.z-3.63);stop();
   until({},()=>s.returned.includes(tag));
   expect(d.racks[tag].y).toBe(0);
   if(s.returned.length===5)reopen();
  }
  expect(s.returned).toEqual([...BATCHES].reverse());
  expect(s.history).toHaveLength(98);
  expect(scoreExterior(normalExterior(s))).toBe(100);
  expect(panelsAvailable(s)).toBe(0);
 });
});
