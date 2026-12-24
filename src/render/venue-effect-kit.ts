/** Cosmetic game presentation. Effects are attached to placed fixture origins,
 * bounded by the virtual venue and never used for structural/safety simulation. */
import * as T from 'three';

export const VENUE_EFFECT_IDS=[
 'prolight-mirror-ball','prolight-pinspot','prolight-led-starcloth','prolight-uv-bar',
 'prolight-gobo-projector','prolight-battery-uplight','prolight-led-tape',
 'prolight-confetti-unit','prolight-co2-plume',
] as const;
export type VenueEffectId=typeof VENUE_EFFECT_IDS[number];
const IDS=new Set<string>(VENUE_EFFECT_IDS);
export type VenueEffectFixture={id:string;position:readonly [number,number,number];yaw:number};
export type VenueEffectBounds={minX:number;maxX:number;minY:number;maxY:number;minZ:number;maxZ:number};
type FxOptions={reducedMotion?:boolean;mobile?:boolean;openAir?:boolean};
type DrawUpdate=(elapsed:number,power:number)=>void;
const palette=[0xffc579,0x9d74ff,0x55c9fe,0xff5f9b] as const;
const confettiColors=[0xffd37b,0x9ef9e6,0x729bff,0xf46d9b,0xffffff] as const;
const UP=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const random=(n:number)=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const isFixture=(p:VenueEffectFixture)=>IDS.has(p.id)&&p.position.length===3&&p.position.every(Number.isFinite)&&Number.isFinite(p.yaw);
const lightMaterial=(color:number,opacity=1,map?:T.Texture)=>new T.MeshBasicMaterial({color,map,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});

export function fixturePoint(f:VenueEffectFixture,offset:readonly [number,number,number]){
 const [x,y,z]=offset,c=Math.cos(f.yaw),s=Math.sin(f.yaw);
 return vec(f.position[0]+x*c+z*s,f.position[1]+y,f.position[2]-x*s+z*c);
}
function heading(f:VenueEffectFixture,vertical:number){return vec(Math.sin(f.yaw),vertical,Math.cos(f.yaw)).normalize();}
function inside(p:T.Vector3,b:VenueEffectBounds,e=.0001){return p.x>=b.minX-e&&p.x<=b.maxX+e&&p.y>=b.minY-e&&p.y<=b.maxY+e&&p.z>=b.minZ-e&&p.z<=b.maxZ+e;}
type Surface={point:T.Vector3;normal:T.Vector3;hit?:boolean};
/** Intersect the cosmetic ray with a game room's box, or cap its extent in
 * an outdoor scene. Surface effects can't be projected outside this box. */
export function effectSurface(source:T.Vector3,direction:T.Vector3,b:VenueEffectBounds,limit=24):Surface{
 const ray=direction.clone().normalize(), candidates:{t:number;normal:T.Vector3}[]=[];
 const axis=(coord:'x'|'y'|'z',min:number,max:number)=>{
  const d=ray[coord];if(Math.abs(d)<1e-7)return;
  const boundary=d>0?max:min,t=(boundary-source[coord])/d;
  if(t<=.0001||t>limit)return;
  const normal=vec();normal[coord]=d>0?-1:1;
  if(inside(source.clone().addScaledVector(ray,t),b))candidates.push({t,normal});
 };
 axis('x',b.minX,b.maxX);axis('y',b.minY,b.maxY);axis('z',b.minZ,b.maxZ);
 candidates.sort((a,c)=>a.t-c.t);
 const hit=candidates[0];
 const point=source.clone().addScaledVector(ray,hit?.t??limit);
 point.x=clamp(point.x,b.minX,b.maxX);point.y=clamp(point.y,b.minY,b.maxY);point.z=clamp(point.z,b.minZ,b.maxZ);
 return {point,normal:hit?.normal??ray.clone().negate(),hit:!!hit};
}
/** Tiny procedural GL textures, owned by the effect instance; no DOM or
 * generated image download, and no individual texture per particle. */
function texture(kind:'soft'|'gobo'|'vapor'){
 const size=64,data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(x-(size-1)/2)/(size*.5),dy=(y-(size-1)/2)/(size*.5),r=Math.hypot(dx,dy),a=Math.atan2(dy,dx);
  const fade=clamp(1-r,0,1);
  let alpha=kind==='soft'?fade*fade:kind==='vapor'?Math.pow(fade,.9)*(.65+.35*Math.cos(dx*9+Math.sin(dy*6))*Math.cos(dy*10)):
    fade*(Math.abs(r-.69)<.085||r<.52+.17*Math.cos(a*6)&&r>.22||r<.15?1:0);
  const p=(y*size+x)*4;data[p]=255;data[p+1]=255;data[p+2]=255;data[p+3]=Math.round(clamp(alpha,0,1)*255);
 }
 const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.needsUpdate=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.colorSpace=T.SRGBColorSpace;return t;
}
function fitBeam(mesh:T.Mesh,source:T.Vector3,end:T.Vector3,radius:number){
 const delta=source.clone().sub(end),length=Math.max(.03,delta.length());mesh.position.copy(source).lerp(end,.5);
 mesh.quaternion.setFromUnitVectors(UP,delta.normalize());mesh.scale.set(radius,length,radius);
}
function placeSurface(mesh:T.Mesh,surface:Surface){mesh.position.copy(surface.point).addScaledVector(surface.normal,.018);mesh.quaternion.setFromUnitVectors(Z,surface.normal);}

export class VenueEffectKit{
 readonly group=new T.Group();
 private updates:DrawUpdate[]=[];private textures=new Map<string,T.Texture>();
 private reduced=false;private mobile=false;private openAir=false;private bounds!:VenueEffectBounds;
 private lampCount=0;private lastPower=-1;private disposed=false;private selected:VenueEffectFixture[]=[];
 private age=-1;
 constructor(){this.group.name='venue-effect-kit';}
 get active(){return this.selected.length>0;}
 get fixtureCount(){return this.selected.length;}
 private map(kind:'soft'|'gobo'|'vapor'){let map=this.textures.get(kind);if(!map){map=texture(kind);this.textures.set(kind,map);}return map;}
 /** Fair, bounded selection picks at least one of each displayed effect
  * before adding duplicates, and caps expensive particles/lights on phones. */
 start(fixtures:readonly VenueEffectFixture[],bounds:VenueEffectBounds,options:FxOptions={}){
  this.stop();if(this.disposed)return;
  if(!Object.values(bounds).every(Number.isFinite)||bounds.minX>=bounds.maxX||bounds.minY>=bounds.maxY||bounds.minZ>=bounds.maxZ)return;
  this.bounds={...bounds};this.reduced=options.reducedMotion??false;this.mobile=options.mobile??false;this.openAir=options.openAir??false;
  const buckets=new Map<string,VenueEffectFixture[]>();
  for(const f of fixtures){if(!isFixture(f))continue;const rows=buckets.get(f.id)??[];rows.push({...f,position:[...f.position]});buckets.set(f.id,rows);}
  const cap=this.mobile?14:27,per=this.mobile?2:4;
  for(let round=0;round<per&&this.selected.length<cap;round++)for(const id of VENUE_EFFECT_IDS){
   const f=buckets.get(id)?.[round];if(f&&this.selected.length<cap)this.selected.push(f);
  }
  const balls=this.selected.filter(f=>f.id==='prolight-mirror-ball'),spots=this.selected.filter(f=>f.id==='prolight-pinspot');
  const linked=new Map<VenueEffectFixture,VenueEffectFixture>();
  // Pair only approximately facing, nearby scenic sources. It is a visual
  // association, not an optical or physical lighting calculation.
  for(const spot of spots){
   const origin=fixturePoint(spot,[0,.222,.122]),forward=heading(spot,0);
   const target=balls.map(ball=>({ball,delta:fixturePoint(ball,[0,2.05,0]).sub(origin)}))
    .filter(r=>r.delta.length()<=14&&r.delta.length()>.25&&forward.dot(r.delta.clone().normalize())>.35)
    .sort((a,b)=>a.delta.lengthSq()-b.delta.lengthSq())[0];
   if(target)linked.set(spot,target.ball);
  }
  this.selected.forEach((f,i)=>{
   const group=new T.Group();group.name=f.id;group.userData.fixture={...f};this.group.add(group);
   switch(f.id){
    case 'prolight-mirror-ball':if([...linked.values()].includes(f))this.mirror(group,f,i);break;
    case 'prolight-pinspot':this.spot(group,f,linked.get(f));break;
    case 'prolight-led-starcloth':this.stars(group,f,i);break;
    case 'prolight-uv-bar':this.uv(group,f);break;
    case 'prolight-gobo-projector':this.gobo(group,f,i);break;
    case 'prolight-battery-uplight':this.uplight(group,f,i);break;
    case 'prolight-led-tape':this.tape(group,f,i);break;
    case 'prolight-confetti-unit':this.confetti(group,f,i);break;
    case 'prolight-co2-plume':this.plume(group,f,i);break;
   }
  });
  this.tick(0,1);
 }
 /** Returns true when frame contents may have changed. Reduced motion
  * paints a single static composition, except when operator power changes. */
 tick(elapsed:number,power=1){
  if(!this.active||this.disposed)return false;
  const t=this.reduced?0:Math.max(0,Number.isFinite(elapsed)?elapsed:0),p=clamp(Number.isFinite(power)?power:0,0,1);
  if(t===this.age&&p===this.lastPower)return false;
  this.group.visible=p>0;for(const update of this.updates)update(t,p);
  this.age=t;this.lastPower=p;return true;
 }
 private ground(point:T.Vector3):Surface{
  const b=this.bounds;return {point:vec(clamp(point.x,b.minX+.01,b.maxX-.01),b.minY,clamp(point.z,b.minZ+.01,b.maxZ-.01)),normal:UP};
 }
 private pool(g:T.Group,surface:Surface,color:number,w:number,h=w,map=this.map('soft')){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),lightMaterial(color,0,map));placeSurface(mesh,surface);g.add(mesh);return mesh;
 }
 private smallLamp(g:T.Group,source:T.Vector3,color:number){
  if(this.lampCount>=(this.mobile?3:5))return undefined;
  this.lampCount++;const lamp=new T.PointLight(color,0,3.4,1.5);lamp.position.copy(source);g.add(lamp);return lamp;
 }
 private cone(g:T.Group,source:T.Vector3,end:T.Vector3,color:number,radius:number){
  const mesh=new T.Mesh(new T.ConeGeometry(1,1,14,1,true),lightMaterial(color,.08,this.map('soft')));fitBeam(mesh,source,end,radius);g.add(mesh);return mesh;
 }
 private spot(g:T.Group,f:VenueEffectFixture,ball?:VenueEffectFixture){
  const source=fixturePoint(f,[0,.222,.122]),target=ball?fixturePoint(ball,[0,2.05,0]):effectSurface(source,heading(f,-.06),this.bounds,16).point;
  const beam=this.cone(g,source,target,0xfff2d4,.10);
  const lens=new T.Mesh(new T.SphereGeometry(.052,10,6),lightMaterial(0xfff4d4));lens.position.copy(source);g.add(lens);
  this.updates.push((_t,p)=>{beam.material.opacity=.13*p;lens.material.opacity=p;});
 }
 private mirror(g:T.Group,f:VenueEffectFixture,index:number){
  const origin=fixturePoint(f,[0,2.05,0]),n=this.mobile?42:70,geometry=new T.CircleGeometry(1,7),mat=lightMaterial(0xffefcc,0.93),dots=new T.InstancedMesh(geometry,mat,n);
  dots.name='mirror-reflected-dots';dots.frustumCulled=false;g.add(dots);
  const halo=new T.Sprite(new T.SpriteMaterial({map:this.map('soft'),color:0xfff3cf,transparent:true,opacity:.7,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));halo.position.copy(origin);halo.scale.set(.95,.95,1);g.add(halo);
  // Sparse highlights lie just over the authored silver sphere's facets.
  // No substitute sphere, duplicated fixture or full-screen reflection pass.
  const glintCount=this.mobile?18:32,glintGeo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(glintCount*3),3));
  const glints=new T.Points(glintGeo,new T.PointsMaterial({map:this.map('soft'),color:0xfff3dc,size:.065,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  glints.name='mirror-facet-glints';glints.frustumCulled=false;g.add(glints);
  const cueLight=this.smallLamp(g,origin.clone().add(vec(.65,.18,.45)),0xffebca);
  const dummy=new T.Object3D();
  this.updates.push((t,p)=>{
   mat.opacity=.82*p;halo.material.opacity=(.6+.06*Math.sin(t*.6))*p;glints.material.opacity=.88*p;if(cueLight)cueLight.intensity=5*p;
   const positions=glintGeo.getAttribute('position') as T.BufferAttribute;
   for(let i=0;i<glintCount;i++){
    const y=2*(i+.5)/glintCount-1,rad=Math.sqrt(1-y*y),az=i*2.399963+t*.21+index;
    positions.setXYZ(i,origin.x+.356*Math.cos(az)*rad,origin.y+.356*y,origin.z+.356*Math.sin(az)*rad);
   }positions.needsUpdate=true;
   for(let i=0;i<n;i++){
    const az=i*2.399963+t*.21+index*.8,dy=-(.13+(i%6)*.14),rad=Math.sqrt(Math.max(.1,1-dy*dy)),direction=vec(Math.sin(az)*rad,dy,Math.cos(az)*rad),surface=effectSurface(origin,direction,this.bounds,35);
    const target=this.openAir&&surface.normal.y<.7?this.ground(surface.point):surface;
    dummy.position.copy(target.point).addScaledVector(target.normal,.028);dummy.quaternion.setFromUnitVectors(Z,target.normal);
    dummy.scale.setScalar(.055+Math.min(.10,origin.distanceTo(surface.point)*.005));dummy.updateMatrix();dots.setMatrixAt(i,dummy.matrix);
   }
   dots.instanceMatrix.needsUpdate=true;
  });
 }
 private stars(g:T.Group,f:VenueEffectFixture,index:number){
  const n=this.mobile?56:90,positions=new Float32Array(n*3),colors=new Float32Array(n*3),phases=new Float32Array(n),geo=new T.BufferGeometry();
  for(let i=0;i<n;i++){
   const point=fixturePoint(f,[(random(index*1301+i*3)-.5)*2.78,.16+random(index*991+i*3+1)*1.88,.076]);positions.set(point.toArray(),i*3);phases[i]=random(i+index*132)*6.28;
  }
  geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const mat=new T.PointsMaterial({map:this.map('soft'),size:.085,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),points=new T.Points(geo,mat);g.add(points);
  this.updates.push((t,p)=>{for(let i=0;i<n;i++){const glow=.6+.28*Math.sin(t*.57+phases[i]);colors.set([glow*p,glow*p*.88,glow*p*.73],i*3);}geo.getAttribute('color').needsUpdate=true;});
 }
 private uv(g:T.Group,f:VenueEffectFixture){
  const source=fixturePoint(f,[0,.065,.08]),surface=effectSurface(source,heading(f,.10),this.bounds,6);
  const glow=new T.Mesh(new T.PlaneGeometry(.94,.055),lightMaterial(0x6f33ff,.95));glow.position.copy(source);glow.rotation.y=f.yaw;g.add(glow);
  const beam=this.cone(g,source,surface.point,0x6525fa,.75),wash=this.pool(g,this.ground(source.clone().addScaledVector(heading(f,0),1.0)),0x7634ff,2.3,1.85);
  const lamp=this.smallLamp(g,source.clone().add(vec(0,.26,0)),0x7239ff);
  this.updates.push((_t,p)=>{glow.material.opacity=p;beam.material.opacity=.06*p;wash.material.opacity=.62*p;if(lamp)lamp.intensity=5*p;});
 }
 private gobo(g:T.Group,f:VenueEffectFixture,i:number){
  const source=fixturePoint(f,[0,.24,.205]),projected=effectSurface(source,heading(f,this.openAir||source.y-this.bounds.minY>.85?-.22:.12),this.bounds,14);
  const surface=projected.hit&&!this.openAir?projected:this.ground(projected.point);
  const projection=this.pool(g,surface,palette[i%palette.length],1.65,1.65,this.map('gobo')),beam=this.cone(g,source,surface.point,palette[i%palette.length],.7),base=projection.quaternion.clone();
  const rotate=new T.Quaternion();
  this.updates.push((t,p)=>{projection.material.opacity=.88*p;beam.material.opacity=.065*p;projection.quaternion.copy(base).multiply(rotate.setFromAxisAngle(Z,t*.14));});
 }
 private uplight(g:T.Group,f:VenueEffectFixture,i:number){
  const source=fixturePoint(f,[0,.245,0]),surface=effectSurface(source,UP,this.bounds,5.5),color=palette[i%palette.length];
  const beam=this.cone(g,source,surface.point,color,.62),wash=this.pool(g,!this.openAir&&surface.hit?surface:this.ground(source),color,1.8),lamp=new T.Mesh(new T.CircleGeometry(.08,12),lightMaterial(color));
  lamp.position.copy(source).add(vec(0,.008,0));lamp.rotation.x=-Math.PI/2;g.add(lamp);const light=this.smallLamp(g,source.clone().add(vec(0,.4,0)),color);
  this.updates.push((_t,p)=>{beam.material.opacity=p*.105;wash.material.opacity=p*.7;lamp.material.opacity=p;if(light)light.intensity=8*p;});
 }
 private tape(g:T.Group,f:VenueEffectFixture,i:number){
  const source=fixturePoint(f,[0,.565,.063]),strip=new T.Mesh(new T.PlaneGeometry(1.9,.052),lightMaterial(palette[i%palette.length]));strip.position.copy(source);strip.rotation.y=f.yaw;g.add(strip);
  const wash=this.pool(g,this.ground(fixturePoint(f,[0,.025,.25])),palette[i%palette.length],2.2,.62);wash.rotateZ(f.yaw);
  const base=new T.Color(palette[i%palette.length]),next=new T.Color(palette[(i+1)%palette.length]);
  this.updates.push((t,p)=>{strip.material.color.copy(base).lerp(next,.4+.37*Math.sin(t*.37));wash.material.color.copy(strip.material.color);strip.material.opacity=p;wash.material.opacity=.6*p;});
 }
 private confetti(g:T.Group,f:VenueEffectFixture,index:number){
  const source=fixturePoint(f,[0,.46,.13]),n=this.reduced?16:this.mobile?54:96,mat=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:true,opacity:1,depthWrite:false}),mesh=new T.InstancedMesh(new T.PlaneGeometry(.075,.045),mat,n),dummy=new T.Object3D();
  mesh.name='venue-confetti';mesh.frustumCulled=false;g.add(mesh);
  const forward=heading(f,0),right=vec(forward.z,0,-forward.x);
  for(let i=0;i<n;i++)mesh.setColorAt(i,new T.Color(confettiColors[(i+index)%confettiColors.length]));
  this.updates.push((t,p)=>{
   const age=this.reduced?1.25:(t+11.8+index*.53)%15;
   mesh.visible=p>.7&&age<4.6;mat.opacity=p*.92;
   if(!mesh.visible)return;
   for(let i=0;i<n;i++){
    const a=Math.max(0,age-random(i+index*401)*.7),speed=.8+random(i*3+index*110)*1.8,rise=2.0+random(i*3+index*110+1)*2.4,spread=(random(i*3+index*110+2)-.5)*2.4;
    dummy.position.copy(source).addScaledVector(forward,a*speed).addScaledVector(right,a*spread);dummy.position.y+=rise*a-.91*a*a;
    const visible=a>0&&inside(dummy.position,this.bounds)&&dummy.position.y>this.bounds.minY+.05;
    dummy.scale.setScalar(visible?1:0);dummy.rotation.set(a*(i%3+1),i*.7,a*.6+i);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   }mesh.instanceMatrix.needsUpdate=true;
  });
 }
 private plume(g:T.Group,f:VenueEffectFixture,index:number){
  const source=fixturePoint(f,[0,.48,0]),count=this.mobile?6:10,sprites:T.Sprite[]=[];
  for(let i=0;i<count;i++){
   const s=new T.Sprite(new T.SpriteMaterial({map:this.map('vapor'),color:0xe6f4ff,transparent:true,opacity:.2,depthWrite:false,toneMapped:false}));g.add(s);sprites.push(s);
  }
  this.updates.push((t,p)=>{
   const age=this.reduced?1.8:(t+9.5+index*.6)%12,maxRise=Math.min(2.8,Math.max(0,this.bounds.maxY-source.y-.14));
   for(const [i,s] of sprites.entries()){
    const a=this.reduced?i/(count-1):((age*.9+i/count)%1),h=.06+maxRise*a,width=.18+.58*a;
    s.visible=p>.7&&maxRise>.2&&age<3.4;s.position.copy(source);s.position.y+=h;s.position.x+=Math.sin(i*2.2+t*.7)*a*.12;s.position.z+=Math.cos(i*1.8+t*.8)*a*.10;
    s.scale.set(width,width*1.3,1);s.material.opacity=(.59-.37*a)*p*(this.reduced?1:Math.max(0,Math.min(1,age*1.8,(3.4-age)*2)));
   }
  });
 }
 stop(){
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>();
  this.group.traverse(o=>{
   if(o instanceof T.InstancedMesh)o.dispose();
   if(o instanceof T.Mesh||o instanceof T.Points||o instanceof T.LineSegments){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}
   else if(o instanceof T.Sprite)materials.add(o.material);
  });
  this.group.clear();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());for(const t of this.textures.values())t.dispose();
  this.textures.clear();this.lampCount=0;this.updates=[];this.selected=[];this.lastPower=-1;this.age=-1;this.group.visible=false;
 }
 dispose(){if(this.disposed)return;this.stop();this.disposed=true;this.group.removeFromParent();}
}
