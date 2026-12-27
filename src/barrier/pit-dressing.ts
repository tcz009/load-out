import * as T from 'three';
import {FESTIVAL_MODEL_URLS} from '../festival/festival-kit';
import {compactPlantProp,loadPlantArt} from '../plant/native-plant';
import {blueprintKitAsset} from '../truss/kit-bench';
import {FESTOON,PLACES,STAGE_KIT,TOWERS,TRUSS_Z} from './pit-dressing-solids';
const IDS=[...new Set([...PLACES.map(p=>p[0]),...STAGE_KIT.map(p=>p[0]),'festoon-weighted-base','festoon-pole-2p6','festoon-string-5m'])] as (keyof typeof FESTIVAL_MODEL_URLS)[];
export async function loadPitDressing(){
 const art=new Map(await Promise.all(IDS.map(async id=>[id as string,await loadPlantArt(FESTIVAL_MODEL_URLS[id])] as const))),[three,half]=await Promise.all(['box-3','box-0.5'].map(id=>loadPlantArt(blueprintKitAsset('models/'+id+'.glb')))),root=new T.Group();
 // Stand every model on the ground about its own centre.
 const put=(id:string,x:number,y:number,z:number,yaw=0,scale:readonly [number,number,number]=[1,1,1])=>{const g=art.get(id)!.clone(true),b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),o=new T.Group();g.position.set(-c.x,-b.min.y,-c.z);o.add(g);o.position.set(x,y,z);o.rotation.y=yaw;o.scale.set(...scale);root.add(o);};
 for(const [id,x,z,yaw] of PLACES)put(id,x,0,z,yaw);
 for(const [id,x,y,z,yaw,scale] of STAGE_KIT)put(id,x,y,z,yaw,scale);
 // Two box truss towers on their base plates carry the front truss.
 for(const x of TOWERS)for(const [box,y] of [[three,1.53],[half,3.3]] as const){const g=box.clone(true),o=new T.Group();o.add(g);o.rotation.z=Math.PI/2;o.position.set(x+.17,y,TRUSS_Z);root.add(o);}
 for(const [x,z] of FESTOON){put('festoon-weighted-base',x,0,z);put('festoon-pole-2p6',x,.2,z);}
 for(let i=0;i<FESTOON.length-1;i++)put('festoon-string-5m',FESTOON[i][0],2.2,(FESTOON[i][1]+FESTOON[i+1][1])/2,Math.PI/2);
 compactPlantProp(root,true);root.traverse(o=>{if(o instanceof T.Mesh)o.receiveShadow=o.castShadow=true;});return root;
}
