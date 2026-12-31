import {describe,expect,it} from 'vitest';import {ForkliftMotion,axle,forward,wrapAngle,type ForkInput,type StillagePose} from '../src/plant/forklift-motion';
import {SHIFTS} from '../src/toilets/toilet-plan';import {LOADS} from '../src/toilets/toilet-load';import {CARRY,homeFor,standOff,yardSolids} from '../src/toilets/toilet-run';import {CarryWay,inSight,wayOnScreen,type Lead} from '../src/toilets/carry-way';
const DT=1/30,clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** A player who knows nothing but the arrows and the truck outline: steers for the nearest arrow, forwards or tail first as the outline stands. */
function byTheArrows(m:ForkliftMotion,l:Lead):ForkInput{
 const p=m.pose,a=axle(p),to=l.marks[0],f=forward(p.heading),tail=Math.cos(wrapAngle(l.truck.heading-l.marks.at(-1)!.yaw))<0,dir=tail?-1:1,ex=to.x-a.x,ez=to.z-a.z,along=(ex*f.x+ez*f.z)*dir,left=ex*f.z-ez*f.x,steer=clamp(-Math.atan(2*left/Math.max(.05,along*along+left*left)*m.chassis.wheelbase)/m.chassis.maxSteer,-1,1);
 return {throttle:dir*(l.left<1.2?.3:.55),steer,lift:0};
}
/** Somebody who sees only the small arrow in the readout, in steps of five degrees and a fifth of a second late, and turns towards it. */
function byTheReadout(m:ForkliftMotion,l:Lead,turn:number,facing:number,/** how sharply they answer it: metres; less is sharper */hand=1.8):ForkInput{
 const p=m.pose,dir=l.reverse?-1:1,go=facing-Math.round(turn*36/Math.PI)*Math.PI/36,f=forward(p.heading),along=(Math.sin(go)*f.x+Math.cos(go)*f.z)*dir,left=(Math.sin(go)*f.z-Math.cos(go)*f.x)*1.8,steer=clamp(-Math.atan(2*left/1.8/hand*m.chassis.wheelbase)/m.chassis.maxSteer,-1,1);
 return {throttle:dir*(l.left<1.2||along<.5?.3:.55),steer:along<0?Math.sign(steer||1):steer,lift:0};
}
export type Trip={who:string;ok:boolean;why:string;off:number;/** degrees a second the arrow turns, over a quarter of a second: the fastest, and what it stays under for 95 in 100 */turns:number;usual:number;/** times it swings back by 8 degrees or more */wavers:number};
/** Every toilet of a shift by the arrow alone, first driven off a little wrong by hand. `aim` can put another aim in, to compare. */
function trips(s:typeof SHIFTS[number],stray:number,hand:number,aim?:(l:Lead)=>void):Trip[]{
 const at=new Map(s.units.map(u=>[u,{kind:u.kind,at:u.stock,set:!!u.set}])),got:Trip[]=[];
 for(const u of s.units.filter(u=>!u.set).sort((a,b)=>a.lot-b.lot)){
  const solids=yardSolids([...at].filter(([o])=>o!==u).map(([,o])=>o)),h=homeFor(u),m=new ForkliftMotion(h.x,h.z,0,LOADS[u.kind]);Object.assign(m.pose,h,{z:u.stock.z-standOff(u.kind)});let load:StillagePose={...u.stock,y:0},t=0,hit='';
  const go=(i:ForkInput)=>{const r=m.step(i,DT,solids,[],load);if(r.stillage)load=r.stillage;if(r.event==='bump'&&!hit)hit=m.bump+' at '+[m.pose.x,m.pose.z,m.pose.heading].map(v=>v.toFixed(2));t+=DT;};
  while((!m.carrying||m.pose.fork<CARRY)&&t<20)go({throttle:0,steer:0,lift:.6});
  const c=m.carried(),a=axle(m.pose),way=CarryWay.plan(m.pose,u.mark,0,LOADS[u.kind],Math.hypot(c.x-a.x,c.z-a.z),solids)!;
  for(let k=0;k<30&&stray;k++)go({throttle:.4,steer:stray,lift:0});hit='';
  const facing=.7,late:number[]=[],parts:string[]=[];let l=way.look(m.pose),why='',still=0,was=axle(m.pose);t=0;
  while(!why){l=way.look(m.pose);/* The outline of the truck and the arrow say the same: this end first. */if(!aim&&l.part!=='in'&&!l.lost){const x=axle(m.pose);expect(Math.cos(l.truck.heading-Math.atan2(l.aim.x-x.x,l.aim.z-x.z))*(l.reverse?-1:1),u.id+' '+l.part+' '+l.left.toFixed(1)).toBeGreaterThan(.2);}aim?.(l);late.push(wayOnScreen(l,m.pose,facing));parts.push(l.part);if(l.lost)why='lost';else if(l.part==='in'&&l.left<.9)break;go(byTheReadout(m,l,late[Math.max(0,late.length-7)],facing,hand));const q=axle(m.pose);still=Math.hypot(q.x-was.x,q.z-was.z)<.002?still+DT:0;was=q;if(hit)why='hit '+hit;else if(still>4)why='stuck';else if(t>120)why='too long';}
  // From one part of the way to the next it turns right round, and is meant to: not counted.
  const rate=late.flatMap((v,k)=>k>7&&parts[k-7]===parts[k]?[Math.abs(wrapAngle(v-late[k-7]))*180/Math.PI/(7*DT)]:[]).sort((a,b)=>a-b);let wavers=0,peak=0,sum=0,way1=0;for(let k=1;k<late.length;k++){if(parts[k]!==parts[k-1]){peak=sum=way1=0;continue;}sum+=wrapAngle(late[k]-late[k-1])*180/Math.PI;if(way1>=0&&sum>peak||way1<=0&&sum<peak){if(Math.abs(sum-peak)>0&&!way1&&Math.abs(sum)>=8)way1=Math.sign(sum);if(way1||Math.abs(sum)>Math.abs(peak))peak=sum;}else if(way1&&Math.abs(sum-peak)>=8){wavers++;way1=-way1;peak=sum;}}
  const q=axle(m.pose),e=l.marks.at(-1)!,off=Math.abs((e.x-q.x)*Math.cos(e.yaw)-(e.z-q.z)*Math.sin(e.yaw));got.push({who:s.n+' '+u.id+' stray '+stray+' hand '+hand,ok:!why&&off<.35&&Math.abs(wrapAngle(m.pose.heading))<.35,why:why+' in '+l.part+', '+l.left.toFixed(1)+' m left, stands '+[m.pose.x,m.pose.z,m.pose.heading].map(v=>v.toFixed(2)),off,turns:rate.at(-1)??0,usual:rate[Math.floor(rate.length*.95)]??0,wavers});
  at.set(u,{kind:u.kind,at:u.mark,set:true});
 }
 return got;
}
describe('the arrows for a player with a toilet on the forks',()=>{
 it.each(SHIFTS)('shift $n: by the small arrow alone, from five starts, by a calm, a middling and a sharp hand, every one gets there and touches nothing',s=>{
  const all=[0,-.3,.3,-.6,.6].flatMap(stray=>[2.4,1.8,1.4].flatMap(hand=>trips(s,stray,hand)));for(const t of all)if(!t.ok)console.log('NOT',t.who,t.why,t.off.toFixed(2));console.log('shift',s.n,'trips',all.length,'worst off the line',Math.max(...all.map(t=>t.off)).toFixed(2));const calm=(name:string,list:Trip[])=>console.log('ARROW',name,'shift',s.n,'fastest',Math.max(...list.map(t=>t.turns)).toFixed(0),'usual at most',Math.max(...list.map(t=>t.usual)).toFixed(0),'degrees a second, swings back',list.reduce((n,t)=>n+t.wavers,0),'times in',list.length,'trips');calm('new',all);calm('old',[0,.6].flatMap(stray=>trips(s,stray,1.8,l=>{l.aim=l.marks[Math.min(1,l.marks.length-1)];})));expect(all.filter(t=>!t.ok).map(t=>t.who+' '+t.why)).toEqual([]);
 },60000);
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
 it('the arrow in the readout: straight up ahead, right to the right, and down when the way is towards whoever looks',()=>{
  const m=new ForkliftMotion(0,0,0,LOADS.wc),a=axle(m.pose),to=(x:number,z:number)=>({aim:{x:a.x+x,z:a.z+z}}) as Lead,deg=(l:Lead,facing:number)=>Math.round(Math.abs(wayOnScreen(l,m.pose,facing))*180/Math.PI)*Math.sign(Math.round(wayOnScreen(l,m.pose,facing)*100));
  // Looking along +z, the right hand is at -x.
  expect(deg(to(0,3),0)).toBeCloseTo(0);expect(deg(to(-3,0),0)).toBe(90);expect(deg(to(3,0),0)).toBe(-90);expect(Math.abs(deg(to(0,-3),0))).toBe(180);expect(Math.abs(deg(to(0,-3),Math.PI))).toBe(0);
 });
 it('an arrow is only drawn where nothing stands in front of it',()=>{
  const box={id:'x',x:0,z:0,hx:.6,hz:.6,yaw:.4,y1:2.2},eye={x:0,y:3,z:-6};expect(inSight(eye,{x:0,z:1.5},[box])).toBe(false);expect(inSight(eye,{x:3,z:1.5},[box])).toBe(true);expect(inSight(eye,{x:0,z:-2},[box])).toBe(true);expect(inSight({...eye,y:30},{x:0,z:6},[box])).toBe(true);
 });
 it('gives no way when the machine stands across the row',()=>{const u=SHIFTS[0].units[0],m=new ForkliftMotion(0,-20,1.2,LOADS.wc);expect(CarryWay.plan(m.pose,u.mark,0,LOADS.wc,2,[])).toBeNull();});
});
