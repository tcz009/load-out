import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {BEGINNER_MET,metStockPosition,metGripAt,metCarryRoute,metTurnYaw,metGripTargets,metCarryGait} from '../src/barrier/met-beginner-carry';
import type {PedestrianSolid} from '../src/render/pedestrian-nav';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {attachSoloKit,soloBodyClearance} from '../src/barrier/solo-carry';
const RACK=new T.Vector3(-3.4,0,2.8),C=BEGINNER_MET;
const slots=[new T.Vector3(1.45,0,2.9),new T.Vector3(1.45,0,2.9-C.linePitch),new T.Vector3(1.45,0,2.9-2*C.linePitch),new T.Vector3(C.cornerX,0,C.cornerZ)];
function jobSolids(index:number):PedestrianSolid[]{
 const s:PedestrianSolid[]=[];for(let i=0;i<index;i++)s.push({id:'installed-'+i,x:slots[i].x,z:slots[i].z,halfX:1.125,halfZ:.09,yaw:Math.PI/2});
 for(const side of [-1,1])s.push({id:'rack-side-'+side,x:RACK.x+side*(2.58/2-.055),z:RACK.z+.54,halfX:.055,halfZ:C.rackDepth/2});
 for(let i=0;i<3-index;i++){const p=metStockPosition(RACK,i);s.push({id:'stock-'+i,x:p.x,z:p.z,halfX:1.125,halfZ:.39,yaw:0});}
 for(const x of [2.7,3.9])for(const z of [-.55,1.15])s.push({id:'kit-case-'+x+'-'+z,x,z,halfX:.405,halfZ:.405});
 s.push({id:'delivery',x:-.5,z:6.7,halfX:.457,halfZ:.65},{id:'entry-post-l',x:-2.18,z:-5.05,halfX:.15,halfZ:.15},{id:'entry-post-r',x:1.18,z:-5.05,halfX:.15,halfZ:.15},{id:'entry-leaves',x:-.5,z:-5.05,halfX:1.58,halfZ:.07});return s;
}
export function planMetProof(index:number,reverse=false){const solids=jobSolids(index),corner=index===3,rackCentre=metStockPosition(RACK,3-index),siteYaw=corner?Math.PI:-Math.PI/2,siteFacing=corner?0:Math.PI/2,first=reverse?slots[index]:rackCentre,second=reverse?rackCentre:slots[index],firstFacing=reverse?siteFacing:Math.PI,secondFacing=reverse?Math.PI:siteFacing;
 const pickup=metGripAt(first,firstFacing,solids,new T.Vector3(-3.4,0,5.15));if(!pickup)return null;
 const drop=metGripAt(second,secondFacing,solids,pickup.root);if(!drop)return null;
 const stages=metCarryRoute(reverse?drop:pickup,reverse?pickup:drop,siteYaw,corner,reverse,solids);return stages?{index,reverse,rackCentre,siteCentre:slots[index],fromYaw:reverse?siteYaw:0,toYaw:reverse?0:siteYaw,pickup,drop,stages}:null;
}
describe('beginner Met specific route, actual original model dimensions',()=>{
 it('spreads four native panel feet without altering their scale/count',()=>{const a=[0,1,2,3].map(i=>metStockPosition(RACK,i).z);expect(a).toHaveLength(4);for(let i=1;i<a.length;i++)expect(a[i]-a[i-1]).toBeGreaterThan(.77985);expect(a[0]-.39).toBeGreaterThan(RACK.z+.54-C.rackDepth/2+.045);expect(a[3]+.39).toBeLessThan(RACK.z+.54+C.rackDepth/2-.045);});
 it('checks direct actor route for every forward carry and native pre-completion Undo',()=>{for(let i=0;i<4;i++){const p=planMetProof(i);expect(p,`forward ${i+1}`).not.toBeNull();expect(p!.stages[0].label).toBe('withdraw-straight');expect(p!.stages[1].kind).toBe('turn');expect(p!.stages.at(-1)?.target.distanceTo(p!.drop.root)).toBeLessThan(1e-8);if(i<3){const q=planMetProof(i,true);expect(q,`return ${i+1}`).not.toBeNull();expect(q!.stages.at(-1)?.target.distanceTo(q!.drop.root)).toBeLessThan(1e-8);}}});
 it('keeps smooth angular path with actual hands crosswise',()=>{const a=makeMojoCrew('crew',1).actors[0],panel=new T.Group();for(const [from,to] of [[0,-Math.PI/2],[-Math.PI/2,Math.PI],[Math.PI,0]]){let previous=from;for(let i=0;i<=70;i++){const t=i/70,yaw=metTurnYaw(from,to,t),facing=yaw+Math.PI;expect(Math.abs(Math.atan2(Math.sin(yaw-previous),Math.cos(yaw-previous)))).toBeLessThan(.1);previous=yaw;a.root.rotation.y=facing;a.pose(t,true,0,1,.72,{hands:metGripTargets(yaw,facing,.72),gait:metCarryGait(new T.Vector3(1,0,0),facing)});expect(attachSoloKit(panel,a.hands,yaw,.72)).toBeLessThan(.001);expect(soloBodyClearance(panel,a.root)).toBeGreaterThan(.39);}}});
 it('refuses blocked fixed approach rather than an unvalidated payload detour',()=>{const p=planMetProof(0)!;expect(metCarryRoute(p.pickup,p.drop,p.toYaw,false,false,[{id:'wall',x:C.laneX,z:5,halfX:1,halfZ:.2}])).toBeNull();});
});
