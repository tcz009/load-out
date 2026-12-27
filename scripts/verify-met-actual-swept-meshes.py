"""Read-only proof postprocessor for actual rendered fictional game panels.
Run Blender 4.x headless with MET_PROOF_DIR=... (directory emitted by test).
Exact sampled render poses and interpolated between-frame probe poses are
separated. Surface intersections do not certify volumetric physical safety.
"""
import json, math, os,pathlib,itertools,collections
from mathutils import Vector
from mathutils.bvhtree import BVHTree
R=pathlib.Path(os.environ['MET_PROOF_DIR']);M=json.load(open(R/'actual-render-meshes.json'));N=json.load(open(R/'native-met-motion.json'));frames=N['proof']['frames']
models={m['id']:m for m in M['meshes']+M.get('obstacles',[])}
local={m['id']:[(t[0:3],t[3:6],t[6:9],p['name'])for p in m['parts']for k in range(0,len(p['verts']),9)for t in [p['verts'][k:k+9]]] for m in models.values()}

def world(v,p):
 x,y,z,a=p;c,s=math.cos(a),math.sin(a);return Vector((x+c*v[0]+s*v[2],y+v[1],z-s*v[0]+c*v[2]))
def corners(k,p):
 B=models[k]['bound'];V=[world(v,p)for v in itertools.product(*B)];return [(min(v[i]for v in V),max(v[i]for v in V))for i in range(3)]
def near(a,b):return all(min(x[1],y[1])-max(x[0],y[0])>=-.000004 for x,y in zip(a,b))
cache={}
def posed(k,p,keep=False):
 key=(k,tuple(round(v,8)for v in p))
 if key in cache:return cache[key]
 T=[tuple(world(v,p)for v in t[:3])for t in local[k]];B=BVHTree.FromPolygons([v for t in T for v in t],[(i,i+1,i+2)for i in range(0,len(T)*3,3)],all_triangles=True,epsilon=3e-6)
 q=(T,B)
 if keep:cache[key]=q
 return q

def intersect(k,p,others,phase):
 box=corners(k,p);T=B=None;matches=[]
 for b,q,state in others:
  if not near(box,corners(b,q)):continue
  if T is None:T,B=posed(k,p)
  U,V=posed(b,q,True);pairs=B.overlap(V)
  if not pairs:continue
  points=[sum(T[i],Vector())/3 for i,j in pairs]
  points2=[sum(U[j],Vector())/3 for i,j in pairs]
  # Centroid region is diagnostic, NOT exact contact-point or volume.
  mid=(sum(points,Vector())+sum(points2,Vector()))/(len(points)+len(points2));a=corners(k,p);bnd=corners(b,q)
  matches.append({'partner':b,'partnerState':state,'trianglePairs':len(pairs),'movingParts':dict(collections.Counter(local[k][i][3]for i,j in pairs)),'otherParts':dict(collections.Counter(local[b][j][3]for i,j in pairs)),'triangleCentroidMean':[round(v,5)for v in mid],'movingPose':[round(v,6)for v in p],'otherPose':[round(v,6)for v in q]})
 return matches
wrap=lambda a:math.atan2(math.sin(a),math.cos(a))
obs=[(m['id'],m['initialPose'],'static-'+str(m['id']).split('-')[0])for m in M.get('obstacles',[])]

def partners(row):return [(q['id'],q['pose'],'stock'if q['stock']else'fitted')for q in row['roots']if q['id']!=row['id']]+obs
actual=[];swept=[];initial=[];rested=[];checked=0;between=0;prior=None
# Baseline initial mesh pairs are not excused or confused with carry.
for m in M['meshes']:
 k=m['id'];ps=[(v['id'],v['initialPose'],'stock')for v in M['meshes']if v['id']>k]+obs
 for q in intersect(k,m['initialPose'],ps,'initial'):initial.append({'moving':k,**q})
for row in frames:
 serial=row['serial'];phase=row['phase'];k=row['id'];p=row['heldPose'];others=partners(row)
 if phase in ['lift','carry','setdown']:
  checked+=1;h=intersect(k,p,others,phase)
  if h:actual.append({'serial':serial,'index':row['index'],'reverse':row['reverse'],'phase':phase,'ms':row['ms'],'travel':row['travel'],'moveTime':row['moveTime'],'heldYawDelta':row.get('heldYawDelta'),'matches':h})
 if phase=='settled':
  h=intersect(k,p,others,phase)
  if h:rested.append({'serial':serial,'index':row['index'],'reverse':row['reverse'],'phase':phase,'ms':row['ms'],'matches':h})
 # Adjacent observed phases only, preserve sharp snap as a clearly labelled
 # mathematical probe rather than pretending those in-between poses rendered.
 if prior and prior['serial']==serial and prior['phase']in ['lift','carry','setdown'] and phase in ['lift','carry','setdown']:
  prev=prior['heldPose'];da=wrap(p[3]-prev[3]);dist=math.dist(p[:3],prev[:3]);radius=max(abs(q)for q in models[k]['bound'][0])+max(abs(q)for q in models[k]['bound'][2]);n=min(80,max(1,math.ceil((dist+radius*abs(da))/.055),math.ceil(abs(da)/math.radians(3))))
  for i in range(1,n):
   t=i/n;pos=[prev[j]+(p[j]-prev[j])*t for j in range(3)]+[prev[3]+da*t];between+=1
   o0={q['id']:q for q in prior['roots']};o1={q['id']:q for q in row['roots']};qrows=[]
   for b in o1:
    if b==k:continue
    v,w=o0[b]['pose'],o1[b]['pose'];qp=[v[j]+(w[j]-v[j])*t for j in range(3)]+[v[3]+wrap(w[3]-v[3])*t];qrows.append((b,qp,'stock'if o1[b]['stock']else'fitted'))
   matches=intersect(k,pos,qrows+obs,phase)
   if matches:swept.append({'serial':serial,'index':row['index'],'reverse':row['reverse'],'phaseFrom':prior['phase'],'phaseTo':phase,'msFrom':prior['ms'],'msTo':row['ms'],'fraction':t,'impliedNotRendered':True,'matches':matches})
 prior=row

def summarize(rows):
 C=collections.Counter();
 for r in rows:
  for h in r['matches']:C[f"move {r['serial']} piece {r['index']+1} {'reverse' if r['reverse'] else 'forward'} {r.get('phase',r.get('phaseTo'))} / {h['partnerState']} {h['partner']}"]+=1
 return dict(C)
proof={'source':M['source'],'triangles':{str(k):len(v)for k,v in local.items()},'actualRenderHeldFramesChecked':checked,'interpolatedFramesChecked':between,'initialOverlapPairs':initial,'settledOverlapEvents':rested,'actualOverlapFrames':len(actual),'actualSummary':summarize(actual),'actualIntersectionFrames':actual,'impliedBetweenFrameOverlapSamples':len(swept),'impliedSummary':summarize(swept),'impliedIntersectionFrames':swept,'notes':'Exact native triangle surface intersection at observed real game transforms. Triangle centroid region is diagnostic, not mathematical intersection point. Implied linear/short-arc intermediate samples are NOT observed rendered poses. No exemptions; potential fitted end connector or initial rack support contact needs independent geometric review. Static includes observed rack and eight case meshes, not all scenery, not body geometry or real equipment.'};(R/'actual-met-swept-triangle-proof.json').write_text(json.dumps(proof,indent=2));print(json.dumps({k:v for k,v in proof.items()if k not in ['actualIntersectionFrames','impliedIntersectionFrames']},indent=2),flush=True)
