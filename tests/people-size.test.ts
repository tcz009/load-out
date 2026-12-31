import {readdirSync,readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {DeliveryBuggy} from '../src/barrier/barrier-finale';
import {human} from '../src/barrier/barrier-shift';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {buildWorkingSiteLighting} from '../src/barrier/working-site-lighting';
import {JimDrive} from '../src/forklift/jim-truck';
import {CREW_KITS} from '../src/game/progression';
import {CrewForkDriver} from '../src/plant/f25-seated-operator';
import {PontoonScene} from '../src/pontoon/pontoon-scene';
import {CREW_SKINS,CrewSkin,readCrewTemplate,type CrewSkinId} from '../src/render/crew-skin';
import {audienceMesh,type AudiencePosition} from '../src/render/event-scenery';
import {loadJimV3,resetJimV3ForTests} from '../src/render/jim-v3';
import {LIFE,OLD_FIGURE} from '../src/render/person-size';
import {SiteJim,type SiteVoice} from '../src/render/site-jim';
import {BANK_X,GUEST_BACK,MIDDLE_X,SEAT,STEPS_X,chairBank,sitDown,steps,tier} from '../src/seating/seating-crew';
import {buildSiteArt} from '../src/truss/site-access-art';
import {ROOM_GUEST,roomGuestSize} from '../src/truss/room-crowd';
import {jimV3WithoutPictures} from './jim-v3-fixture';
/** Rule 85: people are always drawn at true size. One unit is one metre.
 * These are the owner's approved heights, sole to top of the head, hair, bow and flat cap included, hard hats not (Jim never takes his off). */
const TALL:Record<CrewSkinId,number>={terry:1.81,maya:1.72,rosa:1.60,lee:1.90,sam:1.80,colin:1.74,jake:1.76,medic:1.67,rigger:1.70,dj:1.66,sound:1.81};
const JIM_IN_HIS_HAT=1.81,PLAIN_CREW=1.68,OLD_PLAIN=1.72,NEAR=.03;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),truck=readFileSync('public/assets/models/forklifts/counterbalance.glb');
const glb=async(file:string)=>readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+file)),''));
/** Lowest and highest drawn point, bones and all, of the parts that `take` wants. */
function span(root:T.Object3D,take:(o:T.Mesh)=>boolean=()=>true){
 root.updateWorldMatrix(true,true);const p=V(),out={low:Infinity,high:-Infinity,get tall(){return this.high-this.low;}};
 root.traverse(o=>{if(!(o instanceof T.Mesh)||!take(o))return;const n=o.geometry.getAttribute('position').count;for(let i=0;i<n;i++){o.getVertexPosition(i,p);o.localToWorld(p);out.low=Math.min(out.low,p.y);out.high=Math.max(out.high,p.y);}});return out;
}
const size=(o:T.Object3D)=>{o.updateWorldMatrix(true,false);return o.getWorldScale(V()).toArray().map(n=>+n.toFixed(3));};
const nearly=(got:number,want:number,what:string)=>expect(Math.abs(got/want-1),`${what} is ${got.toFixed(3)} m, not ${want}`).toBeLessThan(NEAR);
beforeAll(async()=>{
 vi.stubGlobal('self',globalThis);vi.stubGlobal('document',{hidden:false,createElement:()=>({getContext:()=>null,width:0,height:0,style:{}})});
 vi.stubGlobal('requestAnimationFrame',(run:(t:number)=>void)=>setTimeout(()=>run(0),0));
 vi.stubGlobal('fetch',async(url:string)=>({ok:true,arrayBuffer:async()=>String(url).includes('jim-v3')?jimV3WithoutPictures():new Uint8Array(truck).buffer}));
 resetJimV3ForTests();await loadJimV3();
});
afterAll(()=>{resetJimV3ForTests();vi.unstubAllGlobals();});

describe('everybody is as tall as they really are',()=>{
 it('Jim, wherever a job puts him without a size',()=>{
  const world=new T.Group(),quiet:SiteVoice={event:null,caption:'',currentTime:0,duration:0,playing:false,audible:false,amplitude:0},jim=new SiteJim(world,{kit:CREW_KITS[0],x:0,y:0,z:0,reducedMotion:true,voice:()=>quiet});
  const cam=new T.PerspectiveCamera();cam.position.set(0,2,6);for(let i=1;i<20;i++)jim.update(1/30,i/30,cam);const model=world.getObjectByName('jim_v3')!;expect(model).toBeTruthy();
  world.updateMatrixWorld(true);nearly(new T.Box3().setFromObject(model,true).max.y,JIM_IN_HIS_HAT,'Jim');
 });
 for(const id of Object.keys(CREW_SKINS) as CrewSkinId[])it(id,async()=>{
  const crew=makeMojoCrew('crew',1),a=crew.actors[0],skin=new CrewSkin(a,await glb(CREW_SKINS[id]));for(let i=0;i<10;i++){a.pose(0,false,0,0);skin.update(1/30);}
  nearly(span(skin.root,o=>!/_Kit|_Far/.test(o.name+(o.parent?.name??''))).high,TALL[id],id);skin.dispose();crew.dispose();
 },30000);
 it('the plain crew figure and the older one',()=>{
  const crew=makeMojoCrew('crew',1);nearly(span(crew.actors[0].root,o=>o.name!=='hardhat').tall,PLAIN_CREW,'plain crew');expect(size(crew.actors[0].root)).toEqual([LIFE,LIFE,LIFE]);crew.dispose();
  nearly(span(human('#fff','#fff').root).high,OLD_PLAIN,'human()');
 });
});

/** Height of everybody in an instanced crowd: `head` picks the meshes that hold the head and hair, `each` in a row for each person. */
function crowdHeights(meshes:readonly T.InstancedMesh[],people:number){
 const top=Array.from({length:people},()=>-Infinity),m=new T.Matrix4(),p=V();
 for(const mesh of meshes)for(let i=0;i<people;i++){mesh.getMatrixAt(i,m);const at=mesh.geometry.getAttribute('position');for(let k=0;k<at.count;k++){p.fromBufferAttribute(at,k).applyMatrix4(m);top[i]=Math.max(top[i],p.y);}}return top;
}
const grownUps=(tops:number[],what:string)=>{const mean=tops.reduce((a,b)=>a+b,0)/tops.length;expect(Math.min(...tops),what+' shortest').toBeGreaterThan(1.5);expect(Math.max(...tops),what+' tallest').toBeLessThan(1.95);expect(mean,what+' on average').toBeGreaterThan(1.65);expect(mean,what+' on average').toBeLessThan(1.78);};
const standing=(n:number,seated=false):AudiencePosition[]=>Array.from({length:n},(_,i)=>({position:V(i,0,0),seated}));
describe('crowds are grown-ups',()=>{
 it('the default audience',()=>{const a=audienceMesh(standing(300),914);a.reveal(1);grownUps(crowdHeights(a.group.children.slice(0,2) as T.InstancedMesh[],300),'audience');});
 it('the ravers, hats left out',()=>{const a=audienceMesh(standing(300),914,'field');a.reveal(1);const head=(a.group.children as T.InstancedMesh[]).find(m=>m.name==='raver-hair')!;expect(head.count).toBeGreaterThanOrEqual(300);
  // Each person's own head of hair is the first of theirs; hats and buns are extra.
  const tops:number[]=Array(300).fill(0),m=new T.Matrix4(),p=V();const at=head.geometry.getAttribute('position');for(let i=0;i<head.count;i++){head.getMatrixAt(i,m);for(let k=0;k<at.count;k++){p.fromBufferAttribute(at,k).applyMatrix4(m);const who=Math.round(p.x);if(who>=0&&who<300)tops[who]=Math.max(tops[who],p.y);}}grownUps(tops,'ravers');});
 it('the Truss rooms, stood on the floor',()=>{for(const varied of [true,false]){const sizes=Array.from({length:400},(_,i)=>roomGuestSize(i%20,Math.floor(i/20),varied));grownUps(sizes.map(k=>k*(ROOM_GUEST.headY+ROOM_GUEST.head)),'room');}expect(ROOM_GUEST.bodyY).toBeCloseTo(ROOM_GUEST.body/2+ROOM_GUEST.radius,6);});
 it('the Pontoon guests and singer, stood on the deck',()=>{
  const s=Object.create(PontoonScene.prototype) as {buildShow():void;live:T.Group;crowd:T.Group;dark:T.Material};vi.stubGlobal('document',{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{},set:()=>true}),width:0,height:0})});
  Object.assign(s,{live:new T.Group(),crowd:new T.Group(),dark:new T.MeshStandardMaterial()});s.buildShow();const [bodies,heads,legs]=s.crowd.children as T.InstancedMesh[],deck=.575;expect(bodies.count).toBe(42);
  grownUps(crowdHeights([heads],42).map(y=>y-deck),'pontoon');const feet=V(),m=new T.Matrix4(),at=legs.geometry.getAttribute('position');let low=9;for(let i=0;i<84;i++){legs.getMatrixAt(i,m);for(let k=0;k<at.count;k++)low=Math.min(low,feet.fromBufferAttribute(at,k).applyMatrix4(m).y);}expect(Math.abs(low-deck)).toBeLessThan(.02);
  const singer=s.live.children.find(o=>o instanceof T.Group)!;grownUps([span(singer).high-deck,1.7],'singer');
 });
 it('the Seating guests keep their size when they sit, shoes on the floor',()=>{for(const seat of [.47,.517,.545]){const p=human('#fff','#fff');p.root.position.y=sitDown(p,seat);const s=span(p.root);expect(size(p.root)).toEqual([OLD_FIGURE,OLD_FIGURE,OLD_FIGURE]);expect(s.high-seat).toBeGreaterThan(.8);expect(s.high-seat).toBeLessThan(.96);expect(Math.abs(s.low)).toBeLessThan(.02);}});
 it('grandstand guests fit their seats and the deck, with a clear aisle',()=>{
  const world=new T.Group(),rows=[-2.15,-.82,.51],guests:T.Object3D[]=[],decks:T.Object3D[]=[],banks:T.Object3D[]=[];
  rows.forEach((z,r)=>{const deck=tier(r);deck.position.set(MIDDLE_X,0,z);decks.push(deck);for(const side of [-1,1]){const at=V(MIDDLE_X+side*BANK_X.grandstand,.25+r*.38,z),bank=chairBank('grandstand');bank.position.copy(at);world.add(bank);banks.push(bank);for(let j=0;j<4;j++){const p=human('#fff','#fff');p.root.position.copy(at).add(V((j-1.5)*.69,sitDown(p,SEAT.grandstand),GUEST_BACK));p.root.rotation.y=Math.PI;guests.push(p.root);}}});
  const stair=steps();stair.position.set(STEPS_X,0,-2.15);world.add(stair);world.updateMatrixWorld(true);
  // Everything a body may not be in: the armrests (.035 thick) and every tube of the seats and the stairs.
  const hard:{what:string;m:T.Mesh;box:T.Box3;in:(p:T.Vector3)=>boolean}[]=[];
  world.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=(o.geometry as T.BufferGeometry);g.computeBoundingBox();const b=g.boundingBox!,s=b.getSize(V());
   if(o.geometry instanceof T.CylinderGeometry){const {radiusTop:r,height:h}=o.geometry.parameters;hard.push({what:'rail or post',m:o,box:new T.Box3().setFromObject(o),in:p=>Math.abs(p.y)<h/2&&Math.hypot(p.x,p.z)<r-.002});}
   else if(Math.abs(s.y-.035)<.001)hard.push({what:'armrest',m:o,box:new T.Box3().setFromObject(o),in:p=>Math.abs(p.x)<s.x/2-.002&&Math.abs(p.y)<s.y/2-.002&&Math.abs(p.z)<s.z/2-.002});});
  expect(hard.filter(h=>h.what==='armrest')).toHaveLength(48);
  const hits=new Set<string>(),p=V(),q=V();let widest=0;
  guests.forEach((guest,n)=>{guest.updateMatrixWorld(true);const body=new T.Box3().setFromObject(guest),close=hard.filter(h=>h.box.intersectsBox(body)),wide={low:Infinity,high:-Infinity};guest.traverse(o=>{if(!(o instanceof T.Mesh))return;const at=o.geometry.getAttribute('position'),ix=o.geometry.index!;
   for(let i=0;i<ix.count;i+=3)for(const [a,b,c] of [[1,0,0],[.5,.5,0],[0,.5,.5],[.5,0,.5],[1/3,1/3,1/3]]){p.set(0,0,0);[a,b,c].forEach((w,k)=>p.addScaledVector(q.fromBufferAttribute(at,ix.getX(i+k)),w));o.localToWorld(p);wide.low=Math.min(wide.low,p.x);wide.high=Math.max(wide.high,p.x);for(const h of close)if(h.box.containsPoint(p)&&h.in(h.m.worldToLocal(q.copy(p))))hits.add('guest '+n+' in '+h.what);}});
   widest=Math.max(widest,wide.high-wide.low);});
  expect([...hits]).toEqual([]);const box=(o:T.Object3D)=>new T.Box3().setFromObject(o,true);
  rows.forEach((_,r)=>{const deck=box(decks[r]),[left,right]=[banks[r*2],banks[r*2+1]].map(box),people=guests.slice(r*8,r*8+8).map(box);
   expect(Math.min(right.min.x,...people.slice(4).map(b=>b.min.x))-Math.max(left.max.x,...people.slice(0,4).map(b=>b.max.x)),'aisle').toBeGreaterThan(.85);
   expect(left.min.x,'seat legs on the deck').toBeGreaterThan(deck.min.x);expect(right.max.x,'seat legs on the deck').toBeLessThan(deck.max.x);
   for(const b of people){expect(b.min.z,'shoes on the deck').toBeGreaterThan(deck.min.z);expect(b.max.z,'back on the deck').toBeLessThan(deck.max.z);}});
  const gap=STEPS_X-.41-(MIDDLE_X+box(decks[0]).getSize(V()).x/2);expect(gap,'the stairs meet the deck').toBeGreaterThan(0);expect(gap,'the stairs meet the deck').toBeLessThan(.1);
  expect(widest,'as wide as the space for one').toBeLessThan(.695);
 });
});

describe('nobody is shrunk to fit what they are in',()=>{
 const seated=(root:T.Object3D,cart:T.Object3D)=>{
  root.updateWorldMatrix(true,true);const people:T.Object3D[]=[];root.traverse(o=>{if(o.children.some(c=>c.name==='boot'))people.push(o);});expect(people).toHaveLength(1);const who=people[0],at=(p:T.Vector3)=>cart.worldToLocal(p);
  expect(size(who)).toEqual([LIFE,LIFE,LIFE]);const up=who.children.flatMap(c=>c.children).find(o=>o.name==='hardhat')!;
  expect(at(V(0,span(up.parent!).high,0)).y,'hat under the roof').toBeLessThan(1.90);
  for(const o of who.children)if(o.name==='wrist')expect(Math.abs(at(o.getWorldPosition(V())).distanceTo(V(-.32,1.25,.38))-.15),'hands on the rim').toBeLessThan(.03);else if(o.name==='boot')expect(Math.abs(at(o.getWorldPosition(V())).y-.63),'boots on the floor').toBeLessThan(.02);
 };
 it('the buggy that proves the lane',()=>{const cart=buildSiteArt('site-utility-cart'),b=new DeliveryBuggy(cart);seated(b.root,b.root);b.dispose();});
 it('the four light-tower buggies',()=>{const scene=new T.Scene();buildWorkingSiteLighting(scene,{phase:'load-in'});const carts:T.Object3D[]=[];scene.traverse(o=>{if(o.name==='site-crew-utility-tug'&&o.parent)carts.push(o);});expect(carts).toHaveLength(4);for(const c of carts)seated(c,c);});
 it('the plain driver in a forklift when the 3D one cannot be had',()=>{const d=new CrewForkDriver('rigger',null);d.update({steer:0,speed:0},1/60);expect(size(d.root)).toEqual([LIFE,LIFE,LIFE]);const s=span(d.root.getObjectByName('F25_operator_torso')!);expect(s.high).toBeLessThan(2.188);expect(s.high-1.095,'above the seat').toBeGreaterThan(.8);d.dispose();});
 it("Jim's own forklift is as wide as the player's",async()=>{
  const scene=new T.Group(),drive=new JimDrive(scene,{x:0,z:0});await vi.waitFor(()=>expect(drive.root.visible).toBe(true),{timeout:8000});const wide=(o:T.Object3D)=>new T.Box3().setFromObject(o).getSize(V()).toArray().sort((a,b)=>a-b);
  const g=await new GLTFLoader().parseAsync(new Uint8Array(truck).buffer,'');expect(size(drive.root)).toEqual([LIFE,LIFE,LIFE]);drive.root.rotation.set(0,0,0);const mine=drive.root.getObjectByName('F25')!;const [a]=wide(mine),[b]=wide(g.scene.getObjectByName('F25')!);expect(a/b).toBeGreaterThan(.99);expect(a/b).toBeLessThan(1.01);
 },20000);
 it('no job gives a person a size of its own, but for the ones named here',()=>{
  const allowed:Record<string,string>={
   'src/barrier/buggy-driver.ts':'LIFE',
   'src/stadium-exterior/exterior-scene.ts':'the drawing board, a small model of the site',
   'src/pontoon/pontoon-scene.ts':'the singer is modelled small','src/truss/scene.ts':'the DJ is modelled small',
   'src/render/scene-controller.ts':'the original lorry game keeps its own picture',
  };
  const found=new Set<string>(),person=/\b(?:actors?|driver|crew|crewPerson|person|people|worker|guest|dj|performer|gaffer|steward|staff|rigger|operator|jim|who|human|a\.root|p\.root|d\.root)(?:\[[^\]]*\])?(?:\.actors\[\d\])?(?:\.root)?\.scale\.(?:setScalar|set|multiplyScalar)\([^)]*\)?/;
  const walk=(dir:string)=>{for(const e of readdirSync(dir,{withFileTypes:true})){const f=dir+'/'+e.name;if(e.isDirectory())walk(f);else if(/^[^.].*\.ts$/.test(e.name))for(const line of readFileSync(f,'utf8').split('\n')){const hit=person.exec(line);if(hit)found.add(f+' :: '+hit[0]);}}};walk('src');
  expect([...found].filter(x=>!(x.split(' :: ')[0] in allowed))).toEqual([]);
 });
});
