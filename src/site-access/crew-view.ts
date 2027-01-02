import '../barrier/barrier-shift.css';
import {siteLit} from '../render/day-look/site-lit';
import * as T from 'three';
import './crew-view.css';

export type XYZ=[number,number,number];
export function cube(parent:T.Object3D,size:XYZ,pos:XYZ,color:T.ColorRepresentation,metal=0,roughness=.72){
 const mesh=new T.Mesh(new T.BoxGeometry(...size),new T.MeshStandardMaterial({color,metalness:metal,roughness}));
 mesh.position.set(...pos);parent.add(mesh);return mesh;
}
export function sign(parent:T.Object3D,text:string,background:string,color:string,width:number,height:number,pos:XYZ,floor=false){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d')!;
 ctx.fillStyle=background;ctx.fillRect(0,0,512,128);ctx.fillStyle=color;ctx.font='800 72px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,64,485);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 const mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,side:T.DoubleSide}));mesh.position.set(...pos);if(floor)mesh.rotation.x=-Math.PI/2;parent.add(mesh);return mesh;
}
export class CrewView{
 readonly root:HTMLElement;readonly scene=new T.Scene();readonly camera=new T.OrthographicCamera(-1,1,1,-1,.1,120);
 readonly renderer:T.WebGLRenderer;readonly view:HTMLElement;readonly actions:HTMLElement;
 private observer:ResizeObserver;private sceneWidth:number;private sceneHeight:number;private turn=false;private mapView:boolean;
 readonly abort=new AbortController();
 constructor(host:HTMLElement,opts:{title:string;department:string;exit:()=>void;back:()=>void;width:number;height:number;className:string;mapView?:boolean}){
  this.sceneWidth=opts.width;this.sceneHeight=opts.height;this.mapView=!!opts.mapView;this.root=document.createElement('section');this.root.className='bc-shift rp-shift sc-shift '+opts.className;
  this.root.innerHTML='<header class="bc-head sc-head"><div><small>LOAD OUT / '+opts.department+'</small><h2>'+opts.title+'</h2></div><div class="sc-head-actions"><button type="button" data-sc="camera" aria-label="Change camera">View</button><button type="button" data-sc="shifts">Shifts</button><button type="button" data-sc="exit" aria-label="Back to Home">Back</button></div></header><div class="bc-view rp-view sc-view"><div class="rp-plan"><small data-sc-rank></small><strong data-sc-plan></strong></div></div><footer class="bc-footer sc-footer"><div class="bc-brief"><small data-sc-count></small><p data-sc-message aria-live="polite"></p></div><div class="sc-actions"></div></footer>';
  host.append(this.root);this.view=this.root.querySelector('.sc-view')!;this.actions=this.root.querySelector('.sc-actions')!;
  this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});siteLit(this.renderer,'outdoors',{throws:true});this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.domElement.setAttribute('aria-label',opts.title+' 3D gameplay');this.view.prepend(this.renderer.domElement);
  this.scene.add(new T.HemisphereLight(0xf0f5ff,0x8c8f81,2.6));const sun=new T.DirectionalLight(0xffebd7,2.6);sun.position.set(4,15,6);this.scene.add(sun);const rim=new T.DirectionalLight(0xcadfff,1.8);rim.position.set(-4,8,-6);this.scene.add(rim);
  this.root.addEventListener('click',e=>{const action=(e.target as HTMLElement).closest<HTMLButtonElement>('[data-sc]')?.dataset.sc;if(action==='exit')opts.exit();if(action==='shifts')opts.back();if(action==='camera'){this.turn=!this.turn;this.resize();}},{signal:this.abort.signal});
  this.root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();opts.exit();}},{signal:this.abort.signal});
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(this.view);this.resize();
 }
 resize(){
  const w=this.view.clientWidth,h=this.view.clientHeight;if(!w||!h)return;
  const a=w/h,hh=Math.max(this.sceneHeight/2,this.sceneWidth/2/a);
  if(this.mapView)this.camera.position.set(this.turn?-5:0,18,this.turn?10:8);else this.camera.position.set(this.turn?-10:8,15,this.turn?13:16);this.camera.lookAt(0,.2,0);Object.assign(this.camera,{left:-hh*a,right:hh*a,top:hh,bottom:-hh});this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));this.renderer.setSize(w,h,false);this.render();
 }
 label(key:'rank'|'plan'|'count'|'message',text:string){this.root.querySelector('[data-sc-'+key+']')!.textContent=text;}
 button(action:string,label:string,id?:string,selected=false){
  const button=document.createElement('button');button.type='button';button.dataset.actionCrew=action;if(id)button.dataset.id=id;button.textContent=label;if(selected)button.classList.add('selected');this.actions.append(button);return button;
 }
 render(){this.renderer.render(this.scene,this.camera);}
 destroy(){this.abort.abort();this.observer.disconnect();const geos=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>();this.scene.traverse(o=>{if(o instanceof T.Mesh){geos.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);}}});for(const t of textures)t.dispose();for(const m of materials)m.dispose();for(const g of geos)g.dispose();this.renderer.dispose();this.renderer.forceContextLoss();this.root.remove();}
}
