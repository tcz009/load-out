import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianSegmentClear} from '../render/pedestrian-nav';
import {BROOM_HOME,CURTAIN,HEAP,SWITCH,type Point} from './chair-plan';
import {Pusher,wayAcross} from './chair-push';
import {BIN,SACK,handleOf,ahead,inHeap,loose,turned,type ChairJob,type Input} from './chair-job';
/** "Crew does it": somebody who knows the job takes the same stick and the same
 * button the player has, and works through the shift one move at a time. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const STILL:Input={x:0,z:0,act:false};
export class ChairHand{
 private path:Point[]=[];private key='';private age=0;private dead=new Map<string,number>();private clock=0;private press=false;private still=0;private last:Point={x:0,z:0};private side=0;private pusher=new Pusher();
 /** True once it has found no way to go on for a good while. */
 lost=false;
 next(dt:number,j:ChairJob):Input{
  this.clock+=dt;const h=j.h;
  // Nothing moving and nothing happening: try another way round.
  if(gap(h.me,this.last)>.12||j.held>0||j.aim){this.last={x:h.me.x,z:h.me.z};this.still=0;}else this.still+=dt*(h.push==='trolley'&&j.rigs.some(r=>r!==j.ride&&j.pushes(r)&&gap(r.cart,h.trolley)<3)?.3:1);if(this.still>2.5&&this.side<=0){this.side=.7;this.key='';}if(this.still>14)this.lost=true;
  // Two in hand and they have started to go: steady up before the next step.
  if(j.hands.length>1&&!j.aim&&j.wobble>.5)return STILL;
  const i=this.think(dt,j);if(this.side>0){this.side-=dt;const a=this.clock*5;return {x:Math.sin(a)*.7,z:Math.cos(a)*.7,act:false};}return i;
 }
 private tap():Input{this.press=!this.press;return {x:0,z:0,act:this.press};}
 private think(dt:number,j:ChairJob):Input{
  const h=j.h;if(j.done)return STILL;
  if(j.aim){const o=j.off(),d=Math.hypot(o.x,o.z);if(j.aim.drop>=0)return STILL;if(d<SQUARE_ENOUGH)return this.tap();this.press=false;const k=clamp(d*9,.12,1)/Math.max(d,.001);return {x:-j.aim.x*k,z:-j.aim.z*k,act:false};}
  this.press=false;if(h.push){const i=this.pusher.next(dt,j,h.push==='bin'?null:j.ride,this.still);if(this.pusher.shut){this.pusher.shut=false;this.dead.set('trolley',this.clock+9);}return i;}
  const offer=j.offer(),n=j.hands.length;
  switch(h.stage){
   case 'litter':{if(offer?.id==='tip'||offer?.id==='litter')return {...STILL,act:true};if(h.sack>=SACK||!h.litter.length)return this.walk(dt,j,h.bin,.9);const l=this.nearest(j,j.shift.litter.filter(l=>h.litter.includes(l.id)).map(l=>({...j.litterAt(l.id),of:'l'+l.id})));return l?this.walk(dt,j,l,.85):STILL;}
   case 'chairs':case 'count':{
    if(offer&&['lift','two','trolley','curtain','square'].includes(offer.id)&&!(offer.id==='two'&&(j.places().every(p=>(j.stackAt(p)?.items.length??0)>j.high-2)))&&!(offer.id==='trolley'&&(!j.dock()||j.theirs())&&!(j.tucked()&&!loose(h).length)&&!j.inWay()))return {...STILL,act:true};
    if(!n&&j.inWay())return this.walk(dt,j,handleOf(h.trolley),.3);
    if(n){const to=j.places().sort((a,b)=>(j.stackAt(b)?.items.length??0)-(j.stackAt(a)?.items.length??0)||gap(j.poseOf(a),h.me)-gap(j.poseOf(b),h.me)).find(p=>!this.shun(p));return to?this.walk(dt,j,j.poseOf(to),.4):this.back(j);}
    if(h.stage==='count'){const s=h.stacks.find(s=>!h.counted.includes(s.slot));if(s)return this.walk(dt,j,ahead(j.poseOf(s.slot),0,-1.1),.25);if(!h.open)return this.walk(dt,j,{x:CURTAIN.handle.x+.5,z:CURTAIN.handle.z},.25);}
    if(j.dock()&&!j.theirs()&&j.o.movedBy==='trolley'&&!this.lane(j))return this.walk(dt,j,handleOf(h.trolley),.3);
    const c=this.nearest(j,this.wanted(j));if(c&&j.places().length)return this.walk(dt,j,c,.85);
    if(j.dock()||j.tucked()&&!loose(h).length)return this.walk(dt,j,handleOf(h.trolley),.3);return STILL;}
   case 'sweep':return this.sweep(dt,j,offer?.id);
   case 'rows':{
    if(n){if(n<2&&(offer?.id==='take'||offer?.id==='two'))return {...STILL,act:true};const i=j.marks().find(m=>!this.shun('m'+m));if(i===undefined)return this.back(j);return this.walk(dt,j,this.beside(j,j.shift.rows[i]),.2,j.shift.rows[i]);}
    if(offer)return {...STILL,act:true};const c=this.nearest(j,loose(h).map(c=>({...c,of:'c'+c.id})));if(c)return this.walk(dt,j,c,.85);if(j.dock())return this.walk(dt,j,handleOf(h.trolley),.3);
    const s=h.stacks.find(s=>s.slot.startsWith('set')&&s.items.length);return s?this.walk(dt,j,j.poseOf(s.slot),.8):STILL;}
   case 'bin':return offer?{...STILL,act:true}:this.walk(dt,j,ahead(h.bin,0,BIN.handle-.05),.3);
   case 'lights':return offer?{...STILL,act:true}:this.walk(dt,j,{x:SWITCH.x,z:SWITCH.z-.4},.4);
  }
 }
 /** Stand in the aisle by a row place, not on the next one along. */
 private beside(j:ChairJob,p:Point):Point{const s=j.solids();for(const [x,z] of [[0,.78],[0,-.78],[-.78,0],[.78,0]]){const q={x:p.x+x,z:p.z+z};if(pedestrianClear(q,s,PEDESTRIAN_RADIUS+.03))return q;}return p;}
 /** Chairs worth fetching: the ones in the trolley's way come first. */
 private wanted(j:ChairJob){const l=loose(j.h).map(c=>({...c,of:'c'+c.id})),lane=l.filter(c=>c.x>3.4||c.z>2.9&&c.x>-3);return lane.length?lane:l;}
 private lane(j:ChairJob){return !this.shun('trolley')?false:true;}
 private shun(k:string){return (this.dead.get(k)??0)>this.clock;}
 private nearest<A extends Point&{of:string}>(j:ChairJob,l:readonly A[]):A|undefined{return l.filter(p=>!this.shun(p.of)).sort((a,b)=>gap(a,j.h.me)-gap(b,j.h.me))[0]??[...l].sort((a,b)=>gap(a,j.h.me)-gap(b,j.h.me))[0];}
 private back(j:ChairJob):Input{const p={x:0,z:2.6},d=gap(p,j.h.me);return d<.4?STILL:{x:(p.x-j.h.me.x)/d,z:(p.z-j.h.me.z)/d,act:false};}
 /** Along the path to a place. `near` is close enough; `look` is what to turn to once there. */
 private walk(dt:number,j:ChairJob,to:Point&{of?:string},near:number,look:Point=to):Input{
  const me=j.h.me,d=gap(me,to);if(d<near||d<1.02&&look!==to){const x=look.x-me.x,z=look.z-me.z,l=Math.hypot(x,z)||1;return {x:x/l*.45,z:z/l*.45,act:false};}
  const key=to.x.toFixed(1)+','+to.z.toFixed(1);this.age+=dt;if(key!==this.key||this.age>.7){
   this.key=key;this.age=0;const solids=j.solids(),reach=pedestrianClear(to,solids,PEDESTRIAN_RADIUS+.02)?0:Math.max(.84,near);
   const way=wayAcross(me,to,solids,PEDESTRIAN_RADIUS+.05,reach)??wayAcross(me,to,solids,PEDESTRIAN_RADIUS+.012,reach);if(way)this.path=way;else{this.path=[];if(to.of)this.dead.set(to.of,this.clock+4);}
  }
  while(this.path.length>1&&gap(me,this.path[0])<.16)this.path.shift();const p=this.path[0];if(!p)return STILL;const x=p.x-me.x,z=p.z-me.z,l=Math.hypot(x,z)||1,k=this.path.length>1?1:clamp(l*2.2,.3,1);
  const two=j.hands.length>1?.85:1;return {x:x/l*k*two,z:z/l*k*two,act:false};
 }
 /** Gather it all in front of the brush, nearest first, then push the lot to the heap. */
 private sweep(dt:number,j:ChairJob,offer?:string):Input{
  const h=j.h,me=h.me;if(offer)return {...STILL,act:true};if(!h.broom)return this.walk(dt,j,{x:BROOM_HOME.x+.3,z:BROOM_HOME.z-.3},.5);if(j.swept===h.bits.length)return this.walk(dt,j,HEAP,1.2);
  const left=h.bits.filter(b=>b.on===undefined&&!inHeap(b)).sort((a,b)=>gap(a,me)-gap(b,me)),i=this.walk(dt,j,left[0]??HEAP,.05),m=Math.hypot(i.x,i.z);if(m<.05)return i;
  // Round gently, so nothing is left behind.
const full=turned(Math.atan2(i.x,i.z)-me.yaw),w=me.yaw+clamp(full,-.6,.6),k=Math.max(.12,m*clamp(1-Math.abs(full)*.7,.12,1));return {x:Math.sin(w)*k,z:Math.cos(w)*k,act:false};
 }
}
const SQUARE_ENOUGH=.034;
