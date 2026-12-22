// One geographic camera. z measures globe radius relative to the opening shot.
// At street scale the sphere's local tangent plane and the map share a centre
// and pixels per degree, so zoom never has to pass through a world overview.
function homeRadius(){
 return min(h<660?.211:w<700?.245:.266,w/h*.403)
}
function albumZoom(){
 return max(1.48,min(.444,w/h*.497)/homeRadius())
}
const onGlobe=()=>flat.active&&flat.mode==='world'
const inRoute=()=>flat.active&&flat.mode==='route'
function detailRadius(){return max(w,h)*1.33}
function tangent(x,y,r){
 const lat=clamp(y,-89.99,89.99),c=max(.17,cos(lat*rad))
 return {x:wrap(x),y:lat,scale:r*rad*c,vertical:1/c}
}
function globePoint(px,py){
 const r=h*state.radius,a=(px-w/2)/r,b=(state.eyeY*h-py)/r
 if(!(a*a+b*b<=1))return null
 const z=sqrt(max(0,1-a*a-b*b)),m=rotation(state.x,state.y)
 const X=m[0]*a+m[3]*b+m[6]*z,Y=m[1]*a+m[4]*b+m[7]*z,Z=m[2]*a+m[5]*b+m[8]*z
 return {x:Math.atan2(X,Z)/rad,y:Math.asin(clamp(Y,-1,1))/rad}
}
function showLayer(alpha){
 const layer=$('mapUI')
 layer.hidden=alpha<=0
 layer.style.opacity=String(alpha)
 layer.style.pointerEvents=inRoute()?'auto':'none'
}
function openGlobe(example=false,point=null,z=albumZoom()){
 const anchor=point||(example?sample.places[0]:null)
 makeAlbums(example)
 if(anchor)aim(anchor.x,anchor.y,z)
 else aim(state.x,state.y,z)
 state.auto=false
}
function zoomOutOfRoute(toHome=false){
 const demo=!!state.trip?.demo
 const x=flat.x,y=flat.y,r=min(detailRadius()*1.38,flat.scale/max(.17,cos(y*rad))/rad)
 state.x=state.tx=x;state.y=state.ty=y;state.z=max(albumZoom(),r/(h*homeRadius()))
 openGlobe(demo,{x,y},toHome?1:albumZoom())
 state.returning=toHome
}
function approach(target){
 // Fly toward the album, then hand the last metres to the projected road layer.
 const now=performance.now(),r=detailRadius()*1.22
 const start=tangent(target.x,target.y,r)
 Object.assign(flat,start)
 const duration=state.reduced?0:1010
 flat.approach=duration?{start:now,duration,x:state.x,y:state.y,z:state.z,
  toX:state.x+wrap(target.x-state.x),toY:target.y,toZ:r/(h*homeRadius())}:null
 moveMap(target,state.reduced?0:770)
 if(flat.flight)flat.flight.start=now+duration
 showLayer(duration?0:1)
 document.body.classList.toggle('approach',!!duration)
 $('pins').style.opacity=duration?'0':'1'
 return duration
}
function endApproach(){
 flat.approach=null
 document.body.classList.remove('approach')
 $('pins').style.opacity='1'
 if(inRoute())showLayer(1)
}
function moveToTangent(now){
 const a=flat.approach
 const t=clamp((now-a.start)/a.duration)
 const p=smooth(t/.76),q=smooth(t)
 state.x=state.tx=mix(a.x,a.toX,p)
 state.y=state.ty=mix(a.y,a.toY,p)
 state.z=state.tz=a.z*(a.toZ/a.z)**q
 if(t>=1)endApproach()
}
function paintGlobeMap(s){
 const r=s.radius*h
 // Only turn on the local projection when the horizon is outside the viewport.
 const alpha=smooth((r/detailRadius()-.58)/.5)
 const layer=tangent(state.x,state.y,r)
 const moved=flat.x!==layer.x||flat.y!==layer.y||flat.scale!==layer.scale
 const layoutChanged=moved||flat.dirty||flat.pinEye!==s.eye[1]
 flat.pinEye=s.eye[1]
 Object.assign(flat,layer)
 if(flat.enableAtDetail&&layer.scale>100){flat.online=true;flat.enableAtDetail=false;syncAttribution()}
 if(flat.online)flat.vertical=1
 markLevel($('zoomLevels'),scaleLevel(flat.scale))
 showLayer(alpha)
 if(alpha>0&&(moved||flat.dirty)){
  if(flat.online&&flat.scale>100)paintTiles()
  else{stopTiles();paintBase(flat)}
  flat.dirty=false
 }
 if(!onGlobe())return
 if(alpha===0&&flat.online){flat.online=false;flat.enableAtDetail=localOnline;stopTiles();syncAttribution()}
 const projectMap=alpha>0?transform(flat).project:null
 const projectAlbum=(x,y)=>{
  const [a,b,front]=project(x,y,s)
  if(front<.05)return [-1000,-1000]
  if(!projectMap)return [a,b]
  const [u,v]=projectMap(x,y)
  return [mix(a,u,alpha),mix(b,v,alpha)]
 }
 if(layoutChanged){
  splitAlbums(flat.scale>36)
  placeStacks(projectAlbum)
  if(!alpha)flat.dirty=false
 }
 const fade=smooth((state.z-1)/.33)
 $('pins').style.opacity=String(fade)
 $('pins').style.visibility=fade<.08?'hidden':'visible'
 const hidden=flat.markers.length&&!flat.markers.some(m=>!m.b.hidden)
 $('mapHint').hidden=flat.markers.length>0&&!hidden
}
function changeZoom(f){
 if(inRoute()){panZoom(f);return}
 if(onGlobe())$('card').hidden=true
 state.auto=false
 let z=clamp(state.tz*f,.72,(flat.online?180000:4800)/(homeRadius()*h*rad*max(.17,cos(state.ty*rad))))
 if(!flat.active&&z>=1.12){openGlobe(false,null,max(z,1.22));return}
 if(onGlobe()&&f<1&&z<=1.15){home(true);return}
 state.tz=z
}
