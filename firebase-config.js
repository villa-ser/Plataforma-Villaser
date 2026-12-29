// firebase-config.js
const firebaseConfig = {
    apiKey: "AIzaSyB993KWlnMrN5hwRKjL-OmTZ95F7v_FFk0",
    authDomain: "villaser-gestion.firebaseapp.com",
    projectId: "villaser-gestion",
    storageBucket: "villaser-gestion.firebasestorage.app",
    messagingSenderId: "1032102638132",
    appId: "1:1032102638132:web:dd3a89e1c6a67de7d35061",
    measurementId: "G-CS6MWCYNFD"
};

// Inicializar Firebase solo si no ha sido inicializado antes (evita errores de duplicación)
if (typeof firebase !== 'undefined' && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

// Habilitar persistencia offline nativa de Firestore (IndexedDB) en toda la plataforma
if (typeof firebase !== 'undefined' &&
    firebase.apps &&
    firebase.apps.length > 0 &&
    typeof firebase.firestore === 'function' &&
    !window._villaserFirestorePersistenceInit) {
    window._villaserFirestorePersistenceInit = true;
    try {
        firebase.firestore()
            .enablePersistence({ synchronizeTabs: true })
            .catch(err => {
                if (err.code === 'failed-precondition') {
                    console.warn('[Firebase] Persistencia offline limitada: hay múltiples pestañas incompatibles abiertas.');
                } else if (err.code === 'unimplemented') {
                    console.warn('[Firebase] Este navegador no soporta persistencia offline de Firestore (IndexedDB).');
                } else {
                    console.warn('[Firebase] No se pudo habilitar persistencia offline:', err);
                }
            });
    } catch (errSync) {
        console.warn('[Firebase] Error síncrono al activar persistencia (¿ya se ejecutó una consulta antes?):', errSync);
    }
}
