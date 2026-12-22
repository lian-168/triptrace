// A TripTrace v1 archive is a sequence of length-prefixed JSON blocks.
// Encoding visits separately avoids materialising one giant JSON string.
const MiB=1024*1024
const archiveLimit=512*MiB
function archiveFile(trips){
 const blocks=[]
 function add(obj){
  const block=new Blob([JSON.stringify(obj)])
  if(block.size>32*MiB)throw Error('单个地点数据过大，请减少照片后重试。')
  const size=new DataView(new ArrayBuffer(4))
  size.setUint32(0,block.size)
  blocks.push(size.buffer,block)
 }
 add({format:'TripTrace',version:1,count:trips.length})
 for(const {title,places,road} of trips){
  add({title,count:places.length,road})
  for(const p of places)add(p)
 }
 const file=new Blob(blocks,{type:'application/octet-stream'})
 if(file.size>archiveLimit||trips.length>1000)throw Error('备份超过 512 MB 或 1000 条路线，请逐条导出。')
 return file
}
function requireArchive(ok){
 if(!ok)throw Error('备份损坏或格式不受支持，未更改本地记录。')
}
function archiveText(value,limit){
 requireArchive(typeof value==='string'&&value.length<=limit)
 return value
}
function archiveTime(value){
 if(!value)return
 const s=archiveText(value,19).replace(' ','T')
 requireArchive(/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(s))
 const d=new Date(s+'Z')
 requireArchive(Number.isFinite(+d)&&d.toISOString().startsWith(s))
 return value
}
async function checkPicture(src){
 requireArchive(src.length<8*MiB&&src.startsWith('data:image/jpeg;base64,/9j/')&&/^[a-zA-Z0-9+/]+={0,2}$/.test(src.slice(23)))
 const img=new Image()
 img.src=src
 try{
  await img.decode()
  requireArchive(img.naturalWidth>0&&img.naturalHeight>0&&Math.max(img.naturalWidth,img.naturalHeight)<=1440)
 }catch{throw Error('备份中有无法读取的照片，未导入任何路线。')}
 finally{img.removeAttribute('src')}
}
async function readArchive(file,progress=()=>{},verify=checkPicture){
 if(file.size>archiveLimit)throw Error('单个备份最多 512 MB。')
 let offset=0
 const decoder=new TextDecoder('utf-8',{fatal:true})
 async function next(){
  requireArchive(offset+4<=file.size)
  const length=new DataView(await file.slice(offset,offset+4).arrayBuffer()).getUint32(0)
  offset+=4
  requireArchive(length>0&&length<=32*MiB&&offset+length<=file.size)
  const raw=await file.slice(offset,offset+length).arrayBuffer()
  offset+=length
  let obj
  try{obj=JSON.parse(decoder.decode(raw))}catch{requireArchive(false)}
  requireArchive(obj&&typeof obj==='object'&&!Array.isArray(obj))
  return obj
 }
 const header=await next(),trips=[]
 const validCount=(n,limit)=>Number.isInteger(n)&&n>0&&n<=limit
 requireArchive(header.format==='TripTrace'&&header.version===1&&validCount(header.count,1000))
 async function picture(obj){
  requireArchive(obj&&typeof obj.photo==='string')
  await verify(obj.photo)
  return {photo:obj.photo,taken:archiveTime(obj.taken),label:archiveText(obj.label??'',1024)}
 }
 for(let i=0;i<header.count;i++){
  const {title,count,road}=await next()
  requireArchive(validCount(count,100)&&archiveText(title,36).trim())
  const trip={title:title.trim(),places:[]}
  if(road){
   const points=road.points
   requireArchive(Array.isArray(points)&&points.length>=2&&points.length<=500000&&Number.isFinite(road.distance)&&road.distance>=0)
   requireArchive(points.every(v=>Array.isArray(v)&&v.length===2&&located({x:v[0],y:v[1]})))
   trip.road={distance:road.distance,points}
  }
  let total=0
  for(let j=0;j<count;j++){
   const obj=await next(),extras=obj.extras??[]
   requireArchive(Array.isArray(extras)&&extras.length<visitLimit&&(total+=extras.length+1)<=100)
   const p={...await picture(obj),name:archiveText(obj.name,2048),extras:[]}
   if(obj.x!=null||obj.y!=null){
    requireArchive(located(obj));p.x=obj.x;p.y=obj.y
   }
   for(const key of ['address','locationSource'])if(obj[key]!=null)p[key]=archiveText(obj[key],2048)
   p.autoName=obj.autoName===true
   p.date=p.taken?p.taken.slice(5,10).replace('-','.'):('照片 '+(j+1))
   for(const other of extras)p.extras.push(await picture(other))
   trip.places.push(p)
   progress(Math.floor(offset/file.size*100))
  }
  trips.push(trip)
 }
 requireArchive(offset===file.size)
 return trips
}
function formatSize(n){
 if(n===0)return '0 MB'
 return n>=1024*MiB?(n/(1024*MiB)).toFixed(1)+' GB':n<MiB?Math.ceil(n/1024)+' KB':(n/MiB).toFixed(1)+' MB'
}
function vaultStats(trips){
 return trips.length+' 条路线 · '+trips.reduce((n,t)=>n+photoCount(t.places),0)+' 张照片'
}
function backupDownload(trips){
 if(!trips.length)return
 if(!confirm('备份含压缩照片、文件名、拍摄时间和精确地点，未加密。请保存在私人设备上，避免公开分享。继续导出？'))return
 try{
  const file=archiveFile(trips),a=document.createElement('a')
  a.href=URL.createObjectURL(file)
  a.download='TripTrace-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.triptrace'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  $('vaultMessage').textContent='已请求下载 '+formatSize(file.size)+'，请确认备份文件已保存。'
 }catch(error){$('vaultMessage').textContent=error.message}
}
async function importBackup(file){
 if(!file)return
 const message=$('vaultMessage'),panel=$('dialog')
 const active=()=>panel.open&&message.isConnected
 const tools=$('vaultTools')
 tools.inert=true
 message.textContent='正在检查备份…'
 try{
  const trips=await readArchive(file,n=>{
   if(!active())throw Error('取消恢复')
   message.textContent='正在检查照片 · '+n+'%'
  })
  if(!active())return
  if(!confirm('恢复 '+vaultStats(trips)+'？所有路线将作为新记录添加，同名自动改名，原记录不会被覆盖。')){
   message.textContent='已取消恢复。';return
  }
  message.textContent='正在写入本机…'
  const saved=await changeVault('restore',trips)
  if(active())await library('已恢复 '+vaultStats(saved)+'。')
  else notice('已恢复 '+vaultStats(saved))
 }catch(e){
  if(active())message.textContent=e.name==='QuotaExceededError'?'可用空间不足，未恢复任何记录。':e.message?.startsWith('备份')||e.message?.startsWith('单个')?e.message:'恢复失败，请检查备份和浏览器存储权限。'
 }finally{tools.inert=false}
}
