import {expect,it} from 'vitest';
import {PLAYERS} from '../src/soundcheck/soundcheck-stage';
/** Rule 79: the band play their own instruments, never the site crew. This one is MEANT to fail until the band are finished
 * in 3D and stand in PLAYERS themselves, so Soundcheck cannot join the main build with anybody holding their place.
 * Only GitHub runs started by hand on this job's own branch let it by, or nobody could look at a picture before then. */
const onlyLooking=process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.GITHUB_REF_NAME==='feature/crew-3d-sound';
it.skipIf(onlyLooking)('has the band at their own instruments, and nobody standing in for them',()=>{expect(PLAYERS.filter(p=>p.standIn).map(p=>p.plays.join('+')+': '+p.who),'NOT READY TO JOIN: still held by a stand-in').toEqual([]);});
