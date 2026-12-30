import * as T from 'three';
import { PedestrianWalker,pedestrianClear,pedestrianOutside,pedestrianRecovery,pedestrianSegmentClear,type PedestrianSolid,type PedestrianStepGuard } from './pedestrian-nav';
/** Metres a second: as quick as anyone walks on site while they work, at normal speed. */
export const SITE_WALK=1.55;
/** Three.js adapter for scripted characters. Scene modules must register
 * actual solid footprints and explicit door gaps; it never grants a
 * blanket permission to cross a building, installed panel or vehicle. */
export class PedestrianActors {
 private walkers=new WeakMap<T.Object3D,PedestrianWalker>();private seen=new WeakSet<T.Object3D>();
 samples=0;detours=0;recoveries=0;violations=0;
 move(root:T.Object3D,desired:T.Vector3,solids:readonly PedestrianSolid[],budget:number,spawn=false,allowStep?:PedestrianStepGuard){
   let walker=this.walkers.get(root);if(!walker){walker=new PedestrianWalker();this.walkers.set(root,walker);}
   const goal=pedestrianOutside(desired,solids);
   if(!goal)return false;
   if(!this.seen.has(root)||spawn){const start=pedestrianOutside(spawn?goal:root.position,solids);if(!start)return false;root.position.set(start.x,desired.y,start.z);walker.reset();this.seen.add(root);}
   const from={x:root.position.x,z:root.position.z};
   if(!pedestrianClear(from,solids)){const outside=pedestrianRecovery(from,solids,budget);if(!outside)return false;
    // Recovery is a bounded exit from the initial overlapping collider,
    // never a shortcut into a new one. Count it separately from clear walks.
    if(allowStep&&Math.hypot(outside.x-from.x,outside.z-from.z)>1e-7&&!allowStep(from,outside))return false;
    root.position.set(outside.x,desired.y,outside.z);walker.reset();this.recoveries++;return false;
   }
   const direct=pedestrianSegmentClear(from,goal,solids);if(!direct)this.detours++;
   const p=walker.step(from,goal,solids,budget,{direct,allowStep});
   if(!direct&&!pedestrianSegmentClear(from,p,solids)){this.violations++;return false;}
   root.position.set(p.x,desired.y,p.z);this.samples++;
   return Math.hypot(p.x-goal.x,p.z-goal.z)<.09;
 }
 publish(root:HTMLElement){root.dataset.pedestrianRule='solid-surfaces';root.dataset.pedestrianSamples=String(this.samples);root.dataset.pedestrianDetours=String(this.detours);root.dataset.pedestrianRecoveries=String(this.recoveries);root.dataset.pedestrianViolations=String(this.violations);}
}
