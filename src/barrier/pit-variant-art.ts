import * as T from 'three';
import {FOLD,foldLinkage} from './pit-fold-linkage';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {PIT_VARIANT_BY_ID,flatCorner,pitBend,PIT_DOLLY_VISUAL,type PitVariantId} from './pit-variant-kit';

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
 for(const x of [-.33,.33]){
  box(q,p.rails,[.044,.028,.72],[x,.074,.025],.003);
  box(q,p.hinge,[.07,.026,.066],[x,.097,.49],.003);
  // Folded bracing nests within its layer; machined hinge and edge channels
  // remain visible in side profile rather than nine anonymous shiny slabs.
  bead(q,p.rails,[x-.15,.071,-.42],[x+.15,.071,.43],.021,.023);
  rod(q,p.hinge,[x-.040,.074,.49],[x+.040,.074,.49],.019,8);
 }
 // Exposed checkerplate edge lip and recessed folded-leaf end return.
 box(q,p.rails,[.88,.019,.022],[0,.074,-.541]);
 return q;
}
function dolly(g:T.Group,p:Palette,loaded:boolean){
 const silver=p,paint=new T.MeshStandardMaterial({name:'Black coated dolly frame',color:'#22272b',metalness:.34,roughness:.51});
 const fittings=new T.MeshStandardMaterial({name:'Dolly castor steel',color:'#5b656b',metalness:.48,roughness:.41});
 p={...p,metal:paint,rails:paint,hinge:fittings};
 const w=1.23,d=1.43,h=1.70,deck=PIT_DOLLY_VISUAL.deckY;
 // Open square-section perimeter frame, visibly supported by cross members.
 // Preserve the old deck datum so the independently animated folded stock
 // appears at exactly the same height in logistics as in the catalogue.
 for(const z of [-d/2+.045,d/2-.045])box(g,p.rails,[w,.082,.075],[0,deck-.041,z]);
 for(const x of [-w/2+.043,w/2-.043])box(g,p.rails,[.076,.082,d],[x,deck-.041,0]);
 for(const z of [-.49,0,.49])box(g,p.metal,[w-.12,.065,.070],[0,deck-.033,z]);
 // Two visibly hollow under-frame channels. Decorative openings only:
 // no actual lifting dimensions, capacity or operating instructions.
 for(const z of [-.38,.38]){
  const bw=1.265,hh=.115,zz=.17,y=.105;
  for(const dz of [-zz/2+.012,zz/2-.012])box(g,p.metal,[bw,hh,.024],[0,y,z+dz]);
  for(const dy of [-hh/2+.012,hh/2-.012])box(g,p.rails,[bw,.024,zz],[0,y+dy,z]);
  for(const x of [-bw/2+.03,bw/2-.03])for(const dz of [-zz/2+.018,zz/2-.018])
   box(g,p.hinge,[.055,.038,.028],[x,.155,z+dz]);
 }
 for(const x of [-w/2+.052,w/2-.052])for(const z of [-d/2+.052,d/2-.052]){
  box(g,p.metal,[.076,h-.23,.076],[x,(h+.23)/2,z]);
  box(g,p.metal,[.082,.025,.082],[x,h-.0125,z]);
  // Lower gusset, castor mount plate, fork bracket, axle and hub are
  // separate details. Keep rubber wheels and open underside visible.
  box(g,p.hinge,[.12,.028,.12],[x,.174,z]);
  rod(g,p.hinge,[x,.125,z],[x,.177,z],.036,8);
  rod(g,p.tyre,[x-.052,.076,z],[x+.052,.076,z],.076,12);
  rod(g,silver.metal,[x-.055,.076,z],[x+.055,.076,z],.039,8);
  rod(g,p.hinge,[x-.060,.076,z],[x+.060,.076,z],.015,6);
  for(const dx of [-.063,.063])box(g,p.hinge,[.017,.108,.078],[x+dx,.126,z]);
  for(const dx of [-.036,.036])for(const dz of [-.035,.035])
    box(g,p.hinge,[.010,.012,.010],[x+dx,.195,z+dz]);
 }
 // Four strong vertical uprights and open loading faces; retain short
 // transverse rails and low gussets rather than obscuring the stack with
 // X braces. Handle loops sit within the original game envelope.
 for(const z of [-d/2+.052,d/2-.052]){
  box(g,p.metal,[w-.10,.062,.054],[0,h-.12,z]);
  box(g,p.metal,[w-.10,.055,.054],[0,.36,z]);
  for(const x of [-1,1]){
   bead(g,p.rails,[x*(w/2-.052),.64,z],[x*(w/2-.24),.24,z],.035);
   box(g,p.metal,[.08,.045,.065],[x*(w/2-.09),.25,z]);
  }
 }
 for(const x of [-w/2+.052,w/2-.052]){
  box(g,p.metal,[.051,.059,d-.10],[x,.36,0]);
  const a:Vec=[x,h-.30,-.22],b:Vec=[x,h-.19,-.22],c:Vec=[x,h-.19,.22],dd:Vec=[x,h-.30,.22];
  rod(g,p.metal,a,b,.025,8);rod(g,p.metal,b,c,.025,8);rod(g,p.metal,c,dd,.025,8);
 }
 // Small end stoppers and tie points prevent the loaded visual from
 // reading as a stack floating inside a bare box.
 for(const z of [-.61,.61])for(const x of [-.32,.32])
  box(g,p.hinge,[.11,.048,.035],[x,deck+.024,z]);
 if(loaded)for(let i=0;i<PIT_DOLLY_VISUAL.capacity;i++){const q=folded(g,silver,deck+i*PIT_DOLLY_VISUAL.stackStep);q.name='folded-'+(i+1);}
 g.userData.foldedCount=loaded?9:0;
}
function cableGate(g:T.Group,p:Palette){
 // Original visual interpretation of a cable-entry module: an unmistakable
 // raised leaf and see-through lower opening, not a real construction plan.
 const top=1.185,leafBottom=.205;
 for(const x of [-.464,.464]){
  box(g,p.metal,[.073,top-.06,.07],[x,(top+.06)/2,0],.005);
  // Checkerplate feet and separate side rails leave the middle path open.
  const foot=box(g,p.plate,[.145,.045,1.19],[x,.027,.035]);
  scaleUV(foot.geometry,.145,1.19);
  box(g,p.rails,[.084,.046,1.19],[x,.051,.035]);
  box(g,p.hinge,[.06,.042,.09],[x,.069,-.46],.004);
  bead(g,p.rails,[x,.74,-.04],[x,.068,-.47],.034,.038);
  bolt(g,p,x,.29,.045);
 }
 const width=.835;
 box(g,p.metal,[width,.045,.06],[0,leafBottom+.022,0]);
 box(g,p.metal,[width,.052,.063],[0,top-.03,0]);
 for(const x of [-.40,.40])box(g,p.metal,[.041,top-leafBottom-.06,.057],[x,(top+leafBottom)/2,0]);
 for(const x of [-.272,0,.272])face(g,p,.239,top-leafBottom-.112,x,(top+leafBottom-.015)/2,.004);
 for(const x of [-.136,.136])box(g,p.rails,[.023,top-leafBottom-.095,.026],[x,(top+leafBottom-.012)/2,.01]);
 for(const y of [.34,.95]){box(g,p.hinge,[.051,.096,.071],[-.425,y,-.032]);rod(g,p.metal,[-.434,y-.056,-.069],[-.434,y+.056,-.069],.016,8);}
 box(g,p.hinge,[.096,.065,.048],[.373,.78,.041]);box(g,p.metal,[.064,.019,.038],[.374,.79,.068]);
 // Front and rear crossbars frame the floor opening. The raised leaf
 // has no solid base crossbar below it; the gap is visible end-to-end.
 for(const z of [-.43,.54]){
  const cross=box(g,p.plate,[.86,.032,.092],[0,.021,z]);
  scaleUV(cross.geometry,.86,.092);
 }
 g.userData.cableOpeningVisual=true;
}
function megaGate(g:T.Group,p:Palette,doors?:T.Group[]){
 // Original game prop based on the public product's moving 3D views.
 // The green leaf pairs and black mesh end sections are visually distinct.
 const green=new T.MeshStandardMaterial({name:'Green powder coat',color:'#217854',metalness:.25,roughness:.44});
 const dark=new T.MeshStandardMaterial({name:'Black coated steel',color:'#272d30',metalness:.38,roughness:.5});
 const greenPerf=p.perf.clone();greenPerf.name='Green perforated aluminium';greenPerf.color.set('#3a9f72');
 const blackPerf=p.perf.clone();blackPerf.name='Black perforated ends';blackPerf.color.set('#252a2d');
 const floor=p.plate.clone();floor.name='Embossed checker plate';floor.color.set('#3e4347');
 const h=1.22;
 const ramp=box(g,floor,[4.37,.055,1.15],[0,.032,0]);scaleUV(ramp.geometry,4.37,1.15);
 for(const z of [-.60,.60]){const lip=box(g,dark,[4.37,.025,.10],[0,.020,z]);lip.rotation.x=z<0?.16:-.16;}
 function leaf(cx:number,w:number,frameMat:T.Material,meshMat:T.Material,solidCenter:boolean,root=g){
  for(const x of [cx-w/2+.024,cx+w/2-.024])box(root,frameMat,[.048,h-.08,.07],[x,h/2+.055,0],.004);
  for(const y of [.10,.45,.84,1.24])box(root,frameMat,[w,.05,.07],[cx,y,0],.004);
  for(const dx of [-w/4,0,w/4])box(root,frameMat,[.029,h-.12,.042],[cx+dx,.68,.01]);
  for(const [y,hh] of [[.275,.29],[.645,.33],[1.04,.34]]){
   const geo=new T.PlaneGeometry(w-.09,hh);scaleUV(geo,w,hh);mesh(root,geo,meshMat,[cx,y,0]);
  }
  if(solidCenter)box(root,frameMat,[w*.43,h-.09,.025],[cx+(cx<0?1:-1)*w*.26,.675,.019],.003);
 }
 for(const side of [-1,1]){
  leaf(side*1.84,.67,dark,blackPerf,false);
  leaf(side*.75,1.48,green,greenPerf,true,doors?.[side<0?0:1]??g);
  for(const y of [.25,1.05]){const x=side*1.50;box(g,dark,[.085,.095,.076],[x,y,-.037],.004);rod(g,p.metal,[x,y-.05,-.078],[x,y+.05,-.078],.014,8);}
 }
 box(doors?.[0]??g,p.metal,[.12,.05,.045],[0,.57,.05],.004);
 for(const x of [-1.5,-.75,0,.75,1.5])box(g,dark,[.014,.008,1.14],[x,.063,0]);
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
/** One reusable, visual-only folded-to-upright game prop. The ground plate
 * remains flat and the perforated leaf rotates independently about its hinge. */
export function buildMojoFoldMotion(linked=false){
 const root=new T.Group(),floor=new T.Group(),leaf=new T.Group(),p=createPalette();
 groundPlate(floor,p,[[-.5,0],[.5,0]]);frame(leaf,p,1);compact(floor);compact(leaf);root.add(floor,leaf);
 // Linked version: rigid rear braces pivot on the plate, the foot of the leaf
 // slides in its track and the step rides level. Nothing stretches or swaps.
 const brace=new T.Group(),step=new T.Group(),B=FOLD.base,R=FOLD.reach;
 if(linked){
  leaf.children.forEach(o=>{o.position.y-=.065;});
  for(const x of [-.35,.35]){
   bead(floor,p.rails,[x,.085,-.05],[x,.064,-.51],.044,.043);
   bead(brace,p.metal,[x,R,.455],[x,0,0],.044,.048);box(brace,p.hinge,[.07,.056,.07],[x,R,.455],.004);
   bead(step,p.rails,[x,0,0],[x,0,-.255],.037,.037);
  }
  const tread=box(step,p.plate,[.9,.045,.24],[0,.015,-.225],.004);scaleUV(tread.geometry,.9,.24);
  for(const z of [-.11,-.345])box(step,p.rails,[.925,.018,.026],[0,.039,z],.003);
  compact(brace);compact(step);brace.position.set(0,B.y,B.z);root.add(brace,step);
 }
 function setOpen(t:number){
  t=T.MathUtils.clamp(t,0,1);leaf.rotation.x=(1-t)*Math.PI/2;leaf.position.y=.065;if(!linked)return;
  const {angle:a,hinge:h,rise,run}=foldLinkage(t);
  leaf.position.z=h;brace.rotation.x=Math.atan2(R,.455)-Math.atan2(rise,run);
  step.position.set(0,.065+.325*Math.sin(a)+.055*Math.cos(a),h+.325*Math.cos(a)-.055*Math.sin(a));
 }
 function dispose(){root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});const textures=new Set<T.Texture>();for(const m of Object.values(p)){for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);m.dispose();}for(const t of textures)t.dispose();root.removeFromParent();}
 setOpen(0);return {root,setOpen,dispose};
}
/** Independent leaf pivots for the fictional vehicle-gate show action. */
export function buildMegaGateMotion(){
 const root=new T.Group(),body=new T.Group(),doors=[new T.Group(),new T.Group()],p=createPalette();
 megaGate(body,p,doors);compact(body);const minY=new T.Box3().setFromObject(body).min.y;body.position.y=-minY;root.add(body);
 for(const [i,door] of doors.entries()){
  compact(door);const hinge=i===0?-1.5:1.5;
  for(const o of door.children)if(o instanceof T.Mesh){o.geometry.translate(-hinge,0,0);o.geometry.computeBoundingSphere();}
  door.position.set(hinge,-minY,0);root.add(door);
 }
 function dispose(){const mats=new Set<T.Material>(),tex=new Set<T.Texture>();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])mats.add(m);}});for(const m of mats){for(const v of Object.values(m))if(v instanceof T.Texture)tex.add(v);m.dispose();}for(const t of tex)t.dispose();root.removeFromParent();}
 return {root,doors,dispose};
}
// Black upright palette: preserve silver tread and original perforation map.
function blackUpright(p:Palette):Palette{
 const metal=p.metal.clone();metal.name='Black powder-coated aluminium';metal.color.set('#252c31');metal.metalness=.25;
 const rails=p.rails.clone();rails.color.set('#31393e');
 const perf=p.perf.clone();perf.name='Black perforated aluminium';perf.color.set('#353b40');
 const hinge=p.hinge.clone();hinge.color.set('#59646a');
 return {...p,metal,rails,perf,hinge};
}
function snakeRunner(g:T.Group,p:Palette){
 const left=new T.Group(),right=new T.Group();left.position.x=-.25;right.position.x=.25;g.add(left,right);
 groundPlate(left,p,[[-.25,0],[.25,0]]);frame(left,p,.5);support(left,p,.5);
 frame(right,p,.5,true);
 // Narrow doorway has only a threshold and small separate rails, not an entire plate.
 const t=box(right,p.plate,[.5,.033,.14],[0,.023,0]);scaleUV(t.geometry,.5,.14);
 for(const x of [-.215,.215]){box(right,p.rails,[.04,.04,.62],[x,.045,-.23]);bead(right,p.metal,[x,.65,-.04],[x,.065,-.49],.034);}
 g.userData.narrowLeafVisual=true;
}
function hingedCorner(g:T.Group,p:Palette,angle:number,flex:boolean){
 const {chord,rise}=pitBend(angle);
 const flexRise=.35*chord*Math.tan(angle*Math.PI/360);
 const path:P2[]=flex?[[-chord/2,0],[-chord*.15,-flexRise],[chord*.15,-flexRise],[chord/2,0]]:[[-chord/2,0],[0,-rise],[chord/2,0]];
 if(!flex){
  // Raised hinge between floor lobes; original fixed visual preset.
  groundPlate(g,p,path);
  // Visible junction separates the two plate lobes at the central hinge.
  box(g,p.rails,[.019,.013,1.05],[0,.071,-rise+.045]);
 }
 for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],dx=b[0]-a[0],dz=b[1]-a[1],w=Math.hypot(dx,dz),seg=new T.Group();seg.position.set((a[0]+b[0])/2,0,(a[1]+b[1])/2);seg.rotation.y=-Math.atan2(dz,dx);g.add(seg);
  frame(seg,p,w);
  if(!flex)for(const x of [-w*.28,w*.28]){bead(seg,p.rails,[x,.83,-.038],[x,.06,-.45],.035);bead(seg,p.rails,[x,.06,0],[x,.06,-.48],.04);}
 }
 for(const [x,z] of path.slice(1,-1)){
  box(g,p.flex,[.047,.97,.04],[x,.61,z]);for(const y of [.25,.60,.98])rod(g,p.hinge,[x,y-.055,z+.025],[x,y+.055,z+.025],.024,10);
 }
 g.userData.hingeCount=flex?2:1;g.userData.floorplateVisual=!flex;g.userData.staticAnglePreset=angle;
}
/** A fixed corner: one flat upright, with the bend shared between its two ends, so
 * each end edge lies square to the section it joins. The join points are the same as ever.
 * A colour on the braces tells the crew which corner it is: positive angles here turn the
 * line towards the crowd, negative ones away from it. */
const CORNER_MARK:Readonly<Record<string,string>>={'45':'#1f6fd6','-45':'#1f9d4d','22.5':'#f4f6f7','-22.5':'#ec5fa4'};
function fixedCorner(g:T.Group,p:Palette,angle:number){
 const {chord}=pitBend(angle),half=angle*Math.PI/360,s=Math.sin(half),c=Math.cos(half),e=chord/2;
 const edge=(d:number):P2[]=>[[-e+d*s,d*c],[e-d*s,d*c]],[fl,fr]=edge(.64),[rl,rr]=edge(-.55);
 poly(g,p,[fl,fr,rr,rl]);
 bead(g,p.metal,[fl[0],.035,fl[1]],[fr[0],.035,fr[1]],.033,.041);
 bead(g,p.rails,[rl[0],.035,rl[1]],[rr[0],.035,rr[1]],.030,.041);
 for(const [a,b] of [[fl,rl],[fr,rr]])bead(g,p.rails,[a[0],.034,a[1]],[b[0],.034,b[1]],.031,.034);
 frame(g,p,chord);
 // All but the gentle corner towards the crowd have a plain strip up the middle of the upright.
 if(angle!==22.5)box(g,p.metal,[chord*.24,.99,.016],[0,.645,.002]);
 // The sharp corner away from the crowd has one brace and no step; the others have two and a step.
 const one=angle<-30,at=one?[0]:[-chord*.35,chord*.35];
 if(one){
  bead(g,p.metal,[0,.97,-.035],[0,.065,-.47],.044,.048);
  bead(g,p.rails,[0,.085,-.05],[0,.064,-.49],.044,.043);
  box(g,p.hinge,[.070,.056,.070],[0,.965,-.047],.004);
 }else support(g,p,chord);
 const mark=new T.MeshStandardMaterial({name:'Corner colour mark',color:CORNER_MARK[String(angle)],metalness:0,roughness:.6}),foot=one?-.47:-.49;
 for(const x of at){const q=(k:number):Vec=>[x,.97-.905*k,-.035+(foot+.035)*k];bead(g,mark,q(.16),q(.40),.054,.058);}
}
export function pitVariantArt(id:PitVariantId):T.Group{
 const item=PIT_VARIANT_BY_ID[id],g=new T.Group();g.name=id;const p=createPalette();
 if(item.variant==='straight'){const w=item.nominalWidth??1;install(g,item.finish==='black'?blackUpright(p):p,[[-w/2,0],[w/2,0]]);}
 else if(item.variant==='angle'||item.variant==='reverse-angle'||item.variant==='flexible'){
  const {chord,rise}=pitBend(item.angleDeg!);
  if(flatCorner(item))fixedCorner(g,p,item.angleDeg!);
  else install(g,p,[[-chord/2,0],[0,-rise],[chord/2,0]],new Set(),item.variant==='flexible');
 }else if(item.variant==='wedge'){const {chord,rise}=pitBend(item.angleDeg!),w=item.nominalWidth??1;install(g,p,[[-chord*w/2,0],[0,-rise*w],[chord*w/2,0]]);}
 else if(item.variant==='vario'||item.variant==='footplate-free-flex')hingedCorner(g,p,item.angleDeg!,item.variant==='footplate-free-flex');
 else if(item.variant==='snake-runner')snakeRunner(g,p);
 else if(item.variant==='gate'){
  if(item.nominalWidth===2)install(g,p,[[-1,0],[0,0],[1,0]],new Set([0,1]));
  else install(g,p,[[-.5,0],[.5,0]],new Set([0]));
 }else if(item.variant==='cable-gate')cableGate(g,p);
 else if(item.variant==='mega-gate')megaGate(g,p);
 else if(item.variant==='snake-gate')install(g,p,[[-.5,0],[-.36,-.24],[.36,-.24],[.5,0]],new Set([1]),false,.55);
 else if(item.variant==='end')terminal(g,p,id==='pit-end-left');
 else if(item.variant==='folded')folded(g,p);
 else if(item.variant==='dolly')dolly(g,p,id==='pit-dolly-loaded');
 else if(item.variant==='queue')queue(g,p,id==='queue-belt-chrome-red');
 compact(g);const b=new T.Box3().setFromObject(g);if(item.variant==='dolly'||item.variant==='folded'){const sz=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());const target=item.variant==='dolly'?[1.265,1.7,1.478]:[.996,.1081,1.19];for(const o of g.children)if(o instanceof T.Mesh){o.geometry.translate(-center.x,-b.min.y,-center.z);o.geometry.scale(target[0]/sz.x,target[1]/sz.y,target[2]/sz.z);o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();}}else if(b.min.y!==0)for(const o of g.children)if(o instanceof T.Mesh)o.geometry.translate(0,-b.min.y,0);g.userData.visualOnly=true;if(item.connectors)g.userData.connectors=item.connectors;return g;
}
