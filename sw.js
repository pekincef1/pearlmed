// Uygulama dosyalarını telefona kaydeder. Dosyalar değişince V'yi artır.
const V="pearlmed-1";
const FILES=["./","index.html","app.css","app.js","font.woff2","font-ext.woff2","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("pearlmed-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin)return;
 e.respondWith(caches.open(V).then(async c=>(await c.match(e.request.mode==="navigate"?"index.html":e.request,{ignoreSearch:true}))||fetch(e.request)));
});
