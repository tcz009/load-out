import {ON_FOOT,WayAhead,standsRound,type Goal,type Lead,type Mover} from '../render/way-ahead';
import {pedestrianClear,pedestrianSegmentClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {TILES,tileSpot} from './mat-plan';
import {OUT,type MatJob} from './mat-job';
import type {Task} from './mat-assist';
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** What the player on foot is sent to: a pallet, the place for the mat in their hands, or the cab. */
export type Errand=Pt&{key:string;text:string;/** height of the marker */y:number;/** half its width and its top, for the label */half:number;top:number};
/** How much wider than an elbow a mat in the hands is, for getting by somebody. */
const LADEN=.25;
/** Metres they walk while they come right round with a mat. */
const ROUND=.7;
/** What is wanted next on foot; any of them will do. */
export function errands(j:MatJob,do_:Task['do']):Errand[]{
 if(j.s.aboard)return [];if(j.mode==='carry')return j.hands<TILES?[{...tileSpot(j.hands),key:'tile-'+j.hands,text:'Goes here',y:.9,half:.55,top:.05}]:[];if(j.mode!=='walk')return [];
 if(do_!=='hand'){const p=j.motion.pose;return [{x:p.x,z:p.z,key:'cab',text:'Forklift',y:2.6,half:.7,top:2.1}];}
 return j.s.loads.flatMap((l,i)=>j.usable(l)?[{x:l.x,z:l.z,key:'load-'+i,text:'Mats',y:1.7,half:.62,top:l.y+1}]:[]);
}
/** The pointer on foot: past the pallets, the forklift, the kerbs and whoever is stood about. */
export class MatPointer{
 private ahead=new WayAhead();private on='';/** the place to step back to, off the gap itself */private back:Pt|null=null;private at:Pt[]=[];private me:Pt|null=null;
 lead:Lead|null=null;errand:Errand|null=null;
 reset(){this.ahead.reset();this.on='';this.back=null;this.lead=null;this.errand=null;}
 look(dt:number,j:MatJob,do_:Task['do']):Lead|null{
  const me=j.me,all=errands(j,do_),people:PedestrianSolid[]=[],still:PedestrianSolid[]=[];if(!all.length){this.reset();this.me=null;return null;}
  for(const s of j.around('me'))if(s.id==='guest')people.push(s);else if(s.id!=='the crew')still.push(s);
  /* The crew as the job itself keeps the player off them: with the mat they hold, or are knelt at. */const wide=j.mode==='carry'?LADEN:0,took=j.crew.map(h=>j.taken(h).map(b=>({id:'the crew',x:b.x,z:b.z,halfX:b.hx+wide,halfZ:b.hz+wide,yaw:b.yaw})));
  /* Whoever is at work on the floor or at a pallet stays there a while. */const at=(h:MatJob['crew'][number])=>h.job==='lay'||h.job==='join'||h.job==='take';j.crew.forEach((h,i)=>{if(at(h))still.push(...took[i]);});
  const pace=(p:Pt,was:Pt|undefined|null)=>was&&dt>0?gap(p,was)/dt:0,folk=[...j.crew.map((h,i)=>({p:h.walk as Pt,solid:at(h)?[]:took[i],half:.45+wide})),...people.map(s=>({p:s as Pt,solid:[s],half:Math.max(s.halfX,s.halfZ)+.06}))],movers:Mover[]=folk.map((m,i)=>({x:m.p.x,z:m.p.z,speed:pace(m.p,this.at[i]),half:m.half,solid:m.solid})),speed=pace(me,this.me);this.at=folk.map(m=>({x:m.p.x,z:m.p.z}));this.me={x:me.x,z:me.z};
  const near=all.reduce((a,b)=>gap(a,me)<=gap(b,me)?a:b),kept=all.find(e=>e.key===this.on),e=kept&&gap(near,me)>gap(kept,me)*.5?kept:near;this.on=e.key;this.errand=e;
  return this.lead=this.ahead.look({from:me,speed,mode:j.mode,solids:()=>still,rooms:ON_FOOT,movers},dt,this.goal(j,e,still));
 }
 private goal(j:MatJob,e:Errand,still:readonly PedestrianSolid[]):Goal{
  const g={x:e.x,z:e.z,text:e.key};if(e.key==='cab')return {...g,stands:j.steps().filter(q=>pedestrianClear(q,still))};
  if(e.key.startsWith('tile')){
   const stands=standsRound(e,OUT,still,8),d=gap(e,j.me);
   /* Stood on the gap itself the mat in their hands is a metre past it: off it first, far enough to have come round before they are on it again, then back to it. */
   if(this.back&&(gap(this.back,j.me)<.3||d>gap(this.back,e)-.15))this.back=null;
   else if(d<OUT*.4&&!this.back)for(const far of [OUT+ROUND,OUT+ROUND/2,OUT]){const q=standsRound(e,far,still,8).filter(p=>pedestrianSegmentClear(j.me,p,still)).sort((p,q)=>gap(p,j.me)-gap(q,j.me))[0];if(q){this.back=q;break;}}
   return this.back?{...this.back,text:e.key+' back'}:{...g,within:OUT,stands};
  }
  return {...g,within:1.05,stands:standsRound(e,[.95,1.05,1.15],still,16)};
 }
}
