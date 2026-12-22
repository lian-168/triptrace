const screenVS=`#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 uv=vec2(p.x,1.-p.y);
 gl_Position=vec4(p*2.-1.,0,1);
}`
const skyFS=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D noiseTex,atlas;
uniform vec2 eye,offset,px;
uniform float ratio,t,night,radius,regional,journey,fly,quality;
uniform mat3 rot;
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
float n(vec2 p){
 vec2 u=fract(p);
 return texture(noiseTex,(floor(p)+u*u*(3.-2.*u)+.5)/256.).r;
}
mat2 swirl=mat2(1.61,1.21,-1.21,1.61);
float fb(vec2 p){
 float a=0.,w=.5;
 for(int i=0;i<6;i++){a+=w*n(p);p=swirl*p+17.;w*=.5;}
 return a;
}
vec3 tint(vec3 a,vec3 b){return mix(a,b,night);}
vec3 bank(vec3 base,vec2 p,float level,float scale,float seed,float shade){
 float x=p.x;
 float bottom=level+.28;
 float top=level+.135*exp(-sq(x*2.3))+.036*sin(x*8.+seed);
 if(p.y<top-.225||p.y>bottom+.18)return base;
 vec2 w=(p+vec2(seed-t*.005*scale,seed))*(3.1/scale);
 w.y*=1.21;
 float wisps=fb(w*2.2+vec2(0.,t*.013));
 w+=.45*(wisps-.5);
 float v=fb(w);
 float density=(p.y-top)+scale*(.55*(v-.49)+.18*(wisps-.47));
 float alpha=smoothstep(-.012,.009,density)*(1.-smoothstep(bottom-.09,bottom+.12,p.y-.14*v));
 float soft=sat(.79-density*4.8+1.95*(v-.51)+.58*(wisps-.5));
 float lit=sat(soft+.05+.58*(wisps-.52));
 vec3 shadow=tint(vec3(.367,.634,.851),vec3(.065,.145,.32));
 vec3 color=mix(shadow,tint(vec3(1.,.978,.962),vec3(.36,.57,.8)),lit);
 color+=tint(vec3(.16,.15,.115),vec3(.1,.18,.29))*exp(-abs(density)*32.);
 color+=.15*(wisps-.4);
 return mix(base,color,alpha*shade);
}
vec3 sky(vec2 p){
 vec2 sun=vec2(ratio*.254,.15);
 vec2 ray=p-sun;
 float d=length(ray);
 // In daylight the open sky is a continuous atmospheric gradient.
 vec3 a=tint(vec3(.165,.424,.775),vec3(.014,.036,.132));
 vec3 b=tint(vec3(.366,.764,.934),vec3(.049,.143,.32));
 vec3 c=tint(vec3(1.,1.,.927),vec3(.21,.36,.54));
 vec3 col=mix(mix(a,b,smoothstep(-.14,.395,p.y)),c,smoothstep(.31,.675,p.y));
 if(night>.01){
  vec2 streak=p*vec2(1.8,9.2);
  float cirrus=fb(streak+2.4*fb(p*3.3)-t*.012);
  col+=vec3(.35,.47,.53)*smoothstep(.49,.81,cirrus)*.0552*night;
  vec2 cell=p*136.;vec2 id=floor(cell);
  float star=n(id*1.613);
  col+=smoothstep(.91,1.,star)*exp(-length(fract(cell)-.5)*16.)*(1.+.5*sin(t*2.+star*351.))*night*2.;
  col+=vec3(.04,.12,.18)*pow(cirrus,3.)*night;
 }
 col+=tint(vec3(.236,.175,.13),vec3(.165,.24,.31))*exp(-d*4.2);
 col=bank(col,p+offset*.06,.27,.73,14.,.89);
 col=bank(col,p+offset*.12,.327,1.05,27.,1.);
 if(quality>.5)col=bank(col,p+offset*.24,.46,.87,32.,.94);
 float angle=atan(ray.y,ray.x);
 float beam=.68*n(vec2(angle*5.+t*.04,0.))+.32*n(vec2(angle*11.,4.));
 beam=mix(.5,beam,mix(1.-smoothstep(.10,.41,d),1.,night));
 col+=tint(vec3(.75,.68,.46),vec3(.23,.42,.62))*(.74+.51*beam)*(.23*exp(-d*9.)+.037*exp(-d)*beam);
 col+=tint(vec3(.66,.411,.236),vec3(.2,.32,.44))*(.82*exp(-d*16.)+.26*exp(-d*5.));
 col+=tint(vec3(1.,.94,.72),vec3(.9,.96,1.))*(1.-smoothstep(.024,.027,d));
 float horizon=.623;
 if(p.y>horizon){
  float z=p.y-horizon;
  vec2 sea=vec2(p.x,1.6)/(z+.036);
  float waves=fb(sea*vec2(2.1,4.)+vec2(t*.26,t*.67));
  float light=exp(-sq((ray.x+.52*(waves-.5))/(.08+.61*z)))*(1.-.69*smoothstep(.08,.35,z));
  vec3 water=mix(tint(vec3(.45,.865,.904),vec3(.094,.25,.4)),tint(vec3(.016,.428,.59),vec3(.018,.055,.18)),smoothstep(0.,.34,z));
  water+=tint(vec3(.43,.49,.44),vec3(.16,.25,.3))*(waves-.37+light*.47);
  water+=tint(vec3(1.,.94,.71),vec3(.47,.73,1.))*(.56*smoothstep(.65,.81,waves+light*.19));
  col=mix(col,water,smoothstep(0.,.024,z));
 }
 return col;
}
vec3 globe(vec3 normal){
 vec3 point=rot*normal;
 vec2 ll=vec2(atan(point.x,point.z),asin(clamp(point.y,-1.,1.)));
 vec2 map=vec2(.5+ll.x/6.2831853,.5-ll.y/3.141593);
 vec2 v=map*vec2(360.,180.);
 float polar=smoothstep(1.06,1.39,abs(ll.y));
 vec2 frozen=point.xz*62.;
 // Keep geography fixed. Noise affects shading, never the coast.
 vec2 warp=vec2(fb(v*.35),fb(v*.35+30.5))-.5;
 vec2 tc=map;
 float sm=textureLod(atlas,tc,4.).r;
 float coast=textureLod(atlas,tc,.72).r;
 float relief=fb(v*.18+warp*.43);
 float ridges=1.-abs(fb(v*.52+relief*2.7)*2.-1.);
 float fine=fb(v*2.);
 float m=coast*.87+sm*.13;
 float land=smoothstep(.48,.53,m);
 float beach=smoothstep(.39,.545,m)*(1.-smoothstep(.54,.66,m));
 float ridge=pow(ridges,3.)*smoothstep(.38,.72,relief);
 float height=land*(.29+relief*.48+ridge*1.1+.15*fine)+sm*.36;
 vec2 slope=vec2(dFdx(height),-dFdy(height))*min(4.,radius/px.y*.013);
 vec3 sn=normalize(normal-vec3(slope,0.));
 vec3 light=normalize(vec3(.63,.72,.39));
 float l=dot(sn,light),nl=dot(normal,light);
 float edge=1.-normal.z;
 float shallow=sat(sm*1.3+m*.5+1.2*(relief-.41));
 vec3 water=mix(vec3(.014,.345,.603),vec3(.025,.819,.828),shallow);
 water=mix(water,vec3(.45,.969,.87),smoothstep(.06,.46,m));
 float desert=smoothstep(.51,.77,relief);
 vec3 soil=mix(vec3(.045,.393,.338),vec3(.58,.812,.275),sat(relief*1.57-.21+(fine-.5)*.56));
 soil=mix(soil,vec3(.933,.82,.445),desert*.75);
 soil=mix(soil,vec3(.9,.99,.97),smoothstep(.63,.93,ridge)*.85);
 vec3 color=mix(water,soil,land);
 color=mix(color,vec3(1.,.952,.69),beach*.87);
 color=mix(color,vec3(.91,.987,1.),land*smoothstep(1.16,1.39,abs(ll.y)+.34*(fb(frozen*.2)-.5)));
 float lum=.6+.52*nl+.24*(l-nl);
 color*=lum;
 color+=vec3(.012,.087,.19)*(1.-nl);
 color+=vec3(1.,.91,.58)*pow(max(0.,dot(normal,normalize(light+vec3(0,0,1.)))),24.)*(1.-land)*(.3+.4*fine);
 vec3 deep=mix(vec3(.017,.095,.238),vec3(.075,.38,.446),land*.75);
 deep*=.68+nl*.38+l*.25+fine*.24;
 deep+=vec3(.19,.75,.8)*beach*.56;
 deep+=vec3(1.,.74,.26)*smoothstep(.695,.77,fine)*land*(1.-ridge)*.94;
 color=tint(color,deep);
 color=mix(color,tint(vec3(.85,.938,.999),vec3(.15,.31,.53))*(.74+.34*nl+.27*fb(frozen)),polar*land);
 // Carry the cloud field continuously over the Pacific map seam.
 vec2 curl=vec2(t*.024,0.);
 vec2 cw=v*vec2(.066,.122)+curl;
 cw+=vec2(warp.x*.13,sin(cw.x*.83)*.55+fb(cw*.65)*1.43);
 float cloud=fb(cw);
 if(abs(ll.x)>2.86){
  vec2 joinUV=vec2(-point.x*3.8,point.y*7.)+curl+15.;
  vec2 flow=joinUV+vec2(fb(joinUV),.43*fb(joinUV*.65));
  cloud=mix(cloud,fb(flow),smoothstep(2.86,3.13,abs(ll.x)));
 }
 cloud=mix(cloud,fb(frozen*.18),polar);
 float f=smoothstep(.53,.725,cloud)*(1.-regional*.78);
 color*=1.-.17*smoothstep(.48,.64,cloud);
 color=mix(color,tint(vec3(.985,1.,1.),vec3(.265,.45,.64))*(.84+.3*nl),f*.9);
 // Multiple scattering over the limb.
 color=mix(color,tint(vec3(.27,.868,1.),vec3(.058,.46,.76)),.72*pow(edge,1.65));
 color+=tint(vec3(.65,.67,.59),vec3(.24,.58,.75))*pow(edge,4.)*(1.+nl*.52);
 color+=tint(vec3(1.,.88,.48),vec3(.45,.7,.96))*pow(max(0.,nl),7.)*.21;
 return color;
}
void main(){
 vec2 p=vec2((uv.x-.5)*ratio,uv.y);
 vec2 gp=(p-eye)/radius; gp.y=-gp.y;
 float d=length(gp);
 vec3 col=vec3(0.);
 if(d>.994){
  col=sky(p+offset*.045);
  float a=max(0.,d-1.);
  float shine=clamp(.48+.42*gp.x+.38*gp.y,.2,1.);
  col+=tint(vec3(.78,.898,.8),vec3(.16,.58,1.))*(.73*exp(-a*41.)+.43*exp(-a*6.))*shine;
 }
 if(d<1.){
  vec3 normal=vec3(gp,sqrt(max(0.,1.-d*d)));
  col=mix(globe(normal),col,smoothstep(.995,1.,d));
 }
 // Fly through depth slices of the cloud volume. The near samples
 // expand and disperse faster than the wisps beyond the planet.
 if(fly>.001){
  vec2 ray=p-vec2(0.,.45);
  for(int i=0;i<5;i++){
   float layer=float(i)*.22;
   float z=fly*1.6+layer-.48;
   if(z<.01)continue;
   vec2 q=ray*z*3.+vec2(8.*layer,layer*25.+t*.06);
   float body=fb(q+fb(q*1.35)*.68);
   float alpha=smoothstep(.34,.69,body+.26*fly+.13*length(ray)-.19);
   vec3 mist=tint(vec3(.66,.85,.95),vec3(.11,.23,.41))+vec3(.54,.37,.27)*body;
   col=mix(col,mist,alpha*smoothstep(0.,.32,z)*smoothstep(.0,.33,fly));
  }
 }
 float grain=texture(noiseTex,gl_FragCoord.xy/256.).r-.5;
 float grainMask=max(night,max(1.-smoothstep(.995,1.,d),smoothstep(.46,.63,p.y)));
 frag=vec4(col+grain*.022*grainMask,1.);
}`
