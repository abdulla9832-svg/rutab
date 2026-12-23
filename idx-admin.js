/* لوحة المشرف: «تحديث الفهرسة» */
(function(){
 const SRC={scopus:'Scopus',wos:'Web of Science'}, KIND={full:'قائمة كاملة',changes:'تغييرات'};
 const STS={indexed:'مفهرسة',suspended:'معلّقة للمراجعة',discontinued:'توقفت التغطية',not_listed:'غير مدرجة'};
 const BST={loading:'لم يكتمل رفعه',preview:'بانتظار الاعتماد',blocked:'محجوب بالفحوص',applied:'معتمد',discarded:'أُلغي',rolled_back:'تُراجع عنه'};
 const FIELDS=[['title','اسم المجلة',/^(source title|journal title|title|journal name|اسم المجلة)/i],['issn','ISSN',/^(print[- ]?issn|issn)\b/i],['eissn','eISSN',/^(e[- ]?issn|online issn)/i],
  ['src_id','معرّف المصدر',/(source ?record ?id|source ?id)/i],['status_raw','الحالة أو نوع التغيير',/(active or inactive|^status|change type|^change|reason for change|action)/i],
  ['coverage','فترة التغطية (مثل 2001-2025)',/^coverage/i],['reason','سبب التوقف',/(discontinued.*(quality|scopus)|titles discontinued|reason)/i],['last_issue','آخر مجلد أو عدد',/(last (volume|issue)|coverage up to)/i],
  ['effective_on','تاريخ السريان لدى المصدر',/(effective date|removal date|date of change)/i],['collection','الفهرس (SCIE، SSCI…)',/^(collection|index|edition)/i],
  ['history','تاريخ العنوان (استمرت باسم…)',/^title history/i],['related','الاسم المرتبط',/^related title/i],['related2','اسم مرتبط آخر',/^other related title 2/i]];
 let FILE=null, BUF=null, NAMES=[], DISC=null, ROWS=[], HEAD=0, CUR=null;
 const d=x=>x?String(x).slice(0,10):'—';
 const n=x=>Number(x||0).toLocaleString('en-US');
 function idxTab(){
  call('rt_idx_panel').then(P=>{
   const card=s=>`<div class="card"><h2>${SRC[s.key]}</h2>
    <p class="${s.stale?'err':'ok'}" style="margin:0 0 8px">${s.last_ver?(s.stale?'البيانات قديمة: ارفع أحدث ملف رسمي.':'البيانات ضمن مدة صلاحيتها.'):'لم يُعتمد أي ملف بعد: لا تظهر للباحث حالة مؤكدة.'}</p>
    <table><tr><td>آخر تحديث ناجح</td><td>${d(s.last_ok)}</td></tr><tr><td>إصدار البيانات وتاريخه</td><td>${e(s.last_ver||'—')} · ${d(s.last_pub)}</td></tr>
    <tr><td>آخر محاولة</td><td>${d(s.last_attempt_at)}${s.last_error?`<br><span style="color:var(--fail)">${e(s.last_error)}</span>`:''}</td></tr>
    <tr><td>مجلات لها حالة</td><td>${n(s.journals)}${s.by_status?` <span class="small muted">(${Object.entries(s.by_status).map(([k,v])=>`${STS[k]} ${n(v)}`).join('، ')})</span>`:''}</td></tr>
    <tr><td>مدة الصلاحية (يومًا)</td><td><input type="number" min="7" max="365" value="${s.valid_days}" style="width:90px" id="days-${s.key}"> <button class="btn" type="button" onclick="IDXA.days('${s.key}')">حفظ</button></td></tr></table>
    <p class="small"><a href="${e(s.page_url)}" target="_blank" rel="noopener">صفحة التنزيل الرسمية ↗</a></p></div>`;
   const latest={}; P.batches.forEach(b=>{ if(b.state==='applied'&&!latest[b.source]) latest[b.source]=b.id; });
   V.innerHTML=`<h1>تحديث الفهرسة</h1>
    <p class="muted">لا يُنزَّل شيء آليًا: قوائم Web of Science تطلب حسابًا، وشروط Elsevier تمنع التنزيل الآلي. نزّل الملف الرسمي بنفسك ثم ارفعه هنا.</p>
    <p class="small muted">المهمة اليومية (ترصد تقادم البيانات): ${P.job.scheduled?'مجدولة':'غير مجدولة'} · آخر تشغيل: ${P.job.last?new Date(P.job.last).toLocaleString('ar-SA-u-ca-gregory-nu-latn'):'لم تعمل بعد'}${P.job.run_status?` · نتيجة آخر تشغيل: ${P.job.run_status==='succeeded'?'نجح':P.job.run_status==='failed'?'فشل':e(P.job.run_status)}`:''}</p>
    ${P.job.run_error?`<div class="err">خطأ المهمة اليومية: <bdi dir="ltr">${e(P.job.run_error)}</bdi></div>`:''}
    <div class="grid g2">${P.sources.map(card).join('')}</div>
    <div class="card"><h2>رفع ملف رسمي</h2>
     <div class="grid g2"><div><label>المصدر</label><select id="ix-src"><option value="scopus">Scopus</option><option value="wos">Web of Science</option></select></div>
     <div><label>نوع الملف</label><select id="ix-kind"><option value="full">قائمة كاملة</option><option value="changes">ملف تغييرات (الأشهر الأخيرة)</option></select></div>
     <div><label>الفهرس (لقوائم Web of Science)</label><select id="ix-col"><option value="">—</option><option>SCIE</option><option>SSCI</option><option>AHCI</option><option>ESCI</option></select></div>
     <div><label>إصدار الملف (مثل Dec 2026)</label><input type="text" id="ix-ver"></div>
     <div><label>تاريخ نشره لدى المصدر</label><input type="date" id="ix-pub"></div>
     <div><label>رابط صفحة المصدر</label><input type="text" id="ix-url" dir="ltr" value="${e(P.sources.find(s=>s.key==='scopus').page_url)}"></div></div>
     <label>الملف (xlsx أو csv)</label><input type="file" id="ix-file" accept=".xlsx,.xls,.csv">
     <div id="ix-map"></div></div>
    <div id="ix-prev"></div>
    <div class="card"><h2>سجل الاستيراد</h2><div style="overflow-x:auto"><table><tr><th>#</th><th>المصدر</th><th>الملف والإصدار</th><th>الحالة</th><th>جديد · تغيّر · مراجعة</th><th>من ومتى</th><th></th></tr>
     ${P.batches.map(b=>`<tr><td>${b.id}</td><td>${SRC[b.source]}<br><span class="small muted">${KIND[b.kind]}${b.collection?' · '+e(b.collection):''}</span></td><td>${e(b.file_name)}<br><span class="small muted">${e(b.version_label)} · ${d(b.published_on)}</span></td>
      <td>${BST[b.state]}${b.undo_reason?`<br><span class="small muted">${e(b.undo_reason)}</span>`:''}</td><td>${n(b.counts.new)} · ${n(b.counts.changed)} · ${n(b.counts.review)}</td>
      <td class="small">${e(b.applied_name||b.by_name||'')}<br>${d(b.applied_at||b.created_at)}${b.undone_name?`<br>تراجع: ${e(b.undone_name)} ${d(b.undone_at)}`:''}</td>
      <td>${b.state==='preview'||b.state==='blocked'?`<button class="btn" type="button" onclick="IDXA.open(${b.id})">فتح</button>`:''}${latest[b.source]===b.id?`<input type="text" id="why-${b.id}" placeholder="سبب التراجع" style="width:150px"> <button class="btn r" type="button" onclick="IDXA.undo(${b.id})">تراجع</button>`:''}</td></tr>`).join('')||'<tr><td colspan="7" class="muted">لا استيراد بعد.</td></tr>'}</table></div></div>
    <div class="card"><h2>تعديل يدوي بمراجعة المشرف</h2><p class="small muted">لا يُقبل دون رابط من المصدر وتاريخ اطلاعك وسبب، ويظهر للباحث أنه «مراجعة مشرف».</p>
     <label>ابحث عن المجلة (اسم أو ISSN)</label><div style="display:flex;gap:6px"><input type="text" id="mr-q"><button class="btn" type="button" onclick="IDXA.find()">بحث</button></div><select id="mr-j" style="margin-top:6px"></select>
     <div class="grid g2"><div><label>المصدر</label><select id="mr-src"><option value="scopus">Scopus</option><option value="wos">Web of Science</option></select></div>
     <div><label>الحالة</label><select id="mr-st">${Object.entries(STS).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div>
     <div><label>رابط الدليل من المصدر</label><input type="text" id="mr-url" dir="ltr" placeholder="https://"></div>
     <div><label>تاريخ اطلاعك</label><input type="date" id="mr-on"></div>
     <div><label>تاريخ السريان لدى المصدر (إن أُعلن)</label><input type="date" id="mr-eff"></div>
     <div><label>السبب المعلن من المصدر (إن وُجد)</label><input type="text" id="mr-reason"></div></div>
     <label>سبب التعديل</label><input type="text" id="mr-note"><div style="margin-top:8px"><button class="btn p" type="button" onclick="IDXA.review()">حفظ المراجعة</button></div></div>
    <div class="card"><h2>المراجعات والتراجعات</h2>${P.reviews.length?P.reviews.slice(0,15).map(r=>`<p class="small" style="margin:4px 0">${d(r.at)} · ${e(r.title)} · ${SRC[r.source]}: ${STS[r.status_before]||'—'} ← ${STS[r.status_after]||'أُزيلت'} · ${r.method==='review'?'مراجعة':'تراجع'} · ${e(r.by_name||'')}${r.note?' · '+e(r.note):''}</p>`).join(''):'<p class="muted small">لا شيء بعد.</p>'}</div>
    <div class="card"><h2>لقطة الفهرسة المحفوظة مع طلب</h2><div style="display:flex;gap:6px"><input type="text" id="sn-no" placeholder="رقم الطلب"><button class="btn" type="button" onclick="IDXA.snap()">عرض</button></div><div id="sn-out"></div></div>`;
   $('#ix-src').onchange=()=>{ $('#ix-url').value=P.sources.find(s=>s.key===$('#ix-src').value).page_url; };
   $('#ix-file').onchange=ev=>read(ev.target.files[0]);
  }).catch(x=>bad(x.message));
 }
 const cell=v=>v instanceof Date?v.toISOString().slice(0,10):String(v??'').trim();
 /* تُقرأ الورقة المختارة وحدها: ملف Scopus فيه أوراق ضخمة لا نحتاجها */
 const grid=name=>{ const wb=XLSX.read(BUF,{type:'array',cellDates:true,dense:true,sheets:[name]}); return XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:'',raw:true,blankrows:false}); };
 const headAt=rows=>rows.slice(0,15).findIndex(r=>r.some(c=>/issn/i.test(String(c))));
 async function read(f){
  if(!f) return; FILE=f; DISC=null; $('#ix-map').innerHTML='<p class="muted">جارٍ قراءة الملف… قد يستغرق الملف الكبير دقيقة.</p>';
  try{ BUF=new Uint8Array(await f.arrayBuffer()); NAMES=XLSX.read(BUF,{type:'array',bookSheets:true}).SheetNames; }catch(x){ $('#ix-map').innerHTML='<p class="err">تعذّرت قراءة الملف.</p>'; return; }
  setTimeout(()=>sheet(0),60);
 }
 /* ورقة «المتوقفة حديثًا» في ملف Scopus: آخر عدد مشمول ونوع التغيير، تُربط بمعرّف المصدر */
 function discontinued(){
  const name=NAMES.find(x=>/^discontinued titles/i.test(x)); if(!name) return null;
  const rows=grid(name), h=headAt(rows); if(h<0) return null;
  const head=rows[h].map(c=>String(c).replace(/\s+/g,' ').trim()), at=re=>head.findIndex(x=>re.test(x));
  const id=at(/source ?record ?id/i), ch=at(/indexation change/i), y=at(/^year/i), v=at(/^volume/i), is=at(/^issue/i), m=new Map();
  if(id<0) return null;
  rows.slice(h+1).forEach(r=>{ const k=cell(r[id]); if(!k) return; const last=[y>=0&&cell(r[y]), v>=0&&cell(r[v])&&'مج '+cell(r[v]), is>=0&&cell(r[is])&&'ع '+cell(r[is])].filter(Boolean).join('، ');
   m.set(k,{change:ch>=0?cell(r[ch]):'', last}); });
  return {name, m};
 }
 function sheet(i){
  let rows; try{ rows=grid(NAMES[i]); }catch(x){ $('#ix-map').innerHTML=sel(i)+'<p class="err">تعذّرت قراءة هذه الورقة.</p>'; bind(); return; }
  HEAD=headAt(rows);
  if(HEAD<0){ $('#ix-map').innerHTML=sel(i)+'<p class="err">لا يوجد عمود ISSN في هذه الورقة. اختر ورقة أخرى.</p>'; bind(); return; }
  ROWS=rows.slice(HEAD+1).filter(r=>r.some(c=>cell(c)!=='')); const head=rows[HEAD].map(c=>String(c).replace(/\s+/g,' ').trim());
  try{ DISC=discontinued(); }catch(x){ DISC=null; }
  const used=new Set(), guess=FIELDS.map(([k,,re])=>{ const x=head.findIndex((h,j)=>!used.has(j)&&re.test(h)); if(x>=0) used.add(x); return x; });
  $('#ix-map').innerHTML=sel(i)+`<p class="small">${n(ROWS.length)} صفًا${DISC?`، ومعها ورقة «${e(DISC.name)}» لآخر عدد مشمول`:''}. راجع مطابقة الأعمدة قبل المعاينة.</p><div class="grid g2">${FIELDS.map(([k,l],x)=>`<div><label>${l}</label><select data-f="${k}"><option value="">—</option>${head.map((h,j)=>`<option value="${j}" ${guess[x]===j?'selected':''}>${e(h.slice(0,60)||'عمود '+(j+1))}</option>`).join('')}</select></div>`).join('')}
    <div><label>إن لم يوجد عمود للحالة</label><select id="ix-def"><option value="">—</option><option value="Listed">كل الصفوف مدرجة (قائمة المشمولين)</option><option value="Discontinued">كل الصفوف توقفت</option><option value="On hold">كل الصفوف معلّقة</option></select></div></div>
    <button class="btn p" type="button" onclick="IDXA.upload()" style="margin-top:10px">ارفع وعاين التغييرات (لا يُعتمد شيء بعد)</button><div id="ix-prog" class="small muted"></div>`;
  bind();
 }
 const sel=i=>NAMES.length>1?`<label>الورقة</label><select id="ix-sheet">${NAMES.map((s,j)=>`<option value="${j}" ${j===i?'selected':''}>${e(s)}</option>`).join('')}</select>`:'';
 function bind(){ const s=$('#ix-sheet'); if(s) s.onchange=()=>sheet(+s.value); }
 /* «2026; 2023-2024» ← فترات مرتبة، مع الانقطاعات */
 const coverage=v=>{ const open=/(present|ongoing|current|الآن)/i.test(v); const r=String(v).split(/[;,]/).map(p=>{ const y=p.match(/\b(1[6-9]|20)\d\d\b/g); return y?[+y[0],+y[y.length-1]]:null; }).filter(Boolean).sort((a,b)=>a[0]-b[0]);
  if(!r.length) return ['','','']; return [String(r[0][0]), open?'':String(Math.max(...r.map(x=>x[1]))), r.map(x=>x[0]===x[1]?''+x[0]:x[0]+'-'+x[1]).join(';')]; };
 const retry=async(fn,a)=>{ for(let k=0;;k++){ try{ return await call(fn,a); }catch(x){ if(k>=2||!/تعذّر الاتصال/.test(x.message)) throw x; await new Promise(r=>setTimeout(r,1500*(k+1))); } } };
 async function upload(){
  const map={}; document.querySelectorAll('#ix-map select[data-f]').forEach(s=>{ if(s.value!=='') map[s.dataset.f]=+s.value; });
  const def=$('#ix-def').value;
  if(map.issn==null&&map.eissn==null) return bad('حدّد عمود ISSN أو eISSN.');
  if(map.status_raw==null&&!def) return bad('حدّد عمود الحالة، أو اختر ماذا تعني صفوف هذا الملف.');
  const g=(r,k)=>map[k]==null?'':cell(r[map[k]]);
  /* خلف العنوان المتوقف: سجل نشط في الملف نفسه، لا ظنًّا من اسم العمود */
  const low=v=>v.toLowerCase().trim(), active=new Map(), after=new Map();
  ROWS.forEach(r=>{ const t=g(r,'title'); if(!t||!/^active$/i.test(g(r,'status_raw'))) return; active.set(low(t),t); if(/^formerly known as/i.test(g(r,'history'))&&g(r,'related')) after.set(low(g(r,'related')),t); });
  const rows=ROWS.map((r,i)=>{ const c=coverage(g(r,'coverage')), eff=g(r,'effective_on'), id=g(r,'src_id'), st=g(r,'status_raw')||def;
    const d=DISC&&id?DISC.m.get(id):null, off=/inactive|discontinu|ceas|remov/i.test(st), hist=g(r,'history'), rel=g(r,'related');
    /* ما أعلنه المصدر فقط */
    let why=g(r,'reason'); if(/^discontinued by scopus$/i.test(why)) why='أوقفت Scopus تغطيتها (Discontinued by Scopus)';
    if(off){ const moved=/^(continued as|incorporated into)/i.test(hist), title=g(r,'title');
     const next=after.get(low(title))||(moved?[rel,g(r,'related2')].map(x=>x&&active.get(low(x))).find(Boolean):null);
     if(next&&low(next)!==low(title)) why=[why,(/^incorporated/i.test(hist)?'دُمجت في':'استمرت باسم')+` «${next}»، وهو مفهرس`].filter(Boolean).join('؛ ');
     else if(moved&&rel) why=[why,`عنوان مرتبط في المصدر: «${rel}» (${hist})`].filter(Boolean).join('؛ '); }
    if(off&&d&&d.change&&!/^(discontinuation|none)$/i.test(d.change)) why=[why,d.change].filter(Boolean).join('؛ ');
    return {n:i+1,title:g(r,'title'),issn:g(r,'issn'),eissn:g(r,'eissn'),src_id:id, status_raw:st, cov_start:c[0], cov_end:c[1], cov_text:c[2],
      reason:why, last_issue:g(r,'last_issue')||(off&&d?d.last:''), effective_on:/^\d{4}-\d{2}-\d{2}/.test(eff)?eff.slice(0,10):'', collection:g(r,'collection')}; });
  const btn=$('#ix-map button'); btn.disabled=true; const prog=$('#ix-prog');
  try{
   const meta={source:$('#ix-src').value,kind:$('#ix-kind').value,collection:$('#ix-col').value};
   const bytes=new TextEncoder().encode(JSON.stringify([meta,rows]));
   const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
   const b=await call('rt_idx_begin',{p:Object.assign(meta,{file_name:FILE.name,file_hash:hash,version_label:$('#ix-ver').value,published_on:$('#ix-pub').value||null,source_url:$('#ix-url').value,declared_rows:rows.length})});
   if(b.duplicate){ bad('هذه النسخة معتمدة من قبل بتاريخ '+d(b.applied_at)+'، فلم تُستورد ثانية.'); btn.disabled=false; return; }
   for(let i=0;i<rows.length;i+=2000){ prog.textContent=`رُفع ${n(Math.min(i+2000,rows.length))} من ${n(rows.length)}…`; await retry('rt_idx_rows',{p_batch:b.id,p_rows:rows.slice(i,i+2000)}); }
   prog.textContent='جارٍ الفحص والمطابقة…';
   show_(await call('rt_idx_preview',{p_batch:b.id})); prog.textContent='';
  }catch(x){ bad(x.message); prog.textContent='لم يكتمل الرفع، ولم يتغير شيء.'; }
  btn.disabled=false;
 }
 function show_(v){
  CUR=v; const b=v.batch, c=b.counts, box=$('#ix-prev');
  box.innerHTML=`<div class="card" style="border-color:var(--gold)"><h2>معاينة الاستيراد رقم ${b.id}</h2>
   ${b.problems.length?`<div class="err">لا يمكن اعتماده:<br>${b.problems.map(e).join('<br>')}</div>`:''}
   <p>${n(c.rows)} صفًا · <b>${n(c.new)}</b> مجلة تُضاف لها حالة · <b>${n(c.changed)}</b> تغيّرت · ${n(c.refresh)} يُجدَّد تاريخ تحققها · <b>${n(c.review)}</b> للمراجعة · ${n(c.skip)} ليست في قوائمنا${c.missing?` · <b>${n(c.missing)}</b> لم تظهر في الملف`:''}</p>
   ${v.changes.length?`<h3>التغييرات${v.changes.length===200?' (أول 200)':''}</h3><div style="overflow-x:auto;max-height:320px"><table><tr><th>المجلة</th><th>قبل</th><th>بعد</th><th>كما وردت</th></tr>${v.changes.map(r=>`<tr><td dir="auto">${e(r.journal||r.title)}</td><td>${STS[r.old]||'—'}</td><td>${STS[r.new]||'—'}</td><td class="small">${e(r.status_raw)}</td></tr>`).join('')}</table></div>`:''}
   ${v.review.length?`<h3>حالات ملتبسة: لا تتغير إلا بقرارك</h3>${v.review.map(r=>`<div style="border-top:1px solid var(--line);padding:8px 0"><b dir="auto">${e(r.title)}</b> <span class="small muted" dir="ltr">${e(r.issn||'')} ${e(r.eissn||'')}</span><br><span class="small">${e(r.note||'')} · الحالة في الملف: ${e(r.status_raw)}</span>
      ${b.state==='preview'?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px"><select id="rj-${r.n}" style="width:auto">${r.candidates.map(x=>`<option value="${x.id}">${e(x.title)} ${e(x.issn||'')}</option>`).join('')}</select>
      <select id="rs-${r.n}" style="width:auto">${Object.entries(STS).map(([k,t])=>`<option value="${k}" ${r.status===k?'selected':''}>${t}</option>`).join('')}</select>
      <button class="btn" type="button" onclick="IDXA.resolve(${r.n},false)">طبّق على المختارة</button><button class="btn" type="button" onclick="IDXA.resolve(${r.n},true)">تجاهل</button></div>`:''}</div>`).join('')}`:''}
   ${v.missing.length?`<h3>كانت مفهرسة ولم تظهر (لا تتغير حالتها)</h3><p class="small">${v.missing.slice(0,40).map(m=>e(m.title)).join(' · ')}${v.missing.length>40?' …':''}</p>`:''}
   <div style="display:flex;gap:8px;margin-top:10px">${b.state==='preview'?`<button class="btn p" type="button" onclick="IDXA.apply()">اعتمد التحديث</button>`:''}<button class="btn" type="button" onclick="IDXA.discard()">ألغِ هذا الاستيراد</button></div></div>`;
  box.scrollIntoView({behavior:'smooth'});
 }
 /* تنبيه في لوحة الإدارة: مهمة رفع يدوية أو خطأ لم يُعالج */
 window.idxDashNote=function(){
  call('rt_idx_panel').then(P=>{
   const items=P.sources.filter(s=>s.stale||s.last_error).map(s=>`<li><b dir="ltr">${SRC[s.key]}</b>: ${!s.last_ver?'لم يُعتمد أي ملف بعد':s.stale?'البيانات تجاوزت مدة صلاحيتها (إصدار '+e(d(s.last_pub))+')':'فشلت آخر محاولة، وبقيت آخر نسخة صالحة'}${s.last_error?` · <span style="color:var(--fail)">${e(s.last_error)}</span>`:''}</li>`);
   if(!P.job.scheduled) items.push('<li>المهمة اليومية غير مجدولة.</li>');
   if(P.job.run_error) items.push('<li>فشل آخر تشغيل للمهمة اليومية.</li>');
   if(!items.length||TAB!=='dash'||$('#idx-note')) return;
   V.insertAdjacentHTML('afterbegin',`<div class="card" id="idx-note"><h2>تحديث الفهرسة يحتاج إجراء</h2><ul style="margin:0 0 10px">${items.join('')}</ul><a class="btn" href="#idx">افتح «تحديث الفهرسة»</a></div>`);
  }).catch(()=>{});
 };

 window.IDXA={
  upload,
  open:id=>call('rt_idx_preview',{p_batch:id}).then(show_).catch(x=>bad(x.message)),
  resolve:(k,skip)=>call('rt_idx_resolve',{p_batch:CUR.batch.id,p_n:k,p_journal:skip?null:+$('#rj-'+k).value||null,p_status:skip?null:$('#rs-'+k).value}).then(show_).catch(x=>bad(x.message)),
  apply:()=>{ const b=$('#ix-prev .btn.p'); if(b) b.disabled=true; call('rt_idx_apply',{p_batch:CUR.batch.id}).then(r=>{ idxTab(); ok(`اعتُمد التحديث: ${n(r.counts.new)} جديدة، ${n(r.counts.changed)} تغيّرت، ${n(r.counts.alerts)} تنبيهًا داخل المنصة.`); }).catch(x=>{ bad(x.message); if(b) b.disabled=false; }); },
  discard:()=>call('rt_idx_discard',{p_batch:CUR.batch.id}).then(()=>{ idxTab(); ok('أُلغي الاستيراد ولم يتغير شيء.'); }).catch(x=>bad(x.message)),
  undo:id=>{ const why=$('#why-'+id).value.trim(); if(!why) return bad('اكتب سبب التراجع.'); call('rt_idx_rollback',{p_batch:id,p_reason:why}).then(r=>{ idxTab(); ok(`تراجعنا عن الاستيراد: أعيدت ${n(r.restored)} حالة.`); }).catch(x=>bad(x.message)); },
  days:k=>call('rt_idx_source_save',{p_source:k,p_days:+$('#days-'+k).value}).then(()=>{ idxTab(); ok('حُفظت مدة الصلاحية.'); }).catch(x=>bad(x.message)),
  find:()=>call('rt_journals_list',{p_q:$('#mr-q').value.trim()}).then(r=>{ $('#mr-j').innerHTML=r.rows.slice(0,20).map(j=>`<option value="${j.id}">${e(j.title)} ${e(j.issn||'')}</option>`).join('')||'<option value="">لا نتائج</option>'; }).catch(x=>bad(x.message)),
  review:()=>call('rt_idx_review',{p:{journal_id:+$('#mr-j').value||null,source:$('#mr-src').value,status:$('#mr-st').value,source_url:$('#mr-url').value.trim(),checked_on:$('#mr-on').value,effective_on:$('#mr-eff').value,reason:$('#mr-reason').value,note:$('#mr-note').value}}).then(()=>{ idxTab(); ok('حُفظت المراجعة.'); }).catch(x=>bad(x.message)),
  snap:()=>call('rt_idx_snapshot',{p_number:$('#sn-no').value.trim()}).then(a=>{ $('#sn-out').innerHTML=a.length?a.map(s=>`<p class="small"><b>وقت التقديم ${d(s.at)}</b><br>${s.data.journals.map(j=>`${e(j.title)} — Scopus: ${j.scopus?STS[j.scopus.st]:'لم يُتحقق'} · WoS: ${j.wos?STS[j.wos.st]:'لم يُتحقق'}`).join('<br>')}</p>`).join(''):'<p class="small muted">لا لقطة لهذا الطلب (قُدّم قبل الخدمة، أو لا مجلة فيه).</p>'; }).catch(x=>bad(x.message))
 };
 window.idxTab=idxTab;
 /* مهمة ظاهرة للمشرف في كل صفحات اللوحة ما دام ملف رسمي ناقصًا أو قديمًا */
 function task(){
  call('rt_idx_panel').then(P=>{
   let box=$('#ix-task'); if(!box){ box=document.createElement('div'); box.id='ix-task'; V.parentNode.insertBefore(box,V); box.style.cssText=getComputedStyle(V).maxWidth!=='none'?'max-width:'+getComputedStyle(V).maxWidth+';margin:12px auto 0;padding:0 18px':'margin:12px 18px 0'; }
   const late=P.sources.filter(s=>s.stale);
   box.innerHTML=late.length&&location.hash!=='#idx'?`<div class="err"><b>مهمة مطلوبة:</b> ارفع أحدث ملف رسمي لـ ${late.map(s=>SRC[s.key]).join(' و')}. <a href="#idx">افتح تحديث الفهرسة</a></div>`:'';
   box.hidden=!box.innerHTML;
  }).catch(()=>{});
 }
 addEventListener('hashchange',task); setTimeout(task,900);
})();
