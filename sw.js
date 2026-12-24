/* Wisdom & Words: the app's service worker. It only steps in when a page can't load because there is no internet,
   and then shows offline.html. It keeps no copies of pages, tests or scores, so students always get the latest
   version and every score is sent live. Requests to other websites (the results form, fonts, the counter) are
   never touched. */
const CACHE="ww-offline-v1",OFFLINE="offline.html";
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE,"logo.jpg"])).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("ww-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
 const r=e.request;
 if(r.mode!=="navigate"||r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
 e.respondWith(fetch(r).catch(()=>caches.match(OFFLINE,{ignoreSearch:true}).then(m=>m||new Response("You are offline.",{headers:{"Content-Type":"text/plain"}}))));
});
