import * as THREE from 'three';
import {afterEach, expect, it, vi} from 'vitest';
import {SceneController} from '../src/render/scene-controller';
import {walkPath, type WalkEnd} from '../src/render/jim-walk';
import {LoadOutApp} from '../src/ui/app';
import {VEHICLES} from '../src/game/vehicles';

// Exercise the scene's own Send and reset with a controlled V3 readiness delay.
// The gait and skinned meshes themselves are exercised by jim-walk.test.ts.
function sceneFixture() {
  const root = new THREE.Group();
  const gaffer = {
    root, walking:false, canWalk:false, react(){}, stopSpeech(){}, update(){},
    standAt(x:number,y:number,z:number){ root.position.set(x,y,z);this.walking=false; },
    setFacing(yaw:number){ root.rotation.y=yaw; },
    walkTo:vi.fn((end:WalkEnd, _lift:number, path:ReturnType<typeof walkPath>)=>{
      const {x,z}=root.position;
      expect(path).toEqual(walkPath({x,z,yaw:root.rotation.y},end));
      gaffer.walking=true;
      return true;
    }),
  };
  const scene=Object.assign(Object.create(SceneController.prototype),{
    gaffer,gafferRoot:new THREE.Group(),camera:new THREE.PerspectiveCamera(33,1.5,.1,160),
    target:new THREE.Vector3(),piecesRoot:new THREE.Group(),gridRoot:new THREE.Group(),
    faceFill:new THREE.PointLight(),baseDistance:40,distanceScale:1,azimuth:.58,elevation:.52,
    baseAzimuth:.58,baseElevation:.52,snapAnimations:new Map(),confettiSpawned:false,spawnConfetti(){this.confettiSpawned=true;},updateConfetti(){},
  });
  function start(index:number) {
    scene.gafferRoot.visible=false;
    scene.resetCelebration();
    expect(scene.jimDispatch).toBe('idle');
    expect(scene.jimWalk).toBeNull();
    const [W,H,D]=VEHICLES[index].grid;
    const truck=new THREE.Group();
    const body=new THREE.Mesh(new THREE.BoxGeometry(W+1.4,H,D+1));
    body.position.set(W/2,H/2,D/2);truck.add(body);
    scene.vehicleRig={W,H,D,root:truck,setWheelSpin(){},setDoorOpenness(){},setTailLiftTarget(){},setCameraSide(){},update(){}};
    scene.target.set(W/2,H/2,D/2);
    scene.gafferRoot.visible=true;
    scene.positionGaffer();scene.updateCamera();
    scene.playSuccess([{}]);
  }
  const tick=(frames:number)=>{for(let i=0;i<frames;i++)scene.update(1/60,i/60);};
  return {scene,start,gaffer,tick};
}

it('plans after Home on each current rig and commits the exact safe path only once V3 is ready',()=>{
  const {scene,start,gaffer,tick}=sceneFixture();
  for(const index of [0,4,1,3,2]){
    gaffer.canWalk=false;start(index);tick(160);
    expect(scene.jimDispatch).toBe('pending');
    expect(scene.vehicleRig.root.position.z).toBeCloseTo(-1.4);
    gaffer.canWalk=true;tick(1);expect(scene.jimDispatch).toBe('walking');
    const [, ,path]=gaffer.walkTo.mock.calls.at(-1)!;
    expect(path[0].z).toBeCloseTo(gaffer.root.position.z);
    expect(Math.min(...path.map(q=>q.x))).toBeGreaterThan(scene.vehicleRig.W+.7+1.95*gaffer.root.scale.x);
    gaffer.walking=false;tick(1);expect(scene.jimDispatch).toBe('arrived');
  }
  expect(gaffer.walkTo).toHaveBeenCalledTimes(5);
});
it('waits until departure and cancels on skip, unavailable V3 or a motion preference change',()=>{
  const {scene,start,gaffer,tick}=sceneFixture();
  gaffer.canWalk=true;start(0);tick(140);expect(gaffer.walkTo).not.toHaveBeenCalled();
  scene.cancelJimWalk();tick(200);expect(scene.jimDispatch).toBe('cancelled');
  gaffer.canWalk=false;start(1);tick(340);expect(scene.jimDispatch).toBe('cancelled');
  gaffer.canWalk=true;start(0);tick(150);expect(gaffer.walking).toBe(true);
  scene.setReducedMotion(true);expect(gaffer.walking).toBe(false);
  start(1);tick(200);expect(scene.jimDispatch).toBe('reduced');
  expect(gaffer.walkTo).toHaveBeenCalledTimes(1);
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()});
function rewardFixture(){
  vi.useFakeTimers();
  vi.stubGlobal('window',Object.assign(new EventTarget(),{matchMedia:()=>({matches:false}),setTimeout,setInterval,clearInterval}));
  const scene={jimDispatch:'pending',cancelJimWalk:vi.fn()};
  const app=Object.assign(Object.create(LoadOutApp.prototype),{
    scene,play:{},save:{settings:{}},resultCueEvents:['reward.finish'],pendingCues:null,voiceDelivery:null,queueResultCues:vi.fn(),
  });
  return {app,scene,done:app.waitForResultLine(app.play)};
}
it('waits through pending and walking, then holds the result for the live reward only once',async()=>{
  const {app,scene,done}=rewardFixture();
  vi.advanceTimersByTime(2000);scene.jimDispatch='walking';vi.advanceTimersByTime(4000);
  expect(app.queueResultCues).not.toHaveBeenCalled();
  scene.jimDispatch='arrived';app.voiceDelivery={event:'reward.finish'};vi.advanceTimersByTime(500);
  expect(app.queueResultCues).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(1);
  app.voiceDelivery=null;vi.advanceTimersByTime(100);await done;expect(vi.getTimerCount()).toBe(0);
});
for(const reason of ['skip','stale','timeout'])it('never queues a late line on '+reason,async()=>{
  const {app,scene,done}=rewardFixture();
  if(reason==='skip')window.dispatchEvent(new Event('pointerdown'));
  if(reason==='stale'){app.play={};app.resultCueEvents=['next'];}
  vi.advanceTimersByTime(13000);await done;
  expect(app.queueResultCues).not.toHaveBeenCalled();
  if(reason==='stale'){expect(app.resultCueEvents).toEqual(['next']);expect(scene.cancelJimWalk).not.toHaveBeenCalled()}
  else expect(scene.cancelJimWalk).toHaveBeenCalledOnce();
});
