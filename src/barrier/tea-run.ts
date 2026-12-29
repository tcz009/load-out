import * as T from 'three';
import {ModelBuilder} from '../render/model-builder';
import {STEPS} from '../render/crew-steps';
import {loadCrewSkin} from '../render/crew-skin';
import type {CrewCast} from '../render/crew-cast';
import type {CrewActor} from '../render/crew-skin';
import {makeMojoCrew} from './mojo-crew-actor';
import {FESTIVAL_VENDORS} from './working-site-visuals';

/**
 * Tea run. Rosa has the food van open while the crew build: once a good part of the barrier is up, Terry walks over from
 * the staff cabin, Rosa says hello and puts a tea on the counter, and Terry takes it back and drinks it.
 * Nobody waits for them and nothing depends on them.
 */
const [,VX,VZ]=FESTIVAL_VENDORS[0];
/** In the van's own frame its hatch looks along +x; it is parked turned a quarter, so the hatch looks along +z. */
const inVan=(x:number,y:number,z:number)=>new T.Vector3(VX-z,y,VZ+x);
const FLOOR=.58,COUNTER=1.262,HATCH={low:1.23,high:2.46,near:.6,far:-2.5,middle:-.95};
export const ROSA_SPOT=inVan(.6,FLOOR,HATCH.middle);
export const TEA_FROM={x:37.15,z:31},TEA_TO={x:VX-HATCH.middle-.24,z:24.17};
const LENGTH=Math.hypot(TEA_TO.x-TEA_FROM.x,TEA_TO.z-TEA_FROM.z),PACE=1.3,RAMP=.6;
/** A walk that starts and stops gently: seconds in all, and how far along it at a time. */
const WALK=LENGTH/PACE+RAMP;
const walked=(t:number)=>{const q=T.MathUtils.clamp(t,0,WALK),up=Math.min(q,RAMP),down=Math.max(0,q-(WALK-RAMP));return Math.min(LENGTH,PACE*(up*up/(2*RAMP)+Math.max(0,Math.min(q,WALK-RAMP)-RAMP)+down-down*down/(2*RAMP)));};
export const TEA_WALK=WALK;
/** From Rosa's first word. The camera leaves once the cup is in Terry's hand. */
export const TEA={cup:1,down:2.3,away:2.9,reach:2.3,out:2.9,take:3.7,mine:4.5,turn:4.9,shot:6.3} as const;
const TURN=Math.PI/STEPS.turn*1.15;
export const TEA_BACK=TEA.turn+TURN+WALK;
const SIP=9,SIPS=3.4;
const ease=(v:number)=>{const k=T.MathUtils.clamp(v,0,1);return k*k*k*(k*(6*k-15)+10);},span=(t:number,a:number,b:number)=>ease((t-a)/(b-a));
/** The middle of the cup: where it stands on the counter, by the right hand of both of them, under the counter where it is filled, and carried. */
const CUP=.05,ON=inVan(1.1,COUNTER+CUP,HATCH.middle+.13),UNDER=inVan(.62,1.0,HATCH.middle+.2);
/** Held up clear of the counter until Terry has turned away from it. */
const HIGH=new T.Vector3(-.17,1.43,.25),CARRY=new T.Vector3(-.2,1.1,.34),DRINK=new T.Vector3(-.035,1.5,.2),SIDE=new T.Vector3(-.26,.84,.08);
const out=(yaw:number,x:number,z:number,v:T.Vector3)=>new T.Vector3(x+v.x*Math.cos(yaw)+v.z*Math.sin(yaw),v.y,z-v.x*Math.sin(yaw)+v.z*Math.cos(yaw));

/** `walk` is seconds since Terry set off; `said` is seconds since Rosa spoke, below nought until then. World metres and radians. */
export function teaMotion(walk:number,said:number){
 const back=said-TEA.turn-TURN,gone=back>0?walked(back):0,along=said<0?walked(walk):LENGTH-gone,k=along/LENGTH,home=said>TEA_BACK;
 const x=T.MathUtils.lerp(TEA_FROM.x,TEA_TO.x,k),z=T.MathUtils.lerp(TEA_FROM.z,TEA_TO.z,k),to=Math.atan2(TEA_TO.x-TEA_FROM.x,TEA_TO.z-TEA_FROM.z);
 const yaw=to+Math.PI*span(said,TEA.turn,TEA.turn+TURN)+Math.PI*span(said,TEA_BACK+.4,TEA_BACK+.4+TURN);
 const reach=span(said,TEA.reach,TEA.out+.1),over=span(said,TEA.out,TEA.take)*(1-span(said,TEA.take,TEA.mine));
 // A mouthful now and then once Terry is back at the cabin.
 const rest=said-TEA_BACK-TURN-1.2,u=home&&rest>0?rest%SIP:-1,sip=u<0?0:span(u,0,1.1)*(1-span(u,SIPS-1.1,SIPS));
 const carried=HIGH.clone().lerp(CARRY,span(said,TEA.turn+TURN-.2,TEA.turn+TURN+.9)).lerp(DRINK,sip);carried.z+=.05*Math.sin(Math.PI*sip);
 const hand=out(yaw,x,z,carried).lerp(ON,over);hand.y+=.05*Math.sin(Math.PI*over);
 // Rosa brings it up from under the counter, sets it down, and lets go before Terry takes it.
 const lift=span(said,TEA.cup,TEA.down),his=said>=TEA.take,cup=his?hand.clone():UNDER.clone().lerp(ON,lift);if(!his)cup.y+=.24*Math.sin(Math.PI*lift);
 const hers=span(said,TEA.cup-.7,TEA.cup)*(1-span(said,TEA.away-.45,TEA.away+.35));
 return {x,z,yaw,walking:said<0?walk>.02&&walk<WALK-.02:back>.02&&back<WALK-.02,reach,hand,sip,tilt:.75*span(sip,.55,1),cup,cupShown:said>TEA.cup-.02,rosa:{reach:hers,hand:said<TEA.away-.45?cup:ON}};
}

/** The kit van is a solid block with a black panel for a hatch. This one is hollow: walls round a real opening, a lit inside, an urn and cups. */
export function openVan(van:T.Object3D):boolean{
 const body=van.getObjectByName('mesh_4') as T.Mesh|undefined;if(!body)return false;
 for(const name of ['mesh_4','mesh_5','mesh_6','mesh_11','mesh_12']){const o=van.getObjectByName(name);if(o)o.visible=false;}
 const paint='#'+((Array.isArray(body.material)?body.material[0]:body.material) as T.MeshStandardMaterial).color.getHexString(),b=new ModelBuilder();
 const block=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,c:string,r=0)=>b.box([x1-x0,y1-y0,z1-z0],[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],c,r);
 const X0=-1.33,X1=.85,Y0=.62,Y1=2.78,Z0=-3.38,Z1=1.47,W=.05,{low,high,near,far}=HATCH;
 block(X0,X0+W,Y0,Y1,Z0,Z1,paint);block(X0,X1,Y0,Y0+W,Z0,Z1,paint);block(X0,X1,Y1-W,Y1,Z0,Z1,paint);block(X0,X1,Y0,Y1,Z0,Z0+W,paint);block(X0,X1,Y0,Y1,Z1-W,Z1,paint);
 block(X1-W,X1,Y0,low,Z0,Z1,paint);block(X1-W,X1,high,Y1,Z0,Z1,paint);block(X1-W,X1,low,high,Z0,far,paint);block(X1-W,X1,low,high,near,Z1,paint);
 // Steel round the opening.
 for(const [z0,z1] of [[far-.02,far+.02],[near-.02,near+.02]])block(X1-W-.01,X1+.012,low,high,z0,z1,'#b9c1c5');block(X1-W-.01,X1+.012,high-.03,high+.01,far,near,'#b9c1c5');
 // Inside: pale walls, a back counter with the urn, shelves with cups and tins, and a strip light.
 const I0=X0+W,C='#efe6d2';block(I0,I0+.012,Y0,Y1-W,Z0+W,Z1-W,C);block(I0,X1-W,Y0+W,Y1-W,Z0+W,Z0+W+.012,C);block(I0,X1-W,Y0+W,Y1-W,Z1-W-.012,Z1-W,C);block(I0,X1-W,Y0,Y1-W,.66,.7,C);block(I0+.012,I0+.02,1.5,1.95,Z0+W,Z1-W,'#c9d7d2');
 block(I0,I0+.5,.7,1.42,-2.7,.66,'#8d979c');block(I0,I0+.54,1.42,1.46,-2.72,.66,'#d5dbde',.01);
 b.cylinder(.17,.46,[-1.02,1.70,-2.25],'#d2d8db',[0,0,0],24);b.cylinder(.178,.03,[-1.02,1.945,-2.25],'#9aa4a9',[0,0,0],24);b.cylinder(.03,.05,[-1.02,1.985,-2.25],'#20262b');b.cylinder(.178,.03,[-1.02,1.49,-2.25],'#4a5359',[0,0,0],24);block(-.86,-.79,1.56,1.6,-2.27,-2.23,'#20262b');block(-.85,-.845,1.66,1.69,-2.29,-2.21,'#e2572c');
 block(-1.24,-.92,1.46,1.75,-.12,.4,'#2f373c',.03);block(-.925,-.915,1.53,1.70,-.05,.33,'#8f9ba1');
 for(const y of [1.98,2.3]){block(I0,I0+.27,y,y+.025,-2.6,.66,'#c9b48f');}
 for(let i=0;i<9;i++)for(let j=0;j<3;j++)b.cylinder(.042,.085,[-1.12,2.05+j*.03,-2.45+i*.12],i%3===2?'#c8452f':'#f5f1e8',[0,0,0],12);
 for(const [i,c] of ['#b8322c','#2f6a55','#d39a2f','#345b86','#b8322c'].entries())b.cylinder(.075,.19,[-1.12,2.1,-1.1+i*.2],c,[0,0,0],16);
 for(const [i,c] of ['#d39a2f','#8a4a22','#2f6a55','#d8d2c4'].entries())block(-1.24,-1.02,2.325,2.325+.17+.03*(i%2),-1.9+i*.42,-1.6+i*.42,c,.01);
 block(-.4,-.3,2.69,2.725,-2.5,.6,'#fff6dc');
 // On the counter outside: sugar, stirrers and napkins, clear of where the tea goes.
 b.cylinder(.05,.11,[1.05,COUNTER+.055,-1.75],'#f2efe6',[0,0,0],16);b.cylinder(.052,.02,[1.05,COUNTER+.12,-1.75],'#aeb6ba',[0,0,0],16);b.cylinder(.035,.1,[1.05,COUNTER+.05,-1.6],'#c8452f',[0,0,0],14);for(let i=0;i<6;i++)b.cylinder(.003,.14,[1.04+.012*(i%3),COUNTER+.1,-1.6+.012*(i-2.5)],'#d9bd88',[.08*(i-2.5),0,.1*(i%3-1)],5);
 block(.93,1.09,COUNTER,COUNTER+.09,.05,.23,'#4a5359',.01);block(.95,1.07,COUNTER+.085,COUNTER+.1,.07,.21,'#fbfaf5');
 b.badge('TEA  ·  COFFEE  ·  HOT ROLLS','#20342c','#f5efdd',1.5,.24,[I0+.03,1.76,.02+HATCH.middle*1.05],[0,Math.PI/2,0]);
 const shell=b.build('open-van');shell.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=true;});van.add(shell);return true;
}

export function buildTeaCup():T.Group{
 const b=new ModelBuilder(),wall=new T.LatheGeometry([[0,0],[.029,0],[.03,.002],[.039,.098],[.041,.1],[.039,.101],[.0365,.097],[.034,.05]].map(([x,y])=>new T.Vector2(x,y-CUP)),24);
 b.addGeometry(wall,'#f7f4ec');b.addGeometry(new T.CylinderGeometry(.0375,.0335,.045,24,1,true),'#c8452f',[0,.002,0]);b.addGeometry(new T.CircleGeometry(.0355,20),'#9a5a2c',[0,.036,0],[-Math.PI/2,0,0]);
 const cup=b.build('tea-cup');cup.visible=false;return cup;
}

export type TeaRun=ReturnType<typeof makeTeaRun>;
/** `terry` is the one Terry on this job, shared with the show: nobody is in two places. */
export function makeTeaRun(scene:T.Object3D,van:T.Object3D|null,cast:CrewCast,terry:{actor:CrewActor;here:()=>boolean},ready:()=>void=()=>{}){
 const crew=makeMojoCrew('crew',1),rosa=crew.actors[0],cup=buildTeaCup();let here=false,dead=false,walk=-1,said=-1,waited=0,step=0;const open=van?openVan(van):false;
 rosa.root.name='rosa';rosa.root.visible=false;rosa.root.position.copy(ROSA_SPOT);scene.add(rosa.root,cup);
 if(open)void loadCrewSkin('rosa').then(model=>{if(dead||!model)return;cast.add('rosa',rosa,model);here=true;ready();});
 const local=(root:T.Object3D,p:T.Vector3)=>root.worldToLocal(p.clone());
 return {
  get people(){return here?1:0;},
  /** Terry has got there and is waiting for a hello. */
  get waiting(){return walk>=WALK-1.1&&said<0;},
  get running(){return walk>=0;},
  /** Worth a look: from the hello until the cup has changed hands. */
  get shot(){return here&&said>=0&&said<TEA.shot;},
  get away(){return walk<0?0:said<0?walk:WALK+said;},
  start(){if(here&&terry.here()&&walk<0)walk=0;},
  reset(){walk=said=-1;waited=0;},
  /** `building`: the crew are at work and Terry is about. `hello`: Rosa can be heard. */
  update(dt:number,serving:boolean,building:boolean,hello:boolean,reduced=false){
   rosa.root.visible=here&&serving;if(!building){walk=said=-1;waited=0;}
   if(walk>=0&&said<0){walk=reduced?WALK:Math.min(WALK,walk+dt);if(walk>=WALK-1.1){waited+=dt;if(hello||waited>6)said=0;}}else if(said>=0){walk=Math.min(WALK,walk+dt);if(walk>=WALK)said+=dt;else said=Math.min(said+dt,.25);}
   const m=teaMotion(Math.max(0,walk),said>=0&&walk<WALK?-1:said),about=building&&here&&terry.here();
   if(rosa.root.visible){const h=local(rosa.root,m.rosa.hand),busy=about&&m.rosa.reach>0;rosa.pose(0,false,0,busy?m.rosa.reach:0,h.y,{hands:[h,SIDE.clone().setX(.26)],one:true});}
   if(about){const a=terry.actor,r=a.root;r.visible=true;step+=Math.hypot(r.position.x-m.x,r.position.z-m.z)*4;r.position.set(m.x,0,m.z);r.rotation.set(0,m.yaw,0);r.updateMatrixWorld(true);const h=local(r,m.hand),on=said>=TEA.reach;
    a.pose(step,m.walking,0,on?m.reach:0,h.y,{hands:[h,SIDE.clone().setX(.26)],one:true});}
   cup.visible=about&&m.cupShown;cup.position.copy(m.cup);cup.rotation.set(0,0,0);if(m.tilt>0){cup.rotation.order='YXZ';cup.rotation.y=m.yaw;cup.rotation.x=-m.tilt;}
  },
  dispose(){dead=true;rosa.root.removeFromParent();cup.removeFromParent();cup.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});van?.getObjectByName('open-van')?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});crew.dispose();}
 };
}
