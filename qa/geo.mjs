import fs from 'node:fs'
import assert from 'node:assert/strict'
const code=name=>fs.readFileSync('src/'+name+'.js','utf8')
const geo=Object.fromEntries(['land','lakes','areas','route'].map(k=>[k,JSON.parse(fs.readFileSync('geo/'+k+'.json'))]))
const {areaFor,meta,sample,centre,transform,merc}=new Function('geo','photos',`
const {min,max,hypot,sin,cos,abs,PI}=Math,rad=PI/180,w=1380,h=825,clamp=(x,a=0,b=1)=>min(b,max(a,x))
${code('atlas')}
${code('trips')}
${code('collection').split('async function readPhoto')[0]}
${code('cartography').split('const wrap=')[1].split('const reliefImage')[0].replace(/^/,'const wrap=')}
${code('cartography').split('function baseScale')[1].split('function paintBase')[0].replace(/^/,'function baseScale')}
${code('map').split('function moveMap')[0]}
return {areaFor,meta:jpegMeta,sample,centre:centreFit,transform,merc}
`)(geo,{})
// Synthetic TIFF payload in JPEG APP1. Both byte orders and hemispheres.
function exif(le,south){
 const buf=new ArrayBuffer(224),d=new DataView(buf),bytes=new Uint8Array(buf)
 d.setUint16(0,0xffd8);d.setUint16(2,0xffe1);d.setUint16(4,218);d.setUint32(6,0x45786966)
 const u16=(i,v)=>d.setUint16(12+i,v,le),u32=(i,v)=>d.setUint32(12+i,v,le)
 const entry=(i,k,t,n,v)=>{u16(i,k);u16(i+2,t);u32(i+4,n);u32(i+8,v)}
 u16(0,le?0x4949:0x4d4d);u16(2,42);u32(4,8)
 u16(8,2);entry(10,34665,4,1,38);entry(22,34853,4,1,56)
 u16(38,1);entry(40,36867,2,20,110);u16(56,4)
 entry(58,1,2,2,0);bytes[78]=south?83:78;entry(70,2,5,3,130)
 entry(82,3,2,2,0);bytes[102]=south?87:69;entry(94,4,5,3,154)
 bytes.set(new TextEncoder().encode('2023:05:02 18:07:39'),122)
 ;[25,16,8,110,17,44].forEach((v,i)=>{u32(130+8*i,v);u32(134+8*i,1)})
 return buf
}
for(const le of [true,false])for(const neg of [true,false]){
 const p=meta(exif(le,neg)),sign=neg?-1:1
 assert.equal(p.taken,'2023-05-02 18:07:39')
 assert(Math.abs(p.x-sign*(110+17/60+44/3600))<1e-7)
 assert(Math.abs(p.y-sign*(25+16/60+8/3600))<1e-7)
 if(!neg)assert.equal(areaFor(p).name,'广西')
}
assert.deepEqual(meta(new ArrayBuffer(8)),{})
assert.equal(areaFor({}),null)
assert.equal(areaFor({x:113.26,y:23.13}).name,'广东')
assert(sample.road.points.length>120&&sample.road.distance>19000&&sample.road.distance<22000)
for(const p of sample.places){
 assert.equal(areaFor(p).name,'广东')
 assert(p.x>113.23&&p.x<113.33&&p.y>23.10&&p.y<23.15)
 assert(fs.statSync('photos/'+p.file).size>10000)
 const delta=Math.min(...sample.road.points.map(([x,y])=>Math.hypot(x-p.x,y-p.y)))
 assert(delta<.001,'Road endpoint far from '+p.name+' '+delta)
}
for(const online of [false,true]){
 const view=transform({...centre(sample.places),online})
 for(const p of sample.places){
  const [x,y]=view.unproject(...view.project(p.x,p.y))
  assert(Math.abs(p.x-x)<1e-7&&Math.abs(p.y-y)<1e-7)
 }
}
assert(Math.abs(centre([{x:179,y:35},{x:-179,y:32}]).x)===180)
console.log('Passed EXIF, WGS84, admin regions, projections, antimeridian, sample road and photo coordinates.')
