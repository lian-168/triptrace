// Keep the v0.1 database and keys. A legacy record has revision zero.
const drafts=new Map()
let loadFailed=false
const tripId=()=>crypto.randomUUID?.()??('t'+Date.now()+Math.random())
const titleKey=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
function copyTitle(title,used){
 for(let i=1;;i++){
  const suffix=' · 副本'+(i===1?'':' '+i)
  const name=title.slice(0,36-suffix.length).replace(/[\ud800-\udbff]$/,'').trimEnd()+suffix
  if(!used.has(titleKey(name)))return name
 }
}
function vaultTransaction(write,run){
 return new Promise((resolve,reject)=>{
  const op=indexedDB.open('TripTrace-visual',1)
  op.onupgradeneeded=()=>op.result.createObjectStore('trips',{keyPath:'id'})
  op.onerror=()=>reject(op.error)
  op.onsuccess=()=>{
   const database=op.result
   let result,reason
   try{
    const tx=database.transaction('trips',write?'readwrite':'readonly')
    tx.oncomplete=()=>{database.close();resolve(result)}
    tx.onabort=()=>{database.close();reject(reason||tx.error)}
    run(tx.objectStore('trips'),fn=>{
     try{result=fn()}catch(e){reason=e;tx.abort()}
    })
   }catch(e){database.close();reject(e)}
  }
 })
}
function readVault(){
 return vaultTransaction(false,(store,finish)=>{
  const req=store.getAll()
  req.onsuccess=()=>finish(()=>req.result.map(t=>({...t,revision:t.revision??0})))
 })
}
const vaultError=code=>Object.assign(new Error(code),{code})
// The comparison and all writes must run in the same readwrite transaction.
function planChanges(action,items,records){
 const snapshot=new Map(records.map(t=>[t.id,t.revision??0]))
 const used=new Set([titleKey(sample.title),...[...drafts.values()].filter(t=>t.volatile&&t.id!==items[0]?.id).map(t=>titleKey(t.title)),...records.filter(t=>action!=='save'||t.id!==items[0].id).map(t=>titleKey(t.title))])
 if(action==='clear'&&snapshot.size!==items.length)throw vaultError('stale')
 return items.map(t=>{
  if(action==='restore'){
   const title=used.has(titleKey(t.title))?copyTitle(t.title,used):t.title
   used.add(titleKey(title))
   return {...t,id:tripId(),title,revision:1,volatile:false}
  }
  if(snapshot.get(t.id)!==t.revision)throw vaultError('stale')
  if(action!=='save')return t
  if(used.has(titleKey(t.title)))throw vaultError('duplicate')
  return {...t,revision:(t.revision??0)+1,volatile:false}
 })
}
let vaultChannel
try{vaultChannel=new BroadcastChannel('TripTrace-visual:updates')}catch{}
async function changeVault(action,items){
 const result=await vaultTransaction(true,(store,finish)=>{
  // Only retain record headers during conflict checks, not a second photo library.
  const records=[],req=store.openCursor()
  req.onsuccess=()=>finish(()=>{
   const c=req.result
   if(c){
    const {id,title,revision}=c.value
    records.push({id,title,revision})
    c.continue();return
   }
   const changes=planChanges(action,items,records)
   for(const t of changes){
    if(action==='delete'||action==='clear')store.delete(t.id)
    else if(action==='restore'||items[0].revision==null)store.add(t)
    else store.put(t)
   }
   return changes
  })
 })
 readGeneration++
 for(const t of result){
  if(action==='delete'||action==='clear')drafts.delete(t.id)
  else drafts.set(t.id,t)
 }
 if(action!=='save'&&$('dialog').open)$('dialog').addEventListener('close',refreshScene,{once:true})
 vaultChannel?.postMessage('changed')
 return result
}
let readGeneration=0
async function refreshVault(){
 const generation=++readGeneration
 try{
  const saved=await readVault()
  if(generation!==readGeneration)return false
  loadFailed=false
  const old=[...drafts.values()].filter(t=>!t.volatile)
  if(old.length===saved.length&&saved.every(t=>drafts.get(t.id)?.revision===t.revision))return false
  const temporary=[...drafts.values()].filter(t=>t.volatile)
  drafts.clear()
  for(const t of [...saved,...temporary])drafts.set(t.id,t)
  return true
 }catch{loadFailed=true;return false}
}
const ready=refreshVault()
async function syncVault(){
 if(!await refreshVault())return
 const dialog=$('dialog')
 if(dialog.open)dialog.addEventListener('close',refreshScene,{once:true})
 if(dialog.open&&$('photos')){
  if(draft.revision!=null&&drafts.get(draft.id)?.revision!==draft.revision)
   $('hint').textContent='另一页面已更新或删除这条路线。保存时可另存副本。'
  validateDraft()
  return
 }
 if(dialog.open&&$('list')){library();return}
 if(dialog.open)return
 refreshScene()
}
function refreshScene(){
 if(!flat.active||$('dialog').open)return
 if(state.trip&&!state.trip.demo){
  const current=drafts.get(state.trip.id)
  if(!current)openGlobe()
  else if(current.revision!==state.trip.revision)enter(current)
 }else if(onGlobe()&&!flat.example)makeAlbums()
}
if(vaultChannel)vaultChannel.onmessage=syncVault
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncVault()})
window.addEventListener('pageshow',ev=>{if(ev.persisted)syncVault()})
