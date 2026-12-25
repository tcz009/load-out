import type {Object3D} from 'three';
/** Independent fictional game poses; not an operating procedure for real gates. */
export type EntrancePivot='front'|'rear'|'rotor';
export type EntrancePose={front:number;rear:number;rotor:number};
export type EntrancePoseEntry=EntrancePose&{id:string};
export const CLOSED_ENTRANCE:EntrancePose={front:0,rear:0,rotor:0};
const names:Record<EntrancePivot,string>={front:'LineupFrontLeaf',rear:'LineupRearLeaf',rotor:'TurnstileRotor'};
export const entranceArticulates=(id:string)=>id==='entry-lineup-gate'||id==='entry-turnstile';
export function entrancePivot(child:Object3D):{kind:EntrancePivot;node:Object3D}|undefined{
 for(let node:Object3D|null=child;node;node=node.parent){for(const kind of Object.keys(names) as EntrancePivot[])if(node.name===names[kind])return {kind,node};}
}
export function entranceMotion(root:Object3D){
 const nodes=(Object.keys(names) as EntrancePivot[]).flatMap(kind=>{const node=root.getObjectByName(names[kind]);return node?[{kind,node,base:node.rotation.y}]:[];});
 return {active:nodes.length>0,kinds:nodes.map(n=>n.kind),set(pose:EntrancePose){for(const {kind,node,base} of nodes)node.rotation.y=base+pose[kind];},angles(){return Object.fromEntries(nodes.map(({kind,node,base})=>[kind,node.rotation.y-base]));}};
}
export type GatePulse={passes:number;lastPassTick:number;direction:'in'|'out'};
const STEP=Math.PI/2;
const ease=(n:number)=>{const v=Math.max(0,Math.min(1,n));return v*v*(3-2*v);};
/** A short visual pulse for a virtual ticket/check-out recorded by the game.
 * Each crossing advances one rotor quarter-turn, with no real capacity model. */
export function entrancePoseAt(g:GatePulse,tick:number,reduced=false):EntrancePose{
 if(!g.passes)return CLOSED_ENTRANCE;
 const elapsed=Math.max(0,tick-g.lastPassTick),phase=ease(elapsed/6);
 const leaf=(offset:number)=>reduced?0:Math.sin(Math.PI*Math.max(0,Math.min(1,(elapsed-offset)/7)))*1.40;
 return {front:leaf(g.direction==='in'?0:4),rear:-leaf(g.direction==='in'?4:0),rotor:STEP*(g.passes-1+(reduced?1:phase))};
}
