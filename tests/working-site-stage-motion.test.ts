import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createWorkingSiteStageMotion,djMotion,DJ_DECK_APART,DJ_SPOT,stageActorMotion} from '../src/barrier/working-site-stage-motion';
import {makeMojoCrew} from '../src/barrier/mojo-crew-actor';

describe('working site decorative stage movement',()=>{
  it('keeps native techs and performers on opposite clear areas of the authored deck',()=>{
    for(const role of ['technician','performer'] as const)for(const side of [-1,1] as const){
      const samples = Array.from({length:500},(_,i)=>stageActorMotion(role,side,i*.079));
      for(const p of samples){
        expect(p.x*side).toBeGreaterThan(3.9);
        expect(p.x*side).toBeLessThan(9);
        expect(Math.abs(p.z)).toBeLessThan(2.5);
        expect(p.y).toBeGreaterThanOrEqual(1);
      }
      expect(new Set(samples.map(p=>p.x.toFixed(2))).size).toBeGreaterThan(10);
      const before=stageActorMotion(role,side,1,true), after=stageActorMotion(role,side,140,true);
      expect(before).toEqual(after);
      expect(before.walking).toBe(false);
    }
  });
  it('gates artists on real handover, shows moving crew in load-in/strike and cleans owned actors only',()=>{
    const stage=new T.Group(), borrowed=makeMojoCrew('performer');
    stage.add(borrowed.actors[0].root);
    const motion=createWorkingSiteStageMotion(stage,borrowed.actors[0]);
    motion.update('load-in',3,false);
    expect(motion.visibleTechnicians).toBe(2);
    expect(motion.visiblePerformers).toBe(0);
    expect(borrowed.actors[0].root.visible).toBe(false);
    const first=motion.group.children[0].position.clone();
    motion.update('load-in',9,false);
    expect(motion.group.children[0].position.distanceTo(first)).toBeGreaterThan(.5);
    motion.update('show',10,false);
    expect(motion.visiblePerformers).toBe(0);
    motion.update('show',12,true);
    expect(motion.visibleTechnicians).toBe(0);
    expect(motion.visiblePerformers).toBe(2);
    expect(borrowed.actors[0].root.visible).toBe(true);
    // The DJ keeps both boots on the step and takes the beat in the body and hands.
    const dj=borrowed.actors[0],at=dj.root.position.clone(),hand=dj.hands[0].position.clone();
    let moved=0,low=[9,-9];
    for(let t=12;t<26;t+=.1){motion.update('show',t,true);expect(dj.root.position.distanceTo(at)).toBe(0);moved=Math.max(moved,dj.hands[0].position.distanceTo(hand));low=[Math.min(low[0],dj.posture.low),Math.max(low[1],dj.posture.low)];}
    expect(moved).toBeGreaterThan(.4);expect(low[1]-low[0]).toBeGreaterThan(.02);
    // Still there to say goodnight once the gates are open for the way out.
    motion.update('show',27,false,false,true);expect(dj.root.visible).toBe(true);expect(motion.visiblePerformers).toBe(0);
    motion.update('show',28,false);expect(dj.root.visible).toBe(false);
    motion.update('strike',16,false);
    expect(motion.visibleTechnicians).toBe(2);
    expect(motion.visiblePerformers).toBe(0);
    motion.update('complete',20,false);
    expect(motion.visibleTechnicians).toBe(0);
    expect(motion.visiblePerformers).toBe(0);
    motion.dispose();motion.dispose();
    expect(motion.group.parent).toBeNull();
    expect(borrowed.actors[0].root.parent).toBe(stage);
    borrowed.dispose();
  });
  it('keeps the DJ on their own step, hands at the decks, and still when motion is reduced',()=>{
    expect(DJ_SPOT.z).toBeLessThan(.55-.2); // the front of the decks' table is at .55
    let up=0;
    for(let t=0;t<60;t+=.05){const m=djMotion(t);expect(Math.abs(m.roll)).toBeLessThan(.05);expect(m.hands[1].y).toBeCloseTo(1.01);if(m.hands[0].y>1.4)up++;const n=djMotion(t+.05);expect(n.hands[0].distanceTo(m.hands[0])).toBeLessThan(.12);}
    expect(up).toBeGreaterThan(200);expect(up).toBeLessThan(600);
    expect(djMotion(3,true)).toEqual(djMotion(90,true));
  });
  it('sets the decks side by side with the mixer, not touching, with a hand on each',()=>{
    // Half the width of the real models, from the corners of their own meshes.
    const half=(id:string)=>{const b=readFileSync(`public/assets/blueprint-kit/models/${id}.glb`),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());let most=0;
      const box=(n:number,m:T.Matrix4)=>{const o=g.nodes[n],own=o.matrix?new T.Matrix4().fromArray(o.matrix):new T.Matrix4().compose(new T.Vector3(...(o.translation??[0,0,0])),new T.Quaternion(...(o.rotation??[0,0,0,1])),new T.Vector3(...(o.scale??[1,1,1]))),at=m.clone().multiply(own);
        for(const p of o.mesh===undefined?[]:g.meshes[o.mesh].primitives){const a=g.accessors[p.attributes.POSITION],b3=new T.Box3(new T.Vector3(...a.min),new T.Vector3(...a.max)).applyMatrix4(at);most=Math.max(most,b3.max.x,-b3.min.x);}for(const c of o.children??[])box(c,at);};
      for(const n of g.scenes[g.scene??0].nodes)box(n,new T.Matrix4());return most;};
    const deck=half('dj-cdj-player'),mixer=half('dj-mixer'),gap=DJ_DECK_APART-deck-mixer;
    expect(deck).toBeGreaterThan(.1);expect(gap).toBeGreaterThan(.005);expect(gap).toBeLessThan(.03);
    for(let t=0;t<30;t+=.1){const m=djMotion(t);expect(Math.abs(m.hands[1].x-DJ_DECK_APART)).toBeLessThan(deck);if(m.hands[0].y<1.02)expect(Math.abs(m.hands[0].x)).toBeLessThan(mixer);}
  });
});
