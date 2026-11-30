/* Storage layer: localStorage first, optional Firestore mirror (see sync in db.sync) */
const DB=(()=>{
  const KEY='fe.v1', COLS=['members','categories','expenses','settlements'];
  const fresh=()=>({family:null,members:[],categories:[],expenses:[],settlements:[],me:null,prefs:{},sync:null,outbox:[]});
  let s; try{s=Object.assign(fresh(),JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){s=fresh()}
  const subs=[]; let hook=null;
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  function save(){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){console.warn('save failed',e)} subs.forEach(f=>f())}
  const STARTER=['Grocery','Milk','Vegetables','Electricity','Fuel','School','Medical','Rent','Shopping','Mobile Recharge'];
  const COLORS=['#FF9500','#34C759','#30B0C7','#FF3B30','#007AFF','#5856D6','#AF52DE','#FF2D55','#A2845E','#64D2FF'];
  const AV=[['#FF9F0A','#FF6B00'],['#30D158','#0FA43B'],['#64D2FF','#0A84FF'],['#BF5AF2','#8944E4'],['#FF375F','#E0143C'],['#5E5CE6','#3634A3'],['#FFD60A','#FF9F0A'],['#40C8E0','#1F8FA6']];
  const api={
    get state(){return s}, uid, STARTER, COLORS, AV,
    onChange(f){subs.push(f)}, setHook(f){hook=f},
    fam(){return s.family}, me(){return s.members.find(m=>m.id===s.me)||null},
    list(c){return s[c]}, byId(c,id){return s[c].find(x=>x.id===id)},
    add(c,o){o=Object.assign({id:uid(),familyId:s.family&&s.family.id,createdAt:Date.now()},o);s[c].push(o);save();hook&&hook('set',c,o);return o},
    update(c,id,p){const o=api.byId(c,id);if(!o)return;Object.assign(o,p,{updatedAt:Date.now()});save();hook&&hook('set',c,o);return o},
    remove(c,id){const i=s[c].findIndex(x=>x.id===id);if(i<0)return;const [o]=s[c].splice(i,1);save();hook&&hook('del',c,o);return o},
    restore(c,o){s[c].push(o);save();hook&&hook('set',c,o)},
    setMe(id){s.me=id;save()}, setPref(k,v){s.prefs[k]=v;save()}, pref(k,d){return k in s.prefs?s.prefs[k]:d},
    createFamily(first,last,mobile,name){
      const fid=uid(); s.family={id:fid,name,createdAt:Date.now()};
      const m={id:uid(),familyId:fid,firstName:first,lastName:last,mobile,role:'owner',createdAt:Date.now()};
      s.members=[m];s.me=m.id;s.family.ownerId=m.id;
      s.categories=STARTER.map((n,i)=>({id:uid(),familyId:fid,name:n,color:COLORS[i%COLORS.length],createdAt:Date.now()}));
      s.expenses=[];s.settlements=[];save();hook&&hook('family');return m;
    },
    // used by Firebase sync / restore
    replaceAll(data){s=Object.assign(fresh(),data);save()},
    setCollections(live){const canon=a=>JSON.stringify([...a].sort((x,y)=>String(x.id)<String(y.id)?-1:1));let ch=false;
      COLS.forEach(c=>{if(live[c]&&canon(live[c])!==canon(s[c])){s[c]=live[c];ch=true}});if(ch){api.persist();subs.forEach(f=>f())}return ch},
    persist(){try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}},
    // The server is the authority: its version always wins (a phone's clock must never decide who is right),
    // except for changes this phone has made but not sent yet.
    applyRemoteBatch(list){const pend=new Set((s.outbox||[]).map(x=>x.c+':'+x.d.id));let n=0;
      list.forEach(({c,d,del})=>{if(!s[c]||pend.has(c+':'+d.id))return;const i=s[c].findIndex(x=>x.id===d.id);
        if(del){if(i>=0){s[c].splice(i,1);n++}}else if(i>=0){if(JSON.stringify(s[c][i])!==JSON.stringify(d)){s[c][i]=d;n++}}else{s[c].push(d);n++}});
      if(n){api.persist();subs.forEach(f=>f())}return n},
    COLS
  };
  return api;
})();
