import {describe,expect,it} from 'vitest';
import * as T from 'three';
import {PERSON,boxOf,boxOver,placeLabel,type Box} from '../src/render/way-label';
/* The label's box against the player's and the goal's, both ways up, with the
 * camera behind the player as every job on foot has it. */
const HY=14,THING={half:.6,top:1};
function scene(w:number,h:number,away:number,round:number,hx:number){
 const c=new T.PerspectiveCamera(w<h?62:52,w/h,.1,100),d=w<h?4.9:4.3;c.position.set(.35,2.7,-d);c.lookAt(.35,.75,1.3);c.updateMatrixWorld();c.updateProjectionMatrix();
 const goal={x:Math.sin(round)*away,z:Math.cos(round)*away,...THING},me=boxOf({x:0,z:0,...PERSON},c,w,h)!,thing=boxOf(goal,c,w,h),tall=w<h,area={x0:hx+6,x1:w-hx-6,y0:tall?h*.17:h*.25,y1:tall?h*.62:h*.56};
 const cx=thing?(thing.x0+thing.x1)/2:0,cy=thing?(thing.y0+thing.y1)/2:0,seen=!!thing&&cx>area.x0&&cx<area.x1&&cy>area.y0&&cy<area.y1,mx=(area.x0+area.x1)/2,my=(area.y0+area.y1)/2,right=Math.sin(round)<0;
 /* Out of the picture: anywhere along the edge, the bottom one behind the player included. */const edge=seen?null:{x:Math.abs(round)>2.8?mx:right?area.x1:area.x0,y:Math.abs(round)>2.8?area.y1:my,turn:90};
 return {me,thing,area,edge,at:thing??{x0:0,x1:0,y0:0,y1:0}};
}
const box=(p:{x:number;y:number},hx:number):Box=>({x0:p.x-hx,x1:p.x+hx,y0:p.y-HY,y1:p.y+HY});
const AWAY=[1.8,2.5,4,6,9,15,25],ROUND=Array.from({length:32},(_,i)=>-Math.PI+i*Math.PI/16);
describe('the pointer\'s label',()=>{
 for(const [name,w,h] of [['upright',390,844],['sideways',844,390]] as const){
  it('lies over neither the player nor the thing, '+name,()=>{let n=0;for(const away of AWAY)for(const round of ROUND){const hx=55,s=scene(w,h,away,round,hx),clear=[s.me,...(s.thing?[s.thing]:[])],p=placeLabel({...s,hx,hy:HY,clear}),b=box(p,hx);for(const c of clear)expect(boxOver(b,c),name+' '+away+' m, '+round.toFixed(2)).toBe(0);expect(b.x0).toBeGreaterThanOrEqual(0);expect(b.x1).toBeLessThanOrEqual(w);n++;}expect(n).toBe(224);});
  it('and the quieter one lies over neither of those nor the first label, '+name,()=>{for(const away of [2.5,5,9])for(const round of ROUND)for(const far of [6,25])for(const turn of ROUND){
   const hx=55,s=scene(w,h,away,round,hx),kept=[s.me,...(s.thing?[s.thing]:[])],first=box(placeLabel({...s,hx,hy:HY,clear:kept}),hx),qx=68,o=scene(w,h,far,turn,qx),clear=[...kept,first,...(o.thing?[o.thing]:[])],p=placeLabel({...o,hx:qx,hy:HY,clear:[...kept,first],quiet:true});for(const c of clear.slice(0,kept.length+1))expect(boxOver(box(p,qx),c),name+' '+[away,round,far,turn].map(v=>v.toFixed(2))).toBe(0);}});
 }
 it('the old way of putting it, on the spot itself, does cover the player',()=>{const hx=55,s=scene(844,390,5,0,hx);expect(boxOver(box({x:(s.at.x0+s.at.x1)/2,y:(s.at.y0+s.at.y1)/2},hx),s.me)).toBeGreaterThan(0);});
 it('goes to the edge when there is no room beside the thing, and stays where it was while that is free',()=>{const area={x0:80,x1:310,y0:140,y1:520},at={x0:150,x1:240,y0:280,y1:350},main={x0:90,x1:300,y0:250,y1:276},p=placeLabel({hx:68,hy:HY,area,at,edge:null,clear:[at,main,{x0:120,x1:240,y0:330,y1:560}],quiet:true});expect([80,310]).toContain(p.x);
  const a={hx:40,hy:HY,area,at,edge:null,clear:[at]},one=placeLabel(a),two=placeLabel({...a,was:1});expect(one.place).toBe(0);expect(two.place).toBe(1);});
});
