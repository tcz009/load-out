import {normalizedPieces,validateStructure} from './placement';
import type {DesignDef} from './studio';
import type {GridSize,Issue,PlacedPiece} from './types';
/** A bar of lights that hangs from chains instead of standing on a base: its
 * parts, what may be drawn on it, and what the hands did when it was hung. Pure
 * data, no drawing. It says nothing about loads and is not a way to hang anything. */
export type Colour=0|1|2|3;
export type Spot={x:number;z:number};
/** What came of hanging one light by hand. `slip`: how far along the bar from its spot. `x`, `z`: how far its beam landed from its cross on the hall floor. All in metres. */
export type Hung={slip:number;x:number;z:number};
export type FlownLamp={/** metres from the left end */at:number;colour:Colour;/** where its pool was drawn, on the stage: x right from the middle, z towards the crowd */target:Spot;hung?:Hung};
export type Built={stars:1|2|3;/** every light aimed and the bar flown by the player */mine:boolean;print:string;at:number};
export type Flown={v:1;size:16;/** metres from the left end */hoists:number[];lamps:FlownLamp[];built?:Built};
/** Play choices: 16 m first, three lights, these lengths. GUESS: lights keep about a metre from a motor, which leaves these spots. */
export const BAR={size:16,lengths:[3,3,3,3,3,1],hoists:[1.5,8.5,15.5],spots:[4,5,7,10,11,13,14],lamps:3} as const;
/** Four that differ in brightness as well as in colour, for a player who cannot tell some colours apart. */
export const COLOURS:readonly {name:string;hex:number}[]=[{name:'White',hex:0xfff0d8},{name:'Amber',hex:0xff9a1c},{name:'Pink',hex:0xff4fa8},{name:'Blue',hex:0x2f6dff}];
/** Where a pool may be put: near and far on the stage, how far to the side of its light, and clear of the towers. */
export const POOL={near:2.4,far:-2.6,side:5,wing:8.5} as const;
/** A light's place across the stage. */
export const across=(at:number)=>at-BAR.size/2;
/** The most a light can be off and still be clamped: along the bar, and at its cross. */
const SLIP=.15,MISS=.3;
/** Cells of the drawing's own half-metre grid. */
const LEFT=2,UP=10,DEEP=10,LAMP='light-profile-static',JOINT='box-coupler';
export const BAR_GRID:GridSize={width:36,depth:20,height:14};
/** The kit for this bar: lengths, a joint between each two, and the lights. */
export function barPieces(lamps:readonly Pick<FlownLamp,'at'>[]):PlacedPiece[]{
 const out:PlacedPiece[]=[];let x=0;
 BAR.lengths.forEach((l,i)=>{out.push({componentId:'box-'+l,anchor:[LEFT+x*2,UP,DEEP],orientation:0});x+=l;if(i<BAR.lengths.length-1)out.push({componentId:JOINT,anchor:[LEFT+x*2,UP,DEEP],orientation:0});});
 for(const l of lamps)out.push({componentId:LAMP,anchor:[LEFT+l.at*2,UP,DEEP],orientation:0});return out;
}
const inOrder=(lamps:readonly FlownLamp[]):FlownLamp[]=>lamps.map(copyLamp).sort((a,b)=>a.at-b.at);
/** Everything a new hanging design needs, for `createDesign`. */
export function barInit(name:string,lamps:readonly FlownLamp[]):Pick<DesignDef,'name'|'theme'|'grid'|'pieces'|'flown'>{
 return {name,theme:'festival',grid:{...BAR_GRID},pieces:barPieces(lamps),flown:{v:1,size:16,hoists:[...BAR.hoists],lamps:inOrder(lamps)}};
}
const copyLamp=(l:FlownLamp):FlownLamp=>({at:l.at,colour:l.colour,target:{x:l.target.x,z:l.target.z},...(l.hung?{hung:{slip:l.hung.slip,x:l.hung.x,z:l.hung.z}}:{})});
export const copyFlown=(f:Flown,/** a copy or a file from somebody else never brings a stamp with it */stamp=true):Flown=>({v:1,size:16,hoists:[...f.hoists],lamps:f.lamps.map(copyLamp),...(stamp&&f.built?{built:{...f.built}}:{})});
/** A short name for a text, always the same for the same text. */
export function fingerprint(text:string):string{
 let a=0x811c9dc5,b=0x9e3779b9;for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=Math.imul(b^c,0x85ebca6b);}
 return (a>>>0).toString(36)+(b>>>0).toString(36);
}
/** Everything that decides how the job goes in the hall. Not the name and not the colours: those can change afterwards. */
export function printOf(d:Pick<DesignDef,'pieces'|'flown'>):string{
 const f=d.flown;if(!f)return '';const parts=normalizedPieces(d.pieces).map(p=>p.componentId+'@'+p.anchor.join()+'#'+p.orientation).sort();
 return fingerprint(JSON.stringify([f.size,f.hoists,inOrder(f.lamps).map(l=>[l.at,l.target.x,l.target.z]),parts]));
}
/** Draw it again with these lights. What the hands did stays only while it is still true. */
export function redraw(d:DesignDef,lamps:readonly Omit<FlownLamp,'hung'>[],now=Date.now()):DesignDef{
 const old=d.flown;if(!old)return d;const was=inOrder(old.lamps),next=inOrder(lamps.map(({at,colour,target})=>({at,colour,target}))),same=was.length===next.length&&was.every((l,i)=>l.at===next[i].at);
 if(same)next.forEach((l,i)=>{const w=was[i];if(w.hung&&w.target.x===l.target.x&&w.target.z===l.target.z)l.hung={...w.hung};});
 const out:DesignDef={...d,pieces:barPieces(next),updatedAt:now,flown:{v:1,size:16,hoists:[...old.hoists],lamps:next}};
 if(old.built&&old.built.print===printOf(out))out.flown!.built={...old.built};return out;
}
const num=(n:unknown,a:number,b:number):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=a&&n<=b;
const thing=(o:unknown):o is Record<string,unknown>=>typeof o==='object'&&o!==null&&!Array.isArray(o);
/** Reads a saved or imported block. Null: it is not one. A stamp that does not belong to this drawing is left behind. */
export function parseFlown(raw:unknown,pieces:PlacedPiece[],stamp=true):Flown|null{
 if(!thing(raw)||raw.v!==1||raw.size!==16||!Array.isArray(raw.hoists)||raw.hoists.length>8||!raw.hoists.every(n=>num(n,0,16))||!Array.isArray(raw.lamps)||raw.lamps.length>12)return null;
 const lamps:FlownLamp[]=[];for(const l of raw.lamps as unknown[]){
  if(!thing(l)||!num(l.at,0,16)||!num(l.colour,0,3)||!Number.isInteger(l.colour)||!thing(l.target)||!num(l.target.x,-20,20)||!num(l.target.z,-20,20))return null;const lamp:FlownLamp={at:l.at,colour:l.colour as Colour,target:{x:l.target.x,z:l.target.z}};
  if(l.hung!==undefined){const h=l.hung;if(!thing(h)||!num(h.slip,-SLIP,SLIP)||!num(h.x,-MISS,MISS)||!num(h.z,-MISS,MISS))return null;lamp.hung={slip:h.slip,x:h.x,z:h.z};}lamps.push(lamp);
 }
 const out:Flown={v:1,size:16,hoists:[...raw.hoists as number[]],lamps:lamps.sort((a,b)=>a.at-b.at)};
 if(raw.built!==undefined){const b=raw.built;if(!thing(b)||!num(b.stars,1,3)||!Number.isInteger(b.stars)||typeof b.mine!=='boolean'||typeof b.print!=='string'||!num(b.at,0,1e15))return null;
  if(stamp&&lamps.every(l=>l.hung)&&b.print===printOf({pieces,flown:out}))out.built={stars:b.stars as 1|2|3,mine:b.mine,print:b.print,at:b.at};}
 return out;
}
/** What only a rig that stands on the floor has to have. */
const STANDING:readonly Issue['code'][]=['unsupported','no-support','needs-support','needs-stabiliser'];
/** What is wrong with a hanging design, in plain words. It replaces the checks for a rig that stands on a base. */
export function checkHanging(d:Pick<DesignDef,'pieces'|'grid'|'flown'>):string[]{
 const f=d.flown!,out:string[]=[],say=(t:string)=>{if(!out.includes(t))out.push(t);},pieces=normalizedPieces(d.pieces);
 for(const i of validateStructure(pieces,d.grid).issues)if(i.severity==='error'&&!STANDING.includes(i.code))say(i.message);
 const lights=pieces.filter(p=>p.componentId===LAMP),steel=pieces.filter(p=>p.componentId.startsWith('box-')),first=steel.reduce<PlacedPiece|null>((a,p)=>!a||p.anchor[0]<a.anchor[0]?p:a,null);
 if(lights.length+steel.length!==pieces.length)say('Only box truss, its joints and static profile lights go on this bar.');
 // The same parts, wherever on the paper it was drawn.
 const [x,y,z]=first?.anchor??[LEFT,UP,DEEP],key=(p:PlacedPiece)=>p.componentId+'@'+p.anchor.join()+'#'+p.orientation,move=(p:PlacedPiece)=>({...p,anchor:[p.anchor[0]-LEFT+x,p.anchor[1]-UP+y,p.anchor[2]-DEEP+z] as PlacedPiece['anchor']}),match=(a:PlacedPiece[],b:PlacedPiece[])=>a.map(key).sort().join('|')===b.map(key).sort().join('|');
 const want=barPieces(f.lamps).map(move);
 if(!match(steel,want.filter(p=>p.componentId!==LAMP)))say('Keep it one straight 16 m bar, with a joint between every two lengths.');
 if(f.hoists.length!==BAR.hoists.length||f.hoists.some((h,i)=>h!==BAR.hoists[i]))say('Leave the three motors where they are.');
 if(f.lamps.length!==BAR.lamps)say('Hang exactly three lights.');
 if(new Set(f.lamps.map(l=>l.at)).size!==f.lamps.length)say('Give every light a spot of its own.');
 if(f.lamps.some(l=>!(BAR.spots as readonly number[]).includes(l.at)))say('Put each light on one of the marked spots.');
 if(!match(lights,want.filter(p=>p.componentId===LAMP)))say('The lights on the bar do not match the drawing.');
 if(f.lamps.some(l=>l.target.z>POOL.near||l.target.z<POOL.far||Math.abs(l.target.x-across(l.at))>POOL.side||Math.abs(l.target.x)>POOL.wing))say('Keep every pool on the stage, within reach of its light.');
 return out;
}
