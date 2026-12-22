const sample={title:'广州一日漫游',city:'广州',demo:true,id:'demo',places:[
 ['沙面岛','沙面大街','09:00',113.23943,23.10976,'荔湾区 · 沙面大街','Guangzhou_Shamian_2012.11.15_10-02-58.jpg','Zhangzhugang','by-sa/3.0'],
 ['陈家祠','岭南建筑','11:00',113.2405,23.129758,'荔湾区 · 中山七路','Guangzhou_Chen_Clan_Ancestral_Hall.jpg','钉钉','by-sa/4.0'],
 ['越秀公园','五羊石像','15:00',113.2575,23.1407,'越秀区 · 越秀公园','Five_Rams_Statue.jpg','Chinatravelsavvy','by-sa/3.0'],
 ['广州塔','珠江夜色','19:30',113.319147,23.1092,'海珠区 · 阅江西路','Canton_Tower_at_night_Guangzhou_2024_dllu.jpg','Daniel Lu (dllu)','by-sa/4.0']
].map(([name,label,date,x,y,demoAddress,file,by,lic])=>({name,label,date,x,y,demoAddress,by,lic,file,photo:photos[file]})),
road:{points:decodeLine(geo.route.line),distance:geo.route.distance}}
const themes=[{name:'云海之境',icon:'sun',light:'#fff5b6',spark:'#ffffe6',path:'#ffc358'},{name:'星夜之境',icon:'moon',light:'#ffdf96',spark:'#bdfbff',path:'#ffa233'}]

// The original photo remains the cover, so single-photo records need no migration.
const visitLimit=6
const photosAt=p=>[p,...(p.extras||[])]
const photoCount=places=>places.reduce((n,p)=>n+1+(p.extras?.length||0),0)
sample.places[0].extras=[
 ['沙面教堂','Shamian_Church_of_Our_Lady_of_Lourdes_Chapel_20221223-A.jpg','善行者无疆','by/2.5'],
 ['沙面公园','GZ_ShaMian_Park_1.jpg','ShaMianRen','by-sa/2.5'],
 ['岛上漫步','Guangzhou_Shamian_2012.11.15_09-51-26.jpg','Zhangzhugang','by-sa/3.0'],
 ['街角拾影','Shamian_Island,_Guangzhou_(5928582517).jpg','Eduardo M. C.','by/2.0'],
 ['沙面印象','Guangzhou_Shamian_2012.11.15_10-13-46.jpg','Zhangzhugang','by-sa/3.0']
].map(([label,file,by,lic])=>({photo:photos[file],label,file,by,lic}))

const byTime=(a,b)=>(a.taken||'z').localeCompare(b.taken||'z')
function photoData({photo,label,taken}){return {photo,label,taken}}
function setPhotos(place,items){
 const [cover,...others]=items
 Object.assign(place,photoData(cover))
 place.extras=others.map(photoData)
}
function visitDay(place){return place.taken?.slice(0,10)||''}
function sameVisit(a,b){
 if(!a||!located(a)||!located(b)||visitDay(a)!==visitDay(b))return false
 if(a.x!==b.x||a.y!==b.y)return false
 if(a.address&&b.address&&a.address!==b.address)return false
 return !a.name||!b.name||a.name===b.name||a.name==='未定位'||b.name==='未定位'
}
// Merge consecutive identical stops only, never across routes or a return visit.
function groupVisits(places){
 const result=[]
 const normalized=places.map(p=>{
  const copy={...p}
  if(p.extras?.length)setPhotos(copy,photosAt(p).sort(byTime))
  return copy
 })
 for(const p of normalized.sort(byTime)){
  const prev=result.at(-1)
  if(sameVisit(prev,p)){
   const items=[...photosAt(prev),...photosAt(p)].sort(byTime)
   if(items.length>visitLimit)return {overflow:p}
   setPhotos(prev,items)
  }else result.push({...p})
 }
 return {places:result}
}
