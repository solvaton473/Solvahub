'use strict';
const CACHE='solvahub-offline-v3',OFFLINE=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll([OFFLINE,new URL('solvahub-logo.webp',self.registration.scope).href]))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('solvahub-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==self.location.origin||u.search||u.pathname.endsWith('auth-callback.html'))return;
 event.respondWith(fetch(r).catch(()=>caches.match(OFFLINE)));
});
