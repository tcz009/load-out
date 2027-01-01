import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {expect,it} from 'vitest';
import {jimV3WithoutPictures} from './jim-v3-fixture';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';
import {CREW_SKINS,CrewSkin,readCrewTemplate} from '../src/render/crew-skin';
/** A renderer puts its name down on every shape and picture it has drawn, and only takes it off when that is disposed of. The shapes
 * stay in memory for the next job, so a person who leaves without saying so kept the whole closed job's renderer alive behind them. */
it('a person who leaves lets go of every shape and picture, and the model is as good as new for the next job',async()=>{
 const model=readCrewTemplate(await new GLTFLoader().parseAsync(jimV3WithoutPictures(readFileSync('public/'+CREW_SKINS.terry)),'')),shared=new T.DataTexture(new Uint8Array(4),1,1);
 model.scene.traverse(o=>{if(o instanceof T.Mesh)for(const m of [o.material].flat())(m as T.MeshStandardMaterial).map??=shared;});
 const held=new Set<object>(),renderer=(o:T.EventDispatcher<{dispose:object}>)=>{const gone=()=>{o.removeEventListener('dispose',gone);held.delete(o);};if(!held.has(o)){held.add(o);o.addEventListener('dispose',gone);}};
 const draw=(s:CrewSkin)=>s.root.traverse(o=>{if(!(o instanceof T.Mesh))return;renderer(o.geometry);for(const m of [o.material].flat()){renderer(m);for(const v of Object.values(m))if(v instanceof T.Texture)renderer(v as never);}});
 const points=()=>{let n=0;model.scene.traverse(o=>{if(o instanceof T.Mesh)n+=o.geometry.attributes.position.count;});return n;},before=points();
 for(let job=0;job<2;job++){const crew=makeMojoCrew('crew',1),s=new CrewSkin(crew.actors[0],model);draw(s);expect(held.size).toBeGreaterThan(3);expect(held.has(shared)).toBe(true);s.dispose();crew.dispose();expect(held.size).toBe(0);}
 expect(points()).toBe(before);expect(shared.image.data).toHaveLength(4);
});
