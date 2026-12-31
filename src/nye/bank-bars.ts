import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ease,type ColourWave} from '../render/colour-wave';
/** TRIAL, off unless it is asked for with ?bars=on (the Wheel joins in) or ?bars=wave (the Wheel keeps the slow wave).
 *
 * Wide flat light bars low along the river wall, pink and cyan in turn. A soft swell runs along one row, through the Wheel and
 * along the other row, and with each swell the two colours change places. Now and then a swell is white. It asks the colour
 * wave what time it is, so there is one clock. For somebody who asked for less motion nothing swells: the colours only drift. */
export type Bars='off'|'on'|'wave';
export const barsAsked=(search:string):Bars=>{const v=new URLSearchParams(search).get('bars');return v==='on'||v==='wave'?v:'off';};
/** GUESS, until Tommy says which "other side" is meant: both rows on the Wheel's bank, one each side of it. A row is where its first and
 * last bar stand and how far out its wall is; `out` is the way the river lies. For the other bank give the second row z 20.72 and out -1. */
export type Row=Readonly<{from:number;to:number;count:number;z:number;out:1|-1}>;
export const ROWS:readonly Row[]=[{from:-25,to:-8.2,count:8,z:4.27,out:1},{from:8.2,to:25,count:8,z:4.27,out:1}];
export const BAR={width:1.3,height:.3,depth:.16} as const;
/** Two swells to a turn of the wave. `lead` is how many swells pass between the first bar and the last, `low` is as dark as they go, one in `white` is white. */
export const SWELL={each:2,lead:.95,low:.3,white:8,blend:.14} as const;
const PINK=new T.Color().setRGB(1,.07,.56,T.LinearSRGBColorSpace),CYAN=new T.Color().setRGB(.02,.66,.95,T.LinearSRGBColorSpace),WHITE=new T.Color().setRGB(.72,.76,.84,T.LinearSRGBColorSpace);
const mod=(a:number,n:number)=>((a%n)+n)%n,tone=(n:number,odd:number)=>mod(n,SWELL.white)===SWELL.white-1?WHITE:mod(n+odd,2)?CYAN:PINK;
/** What a light shows. `turns` is the wave's clock, `along` 0 to 1 from the first bar to the last, `odd` 0 or 1 for the two colours. Gives how far up the swell it is, 0 to 1. */
export function barLight(turns:number,along:number,odd:number,calm:boolean,out:T.Color){
 const p=turns*SWELL.each-along*SWELL.lead;if(calm){out.copy(PINK).lerp(CYAN,.5-.5*Math.cos(Math.PI*(p+odd)));return .55;}
 const n=Math.floor(p),f=p-n,b=SWELL.blend;out.copy(tone(n,odd));if(f<b)out.lerp(tone(n-1,odd),.5-.5*f/b);else if(f>1-b)out.lerp(tone(n+1,odd),.5*(f-1+b)/b);return Math.sin(Math.PI*f)**2;
}
export const PLACES=ROWS.flatMap(r=>Array.from({length:r.count},(_,i)=>({x:r.from+(r.to-r.from)*i/(r.count-1),z:r.z,out:r.out})));
const FIRST=Math.min(...PLACES.map(p=>p.x)),LAST=Math.max(...PLACES.map(p=>p.x)),along=(x:number)=>(x-FIRST)/(LAST-FIRST);
/** The river under the bars: each lays its own broad streak out from the wall. Goes in the water's own shader. */
export const BAR_WATER={head:`uniform vec3 barTint[${PLACES.length}];`,body:ROWS.map((r,k)=>{const pitch=(r.to-r.from)/(r.count-1),f=(n:number)=>n.toFixed(4);return `
    {float far=max(0.,(z-(${f(r.z)}))*${f(r.out)}),bx=x+sw*min(.07,far*.012),i=clamp(floor((bx-(${f(r.from)}))/${f(pitch)}+.5),0.,${f(r.count-1)}),d=bx-(${f(r.from)})-i*${f(pitch)},w=.66+far*.03;
     c+=barTint[${ROWS.slice(0,k).reduce((n,q)=>n+q.count,0)}+int(i)]*exp(-d*d/(w*w)-far*.085)*(.42+1.5*streak)*smoothstep(0.,.25,far);}`;}).join('')} as const;
export class BankBars{
 readonly mesh:T.InstancedMesh<T.BufferGeometry,T.ShaderMaterial>;readonly uniforms:{barTint:{value:T.Color[]}}={barTint:{value:PLACES.map(()=>new T.Color(0))}};private k=0;private readonly tmp=new T.Color();
 constructor(private readonly wave:ColourWave,readonly how:Exclude<Bars,'off'>,y:number){
  /* The bar itself, and a sheet in front of it for its glow in the smoke: `aGlow` tells them apart. */
  const body=new T.BoxGeometry(BAR.width,BAR.height,BAR.depth),glow=new T.PlaneGeometry(1,1).translate(0,0,BAR.depth/2+.02);
  for(const [g,v] of [[body,0],[glow,1]] as const)g.setAttribute('aGlow',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(v),1));
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendEquation:T.AddEquation,
   vertexShader:`attribute float aGlow;varying float glow;varying vec2 at;varying float face;varying vec3 vT;void main(){glow=aGlow;vec3 q=position;face=normal.z;at=position.xy/vec2(${BAR.width/2},${BAR.height/2});if(aGlow>.5){at=position.xy*2.;q.xy=position.xy*vec2(2.7,4.4)+vec2(0.,1.1);}vT=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(q,1.);}`,
   fragmentShader:`varying float glow;varying vec2 at;varying float face;varying vec3 vT;void main(){
    if(glow>.5){float d=at.y+.5;float g=.6*exp(-pow(at.x*1.75,4.)-d*d*22.)+.2*exp(-at.x*at.x*4.-max(0.,d)*2.2)*smoothstep(-.12,.1,d);g*=smoothstep(1.,.72,abs(at.x))*smoothstep(1.,.6,abs(at.y));gl_FragColor=vec4(vT*g,0.);}
    else{float lens=smoothstep(1.,.93,abs(at.x))*smoothstep(1.,.6,abs(at.y))*step(.5,face);float cells=.82+.18*smoothstep(.12,.3,abs(fract(at.x*6.)-.5));float power=max(vT.r,max(vT.g,vT.b));gl_FragColor=vec4(vec3(.012,.014,.018)+vT*(lens*cells*1.25+.18)+vec3(.3)*power*lens*exp(-at.y*at.y*6.),1.);}
    #include <colorspace_fragment>
   }`});
  this.mesh=new T.InstancedMesh(mergeGeometries([body.toNonIndexed(),glow.toNonIndexed()])!,material,PLACES.length);body.dispose();glow.dispose();const o=new T.Object3D(),black=new T.Color(0);
  PLACES.forEach((p,i)=>{o.position.set(p.x,y+BAR.height/2,p.z);o.rotation.y=p.out>0?0:Math.PI;o.updateMatrix();this.mesh.setMatrixAt(i,o.matrix);this.mesh.setColorAt(i,black);});this.mesh.instanceColor!.setUsage(T.DynamicDrawUsage);this.mesh.renderOrder=2;this.mesh.computeBoundingSphere();
 }
 /** After the wave's own step. `strength` is where it should get to, and like the wave it only goes there steadily. */
 step(dt:number,strength:number){this.k=ease(this.k,strength,dt);
  PLACES.forEach((p,i)=>{const c=this.uniforms.barTint.value[i],up=barLight(this.wave.clock,along(p.x),i%2,this.wave.calm,c);c.multiplyScalar(this.k*(SWELL.low+(1-SWELL.low)*up));this.mesh.setColorAt(i,c);});this.mesh.instanceColor!.needsUpdate=true;}
 /** The Wheel's turn: as the swell goes through, its lights take one of the bars' two colours, the other one next time, and go back to the wave behind it. */
 wheel(x:number,c:T.Color){if(this.how!=='on')return c;const up=barLight(this.wave.clock,along(x),0,this.wave.calm,this.tmp);return c.lerp(this.tmp,this.k*.85*up);}
 dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose();this.mesh.dispose();}
}
