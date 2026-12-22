/* الاتصال بقاعدة البيانات: كل العمليات دوال تتحقق من جلسة المستخدم */
(function(){
 const C=window.RT_CFG;
 const TK='rt_token';
 function msgOf(x){ try{ const j=JSON.parse(x.responseText); if(j.code==='28000'||/AUTH/.test(j.message||'')) return 'AUTH'; return j.message||j.hint||'تعذّر الاتصال.'; }catch(e){ return 'تعذّر الاتصال بالخادم. تحقق من الإنترنت.'; } }
 function open(x,fn){ x.open('POST',C.url+'/rest/v1/rpc/'+fn,arguments[2]!==false); }
 const RT={
  token(){ try{ return sessionStorage.getItem(TK)||''; }catch(e){ return ''; } },
  setToken(t){ try{ t?sessionStorage.setItem(TK,t):sessionStorage.removeItem(TK); try{localStorage.removeItem(TK);}catch(e){} }catch(e){} },
  hdr(x){ x.setRequestHeader('Content-Type','application/json'); x.setRequestHeader('apikey',C.key); x.setRequestHeader('Accept','application/json'); },
  /* نداء متزامن: يعيد {ok,data,msg} */
  callSync(fn,args){ const x=new XMLHttpRequest(); x.open('POST',C.url+'/rest/v1/rpc/'+fn,false); RT.hdr(x);
   try{ x.send(JSON.stringify(args||{})); }catch(e){ return {ok:false,msg:'تعذّر الاتصال بالخادم. تحقق من الإنترنت.'}; }
   if(x.status>=200&&x.status<300){ let d=null; try{ d=x.responseText?JSON.parse(x.responseText):null; }catch(e){ d=x.responseText; } return {ok:true,data:d}; }
   const m=msgOf(x); if(m==='AUTH') RT.expired(); return {ok:false,msg:m}; },
  call(fn,args){ return fetch(C.url+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json','apikey':C.key,'Accept':'application/json'},body:JSON.stringify(args||{})})
   .then(r=>r.text().then(t=>{ if(r.ok) return t?JSON.parse(t):null; let m='تعذّر الاتصال.'; try{ const j=JSON.parse(t); if(j.code==='28000'||/AUTH/.test(j.message||'')){ RT.expired(); m='انتهت الجلسة.'; } else m=j.message||m; }catch(e){} throw new Error(m); })); },
  expired(){ if(RT._exp) return; RT._exp=1; RT.setToken(''); alert('انتهت الجلسة. سجّل الدخول من جديد.'); location.href='login.html'; },
  logout(){ const t=RT.token(); RT.setToken(''); RT.call('rt_logout',{p_token:t}).catch(()=>{}).finally(()=>location.href='login.html'); }
 };
 window.RT=RT;
})();
