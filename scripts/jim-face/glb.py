import json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
  def __init__(s,p):
    d=open(p,'rb').read();n=struct.unpack('<I',d[12:16])[0];s.j=json.loads(d[20:20+n]);b=d[28+n:];s.views=[bytearray(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]) for v in s.j['bufferViews']]
  def get(s,i):
    a=s.j['accessors'][i];t=np.dtype(CT[a['componentType']]);c=NC[a['type']];v=s.j['bufferViews'][a['bufferView']] if 'bufferView' in a else {};st=v.get('byteStride') or t.itemsize*c;assert st==t.itemsize*c,'stride';o=a.get('byteOffset',0)
    r=np.frombuffer(bytes(s.views[a['bufferView']]),t,a['count']*c,o).reshape(-1,c).copy() if v else np.zeros((a['count'],c),t)
    if 'sparse' in a:
      q=a['sparse'];ii=np.frombuffer(bytes(s.views[q['indices']['bufferView']]),CT[q['indices']['componentType']],q['count'],q['indices'].get('byteOffset',0));vv=np.frombuffer(bytes(s.views[q['values']['bufferView']]),t,q['count']*c,q['values'].get('byteOffset',0)).reshape(-1,c);r[ii]=vv
    return r
  def put(s,i,x):
    a=s.j['accessors'][i];assert 'sparse' not in a;x=x.astype(CT[a['componentType']]);o=a.get('byteOffset',0);b=x.tobytes();s.views[a['bufferView']][o:o+len(b)]=b;a['count']=len(x)
    if 'min' in a:a['min']=x.min(0).tolist();a['max']=x.max(0).tolist()
  def add(s,x,ty,ct,target=None,mm=False):
    x=np.asarray(x).astype(CT[ct]);s.views.append(bytearray(x.tobytes()));v={'buffer':0,'byteLength':x.nbytes};
    if target:v['target']=target
    s.j['bufferViews'].append(v);a={'bufferView':len(s.views)-1,'componentType':ct,'count':len(x),'type':ty}
    if mm:a['min']=x.min(0).tolist();a['max']=x.max(0).tolist()
    s.j['accessors'].append(a);return len(s.j['accessors'])-1
  def image(s,i,data,mime='image/jpeg'):
    im=s.j['images'][i];s.views[im['bufferView']]=bytearray(data);im['mimeType']=mime
  def save(s,p):
    o=0;out=b''
    for v,b in zip(s.j['bufferViews'],s.views):
      v['byteOffset']=o;v['byteLength']=len(b);x=bytes(b)+b'\0'*(-len(b)%4);out+=x;o+=len(x)
    s.j['buffers']=[{'byteLength':len(out)}];js=json.dumps(s.j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
    open(p,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(js)+len(out))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(out),b'BIN\0')+out)
def weld(P):
  _,inv=np.unique(np.round(P,5),axis=0,return_inverse=True);return inv.ravel()
def parts(P,I):
  w=weld(P);n=w.max()+1;lab=np.arange(n);T=w[I.reshape(-1,3)]
  while True:
    m=lab[T].min(1);l2=lab.copy();np.minimum.at(l2,T.ravel(),np.repeat(m,3));l2=l2[l2]
    if (l2==lab).all():break
    lab=l2
  return w,lab[w]
def _compact(s):
  use=set();
  for m in s.j['meshes']:
    for q in m['primitives']:
      use|=set(q['attributes'].values())|{q['indices']}
      for t in q.get('targets',[]):use|=set(t.values())
  for k in s.j.get('skins',[]):use.add(k['inverseBindMatrices'])
  for a in s.j['animations']:
    for x in a['samplers']:use|={x['input'],x['output']}
  ids=sorted(use);ra={o:n for n,o in enumerate(ids)};s.j['accessors']=[s.j['accessors'][i] for i in ids]
  vu=set(i['bufferView'] for i in s.j['images'])
  for a in s.j['accessors']:
    if 'bufferView' in a:vu.add(a['bufferView'])
    if 'sparse' in a:vu|={a['sparse']['indices']['bufferView'],a['sparse']['values']['bufferView']}
  vi=sorted(vu);rv={o:n for n,o in enumerate(vi)};s.j['bufferViews']=[s.j['bufferViews'][i] for i in vi];s.views=[s.views[i] for i in vi]
  for a in s.j['accessors']:
    if 'bufferView' in a:a['bufferView']=rv[a['bufferView']]
    if 'sparse' in a:
      for k in('indices','values'):a['sparse'][k]['bufferView']=rv[a['sparse'][k]['bufferView']]
  for i in s.j['images']:i['bufferView']=rv[i['bufferView']]
  for m in s.j['meshes']:
    for q in m['primitives']:
      q['attributes']={k:ra[v] for k,v in q['attributes'].items()};q['indices']=ra[q['indices']]
      if 'targets' in q:q['targets']=[{k:ra[v] for k,v in t.items()} for t in q['targets']]
  for k in s.j.get('skins',[]):k['inverseBindMatrices']=ra[k['inverseBindMatrices']]
  for a in s.j['animations']:
    for x in a['samplers']:x['input']=ra[x['input']];x['output']=ra[x['output']]
Glb.compact=_compact
