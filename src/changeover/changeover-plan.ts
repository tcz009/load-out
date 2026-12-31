import {at,type Solid} from '../plant/forklift-motion';
import type {Spot} from '../plant/platform-lift';
import {CONTRACTS} from '../crew-contracts/contracts';
import {riserParts,type RiserBody} from './riser-motion';
/** Band Changeover: the stage, the marks, the kit and the three shifts. Pure
 * data; the scene draws exactly what is written here. The order of work comes
 * from docs/jobs/BAND-CHANGEOVER.md. Stage level is 0, the crowd is towards +Z
 * and the wing is towards +X.
 *
 * GUESS: every size and distance here is chosen for play. */
export const STAGE={x0:-6.9,x1:6.7,z0:-5.6,z1:3.75,drop:1.5} as const;
export const WING={x0:7.1,x1:21.9,z0:-5.6,z1:3.75} as const;
/** The way through from the wing on to the stage. */
export const OPENING={z0:-5.35,z1:.9} as const;
/** The two lines of truss over the stage, and so where their towers stand. The back one is right back at the drape: any further
 * forward and its tower is in the way of the old drum riser going off. */
export const TRUSS={back:-5.22,front:3.1} as const;
const wall=(id:string,x0:number,x1:number,z0:number,z1:number):Solid=>({id,x:(x0+x1)/2,z:(z0+z1)/2,hx:(x1-x0)/2,hz:(z1-z0)/2});
/** The two uprights on the wing side. */
export const TOWERS:readonly Solid[]=[wall('tower-up',6.55,6.9,TRUSS.back-.17,TRUSS.back+.16),wall('tower-down',6.55,6.9,TRUSS.front-.17,TRUSS.front+.17)];
export const WALLS:readonly Solid[]=[
 wall('drape',STAGE.x0-1,WING.x1+1,STAGE.z0-.6,STAGE.z0),wall('edge',STAGE.x0-1,STAGE.x1,STAGE.z1,STAGE.z1+.6),wall('wall-wing',WING.x0-.4,WING.x1+1,WING.z1,WING.z1+.6),
 wall('wall-far',STAGE.x0-.6,STAGE.x0,STAGE.z0-1,STAGE.z1+1),wall('wall-back',WING.x1,WING.x1+.6,WING.z0-1,WING.z1+1),
 wall('leg-down',STAGE.x1,WING.x0,OPENING.z1,STAGE.z1+.5),wall('leg-up',STAGE.x1,WING.x0,STAGE.z0-.5,OPENING.z0),
 /* The truss towers beside the way on, as they are drawn. */
 ...TOWERS,
];
// ---- Channels -----------------------------------------------------------------
/** Mics and monitors come straight from the band changeover sheet the game already uses. */
const sheet=CONTRACTS.flatMap(c=>c.phases).find(p=>p.title==='Band changeover');
export type SocketId='M1'|'M2'|'M3'|'L1'|'L2'|'I1'|'I2'|'I3';
const named=(id:SocketId)=>(sheet?.kind==='allocate'?sheet.bins.find(b=>b.id===id)?.label:undefined)??id;
/** GUESS: pedals and keys go in on two line channels, which that sheet does not list. */
export const SOCKETS:readonly {id:SocketId;name:string}[]=[...(['M1','M2','M3'] as const).map(id=>({id,name:named(id)})),{id:'L1',name:'Line 1'},...(['I1','I2','I3'] as const).map(id=>({id,name:named(id)})),{id:'L2',name:'Line 2'}];
export const socketName=(id:SocketId)=>SOCKETS.find(s=>s.id===id)!.name;
// ---- Front line -----------------------------------------------------------------
export type ItemKind='mic'|'wedge'|'pedals'|'keys';
export const ITEM_SIZE:Record<ItemKind,{hx:number;hz:number;h:number}>={mic:{hx:.19,hz:.19,h:1.58},wedge:{hx:.28,hz:.23,h:.33},pedals:{hx:.26,hz:.17,h:.11},keys:{hx:.6,hz:.24,h:1}};
export type Item={id:string;kind:ItemKind;name:string;socket:SocketId;/** where it is played */x:number;z:number;yaw:number;/** where it waits before it is carried on */from?:{x:number;z:number}};
const item=(id:string,kind:ItemKind,name:string,socket:SocketId,x:number,z:number,from?:readonly [number,number]):Item=>({id,kind,name,socket,x,z,yaw:kind==='wedge'?Math.PI:0,...from?{from:{x:from[0],z:from[1]}}:{}});
/** Which case each kind goes home in, at the wing side and clear of the riser's way off. */
export const CASES:readonly {kind:'mic'|'pedals'|'wedge';name:string;x:number;z:number;hx:number;hz:number}[]=[{kind:'mic',name:'mic case',x:6.15,z:1.53,hx:.23,hz:.58},{kind:'pedals',name:'pedal case',x:6.15,z:2.48,hx:.23,hz:.33},{kind:'wedge',name:'wedge case',x:6.15,z:3.24,hx:.3,hz:.36}];
/** The stage box every lead comes back to. */
export const BOX={x:-4.6,z:.2,hx:.3,hz:.22} as const;
/** The MC's own microphone. It stays live all day. */
export const MC={x:3.95,z:3.05} as const;
/** An item within this of its tape counts; within `spot` it is spot on. */
export const TAPE={ring:.42,spot:.1} as const;
// ---- Risers ---------------------------------------------------------------------
export type Load='drums'|'keys'|'cart';
export type RiserPlan={id:string;load:Load;name:string;from:Spot;to:Spot;/** it only has to be left inside a painted bay */bay:boolean;/** what to add to the push heading to face the art at the crowd */turn:number;body:RiserBody;/** a clear way for "crew does it" */route:readonly Spot[];/** which side the steps go back against */steps?:'near'|'far';/** dressed with a black cloth along the crowd side once it is braked */skirt?:boolean};
const HALF=Math.PI/2;
/** One rolling deck is 2.44 by 1.22 m and .9 m high: a drum riser is two of them side by side, keys go on one. */
export const DECK={w:2.44,d:1.22,h:.9} as const;
const SQUARE={hx:DECK.w/2,hz:DECK.w/2},SINGLE={hx:DECK.d/2,hz:DECK.w/2},deck=DECK.w/2;
/** A long low truss cart with a row of big moving lights, half sizes as it is pushed. */
export const CART={hx:.42,hz:2.16} as const;
export const RISER_TOP:Record<Load,number>={drums:2.5,keys:2.1,cart:2.2};
/** Steps with a handrail. `out` is how far they stand out from the riser. */
export const STEPS={w:.55,out:.49,h:1.86} as const;
const on=(id:string,load:Load,name:string,x:number,z:number,queue:number,steps:'near'|'far'|undefined,route:readonly (readonly [number,number])[],size:{hx:number;hz:number}=load==='keys'?SINGLE:SQUARE):RiserPlan=>({id,load,name,from:{x:queue,z:2.3,heading:-HALF},to:{x,z,heading:-HALF},bay:false,turn:HALF,body:{...size,top:RISER_TOP[load]},route:[...route.map(([a,b])=>({x:a,z:b,heading:-HALF})),{x,z,heading:-HALF}],...steps?{steps}:{},...load==='cart'?{}:{skirt:true}});
/** Side of stage, clear of the way on. The owner's rule: parked here, stripped once the next act has started. */
export const BAY:Spot={x:13,z:-2.75,heading:HALF};
/** The old riser rolls with its own steps still on its upstage side. */
const off=(route:readonly (readonly [number,number])[]):RiserPlan=>({id:'old',load:'drums',name:'old drum riser',from:{x:0,z:-2.7,heading:HALF},to:BAY,bay:true,turn:-HALF,body:{hx:deck,hz:deck,top:RISER_TOP.drums,extras:[{x:deck+STEPS.out,z:0,hx:STEPS.out,hz:STEPS.w,top:STEPS.h}]},route:[...route.map(([a,b])=>({x:a,z:b,heading:HALF})),BAY]});
/** Where the next act's steps wait, and where the old ones end up. */
export const STEPS_WAIT:Spot={x:-5.8,z:-4.7,heading:0};
export const STEPS_AWAY:Spot={x:10.4,z:-3.6,heading:0};
/** The two ends of a riser's crowd side, where the skirt is fixed: 0 is stage left's end. */
export function skirtEnd(p:{x:number;z:number;heading:number},r:RiserPlan,end:number){return at({x:p.x,z:p.z,heading:p.heading+r.turn},(end?-1:1)*(r.body.hz-.12),r.body.hx);}
/** Where the steps belong against a riser, wherever it really stopped. */
export function stepsSpot(p:{x:number;z:number;heading:number},r:RiserPlan):Spot{const yaw=p.heading+r.turn,s=r.steps==='far'?-1:1,q=at({x:p.x,z:p.z,heading:yaw},s*(r.body.hz+STEPS.out),0);return {...q,heading:yaw+s*HALF};}
// ---- Closing: strip the old riser ---------------------------------------------------
export type PieceKind='kick'|'floor-tom'|'rack-tom'|'snare'|'hi-hat'|'crash';
export type KitCase='drum'|'tom'|'cymbal'|'hardware';
/** Local places on the riser, facing the crowd. GUESS: which piece travels in which case. */
export const PIECES:readonly {id:PieceKind;name:string;home:KitCase;x:number;y:number;z:number}[]=[
 {id:'rack-tom',name:'rack tom',home:'tom',x:-.16,y:.6,z:.22},{id:'crash',name:'crash',home:'cymbal',x:-.62,y:0,z:.5},{id:'hi-hat',name:'hi-hat',home:'cymbal',x:.68,y:0,z:-.12},
 {id:'snare',name:'snare',home:'tom',x:.32,y:0,z:-.28},{id:'floor-tom',name:'floor tom',home:'tom',x:-.6,y:0,z:-.2},{id:'kick',name:'kick drum',home:'drum',x:0,y:0,z:.32},
];
export const KIT_CASES:readonly {id:KitCase;name:string;x:number;z:number;hx:number;hz:number}[]=[{id:'drum',name:'drum case',x:16.3,z:-4.3,hx:.4,hz:.35},{id:'tom',name:'tom case',x:16.3,z:-3.2,hx:.42,hz:.31},{id:'cymbal',name:'cymbal case',x:16.3,z:-2.1,hx:.33,hz:.33}];
// ---- Shifts ---------------------------------------------------------------------
export type Block={kind:'case'|'tall'|'low';x:number;z:number;yaw?:number};
export const BLOCK_SIZE:Record<Block['kind'],{hx:number;hz:number;h:number}>={case:{hx:.765,hz:.47,h:.945},tall:{hx:.415,hz:.277,h:1.02},low:{hx:.765,hz:.47,h:.475}};
export type ActId='act1'|'act2'|'act3'|'headliner';
export type ShiftPlan={id:1|2|3;name:string;brief:string;off:ActId;on:ActId;/** as written on the running order */board:{start:string;end:string;minutes:number;riser:string};/** seconds of play those board minutes last */seconds:number;clear:readonly Item[];set:readonly Item[];risersOff:readonly RiserPlan[];risersOn:readonly RiserPlan[];prop:RiserPlan|null;mc:boolean;blocks:readonly Block[]};
const wait=(i:number):readonly [number,number]=>[i%2?-5.15:-6,1.15+(i>>1)*.85];
const BAND_OFF=[item('vox','mic','singer mic','M2',-.9,2),item('bv','mic','backing mic','M3',1.5,1.9),item('pedals','pedals','guitar pedals','L1',1.5,2.6),item('wedge','wedge','singer wedge','I1',-.9,2.95)] as const;
export const SHIFTS:readonly ShiftPlan[]=[
 {id:1,name:'Quick turn',brief:'Five minutes and no riser. Clear one front line, set the next.',off:'act1',on:'act2',board:{start:'12:40',end:'12:45',minutes:5,riser:'N/A'},seconds:195,mc:false,prop:null,risersOff:[],risersOn:[],
  clear:[item('vox','mic','singer mic','M2',-.45,2),item('gtr','mic','guitar mic','M3',.55,1.9),item('pedals','pedals','guitar pedals','L1',.6,2.65),item('wedge','wedge','singer wedge','I1',-.45,2.95)],
  set:[item('keys','keys','keyboard','L1',-1.6,1.45,[-5.6,-1.9]),item('mic-a','mic','left mic','M2',-1.6,2.3,wait(0)),item('mic-b','mic','right mic','M3',1.5,2.1,wait(1)),item('wedge-a','wedge','left wedge','I1',-1.6,3.05,wait(2)),item('wedge-b','wedge','right wedge','I2',1.5,2.95,wait(3))],
  blocks:[{kind:'case',x:8.3,z:3},{kind:'case',x:9.9,z:3},{kind:'tall',x:12,z:-5.1},{kind:'tall',x:12.9,z:-5.1},{kind:'low',x:15,z:-4.5}]},
 {id:2,name:'The usual',brief:'Fifteen minutes. One riser off into the wing, one riser on to the green marks.',off:'act3',on:'act2',board:{start:'15:10',end:'15:25',minutes:15,riser:'14:50'},seconds:375,mc:true,prop:null,
  risersOff:[off([[9.4,-2.7]])],risersOn:[on('keys','keys','keyboard riser',0,-2.7,11.6,'near',[[11.5,2.1],[8.9,-.85],[5.6,-2.15],[2.2,-2.65]])],clear:BAND_OFF,
  set:[item('mic-a','mic','left mic','M2',-1.5,2.05,wait(0)),item('mic-b','mic','right mic','M3',1.5,2.05,wait(1)),item('wedge-a','wedge','left wedge','I1',-1.5,2.9,wait(2)),item('wedge-b','wedge','right wedge','I2',1.5,2.9,wait(3))],
  blocks:[{kind:'case',x:8.02,z:3.14},{kind:'tall',x:17.7,z:3.2},{kind:'tall',x:18.6,z:3.2},{kind:'low',x:18.4,z:-4.5}]},
 {id:3,name:'Headliner',brief:'Thirty minutes, a crowded wing, two risers to bring on and the lighting cart last of all.',off:'act3',on:'headliner',board:{start:'20:10',end:'20:40',minutes:30,riser:'19:20'},seconds:585,mc:true,
  // GUESS: the outgoing act has one riser and the headliner brings two.
  risersOff:[off([[4.2,-2.4],[9.2,-1.75],[11,-2.4]])],
  risersOn:[on('drums','drums','drum riser',-1.2,-2.7,11.4,'far',[[11.2,2.1],[8.9,-.7],[5.6,-1.9],[2.2,-2.6]]),on('keys','keys','keyboard riser',2.6,-2.7,14.6,undefined,[[11.5,2.1],[8.9,-.7],[5.9,-2.1]])],
  // GUESS: the long lighting cart is the last thing on, pushed lengthways and left across the stage.
  prop:on('cart','cart','lighting cart',.4,-.55,18.7,undefined,[[12.6,2],[9.9,-.6],[6,-.55]],CART),clear:BAND_OFF,
  set:[item('vox','mic','singer mic','M2',0,2.1,wait(0)),item('bv','mic','backing mic','M3',2.5,1.95,wait(1)),item('gtr','pedals','guitar pedals','L1',-2.5,2.3,wait(2)),item('bass','pedals','bass pedals','L2',2.5,2.65,wait(3)),item('wedge-a','wedge','singer wedge','I1',0,3,wait(4)),item('wedge-b','wedge','guitar wedge','I2',-2.5,3,wait(5))],
  blocks:[{kind:'case',x:8.02,z:3.14},{kind:'case',x:8.6,z:-4.95},{kind:'tall',x:9.9,z:-5.2},{kind:'low',x:19.4,z:-4.5},{kind:'case',x:19.4,z:-3.2},{kind:'tall',x:19.7,z:-1.6}]},
];
export const allRisers=(s:ShiftPlan):RiserPlan[]=>[...s.risersOff,...s.risersOn,...s.prop?[s.prop]:[]];
const solid=(id:string,o:{x:number;z:number;hx:number;hz:number;yaw?:number},h:number):Solid=>({id,x:o.x,z:o.z,hx:o.hx,hz:o.hz,yaw:o.yaw??0,y1:h});
/** GUESS: a blower either side, turned in on the act. Drawn and solid from the same list. */
export const FANS:readonly {x:number;z:number;yaw:number}[]=[{x:-3.95,z:-4.7,yaw:.5},{x:5.12,z:3.4,yaw:-2.5}];
/** GUESS: the power distro stands upstage in the wing, out of the way of the risers. */
export const DISTRO={x:7.42,z:-5.3,yaw:0} as const;
/** Everything that never moves during a shift. */
export function fixedSolids(s:ShiftPlan):Solid[]{
 return [...WALLS,...FANS.map((f,i)=>solid('fan-'+i,{...f,hx:.35,hz:.26},1.13)),solid('distro',{...DISTRO,hx:.29,hz:.26},.56),solid('box',BOX,.5),...CASES.map(c=>solid('case-'+c.kind,c,.7)),...s.risersOff.length?KIT_CASES.map(c=>solid('case-'+c.id,c,.8)):[],...s.blocks.map((b,i)=>solid('case-'+i,{x:b.x,z:b.z,...BLOCK_SIZE[b.kind],yaw:b.yaw},BLOCK_SIZE[b.kind].h)),...s.mc?[solid('mc',{...MC,hx:.18,hz:.18},1.6)]:[]];
}
/** A riser standing still, with whatever is fixed to it. */
export const riserSolids=(r:RiserPlan,p:{x:number;z:number;heading:number},extras=true):Solid[]=>riserParts(p,extras?r.body:{...r.body,extras:[]},false).map((q,i)=>({id:'riser-'+r.id+(i?'-steps':''),...q.rect,y1:q.top}));
/** How far a mic boom reaches out in front of its stand, at face height. */
export const BOOM={from:.2,to:.48,half:.03} as const;
/** Where everything that can be moved by hand stands right now. */
export const itemSolid=(k:string,i:Item,at:{x:number;z:number}):Solid=>({id:'item-'+k,x:at.x,z:at.z,hx:ITEM_SIZE[i.kind].hx,hz:ITEM_SIZE[i.kind].hz,yaw:0,y1:ITEM_SIZE[i.kind].h});
export const stepsSolid=(id:string,p:Spot):Solid=>({id,x:p.x,z:p.z,hx:STEPS.w,hz:STEPS.out,yaw:p.heading,y1:STEPS.h});
type Flat={x:number;z:number};
/** From here to there passes through this upright, or within `room` of it. */
export function crosses(s:Solid,a:Flat,b:Flat,room=0):boolean{
 let t0=0,t1=1;for(const [c,h,p,q] of [[s.x,s.hx+room,a.x,b.x],[s.z,s.hz+room,a.z,b.z]]){const d=q-p;if(Math.abs(d)<1e-6){if(Math.abs(p-c)>h)return false;continue;}const u=(c-h-p)/d,v=(c+h-p)/d;t0=Math.max(t0,Math.min(u,v));t1=Math.min(t1,Math.max(u,v));}return t0<=t1;
}
/** A truss tower never stands between the camera and the player, or round the camera: it slides aside, the shortest way that clears
 * it, and goes up for the room it lost. With the player right up against the tower it swings round them instead. */
export function besideTower(eye:Flat,who:Flat):Flat&{up:number}{
 const clear=(p:Flat)=>p.z>=STAGE.z0+.35&&TOWERS.every(t=>!crosses(t,who,p,.12)),far=(p:Flat)=>Math.hypot(p.x-who.x,p.z-who.z);if(TOWERS.every(t=>!crosses(t,who,eye,.12)))return {x:eye.x,z:eye.z,up:0};
 for(let d=.05;d<=2.4;d+=.05)for(const [x,z] of [[0,1],[-1,0],[1,0],[0,-1]]){const at={x:eye.x+x*d,z:eye.z+z*d};if(clear(at))return {...at,up:Math.max(0,far(eye)-far(at))*.7};}
 const l=far(eye),a=Math.atan2(eye.x-who.x,eye.z-who.z);for(let k=1;k<=60;k++)for(const s of [1,-1]){const h=a+s*k*Math.PI/60,at={x:who.x+Math.sin(h)*l,z:who.z+Math.cos(h)*l};if(clear(at))return {...at,up:0};}
 return {x:eye.x,z:eye.z,up:0};
}
/** The black drape beside the way on hangs across the picture when the player works close to it: the camera comes round to their side of it, and
 * goes up for the room it lost. */
export function besideDrape(eye:{x:number;z:number},who:{x:number;z:number}){
 const x=(STAGE.x1+WING.x0)/2,side=who.x<x?-1:1;if((eye.x-x)*side>.4)return {x:eye.x,up:0};
 const u=(x-who.x)/(eye.x-who.x||1e-6),z=who.z+(eye.z-who.z)*Math.min(1,Math.max(0,u));if(z<OPENING.z1-.3)return {x:eye.x,up:0};
 const at=x+side*.4;return {x:at,up:Math.min(2.2,Math.abs(eye.x-at)*.7)};
}
