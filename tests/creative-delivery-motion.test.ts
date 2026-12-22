import {expect,test} from 'vitest';
import * as T from 'three';
import {createDeliveryMotion,crewWorkingPoint,transportCameraOffset} from '../src/venues/creative-delivery-motion';
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
test('forklift moves continuously while reversing and turning, not sliding sideways',()=>{
 for(const side of [v(1,0,0),v(-1,0,0),v(0,0,1),v(0,0,-1)]){
  const forward=v(-side.z,0,side.x),cargoStart=v(0,1.25,0),stock=side.clone().multiplyScalar(2.3).addScaledVector(forward,3.5);
  const sample=createDeliveryMotion(cargoStart,stock,side,2.35,.3175,2.65);
  for(const b of [.17,.27,.42,.68,.79,.89]){
   const a=sample(b-.000001),c=sample(b+.000001);
   expect(a.position.distanceTo(c.position)).toBeLessThan(.01);
   expect(Math.cos(a.heading-c.heading)).toBeGreaterThan(.99);
   expect(Math.abs(a.height-c.height)).toBeLessThan(.01);
  }
  expect(sample(.1).carrying).toBe(false);
  expect(sample(.2).carrying).toBe(true);
  expect(sample(.5).carrying).toBe(true);
  expect(sample(.95).carrying).toBe(false);
  for(let p=.29;p<.66;p+=.015){const pose=sample(p),velocity=sample(p+.0001).position.sub(sample(p-.0001).position).normalize(),heading=v(Math.sin(pose.heading),0,Math.cos(pose.heading));expect(heading.dot(velocity)).toBeLessThan(-.99);}
  const atPick=sample(.17),atDrop=sample(.89);
  expect(atPick.position.clone().addScaledVector(side,-2.35).distanceTo(cargoStart.clone().setY(0))).toBeLessThan(.001);
  expect(atDrop.position.clone().addScaledVector(side,-2.35).distanceTo(stock)).toBeLessThan(.001);
  expect(sample(1).release?.distanceTo(stock)).toBeLessThan(.001);
  expect(sample(.48).roll).toBeLessThan(sample(.27).roll);
 }
});
test('ground crew stop outside large stage and exhibit footprints for every rotation',()=>{
 for(const angle of [0,90,180,270])for(const assetId of ['set-lounge','set-headline','set-expo']){
  const item={assetId,key:1,x:0,z:0,height:0,angle};const [hx,hz]=assetId==='set-lounge'?[6,5]:assetId==='set-headline'?[11.5,7]:[2.2,2.2];
  for(let i=0;i<8;i++){const p=crewWorkingPoint(item,v(30,0,20),i).applyAxisAngle(v(0,1,0),-angle*Math.PI/180);expect(Math.abs(p.x)>hx||Math.abs(p.z)>hz).toBe(true);}
 }
});
test('automatic camera faces inward and keeps above foliage or internal partitions',()=>{
 for(const target of [v(20,1,-25),v(-20,1,25),v(0,1,22)]){const outdoor=transportCameraOffset(target,false,false);expect(outdoor.y).toBeGreaterThan(9);expect(outdoor.x*target.x+outdoor.z*target.z).toBeLessThan(0);expect(transportCameraOffset(target,true,false).y).toBeGreaterThan(8);}
});

