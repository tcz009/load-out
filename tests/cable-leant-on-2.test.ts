import {it} from 'vitest';
import {leanOn,leanOnMany} from './cable-measure';
it('leant on for seconds on end, the second person is never kept standing: seeds 251 to 500',()=>leanOnMany(1),600000);
/* Play 381 with a ramp goes another way on GitHub than on the Mac. Where they part: both people's places in millimetres, every quarter of a second. */
it('play 381, step by step',()=>{const said:string[]=[];let n=0;const {l}=leanOn(381,true,(_t,j)=>{if(n++%15===0)said.push([j.me.x,j.me.z,j.mate.walk.x,j.mate.walk.z].map(v=>Math.round(v*1000)).join(','));});console.log('PLAY381',l.r.stood.toFixed(2),said.join(' '));},60000);
