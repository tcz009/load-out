import type {CaseKind} from '../../src/empties/empties-state';
type Move=readonly [CaseKind,number,number,0|1];
export const EMPTIES_SOLUTIONS:Record<string,readonly Move[]>={
 backroom:[
  ['lighting',0,0,0],['lighting',0,0,0],['medium',3,0,0],['medium',3,0,0],['medium',3,1,0],['medium',3,1,0],['small',0,2,0],['small',0,2,0],['small',1,2,0],['small',1,2,0],
 ],
 wings:[
  ['screen',3,0,1],['large',4,0,1],['large',0,1,0],['lighting',4,2,0],['lighting',4,2,0],['lighting',4,2,0],['medium',0,0,0],['medium',1,2,1],['medium',1,2,1],['medium',1,2,1],['small',4,0,0],['small',0,1,0],['small',1,1,0],
 ],
 arena:[
  ['screen',1,1,1],['trunk',0,0,0],['trunk',3,0,0],['large',0,1,1],['large',3,1,0],['lighting',3,3,0],['lighting',3,3,0],['lighting',3,3,0],['lighting',0,4,0],['medium',5,3,1],['medium',5,3,1],['medium',5,3,1],['medium',3,5,0],['small',0,1,0],['small',3,1,0],['small',4,1,0],['small',0,2,0],['small',3,5,0],
 ],
};
