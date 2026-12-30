import type * as T from 'three';
import {Vector3} from 'three';
import {LIFE} from '../render/person-size';
import type {makeMojoCrew} from './mojo-crew-actor';
type Actor=ReturnType<typeof makeMojoCrew>['actors'][number];
/** The site buggy, measured off its model: top of the bench, top of the floor, underside of the roof and the steering wheel. */
export const BUGGY={bench:.85,floor:.63,roof:1.92,wheel:{x:-.32,y:1.25,z:.38,r:.15}} as const;
/** Hip joint of the shared person above their own feet, and above what they sit on. */
const HIP=.845,SAT=.07,BACK=.02;
const hands=[-1,1].map(side=>new Vector3(side*BUGGY.wheel.r,BUGGY.wheel.y-(BUGGY.bench+SAT-HIP),BUGGY.wheel.z-BACK));
/** Sits a person of true size on the bench: hat under the roof, hands on the wheel, boots on the floor. Safe to call every frame. */
export function driveBuggy(driver:Actor,cart?:T.Object3D){
 driver.root.scale.setScalar(LIFE);driver.root.position.set(BUGGY.wheel.x,BUGGY.bench+SAT-HIP,BACK);
 driver.pose(0,false,0,1,0,{hands,seat:{floor:BUGGY.floor-driver.root.position.y,out:.43}});cart?.add(driver.root);
}
