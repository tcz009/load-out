import * as T from 'three';
/** The machine's own lamps, for work in the dark: two work lamps under the front of the roof, on the forks and what is in front of them, and a small one
 * in the cab over the wheel and levers. They belong to the machine; the light of the place itself is not touched here. Metres, off the heavy machine. */
export class MachineLamps{
 readonly root=new T.Group();readonly work=new T.SpotLight(0xfff1d6,34,13,.82,.7,1.7);readonly cab=new T.PointLight(0xffe2bd,2.1,3.4,1.5);
 constructor(up:number){
  this.root.name='machine-lamps';
  const glass=new T.MeshStandardMaterial({color:0xfff6e0,emissive:0xfff0d0,emissiveIntensity:1.6}),shell=new T.MeshStandardMaterial({color:0x20242c,roughness:.6}),lens=new T.CylinderGeometry(.062,.062,.02,14),pot=new T.CylinderGeometry(.075,.055,.08,14);
  for(const s of [-1,1]){const lamp=new T.Group(),a=new T.Mesh(pot,shell),b=new T.Mesh(lens,glass);b.position.y=.045;lamp.add(a,b);lamp.position.set(s*.5,2.17+up,.86);/* forward, and down at the forks */lamp.rotation.x=Math.PI/2+.62;this.root.add(lamp);}
  // The light starts just in front of the mast: from behind it the slide rails, a hand away, would be white.
  this.work.position.set(0,2.17+up,1.62);this.work.target.position.set(0,.1,3.2);this.cab.position.set(0,2.1+up,.12);this.root.add(this.work,this.work.target,this.cab);
 }
}
