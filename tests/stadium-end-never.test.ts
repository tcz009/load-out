import {expect,it} from 'vitest';
import {EndJob,freshSave,setOff} from '../src/stadium/end-job';
import {AHEAD,LANE_A,REACH,ROW_Z,TRAVEL,bedSlot,slotX} from '../src/stadium/end-plan';
import {toLorry} from '../src/stadium/end-routes';
import {axle} from '../src/plant/forklift-motion';
import {EndPointer} from '../src/stadium/end-way';
import {pic,player} from './stadium-end-anybody';
import {solid} from './stadium-end-solid';
/** The two ways a whole shift once stopped for good with the player at the wheel. Nobody is put back by magic: the others drive round, or make room. */
const DT=1/40;
/** The floor as it was in those shifts: the stand is down, one of ours has a load on for the lorry. */
function floor(n:number,bed:number,pose:{x:number;z:number;heading:number},loaded:number[]){
 const j:any=new EndJob({...freshSave(),phase:'work'}),s=j.s;s.stand.fill(false);s.block.fill(false);s.aboard=true;let piece=0;
 s.stillages.forEach((l:any,i:number)=>{l.pieces=[piece++];l.strapped=l.sorted=true;l.at='floor';l.x=slotX(i);l.z=ROW_Z;l.y=0;l.yaw=0;});
 loaded.forEach((i,k)=>Object.assign(s.stillages[i],{at:'lorry',x:bedSlot(2-k).x,z:bedSlot(2-k).z,y:bedSlot(0).y,lorry:0}));
 const m=j.machines[0],l=s.stillages[n];Object.assign(m.motion.pose,{...pose,speed:0,steer:0,fork:TRAVEL});m.motion.carrying=true;m.motion.hold={x:0,z:REACH,yaw:0};l.at='forks';
 Object.assign(l,{x:pose.x+Math.sin(pose.heading)*(AHEAD+.78),z:pose.z+Math.cos(pose.heading)*(AHEAD+.78),yaw:pose.heading});
 const a=axle(m.motion.pose),steps=toLorry(a,{x:a.x+1,z:LANE_A},bedSlot(bed),true);m.load=n;m.job='out';m.to=bed;m.target=-1;m.drive=setOff(m.who,steps,m.motion.pose,true,'out');return {j,m};
}
it('one of ours with the last place on the lorry goes round a player who has stopped with a load on, and never waits for good',()=>{
 const {j,m}=floor(2,0,{x:-3.56,z:-7.75,heading:-2.42},[0,3]);const l=j.s.stillages[1];
 Object.assign(j.motion.pose,{x:-1.61,z:-9.27,heading:Math.PI,speed:0,steer:0,fork:TRAVEL});j.motion.carrying=true;j.motion.hold={x:0,z:REACH,yaw:0};l.at='forks';Object.assign(l,{x:-1.61,z:-9.27-AHEAD-.78,yaw:Math.PI});
 expect(j.freeBed(),'nowhere for theirs').toBe(-1);const seen={near:9,turn:0,moving:[],log:[],order:0} as any;let t=0;for(;t<90&&j.s.stillages[2].at!=='lorry';t+=DT){j.step(DT,{});solid(j,seen);}
 expect(j.s.stillages[2].at).toBe('lorry');expect(j.bumpLog).toEqual([]);
});
it('one of ours that comes in wide of a load backs off and has another go, and never stands there lifting nothing',()=>{
 const {j,m}=floor(2,0,{x:-3.56,z:-7.75,heading:-2.42},[0,3]);Object.assign(j.motion.pose,{x:30,z:-3});let shoved=false,t=0;
 for(;t<200&&!shoved;t+=DT){j.step(DT,{});const d=m.drive,l=m.target>=0?j.s.stillages[m.target]:null,i=d?d.steps.indexOf(d.step):-1;
  /* Almost there, and it is not where it thinks it is: as it was once left in a real shift, behind the rows and half turned. */
  if(l&&d.step?.kind==='drive'&&d.steps[i+1]&&d.steps[i+1].kind!=='drive'&&!m.motion.carrying&&Math.hypot(m.motion.pose.x-l.x,m.motion.pose.z-l.z)<3.2){shoved=true;for(const o of j.s.stillages)if(o!==l&&o.at==='floor')o.at='gone';Object.assign(m.motion.pose,{x:l.x-2.8,z:l.z-2.04,heading:1.75,speed:0,steer:0});}}
 expect(shoved).toBe(true);const k=m.target,from=t;for(;t<from+90&&!m.motion.carrying;t+=DT)j.step(DT,{});expect(m.motion.carrying,'still at it, forks at '+m.motion.pose.fork.toFixed(2)).toBe(true);expect(m.load).toBe(k);
});
it('one of ours that has rolled right up beside a load to let the player by still goes in to it square',()=>{
 const {j,m}=floor(2,0,{x:-3.56,z:-7.75,heading:-2.42},[0,3]),l=j.s.stillages[2],at={x:4.8,z:-12-AHEAD};/* as it stood in the shift where it never got in: 3.6 along, half turned, its load 4 m off */
 Object.assign(j.motion.pose,{x:.39,z:-9.27,heading:.71,speed:0,steer:0});for(const o of j.s.stillages)if(o!==l)o.at='gone';Object.assign(l,{at:'floor',x:at.x,z:at.z,yaw:0});
 Object.assign(m.motion.pose,{x:3.61,z:-7.87,heading:2.48,speed:0,steer:0,fork:.12});m.motion.carrying=false;m.motion.hold=null;m.load=-1;m.target=2;m.job='out';
 const line=[...Array.from({length:12},(_,k)=>({x:3.9+.9*Math.sin(k*Math.PI/22),z:-8.3-k*.2})),...Array.from({length:7},(_,k)=>({x:4.8,z:-10.8-k*.2}))];
 m.drive=setOff(m.who,[{kind:'drive',path:line,speed:1},{kind:'pick'},{kind:'fork',top:TRAVEL},...toLorry({x:4.8,z:-12},{x:6,z:LANE_A},bedSlot(0),true)],m.motion.pose,false,'out');m.drive.held=2;
 Object.defineProperty(j,'pinned',{configurable:true,get:()=>true});j.letOut(m);expect(m.off,'makes room').toBeTruthy();Object.defineProperty(j,'pinned',{configurable:true,get:()=>false});
 let t=0;for(;t<90&&!m.motion.carrying;t+=DT){if(!m.off)Object.assign(j.motion.pose,{x:-8,z:-3});j.step(DT,{});}
 expect(m.motion.carrying,'still at it at '+[m.motion.pose.x,m.motion.pose.z,m.motion.pose.heading].map((v:number)=>v.toFixed(2)).join()+' against '+m.motion.bump).toBe(true);expect(j.bumpLog).toEqual([]);
});
it('a lift starts when the mate is stood right where the player has to be',()=>{
 const j:any=new EndJob({...freshSave(),phase:'work'});for(let i=0;i<40;i++)j.step(DT,{});
 const i=j.nearPiece()>=0?j.nearPiece():j.choose(j.my,j.me).piece,[a,b]=j.hold2(i),p=j.my;
 Object.assign(j.me,{x:(a.x+b.x)/2+.8,z:a.z-1.15});Object.assign(j.mate,{x:b.x-.1,z:b.z-.33});for(const w of p.who)w.stop();
 j.setOff(p,{...j.choose(p,j.me,(k:number)=>k===i)});expect(p.job).toBe('fetch');p.side=1;/* the player at the right hand end, where the mate is */
 const dt=1/44;/* at some speeds of the picture the one in front had every turn to look for a way, and the other none */let t=0;for(;t<20&&p.job==='fetch';t+=dt)j.step(dt,{});expect(p.job,'still walking up after '+t.toFixed(0)+' s').not.toBe('fetch');expect(t).toBeLessThan(6);
});
it.each([[0,0,0],[-.3,.15,-.06],[.3,.15,0]] as const)('one of ours that stops a hand short of a parked machine backs off and goes round it, from %f, %f, %f',(dx,dz,dh)=>{
 /* it had found a way round, and was held off the cab by nothing but its own brakes: nobody in the way as far as it knew, so it sat there for good */
 const {j,m}=floor(2,1,{x:8.55+dx,z:-4.37+dz,heading:1.874+dh},[]),l=j.s.stillages[2];[0,1].forEach(i=>Object.assign(j.s.stillages[i],{at:'lorry',x:bedSlot(i*2).x,z:bedSlot(i*2).z,y:bedSlot(0).y,lorry:0}));
 j.s.aboard=false;Object.assign(j.motion.pose,{x:12.77,z:-3.46,heading:-.13,speed:0,steer:0});Object.assign(j.me,{x:14.18,z:-3.22});
 const end=toLorry({x:6.3,z:-3.7},{x:7.3,z:LANE_A},bedSlot(1),true),up=end.findIndex((q,i)=>q.kind==='fork'&&end[i-1]?.kind==='drive'),path=[...Array.from({length:28},(_,k)=>({x:6.3+k*.5,z:-3.7-k*.17})),...Array.from({length:14},(_,k)=>({x:19.8+.8*Math.sin((k+1)/14*Math.PI/2),z:-8.3-2.6*(k+1)/14}))];
 m.drive=setOff(m.who,[{kind:'drive',path,speed:1},...end.slice(up)],m.motion.pose,true,'out');
 let t=0;for(;t<90&&l.at==='forks';t+=DT)j.step(DT,{});expect(l.at,'still at '+[m.motion.pose.x,m.motion.pose.z].map((v:number)=>v.toFixed(2)).join()).toBe('lorry');expect(j.bumpLog.filter((b:string)=>/ you /.test(b))).toEqual([]);
});
it.each([[61.4,.45,0,0],[61.4,.45,0,.12],[40,.45,.02,.12]] as const)('two people who meet on the way to their pieces do not step the same way for ever, at %f pictures a second, %f apart, %f, %f',(fps,gapx,jz,ph)=>{const DT=1/fps,jx=0;
 const j:any=new EndJob({...freshSave(),phase:'work'}),s=j.s;s.stand.fill(false);[7,17,24,25,26,33,35,39,40,41,45,46,47].forEach(i=>s.stand[i]=true);s.aboard=false;Object.assign(j.motion.pose,{x:12.6,z:-3.68,heading:.08,speed:0});
 ([['lorry',23.2,-14.32],['floor',4.8,-1.2],['floor',-4.8,-1.2],['lorry',20.6,-14.29],['floor',8,-1.2],['floor',1.6,-1.2]] as const).forEach(([at,x,z],i)=>Object.assign(s.stillages[i],{at,x,z,yaw:0}));
 const k=[6,5,5,9,4,6];s.stillages.forEach((l:any,i:number)=>{l.pieces=Array.from({length:k[i]},(_,q)=>q);l.strapped=l.sorted=l.at==='lorry';if(l.at==='lorry')l.lorry=0;});
 const put=(p:any,piece:number,to:number,a:number[],b:number[],side:number)=>{const w=j.way(piece,to,5);j.setOff(p,{piece,to,index:5,path:w.path,area:w.area});Object.assign(p.who[0],{x:a[0],z:a[1]});Object.assign(p.who[1],{x:b[0],z:b[1]});p.side=side;p.who.forEach((q:any)=>q.stop());p.stuck=ph;};
 put(j.pairs[0],17,1,[6.42,5.98],[3.37+jx,5.96],1);put(j.pairs[1],24,4,[-6.42,5.98],[-5.18,5.98],-1);put(j.pairs[2],33,4,[1.18,5.98],[3.37+jx+gapx,5.94+jz],-1);
 const a=j.pairs[0].who[1];let t=0;for(;t<12&&j.pairs[0].job==='fetch'&&Math.hypot(a.x-5.18,a.z-5.98)>.1;t+=DT)j.step(DT,{});
 expect(Math.hypot(a.x-5.18,a.z-5.98),'the mate never got to the other end').toBeLessThan(.11);expect(t).toBeLessThan(7);
});
it.each([[138,10,'one of ours, just done backing out, once shut them in for good'],[1440,4,'one of ours made room past the end of its move, skipped to the next one, and drove forward at a place behind it into the seats'],[1523,7.6,'told to let the crew by first, while the crew kept the way clear for them'],[157,14,'nose to nose, one of ours once gave them two metres and came straight back, over and over'],[309,10,'having made room, one of ours once came back in a great loop through the other firm'],[171,4,'asked twice to make room, one of ours once stayed right across the way in to the rows'],[596,7.6,'the mate once stood where the player had to be, and neither moved again'],[705,10,'having made room, one of ours once sat there its full time, still in the way, before it made more']] as const)('a whole shift by an ordinary player gets to the end: start %i at %i pictures a second, %s',(start,pictures,_was)=>{
 /* on foot at the pointer and then at the wheel; the one with no pointer finds their own way */let r=start*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,fps=pictures*(1+(rnd()-.5)*.1);pic.dt=1/fps;
 const j=new EndJob({...freshSave(),phase:'work'}),g=player(j,rnd,[],false,start===171?null:new EndPointer()),k=Math.ceil(40/fps);for(let t=rnd()*2;t>0;t-=DT)j.step(DT,{});
 let was='',since=0;while(j.s.phase==='work'&&j.s.time-since<80){const now=[j.left,j.out,j.s.mine,j.s.aboard,j.s.stillages.map(l=>l.at+l.pieces.length+Number(l.sorted))].join();if(now!==was){was=now;since=j.s.time;}const o=g.next();if(o.done)break;if(o.value.press)j.press();for(let i=0;i<k;i++)j.step(pic.dt/k,{drive:o.value.drive,want:o.value.want});j.events=[];}
 expect(j.s.phase,'at '+j.s.time.toFixed(0)+' s').toBe('result');
},120000);
