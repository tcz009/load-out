import {ON_FOOT,WayAhead,type Lead,type Mover} from '../render/way-ahead';
import {pedestrianClear,type PedestrianSolid} from '../render/pedestrian-nav';
import {PIECES,stackSpot} from './end-plan';
/** From the middle of the cab to where somebody stands to climb in. */
const STEP=Math.hypot(1.12,.15);
import type {EndJob,Pair} from './end-job';
import type {Task} from './end-assist';
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** What the player on foot is sent to: a piece of the stand, the stillage it goes on, or the cab. */
export type Errand=Pt&{key:string;text:string;/** height of the marker */y:number;/** half its width and its top, for the label */half:number;top:number};
export function errand(j:EndJob,do_:Task['do'],/** the piece they would be best off with */next:number):Errand|null{
 if(j.s.aboard)return null;
 if(j.mode==='carry'){const l=j.s.stillages[j.my.to],o=stackSpot(l.kind,j.my.index);return {x:l.x,z:l.z+o.z,key:'place-'+j.my.piece,text:'Goes here',y:o.y+.9,half:1,top:o.y+.2};}
 if(j.mode!=='walk'||do_==='none')return null;
 if(do_==='hand'||do_==='wait'&&j.left>0){if(next<0)return null;const [a,b]=j.hold2(next),k=PIECES[next].kind;return {x:(a.x+b.x)/2,z:a.z,key:'piece-'+next,text:k==='seats'?'Seats':k==='decks'?'Deck':'Frame',y:1.6,half:.9,top:1.3};}
 const p=j.motion.pose;return {x:p.x,z:p.z,key:'cab',text:'Forklift',y:2.8,half:.8,top:2.2};
}
/** The pointer on foot: past the stillages, the machines and everybody at work. With a piece in two pairs of hands it goes the way their mate means to walk it. */
export class EndPointer{
 private ahead=new WayAhead();private seen:Pt[]=[];private me:Pt|null=null;private path:Pt[]=[];private piece=-1;/** out of the way of a lift that cannot get by: whose, where to, and for how long yet */private by:{pair:Pair;at:Pt;t:number}|null=null;
 lead:Lead|null=null;errand:Errand|null=null;
 reset(){this.by=null;this.ahead.reset();this.lead=null;this.errand=null;this.piece=-1;}
 look(dt:number,j:EndJob,do_:Task['do'],next:number):Lead|null{
  const me=j.me,e=this.errand=this.aside(dt,j)??errand(j,do_,next);if(!e){this.reset();this.me=null;return null;}
  if(j.mode==='carry')return this.lead=this.carrying(j,e);this.piece=-1;
  const people:PedestrianSolid[]=[],still:PedestrianSolid[]=[];for(const s of j.around(me,undefined,e.key==='cab'?0:undefined))(s.id==='somebody'||s.id==='a lift'?people:still).push(s);
  const pace=(p:Pt,was:Pt|undefined|null)=>was&&dt>0?gap(p,was)/dt:0,movers:Mover[]=people.map((s,i)=>({x:s.x,z:s.z,speed:pace(s,this.seen[i]),half:Math.max(s.halfX,s.halfZ)+.06,solid:[s]})),speed=pace(me,this.me);this.seen=people.map(s=>({x:s.x,z:s.z}));this.me={x:me.x,z:me.z};
  const stands=e.key==='aside'?[{x:e.x,z:e.z}]:(e.key==='cab'?j.steps():[...j.hold2(next)]).filter(q=>pedestrianClear(q,still));
  return this.lead=this.ahead.look({from:me,speed,mode:j.mode,solids:()=>still,rooms:ON_FOOT,movers},dt,{x:e.x,z:e.z,text:e.key,stands,...(e.key.startsWith('piece')?{within:1}:/* as near as its step: any other way in, its own side is in the way */e.key==='cab'?{within:STEP}:{})});
 }
 /** Stood where a lift has got to go: out of its way first, and there till it is by. Straight on would only be nose to nose with it. */
 private aside(dt:number,j:EndJob):Errand|null{
  const p=j.onTheirWay,b=this.by;if(b){b.t-=dt;if(j.mode!=='walk'||b.t<=0||b.pair.job!=='carry'&&b.pair.job!=='fetch')this.by=null;}
  if(!this.by&&p){const at=j.aside(j.me,j.my);if(at)this.by={pair:p,at,t:8};}
  return this.by?{...this.by.at,key:'aside',text:'Let them by',y:.4,half:.4,top:.1}:null;
 }
 private carrying(j:EndJob,e:Errand):Lead{
  const p=j.my,c=p.c;if(this.piece!==p.piece){this.piece=p.piece;this.path=p.path.slice(0,-1).map(q=>({x:q.x,z:q.z}));}
  /* A corner is behind them once they are at it, or already nearer the next than it is. */
  const l=this.path;while(l.length&&(gap(c,l[0])<.25||gap(c,l[1]??e)<gap(l[0],l[1]??e)-.1&&c.z<l[0].z+.05))l.shift();
  const all=[...l,e],at=all[0];return {x:at.x,z:at.z,goal:{x:e.x,z:e.z,text:e.key},last:all.length===1,left:all.reduce((n,q,i)=>n+gap(i?all[i-1]:c,q),0),on:{x:at.x,z:at.z}};
 }
}
