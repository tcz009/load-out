import {it} from 'vitest';
import {leanOnMany} from './cable-measure';
it('leant on for seconds on end, the second person is never kept standing: seeds 1 to 250',()=>leanOnMany(0),600000);
