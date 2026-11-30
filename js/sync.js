/* Family sync with the Cloudflare backend (/api). Local-first: works offline, syncs when online. */
const Sync={
  timer:null,busy:false,
  get enabled(){return !!DB.state.sync},
  async api(path,body){
    const r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Request failed'),{status:r.status,code:j.code});return j},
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
    addEventListener('online',Sync.kick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)Sync.kick()});Sync.kick()},
  async kick(){
    const sy=DB.state.sync;if(!sy||Sync.busy||DB.state.removed||!navigator.onLine)return;Sync.busy=true;
    try{const batch=(DB.state.outbox||[]).slice(0,200);
      const r=await Sync.api('sync',{familyId:sy.familyId,key:sy.key,since:sy.rev,changes:batch,memberId:DB.me()?.id});
      const sent=new Set(batch);DB.state.outbox=(DB.state.outbox||[]).filter(x=>!sent.has(x));sy.rev=r.rev;
      let bad=false;(r.rejected||[]).forEach(x=>{if(x.why==='not_yours'){bad=true;const arr=DB.state[x.c]||[],i=arr.findIndex(m=>m.id===x.id);
        if(x.current){if(i>=0)arr[i]=x.current;else arr.push(x.current)}else if(i>=0)arr.splice(i,1);
        toast('Only the person who added an entry can change it',null,null,5000)}
        else if(x.why==='mobile'){bad=true;const ms=DB.state.members,i=ms.findIndex(m=>m.id===x.id);
        if(x.current){if(i>=0)ms[i]=x.current;else ms.push(x.current)}else if(i>=0)ms.splice(i,1);
        toast('That mobile number is already registered, so the change was not saved',null,null,5000)}});
      const wasLocked=DB.state.inactive;DB.state.inactive=false;DB.persist();if(!DB.applyRemoteBatch(r.docs))DB.persist();if(wasLocked)App.start();else if(bad)App.render(true);
      if(r.head>r.rev||(DB.state.outbox||[]).length)setTimeout(Sync.kick,200)}
    catch(e){if(e.code==='inactive'&&!DB.state.inactive){DB.state.inactive=true;DB.persist();App.render()}
      else if(e.status===401&&!DB.state.removed){DB.state.removed=true;DB.persist();clearInterval(Sync.timer);App.render()}}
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
