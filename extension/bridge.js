// داخل موقع عاللوح: بيوصّل بين الموقع وصفحة أجيال، ع نفس الجهاز
(() => {
  const say = m => window.postMessage({ src: 'allouh-ext', ...m }, location.origin), V = chrome.runtime.getManifest().version, S = chrome.storage.session;
  const give = async () => { try { const { incoming } = await S.get('incoming'); if (incoming) say({ type: 'class', data: incoming }); } catch { /* بيجهز بعد لحظة */ } };
  addEventListener('message', async e => {
    if (e.source !== window || e.origin !== location.origin || e.data?.src !== 'allouh-app') return; const m = e.data;
    try { if (m.type === 'ping') { say({ type: 'hello', v: V }); give(); } else if (m.type === 'packs' && Array.isArray(m.packs)) await S.set({ packs: m.packs.filter(x => typeof x === 'string').slice(0, 100), att: Array.isArray(m.att) ? m.att.slice(0, 60) : [], at: Date.now() }); else if (m.type === 'got') await S.remove('incoming'); else if (m.type === 'clear') await S.clear(); } catch (x) { console.warn(x); }
  });
  chrome.storage.onChanged.addListener((c, a) => { if (a === 'session' && c.incoming?.newValue) give(); }); say({ type: 'hello', v: V });
})();
