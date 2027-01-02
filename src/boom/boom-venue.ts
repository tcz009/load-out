import * as T from 'three';
import {addBox} from '../forklift/forklift-rigs';
import {PUBLIC_BASE_URL} from '../assets/public-base';
import {siteSurface} from '../barrier/working-site-visuals';
import {createStagePerformers,type StagePerformer} from '../festival/stage-performers';
import {fuse,paintedMaterial} from '../plant/fuse';
import {compactPlantProp,disposePlantTree,loadPlantArt} from '../plant/native-plant';
import {grassTexture,nightSky,woodland} from '../render/event-scenery';
import {raverCrowd} from '../render/raver-crowd';
import {LampRig,beamMaterial,discTexture,glow,words} from '../scissor/focus-venue';
import {blueprintKitAsset} from '../truss/kit-bench';
import {BOOM} from './boom-motion';
import {BALLAST,BAY,BOX,FIELD,LAMPS,PA,ROOF,STAGE,STEPS,TOWER,TRUSSES,WASHES,lampById,lampSpot,plugAt,plugThumb,type BlockKind,type Lamp,type Park,type ShiftPlan} from './boom-plan';
/** The field, the stage and its roof for Roof Lamps: approved kit art only,
 * fused or instanced so a phone can carry it. Footprints come from boom-plan. */
const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z),clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n)),lerp=(a:number,b:number,u:number)=>a+(b-a)*u;
const kit=(id:string)=>blueprintKitAsset('models/'+id+'.glb'),fest=(id:string)=>PUBLIC_BASE_URL+'assets/festival-kit/models/'+id+'.glb';
const URLS={truss:fest('festival-truss-4m'),rafter:fest('festival-roof-rafter'),panel:fest('festival-roof-panel'),scrim:fest('festival-roof-scrim'),head:fest('festival-tower-head'),node:fest('festival-square-node'),array:fest('festival-line-array'),sub:fest('festival-subwoofer'),ballast:fest('festival-ballast'),rail:fest('festival-guardrail'),desk:fest('festival-foh-tower'),gen:fest('power-generator-trailer'),cabin:fest('crew-office-cabin'),bass:fest('band-bass-stack'),combo:fest('band-guitar-combo'),wedge:fest('band-wedge'),guitar:fest('band-guitar'),bassist:fest('band-bass'),mic:fest('band-boom-mic'),lamp:kit('light-profile-static'),wash:kit('light-moving-wash'),light:kit('site-tower-light'),peds:kit('pedestrian-barrier-stillage'),barrier:kit('pit-straight-1m'),flight:kit('foh-sound-desk-case'),trunk:kit('signal-audio-trunk')} as const;
type Shape={p:Float32Array;n:Float32Array};
type ArtId=keyof typeof URLS;export type RoofArt=Record<ArtId,T.Group>;
/** A few at a time: a phone on a weak signal does better than with all of them at once. */
export async function loadRoofArt():Promise<RoofArt>{const ids=Object.keys(URLS) as ArtId[],out={} as RoofArt;let i=0;await Promise.all(Array.from({length:6},async()=>{while(i<ids.length){const id=ids[i++];out[id]=await loadPlantArt(URLS[id]);}}));return out;}
const DAY={top:new T.Color(0x4f93d6),low:new T.Color(0xcfe3f2),fog:new T.Color(0xc4d9e6)},DUSK={top:new T.Color(0x23406f),low:new T.Color(0xf0a267),fog:new T.Color(0x9b7f78)},NIGHT={top:new T.Color(0x060b1c),low:new T.Color(0x1a2342),fog:new T.Color(0x0d1428)};
/** Three skies in one line: 0 is bright day, 0.6 is sunset, 1 is dark. */
function skyAt(k:'top'|'low'|'fog',n:number,out:T.Color){return n<.6?out.lerpColors(DAY[k],DUSK[k],n/.6):out.lerpColors(DUSK[k],NIGHT[k],(n-.6)/.4);}
/** People in the finale: one on each lamp's mark. */
const CAST:readonly Pick<StagePerformer,'act'|'name'|'look'|'instrument'>[]=[
 {act:'front',name:'Singer',look:{skin:0x915c3e,hair:0x1d1715,top:0xf2b632,sleeve:0xf2b632,trousers:0x1b1d27,boots:0xf1ede2,shirt:0xf6f1e4,style:'curls'}},
 {act:'guitar',name:'Guitarist',instrument:'band-guitar',look:{skin:0xe1ac85,hair:0x5a3323,top:0xa3283c,sleeve:0xe1ac85,trousers:0x2c3c58,boots:0x3a2a22,hat:0x17171b,style:'long'}},
 {act:'bass',name:'Bass player',instrument:'band-bass',look:{skin:0xab7958,hair:0xe9d9a6,top:0x17a398,sleeve:0x17a398,trousers:0x47306b,boots:0x15161b,style:'crop'}},
 {act:'front',name:'Second singer',look:{skin:0xd9a57f,hair:0x6b2e1e,top:0xe85d9b,sleeve:0xe85d9b,trousers:0x22242e,boots:0xf1ede2,style:'long'}},
 {act:'guitar',name:'Second guitarist',instrument:'band-guitar',look:{skin:0x7a4b31,hair:0x15110f,top:0x3f7fd6,sleeve:0x3f7fd6,trousers:0x20232b,boots:0x15161b,style:'crop'}},
 {act:'front',name:'Backing singer',look:{skin:0xc68e65,hair:0x2b1f1a,top:0xefe4cc,sleeve:0xefe4cc,trousers:0x34506e,boots:0x6b3f26,hat:0xefe4cc,style:'curls'}},
];
export class RoofVenue{
 readonly root=new T.Group();readonly lamps=new Map<number,LampRig>();readonly sun=new T.DirectionalLight(0xfff1d8,3);private hemi=new T.HemisphereLight(0xdfeeff,0x6f7a52,1.5);private stageLight=new T.PointLight(0xffc890,0,16,1.6);
 private sky:T.Mesh<T.SphereGeometry,T.ShaderMaterial>;private stars=nightSky(9,85);private fog=new T.Fog(0xc4d9e6,34,120);private bits:{dispose():void}[]=[];private paint=paintedMaterial();/** black lamps against black cloth need a little light of their own */private black=Object.assign(paintedMaterial(.5,.2),{emissive:new T.Color(0x0e1419)});private blocks=new Map<BlockKind,T.InstancedMesh[]>();
 private shiftBits=new T.Group();private marks=new Map<number,T.Group>();private bay=new T.Group();private parks:T.Group[]=[];private ring:T.Mesh;private bull:T.Mesh;private ghost=new T.Group();private ghostPaint=new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.9,depthTest:true,toneMapped:false,fog:false});private washes:{cone:T.Mesh;pool:T.Mesh}[]=[];
 private players:ReturnType<typeof createStagePerformers>|null=null;private crowds:ReturnType<typeof raverCrowd>[]=[];private playing='';/** 0 by day, 1 for the show. */level=0;private stage=new T.Group();private skin=new T.Group();private wires=new Map<number,{plugged:T.Object3D;loose:T.Object3D;bond:T.Object3D;end:T.Object3D;/** the loose lead hanging, and where it is with the plug in */hang:Shape;home:Shape;wire:T.Mesh;at:number}>();private homes=new Map<number,T.Vector3>();
 /** Left and right front tower with its speakers. */private wings=[0,1].map(()=>({group:new T.Group(),paint:Object.assign(paintedMaterial(),{transparent:true,depthWrite:false}),show:1}));
 constructor(private scene:T.Scene,private art:RoofArt){
  scene.add(this.root,this.hemi,this.sun,this.sun.target,this.stageLight);scene.fog=this.fog;this.stageLight.position.set(0,5.4,-5);
  this.sun.castShadow=true;Object.assign(this.sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:46});this.sun.shadow.mapSize.set(1536,1536);this.sun.shadow.normalBias=.035;this.sun.shadow.bias=-.0004;
  this.sky=new T.Mesh(new T.SphereGeometry(105,24,14),new T.ShaderMaterial({uniforms:{top:{value:new T.Color()},low:{value:new T.Color()}},side:T.BackSide,depthWrite:false,fog:false,vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top;uniform vec3 low;varying float h;void main(){gl_FragColor=vec4(mix(low,top,smoothstep(-.02,.55,h)),1.);\n#include <colorspace_fragment>\n}'}));this.sky.renderOrder=-10;this.sky.frustumCulled=false;this.root.add(this.sky,this.stars.points);this.bits.push(...this.stars.owned);
  const grass=grassTexture(41,17,17),ground=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({map:grass,color:0xe4ecd6,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;this.root.add(ground);
  const trees=woodland(46,44,77);trees.group.position.z=4;this.root.add(trees.group);this.bits.push(...trees.owned);
  const fixed=new T.Group(),steel=new T.Group(),skin=this.skin,put=this.put;
  // ---- ground: a trackway from the gate to the stage, and hard standing by the bay
  const track=(x:number,z:number,w:number,d:number,tint=0xffffff)=>{const t=siteSurface('track');t.repeat.set(w/2.4,d/2.4);this.bits.push(t);const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,color:tint,roughness:.97,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.rotation.x=-Math.PI/2;m.position.set(x,.008,z);m.receiveShadow=true;this.root.add(m);};
  track(11.6,13.8,5,12.4);track(11.6,3.2,5,8.8);track(1.55,3.2,15.1,8.8,0xf2f4f0);track(10.2,-6,4.6,9.6,0xf2f4f0);
  for(let i=0;i<15;i++){const z=FIELD.z0+1.1+i*2.2;fixed.add(put('rail',FIELD.x0-.1,0,z,Math.PI/2),put('rail',FIELD.x1+.1,0,z,-Math.PI/2));}for(let i=0;i<14;i++)fixed.add(put('rail',FIELD.x0+1.1+i*2.2,0,FIELD.z1+.1),put('rail',FIELD.x0+1.1+i*2.2,0,FIELD.z0-.1));
  // ---- stage
  const sw=STAGE.x*2,sd=STAGE.z1-STAGE.z0,sz=(STAGE.z0+STAGE.z1)/2,wood=siteSurface('deck');wood.repeat.set(6,3);this.bits.push(wood);const deck=new T.Mesh(new T.BoxGeometry(sw,.12,sd),new T.MeshStandardMaterial({map:wood,color:0x9aa1a9,roughness:.8}));deck.position.set(0,STAGE.y-.06,sz);deck.receiveShadow=deck.castShadow=true;this.root.add(deck);
  addBox(this.stage,[sw-.1,STAGE.y-.12,sd-.1],[0,(STAGE.y-.12)/2,sz],'#171c22',{rough:.95});for(let x=-STAGE.x+1;x<STAGE.x;x+=2)addBox(this.stage,[.05,STAGE.y-.12,.03],[x,(STAGE.y-.12)/2,STAGE.z1-.035],'#59626c',{metal:.5});addBox(this.stage,[sw,.03,.05],[0,STAGE.y+.004,STAGE.z1-.05],'#e9edf2');
  for(let i=0;i<5;i++)addBox(this.stage,[STEPS.hx*2,.26*(i+1),STEPS.hz*2/5],[STEPS.x,.13*(i+1),STEPS.z+STEPS.hz-STEPS.hz/5-i*STEPS.hz*2/5],'#3a4149',{metal:.3});
  for(const [id,x,z] of [['bass',-4.6,-8.1],['combo',-1,-8.15],['combo',1.95,-8.15],['combo',2.65,-8.15]] as const)this.stage.add(put(id,x,STAGE.y,z));for(const x of [-3,.2,3])this.stage.add(put('wedge',x,STAGE.y,-3.05,Math.PI));
  // ---- roof: towers, three trusses, rafters, skin, black cloths, speakers
  for(const x of [-ROOF.tower,ROOF.tower])for(const z of [TRUSSES.front.z,TRUSSES.back.z]){const to=z===TRUSSES.front.z?this.wings[x<0?0:1].group:steel;for(let i=0;i<2;i++){const g=art.truss.clone(true),o=new T.Group();g.position.y=-.445;g.rotation.set(0,0,0);o.add(g);o.rotation.z=Math.PI/2;o.scale.x=3.74/4.06;o.position.set(x,1.87+i*3.74,z);to.add(o);}addBox(steel,[1.05,.08,1.05],[x,.04,z],'#8b949d',{metal:.5});steel.add(put('ballast',Math.sign(x)*BALLAST.x,0,z===TRUSSES.front.z?BALLAST.z:BALLAST.back,Math.PI/2));}
  for(const t of ['front','middle','back'] as const)for(let i=0;i<3;i++){const g=art.truss.clone(true);g.position.set((i-1)*4.06,TRUSSES[t].bottom,TRUSSES[t].z);steel.add(g);}
  for(const x of [-ROOF.tower,ROOF.tower])for(const z of [-3.6,-7]){const g=put('rafter',x,ROOF.rafter,z,Math.PI/2,.84,1,.95);steel.add(g);}
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)skin.add(put('panel',(i-1.5)*3.62,ROOF.skin,-1.75-j*3.2-.9,0,.92,1,.97));
  for(const x of [-7.25,7.25])addBox(skin,[.06,.34,9.8],[x,ROOF.skin+.03,-5.85],'#2b3b55');addBox(skin,[14.56,.34,.06],[0,ROOF.skin+.03,-.98],'#2b3b55');
  for(let i=0;i<3;i++)for(let j=0;j<2;j++)steel.add(put('scrim',(i-1)*4,STAGE.y+j*2.66,-9.08,0,1.01,.89,1));for(const x of [-1,1])for(let j=0;j<2;j++)steel.add(put('scrim',x*6.18,STAGE.y+j*2.66,-7,Math.PI/2,.72,.89,1));
  for(const s of [-1,1]){const to=this.wings[s<0?0:1].group;addBox(to,[1.7,.16,.16],[s*7.5,6.78,PA.z],'#4b545e',{metal:.5});addBox(to,[.05,.22,.05],[s*PA.x,6.6,PA.z],'#23282e');for(let i=0;i<6;i++){const g=put('array',s*PA.x,6.03-i*.462,PA.z+.02*i*i*.18,0);g.rotation.x=.018*i*i*.5;to.add(g);}}
  const desk=new T.Group();desk.add(put('desk',TOWER.x,0,TOWER.z,Math.PI));
  for(const g of [fixed,steel,skin,desk,this.stage,...this.wings.map(w=>w.group)]){this.root.add(g);this.solid(g);}
  // ---- painted ground: the bay, and room for this shift's stopping places
  this.box(this.bay,BAY,'#47d07c');this.root.add(this.bay,this.shiftBits);
  // ---- lamps, their marks and the washes
  const disc=discTexture();this.bits.push(disc);
  for(const l of LAMPS){const rig=new LampRig(l,art.lamp,disc,this.root,STAGE);this.lamps.set(l.id,rig);this.trim(rig);
   const m=new T.Group();for(const a of [Math.PI/4,-Math.PI/4]){const q=addBox(m,[.52,.008,.075],[l.mark.x,STAGE.y+.008,l.mark.z],'#ffffff');q.rotation.y=a;}this.solid(m);m.traverse(o=>{o.castShadow=false;});const n=words(String(l.id),'#ffffff');this.bits.push(n);const k=new T.Mesh(new T.PlaneGeometry(.5,.25),new T.MeshBasicMaterial({map:n,transparent:true,depthWrite:false}));k.rotation.x=-Math.PI/2;k.position.set(l.mark.x,STAGE.y+.012,l.mark.z+.42);m.add(k);this.marks.set(l.id,m);this.root.add(m);this.cables(l);}
  const wash=new T.Group();for(const q of WASHES){const t=TRUSSES[q.truss],g=art.wash.clone(true);g.position.set(q.x,t.bottom-.2,t.z);g.rotation.y=Math.PI;wash.add(g);const c=new T.Mesh(new T.CylinderGeometry(.05,1,1,20,1,true),beamMaterial(q.color)),from=V(q.x,t.bottom-.3,t.z),to=V(q.x*.62,STAGE.y+.02,-5.6),dir=from.clone().sub(to),len=dir.length();c.position.copy(from).lerp(to,.5);c.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());c.scale.set(1.4,len,1.4);c.visible=false;c.renderOrder=5;
   const f=new T.Mesh(new T.PlaneGeometry(4.2,3.2),new T.MeshBasicMaterial({map:disc,color:q.color,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false}));f.rotation.x=-Math.PI/2;f.position.copy(to);f.visible=false;f.renderOrder=3;this.root.add(c,f);this.washes.push({cone:c,pool:f});}
  this.root.add(wash);this.solid(wash);
  const tape=()=>new T.MeshBasicMaterial({color:0xffce49,transparent:true,opacity:.95,depthWrite:false,toneMapped:false,fog:false});this.ring=new T.Mesh(new T.RingGeometry(.93,1,56),tape());this.bull=new T.Mesh(new T.RingGeometry(.86,1,40),tape());for(const m of [this.ring,this.bull]){m.rotation.x=-Math.PI/2;m.renderOrder=6;m.visible=false;this.root.add(m);}
  // ---- an open frame where the basket has to go
  {const {hx,hz,rail}=BOOM.basket,g=new T.Group(),bar=(w:number,h:number,d:number,x:number,y:number,z:number)=>addBox(g,[w,h,d],[x,y,z],'#ffffff');for(const y of [0,rail]){for(const s of [-1,1]){bar(hx*2+.05,.05,.05,0,y,s*hz);bar(.05,.05,hz*2,s*hx,y,0);}}for(const x of [-1,1])for(const z of [-1,1])bar(.05,rail,.05,x*hx,rail/2,z*hz);
   compactPlantProp(g,true);g.traverse(o=>{if(o instanceof T.Mesh){(o.material as T.Material).dispose();o.material=this.ghostPaint;o.renderOrder=7;}});this.ghost.add(g);this.ghost.visible=false;this.root.add(this.ghost);}
  // ---- things on the field: one instanced set for each kind
  const kinds:Record<BlockKind,()=>T.Object3D[]>={case:()=>[put('flight',0,0,0),put('flight',0,.472,0)],low:()=>[put('flight',0,0,0)],sub:()=>[put('sub',0,0,0),put('sub',0,.81,0)],peds:()=>[put('peds',0,0,0)],gen:()=>[put('gen',0,0,0)],light:()=>[put('light',0,0,0)],cabin:()=>[put('cabin',0,0,0)],barrier:()=>[put('barrier',0,0,0)],
   truss:()=>{const b=new T.Group();for(const x of [-1.4,1.4])addBox(b,[.12,.1,.88],[x,.05,0],'#8a6a45');return [b,put('truss',0,.1,0)];}};
  for(const k of Object.keys(kinds) as BlockKind[]){const g=new T.Group();g.add(...kinds[k]());this.solid(g);this.blocks.set(k,[...g.children].map(o=>{const m=o as T.Mesh,i=new T.InstancedMesh(m.geometry,m.material as T.Material,k==='barrier'?16:8);i.castShadow=i.receiveShadow=true;i.frustumCulled=false;i.count=0;this.root.add(i);return i;}));}
  this.light(0);
 }
 /** The lamp's own power lead, in and out, and the safety wire over the truss. */
 private cables(l:Lamp){
  const y=TRUSSES[l.truss].bottom,black=new T.MeshStandardMaterial({color:0x14171b,roughness:.7}),wire=new T.MeshStandardMaterial({color:0xd5dbe0,roughness:.35,metalness:.4}),tube=(pts:T.Vector3[],r:number,m:T.Material)=>{const o=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,r,6),m);this.root.add(o);return o;};
  const plugged=tube([V(l.x-.42,y+.02,l.z),V(l.x-.33,y-.16,l.z+.03),V(l.x-.27,y-.27,l.z+.07),V(l.x-.16,y-.24,l.z+.08)],.013,black),loose=new T.Group(),line=tube([V(l.x-.42,y+.02,l.z),V(l.x-.44,y-.22,l.z+.07),V(l.x-.4,y-.35,l.z+.14)],.013,black),shape=(m:T.Mesh):Shape=>({p:(m.geometry.getAttribute('position').array as Float32Array).slice(),n:(m.geometry.getAttribute('normal').array as Float32Array).slice()});line.frustumCulled=false;loose.add(line);const end=new T.Mesh(new T.CylinderGeometry(.026,.022,.1,10),new T.MeshStandardMaterial({color:0x2f8fe0,roughness:.5}));this.seat(l,end,0);loose.add(end);this.root.add(loose);
  const bond=tube([V(l.x+.03,y-.06,l.z),V(l.x+.12,y-.02,l.z+.03),V(l.x+.13,y+.1,l.z+.02),V(l.x+.05,y+.14,l.z)],.006,wire);this.wires.set(l.id,{plugged,loose,bond,end,hang:shape(line),home:shape(plugged),wire:line,at:0});this.homes.set(l.id,this.lamps.get(l.id)!.pan.position.clone());
 }
 /** How a lamp looks: `hung` 0 is off the truss, stood in the basket, 1 is on its hook; `from` is where it is while it is off; `power` says whether its lead is in. */
 fit(id:number,hung:number,power:boolean,from:T.Vector3|null,lead=0){this.bring(this.lamps.get(id)!.lamp as Lamp,lead);const l=this.lamps.get(id)!,w=this.wires.get(id)!;l.pan.visible=!!from||hung>.02;w.plugged.visible=hung>=1&&power;w.loose.visible=!(hung>=1&&power);w.bond.visible=hung>=1;const h=this.homes.get(id)!;l.pan.position.copy(from&&hung<1?from:h);}
 /** Its hook, where it hangs. */
 hook(id:number){return this.homes.get(id)!;}
 /** Bring the loose lead up to the lamp: `n` 0 hangs free, 1 is home. */
 private bring(l:Lamp,n:number){
  const w=this.wires.get(l.id)!,e=n*n*(3-2*n);if(e===w.at)return;w.at=e;
  for(const [k,a,b] of [['position',w.hang.p,w.home.p],['normal',w.hang.n,w.home.n]] as const){const t=w.wire.geometry.getAttribute(k),q=t.array as Float32Array;for(let i=0;i<q.length;i++)q[i]=a[i]+(b[i]-a[i])*e;t.needsUpdate=true;}
  this.seat(l,w.end,e);
 }
 /** The plug sits on the end of its lead and turns up into the lamp. */
 private seat(l:Lamp,end:T.Object3D,e:number){const q=plugAt(l,e);end.rotation.z=q.turn;end.position.set(q.x,q.y,q.z);}
 /** Where a hand holds the loose plug. */
 plug(id:number){return this.wires.get(id)!.end.position;}
 plugPath(id:number){const l=lampById(id);return [0,.5,1].map(e=>{const q=plugAt(l,e);return V(q.x,q.y,q.z);});}
 /** And which way a thumb lies along it: up while it hangs, towards the lamp once it is home. */
 plugWay(id:number){return V(...plugThumb(this.wires.get(id)!.end.rotation.z));}
 /** A front tower that stands between the player and the basket goes see-through; it can still be touched. */
 see(side:0|1,clear:boolean,dt:number){const w=this.wings[side],m=w.group.children[0] as T.Mesh;w.show+=((clear?.13:1)-w.show)*Math.min(1,dt*7);const solid=w.show>.97;m.material=solid?this.paint:w.paint;w.paint.opacity=w.show;m.renderOrder=solid?0:8;}
 /** The roof comes off for the view from above. */
 lid(on:boolean){this.skin.visible=on;}
 private put=(id:ArtId,x:number,y:number,z:number,yaw=0,sx=1,sy=1,sz=1)=>{const g=this.art[id].clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(V(0,0,0)),o=new T.Group();g.position.set(g.position.x-c.x,g.position.y-b.min.y,g.position.z-c.z);o.add(g);o.position.set(x,y,z);o.rotation.y=yaw;o.scale.set(sx,sy,sz);return o;};
 /** The lamp's many small parts become one for the yoke and one for the body; the lens keeps its glow. */
 private trim(l:LampRig){for(const g of [l.pan.children[0],l.tilt.children[0]]){const glass=g.children.filter(o=>((o as T.Mesh).material as T.MeshStandardMaterial).roughness===.3);glass.forEach(o=>{o.removeFromParent();o.castShadow=false;});if(g.children.length)fuse(g,this.black);if(glass.length)g.add(...glass);}}
 /** One draw for plainly coloured things; one for each material when there is a picture on it. */
 private solid(g:T.Object3D){
  const plain=new T.Group(),rest=new T.Group();g.updateMatrixWorld(true);const list:T.Mesh[]=[];g.traverse(o=>{if(o instanceof T.Mesh)list.push(o);});const back=g.matrixWorld.clone().invert();
  for(const m of list){const t=m.material as T.MeshStandardMaterial,to=Array.isArray(m.material)||!t.map&&!t.transparent?plain:rest,q=m.clone(false);q.matrixAutoUpdate=true;back.clone().multiply(m.matrixWorld).decompose(q.position,q.quaternion,q.scale);to.add(q);}
  g.clear();if(plain.children.length){const keep=fuseCopy(plain,this.paint);g.add(keep);}if(rest.children.length){compactPlantProp(rest,false);for(const m of [...rest.children])g.add(m);}g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 }
 /** A painted outline the folded machine fits in, with an arrow to the front. */
 private box(g:T.Group,m:{x:number;z:number;heading:number},color:string,arrow=true){
  const q=new T.Group(),{w,d,mid}=BOX;for(const [x,z,bw,bd] of [[0,mid-d/2,w,.09],[0,mid+d/2,w,.09],[-w/2,mid,.09,d],[w/2,mid,.09,d]])addBox(q,[bw,.012,bd],[x,.02,z],color);if(arrow)for(const s of [-1,1]){const a=addBox(q,[.1,.012,.75],[s*.24,.021,mid+.5],color);a.rotation.y=-s*.7;}this.solid(q);q.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});q.position.set(m.x,0,m.z);q.rotation.y=m.heading;g.add(q);
 }
 /** Put this shift's things out and paint its marks. */
 layout(shift:ShiftPlan){
  const n=new Map<BlockKind,number>(),m=new T.Matrix4();for(const b of shift.blocks){const i=n.get(b.kind)??0;n.set(b.kind,i+1);m.makeRotationY(b.yaw??0);m.setPosition(b.x,0,b.z);for(const s of this.blocks.get(b.kind)!)s.setMatrixAt(i,m);}
  for(const [k,list] of this.blocks)for(const s of list){s.count=n.get(k)??0;s.visible=s.count>0;s.instanceMatrix.needsUpdate=true;}
  for(const c of [...this.shiftBits.children]){c.removeFromParent();c.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});}this.parks=shift.parks.map(p=>{const g=new T.Group();this.box(g,p,'#ffce49',!p.both);this.shiftBits.add(g);return g;});
  if(shift.walk){const w=shift.walk,g=new T.Group(),len=Math.hypot(w.to.x-w.from.x,w.to.z-w.from.z);for(const s of [-1,1])addBox(g,[.09,.012,len+1],[s*.6,.022,0],'#f0f3f6');for(let z=-len/2;z<len/2;z+=.9)addBox(g,[.86,.01,.42],[0,.02,z+.45],'#4aa873');this.solid(g);g.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false;});g.position.set((w.from.x+w.to.x)/2,0,(w.from.z+w.to.z)/2);g.rotation.y=Math.atan2(w.to.x-w.from.x,w.to.z-w.from.z);this.shiftBits.add(g);}
  // A loom drops from the truss with a slack curl at the end, tied every metre.
  for(const c of shift.looms){const g=new T.Group(),top=TRUSSES.front.bottom+.06,pts=[V(c.x,top+.3,-1.56),V(c.x,top+.12,c.z-.12),V(c.x,top-.35,c.z)];for(let y=top-1;y>c.low+.5;y-=.8)pts.push(V(c.x+Math.sin(y*2.1)*.018,y,c.z));pts.push(V(c.x+.02,c.low+.3,c.z),V(c.x,c.low+.06,c.z+.02));const cable=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),44,.05,7),new T.MeshStandardMaterial({color:0x15181d,roughness:.7}));g.add(cable);for(let y=c.low+.4;y<top-.4;y+=.9)addBox(g,[.13,.07,.13],[c.x+Math.sin(y*2.1)*.018,y,c.z],'#ff8a2b');this.solid(g);this.shiftBits.add(g);}
 }
 /** Which stopping place, stage mark and basket frame are live. */
 target(shift:ShiftPlan,park:Park|null,lamp:Lamp|null,frame:'off'|'go'|'good',time:number,still:boolean){
  this.parks.forEach((g,i)=>g.visible=shift.parks[i]===park);for(const [n,g] of this.marks)g.visible=shift.lamps.includes(n)&&this.playing==='';this.ghost.visible=frame!=='off'&&!!lamp;
  if(lamp&&this.ghost.visible){const s=lampSpot(lamp);this.ghost.position.set(s.x,s.floor,s.z);this.ghost.rotation.y=s.heading;this.ghostPaint.color.set(frame==='good'?0x5df08a:0xffce49);this.ghostPaint.opacity=frame==='good'?.55:still?.85:.62+.3*Math.sin(time*4);}
 }
 rings(l:Lamp|null,shift:ShiftPlan,miss:number,time:number,still:boolean){this.ring.visible=this.bull.visible=!!l;if(!l)return;const good=miss<=shift.spot,ok=miss<=shift.ring,c=good?0x5df08a:ok?0xffce49:0xff8a5c;for(const [m,r,y] of [[this.ring,shift.ring,.02],[this.bull,shift.spot,.024]] as const){m.position.set(l.mark.x,l.deck+y,l.mark.z);const k=still?1:1+.03*Math.sin(time*5);m.scale.set(r*k,r*k,1);(m.material as T.MeshBasicMaterial).color.set(c);}}
 /** 0 bright day, 0.6 sunset, 1 dark. */
 light(n:number){
  n=clamp(n,0,1);this.level=n;const u=this.sky.material.uniforms;skyAt('top',n,u.top.value);skyAt('low',n,u.low.value);skyAt('fog',n,this.fog.color);const day=clamp(1-n/.6,0,1),dark=clamp((n-.6)/.4,0,1);
  this.sun.color.setRGB(1,lerp(.62,.94,day),lerp(.36,.84,day));this.sun.intensity=lerp(1.9,3.1,day)*(1-dark*.985);this.hemi.intensity=lerp(1.15,1.5,day)*(1-dark*.72);this.hemi.color.setRGB(lerp(.72,.88,day),lerp(.7,.93,day),1);this.sun.shadow.autoUpdate=dark<.8;this.stars.points.visible=dark>.2;this.stars.mat.opacity=clamp((dark-.2)*1.3,0,1);
  this.fog.near=lerp(34,22,dark);this.fog.far=lerp(125,85,dark);
 }
 get darkness(){return this.level;}
 wash(level:number){this.washes.forEach((w,i)=>{const o=clamp(level*this.washes.length*.6-i*.6,0,1);w.cone.visible=w.pool.visible=o>.01;glow(w.cone,.46*o);(w.pool.material as T.MeshBasicMaterial).opacity=.34*o;});this.stageLight.intensity=level*26;}
 /** Evening: a player on the mark of every lamp that is fixed, and the field full of people. */
 show(ids:readonly number[]){
  const key=ids.join();if(key===this.playing)return;this.playing=key;for(const c of this.crowds)c.group.visible=ids.length>0;this.players?.group.removeFromParent();for(const o of this.players?.owned??[])o.dispose();this.players=null;const on=ids.length>0;this.shiftBits.visible=!on;this.bay.visible=!on;
  for(const [k,list] of this.blocks)for(const s of list)if(on)s.visible=k==='barrier';else s.visible=s.count>0;if(!on)return;
  this.players=createStagePerformers(ids.map(id=>{const l=LAMPS[id-1];return {...CAST[id-1],at:[l.mark.x,STAGE.y,l.mark.z-.05] as const};}));this.players.equip(id=>{const g=this.art[id==='band-bass'?'bassist':'guitar'].clone(true);return g;});this.root.add(this.players.group);
  if(!this.crowds.length)for(let k=0;k<2;k++){const people:{position:T.Vector3;seated:boolean}[]=[];for(let row=0;row<9;row++)for(let i=0;i<20;i++)if((row+i)%2===k){const a=Math.sin(row*127.1+i*311.7)*43758.5,q=a-Math.floor(a);people.push({position:V(-10.4+i*1.08+(q-.5)*.5,0,2.6+row*1.02+(q*7%1-.5)*.4),seated:false});}const c=raverCrowd(people,31+k);c.reveal(1);this.crowds.push(c);this.root.add(c.group);this.bits.push(...c.owned);}
 }
 dance(time:number,level:number,still:boolean){this.players?.pose(time,still);this.crowds.forEach((c,i)=>{c.group.position.y=still?0:Math.max(0,Math.sin(time*7.2+i*Math.PI))*.07*level;});}
 follow(x:number,z:number){this.sun.target.position.set(x,2,z);this.sun.position.set(x+9-this.level*2,20-this.level*12,z+15);}
 dispose(){for(const o of this.players?.owned??[])o.dispose();for(const list of this.blocks.values())for(const m of list)m.dispose();for(const l of this.lamps.values())l.spot.dispose();this.sun.shadow.dispose();disposePlantTree(this.root);for(const g of Object.values(this.art))disposePlantTree(g);for(const o of this.bits)o.dispose();this.paint.dispose();this.black.dispose();this.ghostPaint.dispose();for(const w of this.wings)w.paint.dispose();}
}
/** Like fuse, but the shapes belong to the loaded art and are left alone. */
function fuseCopy(g:T.Object3D,paint:T.Material){const copy=new T.Group();copy.add(...[...g.children].map(o=>{const m=o as T.Mesh;m.geometry=m.geometry.clone();return m;}));return fuse(copy,paint);}
