/* Owner setup, join, members CRUD */
const Members={
  validName:s=>/^[\p{L}][\p{L} .'-]*$/u.test(s.trim()),
  validMobile:s=>/^[6-9]\d{9}$/.test(s),
  welcome(){
    const root=$('#app');
    root.innerHTML=`<div class="welcome"><img class="logo" src="icons/icon-192.png" alt="">
    <h1>Family Expenses</h1><p class="s">Track spending and split bills with your family.</p>
    <div class="seg" id="wseg" style="margin-bottom:16px"><button class="on" data-m="new">New family</button><button data-m="join">Join family</button></div>
    <div id="wform"></div></div>`;
    const draw=m=>{
      $$('#wseg button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
      if(m==='new'){$('#wform').innerHTML=`<div class="list"><div class="field"><label>First name</label><input id="fn" autocomplete="given-name" placeholder="Ramesh" autocapitalize="words"></div>
      <div class="field"><label>Last name</label><input id="ln" autocomplete="family-name" placeholder="Patel" autocapitalize="words"></div>
      <div class="field"><label>Mobile</label><input id="mb" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit number"></div>
      <div class="field"><label>Family name</label><input id="fm" placeholder="Patel Family"></div></div>
      <p class="footnote" id="werr" style="color:var(--red)"></p><button class="btn" id="go">Get started</button>
      <p class="footnote" style="text-align:center">Free to use · data stays on your device unless you turn on sync</p>`;
        let famEdited=false;$('#fm').oninput=()=>famEdited=true;
        $('#ln').oninput=e=>{if(!famEdited)$('#fm').value=e.target.value.trim()?cap(e.target.value)+' Family':''};
        $('#go').onclick=()=>{const f=cap($('#fn').value),l=cap($('#ln').value),mb=$('#mb').value.replace(/\D/g,''),fam=cap($('#fm').value)||(l+' Family');
          const err=!Members.validName(f)?'Enter a valid first name (letters only).':!Members.validName(l)?'Enter a valid last name (letters only).':!Members.validMobile(mb)?'Enter a valid 10-digit mobile number.':'';
          if(err){$('#werr').textContent=err;return}
          DB.createFamily(f,l,mb,fam);location.hash='#home';App.start();Install.maybeShow()};
      }else{$('#wform').innerHTML=`<p class="footnote">Enter the mobile number the family owner added for you.</p><div class="list"><div class="field"><label>Mobile</label><input id="jm" inputmode="numeric" maxlength="10" placeholder="10-digit number"></div></div>
      <p class="footnote" id="werr" style="color:var(--red)"></p><button class="btn" id="go">Join</button>
      <p class="footnote" style="text-align:center">Have a backup file? <a class="link" href="#" id="rest">Restore backup</a></p>`;
        $('#go').onclick=async()=>{const mb=$('#jm').value.replace(/\D/g,'');if(!Members.validMobile(mb)){$('#werr').textContent='Enter a valid 10-digit mobile number.';return}
          $('#go').disabled=true;const ok=await Members.join(mb);$('#go').disabled=false;
          if(ok){location.hash='#home';App.start()}else $('#werr').textContent=Sync.enabled?'No family found for this number. Ask the owner to add you first.':'Sync is off, so this device cannot find your family. Ask the owner to enable sync, or restore a backup.'};
        $('#rest').onclick=e=>{e.preventDefault();Backup.pick()};}
    };
    $$('#wseg button').forEach(b=>b.onclick=()=>draw(b.dataset.m));draw('new');
  },
  async join(mobile){
    let m=DB.list('members').find(x=>x.mobile===mobile);
    if(!m&&Sync.enabled){m=await Sync.lookupPhone(mobile)}
    if(!m)return false;DB.setMe(m.id);return true;
  },
  balanceOf(id){return Split.balances()[id]||0},
  form(m){
    const isNew=!m;
    const s=openSheet({title:isNew?'Add Member':'Edit Member',right:'Save',body:`<div class="list"><div class="field"><label>First name</label><input id="mf" value="${esc(m?.firstName||'')}" autocapitalize="words"></div>
      <div class="field"><label>Last name</label><input id="ml" value="${esc(m?.lastName||'')}" autocapitalize="words"></div>
      <div class="field"><label>Mobile</label><input id="mm" inputmode="numeric" maxlength="10" value="${esc(m?.mobile||'')}"></div></div><p class="footnote" id="merr" style="color:var(--red)"></p>`,
      onRight(sh){const f=cap($('#mf',sh.el).value),l=cap($('#ml',sh.el).value),mb=$('#mm',sh.el).value.replace(/\D/g,'');
        const err=!Members.validName(f)?'Enter a valid first name.':!Members.validName(l)?'Enter a valid last name.':!Members.validMobile(mb)?'Enter a valid 10-digit mobile number.':
          DB.list('members').some(x=>x.mobile===mb&&x.id!==m?.id)?'This mobile number is already added.':'';
        if(err){$('#merr',sh.el).textContent=err;return}
        if(isNew)DB.add('members',{firstName:f,lastName:l,mobile:mb,role:'member'});else DB.update('members',m.id,{firstName:f,lastName:l,mobile:mb});
        sh.close();toast(isNew?'Member added':'Member updated')}});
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
    return`<div class="section"><div class="list">${ms.map(m=>`<div class="swipe" data-id="${m.id}"><div class="acts"><button class="e">Edit</button><button class="d">Delete</button></div><button class="row tap" data-id="${m.id}">${avatar(m)}<span class="grow"><span class="t">${esc(fullName(m))}${m.id===me?.id?' (you)':''}</span><span class="sub">${esc(m.mobile)} · ${m.role==='owner'?'Owner':'Member'}</span></span><span class="chev">›</span></button></div>`).join('')}</div>
      <button class="btn sec" id="addm" style="margin-top:16px">Add Member</button></div>`;
  },
  bind(){
    $('#addm').onclick=()=>Members.form();
    const byId=id=>DB.byId('members',id);
    $$('.swipe .row').forEach(r=>r.onclick=()=>{if(r._swiped)return;Members.form(byId(r.closest('.swipe').dataset.id))});
    attachSwipe($('#view'),id=>Members.form(byId(id)),id=>Members.remove(byId(id)));
  }
};
