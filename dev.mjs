import { mapEndpoint, mapKey } from './amap.mjs'
import { createServer } from 'node:http'
import { readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { build } from './build.mjs'

const host = '127.0.0.1'
const port = 8080
const url = 'http://' + host + ':' + port + '/'
const signature = createHash('sha256').update(import.meta.url).digest('hex').slice(0,16)

// Only injected into the dev response. Production output has no reload connection.
export function liveClient(version) {
  const source = new EventSource('/__live')
  let waiting = false
  function apply() {
    if (waiting && !document.querySelector('dialog[open] #files, #picker[open]')) {
      if (typeof drafts !== 'undefined' && [...drafts.values()].some(t => t.volatile)) {
        console.info('当前有未保存的旅行，已暂停自动刷新。')
        return
      }
      source.close()
      location.reload()
    }
  }
  source.onmessage = e => {
    const msg = JSON.parse(e.data)
    document.getElementById('dev-note')?.remove()
    if (msg.error) {
      const box = document.createElement('pre')
      box.id = 'dev-note'
      box.style.cssText = 'position:fixed;inset:auto 1rem 1rem;margin:0;z-index:99999;background:#192d44;color:#fff;padding:16px;max-height:33vh;overflow:auto;white-space:pre-wrap'
      box.textContent = '更新失败，已保留上一个可用版本。\n' + msg.error
      document.body.append(box)
    } else if (msg.version !== version) {
      if (!waiting && msg.previous === version && typeof msg.css === 'string') {
        document.querySelector('head style').textContent = msg.css
        version = msg.version
      } else {
        waiting = true
        apply()
      }
    }
  }
  document.addEventListener('close', () => queueMicrotask(apply), true)
}

export function createPreview(compile = build) {
  const clients = new Set()
  const maps = mapEndpoint()
  let page, version, lastError
  function publish(msg) {
    for (const client of clients) client.write('data: ' + JSON.stringify(msg) + '\n\n')
  }
  function refresh() {
    try {
      const html = compile()
      const hash = createHash('sha256').update(html).digest('hex').slice(0,20)
      const style = /<style>([\s\S]*?)<\/style>/
      const css = page && html.replace(style,'') === page.replace(style,'') ? html.match(style)?.[1] : undefined
      const previous = version
      page = html
      version = hash
      lastError = null
      publish({version, previous, css})
      return true
    } catch (e) {
      lastError = e.message.slice(0,500)
      if (!page) throw e
      publish({error:lastError})
      return false
    }
  }
  refresh()
  function handler(req,res) {
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-TripTrace-Preview', signature)
    res.setHeader('X-Content-Type-Options','nosniff')
    if (![host+':'+port,'localhost:'+port].includes(req.headers.host)) return res.writeHead(403).end()
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
    const path = req.url.split('?')[0]
    if (path === '/api/places' && req.method === 'GET') return maps(req,res)
    if (path === '/__live' && req.method === 'GET') {
      res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
      clients.add(res)
      res.write('retry: 1000\ndata: '+JSON.stringify(lastError ? {error:lastError} : {version})+'\n\n')
      res.on('close',()=>clients.delete(res))
      return
    }
    if (!['/','/index.html'].includes(path)) return res.writeHead(404).end()
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
    const html = mapKey()?page.replace('</head>','<meta name="triptrace-map" content="amap"></head>'):page
    const script = '<script>('+liveClient.toString()+')('+JSON.stringify(version)+')</script>'
    res.end(req.method==='HEAD' ? undefined : html.replace('</body>',()=>script+'</body>'))
  }
  return {refresh,handler,heartbeat(){for (const res of clients) res.write(': heartbeat\n\n')}}
}

export function watchSources(refresh, dirs=['src','geo','photos']) {
  // A metadata scan also handles atomic saves and limited native file watchers.
  const snapshot = () => dirs.flatMap(dir => {
    let names
    try { names = readdirSync(dir) } catch { return [dir+' missing'] }
    return names.sort().filter(n => /\.(html|css|js|json|jpg|png)$/.test(n)).map(n=>{
      const file=dir+'/'+n
      const s=statSync(file,{throwIfNoEntry:false})
      return [file,s?.ino,s?.mtimeMs,s?.size].join(':')
    })
  }).join('|')
  let previous=snapshot()
  const timer=setInterval(()=>{
    const current=snapshot()
    if (current===previous) return
    previous=current
    refresh()
  },400)
  return ()=>clearInterval(timer)
}

function openPreview() {
  if (process.argv.includes('--open') && process.platform==='darwin') {
    execFile('/usr/bin/open',['-a','Google Chrome',url],err=>{
      if(err) console.log('请用 Chrome 访问 '+url)
    })
  }
}
function start() {
  process.chdir(fileURLToPath(new URL('.',import.meta.url)))
  const app = createPreview()
  const server = createServer(app.handler)
  server.once('error',async err=>{
    if(err.code==='EADDRINUSE'){
      try {
        const r=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(1800),redirect:'error'})
        if (r.ok && r.headers.get('x-triptrace-preview')===signature) {
          console.log('旅迹预览已启动 '+url)
          return openPreview()
        }
      } catch {}
    }
    console.error('无法启动 '+url+' '+err.message)
    process.exitCode=1
  })
  server.listen(port,host,()=>{
    const close = watchSources(()=>console.log(new Date().toLocaleTimeString(),app.refresh()?'已更新':'构建失败，请查看浏览器'))
    const beat=setInterval(app.heartbeat,15000)
    server.once('close',()=>{clearInterval(beat);close()})
    console.log('TripTrace 旅迹  '+url+'\n自动刷新已启用。保持本窗口打开，按 Control+C 停止。')
    openPreview()
  })
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) start()
