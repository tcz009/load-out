import {OUT,type MatJob} from '../src/flooring/mat-job';
import {tileSpot} from '../src/flooring/mat-plan';
/** The floor plan of everybody in Flooring Crew as they are drawn: shoulders, arms, and
 * the mat in their hands or on its way down. What one takes up, another must not. */
type P={x:number;z:number};type Shape={what:'body'|'arms'|'mat';on:P[]};
const slab=(w:P&{heading:number},what:Shape['what'],half:number,from:number,to:number):Shape=>{const s=Math.sin(w.heading),c=Math.cos(w.heading);return {what,on:([[-half,from],[half,from],[half,to],[-half,to]] as const).map(([x,z])=>({x:w.x+x*c+z*s,z:w.z-x*s+z*c}))};};
const HALF=.61;
/** Each person: me first, then the crew. Null in the cab. */
export function bodies(j:MatJob,fall=0,way=j.me.heading):(Shape[]|null)[]{
 const one=(w:P&{heading:number},how:'free'|'take'|'carry'|'lay'|'kneel',u=0)=>{const l=[slab(w,'body',.23,-.13,.13)];if(how==='take')l.push(slab(w,'arms',.34,.1,.46));if(how==='carry')l.push(slab(w,'mat',HALF,.14,.44));if(how==='lay')l.push(slab(w,'mat',HALF,.14,.44+(OUT+HALF-.44)*u));if(how==='kneel')l.push(slab(w,'arms',.28,.1,.5));return l;};
 const p=j.put,w=j.me;
 // The player's mat leaves their hands for its own place on the ground, and stays there while their feet go round it, as it is drawn.
 const drop=():Shape[]=>{const l=one(w,'lay',fall),m=l[l.length-1],t=tileSpot(p!.tile),h=Math.round(way/(Math.PI/2))*Math.PI/2+p!.yaw,to=slab({x:t.x+p!.x-Math.sin(h)*OUT,z:t.z+p!.z-Math.cos(h)*OUT,heading:h},'mat',HALF,OUT-HALF,OUT+HALF);m.on=m.on.map((a,i)=>({x:a.x+(to.on[i].x-a.x)*fall,z:a.z+(to.on[i].z-a.z)*fall}));return l;};
 return [j.s.aboard?null:p?fall<1?drop():one(w,j.mode==='join'&&!w.busy?'kneel':'free'):one(w,j.hands>=0?'carry':'free'),
  ...j.crew.map(h=>h.job==='take'?one(h.walk,'take'):h.job==='carry'||h.job==='clear'&&h.then==='carry'?one(h.walk,'carry'):h.job==='lay'?h.t<1.7*j.brisk?one(h.walk,'lay',h.t/(1.7*j.brisk)):one(h.walk,'kneel'):h.job==='join'?one(h.walk,'kneel'):one(h.walk,'free'))];
}
/** How deep two of them are in one another; 0 or less is clear. */
export function deep(a:readonly P[],b:readonly P[]){let least=9;for(const q of [a,b])for(let i=0;i<2;i++){const e={x:q[i+1].x-q[i].x,z:q[i+1].z-q[i].z},n=Math.hypot(e.x,e.z),ax={x:-e.z/n,z:e.x/n},r=[a,b].map(s=>{const v=s.map(p=>p.x*ax.x+p.z*ax.z);return [Math.min(...v),Math.max(...v)];});least=Math.min(least,Math.min(r[0][1],r[1][1])-Math.max(r[0][0],r[1][0]));}return least;}
export const NAMES=['player','Lee','Maya'] as const;
/** Watches a job: seconds anybody was inside anybody, by pair and by what met what. */
export class Clash{
 secs:Record<string,number>={};total=0;worst=0;private fall=0;private way=0;private was=-1;
 at(dt:number,j:MatJob){
  const p=j.put;if(p&&p.tile===this.was)this.fall=Math.min(1,this.fall+dt/.42);else{this.fall=0;this.way=j.me.heading;}this.was=p?.tile??-1;
  const all=bodies(j,this.fall,this.way);let any=false;
  for(let a=0;a<3;a++)for(let b=a+1;b<3;b++){const A=all[a],B=all[b];if(!A||!B)continue;const hit=new Set<string>();for(const s of A)for(const t of B){const d=deep(s.on,t.on);if(d>.005){hit.add([s.what,t.what].sort().join('+'));this.worst=Math.max(this.worst,d);}}
   if(hit.size){any=true;const k=NAMES[a]+'/'+NAMES[b];this.secs[k]=(this.secs[k]??0)+dt;for(const h of hit){const q=k+' '+h;this.secs[q]=(this.secs[q]??0)+dt;}}}
  if(any)this.total+=dt;
 }
}
