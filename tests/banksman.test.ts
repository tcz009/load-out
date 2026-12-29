import {describe,expect,it} from 'vitest';
import {F25,ForkliftAssist,ForkliftMotion,axle,wrapAngle} from '../src/plant/forklift-motion';
import {BANKSMAN,approach,armsFor,comingAt,footprint,nextSign,signWord,standFor,stepClear,type Sign} from '../src/plant/banksman';
import {reverseRun,reverseSteps} from '../src/plant/reverse-run';
import {ReverseView,TURN_VIEW,cannotSeePast} from '../src/plant/reverse-view';
import {LOADS} from '../src/toilets/toilet-load';
const LOAD=LOADS.wc,AHEAD=1.3,SHOULDER=[.191,1.30,0] as const;
describe('banksman signals',()=>{
 const need=(o:object)=>({left:5,ask:0,speed:1.2,on:false,...o});
 it('says what the machine needs next',()=>{
  expect(nextSign(need({}))).toBe('come');expect(nextSign(need({ask:.6}))).toBe('right');expect(nextSign(need({ask:-.6}))).toBe('left');expect(nextSign(need({left:1.8}))).toBe('slow');expect(nextSign(need({left:.02,on:true}))).toBe('stop');expect(nextSign(need({left:.6,lost:true}))).toBe('stop');
 });
 it('says stop soon enough to pull up on the mark, whatever the speed',()=>{
  for(const v of [.3,.6,1,1.5,2.2]){let left=5,speed=v,was:Sign|null=null,react=0;for(let i=0;i<4000&&speed>0;i++){const dt=1/60;was=nextSign(need({left,speed}),was);if(was==='stop'){react+=dt;if(react>BANKSMAN.react)speed=Math.max(0,speed-F25.brake*.75*dt);}left-=speed*dt;}expect(Math.abs(left),'from '+v).toBeLessThan(.15);}
 });
 it('does not flicker between two signals when it is a close thing',()=>{
  let was:Sign|null=null,changes=0;for(let i=0;i<200;i++){const s=nextSign(need({ask:.3+(i%2?.04:-.04)}),was);if(was&&s!==was)changes++;was=s;}expect(changes).toBeLessThanOrEqual(1);
 });
 it('gives left and right as the driver has them, on a mark facing any way',()=>{
  for(const heading of [0,Math.PI/2,Math.PI,-2]){const f=[Math.sin(heading),Math.cos(heading)],l=[f[1],-f[0]],mark={x:3,z:-2};
   for(const side of [1,-1]){const x=mark.x-f[0]*6+l[0]*side,z=mark.z-f[1]*6+l[1]*side,pose={x,z,heading,speed:.8,steer:0,fork:.3,tilt:0,roll:0,shift:0},a=approach(pose,{x:x+f[0]*2,z:z+f[1]*2,y:0,yaw:heading},mark,heading);
    // Standing to the left of the line, it has to go right.
    expect(nextSign(a),heading+' '+side).toBe(side>0?'right':'left');}}
 });
 it('has a word for every signal and hands that the arms can reach without stretching',()=>{
  const all=Object.keys(BANKSMAN.word) as Sign[],shapes=new Set<string>();for(const s of all){expect(signWord(s)).toContain(BANKSMAN.word[s]);for(const to of [1,-1])for(let t=0;t<4;t+=.05){const h=armsFor(s,t,to);[-1,1].forEach((side,i)=>expect(Math.hypot(h[i][0]-side*SHOULDER[0],h[i][1]-SHOULDER[1],h[i][2]),s+i).toBeLessThan(.57));}shapes.add(JSON.stringify(armsFor(s,0)));}
  expect(shapes.size).toBe(all.length-1);// left and right are the same shape, the other way round
  expect(armsFor('left',0,1)[1][0]).toBeGreaterThan(.6);expect(armsFor('left',0,-1)[0][0]).toBeLessThan(-.6);expect(signWord(null)).toBe('');
 });
});
describe('where the banksman stands',()=>{
 const mark={x:0,z:0},pose=(x:number,z:number,heading=0,speed=0)=>({x,z,heading,speed,steer:0,fork:.3,tilt:0,roll:0,shift:0});
 it('is beside the last bit, off the line, short of the mark, and steps clear of a machine that comes at them',()=>{
  const s=standFor({mark,heading:0,cargo:LOAD,ahead:AHEAD,solids:[],pose:pose(0,-9)})!;expect(Math.abs(s.x)).toBeGreaterThanOrEqual(BANKSMAN.beside);expect(s.z).toBeLessThan(-LOAD.hz-.5);
  const p=pose(0,-5,Math.atan2(s.x,s.z+5),1.5);expect(comingAt(p,LOAD,AHEAD,s,2.5)).toBe(true);const to=stepClear(s,p,LOAD,AHEAD,[])!;expect(to).toBeTruthy();expect(comingAt(p,LOAD,AHEAD,to)).toBe(false);
 });
 it('takes the other side when the first is full, and nobody stands there when both are',()=>{
  const block=(x:number)=>({id:'b',x,z:-1.5,hx:1.6,hz:4,label:'a wall'}),ask={mark,heading:0,cargo:LOAD,ahead:AHEAD,pose:pose(0,-9)},free=standFor({...ask,solids:[]})!,other=standFor({...ask,solids:[block(free.side*3)]})!;expect(other.side).toBe(-free.side);expect(standFor({...ask,solids:[block(3),block(-3)]})).toBeNull();
 });
});
describe('reversing with a tall load',()=>{
 it('only counts as tall when it stands above the driver’s eyes',()=>{expect(cannotSeePast(LOAD,.3)).toBe(true);expect(cannotSeePast({...LOAD,loaded:1.1},.3)).toBe(false);});
 const go=(v:ReverseView,speed:number,metres:number,stick=0,tall=true,near=false)=>{for(let m=0;m<metres;m+=Math.abs(speed)/60){v.drive(1/60,speed,tall,stick,near);v.look(1/60);}};
 it('looks back after a good stretch, not for a shunt, and comes round again going forwards',()=>{
  const v=new ReverseView();go(v,-1,TURN_VIEW.after*.7);expect(v.on).toBe(false);go(v,1,.5);go(v,-1,TURN_VIEW.after*.7);expect(v.on,'two short shunts are not one long one').toBe(false);go(v,-1,3.2);expect(v.on).toBe(true);expect(v.turn).toBe(1);go(v,1,TURN_VIEW.forward+1.8);expect(v.on).toBe(false);expect(v.turn).toBe(0);
  go(v,-1,3,0,true,true);expect(v.on,'shunting at a mark').toBe(false);go(v,-1,5,0,false);expect(v.on,'nothing on the forks').toBe(false);
 });
 it('swings smoothly, and never swaps the steering in the middle of a bend',()=>{
  const v=new ReverseView();let was=0,most=0;for(let i=0;i<240;i++){v.drive(1/60,-1.2,true,.8);v.look(1/60);most=Math.max(most,v.turn-was);was=v.turn;}expect(v.turn).toBe(1);expect(most).toBeLessThan(.04);expect(v.sense,'still holding the bend').toBe(1);
  v.drive(1/60,-1.2,true,0);expect(v.sense).toBe(-1);v.drive(1/60,-1.2,true,.9);expect(v.sense).toBe(-1);
 });
});
describe('the crew’s way across in reverse',()=>{
 it('turns round, backs over the open ground, and noses on to the mark',()=>{
  const from={x:0,z:-20},to={x:1.5,z:0},r=reverseRun(from,to,0,LOAD,AHEAD,[])!;expect(r).toBeTruthy();expect(r.reversed).toBeGreaterThan(r.length*.35);
  const m=new ForkliftMotion(from.x,from.z-F25.frontAxle,0,LOAD),a=new ForkliftAssist(reverseSteps(r));let back=0;for(let t=0;t<90&&!a.done;t+=1/60){const i=a.input(m,{x:0,z:50,y:0,yaw:0},1/60);m.step(i,1/60,[],[],{x:0,z:50,y:0,yaw:0});if(m.pose.speed<0)back-=m.pose.speed/60;}
  expect(a.done).toBe(true);const e=axle(m.pose);expect(Math.hypot(e.x-to.x,e.z-to.z)).toBeLessThan(.2);expect(Math.abs(wrapAngle(m.pose.heading))).toBeLessThan(.06);expect(back).toBeGreaterThan(5);
 });
 it('says so when there is no room to turn',()=>{const wall=(x:number)=>({id:'w'+x,x,z:-10,hx:.3,hz:14,label:'a wall'});expect(reverseRun({x:0,z:-20},{x:0,z:0},0,LOAD,AHEAD,[wall(1.6),wall(-1.6)])).toBeNull();});
 it('knows how much ground it covers',()=>{const [body,load]=footprint({x:0,z:0},0,LOAD,AHEAD,0);expect(body.z-body.hz+F25.frontAxle).toBeCloseTo(F25.rear);expect(load.z).toBeCloseTo(AHEAD);});
});
