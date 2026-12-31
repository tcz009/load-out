import * as THREE from 'three';
/** The theatre's own lights on one fader. A player's lamps are never on it. */
export const HOUSE_FADE_S=1.5;
/** What is left of the ring of lamps and the wall lamps while the show runs. */
export const HOUSE_SHOW=1/3;
/** Daylight, sun and washes left in the hall for the show. */
export const HOUSE_LIGHT=.65;
/** The walls and ceiling are pale, so a player's lamps alone would light them like day. They take
 * less light in the show, and a warmer one. With the light above it comes to about a third. */
export const HOUSE_WALLS=[.44,.38,.31] as const;
type Three=readonly [number,number,number];
type Sky={hemi:THREE.Light;sun:THREE.Light;fill:THREE.Light};
export class HouseLights {
 /** 0: house up, to build by. 1: house down, show running. */
 mix=0;private to=0;private washes:readonly (readonly [THREE.Light,number])[]=[];
 private readonly lamps:{mat:THREE.MeshStandardMaterial;full:number}[]=[];
 private readonly gold:THREE.MeshStandardMaterial[]=[];
 private readonly walls:{mat:THREE.MeshStandardMaterial;full:THREE.Color}[]=[];
 constructor(private readonly sky:Sky,private readonly work:Three,private readonly show:Three,room:THREE.Object3D){
  room.traverse(o=>{
   if(!(o instanceof THREE.Mesh)||!(o.material instanceof THREE.MeshStandardMaterial))return;
   if(o.name==='room-floor-finish')return;
   if(o.name==='lambden-lamp')this.lamps.push({mat:o.material,full:o.material.emissiveIntensity});
   else if(o.name!=='lambden-gold')this.walls.push({mat:o.material,full:o.material.color.clone()});
   else{o.material.emissive.copy(o.material.color);o.material.emissiveIntensity=0;this.gold.push(o.material);}
  });
 }
 down(washes:readonly (readonly [THREE.Light,number])[]):void{this.washes=washes;this.to=1;this.apply();}
 up():void{this.washes=[];this.to=0;this.apply();}
 /** True while there is still something to fade or hold. */
 step(dt:number):boolean{
  if(this.mix!==this.to){const d=dt/HOUSE_FADE_S;this.mix=this.to>this.mix?Math.min(this.to,this.mix+d):Math.max(this.to,this.mix-d);this.apply();}
  return this.mix>0||this.to>0;
 }
 /** House straight back to full, as when the room is closed. */
 full():void{this.washes=[];this.mix=this.to=0;this.apply();}
 private apply():void{
  const e=this.mix*this.mix*(3-2*this.mix),at=(i:0|1|2)=>e===0?this.work[i]:this.work[i]+(this.show[i]-this.work[i])*e;
  this.sky.hemi.intensity=at(0);this.sky.sun.intensity=at(1);this.sky.fill.intensity=at(2);
  for(const [l,v] of this.washes)l.intensity=v*e;
  for(const l of this.lamps)l.mat.emissiveIntensity=l.full*(1+(HOUSE_SHOW-1)*e);
  for(const w of this.walls){const [r,g,b]=HOUSE_WALLS;w.mat.color.setRGB(w.full.r*(1+(r-1)*e),w.full.g*(1+(g-1)*e),w.full.b*(1+(b-1)*e));}
  for(const m of this.gold)m.emissiveIntensity=.3*e;
 }
}
