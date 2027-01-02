import * as T from 'three';
import {pieceEnd,type Piece} from './utility-lines';
/** A water hose run out by hand: what is laid so far, and the loose end from there up to whoever carries it. */
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
/** The middle of each piece, in its own frame, from the end that joins on. */
const DROP:[number,number,number][]=[[.01,.735,-.02],[.01,.735,-.15],[.01,.7,-.22],[.01,.62,-.31],[.01,.45,-.41],[.01,.25,-.475],[.01,.12,-.54],[.01,.04,-.66],[0,.02,-.85]],
 HATCH:[number,number,number][]=[[0,.02,0],[.34,.03,0],[.41,.08,0],[.445,.2,0],[.445,1.45,0],[.475,1.6,0],[.55,1.7,0],[.7,1.735,0],[1.24,1.735,0],[1.38,1.69,0],[1.44,1.58,0],[1.45,1.42,0]],
 CAP:[number,number,number][]=[[0,.02,0],[-.49,.03,0],[-.56,.08,0],[-.59,.2,0],[-.595,.9,0],[-.61,1.02,0],[-.67,1.1,0],[-.77,1.13,0],[-.87,1.1,0],[-.93,1.02,0],[-.95,.92,0],[-.95,.8,0]];
export type Bit={piece:Piece;group:T.Group;from:number;to:number;/** in the stock book */key:string};
export class HoseRun{
 readonly bits:Bit[]=[];private line:T.Vector3[]=[];private at:number[]=[];/** the end somebody is carrying */readonly loose:T.Mesh;
 constructor(pieces:readonly {piece:Piece;group:T.Group;key?:string}[],material:T.Material){
  for(const {piece,group,key} of pieces){group.updateMatrixWorld(true);const a=pieceEnd(piece,'in'),b=pieceEnd(piece,'end'),own=piece.kind==='drop-source'?DROP:piece.kind==='rise-hatch'?HATCH:piece.kind==='rise-cap'?CAP:null,from=this.length,pts:T.Vector3[]=[];
   if(own)for(const p of own)pts.push(group.localToWorld(V(...p)));else if(piece.kind==='bend'){const c=V(a.x+Math.sin(a.heading)*Math.abs((b.x-a.x)*Math.sin(a.heading)+(b.z-a.z)*Math.cos(a.heading)),.02,a.z+Math.cos(a.heading)*Math.abs((b.x-a.x)*Math.sin(a.heading)+(b.z-a.z)*Math.cos(a.heading)));for(let i=0;i<=8;i++){const u=i/8,v=1-u;pts.push(V(a.x,.02,a.z).multiplyScalar(v*v).addScaledVector(c,2*u*v).addScaledVector(V(b.x,.02,b.z),u*u));}}else pts.push(V(a.x,.02,a.z),V(b.x,.02,b.z));
   for(const p of pts){const last=this.line[this.line.length-1],d=last?last.distanceTo(p):0;if(last&&d<1e-4)continue;this.line.push(p);this.at.push(last?this.length+d:0);}this.bits.push({piece,group,from,to:this.length,key:key??''});}
  this.loose=new T.Mesh(new T.BufferGeometry(),material);this.loose.castShadow=true;this.loose.visible=false;
 }
 get length(){return this.at[this.at.length-1]??0;}
 private seg(s:number){let i=1;while(i<this.at.length-1&&this.at[i]<s)i++;return i;}
 point(s:number){const i=this.seg(s),u=T.MathUtils.clamp((s-this.at[i-1])/(this.at[i]-this.at[i-1]),0,1);return this.line[i-1].clone().lerp(this.line[i],u);}
 along(s:number){const a=this.point(Math.max(0,s-.06)),b=this.point(Math.min(this.length,s+.06));return b.sub(a).normalize();}
 /** How far along it first stands this high, on its way up at the far end. */
 up(y:number){const last=this.bits[this.bits.length-1].from;for(let s=last+.1;s<this.length;s+=.01)if(this.point(s).y>=y)return s;return this.length;}
 /** And where it comes down to this height again. */
 down(y:number){for(let s=this.length;s>0;s-=.01)if(this.point(s).y>=y)return s;return this.length;}
 /** How far along is nearest, seen from above. */
 near(p:T.Vector3){let best=Infinity,at=0;for(let s=0;s<=this.length;s+=.03){const q=this.point(s),d=Math.hypot(q.x-p.x,q.z-p.z);if(d<best-1e-6){best=d;at=s;}}return at;}
 /** Laid as far as `s`. With a hand on the end, the rest hangs from there to it. */
 show(s:number,hand:{at:T.Vector3;dir:T.Vector3}|null=null){
  for(const {piece,group,from,to} of this.bits){const u=(s-from)/(to-from);group.visible=u>0;let planes:T.Plane[]=[];if(u>0&&u<1){const a=pieceEnd(piece,'in'),b=pieceEnd(piece,'end'),axis=V(b.x-a.x,0,b.z-a.z).normalize(),p=this.point(s),d=this.along(s),rise=d.y>.5;planes=[new T.Plane().setFromNormalAndCoplanarPoint(axis.clone().negate(),p.clone().addScaledVector(axis,rise||d.y<-.5&&piece.kind!=='drop-source'?.07:0))];if(rise)planes.push(new T.Plane().setFromNormalAndCoplanarPoint(V(0,-1,0),p));}
   group.traverse(o=>{if(o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){m.clippingPlanes=planes;m.clipShadows=true;}});}
  const p=this.point(s),far=hand?p.distanceTo(hand.at):0;this.loose.visible=!!hand&&far>.03;if(!hand||!this.loose.visible)return;
  const d=this.along(Math.max(.02,s)),low=Math.min(.22,far*.2),curve=new T.CubicBezierCurve3(p,p.clone().addScaledVector(d,far*.4).add(V(0,-low*Math.min(1,p.y*2),0)),hand.at.clone().addScaledVector(hand.dir,-far*.35).add(V(0,-low*Math.min(1,hand.at.y),0)),hand.at.clone().addScaledVector(hand.dir,.07));
  this.loose.geometry.dispose();this.loose.geometry=new T.TubeGeometry(curve,Math.max(6,Math.ceil(far*14)),.019,8);
 }
 dispose(){this.loose.removeFromParent();this.loose.geometry.dispose();}
}
