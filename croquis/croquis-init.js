/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 9/9: croquis-init.js
   Responsabilidad: Orquestador principal — arranque, menú 13 módulos, ribbon,
                    columnas fijables, modo foco, layout PC/móvil, cajón de
                    cómputo, importación Potencia, retorno Materiales y legacy.
   Depende de:      Todos los módulos 1/9..8/9 cargados previamente en index.html.
   Alimenta a:      Ciclo de vida completo (arrancarModuloCroquis + renderizarTodoCroquis).
   DOM clave:       #corpFooterMenu, #croqRibbonBar, #croqPinnedContainer,
                    #modalListaCroquis, #modalImportarPotencia, #dockCroquisFlotante.
   ========================================================================== */


// =========================================================================
// CONSTANTES Y ESTADO PRIVADO DEL ORQUESTADOR (SIN COLISIONES let/const)
// =========================================================================

const CLAVE_STORAGE_CROQUIS_LEGACY = 'croquis_estado_actual';
const CLAVE_STORAGE_PINNED_PANELS = 'croq_pinned_panels';
const CLAVE_STORAGE_EN_TRABAJO = 'villaser_croquis_en_trabajo';
const CLAVE_STORAGE_RETORNO_MAT = 'villaser_computo_croquis_return';
const SUBCOL_POTENCIA_BORRADORES = 'borradores_potencia';

const BREAKPOINT_DESKTOP_CROQ = 992;
const TIMEOUT_POTENCIA_MS = 10000;

let _initEjecutado = false;
let _initListenersListos = false;
let _initRibbonListo = false;
let _initBlindajeListo = false;
let _initPotenciaCache = [];
let _initUltimoAnchoWin = typeof window !== 'undefined' ? window.innerWidth : 0;
let _initEraDesktop = typeof window !== 'undefined' ? window.innerWidth >= BREAKPOINT_DESKTOP_CROQ : false;

// =========================================================================
// HELPERS INTERNOS SEGUROS
// =========================================================================

function _escInit(str) {
    if (typeof escapeHtml === 'function') return escapeHtml(str);
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _fmtMetrosEs(val, decimales = 2) {
    const n = Number(val);
    return (Number.isFinite(n) ? n : 0).toFixed(decimales).replace('.', ',');
}

function _esDesktopCroquis() {
    return typeof window !== 'undefined' && window.innerWidth >= BREAKPOINT_DESKTOP_CROQ;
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

function _getClaveClienteGlobal() {
    return (typeof STORAGE_KEY_CLIENTE_GLOBAL !== 'undefined')
        ? STORAGE_KEY_CLIENTE_GLOBAL
        : 'villaser_cliente_global';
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

function _getMaterialesEditadosInit() {
    try {
        if (typeof materialesEditadosDesdeCatalogo !== 'undefined' && Array.isArray(materialesEditadosDesdeCatalogo)) {
            return materialesEditadosDesdeCatalogo;
        }
    } catch (_) {}
    return (typeof window !== 'undefined' && Array.isArray(window.materialesEditadosDesdeCatalogo))
        ? window.materialesEditadosDesdeCatalogo
        : null;
}

function _getPanelesFijadosInit() {
    try {
        if (typeof panelesFijados !== 'undefined' && Array.isArray(panelesFijados)) return panelesFijados;
    } catch (_) {}
    return [];
}

function _setPanelesFijadosInit(arr) {
    const validos = (Array.isArray(arr) ? arr : []).filter(p => p === 'ambiente' || p === 'puntos');
    const unicos = Array.from(new Set(validos));
    try {
        if (typeof panelesFijados !== 'undefined') panelesFijados = unicos;
    } catch (_) {}
    try {
        localStorage.setItem(CLAVE_STORAGE_PINNED_PANELS, JSON.stringify(unicos));
    } catch (_) {}
    return unicos;
}

let _initFocusResizeObserver = null;

function _estaEnTrabajoDOM() {
    const pasoTrabajo = document.getElementById('step-trabajo');
    return Boolean(pasoTrabajo && !pasoTrabajo.classList.contains('oculto'));
}

function _getModoFocoInit() {
    try {
        if (typeof modoFoco !== 'undefined') return Boolean(modoFoco);
    } catch (_) {}
    return document.body.classList.contains('croq-focus-mode');
}

function _setModoFocoInit(valor) {
    const activo = Boolean(valor);
    try {
        if (typeof modoFoco !== 'undefined') modoFoco = activo;
    } catch (_) {}
    return activo;
}

function _actualizarAlturasFocusCroquis() {
    const root = document.documentElement;
    if (!root) return;

    const enFoco = document.body.classList.contains('croq-focus-mode');
    if (!enFoco) {
        root.style.removeProperty('--croq-focus-bar-h');
        root.style.removeProperty('--croq-pinned-top-h');
        return;
    }

    const canvasCol = document.querySelector('.croq-canvas-col');
    const toolbar = document.querySelector('.croq-canvas-toolbar');
    const pinned = document.getElementById('croqPinnedContainer');

    // Mide la distancia real desde el tope de .croq-canvas-col hasta el borde inferior de .croq-canvas-toolbar
    // (incluye env(safe-area-inset-top), padding y si los botones hicieron salto de línea)
    let barOffset = 0;
    if (toolbar && getComputedStyle(toolbar).display !== 'none') {
        const tbRect = toolbar.getBoundingClientRect();
        const colTop = canvasCol ? canvasCol.getBoundingClientRect().top : 0;
        barOffset = Math.max(0, Math.ceil(tbRect.bottom - colTop));
    }

    const pinnedH = (pinned && !pinned.classList.contains('oculto') && getComputedStyle(pinned).display !== 'none')
        ? Math.ceil(pinned.getBoundingClientRect().height)
        : 0;

    root.style.setProperty('--croq-focus-bar-h', `${barOffset}px`);
    root.style.setProperty('--croq-pinned-top-h', `${pinnedH}px`);
}

function _instalarObserverFocusCroquis() {
    if (_initFocusResizeObserver || typeof ResizeObserver === 'undefined') return;
    _initFocusResizeObserver = new ResizeObserver(() => {
        if (!document.body.classList.contains('croq-focus-mode')) return;
        requestAnimationFrame(_actualizarAlturasFocusCroquis);
    });
    const canvasCol = document.querySelector('.croq-canvas-col');
    const toolbar = document.querySelector('.croq-canvas-toolbar');
    const pinned = document.getElementById('croqPinnedContainer');
    if (canvasCol) _initFocusResizeObserver.observe(canvasCol);
    if (toolbar) _initFocusResizeObserver.observe(toolbar);
    if (pinned) _initFocusResizeObserver.observe(pinned);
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
    const nombre = (document.getElementById('cliNombre')?.value || '').trim();
    if (!nombre) return;
    const desdeAgenda = (() => {
        try {
            return typeof clienteDesdeAgenda !== 'undefined' && Boolean(clienteDesdeAgenda);
        } catch (_) {
            return false;
        }
    })();
    const payload = {
        nombre,
        direccion: (document.getElementById('cliDireccion')?.value || '').trim(),
        proyecto: (document.getElementById('cliProyecto')?.value || '').trim(),
        telefono: _getTelClienteInit(),
        desdeAgenda
    };
    try {
        localStorage.setItem(_getClaveClienteGlobal(), JSON.stringify(payload));
    } catch (_) {}
}

function _aplicarNuevoEstadoEnMemoria(nuevoEstado) {
    const normalizado = (typeof normalizarEstadoCroquis === 'function')
        ? normalizarEstadoCroquis(nuevoEstado)
        : nuevoEstado;

    try {
        if (typeof estadoCroquis !== 'undefined') {
            estadoCroquis = normalizado;
        }
        if (typeof elementoSeleccionadoId !== 'undefined') elementoSeleccionadoId = null;
        if (typeof tramoSeleccionadoId !== 'undefined') tramoSeleccionadoId = null;
        if (typeof aberturaSeleccionadaIndex !== 'undefined') aberturaSeleccionadaIndex = null;
        if (typeof origenConexionId !== 'undefined') origenConexionId = null;
        if (typeof elementoPendienteColocar !== 'undefined') elementoPendienteColocar = null;
    } catch (_) {}
}

function _obtenerComputoNormalizado() {
    const editados = _getMaterialesEditadosInit();
    const desdeCatalogo = Boolean(editados && editados.length > 0);
    let raw = null;

    if (desdeCatalogo) {
        raw = editados;
    } else if (typeof calcularComputo25D === 'function') {
        try {
            raw = calcularComputo25D();
        } catch (err) {
            console.warn('[Croquis] Error en calcularComputo25D:', err);
            raw = [];
        }
    }

    const listaRaw = Array.isArray(raw)
        ? raw
        : (Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw?.materiales) ? raw.materiales : []));

    const items = listaRaw.map(it => {
        const desc = String(it?.descripcion ?? it?.material ?? it?.nombre ?? it?.desc ?? 'Ítem');
        const cantNum = Number(it?.cantidad ?? it?.cant ?? 0);
        const cantidad = Number.isFinite(cantNum) ? cantNum : 0;
        const unidad = String(it?.unidad ?? it?.unid ?? 'u');
        const rubro = String(it?.rubro ?? it?.categoria ?? 'General');
        const nota = String(it?.nota ?? it?.detalle ?? '');
        return { original: it, rubro, descripcion: desc, cantidad, unidad, nota };
    });

    const leerNumValido = val => {
        if (val === null || val === undefined || String(val).trim() === '') return null;
        const n = Number(val);
        return Number.isFinite(n) ? n : null;
    };

    const totalExplicit = (!Array.isArray(raw) && raw)
        ? (leerNumValido(raw.canoTotal) ?? leerNumValido(raw.totalCanoConDesp) ?? leerNumValido(raw.totalCano))
        : null;

    let totalCano = 0;
    if (totalExplicit !== null) {
        totalCano = totalExplicit;
    } else {
        items.forEach(it => {
            const esCano = (typeof esItemCanalizacion === 'function' && esItemCanalizacion(it.original))
                || /ca[ñn](er[ií]a|o|os)|canalizaci[oó]n|cable\s*canal/i.test(`${it.rubro} ${it.descripcion}`);
            if (esCano && /^m(ts|etros|l)?\.?$/i.test(it.unidad.trim())) {
                totalCano += it.cantidad;
            }
        });
    }

    return { items, totalCano, desdeCatalogo };
}

function _contarCajasElectricas() {
    const elems = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.elementos))
        ? estadoCroquis.elementos
        : [];
    return elems.filter(e => e && e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length;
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
// 2. RIBBON SUPERIOR Y PANELES FIJABLES (IDs EXACTOS DE croquis/index.html)
// =========================================================================

const _MAPA_RIBBON_TABS = {
    cliente:  { btn: 'btnRibbonCliente',  panel: 'ribbonPanelCliente' },
    ambiente: { btn: 'btnRibbonAmbiente', panel: 'ribbonPanelAmbiente' },
    puntos:   { btn: 'btnRibbonPuntos',   panel: 'ribbonPanelPuntos' }
};


function _sincronizarHeaderSheetRibbon(tabActiva) {
    document.querySelectorAll('#croqRibbonDrawer [data-sheet-tab]').forEach(btn => {
        const esEsta = btn.getAttribute('data-sheet-tab') === tabActiva;
        btn.classList.toggle('active', esEsta);
        btn.setAttribute('aria-selected', esEsta ? 'true' : 'false');
    });
}

function _ubicarRibbonDrawerSegunDispositivo() {
    const drawer = document.getElementById('croqRibbonDrawer');
    const bar = document.getElementById('croqRibbonBar');
    const host = document.getElementById('croqRibbonSheetHost');
    if (!drawer || !bar || !host) return;

    const esDesk = _esDesktopCroquis();
    const abierto = !drawer.classList.contains('oculto');

    if (esDesk) {
        if (drawer.parentElement !== bar) {
            bar.appendChild(drawer);
        }
        drawer.classList.remove('is-bottom-sheet');
        drawer.removeAttribute('aria-modal');
        drawer.setAttribute('role', 'region');
        bar.classList.toggle('is-open', abierto);
        host.classList.add('oculto');
        document.body.classList.remove('croq-sheet-open');
    } else {
        if (drawer.parentElement !== host) {
            host.appendChild(drawer);
        }
        drawer.classList.add('is-bottom-sheet');
        drawer.setAttribute('role', 'dialog');
        drawer.setAttribute('aria-modal', 'true');
        bar.classList.remove('is-open');
        host.classList.toggle('oculto', !abierto);
        document.body.classList.toggle('croq-sheet-open', abierto);
    }
}

function toggleAcordeonRibbon(tab, soloCambiar = false, evt = null) {
    if (evt && typeof evt.stopPropagation === 'function') {
        evt.stopPropagation();
    }

    const cfg = _MAPA_RIBBON_TABS[tab];
    const drawer = document.getElementById('croqRibbonDrawer');
    if (!cfg || !drawer) return;

    cerrarMenuAccionesCroquis();

    if (!_estaEnTrabajoDOM()) {
        cerrarAcordeonRibbon();
        return;
    }

    const activa = (typeof ribbonTabActiva !== 'undefined') ? ribbonTabActiva : null;
    if (activa === tab && !drawer.classList.contains('oculto')) {
        if (!soloCambiar) cerrarAcordeonRibbon();
        return;
    }

    Object.entries(_MAPA_RIBBON_TABS).forEach(([clave, ids]) => {
        const b = document.getElementById(ids.btn);
        const p = document.getElementById(ids.panel);
        const esEsta = clave === tab;
        if (b) {
            b.classList.toggle('active', esEsta);
            b.setAttribute('aria-expanded', esEsta ? 'true' : 'false');
        }
        if (p) p.classList.toggle('oculto', !esEsta);
    });

    _sincronizarHeaderSheetRibbon(tab);
    drawer.classList.remove('oculto');
    _ubicarRibbonDrawerSegunDispositivo();

    const body = document.getElementById('croqRibbonDrawerBody');
    if (body) body.scrollTop = 0;

    try {
        if (typeof ribbonTabActiva !== 'undefined') ribbonTabActiva = tab;
    } catch (_) {}

    if (tab === 'cliente' || tab === 'ambiente') {
        actualizarCabeceraProyecto();
        if (typeof actualizarBadgeNube === 'function') actualizarBadgeNube();
    }
}

function cerrarAcordeonRibbon() {
    const drawer = document.getElementById('croqRibbonDrawer');
    if (drawer) drawer.classList.add('oculto');

    Object.values(_MAPA_RIBBON_TABS).forEach(ids => {
        const b = document.getElementById(ids.btn);
        const p = document.getElementById(ids.panel);
        if (b) {
            b.classList.remove('active');
            b.setAttribute('aria-expanded', 'false');
        }
        if (p) p.classList.add('oculto');
    });

    _sincronizarHeaderSheetRibbon(null);
    _ubicarRibbonDrawerSegunDispositivo();

    try {
        if (typeof ribbonTabActiva !== 'undefined') ribbonTabActiva = null;
    } catch (_) {}
}

function accionDesdeRibbon(fn) {
    cerrarAcordeonRibbon();
    if (typeof fn === 'function') fn();
}

function fijarPanelLateral(panel) {
    if (panel !== 'ambiente' && panel !== 'puntos') return;
    const actuales = [..._getPanelesFijadosInit()];
    const esDesk = _esDesktopCroquis();
    const visibles = esDesk ? actuales : (actuales.length ? [actuales[actuales.length - 1]] : []);

    if (visibles.includes(panel)) {
        quitarPanelLateral(panel);
        return;
    }

    const siguientes = esDesk ? [...actuales, panel] : [panel];
    _setPanelesFijadosInit(siguientes);
    cerrarAcordeonRibbon();
    sincronizarPanelesFijados();
    requestAnimationFrame(() => {
        _actualizarAlturasFocusCroquis();
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
    });
}

function quitarPanelLateral(panel) {
    if (panel !== 'ambiente' && panel !== 'puntos') return;
    const siguientes = _getPanelesFijadosInit().filter(p => p !== panel);
    _setPanelesFijadosInit(siguientes);
    sincronizarPanelesFijados();
    requestAnimationFrame(() => {
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
    });
}

function sincronizarPanelesFijados() {
    const esDesk = _esDesktopCroquis();
    const enTrabajo = _estaEnTrabajoDOM();
    const enFocoActivo = Boolean(_getModoFocoInit() && enTrabajo);

    // En móvil siempre se muestra una sola barra fijada (la última elegida),
    // pero se conserva el array completo para no perder la selección de PC al redimensionar.
    const raw = _getPanelesFijadosInit();
    const visibles = esDesk ? raw : (raw.length ? [raw[raw.length - 1]] : []);

    const colAmb = document.getElementById('pinnedColAmbiente');
    const colPts = document.getElementById('pinnedColPuntos');
    const cont = document.getElementById('croqPinnedContainer');
    const btnAmb = document.getElementById('btnFijarAmbiente');
    const btnPts = document.getElementById('btnFijarPuntos');

    const ambActivo = visibles.includes('ambiente');
    const ptsActivo = visibles.includes('puntos');
    const hayVisibles = ambActivo || ptsActivo;

    if (colAmb) colAmb.classList.toggle('oculto', !ambActivo);
    if (colPts) colPts.classList.toggle('oculto', !ptsActivo);
    if (cont) {
        cont.classList.toggle('oculto', !hayVisibles);
        cont.classList.toggle('croq-pinned-top-bar', enTrabajo && hayVisibles && enFocoActivo);
    }

    document.body.classList.toggle('croq-has-pinned', enTrabajo && hayVisibles && !enFocoActivo);
    document.body.classList.toggle('croq-has-pinned-top', enTrabajo && hayVisibles && enFocoActivo);

    const actualizarBtnPin = (btn, activo) => {
        if (!btn) return;
        btn.classList.toggle('active', activo);
        btn.classList.toggle('is-pinned', activo);
        btn.setAttribute('aria-pressed', activo ? 'true' : 'false');
        btn.innerHTML = activo
            ? '<i class="fa-solid fa-thumbtack"></i> Fijado'
            : '<i class="fa-solid fa-thumbtack"></i> Fijar';
    };
    actualizarBtnPin(btnAmb, ambActivo);
    actualizarBtnPin(btnPts, ptsActivo);

    requestAnimationFrame(_actualizarAlturasFocusCroquis);
}

function toggleMenuAccionesCroquis(evt) {
    if (evt && typeof evt.stopPropagation === 'function') {
        evt.stopPropagation();
    }
    const menu = document.getElementById('croqTopMenuDropdown');
    const btn = document.getElementById('btnCroqTopMenu');
    if (!menu || !btn) return;

    const abrir = menu.classList.contains('oculto');
    if (abrir) {
        cerrarAcordeonRibbon();
        const enTrabajo = _estaEnTrabajoDOM();
        menu.querySelectorAll('.croq-menu-trabajo-only').forEach(el => {
            el.classList.toggle('oculto', !enTrabajo);
        });
        menu.classList.remove('oculto');
        btn.setAttribute('aria-expanded', 'true');
    } else {
        cerrarMenuAccionesCroquis();
    }
}

function cerrarMenuAccionesCroquis() {
    const menu = document.getElementById('croqTopMenuDropdown');
    const btn = document.getElementById('btnCroqTopMenu');
    if (menu) menu.classList.add('oculto');
    if (btn) btn.setAttribute('aria-expanded', 'false');
}

function inicializarRibbonCroquis() {
    try {
        const raw = localStorage.getItem(CLAVE_STORAGE_PINNED_PANELS);
        if (raw) {
            const arr = JSON.parse(raw);
            if (Array.isArray(arr)) _setPanelesFijadosInit(arr);
        }
    } catch (_) {}

    _instalarObserverFocusCroquis();
    _ubicarRibbonDrawerSegunDispositivo();

    if (_initRibbonListo) {
        sincronizarPanelesFijados();
        return;
    }
    _initRibbonListo = true;

    document.addEventListener('click', evt => {
        const menuWrap = document.getElementById('croqTopMenuWrap');
        const menuDrop = document.getElementById('croqTopMenuDropdown');
        const clickDentroMenu = Boolean(menuWrap && menuWrap.contains(evt.target));

        const bar = document.getElementById('croqRibbonBar');
        const drawer = document.getElementById('croqRibbonDrawer');
        const clickDentroBar = Boolean(bar && bar.contains(evt.target));
        const clickDentroDrawer = Boolean(drawer && drawer.contains(evt.target));
        if (drawer && !drawer.classList.contains('oculto') && !clickDentroBar && !clickDentroDrawer && !clickDentroMenu) {
            cerrarAcordeonRibbon();
        }

        if (menuWrap && menuDrop && !menuDrop.classList.contains('oculto') && !clickDentroMenu) {
            cerrarMenuAccionesCroquis();
        }
    });

    document.addEventListener('keydown', evt => {
        if (evt.key !== 'Escape') return;
        const menuDrop = document.getElementById('croqTopMenuDropdown');
        if (menuDrop && !menuDrop.classList.contains('oculto')) {
            evt.preventDefault();
            evt.stopImmediatePropagation();
            cerrarMenuAccionesCroquis();
            document.getElementById('btnCroqTopMenu')?.focus();
            return;
        }

        const drawer = document.getElementById('croqRibbonDrawer');
        if (drawer && !drawer.classList.contains('oculto')) {
            evt.preventDefault();
            evt.stopImmediatePropagation();
            cerrarAcordeonRibbon();
        }
    });

    sincronizarPanelesFijados();
}

// =========================================================================
// 3. MODO FOCO, LAYOUT RESPONSIVE, CAJÓN MÓVIL E INSPECTOR PC
// =========================================================================

function toggleModoFocoCroquis() {
    if (!_estaEnTrabajoDOM()) return;

    const activo = _setModoFocoInit(!_getModoFocoInit());
    if (activo) {
        cerrarMenuAccionesCroquis();
        cerrarAcordeonRibbon();
        cerrarCajonCroquis();
    }

    sincronizarLayoutDispositivo();

    requestAnimationFrame(() => {
        _actualizarAlturasFocusCroquis();
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
        if (typeof renderizarSVGPlano === 'function') renderizarSVGPlano();
    });
}

function actualizarControlesPanelesResponsive() {
    const esDesk = _esDesktopCroquis();
    const enTrabajo = _estaEnTrabajoDOM();
    if (!enTrabajo && _getModoFocoInit()) {
        _setModoFocoInit(false);
    }
    const focoActivo = Boolean(_getModoFocoInit() && enTrabajo);

    document.body.classList.toggle('croq-desktop-workstation', esDesk && enTrabajo);
    document.body.classList.toggle('croq-focus-mode', focoActivo);
    document.body.classList.toggle('croq-mobile-focus-mode', focoActivo && !esDesk);

    const btn = document.getElementById('btnToggleFocusMode');
    if (btn) {
        btn.classList.toggle('primary-action', focoActivo);
        btn.setAttribute('aria-pressed', focoActivo ? 'true' : 'false');
        const labelTxt = focoActivo
            ? 'Salir de pantalla completa / Foco (Atajo: tecla F)'
            : 'Pantalla completa / Foco (Atajo: tecla F)';
        btn.setAttribute('title', labelTxt);
        btn.setAttribute('aria-label', labelTxt);
        btn.innerHTML = focoActivo
            ? '<i class="fa-solid fa-compress"></i><span class="croq-tool-label"> Salir</span>'
            : '<i class="fa-solid fa-expand"></i><span class="croq-tool-label"> Foco</span>';
    }

    sincronizarPanelesFijados();
}

function sincronizarLayoutDispositivo() {
    const esDesk = _esDesktopCroquis();
    const contenido = document.getElementById('croquis-computo-contenido');
    const acciones = document.getElementById('croquis-export-acciones');
    const deskBody = document.getElementById('desktopInspectorMount');
    const deskFoot = document.getElementById('desktopInspectorFooterMount');
    const mobBody = document.getElementById('drawerCroquisBody');
    const mobFoot = document.getElementById('drawerCroquisFooterMount');

    if (esDesk) {
        if (contenido && deskBody && contenido.parentElement !== deskBody) {
            deskBody.appendChild(contenido);
        }
        if (acciones && deskFoot && acciones.parentElement !== deskFoot) {
            deskFoot.appendChild(acciones);
        }
        document.getElementById('modalListaCroquis')?.classList.add('oculto');
    } else {
        if (contenido && mobBody && contenido.parentElement !== mobBody) {
            mobBody.appendChild(contenido);
        }
        if (acciones && mobFoot && acciones.parentElement !== mobFoot) {
            mobFoot.appendChild(acciones);
        }
    }

    _ubicarRibbonDrawerSegunDispositivo();
    actualizarControlesPanelesResponsive();
}

function abrirCajonCroquis(irAExportar = false) {
    cerrarAcordeonRibbon();
    sincronizarLayoutDispositivo();
    renderizarListaTramos();
    renderizarListaComputo();
    actualizarDockCroquis();

    if (_esDesktopCroquis()) {
        const inspector = document.getElementById('croqDesktopInspector');
        if (inspector && irAExportar) {
            const foot = document.getElementById('desktopInspectorFooterMount');
            foot?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
    }

    const modal = document.getElementById('modalListaCroquis');
    if (!modal) return;
    modal.classList.remove('oculto');

    const body = document.getElementById('drawerCroquisBody');
    if (body) {
        requestAnimationFrame(() => {
            body.scrollTop = irAExportar ? body.scrollHeight : 0;
        });
    }
}

function cerrarCajonCroquis() {
    document.getElementById('modalListaCroquis')?.classList.add('oculto');
}

// =========================================================================
// 4. CABECERA, LISTAS DE TRAMOS / CÓMPUTO, DOCK Y RENDER INTEGRAL
// =========================================================================

function actualizarCabeceraProyecto() {
    const nom = (document.getElementById('cliNombre')?.value || '').trim() || 'Cliente';
    const dir = (document.getElementById('cliDireccion')?.value || '').trim();
    const proy = (document.getElementById('cliProyecto')?.value || '').trim();

    const elCli = document.getElementById('ui-proyecto-cliente');
    const elDet = document.getElementById('ui-proyecto-detalle');
    const elAmb = document.getElementById('ui-amb-resumen');

    if (elCli) elCli.innerText = nom;

    if (typeof estadoCroquis !== 'undefined' && estadoCroquis) {
        const ambNom = String(estadoCroquis.nombre || 'Ambiente');
        const w = _fmtMetrosEs(estadoCroquis.ancho);
        const l = _fmtMetrosEs(estadoCroquis.largo);
        const h = _fmtMetrosEs(estadoCroquis.alto);
        const esL = estadoCroquis.forma === 'L';
        const supTxt = (typeof calcularSuperficieAmbiente === 'function')
            ? ` • ${_fmtMetrosEs(calcularSuperficieAmbiente())} m²`
            : '';
        if (elAmb) {
            elAmb.innerText = `${ambNom} • ${w} × ${l} m${esL ? ' (en L)' : ''} (H: ${h} m)${supTxt}`;
        }
        if (elDet) {
            const sub = [dir, proy].filter(Boolean).join(' • ');
            elDet.innerText = sub || `${ambNom} • ${w} × ${l} m`;
        }
    } else if (elDet) {
        elDet.innerText = [dir, proy].filter(Boolean).join(' • ') || 'Replanteo eléctrico 3D';
    }
}

function _instalarDelegacionListaTramos() {
    const cont = document.getElementById('ui-lista-tramos');
    if (!cont || cont.dataset.delegadoTramos === '1') return;
    cont.dataset.delegadoTramos = '1';

    cont.addEventListener('click', evt => {
        const btn = evt.target.closest('[data-tramo-id]');
        if (!btn) return;
        const id = btn.getAttribute('data-tramo-id');
        const accion = btn.getAttribute('data-tramo-accion') || 'seleccionar';
        if (!id) return;

        try {
            if (typeof tramoSeleccionadoId !== 'undefined') tramoSeleccionadoId = id;
            if (typeof elementoSeleccionadoId !== 'undefined') elementoSeleccionadoId = null;
            if (typeof aberturaSeleccionadaIndex !== 'undefined') aberturaSeleccionadaIndex = null;
        } catch (_) {}

        if (accion === 'editar') {
            if (typeof abrirModalEditarTramo === 'function') abrirModalEditarTramo();
        } else if (accion === 'eliminar') {
            if (typeof eliminarTramoSeleccionado === 'function') eliminarTramoSeleccionado();
        } else {
            if (!_esDesktopCroquis()) cerrarCajonCroquis();
            renderizarTodoCroquis();
        }
    });
}

function renderizarListaTramos() {
    _instalarDelegacionListaTramos();
    const cont = document.getElementById('ui-lista-tramos');
    if (!cont) return;

    const tramos = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.tramos))
        ? estadoCroquis.tramos
        : [];
    const elems = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.elementos))
        ? estadoCroquis.elementos
        : [];
    const selId = (typeof tramoSeleccionadoId !== 'undefined') ? tramoSeleccionadoId : null;

    if (!tramos.length) {
        cont.innerHTML = `
            <div style="text-align:center; padding:14px 10px; font-size:0.78rem; color:var(--ngc-text-faded); border:1px dashed var(--ngc-privacy-border); border-radius:8px;">
                Sin tramos conectados. Usá <strong>Conectar</strong> o <strong>+ Conectar Tramo</strong>.
            </div>`;
        return;
    }

    const labelsVia = {
        TECHO: 'Techo',
        PARED: 'Pared',
        CONTRAPISO: 'Contrapiso',
        CABLE_CANAL: 'Recto / Vista'
    };

    cont.innerHTML = tramos.map(tr => {
        const a = elems.find(e => e.id === tr.desde);
        const b = elems.find(e => e.id === tr.hasta);
        const tagA = a?.tag || '?';
        const tagB = b?.tag || '?';
        const longM = (typeof calcularLongitudTramo25D === 'function')
            ? Number(calcularLongitudTramo25D(tr) || 0)
            : 0;
        const hilos = (typeof obtenerConductoresDeTramo === 'function')
            ? obtenerConductoresDeTramo(tr)
            : { f: 1, n: 1, r: 0, pe: 1 };
        const partesHilos = [];
        if (hilos.f > 0) partesHilos.push(`${hilos.f}F`);
        if (hilos.n > 0) partesHilos.push(`${hilos.n}N`);
        if (hilos.r > 0) partesHilos.push(`${hilos.r}R`);
        if (hilos.pe > 0) partesHilos.push(`${hilos.pe}PE`);
        const rolLabel = (typeof ROLES_TRAMO_LABEL !== 'undefined' && ROLES_TRAMO_LABEL[tr.rol])
            ? ROLES_TRAMO_LABEL[tr.rol]
            : String(tr.rol || '');
        const canoLabel = (typeof TIPOS_CANO_LABEL !== 'undefined' && TIPOS_CANO_LABEL[tr.tipoCano])
            ? TIPOS_CANO_LABEL[tr.tipoCano]
            : String(tr.tipoCano || 'Caño');
        const esSel = tr.id === selId;
        const badgesExist = [
            tr.canoExistente ? '<span style="color:var(--ngc-warning); font-weight:700;">Caño exist.</span>' : '',
            tr.cablesExistentes ? '<span style="color:var(--ngc-warning); font-weight:700;">Cables exist.</span>' : ''
        ].filter(Boolean).join(' • ');

        return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:8px; border:1px solid ${esSel ? 'var(--ngc-warning)' : 'var(--ngc-privacy-border)'}; background:${esSel ? 'rgba(245,195,59,0.10)' : 'var(--ngc-glass)'};">
                <div style="min-width:0; flex:1; cursor:pointer;" data-tramo-id="${_escInit(tr.id)}" data-tramo-accion="seleccionar">
                    <div style="font-size:0.8rem; font-weight:800; color:var(--ngc-text-main); display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                        <span>${_escInit(tagA)} → ${_escInit(tagB)}</span>
                        <span style="color:var(--ngc-neon); font-weight:700;">${_fmtMetrosEs(longM)} m</span>
                        ${tr.fijado ? '<i class="fa-solid fa-lock" style="font-size:0.68rem; color:var(--ngc-warning);" title="Fijado"></i>' : ''}
                    </div>
                    <div style="font-size:0.71rem; color:var(--ngc-text-faded); margin-top:2px; line-height:1.3;">
                        ${_escInit(labelsVia[tr.via] || tr.via)} • ${_escInit(tr.circuito || 'C1')} • ${_escInit(String(tr.seccion || '2.5').replace('.', ','))} mm² (${partesHilos.join('+') || '0'})
                    </div>
                    <div style="font-size:0.69rem; color:var(--ngc-text-faded); margin-top:1px;">
                        ${_escInit(canoLabel)}${rolLabel ? ` • ${_escInit(rolLabel)}` : ''}${badgesExist ? ` • ${badgesExist}` : ''}
                    </div>
                    ${tr.nota ? `<div style="font-size:0.68rem; color:var(--ngc-neon); margin-top:2px; font-style:italic;">${_escInit(tr.nota)}</div>` : ''}
                </div>
                <div style="display:flex; gap:4px; flex-shrink:0;">
                    <button type="button" class="corp-btn-small primary-action" data-tramo-id="${_escInit(tr.id)}" data-tramo-accion="editar" title="Configurar tramo">
                        <i class="fa-solid fa-sliders"></i>
                    </button>
                    <button type="button" class="corp-btn-small danger" data-tramo-id="${_escInit(tr.id)}" data-tramo-accion="eliminar" title="Eliminar tramo">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>`;
    }).join('');
}

function renderizarListaComputo() {
    const cont = document.getElementById('ui-lista-computo');
    const banner = document.getElementById('bannerMaterialesCatalogo');
    const btnRecalc = document.getElementById('btnRecalcularGeometria');
    const { items, totalCano, desdeCatalogo } = _obtenerComputoNormalizado();

    if (banner) banner.classList.toggle('oculto', !desdeCatalogo);
    if (btnRecalc) btnRecalc.classList.toggle('oculto', !desdeCatalogo);

    const cantCajas = _contarCajasElectricas();
    const cantTramos = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.tramos))
        ? estadoCroquis.tramos.length
        : 0;

    const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = val;
    };
    setTxt('kpiCajasTotal', String(cantCajas));
    setTxt('kpiTramosTotal', String(cantTramos));
    setTxt('kpiCanoTotal', `${_fmtMetrosEs(totalCano, 1)} m`);
    setTxt('kpiItemsComputo', String(items.length));

    if (!cont) return;

    if (!items.length) {
        cont.innerHTML = `
            <div style="text-align:center; padding:12px 10px; font-size:0.78rem; color:var(--ngc-text-faded); border:1px dashed var(--ngc-privacy-border); border-radius:8px;">
                Agregá cajas y tramos para generar el cómputo de materiales automáticamente.
            </div>`;
        return;
    }

    cont.innerHTML = items.map(it => `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border); font-size:0.77rem;">
            <div style="min-width:0; flex:1;">
                <div style="font-weight:700; color:var(--ngc-text-main); line-height:1.25;">${_escInit(it.descripcion)}</div>
                <div style="font-size:0.68rem; color:var(--ngc-text-faded);">
                    ${_escInit(it.rubro)}${it.nota ? ` • ${_escInit(it.nota)}` : ''}
                </div>
            </div>
            <div style="flex-shrink:0; font-weight:800; color:var(--ngc-neon); white-space:nowrap;">
                ${Number.isInteger(it.cantidad) ? it.cantidad : _fmtMetrosEs(it.cantidad, 1)} ${_escInit(it.unidad)}
            </div>
        </div>`).join('');
}

function actualizarDockCroquis() {
    const cantCajas = _contarCajasElectricas();
    const elems = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.elementos))
        ? estadoCroquis.elementos
        : [];
    const tramos = (typeof estadoCroquis !== 'undefined' && Array.isArray(estadoCroquis?.tramos))
        ? estadoCroquis.tramos
        : [];
    const { items, totalCano, desdeCatalogo } = _obtenerComputoNormalizado();

    const elCount = document.getElementById('dockCountText');
    const elResumen = document.getElementById('dockResumenCano');
    const elBadge = document.getElementById('dockBadgeCatalogo');
    const elSub = document.getElementById('drawerCroquisSub');
    const elLast = document.getElementById('dockUltimoCroquisTexto');
    const btnEdit = document.getElementById('btnDockAccion2');

    if (elCount) elCount.innerText = `Cómputo y Tramos (${items.length})`;
    if (elResumen) elResumen.innerText = `${cantCajas} cajas · ${tramos.length} tramos · ${_fmtMetrosEs(totalCano, 1)} m caño`;
    if (elBadge) elBadge.classList.toggle('oculto', !desdeCatalogo);

    if (elSub && typeof estadoCroquis !== 'undefined' && estadoCroquis) {
        elSub.innerText = `${estadoCroquis.nombre || 'Ambiente'} • ${_fmtMetrosEs(estadoCroquis.ancho)} × ${_fmtMetrosEs(estadoCroquis.largo)} m • ${tramos.length} tramo${tramos.length === 1 ? '' : 's'}`;
    }

    const selElId = (typeof elementoSeleccionadoId !== 'undefined') ? elementoSeleccionadoId : null;
    const selTrId = (typeof tramoSeleccionadoId !== 'undefined') ? tramoSeleccionadoId : null;
    const selAbIdx = (typeof aberturaSeleccionadaIndex !== 'undefined') ? aberturaSeleccionadaIndex : null;

    if (elLast) {
        if (selElId) {
            const el = elems.find(e => e.id === selElId);
            const lbl = (typeof PRESETS_ELEMENTOS !== 'undefined' && el && PRESETS_ELEMENTOS[el.tipo])
                ? PRESETS_ELEMENTOS[el.tipo].label
                : (el?.tipo || 'Punto');
            elLast.innerHTML = `<span>Caja:</span> <strong>[${_escInit(el?.tag || '?')}] ${_escInit(lbl)}</strong>`;
            if (btnEdit) btnEdit.classList.remove('oculto');
        } else if (selTrId) {
            const tr = tramos.find(t => t.id === selTrId);
            const a = elems.find(e => e.id === tr?.desde)?.tag || '?';
            const b = elems.find(e => e.id === tr?.hasta)?.tag || '?';
            elLast.innerHTML = `<span>Tramo:</span> <strong>${_escInit(a)} → ${_escInit(b)}</strong>`;
            if (btnEdit) btnEdit.classList.remove('oculto');
        } else if (selAbIdx !== null && estadoCroquis?.aberturas?.[selAbIdx]) {
            const ab = estadoCroquis.aberturas[selAbIdx];
            const lblAb = (typeof ETIQUETAS_ABERTURA !== 'undefined' && ETIQUETAS_ABERTURA[ab.tipo])
                ? ETIQUETAS_ABERTURA[ab.tipo]
                : (ab.tipo || 'Abertura');
            elLast.innerHTML = `<span>Abertura:</span> <strong>${_escInit(lblAb)} (${_escInit(ab.muro || '')})</strong>`;
            if (btnEdit) btnEdit.classList.add('oculto');
        } else {
            elLast.innerHTML = `<span>Plano:</span> <strong>${cantCajas} cajas · ${tramos.length} tramos</strong>`;
            if (btnEdit) btnEdit.classList.add('oculto');
        }
    }
}

function renderizarTodoCroquis() {
    actualizarCabeceraProyecto();
    if (typeof actualizarBadgeNube === 'function') actualizarBadgeNube();
    if (typeof actualizarBotonDeshacer === 'function') actualizarBotonDeshacer();
    if (typeof actualizarBotonVista3D === 'function') actualizarBotonVista3D();
    if (typeof sincronizarControlesModoInteraccion === 'function') sincronizarControlesModoInteraccion();
    if (typeof renderizarSVGPlano === 'function') renderizarSVGPlano();
    if (typeof actualizarBarraSeleccion === 'function') actualizarBarraSeleccion();
    renderizarListaTramos();
    renderizarListaComputo();
    actualizarDockCroquis();
    if (typeof actualizarVistaPreviaPDF === 'function') actualizarVistaPreviaPDF();
}

// =========================================================================
// 5. TRANSICIÓN HACIA MESA DE TRABAJO (RETORNO DE MATERIALES / ARRANQUE)
// =========================================================================

function avanzarPasoTrabajo(guardar = true) {
    document.getElementById('step-cliente')?.classList.add('oculto');
    document.getElementById('step-trabajo')?.classList.remove('oculto');
    document.getElementById('dockCroquisFlotante')?.classList.remove('oculto');

    _marcarEnTrabajo(true);
    sincronizarLayoutDispositivo();
    actualizarCabeceraProyecto();
    if (typeof actualizarBadgeNube === 'function') actualizarBadgeNube();

    if (guardar) {
        _guardarClienteGlobalInit();
        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
    }

    renderizarTodoCroquis();
    if (typeof resetZoomPlano === 'function') resetZoomPlano();
}

// =========================================================================
// 6. IMPORTACIÓN DESDE MÓDULO POTENCIA (perfiles/{uid}/borradores_potencia)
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

        const rawIUG = parseInt(amb.bIUG, 10);
        const cantIUG = Math.min(4, Math.max(1, Number.isFinite(rawIUG) && rawIUG > 0 ? rawIUG : 1));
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
            if (i > 0) {
                tramos.push({
                    id: `tr_b${i}_${i + 1}`,
                    desde: `el_b${i}`,
                    hasta: `el_b${i + 1}`,
                    via: 'TECHO',
                    tipoCano: 'CORRUGADO',
                    canoExistente: false,
                    cablesExistentes: false,
                    rol: 'DERIV_LUM_1R',
                    circuito: amb.circIUG || 'C1',
                    seccion: '1.5',
                    curva: 0.12,
                    fijado: false,
                    nota: ''
                });
            }
        }

        const llX = _redondear05Init(Math.min(ancho - 0.25, 1.15));
        const llTipo = cantIUG > 1 ? 'LLAVE_2P' : 'LLAVE_1P';
        elementos.push({
            id: 'el_ll1',
            tag: 'LL1',
            tipo: llTipo,
            x: llX,
            y: largo,
            z: 1.10,
            muro: 'SUR',
            rot: 180,
            circ: amb.circIUG || 'C1',
            nota: '',
            fijado: false
        });

        tramos.push({
            id: 'tr_bajada',
            desde: 'el_b1',
            hasta: 'el_ll1',
            via: 'TECHO',
            tipoCano: 'CORRUGADO',
            canoExistente: false,
            cablesExistentes: false,
            rol: cantIUG > 1 ? 'BAJADA_2P' : 'BAJADA_1P',
            circuito: amb.circIUG || 'C1',
            seccion: '1.5',
            curva: 0.14,
            fijado: false,
            nota: ''
        });

        const rawTUG = parseInt(amb.bTUG, 10);
        const cantTUG = Math.min(6, Math.max(0, Number.isFinite(rawTUG) ? rawTUG : 2));
        const t4X = _redondear05Init(ancho * 0.75);
        const murosCiclo = [
            { muro: 'OESTE', x: 0,           y: largo * 0.50, rot: 270 },
            { muro: 'NORTE', x: ancho * 0.5, y: 0,            rot: 0   },
            { muro: 'ESTE',  x: ancho,       y: largo * 0.50, rot: 90  },
            Math.abs(t4X - llX) >= 0.25
                ? { muro: 'SUR',   x: t4X, y: largo,        rot: 180 }
                : { muro: 'OESTE', x: 0,   y: largo * 0.25, rot: 270 }
        ];
        for (let t = 0; t < cantTUG; t++) {
            const m = murosCiclo[t % murosCiclo.length];
            const vuelta = Math.floor(t / murosCiclo.length);
            const despl = vuelta * 0.35;
            const pxRaw = (m.muro === 'NORTE' || m.muro === 'SUR')
                ? Math.max(0.25, Math.min(ancho - 0.25, m.x + despl))
                : m.x;
            const pyRaw = (m.muro === 'OESTE' || m.muro === 'ESTE')
                ? Math.max(0.25, Math.min(largo - 0.25, m.y + despl))
                : m.y;
            const idT = `el_t${t + 1}`;
            elementos.push({
                id: idT,
                tag: `T${t + 1}`,
                tipo: 'TOMA_10A',
                x: _redondear05Init(pxRaw),
                y: _redondear05Init(pyRaw),
                z: 0.30,
                muro: m.muro,
                rot: m.rot,
                circ: amb.circTUG || 'C2',
                nota: '',
                fijado: false
            });
            if (t > 0) {
                tramos.push({
                    id: `tr_t${t}`,
                    desde: `el_t${t}`,
                    hasta: idT,
                    via: 'CONTRAPISO',
                    tipoCano: 'CORRUGADO',
                    canoExistente: false,
                    cablesExistentes: false,
                    rol: 'ALIM_TUG',
                    circuito: amb.circTUG || 'C2',
                    seccion: '2.5',
                    curva: 0.14,
                    fijado: false,
                    nota: ''
                });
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
            aberturas: [{ tipo: 'PUERTA', muro: 'SUR', offset: 0.25, ancho: 0.80, alto: 2.05, z: 0.00 }],
            elementos,
            tramos,
            itemsPersonalizados: []
        };

        if (typeof registrarHistorialCroquis === 'function') registrarHistorialCroquis();
        _setMaterialesEditadosInit(null);
        _aplicarNuevoEstadoEnMemoria(nuevo);
        cerrarModalImportarPotencia();
        cerrarAcordeonRibbon();
        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(true);
        renderizarTodoCroquis();
        if (typeof resetZoomPlano === 'function') resetZoomPlano();
        _toastInit('Importado de Potencia', `${nuevo.nombre} (${ancho.toFixed(2)}×${largo.toFixed(2)} m) replanteado.`);
    } catch (err) {
        console.error('[Croquis] Error importando ambiente de Potencia:', err);
        _alertaInit('Error', `No se pudo importar el ambiente (${err?.message || 'error interno'}).`);
    }
}

// =========================================================================
// 7. RETORNO DESDE MATERIALES Y MIGRACIÓN DE ALMACENAMIENTO LEGADO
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
                    estadoCroquis.desperdicio = Math.max(0, Math.min(50, d));
                    setInput('ambDesperdicio', String(estadoCroquis.desperdicio));
                }
            }
        }

        localStorage.removeItem(CLAVE_STORAGE_RETORNO_MAT);
        avanzarPasoTrabajo(true);
        if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(true);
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

        const desdeAgenda = Boolean(data.clienteDesdeAgenda);
        try {
            if (typeof clienteDesdeAgenda !== 'undefined') clienteDesdeAgenda = desdeAgenda;
        } catch (_) {}

        _setTelClienteInit(data.telefonoClienteActual || '');
        _setPermiteNubeInit(Boolean(data.permiteGuardarNube !== false && desdeAgenda));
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
        raw = localStorage.getItem(_getClaveClienteGlobal());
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
// 8. BLINDAJE DE MODALES Y LISTENERS GLOBALES
// =========================================================================

function inicializarBlindajeModalesCroquis() {
    if (_initBlindajeListo) return;
    _initBlindajeListo = true;

    const cerrablesPorFondo = [
        { id: 'modalListaCroquis',     cerrar: () => cerrarCajonCroquis() },
        { id: 'modalImportarPotencia', cerrar: () => cerrarModalImportarPotencia() },
        { id: 'modalAlertaCorp',       cerrar: () => (typeof cerrarModalAlertaCorp === 'function') && cerrarModalAlertaCorp() },
        { id: 'modalBorradores',       cerrar: () => (typeof cerrarModalBorradores === 'function') && cerrarModalBorradores() },
        { id: 'modalAgenda',           cerrar: () => (typeof cerrarModalAgendaGlobal === 'function') && cerrarModalAgendaGlobal() }
    ];

    cerrablesPorFondo.forEach(cfg => {
        const el = document.getElementById(cfg.id);
        if (!el || el.dataset.blindado === '1') return;
        el.dataset.blindado = '1';
        el.addEventListener('click', evt => {
            if (evt.target === el) cfg.cerrar();
        });
    });
}

function _inicializarCierreMenusYPersistencia() {
    if (_initListenersListos) return;
    _initListenersListos = true;

    const persistirAlSalir = () => {
        if (typeof guardarEstadoLocal === 'function') {
            try { guardarEstadoLocal(false); } catch (_) {}
        }
    };
    window.addEventListener('pagehide', persistirAlSalir);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') persistirAlSalir();
    });

    window.addEventListener('resize', () => {
        const w = window.innerWidth;
        const esDesk = w >= BREAKPOINT_DESKTOP_CROQ;
        const cambioBreakpoint = esDesk !== _initEraDesktop;
        const cambioAncho = Math.abs(w - _initUltimoAnchoWin) >= 80;

        if (!cambioBreakpoint && !cambioAncho) return;
        _initEraDesktop = esDesk;
        _initUltimoAnchoWin = w;

        sincronizarLayoutDispositivo();
        if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
    });

    window.addEventListener('orientationchange', () => {
        setTimeout(() => {
            sincronizarLayoutDispositivo();
            _actualizarAlturasFocusCroquis();
            if (typeof aplicarTransformZoomPlano === 'function') aplicarTransformZoomPlano();
        }, 120);
    });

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
// 9. SECUENCIA PRINCIPAL DE ARRANQUE
// =========================================================================

function arrancarModuloCroquis() {
    if (_initEjecutado) return;
    _initEjecutado = true;

    generarMenuInferiorLocal();

    if (typeof inicializarFirebaseCroquis === 'function') {
        inicializarFirebaseCroquis();
    }
    inicializarRibbonCroquis();
    if (typeof inicializarZoomTactilPlano === 'function') {
        inicializarZoomTactilPlano();
    }
    if (typeof inicializarControlesDesktopCroquis === 'function') {
        inicializarControlesDesktopCroquis();
    }
    inicializarBlindajeModalesCroquis();
    _inicializarCierreMenusYPersistencia();

    // 1. Restaurar siempre el plano guardado ANTES de superponer el retorno de Materiales
    let cargadoV2 = false;
    if (typeof cargarEstadoLocal === 'function') {
        cargadoV2 = Boolean(cargarEstadoLocal());
    }

    let mig = { migrado: false, enTrabajo: false };
    if (!cargadoV2) {
        mig = _migrarEstadoLocalLegacySiAplica();
        if (!mig.migrado) _cargarClienteGlobalSiVacio();
    }

    // 2. Aplicar materiales editados sin perder la geometría restaurada
    const volvioDeMateriales = verificarRetornoDesdeMateriales();

    if (!volvioDeMateriales) {
        const nomCargado = (document.getElementById('cliNombre')?.value || '').trim();
        const entrarATrabajo = cargadoV2
            ? Boolean(nomCargado && _estaEnTrabajoPersistido())
            : mig.enTrabajo;

        if (entrarATrabajo) {
            document.getElementById('step-cliente')?.classList.add('oculto');
            document.getElementById('step-trabajo')?.classList.remove('oculto');
            document.getElementById('dockCroquisFlotante')?.classList.remove('oculto');
        } else {
            document.getElementById('dockCroquisFlotante')?.classList.add('oculto');
        }

        sincronizarLayoutDispositivo();
        if (typeof actualizarPDFHeaders === 'function') actualizarPDFHeaders();
        try {
            renderizarTodoCroquis();
        } catch (err) {
            console.error('[Croquis] Error en render inicial:', err);
        }
    }
}

// Arranque automático e idempotente (protegido por _initEjecutado)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancarModuloCroquis);
} else {
    arrancarModuloCroquis();
}
