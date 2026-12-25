import {pedestrianWall,type PedestrianPoint,type PedestrianSolid} from '../render/pedestrian-nav';
import {BATCHES,SEGMENTS,type Batch,type Segment} from './exterior-plan';
/** Fictional site board in the rigs' own metre-like units. One source of truth
 * for artwork, vehicle paths, solids and tests. Not a real venue or route plan. */
export type Site='yard'|'bay';
export const PANEL_WIDTH=2.4;
export const LANE={west:-34,east:4,south:-9,north:-19,r:5} as const;
export const LOOP_LENGTH=2*(LANE.east-LANE.west)+2*Math.PI*LANE.r;
export const TRUCK={wheelbase:5.15,rear:-1.45,centre:.98,halfX:1.35,halfZ:3.89,deckY:1.09,rackSide:-.72} as const;
export const FORK={reach:2.6,centre:.77,halfX:.64,halfZ:2.2} as const;
export const RACK={halfX:1.17,halfZ:.49} as const;
/** cx is the deck stop; wrap is the side the forklift uses to reach the back row. */
export const SITES={yard:{cx:-25.2,wrap:-1},bay:{cx:-2,wrap:1}} as const;
export const AISLE_N=-2.2,AISLE_S=6.6,ROWS=[1.6,2.9] as const,WRAP=8;
export const stopS=(x:number)=>x+TRUCK.rear-LANE.west;
export const STOPS={yard:stopS(SITES.yard.cx),line:stopS(-22.1),bay:stopS(SITES.bay.cx)} as const;
export const rackSlot=(site:Site,b:Batch)=>{const i=BATCHES.indexOf(b),row=i<5?0:1;return {x:SITES[site].cx+(i%5-2)*2.7,z:ROWS[row],row};};
/** Closed one-way service loop, distance-parametrised from the west end. */
export function loopPoint(s:number):PedestrianPoint{
 const a=LANE.east-LANE.west,b=Math.PI*LANE.r,mid=(LANE.south+LANE.north)/2;let q=((s%LOOP_LENGTH)+LOOP_LENGTH)%LOOP_LENGTH;
 if(q<=a)return {x:LANE.west+q,z:LANE.south};q-=a;
 if(q<=b){const t=q/LANE.r;return {x:LANE.east+Math.sin(t)*LANE.r,z:mid+Math.cos(t)*LANE.r};}q-=b;
 if(q<=a)return {x:LANE.east-q,z:LANE.north};q-=a;
 const t=q/LANE.r;return {x:LANE.west-Math.sin(t)*LANE.r,z:mid-Math.cos(t)*LANE.r};
}
/** Both axles stay on the loop, so the lorry turns like a lorry. */
export function truckPose(s:number){
 const r=loopPoint(s);let ahead:number=TRUCK.wheelbase,f=loopPoint(s+ahead);
 for(let i=0;i<4;i++){ahead+=TRUCK.wheelbase-Math.hypot(f.x-r.x,f.z-r.z);f=loopPoint(s+ahead);}
 const yaw=Math.atan2(f.x-r.x,f.z-r.z);return {x:r.x-Math.sin(yaw)*TRUCK.rear,z:r.z-Math.cos(yaw)*TRUCK.rear,yaw};
}
export const CROSSING_X=-13.5,CROSSING_HALF=2.4;
export const REFUGE={x:CROSSING_X,z:-14};
export const SHELTER={x:CROSSING_X,z:-28.2,w:6,d:4,h:2.9,door:3} as const;
export const STATION={x:-6.5,z:13.2,w:7,d:4,h:3,door:3.6} as const;
export const ARENA={x:25,z:1,r:11,h:7.5,door:5,portico:2.2} as const;
export const GATE={x:2,z:10.3,half:1.5} as const;
export const ARENA_GAP=Math.asin(ARENA.door/2/ARENA.r);
type Line=[string,number,number,number,number];
/** Fences separate plant compounds from the public plaza and footpath. */
export const FENCES:readonly Line[]=[
 ['yard-west',-36.6,-5.6,-36.6,10.3],['yard-south',-36.6,10.3,-16.2,10.3],['path-west',-16.2,-5.6,-16.2,10.3],
 ['path-east',-10.8,-5.6,-10.8,10.3],['bay-south-a',-10.8,10.3,GATE.x-GATE.half,10.3],['bay-south-b',GATE.x+GATE.half,10.3,9.6,10.3],['bay-east',9.6,-5.6,9.6,10.3],
 ['path-north-west',-16.2,-25.8,-16.2,-22.4],['path-north-east',-10.8,-25.8,-10.8,-22.4],
];
const room=(id:string,b:{x:number;z:number;w:number;d:number;door:number}):PedestrianSolid[]=>{const l=b.x-b.w/2,r=b.x+b.w/2,n=b.z-b.d/2,s=b.z+b.d/2;return [
 pedestrianWall(id+'-back',{x:l,z:n},{x:r,z:n}),pedestrianWall(id+'-left',{x:l,z:n},{x:l,z:s}),pedestrianWall(id+'-right',{x:r,z:n},{x:r,z:s}),
 pedestrianWall(id+'-front-a',{x:l,z:s},{x:b.x-b.door/2,z:s}),pedestrianWall(id+'-front-b',{x:b.x+b.door/2,z:s},{x:r,z:s})];};
const shell=():PedestrianSolid[]=>{const n=36,span=Math.PI*2-2*ARENA_GAP,at=(i:number)=>{const a=ARENA_GAP+span*i/n;return {x:ARENA.x+Math.sin(a)*ARENA.r,z:ARENA.z+Math.cos(a)*ARENA.r};};
 return Array.from({length:n},(_,i)=>pedestrianWall('arena-'+i,at(i),at(i+1),.12));};
const front=ARENA.z+ARENA.r;
export const PORTICO_SOLIDS=[-1,1].map(s=>({id:'portico'+s,x:ARENA.x+s*(ARENA.door/2+.2),z:front+ARENA.portico/2-.2,halfX:.15,halfZ:ARENA.portico/2+.2}));
export const STATIC_SOLIDS:readonly PedestrianSolid[]=[
 ...FENCES.map(([id,x1,z1,x2,z2])=>pedestrianWall(id,{x:x1,z:z1},{x:x2,z:z2},.06)),
 ...room('station',STATION),...room('shelter',SHELTER),...shell(),...PORTICO_SOLIDS,
];
/** Segment centres. Guest lanes run west–east between the Blue and Amber lines. */
const PADS:Record<string,[number,number]>={'a-short':[-14.2,19],'a-long':[9,17.6],'a-mid':[9,21],'a-six':[31.5,21],'b-short':[19.2,24.4],'b-long':[-18.5,24.5],'b-mid':[-11.8,22],'b-six':[8,24.4],'a-out':[35,24.5],'b-out':[8,29.4]};
export const padCentre=(p:Segment)=>({x:PADS[p.id][0],z:PADS[p.id][1]});
export type PanelPose={x:number;z:number;yaw:number};
export const padSlots=(p:Segment):PanelPose[]=>{const [x,z]=PADS[p.id];return Array.from({length:p.count},(_,i)=>{const o=(i-(p.count-1)/2)*PANEL_WIDTH;return p.turn==='across'?{x:x+o,z,yaw:0}:{x,z:z+o,yaw:Math.PI/2};});};
export const panelSolid=(id:string,p:PanelPose):PedestrianSolid=>({id,x:p.x,z:p.z,halfX:1.14,halfZ:.24,...(p.yaw?{yaw:p.yaw}:{})});
export const installedSolids=(ids:readonly string[])=>SEGMENTS.filter(p=>ids.includes(p.id)).flatMap(p=>padSlots(p).map((q,i)=>panelSolid(p.id+'-'+i,q)));
export const CREW=8,GUESTS=28;
export const crewHome=(i:number)=>({x:4.6+i*.8,z:11.7});
export const banksmanSpot=(site:Site)=>({x:SITES[site].cx+4.2,z:-6.2});
export const forkHome=(site:Site)=>({x:SITES[site].cx+SITES[site].wrap*WRAP,z:AISLE_N});
/** Four parallel guest tracks: two either side of the Blue 03 divider. */
export function guestWaypoints(i:number,out:boolean):PedestrianPoint[]{
 const k=i%4,o=(k-1.5)*.62,row=out&&k===3?26.8:k<2?19.1+k*.6:22.3+(k-2)*.7;
 const path=[{x:STATION.x+o,z:STATION.z+.2},{x:STATION.x+o,z:STATION.z+STATION.d/2+1},{x:.5,z:row},{x:17.5,z:row},{x:ARENA.x+o*1.3,z:front+ARENA.portico+1.6},{x:ARENA.x+o*1.3,z:front-5}];
 return out?path.reverse():path;
}
