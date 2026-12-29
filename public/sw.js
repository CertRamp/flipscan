const CACHE='flipscan-v3';
const ASSETS=['/manifest.json','/icon.svg'];
const assetURLs=new Set(ASSETS.map(p=>new URL(p,self.location.origin).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin)return;
 // Never intercept API calls or arbitrary same-origin resources, even on failure.
 if(u.pathname.startsWith('/api'))return;
 if(r.mode==='navigate'){e.respondWith(fetch(r,{cache:'no-store'}).catch(()=>new Response('FlipScan ist offline. Bitte Internetverbindung prüfen.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})));return;}
 // Cache only the explicitly declared, query-free static assets.
 if(!assetURLs.has(u.href))return;
 e.respondWith(fetch(r).then(res=>{if(res.ok&&res.type==='basic'){const copy=res.clone();e.waitUntil(caches.open(CACHE).then(c=>c.put(r,copy)).catch(()=>{}));}return res;}).catch(()=>caches.match(r)));
});
