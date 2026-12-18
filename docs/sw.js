const key='gabi-web-b1e96eb827e3ef7a'
const names=['./','./index.html','./gabi.webmanifest','./gabi.svg','./notices.txt','./occt.js','./occt.wasm']
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.addAll(names)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(name=>name.startsWith('gabi-web-')&&name!==key).map(name=>caches.delete(name)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',event=>{
 const request=event.request,u=new URL(request.url)
 if(request.method!=='GET'||u.origin!==location.origin||!names.some(n=>new URL(n,self.registration.scope).pathname===u.pathname))return
 event.respondWith(fetch(request,{cache:'no-cache'}).catch(()=>caches.open(key).then(cache=>cache.match(request,{ignoreSearch:true}))))
})
