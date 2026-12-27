import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {buildEventYard,type EventYard,type YardGround,type YardPlace} from '../site-service/event-yard';
import {dressSurface} from './working-site-visuals';
import {buildBarrierVenue,type BarrierFamily,type BarrierVenue} from './barrier-venues';

/** The hands-on barrier shifts on the shared event yard: the same ground, wear,
 * trees, light and props as Water Round, Sort It Out and the other yard jobs.
 * Scenery only: slots, stock, crew routes and solids stay where they were. */
const GRASS:YardGround={w:90,d:90,top:-.012,x:0,z:-6,kind:'grass',tint:'#b9c9a2',tile:6};
/** Slab and tarmac keep a little of each venue's own colour, so 15 sites still read apart. */
const tint=(base:string,venue:string,amount:number)=>'#'+new T.Color(base).lerp(new T.Color(venue),amount).getHexString();
const LANE_X=-.52;
/** Where the site camera stands from what it looks at: over the crew's shoulders, towards the gate or stage. */
export const SITE_CAMERA={tall:{fov:50,offset:[-3.4,8.6,10]},wide:{fov:42,offset:[-4.6,7.2,11]}} as const;
/** Dressing stands outside every slot, crew route and vehicle lane. The two
 * compound jobs also stack touring trunks on the pallets already in the way there. */
const compoundTrunks=(xs:readonly number[]):YardPlace[]=>xs.flatMap(x=>[-.55,1.15].flatMap((z,i)=>[.085,.43].map((y,k):YardPlace=>['trunk',x,y,z,Math.PI/2+(i+k-1)*.05])));
/** Where the pallets stand; the crew walk round the same ones. */
export const kitCaseX=(family:BarrierFamily,level:number):readonly number[]=>family==='met'&&level>1?[2.575]:[2.7,3.9];
const PROPS:Record<BarrierFamily,readonly YardPlace[]>={
 ped:[['van',8.4,0,-2.2,0],['bin',5.35,0,-5.3,.04],['bin',6.15,0,-5.35,-.05],['fire',7.1,0,-5.2,0]],
 mojo:[['trunk',4.75,0,-4.7,.06],['trunk',5.65,0,-4.75,-.08],['trunk',4.78,.345,-4.71,-.04],['fire',-6.1,0,-1.9,Math.PI/2],['van',8.7,0,-2.4,0]],
 chapter:[['van',8.4,0,-1.8,0],['bin',6.3,0,-5.3,.03]],
 met:[['cabin',9,0,-1.6,0],['fire',6.9,0,-4.9,0],['bin',7.7,0,-5.2,.05]],
 heras:[['cabin',9,0,-1.2,0],['bin',6.7,0,-5.2,-.04],['bin',7.5,0,-5.25,.05]],
};
export function barrierYard(family:BarrierFamily,level:1|2|3,venue:BarrierVenue):EventYard{
 const paved:YardGround={w:26,d:27,top:0,x:0,z:2,kind:'track',tint:tint('#cfcec4',venue.ground,.28)},lane=tint('#d8d6cc',venue.lane,.3),road='#6d757c';
 const ground:YardGround[]=[GRASS,paved];
 if(family==='mojo')ground.push({w:10.6,d:11,top:.004,x:0,z:.05,kind:'deck',tint:['#a3a0a6','#cbc6cb','#eef0ec'][level-1],tile:[1.5,1.12,1.5][level-1]});
 else if(family==='chapter')ground.push({w:3.65,d:27,top:.004,x:LANE_X,z:2,kind:'track',tint:road});
 else ground.push({w:3.65,d:27,top:.004,x:LANE_X,z:2,kind:'track',tint:lane,tile:3.65});
 // The kit compound beside the lane.
 if(family==='met'||family==='heras')ground.push({w:3.4,d:6.5,top:.005,x:3.45,z:.28,kind:'track',tint:'#8b969d',tile:3.4});
 // Where the stock carrier stands.
 ground.push({w:3.05,d:3.35,top:.006,x:family==='ped'&&level>1?-4.05:-3.58,z:family==='met'?2.3:2.9,kind:'track',tint:'#8d989a',tile:3.35});
 return {
  name:venue.name+' yard',ground,
  lines:family==='mojo'?[]:[-2.08,1.04].map(x=>[.05,20,x,3.6] as const),
  venue:{x:0,z:1.27,id:venue.id,profile:venue.profile,name:venue.name,accent:venue.accent,width:12.4},
  // The camera looks over the carrier from the front: no tree stands there.
  trees:{x:0,w:27,l:20,seed:17+level*13+family.length*7,gap:{x:-13,z:14},front:'open'},light:{x:0,z:-.5,reach:11},
  props:[...PROPS[family],...(family==='met'||family==='heras'?compoundTrunks(kitCaseX(family,level)):[])],
  wear:{x:0,z:2,w:26,d:27,drain:family==='mojo'?undefined:[-12,12,6.4],
   tracks:family==='mojo'?[[[8.7,-3],[8.4,2],[6.4,7],[1,9.5],[-9,10]]]:[[[LANE_X,-5],[LANE_X,0],[LANE_X,6],[LANE_X,15]],[[8.4,-3],[7.8,3],[4,8.5],[LANE_X+.3,14]]],
   stains:[[8.5,.9,.5,.36],[-3.4,4.9,.4,.22],[5.8,3.4,.5,.2],[-6.6,1.4,.6,.2]]},
 };
}
/** Ground, wear, trees and the venue's own building, with a roof behind its front wall. */
export function buildBarrierYard(yard:EventYard,venue:BarrierVenue){
 const building=buildBarrierVenue(venue),depth=5.6,height=building.userData.wallHeight-.1;
 for(const [size,y,color] of [[[12.3,height,depth],height/2,'#8b8d8a'],[[12.5,.14,depth+.2],height,'#6a7276']] as const){const m=addBox(building,[...size],[0,y,-6.63-depth/2],color);m.receiveShadow=true;if(y===height){dressSurface(m,'deck',7,3);(m.material as T.MeshStandardMaterial).color.set(color).multiplyScalar(1.7);}}
 const root=buildEventYard(yard,[],building);root.userData.venuePieces=building.userData.venuePieces;return root;
}
