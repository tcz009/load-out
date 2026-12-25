import {describe,it,expect} from 'vitest';
import * as T from 'three';
import {createWorkingSiteStageMotion,stageActorMotion} from '../src/barrier/working-site-stage-motion';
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
    const dj=borrowed.actors[0].root.position.clone();
    motion.update('show',13,true);
    expect(borrowed.actors[0].root.position.distanceTo(dj)).toBeGreaterThan(.01);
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
});
