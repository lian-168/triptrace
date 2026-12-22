// All locations use WGS84. Reference points are never assigned without confirmation.
// Online map by default on the local preview server. The local preview build also works directly from disk.
const localOnline=typeof location!=='undefined'&&(location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname))
const placeIndex=geo.names||[]
const nameCells=new Map()
for(const item of placeIndex){
 const key=Math.floor(item[1])*180+Math.floor(item[2])
 if(!nameCells.has(key))nameCells.set(key,[])
 nameCells.get(key).push(item)
}
function placeLabels(view){
 const result=[],level=view.scale<140?1:view.scale<1000?2:3
 if(view.scale<28||view.y<14||view.y>57||view.x<68||view.x>141)return result
 const dx=w/view.scale/2,dy=h/view.scale/2
 for(let i=Math.floor(view.x-dx);i<=view.x+dx;i++)
  for(let j=Math.floor(view.y-dy);j<=view.y+dy;j++)
   for(const [name,x,y,l] of nameCells.get(i*180+j)||[]){
    if(l>level||abs(x-view.x)>dx||abs(y-view.y)>dy)continue
    result.push([name,x,y,l*4])
   }
 return result.sort((a,b)=>a[3]-b[3])
}
function searchText(s){return s.normalize('NFKC').toLowerCase().replace(/[\s,，·、/]+/g,'')}
const searchEntries=[...geoNames,...geo.cities].map(([name,x,y])=>({name,x,y,address:name,level:1,local:true,key:searchText(name)}))
for(const [name,x,y,level,path] of placeIndex){
 const address=path||name
 searchEntries.push({name,x,y,address,level,local:true,key:searchText(address)})
}
function offlinePlaces(text){
 const q=searchText(text).replace(/^(.+?省|广西壮族自治区|新疆维吾尔自治区|宁夏回族自治区|内蒙古自治区|西藏自治区)/,'')
 if(!q)return []
 const results=[]
 const aliases=[...new Set([q,q.replace(/(.+)市$/,'$1'),q.replace(/(.+?市).+?[区县](?=.+街道$)/,'$1')])]
 for(const p of searchEntries){
  if(!aliases.some(k=>p.key.includes(k)))continue
  const score=p.key===q?0:p.name===q?1:p.key.endsWith(q)?2:p.level+3
  results.push([score,p])
 }
 return results.sort((a,b)=>a[0]-b[0]).slice(0,7).map(a=>a[1])
}
function splitAddress(s){
 return s.normalize('NFKC').trim().replace(/[,，、]/g,' ')
  .replace(/(自治区|特别行政区|自治州|省|市|区|县|街道|镇|乡)(?=[\u3400-\u9fff0-9])/g,'$1 ')
  .replace(/(大道|路|街|巷)(?=\d)/g,'$1 ').replace(/(\d+)号/g,'$1').replace(/\s+/g,' ').trim()
}
function decodeFeature(f){
 const [x,y]=f.geometry?.coordinates||[],p=f.properties||{}
 if(!located({x,y}))return null
 const address=[...new Set([p.countrycode==='CN'?'':p.country,p.state,p.county,p.city,p.district,p.locality,p.street,p.housenumber,p.name].filter(Boolean))].join(' · ')
 if(!address)return null
 const level=['state','county','city'].includes(p.type)?1:['district','locality'].includes(p.type)?2:3
 const precision=p.housenumber?'门牌候选':p.type==='street'?'道路附近':level===1?'城市或地区':level===2?'区县或片区':'地点候选'
 return {name:p.name||p.street||p.city||address,x,y,address,level,precision,city:p.city}
}
// Context is a ranking hint only. Never use the route title as a location or send it to the provider.
const cityIndex=new Map()
for(const [name,x,y,level] of [...placeIndex,...geoNames]){
 if(level!==undefined&&level!==1)continue
 if(!name.endsWith('市')&&level===1)continue
 const key=name.replace(/市$/,'')
 if(key.length>=2&&!cityIndex.has(key))cityIndex.set(key,{key,x,y})
}
const cityTerms=[...cityIndex.values()].sort((a,b)=>b.key.length-a.key.length)
function cityInText(value,asAddress=false){
 const text=searchText(value)
 if(!text)return null
 const found=[]
 for(const city of cityTerms){
  const at=text.indexOf(city.key)
  if(at<0||found.some(hit=>at>=hit.start&&at<hit.end))continue
  const rest=text.slice(at+city.key.length)
  // 北京路、上海街、南京东路 are street names, not city declarations.
  if(/^(?:[一二三四五六七八九十0-9东南西北中]*(?:路|街|巷|弄|大道|大街|道|胡同))/.test(rest))continue
  if(asAddress&&at>0&&!/省$|自治区$/.test(text.slice(0,at)))continue
  if(asAddress&&!rest)continue
  found.push({start:at,end:at+city.key.length,city})
 }
 return found.length===1?found[0].city:null
}
function addressContext(query,title){
 const explicit=/https?:\/\//i.test(query)?null:cityInText(query,true)
 const city=explicit||cityInText(title)
 return {city,fromTitle:!!city&&!explicit}
}
// AMap supplies GCJ-02. Approximate inversion, applied only to explicitly identified mainland AMap data.
function fromAMap(lon,lat){
 if(!located({x:lon,y:lat})||lon<73||lon>136||lat<17||lat>55)return null
 function displacement(a,b){
  const x=a-105,y=b-35,pi=Math.PI,s=v=>Math.sin(v*pi)
  const wave=(20*s(6*x)+20*s(2*x))*2/3
  const dy=-100+2*x+3*y+.2*y*y+.1*x*y+.2*Math.sqrt(Math.abs(x))+wave+
    (20*s(y)+40*s(y/3)+160*s(y/12)+320*s(y/30))*2/3
  const dx=300+x+2*y+.1*x*x+.1*x*y+.1*Math.sqrt(Math.abs(x))+wave+
    (20*s(x)+40*s(x/3)+150*s(x/12)+300*s(x/30))*2/3
  const angle=b*pi/180,e=.006693421622965943,R=6378245,m=1-e*Math.sin(angle)**2
  return [dx*180*Math.sqrt(m)/(R*Math.cos(angle)*pi),dy*180*m**1.5/(R*(1-e)*pi)]
 }
 let x=lon,y=lat
 for(let i=0;i<4;i++){
  const [dx,dy]=displacement(x,y)
  x=lon-dx;y=lat-dy
 }
 return {x:+x.toFixed(6),y:+y.toFixed(6)}
}
function amapLink(text,city){
 const params=new URLSearchParams({keyword:text,src:'TripTrace',callnative:'0'})
 if(city)params.set('city',city.key+'市')
 return 'https://uri.amap.com/search?'+params
}
function amapPoint(value){
 // Do not follow short links or send arbitrary pasted URLs to a geocoder.
 try{
  const u=new URL(value.match(/https?:\/\/[^\s]+/i)?.[0])
  if(!/(^|\.)(?:amap|gaode)\.com$/i.test(u.hostname))return null
  const a=u.searchParams
  const raw=a.get('position')||a.get('location')||a.get('lnglat')||a.get('markers')||a.get('q')||''
  const m=raw.match(/^(\d{2,3}\.\d+),(\d{2}\.\d+)(?:,|$)/)
  if(!m)return null
  const pos=fromAMap(+m[1],+m[2])
  if(!pos)return null
  const name=(a.get('name')||a.get('poiname')||raw.split(',')[2]||'高德标记').slice(0,60)
  return {...pos,name,address:name,precision:'高德链接',level:3,local:true}
 }catch{return null}
}
function amapPlace(p){
 const [a,b]=p.location.split(',').map(Number)
 const pos=fromAMap(a,b)
 if(!pos||!p.name)return null
 const address=[...new Set([p.province,p.city,p.district,p.address,p.name].filter(Boolean))].join(' · ')
 return {...pos,name:p.name,address,city:p.city,precision:'高德地图',level:3,amap:true}
}
const localServer=localOnline&&location.protocol!=='file:'
let apiAvailable=localServer&&!!document.querySelector('meta[name="triptrace-map"][content="amap"]')
const sourceHint=apiAvailable?'高德地图与 Photon':'Photon'
async function amapResults(text,city,signal){
 if(!localServer||!apiAvailable)return []
 const params=new URLSearchParams({q:text,city:city?city.key+'市':''})
 const r=await fetch('/api/places?'+params,{headers:{'X-TripTrace-Search':'1'},signal,referrerPolicy:'no-referrer'})
 if(r.status===404){apiAvailable=false;return []}
 if(!r.ok)throw Error('amap')
 const data=await r.json()
 return (data.places||[]).map(amapPlace).filter(Boolean)
}
// Local travel landmarks, WGS84. Street references never claim building accuracy.
const landmarks=[
 ['北京路步行街','越秀区北京路步行街',113.263706,23.125697,'步行街参考点','北京路商业步行街'],
 // Both addresses share a block-level reference point. Keep the precision visible after selection.
 ['敬梓里文创社区（一期）','荔湾区中山七路敬梓里2号',113.2471,23.1292,'街区参考','敬梓里一期|敬梓里1期|敬梓里文创社区1期|敬梓里2号|JING一期|高第坊敬梓里2号',true],
 ['敬梓里文创社区（二期）','荔湾区中山七路68-1号',113.2471,23.1292,'街区参考','敬梓里二期|敬梓里2期|敬梓里文创社区2期|敬梓里68-1号|JING二期',true],
 ['陈家祠','荔湾区陈氏书院',113.2405,23.129758,'地标参考','陈家祠堂|广东民间工艺博物馆'],
 ['广州塔','海珠区广州塔',113.319147,23.1092,'地标参考','小蛮腰|Canton Tower'],
 ['大佛寺','越秀区惠新中街21号',113.26278,23.12472,'地标参考','大佛古寺|广州大佛寺'],
 ['石室圣心大教堂','越秀区石室圣心大教堂',113.254833,23.117317,'地标参考','圣心教堂|石室教堂'],
 ['沙面展览馆','荔湾区沙面大街61号',113.237516,23.109645,'地标参考'],
 ['沙面岛','荔湾区沙面街道',113.243,23.1099,'街区参考'],
 ...[
  ['永庆坊','荔湾区恩宁路99号',113.237495,23.114821],
  ['粤剧艺术博物馆剧院','荔湾区恩宁路127号',113.238075,23.115975],
  ['上下九步行街','荔湾区上下九步行街',113.246848,23.114017],
  ['西华路','荔湾区西华路',113.242903,23.134132],
  ['彩虹桥','荔湾区西华路115号',113.244597,23.133399],
  ['荔湾湖公园','荔湾区荔湾湖公园',113.231472,23.121297],
  ['庙前西街','越秀区东山口庙前西街',113.293016,23.121924],
  ['西门口广场','荔湾区中山七路52-60号',113.252878,23.125793]
 ].map(([name,address,a,b])=>{const {x,y}=fromAMap(a,b);return [name,address,x,y,'地点参考']})
].map(([name,address,x,y,precision,aliases='',review=false])=>({
 name,address:'广东省广州市'+address,x,y,precision,aliases,review,city:'广州市',level:3,local:true
}))

function streetQuery(text,city){
 const key=searchText(text).replace(/^(.+?省|广西壮族自治区|新疆维吾尔自治区|宁夏回族自治区|内蒙古自治区|西藏自治区)/,'')
 if(!city||!key.startsWith(city.key))return key
 const rest=key.slice(city.key.length).replace(/^市/,'')
 return rest.length>=2&&!/^(?:[一二三四五六七八九十0-9东南西北中]*(?:路|街|巷|弄|大道|大街|道|胡同))/.test(rest)?rest:key
}
function cityMatch(p,city){
 if(!city)return true
 const address=searchText(p.address||'')
 const local=city.key+'市'
 if(typeof p.city==='string'&&p.city.endsWith('市'))return p.city===local
 if(address.includes(local))return true
 if(cityTerms.some(c=>c.key!==city.key&&address.includes(c.key+'市')))return false
 // A small proximity fallback for records missing administrative fields.
 return Math.hypot((p.x-city.x)*Math.cos(city.y*Math.PI/180),p.y-city.y)<.26
}
function matchScore(p,query,city){
 if(!located(p)||!p.name||!p.address||!cityMatch(p,city))return 0
 const norm=s=>searchText(s).replace(/[（）()【】·.,。]/g,'')
 const key=norm(streetQuery(query,city))
 if(!key)return 0
 const name=norm(p.name),addr=norm(p.address)
 const aliases=(p.aliases||'').split('|').filter(Boolean).map(norm)
 const terms=[name,...aliases]
 if(terms.includes(key))return 70
 if(terms.some(t=>t.startsWith(key)))return 55
 if(terms.some(t=>t.includes(key)))return 42
 if(addr.includes(key)||norm(addr+name).includes(key))return 35
 // Accept intervening street/administrative names, but require the full specific term.
 const parts=splitAddress(key).split(' ').filter(Boolean)
 if(parts.length>=2&&parts.every(a=>addr.includes(a)||name.includes(a)))return 28
 return 0
}
// Reuse only labels on maps already viewed by this user. No background tile downloads.
function visibleMapPlaces(key){
 const out=[]
 if(typeof tileCache==='undefined'||key.length<2)return out
 const seen=new Set()
 for(const [id,tile] of tileCache){
  const [z,col,row]=id.split('/').map(Number)
  if(z<12)continue
  const n=2**z
  for(const [name,u,v,kind] of tile.names){
   if((kind!==40&&kind!==26)||!name.includes(key)||seen.has(name+id))continue
   const x=360*(col+u/512)/n-180
   const y=Math.atan(Math.sinh(Math.PI*(1-2*(row+v/512)/n)))*180/Math.PI
   seen.add(name+id)
   out.push({name,address:name+' · '+y.toFixed(4)+'°N '+x.toFixed(4)+'°E',x,y,level:3,local:true,precision:'地图标注',review:true})
  }
 }
 return out
}
function selectedAddress(place){
 // Tile labels include display-only coordinates in the suggestion subtitle.
 return place.precision==='地图标注'&&place.address.includes('°')?place.name:place.address
}
function rankedPlaces(text,city,prior=[],online=[]){
 if(/https?:\/\//i.test(text)){
  const point=amapPoint(text)
  return point?[point]:[]
 }
 const rows=[]
 function add(p,weight){
  const n=matchScore(p,text,city)
  if(n)rows.push({p,score:n+weight})
 }
 for(const p of prior)if(p.address&&located(p))add({...p,name:p.name||p.address,level:3,local:true,precision:p.locationSource==='街区参考'?p.locationSource:'本次旅行已选'},45)
 if(typeof drafts!=='undefined')for(const trip of drafts.values()){
  for(const p of trip.places)if(p.address&&located(p))add({name:p.name||p.address,address:p.address,x:p.x,y:p.y,level:3,local:true,precision:p.locationSource==='街区参考'?p.locationSource:'历史打卡'},22)
 }
 for(const p of visibleMapPlaces(streetQuery(text,city)))add(p,2)
 for(const p of landmarks)add(p,p.review?6:28)
 for(const p of online)add(p,p.amap?41:12)
 for(const p of offlinePlaces(text))add(p,0)
 if(city){
  const key=streetQuery(text,city)
  for(const p of searchEntries)if(p.key.startsWith(city.key+'市')&&p.key.includes(key))add(p,0)
 }
 const result=[]
 for(const {p} of rows.sort((a,b)=>b.score-a.score)){
  if(result.some(t=>t.address===p.address&&t.name===p.name||t.name===p.name&&Math.hypot(t.x-p.x,t.y-p.y)<.0015))continue
  result.push(p)
  if(result.length===8)break
 }
 return result
}

const lookupCache=new Map()
async function findAddress(text,signal,city=null){
 if(/https?:\/\//i.test(text))return []
 const q=splitAddress(text).replace(/^广西(?=.{2,5}市)/,'广西 ')
 if(!q)return []
 const cacheKey=(city?.key||'')+'|'+q
 if(lookupCache.has(cacheKey))return lookupCache.get(cacheKey)
 const search=async query=>{
  const params=new URLSearchParams({q:query,limit:'18'})
  if(city){
   params.set('lon',city.x);params.set('lat',city.y)
   params.set('zoom','11');params.set('location_bias_scale','0.15')
  }
  const res=await fetch('https://photon.komoot.io/api/?'+params,{signal,headers:{'Accept-Language':'zh-CN,zh;q=0.9'},referrerPolicy:'no-referrer'})
  if(!res.ok)throw Error('search')
  return (await res.json()).features.map(decodeFeature).filter(p=>p&&matchScore(p,text,city))
 }
 const [domestic,open]=await Promise.allSettled([amapResults(text,city,signal),search(q)])
 if(signal?.aborted)throw Error('cancelled')
 const am=domestic.status==='fulfilled'?domestic.value.filter(p=>matchScore(p,text,city)):[]
 let found=[...am,...(open.status==='fulfilled'?open.value:[])]
 if(!found.length&&open.status==='rejected')throw Error('offline')
 if(!found.length&&city&&!searchText(q).startsWith(city.key)){
  found=await search(city.key+'市 '+q)
 }
 if(!found.length&&domestic.status==='rejected')throw Error('amap')
 if(found.length){
  if(lookupCache.size>=80)lookupCache.delete(lookupCache.keys().next().value)
  lookupCache.set(cacheKey,found)
 }
 return found
}
const levelNames=['全程','市','区县','街道']
const levelScale=level=>[0,1350,6500,42000][level]*(w<700?.78:1)
function scaleLevel(scale){
 const factor=w<700?.78:1
 return scale>16000*factor?3:scale>3300*factor?2:scale>750*factor?1:0
}
function levelButtons(box,choose){
 box.replaceChildren()
 levelNames.forEach((label,i)=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=label;b.dataset.level=i;b.onclick=()=>choose(i)
  box.append(b)
 })
}
function markLevel(box,level){
 if(box.dataset.active===String(level))return
 box.dataset.active=level
 for(const b of box.children)b.setAttribute('aria-pressed',String(+b.dataset.level===level))
}
function chooseScale(level){
 if(onGlobe())$('card').hidden=true
 if(!level){
  if(inRoute()){skipAnimation();resetMap()}
  else aim(state.x,state.y,albumZoom())
  return
 }
 const run=()=>{
  const scale=levelScale(level)
  if(inRoute()){
   skipAnimation()
   const p=state.trip.places[state.selection]||state.trip.places.find(located)
   const at=located(p||{})?p:flat
   if(!flat.online)setTiles(true)
   const x=wrap(at.x+(state.selection>=0&&w>=700?min(135,w*.11):0)/scale)
   const y=invMerc(merc(at.y)+(w<700?-36:10)/scale)
   moveMap({x,y,scale,vertical:1},650);markDirty()
  }else{
   flat.enableAtDetail=true;syncAttribution()
   const first=flat.markers.find(m=>!m.b.hidden)?.p
   const p=state.radius*h<detailRadius()&&first?first:state
   aim(p.x,p.y,scale/(homeRadius()*h*rad*max(.17,cos(p.y*rad))))
   markDirty()
  }
 }
 if(flat.online)run()
 else allowStreets(run)
}
function allowStreets(run){
 if(localOnline){run();return}
 popup('查看街道地图','<p>从 OpenFreeMap 加载当前区域的街道、建筑和地名。服务方可获知浏览范围，不会收到照片或路线名称。</p><button class="gold" id="enableTiles">联网查看</button>')
 $('enableTiles').onclick=()=>{$('dialog').close();run()}
}

// A reverse result is only a nearby label and never changes a photo's coordinates.
async function nearbyAddress(p){
 popup('查看附近地址','<p>允许将这张照片的经纬度发送给 Photon，查询附近的城市、区县和街道？照片、时间和路线名不会发送。</p><button class="gold" id="reverseNow">按坐标查询</button>')
 $('reverseNow').onclick=async e=>{
  const btn=e.currentTarget
  btn.disabled=true;btn.textContent='查询中…'
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000)
  const close=()=>ctrl.abort()
  $('dialog').addEventListener('close',close,{once:true})
  try{
   const params=new URLSearchParams({lon:p.x,lat:p.y,limit:'3'})
   const response=await fetch('https://photon.komoot.io/reverse?'+params,{signal:ctrl.signal,headers:{'Accept-Language':'zh-CN,zh;q=0.9'},referrerPolicy:'no-referrer'})
   if(!response.ok)throw Error()
   const results=(await response.json()).features.map(decodeFeature).filter(Boolean)
   if(!btn.isConnected||!$('dialog').open)return
   const items=results.map(r=>{
    const metres=Math.round(111195*hypot(wrap(r.x-p.x)*cos(p.y*rad),r.y-p.y))
    return '<p>'+escapeText(r.address)+'<small>距拍摄坐标约 '+metres+' 米</small></p>'
   }).join('')
   popup('附近地址',(items||'<p>附近没有匹配的地址。</p>')+'<small>仅供参考，照片坐标保持不变。<br>Photon · © OpenStreetMap contributors</small>')
  }catch{if(btn.isConnected&&$('dialog').open){btn.disabled=false;btn.textContent='查询失败，重新查询'}}
  finally{clearTimeout(timer);$('dialog').removeEventListener('close',close)}
 }
}
