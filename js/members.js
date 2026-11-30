/* Owner setup, join, members CRUD */
const Members={
  validName:s=>/^[\p{L}][\p{L} .'-]{0,39}$/u.test(s.trim()),
  validMobile:s=>/^[6-9]\d{9}$/.test(s),
  welcome(done,host){
    const joinOnly=/[?&]join=1/.test(location.search),root=host||$('#app'),finish=done||(()=>{location.hash='#home';App.start();Install.maybeShow()});
    root.innerHTML=`<div class="welcome">${host?'':'<img class="logo" src="icons/icon-192.png" alt=""><h1>Family Expenses</h1><p class="s">Track spending and split bills with your family.</p>'}
    <div class="seg" id="wseg" style="display:none"><button class="on" data-m="new">New family</button><button data-m="join">Sign in</button></div>
    <div id="wform"></div></div>`;
    const draw=m=>{
      $$('#wseg button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
      if(m==='new'){$('#wform').innerHTML=`<div class="list"><div class="field"><label>First name</label><input id="fn" maxlength="40" autocomplete="given-name" placeholder="Ramesh" autocapitalize="words"></div>
      <div class="field"><label>Last name</label><input id="ln" maxlength="40" autocomplete="family-name" placeholder="Patel" autocapitalize="words"></div>
      <div class="field"><label>Mobile</label><input id="mb" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit number"></div>
      <div class="field"><label>Family name</label><input id="fm" maxlength="40" placeholder="Patel Family"></div></div>
      <p class="footnote">Your family app: <b id="bn">Family Expenses</b></p>
      <p class="footnote" id="werr" style="color:var(--red)"></p><button class="btn" id="go">Get started</button>
      <p class="footnote" style="text-align:center;margin-top:18px">Already registered? <a href="#" id="tosign" class="link">Sign in</a></p>`;
        $('#tosign').onclick=e=>{e.preventDefault();draw('join')};
        const prev=()=>{const v=cap($('#fm').value);$('#bn').textContent=v?(/expenses$/i.test(v)?v:v+' Expenses'):'Family Expenses'};
        let famEdited=false;$('#fm').oninput=()=>{famEdited=true;prev()};
        $('#ln').oninput=e=>{if(!famEdited)$('#fm').value=e.target.value.trim()?cap(e.target.value)+' Family':'';prev()};
        $('#go').onclick=async()=>{const f=cap($('#fn').value),l=cap($('#ln').value),mb=$('#mb').value.replace(/\D/g,''),fam=cap($('#fm').value)||(l+' Family');
          const err=!Members.validName(f)?'Enter a valid first name (letters only).':!Members.validName(l)?'Enter a valid last name (letters only).':!Members.validMobile(mb)?'Enter a valid 10-digit mobile number.':'';
          const famErr=/^[\p{L}\p{N} .'&-]{1,40}$/u.test(fam)?'':'Family name can use letters, numbers and . \' & - (up to 40 characters).';
          if(err||famErr){$('#werr').textContent=err||famErr;return}
          $('#go').disabled=true;$('#werr').textContent='';
          try{const r=await Sync.api('phone/check',{mobile:mb});
            if(r.taken){$('#go').disabled=false;$('#werr').innerHTML='This mobile number is already registered. If it is yours, tap <a href="#" id="tojoin" class="link">Sign in</a>.';
              $('#tojoin').onclick=e=>{e.preventDefault();draw('join');$('#jm').value=mb};return}}
          catch(e){$('#go').disabled=false;$('#werr').textContent='Could not reach the server. Check your internet and try again.';return}
          DB.createFamily(f,l,mb,fam);finish()};
      }else{$('#wform').innerHTML=`<p class="footnote">Enter the mobile number you registered with.</p><div class="list"><div class="field"><label>Mobile</label><input id="jm" inputmode="numeric" maxlength="10" placeholder="10-digit number"></div></div>
      <p class="footnote" id="werr" style="color:var(--red)"></p><button class="btn" id="go">Sign in</button>${joinOnly?'':'<p class="footnote" style="text-align:center;margin-top:18px"><a href="#" id="tonew" class="link">Create a new family</a></p>'}`;
        const tn=$('#tonew');if(tn)tn.onclick=e=>{e.preventDefault();draw('new')};
        $('#go').onclick=async()=>{const mb=$('#jm').value.replace(/\D/g,'');if(!Members.validMobile(mb)){$('#werr').textContent='Enter a valid 10-digit mobile number.';return}
          $('#go').disabled=true;$('#werr').textContent='';let ok=false;
          try{ok=await Members.join(mb)}catch(e){$('#werr').textContent=e.status?e.message:'Could not reach the server. Check your internet.'}
          $('#go').disabled=false;if(ok)finish()};
}
    };
    $$('#wseg button').forEach(b=>b.onclick=()=>draw(b.dataset.m));draw(joinOnly?'join':'new');
  },
  async join(mobile){
    const m=await Sync.login(mobile);return !!m;
  },
  balanceOf(id){return Split.balances()[id]||0},
  form(m){
    const isNew=!m;
    if(isNew&&DB.me()?.role!=='owner'){toast('Only the family owner can add members');return}
    const s=openSheet({title:isNew?'Add Member':'Edit Member',right:'Save',body:`<div class="list"><div class="field"><label>First name</label><input id="mf" maxlength="40" value="${esc(m?.firstName||'')}" autocapitalize="words"></div>
      <div class="field"><label>Last name</label><input id="ml" maxlength="40" value="${esc(m?.lastName||'')}" autocapitalize="words"></div>
      <div class="field"><label>Mobile</label><input id="mm" inputmode="numeric" maxlength="10" value="${esc(m?.mobile||'')}"></div></div><p class="footnote">${isNew?'':'The mobile number is used to sign in on a new phone. Changing it stops the old number from signing in.'}</p><p class="footnote" id="merr" style="color:var(--red)"></p>`,
      async onRight(sh){const f=cap($('#mf',sh.el).value),l=cap($('#ml',sh.el).value),mb=$('#mm',sh.el).value.replace(/\D/g,'');
        const err=!Members.validName(f)?'Enter a valid first name.':!Members.validName(l)?'Enter a valid last name.':!Members.validMobile(mb)?'Enter a valid 10-digit mobile number.':
          DB.list('members').some(x=>x.mobile===mb&&x.id!==m?.id)?'This mobile number is already added.':'';
        if(err){$('#merr',sh.el).textContent=err;return}
        if(mb!==m?.mobile){try{const r=await Sync.api('phone/check',{mobile:mb,exceptMemberId:m?.id});if(r.taken){$('#merr',sh.el).textContent='This mobile number is already registered with another member or family.';return}}catch(e){/* offline: the server re-checks when it syncs */}}
        if(isNew)DB.add('members',{firstName:f,lastName:l,mobile:mb,role:'member'});else DB.update('members',m.id,{firstName:f,lastName:l,mobile:mb});
        sh.close();toast(isNew?'Member added':'Member updated')}});
  },
  async invite(){
    const b=$('#inv');b.disabled=true;let link;
    try{link=await Sync.invite()}catch(e){toast(e.message||'Could not create link');b.disabled=false;return}b.disabled=false;
    const text=`Join ${DB.fam().name} on Family Expenses: ${link}`;
    const sh=openSheet({title:'Invite Link',left:'Close',body:`<div class="card pad" style="word-break:break-all;font-size:14px">${esc(link)}</div><p class="footnote">Valid for 7 days. Anyone with this link can join ${esc(DB.fam().name)}.</p>
      <button class="btn" id="ish">Share…</button><button class="btn sec" id="icp" style="margin-top:8px">Copy link</button><a class="btn sec" id="iwa" style="margin-top:8px" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">Send on WhatsApp</a>`,
      onMount(s){$('#ish',s.el).onclick=async()=>{if(navigator.share){try{await navigator.share({title:'Family Expenses',text:`Join ${DB.fam().name} on Family Expenses`,url:link})}catch(e){}}else{await navigator.clipboard?.writeText(link);toast('Link copied')}};
        $('#icp',s.el).onclick=async()=>{try{await navigator.clipboard.writeText(link);toast('Link copied')}catch(e){prompt('Copy this link',link)}}}});
  },
  async remove(m){
    if(m.role==='owner')return toast('The owner cannot be removed');
    if(Math.abs(Members.balanceOf(m.id))>=0.01)return confirmDlg({title:'Settle up first',msg:`${m.firstName} has an unsettled balance of ${inr(Members.balanceOf(m.id))}.`,ok:'OK',cancel:''});
    if(DB.list('expenses').some(e=>e.paidBy===m.id||(e.splits||[]).some(x=>x.memberId===m.id)))
      {if(!await confirmDlg({title:`Remove ${m.firstName}?`,msg:'Their past expenses stay in your records.',ok:'Remove',danger:true}))return}
    else if(!await confirmDlg({title:`Remove ${m.firstName}?`,msg:'This cannot be undone.',ok:'Remove',danger:true}))return;
    DB.remove('members',m.id);toast('Member removed');
  },
  screen(){
    const ms=DB.list('members');const me=DB.me();
    return`<div class="section"><div class="list">${ms.map(m=>{const row=`<button class="row tap" data-id="${m.id}">${avatar(m)}<span class="grow"><span class="t">${esc(fullName(m))}${m.id===me?.id?' (you)':''}</span><span class="sub">${esc(m.mobile)} · ${m.role==='owner'?'Owner':'Member'}</span></span><span class="chev">›</span></button>`;const canDel=me?.role==='owner'&&m.role!=='owner',canEdit=me?.role==='owner'||m.id===me?.id;
      return canEdit?`<div class="swipe" data-id="${m.id}"><div class="acts"><button class="e">Edit</button>${canDel?'<button class="d">Delete</button>':''}</div>${row}</div>`:`<div data-id="${m.id}">${row}</div>`}).join('')}</div>
      ${me?.role==='owner'?`<button class="btn" id="inv" style="margin-top:16px">Invite with a link</button><p class="footnote">Share the link on WhatsApp or any app. Family members only enter their name and mobile number.</p>`:''}${me?.role==='owner'?'<button class="btn sec" id="addm" style="margin-top:4px">Add Member Manually</button>':'<p class="footnote" style="text-align:center;margin-top:16px">Only the family owner can add or remove members.</p>'}</div>`;
  },
  bind(){
    const am=$('#addm');if(am)am.onclick=()=>Members.form();
    const inv=$('#inv');if(inv)inv.onclick=Members.invite;
    const byId=id=>DB.byId('members',id);
    const me=DB.me(),owner=me?.role==='owner';
    const edit=id=>{const m=byId(id);if(!owner&&m.id!==me.id)return toast('Only the owner can edit other members');Members.form(m)};
    const del=id=>{if(!owner)return toast('Only the owner can remove members');Members.remove(byId(id))};
    $$('.swipe .row').forEach(r=>r.onclick=()=>{if(r._swiped)return;edit(r.closest('.swipe').dataset.id)});
    attachSwipe($('#view'),edit,del);
  }
};
