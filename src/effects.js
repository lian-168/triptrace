// Orthographic projection matches the analytic sphere in the fragment shader.
function project(lng,lat,s,alt=0){
 const x=lng*rad,y=lat*rad,a=sin(x)*cos(y),b=sin(y),c=cos(x)*cos(y)
 const v=s.rot,r=s.radius*h*(1+alt)
 return [w*.5+(a*v[0]+b*v[1]+c*v[2])*r,s.eye[1]*h-(a*v[3]+b*v[4]+c*v[5])*r,a*v[6]+b*v[7]+c*v[8]]
}
function effects(ctx){
 const rnd=random(378)
 const dust=Array.from({length:172},()=>[rnd(),rnd(),rnd(),rnd()])
 const flock=Array.from({length:15},(_,i)=>[rnd(),rnd(),rnd(),i%3])
 const flares=[]
 function glow(x,y,size,alpha=1,color='#ffd276'){
  const g=ctx.createRadialGradient(x,y,0,x,y,size)
  g.addColorStop(0,'#fffffd');g.addColorStop(.12,color);g.addColorStop(.45,color+'60');g.addColorStop(1,color+'00')
  ctx.globalAlpha=clamp(alpha);ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2)
 }
 function star(x,y,r,a,color='#ffdd83'){
  glow(x,y,r*2,a*.83,color)
  ctx.globalAlpha=clamp(a);ctx.fillStyle='#ffffee';ctx.beginPath()
  ctx.moveTo(x,y-r);ctx.quadraticCurveTo(x+.07*r,y-.08*r,x+.72*r,y)
  ctx.quadraticCurveTo(x+.07*r,y+.08*r,x,y+r);ctx.quadraticCurveTo(x-.07*r,y+.08*r,x-.72*r,y)
  ctx.quadraticCurveTo(x-.07*r,y-.08*r,x,y-r);ctx.fill()
 }
 function line(pts,width,color,alpha){
  ctx.lineJoin=ctx.lineCap='round'
  ctx.lineWidth=width;ctx.globalAlpha=clamp(alpha);ctx.strokeStyle=color;ctx.beginPath()
  let move=true
  for(const p of pts){if(!p){move=true;continue}ctx[move?'moveTo':'lineTo'](p[0],p[1]);move=false}
  ctx.stroke()
 }
 function path(pts,width,color,a){
  line(pts,width*7,color,a*.09);line(pts,width*3,color,a*.29);line(pts,width,'#fff7c5',a)
 }
 function orbit(s,r,cy){
  ctx.save();ctx.translate(w*.5,cy);ctx.rotate(-.262+.031*sin(s.t*.29));ctx.globalCompositeOperation='lighter'
  for(let ring=0;ring<2;ring++){
   const at=i=>{
    let x=r*(1.38+ring*.042)*cos(i),y=r*((.264+ring*.058)*sin(i)+.09)+ring*x*.046
    return sin(i)<0&&hypot(x,y)<r?null:[x,y]
   }
   const arc=Array.from({length:321},(_,i)=>at(i*PI/160))
   path(arc,ring?.58:1.2,'#ffb444',ring?.43:.83)
   for(let i=0;i<124;i++){
    const [p,q,a]=dust[i],pt=at(p*PI*2+s.t*.085)
    if(pt)glow(pt[0],pt[1]+(q-.5)*r*.061,1+3.6*a,.85)
   }
   for(let i=0;i<3;i++){
    let p=at(s.t*.17+2.094*i+ring*.65)
    if(p)star(...p,ring?6:11,.87)
   }
  }
  ctx.restore()
 }
 function drawPath(places,s,alpha,progress,home){
  const theme=themes[state.dark?1:0]
  const count=places.length-1,active=progress*count
  for(let i=0;i<count;i++){
   if(i>active)break
   const [a,b]=places[i],[c,d]=places[i+1]
   const delta=((c-a+540)%360)-180
   const at=u=>{
    const p=project(a+delta*u,b+(d-b)*u+sin(u*PI)*min(8,abs(delta)*.18),s,(home?.047:.02)*sin(u*PI))
    return p[2]>.016?p:null
   }
   const list=Array.from({length:49},(_,j)=>at(j/48*min(1,active-i)))
   path(list,home?1.15:2.65,theme.path,alpha)
   const u=(s.t*.29+i*.67)%1
   const p=at(active-i<1?active-i:u)
   if(p)glow(...p.slice(0,2),home?7:14,alpha)
  }
  for(let i=0;i<places.length;i++){
   if(i>active+.01)continue
   let [x,y,z]=project(...places[i],s)
   if(z<0)continue
   let a=alpha*min(1,z*8),pulse=sin(s.t*2.3+i*5)*.22+.94
   glow(x,y,(home?19:32)*pulse,a,theme.path)
   star(x,y,(home?9:16)*pulse,a,theme.light)
   const loop=(s.t*.41+i*.23)%1
   ctx.beginPath();ctx.arc(x,y,(home?4:7)+loop*(home?11:19),0,PI*2)
   ctx.strokeStyle=theme.light;ctx.globalAlpha=(1-loop)*a;ctx.lineWidth=1.4;ctx.stroke()
  }
 }
 function birds(s){
  for(let [a,b,q,g] of flock){
   let u=(.88+g*.31+s.t*(.021+g*.004)+a*.135)%1
   let x=(u*1.3-.15)*w,y=(.195+.099*g+.098*(b-.5)+.066*sin(u*7+g))*h
   let size=(.009+.015*q*q)*(1+.48*g)*min(h,w*.83)
   if(hypot(x-w*.5,y-s.eye[1]*h)<s.radius*h*.89&&g!==2)continue
   ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.rotate(-.22+sin(u*8+q)*.28)
   ctx.shadowBlur=3;ctx.shadowColor='#2f82a555'
   ctx.globalAlpha=.93;ctx.fillStyle='#fffef2'
   const beat=sin(s.t*(3.8+q)+a*36)*.31-.14
   ctx.beginPath();ctx.moveTo(-1,beat-.23);ctx.quadraticCurveTo(-.54,beat-.34,.01,-.1)
   ctx.quadraticCurveTo(.51,beat-.42,1,beat-.15);ctx.quadraticCurveTo(.5,beat-.24,.12,.11)
   ctx.lineTo(.19,.15);ctx.lineTo(-.13,.14);ctx.quadraticCurveTo(-.58,beat-.22,-1,beat-.23);ctx.fill()
   ctx.restore()
  }
 }
 function paint(s){
  ctx.clearRect(0,0,w,h)
  const r=s.radius*h,cy=s.eye[1]*h
  if(!draw)fallback(ctx,s,r,cy)
  ctx.save()
  if(!inRoute()){
   if(s.journey<.7)orbit(s,r,cy)
   if(!onGlobe()){
    for(const trip of visibleTrips()){
     for(const p of trip.places)if(located(p))drawPath([[p.x,p.y]],s,.95,1,true)
    }
   }
  }
  birds(s)
  ctx.globalCompositeOperation='lighter'
  const count=s.quality?dust.length:72
  for(let i=0;i<count;i++){
   const [a,b,c,d]=dust[i],x=w*a+sin(s.t*.31+d*22)*12+s.offset[0]*40*c,y=h*((b+2-(s.t*(.007+c*.017))%1)%1)
   const k=(.64+.33*sin(s.t*1.64+c*45))
   if(d>.866)star(x,y,2+c*4,k)
   else glow(x,y,1.1+c*3.2,k,themes[state.dark?1:0].spark)
  }
  for(let i=flares.length-1;i>=0;i--){
   let f=flares[i],age=(s.t-f.t)/1.7
   if(age>=1||state.reduced){flares.splice(i,1);continue}
   for(let j=0;j<27;j++){
    let [a,b,c]=dust[j],ang=a*PI*2,dist=(1-(1-age)**3)*(20+b*69)
    star(f.x+cos(ang)*dist,f.y+sin(ang)*dist-age*33,2+c*6,1-age)
   }
  }
  ctx.restore()
 }
 paint.burst=(x,y)=>flares.push({x,y,t:state.t})
 return paint
}
let flatAtlas
function fallback(c,s,r,y){
 let x=w/2
 let g=c.createLinearGradient(0,0,0,h)
 g.addColorStop(0,state.dark?'#05132e':'#167cc0');g.addColorStop(.65,state.dark?'#2f4565':'#a4eee9');g.addColorStop(1,'#043150')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 c.save();c.beginPath();c.arc(x,y,r,0,2*PI);c.clip();c.fillStyle=state.dark?'#163255':'#087bb1';c.fillRect(x-r,y-r,r*2,r*2)
 if(!flatAtlas||flatAtlas.region!==s.regional){
  const a=document.createElement("canvas");a.width=2048;a.height=1024;a.getContext("2d").drawImage(makeAtlas(),0,0,a.width,a.height);a.region=s.regional
  a.pixels=a.getContext('2d').getImageData(0,0,a.width,a.height).data;flatAtlas=a
 }
 const size=240,img=c.createImageData(size,size)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  let a=i/120-1,b=1-j/120,d=1-a*a-b*b
  if(d<0)continue
  let z=sqrt(d),m=s.rot,U=m[0]*a+m[3]*b+m[6]*z,V=m[1]*a+m[4]*b+m[7]*z,W=m[2]*a+m[5]*b+m[8]*z
  let k=(Math.floor((.5+Math.atan2(U,W)/2/PI)*2048)+2048*Math.floor((.5-Math.asin(V)/PI)*1024))*4
  let p=flatAtlas.pixels[k]>.5,lum=(.7+.23*b-.25*a+.21*z)*(state.dark?.52:1)
  img.data.set([...(p?[125,198,106]:[23,155,202]).map(v=>v*lum+67*(1-z)),255],4*(j*size+i))
 }
 const buf=document.createElement('canvas');buf.width=buf.height=size;buf.getContext('2d').putImageData(img,0,0)
 c.drawImage(buf,x-r,y-r,r*2,r*2);c.restore()
}
