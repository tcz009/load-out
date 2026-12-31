import {expect,it} from 'vitest';
import {EndJob,freshSave} from '../src/stadium/end-job';
import {EndPointer} from '../src/stadium/end-way';
import {solid} from './stadium-end-solid';
import {Held,pic,player} from './stadium-end-anybody';
/* Over everything: whoever plays, wants to get on and cannot, is never held for more than three seconds, by anybody.
 * The starts are the ones that used to jam, each at its own pictures a second and a little out of step. */
it.each([37,39,40,47,63,74,86,89])('start %i: nobody holds the player up for more than three seconds, and nobody goes through anybody',seed=>{
 let r=seed*7919;const rnd=()=>(r=(r*48271)%2147483647)/2147483647,fps=[4,5.6,7.6,10,14,20,30,40,60][seed%9]*(1+(rnd()-.5)*.1),k=Math.max(1,Math.ceil(40/fps));pic.dt=1/fps;
 const j=new EndJob({...freshSave(),phase:'work'}),h=new Held(),seen={near:9},g=player(j,rnd,[],false,new EndPointer());let c=0;for(let t=rnd()*2;t>0;t-=1/40)j.step(1/40,{});
 while(j.s.phase==='work'&&j.s.time<130){const o=g.next();if(o.done)break;if(o.value.press)j.press();for(let i=0;i<k;i++)j.step(pic.dt/k,{drive:o.value.drive,want:o.value.want});j.events=[];h.look(pic.dt,j,o.value);if(++c%3===0&&!j.motion.bump)solid(j,seen,.3);}
 expect(Object.entries(h.longest).filter(([,s])=>s>3).map(([q,s])=>q+' '+s.toFixed(1)+' s '+h.where[q as 'foot'])).toEqual([]);
},90000);
