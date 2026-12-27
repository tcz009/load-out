/** Quiet battery power, crew radio and public phones. Pure rules; no walking, driving, timing, drawing or saving.
 * Every order goes begin -> finish, or cancel, which goes back to the last safe state. Crew radio and public phones never affect each other.
 * Fictional game units; not electrical, radio, mast or lifting guidance. */
import {ASSETS,BARS,CASE_AT,CREW,HEADROOM,LEGS_OPEN,PHONE_USERS,SOCKETS,SOLIDS,STATES,STEPS,SWINGS,TOW,type PowerKind,type PowerSolid,type StepInfo} from './quiet-power-data';
export type {PowerKind} from './quiet-power-data';
export type Pose={x:number;z:number;/** radians, 0 faces +Z */heading:number};
/** A flat box. yaw in radians, as in forklift-motion.ts. */
export type Area={x:number;z:number;hx:number;hz:number;yaw?:number};
export type Unit={id:string;kind:PowerKind;pose:Pose;/** a state name on the model, without charging, fault or how full it is */state:string;fault:boolean;door:boolean;/** energy tokens, battery only */stored:number;/** ran out, and waits for some charge before it switches back on */tripped:boolean;/** vehicle pulling it */towedBy?:string};
export type Lead={from:string;to:string;path:[number,number][]};
export type Order=
 |{do:'plug';/** a generator id, or cabinet/out1 to out4 */from:string;/** cabinet/in, a load id, or a radio case id */to:string;/** x, z along the ground */path:[number,number][];crew:string}
 |{do:'unplug';lead:string;crew:string}
 |{do:'step';unit:string;/** a step id from the data, e.g. raise or lower */step:string;crew:string[];/** hitch only */vehicle?:string}
 |{do:'reset';unit:string;crew:string}
 |{do:'door';unit:string;on:boolean;crew:string}
 |{do:'move';unit:string;to:Pose;/** a crew member, or the forklift for a battery cabinet */by:string};
export type Job={id:string;order:Order};
export type Tuning={/** energy tokens in one charge bar */perBar:number;/** most tokens a minute one cabinet gives */maxUse:number;/** charge it needs before it comes back after running out */restart:number;/** what one radio case uses a minute */caseUse:number;/** longest lead, metres */leadMetres:number;/** how close a lead's end must start and stop */plugReach:number};
/** Adjustable game defaults, not real quantities. */
export const TUNING:Tuning={perBar:100,maxUse:10,restart:50,caseUse:.5,leadMetres:25,plugReach:1.5};
export type PowerSite={units:Record<string,Unit>;/** generators: tokens a minute each lead gives while on */sources:Record<string,{x:number;z:number;on:boolean;rate:number}>;/** things that need power: tokens a minute */loads:Record<string,{x:number;z:number;use:number}>;leads:Record<string,Lead>;lanes:Area[];/** cable ramps, which let a lead cross a lane */ramps:Area[];/** walls, stages and other things to keep off */blocked:Area[];/** roofs and wires: y is the lowest point */overhead:(Area&{y:number})[];jobs:Record<string,Job>;drawn:number;used:number;tuning:Tuning;next:number};
export type Result={site:PowerSite;refused:string|null;id?:string};
/** The kit's shared action for each order, which chooses the crew animation. A step's own spots carry a more exact verb. */
export const ORDER_VERB={plug:'connect',unplug:'connect',step:'set-up',reset:'reset',door:'open',move:'carry'} as const satisfies Record<Order['do'],string>;
const FIRST:Record<PowerKind,string>={battery:'idle','radio-case':'shut','radio-aerial':'folded','phone-mast':'parked'};

export const newPower=(p:Partial<Pick<PowerSite,'sources'|'loads'|'lanes'|'ramps'|'blocked'|'overhead'>>&{tuning?:Partial<Tuning>}={}):PowerSite=>{const {tuning,...rest}=structuredClone(p);return {sources:{},loads:{},lanes:[],ramps:[],blocked:[],overhead:[],...rest,units:{},leads:{},jobs:{},drawn:0,used:0,tuning:{...TUNING,...tuning},next:1};};
export const capacity=(s:PowerSite)=>BARS*s.tuning.perBar;
/** Bring an item to site. Charge already in a cabinet counts as drawn, so the books always balance. */
export function arrive(site:PowerSite,id:string,kind:PowerKind,pose:Pose,o:{stored?:number;towedBy?:string}={}):PowerSite{
 if(site.units[id]||site.loads[id]||site.sources[id])throw new Error('Already on site: '+id);const s=structuredClone(site),stored=kind==='battery'?Math.min(capacity(s),Math.max(0,o.stored??0)):0;
 s.units[id]={id,kind,pose,state:o.towedBy&&kind==='phone-mast'?'towing':FIRST[kind],fault:false,door:false,stored,tripped:false,...(o.towedBy?{towedBy:o.towedBy}:{})};s.drawn+=stored;return s;
}

const no=(site:PowerSite,refused:string):Result=>({site,refused});
const at=(p:Pose,x:number,z:number)=>{const c=Math.cos(p.heading),n=Math.sin(p.heading);return {x:p.x+x*c+z*n,z:p.z-x*n+z*c};};
const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** Do two flat boxes overlap by more than a few millimetres? */
export function overlaps(a:Area,b:Area,slack=.005):boolean{
 for(const q of [a,b])for(const k of [0,1]){const t=(q.yaw??0)+k*Math.PI/2,ux=Math.cos(t),uz=-Math.sin(t),half=(b:Area)=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0);return b.hx*Math.abs(c*ux-n*uz)+b.hz*Math.abs(n*ux+c*uz);};if(Math.abs((a.x-b.x)*ux+(a.z-b.z)*uz)>=half(a)+half(b)-slack)return false;}
 return true;
}
const put=(p:Pose,b:Area):Area=>({...at(p,b.x,b.z),hx:b.hx,hz:b.hz,yaw:(b.yaw??0)+p.heading});
/** Solids in the yard for walking and driving, doors included. Pass a state to ask about a different one. */
export function solidsOf(u:Pick<Unit,'id'|'kind'|'pose'|'state'>&{door?:boolean},state=u.state):PowerSolid[]{
 const list:PowerSolid[]=SOLIDS[u.kind][state].map(b=>({...b,id:u.id+':'+b.id})),w=SWINGS[u.kind];
 if(w&&(u.kind==='battery'||u.door)){const a=u.door?w.open*Math.PI/180:0,x=(w.x[0]+w.x[1])/2,z=(w.z[0]+w.z[1])/2,c=Math.cos(a),n=Math.sin(a);list.push({id:u.id+':'+w.part,x:w.pivot[0]+x*c+z*n,z:w.pivot[1]-x*n+z*c,hx:(w.x[1]-w.x[0])/2,hz:(w.z[1]-w.z[0])/2,yaw:a,y0:w.y0,y1:w.y1});}
 return list.map(b=>({...b,...put(u.pose,b)}));
}
/** Where the case must stand so its built-in cable meets this aerial. */
export const caseBeside=(aerial:Pose):Pose=>({...at(aerial,CASE_AT.x,CASE_AT.z),heading:turn(aerial.heading+CASE_AT.deg*Math.PI/180)});
export const pairOf=(s:PowerSite,id:string):Unit|undefined=>{const c=s.units[id];return Object.values(s.units).find(u=>{if(u.kind!=='radio-aerial'||c.kind!=='radio-case')return false;const p=caseBeside(u.pose);return Math.hypot(p.x-c.pose.x,p.z-c.pose.z)<=.03&&Math.abs(turn(p.heading-c.pose.heading))<=2*Math.PI/180;});};
const paired=(s:PowerSite,aerial:string)=>Object.values(s.units).find(u=>u.kind==='radio-case'&&u.state==='ready'&&pairOf(s,u.id)?.id===aerial);

/** A trailer behind a hitch. ok is false when it is bent past what the model allows. */
export function towedPose(hitch:{x:number;z:number},trailer:number,vehicle:number):{pose:Pose;ok:boolean}{return {pose:{x:hitch.x-Math.sin(trailer)*TOW.eye[2],z:hitch.z-Math.cos(trailer)*TOW.eye[2],heading:trailer},ok:Math.abs(turn(trailer-vehicle))<=TOW.yawLimit*Math.PI/180+1e-9};}
/** The vehicle controller drives; this only records where the trailer now is. */
export function tow(site:PowerSite,id:string,pose:Pose):Result{const u=site.units[id];if(!u?.towedBy)return no(site,'Hitch the trailer first.');const s=structuredClone(site);s.units[id].pose=pose;return {site:s,refused:null};}

// ---- power ----
const cabOf=(ref:string)=>ref.split('/')[0];
/** Where a lead's end is: a cabinet socket, a generator, a load or a radio case. */
export function plugPoint(s:PowerSite,ref:string):{x:number;z:number}|null{const [id,name]=ref.split('/'),u=s.units[id];if(u?.kind==='battery')return SOCKETS[name]?at(u.pose,SOCKETS[name][0],SOCKETS[name][2]):null;if(name)return null;return u?.kind==='radio-case'?{x:u.pose.x,z:u.pose.z}:s.sources[id]??s.loads[id]??null;}
export const leadLength=(path:readonly (readonly [number,number])[])=>path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
const needs=(s:PowerSite,id:string)=>s.units[id]?s.tuning.caseUse:s.loads[id]?.use??0;
const fedBy=(s:PowerSite,cab:string)=>Object.values(s.leads).filter(l=>l.from.startsWith(cab+'/'));
/** Tokens a minute a cabinet is asked for. */
export const useOf=(s:PowerSite,cab:string)=>fedBy(s,cab).reduce((n,l)=>n+needs(s,l.to),0);
/** Tokens a minute coming in from a running generator. */
export const feedOf=(s:PowerSite,cab:string)=>Object.values(s.leads).reduce((n,l)=>n+(l.to===cab+'/in'&&s.sources[l.from]?.on?s.sources[l.from].rate:0),0);
/** What each plugged-in thing gets now. */
export const powered=(s:PowerSite):Record<string,boolean>=>Object.fromEntries(Object.values(s.leads).filter(l=>!l.to.endsWith('/in')).map(l=>{const u=s.units[cabOf(l.from)];return [l.to,!u.tripped&&(u.stored>0||feedOf(s,u.id)>=useOf(s,u.id))];}));
export const barsOf=(s:PowerSite,cab:string)=>Math.min(BARS,Math.ceil(s.units[cab].stored/s.tuning.perBar-1e-9));
/** Let game minutes pass. The answer is the same in one go or in many small steps. */
export function run(site:PowerSite,minutes:number):PowerSite{
 const s=structuredClone(site),max=capacity(s);if(!(minutes>0)||!Number.isFinite(minutes))return s;
 for(const u of Object.values(s.units)){if(u.kind!=='battery')continue;let left=minutes;const feed=feedOf(s,u.id),ask=useOf(s,u.id);
  while(left>1e-9){
   if(!u.tripped&&ask>0&&u.stored<=1e-9&&feed<ask){u.stored=0;u.tripped=true;}const use=u.tripped?0:ask,net=feed-use;let t=left;
   if(net<0)t=Math.min(t,u.stored/-net);else if(net>0){const goal=u.tripped?Math.min(s.tuning.restart,max):max;if(u.stored<goal)t=Math.min(t,(goal-u.stored)/net);}
   const full=u.stored>=max-1e-9&&net>0;s.drawn+=(full?use:feed)*t;s.used+=use*t;u.stored=full?max:Math.min(max,Math.max(0,u.stored+net*t));left-=t;if(u.tripped&&u.stored>=Math.min(s.tuning.restart,max)-1e-9)u.tripped=false;
  }}
 return s;
}
/** Always 0: power drawn from generators, less what was used and what is stored. */
export const imbalance=(s:PowerSite)=>s.drawn-s.used-Object.values(s.units).reduce((n,u)=>n+u.stored,0);
/** No generator running. */
export const isQuiet=(s:PowerSite)=>!Object.values(s.sources).some(q=>q.on);

// ---- signal ----
const changing=(s:PowerSite,id:string)=>Object.values(s.jobs).some(j=>j.order.do==='step'&&j.order.unit===id);
/** none: nothing set up. runners: the case has a fault, so messages go by runner. strong: raised aerial and a ready case. */
export function crewRadio(s:PowerSite):'none'|'runners'|'strong'{const sets=Object.values(s.units).filter(u=>u.kind==='radio-case'&&u.state==='ready'&&!changing(s,u.id)&&pairOf(s,u.id)?.state==='raised');return sets.some(u=>!u.fault)?'strong':sets.length?'runners':'none';}
/** Public phones only. slow: more people than the masts cover, or a mast has a fault. */
export function phones(s:PowerSite,crowd:number):{covers:number;slow:boolean}{const up=Object.values(s.units).filter(u=>u.kind==='phone-mast'&&u.state==='live'&&!changing(s,u.id)),covers=up.filter(u=>!u.fault).length*PHONE_USERS;return {covers,slow:crowd>covers};}
/** The game's incident director calls this. Only a ready case or a live mast can develop a fault. */
export function fail(site:PowerSite,id:string):Result{const u=site.units[id];if(!u||!(u.state==='ready'||u.state==='live'))return no(site,'Nothing there is switched on.');if(Object.values(site.jobs).some(j=>holds(site,j.order).includes('unit:'+id)))return no(site,'Someone is working on it.');const s=structuredClone(site);s.units[id].fault=true;return {site:s,refused:null};}

// ---- orders ----
const stepOf=(s:PowerSite,o:Order):StepInfo|undefined=>o.do==='step'?STEPS.find(q=>q.kind===s.units[o.unit]?.kind&&q.id===o.step):undefined;
/** Steps that can come next for an item, ignoring who is free and what is in the way. */
export const nextSteps=(s:PowerSite,id:string):StepInfo[]=>STEPS.filter(q=>q.kind===s.units[id].kind&&q.from===s.units[id].state);
/** What an order holds until it ends. */
export function holds(s:PowerSite,o:Order):string[]{
 const k:string[]=[],u=(id:string)=>k.push('unit:'+cabOf(id));if(o.do==='move')k.push('crew:'+o.by);else for(const c of Array.isArray(o.crew)?o.crew:[o.crew])k.push('crew:'+c);
 switch(o.do){case 'plug':u(o.from);u(o.to);break;case 'unplug':{const l=s.leads[o.lead];k.push('lead:'+o.lead);if(l){u(l.from);u(l.to);}break;}default:u(o.unit);}
 if(o.do==='step'&&o.vehicle)k.push('vehicle:'+o.vehicle);const w='unit' in o?s.units[o.unit]:undefined;if(w?.kind==='radio-case'){const a=pairOf(s,w.id);if(a)u(a.id);}if(w?.kind==='radio-aerial'){const c=paired(s,w.id);if(c)u(c.id);}
 return [...new Set(k)];
}
/** Anything an item would stand in if it were put here in this state. */
function inTheWay(s:PowerSite,u:Unit,pose:Pose,state:string):string|null{
 const mine=solidsOf({id:u.id,kind:u.kind,pose,state,door:false});if(mine.some(a=>s.lanes.some(b=>overlaps(a,b))))return 'That is in the vehicle lane.';
 const others=Object.values(s.units).filter(q=>q.id!==u.id).flatMap(q=>solidsOf(q));return mine.some(a=>s.blocked.some(b=>overlaps(a,b))||others.some(b=>a.y0<b.y1&&b.y0<a.y1&&overlaps(a,b)))?'There is no room there.':null;
}
const leadsAt=(s:PowerSite,id:string)=>Object.values(s.leads).some(l=>cabOf(l.from)===id||cabOf(l.to)===id);
const inside=(p:readonly [number,number],b:Area)=>{const c=Math.cos(b.yaw??0),n=Math.sin(b.yaw??0),x=p[0]-b.x,z=p[1]-b.z;return Math.abs(x*c-z*n)<=b.hx&&Math.abs(x*n+z*c)<=b.hz;};
const covered=(s:PowerSite,path:readonly (readonly [number,number])[])=>path.slice(1).every((p,i)=>{const a=path[i],n=Math.max(1,Math.ceil(Math.hypot(p[0]-a[0],p[1]-a[1])/.05));for(let k=0;k<=n;k++){const q=[a[0]+(p[0]-a[0])*k/n,a[1]+(p[1]-a[1])*k/n] as const;if(s.lanes.some(l=>inside(q,l))&&!s.ramps.some(r=>inside(q,r)))return false;}return true;});

/** Why an order cannot start now, in words a player can act on. Null means go ahead. */
export function why(s:PowerSite,o:Order):string|null{
 const u='unit' in o?s.units[o.unit]:undefined;if('unit' in o&&!u)return 'That is not on site.';if(o.do==='unplug'&&!s.leads[o.lead])return 'That lead is not plugged in.';
 const mine=holds(s,o);for(const j of Object.values(s.jobs)){const hit=holds(s,j.order).find(h=>mine.includes(h));if(hit)return hit.startsWith('crew:')?'That crew member is busy.':'Someone else is using that.';}
 switch(o.do){
  case 'plug':{
   const from=plugPoint(s,o.from),to=plugPoint(s,o.to),cab=s.units[cabOf(o.from)],into=o.to.endsWith('/in');if(!from||!to)return 'There is nothing to plug in there.';
   if(into?!s.sources[o.from]:!cab||!o.from.includes('/out'))return into?'Only a generator can charge the cabinet.':'Plug that into one of the four outlets.';if(!into&&o.to.includes('/'))return 'Plug that into one of the four outlets.';
   if(Object.values(s.leads).some(l=>l.from===o.from&&!into||l.to===o.to))return 'Something is already plugged in there.';
   for(const id of [o.from,o.to].map(cabOf)){const q=s.units[id];if(q?.kind==='battery'&&q.door)return 'Shut the service door first.';if(q?.kind==='radio-case'&&q.state!=='ready')return 'Connect the radio case to its aerial first.';}
   if(!into&&useOf(s,cab!.id)+needs(s,o.to)>s.tuning.maxUse+1e-9)return 'That is too much for one cabinet.';
   const ends=[o.path[0],o.path.at(-1)];if(o.path.length<2||!ends.every((e,i)=>e&&Math.hypot(e[0]-[from,to][i].x,e[1]-[from,to][i].z)<=s.tuning.plugReach))return 'The lead does not reach.';if(leadLength(o.path)>s.tuning.leadMetres)return 'The lead is too short.';return covered(s,o.path)?null:'Put a cable ramp across the lane first.';}
  case 'unplug':return null;
  case 'door':if(u!.kind!=='battery')return 'That does not open.';if(u!.door===o.on)return 'It is already like that.';return o.on&&leadsAt(s,u!.id)?'Unplug everything first.':null;
  case 'reset':return u!.fault?null:'Nothing is wrong with it.';
  case 'move':{
   if(u!.kind==='phone-mast')return 'Tow that with a vehicle.';if(u!.state!==FIRST[u!.kind])return u!.kind==='radio-aerial'?'Fold the aerial first.':'Shut the case first.';if(leadsAt(s,u!.id))return 'Unplug everything first.';if(u!.door)return 'Shut the service door first.';return inTheWay(s,u!,o.to,u!.state);}
  case 'step':{
   const q=stepOf(s,o);if(!q||q.from!==u!.state)return 'That is not the next thing to do.';if(new Set(o.crew).size!==q.crew||o.crew.length!==q.crew)return q.crew===1?'That takes 1 person.':'That takes '+q.crew+' people.';if(u!.fault)return 'Reset it first.';
   if(q.id==='hitch'){if(!o.vehicle)return 'Bring a vehicle to tow it.';if(Object.values(s.units).some(w=>w.towedBy===o.vehicle))return 'That vehicle is already towing.';}
   if(q.id==='connect'){const a=pairOf(s,u!.id);if(!a)return 'Put the case beside its aerial first.';if(a.state!=='raised')return 'Raise the aerial first.';if(paired(s,a.id))return 'That aerial already has a case.';}
   if(q.id==='disconnect'&&leadsAt(s,u!.id))return 'Unplug everything first.';if(q.id==='lower'&&paired(s,u!.id))return 'Disconnect the radio case first.';
   const room=HEADROOM[q.id as keyof typeof HEADROOM];if(room&&s.overhead.some(r=>r.y<room.y&&overlaps(put(u!.pose,room),r)))return 'There is something overhead.';
   return q.back||q.kind==='radio-case'?null:inTheWay(s,u!,u!.pose,q.to);}
 }
}
export function begin(site:PowerSite,order:Order):Result{const r=why(site,order);if(r)return no(site,r);const s=structuredClone(site),id='j'+s.next++;s.jobs[id]={id,order:structuredClone(order)};return {site:s,refused:null,id};}
export function finish(site:PowerSite,id:string):Result{
 const j=site.jobs[id];if(!j)return no(site,'That job has already ended.');const s=structuredClone(site),o=s.jobs[id].order;delete s.jobs[id];
 switch(o.do){
  case 'plug':s.leads['l'+s.next++]={from:o.from,to:o.to,path:o.path};break;case 'unplug':{const l=s.leads[o.lead];delete s.leads[o.lead];const c=s.units[cabOf(l.from)];if(c&&!useOf(s,c.id)&&c.stored>0)c.tripped=false;break;}
  case 'door':s.units[o.unit].door=o.on;break;case 'reset':s.units[o.unit].fault=false;break;
  case 'move':{const r=inTheWay(s,s.units[o.unit],o.to,s.units[o.unit].state);if(r)return no(site,r);s.units[o.unit].pose=o.to;break;}
  case 'step':{const q=stepOf(site,o)!,u=s.units[o.unit];u.state=q.to;if(q.id==='hitch')u.towedBy=o.vehicle;if(q.id==='park')delete u.towedBy;break;}
 }
 return {site:s,refused:null};
}
/** Stop a job. Steps, doors and leads go back to how they were. Something being moved needs a clear place to be set down. */
export function cancel(site:PowerSite,id:string,setDown?:Pose):Result{
 const j=site.jobs[id];if(!j)return no(site,'That job has already ended.');const s=structuredClone(site),o=j.order;delete s.jobs[id];
 if(o.do==='move'){if(!setDown)return no(site,'Set it down somewhere first.');const u=s.units[o.unit],r=inTheWay(s,u,setDown,u.state);if(r)return no(site,r);u.pose=setDown;}return {site:s,refused:null};
}

// ---- looks ----
const part=(u:number,[a,b]:readonly [number,number])=>Math.min(1,Math.max(0,(u-a)/(b-a)));
/** Joint values and parts to show or hide. through: how far a job on this item has got, 0 to 1. */
export function look(s:PowerSite,id:string,through=0):{asset:string;joints:Record<string,number>;show:string[];hide:string[]}{
 const u=s.units[id],all=STATES[u.kind],job=Object.values(s.jobs).find(j=>'unit' in j.order?j.order.unit===id:j.order.do==='plug'?[j.order.from,j.order.to].some(r=>cabOf(r)===id):[s.leads[j.order.lead]?.from,s.leads[j.order.lead]?.to].some(r=>r&&cabOf(r)===id)),o=job?.order,p=Math.min(1,Math.max(0,through)),bell=Math.min(1,4*Math.min(p,1-p));
 const base=all[u.state],joints:Record<string,number>={...base.joints},on=new Set(base.show),flag=(n:string,v:boolean)=>{if(v)on.add(n);else on.delete(n);},toggles=[...base.show,...base.hide];
 if(o?.do==='step'){const q=stepOf(s,o)!,f=q.back?1-p:p,start=all[q.back?q.to:q.from].joints,end=all[q.back?q.from:q.to].joints;
  if(u.kind==='radio-aerial'&&(q.id==='spread'||q.id==='fold')){let i=1;while(i<LEGS_OPEN.length-1&&LEGS_OPEN[i][0]<f)i++;const a=LEGS_OPEN[i-1],b=LEGS_OPEN[i],t=(f-a[0])/(b[0]-a[0]),v=(k:1|2|3)=>f>=1?b[k]:a[k]+(b[k]-a[k])*t;for(const n of [1,2,3])joints['Leg_'+n]=v(1);joints.Lift=v(2);joints.Collar_Lower=v(3);}
  else for(const n of Object.keys(start))joints[n]=start[n]+(end[n]-start[n])*part(f,q.order?.[n]??[0,1]);
  if(p>=1){on.clear();for(const n of all[q.to].show)on.add(n);}}
 if(u.kind==='battery'){const n=barsOf(s,id);for(let i=1;i<=BARS;i++)flag('Charge_'+i,i<=n);flag('Charge_Low',n===0);joints.Flap=o?.do==='plug'||o?.do==='unplug'?-110*bell:0;joints.Door_Service=SWINGS.battery!.open*(o?.do==='door'?o.on?p:1-p:u.door?1:0);}
 if(u.kind==='radio-case'&&u.state==='ready'&&!(o?.do==='step'&&p>=1)){const live=!!powered(s)[id],on=o?.do!=='step';flag('Lamp_Fault',u.fault);flag('Lamp_Charge',on&&!u.fault&&live);flag('Lamp_Ready',on&&!u.fault&&!live);}
 if(u.kind==='phone-mast'){const live=u.state==='live'&&o?.do!=='step';if(!(o?.do==='step'&&p>=1)){flag('Lamp_Ready',live&&!u.fault);flag('Lamp_Fault',u.fault);}joints.Door_R=o?.do==='reset'?SWINGS['phone-mast']!.open*bell:0;}
 return {asset:ASSETS[u.kind],joints,show:toggles.filter(n=>on.has(n)),hide:toggles.filter(n=>!on.has(n))};
}
/** Where someone stands, faces and reaches. Null when nowhere clear was found. */
export function crewAt(u:Pick<Unit,'kind'|'pose'>,id:string):{x:number;z:number;heading:number;hand:[number,number,number];posture:'stand'|'stoop'|'crouch';seconds:number}|null{const c=CREW.find(q=>q.kind===u.kind&&q.id===id);if(!c||c.from==='none')return null;const p=at(u.pose,c.stand[0],c.stand[1]),h=at(u.pose,c.hand[0],c.hand[2]);return {...p,heading:turn(c.face+u.pose.heading),hand:[h.x,c.hand[1],h.z],posture:c.posture,seconds:c.seconds};}
/** The spots an order uses, first person first. A mast reset opens the cabinet, then steps in. */
export function spotsFor(s:PowerSite,o:Order):string[]{switch(o.do){case 'plug':return [o.from,o.to].filter(r=>s.units[cabOf(r)]?.kind==='battery').map(r=>r.split('/')[1]);case 'unplug':{const l=s.leads[o.lead];return l?[l.from,l.to].filter(r=>s.units[cabOf(r)]?.kind==='battery').map(r=>r.split('/')[1]):[];}case 'step':return [...stepOf(s,o)?.spots??[]];case 'reset':return s.units[o.unit]?.kind==='phone-mast'?['door','reset']:['reset'];case 'door':return ['door'];case 'move':return s.units[o.unit]?.kind==='battery'?[]:['carry'];}}
