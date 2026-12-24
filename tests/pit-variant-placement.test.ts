import {describe,it,expect} from 'vitest';
import {PIT_VARIANT_KIT} from '../src/barrier/pit-variant-kit';
import {barrierBounds,barrierJoint,pitInstalled,queueBarrier,snapBarrierPose,validKitAngle} from '../src/barrier/pit-placement';
import {CREATIVE_BY_ID,layoutBounds,newDraft,normalDraft,placementIssue,itemQuantity,itemPartCount,itemPrice,partsFor,showIssues,type CreativeItem} from '../src/venues/creative-plan';
import {newLogistics,queueOrder,normalizeLogistics} from '../src/venues/creative-logistics';
import {requireComponent,basisFor,orientationCount} from '../src/truss/components';
import {KIT_COMPONENT_MODELS,KIT_COMPONENT_THUMBNAILS,KIT_MODEL_URLS} from '../src/truss/kit-bench';
import {roomKitFor,roomPreset,roomPlacementError,roomOrientationCount} from '../src/truss/room-blueprint';
const item=(assetId:string,key:number,x:number,z:number,angle=0,quantity=1):CreativeItem=>({assetId,key,x,z,angle,height:0,quantity});
describe('Arena-inspired fictional barrier family',()=>{
 it('registers all 17 distinct original art pieces and exact catalog IDs',()=>{
  expect(PIT_VARIANT_KIT).toHaveLength(17);
  expect(PIT_VARIANT_KIT.filter(v=>pitInstalled(v.id))).toHaveLength(12);
  for(const v of PIT_VARIANT_KIT){
   expect(requireComponent(v.id).name).toBe(v.name);
   expect(KIT_COMPONENT_MODELS[v.id]).toBe(v.id);
   expect(KIT_MODEL_URLS[v.id]).toContain(v.id+'.glb');
   expect(KIT_COMPONENT_THUMBNAILS[v.id]).toContain(v.id+'.png');
   expect(CREATIVE_BY_ID[v.id].footprint).toEqual([v.dims[0],v.dims[2]]);
  }
 });
 it('snaps a real angled drawing connector to the straight visual endpoint',()=>{
  const straight=item('pit-straight-1m',1,0,0);
  const raw=item('pit-angle-45',2,.95,.15,337.5);
  const snapped=snapBarrierPose(raw,[straight]);
  expect(snapped).not.toEqual(raw);
  expect(snapped.angle).toBe(337.5);
  expect(barrierJoint(straight,snapped)).toBe(true);
  const d=newDraft('field',123);d.items=[straight];
  expect(placementIssue(d,snapped,Infinity)).toBe('');
  expect(placementIssue(d,item('pit-straight-1m',3,0,0),Infinity)).toMatch(/clear/);
  expect(snapBarrierPose(item('pit-angle-45',3,5,5,0),[straight])).toEqual(item('pit-angle-45',3,5,5,0));
 });
 it('preserves exact angled joins through save and managed hire',()=>{
  const straight=item('pit-straight-1m',1,0,0,0,4);
  const candidate=item('pit-angle-22p5',2,2.44,.12,348.75);
  const next=snapBarrierPose(candidate,[straight]);
  expect(barrierJoint(straight,next)).toBe(true);
  expect(itemPartCount(straight)).toBe(4);
  expect(partsFor(straight).map(p=>p.p[0])).toEqual([-1.5,-.5,.5,1.5]);
  const d=newDraft('field',123);d.items=[straight,next];
  expect(normalDraft(d).items).toEqual(d.items);
  const q=newLogistics();queueOrder(q,next,[]);
  expect(q.jobs[0].dept).toBe('barriers');
  expect(normalizeLogistics(q).jobs[0].item).toEqual(next);
  expect(validKitAngle('pit-flexible',15)).toBe(true);
  expect(validKitAngle('set-headline',15)).toBe(false);
 });
 it('keeps transport and retractable queue sections out of front-of-stage show validation',()=>{
  for(const id of ['mojo-transport-stillage','pit-folded','pit-dolly-empty','pit-dolly-loaded','queue-belt-chrome-black','queue-belt-chrome-red']){
   expect(CREATIVE_BY_ID[id].tags).not.toContain('barrier');
   const d=newDraft('field',123);d.items=[item(id,1,0,0)];expect(showIssues(d)).toContain('Add front-of-stage protection.');
  }
  expect(CREATIVE_BY_ID['pit-gate-2m'].tags).toContain('barrier');
  const legacy=item('set-pit',4,0,0,0,4);expect(itemPartCount(legacy)).toBe(4);expect(itemPrice(legacy)).toBe(72);
 });
 it('supports fine rotations and usable club or hotel drawings, without changing standard truss rotation',()=>{
  const gala=roomPreset(['room:gala'])!,club=roomPreset(['room:printworks-press-2022'])!;
  expect(roomKitFor(gala)).toContain('queue-belt-chrome-red');expect(roomKitFor(club)).toContain('pit-snake-gate');
  expect(roomKitFor(gala)).not.toContain('pit-dolly-loaded');
  expect(roomOrientationCount('pit-angle-45')).toBe(128);
  expect(orientationCount(requireComponent('pit-angle-45').orientationMode)).toBe(128);
  expect(basisFor('fine-yaw',16).ex[2]).toBeCloseTo(Math.SQRT1_2);
  expect(orientationCount('yaw')).toBe(4);
  const p={componentId:'queue-belt-chrome-red',anchor:[10,0,10] as [number,number,number],orientation:16};
  expect(roomPlacementError(p,[],gala.grid,gala)).toBeNull();
  expect(roomPlacementError(p,[p],gala.grid,gala)).toMatch(/overlap/);
 });
});
