import {siteLit} from '../render/day-look/site-lit';
import * as THREE from 'three';
import {instantiateEquipment} from '../render/equipment-models';
import {CASES,cellHeight,footprint,firstOut,type Shift,type Run,type Candidate,type Placed} from './empties-state';

/** Static, responsive 3D room. It renders on interaction/resize only, leaving
 * the main game loop stopped. Approved case meshes retain shared ownership. */
export class EmptiesScene {
 readonly canvas:HTMLCanvasElement;
 private renderer:THREE.WebGLRenderer;
 private scene=new THREE.Scene();
 private camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,60);
 private room=new THREE.Group();
 private cases=new THREE.Group();
 private picks=new THREE.Group();
 private ghost=new THREE.Group();
 private width=1;private height=1;private topView=false;
 private shift:Shift;
 private observer:ResizeObserver;
 private ray=new THREE.Raycaster();
 private normal=new THREE.MeshBasicMaterial({color:0x7de3c1,transparent:true,opacity:.32,depthWrite:false});
 private invalid=new THREE.MeshBasicMaterial({color:0xff735b,transparent:true,opacity:.4,depthWrite:false});
 private pickMaterial=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:THREE.DoubleSide});
 private ownMaterials=new Set<THREE.Material>();
 private ownGeometries=new Set<THREE.BufferGeometry>();
 private lastRun:Run|null=null;
 private destroyed=false;
 constructor(shift:Shift,private onPick:(x:number,z:number)=>void){
  this.shift=shift;this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});siteLit(this.renderer,'hall',{plain:true,throws:true});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
  this.renderer.setClearColor(0x111e2b);this.renderer.outputColorSpace=THREE.SRGBColorSpace;
  this.canvas=this.renderer.domElement;this.canvas.setAttribute('aria-label','Interactive 3D backstage case room');this.canvas.dataset.testid='empties-canvas';
  this.scene.add(this.room,this.cases,this.picks,this.ghost,new THREE.HemisphereLight(0xe5efff,0x66717d,2.0));
  const key=new THREE.DirectionalLight(0xffedde,2.1);key.position.set(4,9,6);this.scene.add(key);
  const fill=new THREE.DirectionalLight(0xb9d9ff,1.0);fill.position.set(-4,5,-4);this.scene.add(fill);
  this.createRoom();this.canvas.addEventListener('pointerup',this.pick);
  this.observer=new ResizeObserver(()=>this.resize());
 }
 attach(host:HTMLElement){this.observer.disconnect();host.append(this.canvas);this.observer.observe(host);this.resize();}
 private box(group:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number,metalness=0){
  const g=new THREE.BoxGeometry(w,h,d),m=new THREE.MeshStandardMaterial({color,roughness:.82,metalness});this.ownGeometries.add(g);this.ownMaterials.add(m);
  const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);group.add(mesh);return mesh;
 }
 private createRoom(){
  const {w,d,door,corridor,blocked,low}=this.shift;
  this.box(this.room,w/2,-.14,d/2,w+.5,.26,d+.5,0x46505a);
  const mark=(p:readonly (readonly [number,number])[],x:number,z:number)=>p.some(([a,b])=>a===x&&b===z);
  for(let z=0;z<d;z++)for(let x=0;x<w;x++){
   const lane=mark(corridor,x,z),limited=mark(low,x,z),pillar=mark(blocked,x,z);
   this.box(this.room,x+.5,-.004,z+.5,.985,.035,.985,pillar?0x48515b:lane?0xb89d57:limited?0x5d6277:(x+z)%2?0x657582:0x71808c);
   if(lane){for(const off of [-.36,.36])this.box(this.room,x+.5+off,.023,z+.5,.055,.012,.94,0xf7d46d);this.box(this.room,x+.5,.027,z+.5,.27,.012,.045,0xeee1b9);}
   if(limited) for(const side of [-.37,.37])this.box(this.room,x+.5+side,.022,z+.5,.08,.015,.88,0xaa9ac7);
   if(pillar){this.box(this.room,x+.5,.85,z+.5,.83,1.7,.83,0x777b7e);for(const y of [.15,.32,.49])this.box(this.room,x+.5,y,z+.95,.78,.08,.025,0xd2b450);}
  }
  // Back and left cutaway warehouse walls, door frame at the marked entry.
  this.box(this.room,w/2,1.45,-.17,w+.32,2.9,.25,0x4c5c67);
  this.box(this.room,-.17,1.45,d/2,.25,2.9,d+.35,0x4c5c67);
  for(let x=.3;x<w;x+=1.6)this.box(this.room,x,1.45,-.006,.12,2.9,.10,0x697784);
  for(let z=.2;z<d;z+=1.6)this.box(this.room,-.006,1.45,z,.10,2.9,.12,0x697784);
  for(const x of [door-.09,door+1.09])this.box(this.room,x,.44,d+.16,.15,.88,.15,0xf6c75c);
  this.box(this.room,door+.5,.025,d+.22,1.2,.08,.5,0xe0c158);
  // Worklight and service pipe on rear wall.
  this.box(this.room,w/2,2.48,.03,Math.min(2.2,w-.5),.18,.14,0x26323c);
  this.box(this.room,w/2,2.48,.12,Math.min(2.02,w-.6),.11,.035,0xe3eceb);
  this.box(this.room,w/2,2.14,.06,w-.2,.055,.08,0x8e9ea9,.2);
  this.box(this.room,.02,2.14,d/2,.08,.055,d-.1,0x8e9ea9,.2);
  const label=document.createElement('canvas');label.width=512;label.height=128;
  const ctx=label.getContext('2d');if(ctx){ctx.fillStyle='#202e39';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#c4a75d';ctx.lineWidth=5;ctx.strokeRect(4,4,504,120);ctx.fillStyle='#ffdb85';ctx.font='bold 40px sans-serif';ctx.textAlign='center';ctx.fillText('BACKSTAGE  /  EMPTIES',256,78);
   const tex=new THREE.CanvasTexture(label);tex.colorSpace=THREE.SRGBColorSpace;const mat=new THREE.MeshBasicMaterial({map:tex});this.ownMaterials.add(mat);const geo=new THREE.PlaneGeometry(2.8,.7);this.ownGeometries.add(geo);const m=new THREE.Mesh(geo,mat);m.position.set(w/2,1.66,.019);this.room.add(m);
  }
 }
 private clearOwn(group:THREE.Group){for(const c of [...group.children]){group.remove(c);if(c instanceof THREE.Mesh||c instanceof THREE.LineSegments){c.geometry.dispose();if(c.userData.own)(c.material as THREE.Material).dispose();}}}
 private pose(p:Placed){const [w,d,h]=footprint(p.kind,p.rot);return {x:p.x+w/2,y:p.y+h/2,z:p.z+d/2,w,d,h};}
 set(run:Run,choice:Candidate|null){
  if(this.lastRun!==run){
   for(const c of this.cases.children)if(c instanceof THREE.Mesh&&c.userData.own){c.geometry.dispose();(c.material as THREE.Material).dispose();}this.cases.clear();this.clearOwn(this.picks);
   for(const p of run.placed){const v=this.pose(p),o=instantiateEquipment(CASES[p.kind].asset,true);o.position.set(v.x,v.y,v.z);o.rotation.y=p.rot*Math.PI*.5;this.cases.add(o);
    if(firstOut(this.shift,p.kind)){const m=new THREE.Mesh(new THREE.BoxGeometry(v.w*.65,.045,v.d*.14),new THREE.MeshBasicMaterial({color:0xffd06a}));m.position.set(v.x,p.y+v.h+.03,v.z);m.userData.own=true;this.cases.add(m);}
   }
   for(let z=0;z<this.shift.d;z++)for(let x=0;x<this.shift.w;x++){
    const proxy=new THREE.Mesh(new THREE.PlaneGeometry(.99,.99),this.pickMaterial);proxy.rotation.x=-Math.PI/2;proxy.position.set(x+.5,cellHeight(run,x,z)+.035,z+.5);proxy.userData={x,z};this.picks.add(proxy);
   }
   this.lastRun=run;
  }
  this.clearOwn(this.ghost);
  if(choice){const p=choice.item,v=this.pose(p),preview=new THREE.Mesh(new THREE.BoxGeometry(v.w*.97,v.h*.96,v.d*.97),choice.issue?this.invalid:this.normal);preview.position.set(v.x,v.y,v.z);this.ghost.add(preview);
   const outline=new THREE.BoxGeometry(v.w,v.h,v.d),edges=new THREE.EdgesGeometry(outline);outline.dispose();const edge=new THREE.LineSegments(edges,new THREE.LineBasicMaterial({color:choice.issue?0xff735b:0xb7ffe2}));edge.position.copy(preview.position);edge.userData.own=true;this.ghost.add(edge);}
  this.render();
 }
 private resize(){const parent=this.canvas.parentElement;if(!parent||this.destroyed)return;this.width=Math.max(1,parent.clientWidth);this.height=Math.max(1,parent.clientHeight);this.renderer.setSize(this.width,this.height,false);this.fit();}
 private fit(){const {w,d}=this.shift,aspect=this.width/this.height,span=Math.max(w,d);const half=span*(this.topView?.60:.78);this.camera.left=-half*Math.max(1,aspect);this.camera.right=half*Math.max(1,aspect);this.camera.top=half/Math.min(1,aspect);this.camera.bottom=-half/Math.min(1,aspect);
  this.camera.position.set(w/2+(this.topView?0:7.5),this.topView?15:9,d/2+(this.topView?.01:10));this.camera.lookAt(w/2,.6,d/2);this.camera.updateProjectionMatrix();this.render();}
 setTop(top:boolean){this.topView=top;this.fit();}
 private pick=(e:PointerEvent)=>{const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;this.ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),this.camera);const hit=this.ray.intersectObjects(this.picks.children,false)[0];if(hit)this.onPick(hit.object.userData.x,hit.object.userData.z);};
 private render(){if(!this.destroyed)this.renderer.render(this.scene,this.camera);}
 destroy(){this.destroyed=true;this.observer.disconnect();this.canvas.removeEventListener('pointerup',this.pick);this.clearOwn(this.picks);this.clearOwn(this.ghost);for(const c of this.cases.children)if(c instanceof THREE.Mesh&&c.userData.own){c.geometry.dispose();(c.material as THREE.Material).dispose();}this.cases.clear();for(const m of this.ownMaterials){if(m instanceof THREE.MeshBasicMaterial)m.map?.dispose();m.dispose();}for(const g of this.ownGeometries)g.dispose();this.normal.dispose();this.invalid.dispose();this.pickMaterial.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.canvas.remove();}
}
