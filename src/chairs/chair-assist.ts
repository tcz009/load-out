import {PEDESTRIAN_RADIUS,pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {BIN_OUT,BROOM_HOME,CURTAIN,HALL,HEAP,SWITCH,type Point} from './chair-plan';
import {BIN,SACK,TROLLEY,ahead,inHeap,loose,turned,type ChairJob,type Dock,type Input} from './chair-job';
/** "Crew does it": somebody who knows the job takes the same stick and the same
 * button the player has, and works through the shift one move at a time. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const STILL:Input={x:0,z:0,act:false};
const CELL=.3,COLS=Math.ceil((HALL.x1-HALL.x0)/CELL)+1,ROWS=Math.ceil((HALL.z1-HALL.z0)/CELL)+1;
/** A way across the hall for something `r` wide, round everything solid, or null. It may start
 * in a tight place. With a `reach` it ends at the first clear floor that near to the mark. */
export function wayAcross(from:Point,to:Point,solids:readonly PedestrianSolid[],r:number,reach=0):Point[]|null{
 if(!reach&&pedestrianSegmentClear(from,to,solids,r))return [to];
 const at=(i:number):Point=>({x:HALL.x0+(i%COLS)*CELL,z:HALL.z0+Math.floor(i/COLS)*CELL}),index=(p:Point)=>clamp(Math.round((p.z-HALL.z0)/CELL),0,ROWS-1)*COLS+clamp(Math.round((p.x-HALL.x0)/CELL),0,COLS-1);
 const n=COLS*ROWS,free=new Int8Array(n),cost=new Float32Array(n).fill(Infinity),prev=new Int32Array(n).fill(-1),shut=new Uint8Array(n),start=index(from),goal=index(to),open=[start];cost[start]=0;
 const clear=(i:number)=>{if(!free[i]){const p=at(i);free[i]=pedestrianClear(p,solids,r)||gap(p,from)<r*.75&&pedestrianClear(p,solids,.05)||!reach&&gap(p,to)<CELL&&pedestrianClear(to,solids,r)?1:-1;}return free[i]>0;};
 while(open.length){
  let b=0;for(let k=1;k<open.length;k++)if(cost[open[k]]+gap(at(open[k]),to)<cost[open[b]]+gap(at(open[b]),to))b=k;const i=open.splice(b,1)[0];if(shut[i])continue;shut[i]=1;
  if(reach?gap(at(i),to)<=reach:i===goal){const l:Point[]=[reach?at(i):to];for(let k=prev[i];k>=0&&k!==start;k=prev[k])l.unshift(at(k));
   // Pull the string tight.
   const out:Point[]=[];let p=from,k=0;while(k<l.length){let far=k;for(let j=l.length-1;j>k;j--)if(pedestrianSegmentClear(p,l[j],solids,r)){far=j;break;}out.push(l[far]);p=l[far];k=far+1;}return out;}
  const cx=i%COLS,cz=Math.floor(i/COLS);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const x=cx+dx,z=cz+dz;if(!dx&&!dz||x<0||z<0||x>=COLS||z>=ROWS)continue;const j=z*COLS+x;if(shut[j]||!clear(j)||dx&&dz&&(!clear(cz*COLS+x)||!clear(z*COLS+cx)))continue;const c=cost[i]+Math.hypot(dx,dz)*CELL;if(c<cost[j]-1e-5){cost[j]=c;prev[j]=i;open.push(j);}}
 }
 return null;
}
/** The trolley needs this much room to swing, its pusher included. */
const WIDE=1.02;
export class ChairHand{
 private path:Point[]=[];private key='';private age=0;private dead=new Map<string,number>();private clock=0;private press=false;private still=0;private last:Point={x:0,z:0};private out=0;private side=0;
 /** True once it has found no way to go on for a good while. */
 lost=false;
 next(dt:number,j:ChairJob):Input{
  this.clock+=dt;const h=j.h;
  // Nothing moving and nothing happening: try another way round.
  if(gap(h.me,this.last)>.12||j.held>0||j.aim){this.last={x:h.me.x,z:h.me.z};this.still=0;}else this.still+=dt;if(this.still>2.5&&this.side<=0){this.side=.7;this.key='';}if(this.still>14)this.lost=true;
  const i=this.think(dt,j);if(this.side>0){this.side-=dt;const a=this.clock*5;return {x:Math.sin(a)*.7,z:Math.cos(a)*.7,act:false};}return i;
 }
 private tap():Input{this.press=!this.press;return {x:0,z:0,act:this.press};}
 private think(dt:number,j:ChairJob):Input{
  const h=j.h;if(j.done)return STILL;
  if(j.aim){const o=j.off(),d=Math.hypot(o.x,o.z);if(j.aim.drop>=0)return STILL;if(d<SQUARE_ENOUGH)return this.tap();this.press=false;const k=clamp(d*9,.12,1)/Math.max(d,.001);return {x:-j.aim.x*k,z:-j.aim.z*k,act:false};}
  this.press=false;if(h.push)return this.pushing(dt,j,h.push);
  const offer=j.offer(),n=j.hands.length;
  switch(h.stage){
   case 'litter':{if(offer?.id==='tip'||offer?.id==='litter')return {...STILL,act:true};if(h.sack>=SACK||!h.litter.length)return this.walk(dt,j,h.bin,.9);const l=this.nearest(j,j.shift.litter.filter(l=>h.litter.includes(l.id)).map(l=>({...j.litterAt(l.id),of:'l'+l.id})));return l?this.walk(dt,j,l,.85):STILL;}
   case 'chairs':case 'count':{
    if(offer&&['lift','two','trolley','curtain','square'].includes(offer.id)&&!(offer.id==='two'&&(j.places().every(p=>(j.stackAt(p)?.items.length??0)>j.o.stackHeight-2)))&&!(offer.id==='trolley'&&!j.dock()))return {...STILL,act:true};
    if(n){const to=j.places().sort((a,b)=>(j.stackAt(b)?.items.length??0)-(j.stackAt(a)?.items.length??0)||gap(j.poseOf(a),h.me)-gap(j.poseOf(b),h.me)).find(p=>!this.shun(p));return to?this.walk(dt,j,j.poseOf(to),.4):this.back(j);}
    if(h.stage==='count'){const s=h.stacks.find(s=>!h.counted.includes(s.slot));if(s)return this.walk(dt,j,ahead(j.poseOf(s.slot),0,1.1),.25);if(!h.open)return this.walk(dt,j,{x:CURTAIN.handle.x+.5,z:CURTAIN.handle.z},.25);}
    if(j.dock()&&j.o.movedBy==='trolley'&&!this.lane(j))return this.walk(dt,j,ahead(h.trolley,0,TROLLEY.handle-.05),.3);
    const c=this.nearest(j,this.wanted(j));if(c&&j.places().length)return this.walk(dt,j,c,.85);
    if(j.dock())return this.walk(dt,j,ahead(h.trolley,0,TROLLEY.handle-.05),.3);return STILL;}
   case 'sweep':return this.sweep(dt,j,offer?.id);
   case 'rows':{
    if(n){if(n<2&&(offer?.id==='take'||offer?.id==='two'))return {...STILL,act:true};const i=j.marks().find(m=>!this.shun('m'+m));if(i===undefined)return this.back(j);return this.walk(dt,j,this.beside(j,j.shift.rows[i]),.2,j.shift.rows[i]);}
    if(offer)return {...STILL,act:true};const c=this.nearest(j,loose(h).map(c=>({...c,of:'c'+c.id})));if(c)return this.walk(dt,j,c,.85);if(j.dock())return this.walk(dt,j,ahead(h.trolley,0,TROLLEY.handle-.05),.3);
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
 private pushing(dt:number,j:ChairJob,kind:'trolley'|'bin'):Input{
  const h=j.h,b=kind==='bin'?h.bin:h.trolley,offer=j.offer();if(offer){this.out=kind==='trolley'?1.3:0;return {...STILL,act:true};}
  const dock:Dock|null=kind==='trolley'?j.dock():null;
  const pose=dock?dock.pose:{...BIN_OUT},from=dock?dock.from:BIN_OUT;
  // Out of the place it is in first, straight back.
  const solids=j.solids(kind);if(kind==='trolley'){const nose=ahead(b,0,.95),tight=!pedestrianClear(nose,solids.filter(s=>s.id.startsWith('stack')||s.id==='wall'),.3);if(tight&&!(gap(b,pose)<1.3&&Math.abs(turned(b.yaw-pose.yaw))<.5))this.out=1.4;}
  if(this.out>0){this.out-=dt;return {x:-Math.sin(b.yaw)*.9,z:-Math.cos(b.yaw)*.9,act:false};}
  if(kind==='trolley'&&!dock)return {...STILL,letGo:true};
  if(dock){const f=j.fit(dock);
   // At the place but facing away from it: come about on the spot in front, then go in.
   if(f.turn>1.2&&gap(b,from)<.9){const w=b.yaw+Math.sign(turned(pose.yaw-b.yaw)||1)*1.05;return {x:Math.sin(w)*.6,z:Math.cos(w)*.6,act:false};}
   if(f.turn<=1.2&&f.along>-.2&&f.along<1.6&&Math.abs(f.across)<.34){const lead=ahead(pose,-0,.4),x=lead.x-b.x,z=lead.z-b.z,l=Math.hypot(x,z)||1,k=f.turn>.35?.35:clamp(Math.abs(f.along)*.5,.28,.55);return {x:x/l*k,z:z/l*k,act:false};}
   if(f.turn<=1.2&&f.along<0&&f.along>-1.7&&Math.abs(f.across)<.4){const lead=ahead(pose,0,.5),x=lead.x-b.x,z=lead.z-b.z,l=Math.hypot(x,z)||1,k=f.turn>.35?.3:clamp(-f.along*.55,.28,.6);return {x:x/l*k,z:z/l*k,act:false};}}
  this.age+=dt;const key=kind+from.x.toFixed(1)+from.z.toFixed(1);if(key!==this.key||this.age>.6){this.key=key;this.age=0;const r=kind==='bin'?.72:WIDE,way=wayAcross(b,from,solids,r)??wayAcross(b,from,solids,r-.14);this.path=way??[];if(!way&&this.still>1.5&&kind==='trolley'&&loose(h).length){this.dead.set('trolley',this.clock+9);return {...STILL,letGo:true};}}
  while(this.path.length>1&&gap(b,this.path[0])<.4)this.path.shift();const p=this.path[0];if(!p)return STILL;const x=p.x-b.x,z=p.z-b.z,l=Math.hypot(x,z)||1,d=Math.abs(turned(Math.atan2(x,z)-b.yaw)),k=clamp(1-d*.5,.3,1)*(this.path.length>1?.95:clamp(l*.8,.3,.95));
  return {x:x/l*k,z:z/l*k,act:false};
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
