// Local-only compressed drafts. Exif coordinates and timestamps are optional.
function jpegMeta(buffer){
 const d=new DataView(buffer),info={}
 try{
  if(d.getUint16(0)!==0xffd8)return info
  for(let k=2;k<d.byteLength-10;){
   const tag=d.getUint16(k),size=d.getUint16(k+2)
   if(size<2||tag===0xffda)break
   if(tag!==0xffe1||d.getUint32(k+4)!==0x45786966){k+=size+2;continue}
   const start=k+10,le=d.getUint16(start)===0x4949
   const u16=o=>d.getUint16(start+o,le),u32=o=>d.getUint32(start+o,le)
   function dir(offset){
    const result={}
    if(!offset)return result
    for(let j=0;j<min(512,u16(offset));j++){
     const entry=offset+j*12+2
     result[u16(entry)]=entry+8
    }
    return result
   }
   const main=dir(u32(4))
   if(main[34665]){
    const date=dir(u32(main[34665]))[36867]
    if(date){
     const str=String.fromCharCode(...new Uint8Array(buffer,start+u32(date),19))
     if(/^\d{4}:\d\d:\d\d \d\d:\d\d:\d\d$/.test(str))info.taken=str.slice(0,10).replaceAll(':','-')+str.slice(10)
    }
   }
   if(main[34853]){
    const gps=dir(u32(main[34853]))
    const coord=i=>{
     const p=u32(gps[i])
     const frac=j=>u32(p+j)/u32(p+j+4)
     const sign=String.fromCharCode(d.getUint8(start+gps[i-1]))
     return (frac(0)+frac(8)/60+frac(16)/3600)*('SW'.includes(sign)?-1:1)
    }
    if(gps[1]&&gps[2]&&gps[3]&&gps[4]){
     if(!['N','S'].includes(String.fromCharCode(d.getUint8(start+gps[1])))||!['E','W'].includes(String.fromCharCode(d.getUint8(start+gps[3]))))break
     const x=coord(4),y=coord(2)
     if(abs(x)<=180&&abs(y)<=90)Object.assign(info,{x,y})
    }
   }
   break
  }
 }catch{}
 return info
}
async function readPhoto(f){
 const meta=jpegMeta(await f.slice(0,512*1024).arrayBuffer())
 const url=URL.createObjectURL(f),img=new Image()
 try{
  img.src=url;await img.decode()
  const canvas=document.createElement('canvas'),r=min(1,1440/max(img.width,img.height))
  canvas.width=max(1,Math.round(img.width*r));canvas.height=max(1,Math.round(img.height*r))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  return {...meta,photo:canvas.toDataURL('image/jpeg',.84),label:f.name,name:''}
 }finally{URL.revokeObjectURL(url)}
}
let draft,working=false
const escapeText=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
async function library(message=''){
 await ready
 if(typeof message!=='string')message=''
 const trips=[...drafts.values()].reverse()
 const temporary=trips.filter(t=>t.volatile).length
 const bytes=trips.reduce((n,t)=>n+t.places.reduce((v,p)=>v+photosAt(p).reduce((a,b)=>a+b.photo.length,0),0),0)
 popup('我的旅行',
  '<div class="vaultHeading"><span>'+vaultStats(trips)+'</span><button id="privacyLink">隐私说明 ›</button></div>'+
  '<div class="spaceLine"><small id="spaceInfo">照片数据约 '+formatSize(bytes)+'</small><meter id="spaceMeter" aria-label="本站存储用量" hidden></meter></div>'+
  '<small id="vaultMessage" role="status"></small>'+
  '<div id="vaultTools"><div class="backupTools"><button id="backup">'+icon('download')+'备份全部</button><button id="restore">'+icon('upload')+'恢复备份</button><input hidden type="file" id="backupFile" accept=".triptrace,application/octet-stream"></div>'+
  '<div id="list"></div><button id="add" class="gold">记录新旅程</button><button id="clearLocal">清空本地旅行</button></div>')
 const status=$('vaultMessage')
 status.textContent=[message,loadFailed?'本地存储不可用，请备份后再关闭页面。':temporary?temporary+' 条未保存，关闭页面前请先备份。':'仅保存在此浏览器。清除网站数据或换设备前请备份。'].filter(Boolean).join(' ')
 status.classList.toggle('warning',loadFailed||temporary>0)
 showCapacity()
 $('privacyLink').onclick=()=>privacyInfo(library)
 $('backup').disabled=!trips.length
 $('backup').onclick=()=>backupDownload(trips)
 $('restore').onclick=()=>$('backupFile').click()
 $('backupFile').onchange=e=>{
  const file=e.target.files[0]
  e.target.value=''
  return importBackup(file)
 }
 async function remove(selected){
  if(!selected)return
  const all=selected===trips
  const label=all?'全部 '+vaultStats(trips):'「'+selected[0].title+'」及其中的 '+photoCount(selected[0].places)+' 张照片'
  if(!confirm('从此浏览器删除'+label+'？无法撤销。已下载的备份和原始照片不受影响。'))return
  try{
   const saved=selected.filter(t=>!t.volatile)
   if(saved.length)await changeVault(all?'clear':'delete',saved)
   for(const t of selected)drafts.delete(t.id)
   $('dialog').addEventListener('close',refreshScene,{once:true})
   await library(all?'已清空本地旅行。':'已删除所选路线。')
  }catch(error){
   await refreshVault()
   await library(error.code==='stale'?'其他页面已更改记录，未执行删除。请重新核对。':'删除失败，请检查存储权限。')
  }
 }
 $('clearLocal').hidden=!trips.length
 $('clearLocal').onclick=()=>remove(trips)
 for(const trip of [...trips,sample]){
  const row=document.createElement('div');row.className='row'
  row.innerHTML='<button class="entry"><img alt=""><span>'+escapeText(trip.title)+'<small>'+(trip.demo?'示例旅行':trip.volatile?'仅本次打开':'本地记录')+' · '+photoCount(trip.places)+' 张照片</small></span></button>'
  row.querySelector('img').src=trip.places[0].photo
  row.querySelector('button').onclick=()=>enter(trip)
  if(!trip.demo){
   for(const [key,title,act] of [['edit','编辑路线',()=>edit(trip)],['download','备份路线',()=>backupDownload([trip])],['trash','删除旅行',()=>remove([trip])]]){
    const b=document.createElement('button')
    b.innerHTML=icon(key);b.title=title;b.ariaLabel=title+' · '+trip.title
    b.onclick=act;row.append(b)
   }
  }
  $('list').append(row)
 }
 $('add').onclick=()=>edit()
}
async function showCapacity(){
 const meter=$('spaceMeter'),info=$('spaceInfo')
 try{
  const {quota,usage}=await navigator.storage.estimate()
  if(!quota||!Number.isFinite(usage)||!meter.isConnected)return
  info.textContent='本站已用约 '+formatSize(usage)+' · 可用约 '+formatSize(Math.max(0,quota-usage))
  meter.max=quota;meter.value=usage;meter.hidden=false
  if(usage>.85*quota||quota-usage<50*MiB){
   $('vaultMessage').classList.add('warning')
   $('vaultMessage').textContent='空间紧张，建议先备份。'+$('vaultMessage').textContent
  }
 }catch{/* Browsers without quota estimates show the photo payload instead. */}
}
function privacyInfo(back){
 popup('数据与隐私','<section id="privacyBody">'+
  '<h3>照片留在这台设备</h3><p>旅迹在本机读取拍摄时间和 GPS，保存最长边 1440 像素的压缩照片、文件名、地点和路线。无需账号，不上传相册。共用同一浏览器配置的人可以打开这些记录。</p>'+
  '<h3>备份由你保管</h3><p>「我的旅行」可导出和恢复未加密的 .triptrace 文件。请另存原始照片。无痕窗口关闭、网站数据被清除或浏览器回收空间时，记录可能丢失。删除旅行不会删除下载文件或相册原图。</p>'+
  '<h3>地图与联网</h3><p>'+(localOnline?'本地预览自动查询 '+sourceHint+' 并加载街道。':'默认使用内置地名和地图。主动联网搜索时，Photon 会收到搜索词与参考城市中心。')+' 街道图会向 OpenFreeMap 请求所浏览的区域。经你确认，附近地址查询会向 Photon 发送坐标，公路规划会向 OSRM 发送沿途坐标。点击高德外链会传递查询信息。联网服务可获知 IP 地址。</p>'+
  '<small>底图仅供旅行回顾，位置与路线为参考。来源包括 Natural Earth、<a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>，已精简）、<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>。</small></section>'+
  '<button class="gold" id="privacyBack">返回</button>')
 $('privacyBack').onclick=()=>back()
}
function edit(trip){
 draft=trip?{...trip,places:trip.places.map(p=>({...p,extras:p.extras?.map(photoData)}))}:{id:tripId(),title:'',places:[]}
 popup(trip?'编辑打卡路线':'开启一条新路线','<label for="title">打卡路线名称 · 必填</label><input id="title" required maxlength="36" placeholder="例如，广州一日游"><small id="nameHint"></small><input type="file" id="files" multiple accept="image/jpeg,image/png,image/webp" hidden><div class="uploadModes"><button id="drop">'+icon('add')+'选择或拖入照片</button><button id="samePlace">'+icon('plus')+'同一地点上传<small>最多 6 张</small></button></div><small id="count"></small><div id="photos"></div><p id="hint">同一地点只需填一次地址。支持 JPEG、PNG、WebP，每条路线最多 100 张。</p><button id="make" class="gold">点亮世界</button>')
 $('hint').textContent=localOnline?'照片仅存本机。输入地址会向 '+sourceHint+' 发送搜索词和参考城市。':'照片仅存此浏览器。每条路线最多 100 张，换设备前请先备份。'
 $('title').value=draft.title
 $('title').oninput=e=>{draft.title=e.target.value;validateDraft()}
 bindImport($('drop'),null)
 bindImport($('samePlace'),'new')
 $('make').onclick=async()=>{
  if(working||!draft.places.length||$('photos').querySelector('.invalid'))return
  const source=draft,t={...draft}
  if(!validateDraft())return
  t.title=t.title.trim()
  const grouped=groupVisits(t.places)
  if(grouped.overflow){
   $('hint').textContent=(grouped.overflow.name||'同一地点')+' 一次到访最多 6 张，请移除多余照片或核对日期。'
   return
  }
  t.places=grouped.places
  if(trip&&itineraryKey(t)!==itineraryKey(trip))delete t.road
  t.places.forEach((p,i)=>{p.date=p.taken?p.taken.slice(5,10).replace('-','.'):('照片 '+(i+1));p.name=(p.name==='未定位'?'':p.name.trim())||(p.x==null?'未定位':p.address||areaFor(p).name+' '+(i+1))})
  $('make').disabled=true
  working=true
  try{
   const [saved]=await changeVault('save',[t])
   Object.assign(t,saved)
  }catch(error){
   if(error.code==='stale'||error.code==='duplicate'){
    await refreshVault()
    if(!$('photos')||!$('dialog').open||draft!==source)return
    const conflict=error.code==='stale'
    if(conflict){
     draft.id=tripId();delete draft.revision
     draft.title=$('title').value=copyTitle(t.title,new Set([...drafts.values()].map(d=>titleKey(d.title))))
     $('make').textContent='另存为新路线'
    }
    $('hint').textContent=conflict?'原路线已在另一页面更改或删除。当前编辑已保留，确认名称后可另存副本。':'另一页面刚保存了同名路线，请改名。'
    $('title').focus()
    return
   }
   // Failed edits never replace the persisted record in memory.
   if(t.revision!=null){
    t.title=copyTitle(t.title,new Set([...drafts.values()].map(d=>titleKey(d.title))))
    t.id=tripId();delete t.revision
   }
   t.volatile=true
   drafts.set(t.id,t)
  }finally{working=false;if($('photos'))validateDraft()}
  if(draft!==source||!$('dialog').open||!$('photos')){refreshScene();return}
  draft=t
  const first=t.places.find(located)
  if(first)openGlobe(false,first)
  else enter(t)
  if(t.volatile)notice('未能写入本地，请在「我的旅行」中立即备份，关闭页面后会丢失。')
  else if(!t.places.some(p=>p.x!=null))notice('未找到坐标，可在时间轴中查看照片')
 }
 photoRows()
}
function itineraryKey(t){
 return JSON.stringify(ordered(t).map(p=>[p.x,p.y,p.taken]))
}
function validateDraft(){
 const input=$('title'),name=input.value.trim()
 const conflict=[sample,...drafts.values()].some(t=>t.id!==draft.id&&titleKey(t.title)===titleKey(name))
 $('nameHint').textContent=conflict?'已有同名路线，请加上日期或别名。':''
 input.setAttribute('aria-invalid',String(conflict))
 $('make').disabled=working||!name||conflict||!draft.places.length||!!$('photos').querySelector('.invalid,.pending')
 return !$('make').disabled
}
function bindSuggestions(input,panel,photo,accept,sync){
 const options=panel.querySelector('[role=listbox]'),note=panel.querySelector('.suggestNote')
 const scope=panel.querySelector('button')
 let timer,request,composing=false,all=false,active=-1,items=[]
 function stop(){
  clearTimeout(timer);request?.abort();request=null
 }
 function close(){
  stop();panel.hidden=true;active=-1;items=[]
  input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')
 }
 function select(i){
  if(!items[i])return
  const place=items[i]
  close();accept(place);input.blur()
 }
 function focus(i){
  active=i
  for(const [j,el] of [...options.children].entries())el.setAttribute('aria-selected',String(i===j))
  const el=options.children[i]
  if(!el)return
  input.setAttribute('aria-activedescendant',el.id)
  el.scrollIntoView({block:'nearest'})
 }
 function update(approved=false){
  close()
  const q=input.value.trim()
  if(!q||composing||q===photo.address||!input.isConnected)return
  const ctx=addressContext(q,draft.title),city=all&&ctx.fromTitle?null:ctx.city
  scope.hidden=!ctx.fromTitle
  scope.textContent=all?'优先'+ctx.city?.key:'不限城市'
  const others=draft.places.filter(p=>p!==photo)
  const link=/https?:\/\//i.test(q)
  const canSearch=!link&&searchText(q).length>=2
  const remote=(localOnline||approved)&&canSearch
  const check=panel.querySelector('.amapCheck')
  check.hidden=link
  const online=check.querySelector('button')
  online.hidden=localOnline||!canSearch
  check.querySelector('span').hidden=!online.hidden
  online.onclick=()=>{
   if(confirm('向 '+sourceHint+' 发送搜索词和参考城市中心以查找更多地点？照片和路线名称不会发送。'))update(true)
  }
  if(!link)check.querySelector('a').href=amapLink(q,city)
  scope.hidden=link||!ctx.fromTitle
  const render=(results,pending=false,failed=false)=>{
   const old=items[active]
   items=rankedPlaces(q,city,others,results)
   active=-1;input.removeAttribute('aria-activedescendant')
   options.replaceChildren()
   for(const [i,p] of items.entries()){
    const b=document.createElement('button')
    b.type='button';b.tabIndex=-1;b.id=options.id+'-'+i;b.setAttribute('role','option')
    b.innerHTML='<span class="placePin" aria-hidden="true"></span><span><strong></strong><small></small></span><span class="matchKind"></span>'
    b.querySelector('strong').textContent=p.name
    b.querySelector('small').textContent=p.address
    b.querySelector('.matchKind').textContent=p.precision||(p.local?'参考点':'')
    b.onclick=()=>select(i)
    options.append(b)
   }
   const idx=old?items.findIndex(p=>old.address===p.address&&old.x===p.x):-1
   if(idx>=0)focus(idx)
   const context=city?'仅看'+city.key:'全部城市'
   note.textContent=failed?(items.length?'离线候选':'未能联网，可在地图选点'):pending?context+' · 搜索中…':!items.length?'未找到，可换关键词或地图选点':context
   if(!pending&&!failed&&!items.length)note.textContent=city?'未找到'+city.key+'匹配地点':'未找到匹配地点'
   if(link)note.textContent=items.length?'已读取高德坐标':'链接不含可用坐标，请在地图选点'
   panel.hidden=false;input.setAttribute('aria-expanded','true')
   if(!old&&document.activeElement===input){
    const list=$('photos'),box=list.getBoundingClientRect(),rect=input.getBoundingClientRect()
    const height=Math.min(panel.offsetHeight,Math.max(80,box.height-rect.height-12))
    list.scrollTop+=Math.min(rect.top-box.top-4,Math.max(0,rect.bottom+height+6-box.bottom))
   }
  }
  render([],remote)
  if(!remote)return
  timer=setTimeout(async()=>{
   const ctrl=request=new AbortController(),expiry=setTimeout(()=>ctrl.abort(),8500)
   const current=()=>ctrl===request&&input.isConnected&&$('dialog').open&&input.value.trim()===q&&!panel.hidden
   try{
    const found=await findAddress(q,ctrl.signal,city)
    if(current())render(found)
   }catch{if(current())render([],false,true)}
   finally{clearTimeout(expiry);if(request===ctrl)request=null}
  },420)
 }
 panel.onmousedown=e=>e.preventDefault()
 scope.onclick=()=>{all=!all;update()}
 input.oncompositionstart=()=>{composing=true;close()}
 input.oncompositionend=()=>{composing=false;sync();update()}
 input.oninput=()=>{sync();if(!composing)update()}
 input.onfocus=()=>{all=false;update()}
 input.onblur=()=>{if(!panel.hidden)setTimeout(()=>{if(!panel.contains(document.activeElement)&&document.activeElement!==input)close()},140)}
 input.onkeydown=e=>{
  if(e.isComposing||composing)return
  if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopPropagation();close();return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   if(panel.hidden)update()
   if(!items.length)return
   e.preventDefault()
   focus(active<0?(e.key==='ArrowDown'?0:items.length-1):(active+(e.key==='ArrowDown'?1:-1)+items.length)%items.length)
  }
  if(e.key==='Enter'){
   e.preventDefault()
   if(items.length)select(active>=0?active:0)
   else if(panel.hidden)update()
  }
 }
 return close
}

// Top-layer dialogs stay clear of the scrolling photo list and keep the editor mounted.
function editorDialog(kind,title,body){
 const panel=document.createElement('dialog')
 panel.className='editorDialog '+kind
 panel.ariaLabel=title
 panel.innerHTML=body
 panel.querySelector('.cancel').onclick=()=>panel.close()
 panel.onclick=e=>{
  if(e.target!==panel)return
  const b=panel.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()
 }
 panel.onclose=()=>panel.remove()
 document.body.append(panel)
 panel.showModal()
 return panel
}
function confirmVisitRemoval(name,total,remove){
 const panel=editorDialog('deleteVisit','删除整个地点',
  '<h3>删除整个地点？</h3><p></p><footer><button class="cancel" autofocus>取消</button><button class="confirm">删除地点</button></footer>')
 panel.querySelector('p').textContent='将移除'+(name?'「'+name+'」':'此地点')+'的地址、时间和全部 '+total+' 张照片。设备中的原图会保留。'
 panel.querySelector('.confirm').onclick=()=>{panel.close();remove()}
}

// Camera timestamps are local wall-clock values, never converted to UTC.
function shotPicker(value,apply){
 const now=new Date(),pad=n=>String(n).padStart(2,'0')
 const today=[now.getFullYear(),now.getMonth()+1,now.getDate()]
 const [day,time]=value?value.split(' '):['','']
 let [year,month,date]=day?day.split('-').map(Number):today
 let months=false
 const parts=time?time.split(':'):[now.getHours(),now.getMinutes(),now.getSeconds()]
 const panel=editorDialog('shotPicker','拍摄时间',
  '<div class="shotHeader">'+icon('calendar')+'拍摄时间<button class="today">今天</button></div>'+
  '<div class="monthNav"><button class="previous">'+icon('prev')+'</button><button class="period" autofocus></button><button class="forward">'+icon('next')+'</button></div>'+
  '<div class="week">'+[...'日一二三四五六'].map(d=>'<span>'+d+'</span>').join('')+'</div>'+
  '<div class="dateGrid"></div>'+
  '<div class="timeParts">'+icon('clock')+'<span>时间</span>'+
   ['时','分','秒'].map(unit=>'<input aria-label="'+unit+'" inputmode="numeric" maxlength="2" autocomplete="off">').join('<b>:</b>')+'</div>'+
  '<footer><button class="clear">清除</button><button class="cancel">取消</button><button class="confirm">确定</button></footer>')
 const el=s=>panel.querySelector(s),grid=el('.dateGrid'),period=el('.period')
 const inputs=[...panel.querySelectorAll('input')]
 inputs.forEach((field,i)=>{
  const limit=i?60:24
  field.value=pad(parts[i]||0)
  field.onfocus=()=>field.select()
  field.onclick=()=>field.select()
  field.oninput=()=>{
   field.value=field.value.replace(/\D/g,'')
   field.setAttribute('aria-invalid',String(Number(field.value)>=limit))
   el('.confirm').disabled=!!el('[aria-invalid=true]')
  }
  field.onblur=()=>{field.value=pad(field.value||0)}
  field.oninput()
  field.onkeydown=e=>{
   if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    field.value=pad((Number(field.value)+(e.key==='ArrowUp'?1:-1)+limit)%limit)
    field.oninput();field.select()
   }
   if(e.key==='Enter')el('.confirm').click()
  }
 })
 function render(){
  period.textContent=year+'年'+(months?'':' '+month+'月')
  period.ariaLabel=period.textContent+(months?'，返回日期':'，选择月份')
  el('.previous').ariaLabel=months?'上一年':'上个月'
  el('.forward').ariaLabel=months?'下一年':'下个月'
  el('.previous').disabled=year===1000&&(months||month===1)
  el('.forward').disabled=year===9999&&(months||month===12)
  el('.week').hidden=months
  grid.classList.toggle('months',months)
  grid.replaceChildren()
  const offset=new Date(year,month-1,1).getDay(),last=new Date(year,month,0).getDate()
  date=Math.max(1,Math.min(date,last))
  for(let i=1;i<=(months?12:42);i++){
   const b=document.createElement('button')
   const d=months?i:i-offset
   const current=months?d===month:d===date
   b.type='button'
   b.tabIndex=current?0:-1
   if(!months&&(d<1||d>last)){
    b.disabled=true
    b.textContent=new Date(year,month-1,d).getDate()
   }else{
    b.textContent=months?d+'月':d
    b.ariaLabel=year+'年'+(months?d:month)+'月'+(months?'':d+'日')
    b.setAttribute('aria-pressed',String(current))
    if(!months&&year===today[0]&&month===today[1]&&d===today[2])b.setAttribute('aria-current','date')
    b.onclick=()=>{
     if(months){month=d;months=false}else date=d
     render();grid.querySelector('[aria-pressed=true]').focus()
    }
   }
   grid.append(b)
  }
 }
 function shift(delta){
  const t=new Date(year,month-1+delta,1)
  if(t.getFullYear()<1000||t.getFullYear()>9999)return
  year=t.getFullYear();month=t.getMonth()+1;render()
 }
 grid.onkeydown=e=>{
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:months?-3:-7,ArrowDown:months?3:7}[e.key]
  if(!delta)return
  e.preventDefault()
  if(months)shift(delta)
  else{
   const t=new Date(year,month-1,date+delta)
   if(t.getFullYear()<1000||t.getFullYear()>9999)return
   year=t.getFullYear();month=t.getMonth()+1;date=t.getDate();render()
  }
  grid.querySelector('[aria-pressed=true]').focus()
 }
 period.onclick=()=>{months=!months;render()}
 el('.previous').onclick=()=>shift(months?-12:-1)
 el('.forward').onclick=()=>shift(months?12:1)
 el('.today').onclick=()=>{[year,month,date]=today;months=false;render()}
 el('.clear').onclick=()=>{panel.close();apply('')}
 el('.confirm').onclick=()=>{
  panel.close()
  apply(year+'-'+pad(month)+'-'+pad(date)+' '+inputs.map(field=>pad(field.value||0)).join(':'))
 }
 render()
}

function photoRows(){
 const list=$('photos');list.replaceChildren()
 function count(){
  $('count').textContent=photoCount(draft.places)+' / 100 张 · '+photoCount(draft.places.filter(located))+' 张已定位'
 }
 count()
 for(const [i,p] of draft.places.entries()){
  const row=document.createElement('div');row.className='photoRow'
  row.innerHTML='<div><img alt=""><button type="button" class="pickSpot">地图选点</button></div>'+
   '<div class="placeFields"><div class="addressLine"><input aria-label="拍摄地址" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" maxlength="1024" placeholder="搜索街道、景点或地址"><button type="button" class="undoPlace" aria-label="撤销地址修改" hidden>撤销</button></div>'+
   '<div class="suggestions" hidden><div class="suggestHeader"><span role="status" class="suggestNote"></span><button type="button"></button></div><div role="listbox" aria-label="候选地址"></div><div class="amapCheck"><a target="_blank" rel="noopener noreferrer">在高德核对 ↗</a><span>可粘贴含坐标的高德链接</span><button type="button" hidden>联网查找</button></div></div>'+
   '<div class="placeMeta"><span class="locStatus"></span><details><summary>更多</summary><div class="detailsFields"><input placeholder="自定义地点名" aria-label="地点名称" maxlength="32"><div class="pair"><input type="number" aria-label="经度" placeholder="经度 ±180" step="any"><input type="number" aria-label="纬度" placeholder="纬度 ±90" step="any"></div><button class="clearPlace" type="button">移除位置</button></div></details></div>'+
   '<div class="shotTime"><span></span><button type="button" aria-haspopup="dialog"><time></time>'+icon('calendar')+'</button></div></div>'+
   '<button type="button" class="removeVisit" aria-label="删除整个地点" title="删除整个地点" aria-haspopup="dialog">'+icon('close')+'</button>'
  const el=sel=>row.querySelector(sel)
  const [address,name,x,y]=row.querySelectorAll('input'),date=el('.shotTime button')
  const pick=el('.pickSpot'),status=el('.locStatus'),undo=el('.undoPlace'),panel=el('.suggestions')
  el('[role=listbox]').id='choices-'+i
  address.setAttribute('aria-controls','choices-'+i)
  name.value=p.name==='未定位'?'':p.name
  name.oninput=()=>{p.name=name.value;p.autoName=!p.name.trim()}
  const bar=document.createElement('div'),more=document.createElement('button')
  bar.className='visitTools'
  more.type='button';more.className='appendPhoto'
  bindImport(more,p)
  row.append(bar)
  let items,strip,active
  function album(selected){
   items=photosAt(p)
   bar.replaceChildren()
   strip=thumbnails(items,selectPhoto)
   if(items.length>1){
    for(const [index,choice] of [...strip.children].entries()){
     const slot=document.createElement('div'),remove=document.createElement('button')
     slot.className='editThumb'
     remove.type='button';remove.className='removePhoto'
     remove.ariaLabel=remove.title='删除第 '+(index+1)+' 张照片'
     remove.innerHTML=icon('close')
     remove.onclick=()=>{
      if(working)return
      const remaining=items.filter((_,j)=>j!==index)
      setPhotos(p,remaining)
      album(Math.min(active-Number(index<active),remaining.length-1))
      count()
      const current=bar.querySelector('[aria-pressed=true]')||more
      current.focus({preventScroll:true})
     }
     choice.replaceWith(slot);slot.append(choice,remove)
    }
    bar.append(strip)
   }
   more.innerHTML=(items.length<visitLimit?icon('plus')+'同地点加图':'已满')+' <span>'+items.length+' / '+visitLimit+'</span>'
   more.disabled=items.length>=visitLimit
   bar.append(more)
   selectPhoto(selected)
  }
  function selectPhoto(index){
   active=index
   const current=items[index]
   el('img').src=current.photo
   markPhoto(strip,index)
   const label=current.taken?'拍摄时间':'补充时间'
   el('.shotTime span').textContent=label
   el('time').textContent=current.taken?.replaceAll('-','/')||'选择日期和时间'
   date.ariaLabel=label+(current.taken?' '+current.taken:'')
   date.classList.toggle('empty',!current.taken)
  }
  date.onclick=()=>{
   if(!working)shotPicker(items[active].taken,changeTime)
  }
  function changeTime(next){
   const other=items.find((item,j)=>j!==active&&item.taken)
   if(other&&next&&visitDay(other)!==next.slice(0,10)){
    const moving=photoData(items[active]);moving.taken=next
    setPhotos(p,items.filter((_,j)=>j!==active))
    draft.places.splice(draft.places.indexOf(p)+1,0,{...p,...moving,extras:[]})
    $('hint').textContent='拍摄日期不同，已拆成两次到访。'
    dismiss();photoRows();return
   }
   items[active].taken=next
   selectPhoto(active)
  }
  album(0)
  x.value=p.x??'';y.value=p.y??''
  address.value=p.pendingAddress??p.address??''
  function sync(){
   const pending=address.value.trim()!==(p.address||'')
   if(pending)p.pendingAddress=address.value;else delete p.pendingAddress
   row.classList.toggle('pending',pending)
   undo.hidden=!pending
   status.textContent=pending?'请选择候选地址':row.classList.contains('invalid')?'请核对经纬度':located(p)?(p.locationSource||'照片定位')+' · 已定位':'未定位 · 可跳过'
   pick.textContent=located(p)?'地图微调':'地图选点'
   el('.clearPlace').hidden=!located(p)&&!row.classList.contains('invalid')&&!pending
   validateDraft()
  }
  function commit(lng,lat,label,full,source){
   const auto=!name.value.trim()||p.autoName||name.value===p.address||/^.+ \d+$/.test(name.value)&&located(p)&&name.value===areaFor(p)?.name+' '+(i+1)
   p.x=lng;p.y=lat;x.value=lng;y.value=lat
   if(auto){p.name=name.value=(label||full||'').slice(0,32);p.autoName=true}
   p.address=address.value=full||'';p.locationSource=source
   row.classList.remove('invalid')
   sync();count()
  }
  function locate(){
   dismiss()
   pickSpot(p,commit,address.value.trim()!==(p.address||'')?address.value.trim():'')
  }
  const dismiss=bindSuggestions(address,panel,p,place=>{
   commit(place.x,place.y,place.name,selectedAddress(place),place.precision||'地名参考点')
  },sync)
  pick.onclick=locate
  undo.onclick=()=>{dismiss();address.value=p.address||'';sync()}
  x.oninput=y.oninput=()=>{
   const a=x.valueAsNumber,b=y.valueAsNumber
   if(abs(a)<=180&&abs(b)<=90){p.x=a;p.y=b}
   else{delete p.x;delete p.y}
   const invalid=!located(p)&&(x.value||y.value||x.validity.badInput||y.validity.badInput)
   row.classList.toggle('invalid',!!invalid)
   p.locationSource='手填坐标';delete p.address;address.value=''
   if(p.autoName)p.name=name.value=''
   sync();count()
  }
  el('.clearPlace').onclick=()=>{dismiss();x.value=y.value='';x.oninput();el('details').open=false}
  el('.removeVisit').onclick=()=>{
   if(working)return
   dismiss()
   confirmVisitRemoval(name.value.trim()||p.address,items.length,()=>{
    draft.places.splice(draft.places.indexOf(p),1)
    const neighbor=row.nextElementSibling||row.previousElementSibling
    row.remove();count();validateDraft()
    const target=neighbor?.querySelector('.addressLine input')||$('drop')
    target.focus({preventScroll:true})
   })
  }
  list.append(row)
  sync()
 }
 validateDraft()
}
function bindImport(button,target){
 function available(){return !working&&!$('photos').querySelector('.invalid')}
 button.onclick=()=>{
  if(!available())return
  const input=$('files')
  input.onchange=()=>addFiles([...input.files],target)
  input.click()
 }
 button.ondragover=e=>e.preventDefault()
 button.ondrop=e=>{e.preventDefault();if(available())addFiles([...e.dataTransfer.files],target)}
}
async function addFiles(files,target=null){
 if(working||!files.length||$('photos').querySelector('.invalid'))return
 const current=draft,one=!!target,existing=one&&target!=='new'?target:null
 const seen=new Set(current.places.flatMap(photosAt).map(p=>p.photo))
 const available=100-photoCount(current.places)
 const limit=one?Math.min(available,visitLimit-(existing?photosAt(existing).length:0)):available
 const added=[]
 working=true;$('make').disabled=true;$('drop').disabled=$('samePlace').disabled=true
 let skipped=0,n=0,excess=0,split=false
 try{
  for(const file of files){
   if(current!==draft||!$('dialog').open||!$('count'))return
   if(added.length>=limit){excess=files.length-n;break}
   $('count').textContent='读取照片 '+(++n)+' / '+files.length
   if(!['image/png','image/webp','image/jpeg'].includes(file.type)){skipped++;continue}
   try{
    const p=await readPhoto(file)
    if(seen.has(p.photo)){skipped++;continue}
    seen.add(p.photo);added.push(p)
   }catch{skipped++}
  }
  if(current!==draft||!$('dialog').open||!$('count'))return
  if(one&&added.length){
   // The explicit same-place action shares one address. Distinct dates stay separate.
   const anchor=existing||added.find(located)||added[0]
   const visits=new Map()
   let firstDay=existing&&visitDay(existing)||visitDay(added.find(p=>p.taken)||{})
   if(existing)visits.set(firstDay,existing)
   for(const item of added){
    const day=visitDay(item)||firstDay
    const dest=visits.get(day)
    if(dest){
     setPhotos(dest,[...photosAt(dest),item].sort(byTime))
    }else{
     const visit={...item}
     if(located(anchor)){
      for(const key of ['x','y','name','address','autoName','locationSource'])visit[key]=anchor[key]
     }
     visits.set(day,visit);current.places.push(visit)
    }
   }
   split=visits.size>1
  }else current.places.push(...added)
 }finally{
  working=false
  if($('photos')&&draft===current){
   $('hint').textContent=[
    excess?(one&&limit<available?'每个地点最多 6 张':'每条路线最多 100 张')+'，未加入 '+excess+' 张。':'',
    skipped?'已跳过 '+skipped+' 张重复或无法读取的照片。':'',
    split?'不同日期已分开记录。':'',
    localOnline?'地点查询使用 '+sourceHint+'。照片和路线标题留在本机。':'输入地点选择候选，或在地图上选点。未定位照片仍可回看。'
   ].join('')
   $('drop').disabled=$('samePlace').disabled=false;$('files').value=''
   const scroll=$('photos').scrollTop
   photoRows()
   $('photos').scrollTop=existing?scroll:$('photos').scrollHeight
  }
 }
}
