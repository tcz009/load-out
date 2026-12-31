import {ON_FOOT,WayAhead,standsRound,type Lead,type Mover} from '../render/way-ahead';
import {pedestrianClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {HANDS} from './car-park-hands';
type Pt={x:number;z:number};
/** A job that can be done next and where it is done from. */
export type Task={id:string;label:string;at:Pt};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z),kind=(id:string)=>id.split(':')[0];
/** People and the dog walk off by themselves; all the rest stays where it is until somebody moves it. */
const alive=(id:string)=>id.startsWith('person-')||id==='the guard dog';
/** What the pointer is on, and the way there on foot, past the barrier, the cars,
 * the cones already out and whoever is stood about. It stays on one cone or one
 * mark until that is done or another is a good deal nearer. */
export class FootPointer{
 private ahead=new WayAhead();private on='';private who='';private seen=new Map<string,Pt>();private me:Pt|null=null;
 lead:Lead|null=null;task:Task|null=null;get plans(){return this.ahead.plans;}get none(){return this.ahead.none;}
 reset(){this.ahead.reset();this.on='';this.lead=null;this.task=null;}
 look(dt:number,/** changes when somebody else is being walked */who:string,me:Pt,/** what is wanted first comes first */tasks:readonly Task[],solids:readonly PedestrianSolid[],/** pieces of kit in hand */load:number):Lead|null{
  if(who!==this.who){this.reset();this.who=who;this.me=null;this.seen.clear();}
  const pace=(p:Pt,was:Pt|undefined|null)=>was&&dt>0?gap(p,was)/dt:0,movers:Mover[]=solids.filter(s=>alive(s.id)).map(s=>({x:s.x,z:s.z,speed:pace(s,this.seen.get(s.id)),half:Math.max(s.halfX,s.halfZ)+.06,solid:[s]})),speed=pace(me,this.me);
  this.seen=new Map(movers.map(m=>[m.solid[0].id,{x:m.x,z:m.z}]));this.me={x:me.x,z:me.z};
  // Any other cone will do as well as the first, but not putting them away while there are more to fetch.
  const list=tasks.filter(t=>kind(t.id)===kind(tasks[0].id));if(!list.length){this.reset();return null;}
  const near=list.reduce((a,b)=>gap(a.at,me)<=gap(b.at,me)?a:b),kept=list.find(t=>t.id===this.on),t=kept&&gap(near.at,me)>gap(kept.at,me)*.5?kept:near;this.on=t.id;this.task=t;
  const still=solids.filter(s=>!alive(s.id)),stands=pedestrianClear(t.at,still)?[t.at]:standsRound(t.at,[.6,.9,1.2].map(f=>f*HANDS.reach/1.5),still,12);
  return this.lead=this.ahead.look({from:me,speed,mode:String(load),solids:()=>still,rooms:ON_FOOT,movers},dt,{x:t.at.x,z:t.at.z,text:t.id,stands,within:HANDS.reach*.95});
 }
}
