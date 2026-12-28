import * as T from 'three';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {melt} from '../toilets/toilet-art';
import {REFUSE_MODEL_URLS,lorryRig,type LorryRig} from './refuse-rig';
import type {Thing} from './refuse-plan';
/** The inventory's own models, split where they move and melted where they do not. */
const load=async(url:string)=>{const s=await loadPlantArt(url),g=melt(s);disposePlantTree(s);return g;};
/** One node's own shape, without the parts that hang from it. */
function own(root:T.Object3D,name:string,keepPlace=false):T.Group{
 const g=new T.Group(),o=root.getObjectByName(name);if(!o)throw new Error('Rubbish round model has no '+name);
 if(o instanceof T.Mesh){const m=new T.Mesh(o.geometry,o.material);m.castShadow=m.receiveShadow=true;m.quaternion.copy(new T.Quaternion());if(keepPlace)m.position.copy(o.position);g.add(m);}return g;
}
export const LID_AT={y:1.26,z:-.62} as const,CASTORS=[[.44,.33],[-.44,.33],[.44,-.33],[-.44,-.33]] as const;
const THINGS:Record<Thing['model'],keyof typeof FESTIVAL_MODEL_URLS>={burger:'festival-burger-van',coffee:'festival-coffee-van',chips:'festival-chips-trailer',bar:'festival-bar-trailer',generator:'power-generator-trailer',barrier:'crowd-barrier-mesh',case:'band-bass-amp-case'};
export type RefuseArt={lorry:LorryRig;beacons:T.Mesh[];bin:{body:T.Group;lid:T.Group;castor:T.Group;wheel:T.Group;fills:T.Group[]};bag:T.Group;liner:T.Group;rubbish:T.Group;roll:T.Group;site:T.Group;litter:T.Group;things:Record<string,T.Group>};
export async function loadRefuseArt(things:readonly Thing[]):Promise<RefuseArt>{
 const kinds=[...new Set(things.map(t=>t.model))],[lorry,bin,bags,site,drop,...kit]=await Promise.all([loadPlantArt(REFUSE_MODEL_URLS.lorry),loadPlantArt(REFUSE_MODEL_URLS.bin),loadPlantArt(REFUSE_MODEL_URLS.bags),load(PUBLIC_BASE_URL+'assets/cleaning-kit/models/cleaning-litter-bin.glb'),loadPlantArt(PUBLIC_BASE_URL+'assets/festival-kit/models/festival-litter.glb'),...kinds.map(k=>load(FESTIVAL_MODEL_URLS[THINGS[k]]))]);
 const beacons:T.Mesh[]=[];lorry.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=o.receiveShadow=true;if(o.name.startsWith('Beacon')){o.material=(o.material as T.Material).clone();o.castShadow=false;beacons.push(o);}}});
 // Dropped cups and trays round a bin that has been left too long.
 const litter=new T.Group();['litter-cup-crushed','litter-tray','litter-cup-tipped','litter-can','litter-napkin','litter-bottle','litter-plate','litter-cup-tipped'].forEach((n,i)=>{const g=own(drop,n),a=i*2.4+.5,r=.42+.05*(i%3);g.position.set(Math.sin(a)*r,.004,Math.cos(a)*r);g.rotation.y=i*1.7;litter.add(g);});
 const p=(n:string)=>own(bags,n);
 return {lorry:lorryRig(lorry),beacons,bin:{body:own(bin,'Body'),lid:own(bin,'Lid'),castor:own(bin,'Castor_BL'),wheel:own(bin,'CastorWheel_BL'),fills:[1,2,3].map(i=>own(bin,'Fill_'+i,true))},bag:p('bag-full'),liner:p('bag-liner'),rubbish:p('bin-rubbish'),roll:p('bag-roll'),site,litter,things:Object.fromEntries(kinds.map((k,i)=>[k,kit[i]]))};
}
/** Cleaners in green, the lorry's crew in orange, so you can tell who does what. */
export const CLEANERS={shirt:0x3f9a4b,sleeve:0x27592f,trousers:0x3b444c,hat:0xf0f3f2,trim:0xe4f29a},LORRY_CREW={shirt:0xe9762b,sleeve:0x3a4048,trousers:0x2c3540,hat:0xf0f3f2,trim:0xdfe6dc};
const SHIRTS=[0xb8443f,0x3d6ea3,0xe0b34d,0xe8e4da,0x3f7f73,0x7a5a94,0x2f3a4a,0xd98a9c,0x8a9a4f,0xc96f34],LEGS=[0x2d3a52,0x4a4640,0x6d7480,0x23262d],HAIR=[0x2a1d18,0x5b3d25,0x9b7440,0x17161a,0x7d3b22],SKIN=[0xc68e65,0x915c3e,0xe0b08c,0x6d4530];
/** Everyday clothes for the public, a different mix for everybody. */
export function dressPublic(root:T.Object3D,i:number){const [torso,...limbs]=root.children,paint=(m:T.Object3D,c:number)=>((m as T.Mesh).material as T.MeshStandardMaterial).color.setHex(c),skin=SKIN[i*7%4],shirt=SHIRTS[i*3%10],legs=LEGS[i*5%4],bare=i%3!==0;
 torso.children.forEach((m,k)=>{const c=({0:skin,5:shirt,6:legs,7:HAIR[i*3%5]} as Record<number,number>)[k];if(c!==undefined)paint(m,c);});limbs.forEach((m,k)=>{const j=k%6;if(j===0)paint(m,shirt);else if(j===1)paint(m,bare?skin:shirt);else if(j<4)paint(m,legs);else if(j===5)paint(m,skin);});}
/** The show, a field away: roof, legs, speakers, a screen and beams. Off once it is over. */
export function farStage():{root:T.Group;show(on:boolean,time:number):void}{
 const root=new T.Group(),black=new T.MeshStandardMaterial({color:0x1b1e24,roughness:.8}),grey=new T.MeshStandardMaterial({color:0x8d969e,roughness:.5,metalness:.4}),box=(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);root.add(o);return o;};
 box(20,1.5,9,0,.75,0,black);box(23,.9,11,0,10.6,0,black);for(const s of [-1,1]){box(.7,10,.7,s*10.6,5,4.6,grey);box(.7,10,.7,s*10.6,5,-4.6,grey);box(1.1,4.2,1,s*8.6,7.6,4.9,black);box(3.4,3.2,2,s*12.6,1.6,4.4,black);}box(20,9,.3,0,5.8,-4.6,black);
 const screen=new T.MeshBasicMaterial({color:0x2a5fd0}),glow=new T.MeshBasicMaterial({color:0x88b7ff,transparent:true,opacity:.16,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});box(12,5.6,.2,0,5.6,-4.3,screen);
 const beams=[-7,-3.5,0,3.5,7].map((x,i)=>{const g=new T.ConeGeometry(1.7,17,14,1,true).translate(0,-8.5,0),m=new T.Mesh(g,glow.clone());m.position.set(x,10,3+i%2);m.renderOrder=2;root.add(m);return m;});
 return {root,show(on,time){beams.forEach((b,i)=>{b.visible=on;b.rotation.z=.55*Math.sin(time*.8+i*1.3);b.rotation.x=-.75+.3*Math.sin(time*.6+i);(b.material as T.MeshBasicMaterial).color.setHSL((i*.17+time*.03)%1,.8,.65);});if(on)screen.color.setHSL((time*.05)%1,.65,.4+.08*Math.sin(time*7.5));else screen.color.setHex(0x0c0f14);}};
}
/** A long hedge along the far side of the road. */
export function hedge(length:number):T.InstancedMesh{const n=Math.ceil(length/1.15),m=new T.InstancedMesh(new T.IcosahedronGeometry(.95,1),new T.MeshStandardMaterial({color:0x5d7f43,roughness:1,flatShading:true}),n),o=new T.Object3D(),c=new T.Color();for(let i=0;i<n;i++){o.position.set(-length/2+i*1.15,.62+.12*Math.sin(i*2.3),.2*Math.sin(i*1.7));o.rotation.set(i,i*2.1,0);o.scale.set(1,1+.16*Math.sin(i*3.1),.8);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c.setHSL(.27+.02*Math.sin(i),.32,.3+.04*Math.sin(i*1.9)));}m.castShadow=m.receiveShadow=true;return m;}
/** The drawing of the job, straight from the plan. */
export {drawing} from './refuse-drawing';
