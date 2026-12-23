import type {AudioEngine,YardLoopHandle} from '../game/audio';
export const NYE_FIREWORKS='venue.nye_fireworks',NYE_CROWD='venue.nye_crowd_cheer';

/** Scoped chapter audio: the global engine owns mute/settings, duck, decoding
 * and visibility. The chapter owns only its two sounds and cancels them on
 * strike/restart/exit; never stop another scene's audio. */
export class NyeFinaleAudio{
 private live=false;private fireworks?:YardLoopHandle;private crowd?:AbortController;
 constructor(private readonly audio:Pick<AudioEngine,'preloadYard'|'startYardLoop'|'playYard'>){}
 warm(){void this.audio.preloadYard([NYE_FIREWORKS,NYE_CROWD]).catch(()=>{});}
 setLive(live:boolean,cheer=false){
  if(live===this.live)return;this.live=live;
  if(!live){this.fireworks?.stop(.25);this.fireworks=undefined;this.crowd?.abort();this.crowd=undefined;return;}
  this.fireworks=this.audio.startYardLoop(NYE_FIREWORKS,{fadeIn:.25,fallback:null});
  if(cheer){this.crowd=new AbortController();void this.audio.playYard(NYE_CROWD,{signal:this.crowd.signal,fallback:null}).catch(()=>{});}
 }
 destroy(){this.setLive(false);}
}
