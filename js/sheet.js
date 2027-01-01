// إكسل من جهة الصفحة: بيفتح العامل، وبياخذ الجواب، وبيسكره
const Sheet = (() => {
  const ask = (msg, move = []) => new Promise((ok, no) => {
    const w = new Worker('js/sheet-worker.js?v=2'), end = (f, x) => { clearTimeout(t); w.terminate(); f(x); }, t = setTimeout(() => end(no, new Error('file')), 40000);
    w.onmessage = e => e.data.err ? (console.warn(e.data.err), end(no, new Error('file'))) : end(ok, e.data.ok); w.onerror = e => { e.preventDefault(); end(no, new Error('net')); }; w.postMessage(msg, move);
  });
  async function read(file) { if (file.size > 6e6) throw new Error('bigfile'); const buf = await file.arrayBuffer(); return ask({ buf }, [buf]); }
  async function save(name, spec) { const b = new Blob([await ask({ spec })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name.replace(/[^\p{L}\p{M}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim() + '.xlsx'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  return { read, save };
})();
