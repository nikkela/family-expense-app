/* Balances, debt simplification, two-sided settle up (mark paid → other person approves), WhatsApp reminder */
const Split={
  // paise-accurate shares
  equalShares(total,ids,payer){const p=Math.round(total*100),n=ids.length,base=Math.floor(p/n);let rem=p-base*n;
    const out=ids.map(id=>({memberId:id,paise:base}));
    if(rem){const t=out.find(o=>o.memberId===payer)||out[0];t.paise+=rem}
    return out.map(o=>({memberId:o.memberId,share:o.paise/100}))},
  f:'all', // Split screen filter: all | send | get
  st:s=>s.status||'approved', // old records without a status count as approved
  balances(){const b={};DB.list('members').forEach(m=>b[m.id]=0);
    DB.list('expenses').forEach(e=>{if(!e.splitType||e.splitType==='none'||!e.splits?.length)return;
      b[e.paidBy]=(b[e.paidBy]||0)+e.amount;e.splits.forEach(s=>b[s.memberId]=(b[s.memberId]||0)-s.share)});
    // only payments BOTH people agreed on change the balances
    DB.list('settlements').forEach(s=>{if(Split.st(s)!=='approved')return;b[s.from]=(b[s.from]||0)+s.amount;b[s.to]=(b[s.to]||0)-s.amount});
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
  /* two-sided settlement helpers */
  pending(){return DB.list('settlements').filter(s=>Split.st(s)==='pending')},
  approver(s){return s.createdBy===s.from?s.to:s.from},                  // the OTHER side decides
  toApprove(){const me=DB.me();return me?Split.pending().filter(s=>Split.approver(s)===me.id):[]},
  pendingFor(p){return Split.pending().find(s=>s.from===p.from&&s.to===p.to)},
  H:t=>`<h3 style="font-size:13px;color:var(--label2);text-transform:uppercase;font-weight:400;margin:20px 0 6px 16px">${t}</h3>`,
  screen(){
    const me=DB.me(),b=Split.balances(),pay=Split.simplify(b),ms=DB.list('members'),mine=b[me?.id]||0;
    const col=mine>=0?'pos':'neg',nm=id=>DB.byId('members',id)?.firstName||'Someone';
    const mineS=s=>s.from===me?.id||s.to===me?.id; // payments are private: you only ever see the ones you are part of
    const pend=[...Split.pending()].filter(mineS).sort((x,y)=>y.createdAt-x.createdAt);
    const F=Split.f,meId=me?.id;
    const toSend=pay.filter(p=>p.from===meId),toGet=pay.filter(p=>p.to===meId),sendT=round2(toSend.reduce((a,p)=>a+p.amount,0)),getT=round2(toGet.reduce((a,p)=>a+p.amount,0));
    const payIdx=pay.map((p,i)=>({p,i})).filter(({p})=>F==='send'?p.from===meId:F==='get'?p.to===meId:(p.from===meId||p.to===meId)); // only MY payments; keep the original index for the buttons
    const allHist=[...DB.list('settlements')].filter(s=>Split.st(s)!=='pending'&&mineS(s)).sort((a,b)=>b.createdAt-a.createdAt);
    const hist=allHist.filter(s=>F==='send'?s.from===meId:F==='get'?s.to===meId:true).slice(0,20);
    const paidT=round2(allHist.filter(s=>Split.st(s)==='approved'&&s.from===meId).reduce((a,s)=>a+s.amount,0)),recvT=round2(allHist.filter(s=>Split.st(s)==='approved'&&s.to===meId).reduce((a,s)=>a+s.amount,0));
    const pendRow=s=>{const f=DB.byId('members',s.from),t=DB.byId('members',s.to),iApprove=Split.approver(s)===me?.id,iMade=s.createdBy===me?.id;
      const what=s.createdBy===s.from?`${esc(f?.firstName)} says they paid ${esc(t?.firstName)}`:`${esc(t?.firstName)} says they received it from ${esc(f?.firstName)}`;
      return`<div class="row" style="flex-wrap:wrap" data-pid="${s.id}">${avatar(f,'s')}<span class="grow"><span class="t">${esc(f?.firstName)} → ${esc(t?.firstName)}</span><span class="sub">${what} · ${esc(s.mode)} · ${fmtDate(s.date)}</span></span><span class="amt">${inr(s.amount)}</span>
        <span style="width:100%;display:flex;gap:8px;justify-content:flex-end;margin-top:6px;align-items:center">${
          iApprove?`<button class="btn sm sec rj" data-id="${s.id}">Reject</button><button class="btn sm ap" data-id="${s.id}">Approve</button>`:
          iMade?`<span class="mut" style="font-size:13px;flex:1">Waiting for ${esc(nm(Split.approver(s)))} to approve</span><button class="btn sm sec cx" data-id="${s.id}">Cancel</button>`:
          `<span class="mut" style="font-size:13px">Waiting for ${esc(nm(Split.approver(s)))} to approve</span>`}</span></div>`};
    return`<div class="section"><div class="card pad" style="text-align:center"><div class="mut" style="font-size:15px">${Math.abs(mine)<0.01?'You are all settled':mine>0?'You get':'You owe'}</div>
      <div class="big ${Math.abs(mine)<0.01?'':col}">${inr(Math.abs(mine))}</div></div>
    ${pend.length?Split.H('Waiting for approval')+`<div class="list" id="pendlist">${pend.map(pendRow).join('')}</div><p class="footnote">A payment counts only after the other person approves it.</p>`:''}
    ${Split.H('Balances')}
    <div class="list">${ms.map(m=>{const v=b[m.id]||0;return`<div class="row">${avatar(m)}<span class="grow"><span class="t">${esc(fullName(m))}</span></span><span class="amt ${Math.abs(v)<0.01?'mut':v>0?'pos':'neg'}">${Math.abs(v)<0.01?'settled':(v>0?'gets ':'owes ')+inr(Math.abs(v))}</span></div>`}).join('')}</div>
    ${Split.H('My payments')}
    <div class="grid2"><button class="card pad stat tapcard ${F==='send'?'sel':''}" data-f="send"><div class="l">You send</div><div class="v ${sendT>0?'neg':''}">${inr(sendT)}</div><div class="l">${toSend.length?`to ${toSend.length} ${toSend.length===1?'person':'people'}`:'to nobody'}</div></button>
      <button class="card pad stat tapcard ${F==='get'?'sel':''}" data-f="get"><div class="l">You get</div><div class="v ${getT>0?'pos':''}">${inr(getT)}</div><div class="l">${toGet.length?`from ${toGet.length} ${toGet.length===1?'person':'people'}`:'from nobody'}</div></button></div>
    <div class="seg" id="sf" style="margin-top:12px">${[['all','All mine'],['send','I send'],['get','I get']].map(([k,l])=>`<button data-k="${k}" class="${F===k?'on':''}">${l}</button>`).join('')}</div>
    ${Split.H(F==='send'?'To whom I send':F==='get'?'From whom I get':'Suggested payments (yours)')}
    ${payIdx.length?`<div class="list" id="paylist">${payIdx.map(({p,i})=>{const fm=DB.byId('members',p.from),t=DB.byId('members',p.to),involved=p.from===me?.id||p.to===me?.id,wait=Split.pendingFor(p);
      return`<div class="row" style="flex-wrap:wrap">${avatar(fm,'s')}<span class="grow"><span class="t">${esc(fm?.firstName)} → ${esc(t?.firstName)}</span></span><span class="amt">${inr(p.amount)}</span>
      <span style="width:100%;display:flex;gap:8px;justify-content:flex-end;margin-top:4px;align-items:center">${
        wait?`<span class="mut" style="font-size:13px">Waiting for approval</span>`:
        (p.to===me?.id?`<button class="btn sm sec wa" data-i="${i}">Remind</button>`:'')+
        (involved?`<button class="btn sm settle" data-i="${i}">${p.from===me?.id?'Mark paid':'Mark received'}</button>`:`<span class="mut" style="font-size:13px">Only ${esc(fm?.firstName)} or ${esc(t?.firstName)} can settle this</span>`)}</span></div>`}).join('')}</div>
      ${F!=='all'?`<p class="footnote" id="paytotal" style="text-align:right;font-weight:600;color:var(--label)">Total ${F==='send'?'to send':'to get'}: ${inr(F==='send'?sendT:getT)}</p>`:''}`:
      `<div class="card">${F==='send'?empty('✅','Nothing to send','You do not owe anyone right now.'):F==='get'?empty('✅','Nothing to get','Nobody owes you right now.'):empty('✅','Nothing for you to pay or get','You are all settled up.')}</div>`}
    ${(paidT>0||recvT>0)?`<p class="footnote" id="histtotal" style="margin:16px 4px 0;font-weight:600;color:var(--label)">Paid so far: ${inr(paidT)} · Received so far: ${inr(recvT)}</p>`:''}
    ${hist.length?Split.H(F==='send'?'Payments I made':F==='get'?'Payments I received':'Settlement history')+`<div class="list" id="histlist">${hist.map(s=>{const f=DB.byId('members',s.from),t=DB.byId('members',s.to),rej=Split.st(s)==='rejected';
      return`<button class="row tap hs" data-id="${s.id}"><span class="grow"><span class="t">${esc(f?.firstName)} paid ${esc(t?.firstName)}</span><span class="sub">${fmtDate(s.date)} · ${esc(s.mode)} · ${rej?`rejected by ${esc(nm(s.decidedBy))}`:`✓ approved${s.decidedBy?' by '+esc(nm(s.decidedBy)):''}`}</span></span><span class="amt ${rej?'mut':''}" style="${rej?'text-decoration:line-through':''}">${inr(s.amount)}</span></button>`}).join('')}</div>`:''}</div>`;
  },
  bind(){const pay=Split.simplify();
    $$('#sf button').forEach(b=>b.onclick=()=>{Split.f=b.dataset.k;App.render(true)});
    $$('[data-f]').forEach(b=>b.onclick=()=>{Split.f=Split.f===b.dataset.f?'all':b.dataset.f;App.render(true)}); // tap a total again to clear the filter
    $$('.settle').forEach(b=>b.onclick=()=>Split.settleSheet(pay[b.dataset.i]));
    $$('.wa').forEach(b=>b.onclick=()=>Split.remind(pay[b.dataset.i]));
    $$('.ap').forEach(b=>b.onclick=()=>Split.decide(b.dataset.id,'approved'));
    $$('.rj').forEach(b=>b.onclick=async()=>{if(await confirmDlg({title:'Reject this payment?',msg:'It will not change anyone\'s balance.',ok:'Reject',danger:true}))Split.decide(b.dataset.id,'rejected')});
    $$('.cx').forEach(b=>b.onclick=()=>Split.cancel(b.dataset.id));
    $$('.hs').forEach(b=>b.onclick=async()=>{const st=DB.byId('settlements',b.dataset.id);if(!st)return;
      if(Split.st(st)==='approved')return toast('Both sides agreed on this payment, so it cannot be changed');
      if(st.createdBy!==DB.me()?.id)return toast('Only the person who recorded this payment can delete it');
      if(await confirmDlg({title:'Delete this record?',msg:'It was rejected and does not affect balances.',ok:'Delete',danger:true})){DB.remove('settlements',b.dataset.id);toast('Deleted')}})},
  /* the OTHER person approves or rejects */
  decide(id,status){const s=DB.byId('settlements',id),me=DB.me();if(!s||!me||Split.st(s)!=='pending')return;
    if(Split.approver(s)!==me.id)return toast('Only the other person can approve this payment');
    DB.update('settlements',id,{status,decidedBy:me.id,decidedAt:Date.now()});toast(status==='approved'?'Approved — balances updated':'Payment rejected')},
  cancel(id){const s=DB.byId('settlements',id);if(!s||s.createdBy!==DB.me()?.id||Split.st(s)!=='pending')return;DB.remove('settlements',id);toast('Cancelled')},
  remind(p){const f=DB.byId('members',p.from),t=DB.byId('members',p.to);
    const text=`Hi ${f.firstName}, as per our family expenses you owe ${inr(p.amount)} to ${t.firstName}. – Family Expense App`;
    window.open(`https://wa.me/91${f.mobile}?text=${encodeURIComponent(text)}`,'_blank','noopener')},
  settleSheet(p){const me=DB.me();if(!me||(p.from!==me.id&&p.to!==me.id))return toast('Only the two people involved can settle this');
    const f=DB.byId('members',p.from),t=DB.byId('members',p.to),paying=p.from===me.id,other=paying?t:f;let mode='UPI';
    openSheet({title:paying?'Mark as paid':'Mark as received',right:'Send',body:`<div class="card pad" style="text-align:center"><b>${esc(f.firstName)}</b> pays <b>${esc(t.firstName)}</b></div>
      <div class="list"><div class="field"><label>Amount</label><input id="sa" inputmode="decimal" value="${p.amount}"></div><div class="field"><label>Date</label><input id="sd" type="date" value="${todayStr()}"></div></div>
      <div class="chips" id="sm">${['UPI','Cash','Card','Bank'].map(m=>`<button class="chip ${m===mode?'on':''}" data-m="${m}">${m}</button>`).join('')}</div>
      <p class="footnote">${esc(other.firstName)} will be asked to approve. Balances change only after they approve.</p>`,
      onMount(sh){$$('#sm .chip',sh.el).forEach(c=>c.onclick=()=>{mode=c.dataset.m;$$('#sm .chip',sh.el).forEach(x=>x.classList.toggle('on',x===c))})},
      onRight(sh){const a=round2(parseFloat($('#sa',sh.el).value));if(!(a>0))return toast('Enter a valid amount');
        if(a>p.amount+0.005)return toast('You can settle at most '+inr(p.amount));
        DB.add('settlements',{from:p.from,to:p.to,amount:a,mode,date:$('#sd',sh.el).value||todayStr(),createdBy:me.id,status:'pending'});sh.close();toast(`Sent to ${other.firstName} for approval`)}})}
};
