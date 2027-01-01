// عاللوح داخل صفحة «جدول العلامات» بأجيال. بتقرأ الأسماء وبتعبّي الخانات بس: ما بتحفظ، وما بتبعث إشي ع الإنترنت، وما بتنقل الأرقام الوطنية.
(() => {
  const L = Logic, DB = chrome.storage.session, SITE = 'https://diaaalmaharma-alt.github.io/allouh/', NAME = { a: 'التقويم الأول', b: 'التقويم الثاني', f: 'نهاية الفصل' }, TERM = t => t === 2 ? 'الفصل الثاني' : 'الفصل الأول';
  const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim(), shown = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const isField = i => i.matches('input') && ['text', 'number', 'tel', ''].includes(i.getAttribute('type')?.toLowerCase() || '') && shown(i), hasField = e => [...e.querySelectorAll('input,select,textarea')].some(x => x.type !== 'hidden' && shown(x));
  const kind = t => { const x = L.base(t); return /نهاي|نهائي|نهايه/.test(x) ? 'f' : /تقويم/.test(x) ? (/اول/.test(x) ? 'a' : /ثاني/.test(x) ? 'b' : '') : ''; };
  const num = t => { const m = L.digits(t).match(/\d+(\.\d+)?/); return m ? +m[0] : null; }, DATE = /\d+\s*[/-]\s*\d+\s*[/-]\s*\d+/, mid = e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: r.top, b: r.bottom }; };
  const leaf = e => ![...e.children].some(c => txt(c) === txt(e)), isNm = t => t.length > 4 && t.length < 90 && !/\d/.test(L.digits(t)) && L.words(t).length >= 2 && !kind(t);

  /* ===== قراءة الجدول: بالمكان ع الشاشة، مش بطريقة بناء الصفحة ===== */
  function heads() {
    const out = []; for (const e of document.querySelectorAll('th,td,div,span,label,p,a,b,strong,li')) { const t = txt(e); if (t.length > 60 || t.length < 4 || !kind(t) || !shown(e) || !leaf(e) || hasField(e)) continue;
      let max = num(t), p = e; for (let i = 0; max === null && i < 2 && (p = p.parentElement); i++) { const u = txt(p); if (u.length > 60 || hasField(p)) break; max = num(u); } if (max === null || max > 100 || DATE.test(L.digits(txt(p)))) continue; out.push({ g: kind(t), max, ...mid(e) }); }
    return out;
  }
  function scan() {
    const hs = heads(), fields = [...document.querySelectorAll('input')].filter(isField); if (!hs.length || !fields.length) return { rows: [], heads: hs.length, fields: fields.length };
    const top = Math.min(...hs.map(h => h.t)), col = [...document.querySelectorAll('th,td,div,span,label,b,strong')].filter(e => /^(الطالب|اسم الطالب|الاسم|الطلبه|اسم الطالبه)$/.test(L.base(txt(e)).trim()) && shown(e) && leaf(e)).map(mid).filter(m => Math.abs(m.t - top) < 60)[0];
    const names = [...document.querySelectorAll('td,th,div,span,a,label,p,b,strong')].filter(e => { const t = txt(e); return isNm(t) && shown(e) && leaf(e) && !hasField(e); }).map(e => ({ name: txt(e), ...mid(e) })).filter(n => n.t > top && (!col || Math.abs(n.x - col.x) < 190));
    const rows = new Map();
    for (const i of fields) { const m = mid(i), h = hs.filter(h => h.t < m.t && Math.abs(h.x - m.x) < 140).sort((p, q) => Math.abs(p.x - m.x) - Math.abs(q.x - m.x))[0]; if (!h) continue;
      const n = names.filter(n => m.y > n.t - 14 && m.y < n.b + 14).sort((p, q) => Math.abs(p.y - m.y) - Math.abs(q.y - m.y) || q.name.length - p.name.length)[0]; if (!n) continue; const k = Math.round(n.y) + n.name; if (!rows.has(k)) rows.set(k, { name: n.name, y: n.y, cells: {} }); rows.get(k).cells[h.g] = { el: i, max: h.max, lock: i.disabled || i.readOnly }; }
    return { rows: [...rows.values()].sort((a, b) => a.y - b.y), heads: hs.length, fields: fields.length, names: names.length };
  }
  // العدد ممكن يكون بعنصر لحاله جنب الكلمة
  const total = () => { for (const e of [...document.querySelectorAll('div,span,td,p,label,b')].filter(e => /عدد السجلات (الكلي|الاجمالي)|اجمالي (عدد )?السجلات/.test(L.base(txt(e))) && txt(e).length < 90 && shown(e)).reverse()) for (let p = e, i = 0; p && i < 3; p = p.parentElement, i++) { const m = L.digits(L.base(txt(p))).match(/(?:الكلي|السجلات|الاجمالي)\s*[:：]?\s*(\d{1,3})(?!\d)/); if (m) return +m[1]; } return null; };
  const pageBtn = (nx, below) => [...document.querySelectorAll('a,button,span,li,input[type=button],input[type=submit]')].filter(e => (L.digits(txt(e)) || e.value) === nx && shown(e) && mid(e).y > below).sort((p, q) => q.matches('a,button,input') - p.matches('a,button,input') || p.children.length - q.children.length)[0];
  const sig = sc => sc.rows.map(r => r.name).join('|');
  // قيمة حقل من حقول البحث فوق
  function field(label) {
    const l = [...document.querySelectorAll('label,span,div,td,p,legend')].find(e => L.base(txt(e)).replace(/[*:]/g, '').trim() === label && shown(e) && leaf(e)); if (!l) return '';
    for (let p = l.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) { const sel = [...p.querySelectorAll('select')]; if (sel.length === 1) return (sel[0].selectedOptions[0]?.textContent || '').trim(); const on = p.querySelector('input[type=radio]:checked'); if (on) { const t = (on.labels?.[0] && txt(on.labels[0])) || txt(on.parentElement); if (t) return t; }
      const opts = [...p.querySelectorAll('button,a,li,span,div,label')].filter(e => e !== l && !e.contains(l) && !l.contains(e) && shown(e) && ![...e.children].some(c => txt(c)) && !/^[*:\s]+$/.test(txt(e)) && !hasField(e) && txt(e) && txt(e) !== txt(l) && txt(e).length < 60); if (!opts.length) continue; if (opts.length === 1) return txt(opts[0]);
      const act = opts.find(e => e.closest('[aria-selected=true],[aria-checked=true],[aria-pressed=true],.active,.selected,.checked') && p.contains(e.closest('[aria-selected=true],[aria-checked=true],[aria-pressed=true],.active,.selected,.checked'))); if (act) return txt(act);
      // المختار لونه غامق والباقي أبيض
      const hue = e => { let top = 0; for (let x = e; x && x !== p; x = x.parentElement) { const c = (getComputedStyle(x).backgroundColor.match(/[\d.]+/g) || []).map(Number); if (c.length === 4 && c[3] === 0) continue; top = Math.max(top, Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3))); } return top; }, by = opts.map(e => [hue(e), e]).sort((a, b) => b[0] - a[0]); return by[0][0] > 50 && by[0][0] - by[1][0] > 30 ? txt(by[0][1]) : ''; }
    return '';
  }
  const about = () => { const g = field('الصف'), s = field('الشعبه'), t = L.base(field('الفصل الدراسي')); return { name: [g, s].filter(x => x && x.length < 25).join(' '), subject: field('المبحث').slice(0, 40), term: /ثاني/.test(t) ? 2 : /اول/.test(t) ? 1 : 0 }; };

  /* ===== التعبئة ===== */
  function plan(d, sc) {
    const kids = d.k.map(([name, a, b, f]) => ({ name, a, b, f })), out = { jobs: [], miss: [], hit: 0, same: 0, over: 0, lock: 0, err: '' };
    const found = sc.rows.map(r => L.find(r.name, kids));
    sc.rows.forEach((r, i) => { const k = found[i]; if (!k || found.filter(x => x === k).length > 1) return out.miss.push(r.name); out.hit++;
      for (const g of ['a', 'b', 'f']) { const c = r.cells[g], v = k[g]; if (!c || v === null || v === undefined) continue; if (c.max !== d.max[g]) { out.err = `${NAME[g]} بأجيال من ${c.max}، وبعاللوح من ${d.max[g]}. صلّحها بالسجل.`; continue; } const cur = L.digits(c.el.value).trim(); if (cur !== '' && +cur === v) { out.same++; continue; } if (c.lock) { out.lock++; continue; } const over = cur !== '' && +cur !== 0; if (over) out.over++; out.jobs.push({ name: r.name, g, v, over }); } });
    return out;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms)), cellNow = (n, g) => scan().rows.find(r => r.name === n)?.cells[g]?.el;
  function put(el, v) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; el.focus({ preventScroll: true }); set.call(el, String(v)); for (const t of ['input', 'keyup', 'change']) el.dispatchEvent(new Event(t, { bubbles: true })); el.blur(); }
  async function fill(jobs, tick) {
    const els = new Map(); for (const r of scan().rows) for (const g in r.cells) els.set(r.name + g, r.cells[g].el);
    for (let i = 0; i < jobs.length; i++) { const j = jobs[i]; let el = els.get(j.name + j.g); if (!el?.isConnected) { for (let t = 0; t < 20 && !(el = cellNow(j.name, j.g)); t++) await wait(250); } if (el) { put(el, j.v); tick(i + 1); await wait(25); } }
    await wait(400); const now = scan().rows, bad = []; for (const j of jobs) { const c = now.find(r => r.name === j.name)?.cells[j.g]; if (c && c.el.value !== '' && +L.digits(c.el.value) === j.v) { c.el.style.setProperty('background', '#d5f5e6', 'important'); c.el.style.setProperty('outline', '2px solid #0e8f78', 'important'); } else bad.push(j.name); } return bad;
  }

  /* ===== اللوحة ===== */
  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483000'; const R = box.attachShadow({ mode: 'closed' });
  R.innerHTML = `<style>*{box-sizing:border-box}:host{all:initial}div,button,p{font:16px/1.6 Tahoma,Arial,sans-serif;direction:rtl}label{font:16px/1.6 Tahoma,Arial,sans-serif;direction:rtl;display:flex;gap:8px;align-items:center;margin-top:10px}button{cursor:pointer;border-radius:10px;border:1.5px solid #b9cdc5;background:#fff;color:#17302a;padding:9px 14px;font-weight:700;width:100%;margin-top:8px}.go{background:#0e8f78;color:#fff;border-color:#0e8f78}.s{width:auto;margin-inline-end:6px;padding:5px 12px}.s[aria-pressed=true]{background:#0f3a30;color:#fff}#t{width:auto;background:#0f3a30;color:#fff;border:3px solid #8a5a33;padding:10px 18px;font-size:18px;box-shadow:0 6px 20px #0005}#p{width:330px;max-height:80vh;overflow:auto;background:#fff;color:#17302a;border:3px solid #0f3a30;border-radius:16px;padding:14px;margin-bottom:10px;box-shadow:0 10px 40px #0006}[hidden]{display:none!important}p{margin:6px 0}.w{background:#fdf0cf;color:#6b4700;border-radius:10px;padding:8px 10px}.b{background:#fde5e1;color:#9c1f18;border-radius:10px;padding:8px 10px}.k{background:#dff5ec;border-radius:10px;padding:8px 10px}button:focus-visible{outline:3px solid #ffb300}button:disabled{opacity:.5}</style><div id="p" role="dialog" aria-label="عاللوح" hidden></div><button id="t" type="button">عاللوح</button>`;
  const $ = i => R.getElementById(i), on = (i, f) => { const e = $(i); if (e) e.onclick = f; }; let keep = true, pick = null, term = 0, busy = false, last = '', got = null;
  const load = async k => { try { return (await DB.get(k))[k]; } catch { return undefined; } };
  async function draw(force) {
    if (busy || $('p').hidden) return; const sc = scan(), list = ((await load('packs')) || []).map(L.unpack).filter(Boolean), key = sig(sc) + list.length + (await load('at')) + pick + term + keep; if (!force && key === last) return; last = key;
    const foot = '<button id="x">إغلاق</button>', close = () => on('x', () => { $('p').hidden = true; });
    if (!sc.rows.length) { const open = sc.fields > 3 && sc.heads; $('p').innerHTML = (open ? `<p class="b">الجدول مفتوح، بس ما قدرنا نقرأه.</p><p>انسخ التقرير وابعثه لضياء. فيه شكل الصفحة بس، بدون أسماء ولا أرقام.</p>` : '<p class="w">اختار الصف والشعبة والمبحث، واكبس «ابحث».</p>') + `<button id="rep">انسخ تقرير المشكلة</button>${foot}`; on('rep', report); return close(); }
    const ab = about(); if (!term) term = ab.term || ([2, 3, 4, 5, 6, 7].includes(new Date().getMonth() + 1) ? 2 : 1);
    const cand = list.filter(d => d.t === term).map(d => ({ d, q: plan(d, sc) })).filter(x => x.q.hit >= Math.max(1, sc.rows.length / 2)).sort((p, q) => (L.base(q.d.s) === L.base(ab.subject)) - (L.base(p.d.s) === L.base(ab.subject)) || q.q.hit - p.q.hit), cur = cand.find(x => x.d.c + x.d.s === pick) || cand[0];
    const n = total(), bring = `<button id="bring" class="${cur ? '' : 'go'}">${cur ? 'حدّث أسماء الصف بعاللوح' : 'جيب هالصف لعاللوح'}</button>`, tb = `<p>${[1, 2].map(t => `<button class="s" id="t${t}" aria-pressed="${term === t}">${TERM(t)}</button>`).join('')}</p>`;
    if (!cur) $('p').innerHTML = `<p>بالصفحة ${sc.rows.length} طالب${n > sc.rows.length ? ` من ${n}` : ''}.</p><p class="w">${list.length ? 'هالصف مش موجود بعاللوح، أو ما دخلتله علامات بـ' + TERM(term) + '.' : 'إذا عندك علامات بعاللوح، افتحه بتبويب ثاني عشان يوصلوا لهون.'}</p>${list.length ? tb : ''}${bring}<button id="site">افتح عاللوح</button>${foot}`;
    else { const q = cur.q, jobs = q.jobs.filter(j => keep || !j.over), none = !jobs.length;
      $('p').innerHTML = `<p><b>${esc(cur.d.c)}</b>، ${esc(cur.d.s)}</p>${tb}${cand.length > 1 ? `<p>${cand.slice(0, 5).map((x, i) => `<button class="s" id="c${i}" aria-pressed="${x === cur}">${esc(x.d.c)}، ${esc(x.d.s)}</button>`).join('')}</p>` : ''}${q.err ? `<p class="b">${esc(q.err)}</p>` : `<p class="k">${none ? (q.lock ? 'أجيال مسكّر إدخال هالعلامات هلأ.' : q.same ? 'كل العلامات مكتوبة صح ✓' : 'ما في علامات جاهزة لهالصفحة بعاللوح.') : `العلامات الجاهزة للتعبئة: <b>${jobs.length}</b>`}</p>${q.over ? `<label><input type="checkbox" id="ov" ${keep ? 'checked' : ''}> غيّر كمان المكتوبة من قبل (${q.over})</label>` : ''}`}${q.miss.length ? `<p class="w">ما رح نلمسهم، مش موجودين بعاللوح: ${q.miss.slice(0, 6).map(esc).join('، ')}${q.miss.length > 6 ? '...' : ''}</p>` : ''}${q.err || none ? '' : '<button id="f" class="go">عبّي</button>'}${bring}${foot}`;
      if ($('ov')) $('ov').onchange = e => { keep = e.target.checked; draw(); }; cand.slice(0, 5).forEach((x, i) => on('c' + i, () => { pick = x.d.c + x.d.s; draw(); }));
      on('f', async () => { busy = true; const b = $('f'); b.disabled = true; const bad = await fill(jobs, i => { b.textContent = `${i} من ${jobs.length}`; }); $('p').innerHTML = `${bad.length ? `<p class="b">ما انكتبوا، اكتبهم بإيدك: ${[...new Set(bad)].slice(0, 8).map(esc).join('، ')}</p>` : `<p class="k"><b>انعبّت العلامات (${jobs.length}) ✓</b></p>`}<p><b>راجع اللي بالأخضر، واكبس «حفظ» تبع أجيال.</b></p>${n > sc.rows.length ? '<p>بعد الحفظ انتقل للصفحة الثانية، واكبس «عبّي» كمان مرة.</p>' : ''}<button id="ok">تمام</button>`; on('ok', () => { busy = false; last = ''; $('p').hidden = true; }); }); }
    [1, 2].forEach(t => on('t' + t, () => { term = t; draw(); })); on('site', () => window.open(SITE, '_blank')); on('bring', bringClass); close();
  }
  // بتجمع الأسماء من كل الصفحات، وبتفتح عاللوح فيهم
  async function bringClass() { const ab = about(); got = { name: ab.name, subject: ab.subject, names: [], total: total(), seen: '', page: 1, at: Date.now() }; await DB.set({ got }); collect(); }
  async function collect() {
    if (!got || busy) return; busy = true; $('p').hidden = false; const say = h => { $('p').innerHTML = h + '<button id="stop">إلغاء</button>'; on('stop', async () => { got = null; busy = false; last = ''; await DB.remove('got'); draw(true); }); };
    while (got) { const sc = scan(), s = sig(sc); if (sc.rows.length && s !== got.seen) { got.seen = s; for (const r of sc.rows) if (!got.names.includes(r.name)) got.names.push(r.name); await DB.set({ got }); }
      if (!got) return; const nx = String(got.page + 1), btn = pageBtn(nx, Math.max(0, ...sc.rows.map(r => r.y))), of = got.total ? ` من ${got.total}` : ''; if (got.page > 12 || (got.total ? got.names.length >= got.total : !btn)) break; say(`<p class="k">جمعنا ${got.names.length}${of}...</p>`);
      got.page++; await DB.set({ got }); if (btn) { btn.setAttribute('data-allouh-page', ''); document.dispatchEvent(new Event('allouh-page')); } else say(`<p class="w">جمعنا ${got.names.length}${of}. انتقل للصفحة ${nx} من تحت الجدول، وبنكمّل لحالنا.</p>`);
      for (let i = 0; got && i < (btn ? 40 : 1200); i++) { await wait(250); const now = scan(); if (now.rows.length && sig(now) !== got.seen) break; if (btn && i === 39) say(`<p class="w">جمعنا ${got.names.length}${of}. انتقل للصفحة ${nx} من تحت الجدول، وبنكمّل لحالنا.</p>`); }
      if (btn && got && sig(scan()) === got.seen) for (let i = 0; got && i < 1200 && sig(scan()) === got.seen; i++) await wait(250); }
    if (!got) return; const d = { name: got.name, subject: got.subject, names: got.names, at: Date.now() }; await DB.set({ incoming: d }); await DB.remove('got'); got = null; $('p').innerHTML = `<p class="k"><b>جمعنا ${d.names.length} طالب ✓</b></p><button id="site" class="go">كمّل بعاللوح</button>`; on('site', () => { window.open(SITE, '_blank'); busy = false; last = ''; $('p').hidden = true; });
  }
  // تقرير عن شكل الصفحة: كل نص بيصير «س» وكل رقم «0»، عشان ما يطلع اسم ولا رقم وطني
  async function report() {
    const clean = v => String(v || '').replace(/[\u0600-\u06FF]+/g, 'س').replace(/\d/g, '0').slice(0, 60), sk = (e, d) => { if (d > 7) return '…'; const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).map(n => kind(n.data) || /الطالب|الرقم الوطني|المجموع/.test(n.data) ? clean('') + '[' + (kind(n.data) || 'عنوان') + (num(n.data) !== null ? '#' : '') + ']' : clean(n.data.trim())).join(' '); return `<${e.tagName.toLowerCase()}${e.className && typeof e.className === 'string' ? ' .' + clean(e.className) : ''}${e.matches('input') ? ` type=${e.type}${e.disabled ? ' disabled' : ''}${e.readOnly ? ' readonly' : ''}${shown(e) ? '' : ' hidden'}` : ''}>${t}${[...e.children].slice(0, 8).map(c => sk(c, d + 1)).join('')}`; };
    const f = [...document.querySelectorAll('input')].filter(isField), s = scan(); let r = f[Math.min(4, f.length - 1)]; for (let i = 0; r?.parentElement && i < 6; i++) { r = r.parentElement; if (r.querySelectorAll('input').length >= 4) break; } const t = `تقرير عاللوح ${chrome.runtime.getManifest().version} | عناوين ${s.heads} خانات ${s.fields} أسماء ${s.names ?? '-'} إطارات ${document.querySelectorAll('iframe').length}\n${r ? sk(r, 0).slice(0, 5000) : ''}`;
    try { await navigator.clipboard.writeText(t); $('rep').textContent = 'انتسخ ✓ ابعثه لضياء'; } catch { $('rep').textContent = 'ما قدرنا ننسخ'; }
  }
  on('t', () => { $('p').hidden = !$('p').hidden; last = ''; term = 0; draw(true); });
  setInterval(() => draw(), 1200); document.documentElement.append(box);
  (async () => { await wait(300); const g = await load('got'); if (g && Date.now() - g.at < 180000) { got = g; collect(); } })();
})();
