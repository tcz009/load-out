import {describe} from 'vitest';
import {playOrders} from './fixtures/changeover-play';
/** Every tick of each order: no jumps, no solids crossed, every piece handled, and
 * the finished floor equal to the saved one. */
describe('stadium changeover: stands out and concert in',()=>{playOrders(0,8,99);});
