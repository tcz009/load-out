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
/** Spatial index for one route query. Uses the same swept slab test as
 * `hits`; the grid only skips solids that cannot touch the segment. Numbers
 * live in typed arrays because a festival query makes many thousand tests. */
function routeIndex(solids:readonly PedestrianSolid[],radius:number){
  const n=solids.length,cell=3,cx=new Float64Array(n),cz=new Float64Array(n),cos=new Float64Array(n),sin=new Float64Array(n),hx=new Float64Array(n),hz=new Float64Array(n);
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  solids.forEach((b,i)=>{
    cx[i]=b.x;cz[i]=b.z;cos[i]=Math.cos(b.yaw??0);sin[i]=Math.sin(b.yaw??0);hx[i]=b.halfX+radius;hz[i]=b.halfZ+radius;
    const extent=hx[i]+hz[i];minX=Math.min(minX,b.x-extent);maxX=Math.max(maxX,b.x+extent);minZ=Math.min(minZ,b.z-extent);maxZ=Math.max(maxZ,b.z+extent);
  });
  const columns=Math.floor((maxX-minX)/cell)+1,rows=Math.floor((maxZ-minZ)/cell)+1;
  const cells:number[][]=Array.from({length:columns*rows},()=>[]);
  const column=(x:number)=>Math.max(0,Math.min(columns-1,Math.floor((x-minX)/cell))),row=(z:number)=>Math.max(0,Math.min(rows-1,Math.floor((z-minZ)/cell)));
  for(let i=0;i<n;i++){const extent=hx[i]+hz[i];
    for(let x=column(cx[i]-extent);x<=column(cx[i]+extent);x++)for(let z=row(cz[i]-extent);z<=row(cz[i]+extent);z++)cells[x*rows+z].push(i);
  }
  const point=(px:number,pz:number)=>{
    if(px<minX||px>maxX||pz<minZ||pz>maxZ)return true;
    for(const i of cells[column(px)*rows+row(pz)]){const x=px-cx[i],z=pz-cz[i];
      if(Math.abs(x*cos[i]-z*sin[i])<=hx[i]&&Math.abs(x*sin[i]+z*cos[i])<=hz[i])return false;}
    return true;
  };
  const slab=(i:number,ax:number,az:number,bx:number,bz:number)=>{
    const c=cos[i],s=sin[i],x0=ax-cx[i],z0=az-cz[i],x1=bx-cx[i],z1=bz-cz[i];
    const px=x0*c-z0*s,pz=x0*s+z0*c,dx=x1*c-z1*s-px,dz=x1*s+z1*c-pz;let enter=0,leave=1;
    if(Math.abs(dx)<1e-9){if(Math.abs(px)>hx[i])return false;}
    else{const t0=(-hx[i]-px)/dx,t1=(hx[i]-px)/dx;enter=Math.max(enter,Math.min(t0,t1));leave=Math.min(leave,Math.max(t0,t1));if(enter>leave)return false;}
    if(Math.abs(dz)<1e-9)return Math.abs(pz)<=hz[i];
    const t0=(-hz[i]-pz)/dz,t1=(hz[i]-pz)/dz;return Math.max(enter,Math.min(t0,t1))<=Math.min(leave,Math.max(t0,t1));
  };
  const seen=new Uint32Array(n);let stamp=0;
  const segment=(ax:number,az:number,bx:number,bz:number)=>{
    const lowX=Math.min(ax,bx),highX=Math.max(ax,bx),lowZ=Math.min(az,bz),highZ=Math.max(az,bz);
    if(highX<minX||lowX>maxX||highZ<minZ||lowZ>maxZ)return true;
    stamp++;const first=column(lowX),last=column(highX),slope=highX-lowX>1e-9?(bz-az)/(bx-ax):0;
    for(let x=first;x<=last;x++){
      // Only the cells the segment itself crosses in this column, padded so
      // rounding cannot step over a cell. End columns also hold anything
      // clamped in from outside the grid.
      let z0=lowZ,z1=highZ;
      if(first!==last){
        const left=x===first?lowX:minX+x*cell,right=x===last?highX:minX+(x+1)*cell,a=az+(left-ax)*slope,b=az+(right-ax)*slope;
        z0=Math.max(lowZ,Math.min(a,b)-1e-6);z1=Math.min(highZ,Math.max(a,b)+1e-6);
      }
      for(let z=row(z0),end=row(z1);z<=end;z++)for(const i of cells[x*rows+z]){
        if(seen[i]===stamp)continue;seen[i]=stamp;if(slab(i,ax,az,bx,bz))return false;
      }
    }
    return true;
  };
  /** A corner whose wall carries straight on through its neighbour is not a
   * turning point: a walker passes it in a straight line. Only an exactly
   * flush neighbour counts, so gentle curves keep every one of their corners. */
  const flush=(i:number,sx:number,sz:number,px:number,pz:number)=>{
    for(const k of cells[column(px)*rows+row(pz)]){if(k===i)continue;
      const c=cos[k]*cos[i]+sin[k]*sin[i],s=sin[k]*cos[i]-cos[k]*sin[i],square=Math.abs(s)<1e-9;if(!square&&Math.abs(c)>1e-9)continue;
      const ox=cx[k]-cx[i],oz=cz[k]-cz[i],x=(ox*cos[i]-oz*sin[i])*sx,z=(ox*sin[i]+oz*cos[i])*sz,kx=square?hx[k]:hz[k],kz=square?hz[k]:hx[k];
      if(Math.abs(z+kz-hz[i])<1e-7&&x-kx<=hx[i]&&x+kx>hx[i]+2*EPS)return true;
      if(Math.abs(x+kx-hx[i])<1e-7&&z-kz<=hz[i]&&z+kz>hz[i]+2*EPS)return true;
    }
    return false;
  };
  return {point,segment,flush};
}
/** Shortest visible polyline through inflated obstacle corners. No route
 * means wait for the next opening; it does not mean walk straight through. */
export function pedestrianRoute(from:PedestrianPoint,to:PedestrianPoint,solids:readonly PedestrianSolid[],radius=PEDESTRIAN_RADIUS):PedestrianPoint[]|null {
  if(!pedestrianClear(from,solids,radius)||!pedestrianClear(to,solids,radius))return null;
  if(pedestrianSegmentClear(from,to,solids,radius))return [{...from},{...to}];
  // A* over the corner visibility graph. Corners inside neighbouring panels
  // are dropped. Every visibility check still covers every solid, including
  // those outside this corridor.
  const index=routeIndex(solids,radius),length=dist(from,to);
  const corners:PedestrianPoint[]=[],detour:number[]=[];
  solids.forEach((b,i)=>{
    const reach=dist(b,from)+dist(b,to),dx=b.halfX+radius+EPS,dz=b.halfZ+radius+EPS;
    for(const x of [-dx,dx])for(const z of [-dz,dz]){
      const p=world({x,z},b);
      if(index.point(p.x,p.z)&&!index.flush(i,Math.sign(x),Math.sign(z),p.x,p.z)){corners.push(p);detour.push(reach);}
    }
  });
  for(const margin of [3,12,Infinity]){
    const nodes=[from,to,...corners.filter((_,i)=>detour[i]<=length+margin*2)],n=nodes.length;
    const costs=new Float64Array(n).fill(Infinity),left=Float64Array.from(nodes,p=>dist(p,to)),prev=new Int32Array(n).fill(-1),closed=new Uint8Array(n);
    // A second flood grows outward from the goal, one node per search step.
    // A goal inside a closed fence runs out within a few steps, so the
    // walker learns there is no way in without searching the whole field.
    const flooded=new Uint8Array(n);let flood:number[]|null=[1];flooded[1]=1;
    costs[0]=0;
    for(;;){
      let at=-1,best=Infinity;
      for(let i=0;i<n;i++)if(!closed[i]&&costs[i]+left[i]<best){best=costs[i]+left[i];at=i;}
      if(at<0)break;
      if(at===1){const path:PedestrianPoint[]=[];for(let k=at;k>=0;k=prev[k])path.push({...nodes[k]});return path.reverse();}
      closed[at]=1;const p=nodes[at];
      for(let i=1;i<n;i++){
        if(closed[i])continue;
        const cost=costs[at]+dist(p,nodes[i]);
        if(cost<costs[i]&&index.segment(p.x,p.z,nodes[i].x,nodes[i].z)){costs[i]=cost;prev[i]=at;}
      }
      if(!flood)continue;
      const next=flood.pop();if(next===undefined)break;
      const q=nodes[next];
      for(let i=0;i<n;i++)if(!flooded[i]&&index.segment(q.x,q.z,nodes[i].x,nodes[i].z)){
        if(closed[i]||costs[i]<Infinity){flood=null;break;}
        flooded[i]=1;flood.push(i);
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
