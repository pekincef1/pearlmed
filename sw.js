// Uygulama dosyalarını telefona kaydeder. Dosyalar değişince V'yi artır.
const V="pearlmed-6";
const FILES=["./","index.html","app.css","app.js","tatli.js","font.woff2","font-ext.woff2","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("pearlmed-")&&x!==V&&x!=="pearlmed-conf").map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==location.origin)return;
 e.respondWith(caches.open(V).then(async c=>(await c.match(e.request.mode==="navigate"?"index.html":e.request,{ignoreSearch:true}))||fetch(e.request)));
});


// Bildirim: köprü boş bir itme yollar; metni köprüden alırız, alamazsak kendi mesajlarımızdan biri.
const YEDEK=["Bugün bir inci toplayalım mı İnci? 💜","Ömüç seni bekliyor, tek soru bile seriyi yakar 🔥","Ceku kitapların üstüne yattı, onu kaldırıp bir soru çöz 🐾"];
async function mesaj(){
 try{
  const r=await (await caches.open("pearlmed-conf")).match("conf");const c=r&&await r.json();
  if(c){const ac=new AbortController();setTimeout(()=>ac.abort(),8000);
   const j=await (await fetch(c.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"mesaj",key:c.key}),redirect:"follow",credentials:"omit",signal:ac.signal})).json();
   if(j.ok&&j.m)return {t:j.m.t,b:j.m.b};
   if(j.ok&&j.durum&&j.durum.seri)return {t:"Serin yanmasın 🔥",b:`🔥 ${j.durum.seri} günlük serin seni bekliyor İnci!`};}
 }catch{}
 return {t:"PearlMed 💜",b:YEDEK[Math.floor(Math.random()*YEDEK.length)]};
}
self.addEventListener("push",e=>e.waitUntil(mesaj().then(m=>self.registration.showNotification(m.t,{body:m.b,icon:"icon-192.png",badge:"icon-192.png",tag:"seri",data:"./"}))));
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(l=>l.length?l[0].focus():clients.openWindow("./")))});
