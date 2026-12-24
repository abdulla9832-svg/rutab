/* رُتَب على Supabase: يربط صفحة المنصة بحساب المستخدم وقاعدة البيانات.
   يُحمَّل قبل سكربتات الصفحة، فيجهّز بيانات المستخدم والمجلات واللوائح. */
(function(){
 const RT=window.RT, tok=RT.token();
 if(!tok){ const v=new URLSearchParams(location.search).get('view'); /* يُحفظ رقم الطلب ليعود إليه بعد الدخول */
  location.replace(/^\d{1,12}$/.test(v||'')?'login.html?view='+v:'login.html'); throw new Error('login'); }
 const qv=new URLSearchParams(location.search).get('view');
 const r=RT.callSync('rt_boot',{p_token:tok,p_view:qv?+qv:null});
 if(!r.ok){ if(r.msg!=='AUTH'){ document.write('<p style="font-family:sans-serif;padding:30px" dir="rtl">'+r.msg+' <a href="index.html">الرجوع</a></p>'); } throw new Error('boot'); }
 const B=r.data; B.base='.'; window.RT_BOOT=B;
 if(B.openHash && location.hash!=='#'+B.openHash) history.replaceState(null,'','?view='+qv+'#'+B.openHash);

 /* المجلات واللوائح من قاعدة البيانات */
 window.RT_LOAD=function(what){ const x=RT.callSync('rt_static',{p_what:what}); if(!x.ok) return what==='journals'?{cats:[],pubs:[],j:[]}:[]; try{ return typeof x.data==='string'?JSON.parse(x.data):x.data; }catch(e){ return what==='journals'?{cats:[],pubs:[],j:[]}:[]; } };

 /* بلاغ «ترشيح غير مناسب» يصل إلى أمانة المجلس */
 window.RT_API={report:d=>RT.call('rt_journal_report',{p_token:tok,p:d}),
  rules:id=>RT.call('rt_request_rules',{p_token:tok,p_id:id}),
  /* السجل الموحد ومسار طلب الترقية */
  record:()=>RT.call('rt_record',{p_token:tok}),
  requestRecord:id=>RT.call('rt_request_record',{p_token:tok,p_id:id}),
  mark:d=>RT.call('rt_record_mark',Object.assign({p_token:tok},d)),
  path:id=>RT.call('rt_request_path',{p_token:tok,p_id:id}),
  stepSave:(id,step,p,name,b64)=>RT.call('rt_step_save',{p_token:tok,p_id:id,p_step:step,p:p,p_file_name:name,p_file_b64:b64}),
  stepFile:id=>RT.call('rt_step_file',{p_token:tok,p_step_id:id}).then(d=>{ const bin=atob(d.b64), a=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i);
   const url=URL.createObjectURL(new Blob([a],{type:d.mime||'application/octet-stream'})), l=document.createElement('a'); l.href=url; l.download=d.name; document.body.appendChild(l); l.click(); setTimeout(()=>{URL.revokeObjectURL(url); l.remove();},1000); }),
  /* بيانات النشر العالمية تمر عبر وظيفة الخادم «scholar»؛ مفتاح المصدر لا يصل إلى المتصفح */
  scholar:body=>fetch(window.RT_CFG.url+'/functions/v1/scholar',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.RT_CFG.key},body:JSON.stringify(Object.assign({token:tok},body))})
   .then(r=>r.json()).then(x=>{ if(x&&x.kind==='auth') RT.expired(); return x; })};

 const st=B.state||{}, clone=v=>v===undefined?v:JSON.parse(JSON.stringify(v)), timers={};
 window.RT_STORE={
  get(k,d){ if(k==='forms') return clone(B.forms||{}); return (k in st)?clone(st[k]):d; },
  set(k,v){
   if(B.viewOnly) return;
   if(k==='forms'){ const x=RT.callSync('rt_forms_save',{p_token:tok,p_forms:v}); if(x.ok) B.forms=x.data; else if(x.msg!=='AUTH') alert(x.msg); return; }
   if(k==='rutab_role'||(k==='adm_tab'&&B.user.role!=='admin')) return;
   st[k]=clone(v); clearTimeout(timers[k]); timers[k]=setTimeout(()=>RT.call('rt_state_set',{p_token:tok,p_key:k,p_value:st[k]}).catch(()=>{}),500);
  }
 };

 /* رفع المرفقات وتنزيلها */
 B.upload=function(key,field,file){
  if(file.size>8*1024*1024){ alert('حجم الملف أكبر من 8 ميجابايت.'); return null; }
  return new Promise(res=>{ const fr=new FileReader(); fr.onload=()=>{ const b64=String(fr.result).split(',')[1]||'';
   RT.call('rt_upload',{p_token:tok,p_form:key,p_field:field,p_name:file.name,p_mime:file.type||'',p_b64:b64})
    .then(d=>{ B.forms=d.forms; B.att=d.att; res(d.name); }).catch(e=>{ alert(e.message); res(null); }); };
   fr.onerror=()=>{ alert('تعذّرت قراءة الملف.'); res(null); }; fr.readAsDataURL(file); });
 };
 B.attLink=function(u){ const id=String(u).replace('att:',''); return ` <a class="small" href="#" onclick="RT_BOOT.dl(${+id});return false">تنزيل</a>`; };
 B.dl=function(id){ RT.call('rt_download',{p_token:tok,p_id:id}).then(d=>{
   const bin=atob(d.b64), a=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i);
   const url=URL.createObjectURL(new Blob([a],{type:d.mime||'application/octet-stream'})); const l=document.createElement('a'); l.href=url; l.download=d.name; document.body.appendChild(l); l.click(); setTimeout(()=>{URL.revokeObjectURL(url); l.remove();},1000);
  }).catch(e=>alert(e.message)); };
 B.copyAtt=function(u,key,field){ const id=+String(u).replace('att:',''); if(!id||(B.att&&B.att[key]&&B.att[key][field])) return;
  RT.call('rt_download',{p_token:tok,p_id:id}).then(d=>RT.call('rt_upload',{p_token:tok,p_form:key,p_field:field,p_name:d.name,p_mime:d.mime||'',p_b64:d.b64}))
   .then(d=>{ if(d){ B.forms=d.forms; B.att=d.att; } }).catch(()=>{}); };
 B.viewUrl=id=>'index.html?view='+id;
 /* «عرض الطلب» يفتح في التبويب نفسه: الدخول محفوظ للتبويب وحده ولا ينتقل إلى تبويب جديد */
 document.addEventListener('click',ev=>{ const a=ev.target.closest&&ev.target.closest('a[href^="index.html?view="]'); if(a) a.removeAttribute('target'); },true);
 B.act=function(id,body){ const x=RT.callSync('rt_action',{p_token:tok,p_id:+id,p_to:body.to,p_res:body.res||null,p_note:body.note||null,p_rec:body.rec||null,p_no:body.no||null});
  if(!x.ok){ if(x.msg!=='AUTH') alert(x.msg); return false; } return true; };

 addEventListener('DOMContentLoaded',()=>{
  window.setRole=function(){ if(typeof toast==='function') toast('دورك مرتبط بحسابك: '+B.user.roleName); };
  const css=document.createElement('style'); css.textContent='#role-btn,.role-pick,[onclick^="roleOpen"]{display:none!important}'; document.head.appendChild(css);
  const e=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const st=document.createElement('style'); st.textContent=`
#rt-acc{display:flex;align-items:center;gap:8px;flex-shrink:0}
#rt-acc .who{display:flex;align-items:center;gap:8px;padding:4px 4px 4px 12px;border:1px solid var(--line,#e6dcd6);border-radius:999px;background:#fff;max-width:260px}
#rt-acc .av{width:34px;height:34px;border-radius:50%;background:#4A1F3D;color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px;flex-shrink:0}
#rt-acc .nm{display:flex;flex-direction:column;line-height:1.25;min-width:0}
#rt-acc .nm b{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rt-acc .nm small{font-size:11.5px;color:#6b5a63;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rt-acc .lnk{font-size:13px;color:#4A1F3D;font-weight:600;text-decoration:none;padding:8px 10px;border-radius:10px}
#rt-acc .lnk:hover{background:#f3ecf0}
#rt-out{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 16px;border-radius:999px;border:1.5px solid #9b2c4a;color:#9b2c4a;background:#fff;font-weight:700;font-size:14px;text-decoration:none;cursor:pointer}
#rt-out:hover,#rt-out:focus-visible{background:#9b2c4a;color:#fff;outline:none}
#rt-out svg{width:18px;height:18px}
@media(max-width:760px){#rt-acc .nm,#rt-acc .lnk{display:none}#rt-acc .who{padding:3px;border:none;background:none}#rt-out{padding:0 10px;font-size:13px;min-height:36px}header .hbar{gap:8px}#rt-acc .av{width:30px;height:30px}#rt-back{display:inline-flex}}#rt-back{position:fixed;inset-inline-start:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:50;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;background:#4A1F3D;color:#fff;font-weight:700;font-size:14px;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25)}@media(min-width:761px){#rt-back{display:none}}@media print{#rt-back{display:none!important}}@media(max-width:440px){#rt-acc .who{display:none}}`;
  document.head.appendChild(st);
  const ini=(B.user.name||'').replace(/^(أ\.د\.|د\.|أ\.)\s*/,'').trim().charAt(0)||'؟';
  const acc=document.createElement('div'); acc.id='rt-acc';
  acc.innerHTML=`${B.viewOnly?'<a class="lnk" href="index.html">رجوع إلى المنصة</a>':''}${B.user.isCouncil?'<a class="lnk" href="admin.html">لوحة الإدارة</a>':''}<div class="who" title="${e(B.user.name)} · ${e(B.user.roleName)}"><span class="av">${e(ini)}</span><span class="nm"><b>${e(B.user.name)}</b><small>${e(B.user.roleName)}${B.user.department?' · '+e(B.user.department):''}</small></span></div><a href="#" id="rt-out" role="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5"/><path d="M5 12h11"/></svg>خروج</a>`;
  if(B.viewOnly){ /* على الجوال رابط الرأس مخفي، فيظهر زر عائم للرجوع */
  const back=document.createElement('a'); back.id='rt-back'; back.href='index.html'; back.textContent='رجوع إلى المنصة'; document.body.appendChild(back); }
  const hb=document.querySelector('header .hbar'); if(hb) hb.appendChild(acc); else document.body.insertBefore(acc,document.body.firstChild);
  document.getElementById('rt-out').onclick=ev=>{ ev.preventDefault(); if(confirm('هل تريد تسجيل الخروج من رتب؟')) RT.logout(); };
 });
})();
