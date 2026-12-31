import {describe,expect,it} from 'vitest';import {ForkliftMotion,axle,forward,wrapAngle,type ForkInput,type StillagePose} from '../src/plant/forklift-motion';
import {SHIFTS} from '../src/toilets/toilet-plan';import {LOADS} from '../src/toilets/toilet-load';import {CARRY,homeFor,standOff,yardSolids} from '../src/toilets/toilet-run';import {CarryWay,type Lead} from '../src/toilets/carry-way';
const DT=1/30,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A player who knows nothing but the arrows and the truck outline: steers for the nearest arrow, forwards or tail first as the outline stands. */
function byTheArrows(m:ForkliftMotion,l:Lead):ForkInput{
 const p=m.pose,a=axle(p),to=l.marks[0],f=forward(p.heading),tail=Math.cos(wrapAngle(l.truck.heading-l.marks.at(-1)!.yaw))<0,dir=tail?-1:1,ex=to.x-a.x,ez=to.z-a.z,along=(ex*f.x+ez*f.z)*dir,left=ex*f.z-ez*f.x,steer=clamp(-Math.atan(2*left/Math.max(.05,along*along+left*left)*m.chassis.wheelbase)/m.chassis.maxSteer,-1,1);
 return {throttle:dir*(l.left<1.2?.3:.55),steer,lift:0};
}
describe('the arrows for a player with a toilet on the forks',()=>{
 it.each(SHIFTS)('shift $n: by the arrows alone, every one on to its mark, most of the way in reverse, nothing and nobody touched',s=>{
  const at=new Map(s.units.map(u=>[u,{kind:u.kind,at:u.stock,set:!!u.set}]));let least=1;
  for(const u of s.units.filter(u=>!u.set).sort((a,b)=>a.lot-b.lot)){
   const solids=yardSolids([...at].filter(([o])=>o!==u).map(([,o])=>o)),h=homeFor(u),m=new ForkliftMotion(h.x,h.z,0,LOADS[u.kind]);Object.assign(m.pose,h,{z:u.stock.z-standOff(u.kind)});let load:StillagePose={...u.stock,y:0},t=0,bumps='';
   const go=(i:ForkInput)=>{const r=m.step(i,DT,solids,[],load);if(r.stillage)load=r.stillage;if(r.event==='bump')bumps+=m.bump+' ';t+=DT;};
   while((!m.carrying||m.pose.fork<CARRY)&&t<20)go({throttle:0,steer:0,lift:.6});expect(m.carrying,u.id).toBe(true);
   const c=m.carried(),a=axle(m.pose),reach=Math.hypot(c.x-a.x,c.z-a.z),way=CarryWay.plan(m.pose,u.mark,0,LOADS[u.kind],reach,solids);expect(way,s.n+' '+u.id+' has a way').toBeTruthy();
   let back=0,all=0,parts='',l=way!.look(m.pose);t=0;
   for(;t<120;){const was=axle(m.pose);l=way!.look(m.pose);if(!parts.endsWith(l.part))parts+=' '+l.part;expect(l.lost,u.id).toBe(false);if(l.part==='in'&&l.left<.06)break;go(byTheArrows(m,l));const now=axle(m.pose),d=Math.hypot(now.x-was.x,now.z-was.z);all+=d;if(m.pose.speed<0)back+=d;}
   expect(bumps,s.n+' '+u.id).toBe('');expect(parts.trim(),u.id).toBe('out back in');while(Math.abs(m.pose.speed)>.02&&t<125)go({throttle:0,steer:0,lift:0});expect(Math.hypot(load.x-u.mark.x,load.z-u.mark.z),s.n+' '+u.id+' on its mark').toBeLessThan(.3);
   least=Math.min(least,back/all);while(m.carrying&&t<140)go({throttle:0,steer:0,lift:-.7});at.set(u,{kind:u.kind,at:u.mark,set:true});
  }
  console.log('shift',s.n,'least in reverse',least.toFixed(2));expect(least).toBeGreaterThan(.3);
 },60000);
 it('the outline faces against the arrows for the part in reverse, and with them for the rest',()=>{
  const u=SHIFTS[0].units[2],h=homeFor(u),m=new ForkliftMotion(h.x,h.z,0,LOADS.wc);m.pose.z=u.stock.z-standOff('wc');const way=CarryWay.plan(m.pose,u.mark,0,LOADS.wc,standOff('wc')-.78,[])!,l=way.look(m.pose);expect(l.part).toBe('out');expect(l.reverse).toBe(false);expect(Math.cos(l.truck.heading-l.marks.at(-1)!.yaw)).toBeGreaterThan(.5);
 });
 it('gives no way when the machine stands across the row',()=>{const u=SHIFTS[0].units[0],m=new ForkliftMotion(0,-20,1.2,LOADS.wc);expect(CarryWay.plan(m.pose,u.mark,0,LOADS.wc,2,[])).toBeNull();});
});
