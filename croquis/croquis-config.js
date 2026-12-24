/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 1/9: croquis-config.js
   Responsabilidad: Estado global, constantes, catálogos, normalizadores
                    (estado/tramo/conductores), historial Undo y helpers base.
   Depende de:      (opcional) ./shared/simbolos-aea.js cargado antes.
   Alimenta a:      Todos los módulos 2/9..9/9 y vista-cliente.js.
   ========================================================================== */

let db = null;
let uidSeguro = null;
let clienteDesdeAgenda = false;
let permiteGuardarNube = false;
let nombreBorradorActual = null;
let borradorPendienteEliminar = null;
let telefonoClienteActual = '';
let timerAutoGuardadoNube = null;

const STORAGE_KEY_CROQUIS = 'villaser_croquis_estado_actual';
const STORAGE_KEY_CLIENTE_GLOBAL = 'villaser_cliente_global';
const MAX_HISTORIAL_CROQUIS = 25;

// Dimensiones canónicas del viewBox SVG (usadas por motor, render y PDF)
const SVG_VIEWBOX_W = 500;
const SVG_VIEWBOX_H = 490;

// Fallback de 14 claves si ./shared/simbolos-aea.js aún no está presente
const PRESETS_ELEMENTOS_FALLBACK = {
    ALIM_AMBIENTE:   { label: 'Alimentación / Acometida', tagBase: 'AL', zDefault: 2.60, pared: false, circ: 'C1', caja: 'NONE',      icon: 'fa-solid fa-plug-circle-bolt' },
    CODO_CANERIA:    { label: 'Codo / Curva de Caño',     tagBase: 'CD', zDefault: 2.60, pared: false, circ: 'C1', caja: 'NONE',      icon: 'fa-solid fa-share' },
    BOCA_TECHO:      { label: 'Boca de Techo',            tagBase: 'B',  zDefault: 2.60, pared: false, circ: 'C1', caja: 'OCTOGONAL', icon: 'fa-regular fa-lightbulb' },
    APLIQUE:         { label: 'Aplique de Pared',         tagBase: 'AP', zDefault: 2.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-lightbulb' },
    LLAVE_1P:        { label: 'Llave 1 Punto',            tagBase: 'LL', zDefault: 1.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-toggle-on' },
    LLAVE_2P:        { label: 'Llave 2 Puntos',           tagBase: 'LL', zDefault: 1.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-sliders' },
    LLAVE_3P:        { label: 'Llave 3 Puntos',           tagBase: 'LL', zDefault: 1.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-grip-lines-vertical' },
    LLAVE_COMB:      { label: 'Llave Combinación',        tagBase: 'LC', zDefault: 1.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-code-branch' },
    TOMA_10A:        { label: 'Toma 10A',                 tagBase: 'T',  zDefault: 0.30, pared: true,  circ: 'C2', caja: 'RECT_5X10', icon: 'fa-solid fa-plug' },
    TOMA_DOBLE:      { label: 'Toma Doble 10A',           tagBase: 'T',  zDefault: 0.30, pared: true,  circ: 'C2', caja: 'RECT_5X10', icon: 'fa-solid fa-plug-circle-plus' },
    TOMA_20A:        { label: 'Toma Especial 20A',        tagBase: 'TE', zDefault: 0.30, pared: true,  circ: 'C3', caja: 'RECT_5X10', icon: 'fa-solid fa-bolt' },
    TOMA_LLAVE_BANO: { label: 'Toma + Llave Baño',        tagBase: 'TB', zDefault: 1.10, pared: true,  circ: 'C1', caja: 'RECT_5X10', icon: 'fa-solid fa-bath' },
    TABLERO:         { label: 'Tablero Seccional',        tagBase: 'TS', zDefault: 1.60, pared: true,  circ: 'TS', caja: 'TABLERO',   icon: 'fa-solid fa-server' },
    CAJA_PASO:       { label: 'Caja de Paso',             tagBase: 'CP', zDefault: 2.20, pared: true,  circ: 'C1', caja: 'CUADRADA',  icon: 'fa-regular fa-square' }
};

// Catálogo maestro único conectado desde ./shared/simbolos-aea.js (con fallback)
const PRESETS_ELEMENTOS = (typeof window !== 'undefined' && window.SimbolosAEA && typeof window.SimbolosAEA.obtenerPresetsParaCroquisAEA === 'function')
    ? window.SimbolosAEA.obtenerPresetsParaCroquisAEA({ modulo: 'croquis' })
    : PRESETS_ELEMENTOS_FALLBACK;

function normalizarTipoSimboloCroquis(tipo) {
    const raw = String(tipo || '').trim();
    if (!raw) return 'TOMA_10A';
    if (typeof window !== 'undefined' && window.SimbolosAEA && typeof window.SimbolosAEA.normalizarClaveSimboloAEA === 'function') {
        const clave = window.SimbolosAEA.normalizarClaveSimboloAEA(raw, null);
        if (clave) return clave;
    }
    return raw.toUpperCase();
}

// Migración de claves legacy hacia las claves exactas de <select id="tramoRol"> / #editTramoRol
const ALIAS_ROLES_TRAMO = {
    RETORNO_1:      'BAJADA_1P',
    RETORNO_2:      'BAJADA_2P',
    RETORNO_3:      'BAJADA_3P',
    ALIM_Y_RETORNO: 'ALIM_RET_1',
    PUENTE_TOMA:    'ALIM_TUG',
    LIBRE:          'PERSONALIZADO'
};

const ROLES_TRAMO_LABEL = {
    ALIM_TUG:        'Troncal Tomas (F+N+PE)',
    ALIM_IUG:        'Troncal Iluminación (F+N+PE)',
    ALIM_TUE:        'Troncal Especial (F+N+PE)',
    BAJADA_1P:       'Bajada Llave 1P (F+R)',
    BAJADA_2P:       'Bajada Llave 2P (F+2R)',
    BAJADA_3P:       'Bajada Llave 3P (F+3R)',
    DERIV_LUM_1R:    'Derivación Luminaria (N+R)',
    DERIV_LUM_1R_PE: 'Derivación Luminaria + PE (N+R+PE)',
    DERIV_LUM_2R:    'Paso a Luminarias (N+2R)',
    DERIV_LUM_2R_PE: 'Paso a Luminarias + PE (N+2R+PE)',
    ALIM_RET_1:      'Alimentación + Retorno (F+N+R+PE)',
    COMBINACION:     'Puentes Combinación (2P+R)',
    BIFILAR:         'Alimentación Bipolo sin PE (F+N)',
    PERSONALIZADO:   'Configuración Libre (personalizada)',

    RETORNO_1:       'Bajada Llave 1P (F+R)',
    RETORNO_2:       'Bajada Llave 2P (F+2R)',
    RETORNO_3:       'Bajada Llave 3P (F+3R)',
    RETORNO_1_N:     'Bajada Llave 1P + N (F+N+R)',
    RETORNO_2_N:     'Bajada Llave 2P + N (F+N+2R)',
    COMB_IDA:        'Combinación Ida (F+2P)',
    COMB_VUELTA:     'Combinación Vuelta (R+2P)',
    PUENTE_TOMA:     'Puente Toma (F+N+PE)',
    ALIM_Y_RETORNO:  'Alimentación + Retorno (F+N+R+PE)',
    LIBRE:           'Configuración Libre (personalizada)'
};

const CONFIG_DEFAULT_POR_ROL = {
    ALIM_TUG:        { seccion: '2.5', circuito: 'C2', f: 1, n: 1, r: 0, pe: 1 },
    ALIM_IUG:        { seccion: '1.5', circuito: 'C1', f: 1, n: 1, r: 0, pe: 1 },
    ALIM_TUE:        { seccion: '4',   circuito: 'C3', f: 1, n: 1, r: 0, pe: 1 },
    BAJADA_1P:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 1, pe: 0 },
    BAJADA_2P:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 2, pe: 0 },
    BAJADA_3P:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 3, pe: 0 },
    DERIV_LUM_1R:    { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 1, pe: 0 },
    DERIV_LUM_1R_PE: { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 1, pe: 1 },
    DERIV_LUM_2R:    { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 2, pe: 0 },
    DERIV_LUM_2R_PE: { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 2, pe: 1 },
    ALIM_RET_1:      { seccion: '1.5', circuito: 'C1', f: 1, n: 1, r: 1, pe: 1 },
    COMBINACION:     { seccion: '1.5', circuito: 'C1', f: 0, n: 0, r: 3, pe: 0 },
    BIFILAR:         { seccion: '2.5', circuito: 'C2', f: 1, n: 1, r: 0, pe: 0 },
    PERSONALIZADO:   { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 1, pe: 0 },

    RETORNO_1:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 1, pe: 0 },
    RETORNO_2:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 2, pe: 0 },
    RETORNO_3:       { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 3, pe: 0 },
    RETORNO_1_N:     { seccion: '1.5', circuito: 'C1', f: 1, n: 1, r: 1, pe: 0 },
    RETORNO_2_N:     { seccion: '1.5', circuito: 'C1', f: 1, n: 1, r: 2, pe: 0 },
    COMB_IDA:        { seccion: '1.5', circuito: 'C1', f: 1, n: 0, r: 2, pe: 0 },
    COMB_VUELTA:     { seccion: '1.5', circuito: 'C1', f: 0, n: 0, r: 3, pe: 0 },
    PUENTE_TOMA:     { seccion: '2.5', circuito: 'C2', f: 1, n: 1, r: 0, pe: 1 },
    ALIM_Y_RETORNO:  { seccion: '1.5', circuito: 'C1', f: 1, n: 1, r: 1, pe: 1 },
    LIBRE:           { seccion: '1.5', circuito: 'C1', f: 0, n: 1, r: 1, pe: 0 }
};

const TIPOS_CANO_LABEL = {
    CORRUGADO:         'Caño Corrugado Ignífugo',
    PVC_RIGIDO:        'Caño PVC Rígido',
    CABLE_CANAL:       'Cable Canal PVC',
    ACERO_LIVIANO:     'Caño de Acero Liviano',
    ACERO_SEMIPESADO:  'Caño de Acero Semipesado',
    ACERO_GALVANIZADO: 'Caño de Acero Galvanizado',
    FLEXIBLE_METALICO: 'Caño Flexible Metálico'
};

const ETIQUETAS_ABERTURA = {
    PUERTA:       'Puerta',
    PUERTA_DOBLE: 'Puerta Doble',
    VENTANA:      'Ventana',
    VENTANUCO:    'Ventanuco',
    VANOS:        'Vano / Paso'
};

const ANCHOS_SUGERIDOS_ABERTURA = {
    PUERTA:       0.80,
    PUERTA_DOBLE: 1.40,
    VENTANA:      1.20,
    VENTANUCO:    0.60,
    VANOS:        1.20
};

let estadoCroquis = crearPlantillaDormitorio();
let historialCroquis = [];
let modoInteraccion = 'mover';
let modoVista3D = true;
let elementoSeleccionadoId = null;
let tramoSeleccionadoId = null;
let origenConexionId = null;
let elementoPendienteColocar = null;

let arrastrandoId = null;
let arrastrandoCurvaTramoId = null;
let arrastreSnapshotPendiente = false;
let arrastreMovio = false;
let ignorarClickLienzo = false;
let zoomCanvas = 1.0;
let escalaPreviewActual = 1.0;
let panX = 0;
let panY = 0;
let paneandoLienzo = false;
let panInicioX = 0;
let panInicioY = 0;

let ribbonTabActiva = null;
let panelesFijados = [];
let modoFoco = false;
let pasoJoystick = 0.05;

let aberturaSeleccionadaIndex = null;
let arrastrandoAberturaIndex = null;
let pasoMedidaAbertura = 0.10;
let timerRepeatMedidaAb = null;
let intervalRepeatMedidaAb = null;
let draftFormaModal = 'RECT';
let draftInvXModal = false;
let draftInvYModal = false;
let pasoMedidaAmbiente = 0.10;
let timerRepeatMedida = null;
let intervalRepeatMedida = null;

let materialesEditadosDesdeCatalogo = null;

function obtenerConductoresDeTramo(tr) {
    if (!tr) return { f: 1, n: 1, r: 0, pe: 1 };
    if (tr.hilos && typeof tr.hilos === 'object') {
        return {
            f: Math.max(0, parseInt(tr.hilos.f, 10) || 0),
            n: Math.max(0, parseInt(tr.hilos.n, 10) || 0),
            r: Math.max(0, parseInt(tr.hilos.r, 10) || 0),
            pe: Math.max(0, parseInt(tr.hilos.pe, 10) || 0)
        };
    }
    const rolKey = ALIAS_ROLES_TRAMO[tr.rol] || tr.rol;
    const def = CONFIG_DEFAULT_POR_ROL[rolKey] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG;
    return { f: def.f, n: def.n, r: def.r, pe: def.pe };
}

function crearPlantillaDormitorio() {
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
            { tipo: 'PUERTA', muro: 'SUR', offset: 0.45, ancho: 0.80, alto: 2.05, z: 0 },
            { tipo: 'VENTANA', muro: 'NORTE', offset: 1.00, ancho: 1.50, alto: 1.10, z: 1.00 }
        ],
        elementos: [
            { id: 'el_b1', tipo: 'BOCA_TECHO', tag: 'B1', x: 1.75, y: 1.60, z: 2.60, muro: 'TECHO', circ: 'C1', nota: 'Luz central', fijado: false },
            { id: 'el_ll1', tipo: 'LLAVE_1P', tag: 'LL1', x: 1.45, y: 3.20, z: 1.10, muro: 'SUR', circ: 'C1', nota: 'Ingreso', fijado: false },
            { id: 'el_t1', tipo: 'TOMA_10A', tag: 'T1', x: 0.00, y: 1.80, z: 0.30, muro: 'OESTE', circ: 'C2', nota: 'Velador', fijado: false },
            { id: 'el_t2', tipo: 'TOMA_DOBLE', tag: 'T2', x: 3.50, y: 1.60, z: 0.30, muro: 'ESTE', circ: 'C2', nota: 'Cómoda / TV', fijado: false }
        ],
        tramos: [
            { id: 'tr_1', desde: 'el_b1', hasta: 'el_ll1', via: 'TECHO', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'BAJADA_1P', circuito: 'C1', seccion: '1.5', curva: 0.14, fijado: false, nota: '' },
            { id: 'tr_2', desde: 'el_t1', hasta: 'el_t2', via: 'CONTRAPISO', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'ALIM_TUG', circuito: 'C2', seccion: '2.5', curva: 0.16, fijado: false, nota: '' }
        ],
        itemsPersonalizados: []
    };
}

function normalizarTramo(tr, elementosRef = []) {
    const rolRaw = String(tr?.rol || 'ALIM_TUG').trim();
    const rol = ALIAS_ROLES_TRAMO[rolRaw] || rolRaw;
    const defRol = CONFIG_DEFAULT_POR_ROL[rol] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG;
    const a = elementosRef.find(e => e.id === tr?.desde);
    const b = elementosRef.find(e => e.id === tr?.hasta);
    const viaNorm = tr?.via || (typeof inferirViaTramo === 'function' ? inferirViaTramo(a, b) : 'TECHO');
    const circInferido = tr?.circuito || a?.circ || b?.circ || defRol.circuito;
    const secStr = String(tr?.seccion || defRol.seccion).replace(',', '.');
    const curvaNum = typeof tr?.curva === 'number' && !Number.isNaN(tr.curva)
        ? Math.max(-0.90, Math.min(0.90, tr.curva))
        : 0.12;

    const tipoCanoNorm = (tr?.tipoCano && TIPOS_CANO_LABEL[tr.tipoCano])
        ? tr.tipoCano
        : (viaNorm === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');

    let hilosNorm = null;
    if (tr?.hilos && typeof tr.hilos === 'object') {
        hilosNorm = {
            f:  Math.max(0, Math.min(10, parseInt(tr.hilos.f, 10)  || 0)),
            n:  Math.max(0, Math.min(10, parseInt(tr.hilos.n, 10)  || 0)),
            r:  Math.max(0, Math.min(10, parseInt(tr.hilos.r, 10)  || 0)),
            pe: Math.max(0, Math.min(10, parseInt(tr.hilos.pe, 10) || 0))
        };
    }

    return {
        id: tr?.id || ('tr_' + Date.now() + '_' + Math.floor(Math.random() * 999)),
        desde: tr?.desde || '',
        hasta: tr?.hasta || '',
        via: viaNorm,
        tipoCano: tipoCanoNorm,
        canoExistente: Boolean(tr?.canoExistente),
        cablesExistentes: Boolean(tr?.cablesExistentes),
        rol,
        hilos: hilosNorm,
        circuito: circInferido,
        seccion: ['1.5', '2.5', '4', '6', '10'].includes(secStr) ? secStr : defRol.seccion,
        curva: curvaNum,
        fijado: Boolean(tr?.fijado),
        nota: String(tr?.nota || '')
    };
}

function normalizarEstadoCroquis(raw) {
    const base = crearPlantillaDormitorio();
    if (!raw || typeof raw !== 'object') return base;
    const forma = raw.forma === 'L' ? 'L' : 'RECT';
    const w = Math.max(1.0, parseFloat(raw.ancho) || base.ancho);
    const l = Math.max(1.0, parseFloat(raw.largo) || base.largo);
    const alto = Math.max(2.0, parseFloat(raw.alto) || base.alto);
    const despRaw = parseFloat(raw.desperdicio);
    const desperdicio = Number.isFinite(despRaw) ? Math.max(0, Math.min(50, despRaw)) : 10;

    const elementos = Array.isArray(raw.elementos)
        ? raw.elementos
            .filter(el => el && typeof el === 'object' && el.id && el.tipo)
            .map(el => ({
                ...el,
                id: String(el.id),
                tipo: normalizarTipoSimboloCroquis(el.tipo),
                x: Number.isFinite(parseFloat(el.x)) ? parseFloat(el.x) : 0,
                y: Number.isFinite(parseFloat(el.y)) ? parseFloat(el.y) : 0,
                z: Number.isFinite(parseFloat(el.z)) ? Math.max(0, Math.min(alto, parseFloat(el.z))) : 0,
                fijado: Boolean(el.fijado),
                nota: String(el.nota || '')
            }))
        : base.elementos;

    const idsValidos = new Set(elementos.map(e => e.id));

    const tramos = Array.isArray(raw.tramos)
        ? raw.tramos
            .filter(tr => tr && typeof tr === 'object' && idsValidos.has(String(tr.desde)) && idsValidos.has(String(tr.hasta)) && String(tr.desde) !== String(tr.hasta))
            .map(tr => normalizarTramo(tr, elementos))
        : base.tramos;

    const aberturas = Array.isArray(raw.aberturas)
        ? raw.aberturas
            .filter(ab => ab && typeof ab === 'object')
            .map(ab => ({
                ...ab,
                tipo: String(ab.tipo || 'PUERTA'),
                muro: String(ab.muro || ab.pared || 'SUR'),
                offset: Math.max(0, parseFloat(ab.offset) || 0),
                ancho: Math.max(0.30, parseFloat(ab.ancho) || 0.80),
                alto: Math.max(0.30, parseFloat(ab.alto) || 2.05),
                z: Math.max(0, Math.min(alto, parseFloat(ab.z) || 0))
            }))
        : base.aberturas;

    return {
        nombre: String(raw.nombre || base.nombre),
        forma,
        ancho: w,
        largo: l,
        alto,
        anchoAla: Math.max(0.8, Math.min(w - 0.5, parseFloat(raw.anchoAla) || (w * 0.52))),
        largoAla: Math.max(0.8, Math.min(l - 0.5, parseFloat(raw.largoAla) || (l * 0.52))),
        invX: Boolean(raw.invX),
        invY: Boolean(raw.invY),
        desperdicio,
        aberturas,
        elementos,
        tramos,
        itemsPersonalizados: Array.isArray(raw.itemsPersonalizados) ? raw.itemsPersonalizados : []
    };
}

function crearSnapshotCroquis() {
    return JSON.stringify({
        estadoCroquis,
        materialesEditadosDesdeCatalogo
    });
}

function registrarHistorialCroquis(snapshotOpcional = null) {
    const snap = snapshotOpcional || crearSnapshotCroquis();
    if (historialCroquis.length > 0 && historialCroquis[historialCroquis.length - 1] === snap) {
        return;
    }
    historialCroquis.push(snap);
    if (historialCroquis.length > MAX_HISTORIAL_CROQUIS) {
        historialCroquis.shift();
    }
    actualizarBotonDeshacer();
}

function actualizarBotonDeshacer() {
    const btn = document.getElementById('btnDeshacerCroquis');
    if (!btn) return;
    const tiene = historialCroquis.length > 0;
    btn.disabled = !tiene;
    btn.style.opacity = tiene ? '1' : '0.45';
}

function deshacerCroquis() {
    if (historialCroquis.length === 0) return;
    const snapRaw = historialCroquis.pop();
    try {
        const parsed = JSON.parse(snapRaw);
        estadoCroquis = normalizarEstadoCroquis(parsed.estadoCroquis);
        materialesEditadosDesdeCatalogo = Array.isArray(parsed.materialesEditadosDesdeCatalogo)
            ? parsed.materialesEditadosDesdeCatalogo
            : null;

        if (elementoSeleccionadoId && !estadoCroquis.elementos.some(e => e.id === elementoSeleccionadoId)) {
            elementoSeleccionadoId = null;
        }
        if (tramoSeleccionadoId && !estadoCroquis.tramos.some(t => t.id === tramoSeleccionadoId)) {
            tramoSeleccionadoId = null;
        }
        if (aberturaSeleccionadaIndex !== null && !estadoCroquis.aberturas[aberturaSeleccionadaIndex]) {
            aberturaSeleccionadaIndex = null;
        }
        origenConexionId = null;

        actualizarBotonDeshacer();
        guardarEstadoLocal(true);
        renderizarTodoCroquis();
        mostrarToast('Deshecho', 'Se restauró el paso anterior del plano.');
    } catch (e) {
        console.warn('Error al deshacer:', e);
        actualizarBotonDeshacer();
    }
}

function aplicarPlantillaCroquis(tipo) {
    registrarHistorialCroquis();
    materialesEditadosDesdeCatalogo = null;
    if (typeof window !== 'undefined') window.materialesEditadosDesdeCatalogo = null;
    const tipoNorm = String(tipo || '').trim().toUpperCase();

    if (tipoNorm === 'VACIO') {
        estadoCroquis = {
            nombre: 'Ambiente Libre',
            forma: 'RECT',
            ancho: 4.00,
            largo: 3.50,
            alto: 2.60,
            anchoAla: 2.00,
            largoAla: 1.80,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [{ tipo: 'PUERTA', muro: 'SUR', offset: 0.40, ancho: 0.80, alto: 2.05, z: 0 }],
            elementos: [],
            tramos: [],
            itemsPersonalizados: []
        };
    } else if (tipoNorm === 'BANO') {
        estadoCroquis = {
            nombre: 'Baño Principal',
            forma: 'RECT',
            ancho: 2.20,
            largo: 1.80,
            alto: 2.60,
            anchoAla: 1.20,
            largoAla: 1.00,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [
                { tipo: 'PUERTA', muro: 'SUR', offset: 0.25, ancho: 0.70, alto: 2.05, z: 0 },
                { tipo: 'VENTANUCO', muro: 'NORTE', offset: 0.80, ancho: 0.60, alto: 0.40, z: 1.80 }
            ],
            elementos: [
                { id: 'el_b1', tipo: 'BOCA_TECHO', tag: 'B1', x: 1.10, y: 0.90, z: 2.60, muro: 'TECHO', circ: 'C1', nota: 'Luz general', fijado: false },
                { id: 'el_a1', tipo: 'APLIQUE', tag: 'AP1', x: 0.00, y: 0.90, z: 2.00, muro: 'OESTE', circ: 'C1', nota: 'Espejo vanitory', fijado: false },
                { id: 'el_ll1', tipo: 'TOMA_LLAVE_BANO', tag: 'TB1', x: 1.25, y: 1.80, z: 1.10, muro: 'SUR', circ: 'C1', nota: 'Llave + toma baño (verificar zona AEA 701)', fijado: false }
            ],
            tramos: [
                { id: 'tr_1', desde: 'el_b1', hasta: 'el_ll1', via: 'TECHO', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'ALIM_RET_1', circuito: 'C1', seccion: '2.5', curva: 0.14, fijado: false, nota: 'F+N+R+PE para toma + llave baño' },
                { id: 'tr_2', desde: 'el_b1', hasta: 'el_a1', via: 'TECHO', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'DERIV_LUM_1R_PE', circuito: 'C1', seccion: '1.5', curva: -0.14, fijado: false, nota: '' }
            ],
            itemsPersonalizados: []
        };
    } else if (tipoNorm === 'COCINA') {
        estadoCroquis = {
            nombre: 'Cocina - Comedor',
            forma: 'RECT',
            ancho: 4.50,
            largo: 3.40,
            alto: 2.60,
            anchoAla: 2.20,
            largoAla: 1.80,
            invX: false,
            invY: false,
            desperdicio: 10,
            aberturas: [
                { tipo: 'PUERTA', muro: 'SUR', offset: 0.45, ancho: 0.85, alto: 2.05, z: 0 },
                { tipo: 'VENTANA', muro: 'NORTE', offset: 1.50, ancho: 1.50, alto: 1.10, z: 1.10 }
            ],
            elementos: [
                { id: 'el_b1', tipo: 'BOCA_TECHO', tag: 'B1', x: 2.25, y: 1.70, z: 2.60, muro: 'TECHO', circ: 'C1', nota: 'Luz central', fijado: false },
                { id: 'el_ll1', tipo: 'LLAVE_1P', tag: 'LL1', x: 1.55, y: 3.40, z: 1.10, muro: 'SUR', circ: 'C1', nota: 'Ingreso', fijado: false },
                { id: 'el_t1', tipo: 'TOMA_DOBLE', tag: 'T1', x: 0.90, y: 0.00, z: 1.10, muro: 'NORTE', circ: 'C2', nota: 'Mesada izq.', fijado: false },
                { id: 'el_t2', tipo: 'TOMA_DOBLE', tag: 'T2', x: 3.60, y: 0.00, z: 1.10, muro: 'NORTE', circ: 'C2', nota: 'Mesada der.', fijado: false },
                { id: 'el_te1', tipo: 'TOMA_20A', tag: 'TE1', x: 4.50, y: 1.40, z: 0.60, muro: 'ESTE', circ: 'C3', nota: 'Horno / Microondas (circ. indep. TUE)', fijado: false }
            ],
            tramos: [
                { id: 'tr_1', desde: 'el_b1', hasta: 'el_ll1', via: 'TECHO', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'BAJADA_1P', circuito: 'C1', seccion: '1.5', curva: 0.14, fijado: false, nota: '' },
                { id: 'tr_2', desde: 'el_t1', hasta: 'el_t2', via: 'PARED', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'ALIM_TUG', circuito: 'C2', seccion: '2.5', curva: 0, fijado: false, nota: '' },
                { id: 'tr_3', desde: 'el_t2', hasta: 'el_te1', via: 'PARED', tipoCano: 'CORRUGADO', canoExistente: false, cablesExistentes: false, rol: 'ALIM_TUE', circuito: 'C3', seccion: '4', curva: 0, fijado: false, nota: 'Solo paso / independizar caño desde TS según AEA 770' }
            ],
            itemsPersonalizados: []
        };
    } else {
        estadoCroquis = crearPlantillaDormitorio();
    }

    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    elementoPendienteColocar = null;
    origenConexionId = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Plantilla cargada', `Se aplicó: ${estadoCroquis.nombre}.`);
}

function generarSiguienteTag(tipo) {
    const clave = normalizarTipoSimboloCroquis(tipo);
    const preset = PRESETS_ELEMENTOS[clave] || PRESETS_ELEMENTOS_FALLBACK[clave] || PRESETS_ELEMENTOS_FALLBACK.TOMA_10A;
    const base = preset.tagBase || 'P';
    const existentes = new Set((estadoCroquis.elementos || []).map(e => String(e.tag || '').toUpperCase()));
    let n = 1;
    while (existentes.has(`${base}${n}`.toUpperCase())) n++;
    return `${base}${n}`;
}

function redondear05(val) {
    return Math.round((parseFloat(val) || 0) * 20) / 20;
}

function redondearCm(val) {
    return Math.round((parseFloat(val) || 0) * 100) / 100;
}

function mostrarAlertaCorp(titulo, mensaje) {
    const t = document.getElementById('modalAlertaTitulo');
    const m = document.getElementById('modalAlertaMensaje');
    if (t) t.innerText = titulo;
    if (m) m.innerText = mensaje;
    document.getElementById('modalAlertaCorp')?.classList.remove('oculto');
}

function cerrarModalAlertaCorp() {
    document.getElementById('modalAlertaCorp')?.classList.add('oculto');
}

function mostrarToast(titulo, mensaje) {
    const toast = document.getElementById('toastCliente');
    if (!toast) return;
    const t = document.getElementById('toastTitle');
    const m = document.getElementById('toastMessage');
    if (t) t.innerText = titulo;
    if (m) m.innerText = mensaje;
    toast.classList.remove('oculto');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add('oculto'), 2800);
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeXml(str) {
    return String(str ?? '').replace(/[<>&'"]/g, c => ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        "'": '&apos;',
        '"': '&quot;'
    }[c]));
}

function escapeJs(str) {
    return String(str ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}