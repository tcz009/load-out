import {describe,expect,it} from 'vitest';
import {ChangeAssist} from '../src/changeover/changeover-assist';
import {ITEM_SIZE,SHIFTS,TAPE} from '../src/changeover/changeover-plan';
import {activeRiser,beginShift,solidsNow,targets,touch,type Target} from '../src/changeover/changeover-state';
import {StagePointer,onFoot} from '../src/changeover/changeover-way';
import {wrapAngle} from '../src/plant/forklift-motion';
import {RiserMotion,pusherSpot,still} from '../src/changeover/riser-motion';
import {Follower,PACE,STANDING,SecondHand,actRoles,doorSpot,person,rollingRiser} from '../src/changeover/stage-crew';
import {StageWalk,inReach} from '../src/changeover/stage-walk';
/* Somebody who only ever walks straight at the yellow pointer, through whole
 * shifts, empty handed and carrying. They must never stand still for a second
 * before the thing is under their hands. */
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),DT=1/40,SECOND=Math.round(1/DT);
/** Half a head, hat and all. */
const FACE=.11;
type Leg={thing:string;hands:string;from:Pt;stuck:boolean;t:number;swaps:number;at?:string};
/** `share`: how many of the errands are walked by the pointer. The crew do the rest, so that every run starts its legs from other places. */
function shift(id:1|2|3,seed:number,share:number,straight=false,/** holding W and nothing else: the picture comes round to the pointer, and they walk into the picture */keys=false){
 const p=SHIFTS[id-1],legs:Leg[]=[];let r=seed*7919+17;const rnd=()=>(r=(r*48271)%2147483647)/2147483647;
 let s=beginShift({stars:[3,3,3],tips:[0,0,0]},p.id),m:RiserMotion|null=null,time=0,gripped=false,crew=new ChangeAssist(),lost=0,face={g:9,who:'',at:''},leg:Leg|null=null,done='',yaw=0,been:(Pt&{h:number})[]=[],aims:(Pt&{t:number})[]=[];s.phase='clear';
 const me=new StageWalk(s.me,PACE.walk,PACE.turn),second=new SecondHand(),up=new Follower(),pointer=new StagePointer();
 while(s.phase!=='result'&&time<1100&&lost<12){
  time+=DT;const ro=activeRiser(s),n=ro&&s.risers[ro.id];if(ro&&n!.step==='rolling'){if(!m){m=new RiserMotion(still(n!.x,n!.z,n!.heading),ro.body);up.reset();gripped=false;}}else m=null;
  const solids=solidsNow(s,m?ro!.id:null),act=s.phase==='stand'?actRoles(s,p).map((_,i)=>person('act-'+i,doorSpot(i))):[],ground=[...onFoot(solids),...STANDING,...act],mine=[...ground,person('second',second.walk)];
  const list:readonly Target[]=m?[]:targets(s),near=list.length?list.reduce((a,b)=>gap(a,me)<=gap(b,me)?a:b):null,there=!!near&&(near.thing.startsWith('mark:')?gap(near,me.hands())<=TAPE.ring-.07:inReach(me,near));
  const lead=pointer.look(DT,list,me,ground,second.walk,person('second',second.walk)),aim=straight?near:lead,thing=(straight?near:pointer.target)?.thing??'',key=near?s.phase+JSON.stringify(s.hold)+list.map(t=>t.thing).join():'';
  if(key!==done)done='';if(leg&&(!key||there||done)){legs.push(leg);leg=null;done=key;}
  const sight=pointer.sight(me);if(sight!==null){const turn=wrapAngle(sight-yaw);yaw=wrapAngle(yaw+Math.max(-DT*2.2,Math.min(DT*2.2,turn))*Math.min(1,Math.abs(turn)*2+.05));}
  let u:{x:number;z:number}|null=null;
  if(key&&!done&&aim){
   if(!leg){if(there||rnd()>share)done=key;else{leg={thing,hands:s.hold?.kind??'empty',from:{x:me.x,z:me.z},stuck:false,t:0,swaps:0};been=[];aims=[];}}
   if(leg){leg.t+=DT;been.push({x:me.x,z:me.z,h:me.heading});const old=been[been.length-1-SECOND],d=gap(aim,me)||1,was=aims[aims.length-1];
    if(!was||gap(was,aim)>.6){if(aims.some(o=>leg!.t-o.t<3&&gap(o,aim)<.6))leg.swaps++;aims.push({x:aim.x,z:aim.z,t:leg.t});}else was.t=leg.t;
    if(old&&gap(old,me)<.1&&Math.abs(Math.sin((me.heading-old.h)/2))<.03||leg.t>45){leg.stuck=true;leg.at=[me.x,me.z,yaw,aim.x,aim.z,lead?.on.x,lead?.on.z,lead?.last].map(v=>typeof v==='number'?v.toFixed(2):v).join();legs.push(leg);leg=null;done=key;}else if(keys&&Math.cos(Math.atan2(lead!.on.x-me.x,lead!.on.z-me.z)-yaw)<.5&&d>.5){/* The picture is still coming round: nobody sets off before the pointer is in front of them. */u={x:0,z:0};been=[];}else u=keys?{x:Math.sin(yaw),z:Math.cos(yaw)}:{x:(aim.x-me.x)/d,z:(aim.z-me.z)/d};}
  }
  const o=u?{riser:{throttle:0,steer:0,side:0},touch:null,lost:false}:crew.next(DT,s,me,m,solids,mine,gripped);if(o.lost){crew=new ChangeAssist();lost++;}
  if(m){m.step(DT,o.riser,solids);m.events=[];Object.assign(s.risers[ro!.id],{x:m.pose.x,z:m.pose.z,heading:m.pose.heading});up.step(DT,me,pusherSpot(m.pose,ro!.body),m.pose.heading,[...mine,...rollingRiser(s,ro!,m.pose)]);if(up.there)gripped=true;}else me.step(DT,u??{x:0,z:0},mine,s.hold?PACE.load[s.hold.kind]:1);
  const far=second.step(DT,s,m?.pose??null,[...ground,person('me',me)]);
  /* A mic boom reaches out in front of its stand at face height. */
  for(const b of solids)if(b.id==='mc'||b.id.startsWith('item-')&&b.hx===ITEM_SIZE.mic.hx&&b.y1===ITEM_SIZE.mic.h)for(const [who,w] of [['me',me],['mate',second.walk]] as const){const g=Math.hypot(Math.max(0,Math.abs(w.x-b.x)-.03),Math.max(0,b.z+.2-w.z,w.z-b.z-.48))-FACE;if(g<face.g)face={g,who,at:[w.x,w.z,b.x,b.z].map(v=>v.toFixed(2)).join()+' '+s.phase+(s.hold?.kind??'')};}
  if(o.touch){const h=me.hands(),d=touch(s,o.touch,{x:h.x,z:h.z,moving:!!m&&!m.stopped});if(d.ok)s=d.s;}if(far){const d=touch(s,far);if(d.ok)s=d.s;}
 }
 return {face,legs,phase:s.phase,plans:pointer.plans/time,time};
}
const RUNS=[[1,1],[2,.8],[3,.6],[4,.4]] as const;
describe('Band Changeover: the yellow pointer leads along a way that can be walked',()=>{
 for(const keys of [false,true])for(const id of [1,2,3] as const)it('shift '+id+', empty handed and carrying, '+(keys?'holding W':'on the stick'),()=>{
  const runs=RUNS.map(([seed,share])=>shift(id,seed,share,false,keys)),legs=runs.flatMap(r=>r.legs);console.log('shift '+id+(keys?' W':'')+': '+legs.length+' legs, '+legs.filter(l=>l.stuck).length+' stopped, '+legs.filter(l=>l.hands!=='empty').length+' of them carrying, to and fro '+legs.reduce((n,l)=>n+l.swaps,0)+', planned '+Math.max(...runs.map(r=>r.plans)).toFixed(1)+' times a second; nearest a face comes to a mic boom '+Math.min(...runs.map(r=>r.face.g)).toFixed(2)+' m');
  for(const r of runs){expect(r.phase).toBe('result');expect(r.plans).toBeLessThan(6);expect(r.face.g,JSON.stringify(r.face)).toBeGreaterThan(.05);}expect(legs.some(l=>l.hands==='empty')).toBe(true);expect(legs.some(l=>l.hands!=='empty')).toBe(true);expect(legs.filter(l=>l.stuck)).toEqual([]);/* Once is a way round the mate, who has stopped right on it. Twice would be dithering. */expect(legs.filter(l=>l.swaps>1)).toEqual([]);
 },120000);
 it('the old pointer, straight at the thing, does not',()=>{const legs=RUNS.flatMap(([seed,share])=>shift(3,seed,share,true).legs),stuck=legs.filter(l=>l.stuck);console.log('straight, shift 3: '+stuck.length+' of '+legs.length+' stopped');expect(stuck.length).toBeGreaterThan(5);},120000);
});
