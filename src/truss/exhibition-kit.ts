/** Individual stylised exhibition equipment, not real stand-construction instructions. */
export const EXPO_PARTS=[
 {id:'expo-shell-post',name:'Shell scheme slotted upright',short:'Shell upright',detail:'Aluminium multi-slot upright with dark vertical grooves and end cap.'},
 {id:'expo-shell-panel',name:'Shell scheme white infill panel',short:'White wall panel',detail:'Separate white infill panel with narrow edge trims.'},
 {id:'expo-shell-beam',name:'Shell scheme fascia / cross rail',short:'Cross rail',detail:'Modular slotted aluminium connecting rail.'},
 {id:'expo-fascia',name:'Exhibitor fascia sign',short:'Fascia sign',detail:'Clip-in rectangular white fascia with generic exhibitor branding.'},
 {id:'expo-carpet-tile',name:'Exhibition carpet tile',short:'Carpet tile',detail:'Flat dark blue carpet tile with fine textile texture.'},
 {id:'expo-counter',name:'Exhibition reception counter',short:'Reception counter',detail:'White modular counter with dark top and recessed aluminium kickplate.'},
 {id:'expo-brochure-rack',name:'Exhibition brochure rack',short:'Brochure rack',detail:'Folding silver literature rack with angled acrylic pockets.'},
 {id:'expo-rail-spot',name:'Clip-on exhibition rail spot',short:'Rail spotlight',detail:'Compact black spotlight and rail clip for the display bay.'}
] as const;
export const EXPO_ART_IDS=EXPO_PARTS.map(p=>p.id);
