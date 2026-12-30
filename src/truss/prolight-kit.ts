import {smallPicture} from '../assets/small-picture';
/** Original game props inspired by generic event-equipment catalogue categories.
 * All dimensions are conservative measured floor-centred model envelopes in metres, [width,height,depth].
 * GLTF Y-up, floor-centred pivot; front-facing emitters point along local +Z.
 */
export const PROLIGHT_KIT = [
 {id:'prolight-mirror-ball',name:'Mirror ball & scenic goalpost',short:'Mirror ball',detail:'Silver tessellated rotating ball suspended from a freestanding fictional scenic frame.',dims:[1.61,2.7,.75],variant:'mirror-ball'},
 {id:'prolight-pinspot',name:'Focused pinspot',short:'Pinspot',detail:'Small black lens barrel with an independent floor yoke.',dims:[.27,.31,.26],variant:'pinspot'},
 {id:'prolight-led-starcloth',name:'LED starcloth & support frame',short:'Starcloth',detail:'Dark pleated textile backdrop with pinpoint LEDs on its own floor-mounted show frame.',dims:[3,2.21,.50],variant:'starcloth'},
 {id:'prolight-uv-bar',name:'UV effect bar',short:'UV bar',detail:'Violet luminous bar with end brackets and front LED lenses.',dims:[1,.11,.15],variant:'uv-bar'},
 {id:'prolight-gobo-projector',name:'Gobo image projector',short:'Gobo projector',detail:'Compact fictional pattern projector, focus barrel and separate mounting yoke.',dims:[.31,.34,.41],variant:'gobo-projector'},
 {id:'prolight-battery-uplight',name:'Battery uplight',short:'Battery uplight',detail:'Wireless square floor-wash fixture with four coloured lenses and recessed carry handle.',dims:[.23,.26,.25],variant:'battery-uplight'},
 {id:'prolight-led-tape',name:'LED tape & scenic channel panel',short:'LED tape strip',detail:'An illuminated low scenic trim panel on two feet, with a recessed segmented LED channel.',dims:[2,.64,.25],variant:'led-tape'},
 {id:'prolight-confetti-unit',name:'Confetti visual-effects unit',short:'Confetti unit',detail:'Fictional scenic effect housing and angled visual outlet. Game-only cosmetic prop.',dims:[.35,.55,.41],variant:'confetti'},
 {id:'prolight-co2-plume',name:'CO₂-style visual plume unit',short:'Plume effect',detail:'Fictional vertical plume visual-effect unit; cosmetic particles only, not real gas equipment.',dims:[.30,.49,.36],variant:'co2-plume'},
 {id:'prolight-flame-unit',name:'Stage flame unit on carrier',short:'Flame unit',detail:'Compact black stage-flame unit strapped to its wheeled carrier, with a braced push handle. Pyro Crew game prop only.',dims:[.44,.96,.51],variant:'flame-unit'},
 {id:'prolight-lighting-dolly',name:'Premade lighting dolly',short:'Lighting dolly',detail:'Four moving lights ready made up and plugged on a railed dolly, rolled straight off the van.',dims:[.83,1.01,.98],variant:'lighting-dolly'},
 {id:'prolight-crew-extinguisher',name:'Crew fire extinguisher',short:'Extinguisher',detail:'Red hand extinguisher with hose, gauge and base ring, stood by for the Pyro Crew.',dims:[.19,.56,.18],variant:'extinguisher'},
] as const;
export type ProlightKitId=typeof PROLIGHT_KIT[number]['id'];
export const PROLIGHT_MODELS=Object.fromEntries(PROLIGHT_KIT.map(p=>[p.id,'assets/prolight-kit/models/'+p.id+'.glb'])) as Readonly<Record<ProlightKitId,string>>;
export const PROLIGHT_THUMBNAILS=Object.fromEntries(PROLIGHT_KIT.map(p=>[p.id,smallPicture('assets/prolight-kit/images/'+p.id+'.png')])) as Readonly<Record<ProlightKitId,string>>;
