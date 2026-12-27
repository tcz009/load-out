import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/** Fictional venue dressing, not measurements or a real crowd/site plan. The
 * career board layout and existing barrier gameplay remain independent of it. */
export type BarrierFamily='ped'|'chapter'|'mojo'|'met'|'heras';
export type BarrierVenueProfile='community'|'highstreet'|'club'|'service'|'compound'|'civic'|'theatre'|'arena'|'stadium'|'stadium-road'|'stadium-yard'|'festival'|'reception';
export type BarrierVenue={id:string;name:string;setting:string;scale:1|2|3|4;profile:BarrierVenueProfile;ground:string;lane:string;trim:string;sky:string;accent:string};
const venue=(id:string,name:string,setting:string,scale:BarrierVenue['scale'],profile:BarrierVenueProfile,ground:string,lane:string,trim:string,sky:string,accent:string):BarrierVenue=>({id,name,setting,scale,profile,ground,lane,trim,sky,accent});
const compact:Record<BarrierFamily,readonly [BarrierVenue,BarrierVenue,BarrierVenue]>={
 ped:[
  venue('community-entry','Community Hall','Local ticket entrance',1,'community','#827c72','#b5aa94','#e5d8c0','#aabdc5','#426f7b'),
  venue('theatre-foyer','Civic Theatre','Two-line foyer queue',2,'theatre','#6f777d','#a6a7a4','#e4d7c3','#8396aa','#557f96'),
  venue('stadium-gate','Stadium Gate','Match-day outer concourse',3,'stadium','#717a81','#b1b9b9','#d0d7d9','#9ab5c3','#366d90')],
 mojo:[
  venue('club-stage','Local Music Club','Small live stage',1,'club','#454b52','#5c6066','#c8c1b0','#71818d','#8f365d'),
  venue('city-hall-stage','City Music Hall','Touring hall stage',2,'arena','#626c74','#828e94','#bec9c9','#8299ac','#466491'),
  venue('stadium-stage','Stadium Stage','Stadium concert pit',3,'stadium','#6c7880','#929da0','#d3ded8','#95b4c6','#3a7790')],
 chapter:[
  venue('highstreet-crossing','High Street','Local pop-up event crossing',1,'highstreet','#727372','#494e52','#d8cdba','#adc1c5','#bd7456'),
  venue('civic-road','Civic Square','Town event road approach',2,'civic','#747a79','#51595e','#ddd6c5','#9cb3c0','#49818a'),
  venue('stadium-transport','Stadium Approach','Event-day transport crossing',3,'stadium-road','#68727b','#404b55','#ced5d5','#8da6b8','#456d93')],
 met:[
  venue('small-loading-bay','Community Centre','Small service loading bay',1,'service','#777c78','#9ca39a','#ddd3bb','#a2b7c1','#587d75'),
  venue('exhibition-dock','Exhibition Hall','Exhibition delivery compound',2,'arena','#6c7477','#919d9c','#d6d8ce','#9baebb','#49738c'),
  venue('stadium-service','Stadium Service Yard','Stadium kit and delivery zone',3,'stadium-yard','#66727a','#8c989e','#d5dadd','#93aebd','#396c80')],
 heras:[
  venue('community-compound','Community Venue Yard','Local temporary works compound',1,'compound','#818176','#aaa994','#d5cfb6','#a9bebe','#6d7151'),
  venue('exhibition-perimeter','Exhibition Centre','Hall production perimeter',2,'service','#6c797c','#9eaaa5','#d3d6cc','#94acba','#426f86'),
  venue('stadium-production','Stadium Production Yard','Larger production compound',3,'stadium-yard','#68747a','#a1a8ab','#d3d8d4','#8fa8b9','#546d8e')],
};
const logistics:Record<string,BarrierVenue>={
 'pit-stillage':venue('club-getin','Neighbourhood Music Hall','Compact touring load-in',1,'club','#505c65','#77818a','#c7cbca','#8b9dad','#6a4b83'),
 'surge-stillage':venue('stadium-surge','Stadium Backstage','Two drawn runs',3,'stadium-yard','#5b6e78','#9aa5a7','#d0d8d7','#8ba6bb','#46758e'),
 'shield-stillage':venue('stadium-perimeter','Stadium Outer Compound','Vehicle and pedestrian gate carriers',3,'stadium-yard','#6a777a','#a2aca2','#d3ddcd','#9bb2bd','#638363'),
 'arena-dolly':venue('arena-floor','City Arena','First folded-dolly venue',2,'arena','#69747e','#919da0','#cee0dc','#90a2b2','#46718c'),
 'arena-corner':venue('arena-tour','Touring Arena','Corner and gate delivery',2,'arena','#5d6978','#a1a7ac','#d5dadd','#849bb1','#7f65a2'),
 'arena-stadium':venue('stadium-drawing','Stadium Concert','Gate and surge drawing',3,'stadium','#646f77','#9aa5a6','#dce1dc','#99b4c5','#456c8b'),
 'reception-queue':venue('reception-lobby','Hotel Reception','Indoor arrival queue',1,'reception','#adb0ac','#b7b7af','#dfe4d7','#8794a0','#4e7c77'),
 'arena-cable':venue('stadium-technical','Stadium Technical Zone','Separate cable-entry carrier',3,'stadium-yard','#646e72','#94a398','#deceb0','#89a0ae','#587b73'),
 'arena-mega-exit':venue('stadium-vehicle-gate','Stadium Concert Yard','Wide double gate drawing',3,'stadium-yard','#5e6e76','#96a2a0','#d5d9d5','#98adbd','#a06d45'),
 'arena-mixed-finish':venue('stadium-mixed-pit','Stadium Live Show','Black and silver mixed pit',3,'stadium','#647580','#96a1a5','#d5e0dd','#8daabb','#316379'),
 'arena-vario-flex':venue('stadium-angled-pit','Stadium Pitch Show','Vario and Flex drawing',3,'stadium','#626f7b','#98a2a8','#dbe3dc','#8da9bd','#625f8c'),
 'festival-drawing-pit':venue('festival-mainstage-drawing','Festival Main Stage','Open-field full drawing',4,'festival','#6e8a60','#b0ad96','#d9d4bf','#a3c0bf','#537f76'),
};
export function compactBarrierVenue(family:BarrierFamily,level:1|2|3=1){return compact[family][level-1];}
export function logisticsBarrierVenue(jobId:string){return logistics[jobId]??logistics['arena-dolly'];}
/** Geometry is deliberately outside the playable footprint; the background
 * makes progression recognisable without moving any training slot or hitbox. */
export function buildBarrierVenue(venue:BarrierVenue,form:'compact'|'logistics'='compact'){
 const root=new T.Group();root.name='Venue · '+venue.name;root.userData.venueId=venue.id;
 const colors=new Map<string,T.MeshStandardMaterial>();const boxes=new Map<T.Material,T.BufferGeometry[]>();let pieces=0;
 const color=(hex:string)=>{let m=colors.get(hex);if(!m){m=new T.MeshStandardMaterial({color:hex,roughness:.85,metalness:.06});colors.set(hex,m);}return m;};
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,hex:string)=>{const m=color(hex),g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);(boxes.get(m)??(boxes.set(m,[]),boxes.get(m)!)).push(g);pieces++;};
 const wedge=(x:number,y:number,z:number,w:number,h:number,d:number,hex:string)=>{const m=color(hex),g=new T.ConeGeometry(1,1,4);g.rotateY(Math.PI/4);g.scale(w/1.414,h,d/1.414);g.translate(x,y,z);(boxes.get(m)??(boxes.set(m,[]),boxes.get(m)!)).push(g);pieces++;};
 const large=form==='logistics',rear=large?-7.55:-6.18,side=large?8.65:5.7;
 const edges=[-side,side];
 const plaque=(x:number,y:number,z:number,w:number,text:string)=>{
  const c=document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d')!;ctx.fillStyle=venue.accent;ctx.fillRect(0,0,512,96);ctx.strokeStyle='#d7e0df';ctx.lineWidth=3;ctx.strokeRect(4,4,504,88);ctx.fillStyle='#f1f2ee';ctx.font='700 32px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text.toUpperCase(),256,49,475);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map:texture}));m.position.set(x,y,z);root.add(m);pieces++;
 };
 const wall=(x:number,width:number,height:number,c:string)=>{root.userData.wallHeight=height;box(x,height/2,rear-.15,width,height,.6,c);box(x,height+.05,rear-.15,width+.08,.12,.82,'#555f65');};
 const window=(x:number,y:number,w=.82,h=.82)=>{box(x,y,rear+.18,w+.10,h+.10,.05,'#cdcac0');box(x,y,rear+.215,w,h,.05,'#354b57');box(x-.06,y,rear+.248,.035,h,.04,'#8ea2a7');box(x,y-.12,rear+.25,w,.035,.04,'#8ea2a7');};
 const roller=(x:number,w=2.5)=>{box(x,1.25,rear+.18,w,2.5,.08,'#46555d');for(let i=0;i<11;i++)box(x,.2+i*.21,rear+.245,w-.11,.028,.045,'#879495');box(x,2.62,rear+.25,w+.2,.15,.19,venue.accent);};
 const lamp=(x:number,z:number,h=2.8)=>{box(x,h/2,z,.09,h,.09,'#7b8d90');box(x,h,z+.16,.36,.12,.38,'#394b54');box(x,h-.06,z+.23,.26,.045,.25,'#f3e7b7');};
 const hedge=(x:number,z:number)=>{box(x,.22,z,1.0,.42,1.0,'#786f5d');box(x,.67,z,.76,.71,.78,'#55734c');box(x+.15,.9,z-.11,.46,.35,.6,'#6d854f');};
 const p=venue.profile;
 if(p==='community'||p==='highstreet'||p==='civic'||p==='theatre'||p==='club'){
  const narrow=p==='highstreet',brick=p==='community'||narrow||p==='club',facade=brick?(p==='club'?'#65575b':'#9a7964'):'#b8b9af',height= p==='theatre'?3.25:p==='civic'?2.8:2.45;
  wall(0,2*side+1,height,facade);
  for(const x of [-4.6,-3,-1.45,1.45,3,4.6]){
   window(x,p==='theatre'?1.85:1.65,p==='theatre'?.82:1.02,1.06);
   if(brick)for(let n=0;n<4;n++)box(x,.32+n*.46,rear+.165,1.1,.024,.015,'#bba78d');
  }
  box(0,.95,rear+.19,1.07,1.88,.12,'#394e57');box(0,1.97,rear+.25,1.26,.21,.42,venue.accent);
  if(narrow){for(const x of [-3.7,3.7]){box(x,.8,rear+.24,2.32,1.35,.16,'#37545c');box(x,1.57,rear+.51,2.5,.15,.68,venue.accent);box(x,1.43,rear+.80,2.5,.09,.10,'#e4d9c5');}plaque(-3.7,2.08,rear+.23,2.4,'LOCAL SHOPS');plaque(3.7,2.08,rear+.23,2.4,'CAFE');}
  else plaque(0,height-.36,rear+.205,2.55,venue.name);
  for(const x of edges){hedge(x,rear+1.3);if(p!=='club')lamp(x,rear+2.1);}
  if(p==='theatre'||p==='club'){box(0,2.30,rear+.91,4.45,.16,1.42,venue.accent);for(const x of [-1.92,-.97,0,.97,1.92])box(x,2.19,rear+1.34,.16,.06,.14,'#f1dfb1');}
  if(p==='highstreet'||p==='civic'){for(const x of edges)box(x-.15,.055,0,1.30,.11,11.5,'#b6b0a5');for(const x of edges)for(let z=-4.5;z<5;z+=1.2)box(x-.15,.113,z,1.3,.012,.022,'#8f8b86');}
 }else if(p==='service'||p==='compound'||p==='stadium-yard'){
  const tall=p==='stadium-yard',height=tall?3.65:p==='service'?2.95:2.05;wall(0,2*side+1,height,tall?'#85959a':p==='compound'?'#8b9387':'#889b9c');
  for(let x=-side;x<side;x+=.37)box(x,height/2,rear+.185,.03,height-.12,.025,'#63767a');
  for(const x of [-3.55,3.55]){roller(x,tall?2.75:2.15);if(tall)box(x,2.93,rear+.195,2.45,.25,.055,'#314b5d');}
  if(p==='compound'){box(0,.82,rear+.7,2.3,1.64,.96,'#b0b2a3');box(0,1.67,rear+.7,2.45,.10,1.03,'#526b71');box(-.5,1.06,rear+1.2,.62,.46,.04,'#465c63');}
  plaque(0,height-.30,rear+.27,2.7,p==='compound'?'CREW COMPOUND':p==='stadium-yard'?'STADIUM SERVICE':'SERVICE YARD');
  for(const x of edges){box(x,.2,rear+1.1,1.3,.4,1.25,'#a6a096');box(x,.55,rear+1.1,1.1,.30,1.02,venue.accent);lamp(x,rear+2.1,tall?3.4:2.8);}
 }else if(p==='arena'||p==='stadium'||p==='stadium-road'){
  const stadium=p!=='arena',height=stadium?4.15:3.35;wall(0,2*side+1,height,stadium?'#859aa8':'#73828f');
  for(let x=-side+.1;x<side;x+=1.85){box(x,height/2,rear+.24,.18,height,.35,'#cbd2d3');box(x,stadium?2.35:1.98,rear+.24,1.54,.63,.07,'#3d5364');box(x,stadium?3.12:2.7,rear+.29,1.44,.36,.12,venue.accent);}
  if(stadium){
   // Small read-only seating sections and roof silhouette signal the big bowl.
   // No seats or façade geometry overlap the training footprint.
   for(const sign of [-1,1])for(let row=0;row<3;row++){
    const y=.36+row*.39,z=rear+.73-row*.29,x=sign*(side-1.13);
    box(x,y,z,2.12,.38,.42,'#788a94');for(let i=0;i<4;i++)box(x-.78+i*.52,y+.24,z, .38,.16,.23,venue.accent);
   }
   box(0,height+.11,rear+.78,2*side+1.1,.21,1.86,'#c1cccf');for(const x of [-side+.35,side-.35])box(x,2.15,rear+1.52,.20,4.26,.20,'#8ba2ad');
   plaque(0,height-.42,rear+.39,3.1,p==='stadium-road'?'STADIUM APPROACH':'STADIUM');
  }else{plaque(0,height-.43,rear+.35,2.72,'ARENA');box(0,2.74,rear+.74,2*side+1,.14,.9,'#96a8b0');}
  for(const x of edges)lamp(x,rear+1.18,stadium?3.65:3.1);
  if(p==='stadium-road'){for(const x of edges)box(x,.055,0,1.10,.11,11.5,'#bcc3c2');for(const x of edges)for(let z=-4.5;z<5;z+=1.2)box(x,.113,z,1.10,.012,.025,'#959d9e');}
 }else if(p==='festival'){
  for(const x of [-side+1.7,side-1.7]){box(x,.86,rear,2.65,1.7,2.0,'#e0ded2');wedge(x,2.20,rear,2.9,1.02,2.3,venue.accent);for(const dx of [-1.1,1.1])box(x+dx,.85,rear+1.02,.07,1.7,.07,'#738276');lamp(x,rear+2.25,3.5);}
  for(const x of edges)for(let i=0;i<5;i++){const z=rear-i*1.1;box(x,.57,z,.12,1.14,.12,'#6b7f62');box(x,1.72,z,.78,1.30,.76,'#547a4a');box(x+.07,2.63,z,.55,.70,.62,'#718c58');}
  plaque(-side+1.7,1.24,rear+1.055,2.35,'FESTIVAL CREW');
 }else if(p==='reception'){
  // Logistics already supplies the interior desk. Add lobby signage and side-planters.
  for(const x of edges){box(x,.45,rear+2.15,.92,.90,.92,'#d5d9d4');box(x,.99,rear+2.15,.65,.48,.66,'#64865b');box(x+.22,1.29,rear+2.05,.31,.35,.35,'#80977a');}
 }
 // Readable foreground landmarks distinguish the actual work setting even on
 // portrait mobile cameras, where the rear façade occupies only the top edge.
 if(form==='compact'){
  const x=-4.82,z=-3.75;
  if(venue.id.includes('stage')||p==='club'){
   // Static touring flight cases with corner trims and caster bases.
   for(let i=0;i<2;i++){const zz=z+i*.77;box(x,.45,zz,.88,.81,.56,'#303a41');box(x,.90,zz,.94,.09,.62,'#6f8088');for(const dx of [-.40,.40]){box(x+dx,.45,zz,.045,.82,.62,'#adb7b8');box(x+dx,.06,zz,.10,.11,.49,'#2e3437');}box(x,.50,zz+.30,.23,.15,.04,'#819298');}
  }else if(p==='service'||p==='compound'||p==='stadium-yard'){
   // Small crates and a loading-bay marker, kept outside the active kit area.
   for(let i=0;i<2;i++){const zz=z+i*.90;box(x,.075,zz,.99,.15,.77,'#ad905f');box(x,.43,zz,.78,.61,.62,i?'#687c82':'#82735c');for(const dx of [-.35,.35])box(x+dx,.43,zz,.055,.61,.65,'#c2ac84');}
  }else if(p==='stadium'||p==='stadium-road'){
   // Distinct concourse kiosk, shutters and canopy; not a playable obstruction.
   box(x,.91,z,1.0,1.8,.92,'#d8dddf');box(x,1.19,z+.49,.76,.50,.045,'#3c5567');box(x,1.90,z+.12,1.12,.12,1.18,venue.accent);plaque(x,1.68,z+.49,.87,'TICKETS');
  }else if(p==='community'||p==='theatre'||p==='civic'||p==='highstreet'){
   // Entrance bench/planter and a small venue board rather than festival flags.
   box(x,.22,z,.85,.43,.80,'#9b9181');box(x,.59,z,.68,.42,.65,'#52744c');box(x-.12,.87,z,.41,.28,.42,'#6a8758');
   box(x+.17,.55,z+1.07,.82,.10,.40,venue.accent);for(const dx of [-.30,.30])box(x+.17+dx,.27,z+1.07,.07,.49,.30,'#637475');
  }
 }
 for(const [m,gs] of boxes){const g=mergeGeometries(gs);for(const src of gs)src.dispose();if(g){const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;root.add(mesh);}}
 root.userData.venuePieces=pieces;return root;
}
