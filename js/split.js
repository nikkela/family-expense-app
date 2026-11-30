/* Balances, debt simplification, settle up, WhatsApp reminder */
const Split={
  // paise-accurate shares
  equalShares(total,ids,payer){const p=Math.round(total*100),n=ids.length,base=Math.floor(p/n);let rem=p-base*n;
    const out=ids.map(id=>({memberId:id,paise:base}));
    if(rem){const t=out.find(o=>o.memberId===payer)||out[0];t.paise+=rem}
    return out.map(o=>({memberId:o.memberId,share:o.paise/100}))},
  balances(){const b={};DB.list('members').forEach(m=>b[m.id]=0);
    DB.list('expenses').forEach(e=>{if(!e.splitType||e.splitType==='none'||!e.splits?.length)return;
      b[e.paidBy]=(b[e.paidBy]||0)+e.amount;e.splits.forEach(s=>b[s.memberId]=(b[s.memberId]||0)-s.share)});
    DB.list('settlements').forEach(s=>{b[s.from]=(b[s.from]||0)+s.amount;b[s.to]=(b[s.to]||0)-s.amount});
    Object.keys(b).forEach(k=>b[k]=round2(b[k]));return b},
  simplify(b){b=b||Split.balances();const cr=[],de=[];
    Object.entries(b).forEach(([id,v])=>{if(v>0.005)cr.push({id,v});else if(v<-0.005)de.push({id,v:-v})});
    const out=[];cr.sort((a,b)=>b.v-a.v);de.sort((a,b)=>b.v-a.v);
    while(cr.length&&de.length){const c=cr[0],d=de[0],x=round2(Math.min(c.v,d.v));if(x>0)out.push({from:d.id,to:c.id,amount:x});c.v=round2(c.v-x);d.v=round2(d.v-x);
      if(c.v<=0.005)cr.shift();if(d.v<=0.005)de.shift();cr.sort((a,b)=>b.v-a.v);de.sort((a,b)=>b.v-a.v)}
    return out},
  selfTest(){const eq=Split.equalShares(100,['a','b','c'],'a');const sum=eq.reduce((s,x)=>s+x.share,0);
    const r=[Math.abs(sum-100)<1e-9];const bal=Split.balances();r.push(Math.abs(Object.values(bal).reduce((a,b)=>a+b,0))<0.01);
    const t=Split.simplify({a:300,b:-100,c:-100,d:-100,e:0});r.push(t.length<=3);return r.every(Boolean)},
  screen(){
    const me=DB.me(),b=Split.balances(),pay=Split.simplify(b),ms=DB.list('members'),mine=b[me?.id]||0;
    const col=mine>=0?'pos':'neg';
    const hist=[...DB.list('settlements')].sort((a,b)=>b.createdAt-a.createdAt).slice(0,20);
    return`<div class="section"><div class="card pad" style="text-align:center"><div class="mut" style="font-size:15px">${Math.abs(mine)<0.01?'You are all settled':mine>0?'You get':'You owe'}</div>
      <div class="big ${Math.abs(mine)<0.01?'':col}">${inr(Math.abs(mine))}</div></div>
    <h3 style="margin-top:20px;font-size:13px;color:var(--label2);text-transform:uppercase;font-weight:400;margin-left:16px">Balances</h3>
    <div class="list">${ms.map(m=>{const v=b[m.id]||0;return`<div class="row">${avatar(m)}<span class="grow"><span class="t">${esc(fullName(m))}</span></span><span class="amt ${Math.abs(v)<0.01?'mut':v>0?'pos':'neg'}">${Math.abs(v)<0.01?'settled':(v>0?'gets ':'owes ')+inr(Math.abs(v))}</span></div>`}).join('')}</div>
    <h3 style="font-size:13px;color:var(--label2);text-transform:uppercase;font-weight:400;margin:20px 0 6px 16px">Suggested payments</h3>
    ${pay.length?`<div class="list">${pay.map((p,i)=>{const f=DB.byId('members',p.from),t=DB.byId('members',p.to);return`<div class="row" style="flex-wrap:wrap">${avatar(f,'s')}<span class="grow"><span class="t">${esc(f?.firstName)} → ${esc(t?.firstName)}</span></span><span class="amt">${inr(p.amount)}</span>
      <span style="width:100%;display:flex;gap:8px;justify-content:flex-end;margin-top:4px"><button class="btn sm sec wa" data-i="${i}">Remind</button><button class="btn sm settle" data-i="${i}">Settle</button></span></div>`}).join('')}</div>`:
      `<div class="card">${empty('✅','All settled up','Nobody owes anything right now.')}</div>`}
    ${hist.length?`<h3 style="font-size:13px;color:var(--label2);text-transform:uppercase;font-weight:400;margin:20px 0 6px 16px">Settlement history</h3><div class="list">${hist.map(s=>{const f=DB.byId('members',s.from),t=DB.byId('members',s.to);return`<button class="row tap hs" data-id="${s.id}"><span class="grow"><span class="t">${esc(f?.firstName)} paid ${esc(t?.firstName)}</span><span class="sub">${fmtDate(s.date)} · ${esc(s.mode)}</span></span><span class="amt">${inr(s.amount)}</span></button>`}).join('')}</div>`:''}</div>`;
  },
  bind(){const pay=Split.simplify();
    $$('.settle').forEach(b=>b.onclick=()=>Split.settleSheet(pay[b.dataset.i]));
    $$('.wa').forEach(b=>b.onclick=()=>Split.remind(pay[b.dataset.i]));
    $$('.hs').forEach(b=>b.onclick=async()=>{const st=DB.byId('settlements',b.dataset.id);if(!st||(st.createdBy||st.from)!==DB.me()?.id)return toast('Only the person who recorded this payment can delete it');if(await confirmDlg({title:'Delete this settlement?',msg:'Balances will be recalculated.',ok:'Delete',danger:true})){DB.remove('settlements',b.dataset.id);toast('Settlement deleted')}});},
  remind(p){const f=DB.byId('members',p.from),t=DB.byId('members',p.to);
    const text=`Hi ${f.firstName}, as per our family expenses you owe ${inr(p.amount)} to ${t.firstName}. – Family Expense App`;
    window.open(`https://wa.me/91${f.mobile}?text=${encodeURIComponent(text)}`,'_blank','noopener')},
  settleSheet(p){const f=DB.byId('members',p.from),t=DB.byId('members',p.to);let mode='UPI';
    openSheet({title:'Settle Up',right:'Save',body:`<div class="card pad" style="text-align:center"><b>${esc(f.firstName)}</b> pays <b>${esc(t.firstName)}</b></div>
      <div class="list"><div class="field"><label>Amount</label><input id="sa" inputmode="decimal" value="${p.amount}"></div><div class="field"><label>Date</label><input id="sd" type="date" value="${todayStr()}"></div></div>
      <div class="chips" id="sm">${['UPI','Cash','Card','Bank'].map(m=>`<button class="chip ${m===mode?'on':''}" data-m="${m}">${m}</button>`).join('')}</div>`,
      onMount(sh){$$('#sm .chip',sh.el).forEach(c=>c.onclick=()=>{mode=c.dataset.m;$$('#sm .chip',sh.el).forEach(x=>x.classList.toggle('on',x===c))})},
      onRight(sh){const a=round2(parseFloat($('#sa',sh.el).value));if(!(a>0))return toast('Enter a valid amount');
        DB.add('settlements',{from:p.from,to:p.to,amount:a,mode,date:$('#sd',sh.el).value||todayStr(),createdBy:DB.me()?.id});sh.close();toast('Settled '+inr(a))}})}
};
