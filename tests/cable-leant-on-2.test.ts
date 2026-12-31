import {it} from 'vitest';
import {leanOnMany} from './cable-measure';
it('leant on for seconds on end, the second person is never kept standing: seeds 251 to 500',()=>leanOnMany(1),600000);
