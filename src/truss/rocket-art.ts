/** Original game-scale cutaway art for the Rocket, Holloway Road.
 * Architectural references (not copied imagery):
 * London Met's Special Collections: https://collections.londonmet.ac.uk/pages/therocket
 * Restored Great Hall photographs: https://www.londonmet.ac.uk/about/venue-hire/our-spaces/great-hall/
 * Later downstairs bar photos: https://www.londonmet.ac.uk/about/venue-hire/great-hall/
 * 1994 second arena flyer: https://thematerialrecord.org/object/tmr-000655/one-nation-the-birthday-ball/
 * All dimensions and production positions are illustrative; the university
 * documents a mid-1990s vertical division, not an exact 1994 floor plan.
 */
import * as T from 'three';
import {roomSurfaceMaterial} from './room-environment-art';

export const isRocketRoom=(id:string|undefined)=>id==='rocket-great-hall-inspired'||id==='rocket-classics-inspired';
type Row=[number,number,number,number,number,number];
const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:.84,side:T.DoubleSide});
function batchBox(group:T.Group,rows:Map<number,Row[]>){
 for(const [color,list] of rows){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material(color),list.length);
  const m=new T.Matrix4();for(const [i,[x,y,z,sx,sy,sz]] of list.entries()){m.makeScale(sx,sy,sz);m.setPosition(x,y,z);mesh.setMatrixAt(i,m);}
  mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
 }
}
function face(group:T.Group,name:string,shape:T.Shape,color:number,x:number,y:number,z:number,yaw=0){
 const mesh=new T.Mesh(new T.ShapeGeometry(shape,18),material(color));mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=yaw;group.add(mesh);
}
const roundedArch=(width:number,height:number)=>{
 const r=width/2,spring=height-r,shape=new T.Shape();
 shape.moveTo(-r,0);shape.lineTo(r,0);shape.lineTo(r,spring);shape.absarc(0,spring,r,0,Math.PI);shape.lineTo(-r,0);return shape;
};
function prosceniumShape(width:number,height:number){
 const r=width/2,s=new T.Shape();
 s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,height*.58);
 s.bezierCurveTo(r*.48,height*.55,r*.48,height,r*.02,height);
 s.bezierCurveTo(-r*.47,height,-r*.46,height*.55,-r,height*.58);s.closePath();return s;
}
/** Elliptical barrel vault segment. Side nearest the editor remains intentionally
 * cut away, so the illustrative roof never hides floor equipment or pick targets. */
function vaultStrip(group:T.Group,name:string,w:number,spring:number,rise:number,z0:number,z1:number,t0:number,t1:number,color:number,steps=24){
 const p:number[]=[],idx:number[]=[];
 for(let i=0;i<=steps;i++){const t=t0+(t1-t0)*i/steps,x=w*.5-w*.5*Math.cos(t),y=spring+rise*Math.sin(t);p.push(x,y,z0,x,y,z1);}
 for(let i=0;i<steps;i++){const j=i*2;idx.push(j,j+2,j+1,j+1,j+2,j+3);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,material(color));mesh.name=name;group.add(mesh);
}
function vaultRibbon(group:T.Group,name:string,w:number,spring:number,rise:number,z0:number,z1:number,t0:number,t1:number,color:number){
 vaultStrip(group,name,w,spring-.07,rise,z0,z1,t0,t1,color,24);
}
/** Small original yellow-stock masonry texture. No downloaded surface images. */
function stockBrick(w:number,h:number){
 const c=document.createElement('canvas');c.width=256;c.height=256;const ctx=c.getContext('2d');
 if(ctx){ctx.fillStyle='#766957';ctx.fillRect(0,0,256,256);for(let row=0;row<12;row++)for(let col=-1;col<6;col++){
  const x=col*44+(row%2)*22,y=row*(256/12),q=((row*29+col*13+43)%17+17)%17;
  ctx.fillStyle=['#b39268','#c6aa7d','#b99d71','#c5ad85'][q%4];ctx.fillRect(x+.9,y+1,42,256/12-2);
  ctx.fillStyle='rgba(255,240,205,.18)';ctx.fillRect(x+1.5,y+1.5,40,1);
 }}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(w/2.4,h/1.8);
 return new T.MeshStandardMaterial({map,roughness:.91,side:T.DoubleSide});
}
function panel(group:T.Group,mat:T.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number){
 const m=new T.Mesh(new T.BoxGeometry(sx,sy,sz),mat);m.receiveShadow=true;m.position.set(x,y,z);group.add(m);return m;
}
export function addRocketArt(parent:T.Group,w:number,d:number,h:number,lower:boolean){
 const g=new T.Group();g.name=lower?'rocket-classics-architecture':'rocket-great-hall-architecture';parent.add(g);
 const rows=new Map<number,Row[]>(),box=(x:number,y:number,z:number,sx:number,sy:number,sz:number,c:number)=>{const list=rows.get(c)??[];list.push([x,y,z,sx,sy,sz]);rows.set(c,list);};
 const cream=0xe2d9c4,plaster=0xd9d5cc,shadow=0xa89e8d,trim=0x584b41,dark=0x252126,bronze=0x947c56;
 const floor=panel(g,roomSurfaceMaterial('theatre',true,w,d),w/2,-.045,d/2,w,.085,d);floor.name='rocket-stained-wood-floor';
 if(lower){
  // Later café-bar images establish a lower, informal open-plan space;
  // these original scenic choices are not evidence of the 1994 room geometry.
  panel(g,material(0x353031),w/2,h/2,-.13,w+.24,h,.22);
  panel(g,material(0x57483a),-.13,h/2,d/2,.22,h,d+.22);
  for(const z of [2.5,6.5,10.5]){
   box(.37,h*.5,z,.42,h,.42,cream);
   box(.38,h-.2,z,.66,.35,.66,shadow);
   box(w*.21,h-.16,z,w*.42,.20,.62,plaster);
   for(const x of [1.5,3.5,5.2])if(x<w*.42)box(x,h-.28,z,.18,.04,.18,0xcfb89a);
  }
  // Half dropped ceiling in cutaway, warm ceiling fascia and dark exposed bays.
  panel(g,material(0x292a2e),w*.215,h-.04,d*.53,w*.43,.14,d*.82);
  box(w*.425,h-.25,d*.53,.20,.34,d*.82,cream);
  for(let x=1;x<w;x+=2){box(x,.8,.04,1.66,1.4,.12,0x4a3a36);box(x,1.57,.095,1.8,.07,.15,bronze);}
  for(let z=2;z<d;z+=3){box(.04,.8,z,.12,1.4,2.5,0x544139);box(.13,1.54,z,.12,.08,2.6,bronze);}
  // Decorative doorway surround only, not a bar fixture or physical obstacle.
  box(w-.9,1.15,.17,.10,2.3,.26,cream);box(w-2.4,1.15,.17,.10,2.3,.26,cream);box(w-1.65,2.35,.17,1.6,.14,.26,cream);
 }else{
  const spring=h*.51,rise=h-spring;
  panel(g,stockBrick(w,spring),w/2,spring/2,-.13,w+.26,spring,.24);
  panel(g,stockBrick(d,spring),-.13,spring/2,d/2,.24,spring,d+.26);
  // Curved rear gable follows the full vault profile. Light plaster fills it.
  const gable=new T.Shape();gable.moveTo(0,0);gable.lineTo(w,0);
  for(let i=0;i<=36;i++){const t=Math.PI-Math.PI*i/36;gable.lineTo(w*.5-w*.5*Math.cos(t),rise*Math.sin(t));}
  gable.closePath();face(g,'rocket-vault-gable',gable,plaster,0,spring,-.012);
  const vaultEnd=Math.PI*.33;
  vaultStrip(g,'rocket-cutaway-barrel-vault',w,spring+.015,rise,0,d,0,vaultEnd,plaster);
  for(let z=.15;z<d;z+=3.8){
   const end=z<.5?Math.PI:vaultEnd;
   vaultRibbon(g,'rocket-vault-moulding',w,spring,rise,z-.045,z+.12,0,end,cream);
   for(const t of [.13,.38,.64,.90]){
    if(t>vaultEnd-.04)continue;
    vaultRibbon(g,'rocket-coffer-trim',w,spring,rise,z+.20,Math.min(z+3.55,d),t-.012,t+.03,shadow);
    // Relief rosettes on the curved ceiling, batched small faux-stucco flowers.
    const x=w*.5-w*.5*Math.cos(t+.11),y=spring+rise*Math.sin(t+.11)-.1,mid=Math.min(z+1.8,d-.3);
    if(mid<z+.45||t+.11>vaultEnd)continue;
    box(x,y,mid,.23,.08,.23,cream);
    for(const offset of [-.18,.18]){box(x,y,mid+offset,.13,.06,.16,cream);box(x+offset,y,mid,.16,.06,.13,cream);}
   }
  }
  // Side wall triplets with arch mouldings, yellow-brick piers, sills and cornice.
  const bays=Math.max(4,Math.round((d-1.8)/3.5)),pitch=(d-1.2)/bays;
  for(let j=0;j<bays;j++){
   const z=.65+pitch*(j+.5);
   box(.04,spring*.5,z-pitch*.5,.28,spring,.34,cream);
   box(.14,spring-.25,z-pitch*.5,.37,.5,.51,trim);
   box(.14,.45,z-pitch*.5,.36,.18,.5,trim);
   const archW=(pitch-.48)/3,archH=spring-1.16;
   for(let k=-1;k<=1;k++){
    const pz=z+k*archW;
    face(g,'rocket-side-arch-surround',roundedArch(archW+.02,archH+.18),trim,.025,.61,pz,Math.PI/2);
    face(g,'rocket-side-arch-panel',roundedArch(archW-.19,archH-.06),cream,.045,.70,pz,Math.PI/2);
    // Select pale inset glass and carved sill, no claimed original window positions.
    face(g,'rocket-arched-panel-inset',roundedArch(archW-.36,archH*.69),0xbfc4bc,.057,.86,pz,Math.PI/2);
    box(.073,.69,pz,.13,.07,archW-.16,bronze);
   }
  }
  for(const [y,sy,color] of [[.55,.07,trim],[spring-.28,.14,trim],[spring-.10,.10,cream],[spring+.02,.13,cream]]){
   box(.055,y,d/2,.13,sy,d,color);box(w*.5,y,.045,w,sy,.13,color);
  }
  // Raised stage and black curtains under the distinctive curved crown of the
  // restored hall, echoed as fixed scenery behind the editable virtual stage.
  const c=w*.5,stageW=Math.min(w*.64,11.7),stageH=spring+rise*.52,base=.17;
  face(g,'rocket-proscenium-plaster-crown',prosceniumShape(stageW+.38,stageH+.16),cream,c,base,.065);
  face(g,'rocket-proscenium-dark-opening',prosceniumShape(stageW,stageH),dark,c,base,.09);
  for(let x=c-stageW*.48;x<c+stageW*.49;x+=.30)box(x,1.65,.145,.19,2.88,.08,(Math.round(x*10)%3===0?0x382b33:dark));
  for(const side of [-1,1]){
   const x=c+side*(stageW*.5+.15);
   box(x,1.64,.20,.30,3.35,.48,trim);
   box(x,3.35,.20,.47,.21,.53,cream);
   box(x,.16,.20,.50,.24,.56,cream);
  }
  // Fixed shallow white stage lip is placed at back only; movable stage risers
  // define the player's playable setup (never obstruct layout validation).
  box(c,.11,.34,stageW,.22,.85,trim);
  box(c,.225,.34,stageW,.025,.85,plaster);
 }
 batchBox(g,rows);
}
