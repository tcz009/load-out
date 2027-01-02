import {expect} from 'vitest';
import {SHAPE,type EndJob} from '../src/stadium/end-job';
import {SEATING} from '../src/stadium/end-bowl';
import {CARGO,LONG,PIECES,SITE} from '../src/stadium/end-plan';
import {boxes,standing} from '../src/plant/traffic';
import {overlaps} from '../src/plant/forklift-motion';
import {pedestrianClear} from '../src/render/pedestrian-nav';
/** Nobody and nothing inside anybody or anything, at this moment: every person, every machine with what is
 * on its forks, every piece in two pairs of hands, every stillage and the fixed things. Used on the crew's
 * own run and on an ordinary player's, so it has to hold whoever is playing. */
const DEEP={seats:.3,decks:.48,frame:.12} as const,BODY=.2;
export type Seen={/** the closest two people have been, middle to middle */near:number};
export function solid(j:EndJob,seen:Seen,/** two grown-ups shoulder to shoulder; any nearer and their vests are in each other */apart=.5){
 const t=' t='+j.s.time.toFixed(1),bad=(a:string,b:string)=>{throw Error(a+' in '+b+t);};
 const forks=[...j.machines.filter(m=>m.job!=='away').map(m=>({who:m.who,load:m.load,b:boxes(standing(m.motion.pose,m.motion.carrying),SHAPE,-.01)})),{who:'you',load:j.held?j.s.stillages.indexOf(j.held):-1,b:boxes(standing(j.motion.pose,j.motion.carrying),SHAPE,-.01)}];
 forks.forEach((a,i)=>{for(const b of forks.slice(i+1))if(a.b.some(p=>b.b.some(q=>overlaps(p,q))))bad(a.who,b.who);});
 const stood=j.s.stillages.flatMap((l,i)=>l.at==='floor'?[{i,x:l.x,z:l.z,hx:CARGO.hx-.03,hz:CARGO.hz-.03,yaw:l.yaw}]:[]);
 for(const f of forks){const [body,front]=f.b;for(const l of stood)if(overlaps(body,l))bad(f.who,'a stillage');for(const o of [...SITE,...SEATING])for(const b of [body,front])if(o.id!=='the wall'&&overlaps(b,{x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0}))bad(f.who,o.id);}
 const inHands=j.pairs.filter(p=>p.piece>=0&&['carry','put'].includes(p.job)).map(p=>({p,b:{x:p.c.x,z:p.c.z,hx:LONG/2-.02,hz:DEEP[PIECES[p.piece].kind],yaw:0}}));
 inHands.forEach((a,i)=>{for(const b of inHands.slice(i+1))if(overlaps(a.b,b.b))bad('a piece','another in hands');for(const f of forks)if(f.b.some(b=>overlaps(b,a.b)))bad('a piece in hands',f.who);});
 const people=j.people();for(const [i,w] of people.entries()){
  const pair=j.pairs.find(p=>p.who.includes(w)),lifting=!!pair&&['take','carry','put'].includes(pair.job),me={x:w.x,z:w.z,hx:.12,hz:.12,yaw:0};
  if(!lifting&&!pedestrianClear(w,j.around(w,undefined,-.01),.15))bad('somebody '+(pair?.job??'at the lorry')+' at '+w.x.toFixed(2)+','+w.z.toFixed(2),j.around(w,undefined,-.01).filter(o=>!pedestrianClear(w,[o],.15)).map(o=>o.id).join());
  for(const v of people.slice(i+1))seen.near=Math.min(seen.near,Math.hypot(w.x-v.x,w.z-v.z));
  for(const f of forks)if(f.b.some(b=>overlaps(b,me)))bad('somebody',f.who);
  for(const h of inHands)if(h.p!==pair&&overlaps(h.b,{...me,hx:BODY/2,hz:BODY/2}))bad('somebody','a piece in hands');
 }
 expect(seen.near,'two people'+t).toBeGreaterThan(apart);
}
