import {expect,test} from 'vitest';
import {neutralDrive,stickAxes,smoothDrive,PRECISION_FACTORS} from '../src/telehandler/drive-input';
test('analogue radial deadzone, signed axes and bounded diagonal response',()=>{
 expect(stickAxes(3,-3,40)).toEqual(neutralDrive);
 expect(stickAxes(0,-40,40)).toEqual({throttle:1,steer:0});
 expect(stickAxes(0,40,40)).toEqual({throttle:-1,steer:0});
 expect(stickAxes(-40,0,40)).toEqual({throttle:0,steer:-1});
 const d=stickAxes(100,-100,40);expect(d.throttle).toBeGreaterThan(.6);expect(d.steer).toBeGreaterThan(.6);expect(Math.hypot(d.throttle,d.steer)).toBeCloseTo(1);
});
test('soft response when held, immediate release; precision is slower',()=>{
 const gradual=smoothDrive(neutralDrive,{throttle:1,steer:.5},.025);
 expect(gradual).toEqual({throttle:.25,steer:.125});expect(smoothDrive(gradual,neutralDrive,.01)).toEqual(neutralDrive);
 expect(PRECISION_FACTORS.precision).toBeLessThan(PRECISION_FACTORS.normal);
});
