import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {runInNewContext} from 'node:vm'
const src=file=>fs.readFileSync('src/'+file+'.js','utf8')
const photos=Object.fromEntries(fs.readdirSync('photos').filter(f=>f.endsWith('.jpg')).map(f=>[f,f]))
const geo={land:[],lakes:[],route:{line:''}}
const {sample,groupVisits,photosAt,photoCount,addFiles}=runInNewContext(src('atlas')+src('trips')+
 '({sample,groupVisits,photosAt,photoCount})',{geo,photos})
const stop=(photo,taken='2026-01-01 10:00',x=113)=>({photo,taken,x,y:23,name:'沙面'})
test('Guangzhou sample has four stations, nine different local photos and full credits',()=>{
 const pictures=sample.places.flatMap(photosAt)
 assert.equal(new Set(pictures.map(p=>p.photo)).size,9)
 assert.ok(pictures.every(p=>p.photo&&p.lic&&p.by))
 assert.equal(sample.places.length,4)
 assert.equal(photosAt(sample.places[0]).length,6)
})
test('same place in time order, different dates and return visits',()=>{
 const a=stop('a'),b=stop('b','2026-01-01 09:00'),c=stop('c','2026-01-02 10:00')
 const {places}=groupVisits([a,b,c])
 assert.equal(places.length,2);assert.equal(places[0].photo,'b')
 assert.equal(places[0].extras[0].photo,'a');assert.equal(photoCount(places),3)
 assert.equal(groupVisits([b,stop('away','2026-01-01 09:30',114),a]).places.length,3)
 assert.equal(groupVisits([{...a,address:'一期'},{...b,address:'二期'}]).places.length,2)
 assert.equal(groupVisits([{photo:'a'},{photo:'b'}]).places.length,2)
 assert.equal(a.extras,undefined)
})
test('six photo limit, edit isolation and itinerary count',()=>{
 const items=Array.from({length:7},(_,i)=>stop(i))
 const album=groupVisits(items.slice(0,6)).places
 assert.equal(album.length,1);assert.equal(photoCount(album),6)
 assert.ok(groupVisits([...album,items[6]]).overflow)
 assert.equal(photoCount(album),6)
})
function uploader(places=[]){
 const draft={places},els={}
 const $=id=>els[id]??={open:true,querySelector:()=>null}
 const env={draft,$,photos,geo,working:false,localOnline:false,photoRows(){},readPhoto:async file=>file}
 const add=runInNewContext(src('atlas')+src('trips')+src('collection').slice(src('collection').indexOf('async function addFiles('))+';addFiles',env)
 return {draft,add,$}
}
test('upload batch, append, duplicates, extra dates, trip limit',async()=>{
 const {draft,add,$}=uploader()
 const f=(n,d)=>({...stop(n,d),type:'image/jpeg'})
 await add([f(0),f(0),f(1)],'new')
 assert.equal(photoCount(draft.places),2)
 await add([f(2),f(3),f(4),f(5),f(6)],draft.places[0])
 assert.equal(draft.places.length,1);assert.equal(photoCount(draft.places),6)
 assert.match($('hint').textContent,/未加入 1 张/)
 await add([f(8),f(9,'2026-01-02 13:00')],'new')
 assert.equal(draft.places.length,3)
 await add(Array.from({length:100},(_,i)=>f(i+30)))
 assert.equal(photoCount(draft.places),100)
})
