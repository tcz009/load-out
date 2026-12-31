
import {appendFileSync as put} from 'node:fs';import {it} from 'vitest';
import {EndJob,freshSave} from '../../src/stadium/end-job';import {EndPointer} from '../../src/stadium/end-way';
import * as A from './any-new';import * as H from './hands-new';
const OUT=process.env.OUT!,LIST=(process.env.LIST??'').split(' ').filter(Boolean);
it('whole',()=>{for(const what of LIST){const [who,n]=what.split(':'),seed=Number(n),h=new A.Held(),log:string[]=[];let j:any=new EndJob({...freshSave(),phase:'work'}),g:any,k=1,r=seed*(who==='careless'?15485:7919);const rnd=()=>(r=(r*48271)%2147483647)/2147483647;A.pic.dt=1/40;
 if(who==='held'){const fps=[4,5.6,7.6,10,14,20,30,40,60][seed%9]*(1+(rnd()-.5)*.1);k=Math.max(1,Math.ceil(40/fps));A.pic.dt=1/fps;g=A.player(j,rnd,log,false,new EndPointer());for(let t=rnd()*2;t>0;t-=1/40)j.step(1/40,{});}else g=H.player(j,rnd,log,who==='careless');
 const rooms=new Map<string,number>(),was=j.pairs.map((p:any)=>p.cede??null);let near=9,t0=Date.now();
 while(j.s.phase==='work'&&j.s.time<1200){const o=g.next();if(o.done)break;if(o.value.press)j.press();for(let i=0;i<k;i++){j.step(A.pic.dt/k,{drive:o.value.drive,want:o.value.want});j.pairs.forEach((p:any,i:number)=>{if(p.cede&&p.cede!==was[i]){const m=p.cede.to,key=i+'p'+p.piece+' for '+j.pairs.indexOf(m)+'p'+m.piece;rooms.set(key,(rooms.get(key)??0)+1);}was[i]=p.cede??null;});}j.events=[];h.look(A.pic.dt,j,o.value);
  const w=j.people();for(let a=0;a<w.length;a++)for(let b=a+1;b<w.length;b++)near=Math.min(near,Math.hypot(w[a].x-w[b].x,w[a].z-w[b].z));}
 const most=[...rooms].sort((a,b)=>b[1]-a[1])[0];put(OUT,['new',what,j.s.phase,j.s.time.toFixed(0)+' s','held '+Object.entries(h.longest).map(([q,s])=>q+' '+(s as number).toFixed(1)).join(' '),'near '+near.toFixed(3),'touched '+j.bumpLog.length,'bumps '+j.s.bumps,'rooms '+[...rooms.values()].reduce((a,b)=>a+b,0)+' most '+(most?most[1]+' ('+most[0]+')':0),'real '+((Date.now()-t0)/1000).toFixed(0)].join(' | ')+'\n');for(const [q,s] of Object.entries(h.longest))if((s as number)>3)put(OUT,'   HELD '+what+' '+q+' '+(s as number).toFixed(1)+' '+h.where[q as 'foot'].slice(0,900)+'\n');}},290000);
