/* App shell: routing, home, settings */
const TABS=[['home','Home','home'],['expenses','Expenses','list'],['split','Split','split'],['reports','Reports','chart'],['settings','Settings','gear']];
const TITLES={home:'Home',expenses:'Expenses',split:'Split',reports:'Reports',settings:'Settings','settings/members':'Family','settings/categories':'Categories'};
const App={
  route(){return (location.hash||'#home').slice(1)},
  start(){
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
    if(!$('#view'))return;const r=App.route(),base=r.split('/')[0];const y=scrollY;
    Rep.killCharts();
    $$('.tab').forEach(t=>t.classList.toggle('active',t.dataset.t===base));
    const title=TITLES[r]||'Home';$('#lt').textContent=title;$('#nt').textContent=title;
    $('#na').innerHTML=r==='expenses'?'':r.includes('/')?`<button id="back" style="font-size:17px">‹ Settings</button>`:'';
    const nb=$('#na');if(r.includes('/')){nb.style.left='8px';nb.style.right='auto'}else{nb.style.left='';nb.style.right=''}
    $('#fab').style.display=(r==='home'||r==='expenses')?'grid':'none';
    let h='';if(r==='home')h=Rep.home();else if(r==='expenses')h=Exp.screen();else if(r==='split')h=Split.screen();else if(r==='reports')h=Rep.screen();
    else if(r==='settings')h=App.settings();else if(r==='settings/members')h=Members.screen();else if(r==='settings/categories')h=Cats.screen();else{location.hash='#home';return}
    $('#view').innerHTML=h;
    if(r==='home')Exp.bindRows($('#view'));else if(r==='expenses')Exp.bind();else if(r==='split')Split.bind();else if(r==='reports')Rep.bind();
    else if(r==='settings')App.bindSettings();else if(r==='settings/members')Members.bind();else if(r==='settings/categories')Cats.bind();
    const bk=$('#back');if(bk)bk.onclick=()=>history.length>1?history.back():location.hash='#settings';
    // install banner on Home for people who skipped the popup
    $('#inst').innerHTML='';
    if(r==='home'&&Install.canInstall()&&!Install.installed()){$('#inst').innerHTML=`<div class="install-top"><img src="icons/icon-192.png" alt=""><div class="grow"><b>Family Expenses</b><span>Install the app on your device</span></div><button class="btn sm" id="itop">Get</button></div>`;$('#itop').onclick=()=>Install.sheet(true)}
    if(keepScroll)scrollTo(0,y);else scrollTo(0,0);
  },
  settings(){const me=DB.me(),ms=DB.list('members'),th=DB.pref('theme','system');
    return`<div class="section"><div class="list"><button class="row tap" onclick="location.hash='#settings/members'">${avatar(me,'')}<span class="grow"><span class="t">${esc(fullName(me))}</span><span class="sub">${esc(DB.fam().name)} · ${ms.length} member${ms.length>1?'s':''}</span></span><span class="chev">›</span></button></div>
    <h3>Family</h3><div class="list"><button class="row tap" onclick="location.hash='#settings/members'"><span class="grow">Members</span><span class="val">${ms.length}</span><span class="chev">›</span></button>
      <button class="row tap" onclick="location.hash='#settings/categories'"><span class="grow">Categories</span><span class="val">${DB.list('categories').length}</span><span class="chev">›</span></button>
      <button class="row tap" id="swu"><span class="grow">Switch user</span><span class="val">${esc(me.firstName)}</span><span class="chev">›</span></button></div>
    <h3>Appearance</h3><div class="card pad"><div class="seg" id="th">${[['system','System'],['light','Light'],['dark','Dark']].map(([k,l])=>`<button data-k="${k}" class="${th===k?'on':''}">${l}</button>`).join('')}</div></div>
    <h3>App</h3><div class="list">${Install.settingsRow()}</div>
    <h3>Backup</h3><div class="list"><button class="row tap" id="bx"><span class="grow">Export backup</span><span class="chev">›</span></button><button class="row tap" id="bi"><span class="grow">Import backup</span><span class="chev">›</span></button></div>
    <p class="footnote">${Sync.enabled?'Cloud sync is on — your family sees updates in real time.':'Data is stored on this device. Add Firebase config in js/firebase-config.js to sync the whole family for free.'}</p>
    <h3>Danger zone</h3><div class="list"><button class="row tap" id="rst"><span class="grow neg">Erase all data on this device</span></button></div>
    <p class="footnote" style="text-align:center;margin-top:24px">Family Expenses v1.0</p></div>`},
  bindSettings(){
    $('#swu').onclick=()=>openSheet({title:'Who are you?',left:'Close',body:`<div class="list">${DB.list('members').map(m=>`<button class="row tap" data-id="${m.id}">${avatar(m)}<span class="grow">${esc(fullName(m))}</span>${m.id===DB.me().id?'<span class="pos">✓</span>':''}</button>`).join('')}</div>`,
      onMount(sh){$$('.row',sh.el).forEach(r=>r.onclick=()=>{DB.setMe(r.dataset.id);sh.close();toast('Switched user')})}});
    $$('#th button').forEach(b=>b.onclick=()=>{DB.setPref('theme',b.dataset.k);App.theme()});
    $('#bx').onclick=Backup.export;$('#bi').onclick=Backup.pick;Install.bindSettings();
    $('#rst').onclick=async()=>{if(await confirmDlg({title:'Erase all data?',msg:'This removes everything on this device. Export a backup first.',ok:'Erase',danger:true})){DB.replaceAll({});location.hash='';App.start()}};
  },
  theme(){const t=DB.pref('theme','system');if(t==='system')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=t;
    document.querySelector('meta[name=theme-color]:not([media])')?.setAttribute('content',getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())}
};
addEventListener('hashchange',()=>App.render());
DB.onChange(()=>{if($('#view'))App.render(true)});
document.addEventListener('DOMContentLoaded',async()=>{
  App.theme();Install.init();
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(Landing.needed()){Landing.show();return}
  await Sync.init();App.start();Install.maybeShow();
  if(DB.fam())console.assert(Split.selfTest(),'Split self-test failed');
});
