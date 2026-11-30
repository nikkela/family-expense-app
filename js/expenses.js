/* Expenses: categories, add/edit sheet, list, filters */
const Cats={
  all(){return DB.list('categories')},
  byName(n){return Cats.all().find(c=>c.name.toLowerCase()===n.trim().toLowerCase())},
  ensure(name){name=cap(name);let c=Cats.byName(name);if(!c)c=DB.add('categories',{name,color:DB.COLORS[Cats.all().length%DB.COLORS.length]});return c},
  count(id){return DB.list('expenses').filter(e=>e.categoryId===id).length},
  other(){return Cats.ensure('Other')},
  screen(){return`<div class="section"><div class="list">${Cats.all().map(c=>`<div class="swipe" data-id="${c.id}"><div class="acts"><button class="e">Rename</button><button class="d">Delete</button></div><button class="row tap" data-id="${c.id}"><span class="dot" style="background:${c.color}"></span><span class="grow"><span class="t">${esc(c.name)}</span></span><span class="val">${Cats.count(c.id)}</span><span class="chev">›</span></button></div>`).join('')||empty('🏷️','No categories','Add one below.')}</div>
    <button class="btn sec" id="addc" style="margin-top:16px">Add Category</button></div>`},
  bind(){
    $('#addc').onclick=()=>Cats.nameSheet();
    const go=id=>Cats.nameSheet(DB.byId('categories',id));
    $$('.swipe .row').forEach(r=>r.onclick=()=>{if(r._swiped)return;go(r.dataset.id)});
    attachSwipe($('#view'),go,id=>Cats.del(DB.byId('categories',id)));
  },
  nameSheet(c){openSheet({title:c?'Rename Category':'New Category',right:'Save',body:`<div class="list"><div class="field"><label>Name</label><input id="cn" value="${esc(c?.name||'')}" maxlength="40" autocapitalize="words"></div></div>`,
    onMount(sh){setTimeout(()=>$('#cn',sh.el).focus(),350)},
    onRight(sh){const n=cap($('#cn',sh.el).value);if(!n)return toast('Enter a name');const d=Cats.byName(n);if(d&&d.id!==c?.id)return toast('Category already exists');
      if(c)DB.update('categories',c.id,{name:n});else Cats.ensure(n);sh.close()}})},
  async del(c){const n=Cats.count(c.id);
    if(!await confirmDlg({title:`Delete “${c.name}”?`,msg:n?`${n} expense(s) will move to “Other”.`:'This cannot be undone.',ok:'Delete',danger:true}))return;
    if(n){const o=Cats.other();DB.list('expenses').filter(e=>e.categoryId===c.id).forEach(e=>DB.update('expenses',e.id,{categoryId:o.id}))}
    DB.remove('categories',c.id);toast('Category deleted')}
};

const Exp={
  filters:{q:'',member:'',cats:[],mode:'',range:'month',from:'',to:''},
  rangeOf(f){const n=new Date();if(f.range==='month')return[ymd(new Date(n.getFullYear(),n.getMonth(),1)),ymd(new Date(n.getFullYear(),n.getMonth()+1,0))];
    if(f.range==='last')return[ymd(new Date(n.getFullYear(),n.getMonth()-1,1)),ymd(new Date(n.getFullYear(),n.getMonth(),0))];
    if(f.range==='custom')return[f.from||'0000-00-00',f.to||'9999-99-99'];return['0000-00-00','9999-99-99']},
  apply(f=Exp.filters){const [a,b]=Exp.rangeOf(f),q=f.q.trim().toLowerCase();
    return DB.list('expenses').filter(e=>{if(e.date<a||e.date>b)return false;if(f.member&&e.paidBy!==f.member)return false;if(f.cats.length&&!f.cats.includes(e.categoryId))return false;if(f.mode&&e.paymentMode!==f.mode)return false;
      if(q){const c=DB.byId('categories',e.categoryId);if(!((e.note||'').toLowerCase().includes(q)||(c?.name||'').toLowerCase().includes(q)||String(e.amount).includes(q)))return false}return true})
      .sort((x,y)=>y.date.localeCompare(x.date)||y.createdAt-x.createdAt)},
  mine(e){const me=DB.me();return !!me&&e.paidBy===me.id}, // only the person who paid can change an expense
  rowHtml(e,swipe=true){const c=DB.byId('categories',e.categoryId),p=DB.byId('members',e.paidBy);
    const r=`<button class="row tap" data-id="${e.id}"><span class="dot" style="background:${c?.color||'#8E8E93'}"></span><span class="grow"><span class="t">${esc(c?.name||'Uncategorised')}</span><span class="sub">${esc(e.note||e.paymentMode)}${e.splitType&&e.splitType!=='none'?' · split':''}</span></span>${avatar(p,'s')}<span class="amt">${inr(e.amount)}</span></button>`;
    return swipe&&Exp.mine(e)?`<div class="swipe" data-id="${e.id}"><div class="acts"><button class="e">Edit</button><button class="d">Delete</button></div>${r}</div>`:r},
  screen(){
    const f=Exp.filters,list=Exp.apply(),total=list.reduce((s,e)=>s+e.amount,0);
    const days={};list.forEach(e=>(days[e.date]=days[e.date]||[]).push(e));
    const chips=[];if(f.member)chips.push(['member',fullName(DB.byId('members',f.member))]);f.cats.forEach(id=>chips.push(['cat:'+id,DB.byId('categories',id)?.name||'?']));if(f.mode)chips.push(['mode',f.mode]);
    chips.push(['range',{month:'This month',last:'Last month',all:'All time',custom:'Custom'}[f.range]]);
    return`<div class="searchbox">${I.search}<input class="search" id="q" type="search" placeholder="Search note, category, amount" value="${esc(f.q)}"></div>
      <div class="chips" style="padding-top:0">${chips.map(([k,l])=>`<span class="chip on" data-k="${k}">${esc(l)} ${k!=='range'?'<span class="x">✕</span>':''}</span>`).join('')}<button class="chip" id="flt">${I.filter.replace('<svg','<svg width="16" height="16"')} Filter</button></div>
      <div class="section" style="margin-top:0"><div class="card pad" style="display:flex;justify-content:space-between;align-items:center"><span class="mut">${list.length} expense${list.length===1?'':'s'}</span><span class="amt" id="etotal" style="font-size:20px">${inr(total)}</span></div>
      <div id="elist">${list.length?Object.keys(days).sort().reverse().map(d=>`<div class="date-h"><span>${fmtDate(d)}</span><span>${inr(days[d].reduce((s,e)=>s+e.amount,0))}</span></div><div class="list">${days[d].map(e=>Exp.rowHtml(e)).join('')}</div>`).join(''):
      `<div class="card" style="margin-top:16px">${empty('🧾','No expenses','Tap + to add your first expense.')}</div>`}</div></div>`},
  bind(){
    const redraw=()=>App.render(true);
    const q=$('#q');let t;q.oninput=()=>{Exp.filters.q=q.value;clearTimeout(t);t=setTimeout(()=>{const pos=q.selectionStart;redraw();const n=$('#q');n.focus();n.setSelectionRange(pos,pos)},200)};
    $$('.chip[data-k]').forEach(c=>c.onclick=()=>{const k=c.dataset.k,f=Exp.filters;if(k==='member')f.member='';else if(k==='mode')f.mode='';else if(k.startsWith('cat:'))f.cats=f.cats.filter(x=>x!==k.slice(4));else return Exp.filterSheet();redraw()});
    $('#flt').onclick=()=>Exp.filterSheet();
    Exp.bindRows($('#view'));
  },
  bindRows(root){$$('.row[data-id]',root).forEach(r=>r.onclick=()=>{if(r._swiped)return;Exp.detail(r.dataset.id)});
    attachSwipe(root,id=>Exp.form(DB.byId('expenses',id)),id=>Exp.del(id))},
  filterSheet(){const f={...Exp.filters,cats:[...Exp.filters.cats]};
    const body=()=>`<div class="seg" id="fr" style="margin-bottom:16px">${[['month','This month'],['last','Last month'],['all','All'],['custom','Custom']].map(([k,l])=>`<button data-k="${k}" class="${f.range===k?'on':''}">${l}</button>`).join('')}</div>
      ${f.range==='custom'?`<div class="list"><div class="field"><label>From</label><input type="date" id="ff" value="${f.from}"></div><div class="field"><label>To</label><input type="date" id="ft" value="${f.to}"></div></div>`:''}
      <h3 class="footnote">Paid by</h3><div class="chips" style="padding:4px 0 12px" id="fm"><button class="chip ${!f.member?'on':''}" data-id="">Anyone</button>${DB.list('members').map(m=>`<button class="chip ${f.member===m.id?'on':''}" data-id="${m.id}">${esc(m.firstName)}</button>`).join('')}</div>
      <h3 class="footnote">Category</h3><div class="chips" style="padding:4px 0 12px" id="fc">${Cats.all().map(c=>`<button class="chip ${f.cats.includes(c.id)?'on':''}" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
      <h3 class="footnote">Payment mode</h3><div class="chips" style="padding:4px 0 12px" id="fp"><button class="chip ${!f.mode?'on':''}" data-m="">Any</button>${['UPI','Cash','Card','Bank'].map(m=>`<button class="chip ${f.mode===m?'on':''}" data-m="${m}">${m}</button>`).join('')}</div>`;
    const sh=openSheet({title:'Filters',left:'Reset',right:'Done',body:body(),onLeft(s){Exp.filters={q:Exp.filters.q,member:'',cats:[],mode:'',range:'month',from:'',to:''};s.close();App.render(true)},
      onRight(s){Exp.filters=Object.assign({},f);s.close();App.render(true)}});
    const wire=()=>{const b=sh.body;
      $$('#fr button',b).forEach(x=>x.onclick=()=>{f.range=x.dataset.k;b.innerHTML=body();wire()});
      const ff=$('#ff',b);if(ff){ff.onchange=()=>f.from=ff.value;$('#ft',b).onchange=e=>f.to=e.target.value}
      $$('#fm .chip',b).forEach(x=>x.onclick=()=>{f.member=x.dataset.id;b.innerHTML=body();wire()});
      $$('#fc .chip',b).forEach(x=>x.onclick=()=>{const i=f.cats.indexOf(x.dataset.id);i<0?f.cats.push(x.dataset.id):f.cats.splice(i,1);x.classList.toggle('on')});
      $$('#fp .chip',b).forEach(x=>x.onclick=()=>{f.mode=x.dataset.m;b.innerHTML=body();wire()})};wire()},
  detail(id){const e=DB.byId('expenses',id);if(!e)return;const c=DB.byId('categories',e.categoryId),p=DB.byId('members',e.paidBy);
    const own=Exp.mine(e);
    const sh=openSheet({title:'Expense',left:'Close',right:own?'Edit':'',onRight(s){if(own){s.close();Exp.form(e)}},body:`<div class="card pad" style="text-align:center"><div class="big">${inr(e.amount)}</div><div class="mut"><span class="dot" style="display:inline-block;background:${c?.color}"></span> ${esc(c?.name||'—')}</div></div>
      <div class="list"><div class="row"><span class="grow">Date</span><span class="val">${fmtDate(e.date)}</span></div><div class="row"><span class="grow">Paid by</span><span class="val">${esc(fullName(p))}</span></div><div class="row"><span class="grow">Payment</span><span class="val">${esc(e.paymentMode)}</span></div>${e.note?`<div class="row"><span class="grow">Note</span><span class="val">${esc(e.note)}</span></div>`:''}</div>
      ${e.splits?.length&&e.splitType!=='none'?`<h3 class="footnote">Split · ${e.splitType}</h3><div class="list">${e.splits.map(s=>`<div class="row">${avatar(DB.byId('members',s.memberId),'s')}<span class="grow">${esc(fullName(DB.byId('members',s.memberId)))}</span><span class="amt">${inr(s.share)}</span></div>`).join('')}</div>`:''}
      ${own?'<button class="btn danger" id="dd">Delete Expense</button>':`<p class="footnote" style="text-align:center">Only ${esc(p?p.firstName:'the person who paid')} can change this expense.</p>`}`});
    const dd=$('#dd',sh.el);if(dd)dd.onclick=()=>{sh.close();Exp.del(id)}},
  async del(id){const e=DB.byId('expenses',id);if(!e)return;if(!Exp.mine(e))return toast('Only the person who paid can delete this expense');if(!await confirmDlg({title:'Delete expense?',msg:inr(e.amount),ok:'Delete',danger:true}))return;
    const copy=DB.remove('expenses',id);toast('Expense deleted','Undo',()=>DB.restore('expenses',copy),5000)},
  /* add / edit sheet */
  form(e){
    const members=DB.list('members'),me=DB.me();const edit=!!e;
    if(e&&!Exp.mine(e)){toast('Only the person who paid can edit this expense');return}
    const st={amount:e?.amount||'',cat:e?DB.byId('categories',e.categoryId)?.name||'':'',date:e?.date||todayStr(),note:e?.note||'',paidBy:e?.paidBy||me?.id||members[0]?.id,mode:e?.paymentMode||'UPI',
      split:e?!!(e.splitType&&e.splitType!=='none'):members.length>1,type:e&&e.splitType&&e.splitType!=='none'?e.splitType:'equal',sel:new Set(e?.splits?.map(s=>s.memberId)||members.map(m=>m.id)),vals:{}};
    if(e?.splits)e.splits.forEach(s=>st.vals[s.memberId]=e.splitType==='percent'?round2(s.share/e.amount*100):s.share);
    const sh=openSheet({title:edit?'Edit Expense':'New Expense',right:'Save',body:'<div id="ef"></div>',onRight:save});
    const R=sh.body;
    const total=()=>parseFloat(st.amount)||0;
    function splitState(){const t=total(),ids=[...st.sel];if(!st.split||!ids.length)return{ok:!st.split,msg:'Select who shares this',shares:[]};
      if(st.type==='equal')return{ok:t>0,shares:Split.equalShares(t,ids,st.paidBy),msg:''};
      if(st.type==='amount'){const sum=round2(ids.reduce((s,i)=>s+(parseFloat(st.vals[i])||0),0)),left=round2(t-sum);return{ok:Math.abs(left)<0.005&&t>0,msg:left>0?`${inr(left)} left`:left<0?`${inr(-left)} over`:'',shares:ids.map(i=>({memberId:i,share:round2(parseFloat(st.vals[i])||0)}))}}
      const sum=round2(ids.reduce((s,i)=>s+(parseFloat(st.vals[i])||0),0));const left=round2(100-sum);
      let shares=ids.map(i=>({memberId:i,share:Math.floor(t*(parseFloat(st.vals[i])||0))/100}));const diff=Math.round(t*100)-shares.reduce((s,x)=>s+Math.round(x.share*100),0);
      if(shares.length&&Math.abs(left)<0.005){const p=shares.find(x=>x.memberId===st.paidBy)||shares[0];p.share=(Math.round(p.share*100)+diff)/100}
      return{ok:Math.abs(left)<0.005&&t>0,msg:left>0?`${left}% left`:left<0?`${-left}% over`:'',shares}}
    function valid(){return total()>0&&st.cat.trim()&&(!st.split||splitState().ok)}
    function refreshState(){sh.setRightDisabled(!valid());const m=$('#smsg',R);if(m){const s=splitState();
        const n=st.sel.size;m.textContent=st.type==='equal'&&n&&total()>0?`${n} ${n===1?'person':'people'} · about ${inr(total()/n,2)} each`:s.msg;m.style.color=s.ok?'var(--green)':'var(--red)'}
      if(st.split&&st.type==='equal'){const s=splitState();$$('[data-eq]',R).forEach(x=>{const sh=s.shares.find(y=>y.memberId===x.dataset.eq);x.textContent=sh?inr(sh.share,2):''})}}
    function draw(){
      const suggestions=Cats.all().filter(c=>!st.cat||c.name.toLowerCase().includes(st.cat.toLowerCase())).slice(0,12);
      const exact=Cats.byName(st.cat);
      R.querySelector('#ef').innerHTML=`<div class="amount-in"><span>₹</span><input id="ea" inputmode="decimal" placeholder="0" value="${esc(st.amount)}" aria-label="Amount"></div>
      <div class="list"><div class="field"><label>Category</label><input id="ec" value="${esc(st.cat)}" maxlength="40" placeholder="Type or pick" autocapitalize="words" autocomplete="off"></div></div>
      <div class="chips" id="cs" style="padding:8px 0">${suggestions.map(c=>`<button class="chip ${exact?.id===c.id?'on':''}" data-n="${esc(c.name)}">${esc(c.name)}</button>`).join('')}${st.cat.trim()&&!exact?`<button class="chip" style="color:var(--blue)" data-n="${esc(cap(st.cat))}">+ Add “${esc(cap(st.cat))}”</button>`:''}</div>
      <div class="list"><div class="field"><label>Date</label><input id="ed" type="date" value="${st.date}" max="${todayStr()}"></div><div class="field"><label>Note</label><input id="en" placeholder="Optional" maxlength="200" value="${esc(st.note)}"></div>
      <div class="field" aria-readonly="true"><label>Paid by</label><span id="ep" style="flex:1;display:flex;justify-content:flex-end;align-items:center;gap:8px;min-height:44px">${avatar(DB.byId('members',st.paidBy),'s')}<span>${esc(fullName(DB.byId('members',st.paidBy)))}</span></span></div></div>
      <div class="chips" id="em" style="padding:8px 0">${['UPI','Cash','Card','Bank'].map(m=>`<button class="chip ${st.mode===m?'on':''}" data-m="${m}">${m}</button>`).join('')}</div>
      ${members.length>1?`<div class="list"><button class="row tap" id="es"><span class="grow">Split this expense</span><span class="switch ${st.split?'on':''}"></span></button></div>`:''}
      ${st.split?`<div class="seg" id="et" style="margin-bottom:12px">${[['equal','Equal'],['amount','Amount'],['percent','%']].map(([k,l])=>`<button data-k="${k}" class="${st.type===k?'on':''}">${l}</button>`).join('')}</div>
      <h3 class="footnote" style="margin:4px 4px 6px">Split between — tap to choose who shares</h3>
      <div class="list">${members.map(m=>`<div class="row" data-m="${m.id}"><button class="check ${st.sel.has(m.id)?'on':''}" data-chk="${m.id}" aria-label="Include ${esc(m.firstName)}">${st.sel.has(m.id)?I.tick:''}</button>${avatar(m,'s')}<span class="grow">${esc(m.firstName)}</span>
        ${st.sel.has(m.id)?(st.type==='equal'?`<span class="val" data-eq="${m.id}"></span>`:`<input class="sv" data-v="${m.id}" inputmode="decimal" placeholder="${st.type==='percent'?'%':'₹'}" value="${esc(st.vals[m.id]??'')}" style="width:80px;text-align:right;border:0;background:var(--fill);border-radius:8px;padding:6px 8px;font-size:16px">`):''}</div>`).join('')}</div><p class="footnote" id="smsg" style="font-weight:600"></p>`:''}
      ${edit?`<button class="btn danger" id="edel" style="margin-top:12px">Delete Expense</button>`:''}`;wire();refreshState()}
    function wire(){
      const ea=$('#ea',R);ea.oninput=()=>{st.amount=ea.value.replace(/[^\d.]/g,'');if(ea.value!==st.amount)ea.value=st.amount;refreshState()};
      const ec=$('#ec',R);ec.oninput=()=>{st.cat=ec.value;const p=ec.selectionStart;draw();const n=$('#ec',R);n.focus();n.setSelectionRange(p,p)};
      $$('#cs .chip',R).forEach(c=>c.onclick=()=>{st.cat=c.dataset.n;draw()});
      $('#ed',R).onchange=e=>{let v=e.target.value;if(v>todayStr()){v=todayStr();e.target.value=v;toast('Expenses cannot be dated in the future')}st.date=v;};$('#en',R).oninput=e=>st.note=e.target.value;
      $$('#em .chip',R).forEach(c=>c.onclick=()=>{st.mode=c.dataset.m;$$('#em .chip',R).forEach(x=>x.classList.toggle('on',x===c))});
      const es=$('#es',R);if(es)es.onclick=()=>{st.split=!st.split;draw()};
      $$('#et button',R).forEach(b=>b.onclick=()=>{st.type=b.dataset.k;draw()});
      $$('[data-chk]',R).forEach(b=>b.onclick=()=>{const id=b.dataset.chk;st.sel.has(id)?st.sel.delete(id):st.sel.add(id);draw()});
      $$('.sv',R).forEach(i=>i.oninput=()=>{st.vals[i.dataset.v]=i.value.replace(/[^\d.]/g,'');refreshState()});
      const d=$('#edel',R);if(d)d.onclick=()=>{sh.close();Exp.del(e.id)};
    }
    function save(){if(!valid())return;
      if((st.date||todayStr())>todayStr()){st.date=todayStr();toast('Expenses cannot be dated in the future');draw();return}
      const cat=Cats.ensure(st.cat);const s=splitState();
      const data={amount:round2(total()),categoryId:cat.id,date:st.date||todayStr(),note:st.note.trim(),paidBy:st.paidBy,paymentMode:st.mode,splitType:st.split?st.type:'none',splits:st.split?s.shares:[]};
      if(edit)DB.update('expenses',e.id,data);
      else{ // the same entry saved again within 4 seconds is a double tap, not a new expense
        const dup=DB.list('expenses').find(x=>x.createdBy===me?.id&&Date.now()-x.createdAt<4000&&x.amount===data.amount&&x.categoryId===data.categoryId&&x.date===data.date&&x.note===data.note&&x.paymentMode===data.paymentMode&&x.paidBy===data.paidBy);
        if(!dup)DB.add('expenses',Object.assign(data,{createdBy:me?.id}))}
      sh.close();toast(edit?'Expense updated':'Expense saved')}
    draw();setTimeout(()=>{if(!edit)$('#ea',R)?.focus()},350);
  }
};
