import { describe, it, expect } from 'vitest';
import { FULL_WORKING_SITE_LAYOUT, createClosedWorkingSiteLayout, closedLayoutWorldConnectors, inspectClosedLayout } from '../src/barrier/working-site-closed-layout';

describe('full fictional working-site closed game drawing', () => {
  it('contains 90 folded parts, ten full dollies and three distinct gate loads', () => {
    const p = FULL_WORKING_SITE_LAYOUT;
    expect(p.slots).toHaveLength(93);
    expect(p.dollies).toHaveLength(10);
    expect(p.dollies.every(d => d.slots.length === 9 && !d.gate)).toBe(true);
    expect(p.gates.map(g => g.slots[0].kind)).toEqual(['pit-cable-gate', 'pit-gate-2m', 'pit-cable-gate']);
    expect(p.carriers).toHaveLength(13);
    expect(p.carriers.every(c => c.gate ? c.slots.length === 1 : c.slots.length === 9)).toBe(true);
    expect(new Set(p.carriers.flatMap(c => c.slots.map(s => s.id))).size).toBe(93);
    expect(p.runs.flatMap(r => r.slots)).toEqual(p.slots);
  });

  it('has two connected facets per corner, eight true angle pieces and no capped/disconnected ends', () => {
    const p = FULL_WORKING_SITE_LAYOUT;
    expect(p.slots.filter(s => s.kind === 'pit-angle-45')).toHaveLength(8);
    expect(p.slots.every(s => closedLayoutWorldConnectors(s).length === 2)).toBe(true);
    const check = inspectClosedLayout(p.slots);
    expect(check.closed).toBe(true);
    expect(check.maxJoinGap).toBeLessThan(1e-9);
    expect(check.maxHeadingError).toBeLessThan(1e-9);
    expect(inspectClosedLayout(p.slots.filter((_, i) => i !== 20)).closed).toBe(false);
    expect(inspectClosedLayout(p.slots.map((s, i) => i === 16 ? { ...s, z: s.z + .1 } : s)).closed).toBe(false);
  });

  it('encloses the fictional crowd and FOH rectangle, with aligned front/rear cable gate centres', () => {
    const p = FULL_WORKING_SITE_LAYOUT;
    const pts = p.slots.flatMap(closedLayoutWorldConnectors);
    expect(Math.min(...pts.map(c => c.x))).toBeLessThan(-11);
    expect(Math.max(...pts.map(c => c.x))).toBeGreaterThan(11);
    expect(Math.min(...pts.map(c => c.z))).toBeCloseTo(-13);
    expect(Math.max(...pts.map(c => c.z))).toBeGreaterThan(11);
    const cables = p.slots.filter(s => s.kind === 'pit-cable-gate');
    expect(cables[0].x).toBeCloseTo(0);
    expect(cables[1].x).toBeCloseTo(0);
    expect(cables[0].z).toBeCloseTo(-13);
    expect(cables[1].z).toBeGreaterThan(11);
    const spans = p.runs.map(r => r.slots.length);
    expect(spans).toEqual([23, 23, 23, 24]);
  });

  it('keeps non-adjacent centreline chords from crossing or overlapping', () => {
    const p = FULL_WORKING_SITE_LAYOUT;
    const lines = p.slots.map(closedLayoutWorldConnectors);
    const cross = (a: {x:number;z:number}, b: {x:number;z:number}, c: {x:number;z:number}) =>
      (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const intersects = (a:typeof lines[number], b:typeof lines[number]) => {
      const [p1,p2]=a,[q1,q2]=b, eps=1e-9;
      const c1=cross(p1,p2,q1),c2=cross(p1,p2,q2),c3=cross(q1,q2,p1),c4=cross(q1,q2,p2);
      if(c1*c2 < -eps && c3*c4 < -eps)return true;
      if([c1,c2,c3,c4].every(c=>Math.abs(c)<eps)){
        const useX=Math.abs(p2.x-p1.x)>Math.abs(p2.z-p1.z);
        const v=(point:typeof p1)=>useX?point.x:point.z;
        return Math.min(Math.max(v(p1),v(p2)),Math.max(v(q1),v(q2))) -
          Math.max(Math.min(v(p1),v(p2)),Math.min(v(q1),v(q2))) > eps;
      }
      return false;
    };
    for(let i=0;i<lines.length;i++)for(let j=i+2;j<lines.length;j++){
      if(i===0&&j===lines.length-1)continue;
      expect(intersects(lines[i],lines[j]),p.slots[i].id+' vs '+p.slots[j].id).toBe(false);
    }
  });

  it('also builds a translated compact game loop without compromising connector integrity', () => {
    const p = createClosedWorkingSiteLayout(11, 6, -8, 4);
    expect(inspectClosedLayout(p.slots).closed).toBe(true);
    expect(p.slots.filter(s => s.kind === 'pit-cable-gate').map(s => s.x)).toEqual(expect.arrayContaining([expect.closeTo(4), expect.closeTo(4)]));
  });
});
