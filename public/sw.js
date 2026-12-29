// Keeps the emergency page on the device, and shows it when the portal cannot be reached at all.
// Nothing else is cached: no patient information is ever stored here.
const NOTICE = `<div role="status" style="background:#fbf0d8;border-radius:.75rem;padding:.9rem 1.25rem;margin-bottom:1.5rem">
<strong>We cannot reach the booking website.</strong> It may be down, or your internet may be off.<br>
<a href="" style="display:inline-block;padding:.6rem 0;font-weight:700">Try the website again</a></div>`;
const offline = async () => {
  const html = await (await caches.match('/emergency.html')).text();
  return new Response(html.replace('<main>', `<main>${NOTICE}`), { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
self.addEventListener('install', e => e.waitUntil(caches.open('emergency-v1').then(c => c.add('/emergency.html')).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(offline));
});
