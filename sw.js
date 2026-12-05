const VERSION='fe-v11';
const SHELL=['/','/manifest.json','/css/style.css','/js/db.js','/js/ui.js','/js/sync.js','/js/split.js','/js/members.js','/js/expenses.js','/js/reports.js','/js/install.js','/js/app.js','/icons/icon-192.png','/icons/icon-512.png','/icons/apple-touch-icon.png','/icons/favicon-32.png'];
const CDN=['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js'];
// A redirected response cannot be used to answer a page navigation, so store a clean copy.
const clean=res=>res.redirected?new Response(res.body,{status:res.status,statusText:res.statusText,headers:res.headers}):res;
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(VERSION);
  await Promise.all(SHELL.map(async u=>{const r=await fetch(u,{cache:'reload'});if(!r.ok)throw new Error('shell '+u);await c.put(u,clean(r))}));
  await Promise.all(CDN.map(u=>c.add(u).catch(()=>{})));self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==VERSION).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('slow')),ms))]);
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(u.origin===location.origin&&(u.pathname.startsWith('/api/')||u.pathname.startsWith('/admin')))return; // API and admin page always go to the network
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(res=>{if(res.ok&&(u.pathname==='/'||u.pathname==='/index.html')){const cp=clean(res.clone());caches.open(VERSION).then(c=>c.put('/',cp))}return res}).catch(()=>caches.match('/')));return}
  if(u.origin===location.origin){ // our own app files: newest version first (fast timeout), saved copy when offline or slow
    e.respondWith(withTimeout(fetch(r),4000).then(res=>{if(res.ok){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r)));return}
  // third-party libraries (charts, PDF, Excel): saved copy first
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{if(res.ok&&res.type==='cors'){const cp=res.clone();caches.open(VERSION).then(c=>c.put(r,cp))}return res})))});

// A reminder pushed by the server (no text is sent, so nobody can tell who asked): show it even when the app is closed
self.addEventListener('push',e=>{try{self.navigator.setAppBadge&&self.navigator.setAppBadge(1)}catch(_){}e.waitUntil(self.registration.showNotification('Family Expenses',{body:'Reminder: please add today\'s expenses',icon:'icons/icon-192.png',badge:'icons/icon-192.png',tag:'fe-remind'}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(cs=>{for(const c of cs){if('focus' in c){c.focus();return}}return self.clients.openWindow('/#expenses')}))});
