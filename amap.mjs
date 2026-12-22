// Local-only integration. Never expose credentials or upstream URLs to the browser.
import { readFileSync } from 'node:fs'
export function mapKey(){
  const env = process.env.AMAP_WEB_SERVICE_KEY?.trim()
  if (env) return env
  try {
    return readFileSync(new URL('./.env.local',import.meta.url),'utf8')
      .match(/^\s*AMAP_WEB_SERVICE_KEY\s*=\s*["']?([\w-]+)["']?\s*(?:#.*)?$/m)?.[1] || ''
  } catch { return '' }
}

export async function searchAMap(key, text, city, send=fetch) {
  if (!key||!text||text.length>80||city.length>30) return []
  const params=new URLSearchParams({keywords:text,key,page_size:'16',page_num:'1',output:'json'})
  if(city){params.set('region',city);params.set('city_limit','true')}
  const r=await send('https://restapi.amap.com/v5/place/text?'+params,{
    signal:AbortSignal.timeout(4500),redirect:'error'
  })
  if(!r.ok)throw Error('unavailable')
  const data=await r.json()
  if(String(data.status)!=='1'||!Array.isArray(data.pois))throw Error('provider')
  const clean=v=>typeof v==='string'?v.trim().slice(0,160):''
  return data.pois.map(p=>({
    name:clean(p.name),location:clean(p.location),address:clean(p.address),
    province:clean(p.pname),city:clean(p.cityname),district:clean(p.adname)
  })).filter(p=>p.name&&p.location)
}

export function mapEndpoint(getKey=mapKey, search=searchAMap) {
  let recent=[]
  return async (req,res)=>{
    const reply=(status,body)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(body))
    // Only same-origin, explicitly requested map queries. No cross-origin proxy.
    if(req.headers['x-triptrace-search']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return reply(403,{})
    const key=getKey()
    if(!key)return reply(200,{enabled:false,places:[]})
    const params=new URL(req.url,'http://localhost').searchParams
    const text=(params.get('q')||'').trim(),city=(params.get('city')||'').trim()
    if(!text||text.length>80||city.length>30)return reply(400,{})
    const now=Date.now()
    recent=recent.filter(t=>t>now-60000)
    if(recent.length>=80)return reply(429,{enabled:true,error:'limit'})
    recent.push(now)
    try {return reply(200,{enabled:true,places:await search(key,text,city)})}
    catch {return reply(502,{enabled:true,error:'unavailable'})}
  }
}
