const VERSION='fe-v1';
const SHELL=['./','index.html','manifest.json','css/style.css','js/firebase-config.js','js/db.js','js/ui.js','js/sync.js','js/split.js','js/members.js','js/expenses.js','js/reports.js','js/install.js','js/app.js','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png','icons/favicon-32.png'];
const CDN=['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(async c=>{await c.addAll(SHELL);await Promise.all(CDN.map(u=>c.add(u).catch(()=>{})))}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.hostname.endsWith('googleapis.com')||u.hostname.includes('firestore'))return; // let Firebase manage its own traffic
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(VERSION).then(c=>c.put('index.html',cp));return res}).catch(()=>caches.match('index.html')));return}
  // static files: stale-while-revalidate (cache-first, refreshed in background)
  e.respondWith(caches.match(r).then(hit=>{const net=fetch(r).then(res=>{if(res.ok&&(u.origin===location.origin||res.type==='cors')){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res}).catch(()=>hit);return hit||net}))});
