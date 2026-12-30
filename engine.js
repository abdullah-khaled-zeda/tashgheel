/* خط التشغيل — محرك القواعد الثابت (deterministic، يشتغل أوفلاين ١٠٠٪)
   كل الأرقام تقديرية ومبنية على معدلات شغل ورش العاشر من رمضان.
   مفيش أي تخمين مخفي: كل رقم بيتحسب من مدخلات المستخدم أو من جدول مكتوب هنا. */
(function (global) {
  'use strict';

  /* ============ جداول المواد ============ */
  const MAT = {
    st37:     { name: 'ST37 — حديد عادي', short: 'ST37', mrr: 22, wire: 45, laser: 1.0, hardenable: false, hrc: '', note: 'حديد منخفض الكربون، سهل التشغيل واللحام، بيتلوي مع الحرارة.' },
    ck45:     { name: 'CK45 — صلب كربوني', short: 'CK45', mrr: 18, wire: 42, laser: 0.85, hardenable: true, hrc: '50–58 HRC', note: 'صلب كربوني متوسط، بيتصلّد ويوصل ٥٠–٥٨ HRC.' },
    k110:     { name: 'K110 — صلب اسطمبات (D2)', short: 'K110', mrr: 12, wire: 32, laser: 0.7, hardenable: true, hrc: '58–62 HRC', note: 'صلب اسطمبات، بيتصلّد ٥٨–٦٢ HRC، ومقاومة عالية للتآكل.' },
    hardened: { name: 'صلب مقسّى (أكبر من 45 HRC)', short: 'مقسّى', mrr: 0, wire: 30, laser: 0.6, hardenable: true, hrc: 'مقسّى بالفعل' },
    stainless:{ name: 'ستانلس ستيل', short: 'ستانلس', mrr: 9, wire: 26, laser: 0.6, hardenable: false, hrc: '' },
    alu:      { name: 'ألومنيوم', short: 'ألومنيوم', mrr: 55, wire: 60, laser: 0.75, hardenable: false, hrc: '' },
    brass:    { name: 'نحاس / برونز', short: 'نحاس', mrr: 40, wire: 55, laser: 0.7, hardenable: false, hrc: '' },
    carbide:  { name: 'تنجستن كاربيد', short: 'كاربيد', mrr: 0, wire: 14, laser: 0, hardenable: false, hrc: 'صلد جداً' },
    unknown:  { name: 'مش متأكد', short: '؟', mrr: 0, wire: 0, laser: 0, hardenable: false, hrc: '' }
  };

  const SHAPE = {
    plate: { name: 'قطعة مسطحة / بلوك', short: 'بلوك' },
    die:   { name: 'قالب / اسطمبة', short: 'اسطمبة' },
    round: { name: 'قطعة مدورة (مخرطة)', short: 'مدورة' },
    sheet: { name: 'صاج', short: 'صاج' },
    unknown: { name: 'مش متأكد', short: '؟' }
  };

  const TOL = {
    loose:     { name: 'تفاوت عادي ±0.1 مم', v: 0.1,  short: '±0.1' },
    medium:    { name: 'متوسطة ±0.05 مم', v: 0.05, short: '±0.05' },
    tight:     { name: 'عالية ±0.02 مم', v: 0.02, short: '±0.02' },
    verytight: { name: 'عالية جداً ±0.01 أو أقل', v: 0.01, short: '±0.01' },
    unknown:   { name: 'مش متأكد', v: 0.05, short: '؟' }
  };

  const FINISH = {
    rough:  { name: 'عادي (خشن)', ra: 6.3 },
    normal: { name: 'متوسط', ra: 3.2 },
    fine:   { name: 'ناعم (Ra 1.6 أو أحسن)', ra: 1.6 },
    unknown:{ name: 'مش متأكد', ra: 3.2 }
  };

  /* معدلات الساعة بالجنيه — تقديرية لورش العاشر من رمضان */
  const RATE = {
    saw:    [60, 100],
    cnc:    [150, 250],
    wire:   [150, 250],
    lathe:  [100, 160],
    laser:  [150, 250],
    drill:  [80, 140],
    grind:  [100, 160],
    sinker: [200, 300],
    bench:  [60, 100],
    prep:   [70, 110],
    ht:     [0, 0]
  };

  const MACHINE = {
    saw: 'منشار باند (Band Saw)',
    cnc: 'فريزة CNC ٣ محاور (VMC)',
    wire: 'واير كت (Wire EDM)',
    lathe: 'مخرطة (Lathe)',
    laser: 'ليزر (Fiber Laser)',
    drill: 'دريل (Radial Drill)',
    grind: 'تجليخ سطحي (Surface Grinder)',
    sinker: 'EDM غاطس (Sinker EDM)',
    bench: 'ترابيزة التشطيب (Bench)',
    ht: 'فرن معالجة حرارية (Heat Treatment)'
  };

  /* ============ أدوات مساعدة ============ */
  const n1 = (x) => Math.round(x * 10) / 10;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const fmt = (x) => (Math.round(x * 100) / 100).toLocaleString('en-US');

  function hrs(min) {
    const t = Math.round(min);
    const h = Math.floor(t / 60), m = t % 60;
    if (h === 0) return m + ' دقيقة';
    if (m === 0) return h + ' ساعة';
    return h + 'س ' + m + 'د';
  }

  function op(o) {
    return {
      name: o.name, machine: o.machine, tool: o.tool || 'مش محدد', zero: o.zero || 'مش محدد',
      fixture: o.fixture || 'مش محدد', params: o.params || [], minutes: o.minutes === 0 ? 0 : Math.max(1, o.minutes),
      why: o.why || '', calc: o.calc || '', optional: !!o.optional, key: o.key || '', setup: (o.setup === undefined ? null : o.setup)
    };
  }

  /* ============ هندسة القطعة ============ */
  function geometry(input) {
    const d = input.dims || {};
    const a = num(d.a), b = num(d.b), t = num(d.t);
    const shape = input.shape;
    const g = { a: a, b: b, t: t, has: !!(a && t) };
    if (shape === 'round') {
      g.dia = a; g.len = t; g.perimeter = a ? Math.PI * a : 0; g.cutLen = g.perimeter;
      g.area = g.perimeter * (t || 0);           /* مساحة القص للواير (مم²) */
      g.bboxVol = a && t ? Math.PI * a * a / 4 * t : 0;
    } else if (shape === 'sheet') {
      g.perimeter = (a && b) ? 2 * (a + b) : 0; g.cutLen = g.perimeter;
      g.area = g.perimeter * (t || 0);
      g.bboxVol = (a && b && t) ? a * b * t : 0;
    } else {
      g.perimeter = (a && b) ? 2 * (a + b) : 0; g.cutLen = g.perimeter;
      g.area = g.perimeter * (t || 0);
      g.bboxVol = (a && b && t) ? a * b * t : 0;
    }
    return g;
  }
  function num(v) { const x = parseFloat(v); return isFinite(x) && x > 0 ? x : 0; }

  /* زمن الواير: قص خشن + تمريرات تشطيب */
  function wireTime(g, mat, tol, finish, extraFeatures) {
    const rate = mat.wire || 30;                       /* مم²/دقيقة */
    const A = g.area;                                   /* مم² */
    let passes = 1;
    if (tol.v <= 0.05) passes = 2;                      /* خشن + تمريرة */
    if (tol.v <= 0.02) passes = 3;                      /* خشن + ٢ */
    if (tol.v <= 0.01) passes = 4;                      /* خشن + ٣ */
    if (finish.ra <= 1.6 && passes < 3) passes = 3;
    const rough = A / rate;
    const skim = (passes - 1) * (A / (rate * 2.2));
    const setup = 20 + Math.max(0, (extraFeatures || 1) - 1) * 6;
    const total = rough + skim + setup;
    const calc = 'مساحة القص = طول القص ' + fmt(g.cutLen) + ' مم × السماكة ' + fmt(g.t) +
      ' مم = ' + fmt(A) + ' مم². القص الخشن ' + fmt(A) + ' ÷ ' + rate + ' مم²/د = ' + fmt(rough) +
      ' د. ' + (passes - 1) + ' تمريرة تشطيب = ' + fmt(skim) + ' د. تحضير وتصفير ' + setup + ' د.';
    return { minutes: total, passes: passes, calc: calc, rate: rate, setup: setup };
  }

  /* زمن التفريز */
  function millTime(g, mat, tol, finish, kind) {
    const mrr = mat.mrr || 18;                          /* سم³/دقيقة */
    const volFrac = kind === 'die' ? 0.15 : (kind === 'pocket' ? 0.30 : 0.08);
    const volCm3 = (g.bboxVol || 0) / 1000 * volFrac;   /* سم³ */
    const face = 6 + ((g.a || 0) * (g.b || 0)) / 6000;  /* دقيقة لكل وش */
    const rough = volCm3 > 0 ? volCm3 / mrr : 0;
    const steps = Math.max(1, Math.ceil((g.t || 10) / 5));
    const finishMin = g.perimeter > 0 ? (g.perimeter / 400) * steps : 0;
    const setup = 20;
    const total = setup + face * 2 + rough + finishMin;
    const calc = 'تحضير ' + setup + ' د + تسوية الوشين ' + fmt(face * 2) + ' د + تخشين ' +
      fmt(volCm3) + ' سم³ ÷ ' + mrr + ' سم³/د = ' + fmt(rough) + ' د + تشطيب ' + steps +
      ' خطوة × ' + fmt(g.perimeter) + ' مم = ' + fmt(finishMin) + ' د.';
    return { minutes: total, calc: calc, volCm3: volCm3, face: face, setup: setup };
  }

  /* زمن المخرطة */
  function latheTime(g, mat, tol) {
    const D = g.dia || 40, L = g.len || 50;
    const rpm = mat.mrr >= 40 ? 1400 : 800;
    const feed = 0.25;                                    /* مم/لفة */
    const speed = rpm * feed;                             /* مم/دقيقة */
    const passTime = L / speed;
    const passes = Math.max(2, Math.ceil((D * 0.06) / 2)); /* تخشين ٢مم لكل تمريرة من زيادة ٦٪ */
    const rough = passes * passTime;
    const finPasses = tol.v <= 0.02 ? 3 : 2;
    const finishMin = finPasses * (L / (speed * 0.6));
    const setup = 18;
    const total = setup + rough + finishMin;
    const calc = 'سرعة القطع ' + rpm + ' لفة/د × تغذية ' + feed + ' = ' + fmt(speed) +
      ' مم/د. ' + passes + ' تمريرة تخشين × ' + fmt(passTime) + ' د + ' + finPasses +
      ' تمريرة تشطيب + تحضير ' + setup + ' د.';
    return { minutes: total, calc: calc, rpm: rpm, feed: feed, passes: passes, setup: setup };
  }

  /* زمن الليزر */
  function laserTime(g, mat, tol) {
    const t = g.t || 2;
    const base = mat.laser || 1;
    let sp = t <= 1 ? 4 : t <= 2 ? 2.5 : t <= 3 ? 1.8 : t <= 4 ? 1.2 : t <= 5 ? 0.9 : t <= 6 ? 0.7 : t <= 8 ? 0.5 : t <= 10 ? 0.35 : 0.2;
    sp = sp * base;                                       /* متر/دقيقة */
    const lenM = (g.cutLen || 0) / 1000;
    const cut = sp > 0 ? lenM / sp : 0;
    const setup = 15;
    const total = setup + cut;
    const calc = 'طول القص ' + fmt(g.cutLen) + ' مم = ' + fmt(lenM) + ' م ÷ سرعة ' + fmt(sp) +
      ' م/د = ' + fmt(cut) + ' د + تحضير ' + setup + ' د.';
    return { minutes: total, calc: calc, speed: sp, setup: setup };
  }

  /* ============ مسارات التشغيل ============ */
  function sawOp(g, extra) {
    return op({
      key: 'saw', setup: 3, name: 'قص السدادة من المخزون', machine: MACHINE.saw,
      tool: 'منشار باند + مسطرة وزاوية',
      params: ['زيادة ١٫٥–٢ مم على كل بعد', 'زيادة ٠٫٣–٠٫٥ مم في السماكة'],
      minutes: 8 + (g.bboxVol ? g.bboxVol / 60000 : 2),
      why: 'الزيادة بتتاكل في التفريز والتجليخ، وبتعوّض أي انحناء من المعالجة الحرارية.',
      calc: 'قص + تجهيز ≈ ٨ دقايق + وقت حسب حجم السدادة.'
    });
  }

  function faceOp(g, mat) {
    const f = 6 + ((g.a || 0) * (g.b || 0)) / 6000;
    const rpm = mat.mrr >= 40 ? 4000 : 1200;
    return op({
      key: 'cnc', setup: 8, name: 'تفريز الوشين وتربيع القطعة', machine: MACHINE.cnc,
      tool: 'فريزة وش (Face Mill) قطر ٦٣ مم — كربيد',
      zero: 'من الزاوية اليسرى اللي تحت (Datum X0 Y0)',
      fixture: 'فايس (Vice) أو كلابات على الطربيزة',
      params: ['سرعة ' + rpm + ' لفة/د', 'تغذية ٤٠٠–٦٠٠ مم/د', 'عمق قطع ٠٫٥ مم لكل مشوار'],
      minutes: f * 2 + 8,
      why: 'الوشين لازم يبقوا متوازيين — عليهم بيتقفل التصفير والقياس، والواير بيقطع من وش مستوي.',
      calc: 'وشين × ' + fmt(f) + ' د + تحضير ٨ د.'
    });
  }

  function wireOp(g, mat, tol, finish, ctx) {
    const w = wireTime(g, mat, tol, finish, ctx.wireFeatures || 1);
    const roughA = tol.v <= 0.01 ? '٦–٧ أمبير / ٨–١٠ مايكروثانية' : '٨–١٠ أمبير / ١٠–١٢ مايكروثانية';
    const skimA = '١–٢ أمبير / ١–٢ مايكروثانية';
    return op({
      key: 'wire', setup: w.setup, name: 'واير كت (قص البروفايل)', machine: MACHINE.wire,
      tool: 'سلك موليبدينوم ٠٫١٨ مم',
      zero: 'زاوية السدادة المجلوخة X0 Y0، وZ0 على الوش العلوي',
      fixture: 'كلابات على الطرفين + دعم تحت القطعة (ما تعلقش من غير سند)',
      params: [
        'القص الخشن: ' + roughA + ' — شد سلك ١٠–١٢ نيوتن — فلاشينج ١ بار',
        'التشطيب: ' + skimA + ' — ' + (w.passes - 1) + ' تمريرة',
        'إزاحة التشطيب ٠٫٠٣–٠٫٠٥ مم للتمريرة الأولى',
        'القطر النهائي بيتقاس بعد آخر تمريرة، مش بعد الخشن'
      ],
      minutes: w.minutes,
      why: 'الواير هو الوحيد اللي بيعمل زاوية داخلية حادة بالظبط، وبيقطع بعد التصليد من غير ما يأثر على صلادة القطعة.',
      calc: w.calc
    });
  }

  function grindOp(g, afterHT) {
    const per = 10 + (g.a || 100) / 25 + (g.b || 100) / 25;
    return op({
      key: 'grind', setup: 6, name: afterHT ? 'تجليخ سطحي بعد المعالجة الحرارية' : 'تجليخ سطحي للوشين',
      machine: MACHINE.grind, tool: 'حجر تجليخ + مغناطيس (Magnetic Chuck)',
      zero: 'من الوش المجلوخ نفسه — بيتصفّر عليه الواير',
      fixture: 'ظرف مغناطيسي',
      params: ['عمق ٠٫٠١–٠٫٠٢ مم لكل مشوار', 'تبريد كامل', 'خلّي ٠٫٠٥ مم للتشطيب النهائي'],
      minutes: per * 2,
      why: afterHT
        ? 'بعد التصليد القطعة بتتلوي شوية — التجليخ بيرجّع الوشين متوازيين ±٠٫٠٠٥ مم، وده أساس دقة الواير.'
        : 'الوشين المتوازيين بيمنعوا ميل السلك، وميل السلك بيعمل تفاوت في القطر على طول القطعة.',
      calc: 'وشين × ' + fmt(per) + ' د.'
    });
  }

  function htOp(mat) {
    return op({
      key: 'ht', name: 'معالجة حرارية: تصليد + مراجعة (Hardening & Tempering)', machine: MACHINE.ht,
      tool: 'فرن + وسط تبريد',
      params: [mat.hrc ? 'الهدف ' + mat.hrc : 'حسب نوع الصلب', 'مراجعة (Tempering) بعد التصليد لتقليل الهشاشة', 'خلي زيادة ٠٫٢–٠٫٣ مم في السماكة للانحناء'],
      minutes: 0,
      why: 'لو القطعة هتشتغل اسطمبة، لازم تتصلّد قبل القص بالواير — وبعد التصليد مفيش تفريز ولا دريل.',
      calc: 'وقتها مش محسوب في إجمالي الورشة (بتتعمل في فرن، عادة يوم).'
    });
  }

  function drillStartOp(g, mat, hardened) {
    const holes = 1;
    return op({
      key: 'drill', setup: hardened ? 15 : 5, name: 'ثقب بداية الواير (Start Hole)', machine: hardened ? MACHINE.sinker : MACHINE.drill,
      tool: hardened ? 'قطب نحاس + ماسورة (EDM صغير)' : 'بنت قطر ١–١٫٥ مم كربيد',
      zero: 'من نفس زاوية التصفير',
      fixture: 'فايس أو كلابات',
      params: ['قطر ١–١٫٥ مم', 'مكانه جوه المسار اللي هيتقطع (مش على الخط)', '١–٢ مم جوه حدود القص'],
      minutes: hardened ? 25 : 8,
      why: 'السلك لازم يدخل القطعة من فتحة. لو القطعة اتصلّدت قبل كده، الثقب بيتعمل بـ EDM صغير مش بنطة.',
      calc: hardened ? 'EDM صغير: تحضير + ثقب ≈ ٢٥ د.' : 'دريل: تحضير ٥ د + ثقب ≈ ٣ د.'
    });
  }

  function sinkerOp(g, why) {
    return op({
      key: 'sinker', setup: 30, name: 'EDM غاطس (تجاويف عمياء / زوايا حادة في القاع)', machine: MACHINE.sinker,
      tool: 'قطب نحاس أو جرافيت بشكل التجويف',
      zero: 'من الزاوية والوش العلوي',
      fixture: 'كلابات + تصفير على القطب',
      params: ['خشن ٢٠–٣٠ أمبير ثم تشطيب ٤–٦ أمبير', 'غسيل قوي للرايش', 'احسب تاكل القطب (٠٫١–٠٫٣ مم)'],
      minutes: 45 + (g.bboxVol ? g.bboxVol / 40000 : 0),
      why: why || 'الواير بيقطع مسار مفتوح بس. التجويف اللي ليه قاع مسدود أو زاوية حادة في القاع بيتعمل بـ EDM غاطس.',
      calc: 'تحضير وتصفير ٣٠ د + قص ≈ ١٥–٦٠ د حسب مساحة التجويف.'
    });
  }

  function benchOp(g, tol) {
    return op({
      key: 'bench', setup: 0, name: 'تشطيب الحواف والقياس', machine: MACHINE.bench,
      tool: 'مبارد ناعمة / حجر شوكة + ميكرومتر + قدمة',
      params: ['إزالة الشوكة من غير ما تدوّر الحرف', 'قياس في نفس درجة حرارة الورشة', tol.v <= 0.02 ? 'قياس بميكرومتر أو CMM — مش قدمة' : 'قياس بالقدمة كافي'],
      minutes: 6,
      why: 'الشوكة بتخلي القطعة تبان أكبر من مقاسها، والقياس في درجة حرارة مختلفة بيقرا غلط.',
      calc: '٦ دقايق للقطعة الواحدة.'
    });
  }

  /* ---------- المسار ١: واير كت (اسطمبات / زوايا حادة / تفاوت ضيق / مقسّى) ---------- */
  function routeWire(input, g, mat, tol, finish, ctx) {
    const ops = [sawOp(g), faceOp(g, mat)];
    if (input.holes === 'holes' || input.holes === 'both' || input.holes === 'pockets') {
      ops.push(op({
        key: 'cnc', setup: 10, name: 'تفريز وفتح الثقوب اللي مش محتاجة دقة الواير', machine: MACHINE.cnc,
        tool: 'بنت مركز (Spot Drill) + بنط كربيد + فريزة ٦ مم',
        zero: 'نفس زاوية التصفير',
        fixture: 'فايس',
        params: ['فتحات المسامير قبل التصليد', 'خلّي ٠٫٢ مم زيادة في الأقطار الحرجة', 'دريل على مراحل لو العمق أكبر من ٤× القطر'],
        minutes: 20 + (input.holes === 'both' ? 20 : 0),
        why: 'كل ثقب يتعمل قبل التصليد — بعد التصليد البنطة مش هتخش ومش هتقطع.',
        calc: 'تحضير ١٠ د + ثقوب ≈ ١٠–٣٠ د.'
      }));
    }
    if (mat.hardenable && input.material !== 'hardened') {
      ops.push(drillStartOp(g, mat, false));
      ops.push(htOp(mat));
      ops.push(grindOp(g, true));
    } else if (input.material === 'hardened') {
      ops.push(drillStartOp(g, mat, true));
      ops.push(grindOp(g, false));
    } else {
      ops.push(grindOp(g, false));
    }
    ops.push(wireOp(g, mat, tol, finish, ctx));
    if (input.holes === 'pockets' || input.holes === 'both') {
      ops.push(sinkerOp(g));
    }
    if (finish.ra <= 1.6) {
      ops.push(op({
        key: 'bench', setup: 0, name: 'تشطيب سطحي للفتحة (Polishing)', machine: MACHINE.bench,
        tool: 'حجر ناعم / معجون تلميع',
        params: ['اتجاه واحد — مش دوائر', 'من غير ما تدوّر الحرف'],
        minutes: 10,
        why: 'لو السطح لازم يبقى ناعم، التلميع بيمشي في اتجاه واحد عشان ما يعملش خطوط متقاطعة.',
        calc: '١٠ دقايق للقطعة.'
      }));
    }
    ops.push(benchOp(g, tol));
    return ops;
  }

  /* ---------- المسار ٢: فريزة CNC ---------- */
  function routeMill(input, g, mat, tol, finish, ctx) {
    const m = millTime(g, mat, tol, finish, input.shape === 'die' ? 'die' : 'plate');
    const rpm = mat.mrr >= 40 ? 9000 : 2800;
    const feed = mat.mrr >= 40 ? 1800 : 700;
    const ops = [sawOp(g), faceOp(g, mat)];
    ops.push(op({
      key: 'cnc', setup: 8, name: 'تفريز تخشين (Roughing)', machine: MACHINE.cnc,
      tool: 'فريزة ١٢ مم كربيد ٤ أسنان',
      zero: 'من الزاوية، والتصفير على الوش العلوي',
      fixture: 'فايس أو كلابات + دعامة تحت القطعة',
      params: ['سرعة ' + rpm + ' لفة/د', 'تغذية ' + feed + ' مم/د', 'عمق قطع ٠٫٥–١ مم', 'خلّي ٠٫٣ مم للتشطيب'],
      minutes: m.minutes * 0.6,
      why: 'التخشين بيشيل أغلب المعدن بسرعة، وبيسب زيادة صغيرة للتشطيب عشان المقاس يطلع مظبوط.',
      calc: m.calc
    }));
    ops.push(op({
      key: 'cnc', setup: 2, name: 'تفريز تشطيب (Finishing)', machine: MACHINE.cnc,
      tool: 'فريزة ٦ مم ثم ٤ مم كربيد (٢ ماسة)',
      zero: 'نفس التصفير — ما تعيدش التصفير بين التخشين والتشطيب',
      fixture: 'نفس التثبيت',
      params: ['سرعة ' + Math.round(rpm * 1.2) + ' لفة/د', 'تغذية ' + Math.round(feed * 0.6) + ' مم/د', 'عمق ٠٫٢ مم', 'مشوار تشطيب واحد على الجنب'],
      minutes: m.minutes * 0.4,
      why: 'التشطيب على نفس التثبيت بيمنع أي فرق بين وش ووش — لو فكيت وأعدت التثبيت هتخسر ٠٫٠٢–٠٫٠٥ مم.',
      calc: '٤٠٪ من زمن التفريز الكلي.'
    }));
    if (input.holes === 'holes' || input.holes === 'both' || input.holes === 'pockets') {
      ops.push(op({
        key: 'drill', setup: 8, name: 'دريل وفتح الثقوب', machine: MACHINE.drill,
        tool: 'بنت مركز + بنط كربيد + بنطة توسيع',
        zero: 'نفس التصفير',
        fixture: 'فايس',
        params: ['دريل على مراحل (Peck) لو العمق أكبر من ٤× القطر', 'تبريد مستمر', 'افتح بقطر أصغر ثم وسّع لو التفاوت ضيق'],
        minutes: 15,
        why: 'البنطة بتحرف لو نزلت مرة واحدة في ثقب عميق — النزول على مراحل بيمنع الانحراف.',
        calc: 'تحضير + ثقوب ≈ ١٥ د.'
      }));
    }
    if (mat.hardenable && tol.v <= 0.05) {
      ops.push(op({
        key: 'bench', name: 'ملاحظة: لو القطعة هتتصّلد', machine: MACHINE.ht,
        tool: '—',
        params: ['كل التفريز والدريل لازم يخلص قبل التصليد', 'بعد التصليد محتاج تجليخ + واير للبروفايل'],
        minutes: 0, optional: true,
        why: 'الفريزة مش بتقطع صلب مقسّى ٥٨ HRC — لو القطعة هتتصّلد، البروفايل النهائي يتعمل واير.',
        calc: '—'
      }));
    }
    ops.push(benchOp(g, tol));
    return ops;
  }

  /* ---------- المسار ٣: مخرطة ---------- */
  function routeLathe(input, g, mat, tol, finish, ctx) {
    const l = latheTime(g, mat, tol);
    const ops = [op({
      key: 'saw', name: 'قص الخامة', machine: MACHINE.saw,
      tool: 'منشار باند',
      params: ['خلي ٢–٣ مم زيادة في الطول'],
      minutes: 6 + (g.dia || 40) / 20,
      why: 'الزيادة بتتاكل في وش المخرطة والسنترة.',
      calc: 'قص + تجهيز.'
    })];
    ops.push(op({
      key: 'lathe', setup: 12, name: 'وش + سنترة (Facing & Center Drilling)', machine: MACHINE.lathe,
      tool: 'قلم وش + بنطة سنترة',
      zero: 'Z0 على الوش بعد القص',
      fixture: 'ظرف ٣ فكوك (3-Jaw Chuck)',
      params: ['سرعة ' + l.rpm + ' لفة/د', 'تغذية ٠٫١ مم/لفة للوش'],
      minutes: 12,
      why: 'السنترة بتحدد محور الدوران — من غيرها القطعة بتلف مش مظبوطة والقطر بيطلع بيضاوي.',
      calc: 'تحضير + وش + سنترة ≈ ١٢ د.'
    }));
    ops.push(op({
      key: 'lathe', setup: 0, name: 'تخشين الأقطار (Rough Turning)', machine: MACHINE.lathe,
      tool: 'قلم تخشين كربيد',
      zero: 'نفس الظرف',
      fixture: 'ظرف + سنترة',
      params: ['سرعة ' + l.rpm + ' لفة/د', 'تغذية ٠٫٢٥ مم/لفة', 'عمق ٢ مم لكل تمريرة', l.passes + ' تمريرة', 'خلّي ٠٫٣ مم للتشطيب'],
      minutes: l.minutes * 0.6,
      why: 'التخشين بيشيل الزيادة بسرعة، والتشطيب لوحده هو اللي بيحدد المقاس.',
      calc: l.calc
    }));
    ops.push(op({
      key: 'lathe', setup: 0, name: 'تشطيب الأقطار' + (finish.ra <= 1.6 ? ' + خيوط/مجاري' : ''), machine: MACHINE.lathe,
      tool: 'قلم تشطيب + قلم خيوط لو مطلوب',
      zero: 'نفس الظرف',
      fixture: 'ظرف + سنترة',
      params: ['سرعة ' + Math.round(l.rpm * 1.3) + ' لفة/د', 'تغذية ٠٫٠٨–٠٫١٢ مم/لفة', 'عمق ٠٫١ مم', 'قياس بالكاليبر على طول الشغلة'],
      minutes: l.minutes * 0.4,
      why: 'التشطيب بتغذية صغيرة بيدي نعومة السطح، وبيمنع اهتزاز القطعة اللي بيعمل خطوط.',
      calc: '٤٠٪ من زمن الدوران.'
    }));
    if (input.holes === 'holes' || input.holes === 'both' || input.holes === 'pockets') {
      ops.push(op({
        key: 'drill', setup: 6, name: 'فتحة داخلية (Boring) أو دريل محوري', machine: MACHINE.lathe,
        tool: 'بنطة + قلم بورينج',
        zero: 'نفس الظرف',
        fixture: 'ظرف',
        params: ['دريل بقطر أصغر ثم بورينج للمقاس', 'خلّي ٠٫٢ مم للبورينج النهائي'],
        minutes: 25,
        why: 'البورينج بيدي استقامة وتفاوت أحسن من البنطة، خصوصاً لو الفتحة طويلة.',
        calc: 'دريل + بورينج ≈ ٢٥ د.'
      }));
    }
    if (tol.v <= 0.02) {
      ops.push(op({
        key: 'grind', setup: 10, name: 'تجليخ أسطواني (Cylindrical Grinding)', machine: MACHINE.grind,
        tool: 'حجر تجليخ أسطواني',
        zero: 'بين ذنبتين (Between Centers)',
        fixture: 'سنترة على الذنبتين',
        params: ['عمق ٠٫٠٠٥–٠٫٠١ مم', 'تبريد كامل', 'قياس كل تمريرة'],
        minutes: 35,
        why: 'المخرطة بتوصل ±٠٫٠٢ في أحسن حال؛ أقل من كده محتاج تجليخ.',
        calc: 'تحضير + تجليخ ≈ ٣٥ د.'
      }));
    }
    ops.push(benchOp(g, tol));
    return ops;
  }

  /* ---------- المسار ٤: ليزر ---------- */
  function routeLaser(input, g, mat, tol, finish, ctx) {
    const z = laserTime(g, mat, tol);
    return [
      op({
        key: 'prep', setup: 0, name: 'تحضير الملف والتعشيق (DXF + Nesting)', machine: 'كمبيوتر / كام',
        tool: 'AutoCAD + برنامج الليزر',
        params: ['تأكد إن الرسم 1:1 وبدون خطوط مكررة', 'لو فيه زوايا داخلية حادة: حطها للواير مش للليزر', 'عشّق القطع لو الكمية كبيرة'],
        minutes: 15 + (input.qty > 5 ? 10 : 0),
        why: 'الليزر بياخد الملف زي ما هو — أي خط زيادة بيتقطع وبيتلف وقت وفلز.',
        calc: '١٥ د تحضير (+١٠ د للكميات).'
      }),
      op({
        key: 'laser', setup: z.setup, name: 'قص ليزر', machine: MACHINE.laser,
        tool: 'رأس ليزر + غاز مساعد (أكسجين للحديد / نيتروجين للستانلس)',
        zero: 'من زاوية الشيت',
        fixture: 'شبكة (Slats) على طربيزة الليزر',
        params: ['سماكة ' + fmt(g.t) + ' مم', 'سرعة ' + fmt(z.speed) + ' م/د', 'غاز: ' + (input.material === 'stainless' || input.material === 'alu' ? 'نيتروجين' : 'أكسجين'), 'نقطة البداية جوه الهدر مش على الحرف'],
        minutes: z.minutes,
        why: 'الليزر أسرع وأرخص بكتير للصاج، بس بيسب حرف بدائرة صغيرة (٠٫١–٠٫٢ مم) مش زاوية حادة.',
        calc: z.calc
      }),
      op({
        key: 'bench', setup: 0, name: 'إزالة الشوكة والقياس', machine: MACHINE.bench,
        tool: 'مبارد / ماكينة شوكة + قدمة',
        params: ['نظّف حرف القطع', 'قيس القطعة الأولى قبل ما تكمل الباقي'],
        minutes: 4,
        why: 'أول قطعة هي اللي بتوريك هل السرعة مضبوطة ولا محتاجة تعديل.',
        calc: '٤ دقايق للقطعة.'
      })
    ];
  }

  /* ---------- المسار ٥: كاربيد ---------- */
  function routeCarbide(input, g, mat, tol, finish, ctx) {
    return [
      op({
        key: 'grind', setup: 10, name: 'تجليخ الوشين بحجر ألماظ', machine: MACHINE.grind,
        tool: 'حجر ألماظ (Diamond Wheel)',
        zero: 'من الوش المجلوخ',
        fixture: 'ظرف مغناطيسي + كلابات',
        params: ['عمق ٠٫٠٠٥ مم لكل مشوار', 'تبريد قوي', 'ممنوع تفريز أو دريل عادي على الكاربيد'],
        minutes: 45,
        why: 'الكاربيد أصلد من إن أي بنطة أو فريزة عادية تقطعه — ألماظ أو EDM بس.',
        calc: 'تحضير + وشين ≈ ٤٥ د.'
      }),
      wireOp(g, mat, tol, finish, ctx),
      benchOp(g, tol)
    ];
  }

  /* ============ اختيار المسار ============ */
  function chooseRoute(input, g, mat, tol) {
    const sharp = input.sharpCorners === 'yes';
    const tight = tol.v <= 0.02;
    let route = 'mill', why = '';

    if (input.material === 'carbide') {
      route = 'carbide';
      why = 'الكاربيد مفيش حدفه غير الألماظ والواير.';
    } else if (input.shape === 'round') {
      route = 'lathe';
      why = 'القطعة مدورة، فالدوران على المخرطة أسرع وأدق من أي تفريز.';
    } else if (input.shape === 'sheet') {
      route = 'laser';
      why = 'صاج رقيق: الليزر أسرع وأرخص بكتير من الواير.';
    } else if (input.material === 'hardened' || sharp || tight) {
      route = 'wire';
      why = input.material === 'hardened'
        ? 'القطعة مقسّية، فمفيش تفريز ولا دريل — القص بالواير.'
        : sharp ? 'فيها زاوية داخلية حادة، والفريزة مستحيل تعملها.'
        : 'التفاوت أقل من ±٠٫٠٢ مم، وده شغل واير مش فريزة.';
    } else if (mat.hardenable && input.shape === 'die') {
      route = 'wire';
      why = 'قطعة اسطمبة من صلب بيتصلّد: التصليد بييجي قبل القص، والقص بالواير.';
    } else {
      route = 'mill';
      why = 'قطعة مسطحة بتفاوت عادي ومفيش زوايا حادة — الفريزة أسرع وأرخص.';
    }
    return { route: route, why: why };
  }

  function alternatives(input, g, mat, tol, route) {
    const alts = [];
    if (route === 'wire') {
      alts.push({
        name: 'فريزة CNC بدل الواير',
        when: 'لو الزوايا الحادة مش أساسية والتفاوت ±٠٫٠٥ أو أوسع',
        pros: 'أسرع ٣–٥ مرات وأرخص (١٥٠–٢٥٠ ج/ساعة بس وقت أقل)',
        cons: 'سكينة الفريزة دايرة، فمستحيل تعمل زاوية داخلية حادة — لازم تحط تخويش (Corner Relief). ومش بتقطع صلب مقسّى.'
      });
      if (input.shape === 'sheet' || g.t <= 4) {
        alts.push({
          name: 'ليزر + واير للتشطيب',
          when: 'سماكة أقل من ٤ مم وفيه تفاصيل كتير',
          pros: 'الليزر يشيل أغلب المعدن بسرعة، والواير يشطّب الأماكن الحرجة بس',
          cons: 'محتاج قطعتين وماكينتين، ووقت تحضير مضاعف'
        });
      }
    }
    if (route === 'mill') {
      alts.push({
        name: 'واير كت بدل الفريزة',
        when: 'لو ظهر زاوية داخلية حادة أو التفاوت اتضيّق لأقل من ±٠٫٠٢',
        pros: 'دقة أعلى بكتير وزوايا حادة بالظبط، وبيقطع بعد التصليد',
        cons: 'أبطأ (٥–١٠ مرات) وأغلى في الوقت، ومحتاج ثقب بداية'
      });
    }
    if (route === 'lathe') {
      alts.push({
        name: 'مخرطة CNC',
        when: 'الكمية أكبر من ١٠ قطعة أو فيه أشكال مركبة (خيوط، مجاري، قطوع)',
        pros: 'كل قطعة زي التانية بالظبط، ووقت أقل للقطعة الواحدة',
        cons: 'وقت برمجة وتجهيز أول مرة أطول'
      });
    }
    if (route === 'laser') {
      alts.push({
        name: 'واير كت',
        when: 'فيه زاوية داخلية حادة أو التفاوت أقل من ±٠٫٠٥',
        pros: 'دقة عالية وزاوية حادة بلا تخويش',
        cons: 'أبطأ بكتير وأغلى في الصاج الرقيق'
      });
    }
    if (input.material === 'hardened' || (mat.hardenable && route === 'wire')) {
      alts.push({
        name: 'EDM غاطس للتجاويف العمياء',
        when: 'لو فيه تجويف ليه قاع مسدود أو زاوية حادة في القاع',
        pros: 'يعمل أي شكل في أي صلادة',
        cons: 'محتاج قطب (Electrode) لكل شكل، وتاكل القطب بيقلل الدقة'
      });
    }
    return alts;
  }

  /* ============ التحذيرات الهندسية ============ */
  function warnings(input, g, mat, tol, route) {
    const w = [];
    const sharp = input.sharpCorners === 'yes';
    const hasHoles = input.holes === 'holes' || input.holes === 'both' || input.holes === 'pockets';
    const hasPockets = input.holes === 'pockets' || input.holes === 'both';

    if (sharp && (route === 'mill' || route === 'lathe')) {
      w.push({ level: 'danger', title: 'زاوية داخلية حادة — مش هتتعمل بالفريزة',
        text: 'سكينة الفريزة دايرة، فأي زاوية داخلية بتطلع بدايرة بنصف قطر السكينة (مثلاً ٣ مم لفريزة ٦ مم). الحل: واير كت، أو تحط تخويش (Corner Relief) في الزاوية عشان السكينة تعدي.' });
    }
    if (sharp && route === 'laser') {
      w.push({ level: 'warn', title: 'الليزر بيسب حرف بدايرة صغيرة',
        text: 'حرف الليزر بيطلع بدايرة ٠٫١–٠٫٢ مم في الحديد و٠٫٣ مم في الستانلس. لو الزاوية لازم حادة ١٠٠٪، اعملها واير أو سيبها تخويش.' });
    }
    if (sharp && route === 'wire') {
      w.push({ level: 'info', title: 'الواير بيعمل الزاوية حادة — بس اتأكد من القطر',
        text: 'السلك ٠٫١٨ مم بيسب نصف قطر داخلي ≈ ٠٫١–٠٫١٢ مم، وده اللي بيمنع «الزاوية الميتة». لو محتاج صفر، ده مش ممكن بأي طريقة تقليدية.' });
    }
    if (hasHoles) {
      w.push({ level: 'warn', title: 'ثقب أعمق من ٤× القطر',
        text: 'لو العمق أكبر من ٤ أمثال القطر: احفر على مراحل (Peck Drilling)، وبنطة أطول مش هي الحل — بتحرف وبتحرق. أكبر من ٨× القطر: بنطة مدفعية (Gun Drill) أو EDM صغير.' });
    }
    if (g.t > 0 && g.t < 3 && route !== 'laser') {
      w.push({ level: 'warn', title: 'قطعة رقيقة (أقل من ٣ مم)',
        text: 'القطعة هتتلوي من حرارة القطع ومن شد الكلابات. الحل: دعم تحت القطعة، عمق قطع صغير، وكلابات خفيفة. والواير أفضل من التفريز في الحالة دي.' });
    }
    if (tol.v <= 0.02) {
      w.push({ level: 'warn', title: 'تفاوت أقل من ±٠٫٠٢ مم',
        text: 'محتاج: ماكينة مضبوطة، قياس في نفس درجة حرارة الورشة (الفرق ٥ درجات بيعمل ٠٫٠٠٦ مم في ١٠٠ مم حديد)، وميكرومتر مش قدمة. والأهم: آخر تمريرة تتعمل لوحدها من غير ما تفك القطعة.' });
    }
    if (input.material === 'hardened' || (mat.hardenable && input.material !== 'hardened')) {
      w.push({ level: 'danger', title: 'المعالجة الحرارية بتغيّر الأبعاد',
        text: 'التصليد بيعمل انحناء ٠٫١–٠٫٣ مم في السنتيمتر للقطع الرفيعة. سيب زيادة تجليخ، وخلّي كل الثقوب والتفريز قبل التصليد — بعده مفيش حدفه تعمل حاجة غير التجليخ والواير.' });
    }
    if (input.material === 'alu' && route === 'wire') {
      w.push({ level: 'warn', title: 'ألومنيوم على الواير',
        text: 'الألومنيوم بيوصّل الكهربا وبيسخّن وبيلزق على السلك. استخدم سلك نحاس أصفر وشد عالي وفلاشينج قوي، وقلل الأمبير.' });
    }
    if (input.material === 'carbide') {
      w.push({ level: 'danger', title: 'كاربيد: ممنوع التفريز والبنطة',
        text: 'الكاربيد بيتقطع بألماظ أو EDM بس. أي بنطة كربيد عادية هتتكسر. والقص بالواير بطيء (≈١٤ مم²/د) فاحسب وقتك.' });
    }
    if (hasPockets && (input.material === 'hardened' || mat.hardenable)) {
      w.push({ level: 'warn', title: 'تجاويف عمياء في صلب مقسّى',
        text: 'الواير بيقطع مسار مفتوح. أي تجويف ليه قاع مسدود لازم EDM غاطس، ولازم قطب بشكل التجويف — احسبه في الوقت.' });
    }
    if (input.qty > 5) {
      w.push({ level: 'info', title: 'الكمية ' + input.qty + ' قطعة',
        text: 'اعمل فيكستشر (Fixture) ومرجع ثابت (Stopper) على الطربيزة، وخلّي التصفير واحد للكل. ده بيوفر وقت أكتر من أي حاجة تانية في الكميات.' });
    }
    if (g.t > 300) {
      w.push({ level: 'warn', title: 'سماكة أكبر من ٣٠٠ مم',
        text: 'اتأكد إن ارتفاع الماكينة (Z) يكفي، وإن السلك يقدر يعدّي بزاوية. السماكات الكبيرة بتقلل سرعة القص بشكل كبير.' });
    }
    if (g.a && g.b && Math.min(g.a, g.b) / Math.max(g.a, g.b) < 0.15) {
      w.push({ level: 'warn', title: 'قطعة طويلة ونحيفة (نسبة العرض للطول أقل من ١٥٪)',
        text: 'القطعة دي هتترعش (Chatter) في التفريز وهتتلوي في الواير. ارفعها من النص، أو اشتغل على مراحل، أو خلي الكلابات أقرب.' });
    }
    if (route === 'wire' && g.t > 0 && g.t < 5) {
      w.push({ level: 'info', title: 'سماكة صغيرة على الواير',
        text: 'الواير على سماكة أقل من ٥ مم بيبقى أبطأ من الليزر من غير فايدة في الدقة. لو الزاوية مش حرجة، الليزر أرخص.' });
    }
    return w;
  }

  /* ============ ترتيب يوفّر وقت ============ */
  function sequenceTips(input, g, mat, tol, route) {
    const tips = [];
    if (route === 'wire' && mat.hardenable) {
      tips.push('خلص كل التفريز والدريل قبل التصليد في تثبيت واحد — بعد التصليد مفيش رجوع.');
      tips.push('التجليخ بعد التصليد قبل الواير: الوشين المتوازيين هما اللي بيخلوا القص دقيق على طول السماكة.');
      tips.push('ثقب البداية يتعمل قبل التصليد (ببنطة) — لو نسيت، هيتعمل بعد كده بـ EDM صغير وياخد وقت.');
    }
    if (route === 'mill') {
      tips.push('التخشين والتشطيب على نفس التثبيت: الفك وإعادة التثبيت بيكلفك ٠٫٠٢–٠٫٠٥ مم.');
      tips.push('لو القطعة محتاجة وشين: خلّص كل حاجة على الوش الأول، اقلب مرة واحدة، وارجع لنفس التصفير.');
    }
    if (route === 'wire') {
      tips.push('كل الفتحات في تثبيت واحد ومن غير ما تفك القطعة — كل فك بيرجّعك ٠٫٠١ مم على الأقل.');
      tips.push('ابدأ بالفتحة اللي عليها أهم تفاوت، عشان لو حصل مشكلة تكون لسه فيه خامة تتعوض.');
    }
    if (route === 'lathe') {
      tips.push('التشطيب قبل قطع القطعة من الظرف — بعد القطع بتخسر السنترة.');
      tips.push('لو فيه خيوط أو مجاري، اعملها بعد التشطيب مباشرة بنفس التثبيت.');
    }
    if (route === 'laser') {
      tips.push('اقطع أول قطعة وقيسها قبل ما تشغّل الكمية — تعديل السرعة بعد ٥٠ قطعة خسارة.');
      tips.push('عشّق القطع (Nesting) عشان تقلل الهدر ووقت المشوار.');
    }
    if (input.qty > 1) {
      tips.push('اعمل مرجع (Stopper) على الطربيزة: كل قطعة تتثبت في نفس المكان، فالتصفير يبقى واحد للكل.');
    }
    tips.push('حط القطعة على التربيزة في نفس الاتجاه اللي رسمتها بيه — القلب بيقلب أخطاء الرسم كمان.');
    return tips;
  }

  /* ============ الخطة الكاملة ============ */
  function plan(input) {
    const needs = [];
    if (!input.shape || input.shape === 'unknown') needs.push({ field: 'shape', label: 'شكل القطعة إيه؟' });
    if (!input.material || input.material === 'unknown') needs.push({ field: 'material', label: 'القطعة من مادة إيه؟' });
    const g = geometry(input);
    if (!g.has) needs.push({ field: 'dims', label: 'محتاج الأبعاد: الطول والعرض والسماكة (أو القطر والطول بالسنتيمتر أو المليمتر)' });

    /* حدود منطقية: مفيش قطعة ٥ متر ولا ٠٫١ مم */
    const MAXD = 5000, MIND = 0.5;
    const dimVals = [g.a, g.b, g.t].filter(function (v) { return typeof v === 'number' && v > 0; });
    if (dimVals.some(function (v) { return v > MAXD || v < MIND; })) {
      return {
        ok: false, reject: true, needs: [],
        canSay: ['الأبعاد دي مش منطقية لقطعة واحدة — راجع المقاس. أقصى بعد ٥٠٠٠ مم (٥ متر) وأقل بعد ٠٫٥ مم.']
      };
    }
    if (needs.length) {
      const canSay = [];
      if (input.sharpCorners === 'yes') canSay.push('عندك زاوية داخلية حادة: دي لوحدها معناها إن القص لازم يكون واير كت، مش فريزة.');
      if (input.material === 'carbide') canSay.push('كاربيد: مفيش تفريز ولا بنطة — ألماظ أو EDM بس.');
      if (input.tolerance === 'verytight') canSay.push('تفاوت ±٠٫٠١ مم أو أقل: تجليخ نهائي + قياس في نفس درجة حرارة الورشة، وإلا الرقم مش حقيقي.');
      canSay.push('اكمل البيانات الناقصة وأنا أطلع لك الخطة كاملة بالأرقام.');
      return { ok: false, needs: needs, canSay: canSay };
    }

    const mat = MAT[input.material] || MAT.unknown;
    const tol = TOL[input.tolerance] || TOL.unknown;
    const finish = FINISH[input.finish] || FINISH.unknown;
    const sel = chooseRoute(input, g, mat, tol);
    const ctx = { wireFeatures: input.holes === 'both' ? 3 : (input.holes === 'holes' ? 2 : 1) };

    let ops;
    if (sel.route === 'wire') ops = routeWire(input, g, mat, tol, finish, ctx);
    else if (sel.route === 'lathe') ops = routeLathe(input, g, mat, tol, finish, ctx);
    else if (sel.route === 'laser') ops = routeLaser(input, g, mat, tol, finish, ctx);
    else if (sel.route === 'carbide') ops = routeCarbide(input, g, mat, tol, finish, ctx);
    else ops = routeMill(input, g, mat, tol, finish, ctx);

    const assumed = [];
    /* الكمية: التحضير مرة واحدة والتشغيل بيتكرر */
    const qty = Math.max(1, parseInt(input.qty, 10) || 1);
    if (qty > 1) {
      const REPEAT = { wire: 1, cnc: 1, lathe: 1, laser: 1, drill: 1, grind: 1, sinker: 1, bench: 1 };
      ops.forEach(function (o) {
        if (o.minutes <= 0 || !REPEAT[o.key]) return;      /* التحضير والتشطيب والقياس مرة واحدة */
        const setupPart = (o.setup === null || o.setup === undefined) ? Math.min(o.minutes * 0.5, 15) : Math.min(o.setup, o.minutes);
        o.minutes = setupPart + qty * (o.minutes - setupPart);
      });
      assumed.push('الكمية ×' + qty + ': كل عملية تشغيل بتتكرر على القطع، وتحضير الماكينة مرة واحدة. عمليات التحضير والتشطيب والقياس مرة واحدة للكل.');
    }

    /* تكلفة ووقت */
    let minMin = 0, maxCost = 0, minCost = 0;
    ops.forEach(function (o) {
      minMin += o.minutes;
      const r = RATE[o.key] || [80, 140];
      minCost += o.minutes / 60 * r[0];
      maxCost += o.minutes / 60 * r[1];
    });

    /* سقف زمني: خطة أكبر من ٥٠٠ ساعة شغل مش خطة قطعة واحدة */
    if (minMin > 500 * 60) {
      return {
        ok: false, reject: true, needs: [],
        canSay: ['الأبعاد دي مش منطقية لقطعة واحدة — راجع المقاس. الحساب طلع ' + hrs(minMin) + ' شغل، وأقصى حد ٥٠٠ ساعة.']
      };
    }

    /* الأرقام المعروضة لازم تطابق بعضها: الإجمالي = القطعة الواحدة × الكمية */
    const totMin = qty > 1 ? Math.round(minMin / qty) * qty : Math.round(minMin);
    const perPieceCost = qty > 1 ? [Math.round(minCost / qty), Math.round(maxCost / qty)] : null;
    const totCostMin = perPieceCost ? perPieceCost[0] * qty : Math.round(minCost / 5) * 5;
    const totCostMax = perPieceCost ? perPieceCost[1] * qty : Math.round(maxCost / 5) * 5;

    /* افتراضات */
    if (input.tolerance === 'unknown' || !input.tolerance) assumed.push('التفاوت مش محدد — حسبت على ±٠٫٠٥ مم (متوسط).');
    if (input.finish === 'unknown' || !input.finish) assumed.push('التشطيب مش محدد — حسبت Ra 3.2.');
    if (input.holes === 'unknown' || !input.holes) assumed.push('الثقوب مش محددة — حسبت إن مفيش ثقوب. لو فيه، ضيفها.');
    if (sel.route === 'wire') assumed.push('حسبت طول القص = محيط الأبعاد اللي كتبتها (بروفايل واحد). لو الشكل فيه تفاصيل كتير، القص أطول والوقت يزيد.');
    if (sel.route === 'mill') assumed.push('حسبت إن التفريز بيشيل حوالي ١٥٪ من حجم القطعة — لو التجاويف كبيرة، الوقت يزيد.');
    if (input.shape !== 'round' && !g.b) assumed.push('العرض مش مكتوب — حسبته زي الطول.');

    return {
      ok: true,
      plan: {
        id: 'p' + Date.now(),
        title: (SHAPE[input.shape] ? SHAPE[input.shape].short : 'قطعة') + ' — ' + mat.short + (g.a ? ' ' + fmt(g.a) + (g.b ? '×' + fmt(g.b) : '') + '×' + fmt(g.t) + ' مم' : ''),
        date: new Date().toISOString(),
        input: input,
        meta: {
          shape: SHAPE[input.shape] ? SHAPE[input.shape].name : '—',
          material: mat.name, materialNote: mat.note || '',
          tol: tol.name, finish: finish.name, qty: input.qty || 1,
          dims: (g.a ? fmt(g.a) : '؟') + (g.b ? ' × ' + fmt(g.b) : '') + ' × ' + fmt(g.t) + ' مم',
          route: sel.route, routeWhy: sel.why
        },
        ops: ops,
        warnings: warnings(input, g, mat, tol, sel.route),
        sequence: sequenceTips(input, g, mat, tol, sel.route),
        alternatives: alternatives(input, g, mat, tol, sel.route),
        assumed: assumed,
        totals: {
          minutes: totMin,
          hours: hrs(totMin),
          costMin: totCostMin,
          costMax: totCostMax,
          qty: qty,
          perPiece: qty > 1 ? Math.round(totMin / qty) : null,
          perPieceCost: perPieceCost
        }
      }
    };
  }

  /* نص جاهز للمشاركة أو الطباعة */
  function toText(p) {
    const L = [];
    L.push('خط التشغيل — ' + p.title);
    L.push('المادة: ' + p.meta.material + ' | الأبعاد: ' + p.meta.dims + ' | التفاوت: ' + p.meta.tol + ' | الكمية: ' + p.meta.qty);
    L.push('الطريق: ' + p.meta.routeWhy);
    L.push('');
    L.push('العمليات بالترتيب:');
    p.ops.forEach(function (o, i) {
      L.push((i + 1) + ') ' + o.name + ' — ' + o.machine + ' — ' + hrs(o.minutes));
      if (o.params && o.params.length) L.push('   ' + o.params.join(' / '));
      if (o.why) L.push('   ليه: ' + o.why);
    });
    L.push('');
    L.push('الوقت الكلي: ' + p.totals.hours + ' | التكلفة التقديرية: ' + fmt(p.totals.costMin) + '–' + fmt(p.totals.costMax) + ' جنيه');
    if (p.warnings.length) {
      L.push('');
      L.push('تحذيرات:');
      p.warnings.forEach(function (w) { L.push('• ' + w.title + ': ' + w.text); });
    }
    if (p.sequence.length) {
      L.push('');
      L.push('ترتيب يوفّر وقت:');
      p.sequence.forEach(function (s) { L.push('• ' + s); });
    }
    L.push('');
    L.push('كل الأرقام تقديرية — راجعها على الماكينة قبل التشغيل.');
    return L.join('\n');
  }

  global.TASHGHEEL = {
    plan: plan, toText: toText, MAT: MAT, SHAPE: SHAPE, TOL: TOL, FINISH: FINISH,
    MACHINE: MACHINE, RATE: RATE, hrs: hrs, fmt: fmt
  };
})(typeof window !== 'undefined' ? window : globalThis);
