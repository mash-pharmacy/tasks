// بيجيب دايماً أحدث نسخة من الاستضافة
self.addEventListener('fetch', e => {
  if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin)
    e.respondWith(fetch(e.request, { cache: 'no-cache' }));
});
