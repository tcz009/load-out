import {overlaps} from './forklift-motion';
import type {Place} from './way-finder';
import type {Rect} from './platform-lift';
/** How the crew take a machine over a marked walkway somebody keeps crossing. The people on foot go first: the
 * machine passes behind them, or before them when it is over in good time, and eases off on the way there so it
 * need not stand and wait. Whoever has not set off yet looks first, and lets a machine that is on its way get over. */
export type Walker={readonly length:number;readonly path:{from:{x:number;z:number};to:{x:number;z:number}};/** where they will be in so many seconds */at(t:number):{x:number;z:number};wait:number};
export type Going={/** seconds somebody at the end of the walkway is asked to hold on */stay:number;/** how much of its pace the machine keeps, 0 to stop */go:number};
type Step=Place&{gear:1|-1;leg:number};
type Machine={shape(p:Place,gap:number):Rect;forward:number;reverse:number;/** half the size of a person */person:number;/** it stops this many metres short */line:number};
/** room kept to them, metres from which they see it coming, and the longest it thinks of waiting, seconds */
const ROOM=.4,SEEN=15,LONG=14;
export function giveWay(p:Place,rest:readonly Step[],c:Walker,k:Machine):Going{
 const a=c.path.from,b=c.path.to,man=(o:{x:number;z:number})=>({x:o.x,z:o.z,hx:k.person,hz:k.person,yaw:0}),on=(q:Place)=>{const r=k.shape(q,.3);for(let u=0;u<=c.length;u+=.33)if(overlaps(r,man({x:a.x+(b.x-a.x)*u/c.length,z:a.z+(b.z-a.z)*u/c.length})))return true;return false;};
 // When it gets to each place: at full pace at the soonest, gently and with time to change gear at the latest.
 const over=on(p),way:{r:Rect;soon:number;late:number}[]=[];let d=0,soon=0,late=1.2,was:Place=p,leg=rest[0]?.leg,first=-1;
 for(const q of rest){const s=Math.hypot(q.x-was.x,q.z-was.z),top=q.gear>0?k.forward:k.reverse;was=q;d+=s;soon+=s/top;late+=s/(top*.62);if(q.leg!==leg){leg=q.leg;late+=2;}
  const is=on(q);if(first<0&&!over&&!is){if(d>SEEN)return {stay:0,go:1};continue;}if(first<0)first=d;way.push({r:k.shape(q,ROOM),soon,late});if(!is)break;}
 if(!way.length)return {stay:0,go:1};
 const free=(later:number)=>way.every(w=>{for(let t=w.soon;t<w.late+.3;t+=.3)if(overlaps(w.r,man(c.at(t+later))))return false;return true;});
 const stay=c.wait>0&&!way.some(w=>overlaps(w.r,man(c.at(0))))?way[way.length-1].late+.3:0;if(free(0))return {stay,go:1};
 // In their way already: the quickest help is to get out of it.
 if(over){const here=k.shape(p,.12);for(let t=0;t<3.6;t+=.4)if(overlaps(here,man(c.at(t))))return {stay,go:1};return {stay,go:0};}
 const left=first-k.line;if(left<=0)return {stay,go:0};let later=1;while(later<LONG&&!free(later))later++;const top=rest[0].gear>0?k.forward:k.reverse;return {stay,go:Math.max(.14,Math.min(1,left/(later+left/top)/top))};
}
