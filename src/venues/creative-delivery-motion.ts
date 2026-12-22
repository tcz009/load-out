import * as T from 'three';
import {itemFootprint,type CreativeItem} from './creative-plan';
const clamp=(p:number)=>Math.max(0,Math.min(1,p));
const smooth=(p:number)=>{p=clamp(p);return p*p*(3-2*p);};
const up=new T.Vector3(0,1,0);
/** Scripted visual lift only: ledger remains the authority for all quantities. */
export function createDeliveryMotion(cargoStart:T.Vector3,stock:T.Vector3,loadingSide:T.Vector3,reach:number,forkBase:number,travel:number){
 const side=loadingSide.clone().setY(0).normalize(),face=side.clone().negate(),yaw=Math.atan2(face.x,face.z);
 const pick=cargoStart.clone().setY(0).addScaledVector(side,reach);
 const start=pick.clone().addScaledVector(side,1.15);
 const drop=stock.clone().setY(0).addScaledVector(side,reach);
 const approach=drop.clone().addScaledVector(side,.75);
 const clear=pick.clone().addScaledVector(side,2.8);
 const route=new T.CubicBezierCurve3(clear,clear.clone().addScaledVector(side,.9),approach.clone().addScaledVector(side,-1.0),approach);
 const len=route.getLength(),deck=cargoStart.y;
 return (p:number)=>{
 let position=pick.clone(),heading=yaw,roll=0,height=deck,carrying=false,steer=0;
 if(p<.17){const t=smooth(p/.17);position=start.clone().lerp(pick,t);roll=1.15*t;}
 else if(p<.27){carrying=true;roll=1.15;height=deck+.15*smooth((p-.17)/.10);}
 else if(p<.42){
  const t=smooth((p-.27)/.15);position=pick.clone().lerp(clear,t);roll=1.15-2.8*t;carrying=true;height=deck+.15;
 }else if(p<.68){
  const t=smooth((p-.42)/.26),velocity=route.getTangentAt(t);
  position=route.getPointAt(t);heading=Math.atan2(-velocity.x,-velocity.z);
  // During reverse travel the rear steering axle follows the curve, rather than sliding sideways.
  const before=route.getTangentAt(Math.max(0,t-.015)),after=route.getTangentAt(Math.min(1,t+.015));
  steer=Math.max(-1,Math.min(1,Math.atan2(up.dot(before.clone().cross(after)),before.dot(after))*5));
  roll=1.15-2.8-len*t;carrying=true;height=T.MathUtils.lerp(deck+.15,Math.max(forkBase,.52),smooth((t-.32)/.48));
 }else if(p<.79){
  const t=smooth((p-.68)/.11);position=approach.clone().lerp(drop,t);roll=1.15-2.8-len+.75*t;carrying=true;height=Math.max(forkBase,.52);
 }else if(p<.89){
  position=drop.clone();roll=1.15-2.8-len+.75;carrying=true;height=T.MathUtils.lerp(Math.max(forkBase,.52),forkBase,smooth((p-.79)/.10));
 }else{
  const t=smooth((p-.89)/.11);position=drop.clone().addScaledVector(side,.85*t);roll=1.15-2.8-len+.75-.85*t;height=forkBase;
 }
 return {position,heading,steer,roll,carrying,initialYaw:yaw,lift:clamp((height-forkBase)/travel),height,release:p>=.89?stock.clone().add(new T.Vector3(0,forkBase*(1-smooth((p-.89)/.11)),0)):null};
 };
}
/** Ground crew approach the perimeter of a large structure, never walk through its deck or walls. */
export function crewWorkingPoint(item:CreativeItem,from:T.Vector3,index:number){
 const footprint=itemFootprint(item)??[1,1],angle=item.angle*Math.PI/180;
 const origin=new T.Vector3(item.x,0,item.z),local=from.clone().sub(origin).applyAxisAngle(up,-angle).setY(0);
 if(local.lengthSq()<.01)local.set(0,0,1);
 const pad=1.0+Math.floor(index/4)*.72;
 const hx=footprint[0]/2+pad,hz=footprint[1]/2+pad;
 const scale=1/Math.max(Math.abs(local.x)/hx,Math.abs(local.z)/hz);
 local.multiplyScalar(scale);
 // Keep colleagues spaced along the edge rather than stacked in one spot.
 const spacing=(index%4-1.5)*.63;
 if(Math.abs(local.x)/hx>Math.abs(local.z)/hz-.001)local.z=T.MathUtils.clamp(local.z+spacing,-hz,hz);
 else local.x=T.MathUtils.clamp(local.x+spacing,-hx,hx);
 return local.applyAxisAngle(up,angle).add(origin);
}
/** Keep automatic transport camera on the venue side, above trees and hall partitions. */
export function transportCameraOffset(target:T.Vector3,indoor:boolean,install:boolean){
 const inward=new T.Vector3(-target.x,0,-target.z);if(inward.lengthSq()<.01)inward.set(0,0,1);inward.normalize();
 const distance=install?7.5:10.5;
 return inward.multiplyScalar(distance).setY(indoor?8.2:install?7.5:10.4);
}
