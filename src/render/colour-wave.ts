import * as T from 'three';
/** One colour wave over a whole show: every light, rail and pool of water asks the same clock what colour it is, by how high
 * it is and which side it stands. The foot goes first and the top follows. The colour turns smoothly and never flashes:
 * each turn has one rise and one fall in brightness, and strength can only change slowly.
 *
 *   const wave=new ColourWave();                          once for the scene
 *   wave.light(steel,{foot:0,top:27,left:-13,right:13});  before the material is first drawn: it glows by where it is
 *   wave.step(dt,strength);                               every picture, with real seconds and not the crew's speeded-up ones
 *   wave.mix(own,height,side,out);                        for anything coloured one piece at a time, such as pods
 *   k=ease(k,1,dt); wave.mix(own,0,side,out,k);           for beams, which keep a strength of their own: full colour in the show,
 *                                                         also while the wheel is turned down for the flames */
/** Purple, red, gold, yellow-green, green, cyan, blue, violet, as light and not as paint. */
const TURN=[[.62,.03,.75],[.95,.07,.04],[1,.55,.16],[.58,.68,.06],[.05,.62,.12],[.03,.5,.75],[.04,.13,1],[.22,.07,.95]] as const;
export const WAVE={/** seconds */turn:3,lead:.5,apart:.35,/** how many times slower for somebody who asked for less motion */calm:8,/** quickest */speed:1.5,/** most the strength may change in a second */down:1.2,up:.5} as const;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
/** The phone's own setting, or the switch in the game's settings. */
export const wantsCalm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!!document.querySelector('.reduce-motion');
/** A strength on its way to another one, never faster than is easy on the eye. */
export const ease=(now:number,to:number,dt:number)=>now+Math.max(-WAVE.down*dt,Math.min(WAVE.up*dt,clamp(to)-now));
/** Height 0 is the foot and 1 the top; side runs 0 to 1 across. `turns` is how many turns the foot has made. */
export function waveColour(turns:number,height:number,side:number,out:T.Color){
 const at=turns-(clamp(height)*WAVE.lead+clamp(side)*WAVE.apart)/WAVE.turn,p=(at-Math.floor(at))*TURN.length,i=Math.floor(p)%TURN.length,k=p-Math.floor(p),a=TURN[i],b=TURN[(i+1)%TURN.length];
 return out.setRGB(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k,T.LinearSRGBColorSpace);
}
/** The same sum for a shader that is given `wave.uniforms`. */
export const WAVE_GLSL=`uniform vec3 waveTurn[${TURN.length}];uniform float waveAt;uniform float waveK;
 vec3 waveColour(float height,float side){float p=fract(waveAt-(clamp(height,0.,1.)*${WAVE.lead.toFixed(3)}+clamp(side,0.,1.)*${WAVE.apart.toFixed(3)})/${WAVE.turn.toFixed(3)})*${TURN.length}.;int i=int(p)%${TURN.length};return mix(waveTurn[i],waveTurn[(i+1)%${TURN.length}],fract(p));}
`;
/** Where the wave begins and ends, in the world, and how brightly this material takes it. */
export type WaveSpan={foot:number;top:number;left:number;right:number;gain?:number};
export class ColourWave{
 readonly uniforms={waveTurn:{value:TURN.map(c=>new T.Vector3(...c))},waveAt:{value:0},waveK:{value:0}};
 private turns=0;/** whole turns so far, up to four */private whole=0;private k=0;/** Somebody asked for less motion. */readonly calm:boolean;private readonly rate:number;private readonly tmp=new T.Color();/** Off, it never takes hold of anything, for laying a picture beside one from before. */readonly on:boolean;
 constructor({speed=1,calm=wantsCalm(),on=true}:{speed?:number;calm?:boolean;on?:boolean}={}){this.on=on;this.calm=calm;this.rate=Math.max(0,Math.min(WAVE.speed,speed))/WAVE.turn/(calm?WAVE.calm:1);}
 /** How strong it is now, 0 to 1. */
 get strength(){return this.k;}
 /** Turns made, 0 to 4 and round again, for anything that keeps time with it. */
 get clock(){return this.whole+this.turns;}
 /** `strength` is where it should get to. It goes there steadily, however suddenly it is asked. */
 step(dt:number,strength:number){const t=this.turns+dt*this.rate;this.whole=(this.whole+Math.floor(t))%4;this.turns=t%1;this.k=ease(this.k,this.on?strength:0,dt);this.uniforms.waveAt.value=this.turns;this.uniforms.waveK.value=this.k;}
 colour(height:number,side:number,out:T.Color){return waveColour(this.turns,height,side,out);}
 /** Its own colour, taken over by the wave as far as the wave is strong, or by a strength of its own. */
 mix(own:T.Color,height:number,side:number,out:T.Color,strength=this.k){this.colour(height,side,this.tmp);return out.copy(own).lerp(this.tmp,this.on?strength:0);}
 /** Has a material glow with the wave on top of its own light. */
 light(m:T.MeshStandardMaterial|T.MeshBasicMaterial|T.LineBasicMaterial,{foot,top,left,right,gain=.5}:WaveSpan){
  m.customProgramCacheKey=()=>'colour-wave';
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,this.uniforms,{waveSpan:{value:new T.Vector4(foot,1/(top-foot),left,1/(right-left))},waveGain:{value:gain}});
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWave;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 waveP=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwaveP=instanceMatrix*waveP;\n#endif\nvWave=(modelMatrix*waveP).xy;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWave;uniform vec4 waveSpan;uniform float waveGain;\n'+WAVE_GLSL)
    .replace('#include <opaque_fragment>','outgoingLight+=waveColour((vWave.y-waveSpan.x)*waveSpan.y,(vWave.x-waveSpan.z)*waveSpan.w)*waveK*waveGain;\n#include <opaque_fragment>');};
  return m;
 }
}
