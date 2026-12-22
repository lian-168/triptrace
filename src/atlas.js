// Latitude/longitude in WGS84. The same Natural Earth rings drive the sphere
// and planar views. Coordinates are delta encoded in units of 0.0001 degrees.
function decodeLine(str){
 const pts=[],xy=[0,0]
 let cursor=0
 while(cursor<str.length){
  for(let axis=0;axis<2;axis++){
   let v=0,shift=0,c
   do{c=str.charCodeAt(cursor++)-63;v|=(c&31)<<shift;shift+=5}while(c>=32)
   xy[axis]+=(v>>>1)^-(v&1)
  }
  pts.push([xy[0]*.0001,xy[1]*.0001])
 }
 return pts
}
function shape(code){
 const points=decodeLine(code),box=[180,90,-180,-90]
 for(const [x,y] of points){
  if(x<box[0])box[0]=x
  if(y<box[1])box[1]=y
  if(x>box[2])box[2]=x
  if(y>box[3])box[3]=y
 }
 return {points,box}
}
function trace(c,poly){
 let first=true
 for(const [x,y] of poly.points){
  if(first)c.moveTo(x,y)
  else c.lineTo(x,y)
  first=false
 }
}
const continents=geo.land.map(shape),lakes=geo.lakes.map(shape)
let atlasMask
function makeAtlas(){
 if(atlasMask)return atlasMask
 const el=document.createElement('canvas')
 el.width=4096;el.height=2048
 const c=el.getContext('2d')
 c.fillStyle='#000';c.fillRect(0,0,4096,2048)
 c.translate(2048,1024);c.scale(4096/360,-4096/360)
 for(const [list,color] of [[continents,'#fff'],[lakes,'#000']]){
  c.fillStyle=color;c.beginPath()
  for(const poly of list){trace(c,poly);c.closePath()}
  c.fill('nonzero')
 }
 atlasMask=el
 return el
}
const shortRegion=s=>s.replace(/(壮族自治区|维吾尔自治区|回族自治区|自治区|特别行政区|省|市)$/,'')
let admin
function areas(){
 return admin??=geo.areas.map(([name,country,lines],key)=>({key,name:country==='CHN'?shortRegion(name):name,country,polys:lines.map(shape)}))
}
function contains(poly,x,y){
 const {points,box}=poly
 if(x<box[0]||x>box[2]||y<box[1]||y>box[3])return false
 let inside=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[u,v]=points[j]
  if((b>y)!==(v>y)&&x<(u-a)*(y-b)/(v-b)+a)inside=!inside
 }
 return inside
}
const located=p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.abs(p.x)<=180&&Math.abs(p.y)<=90
const regionCache=new Map()
function areaFor(p){
 if(!located(p))return null
 const key=p.x+','+p.y
 if(regionCache.has(key))return regionCache.get(key)
 let area=areas().find(r=>r.polys.reduce((inside,poly)=>contains(poly,p.x,p.y)?!inside:inside,false))
 // Outside an administrative polygon, e.g. over water, show the coordinate
 // rather than silently attaching the photograph to the nearest province.
 if(!area)area={key:'geo'+key,name:p.name&&p.name!=='未定位'?p.name:p.y.toFixed(2)+'°, '+p.x.toFixed(2)+'°',polys:[]}
 regionCache.set(key,area)
 return area
}
function random(seed=7534){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
