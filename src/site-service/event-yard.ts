import * as T from 'three';
import {buildBarrierVenue,logisticsBarrierVenue,type BarrierVenue} from '../barrier/barrier-venues';
import {dressSurface} from '../barrier/working-site-visuals';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {addBox} from '../forklift/forklift-rigs';
import {compactPlantProp,loadPlantArt} from '../plant/native-plant';
import {woodland} from '../render/event-scenery';
import {KIT_MODEL_URLS} from '../truss/kit-bench';
import {assetUrl} from '../assets';
import {yardSky,yardWear,type YardWear} from './event-yard-wear';

/** One shared event yard for the guided support jobs: ground, painted marks,
 * building, trees, light and a few approved props. Scenery only. Nothing here
 * joins a job's stock, solids, crew routes or camera. */
export const YARD_PROP_URLS={
 cabin:FESTIVAL_MODEL_URLS['crew-office-cabin'],van:assetUrl('model.vehicle.transit'),
 trunk:KIT_MODEL_URLS['signal-audio-trunk'],barrier:KIT_MODEL_URLS['review-ped-barrier'],fire:KIT_MODEL_URLS['site-fire-point'],
 bin:KIT_MODEL_URLS['site-wheelie-bin'],
} as const;
export type YardProp=keyof typeof YARD_PROP_URLS;
/** [model, x, y, z, yaw], by the centre of its footprint. */
export type YardPlace=readonly [YardProp,number,number,number,number];
export type YardMark=Readonly<{x:number;z:number;w:number;d:number;name:string}>;
/** Flat ground, by its centre: 'grass', paved 'track' or laid 'deck' texture under a tint. */
export type YardGround=Readonly<{w:number;d:number;top:number;x:number;z:number;kind:'grass'|'track'|'deck';tint:string;tile?:number}>;
export type EventYard=Readonly<{
 name:string;ground:readonly YardGround[];
 /** Pale painted lines, such as a parking bay: [width, depth, x, z]. */
 lines?:readonly (readonly [number,number,number,number])[];
 venue:Readonly<{x:number;z:number;id:string;name:string;profile:BarrierVenue['profile'];accent:string;width?:number}>;
 /** Woodland ring round the yard; the gap (world x, z) keeps one view clear, `front` leaves the near side open. */
 trees:Readonly<{x:number;w:number;l:number;seed:number;gap?:Readonly<{x:number;z:number}>;front?:'open'}>;
 /** What the sun aims at, and how far its shadows reach either side. */
 light:Readonly<{x:number;z:number;reach:number}>;
 props:readonly YardPlace[];
 wear:YardWear;
}>;
/** Yellow of every work mark on the ground. */
const PAINT='#f2c452';

export const yardLight=(scene:T.Scene,{x,z,reach}:EventYard['light'],renderer?:T.WebGLRenderer)=>{
 scene.background=new T.Color(0xacc5da);scene.fog=new T.Fog(0xacc5da,30,64);
 const sun=new T.DirectionalLight(0xffe6b8,3.25),fill=new T.HemisphereLight(0xe9eef6,0x8f8668,1.5);
 // Metal, glass and paint pick up the sky; the soft fill gives up a little for it.
 if(renderer){scene.environment=yardSky(renderer);scene.environmentIntensity=.45;}
 // Low and from the left, so people, vehicles and kit get a lit and a shaded side.
 sun.target.position.set(x,0,z);sun.position.set(x-12,14.3,z+9.6);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-reach,right:reach,top:reach,bottom:-reach,near:.5,far:45});sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.022;
 scene.add(sun,sun.target,fill);return {sun,fill};
};
/** Drawn by the game's own shared builders: no download, works offline.
 * A job with its own building passes it in, already standing in place. */
export function buildEventYard(yard:EventYard,marks:readonly YardMark[],building?:T.Group):T.Group{
 const root=new T.Group();root.name=yard.name;
 for(const {w,d,top,x,z,kind,tint,tile=5} of yard.ground){const m=addBox(root,[w,.06,d],[x,top-.03,z],'#ffffff');dressSurface(m,kind,w/tile,d/tile);(m.material as T.MeshStandardMaterial).color.set(tint);m.castShadow=false;m.receiveShadow=true;}
 const line=(w:number,d:number,x:number,z:number,color:string)=>{const m=addBox(root,[w,.008,d],[x,.006,z],color);m.castShadow=false;m.receiveShadow=true;};
 root.add(yardWear(yard));
 for(const [w,d,x,z] of yard.lines??[])line(w,d,x,z,'#e7dfbd');
 for(const {x,z,w,d,name} of marks){
  for(const s of [-1,1]){
   line(w+.05,.05,x,z+s*d/2,PAINT);
   // A side that would run through a smaller mark and its label stops at that mark.
   const side=x+s*w/2,back=z-d/2+.025,inner=marks.find(o=>o.w<w&&Math.abs(side-o.x)<o.w/2&&Math.abs(o.z-z)<d/2),front=inner?inner.z-inner.d/2:z+d/2-.025;
   line(.05,front-back,side,(front+back)/2,PAINT);
  }
  if(!name)continue;
  const c=document.createElement('canvas');c.width=512;c.height=70;const ctx=c.getContext('2d')!;ctx.fillStyle='#f5f2ce';ctx.font='800 38px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,256,36,500);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const m=new T.Mesh(new T.PlaneGeometry(2.5,.342),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));m.name='Floor label '+name;m.rotation.x=-Math.PI/2;m.position.set(x,.02,z+d/2+.22);root.add(m);
 }
 if(building)root.add(building);
 else{const {x,z,width:_,...look}=yard.venue,venue=buildBarrierVenue({...logisticsBarrierVenue('arena-dolly'),...look},'logistics');venue.position.set(x,0,z);root.add(venue);}
 const t=yard.trees,trees=woodland(t.w,t.l,t.seed,t.gap?[t.gap.x-t.x,0,t.gap.z]:undefined,t.front==='open');trees.group.position.x=t.x;root.add(trees.group);
 return root;
}
/** Paint for these yards, by the model's own colour. The cabin's white panels
 * and pale ribs hid the white aerials of a raised mast, so both go blue-grey. */
const CABIN_PAINT:Readonly<Record<string,string>>={e4e6df:'#5a7a8c',bcc5c5:'#66869a'};
/** Approved props. One that cannot load is left out; the job never waits on it. */
export async function loadYardDressing(yard:EventYard,load:(url:string)=>Promise<T.Group>=loadPlantArt):Promise<T.Group>{
 const root=new T.Group(),art=new Map<YardProp,T.Object3D>();root.name=yard.name+' dressing';
 await Promise.all([...new Set(yard.props.map(p=>p[0]))].map(async id=>{try{
  const g=await load(YARD_PROP_URLS[id]);
  // White, as the career van: the crew's hi-vis stays the brightest thing here.
  // Its glass is dulled: the low sun turned the whole windscreen white.
  if(id==='van')g.traverse(o=>{if(!(o instanceof T.Mesh))return;if(o.material.name==='paint')o.material.color.set('#eff7ff');if(o.material.name==='glass')o.material.roughness=.6;});
  if(id==='cabin'){const paint=new Map<T.MeshStandardMaterial,string>();g.traverse(o=>{if(o instanceof T.Mesh){const to=CABIN_PAINT[o.material.color.getHexString()];if(to)paint.set(o.material,to);}});for(const [m,to] of paint)m.color.set(to);}
  compactPlantProp(g,true);
  const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),o=new T.Group();g.position.x-=c.x;g.position.y-=b.min.y;g.position.z-=c.z;o.add(g);art.set(id,o);
 }catch(error){console.warn(yard.name+' scenery left out: '+id,error);}}));
 for(const [id,x,y,z,yaw] of yard.props){const o=art.get(id)?.clone(true);if(!o)continue;o.name=id;o.position.set(x,y,z);o.rotation.y=yaw;root.add(o);}
 root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true;});
 return root;
}
/** Scenery normally arrives before the kit; a slow line never holds up the job. */
export const briefly=(dressing:Promise<T.Group>)=>Promise.race([dressing,new Promise(done=>setTimeout(done,2500))]);

const GRASS:YardGround={w:90,d:90,top:-.012,x:-6,z:-8,kind:'grass',tint:'#b9c9a2',tile:6};
const paved=(w:number,d:number,x:number,z:number):YardGround=>({w,d,top:0,x,z,kind:'track',tint:'#c8c8c0'});
const bay=(w:number,d:number,x:number,z:number):YardGround=>({w,d,top:.003,x,z,kind:'track',tint:'#75818a'});
const pad=(w:number,d:number,x:number,z:number):YardGround=>({w,d,top:.003,x,z,kind:'track',tint:'#cfcfc7'});
/** Front edge and two sides of a parking bay 4.1 m wide. */
const bayLines=(x:number,front:number,length:number):EventYard['lines']=>[[.09,length,x-2.05,front-length/2],[.09,length,x+2.05,front-length/2],[4.19,.09,x,front]];

export const SIGNAL_YARD:EventYard={
 name:'Signal Check yard',ground:[GRASS,paved(24,24,-4,-1),bay(4.6,7,-1.45,-8),pad(5.4,5,.3,.1)],
 lines:[[.09,6.4,-3.5,-7.9],[.09,6.4,.6,-7.9],[4.19,.09,-1.45,-4.7]],
 venue:{x:-5,z:-4,id:'signal-check-yard',profile:'service',name:'Event service yard',accent:'#497489'},
 // No tree stands in the gap: the dark raised mast is seen against open sky and haze.
 trees:{x:-3,w:24,l:26,seed:83,gap:{x:-15,z:-18}},light:{x:-2,z:-2.5,reach:11},
 props:[
  ['cabin',-7.7,0,-6.6,-Math.PI/2],['van',-1.45,0,-7.95,0],
  ['trunk',1.25,0,-5.2,.06],['trunk',2.2,0,-5.35,-.1],['trunk',1.28,.345,-5.21,-.04],
  ['fire',-6.3,0,-4.6,0],
  ['barrier',-5.6,0,-2.3,Math.PI/2],['barrier',-5.6,0,.05,Math.PI/2],['barrier',-5.6,0,2.4,Math.PI/2],
 ],
 wear:{x:-4,z:-1,w:24,d:24,drain:[-9,8,3.5],walkway:[-16,8,5.7,1.3],
  tracks:[[[-1.45,-8],[-1.45,-5],[-3.6,-1],[-4.4,4],[-3.4,11]],[[-1.45,-6],[1.8,-3.7],[4.6,-.5],[5.6,5],[5.2,11]]],stains:[[-1.4,-5.4,.5,.4],[-1.1,-6,.3,.4],[4.4,1.5,.45,.22]]},
};
/** Site services: van in its bay, office behind the fuel point. */
export const RED_CAN_YARD:EventYard={
 name:'Red Can Round yard',ground:[GRASS,paved(30,26,-2,-.5),bay(4.6,7,-6.3,-6.4),pad(11.4,5.9,.5,.2)],
 lines:bayLines(-6.3,-3.1,6.2),
 venue:{x:-4.5,z:-2.4,id:'red-can-yard',profile:'service',name:'Event service yard',accent:'#497489'},
 trees:{x:-2,w:30,l:28,seed:47},light:{x:-1,z:-2,reach:12},
 props:[
  ['van',-6.3,0,-6.2,0],['cabin',.3,0,-6.9,-Math.PI/2],['fire',-3.6,0,-4.6,0],
  ['barrier',-6.6,0,-.6,Math.PI/2],['barrier',-6.6,0,1.75,Math.PI/2],['barrier',-6.6,0,4.1,Math.PI/2],
 ],
 wear:{x:-2,z:-.5,w:30,d:26,drain:[-6.2,8.6,3.75],walkway:[-17,13,6.1,1.3],
  kit:[[1.65,.68,-3.2,-1],[2.65,2.1,0,-.85],[2.3,1.2,4.2,-1]],
  tracks:[[[-6.3,-7],[-6.7,-4.3],[-8.6,-1.4],[-9,3.4],[-7.4,8],[-5.6,12.5]],[[8.6,-9],[7.4,-3.5],[6.9,2],[5.4,7],[1.5,12.5]]],stains:[[-6.2,-3.6,.5,.4],[-5.9,-4.2,.3,.42],[.5,.75,.5,.32],[4.1,.3,.45,.3],[2.4,1.3,.35,.2]]},
};
/** Display yard: barriers lined up, van and cases waiting by the shutters. */
export const FOLDING_YARD:EventYard={
 name:'Folding Kit yard',ground:[GRASS,paved(30,26,-3,-.5),bay(4.6,7,-8.7,-6.4),pad(7.6,5.9,-.2,.95)],
 lines:bayLines(-8.7,-3.1,6.2),
 venue:{x:-5.5,z:-2.4,id:'folding-kit-yard',profile:'service',name:'Event service yard',accent:'#8a6a3a'},
 trees:{x:-3,w:30,l:28,seed:29},light:{x:-2,z:-1.5,reach:11},
 props:[
  ['van',-8.7,0,-6.2,0],
  ['barrier',-4,0,-4.3,0],['barrier',-1.65,0,-4.3,0],['barrier',.7,0,-4.3,0],
  ['trunk',-3.6,0,-7.6,.05],['trunk',-2.7,0,-7.65,-.08],['trunk',-3.58,.345,-7.61,-.03],['trunk',-1.75,0,-7.6,.03],
  ['fire',-5.6,0,-2.6,0],
 ],
 wear:{x:-3,z:-.5,w:30,d:26,drain:[-9,9,4.55],walkway:[-18,12,6.7,1.3],hatch:[2.5,1.35,-1.95,-8.95],
  kit:[[1.35,.68,-2.4,0]],
  tracks:[[[-8.7,-7],[-8.6,-3],[-7,2.4],[-3,5.4],[4,6],[12,4.6]],[[6.5,-9],[5.2,-3],[4.9,3],[2.6,8],[-2,12.5]]],stains:[[-8.6,-3.7,.5,.4],[-8.3,-4.3,.3,.42],[4.2,-1.6,.5,.2]]},
};
/** Recycling compound: office, a row of bins, barriers down the open side. */
export const SORTING_YARD:EventYard={
 name:'Sort It Out yard',ground:[GRASS,paved(30,28,-3,.5),pad(6,10.4,0,1.55)],
 venue:{x:-5,z:-2.6,id:'sort-it-out-yard',profile:'compound',name:'Crew compound',accent:'#527a5a'},
 trees:{x:-3,w:30,l:32,seed:61},light:{x:-1.5,z:-.5,reach:12},
 props:[
  ['cabin',-7.6,0,-5.6,-Math.PI/2],['bin',-3.4,0,-5.6,.04],['bin',-2.55,0,-5.65,-.05],['bin',-1.7,0,-5.6,.02],
  ['fire',-5.2,0,-3.4,0],
  ['barrier',-5.4,0,-.9,Math.PI/2],['barrier',-5.4,0,1.45,Math.PI/2],['barrier',-5.4,0,3.8,Math.PI/2],
 ],
 wear:{x:-3,z:.5,w:30,d:28,drain:[-9,9,7.35],walkway:[-18,12,9.3,1.3],hatch:[2.5,1.5,-1.45,-9],
  kit:[[.5,2.4,-2.55,-2],[.5,2.4,2.55,-2],[.16,.62,2.98,-2.8],[.16,.62,4.82,-2.8]],
  tracks:[[[1.6,-9.5],[3,-6.8],[6.6,-4.8],[7.3,0],[6,6],[2,13]],[[-17,6.2],[-10,6.9],[-3,7.9],[4,7.6],[11.5,6]]],stains:[[-2.5,-5,.7,.34],[-1.5,-4.8,.5,.3],[0,-2.4,.9,.14],[4.5,.8,.5,.2]]},
};
