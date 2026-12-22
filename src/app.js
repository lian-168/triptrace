const $=id=>document.getElementById(id)
const {sin,cos,PI,min,max,abs,pow,hypot,exp,sqrt}=Math
const rad=PI/180
function rotation(x,y){
 let a=x*rad,b=y*rad
 return [cos(a),0,-sin(a),-sin(a)*sin(b),cos(b),-cos(a)*sin(b),sin(a)*cos(b),sin(b),cos(a)*cos(b)]
}
const icons={
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
 upload:'<path d="M12 15V3M7 8l5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>',
 edit:'<path d="m15 5 4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 sun:'<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 moon:'<path d="M20.9 14.2A9.4 9.4 0 0 1 9.8 3a9.2 9.2 0 1 0 11.1 11.2Z"/><path d="M17 2v6m-3-3h6"/>',
 sound:'<path d="M2 9h4l5-4v14l-5-4H2zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
 muted:'<path d="M2 9h4l5-4v14l-5-4H2zM16 9l6 6m0-6-6 6"/>',
 settings:'<path d="m9 4 1-2h4l1 2 2 1 2 0 2 3-1 2v4l1 2-2 3-2 0-2 1-1 2h-4l-1-2-2-1H5l-2-3 1-2v-4L3 8l2-3h2z"/><circle cx="12" cy="12" r="3.6"/>',
 compass:'<circle cx="12" cy="12" r="9.5"/><path d="m17 7-3.2 6.8L7 17l3.2-6.8z" fill="currentColor" fill-opacity=".2"/><path d="m10.2 10.2 3.6 3.6"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/><path d="M6 9h2m8 0h2"/>',
 play:'<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4Z" fill="currentColor"/>',
 reset:'<circle cx="12" cy="12" r="7.6"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',close:'<path d="M5 5l14 14M5 19 19 5"/>',
 add:'<rect x="2" y="4" rx="3" width="20" height="16"/><path d="m2 16 6-5 6 5 4-3 4 3M16 6v5m-2.5-2.5h5"/>',
 trash:'<path d="M3 6h18M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
 prev:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
 star:'<path d="M12 1Q13 11 22 12Q13 13 12 23Q11 13 2 12Q11 11 12 1" fill="currentColor"/>'
}
function icon(key){return '<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[key]+'</svg>'}
function button(id,key,label='',title=''){
 $(id).innerHTML=icon(key)+(label?'<span>'+label+'</span>':'')
 if(title){$(id).title=title;$(id).ariaLabel=title}
}
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,f)=>a+(b-a)*f
const state={t:0,age:0,dark:false,night:0,x:112,y:21,z:1,tx:112,ty:21,tz:1,trip:null,selection:-1,route:true,low:false,reduced:matchMedia('(prefers-reduced-motion:reduce)').matches,auto:true,sound:false,offset:[0,0],sweep:0}
const canvas=$('world'),ctx=$('lights').getContext('2d'),paint=effects(ctx)
let w,h,dpr,draw,last,perf=1,slow=0,previousFrame=0
let messageTimer,audio,pad
function notice(msg){
 clearTimeout(messageTimer);$('toast').textContent=msg;$('toast').hidden=false
 messageTimer=setTimeout(()=>$('toast').hidden=true,3700)
}
function popup(title,body){
 const d=$('dialog')
 d.onkeydown=null;d.scrollTop=0
 d.innerHTML='<button class="close" aria-label="关闭">'+icon('close')+'</button><h2>'+escapeText(title)+'</h2>'+body
 d.querySelector('.close').onclick=()=>d.close()
 if(!d.open)d.showModal()
}
$('dialog').onclick=e=>{
 const b=e.currentTarget.getBoundingClientRect()
 if(e.target===$('dialog')&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))$('dialog').close()
}
function chime(i=0){
 if(!audio||!state.sound)return
 let t=audio.currentTime,f=[392,494,587.33,740,880][i%5]
 for(const [j,k] of [[1,.056],[2,.013],[3.01,.005]]){
  let o=audio.createOscillator(),g=audio.createGain()
  o.frequency.value=f*j;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(k,t+.028);g.gain.exponentialRampToValueAtTime(.0001,t+2.7)
  o.connect(g).connect(audio.destination);o.start();o.stop(t+2.8)
 }
}
$('sound').onclick=()=>{
 audio??=new AudioContext()
 state.sound=!state.sound
 if(state.sound){
  audio.resume();chime()
  pad=setInterval(()=>{if(!document.hidden)chime(Math.floor(Math.random()*5))},4200)
 }else{clearInterval(pad);audio.suspend()}
 button('sound',state.sound?'sound':'muted','',state.sound?'关闭声音':'开启声音')
}
function theme(){
 const t=themes[Number(state.dark)]
 button('theme',t.icon,t.name,'切换到'+themes[Number(!state.dark)].name)
 document.body.classList.toggle('night',state.dark)
}
$('theme').onclick=()=>{state.dark=!state.dark;theme();markDirty();chime(3)}
$('settings').onclick=()=>{
 const options=[['low','低画质'],['reduced','减少动态效果'],['route','显示光之轨迹']]
 if(!flat.active)options[2]=['auto','地球自动旋转'];else if(!state.trip)options.pop()
 popup('世界设置',options.map(([k,n])=>'<label>'+n+'<input type="checkbox" id="cfg-'+k+'" '+(state[k]?'checked':'')+'></label>').join('')+'<p>'+(draw?'WebGL 2 · 自适应分辨率':'简化模式 · 当前设备无法使用 WebGL 2')+'</p><small>拖动旋转，滚轮或双指缩放。轻触地球放大，点照片看路线，缩小回到首页。</small><button id="credit">示例照片来源</button><button id="privacySettings">数据与隐私</button>')
 for(const [key] of options)$('cfg-'+key).onchange=e=>{
  state[key]=e.target.checked;markDirty()
  if(key==='reduced'){if(state.reduced)skipAnimation();document.body.classList.toggle('still',state.reduced)}
  if(key==='low'){perf=1;resize()}
 }
 $('credit').onclick=credits
 $('privacySettings').onclick=()=>privacyInfo($('settings').onclick)
}
function credits(){
 popup('示例照片来源',sample.places.flatMap(station=>photosAt(station).map(p=>({...p,name:station.name}))).map(p=>'<p><a href="https://commons.wikimedia.org/wiki/File:'+p.file+'" target="_blank" rel="noopener">'+p.name+' · '+p.label+'</a><br>'+p.by+' · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/'+p.lic+'/">CC '+p.lic.toUpperCase().replace('/',' ')+'</a></p>').join('')+'<small>来自 Wikimedia Commons，使用 960 像素预览图。示例时间和路线为演示编排，坐标为地标参考点。</small>')
}
button('mine','book','我的旅行','我的旅行')
button('start','compass','记录我的旅程')
button('explore','play','探索广州示例')
button('sound','muted','','开启声音')
for(let id of ['minus','plus','reset','settings'])button(id,id,'',$(id).ariaLabel)
theme()
function resize(){
 w=innerWidth;h=innerHeight
 dpr=min(devicePixelRatio||1,w<680?1.7:1.35)
 const density=state.low?.72:min(dpr,sqrt(2100000/(w*h)))*perf
 canvas.width=Math.round(w*density);canvas.height=Math.round(h*density)
 $('lights').width=w*dpr;$('lights').height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);mapSize()
}
function init(){
 try{draw=renderer(canvas)}catch(e){console.error(e);draw=null}
 if(!draw){canvas.style.opacity=0;notice('WebGL 不可用，已进入简化浏览模式')}
 else canvas.style.opacity=1
 resize()
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();draw=null;canvas.style.opacity=0})
canvas.addEventListener('webglcontextrestored',init)
addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>{
 last=undefined
 if(state.sound)document.hidden?audio.suspend():audio.resume()
})
function highlight(){
 const buttons=Array.from($('timeline').children)
 buttons.forEach((b,i)=>b.classList.toggle('active',i===state.selection+1))
 buttons[state.selection+1]?.scrollIntoView({behavior:state.reduced?'instant':'smooth',inline:'nearest',block:'nearest'})
}
function aim(x,y,z){
 state.auto=false
 state.tx=state.x+(((x-state.x)%360+540)%360)-180
 state.ty=clamp(y,-90,90);state.tz=z
}
function thumbnails(items,choose){
 const bar=document.createElement('div')
 bar.className='thumbnails';bar.setAttribute('role','group');bar.ariaLabel='地点照片'
 items.forEach((item,i)=>{
  const b=document.createElement('button')
  b.className='thumbChoice';b.type='button';b.ariaLabel='第 '+(i+1)+' 张照片'
  const img=new Image();img.src=item.photo;img.alt='';img.draggable=false
  b.append(img);b.onclick=()=>choose(i);bar.append(b)
 })
 return bar
}
function markPhoto(bar,index){
 for(const [i,b] of [...bar.querySelectorAll('.thumbChoice')].entries())b.setAttribute('aria-pressed',String(i===index))
}
function swipePhotos(el,step){
 let start,swiped=false
 el.addEventListener('pointerdown',e=>{
  if(!e.isPrimary)return
  start=[e.clientX,e.clientY];swiped=false
  el.setPointerCapture(e.pointerId)
 })
 el.onpointercancel=()=>{start=null}
 el.onpointerup=e=>{
  if(!start||!e.isPrimary)return
  const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null
  if(abs(dx)>32&&abs(dx)>abs(dy)*1.4){swiped=true;step(dx<0?1:-1)}
 }
 el.addEventListener('click',e=>{
  if(swiped&&e.detail){e.preventDefault();e.stopImmediatePropagation();swiped=false}
 },true)
}
function mountAlbum(card,p,trip){
 const items=photosAt(p),total=items.length,photo=card.querySelector('.photo')
 const image=photo.querySelector('img'),caption=card.querySelector('.caption small')
 const strip=thumbnails(items,show)
 let index=0
 const step=delta=>show(index+delta)
 function show(i){
  index=(i+total)%total
  const item=items[index],counter=(index+1)+' / '+total
  const text=trip.demo?p.date+' · '+item.label:(item.taken||'时间未知')+(located(p)?'':' · 未定位')
  image.src=item.photo;image.alt=p.name+' · '+counter
  caption.textContent=text
  if(total>1){
   markPhoto(strip,index)
   photo.querySelector('.photoIndex').textContent=counter
  }
  if($('dialog').open&&$('large')){
   $('large').src=item.photo;$('large').alt=image.alt
   $('photoLabel').textContent=item.label||''
   if(trip.demo)$('source').textContent='摄影 · '+item.by+' ↗'
   if(total>1){
    markPhoto($('viewerStrip').firstChild,index)
    $('viewerIndex').textContent=counter
   }
  }
 }
 if(total>1){
  photo.insertAdjacentHTML('beforeend','<span class="photoIndex" aria-live="polite"></span>')
  photo.after(strip)
  swipePhotos(photo,step)
  strip.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.stopPropagation();e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
   strip.children[index].focus({preventScroll:true})
  }
 }
 photo.onclick=()=>{
  popup(p.name,'<div class="viewer"><img id="large" draggable="false" alt=""></div>'+
   (total>1?'<div class="viewerNav"><button aria-label="上一张照片">'+icon('prev')+'</button><span id="viewerIndex" aria-live="polite"></span><button aria-label="下一张照片">'+icon('next')+'</button></div><div id="viewerStrip"></div>':'')+
   '<p>'+escapeText(p.address||p.demoAddress||'')+'</p><p id="photoLabel"></p>'+(trip.demo?'<button id="source"></button>':''))
  if(total>1){
   $('viewerStrip').append(thumbnails(items,show))
   const [back,forward]=$('dialog').querySelectorAll('.viewerNav button')
   back.onclick=()=>step(-1);forward.onclick=()=>step(1)
   swipePhotos($('large'),step)
   $('dialog').onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return
    e.preventDefault();e.stopPropagation();step(e.key==='ArrowLeft'?-1:1)
   }
  }
  if(trip.demo)$('source').onclick=credits
  show(index)
 }
 show(0)
}
function focusPlace(index){
 skipAnimation()
 const trip=state.trip;if(!trip)return
 const n=trip.places.length
 const i=(index+n)%n,p=trip.places[i]
 state.selection=i;highlight();chime(i)
 goPlace(p)
 const card=memoryCard(trip,i)
 card.querySelector('.close').onclick=()=>resetMap()
 $('prev').onclick=()=>focusPlace(i-1);$('next').onclick=()=>focusPlace(i+1)
 if(n===1)$('prev').hidden=$('next').hidden=true
}
function memoryCard(trip,i){
 const p=trip.places[i],card=$('card')
 card.hidden=false
 card.innerHTML='<button class="photo" aria-label="放大照片"><img alt=""></button><button class="close" aria-label="关闭记忆">'+icon('close')+'</button><div class="caption"><button id="prev" aria-label="上一站">'+icon('prev')+'</button><span><b>'+escapeText(p.name)+'</b><small></small></span><button id="next" aria-label="下一站">'+icon('next')+'</button></div>'
 if(p.address||p.demoAddress){
  const address=document.createElement('small');address.className='captionAddress'
  address.textContent=p.address||p.demoAddress;card.querySelector('.caption span').append(address)
 }else if(located(p)){
  const lookup=document.createElement('button');lookup.className='reverseAddress';lookup.textContent='查看附近地址'
  lookup.onclick=()=>nearbyAddress(p)
  card.querySelector('.caption span').append(lookup)
 }
 mountAlbum(card,p,trip)
 return card
}
function reset(){
 if(inRoute()){skipAnimation();resetMap();return}
 if(onGlobe()){home(true);return}
 aim(112,21,1);state.auto=!state.reduced
}
function home(keepAngle=false){
 if(inRoute()){zoomOutOfRoute(true);return}
 routeController?.abort()
 state.trip=null;state.selection=-1;flat.active=false;flat.online=false;flat.mode=null;flat.approach=null
 document.body.classList.remove('exploring','mapping','routeView','approach')
 for(const id of ['zoomLevels','mapUI','card','journey','worldSummary','routeInfo','skip','mapHint'])$(id).hidden=true
 stopTiles();$('pins').replaceChildren()
 state.returning=false;$('home').hidden=false
 aim(keepAngle===true?state.x:112,keepAngle===true?state.y:21,1)
}
$('skip').onclick=skipAnimation;$('brand').onclick=()=>home(true)
$('mine').onclick=library;$('explore').onclick=()=>openGlobe(true)
$('start').onclick=()=>{chime();edit()}
function zoom(f){changeZoom(f)}
$('minus').onclick=()=>zoom(.8);$('plus').onclick=()=>zoom(1.25);$('reset').onclick=reset
const pointers=new Map()
let tap,span=0
canvas.onpointerdown=e=>{
 if(onGlobe())$('card').hidden=true
 canvas.setPointerCapture(e.pointerId)
 pointers.set(e.pointerId,[e.clientX,e.clientY])
 tap=pointers.size===1?[e.clientX,e.clientY]:null;span=0;state.auto=false
}
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 const [x,y]=pointers.get(e.pointerId),a=e.clientX,b=e.clientY
 pointers.set(e.pointerId,[a,b])
 if(pointers.size===2){
  const [l,r]=pointers.values(),d=hypot(l[0]-r[0],l[1]-r[1])
  if(span>0)zoom(d/span)
  span=d;return
 }
 if(tap&&hypot(a-tap[0],b-tap[1])>4)tap=null
 const rate=56/max(50,state.radius*h)
 state.tx-=(a-x)*rate/max(.18,cos(state.ty*rad));state.ty=clamp(state.ty+(b-y)*rate,-90,90)
 state.offset=[clamp(state.offset[0]+(a-x)/w,-.6,.6),clamp(state.offset[1]+(b-y)/h,-.6,.6)]
}
canvas.onpointerup=e=>{
 pointers.delete(e.pointerId)
 if(tap&&hypot(tap[0]-e.clientX,tap[1]-e.clientY)<6){
  chime(2)
  const point=globePoint(...tap)
  if(!point)paint.burst(...tap)
  else if(!flat.active)openGlobe(false,point)
  else{
   aim(point.x,point.y,state.tz)
   zoom(1.55)
  }
 }
 tap=null
}
canvas.onpointercancel=e=>{pointers.delete(e.pointerId);tap=null}
canvas.onwheel=e=>{
 e.preventDefault()
 const f=exp(clamp(-e.deltaY*.0018,-.4,.4))
 const before=globePoint(e.clientX,e.clientY)
 zoom(f)
 if(before&&f>1&&onGlobe()){
  const weight=1-1/f
  state.tx+=wrap(before.x-state.x)*weight
  state.ty=clamp(state.ty+(before.y-state.y)*weight,-90,90)
 }
}
window.onkeydown=e=>{
 if($('dialog').open)return
 if(e.key==='Escape'){if(onGlobe()&&!$('card').hidden)$('card').hidden=true;else if(state.selection>=0)reset();else if(inRoute())zoomOutOfRoute();else if(onGlobe())home(true)}
 if(e.key==='Home')reset()
 if(e.key==='+'||e.key==='=')zoom(1.2)
 if(e.key==='-')zoom(.83)
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  let direction=e.key==='ArrowLeft'?-1:1
  if(state.trip)focusPlace(state.selection<0?(direction<0?-1:0):state.selection+direction)
  else{state.auto=false;state.tx+=direction*15}
 }
}
function render(now){
 requestAnimationFrame(render)
 if(document.hidden)return
 if(inRoute()&&!flat.approach){last=now;mapRender(now);return}
 if(now-previousFrame<(state.reduced?31:state.low?30:14))return
 if((state.reduced||!draw)&&!pointers.size&&now-previousFrame<65&&!state.sweep)return
 const dt=last?min(.09,(now-last)*.001):.016
 previousFrame=last=now
 if(dt>.041&&!state.low&&!state.reduced&&draw){
  if(++slow>36&&perf>.71){perf*=.84;resize();slow=0}
 }else slow=max(0,slow-.4)
 const still=state.reduced
 state.age+=dt;state.t+=still?0:dt
 if(state.auto&&!still&&!flat.active&&state.age>1.5)state.tx+=dt*3.05
 if(flat.approach){
  moveToTangent(now)
  if(!flat.approach){flat.dirty=true;mapRender(now);return}
 }
 const ease=still?1:1-exp(-dt*(pointers.size?24:onGlobe()||state.z>1.02?6:3.5))
 for(let k of ['x','y','z']){
  const dest=state['t'+k]
  state[k]=abs(dest-state[k])<.0001?dest:mix(state[k],dest,ease)
 }
 if(state.returning&&state.z<1.18)home(true)
 state.offset=state.offset.map(x=>x*exp(-dt*1.55))
 state.night=mix(state.night,+state.dark,still?1:1-exp(-dt*4))
 const mobile=w<700
 const eyeY=h<660?.31:mobile?.34:.359
 const r=homeRadius()
 const closeness=smooth((state.z-1)/max(.34,albumZoom()-1))
 const detail=smooth((r*state.z*h/detailRadius()-.58)/.5)
 const s={ratio:w/h,rot:rotation(state.x,state.y),t:state.t,night:state.night,journey:closeness,fly:0,regional:closeness,
  grow:still?1:clamp(state.age/2),offset:state.offset,quality:+!state.low,reveal:1,
  eye:[0,mix(eyeY+.004*sin(state.t*1.13),.5,closeness)],radius:r*state.z*(still?1:.77+.23*smooth(state.age/1.68))}
 state.radius=s.radius;state.eyeY=s.eye[1]
 if(detail<1||!onGlobe()){draw?.(s);paint(s)}
 $('lights').style.opacity=String(1-detail)
 if(onGlobe())paintGlobeMap(s)
 else if(flat.approach){
  // A tangent plane matched to the animated sphere's actual radius.
  if(detail>0){
   const view=tangent(state.x,state.y,s.radius*h)
   paintBase(view)
  }
  showLayer(detail)
 }

}
attachMap();init();document.body.classList.toggle('still',state.reduced);requestAnimationFrame(render)
ready.then(()=>{if(onGlobe()&&!flat.example)makeAlbums()})
