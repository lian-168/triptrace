// Keep the draft open underneath the picker. Only the confirmation writes a point.
function pickSpot(photo,apply,initial=''){
 const prev=[...draft.places].reverse().find(located)
 const cityHint=addressContext(initial,draft.title).city
 const point=located(photo)?photo:cityHint||prev||{x:105,y:31}
 const view={x:point.x,y:point.y,scale:located(photo)?levelScale(3):cityHint?levelScale(1):prev?60:max(7,w/67),vertical:1,online:localOnline&&!!(located(photo)||cityHint)}
 const d=document.createElement('dialog');d.id='picker'
 d.innerHTML='<canvas></canvas><div class="search"><div class="query"><input aria-label="搜索详细地址" placeholder="市、区、街道、门牌或地标" maxlength="120" autocomplete="off"><button id="lookup">联网搜索</button></div><small class="privacy">地址由 '+sourceHint+' 检索。照片留在本机。</small><div id="matches"></div></div><button class="close" aria-label="取消选点">'+icon('close')+'</button><div class="cross"></div><div class="steps"><button aria-label="放大">'+icon('plus')+'</button><button aria-label="缩小">'+icon('minus')+'</button></div><div class="confirm"><div class="scales"></div><div id="pinLabel">点击或拖动地图，选取拍摄位置</div><small id="coords"></small><small id="lookupNote" role="status"></small><button class="gold">确认位置</button></div><small id="pickerLoad" hidden>正在载入街道…</small><small class="origin"></small>'
 document.body.append(d);d.showModal()
 const c=d.querySelector('canvas'),search=d.querySelector('input'),box=d.querySelector('.scales'),results=$('matches'),submit=d.querySelector('.gold'),note=$('lookupNote'),label=$('pinLabel')
 const tiles=createTileLayer(()=>{if(d.open&&view.online)redraw()},()=>{
  if(!d.open)return
  view.online=false;view.scale=min(1500,view.scale)
  note.textContent='街道图加载失败，已切回离线地图。请核对位置。'
  redraw()
 })
 let clicked,chosen=located(photo)?{name:photo.name,address:photo.address||photo.name,precision:photo.locationSource}:null,valid=!!chosen
 let request,frame,wasMoved=false
 const queue=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=null;if(d.open)redraw()})}
 function redraw(){
  view.vertical=view.online?1:1/max(.17,cos(view.y*rad))
  if(view.online)tiles.paint(view,c,$('pickerLoad'))
  else{paintBase(view,c);$('pickerLoad').hidden=true}
  d.querySelector('.origin').textContent=view.online?'OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors':'Natural Earth · GeoNames'
  $('coords').textContent='经度 '+view.x.toFixed(6)+'　纬度 '+view.y.toFixed(6)
  markLevel(box,scaleLevel(view.scale))
  submit.disabled=!valid
 }
 function size(){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);redraw()}
 function cancelSearch(){request?.abort();request=null;$('lookup').disabled=false;$('lookup').textContent='联网搜索'}
 function close(){
  cancelSearch();cancelAnimationFrame(frame);tiles.stop();removeEventListener('resize',size);d.remove()
 }
 d.onclose=close;d.querySelector('.close').onclick=()=>d.close()
 function useResult(p){
  cancelSearch();results.replaceChildren();search.blur()
  chosen=p;valid=true;wasMoved=false
  label.textContent=p.address
  note.textContent=(p.precision||'地名参考点')+' · 可拖动微调拍摄位置'
  if(p.review)search.value=selectedAddress(p)
  if(localOnline)view.online=true
  Object.assign(view,{x:p.x,y:p.y,scale:view.online?levelScale(p.level):[0,440,1600,4800][p.level]})
  if(p.local&&(!search.value||p.address.includes(search.value)))search.value=selectedAddress(p)
  redraw()
 }
 function showResults(items,message){
  results.replaceChildren()
  if(message){
   const hint=document.createElement('small');hint.textContent=message;results.append(hint)
  }
  for(const p of items){
   const b=document.createElement('button'),text=document.createElement('span'),sub=document.createElement('small')
   text.textContent=p.name
   sub.textContent=(p.precision||levelNames[p.level]+' · 离线参考点')+'　'+p.address
   b.append(text,sub);b.onclick=()=>useResult(p);results.append(b)
  }
 }
 search.oninput=()=>{
  cancelSearch();chosen=null;valid=false;submit.disabled=true;wasMoved=false
  const q=search.value.trim()
  label.textContent='选择搜索结果，或直接在地图上选点'
  note.textContent=''
  if(!q){results.replaceChildren();return}
  const local=rankedPlaces(q,addressContext(q,draft.title).city)
  showResults(local,local.length?'':'本地无匹配，可点「联网搜索」查找街道和门牌')
 }
 async function lookup(){
  const q=search.value.trim()
  if(!q){search.focus();showResults([],'请输入完整地址或地标名称');return}
  if(!localOnline&&!confirm('向 '+sourceHint+' 发送搜索词和参考城市中心以查询地址？照片不会发送。'))return
  cancelSearch()
  const ctrl=request=new AbortController(),timer=setTimeout(()=>ctrl.abort(),15000)
  const btn=$('lookup');btn.disabled=true;btn.textContent='搜索中…'
  search.blur();valid=false;submit.disabled=true;results.replaceChildren()
  try{
   const {city}=addressContext(q,draft.title)
   const remote=await findAddress(q,ctrl.signal,city)
   const found=rankedPlaces(q,city,[],remote)
   if(request!==ctrl||!d.open)return
   showResults(found,found.length?'':'没有匹配地点，可缩短地址或在地图上选点。')
  }catch{
   if(request===ctrl&&d.open)showResults(rankedPlaces(q,addressContext(q,draft.title).city),'网络暂不可用，请选择本地地名或手动选点。')
  }finally{clearTimeout(timer);if(request===ctrl)cancelSearch()}
 }
 $('lookup').onclick=lookup
 search.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();lookup()}}
 search.onfocus=()=>{if(search.value&&!results.childElementCount)showResults(rankedPlaces(search.value,addressContext(search.value,draft.title).city))}
 function setZoom(next){
  if(localOnline&&next>100)view.online=true
  view.scale=clamp(next,baseScale(),view.online?180000:4800);queue()
 }
 levelButtons(box,level=>{
  if(!level){view.scale=max(7,w/67);view.online=false;tiles.stop();queue();return}
  if(!view.online){
   if(!localOnline&&!confirm('联网加载当前区域的 OpenFreeMap 街道数据？只请求地图瓦片，不发送照片。'))return
   view.online=true
  }
  setZoom(levelScale(level))
 })
 box.firstElementChild.textContent='概览'
 d.querySelector('.steps button').onclick=()=>setZoom(view.scale*2)
 d.querySelector('.steps button+button').onclick=()=>setZoom(view.scale*.5)
 c.onwheel=e=>{e.preventDefault();setZoom(view.scale*exp(clamp(-e.deltaY*.002,-.55,.55)))}
 const touch=new Map()
 function manual(){
  const address=search.value.trim()
  valid=true;wasMoved=true
  label.textContent=address||'手动选点'
  note.textContent='以中心准星为准，请确认地址与落点一致'
  submit.disabled=false
 }
 c.onpointerdown=e=>{
  cancelSearch();search.blur();results.replaceChildren()
  c.setPointerCapture(e.pointerId);touch.set(e.pointerId,[e.clientX,e.clientY])
  clicked=touch.size===1?[e.clientX,e.clientY]:null
 }
 c.onpointermove=e=>{
  if(!touch.has(e.pointerId))return
  const [u,v]=touch.get(e.pointerId),dx=e.clientX-u,dy=e.clientY-v
  const old=Array.from(touch.values())
  touch.set(e.pointerId,[e.clientX,e.clientY])
  if(touch.size===2){
   const dist=([a,b])=>hypot(a[0]-b[0],a[1]-b[1])
   setZoom(view.scale*dist(touch.values())/max(1,dist(old)));return
  }
  if(clicked&&hypot(e.clientX-clicked[0],e.clientY-clicked[1])>4)clicked=null
  ;[view.x,view.y]=transform(view).unproject(w/2-dx,h/2-dy)
  manual();queue()
 }
 c.onpointerup=e=>{
  if(clicked){[view.x,view.y]=transform(view).unproject(...clicked);manual();queue()}
  touch.delete(e.pointerId);clicked=null
 }
 c.onpointercancel=e=>{touch.delete(e.pointerId);clicked=null}
 submit.onclick=()=>{
  if(!valid)return
  const q=search.value.trim(),address=chosen?selectedAddress(chosen):q
  const name=chosen?.name||q
  apply(+view.x.toFixed(6),+view.y.toFixed(6),name||'',address,wasMoved?'手动选点':chosen?.precision||'已确认')
  d.close()
 }
 search.blur();size();addEventListener('resize',size)
 if(initial){search.value=initial;search.oninput();if(localOnline)lookup()}
 else if(chosen){search.value=photo.address||'';label.textContent=chosen.address||'已读取照片定位，可拖动微调'}
}
