import * as T from 'three';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PIT_VARIANT_BY_ID,pitBend,PIT_DOLLY_VISUAL,type PitVariantId} from './pit-variant-kit';

/** Original visual-only procedural asset source. All dimensions are stylised
 * game art. The texture designs are original: no vendor artwork or logo. */
type Vec=[number,number,number];
type P2=[number,number];
type Palette=ReturnType<typeof createPalette>;
const TAU=Math.PI*2,HEIGHT=1.22;
function imageTexture(draw:(ctx:CanvasRenderingContext2D,n:number)=>void){
 const n=256,c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d')!;draw(ctx,n);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;return tex;
}
function createPalette(){
 const holes=imageTexture((ctx,n)=>{
  const g=ctx.createLinearGradient(0,0,n,n);g.addColorStop(0,'#a8b2b8');g.addColorStop(.5,'#919da4');g.addColorStop(1,'#aab3b8');ctx.fillStyle=g;ctx.fillRect(0,0,n,n);
  // Subtle brushed-metal lines, then staggered transparent perforations.
  for(let y=0;y<n;y+=4){ctx.fillStyle=y%12===0?'rgba(55,69,72,.065)':'rgba(255,255,255,.048)';ctx.fillRect(0,y,n,1);}
  const pitch=n/21,r=pitch*.247;
  for(let row=-1;row<=21;row++)for(let col=-1;col<=21;col++){
   const x=(col+.5+(row&1)*.5)*pitch,y=(row+.5)*pitch;
   ctx.beginPath();ctx.arc(x,y,r+.9,0,TAU);ctx.fillStyle='rgba(75,83,88,.58)';ctx.fill();
   ctx.beginPath();ctx.arc(x+.7,y+.8,r+.12,0,TAU);ctx.fillStyle='rgba(248,252,254,.82)';ctx.fill();
   ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(x,y,r-.24,0,TAU);ctx.fill();ctx.globalCompositeOperation='source-over';
  }
 });
 const tread=imageTexture((ctx,n)=>{
  ctx.fillStyle='#859399';ctx.fillRect(0,0,n,n);
  for(let y=0;y<n;y+=4){ctx.fillStyle=y%16===0?'rgba(78,90,94,.07)':'rgba(240,248,250,.06)';ctx.fillRect(0,y,n,1);}
  const spacing=n/13;
  for(let row=-1;row<=13;row++)for(let col=-1;col<=13;col++){
   const x=(col+.5)*spacing,y=(row+.5)*spacing;
   ctx.save();ctx.translate(x,y);ctx.rotate((row+col)%2===0?Math.PI/4:-Math.PI/4);
   const len=spacing*.76,w=spacing*.30;
   ctx.beginPath();ctx.roundRect(-len/2+1,-w/2+1,len,w,w/2);ctx.fillStyle='#77858a';ctx.fill();
   ctx.beginPath();ctx.roundRect(-len/2,-w/2,len,w,w/2);const g=ctx.createLinearGradient(0,-w/2,0,w/2);g.addColorStop(0,'#f0f4f5');g.addColorStop(.28,'#d5e0e4');g.addColorStop(.70,'#9caab0');g.addColorStop(1,'#586970');ctx.fillStyle=g;ctx.fill();
   ctx.restore();
  }
 });
 const metal=new T.MeshStandardMaterial({name:'Brushed aluminium',color:'#a0afb7',metalness:.48,roughness:.31});
 const rails=new T.MeshStandardMaterial({name:'Galvanised steel edges',color:'#75868f',metalness:.46,roughness:.43});
 const hinge=new T.MeshStandardMaterial({name:'Machined fittings',color:'#6a797f',metalness:.48,roughness:.34});
 const perf=new T.MeshStandardMaterial({name:'Through-perforated aluminium',map:holes,color:'#ffffff',metalness:.22,roughness:.57,side:T.DoubleSide,alphaTest:.52,transparent:false});
 const plate=new T.MeshStandardMaterial({name:'Embossed checker plate',map:tread,color:'#ffffff',metalness:.27,roughness:.48,side:T.DoubleSide});
 const tyre=new T.MeshStandardMaterial({name:'Black rubber',color:'#282e32',metalness:.03,roughness:.85});
 const chrome=new T.MeshStandardMaterial({name:'Brushed chrome',color:'#9eafb9',metalness:.76,roughness:.13});
 const blackBelt=new T.MeshStandardMaterial({name:'Black woven belt',color:'#151919',metalness:0,roughness:.82,side:T.DoubleSide});
 const redBelt=new T.MeshStandardMaterial({name:'Red woven belt',color:'#ba202b',metalness:0,roughness:.78,side:T.DoubleSide});
 const flex=new T.MeshStandardMaterial({name:'Flex joint graphite',color:'#3f4b4d',metalness:.18,roughness:.61});
 return {metal,rails,hinge,perf,plate,tyre,chrome,blackBelt,redBelt,flex};
}
function mesh(parent:T.Object3D,geo:T.BufferGeometry,mat:T.Material,p:Vec=[0,0,0]){
 const m=new T.Mesh(geo,mat);m.position.set(...p);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function box(parent:T.Object3D,mat:T.Material,size:Vec,pos:Vec,round=0){
 return mesh(parent,round>0&&Math.min(...size)>=.05?new RoundedBoxGeometry(...size,1,round):new T.BoxGeometry(...size),mat,pos);
}
function rod(parent:T.Object3D,mat:T.Material,a:Vec,b:Vec,r:number,segments=8){
 const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from),len=v.length();if(len<.001)return;
 const m=mesh(parent,new T.CylinderGeometry(r,r,len,segments,1,false),mat);m.position.copy(from.addScaledVector(v,.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;
}
function bead(parent:T.Object3D,mat:T.Material,a:Vec,b:Vec,w:number,dep=w){
 const from=new T.Vector3(...a),to=new T.Vector3(...b),v=to.clone().sub(from),len=v.length();if(len<.001)return;
 const m=box(parent,mat,[w,len,dep],[0,0,0]);m.position.copy(from.addScaledVector(v,.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;
}
function bolt(parent:T.Object3D,p:Palette,x:number,y:number,z:number){
 rod(parent,p.hinge,[x,y,z-.008],[x,y,z+.009],.013,6);
}
function scaleUV(g:T.BufferGeometry,sx:number,sy:number){
 const uv=g.getAttribute('uv');if(!uv)return;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*sx,uv.getY(i)*sy);
 uv.needsUpdate=true;
}
function face(parent:T.Object3D,p:Palette,w:number,h:number,cx=0,cy=.61,z=0){
 const geo=new T.PlaneGeometry(w,h);scaleUV(geo,w,h);mesh(parent,geo,p.perf,[cx,cy,z]);
}
function frame(parent:T.Object3D,p:Palette,w:number,gateLeaf=false,mirror=false){
 const h=HEIGHT,low=.115,top=h-.035;
 const x=w/2-.024;
 for(const k of [-1,1]){
  box(parent,p.metal,[.043,top-low+.035,.058],[k*x,(top+low)/2,0],.004);
  for(const y of [.135,.91])bolt(parent,p,k*x,y,.035);
 }
 box(parent,p.metal,[w-.025,.055,.062],[0,low,0],.005);
 rod(parent,p.metal,[-w/2+(gateLeaf?.071:.038),top,0],[w/2-(gateLeaf?.071:.038),top,0],.035,16);
 face(parent,p,w-(gateLeaf?.148:.091),top-.055-low-.025,0,(top+low-.03)/2,0.002);
 if(gateLeaf){
  // Same closed leaf appearance, distinct recessed jamb seams and latch boss.
  const hSide=w/2-.063,dir=mirror?-1:1;
  for(const k of [-1,1]){
   box(parent,p.rails,[.014,1.03,.038],[k*(w/2-.052),.622,.012]);
   box(parent,p.metal,[.022,1.02,.045],[k*(w/2-.080),.622,.014]);
  }
  for(const y of [.27,.88]){
   box(parent,p.hinge,[.071,.104,.074],[-dir*hSide,y,-.043],.005);
   rod(parent,p.metal,[-dir*hSide,y-.063,-.080],[-dir*hSide,y+.063,-.080],.016,10);
  }
  box(parent,p.hinge,[.120,.092,.047],[dir*(hSide-.045),.70,.044],.005);
  box(parent,p.metal,[.107,.025,.041],[dir*(hSide-.055),.71,.080],.006);
 }else{
  // Non-functional join detail visible on both sides of finished kit.
  for(const k of [-1,1]){
   box(parent,p.rails,[.036,.10,.073],[k*x,.29,-.027],.004);
   bolt(parent,p,k*x,.29,-.075);
  }
 }
}
function support(parent:T.Object3D,p:Palette,w:number,gate=false){
 if(gate){
  // Short visual side feet, leaving the middle threshold visibly clear.
  for(const x of [-w/2+.055,w/2-.055]){
   bead(parent,p.rails,[x,.12,-.02],[x,.055,-.49],.05,.043);
   bead(parent,p.metal,[x,.80,-.045],[x,.065,-.47],.038,.041);
  }
  return;
 }
 const x=w*.35;
 for(const k of [-1,1]){
  const xx=k*x;bead(parent,p.metal,[xx,.97,-.035],[xx,.065,-.49],.044,.048);
  bead(parent,p.rails,[xx,.085,-.05],[xx,.064,-.51],.044,.043);
  bead(parent,p.rails,[xx,.39,-.055],[xx,.39,-.31],.037,.037);
  box(parent,p.hinge,[.070,.056,.070],[xx,.965,-.047],.004);
 }
 const step=box(parent,p.plate,[Math.max(.13,w-.10),.045,.24],[0,.405,-.28],.004);
 scaleUV(step.geometry,Math.max(.13,w-.1),.24);
 for(const z of [-.165,-.4])box(parent,p.rails,[Math.max(.12,w-.075),.018,.026],[0,.429,z],.003);
}
/** mitered visual checkerplate shape derived from the panel path only. */
function offsetPath(points:P2[],distance:number):P2[]{
 const normal=(a:P2,b:P2)=>{const x=b[0]-a[0],z=b[1]-a[1],len=Math.hypot(x,z)||1;return [-z/len,x/len] as P2;};
 return points.map((pt,i)=>{
  const a=i?normal(points[i-1],pt):normal(pt,points[i+1]);
  const b=i<points.length-1?normal(pt,points[i+1]):a;
  const mx=a[0]+b[0],mz=a[1]+b[1],norm=Math.hypot(mx,mz)||1;
  const nx=mx/norm,nz=mz/norm,d=Math.max(.5,nx*a[0]+nz*a[1]);
  return [pt[0]+nx*distance/d,pt[1]+nz*distance/d];
 });
}
function poly(parent:T.Object3D,p:Palette,points:P2[]){
 const shape=new T.Shape();shape.moveTo(...points[0]);for(const q of points.slice(1))shape.lineTo(...q);shape.closePath();
 const geo=new T.ExtrudeGeometry(shape,{depth:.035,bevelEnabled:false,curveSegments:1,steps:1});
 geo.rotateX(Math.PI/2);geo.translate(0,.061,0);
 // Extrusion UVs are physical-world units; repeated checker pattern remains
 // consistent across all installed panel types and corner facets.
 mesh(parent,geo,p.plate);
}
function groundPlate(g:T.Group,p:Palette,path:P2[],clipX?:number){
 const clip=(a:P2[])=>clipX===undefined?a:a.map(([x,z])=>[T.MathUtils.clamp(x,-clipX,clipX),z] as P2);
 const front=clip(offsetPath(path,.64)),rear=clip(offsetPath(path,-.55));
 poly(g,p,[...front,...rear.slice().reverse()]);
 for(let i=0;i<path.length-1;i++){
  const a=front[i],b=front[i+1];bead(g,p.metal,[a[0],.035,a[1]],[b[0],.035,b[1]],.033,.041);
  const c=rear[i],d=rear[i+1];bead(g,p.rails,[c[0],.035,c[1]],[d[0],.035,d[1]],.030,.041);
 }
 for(const i of [0,path.length-1])bead(g,p.rails,[front[i][0],.034,front[i][1]],[rear[i][0],.034,rear[i][1]],.031,.034);
}
function install(g:T.Group,p:Palette,path:P2[],gateSegments:ReadonlySet<number>=new Set(),flex=false,clipX?:number){
 groundPlate(g,p,path,clipX);
 for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz);
  const seg=new T.Group();seg.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);seg.rotation.y=-Math.atan2(dz,dx);g.add(seg);
  frame(seg,p,w,gateSegments.has(i),gateSegments.size===2&&i===1);
  // Narrow snake return facets have short visual side brackets only, so the
  // recessed gate variant does not protrude into neighbours' game footprints.
  if(clipX!==undefined&&!gateSegments.has(i)){
   bead(seg,p.rails,[0,.68,-.03],[0,.06,-.15],.037,.037);
   bead(seg,p.rails,[0,.06,0],[0,.06,-.15],.045,.041);
  }else support(seg,p,w,gateSegments.has(i));
 }
 if(flex&&path.length===3){
  const [x,z]=path[1];box(g,p.flex,[.074,.96,.049],[x,.60,z],.006);
  for(const y of [.25,.68,1.02])rod(g,p.hinge,[x,y-.06,z+.02],[x,y+.06,z+.02],.027,12);
 }
}
function terminal(g:T.Group,p:Palette,left:boolean){
 const w=.68,outer=left?-w/2:w/2,inner=-outer;
 groundPlate(g,p,[[-w/2,0],[w/2,0]]);
 const h0=.64,h1=1.185,shape=new T.Shape();
 const a=outer+(left?.03:-.03),b=inner+(left?-.03:.03);
 shape.moveTo(a,.15);shape.lineTo(b,.15);shape.lineTo(b,h1-.05);shape.lineTo(a,h0-.05);shape.closePath();
 const geo=new T.ShapeGeometry(shape);mesh(g,geo,p.perf,[0,0,.002]);
 bead(g,p.metal,[outer,.105,0],[inner,.105,0],.047,.06);
 bead(g,p.metal,[outer,.13,0],[outer,h0,0],.044,.06);
 bead(g,p.metal,[inner,.13,0],[inner,h1,0],.044,.06);
 rod(g,p.metal,[outer,h0,0],[inner,h1,0],.035,16);
 const x=inner*.70;bead(g,p.metal,[x,.94,-.035],[x,.065,-.49],.044,.045);
 bead(g,p.rails,[x,.085,-.05],[x,.064,-.51],.044,.043);
 const t=box(g,p.plate,[.32,.04,.22],[inner*.33,.39,-.28],.004);scaleUV(t.geometry,.32,.22);
 bolt(g,p,inner,.28,.036);
}
function folded(parent:T.Object3D,p:Palette,y=0){
 const q=new T.Group();q.position.y=y;parent.add(q);
 const floor=box(q,p.plate,[.996,.026,1.19],[0,.018,0],.006);scaleUV(floor.geometry,1,1.2);
 for(const x of [-.472,.472])box(q,p.metal,[.048,.044,1.18],[x,.051,0],.004);
 for(const z of [-.565,.565])box(q,p.rails,[.988,.055,.044],[0,.053,z],.004);
 // Folded perforated leaf lies above the checkerplate with a visible fold gap.
 const panel=mesh(q,new T.PlaneGeometry(.886,1.0),p.perf,[0,.094,-.025]);panel.rotation.x=-Math.PI/2;scaleUV(panel.geometry,.886,1);
 for(const x of [-.459,.459])box(q,p.metal,[.032,.032,1.02],[x,.096,-.025],.004);
 for(const z of [-.535,.485])rod(q,p.metal,[-.469,.096,z],[.469,.096,z],.018,10);
 for(const x of [-.33,.33]){box(q,p.rails,[.044,.028,.72],[x,.074,.025],.003);box(q,p.hinge,[.07,.026,.066],[x,.097,.49],.003);}
 return q;
}
function dolly(g:T.Group,p:Palette,loaded:boolean){
 const silver=p,framePaint=new T.MeshStandardMaterial({name:'Black coated dolly frame',color:'#242c32',metalness:.28,roughness:.55});
 const fittings=new T.MeshStandardMaterial({name:'Dolly castor steel',color:'#4c5961',metalness:.36,roughness:.36});
 p={...p,metal:framePaint,rails:framePaint,hinge:fittings};
 const w=1.23,d=1.43,h=1.70,deck=PIT_DOLLY_VISUAL.deckY;
 for(const z of [-d/2+.045,d/2-.045])box(g,p.rails,[w,.09,.08],[0,deck-.045,z],.005);
 for(const x of [-w/2+.045,w/2-.045])box(g,p.rails,[.085,.09,d],[x,deck-.045,0],.005);
 for(const z of [-.47,0,.47])box(g,p.metal,[w-.12,.075,.068],[0,deck-.0375,z],.004);
 // Fork pocket silhouettes and open side framing (game appearance only).
 for(const z of [-.40,.40]){box(g,p.hinge,[.115,.07,.48],[0,.15,z],.004);box(g,p.rails,[w,.045,.11],[0,.22,z],.005);}
 for(const x of [-w/2+.055,w/2-.055])for(const z of [-d/2+.055,d/2-.055]){
  box(g,p.metal,[.078,h-.24,.078],[x,(h+.24)/2,z],.006);
  box(g,p.hinge,[.13,.035,.13],[x,h-.018,z],.005);
  box(g,p.hinge,[.13,.043,.12],[x,.12,z],.004);
  // Separate rubber tyre/hub on each swivel caster; all rest at y=0.
  rod(g,p.tyre,[x-.048,.079,z],[x+.048,.079,z],.079,16);
  rod(g,silver.metal,[x-.052,.079,z],[x+.052,.079,z],.040,12);
  for(const dx of [-.065,.065])box(g,p.metal,[.015,.112,.082],[x+dx,.124,z],.003);
 }
 // The short ends carry visible diagonal framing and the long faces stay open.
 for(const x of [-w/2+.055,w/2-.055]){
  for(const y of [.34,h-.11])box(g,p.metal,[.066,.063,d-.08],[x,y,0],.004);
  bead(g,p.rails,[x,.31,-d/2+.065],[x,h-.12,d/2-.065],.045,.045);
  bead(g,p.rails,[x,h-.12,-d/2+.065],[x,.31,d/2-.065],.045,.045);
 }
 if(loaded)for(let i=0;i<PIT_DOLLY_VISUAL.capacity;i++){const q=folded(g,silver,deck+i*PIT_DOLLY_VISUAL.stackStep);q.name='folded-'+(i+1);}
 g.userData.foldedCount=loaded?9:0;
}
function queue(g:T.Group,p:Palette,red:boolean){
 const belt=red?p.redBelt:p.blackBelt;
 for(const x of [-.64,.64]){
  rod(g,p.tyre,[x,0,0],[x,.022,0],.14,28);
  rod(g,p.chrome,[x,.022,0],[x,.062,0],.135,28);
  rod(g,p.chrome,[x,.062,0],[x,.885,0],.030,16);
  rod(g,p.hinge,[x,.885,0],[x,.937,0],.046,16);
  rod(g,p.chrome,[x,.937,0],[x,.99,0],.046,16);
  box(g,p.hinge,[.069,.067,.035],[x,.920,0],.006);
 }
 const m=box(g,belt,[1.22,.055,.009],[0,.909,0],.001);
 // Two subtle edge hems make this read like webbing rather than a rigid rail.
 box(g,belt,[1.22,.005,.012],[0,.935,0]);box(g,belt,[1.22,.005,.012],[0,.883,0]);
}
function compact(root:T.Group){
 root.updateMatrixWorld(true);const buckets=new Map<T.Material,T.BufferGeometry[]>();
 root.traverse(o=>{
  if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
  const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.applyMatrix4(o.matrixWorld);
  const items=buckets.get(o.material)??[];items.push(geo);buckets.set(o.material,items);o.geometry.dispose();
 });
 root.clear();
 for(const [material,parts] of buckets){
  const merged=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
  if(!merged)throw new Error('Could not compact '+root.name);
  const geo=mergeVertices(merged,.00005);merged.dispose();geo.computeBoundingBox();geo.computeBoundingSphere();const o=mesh(root,geo,material);o.name=material.name;
 }
}
export function pitVariantArt(id:PitVariantId):T.Group{
 const item=PIT_VARIANT_BY_ID[id],g=new T.Group();g.name=id;const p=createPalette();
 if(item.variant==='straight')install(g,p,[[-.5,0],[.5,0]]);
 else if(item.variant==='angle'||item.variant==='reverse-angle'||item.variant==='flexible'){
  const {chord,rise}=pitBend(item.angleDeg!);
  install(g,p,[[-chord/2,0],[0,-rise],[chord/2,0]],new Set(),item.variant==='flexible');
 }else if(item.variant==='gate'){
  if(item.nominalWidth===2)install(g,p,[[-1,0],[0,0],[1,0]],new Set([0,1]));
  else install(g,p,[[-.5,0],[.5,0]],new Set([0]));
 }else if(item.variant==='snake-gate')install(g,p,[[-.5,0],[-.36,-.24],[.36,-.24],[.5,0]],new Set([1]),false,.55);
 else if(item.variant==='end')terminal(g,p,id==='pit-end-left');
 else if(item.variant==='folded')folded(g,p);
 else if(item.variant==='dolly')dolly(g,p,id==='pit-dolly-loaded');
 else if(item.variant==='queue')queue(g,p,id==='queue-belt-chrome-red');
 compact(g);const b=new T.Box3().setFromObject(g);if(b.min.y!==0)for(const o of g.children)if(o instanceof T.Mesh)o.geometry.translate(0,-b.min.y,0);g.userData.visualOnly=true;if(item.connectors)g.userData.connectors=item.connectors;return g;
}
