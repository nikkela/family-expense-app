/* Optional Firebase (free Spark plan) real-time family sync + backup/restore */
const Sync={
  enabled:!!window.FIREBASE_CONFIG,db:null,ready:null,unsubs:[],
  async init(){
    if(!Sync.enabled)return;
    try{
      Sync.ready=(async()=>{const base='https://www.gstatic.com/firebasejs/10.12.2/';
        await loadScript(base+'firebase-app-compat.js');await loadScript(base+'firebase-firestore-compat.js');
        firebase.initializeApp(window.FIREBASE_CONFIG);Sync.db=firebase.firestore();
        try{await Sync.db.enablePersistence({synchronizeTabs:true})}catch(e){}})();
      await Sync.ready;
      DB.setHook((op,c,o)=>Sync.push(op,c,o));
      if(DB.fam())Sync.listen();
    }catch(e){console.warn('Sync unavailable',e);Sync.enabled=false}
  },
  fdoc(){return Sync.db.collection('families').doc(DB.fam().id)},
  async push(op,c,o){if(!Sync.db||!DB.fam())return;
    try{if(op==='family'){await Sync.fdoc().set(DB.fam());const b=Sync.db.batch();DB.COLS.forEach(col=>DB.list(col).forEach(x=>b.set(Sync.fdoc().collection(col).doc(x.id),x)));await b.commit();DB.list('members').forEach(m=>Sync.index(m));Sync.listen();return}
      const ref=Sync.fdoc().collection(c).doc(o.id);if(op==='del'){await ref.delete();if(c==='members')Sync.db.collection('phoneIndex').doc(o.mobile).delete()}else{await ref.set(JSON.parse(JSON.stringify(o)));if(c==='members')Sync.index(o)}}catch(e){console.warn('sync push failed',e)}},
  index(m){return Sync.db.collection('phoneIndex').doc(m.mobile).set({familyId:DB.fam().id,memberId:m.id}).catch(()=>{})},
  listen(){Sync.unsubs.forEach(u=>u());Sync.unsubs=[];
    DB.COLS.forEach(c=>Sync.unsubs.push(Sync.fdoc().collection(c).onSnapshot(snap=>snap.docChanges().forEach(ch=>DB.applyRemote(c,ch.doc.data(),ch.type==='removed')),e=>console.warn(e))))},
  async lookupPhone(mobile){if(!Sync.db)return null;try{const ix=await Sync.db.collection('phoneIndex').doc(mobile).get();if(!ix.exists)return null;const{familyId,memberId}=ix.data();
    const fam=await Sync.db.collection('families').doc(familyId).get();if(!fam.exists)return null;const data={family:fam.data(),me:memberId,members:[],categories:[],expenses:[],settlements:[]};
    for(const c of DB.COLS){const s=await Sync.db.collection('families').doc(familyId).collection(c).get();s.forEach(d=>data[c].push(d.data()))}
    DB.replaceAll(data);DB.setHook((op,c,o)=>Sync.push(op,c,o));Sync.listen();return DB.byId('members',memberId)}catch(e){console.warn(e);return null}}
};
const Backup={
  export(){download(`family-expenses-${todayStr()}.json`,DB.export(),'application/json')},
  pick(){const i=document.createElement('input');i.type='file';i.accept='application/json,.json';i.onchange=()=>i.files[0]&&Backup.read(i.files[0]);i.click()},
  async read(file){let j;try{j=JSON.parse(await file.text())}catch(e){return toast('This is not a valid backup file')}
    const d=j&&j.data;if(!d||j.app!=='family-expense'||!d.family||!Array.isArray(d.expenses))return toast('This is not a Family Expenses backup');
    const ok=await confirmDlg({title:'Restore backup?',msg:`${d.family.name}: ${d.members?.length||0} members, ${d.expenses.length} expenses, ${d.categories?.length||0} categories. This replaces data on this device.`,ok:'Restore',danger:true});
    if(!ok)return;DB.replaceAll(d);toast('Backup restored');location.hash='#home';App.start()}
};
