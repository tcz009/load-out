import * as T from 'three';
import {trainingKitArt} from './training-kit-art';
import {makeMojoCrew} from './mojo-crew-actor';
import {kitModel} from '../truss/kit-models';
import {STAGE_PED_SECTIONS,fixedPedCanFit,PED_STACK_PICKUP,PED_STACK_DROP,stagePedSolids} from './stage-ped-plan';
import type {WorkingState} from './working-site-plan';
import type {PedestrianSolid} from '../render/pedestrian-nav';
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
type Walk=(actor:Actor,target:T.Vector3,solids:readonly PedestrianSolid[],dt:number,speed:number)=>boolean;
/** Two solo virtual Ped workers, each carrying a single panel. Stock is delivered
 * and recovered by the existing blue plant driver; pieces only fit on contact. */
export class StagePedScene{
 private teams=[makeMojoCrew('crew',1),makeMojoCrew('crew',1)];
 readonly crew=this.teams.map(c=>c.actors[0]);
 readonly stack=new T.Group();
 private stock=kitModel('pedestrian-barrier-stillage')?.clone(true);
 private panelInstances:T.InstancedMesh[]=[];private stackInstances:T.InstancedMesh[]=[];private lastInstalled='';private template=trainingKitArt('ped',2.25);
 private carried=this.crew.map(()=>trainingKitArt('ped',2.25));
 private active:(null|{id:number;reverse:boolean;gripped:boolean})[]=[null,null];
 constructor(scene:T.Scene){
  if(this.stock){
   this.stock.userData.sharedWorkingKit=true;this.stack.add(this.stock);
   // Existing blue rack stays unchanged; its baked silver panels are replaced
   // with the same original Ped section instances used by the moving crew.
   this.stock.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)&&o.material instanceof T.MeshStandardMaterial&&o.material.color.r>.25)o.visible=false;});
  }
  this.stack.visible=false;scene.add(this.stack);
  this.template.updateMatrixWorld(true);this.template.traverse(o=>{if(!(o instanceof T.Mesh))return;
   const panel=new T.InstancedMesh(o.geometry,o.material,STAGE_PED_SECTIONS.length);panel.count=0;panel.receiveShadow=true;panel.castShadow=true;panel.frustumCulled=false;scene.add(panel);this.panelInstances.push(panel);
   const stock=new T.InstancedMesh(o.geometry,o.material,STAGE_PED_SECTIONS.length);stock.frustumCulled=false;stock.receiveShadow=true;for(let i=0;i<STAGE_PED_SECTIONS.length;i++){const m=new T.Matrix4().compose(new T.Vector3(0,.08,-.39+i*.022),new T.Quaternion(),new T.Vector3(.79,.92,.22));stock.setMatrixAt(i,m.multiply(o.matrixWorld));}this.stack.add(stock);this.stackInstances.push(stock);
  });
  this.crew.forEach((a,i)=>{a.root.visible=false;scene.add(a.root);this.carried[i].visible=false;scene.add(this.carried[i]);});
 }
 get diagnostics(){return this.active.map((w,i)=>w?{id:w.id,reverse:w.reverse,gripped:w.gripped,x:Number(this.crew[i].root.position.x.toFixed(2)),z:Number(this.crew[i].root.position.z.toFixed(2))}:null);}
 get clearForStrike(){return this.active.every(w=>!w);}
 get focus(){const actor=this.crew.find(a=>a.root.visible);return actor?.root.position.clone().add(new T.Vector3(0,.6,0));}
 update(s:WorkingState,dt:number,time:number,allowFinal:boolean,regularKitReady:boolean,reverse:boolean,walk:Walk,solids:readonly PedestrianSolid[],fork?:T.Vector3,liftPose?:T.Vector3){
  const installed=s.stagePedInstalled??(s.stagePedInstalled=[]),stock=s.stagePedStack??'stock';
  this.stack.visible=stock!=='returned'||s.phase==='strike'||s.phase==='complete';
  const at=stock==='stock'||stock==='returned'?PED_STACK_PICKUP.cargo:PED_STACK_DROP.cargo;
  this.stack.position.copy(liftPose??((stock==='forks'||stock==='return-forks')&&fork?fork:new T.Vector3(at.x,0,at.z)));
  this.stack.rotation.y=stock==='forks'||stock==='return-forks'?s.helper.heading:0;
  const visibleInstalled=installed.filter(id=>!this.active.some(w=>w?.id===id&&w.reverse&&w.gripped));const key=visibleInstalled.join(',');if(key!==this.lastInstalled){this.lastInstalled=key;let n=0;for(const p of STAGE_PED_SECTIONS)if(visibleInstalled.includes(p.id)){const m=new T.Matrix4().compose(new T.Vector3(p.x,0,p.z),new T.Quaternion(),new T.Vector3(p.width/2.25,1,1));for(const inst of this.panelInstances)inst.setMatrixAt(n,m);n++;}for(const inst of this.panelInstances){inst.count=n;inst.instanceMatrix.needsUpdate=true;}}
  for(const inst of this.stackInstances)inst.count=Math.max(0,STAGE_PED_SECTIONS.length-installed.length-this.active.filter(w=>w?.gripped&&!w.reverse).length);
  if(stock!=='site'){this.crew.forEach((a,i)=>{a.root.visible=false;this.carried[i].visible=false;this.active[i]=null;});return;}
  this.crew.forEach((a,i)=>{
   if(s.phase==='load-in'&&!reverse||reverse){
    let w=this.active[i];if(!w||w.reverse!==reverse){const p=STAGE_PED_SECTIONS.find(p=>p.side===i&&(reverse?installed.includes(p.id):!installed.includes(p.id)&&(p.final?allowFinal:fixedPedCanFit(p,regularKitReady))));w=p?{id:p.id,reverse,gripped:false}:null;this.active[i]=w;}
    if(!w||(!reverse&&STAGE_PED_SECTIONS[w.id].final&&!allowFinal)){a.root.visible=false;this.carried[i].visible=false;return;}
    const p=STAGE_PED_SECTIONS[w.id],stockPoint=new T.Vector3(PED_STACK_DROP.cargo.x+(i?.9:-.9),0,PED_STACK_DROP.cargo.z+1.65),fitPoint=new T.Vector3(p.x,0,p.z-.9);
    const target=w.gripped?(reverse?stockPoint:fitPoint):(reverse?fitPoint:stockPoint);
    const obstacles=solids.filter(q=>q.id!=='stage-ped-'+p.id);
    const reached=walk(a,target,obstacles,dt,7);a.root.visible=true;
    const d=target.clone().sub(a.root.position);if(d.length()>.05)a.root.rotation.y=Math.atan2(d.x,d.z);else if(reached)a.root.rotation.y=(w.gripped?reverse:!reverse)?Math.PI:0;a.pose(time*6,true,0,w.gripped?.86:.12,.8);
    this.carried[i].visible=w.gripped;this.carried[i].scale.x=p.width/2.25;const yaw=a.root.rotation.y;this.carried[i].position.copy(a.root.position).add(new T.Vector3(Math.sin(yaw)*.72,.18,Math.cos(yaw)*.72));this.carried[i].rotation.y=yaw;
    if(reached){if(!w.gripped){w.gripped=true;}
     else{if(reverse)s.stagePedInstalled=(s.stagePedInstalled??[]).filter(id=>id!==p.id);else if(!(s.stagePedInstalled??[]).includes(p.id)){(s.stagePedInstalled??(s.stagePedInstalled=[])).push(p.id);}this.active[i]=null;this.carried[i].visible=false;}}
   }else{a.root.visible=false;this.carried[i].visible=false;}
  });
 }
 dispose(){for(const team of this.teams)team.dispose();for(const inst of [...this.panelInstances,...this.stackInstances])inst.dispose();}
 solids(s:WorkingState){const solids=stagePedSolids(s.stagePedInstalled??[]);if(s.stagePedStack==='stock'||s.stagePedStack==='site'||s.stagePedStack==='returned'){const p=s.stagePedStack==='stock'||s.stagePedStack==='returned'?PED_STACK_PICKUP.cargo:PED_STACK_DROP.cargo;solids.push({id:'stage-ped-stock',x:p.x,z:p.z,halfX:1.15,halfZ:.8});}else if(s.stagePedStack==='forks'||s.stagePedStack==='return-forks'){solids.push({id:'stage-ped-moving-stock',x:this.stack.position.x,z:this.stack.position.z,halfX:1.15,halfZ:.65,yaw:this.stack.rotation.y});}return solids;}
}
