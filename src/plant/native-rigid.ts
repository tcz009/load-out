import * as T from 'three';
import {loadFleetGlb,type FleetGlb} from '../render/fleet-glb';
/** The approved 18 tonne box rigid at its native scale: real deck, barn doors
 * and tail lift nodes. Tail faces +Z. Reusable by any yard scene. */
export class NativeRigid{
 readonly root=new T.Group();
 private roll=0;private doors=0;private lift=0;private stow=1;
 private constructor(private glb:FleetGlb,x:number){
  for(const n of ['Door-1','Door1','LiftHinge','TailLift'])if(!glb.node(n))throw new Error('Rigid part unavailable: '+n);
  this.root.add(glb.root);this.root.rotation.y=Math.PI;this.root.position.x=x;glb.setShadows(true,true);this.pose();
 }
 static async create(x:number,paint:string){const glb=await loadFleetGlb('BX18');glb.setPaint(paint);return new NativeRigid(glb,x);}
 get z(){return this.root.position.z;}
 set z(v:number){this.roll+=(this.root.position.z-v)/.49;this.root.position.z=v;for(const w of this.glb.wheels)this.glb.rotate(w.wheel.name,'x',this.roll);}
 /** 0 shut, 1 folded right back along the body sides. */
 setDoors(v:number){this.doors=v;this.pose();}
 /** Height change from deck level (0) to the ground (-1.04). */
 setLift(v:number){this.lift=v;this.pose();}
 /** 1 is folded up against the shut doors for the road. */
 setStow(v:number){this.stow=v;this.pose();}
 get liftY(){return 1.18+this.lift;}
 private pose(){const a=this.doors*4.5;this.glb.rotate('Door-1','y',a);this.glb.rotate('Door1','y',-a);this.glb.translate('TailLift','y',this.lift);this.glb.rotate('LiftHinge','x',this.stow*Math.PI*.49);}
 dispose(){this.glb.dispose();this.root.removeFromParent();}
}
