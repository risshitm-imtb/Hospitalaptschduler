// Keeps the emergency page on the device, and shows it when the portal cannot be reached at all.
// Nothing else is cached: no patient information is ever stored here.
self.addEventListener('install', e => e.waitUntil(caches.open('emergency-v1').then(c => c.add('/emergency.html')).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/emergency.html')));
});
