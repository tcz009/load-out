/**
 * Shared visual/game navigation contract. A foot-root is a disc, not a point.
 * All solid scene objects register one or more floor-plan boxes; doors/holes
 * are unregistered gaps, not permission to phase through a whole wall.
 * These are game clearances only, not real workplace/crowd instructions.
 */
export type PedestrianPoint = { x: number; z: number };
export type PedestrianStepGuard = (from:PedestrianPoint,to:PedestrianPoint)=>boolean;
export type PedestrianSolid = {
  id: string; x: number; z: number; halfX: number; halfZ: number; yaw?: number
};
export const PEDESTRIAN_RADIUS = .27;
const EPS = .015, dist=(a:PedestrianPoint,b:PedestrianPoint)=>Math.hypot(a.x-b.x,a.z-b.z);
const local=(p:PedestrianPoint,b:PedestrianSolid)=>{
  const c=Math.cos(b.yaw??0), s=Math.sin(b.yaw??0), x=p.x-b.x,z=p.z-b.z;
  return {x:x*c-z*s,z:x*s+z*c};
};
const world=(p:PedestrianPoint,b:PedestrianSolid)=>{
  const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
  return {x:b.x+p.x*c+p.z*s,z:b.z-p.x*s+p.z*c};
};
/** A thin solid wall between two authored endpoints, without filling doors. */
export function pedestrianWall(id:string,a:PedestrianPoint,b:PedestrianPoint,halfThickness=.075):PedestrianSolid {
  return {id,x:(a.x+b.x)/2,z:(a.z+b.z)/2,halfX:dist(a,b)/2,halfZ:halfThickness,yaw:-Math.atan2(b.z-a.z,b.x-a.x)};
}
function contains(p:PedestrianPoint,b:PedestrianSolid,r:number) {
  const x=Math.abs(p.x-b.x),z=Math.abs(p.z-b.z),hx=b.halfX+r,hz=b.halfZ+r;
  if(!b.yaw)return x<=hx&&z<=hz;
  // Conservative extent before exact local rotation removes almost all
  // far-away festival objects without any trigonometry or allocations.
  if(x>hx+hz||z>hx+hz)return false;
  const q=local(p,b);return Math.abs(q.x)<=hx&&Math.abs(q.z)<=hz;
}
export function pedestrianClear(p:PedestrianPoint,solids:readonly PedestrianSolid[],radius=PEDESTRIAN_RADIUS){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;for(const b of solids)if(contains(p,b,radius))return false;return true;
}
/** Continuous slab intersection: catching a wall between frames even when
 * sim steps or reduced-motion playback traverse a long distance. */
function hits(a:PedestrianPoint,b:PedestrianPoint,s:PedestrianSolid,r:number){
  const extent=s.halfX+s.halfZ+2*r;
  if(Math.min(a.x,b.x)>s.x+extent||Math.max(a.x,b.x)<s.x-extent||
    Math.min(a.z,b.z)>s.z+extent||Math.max(a.z,b.z)<s.z-extent)return false;
  const p=s.yaw?local(a,s):{x:a.x-s.x,z:a.z-s.z},q=s.yaw?local(b,s):{x:b.x-s.x,z:b.z-s.z};let enter=0,leave=1;
  for(const [start,end,half] of [[p.x,q.x,s.halfX+r],[p.z,q.z,s.halfZ+r]]){
    const delta=end-start;
    if(Math.abs(delta)<1e-9){if(Math.abs(start)>half)return false;continue;}
    const t0=(-half-start)/delta,t1=(half-start)/delta;
    enter=Math.max(enter,Math.min(t0,t1));leave=Math.min(leave,Math.max(t0,t1));
    if(enter>leave)return false;
  }
  return true;
}
export function pedestrianSegmentClear(from:PedestrianPoint,to:PedestrianPoint,solids:readonly PedestrianSolid[],radius=PEDESTRIAN_RADIUS){
  if(!Number.isFinite(from.x)||!Number.isFinite(from.z)||!Number.isFinite(to.x)||!Number.isFinite(to.z))return false;for(const solid of solids)if(hits(from,to,solid,radius))return false;return true;
}
/** Find an outside contact point. Used before spawning or when a scripted
 * work target (e.g. the centre of a crate) is itself solid. Never use this to
 * teleport an already-visible character. */
export function pedestrianOutside(target:PedestrianPoint,solids:readonly PedestrianSolid[],radius=PEDESTRIAN_RADIUS):PedestrianPoint|null {
  if(pedestrianClear(target,solids,radius))return {...target};
  const choices:PedestrianPoint[]=[];
  for(const b of solids)if(contains(target,b,radius)){
    const at=local(target,b),hx=b.halfX+radius+EPS,hz=b.halfZ+radius+EPS;
    for(const x of [-hx,hx])choices.push(world({x,z:Math.max(-hz,Math.min(hz,at.z))},b));
    for(const z of [-hz,hz])choices.push(world({x:Math.max(-hx,Math.min(hx,at.x)),z},b));
  }
  const closest=choices.filter(p=>pedestrianClear(p,solids,radius)).sort((a,b)=>dist(a,target)-dist(b,target))[0];
  if(closest)return closest;
  for(let r=.20;r<=3.0;r+=.20)for(let i=0;i<32;i++) {
    const a=i*Math.PI/16,p={x:target.x+Math.cos(a)*r,z:target.z+Math.sin(a)*r};
    if(pedestrianClear(p,solids,radius))return p;
  }
  return null;
}
/** Local spatial broadphase for a route query. Exact swept slab checks
 * remain authoritative; buckets only reduce the candidate work. */
function indexedSolids(solids:readonly PedestrianSolid[],radius:number){
  const cell=4,cells=new Map<string,PedestrianSolid[]>();
  for(const b of solids){const extent=b.halfX+b.halfZ+2*radius;
    for(let x=Math.floor((b.x-extent)/cell);x<=Math.floor((b.x+extent)/cell);x++)for(let z=Math.floor((b.z-extent)/cell);z<=Math.floor((b.z+extent)/cell);z++){
      const key=x+','+z,list=cells.get(key)??[];if(!cells.has(key))cells.set(key,list);list.push(b);
    }
  }
  const point=(p:PedestrianPoint)=>!(cells.get(Math.floor(p.x/cell)+','+Math.floor(p.z/cell))??[]).some(b=>contains(p,b,radius));
  const segment=(a:PedestrianPoint,b:PedestrianPoint)=>{
    // Include segment's entire bounding box, so even a diagonal at high
    // playback pace cannot miss a thin fence between two cell samples.
    const visited=new Set<PedestrianSolid>();
    for(let x=Math.floor(Math.min(a.x,b.x)/cell);x<=Math.floor(Math.max(a.x,b.x)/cell);x++)for(let z=Math.floor(Math.min(a.z,b.z)/cell);z<=Math.floor(Math.max(a.z,b.z)/cell);z++){
      for(const solid of cells.get(x+','+z)??[]){if(visited.has(solid))continue;visited.add(solid);if(hits(a,b,solid,radius))return false;}
    }
    return true;
  };
  return {point,segment};
}
/** Shortest visible polyline through inflated obstacle corners. No route
 * means wait for the next opening; it does not mean walk straight through. */
export function pedestrianRoute(from:PedestrianPoint,to:PedestrianPoint,solids:readonly PedestrianSolid[],radius=PEDESTRIAN_RADIUS):PedestrianPoint[]|null {
  if(!pedestrianClear(from,solids,radius)||!pedestrianClear(to,solids,radius))return null;
  if(pedestrianSegmentClear(from,to,solids,radius))return [{...from},{...to}];
  // Lazy A* visibility graph. Corners inside neighbouring panels are dropped.
  // Direct visibility checks include every solid (even outside this corridor).
  const index=solids.length>25?indexedSolids(solids,radius):null;
  const clear=(p:PedestrianPoint)=>index?index.point(p):pedestrianClear(p,solids,radius),segment=(a:PedestrianPoint,b:PedestrianPoint)=>index?index.segment(a,b):pedestrianSegmentClear(a,b,solids,radius);
  const length=dist(from,to);
  for(const margin of [3,12,Infinity]){
    const nodes=[{...from},{...to}];
    for(const b of solids){
      if(dist(b,from)+dist(b,to)>length+margin*2)continue;
      const dx=b.halfX+radius+EPS,dz=b.halfZ+radius+EPS;
      for(const x of [-dx,dx])for(const z of [-dz,dz]){
        const p=world({x,z},b);
        if(clear(p))nodes.push(p);
      }
    }
    const costs=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),closed=nodes.map(()=>false);
    costs[0]=0;
    for(let iteration=0;iteration<nodes.length;iteration++){
      let n=-1,best=Infinity;
      for(let i=0;i<nodes.length;i++)if(!closed[i]){
        const score=costs[i]+dist(nodes[i],to);
        if(score<best){best=score;n=i;}
      }
      if(n<0||!Number.isFinite(best))break;
      if(n===1){const path:PedestrianPoint[]=[];for(let k=n;k>=0;k=prev[k])path.push(nodes[k]);return path.reverse();}
      closed[n]=true;
      for(let i=1;i<nodes.length;i++){
        if(closed[i]||i===n)continue;
        const candidate=costs[n]+dist(nodes[n],nodes[i]);
        if(candidate>=costs[i])continue;
        if(segment(nodes[n],nodes[i])){costs[i]=candidate;prev[i]=n;}
      }
    }
  }
  return null;
}
export function pedestrianRouteLength(route:readonly PedestrianPoint[]){return route.reduce((length,p,i)=>i?length+dist(route[i-1],p):length,0);}
/** Distance-parametrized polyline; doesn't shortcut turns diagonally. */
export function pedestrianRoutePoint(route:readonly PedestrianPoint[],t:number):PedestrianPoint {
  if(!route.length)throw Error('Pedestrian route requires an origin');
  let remaining=Math.max(0,Math.min(1,t))*pedestrianRouteLength(route);
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=dist(a,b);
    if(remaining<=d){const f=d?remaining/d:0;return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f};}
    remaining-=d;
  }
  return {...route.at(-1)!};
}
/** A moving solid can overlap a stationary character between simulation
 * phases. Recovery is not ordinary route permission: move outward from
 * only the solids already overlapping the origin, at bounded speed, and
 * forbid hitting any new solid on the entire exit segment. Never teleport. */
export function pedestrianRecovery(from:PedestrianPoint,solids:readonly PedestrianSolid[],budget:number,radius=PEDESTRIAN_RADIUS):PedestrianPoint|null {
  if(pedestrianClear(from,solids,radius))return {...from};
  const goal=pedestrianOutside(from,solids,radius),other=solids.filter(b=>!contains(from,b,radius));
  if(!goal||!pedestrianSegmentClear(from,goal,other,radius))return null;
  return toward(from,goal,budget);
}
/** For live script targets: preserve the actual previous pose and follow
 * the route at a bounded rate. Never jump to a goal when the direct sweep
 * is obstructed. A route is reused until the target or path changes. */
export class PedestrianWalker {
  private route:PedestrianPoint[]|null=null;private target:PedestrianPoint|null=null;private failedAt:PedestrianPoint|null=null;private topology='';private routeRetrySteps=0;private searches=0;
  constructor(private readonly radius=PEDESTRIAN_RADIUS){}
  get routeSearches(){return this.searches;}
  reset(){this.route=null;this.target=null;this.failedAt=null;this.topology='';this.routeRetrySteps=0;}
  step(from:PedestrianPoint,desired:PedestrianPoint,solids:readonly PedestrianSolid[],distanceBudget:number,resolved?:{direct:boolean;allowStep?:PedestrianStepGuard}):PedestrianPoint {
    if(!resolved&&!pedestrianClear(from,solids,this.radius))return {...from};
    const goal=resolved?desired:pedestrianOutside(desired,solids,this.radius);
    if(!goal)return {...from};
    if(resolved?resolved.direct:pedestrianSegmentClear(from,goal,solids,this.radius)){
      this.reset();const candidate=toward(from,goal,distanceBudget);
      return resolved?.allowStep&&dist(from,candidate)>1e-7&&!resolved.allowStep(from,candidate)?{...from}:candidate;
    }
    // An unreachable target must not launch a whole-field visibility
    // search on every physics tick just because a distant forklift moved.
    // Direct visibility was checked above on this exact tick; structural
    // additions/removals replan immediately. Otherwise, retry the alternate
    // route periodically so a moving obstruction can still open a path.
    const topology=solids.map(b=>b.id).join('|');
    const wait=this.failedAt&&this.target&&dist(goal,this.target)<3&&dist(from,this.failedAt)<.10&&topology===this.topology;
    if(wait&&this.routeRetrySteps>0){this.routeRetrySteps--;return {...from};}
    if(!this.target||dist(goal,this.target)>.45||!this.route?.length||!pedestrianSegmentClear(from,this.route[0],solids,this.radius)){
      this.target=goal;this.searches++;this.route=pedestrianRoute(from,goal,solids,this.radius)?.slice(1)??null;
      this.failedAt=this.route?null:{...from};this.topology=topology;this.routeRetrySteps=this.route?0:12;
    }
    // One visible substep has exactly one swept segment. Consuming a second
    // corner in the same rendered step could draw a chord through a wall
    // even though both abstract navigation segments were independently clear.
    if(!this.route?.length)return {...from};
    const p=this.route[0],budget=Math.max(0,distanceBudget);
    if(!pedestrianSegmentClear(from,p,solids,this.radius)){this.reset();return {...from};}
    const reaches=dist(from,p)<=budget,candidate=reaches?{...p}:toward(from,p,budget);
    // A guarded actor may need to turn before taking the already checked
    // segment. Do not consume the route corner until translation commits.
    if(resolved?.allowStep&&dist(from,candidate)>1e-7&&!resolved.allowStep(from,candidate))return {...from};
    if(reaches)this.route.shift();return candidate;
  }
}
function toward(from:PedestrianPoint,to:PedestrianPoint,d:number){
  const length=dist(from,to),f=length?Math.min(1,Math.max(0,d)/length):0;
  return {x:from.x+(to.x-from.x)*f,z:from.z+(to.z-from.z)*f};
}
