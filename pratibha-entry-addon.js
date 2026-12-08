/* प्रतिभा पर्व – अंक प्रविष्टि ऐड-ऑन
   ✔ एक-एक बच्चे का डेटा सेव (Firebase)  ✔ हर अंक पर कैश (localStorage) में ऑटो-सेव
   ✔ मोबाइल फ्रेंडली "एक बच्चा" कार्ड व्यू
   उपयोग: मुख्य पेज में </body> से ठीक पहले, मुख्य <script> के बाद यह लाइन जोड़ें:
   <script src="pratibha-entry-addon.js"></script>
*/
(function () {
  const DRAFT_KEY = 'pp26_drafts';
  const MODE_KEY = 'pp26_entry_mode';
  const $ = id => document.getElementById(id);
  let curId = null;
  let mode = localStorage.getItem(MODE_KEY) || (window.innerWidth < 768 ? 'card' : 'table');

  const origRender = window.renderMarksEntryTable;
  const origLoad = window.loadStudentsFromFirebase;
  const origSaveAll = window.saveMarksToFirebase;

  // ---------- CSS ----------
  const css = document.createElement('style');
  css.textContent = `
  .pp-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
  .pp-seg{display:inline-flex;border:1px solid var(--primary);border-radius:8px;overflow:hidden}
  .pp-seg button{border:0;background:#fff;color:var(--primary);padding:8px 12px;font-weight:600;cursor:pointer}
  .pp-seg button.on{background:var(--primary);color:#fff}
  .pp-stu-head{background:var(--primary-light);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:10px}
  .pp-stu-head .nm{font-size:1.1rem;font-weight:700}
  .pp-stu-head .sub{font-size:.85rem;color:#475569}
  .pp-nav{display:grid;grid-template-columns:auto 1fr auto;gap:8px;margin-bottom:10px}
  .pp-nav select{padding:10px;border:1px solid #94a3b8;border-radius:8px;font-size:1rem;min-width:0}
  .pp-group{margin-bottom:12px}
  .pp-group h4{margin:0 0 6px;font-size:.88rem;padding:4px 10px;border-radius:6px;display:inline-block}
  .pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px}
  .pp-cell{display:flex;flex-direction:column;align-items:center;font-size:.72rem;color:#475569;font-weight:600}
  .pp-cell input{width:100%;height:46px;text-align:center;font-size:18px;font-weight:700;border:1px solid #94a3b8;border-radius:8px;margin-top:2px;background:#fff}
  .pp-cell input:focus{border-color:#1d4ed8;background:#eff6ff;outline:none}
  .pp-cell input.invalid{border-color:red;background:#fee2e2}
  .pp-absent{display:flex;align-items:center;gap:10px;padding:10px;border:1px dashed #dc2626;border-radius:8px;margin-bottom:12px;font-weight:600;color:#991b1b}
  .pp-absent input{width:22px;height:22px}
  .pp-bar{position:sticky;bottom:0;background:#fff;border-top:2px solid var(--primary);padding:10px;margin:12px -20px -18px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-radius:0 0 10px 10px;z-index:5}
  .pp-bar .tot{font-weight:700;flex:1 1 100%;font-size:1rem}
  .pp-bar .btn{flex:1;justify-content:center;min-height:46px;font-size:.95rem}
  .pp-toast{position:fixed;left:50%;bottom:78px;transform:translateX(-50%);background:#1e293b;color:#fff;padding:10px 16px;border-radius:24px;font-size:.88rem;z-index:99;opacity:0;pointer-events:none;transition:.25s;max-width:92vw;text-align:center}
  .pp-toast.show{opacity:1}.pp-toast.ok{background:#166534}.pp-toast.err{background:#991b1b}
  @media(max-width:768px){
    .navbar{padding:10px 12px}.navbar h1{font-size:1.05rem}.navbar p{display:none}
    .nav-tabs{flex-wrap:nowrap;overflow-x:auto;width:100%;padding-bottom:4px;-webkit-overflow-scrolling:touch}
    .nav-btn{white-space:nowrap;padding:8px 12px}
    .container{margin:10px auto;padding:0 8px}
    .card{padding:12px}.grid-4{grid-template-columns:1fr}
    .form-group input,.form-group select{font-size:16px;min-height:42px}
    .btn{min-height:44px;justify-content:center}
    .print-sheet,.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
    .result-card{padding:12px}
    .pp-bar{margin:12px -12px -12px}
    .pp-grid{grid-template-columns:repeat(4,1fr)}
  }
  @media print{.pp-toast,.pp-bar,#ppCardView{display:none!important}.print-sheet{overflow:visible!important}}
  `;
  document.head.appendChild(css);

  // ---------- DOM ----------
  const entry = $('sec-entry');
  const tableCard = entry.querySelector('.card');
  tableCard.id = 'ppTableCard';
  const cardView = document.createElement('div');
  cardView.id = 'ppCardView';
  entry.insertBefore(cardView, tableCard);
  const toastEl = document.createElement('div');
  toastEl.className = 'pp-toast';
  document.body.appendChild(toastEl);

  let toastT;
  function toast(msg, type) {
    toastEl.textContent = msg;
    toastEl.className = 'pp-toast show ' + (type || '');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // ---------- Cache (localStorage drafts) ----------
  function drafts() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'); } catch (e) { return {}; } }
  function putDraft(stu) {
    const d = drafts();
    d[stu.id] = { marks: stu.marks, ts: Date.now() };
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) {}
  }
  function clearDraft(id) {
    const d = drafts(); delete d[id];
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch (e) {}
  }
  let fullT;
  function autosave(stu) {
    putDraft(stu);
    clearTimeout(fullT);
    fullT = setTimeout(() => {
      try { localStorage.setItem('pratibha_parv_2026_data', JSON.stringify(studentsData)); } catch (e) {}
    }, 500);
  }
  function applyDrafts() {
    const d = drafts(); let n = 0;
    studentsData.forEach(s => {
      if (d[s.id] && d[s.id].marks) { s.marks = d[s.id].marks; ensureStudentMarks(s); n++; }
    });
    if (n) { refreshAllViews(); toast(n + ' बच्चों का बिना-सेव डेटा कैश से वापस मिला', 'ok'); }
  }

  window.loadStudentsFromFirebase = async function (silent) {
    await origLoad(silent);
    applyDrafts();
  };
  window.saveMarksToFirebase = async function () {
    await origSaveAll();
    if ($('statusBar').classList.contains('ok')) localStorage.removeItem(DRAFT_KEY);
    refreshAllViews();
  };

  // ---------- Table mode overrides (no full re-render on each mark) ----------
  window.updateMark = function (stuId, subId, qNum, input) {
    const stu = studentsData.find(s => s.id === stuId); if (!stu) return;
    ensureStudentMarks(stu);
    const maxM = getQuestionMaxMark(qNum);
    let v = input.value === '' ? null : Number(input.value);
    if (v !== null && (isNaN(v) || v < 0)) v = 0;
    if (v !== null && v > maxM) v = maxM;
    stu.marks[subId].qs[qNum] = v;
    input.value = v === null ? '' : v;
    autosave(stu);
    const tds = input.closest('tr').querySelectorAll('td');
    const t = getSubjectTotal(stu.marks[subId]), g = calculateGrade(t, 60);
    tds[tds.length - 2].textContent = t;
    tds[tds.length - 1].innerHTML = `<span class="badge ${gradeBadgeClass(g)}">${g}</span>`;
  };
  window.toggleAbsent = function (stuId, subId, isAbsent) {
    const stu = studentsData.find(s => s.id === stuId); if (!stu) return;
    ensureStudentMarks(stu);
    stu.marks[subId].absent = isAbsent;
    autosave(stu);
    origRender();
  };

  // ---------- Main render switch ----------
  window.renderMarksEntryTable = function () {
    if (mode === 'table') {
      tableCard.style.display = ''; cardView.style.display = 'none';
      origRender();
    } else {
      tableCard.style.display = 'none'; cardView.style.display = '';
      renderCard();
    }
  };

  function classList() {
    const cls = $('selectedClass').value;
    return studentsData.filter(s => String(s.class) === String(cls));
  }
  function curStu() { return studentsData.find(s => s.id === curId); }

  // ---------- Card (one student) view ----------
  function renderCard() {
    const list = classList();
    const subId = $('selectedSubject').value;
    if (!list.length) {
      cardView.innerHTML = '<div class="card" style="text-align:center;color:#64748b">इस कक्षा के कोई विद्यार्थी नहीं मिले।</div>';
      return;
    }
    if (!list.some(s => s.id === curId)) curId = list[0].id;
    const i = list.findIndex(s => s.id === curId);
    const stu = list[i];
    ensureStudentMarks(stu);
    const m = stu.marks[subId] || { qs: Array(27).fill(null), absent: false };
    const subs = getSubjectsForClass(stu.class);
    const subName = (subs.find(s => s.id === subId) || {}).name || '';
    const dr = drafts();
    const opts = list.map((s, k) => {
      const mk = s.marks && s.marks[subId];
      const filled = mk && (mk.absent || mk.qs.some(v => v !== null && v !== undefined));
      return `<option value="${esc(s.id)}" ${s.id === curId ? 'selected' : ''}>${k + 1}. ${esc(s.name)} ${dr[s.id] ? '●' : filled ? '✓' : ''}</option>`;
    }).join('');

    const groups = [[1, 10, 1, 'q-1', '#1e3a8a'], [11, 16, 2, 'q-2', '#166534'], [17, 22, 3, 'q-3', '#92400e'], [23, 26, 5, 'q-5', '#9d174d']];
    let qHtml = '';
    groups.forEach(([a, b, mx, c, col]) => {
      let cells = '';
      for (let q = a; q <= b; q++) {
        const v = m.qs[q];
        cells += `<label class="pp-cell">प्र.${q}<input type="number" inputmode="numeric" min="0" max="${mx}" step="1" data-q="${q}" data-max="${mx}"
          value="${v === null || v === undefined ? '' : v}" ${m.absent ? 'disabled' : ''}
          oninput="ppSetQ(this)" onkeydown="ppEnter(event,this)" onfocus="this.select()"></label>`;
      }
      qHtml += `<div class="pp-group"><h4 class="${c}" style="color:${col}">${mx} अंक वाले प्रश्न (${a}–${b})</h4><div class="pp-grid">${cells}</div></div>`;
    });

    cardView.innerHTML = `
    <div class="card">
      <div class="pp-toolbar">
        <div class="pp-seg"><button class="on" onclick="ppMode('card')">👤 एक बच्चा</button><button onclick="ppMode('table')">📋 पूरी तालिका</button></div>
        <span style="font-size:.8rem;color:#64748b">● = असेव &nbsp; ✓ = अंक भरे</span>
      </div>
      <div class="pp-nav">
        <button class="btn btn-outline" onclick="ppNav(-1)" ${i === 0 ? 'disabled' : ''}>⬅️</button>
        <select onchange="ppSelect(this.value)">${opts}</select>
        <button class="btn btn-outline" onclick="ppNav(1)" ${i === list.length - 1 ? 'disabled' : ''}>➡️</button>
      </div>
      <div class="pp-stu-head">
        <div class="nm">${esc(stu.name)}</div>
        <div class="sub">पिता: ${esc(stu.fatherName || '—')} · रोल: ${esc(String(stu.rollNo || '—'))} · कक्षा ${esc(stu.class)} · <b>${esc(subName)}</b> (${i + 1}/${list.length})</div>
      </div>
      <label class="pp-absent"><input type="checkbox" ${m.absent ? 'checked' : ''} onchange="ppAbsent(this.checked)"> इस विषय में अनुपस्थित</label>
      ${qHtml}
      <div class="pp-bar no-print">
        <div class="tot" id="ppTotal"></div>
        <button class="btn btn-success" id="ppSaveBtn" onclick="ppSaveOne(false)">💾 सेव करें</button>
        <button class="btn btn-primary" id="ppSaveNextBtn" onclick="ppSaveOne(true)">सेव + अगला ➡️</button>
      </div>
    </div>`;
    updateTotal();
  }

  function updateTotal() {
    const stu = curStu(), el = $('ppTotal'); if (!stu || !el) return;
    const m = stu.marks[$('selectedSubject').value];
    if (m.absent) { el.innerHTML = 'कुल: अनुपस्थित'; return; }
    const t = getSubjectTotal(m), g = calculateGrade(t, 60);
    el.innerHTML = `कुल: ${t} / 60 &nbsp; <span class="badge ${gradeBadgeClass(g)}">ग्रेड ${g}</span>`;
  }

  // ---------- Handlers ----------
  window.ppMode = function (m) {
    mode = m; localStorage.setItem(MODE_KEY, m);
    if (m === 'table') {
      tableCard.style.display = '';
      const tc = tableCard.querySelector('.card-title');
      if (tc && !$('ppBackBtn')) {
        const b = document.createElement('button');
        b.id = 'ppBackBtn'; b.className = 'btn btn-outline'; b.textContent = '👤 एक बच्चा व्यू';
        b.onclick = () => ppMode('card'); tc.appendChild(b);
      }
    }
    renderMarksEntryTable();
  };
  window.ppSelect = function (id) { curId = id; renderCard(); window.scrollTo({ top: cardView.offsetTop - 10, behavior: 'smooth' }); };
  window.ppNav = function (d) {
    const list = classList(); const i = list.findIndex(s => s.id === curId);
    const n = list[i + d]; if (n) ppSelect(n.id);
  };
  window.ppSetQ = function (input) {
    const stu = curStu(); if (!stu) return;
    const subId = $('selectedSubject').value, q = Number(input.dataset.q), mx = Number(input.dataset.max);
    let v = input.value === '' ? null : Number(input.value);
    if (v !== null && (isNaN(v) || v < 0)) v = 0;
    if (v !== null && v > mx) { v = mx; input.value = mx; input.classList.add('invalid'); setTimeout(() => input.classList.remove('invalid'), 600); }
    stu.marks[subId].qs[q] = v;
    autosave(stu);
    updateTotal();
    if (mx === 1 && v !== null && input.value.length >= 1) ppFocusNext(input); // 1-अंक वाले में अपने-आप अगले खाने पर
  };
  function ppFocusNext(input) {
    const all = [...cardView.querySelectorAll('.pp-cell input:not(:disabled)')];
    const n = all[all.indexOf(input) + 1]; if (n) n.focus();
  }
  window.ppEnter = function (e, input) { if (e.key === 'Enter') { e.preventDefault(); ppFocusNext(input); } };
  window.ppAbsent = function (checked) {
    const stu = curStu(); if (!stu) return;
    stu.marks[$('selectedSubject').value].absent = checked;
    autosave(stu); renderCard();
  };

  window.ppSaveOne = async function (goNext) {
    const stu = curStu(); if (!stu) return;
    putDraft(stu);
    try { localStorage.setItem('pratibha_parv_2026_data', JSON.stringify(studentsData)); } catch (e) {}
    if (typeof db === 'undefined') { toast('Firebase नहीं मिला — कैश में सुरक्षित है', 'err'); return; }
    const b1 = $('ppSaveBtn'), b2 = $('ppSaveNextBtn');
    b1.disabled = b2.disabled = true; b1.textContent = 'सेव हो रहा है...';
    let ok = false;
    try {
      const p = db.collection(marksCollection).doc(stu.id).set({
        studentId: stu.id, name: stu.name, class: stu.class,
        subjects: stu.marks, updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      await Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
      clearDraft(stu.id); ok = true;
      toast('✅ ' + stu.name + ' का डेटा सेव हो गया', 'ok');
    } catch (err) {
      toast(err.message === 'timeout' ? 'नेट धीमा/बंद है — कैश में सुरक्षित, नेट आने पर फिर सेव करें' : 'त्रुटि: ' + err.message, 'err');
    }
    if (ok && goNext) {
      const list = classList(), i = list.findIndex(s => s.id === curId);
      if (list[i + 1]) { ppSelect(list[i + 1].id); return; }
      toast('✅ यह अंतिम विद्यार्थी था', 'ok');
    }
    renderCard();
  };

  // पेज बंद/रीफ्रेश से पहले कैश पक्का करें
  window.addEventListener('beforeunload', () => {
    try { localStorage.setItem('pratibha_parv_2026_data', JSON.stringify(studentsData)); } catch (e) {}
  });

  // पहली बार रेंडर
  if (typeof studentsData !== 'undefined') renderMarksEntryTable();
})();
