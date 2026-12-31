/** City Celebration dressing: a fictional night plaza, its crew yard and the
 * decorative light pictures. Screen art only. It never reads or changes the
 * shift's state, stock, cues or score. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeMojoCrew} from '../barrier/mojo-crew-actor';
import {YARD} from './city-yard';

export const MAX_ART_POINTS=900;
export const CITY_SKY=0x16264a;
/** Fence bays (three metres each) left open so the van has a way out. */
export const GATE_BAYS:ReadonlySet<number>=new Set([7,8,9]);
type Shot={fov:number;at:readonly [number,number,number];look:readonly [number,number,number]};
export const CITY_CAMERA:Record<'crew'|'show',Shot>={
 crew:{fov:42,at:[10.5,11.5,19],look:[-2.25,-.6,-3]},
 show:{fov:56,at:[0,5.6,17.5],look:[0,6.7,-9]}
};
export type ArtPoint={x:number;y:number;z:number;r:number;g:number;b:number};

/** One mesh per material. The picture is the same, with far fewer draws. */
export function bakeByMaterial(root:T.Object3D):T.Group{
 root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),lists=new Map<string,{mat:T.Material;geos:T.BufferGeometry[]}>(),out=new T.Group(),used=new Set<T.BufferGeometry>();
 root.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;used.add(o.geometry);const g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld)),key=o.material.uuid+!!g.index+Object.keys(g.attributes).sort().join();const list=lists.get(key)??{mat:o.material as T.Material,geos:[] as T.BufferGeometry[]};list.geos.push(g);lists.set(key,list);});
 for(const {mat,geos} of lists.values()){const merged:T.BufferGeometry|null=geos.length>1?mergeGeometries(geos,false):null,parts:T.BufferGeometry[]=merged?[merged]:geos;if(merged)geos.forEach(g=>g.dispose());for(const g of parts){const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;out.add(m);}}
 used.forEach(g=>g.dispose());return out;
}

const GLYPHS:Record<string,string[]>={
 L:['10000','10000','10000','10000','10000','10000','11111'],O:['01110','10001','10001','10001','10001','10001','01110'],
 A:['01110','10001','10001','11111','10001','10001','10001'],D:['11110','10001','10001','10001','10001','10001','11110'],
 U:['10001','10001','10001','10001','10001','10001','01110'],T:['11111','00100','00100','00100','00100','00100','00100']};
/** Decorative still pictures for the City Celebration cue cards. */
export function cityArtwork(index:number):ArtPoint[]{
 const out:ArtPoint[]=[],c=new T.Color(),gold=new T.Color(0xffd05c),pink=new T.Color(0xff5fae),violet=new T.Color(0x9a7bff),cyan=new T.Color(0x4fe3ff),white=new T.Color(0xfff4d8);
 const put=(x:number,y:number,a:T.Color,b=a,k=0,level=1)=>{c.copy(a).lerp(b,T.MathUtils.clamp(k,0,1)).multiplyScalar(level);out.push({x,y,z:0,r:c.r,g:c.g,b:c.b});};
 /** Even spacing along any outline, so no picture has bright clumps. */
 const trace=(path:(t:number)=>readonly [number,number],gap:number,each:(x:number,y:number,t:number)=>void,closed=true)=>{let last=path(0);const first=last;each(last[0],last[1],0);for(let i=1;i<1400;i++){const p=path(i/1400);if(Math.hypot(p[0]-last[0],p[1]-last[1])<gap)continue;if(closed&&i>1200&&Math.hypot(p[0]-first[0],p[1]-first[1])<gap*.8)break;each(p[0],p[1],i/1400);last=p;}};
 if(index===2){
  // Solid lettering: every cell of the letter is a two by two block of lights.
  ['LOAD','OUT'].forEach((line,row)=>{const width=line.length*6-1;[...line].forEach((letter,li)=>GLYPHS[letter]!.forEach((bits,y)=>[...bits].forEach((bit,x)=>{if(bit==='1')for(const dx of [-.2,.2])for(const dy of [-.2,.2]){const px=(li*6+x-(width-1)/2)*.80+dx*.80,py=(7.1-row*8.6-y)*.80+dy*.80;put(px,py,row?pink:gold,row?violet:pink,row?(-py-.2)/7:(6-py)/8);}})));});
  for(const s of [-1,1])trace(t=>{const a=(t-.5)*1.9;return [10.6*Math.sin(a),s*(8.2-3.0*(1-Math.cos(a)))-.35];},.42,(x,y,t)=>put(x,y,cyan,white,1-Math.abs(t-.5)*2,.35+.65*(1-Math.abs(t-.5)*2)),false);
 }else if(index===0){
  const star=(outer:number,inner:number,turn:number)=>(t:number)=>{const q=t*10,i=Math.floor(q)%10,f=q-Math.floor(q),p=(n:number)=>{const a=n*Math.PI/5+Math.PI/2+turn,r=n%2?inner:outer;return [Math.cos(a)*r,Math.sin(a)*r] as const;},a=p(i),b=p((i+1)%10);return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f] as const;};
  trace(star(6.6,3.0,0),.36,(x,y)=>put(x,y,gold,white,.3));trace(star(4.7,2.1,0),.36,(x,y)=>put(x,y,gold,pink,.55,.9));trace(star(2.7,1.2,0),.36,(x,y)=>put(x,y,pink,violet,.4,.85));
  // Rays open out from between and beyond the points and fade as they go.
  for(let i=0;i<20;i++){const a=i*Math.PI/10+Math.PI/2,from=i%4===0?7.4:i%2?5.6:4.2,to=i%2?8.2:9.2;for(let r=from;r<=to;r+=.44){const k=(r-from)/(to-from);put(Math.cos(a)*r,Math.sin(a)*r,i%2?cyan:gold,violet,k,1-.68*k);}}
 }else{
  const heart=(s:number)=>(t:number)=>{const a=t*Math.PI*2;return [s*16*Math.sin(a)**3,s*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))+.7] as const;};
  for(const [s,a,b,level] of [[.54,pink,white,1],[.445,pink,violet,.9],[.345,violet,pink,.75],[.24,gold,pink,.8],[.13,white,gold,.95]] as const)trace(heart(s),.37,(x,y)=>put(x,y,a,b,(y+8)/20,level));
  // Two open wings of light either side.
  for(const s of [-1,1])for(const [r,level] of [[10.2,.8],[11.2,.42]] as const)trace(t=>{const a=(t-.5)*1.15;return [s*r*Math.cos(a),r*Math.sin(a)*.86+.4];},.44,(x,y,t)=>put(x,y,cyan,violet,Math.abs(t-.5)*2,level*(1-.65*Math.abs(t-.5)*2)),false);
 }
 return out.slice(0,MAX_ART_POINTS);
}

/** A block skyline in two draws: unlit towers, and their lit windows. */
function skyline(blocks:readonly {x:number;z:number;w:number;d:number;h:number}[],sides:readonly ('front'|'right')[]){
 const m=new T.Matrix4(),q=new T.Quaternion(),c=new T.Color(),group=new T.Group();let seed=4127;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
 const towers=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,fog:false}),blocks.length),lights:{m:T.Matrix4;c:number}[]=[];
 blocks.forEach((b,i)=>{m.compose(new T.Vector3(b.x,b.h/2,b.z),q.identity(),new T.Vector3(b.w,b.h,b.d));towers.setMatrixAt(i,m);towers.setColorAt(i,c.setHSL(.61+.03*rnd(),.45,.016+.016*rnd()));
  for(const side of sides){const across=side==='front'?b.w:b.d,cols=Math.floor(across/1.25),rows=Math.floor((b.h-1.5)/1.5);q.setFromAxisAngle(new T.Vector3(0,1,0),side==='front'?0:Math.PI/2);
   for(let r=0;r<rows;r++)for(let k=0;k<cols;k++){if(rnd()>.36)continue;const o=(k-(cols-1)/2)*1.25,y=1.7+r*1.5,at=side==='front'?new T.Vector3(b.x+o,y,b.z+b.d/2+.03):new T.Vector3(b.x+b.w/2+.03,y,b.z+o);lights.push({m:new T.Matrix4().compose(at,q,new T.Vector3(.55,.72,1)),c:[0xb98a45,0x8f7443,0x4d7f9c,0x6d6a86][Math.floor(rnd()*4)]!});}}});
 const windows=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xffffff,fog:false}),lights.length);lights.forEach((l,i)=>{windows.setMatrixAt(i,l.m);windows.setColorAt(i,c.set(l.c));});
 towers.name='city-towers';windows.name='city-windows';group.add(towers,windows);return group;
}
const box=(p:T.Object3D,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);p.add(o);return o;};
export function createCityVenue(){
 const crew=new T.Group(),show=new T.Group();crew.name='City yard';show.name='City plaza';
 const lit=(c:number)=>new T.MeshBasicMaterial({color:c}),solid=(c:number,r=.8)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:.08});
 const road=solid(0x2d333c),kerb=solid(0x7e8790),line=lit(0xb9b48f),steel=solid(0x7f8d99,.45),dark=solid(0x1b2533),paving=solid(0x2f3a4c),paler=solid(0x3b485c),warm=lit(0xffd9a0),cyan=lit(0x37cbe4),pink=lit(0xe0559f);
 // The yard: a street out through the open gate, with the city beyond it.
 const yard=new T.Group();crew.add(yard);box(yard,road,8.4,.05,56,5.4,.0,-37);for(const x of [.95,9.85])box(yard,kerb,.3,.16,51,x,.04,-39.5);for(let i=0;i<9;i++)box(yard,line,.16,.02,2,5.4,.04,-17-i*4.6);
 for(const x of [1,10])box(yard,steel,.2,2.9,.2,x,1.45,-14);for(const [x,s] of [[1,-1],[10,1]] as const){for(const y of [.25,1.3,2.35])box(yard,steel,.06,.07,4,x+s*.15,y,-16.1);for(let i=0;i<9;i++)box(yard,steel,.035,2.1,.035,x+s*.15,1.3,-14.2-i*.47);}
 // A short plate takes case castors from the lowered lift to the ground.
 {const p=[[4.5,YARD.toe+.02,YARD.lowTop],[5.5,YARD.toe+.02,YARD.lowTop],[5.5,YARD.ramp,YARD.ground],[4.5,YARD.ramp,YARD.ground]].map(([x,z,y])=>[x!,y!,z!]),g=new T.PlaneGeometry(1,1);const a=g.attributes.position as T.BufferAttribute;[p[0]!,p[1]!,p[3]!,p[2]!].forEach((v,i)=>a.setXYZ(i,v[0]!,v[1]!,v[2]!));g.computeVertexNormals();yard.add(new T.Mesh(g,steel));}
 // Street lamps, site floodlights and a painted walkway fill the bare apron.
 for(const z of [-20,-29,-38])for(const x of [.4,10.4]){box(yard,dark,.13,5,.13,x,2.5,z);box(yard,warm,.7,.12,.3,x,5,z);}
 for(const x of [-17,14])box(yard,warm,.66,.05,.05,x,4.93,-10.54);
 for(let i=0;i<15;i++)box(yard,line,.42,.02,.10,-9.6+i*.9,.02,7.0);
 for(const z of [-4.9])for(let i=0;i<8;i++)box(yard,i%2?dark:line,.55,.03,.16,-9.6+i*.55,.05,z);
 for(let i=0;i<16;i++)box(yard,warm,.10,.12,.10,-10.35+i*.447,3.12-.16*Math.sin(i/15*Math.PI),-3.95);
 crew.add(skyline([[-46,-34,9,15],[-37,-31,7,10],[-29,-36,8,19],[-21,-32,7,12],[-13.5,-37,7,22],[-5.5,-31,6.5,13],[15.5,-31,7,16],[24,-36,8,21],[33,-32,8,12],[-34,-19,7,9],[-37,-8,8,13],[-36,4,7,8]].map(([x,z,w,h])=>({x:x!,z:z!,w:w!,d:6,h:h!})),['front','right']));
 // Two of the game's own crew, standing where no case, van or gate passes.
 const people=makeMojoCrew('crew',2),posts=[[-.55,-5.1,-.55],[-10.6,2.6,1.25]] as const;people.actors.forEach((a,i)=>{const [x,z,turn]=posts[i]!;a.root.position.set(x,.025,z);a.root.rotation.y=turn;crew.add(a.root);});
 // The plaza: paving, side screens and the city behind the stage.
 const plaza=new T.Group();show.add(plaza);for(let i=0;i<11;i++)for(let k=0;k<7;k++)box(plaza,(i+k)%2?paving:paler,3.9,.03,3.4,(i-5)*4,.012,-12+k*3.5);
 for(const s of [-1,1]){box(plaza,dark,3.6,5,.28,s*11.3,3.1,-10.4);for(let i=0;i<7;i++)box(plaza,i%2?cyan:pink,.30,1.0+1.7*Math.abs(Math.sin(i*1.35+s)),.05,s*11.3+(i-3)*.46,2.9,-10.2);box(plaza,steel,.16,5.6,.16,s*9.35,2.8,-10.4);box(plaza,steel,.16,5.6,.16,s*13.25,2.8,-10.4);
  for(let i=0;i<4;i++){box(plaza,dark,.13,4.4,.13,s*(14.6+i*.9),2.2,-6+i*4);box(plaza,warm,.42,.42,.42,s*(14.6+i*.9),4.5,-6+i*4);}}
 show.add(skyline([[-41,8,10],[-32,8,15],[-23.5,7,11],[-16,6.5,8],[-9,6,6.5],[-2.5,6,5.5],[4,6,6],[10.5,6,7],[17,6.5,9],[24.5,7,13],[33,8,16],[42,8,11]].map(([x,w,h],i)=>({x:x!,z:-27-(i%3)*2.5,w:w!,d:5,h:h!})),['front']));
 for(const g of [yard,plaza]){const baked=bakeByMaterial(g);for(const m of [...baked.children]){m.castShadow=false;(g===yard?crew:show).add(m);}g.removeFromParent();}
 crew.visible=show.visible=false;
 /** Standing idle on planted boots: weight, knees and shoulders, no walking. */
 const pose=(t:number,still=false)=>people.actors.forEach((a,i)=>{const s=still?0:.5+.5*Math.sin(t*(1.15+i*.17)+i*2.2);a.pose(0,false,.05+.05*s,0,.76,{lean:.015+.03*s});});
 pose(0,true);
 return {crew,show,people:people.actors,pose};
}
