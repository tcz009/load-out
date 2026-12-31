import {it} from 'vitest';
import {leanOnMany} from './cable-measure';
it('leant on for seconds on end, the second person is never kept standing: seeds 751 to 1000',()=>leanOnMany(3),600000);
