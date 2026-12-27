import {describe,expect,it} from 'vitest';import * as T from 'three';import {siteFocus,crewBox,roomy,type ViewBox} from '../src/site-service/site-view';
import {RACK,DEPOT,GENERATOR,CREW_HOME} from '../src/site-service/red-can-plan';
const RED:ViewBox[]=[[RACK.x,RACK.z,1,.6,1.3],[DEPOT.x,DEPOT.z,1.4,1.1,2.6],[GENERATOR.x,GENERATOR.z,1.7,1.1,1.9],crewBox(CREW_HOME)],MAST:ViewBox[]=[[0,0,2,1.75,.1],[0,0,.45,.45,5.5],crewBox({x:2.4,z:2})];
/** Where every corner lands on screen, from -1 to 1. */
function screen(boxes:readonly ViewBox[],offset:T.Vector3,fov:number,aspect:number){const c=new T.PerspectiveCamera(fov,aspect,.06,200),f=siteFocus(boxes,offset,fov,aspect);c.position.copy(f).add(offset);c.lookAt(f);c.updateMatrixWorld();
 const r=new T.Box2();for(const [x,z,hx,hz,h] of boxes)for(let i=0;i<8;i++){const p=new T.Vector3(x+(i&1?hx:-hx),i&2?h:0,z+(i&4?hz:-hz)).project(c);expect(p.z).toBeLessThan(1);r.expandByPoint(new T.Vector2(p.x,p.y));}return r;}
describe('opening view of a site job',()=>{
 for(const [name,aspect] of [['small phone',320/440],['phone',390/611],['phone on its side',844/220],['desktop',1280/563]] as const)for(const [job,boxes,off] of [['Red Can',RED,new T.Vector3(5.7,10,11)],['raised mast',MAST,new T.Vector3(5.1,5.4,7)]] as const)
  it(`${job} on a ${name} shows everything, centred and as close as it can`,()=>{const r=screen(boxes,off,53,aspect),m=roomy(aspect);
   expect(Math.max(Math.abs(r.min.x),Math.abs(r.max.x))).toBeLessThanOrEqual(.93*m+1e-4);expect(Math.max(Math.abs(r.min.y),Math.abs(r.max.y))).toBeLessThanOrEqual(.86*m+1e-4);
   const fillsWidth=Math.min(-r.min.x,r.max.x)>.92*m,fillsHeight=Math.min(-r.min.y,r.max.y)>.85*m;expect(fillsWidth||fillsHeight).toBe(true);});
});
