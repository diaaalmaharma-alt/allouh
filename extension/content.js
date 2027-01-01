// عاللوح داخل صفحة «جدول العلامات» بأجيال. بتعبّي الخانات بس: لا بتحفظ، ولا بتبعث إشي برّا الصفحة، ولا بتقرأ الأرقام الوطنية.
(() => {
  const L = Logic, NAME = { a: 'التقويم الأول', b: 'التقويم الثاني', f: 'نهاية الفصل' }, esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const txt = e => (e.textContent || '').replace(/\s+/g, ' ').trim(), shown = e => e.getClientRects().length > 0;
  const kind = t => { const x = L.base(t); return /نهاي|نهاءي/.test(x) ? 'f' : /تقويم/.test(x) ? (/اول/.test(x) ? 'a' : /ثاني/.test(x) ? 'b' : '') : ''; };
  const headMax = t => { const m = L.digits(t).match(/\d+(\.\d+)?/); return m ? +m[0] : null; };
  // الاسم: أطول نص عربي من كلمتين أو أكثر بالسطر
  function nameIn(row) { let best = ''; for (const e of row.querySelectorAll('*')) { if (e.closest('select,script,style') || e.querySelector('input,select')) continue; const t = txt(e); if (t.length < 90 && !/\d/.test(L.digits(t)) && L.words(t).length >= 2 && t.length > best.length) best = t; } return best; }
  function rowOf(inp) { const tr = inp.closest('tr'); if (tr) return tr; let e = inp.parentElement; for (let i = 0; e && i < 10; i++, e = e.parentElement) if (nameIn(e)) return e; return null; }
  function scan() {
    const heads = [...document.querySelectorAll('th,td,div,span,label,p,a')].filter(e => shown(e) && !e.querySelector('input') && txt(e).length < 45 && !/\d+\s*\/\s*\d+\s*\/\s*\d+/.test(L.digits(txt(e))) && kind(txt(e)) && headMax(txt(e)) !== null && ![...e.children].some(c => txt(c) === txt(e))).map(e => { const r = e.getBoundingClientRect(); return { g: kind(txt(e)), max: headMax(txt(e)), x: r.left + r.width / 2, y: r.top, cell: e.closest('th,td') }; });
    const rows = new Map(); let lost = 0;
    for (const i of document.querySelectorAll('input[type=text],input[type=number],input[type=tel],input:not([type])')) {
      if (!shown(i) || i.disabled || i.readOnly) continue; const row = rowOf(i), name = row && nameIn(row); if (!name) continue;
      const r = i.getBoundingClientRect(), x = r.left + r.width / 2, td = i.closest('td'), tb = i.closest('table');
      const h = (td && heads.find(h => h.cell && h.cell.closest('table') === tb && h.cell.cellIndex === td.cellIndex && h.y < r.top)) || heads.filter(h => h.y < r.top && Math.abs(h.x - x) < 130).sort((p, q) => Math.abs(p.x - x) - Math.abs(q.x - x))[0];
      if (!h) { lost++; continue; } if (!rows.has(row)) rows.set(row, { row, name, cells: {} }); rows.get(row).cells[h.g] = { el: i, max: h.max };
    }
    return { rows: [...rows.values()], lost };
  }
  function plan(d, sc) {
    const kids = d.k.map(([name, a, b, f]) => ({ name, a, b, f })), jobs = [], out = { jobs, miss: [], hit: 0, same: 0, over: 0, err: '' };
    for (const r of sc.rows) { const k = L.find(r.name, kids), twin = sc.rows.filter(x => x !== r && k && L.find(x.name, kids) === k).length; if (!k || twin) { out.miss.push(r.name); continue; } out.hit++;
      for (const g of ['a', 'b', 'f']) { const c = r.cells[g], v = k[g]; if (!c || v === null || v === undefined) continue; if (c.max !== d.max[g]) { out.err = `${NAME[g]} بأجيال من ${c.max}، وعندك بعاللوح من ${d.max[g]}. صلّحها بالسجل وانسخ من جديد.`; continue; } const cur = L.digits(c.el.value).trim(); if (cur !== '' && +cur === v) { out.same++; continue; } const over = cur !== '' && +cur !== 0; if (over) out.over++; jobs.push({ name: r.name, g, v, over, cur }); } }
    if (sc.rows.length && out.hit < sc.rows.length / 2) out.err = `بس ${out.hit} من ${sc.rows.length} أسماء طابقت. شكلك فاتح شعبة غير «${d.c}».`;
    return out;
  }
  const wait = ms => new Promise(r => setTimeout(r, ms)), cellNow = (n, g) => scan().rows.find(r => r.name === n)?.cells[g]?.el;
  function put(el, v) { const win = el.ownerDocument.defaultView, set = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set; el.focus({ preventScroll: true }); set.call(el, String(v)); for (const t of ['input', 'keyup', 'change']) el.dispatchEvent(new Event(t, { bubbles: true })); el.blur(); }
  async function fill(jobs, tick) {
    const els = new Map(); for (const r of scan().rows) for (const g in r.cells) els.set(r.name + g, r.cells[g].el);
    for (let i = 0; i < jobs.length; i++) { const j = jobs[i]; let el = els.get(j.name + j.g); if (!el?.isConnected) { for (let t = 0; t < 20 && !(el = cellNow(j.name, j.g)); t++) await wait(250); } if (el) { put(el, j.v); tick(i + 1); await wait(25); } }
    await wait(400); const now = scan().rows, bad = []; for (const j of jobs) { const c = now.find(r => r.name === j.name)?.cells[j.g]; if (c && +L.digits(c.el.value) === j.v && c.el.value !== '') { c.el.style.setProperty('background', '#d5f5e6', 'important'); c.el.style.setProperty('outline', '2px solid #0e8f78', 'important'); } else bad.push(j.name); }
    return bad;
  }

  const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483000'; const R = box.attachShadow({ mode: 'closed' });
  R.innerHTML = `<style>*{box-sizing:border-box}:host{all:initial}div,button,p,label,textarea{font:16px/1.6 Tahoma,Arial,sans-serif;direction:rtl}button{cursor:pointer;border-radius:10px;border:1.5px solid #b9cdc5;background:#fff;color:#17302a;padding:9px 14px;font-weight:700;width:100%;margin-top:8px}.go{background:#0e8f78;color:#fff;border-color:#0e8f78}#t{width:auto;background:#0f3a30;color:#fff;border:3px solid #8a5a33;padding:10px 18px;font-size:18px;box-shadow:0 6px 20px #0005}#p{width:340px;max-height:80vh;overflow:auto;background:#fff;color:#17302a;border:3px solid #0f3a30;border-radius:16px;padding:14px;margin-bottom:10px;box-shadow:0 10px 40px #0006}p{margin:6px 0}.w{background:#fdf0cf;color:#6b4700;border-radius:10px;padding:8px 10px}.b{background:#fde5e1;color:#9c1f18;border-radius:10px;padding:8px 10px}.k{background:#dff5ec;border-radius:10px;padding:8px 10px}textarea{width:100%;height:70px;margin-top:8px}label{display:flex;gap:8px;align-items:center;margin-top:10px}button:focus-visible{outline:3px solid #ffb300}button:disabled{opacity:.5}</style><div id="p" role="dialog" aria-label="عاللوح" hidden></div><button id="t" type="button">عاللوح</button>`;
  const $ = i => R.getElementById(i), on = (i, f) => { const e = $(i); if (e) e.onclick = f; }; let data = null, keep = true;
  const home = msg => { const n = scan().rows.length; $('p').innerHTML = `${msg || ''}${n ? `<p>بالصفحة ${n} طالب.</p>` : '<p class="w">ما في جدول علامات مفتوح. اختار الصف والشعبة والمبحث، واكبس «ابحث».</p>'}<button id="paste" class="go" ${n ? '' : 'disabled'}>الصق العلامات</button><button id="names" ${n ? '' : 'disabled'}>انسخ الأسماء لعاللوح</button><button id="x">إغلاق</button>`; on('paste', paste); on('names', names); on('x', () => { $('p').hidden = true; }); };
  async function paste() { let t = ''; try { t = await navigator.clipboard.readText(); } catch { /* بنطلب لصق بالإيد */ } take(t); }
  function take(t) { data = L.unpack(t); if (data) return review(); $('p').innerHTML = `<p class="w">ما لقينا علامات منسوخة. من سجل الصف بعاللوح اكبس «انسخ لأجيال»، أو الصق النص هون.</p><textarea id="ta" aria-label="النص المنسوخ"></textarea><button id="go2" class="go">كمّل</button><button id="bk">رجوع</button>`; on('go2', () => take($('ta').value)); on('bk', () => home()); }
  function review() {
    const sc = scan(), q = plan(data, sc), jobs = q.jobs.filter(j => keep || !j.over);
    $('p').innerHTML = `<p><b>${esc(data.c)}</b>، ${esc(data.s)}، الفصل ${data.t === 1 ? 'الأول' : 'الثاني'}</p>${q.err ? `<p class="b">${esc(q.err)}</p>` : `<p class="k">طابق ${q.hit} من ${sc.rows.length} بهالصفحة. العلامات اللي رح تتعبّى: ${jobs.length}${q.same ? `. ومكتوب صح من قبل: ${q.same}` : ''}.</p>${q.over ? `<label><input type="checkbox" id="ov" ${keep ? 'checked' : ''}> غيّر كمان العلامات المكتوبة من قبل (${q.over})</label>` : ''}`}${q.miss.length ? `<p class="w">ما رح نلمسهم، مش موجودين بالسجل: ${q.miss.slice(0, 8).map(esc).join('، ')}${q.miss.length > 8 ? '...' : ''}</p>` : ''}${q.err ? '' : `<button id="f" class="go" ${jobs.length ? '' : 'disabled'}>عبّي</button>`}<button id="bk">رجوع</button>`;
    if ($('ov')) $('ov').onchange = e => { keep = e.target.checked; review(); }; on('bk', () => home());
    on('f', async () => { const b = $('f'); b.disabled = true; $('bk').disabled = true; const bad = await fill(jobs, n => { b.textContent = `${n} من ${jobs.length}`; }); $('p').innerHTML = `${bad.length ? `<p class="b">${bad.length} ما انكتبوا، اكتبهم بإيدك: ${[...new Set(bad)].slice(0, 8).map(esc).join('، ')}</p>` : `<p class="k"><b>انعبّت العلامات (${jobs.length}) ✓</b></p>`}<p><b>راجع اللي بالأخضر، واكبس «حفظ» تبع أجيال.</b></p><p>إذا في صفحة ثانية، احفظ هاي أول، وانتقل إلها، والصق كمان مرة.</p><button id="bk">تمام</button>`; on('bk', () => home()); });
  }
  async function names() { const l = scan().rows.map(r => r.name), t = l.join('\n'); try { await navigator.clipboard.writeText(t); home(`<p class="k">انتسخ ${l.length} اسم، بدون أرقام وطنية. الصقهم بعاللوح وأنت بتضيف الصف. إذا في صفحة ثانية، كرّر فيها.</p>`); } catch { $('p').innerHTML = `<p>انسخ الأسماء من هون:</p><textarea id="ta"></textarea><button id="bk">رجوع</button>`; $('ta').value = t; $('ta').select(); on('bk', () => home()); } }
  on('t', () => { $('p').hidden = !$('p').hidden; if (!$('p').hidden) home(); });
  document.documentElement.append(box);
})();
