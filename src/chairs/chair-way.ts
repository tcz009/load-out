import {ON_FOOT,WayAhead,standsRound,type Lead,type Mover} from '../render/way-ahead';
import type {PedestrianSolid} from '../render/pedestrian-nav';
import {BIN_OUT,BROOM_HOME,CURTAIN,HEAP,SWITCH,type Point} from './chair-plan';
import {SACK,handleOf,inHeap,loose,type ChairJob} from './chair-job';
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
/** One thing the player could be sent to. `reach` is how near the hands need it, nothing for a place to stand itself. */
export type Errand=Point&{key:string;text:string;/** height of the marker */y:number;reach?:number;/** how far off to stand, when that is not nearly the whole reach */far?:readonly number[];/** half its width and its top, for the label */half:number;top:number;/** no marker this near with nothing in between: it is plain to see */plain?:number};
/** What is wanted next, any of them will do. */
export function errands(j:ChairJob,/** the last chair has been missing for a while */hint:boolean):Errand[]{
 const h=j.h;if(j.aim||j.offer()||h.push)return [];
 const chair=(c:Point&{id:number}):Errand=>({x:c.x,z:c.z,key:'chair-'+c.id,text:'Chair',y:1.2,reach:.96,half:.35,top:.85,plain:2.4}),
  stacks=(l:readonly string[],text:string):Errand[]=>l.map(s=>{const p=j.poseOf(s);return {x:p.x,z:p.z,key:s,text,y:.6,reach:1,far:[.76,.88,.98],half:.38,top:.45+(j.stackAt(s)?.items.length??0)*.12};}),
  /* Whatever stands in the mover's way, or where its handle is to be held, has to go first. */
  mover=():Errand[]=>{const by=j.blocks(j.ride,h.trolley),c=by?.startsWith('chair-')?loose(h).find(c=>'chair-'+c.id===by):undefined,p=handleOf(h.trolley);return c?[chair(c)]:[{...p,key:'mover',text:'Stack mover',y:1.2,half:.35,top:1.3}];},
  bin:Errand={x:h.bin.x,z:h.bin.z,key:'bin',text:'Bin',y:1.3,reach:1.08,far:[.75,.9,1.05],half:.42,top:1.1};
 switch(h.stage){
  case 'litter':return h.sack>=SACK||!h.litter.length?[bin]:h.litter.map(id=>({...j.litterAt(id),key:'litter-'+id,text:'Rubbish',y:1.2,reach:.96,half:.3,top:.6,plain:2.4}));
  case 'chairs':{if(j.hands.length)return stacks(j.places(),'Stack here');const d=j.dock();return j.inWay()||d&&!j.places().length||d&&!loose(h).length?mover():loose(h).map(chair);}
  case 'count':{const left=h.stacks.filter(s=>!h.counted.includes(s.slot));if(left.length&&!h.short)return left.map(s=>({...stacks([s.slot],'Count')[0],y:1.2,reach:1.7,far:[1.1,1.35,1.6]}));if(j.hands.length)return stacks(j.places(),'Last stack');if(h.open)return loose(h).map(c=>({...chair(c),plain:0}));return hint?[{...CURTAIN.handle,key:'curtain',text:'Curtain',y:1.4,reach:.83,far:[.5,.65,.8],half:.3,top:2}]:[];}
  case 'sweep':{if(!h.broom)return [{...BROOM_HOME,key:'broom',text:'Broom',y:1.2,reach:.97,half:.25,top:1.4}];const left=h.bits.filter(b=>b.on===undefined&&!inHeap(b));return left.length?left.map(b=>({x:b.x,z:b.z,key:'bit-'+b.x.toFixed(2)+','+b.z.toFixed(2),text:'Bits',y:.4,half:.15,top:.1,plain:2.4})):[{x:HEAP.x,z:HEAP.z,key:'heap',text:'White square',y:.2,half:HEAP.half,top:.1}];}
  case 'rows':{if(j.hands.length)return j.marks().map(i=>({x:j.shift.rows[i].x,z:j.shift.rows[i].z,key:'mark-'+i,text:'Mark',y:.3,reach:1,far:[.76,.88,.98],half:.3,top:.1}));const s=h.stacks.filter(s=>s.slot.startsWith('set')&&s.items.length).map(s=>s.slot);return s.length?stacks(s,'Chairs').map(e=>({...e,y:1.2,reach:.96,far:[.76,.86,.94]})):mover();}
  case 'bin':return [bin];case 'lights':return [{...SWITCH,key:'switch',text:'Switch',y:1.4,reach:.97,half:.2,top:1.5}];
 }
}
/** Straight to the bay or the doors while something is being pushed. */
export function pushing(j:ChairJob):(Point&{y:number;text:string})|null{
 const h=j.h;if(j.aim||j.offer()||!h.push)return null;if(h.push==='bin')return {...BIN_OUT,y:.4,text:'Doors'};
 const d=j.dock();return d&&!j.fit(d).on&&gap(d.pose,h.trolley)>1.6?{x:d.pose.x,z:d.pose.z,y:.3,text:j.loaded.length&&h.stage!=='rows'?'Bay':'Marks'}:null;
}
/** Somewhere to stand a while with no way to it, before it is thought of again. */
const SHUT=2.5;
/** Somebody is stood in front of that one: another will do, for this long. */
const BUSY=6;
/** What the pointer is on, and the way there on foot. It stays on one thing until
 * that is done, another is a good deal nearer, or there turns out to be no way to it. */
export class ChairPointer{
 private ahead=new WayAhead();private on='';private at:Point[]=[];private me:Point|null=null;private shut=new Map<string,number>();private clock=0;private swapped=0;private idle=true;
 lead:Lead|null=null;errand:Errand|null=null;get plans(){return this.ahead.plans;}
 reset(){this.ahead.reset();this.on='';this.lead=null;this.errand=null;}
 look(dt:number,j:ChairJob,hint:boolean):Lead|null{
  const me=j.h.me,crew=j.h.crew,pace=(p:Point,was:Point|undefined|null)=>was&&dt>0?gap(p,was)/dt:0;this.clock+=dt;
  const speed=pace(me,this.me),movers:Mover[]=crew.map((c,i)=>({x:c.x,z:c.z,speed:pace(c,this.at[i]),half:.3,solid:[{id:'crew-'+i,x:c.x,z:c.z,halfX:.22,halfZ:.22}]}));this.me={x:me.x,z:me.z};this.at=crew.map(c=>({x:c.x,z:c.z}));
  const all=errands(j,hint);this.idle=!all.length;if(!all.length){this.reset();return null;}
  /* No way to it: another. Somebody stood in front of it: another, and time to walk off to it before thinking again. */
  if(this.on&&this.ahead.none)this.shut.set(this.on,this.clock+SHUT);else if(this.on&&this.ahead.heldUp&&all.length>1&&this.clock>this.swapped){this.swapped=this.clock+BUSY;this.shut.set(this.on,this.swapped);this.ahead.reset();}
  const open=all.filter(e=>(this.shut.get(e.key)??0)<this.clock),list=open.length?open:all,far=(e:Point)=>gap(e,me);
  const near=list.reduce((a,b)=>far(a)<=far(b)?a:b),kept=list.find(e=>e.key===this.on),e=kept&&far(near)>far(kept)*.5?kept:near;this.on=e.key;this.errand=e;
  const still:PedestrianSolid[]=j.solids().filter(s=>!s.id.startsWith('crew-')),side=(p:Point)=>e.key!=='curtain'||p.x>CURTAIN.x+.4,r=e.reach,
   goal={x:e.x,z:e.z,text:e.key,...(r===undefined?{}:{within:r,stands:standsRound(e,e.far??[.72,.84,.94].map(f=>f*r),still,16).filter(side)})};
  return this.lead=this.ahead.look({from:me,speed,mode:String(j.hands.length),solids:()=>still,rooms:ON_FOOT,movers},dt,goal);
 }
 /** The marker is wanted: not for something in plain sight a few steps off. */
 get shown(){const l=this.lead,e=this.errand;return !!l&&!!e&&!this.idle&&!(e.plain&&l.last&&l.left<=e.plain);}
}
