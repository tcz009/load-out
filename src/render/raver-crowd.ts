/** Fictional festival crowd dressed for a rave. A fixed handful of instanced
 * draws covers every outfit, hat, bag and pose, so nobody owns an object. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {AudiencePosition} from './event-scenery';

type V3=readonly [number,number,number];
function rng(seed:number){let n=seed>>>0;return()=>((n=(n*1664525+1013904223)>>>0)/4294967296);}
const SKINS=[0xbc886b,0x9a704f,0xd7af8b,0x785642,0xc49c80];
const BRIGHT=[0xff3d9a,0xc6f01e,0x19b5ff,0xff7a1c,0x8f4dff,0x12d3b4,0xffd324,0xee2f45,0xf6f4ec];
const DARK=[0x1d1f27,0x26304a,0x3b2a52,0x2f4038];
const DENIM=[0x5f86b0,0x3c5a80,0xb9c6d2];
const HAIR=[0x2a211d,0x49362b,0x6d4a2e,0xb98d50,0x1c1c20,0x3a2a22,0x8a5a34,0xd9c08a,0x2a211d,0x5a3a28,0xf065a8,0x3fb9d6];
const PLAIN=[0xf6f4ec,0x23252e,0xf6f4ec,0x2b3550];
const GLOW=[0x7dff3a,0xff4fc3,0x3fe3ff,0xffe14a,0xff8a2b];
/** One shared low-poly shape per part. All are about one unit or real size. */
function shapes(){
 const at=(g:T.BufferGeometry,x:number,y:number,z:number)=>g.translate(x,y,z),join=(parts:T.BufferGeometry[])=>{const g=mergeGeometries(parts)!;for(const p of parts)p.dispose();return g;};
 const lathe=(points:[number,number][],n:number)=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),n);
 return {
  round:new T.SphereGeometry(1,6,4),
  hair:new T.SphereGeometry(1,8,4,0,Math.PI*2,0,1.75),
  torso:lathe([[.150,-.5],[.150,-.12],[.196,.24],[.176,.43],[.05,.5]],8).scale(1,1,.64),
  limb:new T.CapsuleGeometry(1,10,1,5).scale(1,1/12,1),
  cone:new T.CylinderGeometry(.72,1,1,7,1,true),
  shoe:new T.BoxGeometry(.105,.095,.235),
  bucket:lathe([[.186,-.062],[.146,.002],[.122,.098],[.0,.112]],9),
  cap:join([new T.SphereGeometry(.140,8,3,0,Math.PI*2,0,1.5),at(new T.CylinderGeometry(.088,.088,.016,7),0,.012,.150)]),
  shades:join([at(new T.BoxGeometry(.088,.056,.03),-.052,0,0),at(new T.BoxGeometry(.088,.056,.03),.052,0,0)]),
  bag:join([new T.TorusGeometry(.19,.014,3,10).rotateX(Math.PI/2).scale(1.56,1,.74).rotateZ(.95),at(new T.BoxGeometry(.17,.13,.085),-.165,-.23,-.075)]),
  band:new T.CylinderGeometry(.199,.190,1,8,1,true).scale(1,1,.67),
  glow:new T.CylinderGeometry(1,1,1,6,1,true),
 };
}
type Part=keyof ReturnType<typeof shapes>;
export function raverCrowd(people:readonly AudiencePosition[],seed:number){
 // The first stream keeps each person's old height, facing and skin; the
 // second only dresses them, so clothes can change without moving anyone.
 const r=rng(seed),d=rng(seed^0x5a7e11),pick=<X,>(list:readonly X[])=>list[Math.floor(d()*list.length)],up=new T.Vector3(0,1,0);
 const geometry=shapes(),parts=Object.keys(geometry) as Part[];
 const jobs=Object.fromEntries(parts.map(k=>[k,{matrix:[] as T.Matrix4[],color:[] as number[],upto:[0]}])) as Record<Part,{matrix:T.Matrix4[];color:number[];upto:number[]}>;
 const person=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
 const put=(part:Part,pos:V3,scale:V3,color:number,turn:V3=[0,0,0])=>{jobs[part].matrix.push(new T.Matrix4().compose(new T.Vector3(...pos),q.setFromEuler(e.set(...turn)),new T.Vector3(...scale)).premultiply(person));jobs[part].color.push(color);};
 /** A limb, sleeve or trouser leg running from a down to b. */
 const run=(part:Part,a:V3,b:V3,radius:number,color:number)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),along=A.clone().sub(B),l=along.length();jobs[part].matrix.push(new T.Matrix4().compose(A.add(B).multiplyScalar(.5),q.setFromUnitVectors(up,along.divideScalar(l)),new T.Vector3(radius,part==='limb'?l+radius*1.1:l,radius)).premultiply(person));jobs[part].color.push(color);};
 for(const p of people){
  /* 1.58 to 1.85 m with their hair on: grown-ups. */const s=.98+r()*.17,yaw=(p.yaw??Math.PI)+(r()-.5)*.25;r();const skin=SKINS[Math.floor(r()*SKINS.length)],sit=p.seated;
  person.compose(p.position,new T.Quaternion().setFromAxisAngle(up,yaw),new T.Vector3(s,s,s));
  const drop=sit?-.25:0,look=d(),kit=look<.24?'baggy':look<.42?'track':look<.60?'crop':look<.78?'jersey':look<.91?'vest':'black';
  const main=kit==='black'?DARK[0]:d()<.24?pick(PLAIN):pick(BRIGHT);let second=pick(BRIGHT);if(second===main)second=0xf6f4ec;
  const crop=kit==='crop',sleeve=kit==='track'?'long':crop||kit==='vest'?'none':'short';
  const bottoms=kit==='baggy'?pick([...DARK,...DENIM,second]):kit==='track'?(d()<.6?main:DARK[1]):kit==='black'?DARK[0]:pick([...DENIM,...DARK,second]),bare=crop||kit==='jersey'||kit==='vest',skirt=crop&&!sit&&d()<.45;
  // Head, hair and hats. The camera mostly sees backs, so shape matters most.
  const y=1.455+drop,hat=d(),bucket=hat<.27,cap=hat>=.27&&hat<.45,covered=bucket||cap,hair=pick(HAIR),cut=d();
  put('round',[0,y,0],[.122,.142,.128],skin);put('hair',[0,y+.012,-.008],covered?[.129,.128,.133]:[.133,.146,.139],hair,[-.38,0,0]);
  if(cut<.36)put('round',[0,y-.13,-.088],[.112,.185,.056],hair);
  else if(cut<.52&&!covered)for(const x of [-1,1])put('round',[x*.088,y+.135,-.02],[.055,.055,.055],hair);
  else if(cut<.66)put('round',[0,y-.06,-.165],[.045,.140,.045],hair,[.25,0,0]);
  if(bucket)put('bucket',[0,y+.062,0],[1,1,1],d()<.30?pick([...PLAIN,...DENIM]):pick(BRIGHT),[-.06,0,(d()-.5)*.16]);
  if(cap)put('cap',[0,y+.045,0],[1,1,1],d()<.3?DARK[0]:pick(BRIGHT),[-.10,d()<.4?Math.PI:0,0]);
  if(d()<.38)put('shades',[0,y+.012,.119],[1,1,1],d()<.55?0x15161c:pick(BRIGHT));
  // Tops, bare middles and hips.
  const top=crop?.325:sit?.47:kit==='jersey'?.60:.55,wide=kit==='baggy'||kit==='jersey'?1.10:kit==='track'?1.06:.97;
  put('torso',[0,1.325+drop-top/2,0],[wide,top,wide],main);
  if(crop)put('round',[0,.93+drop,0],[.128,.155,.090],skin);
  put('round',[0,.765+drop,0],[.150,.108,.092],skirt?second:bottoms);
  if(kit==='track'||kit==='jersey')put('band',[0,1.135+drop,0],[wide*1.02,kit==='track'?.05:.10,wide*1.02],second);
  if(d()<(sit?.12:.27))put('bag',[0,1.085+drop,0],[wide*1.06,1,wide*1.06],d()<.45?DARK[0]:pick(BRIGHT),[0,d()<.5?0:Math.PI,0]);
  // Dancing arms: both up, one up, elbows bent, or easy at the sides.
  const mood=d(),lead=d()<.5?-1:1,lift=d();
  for(const x of [-1,1]){
   const high=!sit&&(mood<.20||mood<.50&&x===lead),bent=sit||!high&&mood<.80,j=(d()-.5)*.06;
   const shoulder:V3=[x*.186,1.255+drop,0],elbow:V3=high?[x*(.27+j),1.42+lift*.05,.07]:bent?[x*.262,1.04+drop,.03+j]:[x*.250,1.02+drop,-.02];
   const hand:V3=high?[x*(.205+j*1.5),1.665+lift*.06,.09+j]:bent?[x*.175,1.03+drop+lift*.17,.25]:[x*.262,.79+drop,.05];
   run('limb',shoulder,elbow,.052,sleeve==='none'?skin:main);run('limb',elbow,hand,.042,sleeve==='long'?main:skin);
   if(sleeve==='long')run('limb',hand,hand.map((v,i)=>v+(v-elbow[i])*.22) as unknown as V3,.036,skin);
   if(d()<(high?.55:.22)){const f=.80,w=elbow.map((v,i)=>v+(hand[i]-v)*f) as unknown as V3,w2=elbow.map((v,i)=>v+(hand[i]-v)*(f+.13)) as unknown as V3;run('glow',w2,w,.049,pick(GLOW));}
   if(high&&d()<.22)run('glow',[hand[0]+x*.02,hand[1]+.15,hand[2]+.05],[hand[0]-x*.01,hand[1]-.05,hand[2]-.01],.014,pick(GLOW));
  }
  // Legs keep both feet on the person's own marked spot.
  const step=d(),warm=crop&&d()<.55?pick(BRIGHT):0,shoes=d()<.40?0xf6f4ec:d()<.5?pick(BRIGHT):0x1b1d24;
  for(const x of [-1,1]){
   const hip:V3=[x*.082,.755+drop,0],foot=x*(.095+step*.055),knee:V3=sit?[x*.105,.475,.24]:[x*(.105+step*.035),.43,x===lead?.055:.015],ankle:V3=sit?[x*.10,.10,.24]:[foot,.10,-.01];
   run('limb',hip,knee,.072,bare?skin:bottoms);run('limb',knee,ankle,.054,bare?skin:bottoms);
   if(kit==='baggy'||kit==='black'&&step<.5){if(sit)run('cone',knee,ankle,.095,bottoms);else run('cone',hip,[foot*1.04,.085,.01],.118,bottoms);}
   else if(bare&&!skirt)run('cone',hip,hip.map((v,i)=>v+(knee[i]-v)*(kit==='jersey'?.92:.58)) as unknown as V3,.102,bottoms);
   if(warm)run('cone',ankle.map((v,i)=>v+(knee[i]-v)*.82) as unknown as V3,ankle,.092,warm);
   put('shoe',[ankle[0],.050,ankle[2]+.050],[1,1,1],shoes);
  }
  if(skirt)put('cone',[0,.715,0],[.232,.215,.180],second);
  for(const k of parts)jobs[k].upto.push(jobs[k].matrix.length);
 }
 const cloth=new T.MeshStandardMaterial({color:0xffffff,roughness:.82,side:T.DoubleSide}),light=new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide});
 const group=new T.Group(),owned:{dispose():void}[]=[cloth,light],tint=new T.Color();group.name='crowd';
 const meshes=parts.map(k=>{const job=jobs[k],m=new T.InstancedMesh(geometry[k],k==='glow'?light:cloth,job.matrix.length);m.name='raver-'+k;job.matrix.forEach((a,i)=>{m.setMatrixAt(i,a);m.setColorAt(i,tint.set(job.color[i]));});if(job.matrix.length)m.computeBoundingSphere();group.add(m);owned.push(geometry[k],m);return {m,upto:job.upto};});
 /** Whole people appear in the same order as before, never loose hats or arms. */
 const reveal=(fraction:number)=>{const n=Math.floor(people.length*Math.max(0,Math.min(1,fraction)));for(const {m,upto} of meshes)m.count=upto[n];};
 reveal(0);return {group,owned,reveal};
}
