// Local regression page. Production code is loaded into isolated test databases.
import {createServer} from 'node:http'
import {build} from '../build.mjs'
async function exercise(){
 const checks=[]
 function check(ok,name){
  if(!ok)throw Error(name)
  checks.push(name)
 }
 try{
  await ready
  check(!drafts.size&&!loadFailed,'empty')
  const jpg=await readPhoto(new File([await (await fetch(sample.places[0].photo)).blob()],'demo.jpg',{type:'image/jpeg'}))
  const trip={id:tripId(),title:'广州测试',places:[{...jpg,name:'沙面岛',x:113.23,y:23.1,extras:[photoData(jpg)]}]}
  const [first]=await changeVault('save',[trip])
  check((await readVault()).length===1,'write')
  const raw=archiveFile([first])
  const restored=await readArchive(raw)
  check(restored[0].places[0].extras[0].photo===jpg.photo,'decode')
  const [copy]=await changeVault('restore',restored)
  check(copy.title.endsWith('副本')&&copy.id!==trip.id,'restore')
  const concurrent=await Promise.allSettled(['A','B'].map(title=>changeVault('save',[{...first,title}])))
  check(concurrent.filter(r=>r.status==='fulfilled').length===1&&concurrent.some(r=>r.reason?.code==='stale'),'concurrent writes')
  edit(first)
  await $('make').onclick()
  check($('make').textContent==='另存为新路线'&&draft.id!==first.id,'conflict UI')
  await $('make').onclick()
  check(drafts.size===3,'save copy')
  await library()
  const dialog=$('dialog')
  check($('backup').disabled===false&&dialog.scrollWidth<=dialog.clientWidth+1,'library width')
  $('privacyLink').click()
  check(!!$('privacyBody')&&dialog.scrollWidth<=dialog.clientWidth+1,'privacy width')
  await changeVault('clear',[...drafts.values()])
  check(!(await readVault()).length,'clear')
  await library()
  check($('backup').disabled&&$('list').children.length===1,'sample retained')
  parent.postMessage('PASS '+innerWidth+' '+checks.join(', '),location.origin)
 }catch(e){parent.postMessage('FAIL '+innerWidth+' '+e.message+' '+e.stack?.slice(0,140),location.origin)}
}
const name='TripTrace-QA-'+Date.now()
const page=build().replace("'TripTrace-visual'","'"+name+"-'+innerWidth").replace("'TripTrace-visual:updates'","'"+name+"-updates-'+innerWidth").replace('const localOnline=','const localOnline=false&&')
if(page.includes("indexedDB.open('TripTrace-visual'")||!page.includes('indexedDB.open(\''+name))throw Error('Test database not isolated')
const html=page.replace('</body>','<script>('+exercise.toString()+')()</script></body>')
const index='<meta charset="utf-8"><title>TripTrace QA</title><script>window.onmessage=e=>{if(e.origin===location.origin)document.body.prepend(Object.assign(document.createElement("p"),{textContent:e.data}))}</script><iframe width="390" height="844" src="/test"></iframe><iframe width="1380" height="825" src="/test"></iframe>'
createServer((req,res)=>{
 if(req.headers.host!=='127.0.0.1:8091')return res.writeHead(403).end()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
 res.end(req.url==='/test'?html:index)
}).listen(8091,'127.0.0.1',()=>console.log('TripTrace QA http://127.0.0.1:8091/'))
