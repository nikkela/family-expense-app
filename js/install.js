/* PWA install: opens automatically when the site link is visited and the app isn't installed yet */
const Install={
  deferred:null,
  isStandalone(){return matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||navigator.standalone===true},
  isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)},
  installed(){return Install.isStandalone()||DB.pref('installed',false)},
  isAndroid(){return /android/i.test(navigator.userAgent)},
  canInstall(){return !Install.installed()&&(!!Install.deferred||Install.isIOS()||Install.isAndroid())},
  async nativePrompt(){const d=Install.deferred;if(!d)return;Install.deferred=null;d.prompt();const r=await d.userChoice;if(r.outcome==='accepted'){DB.setPref('installed',true);if($('.landing'))Landing.done()}else DB.setPref('installLater',Date.now())},
  init(){
    addEventListener('beforeinstallprompt',e=>{e.preventDefault();Install.deferred=e;if(DB.pref('installed',false)&&!Install.isStandalone()){DB.setPref('installed',false);const m=$('#lmsg');if(m)m.textContent=''}  /* browser offers install => app was removed */
      Install.maybeShow();
      });
    // Android browsers without one-tap install (Samsung Internet, Firefox, in-app browsers): show manual steps
    if(/android/i.test(navigator.userAgent))setTimeout(()=>{if(!Landing.needed()&&!Install.deferred&&Install.shouldAsk()&&!Install.sheetOpen)Install.sheet()},3500);
    addEventListener('appinstalled',()=>{DB.setPref('installed',true);Install.deferred=null;$('.install-top')?.remove();$('.sheet.install')?.classList.remove('show');toast('App installed 🎉');if(location.hash==='#settings')App.render(true)});
    // already-installed detection (Chrome Android) so the prompt never nags
    if(navigator.getInstalledRelatedApps)navigator.getInstalledRelatedApps().then(a=>{if(a.length)DB.setPref('installed',true)}).catch(()=>{});
    matchMedia('(display-mode: standalone)').addEventListener?.('change',()=>{});
  },
  shouldAsk(){if(Install.installed())return false;const t=DB.pref('installLater',0);return !t||Date.now()-t>3*864e5},
  maybeShow(){if(Landing.needed())return;if(!Install.shouldAsk()||Install.sheetOpen)return;if(!Install.deferred&&!Install.isIOS())return;setTimeout(()=>Install.sheet(),600)},
  sheet(manual){if(Install.sheetOpen||Install.installed())return;Install.sheetOpen=true;const ios=Install.isIOS()&&!Install.deferred,manual2=!ios&&!Install.deferred;
    const steps=(ios||manual2)?(manual2?`<ol class="steps"><li><span class="n">⋮</span><span>Tap the browser menu <b>⋮</b> (top-right)</span></li><li><span class="n">${I.addsq}</span><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li><li><span class="n">${I.tick}</span><span>Tap <b>Install</b> — the app opens like any other app</span></li></ol>`:`<ol class="steps"><li><span class="n">${I.share}</span><span>Tap the <b>Share</b> button in Safari's toolbar</span></li><li><span class="n">${I.addsq}</span><span>Scroll and tap <b>Add to Home Screen</b></span></li><li><span class="n">${I.tick}</span><span>Tap <b>Add</b> — the app appears on your Home Screen</span></li></ol>`):'';
    const sh=openSheet({noHeader:true,cls:'install',onClose(){Install.sheetOpen=false},body:`<div style="text-align:center;padding:12px 0 8px"><img src="icons/icon-192.png" width="84" height="84" style="border-radius:19px;box-shadow:0 8px 24px rgba(0,122,255,.35)" alt=""><h2 style="margin:14px 0 4px;font-size:22px">Install ${esc(Brand.name())}</h2>
      <p class="mut" style="margin:0 0 12px">Get the app on your ${ios?'iPhone':'device'} — faster, full-screen and works offline.</p></div>${steps}
      ${ios||manual2?'':'<button class="btn" id="ins">Install</button>'}<button class="btn sec" id="later" style="margin-top:8px;background:none">${ios||manual2?'Got it':'Not now'}</button>`});
    const later=()=>{if(!manual)DB.setPref('installLater',Date.now());sh.close()};$('#later',sh.el).onclick=later;
    const b=$('#ins',sh.el);if(b)b.onclick=()=>{sh.close();Install.nativePrompt()}},
  settingsRow(){if(Install.installed())return`<div class="row"><span class="grow">App installed</span><span class="val">✓</span></div>`;
    return`<button class="row tap" id="insrow"><span class="grow">Install App</span><span class="chev">›</span></button>`},
  bindSettings(){const r=$('#insrow');if(r)r.onclick=()=>{if(Install.canInstall())Install.sheet(true);else toast('Use your browser menu → “Install app” / “Add to Home Screen”')}}
};

/* Landing page: the site link shows only this "Download app" page. The real app runs once installed (standalone). */
const Landing={
  // ?web=1 is a hidden developer escape to use the app inside a normal browser tab
  needed(){return !Install.isStandalone()&&!/[?&]web=1/.test(location.search)},
  steps(){
    if(Install.isIOS()){const inApp=!/Safari\//.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
      return`<ol class="steps">${inApp?'<li><span class="n">↗</span><span>This is an in-app browser. Tap <b>⋯</b> then <b>Open in Safari</b> first — apps can only be installed from Safari</span></li>':''}<li><span class="n">${I.share}</span><span>Tap the <b>Share</b> button in Safari</span></li><li><span class="n">${I.addsq}</span><span>Tap <b>Add to Home Screen</b></span></li><li><span class="n">${I.tick}</span><span>Tap <b>Add</b>, then open <b>${esc(Brand.name())}</b> from your Home Screen</span></li></ol>`}
    return`<ol class="steps"><li><span class="n">⋮</span><span>Tap the browser menu <b>⋮</b></span></li><li><span class="n">${I.addsq}</span><span>Tap <b>Install app</b> or <b>Add to Home screen</b></span></li><li><span class="n">${I.tick}</span><span>Tap <b>Install</b>, then open <b>${esc(Brand.name())}</b></span></li></ol>`},
  show(banner){
    try{const bn=sessionStorage.getItem('fe.banner');if(bn&&!banner){banner=bn;sessionStorage.removeItem('fe.banner')}}catch(e){}
    const ios=Install.isIOS();
    $('#app').innerHTML=`<main class="landing"><img src="icons/icon-512.png" width="128" height="128" alt="" class="l-icon"><h1>${esc(Brand.name())}</h1>${banner?`<p class="pos" style="font-weight:600;margin:0 0 8px">${esc(banner)}</p>`:''}<p class="mut l-sub">Track spending and split bills with your family.</p>
      <div class="l-box"><button class="btn" id="dl">Download App</button><div id="lsteps" hidden>${Landing.steps()}</div><p class="footnote" id="lmsg" style="text-align:center"></p>${DB.fam()||Brand.override?'':'<p class="footnote" style="text-align:center"><a href="#" id="nm" class="link">Already have a family? Add your family name</a></p>'}</div></main>`;
    const msg=t=>$('#lmsg').textContent=t,steps=()=>{$('#lsteps').hidden=false;if(ios)$('#dl').style.display='none'};
    $('#dl').onclick=async()=>{
      if(Install.installed()&&!Install.deferred){if(DB.pref('installed',false)&&!Install.isStandalone()){msg(`Already installed — open “${Brand.name()}” from your home screen.`)}return}
      if(Install.deferred){const d=Install.deferred;Install.deferred=null;d.prompt();const r=await d.userChoice;if(r.outcome==='accepted'){DB.setPref('installed',true);Landing.done()}else msg('No problem — tap Download App when you are ready.');return}
      steps();if(!ios){msg('This browser needs one extra step. Follow the steps below.');$('#lsteps').scrollIntoView({behavior:'smooth',block:'center'})}};
    // Android Chrome: first tap anywhere also opens the native install dialog
    addEventListener('beforeinstallprompt',()=>{if(!Landing.armed){Landing.armed=true;$('#dl').textContent='Download App'}});
    if(ios)steps();else setTimeout(()=>{if(!Install.deferred&&!Install.installed()&&$('#lsteps'))steps()},3500);
    if(Install.installed())msg(`Already installed — open “${Brand.name()}” from your home screen.`);
    addEventListener('appinstalled',()=>Landing.done());
    // on the Download page only: a tap on empty space also opens the install dialog (never on inputs, links or sheets)
    if(!Landing.tapArmed){Landing.tapArmed=true;addEventListener('pointerup',ev=>{if(!$('#dl')||!Install.deferred||ev.target.closest('input,textarea,select,a,button,.sheet,.dialog'))return;Install.nativePrompt()})}
    const nm=$('#nm');if(nm)nm.onclick=e=>{e.preventDefault();openSheet({title:'Your family',right:'Continue',body:'<p class="footnote" style="margin:0 0 12px">Enter your mobile number so the app can be named after your family.</p><div class="list"><div class="field"><label>Mobile</label><input id="nmm" inputmode="numeric" maxlength="10" placeholder="10 digits"></div></div><p class="footnote" id="nme" style="color:var(--red)"></p>',
      async onRight(sh){const m=$('#nmm',sh.el).value.replace(/\D/g,'');const er=$('#nme',sh.el);er.textContent='';if(!Members.validMobile(m)){er.textContent='Enter a valid 10-digit mobile number.';return}
        try{const r=await Sync.api('family/name',{mobile:m});Brand.override=r.name;Brand.apply();sh.close();Landing.show()}catch(x){er.textContent=x.status?x.message:'Could not reach the server. Check your internet.'}}})};
  },
  done(){$('#app').innerHTML=`<main class="landing"><img src="icons/icon-512.png" width="128" height="128" alt="" class="l-icon"><h1>App installed 🎉</h1><p class="mut l-sub">Open <b>${esc(Brand.name())}</b> from your home screen to start.</p></main>`}
,
  /* invite link: family member enters only the details that are needed */
  async invite(token){
    const root=$('#app'),shell=(h)=>root.innerHTML=`<main class="landing"><img src="icons/icon-512.png" width="128" height="128" alt="" class="l-icon">${h}</main>`;
    if(DB.fam()&&DB.me()){ // this phone already belongs to the family
      if(Install.isStandalone()){history.replaceState(null,'','/');App.start();return}   // inside the installed app: just open it
      let jt='';try{jt=localStorage.getItem('fe.jt')||''}catch(e){}
      history.replaceState(null,'','/'+(jt?'?join=1&t='+jt:''));Brand.apply();
      Landing.show(`You're already in ${DB.fam().name}`);return}                         // in the browser: offer the Download button
    let name;try{const r=await fetch('/api/invite/info?token='+encodeURIComponent(token));const j=await r.json();if(!r.ok)throw 0;name=j.familyName}
    catch(e){shell(`<h1>Link expired</h1><p class="mut l-sub">Ask the family owner to send you a new invite link.</p>`);return}
    shell(`<h1>Join ${esc(name)}</h1><p class="mut l-sub" style="margin-bottom:20px">Enter your details, then tap Download App.</p><div class="l-box" style="text-align:left"><div class="list"><div class="field"><label>First name</label><input id="jf" maxlength="40" autocomplete="given-name" autocapitalize="words"></div><div class="field"><label>Last name</label><input id="jl" maxlength="40" autocomplete="family-name" autocapitalize="words"></div><div class="field"><label>Mobile</label><input id="jm" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10 digits"></div></div><p class="footnote" id="jerr" style="color:var(--red)"></p><button class="btn" id="jgo">Download App</button><p class="footnote" style="text-align:center">You join ${esc(name)} and get the app on your phone.</p></div>`);
    $('#jgo').onclick=async()=>{const f=$('#jf').value.trim(),l=$('#jl').value.trim(),m=$('#jm').value.replace(/\D/g,''),err=$('#jerr');err.textContent='';
      if(!Members.validName(f)||!Members.validName(l)){err.textContent='Enter your first and last name (letters only).';return}if(!Members.validMobile(m)){err.textContent='Enter a valid 10-digit mobile number.';return}
      $('#jgo').disabled=true;
      let pt='';try{pt=sessionStorage.getItem('fe.pt')||''}catch(e){}
      try{const jr=await Sync.api('invite/join',{token,firstName:f,lastName:l,mobile:m,loginToken:pt||undefined});
        const tok=jr.token||pt,banner=jr.returning?`Welcome back to ${name}!`:`You joined ${name}!`,addr='/?join=1'+(tok?'&t='+tok:'');
        try{localStorage.setItem('fe.join','1');localStorage.setItem('fe.jt',tok||'')}catch(e){}
        const d=Install.deferred;
        if(d&&!Install.isStandalone()){ // Android / Chrome: open the install dialog right away, still inside the person's tap
          Install.deferred=null;const loginP=Sync.login(m).catch(()=>{});
          try{d.prompt();const r=await d.userChoice;await loginP;history.replaceState(null,'',addr);
            if(r.outcome==='accepted'){DB.setPref('installed',true);Landing.done();return}}
          catch(e2){await loginP;history.replaceState(null,'',addr)}
          Landing.show(banner);return}                       // dialog dismissed or not allowed: the Download page has the button
        await Sync.login(m);history.replaceState(null,'',addr);
        if(Install.isStandalone()){App.start();return}
        Landing.show(banner);return}                          // iPhone etc.: the Add to Home Screen steps show here
      catch(e){if(e.code==='same_family'){try{localStorage.setItem('fe.join','1')}catch(e2){}history.replaceState(null,'','/?join=1');Brand.override=name;Brand.apply();Landing.show(`You are already in ${name}. Install the app, then tap “Join family” and enter your number.`);return}
        err.textContent=e.status?e.message:'Could not reach the server. Check your internet.';$('#jgo').disabled=false}}
  }
};
