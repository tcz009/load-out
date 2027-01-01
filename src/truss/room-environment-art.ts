/**
 * Original deterministic surface materials for fictional cutaway room shells.
 * No network textures, asset downloads, real venue measurements or game objects.
 * Each room owns its three small generated CanvasTextures for easy disposal.
 */
import * as THREE from 'three';
import type { ClubProfile } from './room-blueprint';

type SurfaceKind='carpet'|'wallpaper'|'concrete'|'brick'|'panel'|'theatre'|'acoustic'|'metal'|'wood'|'plaster'|'honeybrick'|'glazed';
export type TheatreSkin='plaster'|'honeybrick'|'glazed'|'wood';

const S=256;
const rgb=(v:string):[number,number,number]=>[parseInt(v.slice(0,2),16),parseInt(v.slice(2,4),16),parseInt(v.slice(4,6),16)];
function rng(seed:number):()=>number{
 let s=seed>>>0;
 return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function tile(kind:SurfaceKind):HTMLCanvasElement{
 const canvas=document.createElement('canvas');canvas.width=canvas.height=S;
 const ctx=canvas.getContext('2d');
 if(!ctx)return canvas;
 const seed={carpet:19,wallpaper:79,concrete:223,brick:119,panel:45,theatre:305,acoustic:937,metal:63,wood:729,plaster:166,honeybrick:167,glazed:168}[kind];
 const random=rng(seed),base=rgb({carpet:'667784',wallpaper:'d3c4a9',concrete:'4f5358',brick:'6b3932',panel:'645e58',theatre:'68252e',acoustic:'282c34',metal:'4a515c',wood:'584638',plaster:'d2a565',honeybrick:'c78c47',glazed:'14665f'}[kind]);
 // Seamless coarse and fine micro-variation (wrap noise lattice).
 const n=8,field=Array.from({length:n*n},()=>random()-.5);
 const sample=(x:number,y:number)=>{const ix=x*n/S,iy=y*n/S,i=Math.floor(ix),j=Math.floor(iy),u=ix-i,v=iy-j;
  const at=(a:number,b:number)=>field[((b+n)%n)*n+(a+n)%n];
  return mix(mix(at(i,j),at(i+1,j),u),mix(at(i,j+1),at(i+1,j+1),u),v);};
 const im=ctx.createImageData(S,S);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const grain=(random()-.5)*(kind==='carpet'?25:10),coarse=sample(x,y)*(kind==='concrete'?19:kind==='brick'?23:kind==='wood'?8:15);
  const weave=kind==='carpet'?(x%4===0?4:-2)+(y%3===0?-3:2):kind==='theatre'?3*Math.sin(x*.393):kind==='wallpaper'?1.5*Math.sin(x*.393):0;
  const i=(y*S+x)*4;for(let c=0;c<3;c++)im.data[i+c]=base[c]+grain+coarse+weave;
  im.data[i+3]=255;
 }
 ctx.putImageData(im,0,0);
 if(kind==='brick'){
  // Running-bond masonry, subtle old mortar and differently shaded bricks.
  const rows=12,cw=S/6,rh=S/rows;
  for(let j=0;j<rows;j++){
   const y=j*rh,offset=(j%2)*cw/2;
   for(let i=-1;i<6;i++){
    const x=i*cw+offset,shade=random()-.5;
    ctx.fillStyle=shade<0?`rgba(22,13,15,${Math.abs(shade)*.35})`:`rgba(193,120,93,${shade*.20})`;
    ctx.fillRect(x+1,y+1,cw-2,rh-2);
    ctx.fillStyle='rgba(209,170,137,.20)';ctx.fillRect(x+1,y+1,cw-2,1);
    ctx.fillStyle='rgba(35,21,19,.36)';ctx.fillRect(x+cw-1,y+1,1,rh-2);
   }
   ctx.fillStyle='rgba(35,30,30,.66)';ctx.fillRect(0,y,S,1.3);
  }
 }else if(kind==='honeybrick'||kind==='glazed'){
  // Warm brick, or bevelled teal tiles that catch the light along the top.
  const glazed=kind==='glazed',rows=glazed?8:18,cols=glazed?4:6,cw=S/cols,rh=S/rows,joint=glazed?1.6:1.8;
  for(let j=0;j<rows;j++)for(let i=-1;i<cols;i++){
   const x=i*cw+(j%2)*cw/2,y=j*rh,shade=random()-.5;
   const paint=(style:string,dx:number,dy:number,w:number,h:number)=>{ctx.fillStyle=style;for(const o of [0,S])ctx.fillRect(x+dx+(x<0?o:0),y+dy,w,h);};
   paint(shade<0?`rgba(${glazed?'3,40,42':'92,48,14'},${-shade*.62})`:`rgba(${glazed?'70,190,176':'250,202,128'},${shade*.4})`,0,0,cw,rh);
   paint(glazed?'rgba(178,235,222,.34)':'rgba(255,226,170,.26)',joint,joint,cw-joint*2,glazed?2:1);
   paint('rgba(24,16,12,.26)',joint,rh-joint-1.4,cw-joint*2,1.4);
   paint(glazed?'rgba(186,176,142,.62)':'rgba(120,92,62,.72)',0,0,cw,joint*.8);paint(glazed?'rgba(186,176,142,.62)':'rgba(120,92,62,.72)',0,0,joint*.8,rh);
  }
 }else if(kind==='concrete'){
  // Expansion seams and a softened concrete texture, no marks showing invented layout.
  ctx.fillStyle='rgba(36,39,44,.32)';ctx.fillRect(0,0,S,1);ctx.fillRect(0,0,1,S);
  ctx.fillStyle='rgba(166,171,177,.18)';ctx.fillRect(1,1,S,1);ctx.fillRect(1,1,1,S);
 }else if(kind==='wood'){
  // Dark stained theatre boards, staggered seams and restrained lengthwise grain.
  const rowH=S/16;
  for(let row=0;row<16;row++){
   const y=row*rowH,joint=((row%4)*S/4);
   const shade=random()-.5;ctx.fillStyle=shade<0?`rgba(15,8,5,${-shade*.42})`:`rgba(186,137,87,${shade*.18})`;
   ctx.fillRect(0,y,S,rowH);
   ctx.fillStyle='rgba(21,15,12,.45)';ctx.fillRect(0,y,S,1);ctx.fillRect(joint,y,1,rowH);
   ctx.fillStyle='rgba(167,126,89,.12)';ctx.fillRect(0,y+1,S,1);
   for(let q=0;q<5;q++){const yy=y+2+random()*(rowH-4);
    ctx.strokeStyle=`rgba(31,22,16,${.025+random()*.08})`;ctx.beginPath();ctx.moveTo(0,yy);ctx.bezierCurveTo(S*.32,yy+1,S*.68,yy-1,S,yy);ctx.stroke();
   }
  }
 }else if(kind==='metal'){
  // Repeating painted ribbed steel clad bay.
  for(let x=0;x<S;x+=32){
   const gradient=ctx.createLinearGradient(x,0,x+9,0);
   gradient.addColorStop(0,'rgba(11,21,29,.34)');gradient.addColorStop(.4,'rgba(180,201,218,.18)');gradient.addColorStop(1,'rgba(11,21,29,0)');
   ctx.fillStyle=gradient;ctx.fillRect(x,0,9,S);
  }
 }else if(kind==='acoustic'){
  ctx.fillStyle='rgba(8,10,15,.30)';
  for(let y=2;y<S;y+=8)for(let x=2;x<S;x+=8){ctx.beginPath();ctx.arc(x,y,1.1,0,Math.PI*2);ctx.fill();}
 }else if(kind==='carpet'){
  // Low-contrast woven pin-dot motif, small enough to read as carpet rather than grid.
  ctx.fillStyle='rgba(213,207,182,.12)';
  for(let y=6;y<S;y+=16)for(let x=6;x<S;x+=16){ctx.fillRect(x,y,2,2);ctx.fillRect(x+4,y+4,1,1);}
 }
 return canvas;
}
function surfaceKind(profile:ClubProfile|undefined,floor:boolean):SurfaceKind{
 if(floor)return (profile==='theatre'||profile==='lambden-theatre')?'wood':profile?'concrete':'carpet';
 if(profile==='retro'||profile==='bagleys-main'||profile==='bagleys-gold')return 'brick';
 if(profile==='theatre'||profile==='lambden-theatre')return 'plaster';
 if(profile==='box')return 'acoustic';
 if(profile==='historic-press'||profile==='inkwells')return 'concrete';
 return profile?'metal':'wallpaper';
}

/** Caller owns the returned map; shell disposal must dispose it with the material. */
export function roomSurfaceMaterial(profile:ClubProfile|undefined,floor:boolean,width:number,height:number):THREE.MeshStandardMaterial{
 const kind=surfaceKind(profile,floor),map=new THREE.CanvasTexture(tile(kind));
 map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;
 const scale=kind==='brick'?1.5:kind==='carpet'?2.8:kind==='wallpaper'?1.8:kind==='concrete'?3.6:kind==='theatre'?1.4:kind==='metal'?2.4:kind==='wood'?2.5:kind==='plaster'?2.6:1.6;
 map.repeat.set(Math.max(.5,width/scale),Math.max(.5,height/scale));
 map.anisotropy=2;
 return new THREE.MeshStandardMaterial({map,roughness:floor?(kind==='wood'?.68:profile?.84:.93):kind==='metal'?.58:.86,metalness:kind==='metal'?.18:0,color:!floor&&profile==='bagleys-main'?0xb099c9:!floor&&profile==='bagleys-gold'?0xe6b476:0xffffff});
}

/** Repeating finish for the made-up theatre's own fittings. Null where nothing can be drawn (unit tests). */
export function theatreSkin(kind:TheatreSkin):THREE.Texture|null{
 if(typeof document==='undefined')return null;
 const map=new THREE.CanvasTexture(tile(kind));map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
 return map;
}
