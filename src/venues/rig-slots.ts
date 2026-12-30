import {HANG,WORK} from '../hoists/truss-plan';
import {aimAt,holdAim,landing,type Aim,type FocusLamp} from '../plant/lamp-focus';
import {across,type FlownLamp,type Spot} from '../truss/flown-bar';
/** Where a bar of lights can hang on a stage, and how the hall floor stands in
 * for the stage floor. Pure arithmetic: the hall, the stage and the tests all
 * read the same numbers, so what is aimed low is what is lit from high up. */
export type RigSlot={id:'front';/** from the middle of the stage: right, and towards the crowd */x:number;z:number;/** underside of the bar */under:number;/** top of the deck people stand on */deck:number;size:16};
/** Straight below the front truss of the stage roof, so the chains have something to hang from. */
export const FRONT:RigSlot={id:'front',x:0,z:5.6,under:9,deck:2.11,size:16};
/** GUESS, for play: the hall floor is the stage made small. The same angle lands in the same place on both. */
export const scaleOf=(s:RigSlot=FRONT)=>(WORK-HANG)/(s.under-HANG-s.deck);
/** The bar's left end in the hall, so a light's place in the hall is this plus its place on the bar. */
export const HALL_LEFT=-8.5;
/** Its tape cross on the hall floor. */
export function crossOf(at:number,target:Spot,s:RigSlot=FRONT):Spot{const k=scaleOf(s);return {x:HALL_LEFT+at+(target.x-across(at)-s.x)*k,z:(target.z-s.z)*k};}
/** A light on the stage, turned as the stage was before anybody turned it round. */
export type StageLamp={x:number;y:number;z:number;/** the middle of its beam on the deck */pool:Spot;aim:Aim};
/** Where it hangs and where it lands once it is up. What was missed low is missed by more up there. */
export function stageLamp(l:Pick<FlownLamp,'at'|'target'|'hung'>,s:RigSlot=FRONT):StageLamp{
 const k=scaleOf(s),h=l.hung??{slip:0,x:0,z:0},x=s.x+across(l.at)+h.slip,y=s.under-HANG,lamp:FocusLamp={id:0,x,y,z:s.z,deck:s.deck,mark:{x:l.target.x+h.x/k,z:l.target.z+h.z/k},off:{pan:0,tilt:0},slip:0},aim=holdAim(aimAt(lamp));
 return {x,y,z:s.z,pool:landing(lamp,aim),aim};
}
/** A place on the stage, out on the site, with the stage standing where it does and turned `angle` degrees. */
export function onSite(p:Spot,stage:{x:number;z:number;angle:number}):Spot{const a=stage.angle*Math.PI/180,c=Math.cos(a),q=Math.sin(a);return {x:stage.x+p.x*c+p.z*q,z:stage.z-p.x*q+p.z*c};}
/** How far a beam is opened from a tight spot so that it takes in whoever stands in it. GUESS, for looks. */
export const OPEN=.5;
/** Where the performers stand: on the drawn pools, but never closer together than this. */
export const ELBOW=.9;
export function standing(targets:readonly Spot[]):Spot[]{
 const out=targets.map(t=>({...t}));
 for(let n=0;n<60;n++){let moved=false;for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){const a=out[i],b=out[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>=ELBOW-1e-6)continue;moved=true;const k=(ELBOW-d)/2+1e-4,ux=d>1e-3?dx/d:1,uz=d>1e-3?dz/d:0;a.x-=ux*k;a.z-=uz*k;b.x+=ux*k;b.z+=uz*k;}if(!moved)break;}
 return out;
}
