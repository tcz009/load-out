import * as T from 'three';
/** Everybody's face was approved in one light, so everybody keeps that light, whatever is done to the place they stand in.
 *
 * The picture is drawn in up to three goes on the same canvas: the place, then the people in their own light, then whatever can be seen through.
 * Nobody's skin, clothes or pictures are altered. People still throw shadows on the ground and stand in the shade of things, because all goes share the one shadow. */
export type PeopleLight={sun:{color:number;power:number};fill:{sky:number;ground:number;power:number};tone:T.ToneMapping;exposure:number};
/** Set once, from the light the faces were passed in. Change it and every face in the game changes. */
export const PEOPLE_LIGHT:PeopleLight={sun:{color:0xfff1d8,power:2.5},fill:{sky:0xe8f1ff,ground:0x6b6258,power:2.1},tone:T.ACESFilmicToneMapping,exposure:1.25};
/** Everybody goes by one of these names: the finished 3D people, Jim, the plain figures, the seated operator and the crowd. */
const NAMES=/^(crew-skin|crew-figure|jim-v3-rig|jim_v3|crowd|seated-driver-.*|F25_seated_game_operator)$/;
const PEOPLE=1<<29,CLEAR=1<<30,ALL=1|PEOPLE|CLEAR;
/** What it draws with. */
export type Pen=Pick<T.WebGLRenderer,'render'|'autoClear'|'toneMapping'|'toneMappingExposure'>&{shadowMap:{autoUpdate:boolean};info:{autoReset:boolean;reset():void}};
const seen=(o:T.Object3D)=>{const m=(o as T.Mesh).material;return !!m&&(Array.isArray(m)?m.some(x=>x.transparent):m.transparent);};
export function drawPeopleApart(r:Pen,scene:T.Scene,camera:T.Camera,sun:T.DirectionalLight,fill:T.HemisphereLight,people:Iterable<T.Object3D>=[],p:PeopleLight=PEOPLE_LIGHT,/** the lamps turned down: how much of the sun and of the fill is left, and a colour the fill has taken on */house?:{sun:number;fill:number;tint:number|null}):void{
 const back:[T.Object3D,number][]=[],mine=camera.layers.mask,to=(o:T.Object3D,mask:number)=>{back.push([o,o.layers.mask]);o.layers.mask=mask;},shows=(o:T.Object3D)=>(o.layers.mask&mine)!==0;let clear=0,some=false;
 const take=(root:T.Object3D)=>root.traverseVisible(o=>{if(shows(o)&&!(o as T.Light).isLight&&o.layers.mask!==PEOPLE){to(o,PEOPLE);some=true;}}),find=(o:T.Object3D)=>{if(!o.visible)return;if(NAMES.test(o.name))take(o);else for(const c of o.children)find(c);};find(scene);for(const root of people)take(root);
 if(!some){r.render(scene,camera);return;}
 // Marks and shade drawn flat on the ground go under people's feet, so they stay with the place; they are the ones drawn early.
 scene.traverseVisible(o=>{if((o as T.Light).isLight){if(shows(o))to(o,o.layers.mask|ALL);}else if(o.renderOrder>=0&&shows(o)&&seen(o)){to(o,CLEAR);clear++;}});
 const cam=sun.shadow.camera.layers,was={cam:cam.mask,clear:r.autoClear,auto:r.shadowMap.autoUpdate,reset:r.info.autoReset,world:scene.matrixWorldAutoUpdate,back:scene.background,env:scene.environment,tone:r.toneMapping,exposure:r.toneMappingExposure,power:sun.intensity},colour=sun.color.clone(),sky=fill.color.clone(),ground=fill.groundColor.clone(),strength=fill.intensity;
 const place=()=>{scene.environment=was.env;sun.color.copy(colour);sun.intensity=was.power;fill.color.copy(sky);fill.groundColor.copy(ground);fill.intensity=strength;r.toneMapping=was.tone;r.toneMappingExposure=was.exposure;};
 try{
  r.info.reset();r.info.autoReset=false;cam.mask=ALL;r.render(scene,camera);
  r.autoClear=false;r.shadowMap.autoUpdate=false;scene.matrixWorldAutoUpdate=false;scene.background=null;scene.environment=null;sun.color.set(p.sun.color);sun.intensity=p.sun.power*(house?.sun??1);fill.color.set(house?.tint??p.fill.sky);fill.groundColor.set(p.fill.ground);fill.intensity=p.fill.power*(house?.fill??1);r.toneMapping=p.tone;r.toneMappingExposure=p.exposure;
  camera.layers.mask=PEOPLE;r.render(scene,camera);place();
  if(clear){camera.layers.mask=CLEAR;r.render(scene,camera);}
 }finally{
  place();camera.layers.mask=mine;cam.mask=was.cam;r.autoClear=was.clear;r.shadowMap.autoUpdate=was.auto;r.info.autoReset=was.reset;scene.matrixWorldAutoUpdate=was.world;scene.background=was.back;for(let i=back.length;i--;)back[i][0].layers.mask=back[i][1];
 }
}
