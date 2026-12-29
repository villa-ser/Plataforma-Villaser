const CACHE_NAME = 'villaser-cache-v69';

const urlsToCache = [
    './',
    './index.html',
    './script.js',
    './style.css',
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
                urlsToCache.map(url => {
                    return cache.add(url).catch(error => {
                        console.log('Recurso omitido o no encontrado para caché:', url);
                    });
                })
            );
        })
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    return self.clients.claim(); 
});

self.addEventListener('fetch', event => {
    // REGLA DE ORO: Ignorar las conexiones a Firebase y peticiones que no sean GET
    if (event.request.url.includes('firestore.googleapis.com') || 
        event.request.url.includes('firebase') || 
        event.request.method !== 'GET') {
        return; // Deja que el navegador hable con la nube libremente sin interceptarlo
    }

    // Para todo lo demás (Tus archivos HTML, CSS, JS e imágenes), usar caché local
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                return response || fetch(event.request);
            })
    );
});
