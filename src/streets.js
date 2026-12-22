// Lightweight renderer for the OpenMapTiles layers used by TripTrace.
// Decode only visible MVT tiles on opt-in. No prefetch or bulk downloads.
const utf=new TextDecoder()
class Reader{
 constructor(bytes){this.b=bytes;this.i=0}
 uint(){
  let value=0
  for(let pow=1;this.i<this.b.length&&pow<2**70;pow*=128){
   const n=this.b[this.i++];value+=(n&127)*pow
   if(n<128)return value
  }
  throw Error('Bad varint')
 }
 signed(){const x=this.uint();return x&1?-(x+1)/2:x/2}
 fields(f){
  while(this.i<this.b.length){
   const t=this.uint(),wire=t&7
   if(!wire)f(t>>3,this.uint())
   else if(wire===2){const n=this.uint(),end=this.i+n;if(end>this.b.length)throw Error('Bad length');f(t>>3,this.b.subarray(this.i,end));this.i=end}
   else if(wire===5)this.i+=4
   else if(wire===1)this.i+=8
   else throw Error('Invalid tile')
  }
 }
}
function decodeTile(buf){
 const paths={},names=[]
 new Reader(new Uint8Array(buf)).fields((tag,layer)=>{
  if(tag!==3)return
  let name,extent=4096
  const features=[],keys=[],values=[]
  new Reader(layer).fields((k,v)=>{
   if(k===1)name=utf.decode(v)
   if(k===2)features.push(v)
   if(k===3)keys.push(utf.decode(v))
   if(k===4){
    let val
    new Reader(v).fields((a,b)=>{val=a===1?utf.decode(b):b})
    values.push(val)
   }
   if(k===5)extent=v
  })
  if(!['water','waterway','landcover','landuse','transportation','transportation_name','building','place','poi','park','boundary'].includes(name))return
  for(const f of features){
   let geom,type
   const props=Object.create(null)
   new Reader(f).fields((k,v)=>{
    if(k===2){const tags=new Reader(v);while(tags.i<v.length)props[keys[tags.uint()]]=values[tags.uint()]}
    if(k===3)type=v
    if(k===4)geom=v
   })
   let style=name,cl=props.class
   if(name==='landcover')style=cl==='wood'?'forest':'green'
   if(name==='landuse')style=['residential','commercial','industrial','retail'].includes(cl)?'city':'green'
   if(name==='transportation')style=['motorway','trunk','primary'].includes(cl)?'major':['secondary','tertiary'].includes(cl)?'road':cl==='rail'?'rail':'lane'
   if(name==='boundary'&&props.admin_level>10)continue
   if(!geom)continue
   const text=['place','transportation_name','poi'].includes(name)
   const title=props['name:zh-Hans']||props['name:zh']||props.name
   if(text&&!title)continue
   const path=text?null:(paths[style]??=new Path2D()),r=new Reader(geom),unit=512/extent
   let x=0,y=0,points=[]
   while(r.i<geom.length){
    const cmd=r.uint(),op=cmd&7,count=cmd>>>3
    if(op===7){path?.closePath();continue}
    if(op!==1&&op!==2)break
    for(let j=0;j<count;j++){
     x+=r.signed();y+=r.signed()
     if(text)points.push([x*unit,y*unit])
     else if(op===1)path.moveTo(x*unit,y*unit)
     else path.lineTo(x*unit,y*unit)
    }
   }
   if(text&&points.length){
    const [u,v]=points[Math.floor(points.length/2)]
    if(u>=0&&u<512&&v>=0&&v<512)names.push([title,u,v,name==='place'?(props.rank||5):name==='poi'?40:26,cl])
   }
  }
 })
 return {paths,names}
}
const tileCache=new Map()
function createTileLayer(refresh,fail){
const pendingTiles=new Map()
let tileRefresh,visibleKeys=new Set(),tileTodo=[]
function nextTile(){
 while(pendingTiles.size<4&&tileTodo.length){
  const id=tileTodo.shift()
  if(!visibleKeys.has(id)||pendingTiles.has(id)||tileCache.has(id))continue
  const job=new AbortController()
  pendingTiles.set(id,job)
  const timer=setTimeout(()=>job.abort(),14000)
  fetch('https://tiles.openfreemap.org/planet/latest/'+id+'.pbf',{signal:job.signal}).then(res=>{
   if(!res.ok)throw Error('tile '+res.status)
   return res.arrayBuffer()
  }).then(bytes=>{
   const tile=decodeTile(bytes)
   if(tileCache.size>=56){
    const item=[...tileCache.keys()].find(k=>!visibleKeys.has(k))
    if(item)tileCache.delete(item)
   }
   tileCache.set(id,tile);refresh()
  }).catch(()=>{
   if(visibleKeys.has(id)&&pendingTiles.get(id)===job){
    stopTiles();fail()
   }
  }).finally(()=>{clearTimeout(timer);if(pendingTiles.get(id)===job)pendingTiles.delete(id);nextTile()})
 }
}
function stopTiles(){
 clearTimeout(tileRefresh);visibleKeys.clear();tileTodo=[]
 for(const job of pendingTiles.values())job.abort()
 pendingTiles.clear()
}
function paintTiles(flat,canvas,status){
 const z=clamp(Math.round(Math.log2(360*flat.scale/512)),1,14)
 const n=2**z,size=flat.scale*360/n
 const left=w/2-(flat.x+180)*flat.scale,top=h/2-(180-merc(flat.y))*flat.scale
 const g=canvas.getContext('2d'),dark=state.dark
 const c=dark?{ground:'#23435b',city:'#304e66',green:'#255467',forest:'#225865',water:'#102c48',building:'#46667b',road:'#597d8f',edge:'#183c52',major:'#93b9b8',ink:'#e7f7fa',highlight:'#12293d'}:
 {ground:'#e3eacb',city:'#e7e3d3',green:'#c8deb3',forest:'#a1c798',water:'#76c4d8',building:'#d5cdb8',road:'#fffef3',edge:'#b5bda9',major:'#fff4c3',ink:'#36595b',highlight:'#fffef6'}
 g.setTransform(canvas.width/w,0,0,canvas.height/h,0,0)
 g.fillStyle=c.ground;g.fillRect(0,0,w,h)
 const keys=new Set(),names=[]
 for(let j=max(0,Math.floor(-top/size));j<min(n,Math.ceil((h-top)/size));j++){
  for(let i=Math.floor(-left/size);i<Math.ceil((w-left)/size);i++){
   const id=z+'/'+((i%n+n)%n)+'/'+j,tx=left+size*i,ty=top+size*j
   keys.add(id)
   const tile=tileCache.get(id)
   if(!tile)continue
   g.save();g.translate(tx,ty);g.scale(size/512,size/512)
   g.beginPath();g.rect(-.25,-.25,512.5,512.5);g.clip()
   const fill=(key,color)=>{if(tile.paths[key]){g.fillStyle=color;g.fill(tile.paths[key])}}
   const line=(key,color,weight)=>{if(tile.paths[key]){g.strokeStyle=color;g.lineWidth=weight*512/size;g.stroke(tile.paths[key])}}
   fill('green',c.green);fill('park',c.green);fill('forest',c.forest);fill('city',c.city);fill('building',c.building)
   fill('water',c.water);line('waterway',c.water,1.8)
   g.setLineDash([5,4]);line('boundary',c.ink+'88',1);line('rail',c.ink+'88',1);g.setLineDash([])
   g.lineJoin='round'
   const f=clamp((z-7)/5+.5,.6,2)
   for(const [key,width] of [['lane',1.4],['road',2.6],['major',3.8]]){line(key,c.edge,width*f+1);line(key,key==='major'?c.major:c.road,width*f)}
   g.restore()
   for(const [name,u,v,rank,kind] of tile.names)names.push([name,tx+u*size/512,ty+v*size/512,rank,kind])
  }
 }
 visibleKeys=keys
 status.hidden=flat.flight!=null||[...keys].every(id=>tileCache.has(id))
 for(const [id,job] of pendingTiles)if(!keys.has(id)){pendingTiles.delete(id);job.abort()}
 const drawn=[],used=new Set()
 if(typeof placeLabels==='function')for(const [name,x,y,rank] of placeLabels(flat)){
  const [px,py]=transform(flat).project(x,y)
  names.push([name,px,py,rank])
 }
 for(const [title,x,y,r,kind] of names.sort((a,b)=>a[3]-b[3])){
  if(z<14&&r===40)continue
  if(x<-15||x>w+15||y<0||y>h||used.has(title)||title.length>24)continue
  if(drawn.some(([u,v,dx])=>abs(x-u)<dx+title.length*5&&abs(y-v)<28))continue
  used.add(title);drawn.push([x,y,title.length*6])
  g.textAlign='center';g.font=(r<20?'600 15px':r===26?'500 13px':'12px')+' sans-serif'
  g.strokeStyle=c.highlight;g.lineWidth=3;g.strokeText(title,x,y)
  g.fillStyle=c.ink;g.fillText(title,x,y)
 }
 clearTimeout(tileRefresh)
 if(!flat.flight){
  tileTodo=[...keys].filter(id=>!tileCache.has(id)&&!pendingTiles.has(id))
  tileRefresh=setTimeout(nextTile,95)
 }
}

 return {paint:paintTiles,stop:stopTiles}
}
const mapTiles=createTileLayer(()=>markDirty(),()=>{
 if(!flat.online)return
 setTiles(false);notice('街道图不可用，已恢复离线地形图')
})
function stopTiles(){mapTiles.stop();$('mapStatus').hidden=true}
function paintTiles(){
 if(flat.flight&&localOnline){$('mapStatus').hidden=true;paintBase(flat);return}
 mapTiles.paint(flat,$('mapBase'),$('mapStatus'))}
