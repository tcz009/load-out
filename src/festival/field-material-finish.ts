import * as T from 'three';

type Finish='galvanised'|'plywood'|'powdercoat'|'grille';
const textures=new Map<Finish,T.CanvasTexture>();
function finishTexture(kind:Finish){
  const existing=textures.get(kind);if(existing)return existing;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d')!;
  let n=37241;const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  ctx.fillStyle='#f8f8f8';ctx.fillRect(0,0,128,128);
  if(kind==='galvanised'){
    for(let i=0;i<220;i++){const x=rand()*128,y=rand()*128,r=2+rand()*7;ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x-r*.25,y-r*.8);ctx.lineTo(x+r*.7,y-r*.55);ctx.lineTo(x+r,y+r*.4);ctx.lineTo(x-r*.2,y+r*.8);ctx.closePath();const v=222+Math.floor(rand()*32);ctx.fillStyle=`rgba(${v},${v},${v},.22)`;ctx.fill();}
    for(let i=0;i<90;i++){ctx.strokeStyle='rgba(110,110,110,.09)';const x=rand()*128,y=rand()*128;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+4+rand()*16,y+rand()*1.5);ctx.stroke();}
  }else if(kind==='plywood'){
    const gradient=ctx.createLinearGradient(0,0,0,128);for(let i=0;i<16;i++){const v=224+Math.floor(rand()*29);gradient.addColorStop(i/15,`rgb(${v},${v},${v})`);}ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
    for(let i=0;i<180;i++){const y=rand()*128,x=rand()*128;ctx.strokeStyle=`rgba(120,120,120,${rand()*.1})`;ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+14,y+(rand()-.5)*4,x+25,y+(rand()-.5)*4,x+50,y);ctx.stroke();}
  }else if(kind==='grille'){
    ctx.fillStyle='#f1f1f1';ctx.fillRect(0,0,128,128);for(let y=2;y<128;y+=4)for(let x=2;x<128;x+=4){ctx.fillStyle='#adadad';ctx.beginPath();ctx.arc(x,y,.85,0,Math.PI*2);ctx.fill();}
  }else{
    for(let i=0;i<1300;i++){const x=rand()*128,y=rand()*128,v=195+Math.floor(rand()*60);ctx.fillStyle=`rgba(${v},${v},${v},.15)`;ctx.fillRect(x,y,1,1);}
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;textures.set(kind,tex);return tex;
}
/** Only touch previously untextured, compatible materials in the flagship scene.
 * Original GLB bytes, material colours, dimensions and author-supplied textures remain intact. */
export function fieldMaterialFinish(id:string,mat:T.Material,hasUV:boolean){
  if(!hasUV||!(mat instanceof T.MeshStandardMaterial)||mat.map||mat.transparent)return;
  let kind:Finish|undefined;
  if(mat.metalness>=.45&&/festival-(truss|ledger|standard|diagonal|base-jack|deck)|steelshield|pit-|power-/.test(id))kind='galvanised';
  else if(/^(festival-deck|low-deck-top)/.test(id)&&mat.roughness>.57&&mat.metalness<.4)kind='plywood';
  else if(/^power-(generator|site-distro|stage-distro)/.test(id)&&mat.roughness>.5)kind='powdercoat';
  else if(/^(festival-(pa|line-array|speaker|sub|led)|show-(speaker|sub))/.test(id)&&mat.roughness>.6&&mat.color.r+mat.color.g+mat.color.b<.25)kind='grille';
  if(kind){mat.map=finishTexture(kind);mat.needsUpdate=true;}
}

/** Field fleet has owner-supplied vertex-colour GLBs without UVs. Keep the rig,
 * colours and node names; add subtle surface shading to its own geometry only. */
export function fieldVehicleFinish(root:T.Group){
 root.updateMatrixWorld(true);const seen=new Set<T.BufferGeometry>();const point=new T.Vector3();
 root.traverse(o=>{if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return;const mat=o.material;if(!['paint','metallic','rubber'].includes(mat.name)||seen.has(o.geometry))return;
  const g=o.geometry;seen.add(g);const p=g.getAttribute('position'),prior=g.getAttribute('color');if(!p)return;const cols=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);const dirt=Math.max(0,Math.min(1,(.90-point.y)/.90));const variation=.96+.025*Math.sin(point.x*17.3+point.z*8.1)+.01*Math.sin(point.y*22.1);const v=variation*(1-.15*dirt);let r=prior?prior.getX(i):1,gc=prior?prior.getY(i):1,b=prior?prior.getZ(i):1;cols.set([r*v,gc*v*(1-.04*dirt),b*v*(1-.10*dirt)],i*3);}
  g.setAttribute('color',new T.BufferAttribute(cols,3));mat.vertexColors=true;mat.roughness=mat.name==='paint'?.43:mat.name==='rubber'?.86:.42;mat.needsUpdate=true;
 });
}
export function fieldVehicleContact(root:T.Group,width:number,length:number){
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d')!,gradient=ctx.createRadialGradient(32,32,3,32,32,31);gradient.addColorStop(0,'rgba(10,16,20,.46)');gradient.addColorStop(.58,'rgba(10,16,20,.23)');gradient.addColorStop(1,'rgba(10,16,20,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);const tex=new T.CanvasTexture(c);const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});const plane=new T.Mesh(new T.PlaneGeometry(width,length),mat);plane.rotation.x=-Math.PI/2;plane.position.y=.055;plane.renderOrder=1;root.add(plane);
}
