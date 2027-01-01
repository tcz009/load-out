import type {CrewSkinId} from '../render/crew-skin';
/**
 * The end of the Festival Story: the whole crew on flight cases with a tea. Sam is pleased that nobody had an accident
 * all day, Jake knocks Terry's mug over, and Jim has the last word. Every line is one they had already recorded.
 * World metres; the camera is on +z and everybody looks that way.
 */
export const SEAT={front:.4,back:.8} as const;
/** Front of the first row of cases, the join between the rows, and the back of the second. */
export const CASES={front:.2,join:-.66,back:-1.3,left:-2.62,right:2.62} as const;
export type Sitter={who:CrewSkinId;x:number;row:'front'|'back';yaw:number;mug:number|null};
/** `mug` is its colour; Terry's is standing on the case beside Jake. */
export const SITTERS:readonly Sitter[]=[
 {who:'rosa',x:-1.85,row:'front',yaw:.16,mug:0xc8452f},{who:'maya',x:-.95,row:'front',yaw:.08,mug:0x2f6a55},{who:'sam',x:-.05,row:'front',yaw:0,mug:0xf4f2ea},{who:'jake',x:.88,row:'front',yaw:-.04,mug:0xd39a2f},{who:'terry',x:1.9,row:'front',yaw:-.16,mug:null},
 {who:'colin',x:-2.15,row:'back',yaw:.16,mug:0xf4f2ea},{who:'dj',x:-1.35,row:'back',yaw:.1,mug:0x6a4a8c},{who:'rigger',x:-.5,row:'back',yaw:.04,mug:0x345b86},{who:'medic',x:.38,row:'back',yaw:-.02,mug:0x2f6a55},{who:'sound',x:1.3,row:'back',yaw:-.08,mug:0xc8452f},{who:'lee',x:2.18,row:'back',yaw:-.16,mug:0x345b86},
];
export const JIM_AT={x:3.12,z:.3,yaw:-.28} as const;
/** Terry's mug: where it stands, where it lands, and how it gets there from the moment Jake's hand meets it. */
export const MUG={r:.041,h:.112,x:1.34,z:.1} as const;
export const HIT=.5,LAND=.36;
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const ease=(v:number)=>{const k=clamp(v);return k*k*k*(k*(6*k-15)+10);};
export const span=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
/** `t` is seconds since the knock began. The middle of the mug, how far it has tipped forward, and its roll once it is down: it goes over on to its handle, which stops it. */
export function terrysMug(t:number){
 const u=t-HIT,top=SEAT.front+MUG.h/2;if(u<=0)return {x:MUG.x,y:top,z:MUG.z,tip:0,roll:0,down:false,puddle:0};
 const fall=Math.min(u,LAND),vz=1.0,k=fall/LAND,up=(MUG.r-top+4.9*LAND*LAND)/LAND;
 let y=top+up*fall-4.9*fall*fall,z=MUG.z+vz*fall;const b=u-LAND;
 if(b>0){const B=.19;y=MUG.r+(b<B?4.9*b*(B-b):b<B*1.6?4.9*(b-B)*(B*1.6-b):0);z+=.16*(1-Math.exp(-4*b));}
 const r=Math.max(0,b),roll=1.62*(1-Math.exp(-5*r)*Math.cos(9*r));
 return {x:MUG.x-MUG.r*roll,y,z,tip:Math.PI/2*ease(k*.5+.5*k*k),roll,down:b>0,puddle:b>0?1-Math.exp(-2.2*b):0};
}
export type Look='chat'|'sam'|'mug'|'jake'|'terry'|'jim';
export type Shot='wide'|'sam'|'mug'|'jake'|'terry'|'jim'|'end';
export type Beat={id:string;shot:Shot;look:Look;/** A recording. */line?:string;by?:'jim';/** How long before the line, after it, and how long the beat is when nothing can be said. */lead:number;tail:number;alone:number};
export const BEATS:readonly Beat[]=[
 {id:'open',shot:'wide',look:'chat',lead:0,tail:0,alone:3.4},
 {id:'sam',shot:'sam',look:'sam',line:'sam-finish',lead:.35,tail:.1,alone:2},
 {id:'knock',shot:'mug',look:'mug',lead:0,tail:0,alone:2.5},
 {id:'jake',shot:'jake',look:'jake',line:'jake-careful',lead:.25,tail:.35,alone:2.2},
 {id:'terry',shot:'terry',look:'terry',line:'terry-waiting',lead:.2,tail:.35,alone:2.2},
 {id:'jim',shot:'jim',look:'jim',line:'gaffer.reaction.teabreak',by:'jim',lead:.35,tail:.5,alone:2.4},
 {id:'end',shot:'end',look:'jake',lead:0,tail:0,alone:3.8},
];
/** Who has to be there for it to make sense. */
export const NEEDED:readonly CrewSkinId[]=['sam','jake','terry'];
