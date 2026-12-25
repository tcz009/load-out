import {describe,expect,it} from 'vitest';
import {ROADMAP_INDEX} from '../src/ops-index/roadmap-index';
describe('conversation audit roadmap',()=>{it('records unique pending ideas without presenting them as new jobs',()=>{expect(new Set(ROADMAP_INDEX.map(r=>r.id)).size).toBe(ROADMAP_INDEX.length);expect(ROADMAP_INDEX.length).toBe(15);expect(ROADMAP_INDEX.every(r=>r.status.startsWith('Partial')||r.status.startsWith('Planned'))).toBe(true);expect(ROADMAP_INDEX.every(r=>!r.action&&r.related?.length)).toBe(true);});});
