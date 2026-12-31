import {readFileSync,readdirSync} from 'node:fs';
import {describe,expect,it} from 'vitest';

/** Every file that makes its own 3D picture. A new job uses `JobQuality` (or `keepPicture` alone), or this fails.
 *
 * WAITING is a list of work to do, not of exceptions: each still shows one empty frame when the phone is turned, or
 * has its own way round it that is not proved. Once the open branches are joined: one commit, one line in each,
 * `keepPicture(this.renderer);` under the renderer, and the file comes off this list. For Riverside prove as well
 * that its picture is unchanged. */
const WAITING=`barrier/artic-unload-shift barrier/logistics-shift cable/cable-crew dispatch/receiving flooring/flooring-crew flooring/flooring-route followspot/followspot-stage
 forklift/forklift-frenzy led/led-technician nye/riverside-scene nye/stadium-pyro-scene patch-crew/patch-crew power/power-crew rig-prep/rig-prep seating/seating-crew show-control/show-control
 showroom/kit-showroom showroom/vehicle-showroom site-access/site-access site-service/water-round-shift soundcheck/soundcheck stadium/stadium-changeover-scene telehandler/side-job truss/scene`.split(/\s+/);
/** By reading, these draw again in their own resize. They are safe to move across in the same commit. */
const REDRAW_THEMSELVES=`barrier/ped-entry-shift barrier/working-site-shift drone/drone-scene empties/empties-scene festival/field-to-festival nye/nye-scene plant/yard-scene pontoon/pontoon-scene
 site-access/crew-view stadium-exterior/exterior-scene touring/tour-day-job venues/venue-job`.split(/\s+/);
/** The lorry game has the same rule in its own fitCanvas, with its own test. The other two make still pictures only. */
const OTHER=['led/led-rigging-art','render/scene-controller','showroom/kit-thumbnail-render'];

const src=new URL('../src/',import.meta.url),files=(readdirSync(src,{recursive:true}) as string[]).filter(f=>f.endsWith('.ts')).map(f=>({name:f.replaceAll('\\','/').slice(0,-3),text:readFileSync(new URL(f,src),'utf8')})).filter(f=>/new\s+(\w+\.)?WebGLRenderer\s*\(/.test(f.text));
const shared=files.filter(f=>/new JobQuality\(|\bkeepPicture\(/.test(f.text)).map(f=>f.name);
describe('every 3D picture is sized by the shared code',()=>{
 it('or is written down here as still to do',()=>{expect(files.map(f=>f.name).filter(f=>!shared.includes(f)).sort()).toEqual([...WAITING,...REDRAW_THEMSELVES,...OTHER].sort());});
 it('and Pit Barriers, Fizzy Pop, My First Rig and the Toilets already are',()=>{expect(shared).toEqual(expect.arrayContaining(['barrier/pit-team-shift','site-service/restock-shift','hoists/truss-shift','toilets/toilet-scene']));});
});
