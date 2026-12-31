/* global self, caches, fetch, Request, Response, URL */
// Shows a page of the application, instead of an error of the browser, when the server cannot be
// reached. Nothing else is kept on the device: neither the interface nor any personal data.
// Change the version with `offline.html`: browsers only install this file again when it changes.
const cacheName = 'smi-offline-v1';
const offlinePage = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.add(new Request(offlinePage, { cache: 'reload' }));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((name) => name !== cacheName).map((name) => caches.delete(name)),
      );
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // The exchanges with the identity provider also open addresses of the API: leave them alone.
  const isPageView =
    request.mode === 'navigate' &&
    request.method === 'GET' &&
    !new URL(request.url).pathname.startsWith('/api/');
  if (!isPageView) return;
  event.respondWith(
    fetch(request).catch(async () => (await caches.match(offlinePage)) ?? Response.error()),
  );
});
