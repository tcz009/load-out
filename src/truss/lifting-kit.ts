/** Fictional game stock and visual rigging-prep plan; not lifting guidance. */
export const LIFTING_PARTS=[
 {id:'rig-round-sling',name:'Fabric round sling',short:'Round sling',family:'slings',detail:'Soft-sleeved folded loop with sewn game tag.'},
 {id:'rig-webbing-sling',name:'Flat webbing sling',short:'Webbing sling',family:'slings',detail:'Flat woven strap with two reinforced-looking eye loops.'},
 {id:'rig-steel-safety-bond',name:'Steel safety bond',short:'Safety bond',family:'slings',detail:'Coiled steel cable with end eyes and latch clip.'},
 {id:'rig-chain-sling',name:'Single-leg chain sling',short:'Chain sling',family:'slings',detail:'Distinct individual alternating chain links, master loop and hook.'},
 {id:'rig-bow-shackle',name:'Bow shackle',short:'Bow shackle',family:'hardware',detail:'Rounded steel bow with separate red pin.'},
 {id:'rig-dee-shackle',name:'Dee shackle',short:'Dee shackle',family:'hardware',detail:'Compact straight-sided steel shackle and colored pin.'},
 {id:'rig-master-link',name:'Oval master link',short:'Master link',family:'hardware',detail:'Cast oval link with a solid rounded section.'},
 {id:'rig-fixed-double-coupler',name:'Fixed double scaffold coupler',short:'Fixed coupler',family:'hardware',detail:'Two hinged steel tube jaws at right angles.'},
 {id:'rig-swivel-coupler',name:'Swivel scaffold coupler',short:'Swivel coupler',family:'hardware',detail:'Two hinged curved jaws with a central swivel joint.'},
 {id:'rig-beam-clamp',name:'Adjustable beam clamp',short:'Beam clamp',family:'motor',detail:'Cast jaws, threaded spindle and hanging eye, game art only.'},
 {id:'rig-spare-chain-bag',name:'Spare chain motor bag',short:'Chain bag',family:'motor',detail:'Open fabric chain bag with reinforced straps and chain inside.'}
] as const;
export const LIFTING_CASES=[
 {id:'rig-sling-trunk',name:'Sling and safety bond trunk',short:'Sling trunk',family:'slings',color:'#3e567d',contents:[{componentId:'rig-round-sling',count:2},{componentId:'rig-webbing-sling',count:2},{componentId:'rig-steel-safety-bond',count:2},{componentId:'rig-chain-sling',count:1}]},
 {id:'rig-lifting-hardware-case',name:'Lifting hardware flightcase',short:'Lifting hardware',family:'hardware',color:'#584e68',contents:[{componentId:'rig-bow-shackle',count:4},{componentId:'rig-dee-shackle',count:4},{componentId:'rig-master-link',count:2},{componentId:'rig-fixed-double-coupler',count:2},{componentId:'rig-swivel-coupler',count:2}]},
 {id:'rig-motor-accessory-case',name:'Motor accessory flightcase',short:'Motor accessories',family:'motor',color:'#6e5639',contents:[{componentId:'rig-beam-clamp',count:2},{componentId:'rig-spare-chain-bag',count:2}]},
] as const;
export const LIFTING_ART_IDS=[...LIFTING_PARTS.map(p=>p.id),...LIFTING_CASES.flatMap(c=>[c.id,c.id+'-open'])];
export const liftingPart=(id:string)=>LIFTING_PARTS.find(p=>p.id===id);
export const liftingCase=(id:string)=>LIFTING_CASES.find(c=>id===c.id||id===c.id+'-open');
export const RIG_PREP_PLAN=LIFTING_CASES.flatMap(c=>c.contents.flatMap(p=>Array.from({length:p.count},()=>({id:p.componentId,family:c.family,task:'Find '+liftingPart(p.componentId)!.name,caseId:c.id}))));
export function liftingCaseDims(id:string){
 const c=liftingCase(id)!;
 return {w:c.family==='slings'?.78:c.family==='hardware'?.62:.53,d:c.family==='slings'?.49:.39,h:c.family==='motor'?.22:.13,cols:c.family==='hardware'?5:c.family==='slings'?3:2};
}
export function liftingCaseSlots(id:string){
 const c=liftingCase(id)!;const {w,d,h,cols}=liftingCaseDims(id);
 const defs=c.contents.flatMap(e=>Array.from({length:e.count},()=>e.componentId)),rows=Math.ceil(defs.length/cols),cw=(w-.048)/cols,cd=(d-.04)/rows;
 return defs.map((key,i)=>({key,x:-(w-.04)/2+(i%cols+.5)*(w-.04)/cols,z:-(d-.04)/2+(Math.floor(i/cols)+.5)*(d-.04)/rows,cw,cd,height:h-.065}));
}
export type LiftFamily=typeof LIFTING_CASES[number]['family'];
