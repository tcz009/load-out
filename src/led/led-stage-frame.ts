import * as T from 'three';
import { buildBlueprintInspectionModel } from '../truss/scene';
import { BOX_TRUSS_CORNER_PORT_DEPTH } from '../truss/box-truss-art-profile';

/** All six frame parts retain the common box profile; only straight runs'
 * longitudinal lengths are adapted to the decorative LED stage footprint. */
export function buildLedStageFrame():T.Group {
  const frame=new T.Group();
  const x=2.73,top=3.99,base=.575,z=-1.77,depth=BOX_TRUSS_CORNER_PORT_DEPTH;
  const add=(name:string,id:string,at:[number,number,number],rotation:[number,number,number],lengthScale=1)=>{
    const part=buildBlueprintInspectionModel(id);
    part.name=name;part.position.set(...at);part.rotation.set(...rotation,'YXZ');
    part.scale.set(lengthScale,1,1);frame.add(part);
    return part;
  };
  for(const side of [-1,1] as const){
    const name=side<0?'left':'right';
    add(name+'-tower','box-3',[side*x,base,z],[0,0,Math.PI/2],(top-depth-base)/3);
    add(name+'-corner','box-corner-2way',[side*x,top,z],[Math.PI/2,side>0?Math.PI:0,0]);
  }
  const beam=x-depth;
  add('left-beam','box-2.5',[-beam,top,z],[0,0,0],beam/2.5);
  add('right-beam','box-2.5',[0,top,z],[0,0,0],beam/2.5);
  frame.updateMatrixWorld(true);
  return frame;
}
