import {expect,it} from 'vitest';
import {EndAssist} from '../src/stadium/end-assist';
import {EndJob,SHAPE,freshSave} from '../src/stadium/end-job';
import {axle,overlaps} from '../src/plant/forklift-motion';
import {boxes,standing} from '../src/plant/traffic';
import {stackSpot} from '../src/stadium/end-plan';
import {solid} from './stadium-end-solid';
/** Two ways a full play once stood still for good. */
const DT=1/40,start=()=>new EndJob({...freshSave(),phase:'work'}),seen=()=>({near:9,turn:0,moving:[],log:[],order:0});
it('a crew with a piece in their hands is never held up by a player who has set theirs down and stands there',()=>{
 const held:string[]=[];
 for(let lifts=1;lifts<=(process.env.WIDE?14:8);lifts++){
  const j=start(),a=new EndAssist();while(j.s.phase==='work'&&j.s.time<400&&!(j.s.mine>=lifts&&j.my.job==='idle'&&!j.s.aboard)){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
  if(j.s.phase!=='work'||j.s.aboard||j.my.job!=='idle')continue;
  const still=j.pairs.map(()=>0),was=j.pairs.map(p=>({...p.c}));let worst=0;
  for(let i=0;i<60/DT;i++){j.step(DT,{});if(i%4===0)solid(j,seen());j.pairs.forEach((p,k)=>{still[k]=k&&p.job==='carry'&&Math.hypot(p.c.x-was[k].x,p.c.z-was[k].z)<1e-4?still[k]+DT:0;was[k]={...p.c};worst=Math.max(worst,still[k]);});}
  /* a queue behind another lift can be twenty seconds */if(worst>25)held.push(lifts+' lifts: '+worst.toFixed(0)+' s');
 }
 expect(held).toEqual([]);
},240000);
it('a machine that has stopped right behind a player rolls back by itself, so they can always come out',()=>{
 const shut:string[]=[];let met=0,tried=0;
 for(const from of process.env.WIDE?[60,100,140,180,220,260,300]:[100,180,260,60,80,120,140,160,200,220,240,280,300,320]){/* whoever it happens to, once the usual three are through */if(met&&++tried>3)break;
  const j=start(),a=new EndAssist();while(j.s.phase==='work'&&j.s.time<from){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
  // The player leaves the driving to the crew, until one of them has set its sights on something in the rows.
  a.drop(j);const m=j.machines[0],after=()=>m.job==='out'&&m.load<0&&m.target>=0&&j.s.stillages[m.target].at==='floor';
  if(j.motion.carrying)continue;j.s.aboard=false;for(let i=0;i<150/DT&&!(after()&&Math.abs(axle(m.motion.pose).x-j.s.stillages[m.target].x)>3);i++)j.step(DT,{});if(!after())continue;
  // And then noses in to that very one, forks home, and does nothing.
  const l=j.s.stillages[m.target];j.s.aboard=true;Object.assign(j.motion.pose,{x:l.x,z:l.z+2.366,heading:Math.PI,speed:0,steer:0,fork:.119});
  const back=()=>[1,2,3].every(d=>!boxes({x:l.x,z:axle(j.motion.pose).z+d,h:Math.PI,load:false},SHAPE,.02).some(b=>j.machines.some(o=>boxes(standing(o.motion.pose,o.motion.carrying),SHAPE,0).some(q=>overlaps(b,q)))));
  let blocked=0,worst=0;for(let i=0;i<90/DT;i++){j.step(DT,{});if(i%4===0)solid(j,seen());blocked=back()?0:blocked+DT;worst=Math.max(worst,blocked);}
  if(worst>1)met++;if(worst>20)shut.push(from+': '+worst.toFixed(0)+' s');expect(j.bumpLog).toEqual([]);
 }
 expect(met,'a machine did stop behind').toBeGreaterThan(0);expect(shut).toEqual([]);
},240000);
it('a player brushed by two lifts at once can always walk out from between them, and steps out by themselves',()=>{
 for(const push of [true,false]){
  const j=start();for(let i=0;i<40;i++)j.step(DT,{});
  // Two pairs with a piece each, one either side, and neither able to get on.
  const [,a,b]=j.pairs,set=(p:typeof a,x:number,z:number,piece:number,to:number,dx:number,dz:number)=>{Object.assign(p,{job:'carry',piece,to,c:{x,z},path:[{x:x+dx,z:z+dz}],area:[{x:.3,z:1.7,hx:1.7,hz:.8,yaw:0}],last:[],t:0,y:1});j.s.stand[piece]=false;p.who.forEach((w,i)=>{w.stop();w.x=x+(i?1.42:-1.42);w.z=z;});};
  const hold=()=>{set(a,1.628,2.137,45,5,0,-1);set(b,-.978,1.153,24,4,1,0);};j.me.stop();j.me.x=.259;j.me.z=1.691;hold();
  for(let i=0;i<9/DT;i++){j.step(DT,push&&i<2/DT?{want:{x:1,z:0}}:{});hold();}
  expect(Math.hypot(j.me.x-.259,j.me.z-1.691),push?'with the stick':'left to it').toBeGreaterThan(.8);
 }
});
it('a load left at an angle against the end of the lorry, with somebody stood right beside it, can always be got out',()=>{
 /* a shift where the player has the last one on the forks, not one of ours */let j=start(),a=new EndAssist();for(const late of [0,2,3,4,5,6,7,11]){j=start();a=new EndAssist();for(let i=0;i<late*5/DT;i++)j.step(DT,{});while(j.s.phase==='work'&&!(j.out>=5&&j.motion.carrying)&&j.s.time<600){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}if(j.s.phase==='work'&&j.motion.carrying)break;}
 expect(j.s.phase).toBe('work');expect(j.motion.carrying).toBe(true);a.drop(j);Object.assign(j.motion.pose,{x:16.134,z:-12.375,heading:-2.183,speed:0,steer:0,fork:.357});Object.assign(j.mate,{x:15.302,z:-14.173});j.mate.stop();for(let i=0;i<1/DT;i++)j.step(DT,{});
 const b=new EndAssist(),from=j.s.time,s=seen();while(j.s.phase==='work'&&j.s.time<from+90){const o=b.next(DT,j);if(o.press)j.press();j.step(DT,o.input);solid(j,s);}
 expect(j.s.phase).toBe('result');},120000);
it('stood holding a piece for minutes costs nothing, and nobody keeps more ground than they are using',()=>{
 const j=start(),a=new EndAssist();while(j.s.time<200&&!(j.my.job==='carry'&&j.my.c.z<.3)){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
 expect(j.my.job).toBe('carry');let most=0;for(let i=0;i<150/DT;i++){j.step(DT,{});for(const p of j.pairs)most=Math.max(most,p.area.length,p.path.length);}
 expect(most).toBeLessThan(60);
});
it('a piece brought in a hand out of line catches the corner of the stillage, and pushing on eases it in',()=>{
 const j=start(),a=new EndAssist();while(j.s.time<200&&!(j.my.job==='carry'&&j.my.c.z<1)){const o=a.next(DT,j);if(o.press)j.press();j.step(DT,o.input);}
 for(const off of [.14,-.14]){const l=j.s.stillages[j.my.to];j.my.c={x:l.x+off,z:l.z+1.2};const goal=l.z+stackSpot(l.kind,j.my.index).z;let set=false;for(let i=0;i<12/DT&&!set;i++){j.step(DT,{want:{x:0,z:j.my.c.z>goal+.04?-1:0}});set=j.ready()?.act==='set';}expect(set,'out by '+off+' '+JSON.stringify([j.my.c,l.x,goal,j.ready()])).toBe(true);}
});
it('one of ours that has turned away from what it set down is not still in it',()=>{
 for(const turned of [0,Math.PI/2,-Math.PI/2,Math.PI]){
  const j=start(),m=j.machines[0],l=j.s.stillages[0];m.left=0;m.job='idle';m.drive=null;m.load=m.target=-1;
  /* eight metres off, whichever way round: along the forks it can still read as home */Object.assign(m.motion.pose,{x:l.x,z:l.z-8,heading:turned,speed:0,steer:0});
  if(turned)expect(m.motion.entry(l).inserted,'the reading that was trusted').toBeGreaterThan(-.2);
  j.step(DT,{});expect(m.left,'turned '+turned.toFixed(1)).toBe(-1);
 }
 /* and right up against it, it is */const j=start(),m=j.machines[0],l=j.s.stillages[0];m.left=0;m.job='idle';m.drive=null;m.load=m.target=-1;Object.assign(m.motion.pose,{x:l.x,z:l.z-2.2,heading:0,speed:0,steer:0});j.step(DT,{});expect(m.left).toBe(0);
});
