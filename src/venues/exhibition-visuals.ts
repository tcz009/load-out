/** Exhibition-only presentation, no extra stock entries and no fake assembly. */
import * as T from 'three';
import type {Placement} from '../festival/festival-layout';
import {expoBays,expoPowerPoints,type VenueSpec} from './venue-plan';

const checkedTv:Record<string,readonly[number,number]>={'screen-tv-43':[.9949,.5675],'screen-tv-55':[1.2606,.7169],'screen-tv-65':[1.4820,.8414],'screen-tv-75':[1.7034,.96595]};
export function exhibitionTV(part:Placement,logo:T.Texture){
 const dims=checkedTv[part.id];if(!dims)return null;
 // Exact outer dimensions from the supplied 43/55/65/75 GLBs. The
 // visible display plane sits in front of the original dark screen, inside
 // its bezel; it is not a separate stock item.
 const w=part.size?.[0]??dims[0],h=part.size?.[1]??dims[1],d=part.size?.[2]??.1025,r=part.rotation?.[1]??0;
 const geo=new T.PlaneGeometry(w*.946,h*.914),mat=new T.MeshBasicMaterial({map:logo,transparent:true,opacity:0,toneMapped:false});
 const mesh=new T.Mesh(geo,mat);mesh.position.set(part.p[0]+Math.sin(r)*d*.46,part.p[1]+h*.5,part.p[2]+Math.cos(r)*d*.46);mesh.rotation.set(...(part.rotation??[0,0,0]));return mesh;
}
function tx(w:number,h:number,draw:(c:CanvasRenderingContext2D)=>void){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d')!);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;}
/** Three parallel berths in the service apron, not in the numbered bays. */
export function exhibitionBerth(spec:VenueSpec,slot:number){return new T.Vector3(spec.serviceStart[0]-7.5*(slot+1),0,spec.length/2-8.8);}
export function exhibitionStock(spec:VenueSpec,slot:number){return exhibitionBerth(spec,slot).add(new T.Vector3(-2.3,0,-3.5));}
export function exhibitionTruckRoute(spec:VenueSpec,slot:number){
 const target=exhibitionBerth(spec,slot),z=spec.length/2,x=spec.serviceStart[0],v=(x:number,z:number)=>new T.Vector3(x,0,z);
 // Enter through the service aperture and follow the front apron.
 // The 7.5t envelope clears the doorway and the other parked berths
 // on this compressed visual route; it is not a vehicle physics model.
 return new T.CatmullRomCurve3([v(x,z+14),v(x,z+4),v(x,z-1.5),v(x-1.5,z-2),v(target.x+1.7,z-2),v(target.x,z-6.4),target],false,'centripetal');
}
export function exhibitionFloorPlan(spec:VenueSpec){
 const group=new T.Group(),owned:{dispose():void}[]=[],bays=expoBays(spec.seed),points=expoPowerPoints(spec.seed);
 const plane=(w:number,h:number,x:number,z:number,mat:T.Material,y=.032)=>{const geo=new T.PlaneGeometry(w,h),m=new T.Mesh(geo,mat);m.rotation.x=-Math.PI/2;m.position.set(x,y,z);group.add(m);owned.push(geo);return m;};
 const makeMat=(t:T.Texture)=>{const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});owned.push(m,t);return m;};
 // Inset corner marks stay visible at the edges after the real carpet
 // and modular wall pieces arrive. The bay number sits just outside the
 // open entrance, so it remains visible when the stand is complete.
 for(const bay of bays){
 const texture=tx(256,256,c=>{c.clearRect(0,0,256,256);c.strokeStyle='#4da3cf';c.lineWidth=4;c.strokeRect(6,6,244,244);c.fillStyle='#4da3cf0c';c.fillRect(8,8,240,240);c.fillStyle='#e9f1f4';for(const [x,y]of [[8,8],[220,8],[8,220],[220,220]])c.fillRect(x,y,28,28);});plane(bay.width,bay.length,bay.x,bay.z,makeMat(texture),.012);
 const number=tx(384,120,c=>{c.fillStyle='#1d394d';c.fillRect(0,0,384,120);c.fillStyle='#f1f4f5';c.font='bold 60px system-ui';c.textAlign='center';c.fillText('BAY '+String(bay.id).padStart(2,'0'),192,81);});plane(1.65,.52,bay.x,bay.z+bay.length/2+.42,makeMat(number));
 }
 const cols=[...new Set(bays.map(b=>b.x))].sort((a,b)=>a-b),rows=[...new Set(bays.map(b=>b.z))].sort((a,b)=>a-b);
 const walkway=new T.MeshBasicMaterial({color:0xa7b5c1,transparent:true,opacity:.17,depthWrite:false});owned.push(walkway);
 for(let i=1;i<cols.length;i++)plane(Math.min(3.2,cols[i]-cols[i-1]-4.8),spec.length-24,(cols[i]+cols[i-1])/2,0,walkway,.008);
 for(let i=1;i<rows.length;i++)plane(spec.width-16,Math.min(3.0,rows[i]-rows[i-1]-4.8),-2,(rows[i]+rows[i-1])/2,walkway,.009);
 const aisleLabel=tx(512,80,c=>{c.fillStyle='#dbe6ed';c.font='bold 45px system-ui';c.textAlign='center';c.fillText('←  PUBLIC AISLE  →',256,54);});const aisleMat=makeMat(aisleLabel);
 for(let i=1;i<rows.length;i++)plane(4,.625,0,(rows[i]+rows[i-1])/2,aisleMat,.033);
 for(let slot=0;slot<3;slot++){
 const park=exhibitionBerth(spec,slot),stock=exhibitionStock(spec,slot),t=tx(160,440,c=>{c.strokeStyle='#dbb95e';c.lineWidth=4;c.strokeRect(5,5,150,430);c.fillStyle='#e9b44f1a';c.fillRect(8,8,144,424);c.fillStyle='#e9dbb3';c.font='bold 30px system-ui';c.textAlign='center';c.fillText('LOAD '+(slot+1),80,37);});plane(3.25,8.9,park.x,park.z,makeMat(t),.011);
 const st=tx(160,160,c=>{c.strokeStyle='#ffc95f';c.lineWidth=4;c.setLineDash([9,6]);c.strokeRect(6,6,148,148);c.setLineDash([]);c.fillStyle='#f7d798';c.font='bold 31px system-ui';c.textAlign='center';c.fillText('STOCK',80,73);c.fillText(String(slot+1),80,106);});plane(1.8,1.8,stock.x,stock.z,makeMat(st),.017);
 }
 const laneMat=new T.MeshBasicMaterial({color:0xe8b951,transparent:true,opacity:.75,depthWrite:false});owned.push(laneMat);
 const x=spec.serviceStart[0],entry=spec.length/2;
 for(const side of [-1,1])for(let z=entry+12;z>entry-15;z-=1.9)plane(.10,1.0,x+side*2.6,z,laneMat,.029);
 for(const point of points){const t=tx(160,160,c=>{c.fillStyle='#205b5e';c.fillRect(0,0,160,160);c.strokeStyle='#a3e6da';c.lineWidth=6;c.strokeRect(6,6,148,148);c.fillStyle='#d6fbef';c.font='bold 56px system-ui';c.textAlign='center';c.fillText('P'+point.id,80,95);});plane(.89,.89,point.x,point.z,makeMat(t));}
 const service=tx(512,112,c=>{c.fillStyle='#563f20';c.fillRect(0,0,512,112);c.fillStyle='#ffdb79';c.font='bold 54px system-ui';c.textAlign='center';c.fillText('CREW LOAD-IN ONLY',256,78);});plane(4.25,.93,x,entry-1.25,makeMat(service));
 return {group,owned};
}
/** Low-cost white booth wash: no concert shafts or night sky in an exhibition. */
export function boothWashTexture(){return tx(128,128,c=>{const gr=c.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,242,204,.70)');gr.addColorStop(.45,'rgba(255,247,222,.24)');gr.addColorStop(1,'rgba(255,250,222,0)');c.fillStyle=gr;c.fillRect(0,0,128,128);});}
export function boothWash(x:number,z:number,map:T.Texture,width=3.7){
 const m=new T.Mesh(new T.PlaneGeometry(width,width),new T.MeshBasicMaterial({map,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));m.position.set(x,.055,z);m.rotation.x=-Math.PI/2;return m;
}
