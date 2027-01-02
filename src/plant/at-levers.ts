import type {CrewSkin} from '../render/crew-skin';
/** Nothing moves by itself: whoever drives a lift or a basket stands at its levers. Somebody at a lamp steps back
 * to them first, and only then does the machine do as it is asked. Without a 3D person nobody is waited for. */
export class AtLevers{
 private gone=false;private off=0;private asked=9;private stuck=0;
 /** Once a picture: `lamp` is true while they are sent to the lamp. */
 see(skin:CrewSkin|null,lamp:boolean,dt:number){
  if(!skin){this.gone=false;return;}if(lamp){this.gone=true;this.off=0;return;}
  this.off+=dt;/* hands take a moment to come off; after that two full grips can only be on the levers */if(this.gone&&this.off>.3&&skin.grips.L.weight>=1&&skin.grips.R.weight>=1)this.gone=false;
 }
 /** Is somebody asking the machine to move? Then the levers are their place, not the lamp. A machine that is asked and will not go is no reason to stay there. */
 ask(dt:number,input:object,still:boolean){
  const on=(Object.entries(input) as [string,unknown][]).some(([k,v])=>k!=='creep'&&typeof v==='number'&&Math.abs(v)>.03);this.stuck=on&&!this.gone&&still?this.stuck+dt:on&&this.gone&&this.stuck>1?this.stuck:0;this.asked=on&&this.stuck<=1?0:this.asked+dt;
 }
 /** They are wanted at the levers, or were a moment ago. */
 get wanted(){return this.asked<.25;}
 /** Both hands on the levers. */
 get there(){return !this.gone;}
}
