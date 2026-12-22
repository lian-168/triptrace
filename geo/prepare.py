"""Build compact vector layers from Natural Earth's 1:10 million shapefiles.
Pass an input folder containing the six upstream ZIPs and triptrace-gz-full.json.
All geometry is WGS84. Vector simplification is for screen display only.
"""
import struct, zipfile, math, json, sys
from pathlib import Path
here=Path(__file__).resolve().parent
src=Path(sys.argv[1]).expanduser() if len(sys.argv)>1 else Path.home()/'Downloads'
def read(layer):
    name='ne_10m_'+layer
    with zipfile.ZipFile(src/(name+'.zip')) as z:
        shp=z.read(name+'.shp')
        dbf=z.read(name+'.dbf')
        n,h,s=struct.unpack_from('<IHH',dbf,4)
        fields={};off=1
        for a in range(32,h-1,32):
            size=dbf[a+16];fields[dbf[a:a+11].split(b'\0')[0].decode()]=(off,off+size);off+=size
        pos=100
        for i in range(n):
            ix=h+s*i
            def field(key):
                a,b=fields.get(key,(0,0))
                return dbf[ix+a:ix+b].decode('utf8','ignore').strip(' \x00')
            end=pos+8+2*struct.unpack_from('>I',shp,pos+4)[0]
            pos+=8
            typ=struct.unpack_from('<i',shp,pos)[0]
            if typ==1:
                parts=[[struct.unpack_from('<dd',shp,pos+4)]]
            elif typ in (3,5,13,15):
                count,num=struct.unpack_from('<ii',shp,pos+36)
                arr=struct.unpack_from('<%di'%count,shp,pos+44)+(num,)
                start=pos+44+4*count
                parts=[list(struct.iter_unpack('<dd',shp[start+16*a:start+16*b])) for a,b in zip(arr,arr[1:])]
            else:
                pos=end; continue
            yield field,parts
            pos=end

def simplify(p,eps):
    if len(p)<4:return p
    stack=[(0,len(p)-1)]
    keep={0,len(p)-1}
    while stack:
        i,j=stack.pop()
        x,y=p[i];u,v=p[j][0]-x,p[j][1]-y;d=u*u+v*v
        largest=eps**2;best=0
        for k in range(i+1,j):
            a,b=p[k][0]-x,p[k][1]-y
            t=(a*u+b*v)/d if d>0 else 0
            if t<0:t=0
            if t>1:t=1
            e=(a-u*t)**2+(b-v*t)**2
            if e>largest:largest=e;best=k
        if best:keep.add(best);stack.extend([(i,best),(best,j)])
    return [p[i] for i in sorted(keep)]
def encode(pts):
    out=[];last=[0,0]
    for pair in pts:
        for j,v in enumerate(pair):
            value=round(v*10000)
            diff=value-last[j];last[j]=value
            n=(diff<<1)^(diff>>31)
            while n>=32:out.append(chr((n&31)+95));n>>=5
            out.append(chr(n+63))
    return ''.join(out)
def bbox(p):
    xx,yy=zip(*p);return (min(xx),min(yy),max(xx),max(yy))
def inside(box,r):
    x,y,X,Y=box
    return x<r[2] and X>r[0] and y<r[3] and Y>r[1]
china=(72,15,138,55)
gx=(100,15,119,32)
def paths(name):
    for f,parts in read(name):
        for p in parts:
            box=bbox(p)
            near=inside(box,gx)
            eps=.003 if near else .024
            if name=='roads':
                if not inside(box,china) or (not near and int(f('scalerank') or 10)>6) or f('type')=='Ferry':continue
                eps=.004 if near else .025
            if name in ('lakes','rivers_lake_centerlines') and not near and int(f('scalerank') or 1)>5:continue
            if name=='land' and max(box[2]-box[0],box[3]-box[1])<eps*1.5:continue
            q=simplify(p,eps)
            if len(q)<(4 if name in ('lakes','land') else 2):continue
            yield encode(q)
def areas():
    for f,parts in read('admin_1_states_provinces'):
        name=f('name_zh') or f('name')
        country=f('adm0_a3')
        if not name:continue
        near=country in ('CHN','HKG','MAC','TWN')
        rings=[]
        for p in parts:
            q=simplify(p,.004 if near else .074)
            if len(q)<4 and len(parts)==1:q=simplify(p,.006)
            if len(q)>=4:rings.append(encode(q))
        if rings:yield [name,country,rings]
def cities():
    for f,pts in read('populated_places_simple'):
        x,y=pts[0][0]
        if f('adm0_a3')=='CHN':continue
        pop=int(f('pop_max') or 0)
        if pop>200000 or inside((x,y,x,y),gx):yield [f('name'),round(x,4),round(y,4),pop]
if __name__=='__main__':
    for key,vals in [('land',paths('land')),('water',paths('rivers_lake_centerlines')),('lakes',paths('lakes')),('roads',paths('roads')),('areas',areas()),('cities',cities())]:
        out=list(vals);txt=json.dumps(out,ensure_ascii=False,separators=(',',':'))
        print(key,len(out),len(txt),flush=True)
        (here/(key+'.json')).write_text(txt)
    route=json.loads(Path(sys.argv[2] if len(sys.argv)>2 else src/'triptrace-gz-full.json').read_text())['routes'][0]
    (here/'route.json').write_text(json.dumps({'distance':round(route['distance']),'line':encode(simplify(route['geometry']['coordinates'],.000025))}))
