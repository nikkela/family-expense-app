/* PWA install: opens automatically when the site link is visited and the app isn't installed yet */
const Install={
  deferred:null,
  isStandalone(){return matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true},
  isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)},
  installed(){return Install.isStandalone()||DB.pref('installed',false)},
  canInstall(){return !Install.installed()&&(!!Install.deferred||Install.isIOS())},
  init(){
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();Install.deferred=e;Install.maybeShow()});
    addEventListener('appinstalled',()=>{DB.setPref('installed',true);Install.deferred=null;$('.install-top')?.remove();$('.sheet.install')?.classList.remove('show');toast('App installed 🎉');if(location.hash==='#settings')App.render(true)});
    // already-installed detection (Chrome Android) so the prompt never nags
    if(navigator.getInstalledRelatedApps)navigator.getInstalledRelatedApps().then(a=>{if(a.length)DB.setPref('installed',true)}).catch(()=>{});
    matchMedia('(display-mode: standalone)').addEventListener?.('change',()=>{});
  },
  shouldAsk(){if(Install.installed())return false;const t=DB.pref('installLater',0);return !t||Date.now()-t>3*864e5},
  maybeShow(){if(!Install.shouldAsk()||Install.sheetOpen)return;if(!Install.deferred&&!Install.isIOS())return;setTimeout(()=>Install.sheet(),600)},
  sheet(manual){if(Install.sheetOpen||Install.installed())return;Install.sheetOpen=true;const ios=Install.isIOS()&&!Install.deferred;
    const steps=ios?`<ol class="steps"><li><span class="n">${I.share}</span><span>Tap the <b>Share</b> button in Safari's toolbar</span></li><li><span class="n">${I.addsq}</span><span>Scroll and tap <b>Add to Home Screen</b></span></li><li><span class="n">${I.tick}</span><span>Tap <b>Add</b> — the app appears on your Home Screen</span></li></ol>`:'';
    const sh=openSheet({noHeader:true,cls:'install',onClose(){Install.sheetOpen=false},body:`<div style="text-align:center;padding:12px 0 8px"><img src="icons/icon-192.png" width="84" height="84" style="border-radius:19px;box-shadow:0 8px 24px rgba(0,122,255,.35)" alt=""><h2 style="margin:14px 0 4px;font-size:22px">Install Family Expenses</h2>
      <p class="mut" style="margin:0 0 12px">Get the app on your ${ios?'iPhone':'device'} — faster, full-screen and works offline.</p></div>${steps}
      ${ios?'':'<button class="btn" id="ins">Install</button>'}<button class="btn sec" id="later" style="margin-top:8px;background:none">${ios?'Got it':'Not now'}</button>`});
    const later=()=>{if(!manual)DB.setPref('installLater',Date.now());sh.close()};$('#later',sh.el).onclick=later;
    const b=$('#ins',sh.el);if(b)b.onclick=async()=>{if(!Install.deferred)return;Install.deferred.prompt();const r=await Install.deferred.userChoice;Install.deferred=null;sh.close();if(r.outcome==='accepted')DB.setPref('installed',true);else DB.setPref('installLater',Date.now())}},
  settingsRow(){if(Install.installed())return`<div class="row"><span class="grow">App installed</span><span class="val">✓</span></div>`;
    return`<button class="row tap" id="insrow"><span class="grow">Install App</span><span class="chev">›</span></button>`},
  bindSettings(){const r=$('#insrow');if(r)r.onclick=()=>{if(Install.canInstall())Install.sheet(true);else toast('Use your browser menu → “Install app” / “Add to Home Screen”')}}
};
