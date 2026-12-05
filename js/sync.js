/* Family sync with the Cloudflare backend (/api). Local-first: works offline, syncs when online. */
const Sync={
  timer:null,busy:false,busySince:0,tick:0,last:0,err:'',
  get enabled(){return !!DB.state.sync},
  async api(path,body,ms=15000){
    const ac=new AbortController(),t=setTimeout(()=>ac.abort(),ms);
    try{const r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal:ac.signal});
      const j=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(new Error((j&&j.error)||'Request failed'),{status:r.status,code:j&&j.code});if(!j||typeof j!=='object')throw Object.assign(new Error('Bad reply'),{bad:true});return j}
    catch(e){if(e.name==='AbortError')throw Object.assign(new Error('Slow connection'),{timeout:true});throw e}
    finally{clearTimeout(t)}},
  init(){
    DB.setHook((op,c,o)=>Sync.queue(op,c,o));
    if(DB.fam()&&!DB.state.sync)Sync.register();else if(DB.state.sync)Sync.start();
  },
  queue(op,c,o){
    if(op==='family'){Sync.register();return}
    if(!DB.state.sync&&!DB.fam())return;
    const ob=DB.state.outbox=(DB.state.outbox||[]).filter(x=>!(x.c===c&&x.d.id===o.id));ob.push({c,d:o,del:op==='del'});DB.persist();Sync.kick()},
  async register(){
    const f=DB.fam(),o=DB.me()||DB.list('members')[0];if(!f||!o)return;
    try{const r=await Sync.api('family/create',{family:{id:f.id,name:f.name},owner:{id:o.id,mobile:o.mobile}});
      DB.state.sync={familyId:f.id,key:r.key,rev:0};
      DB.state.outbox=DB.COLS.flatMap(c=>DB.list(c).map(d=>({c,d,del:false})));DB.persist();Sync.start()}
    catch(e){if(e.status===409){toast(e.message,null,null,5000)}else setTimeout(()=>Sync.register(),15000)}},
  start(){clearInterval(Sync.timer);Sync.timer=setInterval(()=>{if(!document.hidden)Sync.kick()},4000);
    addEventListener('online',()=>Sync.kick(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden){try{navigator.clearAppBadge&&navigator.clearAppBadge()}catch(e){}Sync.kick(true)}});Sync.kick(true)},
  status(){if(!DB.state.sync)return 'Not connected yet';if(Sync.err)return Sync.err+' — will retry';
    return Sync.last?'Up to date · '+new Date(Sync.last).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'Checking…'},
  // A reminder from the owner (never says who sent it). The first sync only remembers the latest one, so new phones are not nagged about old reminders.
  nudge(at){const sy=DB.state.sync;if(!sy||typeof at!=='number')return;
    if(sy.nudgeSeen===undefined){sy.nudgeSeen=at;DB.persist();return}
    if(at<=sy.nudgeSeen)return;sy.nudgeSeen=at;DB.persist();
    if(DB.me()?.role==='owner')return;
    const msg='Reminder: please add today\'s expenses';
    try{if(window.Notification&&Notification.permission==='granted'&&navigator.serviceWorker)navigator.serviceWorker.ready.then(r=>r.showNotification('Family Expenses',{body:msg,icon:'icons/icon-192.png',tag:'fe-remind'})).catch(()=>{})}catch(e){}
    if(!document.hidden)toast('📝 '+msg,'Add',()=>{location.hash='#expenses';setTimeout(()=>{Exp.form()},400)},9000)},
  // Ask the phone's push service for permission to wake this app for reminders, and tell the server where to send them
  async push(){const sy=DB.state.sync;try{
    if(!sy||!window.Notification||Notification.permission!=='granted'||!('PushManager' in window)||!navigator.serviceWorker)return false;
    const reg=await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
    if(!sub){const k='BE4ei6GQ3-pnIVsrpeKErCED2EpcW2S0eNhRf6brCo2fDhthlJYunAsa33WIUFMeXMSkGccEn87ZrDGiqI2q1vI',pad='='.repeat((4-k.length%4)%4),raw=atob((k+pad).replace(/-/g,'+').replace(/_/g,'/'));
      sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:Uint8Array.from(raw,c=>c.charCodeAt(0))})}
    await Sync.api('push/subscribe',{familyId:sy.familyId,key:sy.key,memberId:DB.me()?.id,endpoint:sub.endpoint});return true}catch(e){return false}},
  // Reminders are on by default: the first time someone taps anything in the installed app we ask once (browsers only allow asking after a tap). Asked again at most weekly if they ignored it.
  autoAsk(){if(Sync._ask||!window.Notification||Notification.permission==='default'===false)return;
    const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;if(!standalone)return;
    if(Date.now()-(DB.pref('askedNotif',0))<7*864e5)return;Sync._ask=true;
    const h=()=>{removeEventListener('click',h,true);removeEventListener('touchend',h,true);if(Notification.permission!=='default')return;DB.setPref('askedNotif',Date.now());Sync.enableReminders()};
    // Android may ask straight away; iPhone only allows asking after a tap, so the tap handler below covers it
    if(!/iPhone|iPad|iPod/.test(navigator.userAgent)){DB.setPref('askedNotif',Date.now());Sync.enableReminders().then(r=>{if(r==='ok'||r==='denied'){removeEventListener('click',h,true);removeEventListener('touchend',h,true);App.render(true)}});return}
    addEventListener('click',h,true);addEventListener('touchend',h,true)},
  async enableReminders(){if(!window.Notification)return 'unsupported';let p=Notification.permission;if(p==='default')try{p=await Notification.requestPermission()}catch(e){}
    if(p!=='granted')return p==='denied'?'denied':'default';return (await Sync.push())?'ok':'nopush'},
  async remind(){const sy=DB.state.sync;const r=await Sync.api('remind',{familyId:sy.familyId,key:sy.key,memberId:DB.me()?.id});sy.nudgeSeen=r.at;DB.persist();return r},
  async kick(force){
    const sy=DB.state.sync;if(!sy||DB.state.removed)return false;
    if(!navigator.onLine){Sync.err='Offline';return false}
    if(Sync.busy&&Date.now()-Sync.busySince<30000)return false; // a stuck request can never block sync for more than 30s
    Sync.busy=true;Sync.busySince=Date.now();Sync.tick++;
    // every ~30s (and on resume / "Sync now") ask for EVERYTHING and compare, so a missed update or deletion always heals
    const full=force===true||!sy.synced||Sync.tick%8===0;
    try{const batch=(DB.state.outbox||[]).slice(0,200);
      const r=await Sync.api('sync',{familyId:sy.familyId,key:sy.key,since:full?0:sy.rev,changes:batch,memberId:DB.me()?.id});
      if(typeof r.rev!=='number'||!Array.isArray(r.docs))throw Object.assign(new Error('Bad reply'),{bad:true});
      const sent=new Set(batch);DB.state.outbox=(DB.state.outbox||[]).filter(x=>!sent.has(x));sy.rev=r.rev;
      let bad=false;(r.rejected||[]).forEach(x=>{if(x.why==='not_yours'||x.why==='owner'){bad=true;const arr=DB.state[x.c]||[],i=arr.findIndex(m=>m.id===x.id);
        if(x.current){if(i>=0)arr[i]=x.current;else arr.push(x.current)}else if(i>=0)arr.splice(i,1);
        toast('Only the person who added an entry can change it',null,null,5000)}
        else if(x.why==='mobile'){bad=true;const ms=DB.state.members,i=ms.findIndex(m=>m.id===x.id);
        if(x.current){if(i>=0)ms[i]=x.current;else ms.push(x.current)}else if(i>=0)ms.splice(i,1);
        toast('That mobile number is already registered, so the change was not saved',null,null,5000)}});
      if(r.name&&DB.fam()&&DB.fam().name!==r.name){DB.fam().name=r.name;Brand.apply()}
      Sync.nudge(r.nudge);
      const wasLocked=DB.state.inactive;DB.state.inactive=false;DB.persist();
      if(full&&r.docs.length<2000){ // the server is the truth (skipped if the reply was cut off at the server's 2000-record limit); keep only what this phone has not sent yet
        const live={};DB.COLS.forEach(c=>live[c]=[]);r.docs.forEach(({c,d,del})=>{if(!del&&live[c])live[c].push(d)});
        (DB.state.outbox||[]).forEach(ch=>{const arr=live[ch.c];if(!arr)return;const i=arr.findIndex(x=>x.id===ch.d.id);if(ch.del){if(i>=0)arr.splice(i,1)}else if(i>=0)arr[i]=ch.d;else arr.push(ch.d)});
        sy.synced=true;DB.persist();if(!DB.setCollections(live)&&bad)App.render(true)}
      else if(!DB.applyRemoteBatch(r.docs))DB.persist();
      Sync.last=Date.now();Sync.err='';if(!Sync.pushed){Sync.pushed=true;Sync.push();Sync.autoAsk()}
      if(wasLocked)App.start();else if(bad&&!full)App.render(true);
      if(!full&&(r.head>r.rev||(DB.state.outbox||[]).length))setTimeout(Sync.kick,200);
      return true}
    catch(e){Sync.err=e.timeout?'Slow connection':(e.status?e.message:'No connection');
      if(e.code==='inactive'&&!DB.state.inactive){DB.state.inactive=true;DB.persist();App.render()}
      else if(e.status===401&&!DB.state.removed){DB.state.removed=true;DB.persist();clearInterval(Sync.timer);App.render()}
      return false}
    finally{Sync.busy=false}},
  /* join an existing family on this device by mobile number */
  async login(mobile){return Sync.enter(await Sync.api('login',{mobile}))},
  async loginToken(token){return Sync.enter(await Sync.api('login/token',{token}))},
  async enter(r){
    const s=await Sync.api('sync',{familyId:r.family.id,key:r.key,since:0,changes:[]});
    const data={family:r.family,me:r.memberId,members:[],categories:[],expenses:[],settlements:[],prefs:{},sync:{familyId:r.family.id,key:r.key,rev:s.rev},outbox:[]};
    s.docs.forEach(({c,d,del})=>{if(!del&&data[c])data[c].push(d)});
    DB.replaceAll(data);Sync.start();return DB.me()},
  async invite(){const sy=DB.state.sync;if(!sy)throw new Error('Not connected yet. Check your internet and try again.');
    const r=await Sync.api('invite/create',{familyId:sy.familyId,key:sy.key,memberId:DB.me().id});return location.origin+'/?invite='+r.token}
};
