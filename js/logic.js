// الحساب: بدون شاشة ولا إنترنت، عشان ينفحص لحاله.
// السؤال: {i:رقم ثابت, t:'m' اختياري|'tf' صح وخطأ|'o' مقالي, max, key, topic, lv:0|1|2, x:النص, o:[الخيارات], a:الجواب}
const Logic = (() => {
  const LET = ['أ', 'ب', 'ج', 'د'], TF = ['صح', 'خطأ'], LEVELS = ['معرفة', 'فهم', 'تطبيق'], PASS = .5, MASTER = .6;
  const sum = a => a.reduce((x, y) => x + y, 0), fmt = x => String(+(+x).toFixed(1));
  const full = qs => sum(qs.map(q => q.max));
  const answered = (q, a) => a !== undefined && a !== null;
  const score = (q, a) => !answered(q, a) ? 0 : q.t === 'o' ? Math.min(q.max, Math.max(0, +a)) : a === q.key ? q.max : 0;
  // سجل طالب واحد بامتحان واحد
  function record(exam, student, mark) {
    const qs = exam.questions, an = mark?.answers || {}, done = qs.filter(q => answered(q, an[q.i])).length;
    const r = { id: student.id, name: student.name, away: !!mark?.away, started: done > 0, done, complete: !mark?.away && qs.length > 0 && done === qs.length, an, topics: {} };
    r.total = sum(qs.map(q => score(q, an[q.i])));
    for (const t of exam.topics) { const mine = qs.filter(q => q.topic === t.id), m = full(mine); if (m) r.topics[t.id] = sum(mine.map(q => score(q, an[q.i]))) / m; }
    return r;
  }
  function analyse(exam, recs, days = []) {
    const k = recs.filter(r => r.complete), n = k.length, qs = exam.questions, out = full(qs);
    if (!n) return null;
    const missed = (t, id) => !!t.d && days.some(d => d.day === t.d && d.absent.includes(id));
    const topics = exam.topics.filter(t => qs.some(q => q.topic === t.id)).map(t => {
      const weak = k.filter(r => r.topics[t.id] < MASTER - 1e-9).map(r => ({ ...r, missed: missed(t, r.id) }));
      return { ...t, avg: sum(k.map(r => r.topics[t.id])) / n, weak, all: weak.length * 2 > n };
    });
    const questions = qs.map((q, j) => {
      const rate = sum(k.map(r => score(q, r.an[q.i]))) / n / q.max, wrong = {};
      if (q.t !== 'o') for (const r of k) { const a = r.an[q.i]; if (a !== q.key) wrong[a] = (wrong[a] || 0) + 1; }
      const top = Object.entries(wrong).filter(([a]) => +a >= 0).sort((a, b) => b[1] - a[1])[0];
      return { q, no: j + 1, rate, top: top && top[1] >= 2 ? { a: +top[0], n: top[1] } : null };
    });
    const tot = k.map(r => r.total), bands = [[.9, 1.01], [.8, .9], [.65, .8], [.5, .65], [0, .5]].map(([a, b]) => ({ a, b, n: tot.filter(t => t / out >= a - 1e-9 && t / out < b - 1e-9).length }));
    return { n, out, avg: sum(tot) / n, max: Math.max(...tot), min: Math.min(...tot), pass: tot.filter(t => t / out >= PASS - 1e-9).length, topics, questions, bands, worst: [...topics].sort((a, b) => a.avg - b.avg)[0] };
  }
  // نموذج ب: الاختياري بترتيب ثاني وخياراته مقلوبة، والمقالي بآخره زي ما هو
  function layout(qs, form) {
    const m = qs.filter(q => q.t === 'm'), tf = qs.filter(q => q.t === 'tf'), o = qs.filter(q => q.t === 'o');
    const turn = a => { const h = Math.ceil(a.length / 2); return [...a.slice(h), ...a.slice(0, h)]; };
    return (form ? [...turn(m), ...turn(tf), ...o] : qs).map((q, j) => ({ q, no: j + 1, opts: q.t === 'm' ? (form ? [3, 2, 1, 0] : [0, 1, 2, 3]) : q.t === 'tf' ? [0, 1] : [] }));
  }
  const choice = (q, a) => a < 0 ? 'بدون إجابة' : q.t === 'tf' ? TF[a] : LET[a];
  const printable = e => e.questions.length > 0 && e.questions.every(q => q.x?.trim() && (q.t !== 'm' || (q.o || []).filter(x => x?.trim()).length === 4));
  // ما الناقص ليصير الامتحان جاهز لإدخال العلامات
  function problems(e) {
    const p = []; if (!e.title.trim()) p.push('اكتب اسم الامتحان.'); if (!e.class_id) p.push('اختار الصف.'); if (!e.topics.length || e.topics.some(t => !t.n.trim())) p.push('اكتب اسم كل درس.');
    if (!e.questions.length) p.push('أضف الأسئلة.');
    e.questions.forEach((q, j) => { if (!(q.max > 0)) p.push(`حط علامة سؤال ${j + 1}.`); if (q.t !== 'o' && (q.key === null || q.key === undefined)) p.push(`اختار جواب سؤال ${j + 1}.`); if (!e.topics.some(t => t.id === q.topic)) p.push(`اختار درس سؤال ${j + 1}.`); });
    return p;
  }
  const digits = v => String(v ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  const phone = v => { const d = digits(v).replace(/[^\d+]/g, '').replace(/^(\+|00)?962/, '0').replace(/\D/g, '').replace(/^7/, '07'); return d; };
  // أسماء ملصوقة من واتساب أو إكسل: بنشيل الأرقام والتواريخ، وبنلقط رقم ولي الأمر إذا موجود
  function names(text) {
    const seen = new Set(), list = [];
    for (const line of digits(text).split(/\r?\n/)) {
      const ph = line.match(/(?:(?:\+|00)?[ -]?962[ -]*)?0?7[ -]?[789](?:[ -]?\d){7}(?!\d)/)?.[0], n = line.replace(ph || '\u0000', ' ').replace(/[\d\t,;|.،؛()\-–_*•+]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (n.length < 2 || seen.has(n)) continue; seen.add(n); const p = ph ? phone(ph) : null; list.push({ name: n, phone: /^07[789]\d{7}$/.test(p || '') ? p : null });
    }
    return list;
  }
  const people = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;
  const kids = n => n === 0 ? 'ولا طالب' : people(n, 'طالب واحد', 'طالبين', 'طلاب', 'طالب');
  function message({ teacher, student, exam, subject, rec, days }) {
    const ts = exam.topics.filter(t => rec.topics[t.id] !== undefined), bad = ts.filter(t => rec.topics[t.id] < MASTER - 1e-9).sort((a, b) => rec.topics[a.id] - rec.topics[b.id]), ok = ts.filter(t => !bad.includes(t)), b = bad[0];
    const gone = b?.d && days.some(d => d.day === b.d && d.absent.includes(student.id));
    return [`السلام عليكم ورحمة الله،`, `معكم ${teacher}، من مادة ${subject}.`, '', `النتيجة في «${exam.title}» للطالب/ة ${student.name}: ${fmt(rec.total)} من ${fmt(full(exam.questions))}.`,
      ok.length ? `الدروس المتقنة: ${ok.map(t => `«${t.n}»`).join('، ')}.` : '', b ? `درس يحتاج مراجعة: «${b.n}»${b.p ? ` (صفحة ${b.p})` : ''}${gone ? '، وكان يوم شرحه يوم غياب' : ''}.` : 'أداء ممتاز في كل الدروس.',
      b?.task ? `\nنرجو حل هذا التمرين في البيت وإحضاره:\n${b.task}` : '', '', 'شكرًا لتعاونكم.'].filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
  }
  /* ===== أسماء الغايبين من رسالة عادية ===== */
  const base = v => digits(v).replace(/[\u064B-\u065F\u0670\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '');
  const words = v => base(v).replace(/[^\u0621-\u064Aa-zA-Z ]+/g, ' ').replace(/(^|\s)(و?)(عبد|ابو|ام) +(?=\S{2})/g, '$1$2$3').replace(/ +(الدين)(?=\s|$)/g, '$1').split(/\s+/).filter(x => x && x !== 'بن' && x !== 'ابن' && x !== 'بنت');
  const bare = w => w.length > 4 && w.startsWith('ال') ? w.slice(2) : w, same = (a, b) => a === b || bare(a) === bare(b);
  // حرف واحد غلط أو ناقص أو زايد أو مقلوب
  const near = (a, b) => { if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++; const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)); };
  // 0 لأ، 1 أكيد، 2 قريب: أول كلمة هي الاسم الأول، والباقي بالترتيب من اسمه
  function fits(run, name) { let lvl = 1, j = 0; for (let i = 0; i < run.length; i++) { const find = f => i === 0 ? (f(run[0], name[0]) ? 0 : -1) : name.findIndex((w, k) => k >= j && f(run[i], w)); let k = find(same); if (k < 0) { k = find(near); lvl = 2; } if (k < 0) return 0; j = k + 1; } return lvl; }
  const ABS = /^(ال)?(غايب|غياب|غاب|غابو)(ين|ون|ات|ا|ه|هم)?$/, LATE = /^(ال)?(متاخر|تاخر|تاخير)(ين|ون|ات|و|وا|ه)?$/, HERE = /^(ال)?(حاضر|حضر|حضور|موجود)(ين|ون|ات|و|وا|ه)?$/;
  const STOP = new Set('اليوم لليوم امس مبارح امبارح الطلاب الطالب الطالبه الطالبات الطلبه طالب طالبه طلاب اسما اسماء الاسما اسم الكل كلهم جميعهم الجميع و هم هو هي بس فقط كمان برضو مع من في عن الي الا عدا ماعدا ما غير باستثنا الحصه الاولي الصف صف الشعبه شعبه يا مس ست استاذ استاذه معلم معلمه مرحبا تحيه طيبه لا يوجد احد حدا عندي عنا كان كانو كانوا لسا مش شكرا لو سمحت السبت الاحد الاثنين الثلاثا الاربعا الخميس الجمعه عدد am pm ص م تم حذف الرساله'.split(' '));
  const WAW = /^(واي?ل|وليد|وسيم|وسام|وديع|وجدي|وجيه|وصفي|ورد|ورده|وفا|وعد|وداد|وهيب|وهبه|وهاب|وحيد|وضاح|وصال|وسن|وجد|وايل|والي|وفيق|وراد|وريكات|وشاح)$/;
  function absent(text, students) {
    const ks = students.map(s => ({ id: s.id, name: s.name, w: words(s.name) })).filter(s => s.w.length), out = { absent: [], late: [], ask: [], unknown: [], none: false, yesterday: false };
    let t = base(text).replace(/^\s*\[?\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}[^\]\n]{0,16}?(?:\]|-)\s*[^:\n]{1,40}:/gm, '\n').replace(/(صباح|مسا) (الخير|النور|الورد)|السلام عليكم|ورحمه الله|وبركاته|ان شا الله|يعطيك(م)? العافيه/g, ' ');
    out.yesterday = /(^|\s)(امس|ا?مبارح)(\s|$)/.test(t); const first = w => ks.some(s => same(w, s.w[0])), firstish = w => first(w) || ks.some(s => near(w, s.w[0])), anyw = w => ks.some(s => s.w.some(x => same(w, x))), mark = w => ABS.test(w) ? 'absent' : LATE.test(w) ? 'late' : HERE.test(w) ? 'here' : '', known = w => STOP.has(w) || mark(w);
    let mode = 'absent', n = 0; const seen = new Set();
    for (const seg of t.split(/[\n،,؛;:.|•*+\d()/\\]+|\s[-–_]\s?|(?:^|\s)[-–]/)) {
      const toks = words(seg).map((w, i) => { if (w[0] !== 'و' || w.length < 3 || anyw(w)) return { w }; const r = w.slice(1); return known(r) || firstish(r) || (i && r.length > 2 && !WAW.test(w)) ? { w: r, cut: true } : { w }; }), parts = [];
      for (let i = 0; i < toks.length;) {
        const w = toks[i].w, mk = mark(w); if (mk && !first(w)) { const neg = mk === 'absent' && ['مش', 'ما', 'مو', 'غير'].includes(toks[i - 1]?.w); parts.push({ mk: neg ? 'here' : mk }); i++; continue; }
        if (STOP.has(w) && !first(w)) { i++; continue; }
        let best = null; const ex = first(w); for (let len = 1; i + len <= toks.length && len <= 6; len++) { if (len > 1 && (toks[i + len - 1].cut || (known(toks[i + len - 1].w) && !anyw(toks[i + len - 1].w)))) break; const run = toks.slice(i, i + len).map(x => x.w), hit = ks.map(s => [s, fits(run, s.w)]).filter(([, l]) => l), sure = hit.filter(([, l]) => l === 1); if (hit.length) best = { len, lvl: sure.length ? 1 : 2, hit: (sure.length ? sure : hit).map(([s]) => s), run }; else break; }
        // «أحمد الصلح» والكلمة الثانية غلط إملائي: ما بنغيّر المطابقة الأكيدة، بس بنسأل
        if (best) { let j = i + best.len, extra = []; while (j < toks.length && !toks[j].cut && !known(toks[j].w) && !firstish(toks[j].w)) extra.push(toks[j++].w); const full = best.hit.filter(s => s.w.length === best.run.length && s.w.every((x, k) => same(x, best.run[k]))); if (full.length === 1) best.hit = full; parts.push({ text: [...best.run, ...extra].join(' '), hit: best.hit, sure: best.lvl === 1 && best.hit.length === 1 && !extra.length }); i = j; continue; }
        const fam = ks.filter(s => s.w.slice(1).some(x => same(x, w))); if (fam.length && fam.length <= 6 && !ex) parts.push({ text: w, hit: fam, sure: false }); else parts.push({ bad: w, glue: !toks[i].cut }); i++;
      }
      const iN = parts.findIndex(p => p.hit), iM = parts.findIndex(p => p.mk), trail = iN >= 0 && iM > iN, except = /(^|\s)(الا|عدا|ماعدا|باستثنا)(\s|$)/.test(seg); let cur = mode, lastBad = false;
      if (!trail && iM < 0 && mode === 'here') cur = 'here';
      parts.forEach((p, i) => {
        if (p.mk) { if (!trail) cur = p.mk === 'here' && except ? 'absent' : p.mk; lastBad = false; return; }
        if (p.bad) { if (lastBad && p.glue) out.unknown[out.unknown.length - 1] += ' ' + p.bad; else out.unknown.push(p.bad); lastBad = true; return; } lastBad = false;
        const to = trail ? parts.slice(i).find(x => x.mk)?.mk || mode : cur;
        if (to === 'here') return; if (p.sure) { const id = p.hit[0].id; if (!seen.has(id)) { seen.add(id); out[to].push(id); } } else out.ask.push({ key: p.text + '#' + n++, text: p.text, to, ids: p.hit.map(s => s.id) });
      });
      if (!trail && iM >= 0) mode = cur;
    }
    out.ask = out.ask.map(a => ({ ...a, ids: a.ids.filter(id => !seen.has(id)) })).filter(a => a.ids.length);
    out.none = !out.absent.length && !out.late.length && !out.ask.length && (/(الكل|كلهم|الجميع|جميعهم|جميع الطلاب|كل الطلاب) +(حاضر|حضر|موجود)/.test(t) || /(لا يوجد|ما في|مافي|ما فيه|بدون|لا) +(ولا +)?(غياب|غايب|حدا غايب|احد غايب)/.test(t));
    return out;
  }
  const absentNote = ({ teacher, student, cls, day }) => `السلام عليكم ورحمة الله،\nمعكم ${teacher}.\n\nنحيطكم علمًا بأن الطالب/ة ${student.name} من ${cls.name} غائب/ة عن المدرسة ${day}.\nنرجو إعلامنا بسبب الغياب، مع تمنياتنا له/ا بالسلامة.\n\nشكرًا لتعاونكم.`;

  /* ===== ملفات إكسل: وين عمود الاسم، والهاتف، والشعبة ===== */
  const H = v => base(v).replace(/\s+/g, ' ').trim(), NOTKID = /معلم|مدرس|ولي|الام$|ام الطالب|مستخدم|مدير|ماده|مبحث|بنك|شعبه|صف/;
  const isName = v => { const w = words(v); return w.length >= 2 && w.length <= 8 && !/\d/.test(digits(v)) && /^[\u0621-\u064A]/.test(w[0]); };
  function head(rows) {
    for (let r = 0; r < Math.min(rows.length, 25); r++) {
      const h = rows[r].map(H); let name = h.findIndex(x => x.length < 30 && /^(الاسم|اسم الطالب|اسم الطالبه|اسما الطلبه|اسما الطلاب|الطالب|اسم الطالب الرباعي|الاسم الرباعي|الاسم الكامل|name|student name|student)$/i.test(x)); if (name < 0 && h.filter(Boolean).length > 1) name = h.findIndex(x => x.length < 30 && /اسم|name/i.test(x) && !NOTKID.test(x) && !/^(الاسم الاول|اسم الاب|اسم الجد|اسم العايله|اسم العيله|الاسم الاخير)$/.test(x));
      const bits = ['الاسم الاول|الاول', 'اسم الاب|الاب', 'اسم الجد|الجد', 'اسم العايله|العايله|العيله|الاسم الاخير|اسم العيله'].map(p => h.findIndex(x => new RegExp(`^(${p})$`).test(x))).filter(i => i >= 0);
      if (name >= 0 || bits.length >= 2) return { row: r, h, name: name >= 0 ? [name] : bits };
    }
    return null;
  }
  function roster(sheets) {
    const out = [];
    for (const sh of sheets) {
      let hd = head(sh.rows), from = hd ? hd.row + 1 : 0, cols = hd?.name; const wid = Math.max(0, ...sh.rows.map(r => r.length));
      if (!cols) { let top = 0; for (let c = 0; c < wid; c++) { const n = sh.rows.filter(r => isName(r[c] || '')).length; if (n > top) { top = n; cols = [c]; } } if (!cols) continue; }
      const h = hd?.h || [], tel = []; for (let c = 0; c < wid; c++) { const n = sh.rows.slice(from).filter(r => /^07[789]\d{7}$/.test(phone(r[c] || ''))).length; if (n) tel.push([/ولي|اب|ام|هاتف|جوال|موبايل/.test(h[c] || '') ? 1 : 0, n, c]); } tel.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
      const g = h.findIndex(x => /^(الصف|اسم الصف|الصف الدراسي)$/.test(x)), sec = h.findIndex(x => /^(الشعبه|اسم الشعبه|الشعبه الصفيه|الصف والشعبه|الصف الشعبه)$/.test(x)), map = new Map();
      for (const r of sh.rows.slice(from)) { const nm = cols.map(c => r[c] || '').join(' ').replace(/\s+/g, ' ').trim(); if (hd ? words(nm).length < 1 || /\d/.test(digits(nm)) || /^(المجموع|المعدل|المتوسط|العدد|اسم|الاسم)/.test(H(nm)) : !isName(nm)) continue; const key = [g, sec].filter((x, i, a) => x >= 0 && a.indexOf(x) === i).map(x => r[x]).filter(Boolean).join(' ') || ''; if (!map.has(key)) map.set(key, []); const list = map.get(key), p = tel.map(t => phone(r[t[2]] || '')).find(x => /^07[789]\d{7}$/.test(x)) || null; if (!list.some(x => x.name === nm)) list.push({ name: nm.slice(0, 60), phone: p }); }
      for (const [k, list] of map) if (list.length) out.push({ name: k || (sheets.length > 1 ? sh.name : ''), list });
    }
    return out;
  }
  // نفس الاسم كامل، وإلا اسم أقصر من نفس الشخص. أكثر من واحد يعني ما منعرف
  const lookup = (w, ks) => { const full = ks.filter(s => s.w.length === w.length && s.w.every((x, i) => same(x, w[i]))); return full.length ? full : ks.filter(s => w.length > 1 && s.w.length > 1 && (fits(w, s.w) === 1 || fits(s.w, w) === 1)); };
  const find = (name, list) => { const hit = lookup(words(name), list.map(s => ({ s, w: words(s.name) }))); return hit.length === 1 ? hit[0].s : null; };

  /* ===== سجل الفصل، بنفس أعمدة أجيال ===== */
  const GROUPS = { a: { n: 'التقويم الأول', max: 30 }, b: { n: 'التقويم الثاني', max: 30 }, f: { n: 'نهاية الفصل', max: 40 } };
  const freshParts = () => Object.entries(GROUPS).map(([g, x]) => ({ id: g + '0', g, n: x.n, max: x.max }));
  // مجموع قسم: full يعني كل أجزائه انكتبت
  function group(parts, vals, g) { const ps = parts.filter(p => p.g === g), got = ps.filter(p => vals?.[p.id] !== undefined && vals[p.id] !== null); return { sum: sum(got.map(p => +vals[p.id])), any: got.length > 0, full: ps.length > 0 && got.length === ps.length, max: sum(ps.map(p => p.max)) }; }
  const partName = (parts, p) => parts.filter(x => x.g === p.g).length > 1 || p.n !== GROUPS[p.g].n ? `${GROUPS[p.g].n}، ${p.n}` : p.n;
  const SIGN = 'عاللوح:';
  const pack = (cls, term, parts, students, grades) => { const ok = Object.keys(GROUPS); return SIGN + JSON.stringify({ v: 1, c: cls.name, s: cls.subject, t: term, max: Object.fromEntries(ok.map(g => [g, group(parts, {}, g).max])), k: students.map(s => [s.name, ...ok.map(g => { const x = group(parts, grades[s.id], g); return x.full ? Math.round(x.sum + 1e-9) : null; })]) }); };
  function unpack(text) { try { const t = String(text || '').trim(); if (!t.startsWith(SIGN)) return null; const d = JSON.parse(t.slice(SIGN.length)); return d.v === 1 && Array.isArray(d.k) && d.k.length <= 200 && d.k.every(r => Array.isArray(r) && typeof r[0] === 'string' && r.slice(1, 4).every(x => x === null || (typeof x === 'number' && x >= 0 && x <= 100))) ? d : null; } catch { return null; } }
  // علامات من إكسل لامتحان موجود. الخلية: علامة السؤال، أو حرف الجواب بنموذج أ، أو كلمة غايب
  function marksFrom(sheets, exam, students, now = {}) {
    const qs = exam.questions, ks = students.map(s => ({ ...s, w: words(s.name) })), res = { marks: {}, unknown: [], bad: [], same: 0, error: '' };
    for (const sh of sheets) {
      const hd = head(sh.rows); if (!hd) continue; const map = qs.map(() => -1); let tot = -1;
      hd.h.forEach((x, c) => { if (hd.name.includes(c)) return; const m = x.match(/^(?:س|سوال|السوال|q)? ?(\d{1,2})(?!\d)/i); if (m && qs[m[1] - 1] && map[m[1] - 1] < 0) map[m[1] - 1] = c; else if (qs.some((q, j) => q.n && map[j] < 0 && H(q.n) === x.replace(/ ?[/(:].*$/, ''))) map[qs.findIndex((q, j) => q.n && map[j] < 0 && H(q.n) === x.replace(/ ?[/(:].*$/, ''))] = c; else if (/مجموع|علامه|درجه|total|mark/i.test(x)) tot = c; });
      if (qs.length === 1 && map[0] < 0) map[0] = tot; if (map.every(c => c < 0)) continue; res.cols = map.filter(c => c >= 0).length;
      for (const r of sh.rows.slice(hd.row + 1)) {
        const nm = hd.name.map(c => r[c] || '').join(' ').trim(), w = words(nm); if (!w.length || /^(المجموع|المعدل|المتوسط|العدد)/.test(H(nm))) continue;
        const hit = lookup(w, ks); if (hit.length !== 1 || res.marks[hit[0].id]) { res.unknown.push(nm); continue; }
        const s = hit[0], old = now[s.id] || { away: false, form: 0, answers: {} }, an = { ...old.answers }; let away = false, ch = false, form = old.form, wrong = false;
        if (r.some((v, c) => !hd.name.includes(c) && ABS.test(H(v)))) { if (!old.away) res.marks[s.id] = { away: true, form, answers: old.answers }; else res.same++; continue; }
        const letters = qs.some((q, j) => map[j] >= 0 && q.t !== 'o' && /^[^\d.]/.test(H(r[map[j]] || ''))); if (letters && form) { form = 0; ch = true; }
        qs.forEach((q, j) => { const v = map[j] < 0 ? '' : H(r[map[j]] || '').replace(/[٫,]/g, '.'); if (!v) return; let a;
          if (/^\d+(\.\d+)?$/.test(v)) { const x = +v; if (x > q.max + 1e-9 || (q.t !== 'o' && x !== 0 && Math.abs(x - q.max) > 1e-9)) { wrong = true; return res.bad.push(`${s.name}، ${q.n || `سؤال ${j + 1}`}: ${v}`); } a = q.t === 'o' ? x : x ? q.key : score(q, an[q.i]) === 0 && answered(q, an[q.i]) ? an[q.i] : -1; }
          else { a = q.t === 'm' ? ['ا', 'ب', 'ج', 'د'].indexOf(v) : q.t === 'tf' ? (/^(ص|صح)$/.test(v) ? 0 : /^(خ|خطا)$/.test(v) ? 1 : -1) : -1; if (a < 0) { wrong = true; return res.bad.push(`${s.name}، ${q.n || `سؤال ${j + 1}`}: ${v}`); } }
          if (an[q.i] !== a) { an[q.i] = a; ch = true; } });
        if (wrong) continue; if (ch || old.away && Object.keys(an).length && map.some(c => c >= 0 && r[c])) res.marks[s.id] = { away, form, answers: an }; else res.same++;
      }
      return res;
    }
    res.error = 'ما لقينا عمود الاسم وأعمدة الأسئلة. نزّل ملف إكسل من هون، عبّيه، وارجع ارفعه.'; return res;
  }
  return { LET, TF, LEVELS, MASTER, PASS, sum, fmt, full, answered, score, record, analyse, layout, choice, printable, problems, digits, phone, names, kids, people, message, absent, absentNote, roster, marksFrom, words, find, base, GROUPS, freshParts, group, partName, pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = Logic;
