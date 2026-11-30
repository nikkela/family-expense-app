/* Reports, home dashboard, export */
const Rep={
  p:{mode:'month',off:0,from:'',to:''},inst:[],
  range(mode=Rep.p.mode,off=Rep.p.off){const n=new Date();
    if(mode==='week'){const d=new Date(n);d.setDate(d.getDate()-((d.getDay()+6)%7)+off*7);const e=new Date(d);e.setDate(e.getDate()+6);return[ymd(d),ymd(e)]}
    if(mode==='month')return[ymd(new Date(n.getFullYear(),n.getMonth()+off,1)),ymd(new Date(n.getFullYear(),n.getMonth()+off+1,0))];
    if(mode==='year')return[`${n.getFullYear()+off}-01-01`,`${n.getFullYear()+off}-12-31`];
    return[Rep.p.from||ymd(new Date(n.getFullYear(),n.getMonth(),1)),Rep.p.to||todayStr()]},
  label(){const[a,b]=Rep.range(),o={day:'numeric',month:'short'};
    if(Rep.p.mode==='month')return parseD(a).toLocaleDateString('en-GB',{month:'long',year:'numeric'});if(Rep.p.mode==='year')return a.slice(0,4);
    return parseD(a).toLocaleDateString('en-GB',o)+' – '+parseD(b).toLocaleDateString('en-GB',{...o,year:'numeric'})},
  inRange(a,b){return DB.list('expenses').filter(e=>e.date>=a&&e.date<=b)},
  sum:l=>l.reduce((s,e)=>s+e.amount,0),
  myShare(l,id){return l.reduce((s,e)=>{if(e.splitType&&e.splitType!=='none'&&e.splits?.length){const x=e.splits.find(y=>y.memberId===id);return s+(x?x.share:0)}return s+(e.paidBy===id?e.amount:0)},0)},
  group(l,key){const o={};l.forEach(e=>{const k=key(e);o[k]=(o[k]||0)+e.amount});return o},
  killCharts(){Rep.inst.forEach(c=>c.destroy());Rep.inst=[]},
  chartColors(){const cs=getComputedStyle(document.documentElement);return{label:cs.getPropertyValue('--label2').trim(),grid:cs.getPropertyValue('--sep-soft').trim(),blue:cs.getPropertyValue('--blue').trim(),card:cs.getPropertyValue('--card').trim()}},
  /* Home */
  home(){const me=DB.me(),[a,b]=Rep.range('month',0),[pa,pb]=Rep.range('month',-1);const cur=Rep.inRange(a,b),prev=Rep.inRange(pa,pb);
    const tot=Rep.sum(cur),pt=Rep.sum(prev);const chg=pt>0?Math.round((tot-pt)/pt*100):null;
    const bal=Split.balances()[me?.id]||0;const cats=Object.entries(Rep.group(cur,e=>e.categoryId)).sort((x,y)=>y[1]-x[1]).slice(0,3);
    const recent=[...DB.list('expenses')].sort((x,y)=>y.date.localeCompare(x.date)||y.createdAt-x.createdAt).slice(0,5);
    return`<div class="section"><p class="mut" style="margin:0 4px 12px;font-size:20px">Hi, ${esc(me?.firstName||'there')} 👋</p>
    ${Split.toApprove().length?`<button class="card pad tapcard" data-go="#split" style="margin-bottom:12px;border:1.5px solid var(--orange)"><b>${Split.toApprove().length} payment${Split.toApprove().length>1?'s':''} waiting for your approval</b><div class="mut" style="font-size:14px;margin-top:2px">Tap to review ›</div></button>`:''}
    <div class="hero tapcard" data-go="#expenses" role="button" tabindex="0"><div class="l">${new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'})} spending</div><div class="big">${inr(tot)}</div>${chg!==null?`<span class="chg">${chg>=0?'▲':'▼'} ${Math.abs(chg)}% vs last month</span>`:'<span class="chg">First month</span>'}</div>
    <div class="grid2" style="margin-top:12px"><button class="card pad stat tapcard" data-act="my"><div class="l">My spending ›</div><div class="v">${inr(Rep.myShare(cur,me?.id))}</div></button>
      <button class="card pad stat tapcard" data-act="bal"><div class="l">${Math.abs(bal)<.01?'Balance':bal>0?'You get':'You owe'} ›</div><div class="v ${Math.abs(bal)<.01?'':bal>0?'pos':'neg'}">${Math.abs(bal)<.01?'Settled':inr(Math.abs(bal))}</div></button></div>
    ${cats.length?`<h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">Top categories</h3><div class="card pad">${cats.map(([id,v])=>{const c=DB.byId('categories',id);return`<div style="margin-bottom:12px"><div style="display:flex;justify-content:space-between"><span><span class="dot" style="display:inline-block;background:${c?.color}"></span> ${esc(c?.name||'—')}</span><span class="amt">${inr(v)}</span></div><div class="bar"><i style="width:${v/tot*100}%;background:${c?.color}"></i></div></div>`}).join('').replace(/margin-bottom:12px"(?![\s\S]*margin-bottom:12px")/,'"')}</div>`:''}
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin:20px 4px 6px"><h3 class="footnote" style="margin:0;text-transform:uppercase">Recent</h3><a class="link" href="#expenses" style="font-size:15px">See all</a></div>
    ${recent.length?`<div class="list">${recent.map(e=>Exp.rowHtml(e,false)).join('')}</div>`:`<div class="card">${empty('👋','Welcome!','Add your first expense with the + button.')}</div>`}</div>`},
  /* Home: tapping a card opens the full details */
  bindHome(root){
    $$('[data-go]',root).forEach(el=>{el.onclick=()=>{location.hash=el.dataset.go};el.onkeydown=e=>{if(e.key==='Enter')location.hash=el.dataset.go}});
    const me=DB.me();
    const my=$('[data-act=my]',root);if(my)my.onclick=()=>{const[a,b]=Rep.range('month',0),cur=Rep.inRange(a,b).sort((x,y)=>y.date.localeCompare(x.date)||y.createdAt-x.createdAt);
      const rows=cur.map(e=>{const sh=Rep.myShare([e],me.id),paid=e.paidBy===me.id,c=DB.byId('categories',e.categoryId);return{e,sh,paid,c}}).filter(r=>r.sh>0||r.paid);
      openSheet({title:'My spending',left:'Close',right:'',body:`<div class="card pad" style="text-align:center"><div class="mut">${new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'})} · your share</div><div class="big">${inr(Rep.myShare(cur,me.id))}</div><div class="mut" style="font-size:14px">You paid ${inr(cur.filter(e=>e.paidBy===me.id).reduce((s,e)=>s+e.amount,0))} in total</div></div>
        ${rows.length?`<div class="list">${rows.map(r=>`<div class="row"><span class="dot" style="background:${r.c?.color||'#8E8E93'}"></span><span class="grow"><span class="t">${esc(r.c?.name||'—')}</span><span class="sub">${fmtDate(r.e.date)}${r.e.note?' · '+esc(r.e.note):''}${r.paid?' · you paid '+inr(r.e.amount):''}</span></span><span class="amt">${inr(r.sh)}</span></div>`).join('')}</div>`:`<div class="card">${empty('🧾','Nothing yet','Your share of this month’s spending appears here.')}</div>`}`})};
    const bal=$('[data-act=bal]',root);if(bal)bal.onclick=()=>{const b=Split.balances(),pay=Split.simplify(b).filter(p=>p.from===me.id||p.to===me.id),nm=id=>fullName(DB.byId('members',id));
      openSheet({title:'Who owes whom',left:'Close',right:'',body:`<div class="list">${DB.list('members').map(m=>{const v=b[m.id]||0;return`<div class="row">${avatar(m)}<span class="grow"><span class="t">${esc(fullName(m))}${m.id===me.id?' (you)':''}</span></span><span class="amt ${Math.abs(v)<0.01?'mut':v>0?'pos':'neg'}">${Math.abs(v)<0.01?'settled':(v>0?'gets ':'owes ')+inr(Math.abs(v))}</span></div>`}).join('')}</div>
        <h3 class="footnote" style="margin:4px 4px 6px">Your payments</h3>${pay.length?`<div class="list">${pay.map(p=>`<div class="row">${avatar(DB.byId('members',p.from),'s')}<span class="grow"><span class="t">${esc(nm(p.from))} → ${esc(nm(p.to))}</span></span><span class="amt">${inr(p.amount)}</span></div>`).join('')}</div>`:`<div class="card">${empty('✅','Nothing for you to pay or get','You are all settled up.')}</div>`}
        <button class="btn" id="tosplit" style="margin-top:8px">Open Split</button>`,onMount(sh){$('#tosplit',sh.el).onclick=()=>{sh.close();location.hash='#split'}}})};
  },
  /* Reports screen */
  /* The simplest report: what I have to pay, what I will get (plain words) */
  payget(){const me=DB.me();if(!me)return'';const b=Split.balances(),pay=Split.simplify(b),nm=id=>DB.byId('members',id)?.firstName||'Someone';
    const toPay=pay.filter(p=>p.from===me.id),toGet=pay.filter(p=>p.to===me.id),sp=round2(toPay.reduce((a,p)=>a+p.amount,0)),sg=round2(toGet.reduce((a,p)=>a+p.amount,0));
    const wait=Split.pending().filter(s=>s.from===me.id||s.to===me.id).length;
    const line=(txt,amt,cls)=>`<div class="row"><span class="grow">${txt}</span><span class="amt ${cls}">${inr(amt)}</span></div>`;
    return`<div class="section" id="paygetcard" style="margin-bottom:0"><h3 style="margin:0 4px 8px;font-size:13px;color:var(--label2);text-transform:uppercase;font-weight:400">What you pay &amp; what you get</h3>
      <div class="card pad"><div class="grid2"><div><div class="mut" style="font-size:13px">You need to pay</div><div class="big neg" id="pgPay" style="font-size:30px">${inr(sp)}</div></div><div><div class="mut" style="font-size:13px">You will get</div><div class="big pos" id="pgGet" style="font-size:30px">${inr(sg)}</div></div></div></div>
      ${toPay.length||toGet.length?`<div class="list" style="margin-top:12px" id="pglist">${toPay.map(p=>line(`Pay <b>${esc(nm(p.to))}</b>`,p.amount,'neg')).join('')}${toGet.map(p=>line(`Get from <b>${esc(nm(p.from))}</b>`,p.amount,'pos')).join('')}</div>`:`<div class="card" style="margin-top:12px" id="pgnone">${empty('✅','You are all settled','You do not need to pay anyone, and nobody needs to pay you.')}</div>`}
      ${wait?`<p class="footnote">${wait} payment${wait>1?'s are':' is'} waiting for approval. <a class="link" href="#split">Open Split</a></p>`:''}
      <p class="footnote">Worked out from everyone’s shared expenses. A payment counts once both people approve it.</p></div>`},
  /* rows for the PDF / Excel export */
  paygetRows(){const me=DB.me(),b=Split.balances(),pay=Split.simplify(b);
    return{mine:pay.filter(p=>p.from===me.id||p.to===me.id).map(p=>({dir:p.from===me.id?'Pay':'Get',who:fullName(DB.byId('members',p.from===me.id?p.to:p.from)),amount:p.amount})),
      balances:DB.list('members').map(m=>({name:fullName(m),balance:b[m.id]||0}))}},
  screen(){const{mode}=Rep.p;return Rep.payget()+`<div class="section" style="margin-bottom:0"><div class="seg" id="pm">${[['week','Week'],['month','Month'],['year','Year'],['custom','Custom']].map(([k,l])=>`<button data-k="${k}" class="${mode===k?'on':''}">${l}</button>`).join('')}</div>
    ${mode==='custom'?`<div class="list" style="margin-top:12px"><div class="field"><label>From</label><input type="date" id="pf" value="${Rep.range()[0]}"></div><div class="field"><label>To</label><input type="date" id="pt" value="${Rep.range()[1]}"></div></div>`:
    `<div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px"><button class="btn sm sec" id="pp" aria-label="Previous">‹</button><b>${esc(Rep.label())}</b><button class="btn sm sec" id="pn" aria-label="Next">›</button></div>`}</div><div id="rbody"></div>`},
  body(){const[a,b]=Rep.range(),l=Rep.inRange(a,b),tot=Rep.sum(l);let h='';
    if(!l.length)return`<div class="section"><div class="card">${empty('📊','No data','No expenses in this period.')}</div></div>`;
    const byC=Object.entries(Rep.group(l,e=>e.categoryId)).sort((x,y)=>y[1]-x[1]);
    h+=`<div class="section"><div class="card pad" style="text-align:center"><div class="mut">Total</div><div class="big">${inr(tot)}</div></div>
    <h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">By category</h3><div class="card pad"><div class="chartbox"><canvas id="c1"></canvas></div></div>
    <div class="list" style="margin-top:12px">${byC.map(([id,v])=>{const c=DB.byId('categories',id);return`<button class="row tap rc" data-id="${id}"><span class="dot" style="background:${c?.color||'#888'}"></span><span class="grow"><span class="t">${esc(c?.name||'—')}</span></span><span class="mut">${(v/tot*100).toFixed(1)}%</span><span class="amt" style="min-width:76px;text-align:right">${inr(v)}</span></button>`}).join('')}</div>
    <h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">Trend</h3><div class="card pad"><div class="chartbox"><canvas id="c2"></canvas></div></div>
    <h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">By member (paid vs share)</h3><div class="card pad">${Rep.memberBars(l)}</div>
    <h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">Payment mode</h3><div class="list">${Object.entries(Rep.group(l,e=>e.paymentMode)).sort((x,y)=>y[1]-x[1]).map(([k,v])=>`<div class="row"><span class="grow">${esc(k)}</span><span class="mut">${(v/tot*100).toFixed(1)}%</span><span class="amt" style="min-width:76px;text-align:right">${inr(v)}</span></div>`).join('')}</div>`;
    const [pa,pb]=Rep.range('month',-1),[ca,cb]=Rep.range('month',0);const cm=Rep.group(Rep.inRange(ca,cb),e=>e.categoryId),lm=Rep.group(Rep.inRange(pa,pb),e=>e.categoryId);
    const ids=[...new Set([...Object.keys(cm),...Object.keys(lm)])];
    h+=`<h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">This month vs last month</h3><div class="card"><table class="t"><tr><th>Category</th><th>This</th><th>Last</th><th>Diff</th></tr>${ids.map(id=>{const t=cm[id]||0,p=lm[id]||0,d=t-p;return`<tr><td>${esc(DB.byId('categories',id)?.name||'—')}</td><td>${inr(t)}</td><td>${inr(p)}</td><td class="${d>0?'neg':d<0?'pos':'mut'}">${d>0?'▲':d<0?'▼':'–'} ${inr(Math.abs(d))}</td></tr>`}).join('')}</table></div>`;
    h+=`<h3 class="footnote" style="margin:20px 4px 6px;text-transform:uppercase">Yearly summary ${new Date().getFullYear()}</h3><div class="card" style="overflow-x:auto">${Rep.yearly()}</div>
    <div style="display:flex;gap:12px;margin-top:20px"><button class="btn sec" id="xp">Export PDF</button><button class="btn sec" id="xx">Export Excel</button></div></div>`;return h},
  memberBars(l){const ms=DB.list('members'),max=Math.max(1,...ms.map(m=>Math.max(l.filter(e=>e.paidBy===m.id).reduce((s,e)=>s+e.amount,0),Rep.myShare(l,m.id))));
    return ms.map(m=>{const paid=l.filter(e=>e.paidBy===m.id).reduce((s,e)=>s+e.amount,0),sh=Rep.myShare(l,m.id);
      return`<div style="margin-bottom:14px"><div style="display:flex;gap:8px;align-items:center">${avatar(m,'s')}<b class="grow" style="flex:1">${esc(m.firstName)}</b></div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-top:6px"><span class="mut">Paid</span><span class="amt">${inr(paid)}</span></div><div class="bar"><i style="width:${paid/max*100}%;background:var(--blue)"></i></div>
      <div style="display:flex;justify-content:space-between;font-size:13px;margin-top:6px"><span class="mut">Share</span><span class="amt">${inr(sh)}</span></div><div class="bar"><i style="width:${sh/max*100}%;background:var(--orange)"></i></div></div>`}).join('')},
  yearly(){const y=new Date().getFullYear();let rows='';for(let m=0;m<12;m++){const a=ymd(new Date(y,m,1)),b=ymd(new Date(y,m+1,0)),l=Rep.inRange(a,b);if(!l.length){rows+=`<tr><td>${new Date(y,m,1).toLocaleString('en-GB',{month:'short'})}</td><td>–</td><td>–</td><td>–</td></tr>`;continue}
    const top=Object.entries(Rep.group(l,e=>e.categoryId)).sort((p,q)=>q[1]-p[1])[0],mx=Math.max(...l.map(e=>e.amount));
    rows+=`<tr><td>${new Date(y,m,1).toLocaleString('en-GB',{month:'short'})}</td><td>${inr(Rep.sum(l))}</td><td>${esc(DB.byId('categories',top[0])?.name||'—')}</td><td>${inr(mx)}</td></tr>`}
    return`<table class="t"><tr><th>Month</th><th>Total</th><th>Top</th><th>Highest</th></tr>${rows}</table>`},
  async charts(){const[a,b]=Rep.range(),l=Rep.inRange(a,b);if(!l.length)return;
    if(typeof Chart==='undefined'){try{await loadScript('https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js')}catch(e){$$('.chartbox').forEach(c=>c.innerHTML='<p class="mut" style="text-align:center;padding-top:80px">Charts need an internet connection the first time.</p>');return}}
    if(typeof Chart==='undefined'){$$('.chartbox').forEach(c=>c.innerHTML='<p class="mut" style="text-align:center;padding-top:80px">Charts need an internet connection the first time.</p>');return}
    Rep.killCharts();const C=Rep.chartColors();Chart.defaults.font.family=getComputedStyle(document.body).fontFamily;Chart.defaults.color=C.label;
    const byC=Object.entries(Rep.group(l,e=>e.categoryId)).sort((x,y)=>y[1]-x[1]);
    const c1=$('#c1');if(c1)Rep.inst.push(new Chart(c1,{type:'doughnut',data:{labels:byC.map(([id])=>DB.byId('categories',id)?.name||'—'),datasets:[{data:byC.map(x=>x[1]),backgroundColor:byC.map(([id])=>DB.byId('categories',id)?.color||'#888'),borderColor:C.card,borderWidth:2}]},options:{maintainAspectRatio:false,cutout:'65%',plugins:{legend:{display:false}}}}));
    // trend: per day, or per month for year view
    let labels=[],data=[];if(Rep.p.mode==='year'){const y=+a.slice(0,4);for(let m=0;m<12;m++){labels.push(new Date(y,m,1).toLocaleString('en-GB',{month:'short'}));data.push(Rep.sum(Rep.inRange(ymd(new Date(y,m,1)),ymd(new Date(y,m+1,0)))))}}
    else{const g=Rep.group(l,e=>e.date);for(let d=parseD(a),e=parseD(b);d<=e;d.setDate(d.getDate()+1)){labels.push(d.getDate()+(Rep.p.mode==='week'?' '+d.toLocaleString('en-GB',{weekday:'short'}):''));data.push(g[ymd(d)]||0)}}
    const avg=data.reduce((s,x)=>s+x,0)/data.length;const c2=$('#c2');
    if(c2)Rep.inst.push(new Chart(c2,{type:'bar',data:{labels,datasets:[{label:'Spent',data,backgroundColor:C.blue,borderRadius:4},{type:'line',label:'Average',data:data.map(()=>avg),borderColor:'#FF9500',borderDash:[5,4],pointRadius:0,borderWidth:2}]},options:{maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{maxTicksLimit:8}},y:{grid:{color:C.grid},ticks:{callback:v=>'₹'+v}}}}}))},
  bind(){
    const draw=()=>{$('#rbody').innerHTML=Rep.body();Rep.charts();
      $$('.rc').forEach(r=>r.onclick=()=>{const[a,b]=Rep.range();Exp.filters={q:'',member:'',cats:[r.dataset.id],mode:'',range:'custom',from:a,to:b};location.hash='#expenses'});
      const xp=$('#xp');if(xp){xp.onclick=Rep.pdf;$('#xx').onclick=Rep.xlsx}};
    $$('#pm button').forEach(b=>b.onclick=()=>{Rep.p.mode=b.dataset.k;Rep.p.off=0;App.render(true)});
    const pp=$('#pp');if(pp){pp.onclick=()=>{Rep.p.off--;App.render(true)};$('#pn').onclick=()=>{Rep.p.off++;App.render(true)}}
    const pf=$('#pf');if(pf){pf.onchange=()=>{Rep.p.from=pf.value;draw()};$('#pt').onchange=e=>{Rep.p.to=e.target.value;draw()}}
    draw()},
  rows(){const[a,b]=Rep.range();return Rep.inRange(a,b).sort((x,y)=>x.date.localeCompare(y.date)).map(e=>({date:e.date,cat:DB.byId('categories',e.categoryId)?.name||'—',note:e.note||'',paid:fullName(DB.byId('members',e.paidBy)),mode:e.paymentMode,amount:e.amount}))},
  async pdf(){try{toast('Preparing PDF…');await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
    const{jsPDF}=window.jspdf,doc=new jsPDF(),rows=Rep.rows(),tot=rows.reduce((s,r)=>s+r.amount,0);const pl=n=>'Rs. '+n.toLocaleString('en-IN',{maximumFractionDigits:2});
    doc.setFontSize(18);doc.text((DB.fam()?.name||'Family')+' – Expense Report',14,18);doc.setFontSize(11);doc.text(Rep.label()+'   |   Total: '+pl(tot),14,26);
    const cat={};rows.forEach(r=>cat[r.cat]=(cat[r.cat]||0)+r.amount);
    const pg=Rep.paygetRows(),own=fullName(DB.me());
    doc.autoTable({startY:32,head:[['What '+own+' pays / gets','Person','Amount']],body:pg.mine.length?pg.mine.map(r=>[r.dir==='Pay'?'Pay':'Get',r.who,pl(r.amount)]):[['Nothing to pay or get — all settled','','']],headStyles:{fillColor:[52,199,89]}});
    doc.autoTable({startY:doc.lastAutoTable.finalY+8,head:[['Category','Amount','%']],body:Object.entries(cat).sort((x,y)=>y[1]-x[1]).map(([k,v])=>[k,pl(v),(v/tot*100).toFixed(1)+'%']),headStyles:{fillColor:[0,122,255]}});
    doc.autoTable({startY:doc.lastAutoTable.finalY+8,head:[['Date','Category','Note','Paid by','Mode','Amount']],body:rows.map(r=>[r.date,r.cat,r.note,r.paid,r.mode,pl(r.amount)]),headStyles:{fillColor:[0,122,255]}});
    doc.autoTable({startY:doc.lastAutoTable.finalY+8,head:[['Everyone','Balance']],body:pg.balances.map(r=>[r.name,(r.balance>0.004?'gets ':r.balance<-0.004?'owes ':'settled ')+(Math.abs(r.balance)>0.004?pl(Math.abs(r.balance)):'')]),headStyles:{fillColor:[0,122,255]}});
    const blob=doc.output('blob'),file=new File([blob],'expenses.pdf',{type:'application/pdf'});
    if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:'Expense report'});return}catch(e){if(e.name==='AbortError')return}}download('expenses.pdf',blob)}catch(e){toast('Export needs internet the first time')}},
  async xlsx(){try{toast('Preparing Excel…');await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');const rows=Rep.rows(),wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.map(r=>({Date:r.date,Category:r.cat,Note:r.note,'Paid by':r.paid,Mode:r.mode,Amount:r.amount}))),'Expenses');
    const cat={};rows.forEach(r=>cat[r.cat]=(cat[r.cat]||0)+r.amount);XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(Object.entries(cat).map(([Category,Total])=>({Category,Total}))),'Category totals');
    const pg=Rep.paygetRows();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(pg.mine.length?pg.mine.map(r=>({'Pay or get':r.dir,Person:r.who,Amount:r.amount})):[{'Pay or get':'Nothing — all settled',Person:'',Amount:0}]),'Pay and Get');
    XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(pg.balances.map(r=>({Person:r.name,Balance:r.balance,Meaning:r.balance>0.004?'gets':r.balance<-0.004?'owes':'settled'}))),'Balances');
    const out=XLSX.write(wb,{bookType:'xlsx',type:'array'});download('expenses.xlsx',new Blob([out],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}catch(e){toast('Export needs internet the first time')}}
};
