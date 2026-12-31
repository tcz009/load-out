import {ON_FOOT,WayAhead,standsRound,type Lead} from '../render/way-ahead';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import type {Target} from './changeover-state';
import {BOOM,ITEM_SIZE} from './changeover-plan';
import {HANDS,walkable,type StageWalk} from './stage-walk';
import type {Solid} from '../plant/forklift-motion';
type Pt={x:number;z:number};
const gap=(a:Pt,b:Pt)=>Math.hypot(a.x-b.x,a.z-b.z);
/** What people walk round here: all that is solid, and the mic booms, which reach out at face height. A riser goes by underneath those. */
export const onFoot=(solids:readonly Solid[]):PedestrianSolid[]=>[...walkable(solids),...solids.filter(s=>s.id==='mc'||s.id.startsWith('item-')&&s.y1===ITEM_SIZE.mic.h).map(s=>({id:s.id+'-boom',x:s.x,z:s.z+(BOOM.from+BOOM.to)/2,halfX:BOOM.half,halfZ:(BOOM.to-BOOM.from)/2,yaw:0}))];
/** What the pointer is on, and the way there on foot. It stays on one thing
 * until that is done or another is a good deal nearer, so that walking round
 * something does not send it off to the next thing along. */
export class StagePointer{
 private ahead=new WayAhead();private on='';lead:Lead|null=null;target:Target|null=null;get plans(){return this.ahead.plans;}
 /** Where the camera should come round to, null once the thing is under the hands: then the picture stays as it is. */
 sight(me:Pt):number|null{const l=this.lead,t=this.target;return l&&t&&(!l.last||gap(t,me)>(t.thing.startsWith('mark:')?HANDS:t.reach*.95))?Math.atan2(l.on.x-me.x,l.on.z-me.z):null;}
 reset(){this.ahead.reset();this.on='';this.lead=null;this.target=null;}
 look(dt:number,list:readonly Target[],me:StageWalk,/** all that stays put */still:readonly PedestrianSolid[],second:StageWalk,them:PedestrianSolid):Lead|null{
  const far=(t:Target)=>gap(t,me),near=list.length?list.reduce((a,b)=>far(a)<=far(b)?a:b):null,kept=list.find(t=>t.thing===this.on),t=kept&&near&&far(near)>far(kept)*.5?kept:near;this.target=t;if(!t){this.reset();return null;}this.on=t.thing;
  const mark=t.thing.startsWith('mark:'),goal={x:t.x,z:t.z,text:t.thing,/* The distances the crew stand at. */stands:standsRound(t,mark?HANDS:[.72,.86,.96].map(f=>t.reach*f),still,mark?8:16),...(mark?{}:{within:t.reach*.98})};
  return this.lead=this.ahead.look({from:me,speed:me.speed,mode:'',solids:()=>still,rooms:ON_FOOT,movers:[{x:second.x,z:second.z,speed:second.speed,half:.3,solid:[them]}]},dt,goal);
 }
}
