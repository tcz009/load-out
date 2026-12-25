import {describe} from 'vitest';
import {playOrders} from './fixtures/changeover-play';
/** Every tick of each order: no jumps, no solids crossed, every piece handled, and
 * the finished floor equal to the saved one. */
describe('stadium changeover: athletics uncover and football cover',()=>{playOrders(3,0,99);playOrders(4,0,6);});
