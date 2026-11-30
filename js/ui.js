/* Reusable UI: icons, avatar, sheet, dialog, toast, helpers */
/* Brand: the app is named after the family, e.g. "Patel Family Expenses" */
const Brand={
  override:null, // family name known from an invite link before this device has joined
  fam(){const f=typeof DB!=='undefined'&&DB.fam();return f?f.name:Brand.override},
  name(){const n=Brand.fam();return n?(/expenses$/i.test(n)?n:n+' Expenses'):'Family Expenses'},
  apply(){const n=Brand.name();document.title=n;
    const m=document.querySelector('meta[name=apple-mobile-web-app-title]');if(m)m.content=n;
    const l=document.querySelector('link[rel=manifest]');const fn=Brand.fam();
    if(l&&fn){let jn=false,jt='';try{jn=!!localStorage.getItem('fe.join');jt=localStorage.getItem('fe.jt')||''}catch(e){}const h='/api/manifest?n='+encodeURIComponent(fn)+(jn?'&j=1'+(jt?'&t='+jt:''):'');if(l.getAttribute('href')!==h)l.setAttribute('href',h)}}
};
const $=(q,r=document)=>r.querySelector(q), $$=(q,r=document)=>[...r.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=(n,dec)=>{n=Number(n)||0;const neg=n<0;n=Math.abs(n);const d=dec??(Math.abs(n%1)>0.004?2:0);return (neg?'-':'')+'₹'+n.toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:2})};
const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const parseD=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fmtDate=s=>{const t=todayStr(),y=ymd(new Date(Date.now()-864e5));if(s===t)return'Today';if(s===y)return'Yesterday';return parseD(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};
const cap=s=>s.trim().replace(/\s+/g,' ').replace(/^\p{L}/u,c=>c.toUpperCase());
const round2=n=>Math.round((n+Number.EPSILON)*100)/100;

const I={ // SF-style line icons
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
 list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1" fill="currentColor"/><circle cx="3.5" cy="12" r="1" fill="currentColor"/><circle cx="3.5" cy="18" r="1" fill="currentColor"/></svg>',
 split:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.6 3.2 2.3 3.6 5.2"/></svg>',
 chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
 share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8"/></svg>',
 addsq:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>',
 tick:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
 filter:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>'
};
const avatarColor=id=>{let h=0;for(const c of String(id))h=(h*31+c.charCodeAt(0))>>>0;return DB.AV[h%DB.AV.length]};
const initials=m=>((m.firstName||'?')[0]+(m.lastName||'')[0]).toUpperCase();
const avatar=(m,sz='')=>{if(!m)return`<div class="av ${sz}" style="background:#8E8E93">?</div>`;const [a,b]=avatarColor(m.id);return`<div class="av ${sz}" style="background:linear-gradient(145deg,${a},${b})">${esc(initials(m))}</div>`};
const fullName=m=>m?`${m.firstName} ${m.lastName}`.trim():'Unknown';

/* Bottom sheet */
let sheetStack=[];
function openSheet({title='',left='Cancel',right='',body='',onRight,onLeft,cls='',onMount,onClose,noHeader}){
  const ov=document.createElement('div');ov.className='overlay';
  const sh=document.createElement('div');sh.className='sheet '+cls;
  sh.innerHTML=`<div class="grab"></div>${noHeader?'':`<div class="sheet-h" style="position:relative"><button class="l">${left}</button><h2>${esc(title)}</h2><button class="b r">${right}</button></div>`}<div class="sheet-b">${body}</div>`;
  document.body.append(ov,sh);requestAnimationFrame(()=>requestAnimationFrame(()=>{ov.classList.add('show');sh.classList.add('show')}));
  const api={el:sh,body:$('.sheet-b',sh),close(){if(api.closed)return;api.closed=true;ov.classList.remove('show');sh.classList.remove('show');setTimeout(()=>{ov.remove();sh.remove()},330);onClose&&onClose()},
    setRightDisabled(d){const r=$('.r',sh);if(r)r.disabled=d}};
  ov.onclick=()=>api.close();
  const l=$('.l',sh),r=$('.r',sh);
  if(l)l.onclick=()=>{onLeft?onLeft(api):api.close()};
  if(r){if(!right)r.style.visibility='hidden';
    r.onclick=()=>{if(!onRight||api.busy||api.closed)return;api.busy=true; // a quick second tap must never run the action twice
      Promise.resolve().then(()=>onRight(api)).catch(()=>{}).finally(()=>{if(!api.closed)api.busy=false})}}
  // drag to dismiss
  let y0=null;const g=$('.grab',sh);g.style.padding='8px 0 4px';g.style.touchAction='none';
  g.addEventListener('touchstart',e=>{y0=e.touches[0].clientY},{passive:true});
  g.addEventListener('touchmove',e=>{if(y0!=null){const dy=Math.max(0,e.touches[0].clientY-y0);sh.style.transition='none';sh.style.transform=`translateY(${dy}px)`}},{passive:true});
  g.addEventListener('touchend',e=>{if(y0==null)return;const dy=e.changedTouches[0].clientY-y0;sh.style.transition='';sh.style.transform='';y0=null;if(dy>90)api.close()});
  onMount&&onMount(api);return api;
}
function confirmDlg({title,msg='',ok='OK',danger=false,cancel='Cancel'}){
  return new Promise(res=>{const ov=document.createElement('div');ov.className='overlay';const d=document.createElement('div');d.className='dialog';d.setAttribute('role','alertdialog');
    d.innerHTML=`<div class="m"><h4>${esc(title)}</h4><p>${esc(msg)}</p></div><div class="bs">${cancel?`<button class="c">${cancel}</button>`:''}<button class="o ${danger?'d':''}">${ok}</button></div>`;
    ov.style.zIndex=119;document.body.append(ov,d);requestAnimationFrame(()=>{ov.classList.add('show');d.classList.add('show')});
    const done=v=>{ov.classList.remove('show');d.classList.remove('show');setTimeout(()=>{ov.remove();d.remove()},220);res(v)};
    $('.o',d).onclick=()=>done(true);const c=$('.c',d);if(c)c.onclick=()=>done(false);ov.onclick=()=>done(false)});
}
let toastT;function toast(msg,action,fn,ms=3000){let t=$('.toast');if(t)t.remove();t=document.createElement('div');t.className='toast';t.setAttribute('role','status');
  t.innerHTML=`<span>${esc(msg)}</span>${action?`<button>${esc(action)}</button>`:''}`;document.body.append(t);requestAnimationFrame(()=>t.classList.add('show'));
  if(action)$('button',t).onclick=()=>{fn&&fn();t.remove()};clearTimeout(toastT);toastT=setTimeout(()=>{t.classList.remove('show');setTimeout(()=>t.remove(),300)},ms)}
const empty=(ic,title,text,btn)=>`<div class="empty"><div class="ic">${ic}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${btn||''}</div>`;
function download(name,content,type='application/octet-stream'){const b=content instanceof Blob?content:new Blob([content],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)}
function loadScript(src){return new Promise((res,rej)=>{if(document.querySelector(`script[src="${src}"]`))return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.append(s)})}
function attachSwipe(container,onEdit,onDelete){
  $$('.swipe',container).forEach(sw=>{const row=$('.row',sw),eb=$('.e',sw),db=$('.d',sw);let x0=null,dx=0;const W=((eb?72:0)+(db?72:0))||72;
    row.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;dx=0;row.style.transition='none'},{passive:true});
    row.addEventListener('touchmove',e=>{if(x0==null)return;dx=Math.min(0,Math.max(-W,e.touches[0].clientX-x0+(sw.dataset.open?-W:0)));row.style.transform=`translateX(${dx}px)`},{passive:true});
    row.addEventListener('touchend',()=>{if(x0==null)return;row.style.transition='';const open=dx<-W/2;sw.dataset.open=open?'1':'';if(!open)delete sw.dataset.open;row.style.transform=open?`translateX(${-W}px)`:'';x0=null;if(Math.abs(dx)>6)row._swiped=true;setTimeout(()=>row._swiped=false,50)});
    if(eb)eb.onclick=()=>onEdit(sw.dataset.id);if(db)db.onclick=()=>onDelete(sw.dataset.id);});
}
