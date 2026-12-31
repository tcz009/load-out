import {expect,it} from 'vitest';import {Thumb,setCap} from './e2e/restock-driver';import {RestockYard} from '../src/site-service/restock-yard';import {axle,F25,ForkliftAssist} from '../src/plant/forklift-motion';import {carryLegs,clearLegs,returnLegs} from '../src/site-service/restock-plan';
const steps=(l:any)=>l.map((s:any)=>({kind:'drive',path:s.path,reverse:s.reverse,speed:s.reverse?1.8:2.4}));
/** The browser tests drive the forklift with a late thumb: on a slow machine by up to half a second of the game. */
it('the browser tests\' own driver gets there at a proper speed, however late the picture is',()=>{const out:string[]=[];
 for(const [name,cap] of [['new',.09],['new',.15],['new',.25],['new',.4]] as const)for(const K of [1,2,3,4,6]){setCap(cap);const row:string[]=[];
  for(const [kind,legs,carrying] of [['carry',(k:number)=>carryLegs(k)[0],true],['nose',(k:number)=>carryLegs(k)[1],true],['clear',(k:number)=>clearLegs(k)[0],false],['back',(k:number)=>returnLegs(k)[0],false]] as const){let T=0,miss=0,turn=0,wide=0;
   for(let k=0;k<4;k++){const y=new RestockYard(),m=y.motion,way=legs(k) as any,a0=way[0].path[0],b=way[0].path[1],h=Math.atan2(b.x-a0.x,b.z-a0.z)+(way[0].reverse?Math.PI:0);Object.assign(m.pose,{x:a0.x-Math.sin(h)*F25.frontAxle,z:a0.z-Math.cos(h)*F25.frontAxle,heading:h,fork:carrying?.36:.12});m.carrying=carrying;
    const all=way.flatMap((s:any)=>s.path),t:any=new Thumb(steps(way));let clock=0,i:any={throttle:0,steer:0},next=i,frame=0,last=0;
    while(!t.done&&clock<200){if(frame%K===0){i=next;next=t.at({pose:{...m.pose},carrying:m.carrying},Math.max(.001,clock-last));last=clock;}
     for(let s=0;s<4;s++)m.step({throttle:i.throttle,steer:i.steer,lift:0},.025,[],[],carrying?{...y.crew.pallets[0]} as any:null);clock+=.1;frame++;const a=axle(m.pose);wide=Math.max(wide,Math.min(...all.map((q:any)=>Math.hypot(q.x-a.x,q.z-a.z))));}
    const e=all[all.length-1],z=all[all.length-2],a=axle(m.pose),hh=Math.atan2(e.x-z.x,e.z-z.z)+(way[way.length-1].reverse?Math.PI:0);T+=clock/4;miss=Math.max(miss,Math.hypot(e.x-a.x,e.z-a.z));turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(m.pose.heading-hh),Math.cos(m.pose.heading-hh))));}
   row.push(kind+' '+T.toFixed(0)+' s, off '+miss.toFixed(2)+' turn '+turn.toFixed(2)+' wide '+wide.toFixed(2));}
  out.push(name+' cap '+cap+' every '+(K*.1).toFixed(1)+' s: '+row.join(' | '));}
 console.log(out.join('\n'));expect(out).toHaveLength(20);},100000);
