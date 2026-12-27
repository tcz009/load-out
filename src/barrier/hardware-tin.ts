import * as T from 'three';
/** The tin's model has three loose bolts in front of it, heads apart from their
 * shanks, that would hang in the air as soon as it is picked up. Here it is just the tin. */
export const tidyTin=(tin:T.Object3D)=>{const own:T.BufferGeometry[]=[];tin.traverse(o=>{if(!(o instanceof T.Mesh))return;const g=o.geometry as T.BufferGeometry,p=g.getAttribute('position'),n=g.index?.count??p.count,v=(i:number)=>g.index?g.index.getX(i):i,keep:number[]=[];
 for(let i=0;i<n;i+=3){const t=[v(i),v(i+1),v(i+2)];if(Math.min(...t.map(k=>p.getZ(k)))<.169)keep.push(...t);}
 if(keep.length===n)return;if(!keep.length){o.visible=false;return;}const c=g.clone();c.setIndex(keep);o.geometry=c;own.push(c);});return own;};
