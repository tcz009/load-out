import {it,expect} from 'vitest';
import * as T from 'three';
import {fairgroundMotion} from '../src/festival/fairground-motion';
it('animates only named decorative model nodes, counter-rotates gondolas and restores base poses',()=>{
 const root=new T.Group(),rotor=new T.Group(),gondola=new T.Group(),car=new T.Group(),stationary=new T.Group();
 rotor.name='FerrisRotor';gondola.name='FerrisGondola_01';car.name='DodgemCar_01';rotor.add(gondola);root.add(rotor,car,stationary);car.position.set(1,0,2);
 const motion=fairgroundMotion(root);expect(motion.active).toBe(true);motion.update(5);expect(rotor.rotation.z).not.toBe(0);expect(rotor.rotation.z+gondola.rotation.z).toBeCloseTo(0);expect(car.position.x).not.toBe(1);expect(stationary.position.length()).toBe(0);
 motion.update(0);expect(rotor.rotation.z).toBe(0);expect(gondola.rotation.z).toBe(0);expect(car.position.toArray()).toEqual([1,0,2]);
 expect(fairgroundMotion(new T.Group()).active).toBe(false);
});
