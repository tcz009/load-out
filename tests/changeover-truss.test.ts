import {describe,expect,it} from 'vitest';
import {CHANGE_SHOW} from '../src/changeover/changeover-show';
import {ChangeAssist} from '../src/changeover/changeover-assist';
import {SHIFTS,STAGE,TOWERS,TRUSS,WALLS,allRisers,besideTower,crosses} from '../src/changeover/changeover-plan';
import {activeRiser,beginShift,solidsNow,touch} from '../src/changeover/changeover-state';
import {RiserMotion,pusherSpot,riserParts,still} from '../src/changeover/riser-motion';
import {Follower,PACE,STANDING,SecondHand,actRoles,doorSpot,person,rollingRiser} from '../src/changeover/stage-crew';
import {StageWalk} from '../src/changeover/stage-walk';
import {onFoot} from '../src/changeover/changeover-way';
type Rect={x:number;z:number;hx:number;hz:number;yaw?:number};type Pt={x:number;z:number};
const corners=(r:Rect):Pt[]=>{const c=Math.cos(r.yaw??0),s=Math.sin(r.yaw??0);return ([[1,1],[1,-1],[-1,-1],[-1,1]] as const).map(([a,b])=>({x:r.x+a*r.hx*c+b*r.hz*s,z:r.z-a*r.hx*s+b*r.hz*c}));};
const off=(p:Pt,r:Rect)=>{const c=Math.cos(r.yaw??0),s=Math.sin(r.yaw??0),dx=p.x-r.x,dz=p.z-r.z;return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-r.hx),Math.max(0,Math.abs(dx*s+dz*c)-r.hz));};
/** Air between two boxes that do not touch. */
const air=(a:Rect,b:Rect)=>Math.min(...corners(a).map(p=>off(p,b)),...corners(b).map(p=>off(p,a)));
describe('Band Changeover: the truss over the stage',()=>{
 it('the back tower stands on the deck, clear of the drape, and its lamps still light the band',()=>{const t=WALLS.find(w=>w.id==='tower-up')!;expect(t.z-t.hz).toBeGreaterThan(STAGE.z0+.1);expect(t.z).toBeCloseTo(TRUSS.back,1);const rear=CHANGE_SHOW.beams!.filter(b=>b.from[2]===TRUSS.back);expect(rear.length).toBe(4);for(const b of rear){expect(b.to[2]).toBeGreaterThan(0);expect(Math.abs(b.to[0])).toBeLessThan(5);}});
 it('the camera is never in a tower or behind one, wherever the player stands and looks',()=>{
  let n=0,before=0,moved=0;for(const t of TOWERS)for(let x=t.x-4;x<=t.x+4;x+=.25)for(let z=Math.max(STAGE.z0+.3,t.z-4);z<=Math.min(STAGE.z1-.3,t.z+4);z+=.25)for(let a=0;a<24;a++)for(const d of [2.4,3.4,4.6]){
   const who={x,z};if(TOWERS.some(w=>off(who,w)<.27))continue;const eye={x:x+Math.sin(a*Math.PI/12)*d,z:Math.max(STAGE.z0+.35,z+Math.cos(a*Math.PI/12)*d)},at=besideTower(eye,who);n++;if(TOWERS.some(w=>crosses(w,who,eye)))before++;moved=Math.max(moved,Math.hypot(at.x-eye.x,at.z-eye.z));
   expect(TOWERS.some(w=>crosses(w,who,at,.1)),JSON.stringify({who,eye,at})).toBe(false);expect(at.z).toBeGreaterThanOrEqual(STAGE.z0+.34);}
  console.log('camera: '+before+' of '+n+' would have had a tower in front; most it moves '+moved.toFixed(2)+' m');expect(before).toBeGreaterThan(50);
 });
 for(const p of SHIFTS.filter(p=>allRisers(p).length))it(p.name+': every riser goes by the towers and the drape with 10 cm to spare on both sides',()=>{
  let s=beginShift({stars:[3,3,3],tips:[0,0,0]},p.id),m:RiserMotion|null=null,time=0,gripped=false;s.phase='clear';const crew=new ChangeAssist(),me=new StageWalk(s.me,PACE.walk,PACE.turn),second=new SecondHand(),up=new Follower(),least=new Map<string,number>(),DT=1/40;
  while(s.phase!=='result'&&time<1100){
   time+=DT;const ro=activeRiser(s),n=ro&&s.risers[ro.id];if(ro&&n!.step==='rolling'){if(!m){m=new RiserMotion(still(n!.x,n!.z,n!.heading),ro.body);up.reset();gripped=false;}}else m=null;
   const solids=solidsNow(s,m?ro!.id:null),act=s.phase==='stand'?actRoles(s,p).map((_,i)=>person('act-'+i,doorSpot(i))):[],ground=[...onFoot(solids),...STANDING,...act],mine=[...ground,person('second',second.walk)];
   const o=crew.next(DT,s,me,m,solids,mine,gripped);expect(o.lost).toBe(false);
   if(m){m.step(DT,o.riser,solids);m.events=[];Object.assign(s.risers[ro!.id],{x:m.pose.x,z:m.pose.z,heading:m.pose.heading});for(const id of ['tower-up','tower-down','leg-up','leg-down']){const w=WALLS.find(w=>w.id===id)!,k=ro!.id+' '+id,g=Math.min(...riserParts(m!.pose,ro!.body,true).map(q=>air(q.rect,w)));least.set(k,Math.min(least.get(k)??9,g));}up.step(DT,me,pusherSpot(m.pose,ro!.body),m.pose.heading,[...mine,...rollingRiser(s,ro!,m.pose)]);if(up.there)gripped=true;}else me.step(DT,{x:0,z:0},mine,s.hold?PACE.load[s.hold.kind]:1);
   const far=second.step(DT,s,m?.pose??null,[...ground,person('me',me)]);if(o.touch){const h=me.hands(),d=touch(s,o.touch,{x:h.x,z:h.z,moving:!!m&&!m.stopped});if(d.ok)s=d.s;}if(far){const d=touch(s,far);if(d.ok)s=d.s;}
  }
  console.log(p.name+' air: '+[...least].map(([k,v])=>k+' '+v.toFixed(2)).join(', '));expect(s.phase).toBe('result');expect(least.size).toBeGreaterThan(0);for(const [k,v] of least)expect(v,k).toBeGreaterThanOrEqual(.1);
 },120000);
});
