import {describe,it,expect} from 'vitest';
import {StationDrive,STATION,PED_CARGO,rearBoardEnvelope,bayFor,approachFor,stockFor,stationSouth} from '../src/stadium-exterior/station-drive';
import {initialExterior,exteriorStep,BATCHES,type ExteriorState} from '../src/stadium-exterior/exterior-plan';
import {F25,ForkliftMotion,penetration,stillageRect,stillageSolids,type ForkInput} from '../src/plant/forklift-motion';
import {thumbAxes} from '../src/forklift/drive-input';
const dt=1/60;
describe('native DS35 single-F25 physical delivery',()=>{
 it.each([
  {name:'original deterministic',goal:1.53,touch:false,dy:24,stepDt:1/60,refresh:3,lead:0},
  {name:'native thumb geometry',goal:1.37,touch:true,dy:24,stepDt:1/60,refresh:3,lead:0},
  {name:'native thumb variation',goal:1.40,touch:true,dy:24,stepDt:1/60,refresh:3,lead:-.28},
  {name:'native 45fps delayed thumb update',goal:1.37,touch:true,dy:24,stepDt:1/45,refresh:3,lead:.28},
  {name:'native 30fps shorter arc samples',goal:1.37,touch:true,dy:24,stepDt:1/30,refresh:1,lead:-.28},
  {name:'native lighter reverse thumb',goal:1.37,touch:true,dy:23,stepDt:1/60,refresh:3,lead:.18},
  {name:'native firmer reverse thumb',goal:1.37,touch:true,dy:25,stepDt:1/60,refresh:3,lead:-.18},
 ])('$name: one plant, board, van, all ten side bays and nine returns',({goal,touch,dy,stepDt,refresh,lead})=>{
  let s:ExteriorState=initialExterior(),r=new StationDrive(s);let plant=r.forklift;
  const step=(input:Partial<ForkInput>)=>{
   const prev={...plant.pose};const a=r.step(s,true,{throttle:0,steer:0,lift:0,creep:false,...input},stepDt);
   expect(Math.hypot(plant.pose.x-prev.x,plant.pose.z-prev.z)).toBeLessThan(.15);
   // A conservative independent clearance margin against completed racks
   // over the genuine simulated swept paths. Production contact unchanged.
   if(plant.carrying||r.returning){const fixed=s.delivered.filter(b=>b!==r.activeTag).flatMap(b=>stillageSolids(r.racks[b],PED_CARGO).map(q=>({...q,hx:q.hx+.12,hz:q.hz+.12})));
    expect(plant.overlap(plant.pose,fixed,plant.carrying?r.cargo:null),JSON.stringify({tag:r.activeTag,pose:plant.pose,returning:r.returning})).toBe(0);
   }
   if(a){const x=exteriorStep(s,a);expect(x.issue).toBeUndefined();s=x.state;}
  };
  const until=(input:Partial<ForkInput>,done:()=>boolean,max=8500)=>{for(let i=0;i<max&&!done();i++)step(input);expect(done(),JSON.stringify({tag:r.activeTag,phase:s.transport,cargo:r.cargo,p:plant.pose,truck:r.truck,issue:r.issue,loaded:r.loaded,board:r.board,closing:r.closing,return:r.returning,stage:r.returnStage,arrival:r.arrived})).toBe(true);};
  function turn(goal:number){
   let u:Partial<ForkInput>={};for(let i=0;i<2000;i++){if(i%refresh===0){const e=goal-plant.pose.heading;if(Math.abs(e)<.038)return;const steer=Math.max(-1,Math.min(1,e*4));u=touch?thumbAxes(steer*46,dy,46):{throttle:-.72,steer};}step(u);}
   throw Error('S turn did not reach '+goal);
  }
  for(let n=0;n<BATCHES.length;n++){
   const tag=BATCHES[n]!,bay=bayFor(tag);expect(r.activeTag).toBe(tag);expect(r.cargo).toEqual(stockFor(tag));
   s=exteriorStep(s,{type:'spot'}).state;expect(r.board).toBe(0);until({},()=>r.board===1);
   until({throttle:1,creep:true},()=>plant.entry(r.cargo).inserted>=.89);until({},()=>Math.abs(plant.pose.speed)<.015);
   until({lift:1},()=>plant.carrying&&plant.pose.fork>.46);
   // Keep the virtual cargo low over long stock travel, then lift over the
   // actual native deck only in the marked approach.
   if(r.cargo.z<STATION.yardZ-5.4)until({throttle:1},()=>r.cargo.z>STATION.yardZ-5.4);
   until({},()=>Math.abs(plant.pose.speed)<.015);until({lift:1},()=>plant.carrying&&plant.pose.fork>1.33);
   until({throttle:1,creep:true},()=>r.cargo.z>STATION.yardZ-1.99);until({},()=>Math.abs(plant.pose.speed)<.015);until({lift:-1},()=>r.loaded);
   until({throttle:-1,lift:-1,creep:true},()=>plant.pose.z<STATION.yardZ-STATION.followGap-.1);until({lift:-1},()=>s.transport==='flatbed');expect(r.board).toBe(0);
   const offset=r.cargo.z-r.truck.z;until({throttle:1},()=>s.transport!=='flatbed');
   expect(r.cargo.z-r.truck.z).toBeCloseTo(offset);expect(r.truck.speed).toBe(0);
   if(s.transport==='crossing'){step({throttle:1});expect(r.truck.z).toBe(STATION.crossZ);s=exteriorStep(s,{type:'hold'}).state;}
   until({throttle:1},()=>r.vehicle(s)==='arena');expect(plant).toBe(r.forklift);expect(r.localGap).toBeCloseTo(STATION.followGap,0);
   s=exteriorStep(s,{type:'spot'}).state;until({},()=>r.board===1);until({lift:1},()=>plant.pose.fork>1.20);
   until({throttle:1,creep:true},()=>plant.entry(r.cargo).inserted>=.89);until({},()=>Math.abs(plant.pose.speed)<.015);
   until({lift:1},()=>plant.carrying&&plant.pose.fork>1.33);
   until({throttle:-1,creep:true},()=>r.cargo.z<4.6);until({},()=>Math.abs(plant.pose.speed)<.015);until({lift:-1},()=>plant.pose.fork<.46);
   if(r.cargo.z>approachFor(tag).z+lead)until({throttle:-1},()=>r.cargo.z<approachFor(tag).z+lead);until({},()=>Math.abs(plant.pose.speed)<.015);
   turn(n%2?-goal:goal);turn(0);until({},()=>Math.abs(plant.pose.speed)<.015);
   if(r.cargo.z<bay.z-.65){until({throttle:.56},()=>r.cargo.z>bay.z-.35);until({},()=>Math.abs(plant.pose.speed)<.015);}
   expect(Math.abs(r.cargo.x-bay.x),JSON.stringify({actual:r.cargo,bay})).toBeLessThan(.65);expect(Math.abs(r.cargo.z-bay.z),JSON.stringify({actual:r.cargo,bay})).toBeLessThan(.8);
   until({lift:-1},()=>!plant.carrying);
   until({throttle:-1,lift:-1,creep:true},()=>plant.pose.z<r.cargo.z-3.65);until({},()=>s.delivered.length===n+1);
   expect(r.cargo.y).toBe(0);expect(r.board).toBe(0);
   const placed={...r.cargo},snap=r.snapshot(s),reopened=new StationDrive(s,snap);expect(reopened.done).toBe(true);expect(reopened.racks[tag]).toEqual(placed);
   if(n===BATCHES.length-1)break;
   if(touch&&lead===0){
    // Independent model stress from the just-completed ledger checkpoint.
    // These are hypothetical legal end-of-delivery poses, NOT a shipped
    // movement/placement shortcut and NOT injected into native acceptance.
    for(const outward of [-1,1]){
     const trial=new StationDrive(s,snap),side=n%2?1:-1,park={x:bay.x+side*outward*.64,z:bay.z+outward*.79,y:0,yaw:side*outward*.21};
     trial.racks[tag]=park;
     const rp=trial.forklift.pose;rp.x=park.x;rp.z=park.z-3.78;rp.heading=side*outward*.15;rp.speed=0;rp.steer=0;
     expect(trial.startReturn(s)).toBe(true);
     const prior=s.delivered.slice(0,-1);
     for(let i=0;i<8500&&trial.returning;i++){
      trial.step(s,true,{throttle:-1,steer:0,lift:0},dt);
      const solids=prior.flatMap(b=>stillageSolids(trial.racks[b],PED_CARGO).map(q=>({...q,hx:q.hx+.12,hz:q.hz+.12})));
      expect(trial.forklift.overlap(trial.forklift.pose,solids,null)).toBe(0);
     }
     expect(trial.returning,JSON.stringify({tag,outward,stage:trial.returnStage,pose:rp,issue:trial.issue})).toBe(false);
     expect(Math.abs(rp.x-STATION.truckX),JSON.stringify({tag,outward,pose:rp})).toBeLessThan(.12);
    }
   }
   expect(r.startReturn(s)).toBe(true);until({throttle:-1},()=>!r.returning);expect(r.truck.z).toBeCloseTo(STATION.yardZ);expect(r.racks[tag]).toEqual(placed);
   // Saved physical return checkpoint retains actual prior rack and the one
   // same plant; resume without fabricating poses or replacement plant.
   expect(Math.abs(r.forklift.pose.x-STATION.truckX),JSON.stringify(r.forklift.pose)).toBeLessThan(.12);
  }
  expect(s.delivered).toEqual(BATCHES);expect(s.phase).toBe('arrival-build');
 });
 it('keeps the recorded native tag03 obstruction solid, and reports the blocked angle at low speed',()=>{
  const s:ExteriorState={...initialExterior(),transport:'stadium',active:'03',banksmanReady:true,delivered:['01','02']};
  const r=new StationDrive(s);r.done=false;r.activeTag='03';r.arenaReady=true;r.board=1;r.loaded=false;r.truck.z=STATION.endZ;
  r.racks['01']={x:-20.902921242646574,z:-.40156816245174065,y:0,yaw:.03406577520527828};
  r.racks['02']={x:-15.66249966962679,z:-.43644089408817743,y:0,yaw:-.03147701875979036};
  const p={...r.forklift.pose,x:-18.46055336198415,z:-3.9652456791581874,heading:.1620140378211539,fork:.434409920000001,shift:.0009264147803439098};
  r.cargo={x:-18.010988753240152,z:-1.2204603420104667,y:.286409920000001,yaw:.1620140378211539};
  const c=Math.cos(p.heading),k=Math.sin(p.heading),dx=r.cargo.x-p.x,dz=r.cargo.z-p.z;
  r.forklift.restore({pose:p,hold:{x:dx*c-dz*k-p.shift,z:dx*k+dz*c,yaw:0},carrying:true,trimmed:false});
  const rect=()=>penetration(stillageRect(r.cargo,PED_CARGO),stillageRect(r.racks['02'],PED_CARGO));expect(rect()).toBe(0);
  // Repeated presses at the recorded contact angle cannot tunnel through the stock.
  for(let i=0;i<80;i++){r.step(s,true,{...thumbAxes(46,24,46),lift:0},dt);expect(rect()).toBeLessThan(1e-5);}
  expect(r.issue).toMatch(/Game movement blocked by tag 02 stock/);
  for(let i=0;i<25;i++)r.step(s,true,{throttle:0,steer:0,lift:0},dt);
  expect(r.issue).toMatch(/Game movement blocked/);
  // The intended new row approach is separated from the occupied prior row.
  expect(approachFor('03').z).toBeLessThan(r.racks['02'].z-3.5);
 });
 it('one isolated row per tagged game bay, including worst legal prior parking',()=>{
  const rows=BATCHES.map(b=>bayFor(b).z);expect(new Set(rows).size).toBe(10);
  const all=rows.map((z,i)=>({x:bayFor(BATCHES[i]!).x,z}));
  for(let n=0;n<all.length;n++)for(let a=0;a<n;a++){
   // The published game placement tolerance includes these offsets at either end.
   const p=all[a]!,q=all[n]!;
   for(const x of [-.649,.649])for(const z of [-.799,.799])for(const yaw of [-.219,.219]){
    const old={x:p.x+x,z:p.z+z,yaw,hx:PED_CARGO.hx+.3,hz:PED_CARGO.hz+.3};
    const target={x:q.x,z:q.z,yaw:0,hx:2,hz:3.2};
    expect(penetration(old,target)).toBe(0);
   }
  }
  expect(stationSouth).toBeLessThan(bayFor('10').z-7);
 });
 it('keeps the exact native tag04 swept contact blocked in the old opposing-row witness',()=>{
  const s:ExteriorState={...initialExterior(),transport:'stadium',active:'04',banksmanReady:true,delivered:['01','02','03']};
  const r=new StationDrive(s);r.done=false;r.activeTag='04';r.arenaReady=true;r.board=1;r.truck.z=STATION.endZ;r.loaded=false;
  r.racks['01']=bayFor('01');r.racks['02']={x:STATION.truckX+3,z:0,y:0,yaw:0};
  r.racks['03']={x:-20.92562977194462,z:-8.944040198187455,y:0,yaw:.006018562948413839};
  const p={...r.forklift.pose,x:-16.543886498836404,z:-9.443136219332246,heading:-.9289174837728482,fork:.4483778000000032,shift:.00037373854790345723,steer:-.23407520843742946};
  r.cargo={x:-18.797555715240037,z:-7.758123342700516,y:.30037780000000325,yaw:-.9289174837728482};
  const c=Math.cos(p.heading),k=Math.sin(p.heading),dx=r.cargo.x-p.x,dz=r.cargo.z-p.z;
  r.forklift.restore({pose:p,hold:{x:dx*c-dz*k-p.shift,z:dx*k+dz*c,yaw:0},carrying:true,trimmed:false});
  r.forklift.pose.steer=p.steer;
  for(let i=0;i<80;i++){const e=-1-r.forklift.pose.heading;r.step(s,true,{...thumbAxes(Math.max(-1,Math.min(1,e*4))*46,24,46),lift:0},dt);expect(penetration(stillageRect(r.cargo,PED_CARGO),stillageRect(r.racks['03'],PED_CARGO))).toBeLessThan(1e-5);}
  expect(r.issue).toMatch(/blocked by tag 03 stock/);
 });
 it('reports the actual native tag04 overshoot and accepts only the measured game pocket',()=>{
  const s:ExteriorState={...initialExterior(),active:'04',banksmanReady:true,delivered:['01','02','03']};
  const r=new StationDrive(s);r.done=false;r.activeTag='04';r.board=1;r.loaded=false;r.cargo=stockFor('04');
  r.forklift.pose.x=-18.304780528489964;r.forklift.pose.z=-34.83408843545758;r.forklift.pose.fork=.144;r.forklift.pose.shift=.004780528491410957;
  expect(r.pocket(s)?.inserted).toBeGreaterThan(PED_CARGO.engageMax);
  r.step(s,true,{throttle:0,steer:0,lift:1},dt);expect(r.issue).toMatch(/pocket overshot/);expect(r.forklift.carrying).toBe(false);
  for(let i=0;i<120&&!r.pocket(s)?.engaged;i++)r.step(s,true,{throttle:-.38,steer:0,lift:0,creep:true},dt);
  expect(r.pocket(s)?.engaged).toBe(true);expect(r.prompt(s,true)).toMatch(/pocket READY/);
 });
 it('defaults to original tines in other jobs; uses real authored board envelope',()=>{expect(new ForkliftMotion(0,0,0).tip).toBe(F25.tip);expect(PED_CARGO.forkTip).toBeGreaterThan(F25.tip);const up=rearBoardEnvelope(0),down=rearBoardEnvelope(1);expect(up.z0).toBeGreaterThan(-2.57);expect(down.z0).toBeLessThan(-3.0);expect(down.y0).toBeGreaterThan(.66);expect(down.y1).toBeLessThan(1.13);});
 it('no ready/selection never moves a plant or tailboard',()=>{const s=initialExterior(),r=new StationDrive(s);for(let i=0;i<90;i++)expect(r.step(s,false,{throttle:1,steer:0,lift:1},dt)).toBeNull();expect(r.forklift.pose.z).toBe(STATION.forkZ);expect(r.board).toBe(0);});
});
