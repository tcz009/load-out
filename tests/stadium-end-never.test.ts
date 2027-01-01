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
it('a whole shift by an ordinary player gets to the end: one of ours, just done backing out, once shut them in for good',()=>{
 /* start 138 of the three hundred, on foot at the pointer and then at the wheel, at ten pictures a second */let r=138*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,fps=10*(1+(rnd()-.5)*.1);pic.dt=1/fps;
 const j=new EndJob({...freshSave(),phase:'work'}),g=player(j,rnd,[],false,new EndPointer()),k=Math.ceil(40/fps);for(let t=rnd()*2;t>0;t-=DT)j.step(DT,{});
 let was='',since=0;while(j.s.phase==='work'&&j.s.time-since<120){const now=[j.left,j.out,j.s.mine,j.s.aboard,j.s.stillages.map(l=>l.at+l.pieces.length+Number(l.sorted))].join();if(now!==was){was=now;since=j.s.time;}const o=g.next();if(o.done)break;if(o.value.press)j.press();for(let i=0;i<k;i++)j.step(pic.dt/k,{drive:o.value.drive,want:o.value.want});j.events=[];}
 expect(j.s.phase,'at '+j.s.time.toFixed(0)+' s').toBe('result');
},120000);
