import * as T from 'three';
/** Yard entrances: plant and crew never share a gap in the service kerb. */
export const PLANT_GATE=[-11.5,-1.5] as const,CREW_GATE=[2.6,9.6] as const,YARD_Z=[-21,37] as const,KERB_X=42.05;
export const YARD_KERBS:readonly [number,number][]=[[YARD_Z[0],PLANT_GATE[0]],[PLANT_GATE[1],CREW_GATE[0]],[CREW_GATE[1],YARD_Z[1]]];
/** Tagged pallet bays along the yard's outer edge. */
export const slotPose=(slot:number)=>({x:54.5,z:-16+slot*3.15,yaw:Math.PI/2});

/** Original architectural cutaway at the job's existing fictional scale. The
 * fixed bowl is deliberately separate from the movable tagged stock. */
const SEGMENTS=144, QUARTER=15.5, INNER=19.1, TRACK_WIDTH=4.9;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const material=(color:number,roughness=.86)=>new T.MeshStandardMaterial({color,roughness});
const dummy=new T.Object3D();
const color=new T.Color();

// Constant-length samples around a true capsule: two straights and two turns.
// The straights remain identical at every offset so lanes don't cross.
export function bowlPoint(t:number,r:number,y=0):T.Vector3{
 const a=2*QUARTER,b=Math.PI*INNER,len=2*a+2*b;
 let s=((t%1+1)%1)*len;
 if(s<a)return v(QUARTER-s,y,-r);
 s-=a;
 if(s<b){const angle=-Math.PI/2-s/b*Math.PI;return v(-QUARTER+r*Math.cos(angle),y,r*Math.sin(angle));}
 s-=b;
 if(s<a)return v(-QUARTER+s,y,r);
 s-=a;
 const angle=Math.PI/2-s/b*Math.PI;return v(QUARTER+r*Math.cos(angle),y,r*Math.sin(angle));
}
const ring=(r:number,y=0)=>Array.from({length:SEGMENTS+1},(_,i)=>bowlPoint(i/SEGMENTS,r,y));
const sector=(i:number,r:number)=>bowlPoint((i+.5)/SEGMENTS,r);
// Open southeast edge gives the player a clean line into the logistics yard.
const isOpen=(i:number)=>{const p=sector(i,25);return p.x>30&&p.z>-12&&p.z<18;};
const isFar=(i:number)=>{const p=sector(i,28);return p.z<0&&p.x<30;};
const stairs=(i:number)=>i%9===0;
function mesh(g:T.Group,geo:T.BufferGeometry,mat:T.Material,name:string){const m=new T.Mesh(geo,mat);m.name=name;g.add(m);return m;}
function box(g:T.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat:T.Material,name='stadium-detail'){
 const m=mesh(g,new T.BoxGeometry(sx,sy,sz),mat,name);m.position.set(x,y,z);return m;
}
/** One mesh per surface family (rather than one mesh per seating row). */
class Surface{
 private points:number[]=[];private cs:number[]=[];
 quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,hex:number){
  color.setHex(hex);for(const p of [a,b,c,a,c,d]){this.points.push(p.x,p.y,p.z);this.cs.push(color.r,color.g,color.b);}
 }
 band(r0:number,r1:number,y0:number,y1:number,hex:number,include=(i:number)=>true){
  const a=ring(r0,y0),b=ring(r1,y1);
  for(let i=0;i<SEGMENTS;i++)if(include(i))this.quad(a[i],a[i+1],b[i+1],b[i],hex);
 }
 build(g:T.Group,name:string){if(!this.points.length)return;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(this.points,3));geo.setAttribute('color',new T.Float32BufferAttribute(this.cs,3));geo.computeVertexNormals();return mesh(g,geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84}),name);}
}
type Placement={x:number;y:number;z:number;yaw:number;w:number;h:number;d:number;c?:number};
function batch(group:T.Group,name:string,parts:Placement[],mat:T.Material,geo:T.BufferGeometry=new T.BoxGeometry(1,1,1)){
 if(!parts.length){geo.dispose();return;}const inst=new T.InstancedMesh(geo,mat,parts.length);inst.name=name;
 parts.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(p.w,p.h,p.d);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);if(p.c!==undefined)inst.setColorAt(i,color.setHex(p.c));});inst.computeBoundingSphere();group.add(inst);return inst;
}
function beamBatch(group:T.Group,name:string,beams:{a:T.Vector3;b:T.Vector3;w:number}[],mat:T.Material){
 const inst=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,beams.length);inst.name=name;
 beams.forEach(({a,b,w},i)=>{const dir=b.clone().sub(a);dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(v(0,1,0),dir.clone().normalize());dummy.scale.set(w,dir.length(),w);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);});inst.computeBoundingSphere();group.add(inst);
}
function stripe(g:T.Group,name:string,r0:number,r1:number,y:number,hex:number){const s=new Surface();s.band(r0,r1,y,y,hex);s.build(g,name);}
const seatColors=[0x853e50,0x783145,0x9b4b5b,0xb3b8bf,0xd6d9da,0x506579];
export function buildStadiumBowl(g:T.Group){
 const ground=material(0x555e62),asphalt=material(0x3d464b),concrete=material(0xa6adb0),steel=material(0xc9d3db,.52),dark=material(0x243645),glass=material(0x466575,.36),white=material(0xf5f2df),yellow=material(0xe0b857);
 box(g,0,-.44,0,122,.8,96,ground,'site-base');
 // Textured mowing bands continue right to the track's inner apron.
 const pitch=new Surface();pitch.band(0,INNER,.024,.024,0x3e7233);pitch.build(g,'track-infield');
 for(let x=-26;x<26;x+=4)box(g,x+2,.039,0,4,.012,29.9,material((x+26)%8===0?0x497f3b:0x417437),'pitch-mowing-band');
 stripe(g,'inside-track-kerb',INNER-.12,INNER,.04,0xd9d8cf);
 const track=new Surface();track.band(INNER,INNER+TRACK_WIDTH,.037,.037,0xa84e45);track.build(g,'eight-lane-running-track');
 const marks=new Surface();for(let j=0;j<=8;j++){const p=INNER+j*TRACK_WIDTH/8;marks.band(p-.025,p+.025,.048,.048,0xe9dfcd);}marks.build(g,'athletics-lane-markings');
 stripe(g,'outer-track-kerb',INNER+TRACK_WIDTH,INNER+TRACK_WIDTH+.14,.051,0xd7d9d5);
 stripe(g,'track-concrete-apron',INNER+TRACK_WIDTH+.14,25.1,.034,0x868d8b);
 // Track crossing markings and a finish gantry on the home straight.
 for(let j=0;j<8;j++){const z=-INNER-(j+.5)*TRACK_WIDTH/8;box(g,-9,.057,z,.07,.009,TRACK_WIDTH/8-.08,white,'finish-line');}
 const tread=new Surface(),risers=new Surface(),facade=new Surface(),roof=new Surface(),seatBases:Placement[]=[],seatBacks:Placement[]=[],rails:{a:T.Vector3;b:T.Vector3;w:number}[]=[],supports:{a:T.Vector3;b:T.Vector3;w:number}[]=[],lights:Placement[]=[],glazing:Placement[]=[],entrances:Placement[]=[];
 function row(r:number,y:number,i:number,depth:number,upper:boolean){
  const a=bowlPoint(i/SEGMENTS,r,y),b=bowlPoint((i+1)/SEGMENTS,r,y),c=bowlPoint((i+1)/SEGMENTS,r+depth,y),d=bowlPoint(i/SEGMENTS,r+depth,y);
  tread.quad(a,b,c,d,stairs(i)?0xb5b9b6:((i%9===1)?0x929c9e:0x78838a));
  risers.quad(a.clone().add(v(0,-.32,0)),b.clone().add(v(0,-.32,0)),b,a,stairs(i)?0x9fa4a1:0x626d76);
  if(stairs(i))return;
  const length=a.distanceTo(b),n=Math.max(1,Math.floor(length/.37)),tangent=b.clone().sub(a).normalize(),yaw=Math.atan2(-tangent.z,tangent.x);
  for(let k=0;k<n;k++){
   const t=(i+(k+.5)/n)/SEGMENTS,p=bowlPoint(t,r+depth*.51,y),back=bowlPoint(t,r+depth*.79,y),index=(Math.floor(i/9)+Math.floor((r-25)*2)+(k%3===0?1:0))%seatColors.length,c=seatColors[(index+seatColors.length)%seatColors.length];
   // Individual coloured moulded seat base and upright back; seat faces pitch.
   const w=Math.min(.32,length/n*.91);seatBases.push({x:p.x,y:y+.095,z:p.z,yaw,w,h:.085,d:.29,c});seatBacks.push({x:back.x,y:y+.22,z:back.z,yaw,w,h:.27,d:.065,c});
  }
 }
 for(let j=0;j<15;j++)for(let i=0;i<SEGMENTS;i++)if(!isOpen(i)&&(isFar(i)||j<8))row(25.12+j*.59,.32+j*.34,i,.59,false);
 // Open concourse band, darker fascia and a separate steep upper tier on the far side.
 const far=(i:number)=>isFar(i)&&!isOpen(i),closed=(i:number)=>!isOpen(i);
 tread.band(33.97,35.1,5.25,5.25,0xa8aeae,far);
 facade.band(33.9,33.9,4.65,5.55,0x283b48,far);
 for(let j=0;j<11;j++)for(let i=0;i<SEGMENTS;i++)if(far(i))row(35.1+j*.54,5.8+j*.43,i,.54,true);
 // Architectural outer wall and sheltered concourse. Near low bowl remains a cutaway.
 facade.band(41.1,41.1,.03,11.1,0x64747e,far);
 facade.band(41.25,41.25,2.3,3.4,0x354853,far);
 facade.band(29.85,29.85,.05,2.8,0x63747a,i=>closed(i)&&!far(i));
 facade.band(41.3,41.3,9.3,10.8,0x283946,far);
 facade.band(41.65,41.65,10.7,11,0xd0d9db,far);
 for(let i=0;i<SEGMENTS;i++){
  if(!closed(i))continue;
  const radius=far(i)?41.3:29.85,a=bowlPoint(i/SEGMENTS,radius,0),b=bowlPoint((i+1)/SEGMENTS,radius,0),p=a.clone().add(b).multiplyScalar(.5),tangent=b.clone().sub(a),yaw=Math.atan2(-tangent.z,tangent.x),width=tangent.length();
  if(i%3===0){entrances.push({x:p.x,y:1.25,z:p.z,yaw,w:width*.65,h:2.1,d:.12});}
  if(far(i)){
   glazing.push({x:p.x,y:3,z:p.z,yaw,w:width*.88,h:.64,d:.08});
   if(i%3===0){const top=bowlPoint((i+.5)/SEGMENTS,40.7,12.9),inner=bowlPoint((i+.5)/SEGMENTS,35.8,11.8),base=bowlPoint((i+.5)/SEGMENTS,41.8,0);supports.push({a:base,b:top,w:.24},{a:top,b:inner,w:.18},{a:base.clone().add(v(0,7,0)),b:inner,w:.15});lights.push({x:inner.x,y:11.58,z:inner.z,yaw,w:width*1.4,h:.11,d:.26});}
  }
  if(stairs(i)){
   const start=bowlPoint((i+.5)/SEGMENTS,25.3,.95),end=bowlPoint((i+.5)/SEGMENTS,far(i)?33.9:29.7,far(i)?5.8:3.35);rails.push({a:start,b:end,w:.06});for(let j=0;j<=4;j++){const p=start.clone().lerp(end,j/4);rails.push({a:p,b:p.clone().add(v(0,-.7,0)),w:.06});}
  }
 }
 // Roof uses light membrane panels with a darker trim; shallow inner cantilever
 // deliberately exposes upper seats from the playable cutaway camera.
 roof.band(36.8,42,12.25,13.2,0xdce3e3,far);
 roof.band(36.65,36.8,12.04,12.25,0x9eafb9,far);
 roof.band(42,42.4,13.2,12.9,0xb3c2c8,far);
 for(let i=0;i<SEGMENTS;i+=3)if(far(i)){supports.push({a:bowlPoint(i/SEGMENTS,36.8,12.31),b:bowlPoint(i/SEGMENTS,42,13.26),w:.075});}
 for(let i=0;i<SEGMENTS;i++)if(far(i)){rails.push({a:bowlPoint(i/SEGMENTS,35.05,6.05),b:bowlPoint((i+1)/SEGMENTS,35.05,6.05),w:.075});}
 tread.build(g,'stepped-seating-terraces');risers.build(g,'individual-tier-risers');facade.build(g,'stadium-concourse-and-fascia');roof.build(g,'segmented-roof-membrane');
 batch(g,'individual-seat-bases',seatBases,material(0xffffff));batch(g,'individual-seat-backs',seatBacks,material(0xffffff));batch(g,'entrance-portals',entrances,dark);batch(g,'concourse-glazing',glazing,glass);batch(g,'roof-floodlights',lights,new T.MeshStandardMaterial({color:0xf5f1de,emissive:0xffeacb,emissiveIntensity:.55}));beamBatch(g,'roof-structural-trusses',supports,steel);beamBatch(g,'aisle-handrails',rails,steel);
 // Event service apron, kerbs, marked truck bays and storage strip; existing stock coordinates unchanged.
 box(g,50,.078,8,15,.13,58,asphalt,'logistics-apron');box(g,54.5,.152,9.2,5.8,.025,53.6,material(0x75736a),'tagged-stock-zone');
 for(const x of [42.6,57.4])box(g,x,.165,8,.10,.015,58,yellow,'yard-perimeter');box(g,57.95,.09,8,.42,.32,58,concrete,'service-kerb');
 // The inner kerb really stops at the two gates: one for plant, one for crew.
 for(const [a,b] of YARD_KERBS)box(g,KERB_X,.09,(a+b)/2,.42,.32,b-a,concrete,'service-kerb');
 for(const [a,b,c] of [[...PLANT_GATE,0xe0b857],[...CREW_GATE,0x4f9a73]] as const)for(const z of [a,b]){box(g,KERB_X,.62,z,.2,1.24,.2,material(c),'gate-post');}
 box(g,41.6,.052,(PLANT_GATE[0]+PLANT_GATE[1])/2,2.4,.018,PLANT_GATE[1]-PLANT_GATE[0],asphalt,'plant-gate-threshold');for(const z of PLANT_GATE)box(g,41.6,.066,z,2.4,.012,.12,yellow,'plant-gate-edge');
 for(let slot=0;slot<=17;slot++)box(g,54.5,.172,slotPose(slot).z-1.575,5.8,.018,.095,yellow,'numbered-bay-marking');
 for(let z=CREW_GATE[0]+.5;z<CREW_GATE[1];z+=.95)box(g,41,.066,z,1.6,.02,.46,white,'pedestrian-crossing');
 const bollards:Placement[]=[];for(let j=0;j<14;j++)bollards.push({x:40.8,y:.5,z:15+j*1.65,yaw:0,w:.16,h:1,d:.16,c:j%2?0xe2b341:0x29343a});batch(g,'yard-bollards',bollards,material(0xffffff));
 // Distinct layered setting beyond the stadium, no fake city assets or new textures.
 box(g,0,-.012,-43,111,.10,5.5,asphalt,'north-service-road');box(g,0,.051,-40.3,110,.05,.12,white,'north-road-edge');
 // Surrounding plaza and access lane make the section read as a venue, not a bare board.
 box(g,-8,-.012,40,91,.09,8.5,material(0x747f72),'south-plaza');box(g,-8,.048,35.6,91,.06,.18,concrete,'south-plaza-edge');
 const plazaTrees:Placement[]=[],trunks:Placement[]=[];for(let j=0;j<10;j++){const x=-46+j*8.6;plazaTrees.push({x,y:1.65,z:42.3,yaw:j*.6,w:1.45,h:1.6,d:1.45,c:j%3===0?0x456a45:0x597e4d});trunks.push({x,y:.65,z:42.3,yaw:0,w:.12,h:1.3,d:.12});}batch(g,'plaza-tree-canopies',plazaTrees,material(0xffffff),new T.IcosahedronGeometry(1,1));batch(g,'plaza-tree-trunks',trunks,material(0x75634d));
 for(const x of [-40,-20,0,20]){box(g,x,.44,37,2.3,.72,.55,concrete,'plaza-seat');box(g,x,.86,37,2.4,.16,.64,material(0x45565a),'plaza-bench');}
 // Units are local fictional model dimensions, not a surveyed architecture scale.
 g.userData.stadiumBowl={seats:seatBases.length,rowsLower:15,rowsUpper:11,trackLanes:8};
}
