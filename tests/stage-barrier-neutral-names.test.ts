import {test,expect} from 'vitest';
import {LOGISTICS_JOBS,LOGISTICS_NAMES} from '../src/barrier/logistics-plan';
import {LOGISTICS_KIT} from '../src/barrier/logistics-kit';
import {MOJO_SPECIAL_KIT} from '../src/festival/mojo-special-kit';
import {ENTRANCE_KIT} from '../src/festival/entrance-kit';
import {TELE_CHALLENGES} from '../src/telehandler/job';
import {createKitCatalog} from '../src/showroom/kit-catalog';
test('barrier player-facing names are manufacturer-neutral while identifiers remain stable',()=>{const display=[...LOGISTICS_JOBS.map(j=>j.title),...Object.values(LOGISTICS_NAMES),...LOGISTICS_KIT.map(k=>k.name),...MOJO_SPECIAL_KIT.map(k=>k.name),...ENTRANCE_KIT.map(k=>k.name),...TELE_CHALLENGES.map(j=>j.title),...createKitCatalog().map(k=>k.name)];for(const name of display)expect(name).not.toMatch(/\bmojo\b/i);expect(LOGISTICS_JOBS.some(j=>j.id==='festival-drawing-pit')).toBe(true);expect(MOJO_SPECIAL_KIT.some(k=>k.id==='mojo-high-fence')).toBe(true);});
