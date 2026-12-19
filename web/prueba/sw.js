// 19 dic 2026: service worker de la VERSIÓN DE PRUEBA. No guarda nada: siempre baja lo último (así se ven los cambios al momento).
// Solo está para que el celular deje instalarla como app («Billar RD Prueba»).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
