import type {CrewSkinId} from '../render/crew-skin';
/**
 * The end of the Festival Story: the whole crew on flight cases with a tea. Sam is pleased that nobody had an accident
 * all day, Jake knocks Terry's mug over, and Jim has the last word. Every line is one they had already recorded, two of
 * them cut short in a silent gap. World metres; the camera is on +z and everybody looks that way.
 */
export const SEAT={front:.4,back:.8} as const;
/** Front of the first row of cases, the join between the rows, and the back of the second. */
export const CASES={front:.2,join:-.66,back:-1.3,left:-2.62,right:2.62} as const;
export type Sitter={who:CrewSkinId;x:number;row:'front'|'back';yaw:number;mug:number|null};
/** `mug` is its colour; Terry's is standing on the case beside Jake. */
export const SITTERS:readonly Sitter[]=[
 {who:'rosa',x:-1.85,row:'front',yaw:.16,mug:0xc8452f},{who:'maya',x:-.95,row:'front',yaw:.08,mug:0x2f6a55},{who:'sam',x:-.05,row:'front',yaw:0,mug:0xf4f2ea},{who:'jake',x:.88,row:'front',yaw:-.04,mug:0xd39a2f},{who:'terry',x:1.88,row:'front',yaw:-.16,mug:null},
 {who:'colin',x:-2.15,row:'back',yaw:.16,mug:0xf4f2ea},{who:'dj',x:-1.35,row:'back',yaw:.1,mug:0x6a4a8c},{who:'rigger',x:-.5,row:'back',yaw:.04,mug:0x345b86},{who:'medic',x:.38,row:'back',yaw:-.02,mug:0x2f6a55},{who:'sound',x:1.3,row:'back',yaw:-.08,mug:0xc8452f},{who:'lee',x:2.18,row:'back',yaw:-.16,mug:0x345b86},
];
/** Jim stands beside the back row. The guard dog sits in front of him, beside the cases at Lee's feet. */
export const JIM_AT={x:3.3,z:-.92,yaw:-.3} as const;
export const DOG_AT={x:2.98,z:.16,yaw:-.12} as const;
/** Who has a mouthful and when, in seconds from the start. Never more than two at once, and a mouthful takes this long. */
export const SIPS:Partial<Record<CrewSkinId,number>>={rosa:-.9,medic:.1};
export const SIP=2.9;
/** At the very end Jake gets this far into one and stays there, looking sideways. */
export const CAUGHT={from:.1,stop:1.15} as const;
/** Terry's mug: where it stands, where it lands, and how it gets there from the moment the back of Jake's hand meets it. `way` is the direction it goes over in, from straight ahead towards Terry. */
export const MUG={r:.041,h:.112,x:1.34,z:.08,way:.5} as const;
export const HIT=.5,LAND=.36;
const SPEED={x:.2,z:1},G=9.8,HANDLE={from:-.66,land:1.54,roll:1.62};
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const ease=(v:number)=>{const k=clamp(v);return k*k*k*(k*(6*k-15)+10);};
export const span=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
/** `t` is seconds since the knock began. The middle of the mug, how far it has gone over, how far round its own middle the handle is, and how wet the grass is. It comes to rest on its handle. */
export function terrysMug(t:number){
 const u=t-HIT,top=SEAT.front+MUG.h/2;if(u<=0)return {x:MUG.x,y:top,z:MUG.z,tip:0,turn:HANDLE.from,down:false,puddle:0};
 const fall=Math.min(u,LAND),k=fall/LAND,up=(MUG.r-top+G/2*LAND*LAND)/LAND,b=Math.max(0,u-LAND),B=.19;
 let y=top+up*fall-G/2*fall*fall;if(b>0)y=MUG.r+(b<B?G/2*b*(B-b):b<B*1.6?G/2*(b-B)*(B*1.6-b):0);
 const roll=HANDLE.roll*(1-Math.exp(-5*b)*Math.cos(9*b)),slide=.07*(1-Math.exp(-4*b));
 return {x:MUG.x+SPEED.x*fall+slide*Math.sin(MUG.way)-MUG.r*roll*Math.cos(MUG.way),y,z:MUG.z+SPEED.z*fall+slide*Math.cos(MUG.way)+MUG.r*roll*Math.sin(MUG.way),
  // Over at once: most of the turn is in the first moments.
  tip:Math.PI/2*(1-(1-k)**1.8),turn:HANDLE.from+(HANDLE.land-HANDLE.from)*ease(k)+roll,down:b>0,puddle:b>0?1-Math.exp(-3.4*b):0};
}
/** The middle of its mouth. */
export function mouthOf(m:{x:number;y:number;z:number;tip:number}){const s=Math.sin(m.tip)*MUG.h/2;return {x:m.x+s*Math.sin(MUG.way),y:m.y+Math.cos(m.tip)*MUG.h/2,z:m.z+s*Math.cos(MUG.way)};}
/** Where the tea soaks in from, and when there is none left in the mug. */
export const SPILL=mouthOf(terrysMug(HIT+LAND)),POURED=HIT+.19;
/** The tea on its way: a stream out of the mouth, then the drops thrown clear of it. `r` is nought when one is not there. */
export const STREAM=24,DROPS=10;
export function teaInTheAir(t:number,out:{x:number;y:number;z:number;r:number}[]=[]){
 for(let i=0;i<STREAM+DROPS;i++){
  const drop=i-STREAM,left=HIT+(drop<0?.03+i*.0068:.045+(drop%5)*.02),age=t-left,o=out[i]??={x:0,y:0,z:0,r:0};o.r=0;if(age<0||age>.36)continue;
  const m=terrysMug(left),from=mouthOf(m),s=Math.sin(m.tip),j=drop<0?0:((drop*7)%10)/10,out_=drop<0?.6+.75*(1-i/STREAM):.5+1.1*j,side=drop<0?0:(((drop*3)%10)/10-.45)*1.5,up=drop<0?.35:.5+1.1*((drop*3)%7)/7;
  const a=Math.sin(MUG.way),c=Math.cos(MUG.way);o.x=from.x+(SPEED.x+a*out_*s+c*side)*age;o.z=from.z+(SPEED.z+c*out_*s-a*side)*age;o.y=from.y+up*age-G/2*age*age;
  if(o.y>.006)o.r=drop<0?.0135*(1-.45*age/.36)*(.8+.35*Math.sin(i*.9)**2):.007+.006*((drop*9)%10)/10;
 }
 return out;
}
export type Look='chat'|'sam'|'mug'|'jake'|'terry'|'jim';
export type Shot='wide'|'sam'|'mug'|'jake'|'terry'|'jim'|'end';
export type Beat={id:string;shot:Shot;look:Look;/** A recording. */line?:string;by?:'jim';/** How long before the line, after it, and how long the beat is when nothing can be said. */lead:number;tail:number;alone:number};
export const BEATS:readonly Beat[]=[
 {id:'open',shot:'wide',look:'chat',lead:0,tail:0,alone:2.5},
 {id:'sam',shot:'sam',look:'sam',line:'sam-safe',lead:.25,tail:.3,alone:2},
 {id:'knock',shot:'mug',look:'mug',lead:0,tail:0,alone:2.5},
 {id:'jake',shot:'jake',look:'jake',line:'jake-careful',lead:.05,tail:0,alone:2.4},
 {id:'terry',shot:'terry',look:'terry',line:'terry-spilt',lead:.35,tail:.15,alone:2},
 {id:'jim',shot:'jim',look:'jim',line:'gaffer.reaction.teabreak',by:'jim',lead:.3,tail:.2,alone:2.6},
 {id:'end',shot:'end',look:'jake',lead:0,tail:0,alone:3.1},
];
/** Who has to be there for it to make sense. */
export const NEEDED:readonly CrewSkinId[]=['sam','jake','terry'];
/** One framing: the middle of it, which way the camera is from there, and how much across and up must fit. */
export type Framing={at:readonly[number,number,number];way:readonly[number,number,number];w:number;h:number};
const mix=(a:Framing,b:Framing,k:number):Framing=>{const l=(p:readonly[number,number,number],q:readonly[number,number,number])=>p.map((v,i)=>v+(q[i]-v)*k) as [number,number,number];return {at:l(a.at,b.at),way:l(a.way,b.way),w:a.w*(b.w/a.w)**k,h:a.h*(b.h/a.h)**k};};
/** What is in the picture, whichever way the phone is held. `t` is seconds into the shot; with less motion it cuts where it would have moved. */
export function framing(shot:Shot,aspect:number,t:number,still=false):Framing{
 const tall=aspect<.8,go=(a:number,b:number)=>still?t>(a+b)/2?1:0:span(t,a,b),d=still?0:Math.min(t,5),near=(x:number,y:number,z:number,w:number,h:number,way:readonly[number,number,number]):Framing=>({at:[x,y,z],way,w:w*(1-.012*d),h:h*(1-.012*d)});
 const all:Framing=tall?{at:[.4,2.5,-.3],way:[-.78,.1,1],w:5.1,h:2.4}:{at:[.2,1,-.2],way:[0,.1,1],w:7.3,h:2.35};
 // Low enough in the picture for the boots and the grass they stand on, and no lower.
 const low=(w:number):number=>-.26+w/aspect/2;
 switch(shot){
  case 'wide':return mix(all,tall?{at:[1.37,low(.6)+.24,.05],way:[-.05,.14,1],w:.6,h:.9}:{at:[1.36,.5,.05],way:[-.06,.2,1],w:1.6,h:.9},go(.3,2.2));
  case 'sam':return tall?near(0,.98,0,.86,.9,[.14,-.02,1]):near(-.03,1.28,0,1.9,1.06,[.03,-.12,1]);
  // Upright, from Jake's helmet to just under the boots. Sideways that would leave the mug too small to see: first the hand and the mug, then the faces.
  case 'mug':return tall?{at:[1.35,low(1.46),.05],way:[-.06,.1,1],w:1.46-.012*d,h:1.4}:mix({at:[1.4,.27,.15],way:[-.08,.22,1],w:1.6,h:.88},{at:[1.38,1.26,0],way:[-.24,-.1,1],w:1.7,h:.98},go(HIT+LAND+.35,HIT+LAND+.95));
  case 'jake':return tall?near(.98,.98,0,.86,.9,[.1,-.02,1]):near(1.24,1.28,0,1.9,.97,[-.02,-.12,1]);
  case 'terry':return tall?near(1.87,.98,0,.84,.9,[-.1,-.02,1]):near(1.96,1.28,0,1.9,.93,[-.14,-.12,1]);
  case 'jim':return tall?near(3.27,1.56,-.92,.86,.9,[-.06,-.02,1]):near(2.9,1.56,-.92,1.7,1.04,[0,-.04,1]);
  case 'end':{const k=go(1.25,2.4),f=mix(tall?{at:[2.27,1.8,-.35],way:[-.84,.06,1],w:2.5,h:1.5}:{at:[2.24,1.12,-.2],way:[-.34,.03,1],w:3.2,h:1.62},all,k);
   // A little to the right on the way back, so that the dog is never cut off.
   return tall?{...f,at:[f.at[0]+1.1*k*(1-k),f.at[1],f.at[2]]}:f;}
 }
}
