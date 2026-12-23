/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 8/9: croquis-firebase-sync.js
   Responsabilidad: Persistencia localStorage v2, Firebase Auth/Firestore
                    (perfiles/{uid}/borradores_croquis) y puente Agenda Global.
   Depende de:      1/9 (STORAGE_KEY_*, normalizadores), Firebase SDK y global.js.
   Alimenta a:      global.js (obtenerUid, seleccionarContacto), 5/9..7/9 y 9/9.
   DOM clave:       #ui-cloud-badge, #listaBorradores, #modalGuardarBorrador,
                    #modalAgendarCliente, #modalConfirmarSinAgenda.
   Nota auditoría:  Revisar cierre de archivo (copia adjunta truncada).
   ========================================================================== */


// =========================================================================
// CONFIGURACIÓN DE PERSISTENCIA Y NUBE
// =========================================================================

const SUBCOLECCION_BORRADORES_CROQUIS = 'borradores_croquis';
const CLAVE_STORAGE_CROQUIS_V2 = (typeof STORAGE_KEY_CROQUIS !== 'undefined')
    ? STORAGE_KEY_CROQUIS
    : 'villaser_croquis_estado_actual';
const CLAVE_STORAGE_CLIENTE_V2 = (typeof STORAGE_KEY_CLIENTE_GLOBAL !== 'undefined')
    ? STORAGE_KEY_CLIENTE_GLOBAL
    : 'villaser_cliente_global';

const LIMITE_BYTES_DOC_FIRESTORE = 900 * 1024; // Margen seguro bajo 1 MB
const TIMEOUT_FIREBASE_MS = 10000;

// Estado interno privado (evita colisiones let/const con croquis-config.js)
let _syncFirebaseInitDone = false;
let _syncListenersDomReady = false;
let _syncGuardandoNube = false;
let _syncHayCambiosLocales = false;
let _syncBorradoresCache = [];

// =========================================================================
// HELPERS SEGUROS: ESCAPE HTML, FIREBASE, SANITIZACIÓN Y TIMEOUT
// =========================================================================

function _escHtmlSync(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _getDbSync() {
    try {
        if (typeof db !== 'undefined' && db) return db;
    } catch (_) {}
    if (typeof window !== 'undefined' && window._croqDbSync) return window._croqDbSync;
    try {
        if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.firestore === 'function') {
            const inst = firebase.firestore();
            _setDbSync(inst);
            return inst;
        }
    } catch (_) {}
    return null;
}

function _setDbSync(inst) {
    try {
        if (typeof db !== 'undefined') db = inst;
    } catch (_) {}
    if (typeof window !== 'undefined') window._croqDbSync = inst;
}

function _getUidSync() {
    try {
        if (typeof uidSeguro !== 'undefined' && uidSeguro) return uidSeguro;
    } catch (_) {}
    if (typeof window !== 'undefined' && window.currentUserUid) return window.currentUserUid;
    try {
        if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.auth === 'function') {
            const user = firebase.auth().currentUser;
            if (user) {
                const esPassword = Array.isArray(user.providerData) &&
                    user.providerData.some(p => p && p.providerId === 'password');
                if (!esPassword || user.emailVerified) {
                    _setUidSync(user.uid);
                    return user.uid;
                }
            }
        }
    } catch (_) {}
    return null;
}

function _setUidSync(uid) {
    try {
        if (typeof uidSeguro !== 'undefined') uidSeguro = uid;
    } catch (_) {}
    if (typeof window !== 'undefined') window.currentUserUid = uid || null;
}

// Función puente requerida por global.js (abrirModalAgendaGlobal)
function obtenerUid() {
    return _getUidSync();
}

function _getPermiteNubeSync() {
    try {
        if (typeof permiteGuardarNube !== 'undefined') return Boolean(permiteGuardarNube);
    } catch (_) {}
    return false;
}

function _setPermiteNubeSync(val) {
    const flag = Boolean(val);
    try {
        if (typeof permiteGuardarNube !== 'undefined') permiteGuardarNube = flag;
    } catch (_) {}
    actualizarBadgeNube();
}

function _getTelClienteSync() {
    try {
        if (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual !== null) {
            return String(telefonoClienteActual);
        }
    } catch (_) {}
    return '';
}

function _setTelClienteSync(tel) {
    const limpio = String(tel ?? '').trim();
    try {
        if (typeof telefonoClienteActual !== 'undefined') telefonoClienteActual = limpio;
    } catch (_) {}
}

function _esperarPromesaSync(promesa, ms = TIMEOUT_FIREBASE_MS) {
    let timer = null;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Tiempo de espera agotado (conexión lenta)')), ms);
    });
    return Promise.race([promesa, timeout]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

function _sanitizarParaFirestore(obj) {
    return JSON.parse(JSON.stringify(obj));
}

function _tamanoBytesUtf8(texto) {
    try {
        if (typeof TextEncoder !== 'undefined') {
            return new TextEncoder().encode(texto).length;
        }
    } catch (_) {}
    return unescape(encodeURIComponent(texto)).length;
}

function _notificarToast(titulo, mensaje) {
    if (typeof mostrarToast === 'function') mostrarToast(titulo, mensaje);
}

function _notificarAlerta(titulo, mensaje) {
    if (typeof mostrarAlertaCorp === 'function') {
        mostrarAlertaCorp(titulo, mensaje);
    } else if (typeof alert === 'function') {
        alert(`${titulo}\n\n${mensaje}`);
    }
}

function _leerDatosClienteForm() {
    return {
        nombre: (document.getElementById('cliNombre')?.value || '').trim(),
        direccion: (document.getElementById('cliDireccion')?.value || '').trim(),
        proyecto: (document.getElementById('cliProyecto')?.value || '').trim(),
        telefono: _getTelClienteSync(),
        observaciones: (document.getElementById('obsGenerales')?.value || '').trim()
    };
}

function _escribirDatosClienteForm(cli) {
    if (!cli || typeof cli !== 'object') return;
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) el.value = String(val);
    };
    setVal('cliNombre', cli.nombre ?? '');
    setVal('cliDireccion', cli.direccion ?? '');
    setVal('cliProyecto', cli.proyecto ?? '');
    if (cli.telefono !== undefined) _setTelClienteSync(cli.telefono);
    if (cli.observaciones !== undefined) setVal('obsGenerales', cli.observaciones);
}

function _coleccionBorradores(dbInst, uid) {
    return dbInst.collection('perfiles').doc(uid).collection(SUBCOLECCION_BORRADORES_CROQUIS);
}

function _normalizarEstadoSeguro(raw) {
    if (typeof normalizarEstadoCroquis === 'function') {
        return normalizarEstadoCroquis(raw);
    }
    return raw || {};
}

// =========================================================================
// BADGE DE ESTADO DE NUBE (#ui-cloud-badge en croquis/index.html)
// =========================================================================

function actualizarBadgeNube(estadoForzado = null, textoCustom = null) {
    const badge = document.getElementById('ui-cloud-badge');
    if (!badge) return;

    const permite = _getPermiteNubeSync();
    const uid = _getUidSync();

    let estado = estadoForzado;
    if (!estado) {
        if (!permite) estado = 'local';
        else if (!uid || !navigator.onLine) estado = 'offline';
        else if (_syncHayCambiosLocales) estado = 'pendiente';
        else estado = 'ready';
    }

    const cfg = {
        ready:     { cls: 'pres-cloud-pill ready',   icon: 'fa-cloud',             txt: 'Nube Lista' },
        guardando: { cls: 'pres-cloud-pill saving',  icon: 'fa-circle-notch fa-spin', txt: 'Guardando...' },
        pendiente: { cls: 'pres-cloud-pill pending', icon: 'fa-cloud-arrow-up',    txt: 'Sin subir' },
        offline:   { cls: 'pres-cloud-pill offline', icon: 'fa-cloud-slash',       txt: 'Solo Local' },
        local:     { cls: 'pres-cloud-pill offline', icon: 'fa-hard-drive',        txt: 'Sin Nube' },
        error:     { cls: 'pres-cloud-pill error',   icon: 'fa-triangle-exclamation', txt: 'Error Nube' }
    }[estado] || { cls: 'pres-cloud-pill ready', icon: 'fa-cloud', txt: 'Nube Lista' };

    badge.className = cfg.cls;
    badge.innerHTML = `<i class="fa-solid ${cfg.icon}"></i> ${_escHtmlSync(textoCustom || cfg.txt)}`;
}

// =========================================================================
// DELEGACIÓN DE EVENTOS EN #listaBorradores
// =========================================================================

function _instalarListenersDelegadosSync() {
    if (_syncListenersDomReady) return;
    _syncListenersDomReady = true;

    const contBorradores = document.getElementById('listaBorradores');
    if (contBorradores && contBorradores.dataset.delegadoSync !== '1') {
        contBorradores.dataset.delegadoSync = '1';
        contBorradores.addEventListener('click', evt => {
            const btn = evt.target.closest('[data-doc-id]');
            if (!btn) return;
            const docId = btn.getAttribute('data-doc-id');
            const accion = btn.getAttribute('data-accion') || 'abrir';
            if (!docId) return;
            if (accion === 'eliminar') {
                abrirModalEliminarBorrador(docId);
            } else {
                cargarBorradorFirebase(docId);
            }
        });
    }
}

// =========================================================================
// INICIALIZACIÓN FIREBASE AUTH / FIRESTORE
// =========================================================================

function inicializarFirebaseCroquis() {
    _instalarListenersDelegadosSync();

    if (_syncFirebaseInitDone) return;
    _syncFirebaseInitDone = true;

    window.addEventListener('online', () => actualizarBadgeNube());
    window.addEventListener('offline', () => actualizarBadgeNube('offline'));

    const procesarUsuario = user => {
        const esPassword = Boolean(
            user &&
            Array.isArray(user.providerData) &&
            user.providerData.some(p => p && p.providerId === 'password')
        );
        const valido = Boolean(user && (!esPassword || user.emailVerified));

        if (valido) {
            _setUidSync(user.uid);
            if (!localStorage.getItem('villaser_conf_email') && user.email) {
                localStorage.setItem('villaser_conf_email', user.email);
            }
            if (typeof actualizarPDFHeaders === 'function') actualizarPDFHeaders();
            actualizarBadgeNube();
        } else {
            _setUidSync(null);
            actualizarBadgeNube('offline', 'Sin sesión');
        }
    };

    try {
        if (typeof firebase !== 'undefined') {
            if (!firebase.apps.length && typeof firebaseConfig !== 'undefined') {
                firebase.initializeApp(firebaseConfig);
            }
            if (firebase.apps && firebase.apps.length > 0) {
                if (typeof firebase.firestore === 'function') {
                    _setDbSync(firebase.firestore());
                }
                if (typeof firebase.auth === 'function') {
                    const userActual = firebase.auth().currentUser;
                    if (userActual) procesarUsuario(userActual);
                    firebase.auth().onAuthStateChanged(procesarUsuario);
                }
            } else {
                actualizarBadgeNube('local', 'Modo Local');
            }
        } else {
            actualizarBadgeNube('local', 'Modo Local');
        }
    } catch (err) {
        console.warn('[Croquis] Firebase no pudo inicializarse:', err);
        actualizarBadgeNube('local', 'Modo Local');
    }
}

// =========================================================================
// PERSISTENCIA LOCAL (localStorage)
// =========================================================================

function guardarEstadoLocal(marcarCambios = false) {
    if (typeof estadoCroquis === 'undefined' || !estadoCroquis) return;

    const cli = _leerDatosClienteForm();
    const desdeAgenda = (typeof clienteDesdeAgenda !== 'undefined') ? Boolean(clienteDesdeAgenda) : false;
    const paquete = {
        version: 2,
        updatedAtMs: Date.now(),
        nombreBorradorActual: (typeof nombreBorradorActual !== 'undefined') ? nombreBorradorActual : null,
        clienteDesdeAgenda: desdeAgenda,
        permiteGuardarNube: _getPermiteNubeSync(),
        cliente: cli,
        estado: _normalizarEstadoSeguro(estadoCroquis),
        materialesEditadosDesdeCatalogo: (typeof materialesEditadosDesdeCatalogo !== 'undefined')
            ? materialesEditadosDesdeCatalogo
            : null
    };

    try {
        localStorage.setItem(CLAVE_STORAGE_CROQUIS_V2, JSON.stringify(paquete));
        if (cli.nombre) {
            localStorage.setItem(CLAVE_STORAGE_CLIENTE_V2, JSON.stringify({
                nombre: cli.nombre,
                direccion: cli.direccion,
                proyecto: cli.proyecto,
                telefono: cli.telefono,
                desdeAgenda
            }));
        }
    } catch (err) {
        console.warn('[Croquis] Error guardando en localStorage:', err);
        if (err && err.name === 'QuotaExceededError') {
            _notificarAlerta('Memoria llena', 'El almacenamiento local del dispositivo está lleno. Guardá un borrador en la nube.');
        }
        return;
    }

    if (marcarCambios) {
        _syncHayCambiosLocales = true;
        actualizarBadgeNube();
    }
}

function cargarEstadoLocal() {
    let raw = null;
    try {
        raw = localStorage.getItem(CLAVE_STORAGE_CROQUIS_V2);
    } catch (_) {
        return false;
    }
    if (!raw) return false;

    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return false;

        if (parsed.cliente) _escribirDatosClienteForm(parsed.cliente);
        if (typeof clienteDesdeAgenda !== 'undefined') {
            clienteDesdeAgenda = Boolean(parsed.clienteDesdeAgenda);
        }
        if (typeof nombreBorradorActual !== 'undefined') {
            nombreBorradorActual = parsed.nombreBorradorActual || null;
        }
        _setPermiteNubeSync(Boolean(parsed.permiteGuardarNube));

        if (parsed.estado && typeof estadoCroquis !== 'undefined') {
            estadoCroquis = _normalizarEstadoSeguro(parsed.estado);
        }
        if (typeof materialesEditadosDesdeCatalogo !== 'undefined') {
            materialesEditadosDesdeCatalogo = Array.isArray(parsed.materialesEditadosDesdeCatalogo)
                ? parsed.materialesEditadosDesdeCatalogo
                : null;
        }
        return true;
    } catch (err) {
        console.warn('[Croquis] Estado local dañado, se ignora:', err);
        return false;
    }
}

// =========================================================================
// FLUJO PASO CLIENTE / PASO TRABAJO Y PUENTE CON AGENDA GLOBAL
// =========================================================================

function marcarClienteManual() {
    if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = false;
    _setPermiteNubeSync(false);
    guardarEstadoLocal(false);
}

function iniciarCroquis() {
    const cli = _leerDatosClienteForm();
    if (!cli.nombre) {
        _notificarAlerta('Falta el cliente', 'Ingresá el nombre del cliente o seleccionalo desde la Agenda.');
        document.getElementById('cliNombre')?.focus();
        return;
    }
    if (!cli.direccion) {
        _notificarAlerta('Falta la dirección', 'Ingresá la dirección de la obra antes de continuar.');
        document.getElementById('cliDireccion')?.focus();
        return;
    }

    const desdeAgenda = (typeof clienteDesdeAgenda !== 'undefined') ? clienteDesdeAgenda : false;
    if (!desdeAgenda && !_getPermiteNubeSync()) {
        document.getElementById('modalAgendarCliente')?.classList.remove('oculto');
        return;
    }

    _avanzarAStepTrabajo();
}

function _avanzarAStepTrabajo() {
    guardarEstadoLocal(false);
    try { localStorage.setItem('villaser_croquis_en_trabajo', '1'); } catch (_) {}

    document.getElementById('step-cliente')?.classList.add('oculto');
    document.getElementById('step-trabajo')?.classList.remove('oculto');
    document.getElementById('dockCroquisFlotante')?.classList.remove('oculto');

    actualizarBadgeNube();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
}

function volverAEditarCliente() {
    guardarEstadoLocal(false);
    try { localStorage.setItem('villaser_croquis_en_trabajo', '0'); } catch (_) {}

    document.getElementById('step-trabajo')?.classList.add('oculto');
    document.getElementById('dockCroquisFlotante')?.classList.add('oculto');
    document.getElementById('step-cliente')?.classList.remove('oculto');
    actualizarBadgeNube();
}

// Botones de #modalAgendarCliente y #modalConfirmarSinAgenda
function accionAgendarCliente() {
    document.getElementById('modalAgendarCliente')?.classList.add('oculto');
    const nombre = encodeURIComponent((document.getElementById('cliNombre')?.value || '').trim());
    const dir = encodeURIComponent((document.getElementById('cliDireccion')?.value || '').trim());
    window.location.href = `../agenda/index.html?nombre=${nombre}&dir=${dir}`;
}

function opcionBuscarAgenda() {
    document.getElementById('modalAgendarCliente')?.classList.add('oculto');
    if (typeof abrirModalAgendaGlobal === 'function') {
        abrirModalAgendaGlobal();
    }
}

function opcionContinuarSinAgenda() {
    document.getElementById('modalAgendarCliente')?.classList.add('oculto');
    document.getElementById('modalConfirmarSinAgenda')?.classList.remove('oculto');
}

function cerrarModalConfirmarSinAgenda() {
    document.getElementById('modalConfirmarSinAgenda')?.classList.add('oculto');
}

function ejecutarContinuarSinAgenda() {
    document.getElementById('modalConfirmarSinAgenda')?.classList.add('oculto');
    if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = false;
    _setPermiteNubeSync(false);
    _avanzarAStepTrabajo();
}

// Receptor estandarizado llamado por global.js (filtrarAgendaGlobal)
function seleccionarContacto(nombre, dir, tel = '') {
    const nombreAnterior = (document.getElementById('cliNombre')?.value || '').trim();
    const nuevoNombre = String(nombre || '').trim();
    const cambioDeCliente = nombreAnterior.toLowerCase() !== nuevoNombre.toLowerCase();

    _escribirDatosClienteForm({
        nombre: nuevoNombre,
        direccion: dir || '',
        telefono: tel || ''
    });

    if (cambioDeCliente) {
        if (typeof nombreBorradorActual !== 'undefined') nombreBorradorActual = null;
        if (nombreAnterior) _syncHayCambiosLocales = true;
    }

    if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = true;
    _setPermiteNubeSync(true);

    if (typeof cerrarModalAgendaGlobal === 'function') {
        cerrarModalAgendaGlobal();
    } else {
        document.getElementById('modalAgenda')?.classList.add('oculto');
    }

    guardarEstadoLocal(false);
    _notificarToast('Cliente Seleccionado', 'Vinculado con Agenda para respaldo en nube.');
}

// =========================================================================
// BORRADORES EN FIRESTORE (perfiles/{uid}/borradores_croquis)
// =========================================================================

async function guardarBorradorFirebase(mostrarModalNombre = false, esRespaldoAuto = false) {
    if (_syncGuardandoNube) return false;

    const dbInst = _getDbSync();
    const uid = _getUidSync();
    const permite = _getPermiteNubeSync();

    if (!permite) {
        if (!esRespaldoAuto) {
            _notificarAlerta('Cliente sin agendar', 'Para guardar borradores en la nube, seleccioná el cliente desde la Agenda. Tus cambios se conservan localmente en este dispositivo.');
        }
        return false;
    }

    if (!dbInst || !uid) {
        if (!esRespaldoAuto) {
            _notificarAlerta('Sin sesión', 'Iniciá sesión con tu cuenta verificada para guardar en Firebase.');
        }
        return false;
    }

    if (!navigator.onLine) {
        actualizarBadgeNube('offline');
        if (!esRespaldoAuto) {
            _notificarAlerta('Sin conexión', 'No hay internet en este momento. El croquis quedó guardado localmente.');
        }
        return false;
    }

    const cli = _leerDatosClienteForm();
    if (!cli.nombre) {
        if (!esRespaldoAuto) {
            _notificarAlerta('Falta el cliente', 'Completá los datos del cliente antes de guardar.');
        }
        return false;
    }

    const ambActual = _normalizarEstadoSeguro(estadoCroquis);
    const nombreSugerido = (typeof nombreBorradorActual !== 'undefined' && nombreBorradorActual)
        ? nombreBorradorActual
        : `${cli.nombre} - ${ambActual.nombre || 'Croquis'}`;

    if (mostrarModalNombre && !esRespaldoAuto) {
        const inputNombre = document.getElementById('inputNombreBorrador');
        if (inputNombre) inputNombre.value = nombreSugerido;
        document.getElementById('modalGuardarBorrador')?.classList.remove('oculto');
        return true;
    }

    return await _persistirBorradorEnFirestore(nombreSugerido, esRespaldoAuto);
}

function cerrarModalGuardarBorrador() {
    document.getElementById('modalGuardarBorrador')?.classList.add('oculto');
}

async function ejecutarGuardarBorrador() {
    const input = document.getElementById('inputNombreBorrador');
    const nombreFinal = (input?.value || '').trim();
    if (!nombreFinal) {
        _notificarAlerta('Falta nombre', 'Ingresá un nombre para identificar el borrador.');
        input?.focus();
        return;
    }
    cerrarModalGuardarBorrador();
    await _persistirBorradorEnFirestore(nombreFinal, false);
}

async function _persistirBorradorEnFirestore(nombreFinal, esRespaldoAuto = false) {
    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid) return false;

    const cli = _leerDatosClienteForm();
    const ambActual = _normalizarEstadoSeguro(estadoCroquis);
    const docId = String(nombreFinal)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toLowerCase()
        .slice(0, 80) || (`crq_${Date.now()}`);

    const payload = _sanitizarParaFirestore({
        nombreBorrador: nombreFinal,
        cliNombre: cli.nombre,
        cliDireccion: cli.direccion,
        cliProyecto: cli.proyecto,
        cliTel: cli.telefono,
        obsGenerales: cli.observaciones,
        nombreAmbiente: ambActual.nombre || 'Ambiente',
        resumenCajas: (ambActual.elementos || []).filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length,
        resumenTramos: (ambActual.tramos || []).length,
        estado: ambActual,
        materialesEditadosDesdeCatalogo: (typeof materialesEditadosDesdeCatalogo !== 'undefined')
            ? materialesEditadosDesdeCatalogo
            : null,
        fechaGuardado: Date.now()
    });

    const bytes = _tamanoBytesUtf8(JSON.stringify(payload));
    if (bytes > LIMITE_BYTES_DOC_FIRESTORE) {
        actualizarBadgeNube('error', 'Muy pesado');
        if (!esRespaldoAuto) {
            _notificarAlerta('Límite excedido', `El croquis pesa ${(bytes / 1024).toFixed(0)} KB y supera el límite seguro de Firestore (900 KB).`);
        }
        return false;
    }

    _syncGuardandoNube = true;
    actualizarBadgeNube('guardando');

    try {
        await _esperarPromesaSync(
            _coleccionBorradores(dbInst, uid).doc(docId).set(payload),
            TIMEOUT_FIREBASE_MS
        );
        if (typeof nombreBorradorActual !== 'undefined') nombreBorradorActual = nombreFinal;
        _syncHayCambiosLocales = false;
        guardarEstadoLocal(false);
        actualizarBadgeNube('ready');
        if (!esRespaldoAuto) {
            _notificarToast('Borrador guardado', `"${nombreFinal}" sincronizado en la nube.`);
        }
        return true;
    } catch (err) {
        console.error('[Croquis] Error guardando borrador:', err);
        actualizarBadgeNube('error');
        if (!esRespaldoAuto) {
            _notificarAlerta('Error al guardar', `No se pudo guardar en la nube (${err?.message || 'error'}). Tus cambios siguen seguros localmente.`);
        }
        return false;
    } finally {
        _syncGuardandoNube = false;
    }
}

function abrirModalBorradores() {
    _instalarListenersDelegadosSync();
    document.getElementById('modalBorradores')?.classList.remove('oculto');
    cargarListaBorradoresFirebase();
}

function cerrarModalBorradores() {
    document.getElementById('modalBorradores')?.classList.add('oculto');
}

async function cargarListaBorradoresFirebase() {
    const cont = document.getElementById('listaBorradores');
    if (!cont) return;

    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--ngc-text-faded);font-size:0.85rem;">Iniciá sesión con tu cuenta verificada para ver tus borradores.</div>`;
        return;
    }
    if (!navigator.onLine) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--ngc-warning);font-size:0.85rem;">Sin conexión a internet.</div>`;
        return;
    }

    cont.innerHTML = `<div style="text-align:center;padding:20px;color:var(--ngc-neon);"><i class="fa-solid fa-circle-notch fa-spin"></i> Consultando borradores...</div>`;

    try {
        const snap = await _esperarPromesaSync(
            _coleccionBorradores(dbInst, uid).get(),
            TIMEOUT_FIREBASE_MS
        );

        const lista = [];
        snap.forEach(doc => {
            const d = doc.data() || {};
            lista.push({
                id: doc.id,
                nombreBorrador: String(d.nombreBorrador || d.cliNombre || 'Sin nombre'),
                cliNombre: String(d.cliNombre || ''),
                nombreAmbiente: String(d.nombreAmbiente || d.estado?.nombre || 'Ambiente'),
                resumenCajas: Number(d.resumenCajas) || 0,
                resumenTramos: Number(d.resumenTramos) || 0,
                fechaGuardado: Number(d.fechaGuardado) || 0
            });
        });

        lista.sort((a, b) => b.fechaGuardado - a.fechaGuardado);
        _syncBorradoresCache = lista;

        if (!lista.length) {
            cont.innerHTML = `<div style="text-align:center;padding:20px;color:var(--ngc-text-faded);font-size:0.85rem;">No tenés borradores guardados en la nube.</div>`;
            return;
        }

        cont.innerHTML = lista.map(b => {
            const fechaTxt = b.fechaGuardado
                ? new Date(b.fechaGuardado).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
                : 'Sin fecha';
            return `
                <div class="modal-list-item" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;margin-bottom:8px;border-left:3px solid var(--ngc-neon);">
                    <div style="min-width:0;flex:1;cursor:pointer;" data-doc-id="${_escHtmlSync(b.id)}" data-accion="abrir">
                        <div style="font-weight:800;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_escHtmlSync(b.nombreBorrador)}</div>
                        <div style="font-size:0.74rem;color:var(--ngc-text-faded);margin-top:2px;">
                            ${_escHtmlSync(b.nombreAmbiente)} • ${b.resumenCajas} cajas • ${b.resumenTramos} tramos • ${fechaTxt}
                        </div>
                    </div>
                    <div style="display:flex;gap:5px;flex-shrink:0;">
                        <button type="button" class="corp-btn-small primary-action" data-doc-id="${_escHtmlSync(b.id)}" data-accion="abrir" title="Abrir">
                            <i class="fa-solid fa-folder-open"></i>
                        </button>
                        <button type="button" class="corp-btn-small danger" data-doc-id="${_escHtmlSync(b.id)}" data-accion="eliminar" title="Eliminar">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>`;
        }).join('');
    } catch (err) {
        console.error('[Croquis] Error listando borradores:', err);
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--error-red);font-size:0.84rem;">Error al cargar borradores (${_escHtmlSync(err?.message || 'error')}).</div>`;
    }
}

async function cargarBorradorFirebase(docId) {
    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid || !docId) return;

    try {
        const snap = await _esperarPromesaSync(
            _coleccionBorradores(dbInst, uid).doc(docId).get(),
            TIMEOUT_FIREBASE_MS
        );
        if (!snap.exists) {
            _notificarAlerta('No encontrado', 'El borrador ya no existe en la nube.');
            cargarListaBorradoresFirebase();
            return;
        }

        const d = snap.data() || {};
        _escribirDatosClienteForm({
            nombre: d.cliNombre || '',
            direccion: d.cliDireccion || '',
            proyecto: d.cliProyecto || '',
            telefono: d.cliTel || '',
            observaciones: d.obsGenerales || ''
        });
        if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = true;
        if (typeof nombreBorradorActual !== 'undefined') nombreBorradorActual = d.nombreBorrador || docId;
        if (typeof materialesEditadosDesdeCatalogo !== 'undefined') {
            materialesEditadosDesdeCatalogo = Array.isArray(d.materialesEditadosDesdeCatalogo)
                ? d.materialesEditadosDesdeCatalogo
                : null;
        }
        _setPermiteNubeSync(true);

        if (d.estado && typeof estadoCroquis !== 'undefined') {
            estadoCroquis = _normalizarEstadoSeguro(d.estado);
        }
        if (typeof elementoSeleccionadoId !== 'undefined') elementoSeleccionadoId = null;
        if (typeof tramoSeleccionadoId !== 'undefined') tramoSeleccionadoId = null;
        if (typeof aberturaSeleccionadaIndex !== 'undefined') aberturaSeleccionadaIndex = null;

        _syncHayCambiosLocales = false;
        guardarEstadoLocal(false);
        cerrarModalBorradores();
        _avanzarAStepTrabajo();
        _notificarToast('Borrador cargado', `${d.nombreBorrador || d.cliNombre || 'Proyecto'} listo para editar.`);
    } catch (err) {
        console.error('[Croquis] Error cargando borrador:', err);
        _notificarAlerta('Error al abrir', `No se pudo descargar el borrador (${err?.message || 'error'}).`);
    }
}

function abrirModalEliminarBorrador(docId) {
    if (typeof borradorPendienteEliminar !== 'undefined') {
        borradorPendienteEliminar = docId;
    }
    document.getElementById('modalConfirmarEliminar')?.classList.remove('oculto');
}

function cerrarModalEliminarBorrador() {
    if (typeof borradorPendienteEliminar !== 'undefined') {
        borradorPendienteEliminar = null;
    }
    document.getElementById('modalConfirmarEliminar')?.classList.add('oculto');
}

async function ejecutarEliminarBorrador() {
    const docId = (typeof borradorPendienteEliminar !== 'undefined') ? borradorPendienteEliminar : null;
    cerrarModalEliminarBorrador();

    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid || !docId) return;

    try {
        await _esperarPromesaSync(
            _coleccionBorradores(dbInst, uid).doc(docId).delete(),
            TIMEOUT_FIREBASE_MS
        );
        _syncBorradoresCache = _syncBorradoresCache.filter(b => b.id !== docId);
        cargarListaBorradoresFirebase();
        _notificarToast('Eliminado', 'Borrador quitado de Firebase.');
    } catch (err) {
        console.error('[Croquis] Error eliminando borrador:', err);
        _notificarAlerta('Error al eliminar', `No se pudo borrar de la nube (${err?.message || 'error'}).`);
    }
}

// =========================================================================
// NUEVO CROQUIS / REINICIO SEGURO (#modalConfirmarNuevo)
// =========================================================================

function abrirModalConfirmarNuevoGlobal() {
    document.getElementById('modalConfirmarNuevo')?.classList.remove('oculto');
}

function cerrarModalConfirmarNuevoGlobal() {
    document.getElementById('modalConfirmarNuevo')?.classList.add('oculto');
}

function ejecutarNuevoCroquis() {
    cerrarModalConfirmarNuevoGlobal();

    if (typeof crearPlantillaDormitorio === 'function' && typeof estadoCroquis !== 'undefined') {
        estadoCroquis = crearPlantillaDormitorio();
    }
    if (typeof materialesEditadosDesdeCatalogo !== 'undefined') materialesEditadosDesdeCatalogo = null;
    if (typeof window !== 'undefined') window.materialesEditadosDesdeCatalogo = null;
    if (typeof historialCroquis !== 'undefined' && Array.isArray(historialCroquis)) {
        historialCroquis.length = 0;
        if (typeof actualizarBotonDeshacer === 'function') actualizarBotonDeshacer();
    }
    if (typeof elementoSeleccionadoId !== 'undefined') elementoSeleccionadoId = null;
    if (typeof tramoSeleccionadoId !== 'undefined') tramoSeleccionadoId = null;
    if (typeof aberturaSeleccionadaIndex !== 'undefined') aberturaSeleccionadaIndex = null;
    if (typeof origenConexionId !== 'undefined') origenConexionId = null;
    if (typeof elementoPendienteColocar !== 'undefined') elementoPendienteColocar = null;
    if (typeof nombreBorradorActual !== 'undefined') nombreBorradorActual = null;
    if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = false;
    _syncHayCambiosLocales = false;

    _escribirDatosClienteForm({
        nombre: '',
        direccion: '',
        proyecto: '',
        telefono: '',
        observaciones: ''
    });
    _setPermiteNubeSync(false);

    try {
        localStorage.removeItem(CLAVE_STORAGE_CROQUIS_V2);
        localStorage.removeItem('croquis_estado_actual');
        localStorage.setItem('villaser_croquis_en_trabajo', '0');
    } catch (_) {}

    document.getElementById('step-trabajo')?.classList.add('oculto');
    document.getElementById('dockCroquisFlotante')?.classList.add('oculto');
    document.getElementById('step-cliente')?.classList.remove('oculto');

    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    _notificarToast('Nuevo croquis', 'Proyecto reiniciado desde cero.');
}
