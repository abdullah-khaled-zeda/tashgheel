/* خط التشغيل — الواجهة */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const E = window.TASHGHEEL;
  const LS = { key: 'tg.key', model: 'tg.model', plans: 'tg.plans' };
  const VERSION = '1.0';

  const QUESTIONS = [
    { field: 'shape', label: 'شكل القطعة إيه؟', options: [['plate', 'مسطحة / بلوك'], ['die', 'قالب (اسطمبة)'], ['round', 'مدورة (مخرطة)'], ['sheet', 'صاج'], ['unknown', 'مش متأكد']] },
    { field: 'material', label: 'المادة إيه؟', options: [['st37', 'ST37 حديد'], ['ck45', 'CK45'], ['k110', 'K110 (D2)'], ['hardened', 'مقسّى +45HRC'], ['stainless', 'ستانلس'], ['alu', 'ألومنيوم'], ['brass', 'نحاس'], ['carbide', 'كاربيد'], ['unknown', 'مش متأكد']] },
    { field: 'sharpCorners', label: 'فيه زاوية داخلية حادة؟', options: [['yes', 'أيوه حادة'], ['no', 'لأ مدورة'], ['unknown', 'مش عارف']] },
    { field: 'holes', label: 'فيه ثقوب أو تجاويف؟', options: [['none', 'مفيش'], ['holes', 'ثقوب'], ['pockets', 'تجاويف عميقة'], ['both', 'الاتنين'], ['unknown', 'مش عارف']] },
    { field: 'tolerance', label: 'أقصى دقة مطلوبة؟', options: [['loose', '±0.1 عادية'], ['medium', '±0.05 متوسطة'], ['tight', '±0.02 عالية'], ['verytight', '±0.01 أو أقل'], ['unknown', 'مش عارف']] },
    { field: 'finish', label: 'تشطيب السطح؟', options: [['rough', 'عادي'], ['normal', 'متوسط'], ['fine', 'ناعم Ra1.6'], ['unknown', 'مش عارف']] }
  ];
  const QTY = [[1, '١ قطعة'], [3, '٢–٥'], [10, '٦–٢٠'], [50, 'أكتر من ٢٠']];
  const ROUTE_LABEL = { wire: 'واير كت', mill: 'فريزة CNC', lathe: 'مخرطة', laser: 'ليزر', carbide: 'ألماظ + واير' };

  const state = { shape: '', material: '', sharpCorners: '', holes: '', tolerance: '', finish: '', qty: 1, dims: { a: '', b: '', t: '' }, desc: '', photo: null };

  /* ============ حفظ تلقائي للفورم ============ */
  const DRAFT = 'tg.draft';
  function saveDraft() {
    try {
      localStorage.setItem(DRAFT, JSON.stringify({
        shape: state.shape, material: state.material, sharpCorners: state.sharpCorners,
        holes: state.holes, tolerance: state.tolerance, finish: state.finish, qty: state.qty,
        dims: { a: $('#dim-a').value, b: $('#dim-b').value, t: $('#dim-t').value },
        desc: $('#desc').value
      }));
    } catch (e) { }
  }
  function clearDraft() { try { localStorage.removeItem(DRAFT); } catch (e) { } }
  function loadDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { d = null; }
    if (!d) return false;
    ['shape', 'material', 'sharpCorners', 'holes', 'tolerance', 'finish'].forEach(function (k) { if (d[k]) state[k] = d[k]; });
    if (d.qty) state.qty = d.qty;
    if (d.dims) {
      $('#dim-a').value = d.dims.a || '';
      $('#dim-b').value = d.dims.b || '';
      $('#dim-t').value = d.dims.t || '';
    }
    if (d.desc) $('#desc').value = d.desc;
    updateDimLabels(); syncChips();
    return true;
  }
  function resetForm() {
    ['shape', 'material', 'sharpCorners', 'holes', 'tolerance', 'finish'].forEach(function (k) { state[k] = ''; });
    state.qty = 1; state.dims = { a: '', b: '', t: '' }; state.desc = ''; state.photo = null;
    $('#dim-a').value = ''; $('#dim-b').value = ''; $('#dim-t').value = ''; $('#desc').value = '';
    const old = $('#needs-card'); if (old) old.remove();
    clearDraft(); updateDimLabels(); syncChips();
  }

  /* ============ الأسئلة ============ */
  function renderQuestions() {
    const host = $('#questions');
    host.innerHTML = QUESTIONS.map(q =>
      '<div class="q"><label>' + q.label + '</label><div class="chips" data-field="' + q.field + '">' +
      q.options.map(o => '<button type="button" class="chip" data-val="' + o[0] + '">' + o[1] + '</button>').join('') +
      '</div></div>').join('');
    $('#qty-chips').innerHTML = QTY.map(q => '<button type="button" class="chip" data-val="' + q[0] + '">' + q[1] + '</button>').join('');
    syncChips();
  }
  function syncChips() {
    $$('.chips[data-field]').forEach(box => {
      const f = box.dataset.field;
      $$('.chip', box).forEach(c => c.classList.toggle('on', String(state[f]) === c.dataset.val));
    });
    $$('#qty-chips .chip').forEach(c => c.classList.toggle('on', String(state.qty) === c.dataset.val));
  }
  document.addEventListener('click', function (e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const box = chip.closest('.chips');
    if (!box) return;
    if (box.id === 'qty-chips') { state.qty = parseInt(chip.dataset.val, 10) || 1; }
    else { const f = box.dataset.field; state[f] = chip.dataset.val; if (f === 'shape') updateDimLabels(); }
    syncChips();
    saveDraft();
  });

  function updateDimLabels() {
    const round = state.shape === 'round';
    $('#lbl-a').textContent = round ? 'القطر (مم)' : 'الطول (مم)';
    $('#lbl-b').parentElement.classList.toggle('hidden', round);
    $('#lbl-t').textContent = round ? 'الطول الكلي (مم)' : (state.shape === 'sheet' ? 'السماكة (مم)' : 'السماكة (مم)');
  }

  /* ============ الصورة ============ */
  $('#photo').addEventListener('change', function (ev) {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    shrink(f, 1100).then(dataUrl => {
      state.photo = dataUrl;
      $('#photo-preview').innerHTML = '<img src="' + dataUrl + '" alt="صورة القطعة">';
      const hasKey = !!localStorage.getItem(LS.key);
      $('#btn-read-photo').disabled = !hasKey;
      setStatus(hasKey ? 'الصورة جاهزة — اضغط «اقرأها بالـ AI» أو املأ البيانات بإيدك.' : 'الصورة اتضافت. عشان البرنامج يقراها لوحده، حط مفتاح Gemini من الإعدادات — أو املأ البيانات بإيدك.', '');
    }).catch(() => setStatus('الصورة مش قابلة للقراءة — جرّب صورة تانية.', 'err'));
  });

  function shrink(file, max) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }

  const AI_PROMPT = 'أنت مهندس تشغيل ورشة. حلّل صورة القطعة المعدنية دي واستخرج بيانات فعلية منها بس.\n' +
    'رد بـ JSON فقط بالشكل ده (بدون أي كلام تاني):\n' +
    '{"shape":"plate|die|round|sheet|unknown","material":"st37|ck45|k110|hardened|stainless|alu|brass|carbide|unknown",' +
    '"length_mm":null,"width_mm":null,"thickness_mm":null,"diameter_mm":null,"holes":false,"holes_count":null,' +
    '"pockets":false,"sharp_internal_corners":null,"tolerance_hint":"loose|medium|tight|verytight|unknown",' +
    '"notes":"سطر أو سطرين بالعربي","confidence":"high|medium|low","unknowns":["اللي مش واضح"]}\n' +
    'قواعد صارمة: ممنوع تخمّن رقم مش واضح — سيبه null وحطه في unknowns. لو الصورة مش قطعة معدنية، اكتب ده في notes وconfidence=low. ' +
    'الأبعاد بالمليمتر. لو في الصورة مسطرة أو رسمة بأبعاد، اقراها.';

  async function readPhoto() {
    const key = localStorage.getItem(LS.key);
    if (!key) { setStatus('محتاج مفتاح Gemini من الإعدادات الأول.', 'err'); return; }
    if (!state.photo) { setStatus('ارفع صورة الأول.', 'err'); return; }
    if (!navigator.onLine) { setStatus('مفيش نت — قراءة الصورة محتاجة نت. املأ البيانات بإيدك والخطة هتشتغل عادي أوفلاين.', 'err'); return; }
    const btn = $('#btn-read-photo');
    btn.disabled = true; setStatus('بقرا الصورة…', '');
    const mime = state.photo.slice(5, state.photo.indexOf(';'));
    const b64 = state.photo.split(',')[1];
    const custom = (localStorage.getItem(LS.model) || '').trim();
    const models = [custom, 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-2.5-flash-lite'].filter((v, i, a) => v && a.indexOf(v) === i);
    let lastErr = '';
    for (const m of models) {
      try {
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key), {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: AI_PROMPT }, { inline_data: { mime_type: mime, data: b64 } }] }],
            generationConfig: { temperature: 0.1, response_mime_type: 'application/json' }
          })
        });
        const j = await r.json();
        if (!r.ok) {
          lastErr = (j.error && j.error.message) || ('HTTP ' + r.status);
          if (r.status === 404 || /not found|not supported|no longer/i.test(lastErr)) continue;
          break;
        }
        const txt = (((j.candidates || [])[0] || {}).content || {}).parts?.map(p => p.text).join('') || '';
        const data = JSON.parse(txt.replace(/^```json\s*|```$/g, '').trim());
        applyAI(data);
        btn.disabled = false;
        return;
      } catch (err) { lastErr = err.message || String(err); }
    }
    setStatus('قراءة الصورة مشتغلتش: ' + lastErr + ' — املأ البيانات بإيدك والخطة هتطلع عادي.', 'err');
    btn.disabled = false;
  }

  function applyAI(d) {
    const map = { plate: 'plate', die: 'die', round: 'round', sheet: 'sheet' };
    if (map[d.shape]) state.shape = d.shape;
    if (d.material && d.material !== 'unknown') state.material = d.material;
    if (d.sharp_internal_corners === true) state.sharpCorners = 'yes';
    else if (d.sharp_internal_corners === false) state.sharpCorners = 'no';
    if (d.holes && d.pockets) state.holes = 'both';
    else if (d.holes) state.holes = 'holes';
    else if (d.pockets) state.holes = 'pockets';
    if (d.tolerance_hint && d.tolerance_hint !== 'unknown') state.tolerance = d.tolerance_hint;
    if (d.shape === 'round' && d.diameter_mm) { state.dims.a = d.diameter_mm; state.dims.t = d.length_mm || ''; }
    else { state.dims.a = d.length_mm || ''; state.dims.b = d.width_mm || ''; state.dims.t = d.thickness_mm || ''; }
    if (d.notes) { state.desc = d.notes; $('#desc').value = d.notes; }
    $('#dim-a').value = state.dims.a || ''; $('#dim-b').value = state.dims.b || ''; $('#dim-t').value = state.dims.t || '';
    updateDimLabels(); syncChips();
    const conf = { high: 'واضح', medium: 'متوسط', low: 'ضعيف' }[d.confidence] || '؟';
    const miss = (d.unknowns && d.unknowns.length) ? ' — مش واضح: ' + d.unknowns.join('، ') : '';
    setStatus('قريت من الصورة (ثقة ' + conf + '): ' + (d.notes || '') + miss + '. راجع الأرقام وعدّلها قبل التفصيص.', d.confidence === 'low' ? 'err' : 'ok');
  }
  function setStatus(t, cls) { const el = $('#photo-status'); el.textContent = t; el.className = 'status ' + (cls || ''); }

  /* ============ التفصيص ============ */
  let currentPlan = null;

  $('#btn-plan').addEventListener('click', function () {
    state.dims.a = $('#dim-a').value.trim();
    state.dims.b = $('#dim-b').value.trim();
    state.dims.t = $('#dim-t').value.trim();
    state.desc = $('#desc').value.trim();
    const res = E.plan({
      shape: state.shape, material: state.material, sharpCorners: state.sharpCorners,
      holes: state.holes, tolerance: state.tolerance, finish: state.finish,
      qty: state.qty, dims: state.dims, desc: state.desc
    });
    const old = $('#needs-card'); if (old) old.remove();
    if (!res.ok) { if (res.reject) renderReject(res); else renderNeeds(res); return; }
    currentPlan = res.plan;
    renderPlan(res.plan);
    showScreen('plan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  function renderNeeds(res) {
    const div = document.createElement('div');
    div.id = 'needs-card';
    div.className = 'card';
    div.style.borderColor = 'rgba(240,168,60,.45)';
    div.innerHTML = '<div class="card-h"><span class="step">!</span><h2>محتاج أعرف</h2></div>' +
      '<ul class="plist">' + res.needs.map(n => '<li>' + esc(n.label) + '</li>').join('') + '</ul>' +
      (res.canSay && res.canSay.length ? '<div class="why" style="margin-top:10px">' + res.canSay.map(esc).join('<br>') + '</div>' : '') +
      '<p class="small-note">مش هخمّن وأديك خطة غلط — كمّل الناقص وأنا أطلع الخطة كاملة.</p>';
    const host = $('#screen-new');
    host.insertBefore(div, host.firstChild);
    div.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderReject(res) {
    const old = $('#needs-card'); if (old) old.remove();
    const div = document.createElement('div');
    div.id = 'needs-card';
    div.className = 'card';
    div.style.borderColor = 'rgba(229,72,77,.55)';
    div.innerHTML = '<div class="card-h"><span class="step" style="background:#e5484d">!</span><h2>الأبعاد مش منطقية</h2></div>' +
      '<ul class="plist">' + (res.canSay || []).map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>' +
      '<p class="small-note">عدّل المقاس وأنا أطلع الخطة كاملة.</p>';
    const host = $('#screen-new');
    host.insertBefore(div, host.firstChild);
    div.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function renderPlan(p) {
    const route = ROUTE_LABEL[p.meta.route] || p.meta.route;
    let h = '';
    h += '<div class="plan-head">';
    h += '<h2>' + esc(p.title) + '</h2>';
    h += '<div class="sub">' + esc(p.meta.material) + ' · ' + esc(p.meta.dims) + '</div>';
    h += '<div class="badges">' +
      '<span class="badge amber">' + esc(route) + '</span>' +
      '<span class="badge">' + esc(p.meta.shape) + '</span>' +
      '<span class="badge">تفاوت ' + esc(p.meta.tol) + '</span>' +
      '<span class="badge">' + esc(p.meta.finish) + '</span>' +
      '<span class="badge">' + (p.totals.qty === 1 ? 'قطعة واحدة' : p.totals.qty + ' قطع') + '</span>' +
      '</div>';
    h += '<div class="totals">' +
      '<div class="tot"><b>' + esc(p.totals.hours) + '</b><span>الوقت التقديري الكلي</span></div>' +
      '<div class="tot"><b dir="ltr" style="text-align:right">' + E.fmt(p.totals.costMin) + '–' + E.fmt(p.totals.costMax) + ' ج</b><span>تكلفة تقديرية (مصنعية)</span></div>' +
      '<div class="tot"><b>' + p.ops.length + '</b><span>عمليات بالترتيب</span></div>' +
      '<div class="tot"><b>' + (p.totals.perPiece ? p.totals.perPiece + ' د' : esc(route)) + '</b><span>' + (p.totals.perPiece ? 'وقت القطعة الواحدة' : 'الماكينة الأساسية') + '</span></div>' +
      '</div>';
    h += '</div>';
    h += '<div class="why">' + esc(p.meta.routeWhy) + '</div>';

    h += '<div class="card-h" style="margin:18px 2px 2px"><span class="step">١</span><h2>العمليات بالترتيب</h2></div>';
    p.ops.forEach(function (o, i) {
      h += '<div class="op' + (i === 0 ? ' open' : '') + '">';
      h += '<div class="op-h"><div class="num">' + (i + 1) + '</div><div class="t"><b>' + esc(o.name) + '</b><span>' + esc(o.machine) + '</span></div>' +
        '<div class="mins">' + (o.minutes === 0 ? 'خارجي' : esc(E.hrs(o.minutes))) + '</div></div>';
      h += '<div class="op-b"><dl class="kv">' +
        '<dt>الآلة</dt><dd>' + esc(o.machine) + '</dd>' +
        '<dt>العدة</dt><dd>' + esc(o.tool) + '</dd>' +
        '<dt>نقطة الصفر</dt><dd>' + esc(o.zero) + '</dd>' +
        '<dt>التثبيت</dt><dd>' + esc(o.fixture) + '</dd></dl>';
      if (o.params && o.params.length) h += '<ul class="plist">' + o.params.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>';
      if (o.why) h += '<div class="why"><b>ليه كده: </b>' + esc(o.why) + '</div>';
      if (o.calc) h += '<div class="calc">الحساب: ' + esc(o.calc) + '</div>';
      h += '</div></div>';
    });

    if (p.warnings.length) {
      h += '<div class="card-h" style="margin:18px 2px 2px"><span class="step">٢</span><h2>تحذيرات هندسية</h2></div>';
      p.warnings.forEach(w => { h += '<div class="warn ' + w.level + '"><b>' + esc(w.title) + '</b>' + esc(w.text) + '</div>'; });
    }
    if (p.sequence.length) {
      h += '<div class="card-h" style="margin:18px 2px 2px"><span class="step">٣</span><h2>ترتيب يوفّر وقت</h2></div>';
      h += '<div class="card"><ul class="plist tips">' + p.sequence.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul></div>';
    }
    if (p.alternatives.length) {
      h += '<div class="card-h" style="margin:18px 2px 2px"><span class="step">٤</span><h2>فيه أكتر من احتمال</h2></div>';
      p.alternatives.forEach(a => {
        h += '<div class="alt"><b>' + esc(a.name) + '</b><div class="when">يفضّل لو: ' + esc(a.when) + '</div>' +
          '<div class="pc"><i>ميزته:</i> ' + esc(a.pros) + '</div><div class="pc"><i>عيبه:</i> ' + esc(a.cons) + '</div></div>';
      });
    }
    h += '<div class="card-h" style="margin:18px 2px 2px"><span class="step">٥</span><h2>التكلفة والوقت</h2></div>';
    h += '<div class="card"><dl class="kv">';
    p.ops.forEach(o => { if (o.minutes > 0) h += '<dt style="color:#c7d4e1">' + esc(o.name) + '</dt><dd>' + esc(E.hrs(o.minutes)) + '</dd>'; });
    h += '<dt style="color:var(--amber2);font-weight:800">الإجمالي</dt><dd style="color:var(--amber2);font-weight:800">' + esc(p.totals.hours) + ' — <span dir="ltr">' + E.fmt(p.totals.costMin) + '–' + E.fmt(p.totals.costMax) + '</span> جنيه</dd>';
    h += '</dl>';
    if (p.totals.perPieceCost) h += '<p class="small-note">القطعة الواحدة: ' + E.hrs(p.totals.perPiece) + ' — <span dir="ltr">' + E.fmt(p.totals.perPieceCost[0]) + '–' + E.fmt(p.totals.perPieceCost[1]) + '</span> جنيه مصنعية.</p>';
    h += '<p class="small-note">الأسعار دي مصنعية وقت الماكينة بس (معدلات ورش العاشر من رمضان: واير ١٥٠–٢٥٠ ج/ساعة). مش محسوب فيها الخامة ولا الحد الأدنى للفاتورة ولا الضريبة. راجعها على ماكينتك — كل الأرقام تقديرية.</p>';
    h += '</div>';

    if (p.assumed.length) {
      h += '<div class="card"><div class="card-h"><span class="step">؟</span><h2>افتراضاتي <small>— عدّلها لو مش صح</small></h2></div>' +
        '<ul class="plist">' + p.assumed.map(a => '<li>' + esc(a) + '</li>').join('') + '</ul></div>';
    }

    h += '<div class="row no-print" style="margin:14px 0 24px">' +
      '<button class="btn primary" id="btn-save">حفظ الخطة</button>' +
      '<button class="btn" id="btn-share">مشاركة</button>' +
      '<button class="btn ghost" id="btn-print">طباعة</button>' +
      '<button class="btn ghost" id="btn-again">خطة جديدة</button></div>';

    const host = $('#screen-plan');
    host.innerHTML = h;
    $$('.op-h', host).forEach(el => el.addEventListener('click', () => el.parentElement.classList.toggle('open')));
    $('#btn-save').addEventListener('click', () => savePlan(p));
    $('#btn-share').addEventListener('click', () => sharePlan(p));
    $('#btn-print').addEventListener('click', () => window.print());
    $('#btn-again').addEventListener('click', () => { resetForm(); showScreen('new'); window.scrollTo({ top: 0 }); });
  }

  /* ============ الحفظ والمشاركة ============ */
  function getPlans() { try { return JSON.parse(localStorage.getItem(LS.plans) || '[]'); } catch (e) { return []; } }
  function savePlan(p) {
    const list = getPlans().filter(x => x.id !== p.id);
    list.unshift({ id: p.id, title: p.title, date: p.date, plan: p });
    localStorage.setItem(LS.plans, JSON.stringify(list.slice(0, 60)));
    toast('اتحفظت — هتلاقيها في «المحفوظة»');
  }
  function sharePlan(p) {
    const t = E.toText(p);
    if (navigator.share) { navigator.share({ title: p.title, text: t }).catch(() => { }); return; }
    navigator.clipboard.writeText(t).then(() => toast('الخطة اتنسخت — الصقها في واتساب')).catch(() => toast('مش قادر أنسخ — استخدم «طباعة»'));
  }
  function toast(msg) {
    let t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);background:#f0a83c;color:#1a1206;' +
      'font-weight:800;font-size:13px;padding:11px 18px;border-radius:12px;z-index:50;box-shadow:0 8px 24px rgba(0,0,0,.4)';
    clearTimeout(t._h); t._h = setTimeout(() => t.remove(), 2600);
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const p = n => String(n).padStart(2, '0');
    const ar = t => String(t).replace(/[0-9]/g, x => '٠١٢٣٤٥٦٧٨٩'[+x]);
    return '<span dir="ltr">' + ar(p(d.getDate())) + '/' + ar(p(d.getMonth() + 1)) + '/' + ar(d.getFullYear()) + '</span>';
  }

  let undoState = null, undoEl = null;
  function hideUndo() { if (undoEl) { undoEl.remove(); undoEl = null; } undoState = null; }
  function showUndo(item, idx) {
    hideUndo();
    undoState = { item: item, idx: idx };
    const el = document.createElement('div');
    el.id = 'undo-bar';
    el.style.cssText = 'position:fixed;bottom:132px;left:50%;transform:translateX(-50%);background:#1d2733;color:#e8eef5;' +
      'border:1px solid #2c3a4a;font-size:13px;font-weight:700;padding:10px 12px;border-radius:12px;z-index:60;' +
      'display:flex;align-items:center;gap:12px;box-shadow:0 8px 24px rgba(0,0,0,.45)';
    el.innerHTML = '<span>اتمسحت الخطة</span>';
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'تراجع';
    b.style.cssText = 'background:#f0a83c;color:#1a1206;border:0;font-weight:800;font-size:13px;padding:7px 12px;' +
      'border-radius:9px;font-family:inherit';
    b.addEventListener('click', function () {
      if (!undoState) return;
      const list = getPlans();
      list.splice(Math.min(undoState.idx, list.length), 0, undoState.item);
      localStorage.setItem(LS.plans, JSON.stringify(list));
      hideUndo(); renderSaved(); toast('رجعت الخطة');
    });
    el.appendChild(b);
    document.body.appendChild(el);
    undoEl = el;
    setTimeout(function () { if (undoEl === el) hideUndo(); }, 8000);
  }

  function renderSaved() {
    const list = getPlans();
    const host = $('#saved-list');
    if (!list.length) { host.innerHTML = '<div class="empty">مفيش خطط محفوظة لسه.<br>فصّص قطعة واحفظها وهتلاقيها هنا — أوفلاين كمان.</div>'; return; }
    host.innerHTML = list.map(x =>
      '<div class="saved-item"><div class="t"><b>' + esc(x.title) + '</b><span>' + fmtDate(x.date) +
      ' · ' + esc(ROUTE_LABEL[x.plan.meta.route] || '') + ' · ' + esc(x.plan.totals.hours) + '</span></div>' +
      '<button class="btn sm" data-open="' + x.id + '">فتح</button>' +
      '<button class="btn sm ghost" data-del="' + x.id + '">حذف</button></div>').join('');
    $$('[data-open]', host).forEach(b => b.addEventListener('click', () => {
      const it = getPlans().find(x => x.id === b.dataset.open);
      if (it) { currentPlan = it.plan; renderPlan(it.plan); showScreen('plan'); window.scrollTo({ top: 0 }); }
    }));
    $$('[data-del]', host).forEach(b => b.addEventListener('click', () => {
      const row = b.closest('.saved-item');
      if (!row || row.querySelector('.del-confirm')) return;
      b.style.display = 'none';
      const box = document.createElement('span');
      box.className = 'del-confirm';
      box.style.cssText = 'display:flex;gap:6px';
      const yes = document.createElement('button');
      yes.type = 'button'; yes.className = 'btn sm'; yes.textContent = 'احذف';
      yes.style.cssText = 'background:#e5484d;color:#fff;border-color:#e5484d';
      const no = document.createElement('button');
      no.type = 'button'; no.className = 'btn sm ghost'; no.textContent = 'إلغاء';
      box.appendChild(yes); box.appendChild(no);
      row.appendChild(box);
      no.addEventListener('click', function () { box.remove(); b.style.display = ''; });
      yes.addEventListener('click', function () {
        const list = getPlans();
        const idx = list.findIndex(x => x.id === b.dataset.del);
        if (idx < 0) { renderSaved(); return; }
        const removed = list[idx];
        list.splice(idx, 1);
        localStorage.setItem(LS.plans, JSON.stringify(list));
        renderSaved();
        showUndo(removed, idx);
      });
    }));
  }

  /* ============ التنقل ============ */
  function showScreen(name) {
    ['new', 'plan', 'saved', 'settings'].forEach(n => $('#screen-' + n).classList.toggle('hidden', n !== name));
    $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === (name === 'plan' ? 'new' : name)));
    if (name === 'saved') renderSaved();
  }
  $$('.tabs button').forEach(b => b.addEventListener('click', () => showScreen(b.dataset.tab)));

  /* ============ الإعدادات ============ */
  function loadSettings() {
    const k = localStorage.getItem(LS.key) || '';
    $('#key-input').value = k ? '••••••••••••' + k.slice(-4) : '';
    $('#model-input').value = localStorage.getItem(LS.model) || '';
    $('#ver').textContent = VERSION;
    $('#btn-read-photo').disabled = !k;
  }
  $('#btn-save-key').addEventListener('click', () => {
    const v = $('#key-input').value.trim();
    if (v && v.indexOf('••') !== 0) localStorage.setItem(LS.key, v);
    const m = $('#model-input').value.trim();
    if (m) localStorage.setItem(LS.model, m); else localStorage.removeItem(LS.model);
    loadSettings();
    $('#key-status').textContent = localStorage.getItem(LS.key) ? 'المفتاح اتحفظ على جهازك.' : 'مفيش مفتاح محفوظ.';
    $('#key-status').className = 'status ok';
    $('#btn-read-photo').disabled = !localStorage.getItem(LS.key);
  });
  $('#btn-clear-key').addEventListener('click', () => {
    localStorage.removeItem(LS.key); localStorage.removeItem(LS.model); loadSettings();
    $('#key-status').textContent = 'المفتاح اتمسح.'; $('#key-status').className = 'status';
  });
  let resetArmed = false, resetTimer = null;
  $('#btn-reset').addEventListener('click', function (e) {
    const btn = e.currentTarget;
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    if (!resetArmed) {
      resetArmed = true;
      btn.textContent = 'متأكد؟ دوس تاني';
      btn.style.cssText = 'background:#e5484d;color:#fff;border-color:#e5484d';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        resetArmed = false;
        btn.textContent = btn.dataset.label;
        btn.style.cssText = '';
      }, 5000);
      return;
    }
    resetArmed = false;
    clearTimeout(resetTimer);
    btn.textContent = btn.dataset.label;
    btn.style.cssText = '';
    localStorage.removeItem(LS.plans); localStorage.removeItem(LS.key);
    localStorage.removeItem(LS.model); localStorage.removeItem(DRAFT);
    loadSettings(); renderSaved(); resetForm(); toast('اتمسح كله');
  });
  $('#btn-read-photo').addEventListener('click', readPhoto);

  /* ============ تشغيل ============ */
  renderQuestions(); updateDimLabels(); loadSettings(); renderSaved();
  ['#dim-a', '#dim-b', '#dim-t', '#desc'].forEach(function (sel) {
    const el = $(sel);
    if (el) el.addEventListener('input', saveDraft);
  });
  loadDraft();
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { }));
  }
})();
