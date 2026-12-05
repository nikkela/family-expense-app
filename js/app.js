/* App shell: routing, home, settings */
const TABS=[['home','Home','home'],['expenses','Expenses','list'],['split','Split','split'],['reports','Reports','chart'],['settings','Settings','gear']];
const TITLES={home:'Home',expenses:'Expenses',split:'Split',reports:'Reports',settings:'Settings','settings/members':'Family','settings/categories':'Categories'};
const App={
  route(){return (location.hash||'#home').slice(1)},
  lock(){const gone=DB.state.removed;
    $('#app').innerHTML=`<main class="landing"><img src="icons/icon-512.png" width="128" height="128" alt="" class="l-icon" style="filter:grayscale(1);opacity:.6">${gone?`<h1>Family removed</h1><p class="mut l-sub">This family was removed by the admin, so its data is no longer available.</p><div class="l-box"><button class="btn" id="startover">Start over</button></div>`:`<h1>Family inactive</h1><p class="mut l-sub">This family account is currently inactive, so the app can't be used.<br>Please contact the admin to activate it.</p>`}</main>`;
    const s=$('#startover');if(s)s.onclick=()=>{DB.replaceAll({});location.hash='';location.reload()}},
  start(){
    if(DB.state.inactive||DB.state.removed){App.lock();return}
    if(!DB.fam()||!DB.list('members').length){Members.welcome();Install.maybeShow();return}
    if(!DB.me())DB.setMe(DB.fam().ownerId||DB.list('members')[0].id);
    $('#app').innerHTML=`<header class="navbar" id="nb"><span class="small" id="nt"></span><span class="nav-act" id="na"></span></header><h1 class="large-title" id="lt"></h1><div id="inst"></div><main id="view"></main>
      <button class="fab" id="fab" aria-label="Add expense">${I.plus}</button>
      <nav class="tabbar" aria-label="Main"><div class="tabbar-in">${TABS.map(([k,l,ic])=>`<a class="tab" href="#${k}" data-t="${k}">${I[ic]}<span>${l}</span></a>`).join('')}</div></nav>`;
    $('#fab').onclick=()=>Exp.form();
    addEventListener('scroll',()=>$('#nb')?.classList.toggle('scrolled',scrollY>($('#lt')?.offsetHeight||40)-8),{passive:true});
    App.render();
  },
  render(keepScroll){
    if(DB.state.inactive||DB.state.removed){App.lock();return}
    Brand.apply();
    if(!$('#view'))return;const r=App.route(),base=r.split('/')[0];const y=scrollY;
    Rep.killCharts();
    $$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.t===base));
    { const n=Split.toApprove().length,sp=$('.tab[data-t=split]');if(sp){if(n)sp.dataset.badge=n;else delete sp.dataset.badge} } // red number on the Split tab = payments waiting for you
    const title=TITLES[r]||'Home';const big=r==='home'?Brand.name():title;const logo=c=>`<img class="${c}" src="icons/icon-192.png" alt="">`;
    if(r==='home'){$('#lt').innerHTML=`<span class="brand-row">${logo('brand-logo')}<span>${esc(big)}</span></span>`;$('#nt').innerHTML=`<span class="brand-row sm">${logo('brand-logo')}<span>${esc(DB.fam().name)}</span></span>`}
    else{$('#lt').textContent=big;$('#nt').textContent=title}
    $('#lt').style.fontSize=big.length>18?'28px':'';
    $('#na').innerHTML=r==='expenses'?'':r.includes('/')?`<button id="back" style="font-size:17px">‹ Settings</button>`:'';
    const nb=$('#na');if(r.includes('/')){nb.style.left='8px';nb.style.right='auto'}else{nb.style.left='';nb.style.right=''}
    $('#fab').style.display=(r==='home'||r==='expenses')?'grid':'none';
    let h='';if(r==='home')h=Rep.home();else if(r==='expenses')h=Exp.screen();else if(r==='split')h=Split.screen();else if(r==='reports')h=Rep.screen();
    else if(r==='settings')h=App.settings();else if(r==='settings/members')h=Members.screen();else if(r==='settings/categories')h=Cats.screen();else{location.hash='#home';return}
    $('#view').innerHTML=h;
    if(r==='home'){Exp.bindRows($('#view'));Rep.bindHome($('#view'))}else if(r==='expenses')Exp.bind();else if(r==='split')Split.bind();else if(r==='reports')Rep.bind();
    else if(r==='settings')App.bindSettings();else if(r==='settings/members')Members.bind();else if(r==='settings/categories')Cats.bind();
    const bk=$('#back');if(bk)bk.onclick=()=>history.length>1?history.back():location.hash='#settings';
    // install banner on Home for people who skipped the popup
    $('#inst').innerHTML='';
    if(r==='home'&&Install.canInstall()&&!Install.installed()){$('#inst').innerHTML=`<div class="install-top"><img src="icons/icon-192.png" alt=""><div class="grow"><b>Family Expenses</b><span>Install the app on your device</span></div><button class="btn sm" id="itop">Get</button></div>`;$('#itop').onclick=()=>Install.sheet(true)}
    if(keepScroll)scrollTo(0,y);else scrollTo(0,0);
  },
  settings(){const me=DB.me(),ms=DB.list('members'),th=DB.pref('theme','system');
    return`<div class="section"><div class="list"><button class="row tap" onclick="location.hash='#settings/members'">${avatar(me,'')}<span class="grow"><span class="t">${esc(fullName(me))}</span><span class="sub">${esc(me.mobile||'')} · ${esc(DB.fam().name)} · ${ms.length} member${ms.length>1?'s':''}</span></span><span class="chev">›</span></button></div>
    <h3>Family</h3><div class="list"><button class="row tap" onclick="location.hash='#settings/members'"><span class="grow">Members</span><span class="val">${ms.length}</span><span class="chev">›</span></button>
      <button class="row tap" onclick="location.hash='#settings/categories'"><span class="grow">Categories</span><span class="val">${DB.list('categories').length}</span><span class="chev">›</span></button></div>
    ${me.role==='owner'&&ms.length>1?`<h3>Reminder</h3><div class="list"><button class="row tap" id="remind"><span class="grow"><span class="t">Remind everyone</span><span class="sub">Asks all members to add today's expenses. The app message doesn't say who sent it.</span></span><span class="chev">›</span></button></div>`:''}
    ${window.Notification&&Notification.permission!=='granted'?`<h3>Notifications</h3><div class="list"><button class="row tap" id="notif"><span class="grow"><span class="t">Allow reminders on this phone</span><span class="sub">Get a notification even when the app is closed</span></span><span class="chev">›</span></button></div>`:''}
    <h3>Sync</h3><div class="list"><div class="row" id="syncst"><span class="grow"><span class="t">Syncs automatically</span><span class="sub">${esc(Sync.status())}</span></span><span class="dot" style="background:${Sync.err?'var(--orange)':'var(--green)'}"></span></div></div>
    <h3>Appearance</h3><div class="card pad"><div class="seg" id="th">${[['system','System'],['light','Light'],['dark','Dark']].map(([k,l])=>`<button data-k="${k}" class="${th===k?'on':''}">${l}</button>`).join('')}</div></div>
    <h3>App</h3><div class="list">${Install.settingsRow()}</div>
    <p class="footnote">${Sync.enabled?'Synced — your family sees updates within seconds.':'Connecting… your data is saved on this device and will sync when online.'}</p>
    <p class="footnote" style="text-align:center;margin-top:24px">Family Expenses v1.0</p></div>`},
  // Phones that cannot get a notification while the app is closed (never opened the new version, or said No): offer WhatsApp / SMS, one tap each
  async remindOthers(){let on=[];try{on=await Sync.pushStatus()}catch(e){return}
    const me=DB.me(),off=DB.list('members').filter(m=>m.id!==me.id&&!on.includes(m.id));if(!off.length)return;
    const msg=encodeURIComponent('Reminder: please add today\'s expenses in Family Expenses. '+location.origin);
    const sh=openSheet({title:'Not reached by notification',left:'Done',right:'',body:`<p class="footnote" style="margin:0 0 12px">These people have not turned on notifications, so the app can only remind them when they open it. You can also send them the reminder yourself — it will come from your own number.</p><div class="list">${off.map(m=>`<div class="row">${avatar(m,'')}<span class="grow"><span class="t">${esc(fullName(m))}</span><span class="sub">${esc(m.mobile||'')}</span></span><a class="btn sm" style="text-decoration:none;margin-right:8px" href="https://wa.me/91${esc(m.mobile||'')}?text=${msg}" target="_blank" rel="noopener">WhatsApp</a><a class="btn sm" style="text-decoration:none" href="sms:+91${esc(m.mobile||'')}?&body=${msg}">SMS</a></div>`).join('')}</div>`,onLeft:()=>sh.close()});},
  bindSettings(){
    $$('#th button').forEach(b=>b.onclick=()=>{DB.setPref('theme',b.dataset.k);App.theme()});
    Install.bindSettings();
    const rm=$('#remind');if(rm)rm.onclick=async()=>{if(!await confirmDlg({title:'Send a reminder?',msg:'Everyone in the family is asked to add today\'s expenses. Nobody will see who sent it.',ok:'Send'}))return;
      try{await Sync.remind();toast('Reminder sent to everyone');setTimeout(App.remindOthers,900)}catch(e){toast(e.status===429?'A reminder was just sent. Try again in a minute.':(e.timeout||!e.status?'No connection — try again when online':e.message))}};
    const nf=$('#notif');if(nf)nf.onclick=async()=>{const r=await Sync.enableReminders();
      if(r==='ok'){toast('Reminders are on for this phone');App.render(true)}else if(r==='denied')toast('Notifications are blocked. Turn them on for this app in your phone settings.',null,null,6000);
      else if(r==='unsupported'||r==='nopush')toast('This phone or browser cannot show reminders when the app is closed. Install the app to your Home Screen first.',null,null,6000);else App.render(true)};
  },
  theme(){const t=DB.pref('theme','system');if(t==='system')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=t;
    document.querySelector('meta[name=theme-color]:not([media])')?.setAttribute('content',getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())}
};
addEventListener('hashchange',()=>App.render());
DB.onChange(()=>{if($('#view'))App.render(true)});
document.addEventListener('DOMContentLoaded',()=>{boot().finally(()=>{window.hideSplash&&window.hideSplash()})});
async function boot(){
  App.theme();Brand.apply();Install.init();
  if('serviceWorker'in navigator){const had=!!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had||window.__upd)return;window.__upd=1;
      const go=()=>{if(document.querySelector('.sheet.show,.dialog.show,input:focus,textarea:focus'))return setTimeout(go,4000);location.reload()};go()});
    navigator.serviceWorker.register('sw.js').catch(()=>{})}
  Sync.init();
  { const t=new URLSearchParams(location.search).get('t');
    if(t&&!DB.fam()){try{await Sync.loginToken(t)}catch(e){/* invalid or expired code: fall back to the join form */}} }
  const inv=new URLSearchParams(location.search).get('invite');if(inv){Landing.invite(inv);return}
  if(Landing.needed()){Landing.show();return}
  App.start();Install.maybeShow();
  if(DB.fam())console.assert(Split.selfTest(),'Split self-test failed');
}
