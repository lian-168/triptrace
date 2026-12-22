import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

export function build(){
  const get=name=>fs.readFileSync('src/'+name,'utf8')
  const photos=Object.fromEntries(fs.readdirSync('photos').filter(p=>/\.(png|jpg)$/.test(p)).map(p=>[p,'data:image/'+(p.endsWith('png')?'png':'jpeg')+';base64,'+fs.readFileSync('photos/'+p).toString('base64')]))
  const geo=Object.fromEntries(fs.readdirSync('geo').filter(p=>p.endsWith('.json')).map(p=>[p.slice(0,-5),JSON.parse(fs.readFileSync('geo/'+p))]))
  geo.relief='data:image/jpeg;base64,'+fs.readFileSync('geo/relief.jpg').toString('base64')
  const scripts='const geo='+JSON.stringify(geo).replaceAll('<','\\u003c')+';\nconst photos='+JSON.stringify(photos)+';\n'+['atlas','trips','sky','meadow','render','effects','vault','backup','collection','cartography','locations','streets','picker','map','camera','app'].map(name=>get(name+'.js')).join('\n')
  new Function(scripts)
  const html=get('index.html').replace('/*STYLE*/',()=>get('style.css')).replace('/*SCRIPT*/',()=>scripts)
  fs.mkdirSync('dist',{recursive:true})
  fs.writeFileSync('dist/.index-'+process.pid,html)
  fs.renameSync('dist/.index-'+process.pid,'dist/index.html')
  return html
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) build()
