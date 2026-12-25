/** Abstract fictional guest preferences. These meters, queues and activities are
 * game-only, not measurements, crowd capacity, or advice about real events. */
export type GuestKind='show'|'food'|'rest'|'facilities'|'ride';
export type GuestNeed='snack'|'break'|'comfort'|'fun';
export type GuestActivity={kind:GuestKind;destination:string;phase:'walking'|'queue'|'service';arrived?:number;remaining:number};
export type GuestExperience={needs:Record<GuestNeed,number>;completed:Record<GuestKind,number>;queueTicks:number;activity?:GuestActivity};
const clamp=(n:number)=>Math.max(0,Math.min(100,n));
const needOf:Record<GuestKind,GuestNeed>={show:'fun',food:'snack',rest:'break',facilities:'comfort',ride:'fun'};
const serviceTime:Record<GuestKind,number>={show:24,food:16,rest:24,facilities:12,ride:20};
const amount:Record<GuestKind,number>={show:55,food:65,rest:65,facilities:70,ride:70};
const labels:Record<GuestKind,string>={show:'Watching the show',food:'Enjoying a snack',rest:'Taking a seat',facilities:'Visiting game facilities',ride:'Enjoying the funfair scenery'};
export function initialGuest(seed:number):GuestExperience{
 const rand=(offset:number)=>30+((Math.imul(seed+offset,2654435761)>>>16)%39);
 return {needs:{snack:rand(1),break:rand(2),comfort:rand(3),fun:rand(4)},completed:{show:0,food:0,rest:0,facilities:0,ride:0},queueTicks:0};
}
export const isGuestKind=(k:string):k is GuestKind=>Object.hasOwn(needOf,k);
export function guestPriority(g:GuestExperience,kind:GuestKind){return g.needs[needOf[kind]]+(kind==='ride'?3:0);}
export function guestMood(g:GuestExperience){const variety=Object.values(g.completed).filter(n=>n>0).length;return clamp(Math.round(100-(g.needs.snack+g.needs.break+g.needs.comfort+g.needs.fun)*.20+Math.min(15,Math.max(0,variety-1)*5)-Math.min(8,g.queueTicks*.02)));}
export function advanceGuestNeeds(g:GuestExperience,tick:number){
 if(tick%16!==0)return;
 g.needs.snack=clamp(g.needs.snack+2);g.needs.break=clamp(g.needs.break+2);g.needs.comfort=clamp(g.needs.comfort+1);g.needs.fun=clamp(g.needs.fun+2);
}
export function arriveGuest(g:GuestExperience,ticks:number){
 const a=g.activity;if(!a)return;
 a.arrived=ticks;a.phase=a.kind==='show'?'service':'queue';a.remaining=serviceTime[a.kind];
}
export function serviceGuest(g:GuestExperience,others:readonly GuestExperience[],ticks:number,id:string,ids:readonly string[]){
 const a=g.activity;if(!a||a.phase==='walking')return {task:'',complete:false};
 if(a.phase==='queue'){
  // FIFO for guests actually at the destination. Visitors walk to separate
  // virtual waiting spots; this is not a real-world queue or capacity model.
  const ahead=others.some((o,i)=>o!==g&&o.activity?.destination===a.destination&&(
   o.activity.phase==='service'||o.activity.phase==='queue'&&((o.activity.arrived??ticks)<(a.arrived??ticks)||o.activity.arrived===a.arrived&&ids[i].localeCompare(id)<0)
  ));
  if(ahead){g.queueTicks++;return {task:'Waiting at game '+(a.kind==='food'?'food stand':a.kind==='rest'?'seating':a.kind==='ride'?'funfair':'facilities'),complete:false};}
  a.phase='service';
 }
 if(--a.remaining>0)return {task:labels[a.kind],complete:false};
 g.needs[needOf[a.kind]]=clamp(g.needs[needOf[a.kind]]-amount[a.kind]);g.completed[a.kind]++;g.activity=undefined;
 return {task:labels[a.kind]+' · finished',complete:true};
}
