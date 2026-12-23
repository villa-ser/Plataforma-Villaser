/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 9/9: croquis-init.js
   Arranque, menú 13 módulos, ribbon/foco, plantillas, Potencia y migraciones.
   ========================================================================== */

// =========================================================================
// CONSTANTES Y ESTADO PRIVADO DEL ORQUESTADOR (SIN COLISIONES let/const)
// =========================================================================

const CLAVE_STORAGE_CROQUIS_LEGACY = 'croquis_estado_actual';
const CLAVE_STORAGE_CLIENTE_GLOBAL = 'villaser_cliente_global';
const CLAVE_STORAGE_PINNED_PANELS = 'croq_pinned_panels';
const CLAVE_STORAGE_EN_TRABAJO = 'villaser_croquis_en_trabajo';
const CLAVE_STORAGE_RETORNO_MAT = 'villaser_computo_croquis_return';
const SUBCOL_POTENCIA_BORRADORES = 'borradores_potencia';

const TIMEOUT_POTENCIA_MS = 10000;

let _initEjecutado = false;
let _initListenersListos = false;
let _initPotenciaCache = [];
let _initPanelesFijados = [];
let _initUltimoAnchoWin = typeof window !== 'undefined' ? window.innerWidth : 0;

// =========================================================================
// HELPERS INTERNOS SEGUROS
// =========================================================================

function _escInit(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _toastInit(titulo, msg) {
    if (typeof mostrarToast === 'function') mostrarToast(titulo, msg);
}

function _alertaInit(titulo, msg) {
    if (typeof mostrarAlertaCorp === 'function') {
        mostrarAlertaCorp(titulo, msg);
    } else if (typeof alert === 'function') {
        alert(`${titulo}\n\n${msg}`);
    }
}

function _redondear05Init(val) {
    if (typeof redondear05 === 'function') return redondear05(val);
    const n = Number(val);
    return Number.isFinite(n) ? Math.round(n * 20) / 20 : 0;
}

function _obtenerDbInit() {
    if (typeof _getDbSync === 'function') {
        const d = _getDbSync();
        if (d) return d;
    }
    try {
        if (typeof db !== 'undefined' && db) return db;
    } catch (_) {}
    if (typeof firebase !== 'undefined' && typeof firebase.firestore === 'function' && firebase.apps?.length) {
        return firebase.firestore();
    }
    return null;
}

function _obtenerUidInit() {
    if (typeof _getUidSync === 'function') {
        const u = _getUidSync();
        if (u) return u;
    }
    try {
        if (typeof uidSeguro !== 'undefined' && uidSeguro) return uidSeguro;
    } catch (_) {}
    try {
        if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function' && firebase.auth().currentUser) {
            return firebase.auth().currentUser.uid;
        }
    } catch (_) {}
    return null;
}

function _setPermiteNubeInit(flag) {
    const val = Boolean(flag);
    if (typeof _setPermiteNubeSync === 'function') {
        _setPermiteNubeSync(val);
        return;
    }
    try {
        if (typeof permiteGuardarNube !== 'undefined') permiteGuardarNube = val;
    } catch (_) {}
}

function _getPermiteNubeInit() {
    if (typeof _getPermiteNubeSync === 'function') return Boolean(_getPermiteNubeSync());
    try {
        if (typeof permiteGuardarNube !== 'undefined') return Boolean(permiteGuardarNube);
    } catch (_) {}
    return false;
}

function _setTelClienteInit(tel) {
    const limpio = String(tel ?? '').trim();
    if (typeof _setTelClienteSync === 'function') {
        _setTelClienteSync(limpio);
        return;
    }
    try {
        if (typeof telefonoClienteActual !== 'undefined') telefonoClienteActual = limpio;
    } catch (_) {}
}

function _getTelClienteInit() {
    if (typeof _getTelClienteSync === 'function') return _getTelClienteSync();
    try {
        if (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual !== null) {
            return String(telefonoClienteActual);
        }
    } catch (_) {}
    return '';
}

function _setMaterialesEditadosInit(items) {
    const val = Array.isArray(items) ? items : null;
    try {
        if (typeof materialesEditadosDesdeCatalogo !== 'undefined') {
            materialesEditadosDesdeCatalogo = val;
        }
    } catch (_) {}
    if (typeof window !== 'undefined') {
        window.materialesEditadosDesdeCatalogo = val;
    }
}

function _resolverRolTramoInit(rolNuevo, rolLegacy) {
    try {
        if (typeof CONFIG_DEFAULT_POR_ROL !== 'undefined' && CONFIG_DEFAULT_POR_ROL) {
            if (CONFIG_DEFAULT_POR_ROL[rolNuevo]) return rolNuevo;
            if (CONFIG_DEFAULT_POR_ROL[rolLegacy]) return rolLegacy;
        }
    } catch (_) {}
    return rolNuevo;
}

function _esperarConTimeoutInit(promesa, ms = TIMEOUT_POTENCIA_MS) {
    let timer = null;
    const limite = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Tiempo de espera agotado')), ms);
    });
    return Promise.race([promesa, limite]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

function _marcarEnTrabajo(activo) {
    try {
        localStorage.setItem(CLAVE_STORAGE_EN_TRABAJO, activo ? '1' : '0');
    } catch (_) {}
}

function _estaEnTrabajoPersistido() {
    try {
        return localStorage.getItem(CLAVE_STORAGE_EN_TRABAJO) === '1';
    } catch (_) {
        return false;
    }
}

function _guardarClienteGlobalInit() {
    if (typeof guardarClienteGlobal === 'function') {
        try {
            guardarClienteGlobal();
            return;
        } catch (_) {}
    }
    const nombre = (document.getElementById('cliNombre')?.value || '').trim();
    if (!nombre) return;
    const payload = {
        nombre,
        direccion: (document.getElementById('cliDireccion')?.value || '').trim(),
        proyecto: (document.getElementById('cliProyecto')?.value || '').trim(),
        telefono: _getTelClienteInit()
    };
    try {
        localStorage.setItem(CLAVE_STORAGE_CLIENTE_GLOBAL, JSON.stringify(payload));
    } catch (_) {}
}

function _aplicarNuevoEstadoEnMemoria(nuevoEstado) {
    if (typeof estadoCroquis === 'undefined' || !estadoCroquis) return;

    const normalizado = (typeof _normalizarEstadoCroquis === 'function')
        ? _normalizarEstadoCroquis(nuevoEstado)
        : nuevoEstado;

    if (typeof _aplicarEstadoCroquisNormalizado === 'function') {
        _aplicarEstadoCroquisNormalizado(normalizado);
    } else {
        Object.assign(estadoCroquis, normalizado);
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
}

function _crearTramoCompatible(cfg, elementos) {
    const base = {
        id: cfg.id || ('tr_' + Date.now() + '_' + Math.floor(Math.random() * 999)),
        desde: cfg.desde,
        hasta: cfg.hasta,
        via: cfg.via || 'TECHO',
        tipoCano: cfg.via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO',
        canoExistente: false,
        cablesExistentes: false,
        rol: cfg.rol || 'ALIM_TUG',
        hilos: null,
        circuito: cfg.circuito || 'C2',
        seccion: cfg.seccion || '2.5',
        curva: Number.isFinite(Number(cfg.curva)) ? Number(cfg.curva) : 0.14,
        fijado: false,
        nota: cfg.nota || ''
    };
    return (typeof normalizarTramo === 'function') ? normalizarTramo(base, elementos) : base;
}

// =========================================================================
// 1. MENÚ INFERIOR CORPORATIVO (13 MÓDULOS CON window.location.replace)
// =========================================================================

function generarMenuInferiorLocal() {
    const footer = document.getElementById('corpFooterMenu');
    if (!footer || footer.children.length > 0) return;

    const modulos = [
        { nombre: 'Inicio',       icon: 'fa-house',               url: '../index.html' },
        { nombre: 'Presupuestos', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html' },
        { nombre: 'Materiales',   icon: 'fa-boxes-stacked',       url: '../materiales/index.html' },
        { nombre: 'Informes',     icon: 'fa-clipboard-check',     url: '../informes/index.html' },
        { nombre: 'Potencia',     icon: 'fa-bolt',                url: '../potencia/index.html' },
        { nombre: 'Unifilar',     icon: 'fa-diagram-project',     url: '../unifilar/index.html' },
        { nombre: 'Topográfico',  icon: 'fa-table-cells',         url: '../topografico/index.html' },
        { nombre: 'Croquis',      icon: 'fa-cube',                url: '#', active: true },
        { nombre: 'Agenda',       icon: 'fa-address-book',        url: '../agenda/index.html' },
        { nombre: 'Mano de Obra', icon: 'fa-hand-holding-dollar', url: '../costos/index.html' },
        { nombre: 'Calculadora',  icon: 'fa-calculator',          url: '../leyescalc/index.html' },
        { nombre: 'Proveedores',  icon: 'fa-truck-fast',          url: '../proveedores/index.html' },
        { nombre: 'Catálogos',    icon: 'fa-book-open',           url: '../catalogos/index.html' }
    ];

    const frag = document.createDocumentFragment();
    modulos.forEach(mod => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `corp-nav-item ${mod.active ? 'active' : ''}`;
        if (mod.active) btn.setAttribute('aria-current', 'page');
        btn.innerHTML = `<i class="fa-solid ${mod.icon}"></i><span>${_escInit(mod.nombre)}</span>`;
        btn.addEventListener('click', () => {
            if (mod.active) return;
            // Persistir último estado local antes de salir del módulo
            if (typeof guardarEstadoLocal === 'function') {
                try { guardarEstadoLocal(false); } catch (_) {}
            }
            window.location.replace(mod.url);
        });
        frag.appendChild(btn);
    });
    footer.appendChild(frag);

    requestAnimationFrame(() => {
        const btnActivo = footer.querySelector('.corp-nav-item.active');
        if (btnActivo) {
            const fRect = footer.getBoundingClientRect();
            const bRect = btnActivo.getBoundingClientRect();
            footer.scrollLeft += (bRect.left - fRect.left) - (fRect.width / 2) + (bRect.width / 2);
        }
    });
}

// =========================================================================
// 2. INTERFAZ DEL WORKSPACE: RIBBON, PANELES FIJABLES, CAJÓN Y MODO FOCO
// =========================================================================

function alternarAcordeonRibbon(panelId) {
    if (!panelId) return;
    const panel = document.getElementById(panelId);
    if (!panel) return;

    const estabaAbierto = !panel.classList.contains('oculto');
    cerrarAcordeonRibbon();

    if (!estabaAbierto) {
        panel.classList.remove('oculto');
        document.querySelectorAll(`[data-ribbon-target="${panelId}"]`).forEach(btn => {
            btn.classList.add('active');
            btn.setAttribute('aria-expanded', 'true');
        });
    }
}

function toggleAcordeonRibbon(panelId) {
    alternarAcordeonRibbon(panelId);
}

function cerrarAcordeonRibbon() {
    document.querySelectorAll('.croq-ribbon-panel, [data-ribbon-panel]').forEach(p => {
        const id = p.id || '';
        if (id && _initPanelesFijados.includes(id)) return;
        p.classList.add('oculto');
    });
    document.querySelectorAll('[data-ribbon-target]').forEach(btn => {
        const target = btn.getAttribute('data-ribbon-target') || '';
        const fijo = target && _initPanelesFijados.includes(target);
        btn.classList.toggle('active', fijo);
        btn.setAttribute('aria-expanded', fijo ? 'true' : 'false');
    });
}

function togglePinPanelCroquis(panelId) {
    if (!panelId) return;
    const idx = _initPanelesFijados.indexOf(panelId);
    if (idx >= 0) {
        _initPanelesFijados.splice(idx, 1);
    } else {
        _initPanelesFijados.push(panelId);
    }

    try {
        localStorage.setItem(CLAVE_STORAGE_PINNED_PANELS, JSON.stringify(_initPanelesFijados));
    } catch (_) {}

    _aplicarEstadoPanelesFijados();
}

function restaurarPanelesFijadosCroquis() {
    try {
        const raw = localStorage.getItem(CLAVE_STORAGE_PINNED_PANELS);
        const arr = raw ? JSON.parse(raw) : [];
        _initPanelesFijados = Array.isArray(arr) ? arr.filter(id => typeof id === 'string' && id) : [];
    } catch (_) {
        _initPanelesFijados = [];
    }
    _aplicarEstadoPanelesFijados();
}

function _aplicarEstadoPanelesFijados() {
    document.querySelectorAll('.croq-ribbon-panel, [data-ribbon-panel]').forEach(p => {
        const fijo = Boolean(p.id && _initPanelesFijados.includes(p.id));
        p.classList.toggle('is-pinned', fijo);
        if (fijo) p.classList.remove('oculto');
    });
    document.querySelectorAll('[data-pin-panel]').forEach(btn => {
        const target = btn.getAttribute('data-pin-panel') || '';
        const fijo = Boolean(target && _initPanelesFijados.includes(target));
        btn.classList.toggle('active', fijo);
        btn.setAttribute('aria-pressed', fijo ? 'true' : 'false');
    });
}

function abrirCajonCroquis() {
    const cajon = document.getElementById('cajonCroquis') || document.getElementById('drawerCroquis') || document.getElementById('croq-drawer');
    if (cajon) cajon.classList.add('abierto');
    if (cajon) cajon.classList.remove('oculto');
    document.getElementById('overlayCajonCroquis')?.classList.remove('oculto');
}

function cerrarCajonCroquis() {
    const cajon = document.getElementById('cajonCroquis') || document.getElementById('drawerCroquis') || document.getElementById('croq-drawer');
    if (cajon) cajon.classList.remove('abierto');
    document.getElementById('overlayCajonCroquis')?.classList.add('oculto');
}

function toggleModoFocoCroquis() {
    const step = document.getElementById('step-trabajo');
    if (!step) return;

    const activo = step.classList.toggle('modo-foco');
    document.body.classList.toggle('croq-modo-foco', activo);

    const btn = document.getElementById('btnModoFoco');
    if (btn) {
        btn.classList.toggle('primary-action', activo);
        btn.innerHTML = activo
            ? '<i class="fa-solid fa-compress"></i> Salir Foco'
            : '<i class="fa-solid fa-expand"></i> Foco';
    }

    requestAnimationFrame(() => {
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
        if (typeof renderizarSVGPlano === 'function') renderizarSVGPlano();
    });
}

function toggleAccionesMenu() {
    document.getElementById('accionesMenu')?.classList.toggle('oculto');
}

// =========================================================================
// 3. CABECERA, BADGE Y COMPATIBILIDAD CON global.js / FLUJO CLÁSICO
// =========================================================================

function actualizarCabeceraProyecto() {
    const nom = (document.getElementById('cliNombre')?.value || '').trim() || 'Cliente';
    const dir = (document.getElementById('cliDireccion')?.value || '').trim();
    const proy = (document.getElementById('cliProyecto')?.value || '').trim();

    const elCli = document.getElementById('ui-proyecto-cliente');
    const elDet = document.getElementById('ui-proyecto-detalle');
    if (elCli) elCli.innerText = nom;
    if (elDet) elDet.innerText = [dir, proy].filter(Boolean).join(' • ') || 'Replanteo eléctrico 3D';
}

function actualizarBadgeNube() {
    const badge = document.getElementById('ui-cloud-badge');
    if (!badge) return;
    if (!_getPermiteNubeInit()) {
        badge.className = 'pres-cloud-pill local';
        badge.innerHTML = '<i class="fa-solid fa-mobile-screen"></i> Modo Local';
    } else if (!navigator.onLine) {
        badge.className = 'pres-cloud-pill local';
        badge.innerHTML = '<i class="fa-solid fa-cloud-slash"></i> Offline';
    } else {
        badge.className = 'pres-cloud-pill ready';
        badge.innerHTML = '<i class="fa-solid fa-cloud"></i> Nube Lista';
    }
}

// Callback invocado por global.js al tocar "Usar" en #modalAgenda
function seleccionarContacto(nombre, dir, tel = '') {
    const inpNom = document.getElementById('cliNombre');
    const inpDir = document.getElementById('cliDireccion');
    if (inpNom) inpNom.value = nombre || '';
    if (inpDir) inpDir.value = dir || '';
    _setTelClienteInit(tel || '');
    _setPermiteNubeInit(true);
    try {
        if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = true;
    } catch (_) {}

    if (typeof cerrarModalAgendaGlobal === 'function') cerrarModalAgendaGlobal();
    _guardarClienteGlobalInit();
    actualizarCabeceraProyecto();
    actualizarBadgeNube();
    if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
    _toastInit('Cliente Seleccionado', `${nombre || 'Cliente'} vinculado desde Agenda.`);
}

function avanzarPasoTrabajo(guardar = true) {
    document.getElementById('step-cliente')?.classList.add('oculto');
    const stepT = document.getElementById('step-trabajo');
    if (stepT) {
        stepT.classList.remove('oculto');
        stepT.classList.add('flex-column', 'gap-15');
    }

    _marcarEnTrabajo(true);
    actualizarCabeceraProyecto();
    actualizarBadgeNube();
    if (guardar) {
        _guardarClienteGlobalInit();
        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
    }
    if (typeof renderizarTodoCroquis === 'function') {
        try { renderizarTodoCroquis(); } catch (err) { console.error('[Croquis] Error renderizando:', err); }
    }
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
}

function volverAEditarCliente() {
    document.getElementById('step-trabajo')?.classList.add('oculto');
    document.getElementById('step-cliente')?.classList.remove('oculto');
    _marcarEnTrabajo(false);
    if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
}

function iniciarCroquis() {
    const nombre = (document.getElementById('cliNombre')?.value || '').trim();
    if (!nombre) {
        _alertaInit('Datos Incompletos', 'Ingresá al menos el Nombre del Cliente para iniciar.');
        document.getElementById('cliNombre')?.focus();
        return;
    }

    let desdeAgenda = _getPermiteNubeInit();
    try {
        if (typeof clienteDesdeAgenda !== 'undefined') desdeAgenda = Boolean(clienteDesdeAgenda || desdeAgenda);
    } catch (_) {}

    const modalAgendar = document.getElementById('modalAgendarCliente');
    if (!desdeAgenda && modalAgendar) {
        modalAgendar.classList.remove('oculto');
        return;
    }
    avanzarPasoTrabajo(true);
}

function accionAgendarCliente() {
    const nombre = encodeURIComponent((document.getElementById('cliNombre')?.value || '').trim());
    const dir = encodeURIComponent((document.getElementById('cliDireccion')?.value || '').trim());
    window.location.href = `../agenda/index.html?nombre=${nombre}&dir=${dir}`;
}

function opcionBuscarAgenda() {
    document.getElementById('modalAgendarCliente')?.classList.add('oculto');
    if (typeof abrirModalAgendaGlobal === 'function') {
        abrirModalAgendaGlobal();
    } else if (typeof abrirModalAgenda === 'function') {
        abrirModalAgenda();
    } else {
        _alertaInit('Agenda', 'No se encontró la función de Agenda.');
    }
}

function opcionContinuarSinAgenda() {
    document.getElementById('modalAgendarCliente')?.classList.add('oculto');
    const modalConf = document.getElementById('modalConfirmarSinAgenda');
    if (modalConf) modalConf.classList.remove('oculto');
    else ejecutarContinuarSinAgenda();
}

function cerrarModalConfirmarSinAgenda() {
    document.getElementById('modalConfirmarSinAgenda')?.classList.add('oculto');
}

function ejecutarContinuarSinAgenda() {
    cerrarModalConfirmarSinAgenda();
    _setPermiteNubeInit(false);
    avanzarPasoTrabajo(true);
}

// =========================================================================
// 4. PLANTILLAS RÁPIDAS (DORMITORIO, COCINA, BAÑO, VACÍO)
// =========================================================================

function crearPlantillaDormitorioBase() {
    if (typeof crearPlantillaDormitorio === 'function') {
        return crearPlantillaDormitorio();
    }
    const elems = [
        { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.75, y: 1.60, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: '', fijado: false },
        { id: 'el2', tag: 'LL1', tipo: 'LLAVE_1P',   x: 1.20, y: 3.20, z: 1.10, muro: 'SUR',   rot: 180, circ: 'C1', nota: 'Junto a puerta', fijado: false },
        { id: 'el3', tag: 'T1',  tipo: 'TOMA_DOBLE', x: 0.00, y: 1.60, z: 0.30, muro: 'OESTE', rot: 270, circ: 'C2', nota: 'Mesita luz', fijado: false },
        { id: 'el4', tag: 'T2',  tipo: 'TOMA_DOBLE', x: 3.50, y: 1.60, z: 0.30, muro: 'ESTE',  rot: 90,  circ: 'C2', nota: 'Mesita luz', fijado: false },
        { id: 'el5', tag: 'T3',  tipo: 'TOMA_10A',   x: 2.60, y: 0.00, z: 0.30, muro: 'NORTE', rot: 0,   circ: 'C2', nota: '', fijado: false }
    ];
    return {
        nombre: 'Dormitorio Principal',
        forma: 'RECT',
        ancho: 3.50,
        largo: 3.20,
        alto: 2.60,
        anchoAla: 1.80,
        largoAla: 1.60,
        invX: false,
        invY: false,
        desperdicio: 10,
        aberturas: [
            { tipo: 'PUERTA',  muro: 'SUR',   offset: 0.25, ancho: 0.80, alto: 2.05, z: 0.00, fijado: false },
            { tipo: 'VENTANA', muro: 'NORTE', offset: 1.15, ancho: 1.20, alto: 1.10, z: 1.00, fijado: false }
        ],
        elementos: elems,
        tramos: [
            _crearTramoCompatible({ id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO',      rol: _resolverRolTramoInit('RETORNO_1', 'BAJADA_1P'), circuito: 'C1', seccion: '1.5' }, elems),
            _crearTramoCompatible({ id: 'tr2', desde: 'el3', hasta: 'el4', via: 'CONTRAPISO', rol: 'ALIM_TUG', circuito: 'C2', seccion: '2.5' }, elems),
            _crearTramoCompatible({ id: 'tr3', desde: 'el4', hasta: 'el5', via: 'PARED',      rol: 'ALIM_TUG', circuito: 'C2', seccion: '2.5' }, elems)
        ]
    };
}

function aplicarPlantillaCroquis(tipo) {
    if (typeof registrarHistorialCroquis === 'function') registrarHistorialCroquis();
    _setMaterialesEditadosInit(null);

    let nuevo = null;
    if (tipo === 'dormitorio') {
        nuevo = crearPlantillaDormitorioBase();
    } else if (tipo === 'cocina') {
        const elems = [
            { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.40, y: 1.50, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: 'Centro cocina', fijado: false },
            { id: 'el2', tag: 'B2',  tipo: 'BOCA_TECHO', x: 3.10, y: 1.50, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: 'Centro comedor', fijado: false },
            { id: 'el3', tag: 'LL1', tipo: 'LLAVE_2P',   x: 0.00, y: 1.25, z: 1.10, muro: 'OESTE', rot: 270, circ: 'C1', nota: '2 efectos', fijado: false },
            { id: 'el4', tag: 'TE1', tipo: 'TOMA_20A',   x: 1.80, y: 0.00, z: 1.10, muro: 'NORTE', rot: 0,   circ: 'C3', nota: 'Mesada 20A', fijado: false },
            { id: 'el5', tag: 'T1',  tipo: 'TOMA_DOBLE', x: 2.70, y: 0.00, z: 1.10, muro: 'NORTE', rot: 0,   circ: 'C2', nota: 'Mesada TUG', fijado: false },
            { id: 'el6', tag: 'T2',  tipo: 'TOMA_10A',   x: 0.60, y: 0.00, z: 0.30, muro: 'NORTE', rot: 0,   circ: 'C2', nota: 'Heladera', fijado: false }
        ];
        nuevo = {
            nombre: 'Cocina / Comedor',
            forma: 'RECT',
            ancho: 4.20,
            largo: 3.00,
            alto: 2.60,
            anchoAla: 2.10,
            largoAla: 1.50,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [
                { tipo: 'PUERTA',  muro: 'OESTE', offset: 0.25, ancho: 0.80, alto: 2.05, z: 0.00, fijado: false },
                { tipo: 'VENTANA', muro: 'NORTE', offset: 1.50, ancho: 1.40, alto: 1.10, z: 1.00, fijado: false }
            ],
            elementos: elems,
            tramos: [
                _crearTramoCompatible({ id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO', rol: 'ALIM_IUG', circuito: 'C1', seccion: '1.5' }, elems),
                _crearTramoCompatible({ id: 'tr2', desde: 'el1', hasta: 'el3', via: 'TECHO', rol: _resolverRolTramoInit('RETORNO_2', 'BAJADA_2P'), circuito: 'C1', seccion: '1.5' }, elems),
                _crearTramoCompatible({ id: 'tr3', desde: 'el6', hasta: 'el5', via: 'PARED', rol: 'ALIM_TUG', circuito: 'C2', seccion: '2.5' }, elems)
            ]
        };
    } else if (tipo === 'bano') {
        const elems = [
            { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.20, y: 0.90, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: '', fijado: false },
            { id: 'el2', tag: 'AP1', tipo: 'APLIQUE',    x: 0.00, y: 0.90, z: 1.90, muro: 'OESTE', rot: 270, circ: 'C1', nota: 'Sobre espejo', fijado: false },
            { id: 'el3', tag: 'LL1', tipo: 'LLAVE_2P',   x: 1.10, y: 1.80, z: 1.10, muro: 'SUR',   rot: 180, circ: 'C1', nota: 'Centro + espejo', fijado: false },
            { id: 'el4', tag: 'T1',  tipo: 'TOMA_10A',   x: 0.00, y: 1.30, z: 1.10, muro: 'OESTE', rot: 270, circ: 'C2', nota: 'Con tapa IP', fijado: false }
        ];
        nuevo = {
            nombre: 'Baño Completo',
            forma: 'RECT',
            ancho: 2.40,
            largo: 1.80,
            alto: 2.60,
            anchoAla: 1.20,
            largoAla: 1.00,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [
                { tipo: 'PUERTA',    muro: 'SUR',   offset: 0.20, ancho: 0.70, alto: 2.05, z: 0.00, fijado: false },
                { tipo: 'VENTANUCO', muro: 'NORTE', offset: 0.90, ancho: 0.60, alto: 0.45, z: 1.80, fijado: false }
            ],
            elementos: elems,
            tramos: [
                _crearTramoCompatible({ id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO', rol: 'ALIM_IUG', circuito: 'C1', seccion: '1.5' }, elems),
                _crearTramoCompatible({ id: 'tr2', desde: 'el1', hasta: 'el3', via: 'TECHO', rol: _resolverRolTramoInit('RETORNO_2', 'BAJADA_2P'), circuito: 'C1', seccion: '1.5' }, elems)
            ]
        };
    } else {
        nuevo = {
            nombre: 'Ambiente Nuevo',
            forma: 'RECT',
            ancho: 4.00,
            largo: 3.50,
            alto: 2.60,
            anchoAla: 2.00,
            largoAla: 1.75,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [
                { tipo: 'PUERTA', muro: 'SUR', offset: 0.30, ancho: 0.80, alto: 2.05, z: 0.00, fijado: false }
            ],
            elementos: [],
            tramos: []
        };
    }

    _aplicarNuevoEstadoEnMemoria(nuevo);
    if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(true);
    cerrarAcordeonRibbon();
    if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
    _toastInit('Plantilla Aplicada', `Ambiente "${nuevo.nombre}" cargado.`);
}

// =========================================================================
// 5. IMPORTACIÓN DESDE MÓDULO POTENCIA (perfiles/{uid}/borradores_potencia)
// =========================================================================

function _instalarDelegacionPotencia() {
    const lista = document.getElementById('listaBorradoresPotencia');
    if (!lista || lista.dataset.delegadoPot === '1') return;
    lista.dataset.delegadoPot = '1';
    lista.addEventListener('click', evt => {
        const btn = evt.target.closest('[data-pot-doc]');
        if (!btn) return;
        const docId = btn.getAttribute('data-pot-doc');
        const idx = parseInt(btn.getAttribute('data-pot-idx'), 10);
        if (docId && Number.isFinite(idx)) {
            importarAmbientePotencia(docId, idx);
        }
    });
}

async function abrirModalImportarPotencia() {
    _instalarDelegacionPotencia();
    const uid = _obtenerUidInit();
    const dbInst = _obtenerDbInit();
    if (!uid || !dbInst) {
        _alertaInit('Sin Sesión', 'Iniciá sesión con tu cuenta verificada para importar desde Potencia.');
        return;
    }

    const modal = document.getElementById('modalImportarPotencia');
    const lista = document.getElementById('listaBorradoresPotencia');
    if (!modal || !lista) return;

    lista.innerHTML = '<div style="text-align:center; padding:18px; color:var(--ngc-neon);"><i class="fa-solid fa-circle-notch fa-spin"></i> Buscando cálculos en Potencia...</div>';
    modal.classList.remove('oculto');

    if (!navigator.onLine) {
        lista.innerHTML = '<p style="text-align:center; color:#d97706;">Sin conexión a internet. Reconectá para consultar Potencia.</p>';
        return;
    }

    try {
        const snap = await _esperarConTimeoutInit(
            dbInst.collection('perfiles').doc(uid).collection(SUBCOL_POTENCIA_BORRADORES).get(),
            TIMEOUT_POTENCIA_MS
        );
        if (snap.empty) {
            lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);">No hay borradores guardados en Potencia.</p>';
            return;
        }

        _initPotenciaCache = [];
        lista.innerHTML = snap.docs.map(doc => {
            const d = doc.data() || {};
            const ambs = Array.isArray(d.listaAmbientes) ? d.listaAmbientes : [];
            _initPotenciaCache.push({ id: doc.id, data: d });

            const botones = ambs.length
                ? ambs.map((a, i) => `
                    <button type="button" class="corp-btn-small success-btn" style="margin:2px;" data-pot-doc="${_escInit(doc.id)}" data-pot-idx="${i}">
                        <i class="fa-solid fa-vector-square"></i> ${_escInit(a.nombre || a.tipo || `Ambiente ${i + 1}`)} (${Number(a.ancho) || 3}×${Number(a.largo) || 3} m)
                    </button>`).join('')
                : '<small style="color:var(--ngc-text-faded);">Sin ambientes detallados</small>';

            return `
                <div class="modal-list-item" style="flex-direction:column; align-items:stretch; gap:6px;">
                    <div>
                        <h4>${_escInit(d.nombreBorrador || doc.id)}</h4>
                        <small>${_escInit(d.cliNombre || 'Cliente')} • ${ambs.length} ambiente${ambs.length === 1 ? '' : 's'}</small>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:4px;">${botones}</div>
                </div>`;
        }).join('');
    } catch (err) {
        console.error('[Croquis] Error consultando Potencia:', err);
        lista.innerHTML = `<p style="color:#dc2626; text-align:center;">No se pudo consultar Potencia (${_escInit(err?.message || 'error')}).</p>`;
    }
}

function cerrarModalImportarPotencia() {
    document.getElementById('modalImportarPotencia')?.classList.add('oculto');
}

async function importarAmbientePotencia(docId, ambIndex) {
    _setMaterialesEditadosInit(null);
    const uid = _obtenerUidInit();
    const dbInst = _obtenerDbInit();
    if (!uid || !dbInst) return;

    try {
        const cached = _initPotenciaCache.find(c => c.id === docId);
        let data = cached ? cached.data : null;

        if (!data) {
            const doc = await _esperarConTimeoutInit(
                dbInst.collection('perfiles').doc(uid).collection(SUBCOL_POTENCIA_BORRADORES).doc(docId).get(),
                TIMEOUT_POTENCIA_MS
            );
            if (!doc.exists) {
                _alertaInit('No encontrado', 'El borrador de Potencia ya no existe.');
                return;
            }
            data = doc.data() || {};
        }

        const amb = (Array.isArray(data.listaAmbientes) ? data.listaAmbientes : [])[ambIndex];
        if (!amb) return;

        const ancho = Math.max(1.5, parseFloat(amb.ancho) || 3.50);
        const largo = Math.max(1.5, parseFloat(amb.largo) || 3.20);
        const alto = Math.max(2.2, parseFloat(amb.alto) || 2.60);
        const elementos = [];
        const tramos = [];

        const cantIUG = Math.min(4, Math.max(1, parseInt(amb.bIUG, 10) || 1));
        for (let i = 0; i < cantIUG; i++) {
            const fracX = (i + 1) / (cantIUG + 1);
            elementos.push({
                id: `el_b${i + 1}`,
                tag: `B${i + 1}`,
                tipo: 'BOCA_TECHO',
                x: _redondear05Init(ancho * fracX),
                y: _redondear05Init(largo / 2),
                z: alto,
                muro: 'TECHO',
                rot: 0,
                circ: amb.circIUG || 'C1',
                nota: '',
                fijado: false
            });
        }

        const llTipo = cantIUG > 1 ? 'LLAVE_2P' : 'LLAVE_1P';
        elementos.push({
            id: 'el_ll1',
            tag: 'LL1',
            tipo: llTipo,
            x: _redondear05Init(Math.min(ancho - 0.25, 1.15)),
            y: largo,
            z: 1.10,
            muro: 'SUR',
            rot: 180,
            circ: amb.circIUG || 'C1',
            nota: '',
            fijado: false
        });

        tramos.push(_crearTramoCompatible({
            id: 'tr_bajada',
            desde: 'el_b1',
            hasta: 'el_ll1',
            via: 'TECHO',
            rol: cantIUG > 1
                ? _resolverRolTramoInit('RETORNO_2', 'BAJADA_2P')
                : _resolverRolTramoInit('RETORNO_1', 'BAJADA_1P'),
            circuito: amb.circIUG || 'C1',
            seccion: '1.5'
        }, elementos));

        const cantTUG = Math.min(6, Math.max(0, parseInt(amb.bTUG, 10) || 2));
        const murosCiclo = [
            { muro: 'OESTE', x: 0,            y: largo * 0.5, rot: 270 },
            { muro: 'NORTE', x: ancho * 0.5,  y: 0,           rot: 0   },
            { muro: 'ESTE',  x: ancho,        y: largo * 0.5, rot: 90  },
            { muro: 'SUR',   x: ancho * 0.75, y: largo,       rot: 180 }
        ];
        for (let t = 0; t < cantTUG; t++) {
            const m = murosCiclo[t % murosCiclo.length];
            const idT = `el_t${t + 1}`;
            elementos.push({
                id: idT,
                tag: `T${t + 1}`,
                tipo: 'TOMA_10A',
                x: _redondear05Init(m.x),
                y: _redondear05Init(m.y),
                z: 0.30,
                muro: m.muro,
                rot: m.rot,
                circ: amb.circTUG || 'C2',
                nota: '',
                fijado: false
            });
            if (t > 0) {
                tramos.push(_crearTramoCompatible({
                    id: `tr_t${t}`,
                    desde: `el_t${t}`,
                    hasta: idT,
                    via: 'CONTRAPISO',
                    rol: 'ALIM_TUG',
                    circuito: amb.circTUG || 'C2',
                    seccion: '2.5'
                }, elementos));
            }
        }

        const nuevo = {
            nombre: String(amb.nombre || amb.tipo || 'Ambiente Importado').trim(),
            forma: 'RECT',
            ancho,
            largo,
            alto,
            anchoAla: Math.max(0.8, ancho * 0.52),
            largoAla: Math.max(0.8, largo * 0.52),
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [{ tipo: 'PUERTA', muro: 'SUR', offset: 0.25, ancho: 0.80, alto: 2.05, z: 0.00, fijado: false }],
            elementos,
            tramos
        };

        if (typeof registrarHistorialCroquis === 'function') registrarHistorialCroquis();
        _aplicarNuevoEstadoEnMemoria(nuevo);
        cerrarModalImportarPotencia();
        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(true);
        if (typeof renderizarTodoCroquis === 'function') renderizarTodoCroquis();
        if (typeof resetZoomPlano === 'function') resetZoomPlano();
        _toastInit('Importado de Potencia', `${nuevo.nombre} (${ancho.toFixed(2)}×${largo.toFixed(2)} m) replanteado.`);
    } catch (err) {
        console.error('[Croquis] Error importando ambiente de Potencia:', err);
        _alertaInit('Error', `No se pudo importar el ambiente (${err?.message || 'error interno'}).`);
    }
}

// =========================================================================
// 6. RETORNO DESDE MATERIALES Y MIGRACIÓN DE ALMACENAMIENTO LEGADO
// =========================================================================

function verificarRetornoDesdeMateriales() {
    const params = new URLSearchParams(window.location.search);
    let retornoRaw = null;
    try {
        retornoRaw = localStorage.getItem(CLAVE_STORAGE_RETORNO_MAT);
    } catch (_) {
        return false;
    }

    if (!retornoRaw && params.get('from') !== 'materiales') return false;

    try {
        if (!retornoRaw) return false;
        const datos = JSON.parse(retornoRaw);

        if (Array.isArray(datos.items)) {
            _setMaterialesEditadosInit(datos.items);
        }

        const setInput = (id, val) => {
            const el = document.getElementById(id);
            if (el && val !== undefined && val !== null && String(val).trim() !== '') {
                el.value = String(val);
            }
        };
        setInput('cliNombre', datos.cliNombre);
        setInput('cliDireccion', datos.cliDireccion);
        setInput('cliProyecto', datos.cliProyecto);

        if (datos.telefonoClienteActual !== undefined) {
            _setTelClienteInit(datos.telefonoClienteActual);
        }
        if (datos.clienteDesdeAgenda !== undefined) {
            try {
                if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = Boolean(datos.clienteDesdeAgenda);
            } catch (_) {}
        }
        if (datos.permiteGuardarNube !== undefined) {
            _setPermiteNubeInit(Boolean(datos.permiteGuardarNube));
        }

        if (typeof estadoCroquis !== 'undefined' && estadoCroquis) {
            if (datos.ambienteNombre) {
                estadoCroquis.nombre = String(datos.ambienteNombre).trim();
                setInput('ambNombre', estadoCroquis.nombre);
            }
            if (datos.desperdicio !== undefined && datos.desperdicio !== null && datos.desperdicio !== '') {
                const d = Number(datos.desperdicio);
                if (Number.isFinite(d) && d >= 0) {
                    estadoCroquis.desperdicio = d;
                    setInput('ambDesperdicio', String(d));
                }
            }
        }

        localStorage.removeItem(CLAVE_STORAGE_RETORNO_MAT);
        avanzarPasoTrabajo(true);
        _toastInit('Cómputo Actualizado', 'Se aplicaron los materiales editados desde el catálogo.');
        return true;
    } catch (err) {
        console.error('[Croquis] Error procesando retorno de Materiales:', err);
        try { localStorage.removeItem(CLAVE_STORAGE_RETORNO_MAT); } catch (_) {}
        return false;
    } finally {
        if (params.has('from')) {
            params.delete('from');
            const qs = params.toString();
            window.history.replaceState({}, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
        }
    }
}

function _migrarEstadoLocalLegacySiAplica() {
    let raw = null;
    try {
        raw = localStorage.getItem(CLAVE_STORAGE_CROQUIS_LEGACY);
    } catch (_) {
        return { migrado: false, enTrabajo: false };
    }
    if (!raw) return { migrado: false, enTrabajo: false };

    try {
        const data = JSON.parse(raw);
        if (!data || !data.estadoCroquis) return { migrado: false, enTrabajo: false };

        const setVal = (id, val) => {
            const el = document.getElementById(id);
            if (el && val !== undefined && val !== null) el.value = String(val);
        };
        setVal('cliNombre', data.cliNombre || '');
        setVal('cliDireccion', data.cliDireccion || '');
        setVal('cliProyecto', data.cliProyecto || '');
        setVal('obsGenerales', data.obsGenerales || '');

        _setTelClienteInit(data.telefonoClienteActual || '');
        _setPermiteNubeInit(Boolean(data.permiteGuardarNube !== false && data.clienteDesdeAgenda));
        _aplicarNuevoEstadoEnMemoria(data.estadoCroquis);

        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
        return { migrado: true, enTrabajo: Boolean(data.enTrabajo && data.cliNombre) };
    } catch (err) {
        console.warn('[Croquis] No se pudo migrar estado local legado:', err);
        return { migrado: false, enTrabajo: false };
    }
}

function _cargarClienteGlobalSiVacio() {
    const inpNom = document.getElementById('cliNombre');
    if (!inpNom || inpNom.value.trim()) return;

    let raw = null;
    try {
        raw = localStorage.getItem(CLAVE_STORAGE_CLIENTE_GLOBAL);
    } catch (_) {
        return;
    }
    if (!raw) return;

    try {
        const cli = JSON.parse(raw);
        if (!cli || !cli.nombre) return;
        inpNom.value = String(cli.nombre);
        const inpDir = document.getElementById('cliDireccion');
        const inpProy = document.getElementById('cliProyecto');
        if (inpDir && !inpDir.value.trim()) inpDir.value = String(cli.direccion || '');
        if (inpProy && !inpProy.value.trim()) inpProy.value = String(cli.proyecto || '');
        _setTelClienteInit(cli.telefono || '');
        _setPermiteNubeInit(Boolean(cli.desdeAgenda));
        _toastInit('Cliente Recuperado', `Datos de ${cli.nombre} listos.`);
    } catch (_) {}
}

// =========================================================================
// 7. LISTENERS GLOBALES (AUTO-CIERRE, PERSISTENCIA MÓVIL Y RESIZE)
// =========================================================================

function _inicializarCierreMenusYPersistencia() {
    if (_initListenersListos) return;
    _initListenersListos = true;

    // Cerrar menú desplegable de acciones al tocar afuera
    document.addEventListener('click', evt => {
        const menu = document.getElementById('accionesMenu');
        if (menu && !menu.classList.contains('oculto')) {
            const tocandoBtn = evt.target.closest('[onclick*="toggleAccionesMenu"], #btnAccionesMenu');
            if (!tocandoBtn && !menu.contains(evt.target)) {
                menu.classList.add('oculto');
            }
        }
    });

    // Guardado inmediato al ocultar pestaña / cambiar de app (crítico en Android PWA)
    const persistirAlSalir = () => {
        if (typeof guardarEstadoLocal === 'function') {
            try { guardarEstadoLocal(false); } catch (_) {}
        }
    };
    window.addEventListener('pagehide', persistirAlSalir);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') persistirAlSalir();
    });

    // Reajustar vista solo ante cambios reales de ancho / orientación (ignorar teclado virtual)
    window.addEventListener('resize', () => {
        const w = window.innerWidth;
        if (Math.abs(w - _initUltimoAnchoWin) < 80) return;
        _initUltimoAnchoWin = w;
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
    });

    // Mantener actualizado localStorage cuando cambian los campos de cliente / notas
    ['cliNombre', 'cliDireccion', 'cliProyecto', 'obsGenerales'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', () => {
            actualizarCabeceraProyecto();
            if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
        });
    });
}

// =========================================================================
// 8. SECUENCIA PRINCIPAL DE ARRANQUE
// =========================================================================

function arrancarModuloCroquis() {
    if (_initEjecutado) return;
    _initEjecutado = true;

    generarMenuInferiorLocal();

    if (typeof inicializarFirebaseCroquis === 'function') {
        inicializarFirebaseCroquis();
    }
    if (typeof inicializarZoomTactilPlano === 'function') {
        inicializarZoomTactilPlano();
    }
    if (typeof inicializarControlesDesktopCroquis === 'function') {
        inicializarControlesDesktopCroquis();
    }

    restaurarPanelesFijadosCroquis();
    _inicializarCierreMenusYPersistencia();

    const volvioDeMateriales = verificarRetornoDesdeMateriales();
    if (!volvioDeMateriales) {
        let cargadoV2 = false;
        if (typeof cargarEstadoLocal === 'function') {
            cargadoV2 = Boolean(cargarEstadoLocal());
        }

        let entrarATrabajo = false;
        if (!cargadoV2) {
            const mig = _migrarEstadoLocalLegacySiAplica();
            entrarATrabajo = mig.enTrabajo;
            if (!mig.migrado) _cargarClienteGlobalSiVacio();
        } else {
            const nomCargado = (document.getElementById('cliNombre')?.value || '').trim();
            entrarATrabajo = Boolean(nomCargado && _estaEnTrabajoPersistido());
        }

        if (entrarATrabajo) {
            document.getElementById('step-cliente')?.classList.add('oculto');
            document.getElementById('step-trabajo')?.classList.remove('oculto');
        }
    }

    actualizarCabeceraProyecto();
    actualizarBadgeNube();
    if (typeof actualizarPDFHeaders === 'function') actualizarPDFHeaders();
    if (typeof sincronizarControlesModoInteraccion === 'function') sincronizarControlesModoInteraccion();
    if (typeof renderizarTodoCroquis === 'function') {
        try { renderizarTodoCroquis(); } catch (err) { console.error('[Croquis] Error en render inicial:', err); }
    }
}

// Exponer inicio si el HTML lo necesita invocar explícitamente y arrancar al estar listo el DOM
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancarModuloCroquis);
} else {
    arrancarModuloCroquis();
}