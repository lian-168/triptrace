// Region and route layers share the globe camera and original WGS84 coordinates.
const flat={active:false,dirty:true,x:0,y:0,scale:1,vertical:1,online:false,flight:null,region:null,markers:[],road:false,progress:1}
let regionGroups=[],mapFrame=0,routeController,roadBusy=false,lastRouteQuery=0
const visibleTrips=()=>drafts.size?Array.from(drafts.values()).reverse():[sample]
const ordered=trip=>trip.places.filter(p=>located(p)&&(trip.demo||p.taken)).sort((a,b)=>(a.taken||a.date).localeCompare(b.taken||b.date))
function visitedRegions(){return regionGroups}
function collectAreas(trips){
 const groups=new Map()
 for(const trip of trips)for(const [i,p] of trip.places.entries()){
  const area=areaFor(p)
  if(!area)continue
  if(!groups.has(area.key))groups.set(area.key,{area,label:trip.demo?trip.city:area.name,images:[],trips:[],visits:[]})
  const group=groups.get(area.key)
  group.visits.push({trip,i,p,area})
  group.images.push(...photosAt(p))
  if(!group.trips.includes(trip))group.trips.push(trip)
 }
 return [...groups.values()]
}
function setupGroups(trips){regionGroups=collectAreas(trips)}
function displayMap(mode){
 flat.active=true;flat.dirty=true;flat.mode=mode
 $('zoomLevels').hidden=false;$('zoomLevels').firstElementChild.textContent=mode==='route'?'全程':'地球'
 state.returning=false;flat.enableAtDetail=localOnline&&mode==='world';flat.approach=null
 document.body.classList.remove('approach')
 $('pins').style.visibility='visible';$('pins').style.opacity='1'
 showLayer(mode==='route'?1:0)
 document.body.classList.add('mapping')
 document.body.classList.toggle('routeView',mode==='route')
 document.body.classList.toggle('exploring',mode==='route')
 $('home').hidden=true;$('card').hidden=true;$('skip').hidden=true
 $('journey').hidden=mode!=='route';$('worldSummary').hidden=mode!=='world'
 $('routeInfo').hidden=mode!=='route'
 $('veil').style.opacity=0
 $('geoMark').innerHTML='Natural Earth'
 state.auto=false;state.selection=-1;state.sweep=0
 state.trip=null;flat.online=localOnline&&mode==='route';flat.road=false;flat.progress=1
 stopTiles()
 $('mapBase').hidden=false;$('mapRoute').replaceChildren();$('pins').replaceChildren()
 flat.markers=[];flat.flight=null;flat.focusRoute=null;flat.opacity=0
 routeController?.abort()

}
function worldCamera(){
 return {x:0,y:0,scale:baseScale(),vertical:1}
}
function centreFit(places,online=flat.online){
 let pts=places.filter(located)
 if(!pts.length)return worldCamera()
 const longitudes=pts.map(p=>p.x).sort((a,b)=>a-b)
 let largest=-1,start=0
 for(let i=0;i<longitudes.length;i++){
  let end=longitudes[i+1]??longitudes[0]+360
  if(end-longitudes[i]>largest){largest=end-longitudes[i];start=end}
 }
 const span=360-largest,x=wrap(start+span/2)
 let yy=pts.map(p=>online?merc(p.y):p.y),bottom=min(...yy),top=max(...yy)
 const mobile=w<700,short=h<530
 const padTop=short?128:mobile?236:191,padBottom=short?95:mobile?180:133
 const y=(top+bottom)/2,vertical=online?1:1/max(.17,cos(y*rad))
 const maxScale=online?14000:4800
 const scale=clamp(min(max(120,w-(mobile?168:340))/max(.012,span),max(98,h-padBottom-padTop)/max(.012,(top-bottom)*vertical)),baseScale(),maxScale)
 const cy=y+(padTop-padBottom)/2/scale/vertical
 return {x,y:online?invMerc(cy):clamp(cy,-90,90),scale,vertical}
}
function routeFit(trip,places=trip.places){
 // Include bends beyond the photos so the complete demo route stays in frame.
 if(!trip.demo||!trip.road)return centreFit(places)
 return centreFit([...places,...trip.road.points.map(([x,y])=>({x,y}))])
}
function moveMap(target,duration=840){
 if(state.reduced||!duration){Object.assign(flat,target);flat.flight=null;flat.dirty=true;return}
 flat.flight={from:{x:flat.x,y:flat.y,scale:flat.scale,vertical:flat.vertical},target,start:performance.now(),duration}
}
function resetMap(immediate=false){
 state.selection=-1;$('card').hidden=true;highlight()
 const target=state.trip?routeFit(state.trip):worldCamera()
 moveMap(target,immediate?0:730);flat.dirty=true
}
function goPlace(p){
 if(!located(p)){notice('这张照片没有定位，已保留在时间轴中');return}
 const target=centreFit([p]),v=target.vertical
 target.scale=flat.online?max(flat.scale,levelScale(state.trip?.demo?3:2)):max(flat.scale,min(4800,flat.scale*2.3))
 target.y=flat.online?invMerc(merc(p.y)+(w<700?-32:25)/target.scale):clamp(p.y+(w<700?-32:25)/(v*target.scale),-90,90)
 if(w>=700)target.x=wrap(p.x+min(135,w*.11)/target.scale)
 moveMap(target);flat.dirty=true
}
function marker(images,text,kind,action){
 const b=document.createElement('button')
 b.className='memory '+kind;b.setAttribute('aria-label',text);b.onclick=action
 const stack=document.createElement('span');stack.className='prints'
 for(const p of images.slice(0,3).reverse()){
  const img=new Image();img.src=p.photo;img.alt='';img.draggable=false;stack.append(img)
 }
 b.append(stack)
 const label=document.createElement('b');label.textContent=text;b.append(label)
 const point=document.createElement('i');b.append(point);$('pins').append(b)
 return b
}
function makeAlbums(onlyExample=false){
 $('dialog').close()
 displayMap('world');flat.example=onlyExample
 const trips=onlyExample?[sample]:visibleTrips()
 setupGroups(trips)
 Object.assign(flat,tangent(state.x,state.y,state.radius*h))
 const visits=regionGroups.reduce((n,g)=>n+g.visits.length,0)
 const total=trips.reduce((n,t)=>n+photoCount(t.places),0)
 const summary=$('worldSummary')
 summary.innerHTML='<strong>'+(trips[0].demo?'广州示例':'世界足迹')+'</strong><small>'+trips.length+' 条路线 · '+visits+' 次打卡 · '+total+' 张照片</small>'+
  '<div class="worldActions"><button id="chooseRoute">选择旅行路线<span>⌄</span></button></div>'
 $('chooseRoute').onclick=()=>chooseTrips(trips)
 if(drafts.size){
  const demo=document.createElement('button')
  demo.id='sampleShortcut';demo.textContent=onlyExample?'我的足迹 ›':'广州示例 ›'
  demo.onclick=()=>openGlobe(!onlyExample,onlyExample?collectAreas(visibleTrips())[0]?.visits[0].p:null)
  summary.lastChild.append(demo)
 }
 flat.split=null
 splitAlbums(false)
 $('mapHint').hidden=false
 $('mapHint').textContent=regionGroups.length?(trips[0].demo?'定位到'+sample.city:'定位到我的足迹'):'暂无已定位的照片 · 去我的旅行补充地点'
 $('mapHint').onclick=()=>regionGroups.length?aim(regionGroups[0].images[0].x,regionGroups[0].images[0].y,albumZoom()):library()
 syncAttribution();markDirty()
}
function groupStats(groups){
 const routes=new Set()
 let visits=0,pictures=0
 for(const group of groups){
  for(const trip of group.trips)routes.add(trip.id)
  visits+=group.visits.length
  pictures+=group.images.length
 }
 const name=groups.length===1?groups[0].label:groups.length+' 个地区'
 return {title:name+' · '+visits+' 次打卡',detail:routes.size+' 条路线 · '+pictures+' 张照片'}
}
function splitAlbums(close){
 if(flat.split===close)return
 if(!close&&flat.split)$('card').hidden=true
 flat.split=close;flat.markers=[];$('pins').replaceChildren()
 $('worldSummary').classList.toggle('streetView',close)
 for(const group of regionGroups){
  if(!close){
   const p=group.visits[0].p
   const {title,detail}=groupStats([group])
   const b=marker(group.images,title,'stack',()=>expandArea(group))
   b.setAttribute('aria-label',title+'，'+detail)
   flat.markers.push({p,b,group})
   continue
  }
  for(const visit of group.visits){
   const b=marker(photosAt(visit.p),visit.p.name,'station',()=>previewVisit(visit))
   flat.markers.push({...visit,b})
  }
 }
}
function expandArea(group){
 const target=centreFit(group.visits.map(v=>v.p),localOnline)
 const scale=clamp(target.scale,40,localOnline?levelScale(2):4800)
 aim(target.x,target.y,scale/(homeRadius()*h*rad*max(.17,cos(target.y*rad))))
 markDirty()
}
function previewVisit({p,trip,i}){
 const card=memoryCard(trip,i)
 $('prev').hidden=$('next').hidden=true
 const route=document.createElement('button')
 route.className='visitRoute'
 route.textContent='查看路线 · '+trip.title+' ›'
 route.onclick=()=>enter(trip)
 card.querySelector('.caption span').append(route)
 card.querySelector('.close').onclick=()=>{card.hidden=true}
 chime(i)
}
function openMemory(m){
 if(m.group)expandArea(m.group)
 else if(m.trip)previewVisit(m)
 else focusPlace(m.i)
}
function enter(trip){
 const fromWorld=!inRoute()&&state.radius*h<detailRadius()
 $('dialog').close()
 displayMap('route')
 $('mapHint').hidden=true
 setupGroups(trip.demo?[sample]:visibleTrips())
 state.trip=trip
 flat.road=!!trip.road
 buildTimeline()
 trip.places.forEach((p,i)=>{
  if(!located(p))return
  const b=marker([p],p.name,'station',()=>focusPlace(i))
  flat.markers.push({p,b,i})
 })
 const target=routeFit(trip)
 let delay=0
 if(fromWorld&&flat.markers.length)delay=approach(target)
 else{
  Object.assign(flat,target,{scale:target.scale*.81})
  moveMap(target,720)
 }
 flat.started=performance.now()+delay+350
 flat.progress=state.reduced?1:0
 flat.lastLit=-1
 $('skip').hidden=state.reduced||flat.markers.length<2
 updateInfo()
 if(flat.markers.length===1)flat.progress=1
 if(!flat.markers.length){flat.progress=1;focusPlace(0)}
 markDirty()
}
function buildTimeline(){
 const trip=state.trip
 $('timeline').replaceChildren()
 const add=(i,html)=>{
  let b=document.createElement('button');b.innerHTML=html;b.className='day'
  b.onclick=()=>{skipAnimation();i<0?resetMap():focusPlace(i)}
  $('timeline').append(b)
 }
 add(-1,'全程')
 trip.places.forEach((p,i)=>add(i,'<small>'+escapeText(p.date)+'</small>'+escapeText(p.name)))
 highlight()
}
function updateInfo(){
 const t=state.trip;if(!t)return
 const count=photoCount(t.places.filter(located))
 const routes=t.demo?[t]:visibleTrips()
 $('tripTitle').innerHTML='<button id="routePick">'+escapeText(t.title)+'<span>⌄</span></button><small><button id="allVisits">‹ 全部足迹</button> · '+(t.demo?'示例 · ':'')+count+'/'+photoCount(t.places)+' 张已定位</small>'
 $('allVisits').onclick=()=>zoomOutOfRoute()
 $('routePick').onclick=()=>chooseTrips(routes)
 $('routeMode').textContent=roadBusy?'计算中…':flat.road?'公路参考 · '+(t.road.distance/1000).toFixed(1)+' km':'时间连线 ⇄ 公路'
 $('routeMode').disabled=roadBusy
 $('routeMode').title=flat.road?'切换到按时间连线':'沿公路查看'
 $('detailMap').textContent=flat.online?'返回地形图':'街道地图'
 $('routeNote').textContent=flat.road?'驾车规划推算，非实际轨迹':ordered(t).length<2?'需至少两张有时间和坐标的照片':'仅连接有时间和坐标的照片'
 syncAttribution()
}
function chooseTrips(trips){
 popup('选择旅行路线','<div id="routeList"></div><button class="gold" id="newRoute">添加路线</button>')
 trips.forEach(trip=>{
  const row=document.createElement('div');row.className='row'
  row.innerHTML='<button class="entry"><img alt=""><span>'+escapeText(trip.title)+'<small>'+escapeText(trip.places[0].taken?.slice(0,10)??(trip.demo?'示例旅行':'本地记录'))+' · '+trip.places.filter(located).length+' 次打卡 · '+photoCount(trip.places)+' 张照片'+'</small></span></button>'
  row.querySelector('img').src=trip.places[0].photo
  row.querySelector('button').onclick=()=>enter(trip)
  if(trip.id===state.trip?.id)row.append('✓')
  $('routeList').append(row)
 })
 $('newRoute').onclick=()=>edit()
}
function syncAttribution(){
 const osm=flat.online||flat.road
 $('geoMark').innerHTML=(flat.online?'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a>':'Natural Earth · GeoNames')+(osm?'　<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>':'')+(flat.road?' · OSRM':'')
}
function skipAnimation(){
 if(flat.approach)endApproach()
 flat.progress=1;$('skip').hidden=true;flat.dirty=true
 if(flat.flight){Object.assign(flat,flat.flight.target);flat.flight=null}
}
function markDirty(){flat.dirty=true}
function mapSize(){
 const c=$('mapBase')
 c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)
 if(inRoute()&&!flat.approach)resetMap(true)
 markDirty()
}
function panZoom(f,cx=w/2,cy=h/2,dx=0,dy=0){
 if(flat.approach){if(f<1){zoomOutOfRoute();return}skipAnimation()}
 const boundary=detailRadius()*rad*max(.17,cos(flat.y*rad))
 if(f<1&&flat.scale*f<=boundary){zoomOutOfRoute();return}
 flat.flight=null
 const [u,v]=transform(flat).unproject(cx-dx,cy-dy)
 flat.scale=clamp(flat.scale*f,flat.online?256*4/360:baseScale(),flat.online?256*2**18/360:4800)
 flat.x=wrap(u-(cx-w/2)/flat.scale)
 const b=(cy-h/2)/(flat.scale*flat.vertical)
 flat.y=flat.online?invMerc(clamp(merc(v)+b,-180,180)):clamp(v+b,-90,90)

 markDirty()
}
const mapTouch=new Map()
function attachMap(){
 levelButtons($('zoomLevels'),chooseScale)
 const panel=$('mapUI')
 panel.onpointerdown=e=>{
  panel.setPointerCapture(e.pointerId);mapTouch.set(e.pointerId,[e.clientX,e.clientY])
 }
 panel.onpointermove=e=>{
  if(!mapTouch.has(e.pointerId))return
  const old=Array.from(mapTouch.values()),p=[e.clientX,e.clientY]
  mapTouch.set(e.pointerId,p)
  if(mapTouch.size===1)panZoom(1,...p,p[0]-old[0][0],p[1]-old[0][1])
  else if(mapTouch.size===2){
   const [a,b]=mapTouch.values(),[l,r]=old
   const d=hypot(l[0]-r[0],l[1]-r[1]),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2
   if(d>0)panZoom(hypot(a[0]-b[0],a[1]-b[1])/d,x,y,x-(l[0]+r[0])/2,y-(l[1]+r[1])/2)
  }
 }
 panel.onpointerup=panel.onpointercancel=panel.onlostpointercapture=e=>mapTouch.delete(e.pointerId)
 panel.onwheel=e=>{e.preventDefault();panZoom(exp(clamp(-e.deltaY*.002,-.45,.45)),e.clientX,e.clientY)}
 panel.ondblclick=e=>panZoom(2,e.clientX,e.clientY)
 $('detailMap').onclick=toggleTiles;$('routeMode').onclick=chooseRoad
}
function routeSvg(project){
 const t=state.trip,svg=$('mapRoute')
 if(!t||!state.route){svg.replaceChildren();return}
 const pts=flat.road?t.road.points:ordered(t).map(p=>[p.x,p.y])
 let path='',prev,prevY
 for(const [u,v] of pts){
  const [a,b]=project(u,v)
  const move=prev==null||abs(a-prev)>flat.scale*180
  if(prev!=null&&move){
   const dir=a<prev?1:-1
   path+='L'+(a+dir*flat.scale*360).toFixed(1)+' '+b.toFixed(1)
   path+='M'+(prev-dir*flat.scale*360).toFixed(1)+' '+prevY.toFixed(1)+'L'+a.toFixed(1)+' '+b.toFixed(1)
  }
  prevY=b
  path+=(move?'M':'L')+a.toFixed(1)+' '+b.toFixed(1);prev=a
 }
 if(!path){svg.replaceChildren();return}
 if(!svg.children.length){
  for(const color of ['under','core','spark','flow']){
   const p=document.createElementNS('http://www.w3.org/2000/svg','path')
   p.setAttribute('class',color);p.setAttribute('pathLength','1');svg.append(p)
  }
 }
 for(const p of svg.children)p.setAttribute('d',path)
}
// Keep the pin on its coordinate and move only the caption and photographs.
function arrangeVisits(drawn){
 const boxes=[]
 const compact=w<700
 for(const {x,y,b,items} of drawn){
  const small=b.classList.contains('smallPin')
  const width=small?106:138,height=small?76:105,gap=compact?16:22
  let best
  for(const right of [x<w/2,x>=w/2])for(const below of [y>h*.54,y<=h*.54]){
   const left=right?x+gap:x-gap-width,top=below?y-9:y-height+18
   const r=left+width,bottom=top+height
   let cost=100*(max(0,5-left)+max(0,r-w+5)+max(0,top*-1+55)+max(0,bottom-h+50))
   for(const other of drawn){
    if(other.b!==b&&other.x>left-10&&other.x<r+10&&other.y>top-8&&other.y<bottom+8)cost+=700
   }
   for(const box of boxes)cost+=max(0,min(r,box.r)-max(left,box.left))*max(0,min(bottom,box.bottom)-max(top,box.top))
   if(!best||best.cost>cost)best={cost,left,top,r,bottom,below,right}
  }
  boxes.push(best)
  b.classList.toggle('pinRight',best.right)
  b.classList.toggle('below',best.below)
 }
}
function placeStacks(project){
 const drawn=[]
 for(const [index,m] of flat.markers.entries()){
  const [x,y]=project(m.p.x,m.p.y),b=m.b
  const focus=m.i===state.selection
  const hidden=x<-20||x>w+20||y<15||y>h+25||flat.progress*max(1,flat.markers.length-1)+.01<index
  b.hidden=hidden
  if(hidden)continue
  const isWorld=!!m.group
  const collision=drawn.find(other=>isWorld?abs(other.x-x)<142&&abs(other.y-y)<142:
   m.trip?hypot(x-other.x,y-other.y)<32:abs(other.x-x)<66&&abs(other.y-y)<89)
  if(isWorld){
   b.classList.toggle('nearLeft',x<80)
   b.classList.toggle('nearRight',x>w-80)
  }
  if(collision&&!focus){
   if(isWorld){
    collision.items.push(m)
    b.hidden=true
   }else if(hypot(x-collision.x,y-collision.y)<32){
    collision.items.push(m);b.hidden=true
   }
  }
  if(b.hidden)continue
  const compact=!isWorld&&(y<167||w<700||collision||flat.scale<62)
  b.classList.toggle('selected',focus)
  b.classList.toggle('smallPin',!!compact)
  const right=collision&&!isWorld&&!collision.b.classList.contains('pinRight')?true:!isWorld&&x>w*.49
  // On narrow screens keep the neighbouring West Guangzhou labels apart.
  const cityView=state.trip===sample&&w<700&&flat.scale<6500
  const pointRight=cityView?m.i===2:right
  if(!m.trip){
   b.classList.toggle('pinRight',pointRight&&x<w-77||!isWorld&&x<80)
   b.classList.toggle('below',isWorld?y<192:cityView?m.i===0||y<130:!!collision&&collision.y<y&&y<h-180||y<130)
  }
  b.style.left=x.toFixed(2)+'px';b.style.top=y.toFixed(2)+'px'
  drawn.push({m,x,y,b,items:[m]})
 }
 if(onGlobe()&&flat.split)arrangeVisits(drawn)
 for(const {m,b,items} of drawn){
  const label=b.querySelector('b')
  if(m.group){
   const key=items.map(item=>item.group.area.key).join('/')
   if(label.dataset.key!==key){
    const {title,detail}=groupStats(items.map(item=>item.group))
    const sub=document.createElement('small');sub.textContent=detail
    label.textContent=title;label.append(sub)
    b.setAttribute('aria-label',title+'，'+detail)
    label.dataset.key=key
   }
  }else{
   const prints=b.querySelector('.prints')
   const key=items.map(item=>(item.trip?.id||'')+'-'+item.i).join('/')
   if(prints.dataset.key!==key){
    const pictures=items.length===1?photosAt(m.p):items.map(item=>item.p)
    for(const old of prints.querySelectorAll('img'))old.remove()
    for(const p of pictures.slice(0,3)){
     const img=new Image();img.src=p.photo;img.alt='';img.draggable=false;prints.prepend(img)
    }
    const total=photoCount(items.map(item=>item.p))
    const multiple=items.length>1
    const samePlace=items.every(item=>item.p.name===m.p.name)
    const name=multiple?(samePlace?m.p.name+' · ':'')+items.length+' 次打卡':m.p.name
    label.textContent=multiple&&samePlace?m.p.name+' ×'+items.length:name
    b.setAttribute('aria-label',name+(total>1?' · '+total+' 张':''))
    let badge=prints.querySelector('.photoBadge')
    if(total===1)badge?.remove()
    else if(!badge){
     badge=document.createElement('span');badge.className='photoBadge'
     prints.append(badge)
    }
    if(total>1)badge.textContent=total
    prints.dataset.key=key
   }
  }
  b.onclick=()=>{
   if(items.length===1){openMemory(m);return}
   popup(m.group?'选择地区':'这里的打卡','<div id="overlap"></div>')
   for(const item of items){
    const row=document.createElement('div');row.className='row'
    row.innerHTML='<button class="entry"><img alt=""><span>'+escapeText(item.group?item.group.label:item.p.name)+'<small>'+escapeText(item.group?item.group.visits.length+' 次打卡 · '+groupStats([item.group]).detail:[item.trip?.title,item.p.taken||item.p.date,photosAt(item.p).length+' 张照片'].filter(Boolean).join(' · '))+'</small></span></button>'
    row.querySelector('img').src=item.p.photo
    row.querySelector('button').onclick=()=>{$('dialog').close();openMemory(item)}
    $('overlap').append(row)
   }
  }
 }
}
function mapRender(now){
 if(flat.flight){
  const {from,target,start,duration}=flat.flight
  const u=smooth((now-start)/duration)
  flat.scale=from.scale*(target.scale/from.scale)**u
  flat.x=wrap(from.x+wrap(target.x-from.x)*u);flat.y=mix(from.y,target.y,u)
  flat.vertical=mix(from.vertical,target.vertical,u)
  flat.dirty=true
  if(u>=1)flat.flight=null
 }
 if(!flat.dirty&&flat.progress===1)return
 markLevel($('zoomLevels'),scaleLevel(flat.scale))
 const {project}=transform(flat)
 if(flat.dirty){
  if(flat.online)paintTiles()
  else paintBase(flat)
  routeSvg(project)
 }
 if(flat.progress<1){
  flat.progress=clamp((now-flat.started)/2450)
  const index=Math.floor(flat.progress*max(0,flat.markers.length-1))
  if(flat.progress>0&&index!==flat.lastLit){chime(index);flat.lastLit=index}
  if(flat.progress===1)$('skip').hidden=true
 }
 $('mapRoute').style.setProperty('--reveal',flat.progress)
 $('mapRoute').classList.toggle('done',flat.progress===1)
 placeStacks(project)
 flat.dirty=false
}
function chooseRoad(){
 const t=state.trip
 if(flat.road||t.road){flat.road=!flat.road;markDirty();updateInfo();return}
 const points=ordered(t)
 if(points.length<2){notice('请先给至少两张照片补齐坐标和时间');return}
 popup('沿公路查看','<p>按拍摄顺序，将这 '+points.length+' 个点的经纬度发送给 OSRM 公共路线服务，计算驾车参考线。不会发送照片、名称或拍摄时间。</p><p>规划结果可能与当时的实际走法不同。你也可以继续使用本机的时间连线。</p><button id="requestRoad" class="gold">允许并计算</button>')
 $('requestRoad').onclick=async()=>{
  $('dialog').close()
  if(Date.now()-lastRouteQuery<1200){notice('请稍后再试');return}
  lastRouteQuery=Date.now()
  roadBusy=true;updateInfo()
  const ctrl=routeController=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),18000)
  try{
   const ll=points.map(p=>p.x.toFixed(6)+','+p.y.toFixed(6)).join(';')
   const resp=await fetch('https://router.project-osrm.org/route/v1/driving/'+ll+'?overview=full&geometries=geojson&steps=false&generate_hints=false',{signal:ctrl.signal})
   const data=await resp.json(),r=data.routes?.[0]
   if(!resp.ok||data.code!=='Ok'||!r?.geometry?.coordinates?.length)throw Error('no route')
   if(t!==state.trip)return
   const road={points:r.geometry.coordinates,distance:r.distance}
   t.road=road;flat.road=true
   if(!t.volatile)try{const [saved]=await changeVault('save',[t]);Object.assign(t,saved)}catch{notice('路线已更改或存储不可用，公路结果未保存')}
  }catch{if(t===state.trip)notice('未能获取驾车路线，保留按时间连线')}
  finally{clearTimeout(timeout);roadBusy=false;updateInfo();markDirty()}
 }
}

function toggleTiles(){
 if(flat.online){setTiles(false);return}
 allowStreets(()=>{setTiles(true);chooseScale(3)})
}
function setTiles(on){
 skipAnimation()
 flat.online=on;flat.flight=null
 flat.vertical=on?1:1/max(.17,cos(flat.y*rad))
 flat.scale=clamp(flat.scale,on?8:baseScale(),on?180000:4800)
 if(!on){
  stopTiles()
  if(onGlobe())state.tz=min(state.tz,1500/(homeRadius()*h*rad*max(.17,cos(state.y*rad))))
 }
 updateInfo();syncAttribution();markDirty()
}
