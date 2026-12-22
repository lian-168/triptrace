import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createPreview, watchSources, liveClient } from '../dev.mjs'
import { runInNewContext } from 'node:vm'

function request(app, url, host='127.0.0.1:8080'){
  const out=Object.assign(new EventEmitter(),{
    headers:{}, data:[],
    setHeader(k,v){this.headers[k]=v},
    writeHead(code,values){this.code=code;Object.assign(this.headers,values);return this},
    write(body){this.data.push(body)},end(body){this.body=body},
    last(){return JSON.parse(this.data.at(-1).split('data: ')[1])}
  })
  app.handler({method:'GET',url,headers:{host}},out)
  return out
}
test('dev page and live updates stay separate from the production build',()=>{
  const app=createPreview()
  const res=request(app,'/')
  assert.equal(res.code,200)
  assert.match(res.body,/记录我的旅程/)
  assert.match(res.body,/EventSource\('\/__live'\)/)
  assert.ok(!readFileSync('dist/index.html','utf8').includes('/__live'))
  assert.equal(request(app,'/.git/config').code,404)
  assert.equal(request(app,'/','unrelated.example').code,403)
})
test('real file edit triggers CSS update, script refresh and recovery',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'triptrace-live-'))
  const path=join(dir,'style.css')
  writeFileSync(path,'a{}')
  let script='first',broken=false
  const app=createPreview(()=>{
    if(broken)throw Error('syntax error')
    return '<style>'+readFileSync(path,'utf8')+'</style><body>'+script+'</body>'
  })
  const live=request(app,'/__live'),start=live.last()
  let close
  t.after(()=>{close?.();rmSync(dir,{recursive:true,force:true})})
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('no file notification')),3500)
    close=watchSources(()=>{clearTimeout(timeout);app.refresh();resolve()},[dir])
    writeFileSync(path,'b{}')
  })
  close()
  assert.equal(live.last().css,'b{}')
  assert.equal(live.last().previous,start.version)
  script='second'
  app.refresh()
  assert.equal(live.last().css,undefined)
  const page=request(app,'/').body
  broken=true
  assert.equal(app.refresh(),false)
  assert.equal(live.last().error,'syntax error')
  assert.equal(request(app,'/').body,page)
  broken=false;script='third'
  app.refresh()
  assert.ok(request(app,'/').body.includes('third'))
  live.emit('close')
})
test('CSS preserves the scene and an open photo editor delays a page reload',async()=>{
  let stream,listener,editing=true,count=0
  const style={}
  const ctx={
    EventSource:class{constructor(){stream=this}close(){}},
    document:{addEventListener(_,fn){listener=fn},getElementById(){},querySelector(selector){return selector==='head style'?style:editing}},
    window:{dispatchEvent(){}},Event:class{},queueMicrotask,
    location:{reload(){count++}}
  }
  runInNewContext('('+liveClient.toString()+')("a")',ctx)
  stream.onmessage({data:JSON.stringify({version:'b',previous:'a',css:'a{}'})})
  assert.equal(style.textContent,'a{}')
  stream.onmessage({data:JSON.stringify({version:'c'})})
  assert.equal(count,0)
  editing=false;listener()
  await Promise.resolve()
  assert.equal(count,1)
})

import { searchAMap, mapEndpoint } from '../amap.mjs'
test('AMap requests use a city limit and return a minimal place without secrets',async()=>{
  const result=await searchAMap('server-test','敬梓里','广州市',async url=>{
    const params=new URL(url).searchParams
    assert.equal(params.get('city_limit'),'true')
    assert.equal(params.get('keywords'),'敬梓里')
    assert.equal(params.get('region'),'广州市')
    assert.equal(params.get('key'),'server-test')
    return {ok:true,json:async()=>({status:'1',pois:[
      {name:'敬梓里',location:'113.25,23.12',cityname:'广州市',adname:'荔湾区',address:'中山七路',other:'server-test'},
      {name:'empty',location:[]}
    ]})}
  })
  assert.equal(result.length,1)
  assert.equal(result[0].city,'广州市')
  assert(!JSON.stringify(result).includes('server-test'))
  await assert.rejects(searchAMap('test','test','',async()=>({ok:true,json:async()=>({status:'0'})})),/provider/)
})
test('no key, foreign requests and remote failures do not expose the map key',async()=>{
  const req={url:'/api/places?q=test',headers:{'x-triptrace-search':'1'}}
  const res={writeHead(code){this.code=code;return this},end(data){this.body=data}}
  await mapEndpoint(()=>'')(req,res)
  assert.equal(JSON.parse(res.body).enabled,false)
  const endpoint=mapEndpoint(()=>'private-test',async key=>{throw Error(key)})
  await endpoint(req,res)
  assert.equal(res.code,502)
  assert(!res.body.includes('private-test'))
  req.headers['sec-fetch-site']='cross-site'
  await endpoint(req,res)
  assert.equal(res.code,403)
})
