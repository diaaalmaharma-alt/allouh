// وظيفته وحدة: يستقبل رسالة الواتس من زر «مشاركة» ع الهاتف نفسه، بدون ما تطلع ع الإنترنت
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'POST' || u.origin !== location.origin || !u.pathname.endsWith('/share')) return;
  e.respondWith((async () => { const f = await e.request.formData(), t = ['title', 'text'].map(k => f.get(k)).filter(x => typeof x === 'string' && x).join('\n').slice(0, 5000); const c = await caches.open('allouh-share'); await c.put('shared', new Response(t)); return Response.redirect('./#/absent', 303); })());
});
