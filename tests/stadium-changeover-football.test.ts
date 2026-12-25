import {describe} from 'vitest';
import {playOrders} from './fixtures/changeover-play';
/** Every tick of each order: no jumps, no solids crossed, every piece handled, and
 * the finished floor equal to the saved one. */
describe('stadium changeover: football restored and uncovered',()=>{playOrders(4,6,99);});
