import * as T from 'three';
import {describe,expect,it} from 'vitest';
import {djArmUp} from '../src/barrier/working-site-stage-motion';
import {FESTIVAL_ADMISSION_SECS,FESTIVAL_GUESTS,crowdAnswer,makeFestivalCrowd} from '../src/barrier/working-site-visuals';

const FRAME=1/60;
/** Middle of every upper arm, straight from what is drawn. */
function arms(at:number,egress?:{start:number;elapsed:number},reduced=false,dj:number|undefined=at){
 const scene=new T.Scene(),crowd=makeFestivalCrowd(scene);crowd.update(true,FESTIVAL_ADMISSION_SECS+at,reduced,egress,dj);
 const mesh=scene.children[0].children[3] as T.InstancedMesh,m=new T.Matrix4(),v=new T.Vector3(),out:number[]=[];
 for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);out.push(v.setFromMatrixPosition(m).y);}crowd.dispose();return out;
}
const raised=(y:number[])=>{let n=0;for(let i=0;i<y.length;i+=2)if(Math.max(y[i],y[i+1])>1.2)n++;return n;};
let peak=0;while(djArmUp(peak)<1)peak+=FRAME;
describe('The crowd answers the DJ',()=>{
 it('puts most hands up after the DJ, and down again',()=>{
  const before=raised(arms(peak-2)),up=raised(arms(peak+2.6)),after=raised(arms(peak+8));
  expect(before).toBeLessThan(FESTIVAL_GUESTS*.3);expect(up).toBeGreaterThan(FESTIVAL_GUESTS*.7);expect(up).toBeLessThan(FESTIVAL_GUESTS);expect(after).toBe(before);
 });
 it('follows the DJ, front row first, and leaves some people out',()=>{
  const start=(i:number,z:number)=>{for(let t=peak-1;t<peak+9;t+=FRAME)if(crowdAnswer(i,z,t,false)>.5)return t;return Infinity;};
  let dj=peak-1;while(djArmUp(dj)<.5)dj+=FRAME;
  expect(start(1,-10)).toBeGreaterThan(dj+.2);expect(start(1,10)).toBeGreaterThan(start(1,-10)+.5);expect(start(3,0)).toBe(Infinity);
 });
 it('never snaps an arm: no more than 6 cm in a frame',()=>{
  let old=arms(peak-1),most=0;for(let t=peak-1+FRAME;t<peak+7;t+=FRAME){const now=arms(t);now.forEach((y,i)=>{most=Math.max(most,Math.abs(y-old[i]));});old=now;}
  expect(most).toBeGreaterThan(.005);expect(most).toBeLessThan(.06);
 });
 it('keeps arms as they were with less motion, without a DJ, and on the way out',()=>{
  expect(arms(peak+2,undefined,true)).toEqual(arms(peak+2,undefined,true,undefined));
  const out={start:FESTIVAL_ADMISSION_SECS+peak,elapsed:3};expect(arms(peak+2,out)).toEqual(arms(peak+2,out,false,undefined));
 });
});
