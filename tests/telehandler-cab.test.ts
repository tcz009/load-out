import {expect,test} from 'vitest';
import {Vector3} from 'three';
import {cabEye,createCab} from '../src/telehandler/cab';
test('driver eye and look rotate in machine space, independent of forks and yard camera',()=>{
 const a=cabEye(0,0,0),b=cabEye(Math.PI/2,0,0);
 expect(a.position.x).toBeCloseTo(.65);expect(a.position.y).toBeCloseTo(2.02);expect(b.position.z).toBeCloseTo(-.65);expect(b.target.x).toBeGreaterThan(b.position.x);
 expect(cabEye(0,0,0,.2).target.x).toBeGreaterThan(a.target.x);
 const cab=createCab();expect(cab.root.children.length).toBeGreaterThan(5);expect(cab.root.visible).toBe(false);
 const driverFacing=new Vector3(0,0,-1).applyQuaternion(cab.wheel.quaternion);
 expect(driverFacing.dot(a.position.clone().sub(cab.wheel.position).normalize())).toBeGreaterThan(.95);
 expect(cab.wheel.position.y).toBeLessThan(1.55); // lower than the forward sightline
});
