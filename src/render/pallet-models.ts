import * as T from 'three';
import {ModelBuilder} from './model-builder';

export type PalletVariant='pallet'|'pallet-euro'|'pallet-steel';
export const PALLET_DIMENSIONS:Record<PalletVariant,readonly[number,number,number]>={
 pallet:[1.2,.15,1], 'pallet-euro':[1.2,.144,.8], 'pallet-steel':[1.2,.16,1],
};
export const PALLET_IDS=Object.keys(PALLET_DIMENSIONS) as PalletVariant[];
const cache=new Map<PalletVariant,T.Group>();
/** Actual open four-way visual deck: boards, three longitudinal skids, nine
 * disconnected blocks, and separated fork apertures. Geometry in game cells.
 * Dimensions are approximate art dimensions, not certified pallet specifications. */
export function buildPalletArt(id:PalletVariant):T.Group{
 const existing=cache.get(id);if(existing)return existing;
 const [mw,mh,md]=PALLET_DIMENSIONS[id],w=mw*2,h=mh*2,d=md*2;
 const steel=id==='pallet-steel',euro=id==='pallet-euro';
 const deckH=h*.17,bottomH=h*.16,crossH=h*.16;
 const blockH=h-deckH-bottomH-crossH,blockY=-h/2+bottomH+blockH/2;
 const xs=[-w*.41,0,w*.41], zs=[-d*.40,0,d*.40];
 const b=new ModelBuilder();
 const shades=steel?['#8f9ca2','#aebac1','#87949d','#8798a5']:euro?['#dcbc86','#c4a170','#d1b181','#c9aa76']:['#bd935d','#d2aa72','#c59a65','#b78c52'];
 // Longitudinal bottom runners; no solid slab or closed fork face.
 xs.forEach((x,i)=>b.box([w*.165,bottomH,d],[x,-h/2+bottomH/2,0],shades[i%shades.length],.006));
 for(const x of xs)for(const z of zs)b.box([w*.165,blockH,d*.18],[x,blockY,z],steel?'#657681':'#a98052',.005);
 // Euro and UK wooden block pallets have transverse carrier boards under the deck.
 if(euro)for(const z of zs)b.box([w,crossH,d*.18],[0,h/2-deckH-crossH/2,z],'#ac8656',.005);
 else for(const x of xs)b.box([w*.165,crossH,d],[x,h/2-deckH-crossH/2,0],steel?'#657681':'#ac8656',.005);
 // Distinct top: UK seven transverse boards; Euro five lengthwise planks on cross boards.
 // Steel uses a welded open slat deck and darker runners.
 const n=euro?5:7,span=euro?w:d;
 const gap=span*(steel?.043:.028),board=(span-(n-1)*gap)/n;
 for(let i=0;i<n;i++){
  const pos=-span/2+board/2+i*(board+gap);
  const y=h/2-deckH/2;
  b.box(euro?[board,deckH,d]:[w,deckH,board],euro?[pos,y,0]:[0,y,pos],shades[i%shades.length],.006);
  if(!steel){
   // Two recessed dark nail heads at each bearer end, and subtle grain streaks.
   for(const x of [-.38,.38])for(const offset of [-.24,.24]){
    const p=euro?[pos+offset*board,h/2+.0003,x*d]:[x*w,h/2+.0003,pos+offset*board];
    b.cylinder(.009,.001,p as [number,number,number],'#746553',[0,0,0],6);
   }
   const c=i%2?'#a98556':'#cba36b';
   b.box(euro?[.009,.001,d*.72]:[w*.72,.001,.009],euro?[pos+board*.17,h/2+.0003,0]:[0,h/2+.0003,pos+board*.17],c,.001);
  }
 }
 const model=b.build('equipment-'+id);
 cache.set(id,model);return model;
}
/** Forklift support is visual-only, occupying the original cargo envelope. */
export const supportPalletHeight=(h:number)=>Math.min(.30,h*.30);
export function supportPalletVariant(loadId:string):PalletVariant{
 if(loadId==='fence_feet')return 'pallet-steel';
 if(loadId==='generator')return 'pallet-euro';
 return 'pallet';
}
export function buildSupportPallet(w:number,h:number,d:number,variant:PalletVariant='pallet'):T.Group{
 const base=buildPalletArt(variant).clone(true),height=supportPalletHeight(h);
 const anchor=new T.Group();anchor.name=variant==='pallet'?'forklift-timber-support':'forklift-'+variant+'-support';anchor.userData.palletVariant=variant;
 const bounds=new T.Box3().setFromObject(base),size=bounds.getSize(new T.Vector3());
 base.scale.set(w*.94/size.x,height/size.y,d*.94/size.z);
 base.position.y=-h/2-bounds.min.y*base.scale.y;anchor.add(base);
 anchor.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
 return anchor;
}
