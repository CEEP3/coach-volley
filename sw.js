// Garde l'appli disponible hors connexion. Change VERSION à chaque mise à jour.
const VERSION = 'coach-volley-v16';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
// Ménage : seulement nos anciennes versions. Les autres applis de la même adresse (Rift Vault, l'Atelier…)
// ont leurs propres copies hors ligne, qu'il ne faut pas effacer.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('coach-volley-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour avoir la dernière version), cache si pas d'internet.
// Le site vitrine (site/) et le serveur des comptes (/pb/) ne passent pas par ici : jamais de copie hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const chemin = new URL(e.request.url).pathname;
  if (chemin.includes('/site/') || chemin.includes('/pb/')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
