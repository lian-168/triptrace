// Meshes and translucent flower heads share a perspective camera. Motion is
// (height above root, wind phase, material kind or flower head radius).
const meadowVS=`#version 300 es
layout(location=0) in vec3 xyz;
layout(location=1) in vec3 paint;
layout(location=2) in vec3 motion;
uniform float ratio,night,t,grow,journey,fly,flowers;
uniform vec2 offset,px;
out vec3 col,pos;
out float kind;
void main(){
 vec3 v=xyz;
 float blade=motion.x;
 float k=smoothstep(0.,1.,grow*1.65-.3*abs(v.x)-motion.y*.25);
 float breeze=sin(v.x*5.5+v.z*8.+t*1.54)+.52*sin(v.x*22.-t*1.97+motion.y);
 v.y-=blade*(1.-k);
 v.x+=blade*(.23*breeze-.19)*k;
 pos=v;
 float cam=smoothstep(0.,1.,journey);
 v.x-=offset.x*.107+sin(t*.22)*.0025;
 v.y+=offset.y*.071-cam*(.82+v.z*.43)-fly*.11;
 float z=v.z-fly*.23;
 gl_Position=vec4(2.*v.x/ratio,-.13*z+2.*(v.y-.32),z*.92-.55,z);
 kind=motion.z;
 gl_PointSize=clamp(k*motion.z/(px.y*z),1.,120.);
 float haze=1.-exp(-.133*max(z-1.15,0.));
 vec3 c=paint+vec3(.07,.085,.045)*breeze*blade*5.;
 vec3 noon=mix(c,vec3(.683,.865,1.),haze);
 vec3 dusk=mix(c*vec3(.105,.24,.43)+vec3(.018,.046,.131),vec3(.158,.286,.512),haze);
 col=mix(noon,dusk,night);
 if(flowers>.5){
  col=mix(c,mix(vec3(.43,.795,1.),vec3(1.,.826,.42),motion.y),night);
  kind=motion.y;
 }
}`
const meadowFS=`#version 300 es
precision highp float;
in vec3 col,pos;
in float kind;
uniform vec2 eye,px;
uniform float journey,radius,ratio,night,flowers,t;
uniform sampler2D noiseTex;
out vec4 frag;
void main(){
 vec2 st=gl_FragCoord.xy*px;
 vec2 q=vec2((st.x-.5)*ratio,1.-st.y)-eye;
 if(length(q)<radius*1.002)discard;
 if(flowers>.5){
  float r=length((gl_PointCoord-.5)*vec2(2.,2.1));
  float blur=1.-smoothstep(.56,.81,pos.z);
  float core=1.-smoothstep(.224-.1*blur,.355+.20*blur,r);
  float halo=max(0.,1.-r);
  float glow=.74+.26*sin(kind*134.+t*1.86+pos.x*4.);
  float opacity=(core+.56*halo*halo)*(.78+.22*glow)*(1.-.26*blur);
  frag=vec4(col+vec3(.17,.11,.06)*halo*glow,opacity*(1.-.36*night));
  return;
 }
 vec3 color=col;
 if(kind<-.5){
  vec2 uv=pos.xy+vec2(pos.z*.55,0.);
  if(kind < -1.5){
   uv=pos.xz;
   float seeds=texture(noiseTex,uv*vec2(.96,1.78)).r;
   float fleck=texture(noiseTex,uv*.35).r;
   color+=vec3(.088,.093,.042)*(seeds-.46+.63*(fleck-.5))*(1.-.76*night);

  }
  float soft=texture(noiseTex,uv*.028).r-.5;
  float grain=texture(noiseTex,uv*.115).r-.5;
  color+=(soft*.025+grain*.015)*(1.-night*.75);
 }
 frag=vec4(color,1.);
}`
function landscape(ratio,low){
 const rnd=random(313),verts=[],heads=[]
 const {cos,sin,max,min,pow,exp,abs,PI}=Math
 const vert=([p,c,m=0,phase=0,kind=-1])=>verts.push(...p,...c,m,phase,kind)
 const quad=(a,b,c,d)=>{vert(a);vert(b);vert(c);vert(c);vert(b);vert(d)}
 const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 const gain=(a,l)=>a.map(v=>v*l)
 const saturate=v=>min(1,max(0,v))
 const smooth=v=>{v=saturate(v);return v*v*(3-2*v)}
 const bell=(v,k)=>exp(-v*v*k)
 const aspect=min(1,ratio/1.3),portrait=1-aspect
 const world=(u,v,z)=>[u*ratio*z,.32+(.565-v)*z,z]
 // Form each headland from a crown, a grassy shoulder and an eroded
 // overhang. Rings share vertices; illumination varies with the slope.
 function bluff(u,v,z,w,h,seed,light){
  const [cx,cy]=world(u,v,z),rx=w*z*ratio,rz=min(w*ratio*.62,.16)*z
  const count=low?32:64
  const rings=[[0,0],[.32,.012],[.55,.035],[.77,.068],[.9,.098],[.96,.122],[.98,.156],[.99,.22],[1,.32],[1.03,.49],[1.08,.65],[1.14,.8],[1.27,.94],[1.33,1]]
  const grass=[.563,.803,.36],dark=[.035,.126,.215]
  let prev
  for(const [r,f] of rings){
   const row=[]
   for(let i=0;i<count;i++){
    const a=2*PI*i/count,dx=cos(a),dz=sin(a)
    const ridge=.112*sin(3*a+seed)+.068*sin(5*a+seed*2)+.021*cos(9*a+seed)
    const radius=r*(1+ridge+.024*sin(4*a+f*8+seed))*(.79+.21*smooth(f*1.2))
    const x=cx+rx*(radius*dx+f*.22*sin(seed))
    const depth=z+rz*radius*dz
    // Let the sunlit shoulder descend into the bay, then level at the waterline.
    const inland=-Math.sign(u)*dx*radius
    const shelf=smooth((inland+.05)*1.07)
    const bend=.025*sin(4*a+seed)+.021*cos(2*a)
    const crown=.49*shelf+.18*radius*radius+bend*r
    const y=cy-h*z*(f+(1-f)*crown)
    const sun=saturate(.37+.52*dx-.16*dz+.16*sin(4*a+seed))
    const beam=pow(sun,3)*(.65+.35*cos(2*a+seed))
    const cliff=blend(dark,[.24,.398,.52],.05+sun*.22+.29*f)
    let rock=blend(cliff,[.758,.779,.682],beam*light*(1-.76*f)*.83)
    rock=blend(rock,[.27,.54,.646],smooth((f-.5)*2)*.45)
    const turf=blend([.044,.321,.298],grass,saturate(light*(.64+.25*dx*r+.21*cos(a+seed)*r)))
    const lip=bell(f-.095,2600)*(.3+.7*sun)*light
    let color=blend(rock,turf,1-smooth((f-.103+.022*sin(a*4+seed))/.135))
    color=blend(color,[1,.985,.68],.45*lip)
    color=blend(color,[.45,.761,.829],.33*smooth((f-.54)*2.3))
    row.push([[x,y,depth],color])
   }
   if(prev)for(let i=0;i<count;i++){let k=(i+1)%count;quad(prev[i],prev[k],row[i],row[k])}
   prev=row
  }
 }
 // Two headlands frame the open bay, with one small arch on the west shore.
 const drop=.117*portrait
 bluff(-.475,.439+drop,4.5,.162,.247-drop,3,.93)
 bluff(.471,.494+drop,5.88,.177,.169-drop,7,1.)
 function gateway(u,v,z,size){
  const [x,y]=world(u,v,z)
  const stone=[.135,.288,.371],edge=[.89,.862,.602],cap=[.58,.738,.62]
  const part=(a,b,c,d)=>{
   const at=(i,j,k,color)=>[[x+i*size,y+j*size,z+k*size],color]
   const lf=at(a,b,-.1,stone),rf=at(c,b,-.1,gain(stone,1.33)),lt=at(a,d,-.1,stone),rt=at(c,d,-.1,gain(stone,1.5))
   const back=at(c,d,.112,edge)
   quad(lf,rf,lt,rt);quad(rf,at(c,b,.112,edge),rt,back);quad(lt,rt,at(a,d,.112,cap),back)
  }
  for(const side of [-1,1]){
   let k=side*.33
   part(k-.123,-.64,k+.123,.135);part(k-.08,.13,k+.08,.89);part(k-.106,.78,k+.106,.92)
  }
  part(-.49,.91,.49,1.038);part(-.35,1.035,.35,1.105)
  const gem=(u,v)=>[[x+u*size,y+v*size,z-.115*size],[1,.92,.51]]
  quad(gem(0,.40),gem(-.084,.56),gem(.084,.56),gem(0,.72))
 }
 if(ratio>.85)gateway(-.443,.454,4.5,.161)
 // The near hillside falls below the camera in the centre. The sea and
 // reflections remain visible all the way down to the home actions.
 function field(side){
  const left=side<0
  const shape=(u,d)=>{
   const z=1.65-1.15*d
   const edge=(left?.056:.074)+.027*sin(5*d+side)
   const incline=smooth((u-edge)/.414)
   const fold=.021*sin(12*u+side*1.65+3*d)+.019*cos(27*u+side+6*d)+.008*sin(39*u+side+4*d)
   const v=1.124-(left?.502:.449)*incline+fold+.265*d+.29*pow(d,5)+portrait*.096
   return world(side*u,v,z)
  }
  function tint(u,d){
   const crest=exp(-d*7)
   const sweep=.53+.26*sin(16*u-5*d+side)+.19*sin(27*u+7*d)+.07*cos(39*u-11*d)
   const sun=saturate(.24+.51*sweep+.36*crest-.16*d+.094*side)
   let c=blend([.026,.217,.199],[.271,.643,.413],sun)
   c=blend(c,[.795,.887,.336],smooth(sun-.12))
   return blend(c,[1,.988,.64],crest*.28)
  }
  const columns=low?54:96,rows=low?22:40
  let prev
  for(let j=0;j<=rows;j++){
   const d=j/rows,row=[]
   for(let i=0;i<=columns;i++){
    const u=.04+.68*i/columns
    row.push([shape(u,d),tint(u,d),0,0,-2])
    if(i&&prev)quad(prev[i-1],prev[i],row[i-1],row[i])
   }
   prev=row
  }
  const density=15800
  const amount=Math.floor(density*(low?.4:1)*(.54+.46*aspect))
  for(let i=0;i<amount;i++){
   const u=.094+rnd()*.548,d=rnd(),q=rnd(),a=shape(u,d),[x,y,z]=a
   if(.565+(.32-y)/z>1.18)continue
   const light=tint(u,d),g=rnd()
   const height=(.006+.026*q*q)*(.764+.236*sin(x*8+z*18))
   const width=(.042+.09*g)*height,tip=x+height*(rnd()-.64)*.51
   vert([[x-width,y-.002,z],gain(light,.77),0,0,0])
   vert([[x+width,y-.002,z],light,0,0,0])
   vert([[tip,y+height,z],blend(light,[.958,1,.48],q*.53),height,g,0])
   const cluster=.5+.26*cos(23*u+5*d+side)+.22*sin(42*u-16*d)
   if(rnd()>.053+.29*cluster*cluster+.21*exp(-d*15))continue
   const stem=height*(1.36+rnd()*1.17)
   const tone=rnd(),lilac=sin(u*14-d*7+side*3)>.63
   const petal=tone<.55?[1,1,.82]:lilac?[1,.41,.56]:[1,.825,.195]
   const size=(.0052+pow(rnd(),3)*.0178)*1.14
   const center=[tip,y+stem,z-.0002]
   vert([[x-width*.3,y,z],light,0,0,0])
   vert([[x+width*.3,y,z],light,0,0,0])
   vert([center,[.784,.887,.413],stem,g,0])
   heads.push(...center,...petal,stem,g,size)
  }
 }
 field(-1);field(1)
 const packed=new Float32Array(verts.length+heads.length)
 packed.set(verts);packed.set(heads,verts.length)
 return {packed,triangles:verts.length/9,flowers:heads.length/9}
}
