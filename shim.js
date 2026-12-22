/* رُتَب على Supabase: يربط صفحة المنصة بحساب المستخدم وقاعدة البيانات.
   يُحمَّل قبل سكربتات الصفحة، فيجهّز بيانات المستخدم والمجلات واللوائح. */
(function(){
 const RT=window.RT, tok=RT.token();
 if(!tok){ location.replace('login.html'); throw new Error('login'); }
 const qv=new URLSearchParams(location.search).get('view');
 const r=RT.callSync('rt_boot',{p_token:tok,p_view:qv?+qv:null});
 if(!r.ok){ if(r.msg!=='AUTH'){ document.write('<p style="font-family:sans-serif;padding:30px" dir="rtl">'+r.msg+' <a href="index.html">الرجوع</a></p>'); } throw new Error('boot'); }
 const B=r.data; B.base='.'; window.RT_BOOT=B;
 if(B.openHash && location.hash!=='#'+B.openHash) history.replaceState(null,'','?view='+qv+'#'+B.openHash);

 /* المجلات واللوائح من قاعدة البيانات */
 window.RT_LOAD=function(what){ const x=RT.callSync('rt_static',{p_what:what}); if(!x.ok) return what==='journals'?{cats:[],pubs:[],j:[]}:[]; try{ return typeof x.data==='string'?JSON.parse(x.data):x.data; }catch(e){ return what==='journals'?{cats:[],pubs:[],j:[]}:[]; } };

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
 B.act=function(id,body){ const x=RT.callSync('rt_action',{p_token:tok,p_id:+id,p_to:body.to,p_res:body.res||null,p_note:body.note||null,p_rec:body.rec||null,p_no:body.no||null});
  if(!x.ok){ if(x.msg!=='AUTH') alert(x.msg); return false; } return true; };

 addEventListener('DOMContentLoaded',()=>{
  window.setRole=function(){ if(typeof toast==='function') toast('دورك مرتبط بحسابك: '+B.user.roleName); };
  const css=document.createElement('style'); css.textContent='#role-btn,.role-pick,[onclick^="roleOpen"]{display:none!important}'; document.head.appendChild(css);
  const e=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const bar=document.createElement('div');
  bar.style.cssText='position:sticky;top:0;z-index:999;display:flex;gap:12px;align-items:center;justify-content:flex-end;flex-wrap:wrap;padding:6px 14px;font-size:13px;background:var(--plum-soft,#f3ecf0);border-bottom:1px solid var(--line,#e6dcd6)';
  bar.innerHTML=`<span>${e(B.user.name)} · ${e(B.user.roleName)}${B.user.department?' · '+e(B.user.department):''}</span>${B.viewOnly?'<a href="index.html">رجوع إلى المنصة</a>':''}${B.user.isCouncil?'<a href="admin.html">لوحة الإدارة</a>':''}<a href="#" id="rt-out" style="background:#7a2140;color:#fff;padding:6px 16px;border-radius:999px;font-weight:700;text-decoration:none">⎋ تسجيل الخروج</a>`;
  document.body.insertBefore(bar,document.body.firstChild);
  document.getElementById('rt-out').onclick=ev=>{ ev.preventDefault(); RT.logout(); };
 });
})();
