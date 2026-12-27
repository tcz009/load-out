import * as T from 'three';
import {siteFocus,type ViewBox} from '../site-service/site-view';
/** Camera and fog are specific to this fictional cart round. No game scale, shared
 * yard lights or global camera settings are changed. */
export function physicalCartFrame(boxes:readonly ViewBox[],offset:T.Vector3,fov:number,aspect:number,overview:boolean){
 const focus=siteFocus(boxes,offset,fov,aspect),eye=focus.clone().add(offset);
 let near=30,far=64;
 if(overview){
  let farthest=0;
  for(const [x,z,hx,hz,h] of boxes)for(let i=0;i<8;i++)farthest=Math.max(farthest,eye.distanceTo(new T.Vector3(x+(i&1?hx:-hx),i&2?h:0,z+(i&4?hz:-hz))));
  near=Math.max(30,Math.ceil(farthest+6));far=near+34;
 }
 return {focus,eye,fogNear:near,fogFar:far};
}

