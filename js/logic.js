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
  return { LET, TF, LEVELS, MASTER, PASS, sum, fmt, full, answered, score, record, analyse, layout, choice, printable, problems, digits, phone, names, kids, people, message };
})();
if (typeof module !== 'undefined') module.exports = Logic;
