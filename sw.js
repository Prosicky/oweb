const CACHE_NAME = 'osobniweb-static-v1';

const PRECACHE_URLS = [
    '/offline.html',
    '/style.css',
    '/pwa.js',
    '/manifest.webmanifest',
    '/img/favicon.svg',
    '/img/icon-192.png',
    '/img/icon-512.png',
    '/img/Instagram_icon.png',
    '/img/fac.png',
    '/img/git.png',
];

const PROTECTED_PREFIXES = ['/api/', '/kucharka/', '/ukoly/', '/ai/'];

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
    if (pathname === '/sw.js') return true;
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
            fetch(request).catch(() => caches.match('/offline.html'))
        );
        return;
    }

    // Ikony a obrázky: cache-first
    if (url.pathname.startsWith('/img/')) {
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
