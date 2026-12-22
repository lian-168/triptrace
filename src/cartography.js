// Flat world: equidistant cylindrical. Regional view: local equirectangular
// with the route centre as standard parallel. Optional tiles use EPSG:3857.
const art={
 day:{sea:['#145785','#318eb6','#48b4c4','#1c719e'],land:['#d0e0a3','#8fc08c','#accc88','#75ad8f'],outline:'#fff6cc',ink:'#22574c',water:'#4bacc7',road:'#fff3c3',roadEdge:'#7da278',boundary:'#376963',glow:'#bcffff'},
 night:{sea:['#08162f','#0b2c50','#14486a','#091c3c'],land:['#285271','#266478','#305d73','#244964'],outline:'#76c7dc',ink:'#caeded',water:'#5291b3',road:'#6fa1b0',roadEdge:'#174668',boundary:'#97cfdb',glow:'#268fc2'}
}
const geoNames=[
 ['南宁',108.32,22.82],['柳州',109.42,24.33],['桂林',110.2957,25.269],['北海',109.12,21.48],['梧州',111.28,23.48],['百色',106.62,23.90],['钦州',108.65,21.98],['玉林',110.16,22.63],['来宾',109.23,23.75],['贵港',109.60,23.11],['河池',108.06,24.69],['防城港',108.35,21.69],['崇左',107.36,22.38],['贺州',111.55,24.41],['阳朔',110.49,24.78],['龙胜',110.01,25.80],['三江',109.61,25.78],['融安',109.4,25.22],['宜州',108.65,24.49],['平乐',110.64,24.63],['荔浦',110.39,24.5],['大新',107.2,22.83],['巴马',107.26,24.14],['东兴',107.97,21.55],['凭祥',106.75,22.1],['靖西',106.42,23.13],['隆林',105.34,24.77],['平果',107.59,23.33],['灵山',109.29,22.42],['容县',110.56,22.86],['岑溪',110.99,22.92],['富川',111.28,24.82],['鹿寨',109.74,24.48],['全州',111.07,25.93],['东兰',107.37,24.51],['环江',108.26,24.83],['都安',108.1,23.93],['南丹',107.55,24.98],
 ['北京',116.41,39.90],['上海',121.47,31.23],['西安',108.94,34.34],['武汉',114.30,30.59],['重庆',106.55,29.56],['成都',104.07,30.57],['长沙',112.94,28.23],['昆明',102.83,24.88],['广州',113.26,23.13],['贵阳',106.63,26.65],['深圳',114.06,22.54],['珠海',113.58,22.27],['香港',114.17,22.32],['澳门',113.55,22.19],['海口',110.33,20.03],['三亚',109.51,18.25],['杭州',120.16,30.27],['南京',118.80,32.06],['厦门',118.09,24.48],['济南',117,36.65],['天津',117.2,39.13],['哈尔滨',126.64,45.75],['长春',125.32,43.82],['沈阳',123.43,41.8],['福州',119.3,26.08],['台北',121.56,25.04],['拉萨',91.13,29.65],['兰州',103.84,36.06],['乌鲁木齐',87.62,43.83],['湛江',110.36,21.27],['茂名',110.92,21.66],['肇庆',112.47,23.05],['云浮',112.04,22.92],['永州',111.61,26.42],['邵阳',111.47,27.24],['黔南',107.52,26.26],['河内',105.84,21.03],['海防',106.68,20.86],['下龙',107.05,20.95],['谅山',106.76,21.85],['高平',106.26,22.67]
]
const worldLabels=[['亚 洲',90,48],['欧 洲',23,53],['非 洲',18,6],['北 美 洲',-105,48],['南 美 洲',-59,-14],['大 洋 洲',134,-25],['南 极 洲',30,-80]]
const oceanLabels=[['太 平 洋',-145,-7],['印 度 洋',78,-26],['大 西 洋',-31,19],['北 冰 洋',-7,82]]
const wrap=x=>((x+180)%360+360)%360-180
const merc=y=>Math.asinh(Math.tan(clamp(y,-85.05112878,85.05112878)*rad))/rad
const invMerc=v=>Math.atan(Math.sinh(v*rad))/rad
const reliefImage=new Image()
reliefImage.src=geo.relief
let terrain,terrainTheme,roads,rivers
function landTexture(){
 const k=state.dark?'night':'day'
 if(terrain&&terrainTheme===k)return terrain
 const c=terrain??document.createElement('canvas')
 c.width=4096;c.height=2048
 const g=c.getContext('2d'),palette=art[k],v=g.createLinearGradient(0,0,180,2048)
 for(const [i,col] of palette.land.entries())v.addColorStop([0,.37,.61,1][i],col)
 g.fillStyle=v;g.fillRect(0,0,4096,2048)
 if(reliefImage.naturalWidth){
  g.globalCompositeOperation='overlay';g.globalAlpha=.6
  g.drawImage(reliefImage,0,0,4096,2048)
  g.globalAlpha=.35;g.globalCompositeOperation='multiply';g.drawImage(reliefImage,0,0,4096,2048)
 }
 g.globalAlpha=1;g.globalCompositeOperation='destination-in'
 // A binary land mask converted to alpha by drawing the source polygons.
 g.save();g.translate(2048,1024);g.scale(4096/360,-4096/360);g.fillStyle='#fff'
 g.beginPath();for(const poly of continents)trace(g,poly);g.fill()
 g.globalCompositeOperation='destination-out';g.beginPath();for(const poly of lakes)trace(g,poly);g.fill();g.restore()
 terrain=c;terrainTheme=k
 return terrain
}
reliefImage.onload=()=>{terrainTheme=null;if(typeof flat!=='undefined')flat.dirty=true}
function baseScale(){return min(w*.966/360,(h<530?h*.76:h*.81)/180)}
function transform(view){
 const {x,y,scale,vertical,online}=view
 const sx=scale,sy=online?sx:sx*vertical
 const ox=w/2,oy=h/2
 function project(lon,lat){
  return [ox+wrap(lon-x)*sx,oy+(online?merc(y)-merc(lat):y-lat)*sy]
 }
 function unproject(px,py){
  return [wrap(x+(px-ox)/sx),online?invMerc(merc(y)+(oy-py)/sy):clamp(y+(oy-py)/sy,-90,90)]
 }
 return {sx,sy,ox,oy,project,unproject}
}
function paintBase(view,c=$('mapBase')){
 const g=c.getContext('2d'),k=state.dark?'night':'day',p=art[k]
 const {sx,sy,ox,oy,project}=transform(view)
 const {x,y}=view,globeView=sx<9
 const worldWidth=360*sx,worldHeight=180*sy,top=oy+(y-90)*sy
 g.setTransform(c.width/w,0,0,c.height/h,0,0)
 const sea=g.createLinearGradient(0,0,0,h)
 p.sea.forEach((color,i)=>sea.addColorStop(i/3,color))
 g.fillStyle=sea;g.fillRect(0,0,w,h)
 const lit=g.createRadialGradient(w*.32,h*.37,0,w*.32,h*.37,w*.57)
 lit.addColorStop(0,state.dark?'#27c6fc22':'#a2f6ec70');lit.addColorStop(1,'#59c7fd00')
 g.fillStyle=lit;g.fillRect(0,0,w,h)
 const edge=ox+(-180-x)*sx
 const horizontal=w/(2*sx),north=y+h/(2*sy),south=y-h/(2*sy)
 const copies=worldWidth<w-1&&abs(x)<.0001?[0]:[-1,0,1].filter(i=>edge+i*worldWidth<w&&edge+(i+1)*worldWidth>0)
 const regions=view===flat?visitedRegions():[]
 if(sx>10){roads??=geo.roads.map(shape);rivers??=geo.water.map(shape)}
 for(const i of copies){
  const left=edge+i*worldWidth,center=x-i*360
  const visible=poly=>poly.box[2]>=center-horizontal&&poly.box[0]<=center+horizontal&&poly.box[1]<=north&&poly.box[3]>=south
  function path(list){
   g.beginPath();g.save();g.translate(ox-center*sx,oy+y*sy);g.scale(sx,-sy)
   for(const poly of list)if(visible(poly))trace(g,poly)
   g.restore()
  }
  function stroke(color,width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  g.save()
  g.beginPath();g.rect(left,top,worldWidth,worldHeight);g.clip()
  if(globeView){
   g.beginPath()
   for(let j=0;j<=360;j+=30){g.moveTo(left+j*sx,top);g.lineTo(left+j*sx,top+worldHeight)}
   for(let j=0;j<=180;j+=30){g.moveTo(left,top+j*sy);g.lineTo(left+worldWidth,top+j*sy)}
   g.setLineDash([1,5]);stroke('#e4ffff42',.8);g.setLineDash([])
  }
  g.lineJoin=g.lineCap='round'
  if(sx<=13){
   g.shadowColor=p.glow;g.shadowBlur=15;g.drawImage(landTexture(),left,top,worldWidth,worldHeight)
   g.shadowBlur=0
   path(continents);stroke(p.outline+'99',.72)
  }else{
   path(continents);stroke(p.glow+'79',8);stroke(p.outline,3)
   g.fillStyle=p.land[1];g.fill()
   if(reliefImage.naturalWidth){
    g.save();g.clip()
    g.globalAlpha=.45;g.globalCompositeOperation='overlay'
    g.drawImage(reliefImage,left,top,worldWidth,worldHeight)
    g.restore()
   }
   path(lakes);g.fillStyle=p.water;g.fill()
  }
  if(sx>10){
   for(const r of areas()){
    if(!r.polys.some(visible))continue
    path(r.polys)
    g.setLineDash([5,4]);stroke(p.boundary+'80',.9);g.setLineDash([])
   }
  }
  for(const {area} of regions){
   if(!area.polys.some(visible))continue
   path(area.polys)
   g.fillStyle=state.dark?'#f7bf613f':'#fff2a332';g.fill('evenodd')
   g.shadowColor='#ffbe3f';g.shadowBlur=6
   stroke(state.dark?'#f8d585':'#fff0b0',globeView?1.25:2.2);g.shadowBlur=0
  }
  if(sx>10){
   path(rivers);stroke(p.water+'de',clamp(sx/100,1,3))
   path(roads);stroke(p.roadEdge+'77',2.7);stroke(p.road+'ce',1.25)
  }
  g.restore()
 }
 function label(name,u,v,style,size){
  const [a,b]=project(u,v)
  if(a<12||a>w-12||b<65||b>h-35)return
  if(view===flat&&flat.mode==='world'&&flat.markers.some(m=>{
   const [cx,cy]=project(m.p.x,m.p.y)
   return abs(cx-a)<(w<700?64:108)&&abs((cy<163?cy+75:cy-75)-b)<93
  }))return
  const ocean=style==='ocean',city=style==='city'
  g.save()
  g.font=(city?'500 ':'600 ')+size+'px '+(city?'sans-serif':'"Songti SC",serif')
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle=ocean?'#eefaffaa':p.ink
  if(city){
   g.strokeStyle=state.dark?'#1c4758':'#ecf5cb';g.lineWidth=3
   g.beginPath();g.arc(a,b,2.3,0,2*PI);g.stroke();g.fill();g.strokeText(name,a,b+13)
  }else{g.shadowColor=state.dark?'#153746':'#fff9de';g.shadowBlur=ocean?0:4}
  g.fillText(name,a,b+(city?13:0));g.restore()
 }
 if(globeView){
  for(const [n,a,b] of worldLabels)label(n,a,b,'land',clamp(sx*5.3,11,24))
  if(w>620)for(const [n,a,b] of oceanLabels)label(n,a,b,'ocean',clamp(sx*3.6,12,17))
 }else{
  const boxes=[]
  for(const p of view===flat?state.trip?.places||[]:[])if(located(p)){
   const [a,b]=project(p.x,p.y);boxes.push([a,b-30,55,61])
  }
  for(const [n,a,b,pop] of [...geoNames,...placeLabels(view).map(a=>a.slice(0,3)),...geo.cities]){
   if(pop&&pop<1000000&&sx<55)continue
   const [px,py]=project(a,b)
   if(px<0||px>w||py<0||py>h||boxes.some(([u,v,dx,dy])=>abs(px-u)<dx&&abs(py-v)<dy))continue
   boxes.push([px,py,clamp(n.length*9,49,116),33]);label(n,a,b,'city',sx>85?13:12)
  }
 }
}
