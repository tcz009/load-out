import {expect,test} from 'vitest';
import {fieldDeliveryBehind,fieldDeliveryDrive,fieldDeliveryDistance,FIELD_DELIVERY_START,FIELD_DELIVERY_TARGET,FIELD_DELIVERY_RADIUS,type FieldDeliveryPose} from '../src/festival/field-delivery';
const start:FieldDeliveryPose={x:FIELD_DELIVERY_START[0],z:FIELD_DELIVERY_START[2],heading:Math.PI};
test('delivery is a real service-lane journey, not a tiny scripted hop',()=>{
  expect(fieldDeliveryDistance(start.x,start.z)).toBeGreaterThan(25);let p=start;
  for(let i=0;i<100;i++)p=fieldDeliveryDrive(p,{throttle:1,steer:0},.1);
  expect(Math.abs(p.x-FIELD_DELIVERY_TARGET[0])).toBeLessThan(.01);expect(p.z).toBeLessThan(FIELD_DELIVERY_TARGET[2]);
});
test('steer and proportional forward/reverse are simultaneous, precision slows, release stops',()=>{
  const full=fieldDeliveryDrive(start,{throttle:1,steer:0},.1),half=fieldDeliveryDrive(start,{throttle:.5,steer:0},.1),slow=fieldDeliveryDrive(start,{throttle:1,steer:0},.1,true);
  expect(start.z-full.z).toBeGreaterThan(start.z-half.z);expect(start.z-half.z).toBeGreaterThan(start.z-slow.z);
  expect(fieldDeliveryDrive(start,{throttle:-1,steer:0},.1).z).toBeGreaterThan(start.z);
  expect(fieldDeliveryDrive(start,{throttle:1,steer:.6},.1).heading).toBeGreaterThan(start.heading);
  expect(fieldDeliveryDrive(start,{throttle:0,steer:0},.1)).toBe(start);expect(FIELD_DELIVERY_RADIUS).toBeLessThan(2);
});
test('a player who drives past the landing is told it is behind them',()=>{
  let p=start;expect(fieldDeliveryBehind(p.x,p.z,p.heading)).toBe(false);
  while(p.z>FIELD_DELIVERY_TARGET[2]-3)p=fieldDeliveryDrive(p,{throttle:1,steer:0},.1);
  expect(fieldDeliveryBehind(p.x,p.z,p.heading)).toBe(true);expect(fieldDeliveryBehind(p.x,p.z,p.heading+Math.PI)).toBe(false);
});
