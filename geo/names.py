"""Build a compact offline Chinese name index from GeoNames CN.zip, CC BY 4.0.
Coordinates are representative points, not boundary polygons or inferred addresses.
Run python3 geo/names.py /path/to/CN.zip to regenerate geo/names.json.
"""
from pathlib import Path
import sys,zipfile,re,json,collections
z=zipfile.ZipFile(sys.argv[1])
records=[];cities={};seats={};districts={}
for line in z.open('CN.txt'):
    fields=line.decode().strip('\n').split('\t')
    kind=fields[7];city=fields[11];district=fields[12]
    if kind not in ('ADM2','ADM3','ADM4','PPLA4','PPLA3','PPLA2','PPLA','PPLC','PPLX','PPL'):continue
    x,y=float(fields[5]),float(fields[4])
    if not(73<x<136 and 17<y<55):continue
    names=[n for n in fields[3].split(',') if re.match('^[一-龥]{2,19}$',n)]
    if kind in ('PPLA2','PPLA','PPLC') and city:
        seats[city]=(x,y)
    if kind=='ADM2':
        name=next((n for n in names if n.endswith(('市','自治州','地区','盟'))),None)
        if name and city:cities[city]=name
    if kind=='ADM3':
        name=next((n for n in names if n.endswith(('区','县','市','旗'))),None)
        if name:
            if district:districts[district]=name
            records.append((name,x,y,2,city,''))
    if kind in ('ADM4','PPLA4','PPLA3','PPLX','PPL'):
        name=next((n for n in names if n.endswith('街道')),None)
        if not name and kind in ('ADM4','PPLA4'):
            name=next((n for n in names if n.endswith(('镇','乡','苏木'))),None)
        if name:records.append((name,x,y,3,city,district))
out=[];seen=set()
for key,name in cities.items():
    if key in seats:
        x,y=seats[key];out.append([name,x,y,1,''])
for name,x,y,level,city,district in records:
    path=cities.get(city,'')+districts.get(district,'')+name
    k=(path,round(x*10),round(y*10))
    if k in seen:continue
    seen.add(k)
    out.append([name,x,y,level,path if name!=path else ''])
print(collections.Counter(x[3] for x in out))
print([a for a in out if a[0] in ('天河区','五山街道','广州市','象山区','桂林市')])
Path(__file__).with_name('names.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':')))
