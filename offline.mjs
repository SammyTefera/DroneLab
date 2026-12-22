import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=readdirSync('dist',{recursive:true,withFileTypes:true}).filter(f=>f.isFile()&&f.name!=='sw.js'&&f.name!=='_headers').map(f=>f.parentPath.replaceAll('\\','/').slice(4)+'/'+f.name).sort()
const hash=createHash('sha256')
for(const f of files)hash.update(f).update(readFileSync('dist'+f))
writeFileSync('dist/sw.js',`const prefix='dronelab:'+self.registration.scope+':'
const cache=prefix+'${hash.digest('hex')}'
const files=${JSON.stringify(files.map(f=>'.'+f))}
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cache)await caches.delete(k);await self.clients.claim()})()))
self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&e.request.url.startsWith(self.registration.scope))e.respondWith(caches.open(cache).then(async c=>(await c.match(e.request.mode==='navigate'?'./index.html':e.request,{ignoreVary:true}))||fetch(e.request)))})
`)
