const CACHE_NAME = 'villaser-cache-v71';

const urlsToCache = [
    './',
    './index.html',
    './script.js',
    './style.css',
    './firebase-config.js',
    './croquis/index.html',
    './croquis/croquis-ambiente.js',
    './croquis/croquis-firebase-sync.js',
    './croquis/croquis-config.js',
    './croquis/croquis-init.js',
    './croquis/croquis-interaccion.js',
    './croquis/croquis-motor-25d.js',
    './croquis/croquis-puntos-tramos.js',
    './croquis/croquis-reportes-pdf.js',
    './croquis/croquis-svg-render.js',
    './croquis/vista-cliente.js',
    './costos/index.html',
    './costos/script.js',
    './costos/busquedaavanzada/index.html',
    './costos/busquedaavanzada/script.js',
    './potencia/index.html',
    './potencia/script.js',
    './presupuesto/index.html',
    './presupuesto/script.js',
    './materiales/index.html',
    './materiales/script.js',
    './informes/index.html',
    './informes/script.js',
    './unifilar/index.html',
    './unifilar/script.js',
    './topografico/index.html',
    './topografico/script.js',
    './topografico/topografico-pdf.js',
    './plano/index.html',
    './plano/script.js',
    './plano/electric.js',
    './plano/pdf.js',
    './plano/plano.css',
    './leyescalc/index.html',
    './leyescalc/script.js',
    './simulador/index.html',
    './simulador/script.js',
    './simulador/inspector.js',
    './simulador/libreria-iec.js',
    './simulador/reporte-a4.js',
    './simulador/simulador.css',
    './agenda/index.html',
    './agenda/script.js',
    './catalogos/index.html',
    './catalogos/script.js',
    './proveedores/index.html',
    './proveedores/script.js',
    './shared/simbolos-aea.js',
    './global.js',
    './global.css',
    './img/blanco1024.png',
    './img/negro1024.png',
    './img/blanco512.png',
    './img/negro512.png',
    './manifest.json',
    './img/icono192.png',
    './img/icono512.png'
];

self.addEventListener('install', event => {
    self.skipWaiting();

    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return Promise.allSettled(
                urlsToCache.map(async url => {
                    try {
                        const cacheKey = new URL(url, self.location.href).href;
                        const respuesta = await fetch(new Request(cacheKey, { cache: 'reload' }));
                        if (!respuesta.ok) {
                            throw new Error(`HTTP ${respuesta.status}`);
                        }
                        await cache.put(cacheKey, respuesta);
                    } catch (error) {
                        console.warn('[SW] Recurso omitido o no encontrado para caché:', url, error);
                    }
                })
            );
        })
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (!url.protocol.startsWith('http')) return;

    // Excluir solo APIs dinámicas por hostname (sin usar includes('firebase'))
    const esHostApiExcluido =
        url.hostname === 'firestore.googleapis.com' ||
        url.hostname === 'firebase.googleapis.com' ||
        url.hostname === 'firebaseinstallations.googleapis.com' ||
        url.hostname === 'firebasestorage.googleapis.com' ||
        url.hostname === 'identitytoolkit.googleapis.com' ||
        url.hostname === 'securetoken.googleapis.com' ||
        url.hostname.endsWith('.firebaseio.com') ||
        url.hostname.endsWith('.cloudfunctions.net') ||
        url.hostname === 'docs.google.com' ||
        url.hostname === 'script.google.com' ||
        url.hostname === 'drive.google.com' ||
        url.hostname.endsWith('.googleusercontent.com') ||
        url.hostname.endsWith('google-analytics.com') ||
        url.hostname.endsWith('googletagmanager.com') ||
        url.pathname.startsWith('/__/');

    if (esHostApiExcluido) return;

    // 1. Archivos propios (HTML, CSS, JS, imágenes): Cache First ignorando ?v= y ?nombre=
    if (url.origin === self.location.origin) {
        const cleanKey = url.origin + url.pathname;
        event.respondWith(
            caches.match(event.request, { ignoreSearch: true }).then(cached => {
                if (cached) return cached;

                return fetch(event.request)
                    .then(networkRes => {
                        if (networkRes && networkRes.status === 200 && networkRes.type === 'basic') {
                            const copia = networkRes.clone();
                            caches.open(CACHE_NAME).then(cache => cache.put(cleanKey, copia));
                        }
                        return networkRes;
                    })
                    .catch(() => {
                        if (event.request.mode === 'navigate') {
                            return new Response(
                                '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Sin conexión</title></head><body style="font-family:sans-serif;text-align:center;padding:40px 20px;background:#18191a;color:#f1f5f9;"><h2>Módulo no descargado offline</h2><p>Abrí esta sección al menos una vez con conexión a internet para guardarla en el dispositivo.</p><button onclick="location.reload()" style="padding:10px 18px;border-radius:8px;border:none;background:#2374e1;color:#fff;font-weight:700;">Reintentar</button></body></html>',
                                { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
                            );
                        }
                        return Response.error();
                    });
            })
        );
        return;
    }

    // 2. CDNs estáticos (SDKs de Firebase, Font Awesome, html2pdf, Google Fonts): Runtime Cache First
    const esCdnEstatico =
        (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) ||
        url.hostname === 'cdnjs.cloudflare.com' ||
        url.hostname === 'cdn.jsdelivr.net' ||
        url.hostname === 'fonts.googleapis.com' ||
        url.hostname === 'fonts.gstatic.com';

    if (esCdnEstatico) {
        event.respondWith(
            caches.match(event.request).then(cached => {
                if (cached) return cached;

                return fetch(event.request)
                    .then(networkRes => {
                        if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
                            const copia = networkRes.clone();
                            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copia));
                        }
                        return networkRes;
                    })
                    .catch(() => Response.error());
            })
        );
    }
});
