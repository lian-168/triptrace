import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {webcrypto} from 'node:crypto'
const source=name=>readFileSync('src/'+name+'.js','utf8')
const vault=source('vault')
const {archiveFile,readArchive,planChanges,archiveTime,checkPicture}=new Function('crypto',`
 const sample={title:'广州一日漫游'},visitLimit=6
 const located=p=>Number.isFinite(p.x)&&Math.abs(p.x)<=180&&Number.isFinite(p.y)&&Math.abs(p.y)<=90
 ${vault.slice(0,vault.indexOf('let vaultChannel'))}
 ${source('backup')}
 return {archiveFile,readArchive,planChanges,archiveTime,checkPicture}
`)(webcrypto)
const a={title:'我的广州',id:'test',revision:0,places:[
 {photo:'jpg',name:'沙面',x:113,y:23,label:'图.jpg',taken:'2026-01-01 12:12:59',extras:[{photo:'jpg2',label:'图2.jpg'}]},
 {photo:'jpg3',name:'未定位'}
],road:{points:[[113,23],[114,22]],distance:500}}
const restore=b=>readArchive(b,()=>{},s=>assert.match(s,/^jpg/))
test('local archive round-trip preserves photos, locations, road and unknown times',async()=>{
 const [t]=await restore(archiveFile([a]))
 assert.equal(t.places[0].extras[0].photo,'jpg2')
 assert.equal(t.places[0].taken,a.places[0].taken)
 assert.deepEqual(t.road,a.road)
 assert.equal(t.places[1].x,undefined)
 assert.equal(t.id,undefined)
 assert.equal(t.revision,undefined)
})
test('restore makes new IDs and handles overlapping titles, including the built-in sample',()=>{
 const r=planChanges('restore',[a,a,{...a,title:'广州 一日漫游'}],[a])
 assert.equal(new Set([...r,a].map(t=>t.id)).size,4)
 assert.deepEqual(r.map(t=>t.title),['我的广州 · 副本','我的广州 · 副本 2','广州 一日漫游 · 副本'])
})
test('invalid backup cannot load remote images or inject arbitrary properties',async()=>{
 await assert.rejects(checkPicture('https://example.org/x.jpg'),/备份损坏/)
 const [r]=await restore(archiveFile([{...a,places:[{...a.places[0],demo:true,unknown:'ignored'}]}]))
 assert.equal(r.places[0].demo,undefined)
 assert.equal(r.places[0].unknown,undefined)
})
test('reject truncated files, trailing bytes, impossible positions, dates and excessive album sizes',async()=>{
 const good=archiveFile([a])
 for(const f of [good.slice(0,-1),new Blob([good,'extra']),new Blob(['no'])])await assert.rejects(restore(f))
 for(const props of [{x:181},{y:null},{taken:'2026-02-29 12:30'},{extras:Array(6).fill({photo:'jpg'})}]){
  await assert.rejects(restore(archiveFile([a,{...a,places:[{...a.places[0],...props}]}])))
 }
 assert.equal(archiveTime('2024-02-29 00:00'),'2024-02-29 00:00')
})
test('transactions reject stale edits, stale clears and deleted rows without resurrection',()=>{
 const [b]=planChanges('save',[a],[a])
 assert.equal(b.revision,1)
 for(const action of ['save','delete','clear']){
  assert.throws(()=>planChanges(action,[a],[b]),{code:'stale'})
  assert.throws(()=>planChanges(action,[a],[]),{code:'stale'})
 }
 assert.throws(()=>planChanges('clear',[b],[b,{id:'new',title:'新路线'}]),{code:'stale'})
 assert.throws(()=>planChanges('save',[{title:'我的 广州',id:'other'}],[b]),{code:'duplicate'})
})
