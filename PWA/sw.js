const CACHE_NAME = 'osobniweb-static-v10';

const PRECACHE_URLS = [
    '/PWA/offline.html',
    '/style.css',
    '/novy.css',
    '/PWA/pwa.js',
    '/PWA/manifest.webmanifest',
    '/favicon.ico',
    '/img/favicon.png',
    '/img/favicon.svg',
    '/img/logo-wordmark-dark.png',
    '/img/logo-wordmark-light.png',
    '/PWA/icons/icon-192.png',
    '/PWA/icons/icon-512.png',
    '/PWA/icons/icon-maskable-512.png',
    '/PWA/icons/apple-touch-icon.png',
    '/img/Instagram_icon.png',
    '/img/fac.png',
    '/img/git.png',
];

const PROTECTED_PREFIXES = ['/api/', '/kucharka/', '/ukoly/', '/fotky/', '/server/', '/downloads/'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE_NAME)
                        .map((key) => caches.delete(key))
                )
            )
            .then(() => self.clients.claim())
    );
});

function isBypassedPath(pathname) {
    if (pathname === '/PWA/sw.js') return true;
    return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

self.addEventListener('fetch', (event) => {
    const { request } = event;

    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    // API požadavky a chráněné sekce jdou vždy přímo na server (nikdy se necachují)
    if (isBypassedPath(url.pathname)) return;

    // Navigace: vždy nejdřív server, při výpadku internetu offline stránka
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request).catch(() => caches.match('/PWA/offline.html'))
        );
        return;
    }

    // Ikony a obrázky: cache-first
    if (url.pathname.startsWith('/img/') || url.pathname.startsWith('/PWA/icons/')) {
        event.respondWith(
            caches.match(request).then((cached) => {
                if (cached) return cached;
                return fetch(request).then((response) => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                    }
                    return response;
                });
            })
        );
        return;
    }

    // CSS, JS a manifest: network-first s fallbackem do cache
    event.respondWith(
        fetch(request)
            .then((response) => {
                if (response.ok) {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            })
            .catch(() => caches.match(request))
    );
});
