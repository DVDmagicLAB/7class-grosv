import {
  CLASS_OPTIONS,
  LEVEL1_QUESTIONS,
  Q10_DATA,
  Q11_DATA,
  Q12_DATA,
  Q7_DATA,
  Q8_DATA,
  Q9_DATA,
  UA_MC,
} from '../data/examData';
import { LICENSE_INFO } from '../data/licenseInfo';

/**
 * Generates a completely self-contained offline single-file HTML diagnostic sheet
 * (compatible with JSON v1.1 import in Teacher Panel & Archive Mode, zero window.alert).
 */
export function buildStandaloneOfflineHtml(): string {
  const embeddedData = JSON.stringify({
    level1: LEVEL1_QUESTIONS,
    q7: Q7_DATA,
    q8: Q8_DATA,
    q9: Q9_DATA,
    q10: Q10_DATA,
    q11: Q11_DATA,
    q12: Q12_DATA,
    classes: CLASS_OPTIONS,
    uaMc: UA_MC,
    footer: LICENSE_INFO.shortFooterNotice,
  });

  return `<!doctype html>
<html lang="uk">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${LICENSE_INFO.appName} — Автономна версія</title>
  <style>
    :root { --bg:#F6F7FB; --card:#FFFFFF; --ink:#0F172A; --muted:#475569; --line:#E2E8F0; --brand:#4338CA; --brand-h:#3730A3; --ok:#059669; --warn:#D97706; --err:#DC2626; --scale:1; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--ink); font-size:calc(16px * var(--scale)); line-height:1.6; }
    header { position:sticky; top:0; z-index:20; background:var(--card); border-bottom:1px solid var(--line); padding:12px 20px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    .brand { font-weight:700; font-size:1.05rem; }
    .controls { display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:0.88rem; }
    main { max-width:860px; margin:24px auto 64px; padding:0 16px; }
    .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:22px; margin-bottom:18px; }
    h1 { font-size:1.45rem; margin:0 0 8px; }
    h2 { font-size:1.15rem; margin:0 0 10px; }
    .muted { color:var(--muted); font-size:0.92em; }
    .grid2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(220px,1fr)); gap:14px; }
    label.lbl { display:block; font-weight:600; margin-bottom:6px; font-size:0.9em; }
    input[type=text], select, textarea { width:100%; padding:10px 12px; border:1px solid var(--line); border-radius:8px; font:inherit; background:#fff; color:var(--ink); }
    button { font:inherit; font-weight:600; padding:10px 16px; border-radius:8px; border:1px solid transparent; cursor:pointer; }
    .btn-primary { background:var(--brand); color:#fff; }
    .btn-primary:hover { background:var(--brand-h); }
    .btn-sec { background:#fff; color:var(--ink); border-color:var(--line); }
    .btn-sm { padding:6px 10px; font-size:0.85rem; }
    .opt { display:flex; gap:10px; align-items:flex-start; padding:10px 12px; border:1px solid var(--line); border-radius:8px; margin-bottom:8px; cursor:pointer; }
    .opt:hover { background:#F8FAFC; }
    .hidden { display:none !important; }
    .banner { padding:12px 14px; border:1px solid var(--line); border-radius:10px; background:#F8FAFC; margin:14px 0; font-size:0.93em; }
    .banner-err { border-color:#FECACA; background:#FEF2F2; color:#991B1B; }
    .banner-ok { border-color:#A7F3D0; background:#ECFDF5; color:#065F46; }
    .row { display:grid; grid-template-columns:1fr 1.15fr; gap:12px; align-items:center; padding:10px 0; border-bottom:1px solid #F1F5F9; }
    .row:last-child { border-bottom:none; }
    footer { text-align:center; padding:20px 16px; font-size:0.82rem; color:var(--muted); border-top:1px solid var(--line); }
    @media (max-width:640px) { .row { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header>
    <div class="brand">${LICENSE_INFO.appName} · Автономний бланк</div>
    <div class="controls">
      <span id="timerText" class="muted"></span>
      <button type="button" class="btn-sec btn-sm" onclick="setScale(-0.1)">А−</button>
      <button type="button" class="btn-sec btn-sm" onclick="setScale(0.1)">А+</button>
    </div>
  </header>
  <main>
    <div id="msgBox" class="banner hidden"></div>
    <section id="scrStart" class="card">
      <h1>Діагностична семестрова робота за І семестр</h1>
      <p class="muted">Громадянська освіта · 7 клас (§ 1–7) · 12 завдань · 12-бальна шкала. Автономна версія без інтернету з автозбереженням у браузері.</p>
      <div class="grid2" style="margin-top:16px">
        <div>
          <label class="lbl" for="fName">Прізвище та ім’я *</label>
          <input id="fName" type="text" placeholder="Наприклад: Коваленко Дарина" maxlength="140" />
        </div>
        <div>
          <label class="lbl" for="fClass">Клас *</label>
          <select id="fClass">${CLASS_OPTIONS.map((c) => `<option value="${c}">${c}</option>`).join('')}</select>
        </div>
      </div>
      <div style="margin-top:14px">
        <label class="opt"><input id="fAdapt" type="checkbox" /> <span><strong>Адаптований режим</strong> — без обмеження часу (не впливає на оцінку)</span></label>
        <label class="opt"><input id="fPledge" type="checkbox" /> <span><strong>Декларація академічної доброчесності *</strong> — підтверджую самостійне виконання без використання ШІ та сторонньої допомоги.</span></label>
      </div>
      <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap">
        <button type="button" class="btn-primary" onclick="startOffline()">Розпочати роботу</button>
        <button type="button" id="btnResume" class="btn-sec hidden" onclick="resumeOffline()">Продовжити збережену чернетку</button>
      </div>
    </section>

    <section id="scrExam" class="hidden">
      <div id="examRoot"></div>
      <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
        <button type="button" class="btn-sec" onclick="downloadBackup()">Зберегти резерв (.json)</button>
        <button type="button" class="btn-primary" onclick="requestFinish()">Завершити роботу</button>
      </div>
      <div id="confirmBox" class="card hidden"></div>
    </section>

    <section id="scrDone" class="card hidden">
      <h1>Роботу завершено</h1>
      <p id="doneMeta" class="muted"></p>
      <div id="doneScore" class="banner banner-ok"></div>
      <p class="muted">Завантажте файл протоколу (.json) та передайте вчителеві для перевірки відкритих завдань (№ 10.2, 11.2, 12).</p>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
        <button type="button" class="btn-primary" onclick="downloadBackup()">Завантажити протокол (.json)</button>
        <button type="button" class="btn-sec" onclick="window.print()">Друк / PDF</button>
      </div>
    </section>
  </main>
  <footer>${LICENSE_INFO.shortFooterNotice}</footer>

  <script>
    const D = ${embeddedData};
    const KEY = 'civic7_offline_draft_v1';
    let scale = 1, timer = null;
    let st = { uid:'', fullName:'', className:'7-А', adaptedMode:false, startedAt:'', pledgeAcceptedAt:'', remainingSec:2700, answers:{ q10_1:[], q12_topic:'' }, integrity:{ tabSwitches:0, awaySeconds:0, pasteAttempts:0 } };
    let finalSub = null;

    function fnv1a(s){ let h=0x811c9dc5; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193); } return h>>>0; }
    function escHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'); }
    function getLevel(g){ if(g<=0) return 'Не виконано'; if(g<=3) return 'Початковий (П)'; if(g<=6) return 'Середній (С)'; if(g<=9) return 'Достатній (Д)'; return 'Високий (В)'; }
    function setScale(d){ scale=Math.min(1.3,Math.max(0.85,+(scale+d).toFixed(2))); document.documentElement.style.setProperty('--scale',scale); }
    function notify(txt, isErr){ const b=document.getElementById('msgBox'); b.textContent=txt; b.className='banner '+(isErr?'banner-err':'banner-ok'); b.classList.remove('hidden'); }
    function save(){ try{ localStorage.setItem(KEY, JSON.stringify(st)); }catch(e){} }

    function buildExam(){
      const root=document.getElementById('examRoot');
      let html='';
      D.level1.forEach(q=>{
        html+='<div class="card"><h2>Завдання '+q.number+'. '+escHtml(q.text)+'</h2><p class="muted">0,5 бала · '+escHtml(q.paragraph)+'</p>';
        q.options.forEach(o=>{
          const chk=st.answers[q.id]===o.code?'checked':'';
          html+='<label class="opt"><input type="radio" name="'+q.id+'" value="'+o.code+'" '+chk+' onchange="setA(\\''+q.id+'\\',this.value)" /><span><strong>'+D.uaMc[o.code]+')</strong> '+escHtml(o.text)+'</span></label>';
        });
        html+='</div>';
      });
      html+='<div class="card"><h2>Завдання 7. Установіть відповідність (1,0 бал)</h2>';
      D.q7.items.forEach(it=>{
        html+='<div class="row"><div><strong>'+escHtml(it.label)+'</strong></div><select onchange="setA(\\''+it.id+'\\',this.value)"><option value="">— Оберіть —</option>'+D.q7.choices.map(c=>'<option value="'+c.code+'" '+(st.answers[it.id]===c.code?'selected':'')+'>'+c.letter+') '+escHtml(c.text)+'</option>').join('')+'</select></div>';
      });
      html+='</div>';
      html+='<div class="card"><h2>Завдання 8. Правда чи Міф (1,0 бал)</h2>';
      D.q8.items.forEach(it=>{
        html+='<div class="row"><div>'+it.number+'. '+escHtml(it.text)+'</div><div style="display:flex;gap:10px"><label><input type="radio" name="'+it.id+'" value="P" '+(st.answers[it.id]==='P'?'checked':'')+' onchange="setA(\\''+it.id+'\\',\\'P\\')" /> Правда</label><label><input type="radio" name="'+it.id+'" value="M" '+(st.answers[it.id]==='M'?'checked':'')+' onchange="setA(\\''+it.id+'\\',\\'M\\')" /> Міф</label></div></div>';
      });
      html+='</div>';
      html+='<div class="card"><h2>Завдання 9. Доповніть речення з банку слів (1,0 бал)</h2>';
      D.q9.items.forEach(it=>{
        html+='<div class="row"><div>'+it.number+'. '+escHtml(it.text)+'</div><select onchange="setA(\\''+it.id+'\\',this.value)"><option value="">— Оберіть —</option>'+D.q9.bank.map(w=>'<option value="'+escHtml(w)+'" '+(st.answers[it.id]===w?'selected':'')+'>'+escHtml(w)+'</option>').join('')+'</select></div>';
      });
      html+='</div>';
      html+='<div class="card"><h2>Завдання 10. '+escHtml(D.q10.title)+' (1,5 бала)</h2><div class="banner">'+escHtml(D.q10.caseText)+'</div><p><strong>10.1 (0,5 б.).</strong> Оберіть рівно два правильні твердження:</p>';
      D.q10.options10_1.forEach(o=>{
        const chk=(st.answers.q10_1||[]).includes(o.code)?'checked':'';
        html+='<label class="opt"><input type="checkbox" value="'+o.code+'" '+chk+' onchange="tog10(\\''+o.code+'\\',this.checked)" /><span><strong>'+o.code+')</strong> '+escHtml(o.text)+'</span></label>';
      });
      html+='<p style="margin-top:12px"><strong>10.2 (1,0 б.).</strong> '+escHtml(D.q10.prompt10_2)+'</p><textarea rows="4" onpaste="blockPaste(event)" oninput="setA(\\'q10_2\\',this.value)">'+escHtml(st.answers.q10_2||'')+'</textarea></div>';
      html+='<div class="card"><h2>Завдання 11. '+escHtml(D.q11.title)+' (1,5 бала)</h2><div class="banner">'+escHtml(D.q11.caseText)+'</div><p><strong>11.1 (0,5 б.).</strong> '+escHtml(D.q11.prompt11_1)+'</p>';
      D.q11.options11_1.forEach(o=>{
        html+='<label class="opt"><input type="radio" name="q11_1" value="'+o.code+'" '+(st.answers.q11_1===o.code?'checked':'')+' onchange="setA(\\'q11_1\\',this.value)" /><span><strong>'+D.uaMc[o.code]+')</strong> '+escHtml(o.text)+'</span></label>';
      });
      html+='<p style="margin-top:12px"><strong>11.2 (1,0 б.).</strong> '+escHtml(D.q11.prompt11_2)+'</p><textarea rows="4" onpaste="blockPaste(event)" oninput="setA(\\'q11_2\\',this.value)">'+escHtml(st.answers.q11_2||'')+'</textarea></div>';
      html+='<div class="card"><h2>Завдання 12. '+escHtml(D.q12.title)+' (3,0 бали)</h2><div class="grid2" style="margin-bottom:12px">'
        +'<label class="opt"><input type="radio" name="q12_t" value="A" '+(st.answers.q12_topic==='A'?'checked':'')+' onchange="setA(\\'q12_topic\\',\\'A\\')" /><span><strong>Тема А:</strong> '+escHtml(D.q12.topics.A.title)+'</span></label>'
        +'<label class="opt"><input type="radio" name="q12_t" value="B" '+(st.answers.q12_topic==='B'?'checked':'')+' onchange="setA(\\'q12_topic\\',\\'B\\')" /><span><strong>Тема Б:</strong> '+escHtml(D.q12.topics.B.title)+'</span></label></div>'
        +'<textarea rows="7" onpaste="blockPaste(event)" oninput="setA(\\'q12_text\\',this.value)" placeholder="Напишіть міні-есе (8–12 речень)...">'+escHtml(st.answers.q12_text||'')+'</textarea></div>';
      root.innerHTML=html;
    }

    function setA(k,v){ st.answers[k]=v; save(); }
    function tog10(c,on){ let a=Array.isArray(st.answers.q10_1)?[...st.answers.q10_1]:[]; if(on&&!a.includes(c))a.push(c); if(!on)a=a.filter(x=>x!==c); st.answers.q10_1=a; save(); }
    function blockPaste(e){ e.preventDefault(); st.integrity.pasteAttempts++; save(); notify('Вставку тексту вимкнено. Напишіть відповідь своїми словами.', true); }

    function runTimer(){
      const el=document.getElementById('timerText');
      if(st.adaptedMode){ el.textContent='Без обмеження часу'; return; }
      clearInterval(timer);
      const tick=()=>{ const m=String(Math.floor(st.remainingSec/60)).padStart(2,'0'), s=String(st.remainingSec%60).padStart(2,'0'); el.textContent='Залишилось: '+m+':'+s; };
      tick();
      timer=setInterval(()=>{ if(st.remainingSec>0){ st.remainingSec--; save(); tick(); } else { clearInterval(timer); notify('Орієнтовні 45 хв завершено. Ви можете зберегти та здати роботу.', false); } },1000);
    }

    function startOffline(){
      const n=document.getElementById('fName').value.trim();
      const c=document.getElementById('fClass').value;
      if(n.length<2){ notify('Введіть прізвище та ім’я (мінімум 2 символи).', true); return; }
      if(!document.getElementById('fPledge').checked){ notify('Підтвердіть декларацію академічної доброчесності.', true); return; }
      const now=new Date().toISOString();
      st={ uid:'offline_'+fnv1a(n+':'+now).toString(16), fullName:n, className:c, adaptedMode:document.getElementById('fAdapt').checked, startedAt:now, pledgeAcceptedAt:now, remainingSec:2700, answers:{q1:'',q2:'',q3:'',q4:'',q5:'',q6:'',q7_1:'',q7_2:'',q7_3:'',q7_4:'',q8_1:'',q8_2:'',q8_3:'',q8_4:'',q9_1:'',q9_2:'',q9_3:'',q9_4:'',q10_1:[],q10_2:'',q11_1:'',q11_2:'',q12_topic:'',q12_text:''}, integrity:{tabSwitches:0,awaySeconds:0,pasteAttempts:0} };
      save();
      document.getElementById('msgBox').classList.add('hidden');
      document.getElementById('scrStart').classList.add('hidden');
      document.getElementById('scrExam').classList.remove('hidden');
      buildExam(); runTimer();
    }

    function resumeOffline(){
      const raw=localStorage.getItem(KEY); if(!raw) return;
      st=JSON.parse(raw);
      document.getElementById('scrStart').classList.add('hidden');
      document.getElementById('scrExam').classList.remove('hidden');
      buildExam(); runTimer();
    }

    function calcAuto(){
      let sc=0;
      D.level1.forEach(q=>{ if(st.answers[q.id]===q.correct) sc+=0.5; });
      D.q7.items.forEach(it=>{ if(st.answers[it.id]===it.correct) sc+=0.25; });
      D.q8.items.forEach(it=>{ if(st.answers[it.id]===it.correct) sc+=0.25; });
      D.q9.items.forEach(it=>{ if(st.answers[it.id]===it.correct) sc+=0.25; });
      const s10=Array.from(new Set(st.answers.q10_1||[]));
      const ok10=(s10.includes('1')?1:0)+(s10.includes('2')?1:0);
      sc+=Math.max(0,(ok10-(s10.length-ok10))*0.25);
      if(st.answers.q11_1===D.q11.correct11_1) sc+=0.5;
      return Math.round(sc*100)/100;
    }

    function buildSub(){
      const fin=new Date().toISOString();
      const auto=calcAuto();
      const dur=Math.max(1,Math.round((new Date(fin)-new Date(st.startedAt))/60000));
      const vCode='V-'+fnv1a('civic7_sem1:'+st.uid).toString(16).toUpperCase().padStart(8,'0');
      const hasAny = Object.values(st.answers).some(v => Array.isArray(v) ? v.length > 0 : String(v||'').trim().length > 0);
      const grade = !hasAny ? 0 : (auto < 1 ? 1 : Math.min(12, Math.floor(auto + 0.5)));
      const sub={ uid:st.uid, fullName:st.fullName, className:st.className, adaptedMode:st.adaptedMode, timerMinutes:45, status:'submitted', schemaVersion:'1.1', variantCode:vCode, source:'json-import', pledgeAcceptedAt:st.pledgeAcceptedAt, startedAt:st.startedAt, finishedAt:fin, durationMin:dur, answers:st.answers, autoScore:auto, manualScore:0, totalScore:auto, finalGrade:grade, achievementLevel:getLevel(grade), rubric:{rub10_2:0,rub11_2:0,rub12_1:0,rub12_2:0,rub12_3:0,rub12_4:0}, teacherComment:'', integrity:st.integrity };
      const canon=JSON.stringify({uid:sub.uid,fullName:sub.fullName,className:sub.className,variantCode:sub.variantCode,startedAt:sub.startedAt,finishedAt:sub.finishedAt,answers:sub.answers,autoScore:sub.autoScore});
      const chk=(fnv1a('chk1:'+canon).toString(16).padStart(8,'0')+fnv1a('chk2:'+canon.length+':'+canon).toString(16).padStart(8,'0')).toUpperCase();
      return { schemaVersion:'1.1', app:'civic7_sem1_compass', exportedAt:fin, submission:sub, checksum:chk };
    }

    function requestFinish(){
      const box=document.getElementById('confirmBox');
      box.innerHTML='<h2>Підтвердити завершення роботи?</h2><p class="muted">Після завершення ви отримаєте файл протоколу (.json) для передачі вчителеві.</p><div style="display:flex;gap:10px;margin-top:12px"><button type="button" class="btn-primary" onclick="confirmFinish()">Так, завершити</button><button type="button" class="btn-sec" onclick="document.getElementById(\\'confirmBox\\').classList.add(\\'hidden\\')">Повернутися до перевірки</button></div>';
      box.classList.remove('hidden');
      box.scrollIntoView({behavior:'smooth'});
    }

    function confirmFinish(){
      clearInterval(timer);
      finalSub=buildSub();
      localStorage.removeItem(KEY);
      document.getElementById('scrExam').classList.add('hidden');
      document.getElementById('scrDone').classList.remove('hidden');
      document.getElementById('doneMeta').textContent=finalSub.submission.fullName+' · '+finalSub.submission.className+' · Код '+finalSub.submission.variantCode;
      document.getElementById('doneScore').textContent='Попередній результат автоперевірки: '+finalSub.submission.autoScore.toFixed(2)+' / 7.00 балів (відкриті завдання до 5,00 б. перевіряє вчитель).';
    }

    function downloadBackup(){
      const payload=finalSub||buildSub();
      const safe=(payload.submission.fullName||'student').replace(/[^a-zA-Zа-яА-ЯіІїЇєЄ0-9_-]+/g,'_');
      const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a'); a.href=url; a.download='protokol_GO7_sem1_'+safe+'.json'; a.click();
      setTimeout(()=>URL.revokeObjectURL(url), 1000);
    }

    document.addEventListener('visibilitychange',()=>{ if(document.hidden && !document.getElementById('scrExam').classList.contains('hidden')){ st.integrity.tabSwitches++; save(); } });
    if(localStorage.getItem(KEY)) document.getElementById('btnResume').classList.remove('hidden');
  </script>
</body>
</html>`;
}
