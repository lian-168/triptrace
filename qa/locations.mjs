import fs from 'node:fs'
import assert from 'node:assert/strict'
const code=n=>fs.readFileSync('src/'+n+'.js','utf8')
const geo=Object.fromEntries(['names','cities','areas','land','lakes','route'].map(k=>[k,JSON.parse(fs.readFileSync('geo/'+k+'.json'))]))
for(const [w,h] of [[1380,825],[390,844]]){
 const tests=new Function('geo','photos','w','h',`
 const {abs,min,max,sin,cos,hypot,sqrt,pow,exp,PI}=Math,rad=PI/180
 const clamp=(x,a=0,b=1)=>max(a,min(b,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x)),mix=(a,b,k)=>a+(b-a)*k
 const fakeNode=()=>({style:{},classList:{toggle(){}},dataset:{},children:[],replaceChildren(){},append(){},setAttribute(){}})
 const els=new Map()
 const $=id=>{if(!els.has(id))els.set(id,fakeNode());return els.get(id)}
 const document={createElement:fakeNode}, Image=class {}
 const state={x:108.32,y:22.82,z:1,eyeY:.5,selection:-1}
 ${code('atlas')}
 ${code('trips')}
 ${code('app').slice(code('app').indexOf('function rotation'),code('app').indexOf('const icons'))}
 ${code('effects').split('function effects')[0]}
 ${code('cartography').split('const reliefImage')[0]}
 ${code('cartography').split('function baseScale')[1].split('function paintBase')[0].replace(/^/,'function baseScale')}
 ${code('locations')}
 ${code('camera')}
 ${code('map')}
 setupGroups([sample])
 return {collectAreas,groupStats,routeFit,ordered,amapPlace,amapLink,cityInText,addressContext,rankedPlaces,findAddress,offlinePlaces,splitAddress,decodeFeature,placeLabels,levelScale,scaleLevel,flat,sample,splitAlbums,state,rotation,project,globePoint,homeRadius,albumZoom,tangent,transform}
 `)(geo,{},w,h)
 const {offlinePlaces,splitAddress,decodeFeature,placeLabels,levelScale,scaleLevel,flat,sample,splitAlbums,state,rotation,project,globePoint,homeRadius,albumZoom,tangent,transform}=tests
 const {addressContext,rankedPlaces,findAddress}=tests
 const ctx=addressContext('北京路','广州一日游')
 assert.equal(ctx.city.key,'广州')
 assert.equal(ctx.fromTitle,true)
 for(const road of ['北京路','南京东路','上海街','北京路步行街','北京路208号']){
  assert.equal(addressContext(road,'广州一日游').city.key,'广州')
 }
 assert.equal(addressContext('上海市南京东路','广州一日游').city.key,'上海')
 assert.equal(addressContext('昆明北京路','广州一日游').city.key,'昆明')
 assert.equal(addressContext('北京路','广州、深圳三日游').city,null)
 assert.equal(addressContext('北京路','夏天').city,null)
 const gz=rankedPlaces('北京路',ctx.city)
 assert.equal(gz[0].address,'广东省广州市越秀区北京路步行街')
 assert.equal(rankedPlaces('广州北京路',ctx.city)[0].name,'北京路步行街')
 assert.equal(rankedPlaces('广州市越秀区北京路',ctx.city)[0].name,'北京路步行街')
 assert.equal(rankedPlaces('北京路',addressContext('北京路','芜湖周末').city)[0].address,'芜湖市北京路街道')
 const mock=[{name:'中山路',address:'厦门市中山路',x:118.08,y:24.45},{name:'中山路',address:'广州市中山路',x:113.26,y:23.12}]
 assert.equal(rankedPlaces('中山路',ctx.city,[],mock)[0].address,'广州市中山路')
 assert.equal(rankedPlaces('中山路',addressContext('中山路','厦门两日游').city,[],mock)[0].address,'厦门市中山路')
 const wrong=[{name:'敬梓镇',address:'广东省河源市敬梓镇',x:115.1,y:23.9},{name:'敬梓路',address:'滁州市敬梓路',x:118.3,y:32.1},{name:'敬梓村',address:'广州市敬梓村',x:113.26,y:23.13}]
 const j=rankedPlaces('敬梓里',ctx.city,[],wrong)
 assert.equal(j.length,2)
 assert(j.every(p=>p.review&&p.address.includes('荔湾区')))
 assert(j[0].address.endsWith('敬梓里2号')&&j[1].address.endsWith('68-1号'))
 assert.equal(rankedPlaces('敬梓里二期',ctx.city)[0].address,j[1].address)
 assert.equal(rankedPlaces('广州市荔湾区敬梓里',ctx.city)[0].address,j[0].address)
 assert.equal(rankedPlaces('敬梓里',ctx.city,[],[{name:'敬梓里',address:'佛山市敬梓里',x:113.21,y:23.11}]).length,2)
 assert.equal(rankedPlaces('敬梓里',addressContext('敬梓里','厦门一日游').city,[],wrong).length,0)
 assert.equal(rankedPlaces('敬梓镇',null,[],wrong)[0].name,'敬梓镇')
 assert.equal(addressContext('中山七路','广州游').city.key,'广州')
 assert.equal(rankedPlaces('中山七路68-1号',ctx.city)[0].address,j[1].address)
 assert.equal(rankedPlaces('小蛮腰',ctx.city)[0].name,'广州塔')
 const imported=rankedPlaces('https://uri.amap.com/marker?position=113.252438,23.125674&name=测试',ctx.city)[0]
 assert.equal(imported.name,'测试')
 assert(Math.abs(imported.x-113.247114)<.00002&&Math.abs(imported.y-23.128355)<.00002)
 assert.equal(rankedPlaces('https://notamap.com/?position=113.2,23.1',ctx.city).length,0)
 assert.equal(rankedPlaces('https://surl.amap.com/abc',ctx.city).length,0)
 const exact=tests.amapPlace({name:'敬梓里文创社区',city:'广州市',district:'荔湾区',location:'113.252438,23.125674'})
 assert.equal(rankedPlaces('敬梓里',ctx.city,[],[exact])[0].precision,'高德地图')
 assert.equal(new URL(tests.amapLink('敬梓里',ctx.city)).searchParams.get('city'),'广州市')
 const native=globalThis.fetch
 const queries=[]
 globalThis.fetch=async url=>{queries.push(new URL(url));return {ok:true,json:async()=>({features:[{geometry:{coordinates:[113.26,23.13]},properties:{name:'北京路',city:'广州市',type:'street'}}]})}}
 try{
  await findAddress('北京路',undefined,ctx.city)
  await findAddress('北京路',undefined,ctx.city)
  await findAddress('北京路',undefined,addressContext('北京路','昆明一日游').city)
  assert.equal(queries.length,3)
  assert.equal(queries[2].searchParams.get('q'),'昆明市 北京路')
  assert.equal(queries[0].searchParams.get('q'),'北京路')
  assert.notEqual(queries[0].searchParams.get('lon'),queries[1].searchParams.get('lon'))
 }finally{globalThis.fetch=native}
 console.log(w,'OK, title hints, explicit city, ambiguity, partial streets, search privacy and city-specific cache')
 assert(offlinePlaces('广州市天河区').some(x=>x.name==='天河区'))
 assert(offlinePlaces('桂林市象山区').some(x=>x.name==='象山区'))
 assert(offlinePlaces('广州市天河区五山街道').some(x=>x.name==='五山街道'))
 assert(offlinePlaces('桂林')[0].x===110.2957)
 assert.equal(splitAddress('广州市天河区天河路208号'),'广州市 天河区 天河路 208')
 assert.equal(decodeFeature({geometry:{coordinates:[200,2]}}),null)
 assert.equal(decodeFeature({geometry:{coordinates:[110,23]},properties:{name:'测试路',type:'street'}}).precision,'道路附近')
 for(let i=1;i<=3;i++)assert.equal(scaleLevel(levelScale(i)),i)
 assert(placeLabels({x:113.34684,y:23.15888,scale:1800}).some(x=>x[0]==='五山街道'))
 splitAlbums(false)
 assert.equal(flat.markers.length,1)
 assert.equal(flat.markers[0].group.images.length,9)
 assert.equal(flat.markers[0].group.label,'广州')
 const places=sample.places
 const [guangdong]=tests.collectAreas([{id:'one',places:[...places,{name:'未定位'}]},{id:'two',places:[places[1],places[0]]}])
 assert.equal(guangdong.visits.length,6)
 assert.equal(guangdong.trips.length,2)
 assert.deepEqual(tests.groupStats([guangdong]),{title:'广东 · 6 次打卡',detail:'2 条路线 · 16 张照片'})
 const multi=tests.collectAreas([{id:'shared',places:[places[0],{x:110.2957,y:25.269}]}])
 assert.equal(tests.groupStats(multi).detail,'1 条路线 · 7 张照片')
 assert.deepEqual(tests.ordered(sample).map(p=>p.name),['沙面岛','陈家祠','越秀公园','广州塔'])
 for(const online of [false,true]){
  flat.online=online
  const {project}=transform({...tests.routeFit(sample),online})
  const positions=sample.places.map(p=>project(p.x,p.y))
  for(const [i,[x,y]] of positions.entries()){
   for(const [a,b] of positions.slice(i+1))assert(Math.hypot(x-a,y-b)>32,'广州站点过近')
  }
  for(const point of sample.road.points){
   const [x,y]=project(...point)
   assert(x>0&&x<w&&y>0&&y<h,'广州路线超出视口')
  }
 }
 flat.online=false
 splitAlbums(true);assert.equal(flat.markers.length,4)
 const s={radius:state.radius=homeRadius()*albumZoom(),rot:rotation(state.x,state.y),eye:[0,.5]}
 for(const m of flat.markers){
  const [x,y,z]=project(m.p.x,m.p.y,s)
  assert(z>0)
  const ll=globePoint(x,y)
  assert(Math.abs(ll.x-m.p.x)<1e-7&&Math.abs(ll.y-m.p.y)<1e-7)
  const plane=transform(tangent(m.p.x,m.p.y,h*state.radius))
  assert(Math.abs(plane.project(m.p.x,m.p.y)[0]-w/2)<1e-7)
 }
 splitAlbums(false);assert.equal(flat.markers.length,1)
 console.log(w,'OK, address input, local city + district + subdistrict, zoom levels, 1 → 4 → 1 albums and projection')
}
