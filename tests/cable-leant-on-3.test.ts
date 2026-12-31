import {it} from 'vitest';
import {leanOnMany} from './cable-measure';
it('leant on for seconds on end, the second person is never kept standing: seeds 501 to 750',()=>leanOnMany(2),600000);
