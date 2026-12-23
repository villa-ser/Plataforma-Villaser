/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 8/9: croquis-firebase-sync.js
   Persistencia local, múltiples ambientes, Agenda y Firestore (borradores).
   ========================================================================== */

// =========================================================================
// CONFIGURACIÓN DE PERSISTENCIA Y NUBE (EDITAR SOLO AQUÍ SI CAMBIA ESQUEMA)
// =========================================================================

const COLECCION_BORRADORES_CROQUIS = 'borradores_croquis';
const COLECCION_AGENDA_CLIENTES = 'clientes';
const CLAVE_STORAGE_CROQUIS = 'villaser_croquis_estado_v2';
const CLAVE_STORAGE_LISTA_CROQUIS = 'villaser_croquis_ambientes_v2';

const LIMITE_BYTES_DOC_FIRESTORE = 900 * 1024; // Margen seguro bajo 1 MB
const TIMEOUT_FIREBASE_MS = 10000;

// Mantener en false en plan gratuito Spark para evitar quemar escrituras en cada drag/joystick.
const AUTO_SYNC_NUBE_ACTIVO = false;
const AUTO_SYNC_DEBOUNCE_MS = 4500;

// Estado interno privado (evita colisiones let/const con croquis-config.js)
let _syncFirebaseInitDone = false;
let _syncListenersDomReady = false;
let _syncGuardandoNube = false;
let _syncHayCambiosLocales = false;
let _syncTimerAutoSync = null;

let _syncBorradorActivoId = null;
let _syncClienteAgendaId = null;
let _syncPermiteNubeFallback = false;
let _syncTelClienteFallback = '';

let _syncListaCroquis = [];
let _syncAmbienteActivoId = null;

let _syncAgendaCache = [];
let _syncBorradoresCache = [];

// =========================================================================
// HELPERS SEGUROS: ESCAPE HTML, WRAPPERS GLOBALES, SANITIZACIÓN Y TIMEOUT
// =========================================================================

function _escHtmlSync(str) {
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
    return (typeof window !== 'undefined' && window._croqDbSync) ? window._croqDbSync : null;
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
    return (typeof window !== 'undefined' && window._croqUidSync) ? window._croqUidSync : null;
}

function _setUidSync(uid) {
    try {
        if (typeof uidSeguro !== 'undefined') uidSeguro = uid;
    } catch (_) {}
    if (typeof window !== 'undefined') window._croqUidSync = uid;
}

function _getPermiteNubeSync() {
    try {
        if (typeof permiteGuardarNube !== 'undefined') return Boolean(permiteGuardarNube);
    } catch (_) {}
    return _syncPermiteNubeFallback;
}

function _setPermiteNubeSync(val) {
    const flag = Boolean(val);
    _syncPermiteNubeFallback = flag;
    try {
        if (typeof permiteGuardarNube !== 'undefined') permiteGuardarNube = flag;
    } catch (_) {}
    if (typeof window !== 'undefined') window.permiteGuardarNube = flag;
    _actualizarAvisoModoCliente();
}

function _getTelClienteSync() {
    try {
        if (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual !== null) {
            return String(telefonoClienteActual);
        }
    } catch (_) {}
    return _syncTelClienteFallback;
}

function _setTelClienteSync(tel) {
    const limpio = String(tel ?? '').trim();
    _syncTelClienteFallback = limpio;
    try {
        if (typeof telefonoClienteActual !== 'undefined') telefonoClienteActual = limpio;
    } catch (_) {}
    if (typeof window !== 'undefined') window.telefonoClienteActual = limpio;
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
    // Elimina undefined, funciones y referencias circulares que hacen fallar a Firestore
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

function _desbloquearScrollSync() {
    const hayOtroModal = Array.from(document.querySelectorAll('.modal-overlay'))
        .some(m => !m.classList.contains('oculto'));
    if (!hayOtroModal) {
        document.body.style.overflow = '';
    }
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

function _redondearSync(n) {
    if (typeof redondearCm === 'function') return redondearCm(n);
    const num = Number(n);
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : 0;
}

function _normalizarPorcentajeDespSync(val) {
    if (val === undefined || val === null || val === '') return 10;
    const raw = Number(val);
    if (!Number.isFinite(raw) || raw < 0) return 10;
    return raw > 0 && raw < 1 ? Math.round(raw * 100) : Math.round(raw);
}

function _extraerMillisFecha(campo) {
    if (!campo) return 0;
    if (typeof campo === 'number' && Number.isFinite(campo)) return campo;
    if (typeof campo.toMillis === 'function') return campo.toMillis();
    if (typeof campo.seconds === 'number') return campo.seconds * 1000;
    const parsed = Date.parse(String(campo));
    return Number.isFinite(parsed) ? parsed : 0;
}

function _formatearFechaCorta(ms) {
    if (!ms) return 'Sin fecha';
    try {
        return new Date(ms).toLocaleDateString('es-AR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    } catch (_) {
        return 'Sin fecha';
    }
}

function _generarIdAmbiente() {
    return 'amb_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
}

function _normalizarEstadoCroquis(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    const ancho = Math.max(1.0, Math.min(30.0, _redondearSync(parseFloat(src.ancho) || 3.50)));
    const largo = Math.max(1.0, Math.min(30.0, _redondearSync(parseFloat(src.largo) || 3.20)));
    const alto = Math.max(2.0, Math.min(8.0, _redondearSync(parseFloat(src.alto) || 2.60)));
    const forma = src.forma === 'L' ? 'L' : 'RECT';
    const anchoAla = Math.max(0.8, Math.min(ancho - 0.5, _redondearSync(parseFloat(src.anchoAla) || (ancho * 0.52))));
    const largoAla = Math.max(0.8, Math.min(largo - 0.5, _redondearSync(parseFloat(src.largoAla) || (largo * 0.52))));

    const elementos = (Array.isArray(src.elementos) ? src.elementos : [])
        .filter(e => e && typeof e === 'object' && e.id && e.tipo)
        .map(e => ({
            id: String(e.id),
            tipo: String(e.tipo),
            tag: String(e.tag || e.tipo).toUpperCase().slice(0, 12),
            x: _redondearSync(Number.isFinite(Number(e.x)) ? Number(e.x) : ancho / 2),
            y: _redondearSync(Number.isFinite(Number(e.y)) ? Number(e.y) : largo / 2),
            z: _redondearSync(Math.max(0, Math.min(alto, Number.isFinite(Number(e.z)) ? Number(e.z) : 1.10))),
            muro: String(e.muro || 'TECHO'),
            circ: String(e.circ || 'C1'),
            rot: Number.isFinite(Number(e.rot)) ? Number(e.rot) : 0,
            nota: String(e.nota || ''),
            fijado: Boolean(e.fijado)
        }));

    const idsValidos = new Set(elementos.map(e => e.id));

    const tramosRaw = (Array.isArray(src.tramos) ? src.tramos : [])
        .filter(t => t && typeof t === 'object' && idsValidos.has(String(t.desde)) && idsValidos.has(String(t.hasta)) && String(t.desde) !== String(t.hasta));

    const tramos = tramosRaw.map(t => {
        if (typeof normalizarTramo === 'function') {
            return normalizarTramo(t, elementos);
        }
        return {
            id: String(t.id || ('tr_' + Date.now() + '_' + Math.floor(Math.random() * 999))),
            desde: String(t.desde),
            hasta: String(t.hasta),
            via: String(t.via || 'TECHO'),
            tipoCano: String(t.tipoCano || 'CORRUGADO'),
            canoExistente: Boolean(t.canoExistente),
            cablesExistentes: Boolean(t.cablesExistentes),
            rol: String(t.rol || 'ALIM_TUG'),
            hilos: (t.hilos && typeof t.hilos === 'object') ? t.hilos : null,
            circuito: String(t.circuito || 'C2'),
            seccion: String(t.seccion || '2.5'),
            curva: Number.isFinite(Number(t.curva)) ? Number(t.curva) : 0.14,
            fijado: Boolean(t.fijado),
            nota: String(t.nota || '')
        };
    });

    const aberturas = (Array.isArray(src.aberturas) ? src.aberturas : [])
        .filter(a => a && typeof a === 'object')
        .map(a => ({
            tipo: String(a.tipo || 'PUERTA'),
            muro: String(a.muro || a.pared || 'SUR'),
            offset: _redondearSync(Math.max(0, parseFloat(a.offset) || 0)),
            ancho: _redondearSync(Math.max(0.30, parseFloat(a.ancho) || 0.80)),
            alto: _redondearSync(Math.max(0.30, parseFloat(a.alto) || 2.05)),
            z: _redondearSync(Math.max(0, Math.min(alto, parseFloat(a.z) || 0))),
            fijado: Boolean(a.fijado)
        }));

    return {
        nombre: String(src.nombre || 'Ambiente').trim() || 'Ambiente',
        forma,
        ancho,
        largo,
        alto,
        anchoAla,
        largoAla,
        invX: Boolean(src.invX),
        invY: Boolean(src.invY),
        desperdicio: _normalizarPorcentajeDespSync(src.desperdicio),
        aberturas,
        elementos,
        tramos
    };
}

function _aplicarEstadoCroquisNormalizado(norm) {
    if (typeof estadoCroquis === 'undefined' || !estadoCroquis) return;

    // Preservar referencia del objeto por si croquis-config.js usa const estadoCroquis = {...}
    Object.assign(estadoCroquis, norm);

    try {
        if (typeof elementoSeleccionadoId !== 'undefined') elementoSeleccionadoId = null;
        if (typeof tramoSeleccionadoId !== 'undefined') tramoSeleccionadoId = null;
        if (typeof aberturaSeleccionadaIndex !== 'undefined') aberturaSeleccionadaIndex = null;
        if (typeof origenConexionId !== 'undefined') origenConexionId = null;
        if (typeof elementoPendienteColocar !== 'undefined') elementoPendienteColocar = null;
    } catch (_) {}

    if (typeof limpiarHistorialCroquis === 'function') limpiarHistorialCroquis();
    if (typeof actualizarBotonesColocacionPendiente === 'function') actualizarBotonesColocacionPendiente();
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

function _actualizarEstadoSyncUI(estado, textoCustom) {
    const el = document.getElementById('badgeEstadoSync') || document.getElementById('ui-sync-status');
    if (!el) return;

    const mapa = {
        online: { txt: 'Nube lista', color: '#16a34a', icon: 'fa-cloud' },
        offline: { txt: 'Sin conexión (local)', color: '#d97706', icon: 'fa-cloud-slash' },
        local: { txt: 'Solo local (sin agendar)', color: '#d97706', icon: 'fa-hard-drive' },
        pendiente: { txt: 'Cambios sin subir', color: '#2563eb', icon: 'fa-cloud-arrow-up' },
        guardando: { txt: 'Guardando...', color: '#2563eb', icon: 'fa-circle-notch fa-spin' },
        ok: { txt: 'Sincronizado', color: '#16a34a', icon: 'fa-cloud-check' },
        error: { txt: 'Error de nube', color: '#dc2626', icon: 'fa-triangle-exclamation' }
    };
    const cfg = mapa[estado] || mapa.local;
    el.innerHTML = `<i class="fa-solid ${cfg.icon}"></i> ${_escHtmlSync(textoCustom || cfg.txt)}`;
    el.style.color = cfg.color;
}

function _actualizarAvisoModoCliente() {
    const aviso = document.getElementById('avisoClienteManual') || document.getElementById('badgeModoSinAgenda');
    const btnGuardar = document.getElementById('btnGuardarBorrador');
    const permite = _getPermiteNubeSync();

    if (aviso) {
        aviso.classList.toggle('oculto', permite);
    }
    if (btnGuardar) {
        btnGuardar.title = permite
            ? 'Guardar borrador en la nube (Firebase)'
            : 'Seleccioná un cliente de la Agenda para poder guardar borradores en la nube';
    }

    if (!permite) {
        _actualizarEstadoSyncUI('local');
    } else if (!navigator.onLine) {
        _actualizarEstadoSyncUI('offline');
    } else if (_syncHayCambiosLocales) {
        _actualizarEstadoSyncUI('pendiente');
    } else {
        _actualizarEstadoSyncUI('online');
    }
}

function _instalarListenersDelegadosSync() {
    if (_syncListenersDomReady) return;
    _syncListenersDomReady = true;

    const bindDelegado = (idCont, attrId, handler) => {
        const cont = document.getElementById(idCont);
        if (!cont || cont.dataset.delegadoSync === '1') return;
        cont.dataset.delegadoSync = '1';
        cont.addEventListener('click', evt => {
            const btn = evt.target.closest(`[${attrId}]`);
            if (!btn) return;
            const targetId = btn.getAttribute(attrId);
            const accion = btn.getAttribute('data-accion') || 'abrir';
            if (targetId) handler(targetId, accion);
        });
    };

    bindDelegado('listaAgenda', 'data-cli-id', id => seleccionarClienteAgenda(id));
    bindDelegado('listaClientesAgenda', 'data-cli-id', id => seleccionarClienteAgenda(id));

    bindDelegado('listaBorradores', 'data-doc-id', (id, accion) => {
        if (accion === 'eliminar') eliminarBorradorFirebase(id);
        else cargarBorradorFirebase(id);
    });

    bindDelegado('listaCroquisProyecto', 'data-amb-id', (id, accion) => {
        if (accion === 'eliminar') eliminarAmbienteDeLista(id);
        else if (accion === 'duplicar') duplicarAmbientePorId(id);
        else cargarAmbienteDeLista(id);
    });
}

// =========================================================================
// INICIALIZACIÓN FIREBASE AUTH / FIRESTORE Y CONECTIVIDAD
// =========================================================================

function inicializarFirebaseCroquis() {
    _instalarListenersDelegadosSync();

    if (_syncFirebaseInitDone) return;
    _syncFirebaseInitDone = true;

    window.addEventListener('online', () => {
        if (_getPermiteNubeSync()) {
            _actualizarEstadoSyncUI(_syncHayCambiosLocales ? 'pendiente' : 'online');
        }
    });
    window.addEventListener('offline', () => {
        _actualizarEstadoSyncUI('offline');
    });

    try {
        if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0) {
            if (typeof firebase.firestore === 'function') {
                _setDbSync(firebase.firestore());
            }
            if (typeof firebase.auth === 'function') {
                firebase.auth().onAuthStateChanged(user => {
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
                        _actualizarAvisoModoCliente();
                    } else {
                        _setUidSync(null);
                        _actualizarEstadoSyncUI('offline', 'Sesión sin verificar');
                    }
                });
            }
        } else {
            _actualizarEstadoSyncUI('local', 'Modo local (sin Firebase)');
        }
    } catch (err) {
        console.warn('[Croquis] Firebase no pudo inicializarse:', err);
        _actualizarEstadoSyncUI('local', 'Modo local (error Firebase)');
    }
}

// =========================================================================
// PERSISTENCIA LOCAL (localStorage) Y GESTIÓN DE MÚLTIPLES AMBIENTES
// =========================================================================

function _sincronizarEstadoEnListaAmbientes() {
    if (typeof estadoCroquis === 'undefined' || !estadoCroquis) return;
    if (!_syncAmbienteActivoId) _syncAmbienteActivoId = _generarIdAmbiente();

    const snap = _sanitizarParaFirestore(_normalizarEstadoCroquis(estadoCroquis));
    const idx = _syncListaCroquis.findIndex(item => item.id === _syncAmbienteActivoId);
    const registro = {
        id: _syncAmbienteActivoId,
        updatedAtMs: Date.now(),
        estado: snap
    };

    if (idx >= 0) _syncListaCroquis[idx] = registro;
    else _syncListaCroquis.push(registro);
}

function guardarEstadoLocal(marcarCambios = false) {
    if (typeof estadoCroquis === 'undefined' || !estadoCroquis) return;

    _sincronizarEstadoEnListaAmbientes();

    const paquete = {
        version: 2,
        updatedAtMs: Date.now(),
        borradorId: _syncBorradorActivoId,
        ambienteActivoId: _syncAmbienteActivoId,
        clienteAgendaId: _syncClienteAgendaId,
        permiteGuardarNube: _getPermiteNubeSync(),
        cliente: _leerDatosClienteForm(),
        estado: _normalizarEstadoCroquis(estadoCroquis)
    };

    try {
        localStorage.setItem(CLAVE_STORAGE_CROQUIS, JSON.stringify(paquete));
        localStorage.setItem(CLAVE_STORAGE_LISTA_CROQUIS, JSON.stringify(_syncListaCroquis));
    } catch (err) {
        console.warn('[Croquis] Error guardando en localStorage:', err);
        if (err && err.name === 'QuotaExceededError') {
            _notificarAlerta('Memoria llena', 'El almacenamiento local del dispositivo está lleno. Guardá un borrador en la nube o eliminá ambientes viejos.');
        }
        return;
    }

    if (marcarCambios) {
        _syncHayCambiosLocales = true;
        if (_getPermiteNubeSync() && navigator.onLine) {
            _actualizarEstadoSyncUI('pendiente');
            _programarAutoSyncNube();
        }
    }
}

function cargarEstadoLocal() {
    let raw = null;
    let rawLista = null;
    try {
        raw = localStorage.getItem(CLAVE_STORAGE_CROQUIS);
        rawLista = localStorage.getItem(CLAVE_STORAGE_LISTA_CROQUIS);
    } catch (_) {
        return false;
    }

    if (rawLista) {
        try {
            const arr = JSON.parse(rawLista);
            if (Array.isArray(arr)) {
                _syncListaCroquis = arr
                    .filter(item => item && item.id && item.estado)
                    .map(item => ({
                        id: String(item.id),
                        updatedAtMs: Number(item.updatedAtMs) || 0,
                        estado: _normalizarEstadoCroquis(item.estado)
                    }));
            }
        } catch (_) {
            _syncListaCroquis = [];
        }
    }

    if (!raw) return false;

    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return false;

        _syncBorradorActivoId = parsed.borradorId || null;
        _syncClienteAgendaId = parsed.clienteAgendaId || null;
        _syncAmbienteActivoId = parsed.ambienteActivoId || (_syncListaCroquis[0]?.id || _generarIdAmbiente());

        if (parsed.cliente) _escribirDatosClienteForm(parsed.cliente);
        _setPermiteNubeSync(Boolean(parsed.permiteGuardarNube && _syncClienteAgendaId));

        if (parsed.estado) {
            _aplicarEstadoCroquisNormalizado(_normalizarEstadoCroquis(parsed.estado));
        }
        _sincronizarEstadoEnListaAmbientes();
        return true;
    } catch (err) {
        console.warn('[Croquis] Estado local dañado, se ignora:', err);
        return false;
    }
}

function _programarAutoSyncNube() {
    if (!AUTO_SYNC_NUBE_ACTIVO) return;
    if (!_syncBorradorActivoId || !_getPermiteNubeSync() || !_getUidSync() || !navigator.onLine) return;

    if (_syncTimerAutoSync) clearTimeout(_syncTimerAutoSync);
    _syncTimerAutoSync = setTimeout(() => {
        _syncTimerAutoSync = null;
        guardarBorradorFirebase(false, true);
    }, AUTO_SYNC_DEBOUNCE_MS);
}

// --- Modal de Ambientes / Láminas dentro del mismo proyecto ---

function abrirModalListaCroquis() {
    _instalarListenersDelegadosSync();
    _sincronizarEstadoEnListaAmbientes();
    renderizarListaCroquis();
    document.getElementById('modalListaCroquis')?.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function cerrarModalListaCroquis() {
    document.getElementById('modalListaCroquis')?.classList.add('oculto');
    _desbloquearScrollSync();
}

function renderizarListaCroquis() {
    const cont = document.getElementById('listaCroquisProyecto');
    if (!cont) return;

    if (!_syncListaCroquis.length) {
        cont.innerHTML = '<div style="text-align:center;color:var(--ngc-text-faded);padding:16px;">No hay ambientes creados.</div>';
        return;
    }

    cont.innerHTML = _syncListaCroquis.map(item => {
        const est = item.estado || {};
        const esActivo = item.id === _syncAmbienteActivoId;
        const cantPts = Array.isArray(est.elementos)
            ? est.elementos.filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length
            : 0;
        const cantTr = Array.isArray(est.tramos) ? est.tramos.length : 0;
        const borde = esActivo ? 'border:1.5px solid var(--ngc-neon);background:rgba(35,116,225,0.08);' : 'border:1px solid var(--ngc-privacy-border);';

        return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px;border-radius:10px;margin-bottom:8px;${borde}">
                <div style="min-width:0;flex:1;cursor:pointer;" data-amb-id="${_escHtmlSync(item.id)}" data-accion="abrir">
                    <div style="font-weight:800;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${esActivo ? '<i class="fa-solid fa-check-circle" style="color:var(--ngc-neon);"></i> ' : ''}${_escHtmlSync(est.nombre || 'Ambiente')}
                    </div>
                    <div style="font-size:0.74rem;color:var(--ngc-text-faded);margin-top:2px;">
                        ${(Number(est.ancho) || 0).toFixed(2)} × ${(Number(est.largo) || 0).toFixed(2)} m${est.forma === 'L' ? ' (L)' : ''} • ${cantPts} cajas • ${cantTr} tramos
                    </div>
                </div>
                <div style="display:flex;gap:5px;flex-shrink:0;">
                    <button type="button" class="corp-btn-small" data-amb-id="${_escHtmlSync(item.id)}" data-accion="duplicar" title="Duplicar ambiente">
                        <i class="fa-solid fa-copy"></i>
                    </button>
                    ${_syncListaCroquis.length > 1 ? `
                        <button type="button" class="corp-btn-small danger" data-amb-id="${_escHtmlSync(item.id)}" data-accion="eliminar" title="Eliminar ambiente">
                            <i class="fa-solid fa-trash"></i>
                        </button>` : ''}
                </div>
            </div>`;
    }).join('');
}

function crearNuevoAmbienteEnProyecto() {
    _sincronizarEstadoEnListaAmbientes();
    const num = _syncListaCroquis.length + 1;
    const nuevoId = _generarIdAmbiente();
    const base = _normalizarEstadoCroquis({
        nombre: `Ambiente ${num}`,
        forma: 'RECT',
        ancho: 3.50,
        largo: 3.20,
        alto: 2.60,
        desperdicio: 10,
        aberturas: [],
        elementos: [],
        tramos: []
    });

    _syncListaCroquis.push({ id: nuevoId, updatedAtMs: Date.now(), estado: base });
    _syncAmbienteActivoId = nuevoId;
    _aplicarEstadoCroquisNormalizado(base);

    guardarEstadoLocal(true);
    cerrarModalListaCroquis();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    _notificarToast('Nuevo ambiente', `Se creó ${base.nombre}.`);
}

function duplicarAmbientePorId(ambId) {
    _sincronizarEstadoEnListaAmbientes();
    const orig = _syncListaCroquis.find(a => a.id === ambId);
    if (!orig) return;

    const copiaEst = _normalizarEstadoCroquis(_sanitizarParaFirestore(orig.estado));
    copiaEst.nombre = `${copiaEst.nombre} (Copia)`.slice(0, 40);
    const nuevoId = _generarIdAmbiente();

    _syncListaCroquis.push({ id: nuevoId, updatedAtMs: Date.now(), estado: copiaEst });
    _syncAmbienteActivoId = nuevoId;
    _aplicarEstadoCroquisNormalizado(copiaEst);

    guardarEstadoLocal(true);
    renderizarListaCroquis();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    _notificarToast('Ambiente duplicado', copiaEst.nombre);
}

function cargarAmbienteDeLista(ambId) {
    _sincronizarEstadoEnListaAmbientes();
    const item = _syncListaCroquis.find(a => a.id === ambId);
    if (!item) return;

    _syncAmbienteActivoId = item.id;
    _aplicarEstadoCroquisNormalizado(_normalizarEstadoCroquis(item.estado));

    guardarEstadoLocal(false);
    cerrarModalListaCroquis();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    _notificarToast('Ambiente activo', item.estado.nombre || 'Ambiente');
}

function eliminarAmbienteDeLista(ambId) {
    if (_syncListaCroquis.length <= 1) {
        _notificarAlerta('No permitido', 'El proyecto debe conservar al menos un ambiente.');
        return;
    }
    const item = _syncListaCroquis.find(a => a.id === ambId);
    if (!item) return;
    if (typeof confirm === 'function' && !confirm(`¿Eliminar el ambiente "${item.estado.nombre}"?`)) return;

    _syncListaCroquis = _syncListaCroquis.filter(a => a.id !== ambId);
    if (_syncAmbienteActivoId === ambId) {
        const primero = _syncListaCroquis[0];
        _syncAmbienteActivoId = primero.id;
        _aplicarEstadoCroquisNormalizado(_normalizarEstadoCroquis(primero.estado));
    }

    guardarEstadoLocal(true);
    renderizarListaCroquis();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    _notificarToast('Eliminado', `Se quitó ${item.estado.nombre}.`);
}

// =========================================================================
// PASO CLIENTE, MODO MANUAL Y AGENDA DE CLIENTES (FIREBASE)
// =========================================================================

function marcarClienteManual() {
    _syncClienteAgendaId = null;
    _syncBorradorActivoId = null;
    _setPermiteNubeSync(false);
    guardarEstadoLocal(false);
}

function continuarAlCroquis() {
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
    if (!cli.proyecto) {
        _notificarAlerta('Falta el proyecto', 'Indicá el nombre del proyecto o sector (ej.: Vivienda PB).');
        document.getElementById('cliProyecto')?.focus();
        return;
    }

    guardarEstadoLocal(false);
    document.getElementById('step-cliente')?.classList.add('oculto');
    document.getElementById('step-trabajo')?.classList.remove('oculto');

    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
}

// Alias compatibilidad si el HTML invoca cualquiera de estos nombres
function irATrabajoCroquis() {
    continuarAlCroquis();
}

function volverACliente() {
    guardarEstadoLocal(false);
    document.getElementById('step-trabajo')?.classList.add('oculto');
    document.getElementById('step-cliente')?.classList.remove('oculto');
    _actualizarAvisoModoCliente();
}

function irAClienteCroquis() {
    volverACliente();
}

function abrirModalAgenda() {
    _instalarListenersDelegadosSync();
    const modal = document.getElementById('modalAgenda');
    if (!modal) return;
    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    const busq = document.getElementById('buscarAgenda') || document.getElementById('filtroAgenda');
    if (busq) busq.value = '';
    cargarAgendaClientesFirebase();
}

function cerrarModalAgenda() {
    document.getElementById('modalAgenda')?.classList.add('oculto');
    _desbloquearScrollSync();
}

async function cargarAgendaClientesFirebase() {
    const cont = document.getElementById('listaAgenda') || document.getElementById('listaClientesAgenda');
    if (!cont) return;

    const dbInst = _getDbSync();
    const uid = _getUidSync();

    if (!dbInst || !uid) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--ngc-text-faded);font-size:0.85rem;">Iniciá sesión con tu cuenta verificada para ver tus clientes de Agenda, o cerrá este cartel para cargar sin agendar.</div>`;
        return;
    }

    if (!navigator.onLine) {
        if (_syncAgendaCache.length) {
            _renderizarListaAgenda(_syncAgendaCache);
            return;
        }
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:#d97706;font-size:0.85rem;">Sin conexión a internet. Podés cargar el cliente manualmente sin agendar.</div>`;
        return;
    }

    cont.innerHTML = `<div style="text-align:center;padding:22px;color:var(--ngc-neon);"><i class="fa-solid fa-circle-notch fa-spin"></i> Cargando clientes...</div>`;

    try {
        // Sin orderBy() para no requerir índice compuesto manual en Firestore
        const snap = await _esperarPromesaSync(
            dbInst.collection(COLECCION_AGENDA_CLIENTES).where('uid', '==', uid).get(),
            TIMEOUT_FIREBASE_MS
        );

        const lista = [];
        snap.forEach(doc => {
            const d = doc.data() || {};
            lista.push({
                id: doc.id,
                nombre: String(d.nombre || d.razonSocial || d.cliente || 'Sin nombre').trim(),
                direccion: String(d.direccion || d.domicilio || d.dir || '').trim(),
                telefono: String(d.telefono || d.tel || d.whatsapp || d.celular || '').trim(),
                proyecto: String(d.proyecto || d.obra || '').trim()
            });
        });

        lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        _syncAgendaCache = lista;
        _renderizarListaAgenda(lista);
    } catch (err) {
        console.error('[Croquis] Error cargando Agenda:', err);
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:#dc2626;font-size:0.84rem;">No se pudo leer la colección <b>${_escHtmlSync(COLECCION_AGENDA_CLIENTES)}</b> (${_escHtmlSync(err?.message || 'error')}).</div>`;
    }
}

function filtrarAgendaClientes() {
    const q = (document.getElementById('buscarAgenda')?.value || document.getElementById('filtroAgenda')?.value || '').trim().toLowerCase();
    if (!q) {
        _renderizarListaAgenda(_syncAgendaCache);
        return;
    }
    const filtrados = _syncAgendaCache.filter(c =>
        c.nombre.toLowerCase().includes(q) ||
        c.direccion.toLowerCase().includes(q) ||
        c.telefono.toLowerCase().includes(q)
    );
    _renderizarListaAgenda(filtrados);
}

function _renderizarListaAgenda(lista) {
    const cont = document.getElementById('listaAgenda') || document.getElementById('listaClientesAgenda');
    if (!cont) return;

    if (!lista.length) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--ngc-text-faded);font-size:0.85rem;">No se encontraron clientes en tu Agenda.</div>`;
        return;
    }

    cont.innerHTML = lista.map(c => `
        <button type="button" class="corp-list-item" data-cli-id="${_escHtmlSync(c.id)}" style="width:100%;text-align:left;padding:10px 12px;margin-bottom:6px;border-radius:10px;border:1px solid var(--ngc-privacy-border);background:var(--ngc-bg-input);color:inherit;cursor:pointer;">
            <div style="font-weight:700;font-size:0.9rem;">${_escHtmlSync(c.nombre)}</div>
            <div style="font-size:0.75rem;color:var(--ngc-text-faded);margin-top:2px;">
                ${c.direccion ? `<i class="fa-solid fa-location-dot"></i> ${_escHtmlSync(c.direccion)}` : 'Sin dirección'}
                ${c.telefono ? ` • <i class="fa-solid fa-phone"></i> ${_escHtmlSync(c.telefono)}` : ''}
            </div>
        </button>`).join('');
}

function seleccionarClienteAgenda(clienteId) {
    const cli = _syncAgendaCache.find(c => c.id === clienteId);
    if (!cli) return;

    _syncClienteAgendaId = cli.id;
    _escribirDatosClienteForm({
        nombre: cli.nombre,
        direccion: cli.direccion || '',
        telefono: cli.telefono || '',
        proyecto: cli.proyecto || document.getElementById('cliProyecto')?.value || ''
    });
    _setPermiteNubeSync(true);

    cerrarModalAgenda();
    guardarEstadoLocal(false);
    _notificarToast('Cliente seleccionado', `${cli.nombre} — Guardado en nube habilitado.`);
}

// =========================================================================
// BORRADORES EN FIRESTORE (borradores_croquis)
// =========================================================================

async function guardarBorradorFirebase(silencioso = false, esRespaldoAuto = false) {
    const callSilencioso = Boolean(silencioso || esRespaldoAuto);
    if (_syncGuardandoNube) return false;

    const dbInst = _getDbSync();
    const uid = _getUidSync();
    const permite = _getPermiteNubeSync();

    if (!permite) {
        if (!callSilencioso) {
            _notificarAlerta('Cliente sin agendar', 'Para guardar borradores en la nube, seleccioná el cliente desde la Agenda. Mientras tanto tus cambios se conservan localmente en este dispositivo.');
        }
        return false;
    }

    if (!dbInst || !uid) {
        if (!callSilencioso) {
            _notificarAlerta('Sin sesión', 'Iniciá sesión con tu cuenta verificada para guardar en Firebase.');
        }
        return false;
    }

    if (!navigator.onLine) {
        _actualizarEstadoSyncUI('offline');
        if (!callSilencioso) {
            _notificarAlerta('Sin conexión', 'No hay internet en este momento. El croquis quedó guardado localmente.');
        }
        return false;
    }

    const cli = _leerDatosClienteForm();
    if (!cli.nombre) {
        if (!callSilencioso) {
            _notificarAlerta('Falta el cliente', 'Completá los datos del cliente antes de guardar.');
        }
        return false;
    }

    _sincronizarEstadoEnListaAmbientes();

    const docId = _syncBorradorActivoId || (`crq_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`);
    const ambActual = _normalizarEstadoCroquis(estadoCroquis);

    const payloadBase = _sanitizarParaFirestore({
        uid,
        version: 2,
        clienteAgendaId: _syncClienteAgendaId || null,
        clienteNombre: cli.nombre,
        clienteDireccion: cli.direccion,
        clienteProyecto: cli.proyecto,
        clienteTelefono: cli.telefono,
        observaciones: cli.observaciones,
        ambienteActivoId: _syncAmbienteActivoId,
        nombreAmbientePrincipal: ambActual.nombre,
        resumenCajas: (ambActual.elementos || []).filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length,
        resumenTramos: (ambActual.tramos || []).length,
        cantAmbientes: _syncListaCroquis.length,
        estado: ambActual,
        ambientes: _syncListaCroquis,
        updatedAtMs: Date.now()
    });

    const bytes = _tamanoBytesUtf8(JSON.stringify(payloadBase));
    if (bytes > LIMITE_BYTES_DOC_FIRESTORE) {
        _actualizarEstadoSyncUI('error', 'Documento demasiado grande');
        if (!callSilencioso) {
            _notificarAlerta('Límite excedido', `El proyecto pesa ${(bytes / 1024).toFixed(0)} KB y supera el límite seguro de Firestore (900 KB). Eliminá ambientes viejos o duplicados.`);
        }
        return false;
    }

    try {
        if (firebase?.firestore?.FieldValue?.serverTimestamp) {
            payloadBase.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
        }
    } catch (_) {}

    _syncGuardandoNube = true;
    _actualizarEstadoSyncUI('guardando');

    const btnGuardar = document.getElementById('btnGuardarBorrador');
    const htmlPrevioBtn = btnGuardar ? btnGuardar.innerHTML : '';
    if (btnGuardar && !callSilencioso) {
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando...';
    }

    try {
        await _esperarPromesaSync(
            dbInst.collection(COLECCION_BORRADORES_CROQUIS).doc(docId).set(payloadBase, { merge: true }),
            TIMEOUT_FIREBASE_MS
        );

        _syncBorradorActivoId = docId;
        _syncHayCambiosLocales = false;
        guardarEstadoLocal(false);
        _actualizarEstadoSyncUI('ok');

        if (!callSilencioso) {
            _notificarToast('Borrador guardado', `${cli.nombre} — ${ambActual.nombre}`);
        }
        return true;
    } catch (err) {
        console.error('[Croquis] Error guardando borrador:', err);
        _actualizarEstadoSyncUI('error');
        if (!callSilencioso) {
            _notificarAlerta('Error al guardar', `No se pudo guardar en la nube (${err?.message || 'error interno'}). Tus cambios siguen seguros localmente.`);
        }
        return false;
    } finally {
        _syncGuardandoNube = false;
        if (btnGuardar && !callSilencioso) {
            btnGuardar.disabled = false;
            btnGuardar.innerHTML = htmlPrevioBtn;
        }
    }
}

function abrirModalBorradores() {
    _instalarListenersDelegadosSync();
    const modal = document.getElementById('modalBorradores');
    if (!modal) return;
    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    const busq = document.getElementById('buscarBorradores') || document.getElementById('filtroBorradores');
    if (busq) busq.value = '';
    cargarListaBorradoresFirebase();
}

function cerrarModalBorradores() {
    document.getElementById('modalBorradores')?.classList.add('oculto');
    _desbloquearScrollSync();
}

async function cargarListaBorradoresFirebase() {
    const cont = document.getElementById('listaBorradores');
    if (!cont) return;

    const dbInst = _getDbSync();
    const uid = _getUidSync();

    if (!dbInst || !uid) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:var(--ngc-text-faded);font-size:0.85rem;">Iniciá sesión con tu cuenta verificada para ver tus borradores guardados.</div>`;
        return;
    }

    if (!navigator.onLine) {
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:#d97706;font-size:0.85rem;">Sin conexión a internet. No se pueden consultar los borradores de la nube ahora.</div>`;
        return;
    }

    cont.innerHTML = `<div style="text-align:center;padding:22px;color:var(--ngc-neon);"><i class="fa-solid fa-circle-notch fa-spin"></i> Consultando borradores...</div>`;

    try {
        const snap = await _esperarPromesaSync(
            dbInst.collection(COLECCION_BORRADORES_CROQUIS).where('uid', '==', uid).get(),
            TIMEOUT_FIREBASE_MS
        );

        const lista = [];
        snap.forEach(doc => {
            const d = doc.data() || {};
            lista.push({
                id: doc.id,
                clienteNombre: String(d.clienteNombre || 'Sin cliente'),
                clienteProyecto: String(d.clienteProyecto || '-'),
                nombreAmbiente: String(d.nombreAmbientePrincipal || d.estado?.nombre || 'Ambiente'),
                cantAmbientes: Number(d.cantAmbientes) || (Array.isArray(d.ambientes) ? d.ambientes.length : 1),
                resumenCajas: Number(d.resumenCajas) || 0,
                resumenTramos: Number(d.resumenTramos) || 0,
                updatedMs: _extraerMillisFecha(d.updatedAtMs || d.updatedAt)
            });
        });

        lista.sort((a, b) => b.updatedMs - a.updatedMs);
        _syncBorradoresCache = lista;
        _renderizarListaBorradores(lista);
    } catch (err) {
        console.error('[Croquis] Error listando borradores:', err);
        cont.innerHTML = `<div style="text-align:center;padding:18px;color:#dc2626;font-size:0.84rem;">No se pudieron cargar los borradores (${_escHtmlSync(err?.message || 'error')}).</div>`;
    }
}

function filtrarBorradoresLista() {
    const q = (document.getElementById('buscarBorradores')?.value || document.getElementById('filtroBorradores')?.value || '').trim().toLowerCase();
    if (!q) {
        _renderizarListaBorradores(_syncBorradoresCache);
        return;
    }
    const filtrados = _syncBorradoresCache.filter(b =>
        b.clienteNombre.toLowerCase().includes(q) ||
        b.clienteProyecto.toLowerCase().includes(q) ||
        b.nombreAmbiente.toLowerCase().includes(q)
    );
    _renderizarListaBorradores(filtrados);
}

function _renderizarListaBorradores(lista) {
    const cont = document.getElementById('listaBorradores');
    if (!cont) return;

    if (!lista.length) {
        cont.innerHTML = `<div style="text-align:center;padding:20px;color:var(--ngc-text-faded);font-size:0.85rem;">Todavía no tenés borradores de croquis guardados en la nube.</div>`;
        return;
    }

    cont.innerHTML = lista.map(b => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;border:1px solid var(--ngc-privacy-border);background:var(--ngc-bg-input);margin-bottom:8px;">
            <div style="min-width:0;flex:1;cursor:pointer;" data-doc-id="${_escHtmlSync(b.id)}" data-accion="abrir">
                <div style="font-weight:800;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${_escHtmlSync(b.clienteNombre)} — ${_escHtmlSync(b.nombreAmbiente)}
                </div>
                <div style="font-size:0.74rem;color:var(--ngc-text-faded);margin-top:2px;">
                    ${_escHtmlSync(b.clienteProyecto)} • ${b.cantAmbientes} amb. • ${b.resumenCajas} cajas • ${b.resumenTramos} tramos
                </div>
                <div style="font-size:0.7rem;color:var(--ngc-neon);margin-top:2px;">
                    <i class="fa-regular fa-clock"></i> ${_escHtmlSync(_formatearFechaCorta(b.updatedMs))}
                </div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;">
                <button type="button" class="corp-btn-small primary-action" data-doc-id="${_escHtmlSync(b.id)}" data-accion="abrir" title="Abrir borrador">
                    <i class="fa-solid fa-folder-open"></i>
                </button>
                <button type="button" class="corp-btn-small danger" data-doc-id="${_escHtmlSync(b.id)}" data-accion="eliminar" title="Eliminar borrador">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        </div>`).join('');
}

async function cargarBorradorFirebase(docId) {
    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid || !docId) return;

    try {
        const snap = await _esperarPromesaSync(
            dbInst.collection(COLECCION_BORRADORES_CROQUIS).doc(docId).get(),
            TIMEOUT_FIREBASE_MS
        );
        if (!snap.exists) {
            _notificarAlerta('No encontrado', 'El borrador ya no existe en la nube.');
            cargarListaBorradoresFirebase();
            return;
        }

        const d = snap.data() || {};
        if (d.uid && d.uid !== uid) {
            _notificarAlerta('Acceso denegado', 'Este borrador pertenece a otra cuenta.');
            return;
        }

        _syncBorradorActivoId = docId;
        _syncClienteAgendaId = d.clienteAgendaId || ('agenda_ref_' + docId);
        _escribirDatosClienteForm({
            nombre: d.clienteNombre || '',
            direccion: d.clienteDireccion || '',
            proyecto: d.clienteProyecto || '',
            telefono: d.clienteTelefono || '',
            observaciones: d.observaciones || ''
        });
        _setPermiteNubeSync(true);

        if (Array.isArray(d.ambientes) && d.ambientes.length) {
            _syncListaCroquis = d.ambientes
                .filter(item => item && item.estado)
                .map(item => ({
                    id: String(item.id || _generarIdAmbiente()),
                    updatedAtMs: Number(item.updatedAtMs) || 0,
                    estado: _normalizarEstadoCroquis(item.estado)
                }));
            const activo = _syncListaCroquis.find(a => a.id === d.ambienteActivoId) || _syncListaCroquis[0];
            _syncAmbienteActivoId = activo.id;
            _aplicarEstadoCroquisNormalizado(activo.estado);
        } else {
            const norm = _normalizarEstadoCroquis(d.estado || {});
            _syncAmbienteActivoId = _generarIdAmbiente();
            _syncListaCroquis = [{ id: _syncAmbienteActivoId, updatedAtMs: Date.now(), estado: norm }];
            _aplicarEstadoCroquisNormalizado(norm);
        }

        _syncHayCambiosLocales = false;
        guardarEstadoLocal(false);
        cerrarModalBorradores();

        document.getElementById('step-cliente')?.classList.add('oculto');
        document.getElementById('step-trabajo')?.classList.remove('oculto');
        _actualizarEstadoSyncUI('ok');

        if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
        if (typeof resetZoomPlano === 'function') resetZoomPlano();
        _notificarToast('Borrador cargado', `${d.clienteNombre || 'Proyecto'} listo para editar.`);
    } catch (err) {
        console.error('[Croquis] Error cargando borrador:', err);
        _notificarAlerta('Error al abrir', `No se pudo descargar el borrador (${err?.message || 'error'}).`);
    }
}

async function eliminarBorradorFirebase(docId) {
    const dbInst = _getDbSync();
    const uid = _getUidSync();
    if (!dbInst || !uid || !docId) return;

    const item = _syncBorradoresCache.find(b => b.id === docId);
    const etiqueta = item ? `${item.clienteNombre} (${item.nombreAmbiente})` : 'este borrador';
    if (typeof confirm === 'function' && !confirm(`¿Eliminar definitivamente ${etiqueta} de la nube?`)) return;

    try {
        await _esperarPromesaSync(
            dbInst.collection(COLECCION_BORRADORES_CROQUIS).doc(docId).delete(),
            TIMEOUT_FIREBASE_MS
        );

        if (_syncBorradorActivoId === docId) {
            _syncBorradorActivoId = null;
            guardarEstadoLocal(false);
        }

        _syncBorradoresCache = _syncBorradoresCache.filter(b => b.id !== docId);
        filtrarBorradoresLista();
        _notificarToast('Eliminado', 'Borrador quitado de Firebase.');
    } catch (err) {
        console.error('[Croquis] Error eliminando borrador:', err);
        _notificarAlerta('Error al eliminar', `No se pudo borrar de la nube (${err?.message || 'error'}).`);
    }
}

// =========================================================================
// NUEVO CROQUIS / REINICIO SEGURO (#modalConfirmarNuevo)
// =========================================================================

function abrirModalNuevoCroquis() {
    document.getElementById('modalConfirmarNuevo')?.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function cerrarModalNuevoCroquis() {
    document.getElementById('modalConfirmarNuevo')?.classList.add('oculto');
    _desbloquearScrollSync();
}

function confirmarNuevoCroquis(mantenerCliente = false) {
    const base = _normalizarEstadoCroquis({
        nombre: 'Ambiente 1',
        forma: 'RECT',
        ancho: 3.50,
        largo: 3.20,
        alto: 2.60,
        desperdicio: 10,
        aberturas: [],
        elementos: [],
        tramos: []
    });

    _syncBorradorActivoId = null;
    _syncAmbienteActivoId = _generarIdAmbiente();
    _syncListaCroquis = [{ id: _syncAmbienteActivoId, updatedAtMs: Date.now(), estado: base }];
    _syncHayCambiosLocales = false;

    if (!mantenerCliente) {
        _syncClienteAgendaId = null;
        _escribirDatosClienteForm({
            nombre: '',
            direccion: '',
            proyecto: '',
            telefono: '',
            observaciones: ''
        });
        _setPermiteNubeSync(false);
        document.getElementById('step-trabajo')?.classList.add('oculto');
        document.getElementById('step-cliente')?.classList.remove('oculto');
    }

    _aplicarEstadoCroquisNormalizado(base);
    guardarEstadoLocal(false);
    cerrarModalNuevoCroquis();

    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
    _notificarToast('Nuevo croquis', mantenerCliente ? 'Lienzo reiniciado conservando el cliente.' : 'Proyecto reiniciado desde cero.');
}