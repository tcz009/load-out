import {describe,expect,it} from 'vitest';
import {ARRIVE,BAYS,GROUND_X,HOLD,LORRY,SITE,STILLAGE,TMF,WORKED,deliveryAt,loadingAt,type MachinePose,type Spot} from '../src/barrier/steelshield-moves';
import {penetration} from '../src/plant/forklift-motion';
type Box={x:number;z:number;hx:number;hz:number;yaw:number;y0:number;y1:number;id:string};
const box=(p:Spot,z0:number,z1:number,half:number,y0:number,y1:number,id:string,x=0):Box=>({x:p.x+Math.cos(p.heading)*x+Math.sin(p.heading)*(z0+z1)/2,z:p.z-Math.sin(p.heading)*x+Math.cos(p.heading)*(z0+z1)/2,hx:half,hz:(z1-z0)/2,yaw:p.heading,y0,y1,id});
const machine=(p:MachinePose,own:boolean):Box[]=>own?[box(p,-TMF.tail,.38,TMF.half,p.y+.05,p.y+.5,'legs'),box(p,-TMF.tail,-.9,.85,p.y,p.y+2.3,'body'),box(p,TMF.heel+p.reach-.4,TMF.heel+p.reach,.66,p.y+p.fork+.06,p.y+p.fork+1,'carriage'),...[-1,1].map(s=>box(p,TMF.heel+p.reach,TMF.tip+p.reach,.065,p.y+p.fork-.045,p.y+p.fork,'tine',s*STILLAGE.pocket))]
 :[box(p,SITE.rear-SITE.axle,SITE.face-SITE.axle-.25,SITE.half,.05,2.1,'body'),...[-1,1].map(s=>box(p,SITE.face-SITE.axle,SITE.forkTip-SITE.axle,.045,p.fork-.065,p.fork,'tine',s*STILLAGE.pocket))];
const load=(s:{x:number;y:number;z:number},id:string):Box=>({x:s.x,z:s.z,hx:STILLAGE.hx,hz:STILLAGE.hz,yaw:0,y0:s.y+STILLAGE.top+.004,y1:s.y+1.25,id});
const hits=(a:Box[],b:Box[],slack=.004)=>a.flatMap(p=>b.filter(q=>Math.min(p.y1,q.y1)-Math.max(p.y0,q.y0)>slack&&penetration(p,q)>slack).map(q=>p.id+'/'+q.id));
const times=(from=0)=>Array.from({length:Math.ceil((WORKED-from)/.05)+1},(_,i)=>Math.min(WORKED,from+i*.05));
describe('SteelShield delivery: lorry, its own forklift and the site forks',()=>{
 it('drives in with the forklift hung clear of the road and both stillages on the deck',()=>{
  for(const t of [0,ARRIVE/2,ARRIVE,HOLD-.1]){const p=deliveryAt(t);expect(p.tmf.y).toBeCloseTo(TMF.hang);expect(p.tmf.z-p.lorryZ).toBeCloseTo(-LORRY.tail+TMF.tailGap);expect(p.stillages.map(s=>s.on)).toEqual(['lorry','lorry']);expect(p.driver.seat).toBe(false);}
  expect(deliveryAt(0).lorryZ).toBeGreaterThan(LORRY.z+20);expect(deliveryAt(ARRIVE).lorryZ).toBeCloseTo(LORRY.z);
  expect(deliveryAt(HOLD-.8).chains).toBeGreaterThan(0);expect(deliveryAt(HOLD).chains).toBe(0);
 });
 it('keeps the machine on the ground once it is off, and only then lets it lift',()=>{
  let off=false,lifted=[false,false];
  for(const t of times()){const p=deliveryAt(t);if(p.tmf.y===0&&t>HOLD)off=true;p.stillages.forEach((s,i)=>{if(s.on==='forks')lifted[i]=true;});if(off)expect(p.tmf.y).toBe(0);if(lifted[0])expect(off).toBe(true);expect(p.site.y).toBe(0);}
  expect(off).toBe(true);expect(lifted).toEqual([true,true]);
  expect(deliveryAt(WORKED).stillages).toEqual(BAYS.map(b=>({x:GROUND_X,y:0,z:b.z,on:'ground'})));
 });
 it('never passes one thing through another, wheels, forks or load',()=>{
  const seen=new Set<string>();
  for(const t of times(HOLD)){
   const p=deliveryAt(t),m=machine(p.tmf,true),f=machine(p.site,false),s=p.stillages.map((q,i)=>load(q,'stillage'+i));
   const deck:Box={x:LORRY.x,z:LORRY.z-(LORRY.tail+LORRY.front)/2,hx:LORRY.side,hz:(LORRY.front-LORRY.tail)/2,yaw:0,y0:.05,y1:LORRY.deckY,id:'lorry'};
   // Hung or letting itself down, its forks are in the lorry's own pockets.
   const out=p.tmf.z>LORRY.z-LORRY.tail+TMF.tip+.02||p.tmf.x>LORRY.x+1;
   for(const h of [...hits(out?m:m.filter(b=>b.id!=='tine'),[deck]),...hits(f,[deck]),...hits(m,f),...hits(s,[deck]),...hits([s[0]],[s[1]]),...hits(m,s),...hits(f,s)])seen.add(h+' at '+t.toFixed(1));
  }
  expect([...seen].slice(0,12)).toEqual([]);
 });
 it('has the tines well under the load and past its middle whenever it is carried',()=>{
  let carried=0;
  for(const t of times(HOLD)){const p=deliveryAt(t);p.stillages.forEach((s,i)=>{if(s.on!=='forks')return;carried++;const m=i?p.site:p.tmf,tip=i?SITE.forkTip-SITE.axle:TMF.tip+m.reach,heel=i?SITE.face-SITE.axle:TMF.heel+m.reach,mid=(s.x-m.x)*Math.sin(m.heading)+(s.z-m.z)*Math.cos(m.heading);
   expect(tip-mid).toBeGreaterThan(.25);expect(mid-STILLAGE.hx-heel).toBeCloseTo(.03);expect(m.fork-s.y).toBeCloseTo(STILLAGE.top);});}
  expect(carried).toBeGreaterThan(60);
 });
 it('moves without a jump, and at a yard pace',()=>{
  let a=deliveryAt(0);
  for(const t of times().slice(1)){const b=deliveryAt(t),dt=.05;for(const k of ['tmf','site'] as const){if(t>ARRIVE)expect(Math.hypot(b[k].x-a[k].x,b[k].z-a[k].z)/dt).toBeLessThan(4);expect(Math.abs(b[k].fork-a[k].fork)).toBeLessThan(.16);expect(Math.abs(b[k].reach-a[k].reach)).toBeLessThan(.12);}
   b.stillages.forEach((s,i)=>expect(Math.abs(s.y-a.stillages[i].y)).toBeLessThan(.12));a=b;}
 });
 it('loads in the opposite order: the forklift goes back on the lorry last, then it leaves',()=>{
  const start=loadingAt(0);expect(start.stillages.every(s=>s.on==='ground')).toBe(true);
  let loaded=0,hung=0,gone=0;for(const t of times()){const p=loadingAt(t);if(!loaded&&p.stillages.every(s=>s.on==='lorry'))loaded=t;if(!hung&&p.tmf.y>TMF.hang-.001)hung=t;if(!gone&&p.lorryZ<LORRY.z-.01)gone=t;}
  expect(loaded).toBeGreaterThan(0);expect(hung).toBeGreaterThan(loaded);expect(gone).toBeGreaterThan(hung);
  const end=loadingAt(WORKED);expect(end.lorryZ).toBeCloseTo(LORRY.z-LORRY.goes);expect(end.chains).toBe(1);expect(end.driver.out).toBe(false);
 });
});
