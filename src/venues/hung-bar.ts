import * as T from 'three';
import {MOTOR,linkGeometry,motorParts,slingGeometry} from '../hoists/motor-art';
import {TRUSS} from '../hoists/truss-plan';
import {paintedMaterial} from '../plant/fuse';
import {loadPlantArt} from '../plant/native-plant';
import {LampRig,discTexture} from '../scissor/focus-venue';
import {blueprintKitAsset} from '../truss/kit-bench';
import {BAR,COLOURS,type FlownLamp} from '../truss/flown-bar';
import {FRONT,OPEN,stageLamp} from './rig-slots';
/** Underside of the stage roof truss above the slot, from the underside of the bar. The roof stands at 10.45 in the stage kit. */
export const ROOF_ABOVE=10.45-FRONT.under;
/** Its two bottom tubes: how far apart from the middle, how thick, and how far down the straps round them meet the chain. */
const ROOF_TUBE={side:.37,size:.066,drop:.34,up:.041};
/** What every hung bar shares: the same lamp and motor models as the hall. */
export class BarArt{
 readonly paint=paintedMaterial(.6,.15);readonly sling=new T.MeshStandardMaterial({color:0x16191d,roughness:.85});readonly steel=new T.MeshStandardMaterial({color:0x7d8791,roughness:.38,metalness:.6});readonly disc=discTexture();readonly link=linkGeometry();readonly slings=slingGeometry();/** the same straps the other way up, round the bigger tubes of the stage roof. GUESS, as in the hall */readonly roofSlings=slingGeometry(ROOF_TUBE.drop+ROOF_TUBE.up,ROOF_TUBE.side,ROOF_TUBE.size,0).rotateX(Math.PI);readonly motor:ReturnType<typeof motorParts>;
 private constructor(readonly lamp:T.Group,motor:T.Group){this.motor=motorParts(motor);}
 static async load(){const [lamp,motor]=await Promise.all(['light-profile-static','rig-chain-motor-compact'].map(id=>loadPlantArt(blueprintKitAsset('models/'+id+'.glb'))));return new BarArt(lamp,motor);}
 dispose(){for(const q of [this.paint,this.sling,this.steel,this.disc,this.link,this.slings,this.roofSlings,this.motor.body,this.motor.badge,this.motor.badgeMat])q.dispose();this.lamp.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});}
}
/** The part of a hung bar that is more than loose steel: its lights, each with its own colour and the aim it was given by
 * hand, and the motors and chains that hold it to the roof. Measured from the middle of the bar's underside. */
export class HungBar{
 readonly root=new T.Group();readonly lamps:LampRig[]=[];
 constructor(art:BarArt,lamps:readonly FlownLamp[]){
  const deck=FRONT.deck-FRONT.under;
  // Aimed before it is put in its place, as a lamp reckons in the space it was made in.
  for(const l of lamps){const s=stageLamp(l),rig=new LampRig({id:0,x:s.x-FRONT.x,y:s.y-FRONT.under,z:0,deck,mark:{x:s.pool.x-FRONT.x,z:s.pool.z-FRONT.z},off:{pan:0,tilt:0},slip:0},art.lamp,art.disc,this.root,{x:60,z0:-60,z1:60,y:deck},COLOURS[l.colour].hex,false);rig.aim(s.aim,OPEN);this.lamps.push(rig);}
  const at=BAR.hoists.map(h=>h-BAR.size/2),y=TRUSS.size+MOTOR.up,m=new T.Matrix4(),from=y+.16*MOTOR.scale,top=ROOF_ABOVE-ROOF_TUBE.drop,links=Math.ceil((top-from)/MOTOR.link),inst=(g:T.BufferGeometry,mat:T.Material,n:number)=>{const i=new T.InstancedMesh(g,mat,n);i.frustumCulled=false;this.root.add(i);return i;};
  const body=inst(art.motor.body,art.paint,at.length),badge=inst(art.motor.badge,art.motor.badgeMat,at.length),sling=inst(art.slings,art.sling,at.length),straps=inst(art.roofSlings,art.sling,at.length),chain=inst(art.link,art.steel,at.length*links);
  at.forEach((x,i)=>{m.makeRotationY(Math.PI/2).scale(new T.Vector3(MOTOR.scale,MOTOR.scale,MOTOR.scale)).setPosition(x,y,0);/* across the truss, as in the hall */body.setMatrixAt(i,m);badge.setMatrixAt(i,m);sling.setMatrixAt(i,m.makeTranslation(x,y,0));straps.setMatrixAt(i,m.makeTranslation(x,top,0));for(let k=0;k<links;k++)chain.setMatrixAt(i*links+k,m.makeRotationY(k%2*Math.PI/2).setPosition(x,top-k*MOTOR.link,0));});
 }
 light(on:number){for(const l of this.lamps)l.light(on);}
 dispose(){for(const l of this.lamps){for(const m of [l.cone,l.pool]){m.geometry.dispose();(m.material as T.Material).dispose();}l.pan.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});l.dispose();}this.root.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});this.root.removeFromParent();}
}
