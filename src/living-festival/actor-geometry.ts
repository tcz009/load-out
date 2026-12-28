import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {BroomPoint,BroomPose} from './cleaning-animation';
import type {Person} from './simulation';

/** Original low-poly people for the game world. The common rig is centred on
 * its feet, faces +Z, and uses metre-scale positions; no new save fields. */
function oval(x:number,y:number,z:number,sx:number,sy:number,sz:number){
 return new T.SphereGeometry(1,10,7).scale(sx,sy,sz).translate(x,y,z);
}
function box(x:number,y:number,z:number,w:number,h:number,d:number){return new T.BoxGeometry(w,h,d).translate(x,y,z);}
function union(parts:T.BufferGeometry[]){
 const flat=parts.map(g=>g.index?g.toNonIndexed():g),result=mergeGeometries(flat)!;
 for(const g of new Set([...flat,...parts]))g.dispose();
 return result;
}
/** A tapered oval-section fabric shape with rounded top and bottom. */
function profile(rows:readonly (readonly [number,number,number])[]){
 const count=12,verts:number[]=[],indices:number[]=[];
 for(const [y,x,z] of rows)for(let i=0;i<count;i++){const a=i*Math.PI*2/count;verts.push(Math.cos(a)*x,y,Math.sin(a)*z);}
 for(let i=0;i<rows.length-1;i++)for(let j=0;j<count;j++){
  const a=i*count+j,b=i*count+(j+1)%count,c=a+count,d=b+count;indices.push(a,c,b,b,c,d);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function tapered(top:number,bottom:number,length:number){return new T.CylinderGeometry(top,bottom,length,10,1);}
function hairCap(){
 const around=16,rings=6,verts:number[]=[],indices:number[]=[];
 for(let r=0;r<=rings;r++)for(let i=0;i<around;i++){
  const phi=i*Math.PI*2/around,forward=Math.max(0,Math.sin(phi)),end=1.81-.79*forward,theta=end*r/rings;
  verts.push(.096*Math.sin(theta)*Math.cos(phi),1.569+.132*Math.cos(theta),-.004+.103*Math.sin(theta)*Math.sin(phi));
 }
 for(let r=0;r<rings;r++)for(let i=0;i<around;i++){
  const a=r*around+i,b=r*around+(i+1)%around,c=a+around,d=b+around;indices.push(a,b,c,b,d,c);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
const torsoRows=[[.88,0,0],[.89,.145,.105],[.98,.151,.103],[1.11,.173,.115],[1.30,.211,.119],[1.355,.146,.091],[1.375,.065,.057],[1.376,0,0]] as const;
export function actorGeometries(){
 // Torso is shaped, not inflated; separated trouser waist, fabric seams,
 // high-vis bands, neck, face, helmet crown, and boot toe/sole silhouette.
 const eyes=union([oval(-.032,1.578,.102,.006,.007,.005),oval(.032,1.578,.102,.006,.007,.005)]);
 const eyeWhites=union([oval(-.032,1.578,.093,.014,.009,.008),oval(.032,1.578,.093,.014,.009,.008)]);
 const brows=union([oval(-.032,1.596,.09,.017,.004,.004),oval(.032,1.596,.09,.017,.004,.004)]);
 const mouth=oval(0,1.515,.094,.023,.0045,.007);
 const head=union([oval(0,1.555,0,.091,.124,.097),oval(0,1.515,.014,.075,.077,.079),oval(-.093,1.55,0,.018,.038,.018),oval(.093,1.55,0,.018,.038,.018),oval(0,1.553,.092,.020,.024,.020),tapered(.048,.057,.12).translate(0,1.409,0)]);
 const hair=hairCap();
 const hardhat=union([new T.SphereGeometry(1,12,6,0,Math.PI*2,0,Math.PI*.52).scale(.112,.094,.123).translate(0,1.635,0),new T.CylinderGeometry(.116,.118,.018,14).scale(1,1,1.18).translate(0,1.638,.006),box(0,1.639,.105,.17,.017,.066)]);
 const wrist=oval(0,0,0,.038,.051,.033);
 const all={
  torso:profile(torsoRows),
  hips:profile([[.785,0,0],[.79,.132,.091],[.85,.155,.101],[.94,.149,.102],[.95,0,0]]),
  upperArm:tapered(.043,.059,1),forearm:tapered(.034,.046,1),
  thigh:tapered(.064,.078,1),shin:tapered(.045,.061,1),
  boot:union([box(0,.039,.045,.115,.068,.228),oval(0,.085,.059,.055,.043,.10),box(0,.100,-.032,.099,.105,.10)]),
  head,eyes,eyeWhites,brows,mouth,hair,hardhat,wrist,
  // Bands follow the profile rather than hovering as unattached boards.
  bands:unionGeometries([
   profile([[.977,.153,.106],[1.005,.158,.110],[1.025,.162,.111]]),
   box(-.085,1.206,.111,.029,.29,.018),box(.085,1.206,.111,.029,.29,.018),
   box(-.085,1.206,-.111,.029,.29,.018),box(.085,1.206,-.111,.029,.29,.018),
  ]),
  vestDetail:union([box(0,1.164,.122,.018,.32,.017),box(-.093,1.065,.116,.095,.070,.019),box(.093,1.065,.116,.095,.070,.019)]),
  radio:union([box(.116,1.264,.128,.052,.093,.032),box(.12,1.332,.126,.012,.061,.012)]),
  rolePatch:union([box(-.113,1.265,.118,.074,.041,.014),box(0,1.265,-.122,.192,.052,.014)]),
  bag:union([box(0,1.125,-.124,.23,.263,.121),oval(0,1.21,-.176,.113,.073,.053)])
 };
 // The name says which part of a person a shape is, wherever it is drawn.
 for(const [part,g] of Object.entries(all))g.name='person-'+part;return all;
}
// profile has only position/normal, built-in box also has UVs. Normalise
// attributes before merging unlike geometries.
function unionGeometries(parts:T.BufferGeometry[]){for(const g of parts)g.deleteAttribute('uv');return union(parts);}
export type ActorGeometryName=keyof ReturnType<typeof actorGeometries>;
export type ActorAppearance={shirt:number;trouser:number;skin:number;hair:number;hat:number;hiVis:boolean;helmet:boolean;radio:boolean;bag:boolean};
const visitorColors=[0x447e95,0x915cb4,0xd09e31,0x29425c,0xacc4b7,0x974e57,0x626f37,0x997347,0x5f4468,0xc15848,0x825835,0x488f9d];
const skinColors=[0xc68e65,0x915c3e,0xcf9877,0xe1ac85,0x75492e,0xab7958];
const hairColors=[0x382721,0x1d201c,0x67573c,0x261c19,0x785328,0x221c18];
const smart=[[0x15171c,0x15171c],[0x7d1f35,0x1b1c21],[0xe9e4d8,0x23262d],[0x1f3b5b,0x14161b],[0xb08a3c,0x18191d],[0x3c2b52,0x1c1b22]];
export function actorAppearance(p:Person,index:number):ActorAppearance{
 // Dressed up for the night: dark suits, one good colour, no rucksack.
 if(p.role==='VIP guest'){const n=Number(p.id.slice(4)),[shirt,trouser]=smart[n%smart.length];return {shirt,trouser,skin:skinColors[(n*5+2)%skinColors.length],hair:hairColors[(n*3+1)%hairColors.length],hat:0xf4f3eb,hiVis:false,helmet:false,radio:false,bag:false};}
 const crew=p.kind==='crew',cleaning=p.role.startsWith('Cleaning '),security=p.role==='Security lead',welfare=p.role==='Welfare lead';
 const hiVis=crew&&!security&&!welfare;
 const shirt=crew?(security?0x202f3d:welfare?0x3d896b:cleaning?0x3daea4:p.role==='Safety officer'?0xe7cf35:p.role==='Stage manager'?0xf1b03c:0xef842b):visitorColors[index%visitorColors.length];
 return {shirt,trouser:crew?0x283949:[0x303c47,0x466179,0x413b36,0x797c70][index%4],skin:skinColors[index%skinColors.length],hair:hairColors[index%hairColors.length],hat:p.role==='Safety officer'?0xf5d941:p.role==='Stage manager'?0xdce3e8:0xf4f3eb,
  hiVis,helmet:crew&&!security&&!welfare&&!cleaning,radio:crew,bag:!crew&&index%3===1};
}
export type LimbPose={shoulder:BroomPoint;elbow:BroomPoint;hand:BroomPoint;hip:BroomPoint;knee:BroomPoint;ankle:BroomPoint;foot:BroomPoint};
/** Articulated local joints: soft elbow bend, heel/toe stride, grounded stance
 * foot. The cleaner's exact shaft grips take precedence over walking swing. */
export function actorLimbPose(side:-1|1,phase:number,walking:boolean,broom?:BroomPose):LimbPose{
 const swing=walking?side*Math.sin(phase):0,travel=.19*swing,footLift=walking?Math.max(0,side*Math.cos(phase))*.082:0;
 const shoulder:BroomPoint=[side*.191,1.30,0],hip:BroomPoint=[side*.083,.845,0],ankle:BroomPoint=[side*.093,.135+footLift,travel];
 const knee:BroomPoint=[side*.097,.465+footLift*.42,travel*.48+Math.max(0,footLift)*.9+.015];
 const grip=broom&&(side===1||broom.sweeping)?(side===1?broom.mainHand:broom.otherHand):undefined;
 const hand:BroomPoint=grip??[side*.218,.855,-travel*.93+.02];
 const elbow:BroomPoint=grip?[(shoulder[0]+hand[0])*.5+side*.045,(shoulder[1]+hand[1])*.5-.058,(shoulder[2]+hand[2])*.5-.06]:[side*.225,1.065,-travel*.44-.02];
 return {shoulder,elbow,hand,hip,knee,ankle,foot:[ankle[0],footLift,ankle[2]]};
}
