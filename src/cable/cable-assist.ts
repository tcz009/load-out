import {RiserPilot} from '../changeover/changeover-assist';
import {RISER,type RiserInput} from '../changeover/riser-motion';
import {standFor} from '../changeover/stage-walk';
import {wrapAngle} from '../plant/forklift-motion';
import {CableJob,SLOT_YAW,type JobInput} from './cable-job';
import {ENDS,PIECES,RING,STACK,TRUNK_BODY,slotSpot,wideWay} from './cable-plan';
import type {Pt} from './cable-line';
/** "Crew does it": the same stick and the same button as the player. */
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
export type AssistOut={input:JobInput;press:boolean;lost:boolean};
/** What the crew are on, so that one "next move" is one of these. */
export const moveOf=(j:CableJob)=>{const s=j.s;if(s.phase==='push')return 'push';if(s.cable==='pull'||s.cable==='tidy'||j.mode==='pull')return 'pull';/* Counted in pieces of the player's own: the mate laying theirs does not end the player's move. */if(s.pieces.some(p=>p.at==='stack'||!p.mate&&p.at!=='laid'))return 'piece'+s.pieces.filter(p=>p.at==='laid'&&!p.mate).length;if(s.cable==='trunk')return 'pull';return 'in'+s.pieces.filter(p=>p.shut).length;};
export class CableAssist{
 private pilot:RiserPilot|null=null;private way:Pt[]|null=null;private wait=0;private tries=0;private back=0;private going='';private goal:Pt|null=null;
 next(dt:number,j:CableJob):AssistOut{
  const out:AssistOut={input:{want:{x:0,z:0}},press:false,lost:false},s=j.s,me=j.me,press=(rest=.35)=>{if(this.wait<=0){out.press=true;this.wait=rest;this.going='';}};this.wait-=dt;
  if(j.mode==='push'){
   if(!j.grip)return out;if(!this.pilot){const e=ENDS.stage,p=j.pose,h=Math.atan2(e.x-p.x,e.z-p.z);this.pilot=new RiserPilot({route:[{x:p.x,z:p.z,heading:h},{x:e.x+.35,z:e.z-.3,heading:h}],body:TRUNK_BODY} as never);}
   const i=this.pilot.next(dt,j.trunk!,j.site);out.input.push=i as RiserInput;if(j.atEnd()&&gap(j.pose,ENDS.stage)<RING*.55||this.pilot.done){out.input.push={throttle:0,steer:0,side:0};if(j.trunk!.speed<RISER.still*2)press();}out.lost=this.pilot.lost;return out;}
  this.pilot=null;const to=(p:Pt)=>{const d=gap(p,me)||1;return {x:(p.x-me.x)/d,z:(p.z-me.z)/d};};
  if(j.mode==='pull'){
   const l=j.line!,end=ENDS[j.far!];if(this.back>0){this.back-=dt;const b=l.pts[Math.max(0,l.pts.length-6)];out.input.want=to(b);if(this.back<=0||l.slack&&this.back<.5){this.back=0;press(.8);}return out;}
   if(l.caught&&me.speed<.25&&this.wait<=0){this.back=1.2;return out;}
   if(!this.way){this.way=[...wideWay(s.start!,s.cx),end];/* Taken over part way: join it where it is nearest, going on. */let k=0;this.way.forEach((p,i)=>{if(gap(p,me)<gap(this.way![k],me))k=i;});const n=this.way[k+1];if(n&&gap(me,n)<gap(this.way[k],n))k++;this.way=this.way.slice(k);}
   while(this.way.length>1&&gap(this.way[0],me)<1.3)this.way.shift();if(gap(me,end)<RING*.85){press();return out;}out.input.want=to(this.way[0]);if(this.way.length===1&&gap(me,end)<RING*.55)out.input.want={x:0,z:0};return out;}
  this.way=null;
  if(j.mode==='slide'){const p=s.pieces[j.at],q=slotSpot(s.cx,p.slot),d=gap(p,q),yaw=wrapAngle(SLOT_YAW-p.yaw),/* Never past it: over and back again by 2 mm shook them from head to foot. */k=d>1e-3?Math.min(1,d*4+.25,d*40)/d:0;out.input={want:{x:(q.x-p.x)*k,z:(q.z-p.z)*k},turn:clamp(yaw*4,-1,1)};return out;}
  if(j.mode==='guide'){out.input.want={x:clamp(-j.aside*9,-1,1),z:0};if(Math.abs(j.aside)<.06)press(.03);return out;}
  if(j.mode==='lid'){out.input.hold=true;return out;}
  if(j.mode==='tidy'||j.mode==='none'||this.wait>0)return out;
  // On foot: what is next, and somewhere to stand for it.
  const solids=j.around('me'),r=j.ready(),walk=(key:string,p:Pt|null,face:Pt)=>{j.after=key.startsWith('ramp')?'ramp':key;/* The same place as last time, unless it was no good. */if(p&&this.going===key&&this.goal&&me.route)p=this.goal;this.going=key;this.goal=p;if(!p||!j.send('me',p,face,key)&&!j.giving.me){this.wait=.5;if(++this.tries>14)out.lost=true;}else this.tries=0;};
  /* The forklift is still to go past: out of its way, by the pallet. */if(j.leaving&&(j.mode==='carry'||s.cable==='trunk'&&!(j.drop!.away&&j.source()))){walk('clear',{x:STACK.x+1.4,z:STACK.z+.5},STACK);return out;}
  if(j.mode==='carry'){const h=me.hands(.62),k=j.nextSlot(h),q=slotSpot(s.cx,k),edge=s.pieces.some(p=>p.at==='laid'&&p.slot<k)?.2:-.2,east={x:q.x+.8,z:q.z+edge};if(me.arrived&&me.facing&&r?.act==='put'&&!j.giving.me){me.stop();press();return out;}walk('put'+k,east,{x:q.x-2,z:q.z});return out;}
  const laid=s.pieces.filter(p=>p.at==='laid').length;
  if(laid<PIECES&&(j.source()||s.cable!=='trunk')){const p=j.source();if(j.working)return out;if(!p){/* The last one is in the other one's arms: over to the first lid, clear of their road, not stood in the middle of it. */const near=s.pieces.map((q,i)=>({q,i})).filter(o=>o.q.at==='laid').sort((a,b)=>gap(j.kneel(a.i),me)-gap(j.kneel(b.i),me))[0];if(near&&s.cable==='down'&&this.wait<=0)walk('ahead'+near.i,j.kneel(near.i),{x:s.cx+2,z:near.q.z});return out;}if(r?.act==='ramp'&&j.mayLift){press();return out;}walk('ramp',standFor(me,{x:p.x,z:p.z,reach:1.2},solids),p);return out;}
  if(s.cable==='trunk'){const f=j.feed!;if(s.lid<1&&r?.act!=='lid')  {walk('end',standFor(me,{...f.ground,reach:.3},solids)??f.ground,f.lip);return out;}if(r?.act==='end'&&(!me.busy||gap(me,f.ground)<.6)||r?.act==='lid'){me.stop();/* The mate is still sliding their last one in: wait for them. */if(r.act==='lid'||laid===PIECES||s.pieces.every(p=>p.at==='stack'))press();return out;}walk('end',standFor(me,{...f.ground,reach:.3},solids)??f.ground,f.lip);return out;}
  /* From one end of the row to the other: starting in the middle means walking past them all again for the last. */
  const open=s.pieces.map((p,i)=>({p,i})).filter(o=>!o.p.shut).sort((a,b)=>a.p.slot-b.p.slot),n=j.nextIn();
  if(n>=0&&!s.pieces[n].in&&open.slice(1,-1).some(o=>o.i===n)){const ends=[open[0],open[open.length-1]],q=ends.find(o=>this.going==='in'+o.i)??ends.sort((a,b)=>gap(a.p,me)-gap(b.p,me))[0];walk('in'+q.i,j.kneel(q.i),{x:s.cx+2,z:q.p.z});return out;}
  if(r?.act==='lift'||r?.act==='shut'){/* On the last step to it already: they go down as they come to it. */if(!me.busy||r.act==='lift'&&gap(me,j.kneel(n))<.35){press(.3);if(r.hold)out.input.hold=true;}return out;}
  if(n>=0)walk('in'+n,j.kneel(n),{x:s.cx+2,z:s.pieces[n].z});return out;
 }
}
