// ==========================================================================
// MÓDULO CROQUIS ELÉCTRICO DE AMBIENTE 3D Y CÓMPUTO 2.5D - VILLASER
// ==========================================================================
let db = null;
let uidSeguro = null;
let clienteDesdeAgenda = false;
let permiteGuardarNube = true;
let nombreBorradorActual = null;
let borradorPendienteEliminar = null;
let telefonoClienteActual = '';
let timerAutoGuardadoNube = null;

const STORAGE_KEY_CROQUIS = 'croquis_estado_actual';
const STORAGE_KEY_CLIENTE_GLOBAL = 'villaser_cliente_global';
const MAX_HISTORIAL_CROQUIS = 25;

const PRESETS_ELEMENTOS = {
    BOCA_TECHO:      { nombre: 'Boca de Centro (Techo)',       prefijo: 'B',  zDefault: 2.60, circ: 'C1', pared: false },
    APLIQUE:         { nombre: 'Aplique de Pared',             prefijo: 'AP', zDefault: 2.10, circ: 'C1', pared: true  },
    LLAVE_1P:        { nombre: 'Llave 1 Punto',                prefijo: 'LL', zDefault: 1.10, circ: 'C1', pared: true  },
    LLAVE_2P:        { nombre: 'Llave 2 Puntos',               prefijo: 'LL', zDefault: 1.10, circ: 'C1', pared: true  },
    LLAVE_3P:        { nombre: 'Llave 3 Puntos',               prefijo: 'LL', zDefault: 1.10, circ: 'C1', pared: true  },
    LLAVE_COMB:      { nombre: 'Llave Combinación',            prefijo: 'LC', zDefault: 1.10, circ: 'C1', pared: true  },
    TOMA_10A:        { nombre: 'Toma Simple 10A',              prefijo: 'T',  zDefault: 0.30, circ: 'C2', pared: true  },
    TOMA_DOBLE:      { nombre: 'Toma Doble 2×10A',             prefijo: 'T',  zDefault: 0.30, circ: 'C2', pared: true  },
    TOMA_20A:        { nombre: 'Toma Especial 20A',            prefijo: 'TE', zDefault: 1.10, circ: 'C3', pared: true  },
    TOMA_LLAVE_BANO: { nombre: 'Toma + Llave (Solo Baño)',     prefijo: 'TB', zDefault: 1.10, circ: 'C2', pared: true  },
    CODO_CANERIA:    { nombre: 'Codo / Curva Cañería Recta',   prefijo: 'CD', zDefault: 2.60, circ: 'C1', pared: false },
    TABLERO:         { nombre: 'Tablero Seccional',            prefijo: 'TS', zDefault: 1.50, circ: 'TS', pared: true  },
    CAJA_PASO:       { nombre: 'Caja de Paso / Deriv.',        prefijo: 'CP', zDefault: 2.20, circ: 'C1', pared: true  },
    ALIM_AMBIENTE:   { nombre: 'Acometida / Alim. Amb.',       prefijo: 'AL', zDefault: 2.40, circ: 'C1', pared: true  }
};

const ROLES_TRAMO_LABEL = {
    ALIM_IUG:        'Troncal Iluminación (F + N + PE)',
    ALIM_TUG:        'Troncal Tomas Gen. (F + N + PE)',
    ALIM_TUE:        'Troncal Especial (F + N + PE)',
    BAJADA_1P:       'Bajada 1 Punto (F + 1 Retorno)',
    BAJADA_2P:       'Bajada 2 Puntos (F + 2 Retornos)',
    BAJADA_3P:       'Bajada 3 Puntos (F + 3 Retornos)',
    DERIV_LUM_1R:    'Derivación Luminaria (N + 1 Retorno)',
    DERIV_LUM_1R_PE: 'Derivación Luminaria + PE (N + 1 Retorno + PE)',
    DERIV_LUM_2R:    'Paso a Luminarias (N + 2 Retornos)',
    DERIV_LUM_2R_PE: 'Paso a Luminarias + PE (N + 2 Retornos + PE)',
    ALIM_RET_1:      'Alimentación + Retorno (F + N + 1 Retorno + PE)',
    COMBINACION:     'Combinación (2 Puentes + Retorno)',
    BIFILAR:         'Alimentación Bipolo (F + N)',
    PERSONALIZADO:   'Configuración Libre por Hilos'
};

const CONFIG_DEFAULT_POR_ROL = {
    ALIM_IUG:        { seccion: '1.5', circuito: 'C1' },
    ALIM_TUG:        { seccion: '2.5', circuito: 'C2' },
    ALIM_TUE:        { seccion: '4',   circuito: 'C3' },
    BAJADA_1P:       { seccion: '1.5', circuito: 'C1' },
    BAJADA_2P:       { seccion: '1.5', circuito: 'C1' },
    BAJADA_3P:       { seccion: '1.5', circuito: 'C1' },
    DERIV_LUM_1R:    { seccion: '1.5', circuito: 'C1' },
    DERIV_LUM_1R_PE: { seccion: '1.5', circuito: 'C1' },
    DERIV_LUM_2R:    { seccion: '1.5', circuito: 'C1' },
    DERIV_LUM_2R_PE: { seccion: '1.5', circuito: 'C1' },
    ALIM_RET_1:      { seccion: '1.5', circuito: 'C1' },
    COMBINACION:     { seccion: '1.5', circuito: 'C1' },
    BIFILAR:         { seccion: '2.5', circuito: 'C2' }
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

function obtenerConductoresDeTramo(tr) {
    const rol = tr?.rol || 'ALIM_TUG';

    if (rol === 'PERSONALIZADO') {
        const h = tr?.hilos || { f: 0, n: 1, r: 1, pe: 0 };
        const f  = Math.max(0, Math.min(10, parseInt(h.f, 10)  || 0));
        const n  = Math.max(0, Math.min(10, parseInt(h.n, 10)  || 0));
        const r  = Math.max(0, Math.min(10, parseInt(h.r, 10)  || 0));
        const pe = Math.max(0, Math.min(10, parseInt(h.pe, 10) || 0));

        const partes = [];
        if (f > 0)  partes.push(`${f}F`);
        if (n > 0)  partes.push(`${n}N`);
        if (r > 0)  partes.push(`${r}R`);
        if (pe > 0) partes.push(`${pe}PE`);

        return {
            f,
            n,
            r,
            pe,
            resumenCorto: partes.length > 0 ? partes.join('+') : 'Sin hilos'
        };
    }

    const mapa = {
        ALIM_IUG:        { f: 1, n: 1, r: 0, pe: 1, resumenCorto: 'F+N+PE' },
        ALIM_TUG:        { f: 1, n: 1, r: 0, pe: 1, resumenCorto: 'F+N+PE' },
        ALIM_TUE:        { f: 1, n: 1, r: 0, pe: 1, resumenCorto: 'F+N+PE' },
        BAJADA_1P:       { f: 1, n: 0, r: 1, pe: 0, resumenCorto: 'F+1R' },
        BAJADA_2P:       { f: 1, n: 0, r: 2, pe: 0, resumenCorto: 'F+2R' },
        BAJADA_3P:       { f: 1, n: 0, r: 3, pe: 0, resumenCorto: 'F+3R' },
        DERIV_LUM_1R:    { f: 0, n: 1, r: 1, pe: 0, resumenCorto: 'N+1R' },
        DERIV_LUM_1R_PE: { f: 0, n: 1, r: 1, pe: 1, resumenCorto: 'N+1R+PE' },
        DERIV_LUM_2R:    { f: 0, n: 1, r: 2, pe: 0, resumenCorto: 'N+2R' },
        DERIV_LUM_2R_PE: { f: 0, n: 1, r: 2, pe: 1, resumenCorto: 'N+2R+PE' },
        ALIM_RET_1:      { f: 1, n: 1, r: 1, pe: 1, resumenCorto: 'F+N+1R+PE' },
        COMBINACION:     { f: 0, n: 0, r: 3, pe: 0, resumenCorto: '2P+R' },
        BIFILAR:         { f: 1, n: 1, r: 0, pe: 0, resumenCorto: 'F+N' }
    };

    return mapa[rol] || { f: 1, n: 1, r: 0, pe: 1, resumenCorto: 'F+N+PE' };
}


// ==========================================================================
// MOTOR GEOMÉTRICO DE AMBIENTES (RECTANGULAR Y EN FORMA DE L)
// ==========================================================================
function obtenerGeometriaPoligonoAmbiente(cfg = estadoCroquis) {
    const W = Math.max(1, parseFloat(cfg?.ancho) || 3.50);
    const L = Math.max(1, parseFloat(cfg?.largo) || 3.20);
    const forma = cfg?.forma === 'L' ? 'L' : 'RECT';

    if (forma === 'RECT') {
        const vertices = [
            { x: 0, y: 0 },
            { x: W, y: 0 },
            { x: W, y: L },
            { x: 0, y: L }
        ];
        const muros = [
            { id: 'NORTE', nombre: 'Pared Superior (Norte)',  x1: 0, y1: 0, x2: W, y2: 0, nx: 0,  ny: 1,  rot: 0,   longitud: W },
            { id: 'ESTE',  nombre: 'Pared Derecha (Este)',    x1: W, y1: 0, x2: W, y2: L, nx: -1, ny: 0,  rot: 90,  longitud: L },
            { id: 'SUR',   nombre: 'Pared Inferior (Sur)',    x1: W, y1: L, x2: 0, y2: L, nx: 0,  ny: -1, rot: 180, longitud: W },
            { id: 'OESTE', nombre: 'Pared Izquierda (Oeste)', x1: 0, y1: L, x2: 0, y2: 0, nx: 1,  ny: 0,  rot: 270, longitud: L }
        ];
        return { forma: 'RECT', W, L, w2: W, l2: L, invX: false, invY: false, vertices, muros, hueco: null };
    }

    const w2 = Math.max(0.60, Math.min(+(W - 0.50).toFixed(2), parseFloat(cfg?.anchoAla) || +(W * 0.5).toFixed(2)));
    const l2 = Math.max(0.60, Math.min(+(L - 0.50).toFixed(2), parseFloat(cfg?.largoAla) || +(L * 0.5).toFixed(2)));
    const invX = Boolean(cfg?.invX);
    const invY = Boolean(cfg?.invY);

    let vertices = [];
    let hueco = null;

    if (!invX && !invY) {
        // L estándar: brazo vertical a la izquierda, brazo horizontal abajo (hueco arriba-derecha)
        vertices = [
            { x: 0,  y: 0 },
            { x: w2, y: 0 },
            { x: w2, y: +(L - l2).toFixed(2) },
            { x: W,  y: +(L - l2).toFixed(2) },
            { x: W,  y: L },
            { x: 0,  y: L }
        ];
        hueco = { x1: w2, y1: 0, x2: W, y2: +(L - l2).toFixed(2) };
    } else if (invX && !invY) {
        // Invertida Izq <-> Der: brazo vertical a la derecha, brazo horizontal abajo (hueco arriba-izquierda)
        vertices = [
            { x: +(W - w2).toFixed(2), y: 0 },
            { x: W,                    y: 0 },
            { x: W,                    y: L },
            { x: 0,                    y: L },
            { x: 0,                    y: +(L - l2).toFixed(2) },
            { x: +(W - w2).toFixed(2), y: +(L - l2).toFixed(2) }
        ];
        hueco = { x1: 0, y1: 0, x2: +(W - w2).toFixed(2), y2: +(L - l2).toFixed(2) };
    } else if (!invX && invY) {
        // Invertida Arriba <-> Abajo: brazo vertical a la izquierda, brazo horizontal arriba (hueco abajo-derecha)
        vertices = [
            { x: 0,  y: 0 },
            { x: W,  y: 0 },
            { x: W,  y: l2 },
            { x: w2, y: l2 },
            { x: w2, y: L },
            { x: 0,  y: L }
        ];
        hueco = { x1: w2, y1: l2, x2: W, y2: L };
    } else {
        // Invertida en ambos ejes: brazo vertical a la derecha, brazo horizontal arriba (hueco abajo-izquierda)
        vertices = [
            { x: 0,                    y: 0 },
            { x: W,                    y: 0 },
            { x: W,                    y: L },
            { x: +(W - w2).toFixed(2), y: L },
            { x: +(W - w2).toFixed(2), y: l2 },
            { x: 0,                    y: l2 }
        ];
        hueco = { x1: 0, y1: l2, x2: +(W - w2).toFixed(2), y2: L };
    }

    const muros = vertices.map((v1, i) => {
        const v2 = vertices[(i + 1) % vertices.length];
        const dx = v2.x - v1.x;
        const dy = v2.y - v1.y;
        const longitud = Math.hypot(dx, dy);
        const esHoriz = Math.abs(dy) < 0.001;

        let nx = 0, ny = 0, rot = 0;
        if (esHoriz) {
            if (dx > 0) { nx = 0; ny = 1; rot = 0; }
            else        { nx = 0; ny = -1; rot = 180; }
        } else {
            if (dy > 0) { nx = -1; ny = 0; rot = 90; }
            else        { nx = 1;  ny = 0; rot = 270; }
        }

        let id = `M${i + 1}`;
        let nombre = `Pared ${i + 1}`;
        if (esHoriz && Math.abs(v1.y - 0) < 0.001) {
            id = 'NORTE'; nombre = 'Pared Superior (Norte)';
        } else if (esHoriz && Math.abs(v1.y - L) < 0.001) {
            id = 'SUR'; nombre = 'Pared Inferior (Sur)';
        } else if (!esHoriz && Math.abs(v1.x - 0) < 0.001) {
            id = 'OESTE'; nombre = 'Pared Izquierda (Oeste)';
        } else if (!esHoriz && Math.abs(v1.x - W) < 0.001) {
            id = 'ESTE'; nombre = 'Pared Derecha (Este)';
        } else if (esHoriz) {
            id = 'QUIEBRE_H'; nombre = 'Pared Quiebre Horizontal';
        } else {
            id = 'QUIEBRE_V'; nombre = 'Pared Quiebre Vertical';
        }

        return { id, nombre, x1: v1.x, y1: v1.y, x2: v2.x, y2: v2.y, nx, ny, rot, longitud };
    });

    return { forma: 'L', W, L, w2, l2, invX, invY, vertices, muros, hueco };
}

function calcularSuperficieAmbiente(cfg = estadoCroquis) {
    const pol = obtenerGeometriaPoligonoAmbiente(cfg);
    if (pol.forma === 'RECT') return pol.W * pol.L;
    const areaHueco = (pol.W - pol.w2) * (pol.L - pol.l2);
    return Math.max(0.5, (pol.W * pol.L) - areaHueco);
}

function clampPuntoEnAmbiente(x, y, precision = 0.05, cfg = estadoCroquis) {
    const pol = obtenerGeometriaPoligonoAmbiente(cfg);
    const ajustar = precision === 0.01 ? redondearCm : redondear05;
    let cx = Math.max(0, Math.min(pol.W, x));
    let cy = Math.max(0, Math.min(pol.L, y));

    if (pol.forma === 'L' && pol.hueco) {
        const h = pol.hueco;
        const eps = 0.001;
        if (cx > h.x1 + eps && cx < h.x2 - eps && cy > h.y1 + eps && cy < h.y2 - eps) {
            const bordeX = pol.invX ? h.x2 : h.x1;
            const bordeY = pol.invY ? h.y1 : h.y2;
            if (Math.abs(cx - bordeX) <= Math.abs(cy - bordeY)) {
                cx = bordeX;
            } else {
                cy = bordeY;
            }
        }
    }
    return { x: ajustar(cx), y: ajustar(cy) };
            }

function ajustarAParedCercana(x, y, precision = 0.05, cfg = estadoCroquis) {
    const pol = obtenerGeometriaPoligonoAmbiente(cfg);
    const ajustar = precision === 0.01 ? redondearCm : redondear05;

    let mejorMuro = pol.muros[0];
    let mejorDistSq = Infinity;
    let mejorPx = mejorMuro.x1;
    let mejorPy = mejorMuro.y1;

    pol.muros.forEach(m => {
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq <= 0) return;

        const tRaw = ((x - m.x1) * dx + (y - m.y1) * dy) / lenSq;
        const t = Math.max(0, Math.min(1, tRaw));
        const px = m.x1 + t * dx;
        const py = m.y1 + t * dy;
        const distSq = (x - px) * (x - px) + (y - py) * (y - py);

        if (distSq < mejorDistSq) {
            mejorDistSq = distSq;
            mejorMuro = m;
            mejorPx = px;
            mejorPy = py;
        }
    });

    const esHoriz = Math.abs(mejorMuro.y2 - mejorMuro.y1) < 0.001;
    let finalX;
    let finalY;

    if (esHoriz) {
        const minX = Math.min(mejorMuro.x1, mejorMuro.x2);
        const maxX = Math.max(mejorMuro.x1, mejorMuro.x2);
        finalX = Math.max(minX, Math.min(maxX, ajustar(mejorPx)));
        finalY = redondearCm(mejorMuro.y1);
    } else {
        const minY = Math.min(mejorMuro.y1, mejorMuro.y2);
        const maxY = Math.max(mejorMuro.y1, mejorMuro.y2);
        finalX = redondearCm(mejorMuro.x1);
        finalY = Math.max(minY, Math.min(maxY, ajustar(mejorPy)));
    }

    return {
        x: finalX,
        y: finalY,
        muro: mejorMuro.id,
        rot: mejorMuro.rot
    };
}

function crearPlantillaDormitorio() {
    return {
        nombre: 'Dormitorio Principal',
        ancho: 3.50,
        largo: 3.20,
        alto: 2.60,
        desperdicio: 10,
        canoDiam: '3/4" (Ø 20mm)',
        aberturas: [
            { id: 'ab1', tipo: 'PUERTA',  pared: 'SUR',   offset: 0.25, ancho: 0.80 },
            { id: 'ab2', tipo: 'VENTANA', pared: 'NORTE', offset: 1.15, ancho: 1.20 }
        ],
        elementos: [
            { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.75, y: 1.60, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: 'Centro luminaria' },
            { id: 'el2', tag: 'LL1', tipo: 'LLAVE_1P',   x: 1.20, y: 3.20, z: 1.10, muro: 'SUR',   rot: 180, circ: 'C1', nota: 'Junto a puerta' },
            { id: 'el3', tag: 'T1',  tipo: 'TOMA_10A',   x: 0.00, y: 1.20, z: 0.30, muro: 'OESTE', rot: 270, circ: 'C2', nota: 'Mesa de luz izq.' },
            { id: 'el4', tag: 'T2',  tipo: 'TOMA_DOBLE', x: 3.50, y: 1.20, z: 0.30, muro: 'ESTE',  rot: 90,  circ: 'C2', nota: 'Mesa de luz der.' },
            { id: 'el5', tag: 'T3',  tipo: 'TOMA_10A',   x: 1.75, y: 0.00, z: 1.10, muro: 'NORTE', rot: 0,   circ: 'C2', nota: 'TV / Multimedia' }
        ],
        tramos: [
            { id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO',      rol: 'BAJADA_1P', circuito: 'C1', seccion: '1.5', nota: '' },
            { id: 'tr2', desde: 'el3', hasta: 'el4', via: 'CONTRAPISO', rol: 'ALIM_TUG',  circuito: 'C2', seccion: '2.5', nota: '' },
            { id: 'tr3', desde: 'el4', hasta: 'el5', via: 'PARED',      rol: 'ALIM_TUG',  circuito: 'C2', seccion: '2.5', nota: '' }
        ]
    };
}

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
let arrastreSnapshotPendiente = null;
let arrastreMovio = false;
let ignorarClickLienzo = false;
let zoomCanvas = 1;
let escalaPreviewActual = 1;
let panX = 0;
let panY = 0;
let paneandoLienzo = false;
let panInicioX = 0;
let panInicioY = 0;
let ribbonTabActiva = null;
let panelesFijados = (() => {
    try {
        const raw = JSON.parse(localStorage.getItem('croq_pinned_panels') || '[]');
        return Array.isArray(raw) ? raw.filter(p => p === 'ambiente' || p === 'puntos') : [];
    } catch (e) {
        return [];
    }
})();

let modoFoco = false;
let pasoJoystick = 0.05; // Paso por defecto: 5 cm (0.05 m)
let indiceAberturaEditando = null;
let aberturaSeleccionadaIndex = null;
let arrastrandoAberturaIndex = null;
let pasoMedidaAbertura = 0.10;
let timerRepeatMedidaAb = null;
let intervalRepeatMedidaAb = null;
let materialesEditadosDesdeCatalogo = null;

// ==========================================================================
// INICIALIZACIÓN Y SINCRONIZACIÓN DE ESTADO
// ==========================================================================
function arrancarModuloCroquis() {
    try {
        if (typeof firebase !== 'undefined') {
            if (!firebase.apps.length && typeof firebaseConfig !== 'undefined') {
                firebase.initializeApp(firebaseConfig);
            }
            if (firebase.apps && firebase.apps.length > 0) {
                db = firebase.firestore();
                if (typeof firebase.auth === 'function') {
                    const userActual = firebase.auth().currentUser;
                    if (userActual) {
                        uidSeguro = userActual.uid;
                        actualizarBadgeNube();
                        verificarBorradorPendienteDesdeAgenda();
                        cargarPerfilProfesionalCroquis(userActual);
                    }
                    firebase.auth().onAuthStateChanged(user => {
                        if (user) {
                            uidSeguro = user.uid;
                            actualizarBadgeNube();
                            verificarBorradorPendienteDesdeAgenda();
                            cargarPerfilProfesionalCroquis(user);
                        } else {
                            uidSeguro = null;
                            actualizarBadgeNube();
                        }
                    });
                }
            }
        }
    } catch (e) {
        console.warn('Aviso Firebase Croquis:', e);
    }

    generarMenuInferiorLocal();
    inicializarRibbonCroquis();
    inicializarZoomTactilPlano();
    inicializarControlesDesktopCroquis();
    sincronizarControlesModoInteraccion();
    sincronizarLayoutDispositivo();
    window.addEventListener('resize', sincronizarLayoutDispositivo);
    cargarEstadoInicial();
    actualizarPDFHeaders();
    inicializarBlindajeModalesCroquis();
}

function inicializarBlindajeModalesCroquis() {
    // Orden ascendente para que el orden en document.body acompañe la jerarquía z-index
    const idsModales = [
        'modalListaCroquis',
        'modalAgenda',
        'modalVistaPrevia',
        'modalDescargarPDF',
        'modalAlertaCorp'
    ];

    idsModales.forEach(id => {
        const encontrados = document.querySelectorAll(`#${id}`);
        if (encontrados.length > 1) {
            console.error(`[Croquis] ID duplicado crítico: existen ${encontrados.length} elementos con id="${id}" en croquis/index.html.`);
        }

        const modal = encontrados[0];
        if (!modal || modal.dataset.croqModalBlindado === '1') return;
        modal.dataset.croqModalBlindado = '1';

        // Patrón Portal: saca el modal de cualquier contenedor con transform/.gpu-accel/overflow:hidden
        if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }

        const sincronizarEstado = () => {
            if (!modal.classList.contains('oculto')) {
                if (modal.style.pointerEvents === 'none') {
                    modal.style.pointerEvents = '';
                }
                const activo = document.activeElement;
                if (activo && !modal.contains(activo) && typeof activo.blur === 'function') {
                    activo.blur();
                }
            }
        };

        const observer = new MutationObserver(sincronizarEstado);
        observer.observe(modal, { attributes: true, attributeFilter: ['class', 'style'] });
        sincronizarEstado();
    });

    const modalAgenda = document.getElementById('modalAgenda');
    if (modalAgenda && modalAgenda.dataset.croqBackdropBound !== '1') {
        modalAgenda.dataset.croqBackdropBound = '1';
        modalAgenda.addEventListener('click', (e) => {
            if (e.target === modalAgenda && typeof cerrarModalAgendaGlobal === 'function') {
                cerrarModalAgendaGlobal();
            }
        });
    }

    const modalPdf = document.getElementById('modalDescargarPDF');
    if (modalPdf && modalPdf.dataset.croqBackdropBound !== '1') {
        modalPdf.dataset.croqBackdropBound = '1';
        modalPdf.addEventListener('click', (e) => {
            const btnDesc = document.getElementById('btnConfirmarDescargaPDF');
            if (e.target === modalPdf && (!btnDesc || !btnDesc.disabled) && typeof cerrarModalPDF === 'function') {
                cerrarModalPDF();
            }
        });
    }
}

function cargarPerfilProfesionalCroquis(user) {
    if (!user || !db) return;
    if (user.email && !localStorage.getItem('villaser_conf_email')) {
        localStorage.setItem('villaser_conf_email', user.email);
    }

    db.collection('perfiles').doc(user.uid).get()
        .then(doc => {
            if (!doc.exists) return;
            const p = doc.data() || {};
            if (p.nombre || p.empresa) localStorage.setItem('villaser_conf_nombre', p.empresa || p.nombre);
            if (p.telefono) localStorage.setItem('villaser_conf_telefono', p.telefono);
            if (p.slogan) localStorage.setItem('villaser_conf_slogan', p.slogan);
            if (p.logo && String(p.logo).startsWith('data:image')) localStorage.setItem('villaser_conf_logo', p.logo);
            if (p.cuit) localStorage.setItem('villaser_conf_cuit', p.cuit);
            if (p.matricula) localStorage.setItem('villaser_conf_matricula', p.matricula);
            if (p.email || user.email) localStorage.setItem('villaser_conf_email', p.email || user.email);
            actualizarPDFHeaders();
        })
        .catch(() => {});
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancarModuloCroquis);
} else {
    arrancarModuloCroquis();
}

function generarMenuInferiorLocal() {
    const footer = document.getElementById('corpFooterMenu');
    if (!footer) return;
    footer.innerHTML = '';

    const modulos = [
        { nombre: 'Inicio',       icon: 'fa-house',               url: '../index.html' },
        { nombre: 'Presupuestos', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html' },
        { nombre: 'Materiales',   icon: 'fa-boxes-stacked',       url: '../materiales/index.html' },
        { nombre: 'Informes',     icon: 'fa-clipboard-check',     url: '../informes/index.html' },
        { nombre: 'Potencia',     icon: 'fa-bolt',                url: '../potencia/index.html' },
        { nombre: 'Unifilar',     icon: 'fa-diagram-project',     url: '../unifilar/index.html' },
        { nombre: 'Topográfico',  icon: 'fa-table-cells',         url: '../topografico/index.html' },
        { nombre: 'Croquis',      icon: 'fa-compass-drafting',    url: '#', active: true },
        { nombre: 'Agenda',       icon: 'fa-address-book',        url: '../agenda/index.html' },
        { nombre: 'Mano de Obra', icon: 'fa-hand-holding-dollar', url: '../costos/index.html' },
        { nombre: 'Calculadora',  icon: 'fa-calculator',          url: '../leyescalc/index.html' },
        { nombre: 'Proveedores',  icon: 'fa-truck-fast',          url: '../proveedores/index.html' },
        { nombre: 'Catalogos',    icon: 'fa-book-open',           url: '../catalogos/index.html' }
    ];

    modulos.forEach(mod => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `corp-nav-item ${mod.active ? 'active' : ''}`;
        btn.innerHTML = `<i class="fa-solid ${mod.icon}"></i><span>${mod.nombre}</span>`;
        btn.onclick = () => {
            if (!mod.active) window.location.replace(mod.url);
        };
        footer.appendChild(btn);
    });

    requestAnimationFrame(() => {
        const btnActivo = footer.querySelector('.corp-nav-item.active');
        if (btnActivo) {
            const footerRect = footer.getBoundingClientRect();
            const btnRect = btnActivo.getBoundingClientRect();
            footer.scrollLeft += (btnRect.left - footerRect.left) - (footerRect.width / 2) + (btnRect.width / 2);
        }
    });
}

function normalizarTramo(tr, elementosRef = []) {
    const rol = tr?.rol || 'ALIM_TUG';
    const defRol = CONFIG_DEFAULT_POR_ROL[rol] || { seccion: '2.5', circuito: 'C2' };
    const a = elementosRef.find(e => e.id === tr?.desde);
    const b = elementosRef.find(e => e.id === tr?.hasta);
    const viaNorm = tr?.via || inferirViaTramo(a, b);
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
    const elementos = Array.isArray(raw.elementos) ? raw.elementos : [];
    const tramos = Array.isArray(raw.tramos) ? raw.tramos.map(t => normalizarTramo(t, elementos)) : [];
    const ancho = Math.max(1, parseFloat(raw.ancho) || base.ancho);
    const largo = Math.max(1, parseFloat(raw.largo) || base.largo);
    const forma = raw.forma === 'L' ? 'L' : 'RECT';

    return {
        nombre: String(raw.nombre || base.nombre),
        forma,
        ancho,
        largo,
        anchoAla: Math.max(0.60, Math.min(+(ancho - 0.50).toFixed(2), parseFloat(raw.anchoAla) || +(ancho * 0.5).toFixed(2))),
        largoAla: Math.max(0.60, Math.min(+(largo - 0.50).toFixed(2), parseFloat(raw.largoAla) || +(largo * 0.5).toFixed(2))),
        invX: Boolean(raw.invX),
        invY: Boolean(raw.invY),
        alto: Math.max(2, parseFloat(raw.alto) || base.alto),
        desperdicio: raw.desperdicio !== undefined ? parseFloat(raw.desperdicio) : 10,
        canoDiam: raw.canoDiam || base.canoDiam,
        aberturas: Array.isArray(raw.aberturas) ? raw.aberturas : [],
        elementos,
        tramos
    };
}

function cargarEstadoInicial() {
    let tieneEstadoGuardado = false;

    if (verificarRetornoDesdeMateriales()) {
        return;
    }

    try {
        const savedRaw = localStorage.getItem(STORAGE_KEY_CROQUIS);
        if (savedRaw) {
            const parsed = JSON.parse(savedRaw);
            if (parsed && parsed.estadoCroquis) {
                estadoCroquis = normalizarEstadoCroquis(parsed.estadoCroquis);
                const inpNombre = document.getElementById('cliNombre');
                const inpDir = document.getElementById('cliDireccion');
                const inpProy = document.getElementById('cliProyecto');
                const inpObs = document.getElementById('obsGenerales');

                if (inpNombre && parsed.cliNombre) inpNombre.value = parsed.cliNombre;
                if (inpDir && parsed.cliDireccion) inpDir.value = parsed.cliDireccion;
                if (inpProy && parsed.cliProyecto) inpProy.value = parsed.cliProyecto;
                if (inpObs && parsed.obsGenerales) inpObs.value = parsed.obsGenerales;

                clienteDesdeAgenda = Boolean(parsed.clienteDesdeAgenda);
                permiteGuardarNube = parsed.permiteGuardarNube !== false;
                nombreBorradorActual = parsed.nombreBorradorActual || null;
                telefonoClienteActual = parsed.telefonoClienteActual || '';

                if (Array.isArray(parsed.materialesEditadosDesdeCatalogo) && parsed.materialesEditadosDesdeCatalogo.length > 0) {
                    materialesEditadosDesdeCatalogo = parsed.materialesEditadosDesdeCatalogo;
                }
                tieneEstadoGuardado = true;
            }
        }
    } catch (e) {
        console.warn('Error cargando estado local de croquis:', e);
    }

    if (!tieneEstadoGuardado) {
        try {
            const rawGlobal = localStorage.getItem(STORAGE_KEY_CLIENTE_GLOBAL);
            if (rawGlobal) {
                const cli = JSON.parse(rawGlobal);
                const inpNombre = document.getElementById('cliNombre');
                if (cli && cli.nombre && inpNombre && !inpNombre.value.trim()) {
                    inpNombre.value = cli.nombre || '';
                    const inpDir = document.getElementById('cliDireccion');
                    const inpProy = document.getElementById('cliProyecto');
                    if (inpDir) inpDir.value = cli.direccion || cli.dir || '';
                    if (inpProy) inpProy.value = cli.proyecto || '';
                    telefonoClienteActual = cli.telefono || cli.tel || '';
                    clienteDesdeAgenda = true;
                    permiteGuardarNube = true;
                }
            }
        } catch (e) {
            console.warn('Error leyendo cliente global en croquis:', e);
        }
    }

    const nombreActual = document.getElementById('cliNombre')?.value.trim() || '';
    if (tieneEstadoGuardado && nombreActual) {
        avanzarPasoTrabajo(true);
        return;
    }

    renderizarTodoCroquis();
}

function guardarEstadoLocal(dispararNube = false) {
    try {
        const payload = {
            cliNombre: document.getElementById('cliNombre')?.value.trim() || '',
            cliDireccion: document.getElementById('cliDireccion')?.value.trim() || '',
            cliProyecto: document.getElementById('cliProyecto')?.value.trim() || '',
            obsGenerales: document.getElementById('obsGenerales')?.value || '',
            clienteDesdeAgenda,
            permiteGuardarNube,
            nombreBorradorActual,
            telefonoClienteActual,
            materialesEditadosDesdeCatalogo,
            estadoCroquis
        };
        localStorage.setItem(STORAGE_KEY_CROQUIS, JSON.stringify(payload));
    } catch (e) {
        console.warn('Error guardando estado local:', e);
    }

    if (dispararNube && permiteGuardarNube && clienteDesdeAgenda && nombreBorradorActual) {
        clearTimeout(timerAutoGuardadoNube);
        timerAutoGuardadoNube = setTimeout(() => {
            ejecutarGuardarNube(nombreBorradorActual, false);
        }, 2500);
    }
}

function verificarBorradorPendienteDesdeAgenda() {
    const pendRaw = localStorage.getItem('villaser_abrir_borrador_pendiente');
    if (!pendRaw) return;
    try {
        const pend = JSON.parse(pendRaw);
        if (pend && pend.modulo === 'croquis' && pend.id) {
            localStorage.removeItem('villaser_abrir_borrador_pendiente');
            cargarBorradorCroquis(pend.id);
        }
    } catch (e) {}
}

// ==========================================================================
// HISTORIAL DE DESHACER (UNDO)
// ==========================================================================
function crearSnapshotCroquis() {
    return JSON.stringify({
        estadoCroquis,
        materialesEditadosDesdeCatalogo
    });
}

function registrarHistorialCroquis(snapshotPrevia = null) {
    const snap = snapshotPrevia || crearSnapshotCroquis();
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
    if (btn) {
        btn.disabled = historialCroquis.length === 0;
    }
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


// ==========================================================================
// ALTERNAR VISTA 3D CUBO / PLANTA 2D (DESDE ARRIBA)
// ==========================================================================
function alternarModoVista3D() {
    modoVista3D = !modoVista3D;
    actualizarBotonVista3D();
    renderizarTodoCroquis();
}

function actualizarBotonVista3D() {
    const btn = document.getElementById('btnToggleVista3D');
    if (!btn) return;
    btn.classList.toggle('primary-action', modoVista3D);
    btn.innerHTML = modoVista3D
        ? '<i class="fa-solid fa-cube"></i><span class="croq-tool-label"> 3D Cubo</span>'
        : '<i class="fa-solid fa-vector-square"></i><span class="croq-tool-label"> Planta 2D</span>';
}

function factorEscalaPerspectiva3D(z) {
    const alto = Math.max(2, estadoCroquis.alto || 2.60);
    const ratio = Math.max(0, Math.min(1, (z ?? 0) / alto));
    return 0.70 + 0.30 * ratio;
}

function proyectarPunto3D(x, y, z, geom) {
    const basePx = geom.ox + x * geom.scale;
    const basePy = geom.oy + y * geom.scale;
    if (!modoVista3D) {
        return { px: basePx, py: basePy };
    }
    const cx = geom.ox + geom.roomW / 2;
    const cy = geom.oy + geom.roomH / 2;
    const f = factorEscalaPerspectiva3D(z);
    return {
        px: cx + (basePx - cx) * f,
        py: cy + (basePy - cy) * f
    };
}

// ==========================================================================
// FLUJO PASO 1 -> PASO 2 Y AGENDA
// ==========================================================================
function seleccionarContacto(nombre, dir, tel = '') {
    const inputNombre = document.getElementById('cliNombre');
    const inputDir = document.getElementById('cliDireccion');
    const inputProy = document.getElementById('cliProyecto');

    if (inputNombre) inputNombre.value = nombre || '';
    if (inputDir) inputDir.value = dir || '';

    telefonoClienteActual = tel || '';
    clienteDesdeAgenda = true;
    permiteGuardarNube = true;

    try {
        localStorage.setItem(STORAGE_KEY_CLIENTE_GLOBAL, JSON.stringify({
            nombre: nombre || '',
            direccion: dir || '',
            proyecto: inputProy ? inputProy.value.trim() : '',
            telefono: telefonoClienteActual
        }));
    } catch (e) {
        console.warn('No se pudo guardar cliente global:', e);
    }

    if (typeof cerrarModalAgendaGlobal === 'function') {
        cerrarModalAgendaGlobal();
    } else {
        const modalAg = document.getElementById('modalAgenda');
        if (modalAg) modalAg.classList.add('oculto');
    }

    if (typeof actualizarBadgeNube === 'function') actualizarBadgeNube();
    if (typeof guardarEstadoLocal === 'function') guardarEstadoLocal(false);
    if (typeof mostrarToast === 'function') {
        mostrarToast('Cliente Seleccionado', 'Vinculado con Agenda para respaldo en nube.');
    }
}

function marcarClienteManual() {
    clienteDesdeAgenda = false;
    permiteGuardarNube = false;
}

function iniciarCroquis() {
    const nombre = document.getElementById('cliNombre').value.trim();
    if (!nombre) {
        mostrarAlertaCorp('Datos Incompletos', 'Por favor, ingresá al menos el Nombre del Cliente.');
        return;
    }

    if (!clienteDesdeAgenda) {
        document.getElementById('modalAgendarCliente').classList.remove('oculto');
        return;
    }

    avanzarPasoTrabajo(false);
}

function accionAgendarCliente() {
    const nombre = encodeURIComponent(document.getElementById('cliNombre').value.trim());
    const dir = encodeURIComponent(document.getElementById('cliDireccion').value.trim());
    window.location.href = `../agenda/index.html?nombre=${nombre}&dir=${dir}`;
}

function opcionBuscarAgenda() {
    document.getElementById('modalAgendarCliente').classList.add('oculto');
    if (typeof abrirModalAgendaGlobal === 'function') abrirModalAgendaGlobal();
}

function opcionContinuarSinAgenda() {
    document.getElementById('modalAgendarCliente').classList.add('oculto');
    document.getElementById('modalConfirmarSinAgenda').classList.remove('oculto');
}

function cerrarModalConfirmarSinAgenda() {
    document.getElementById('modalConfirmarSinAgenda').classList.add('oculto');
}

function ejecutarContinuarSinAgenda() {
    cerrarModalConfirmarSinAgenda();
    permiteGuardarNube = false;
    avanzarPasoTrabajo(false);
}

function avanzarPasoTrabajo(silencioso = false) {
    document.getElementById('step-cliente').classList.add('oculto');
    document.getElementById('step-trabajo').classList.remove('oculto');

    const dock = document.getElementById('dockCroquisFlotante');
    if (dock) dock.classList.remove('oculto');

    sincronizarLayoutDispositivo();
    actualizarBadgeNube();
    actualizarBotonDeshacer();
    renderizarTodoCroquis();
    if (!silencioso) guardarEstadoLocal(false);
}

function volverAEditarCliente() {
    cerrarCajonCroquis();
    modoFoco = false;
    const dock = document.getElementById('dockCroquisFlotante');
    if (dock) dock.classList.add('oculto');

    document.getElementById('step-trabajo').classList.add('oculto');
    document.getElementById('step-cliente').classList.remove('oculto');
    sincronizarLayoutDispositivo();

    const btnIniciar = document.getElementById('btnIniciarCroquis');
    if (btnIniciar) {
        btnIniciar.innerHTML = `<i class="fa-solid fa-arrow-right"></i> Volver al Plano (${estadoCroquis.elementos.length} cajas)`;
    }
}

function actualizarBadgeNube() {
    const badge = document.getElementById('ui-cloud-badge');
    if (!badge) return;
    if (!permiteGuardarNube || !clienteDesdeAgenda) {
        badge.className = 'pres-cloud-pill local';
        badge.innerHTML = '<i class="fa-solid fa-mobile-screen"></i> Modo Local';
    } else if (nombreBorradorActual) {
        badge.className = 'pres-cloud-pill synced';
        badge.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Sincronizado';
    } else {
        badge.className = 'pres-cloud-pill ready';
        badge.innerHTML = '<i class="fa-solid fa-cloud"></i> Nube Lista';
    }
}

// ==========================================================================
// CAJÓN FULLSCREEN (TRAMOS 2.5D, CÓMPUTO Y EXPORTACIÓN)
// ==========================================================================
function cerrarCajonCroquis() {
    const modal = document.getElementById('modalListaCroquis');
    if (modal) modal.classList.add('oculto');

    const vp = document.getElementById('modalVistaPrevia');
    if (!vp || vp.classList.contains('oculto')) {
        document.body.style.overflow = '';
    }
}

function restaurarComputoDesdePlano() {
    registrarHistorialCroquis();
    materialesEditadosDesdeCatalogo = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Cómputo Recalculado', 'Se restauró el cálculo geométrico 2.5D desde el plano.');
}

// ==========================================================================
// PLANTILLAS RÁPIDAS E IMPORTACIÓN DESDE MÓDULO POTENCIA
// ==========================================================================
function aplicarPlantillaCroquis(tipo) {
    registrarHistorialCroquis();
    materialesEditadosDesdeCatalogo = null;
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    origenConexionId = null;

    if (tipo === 'dormitorio') {
        estadoCroquis = crearPlantillaDormitorio();
    } else if (tipo === 'cocina') {
        estadoCroquis = {
            nombre: 'Cocina / Comedor',
            ancho: 4.20,
            largo: 3.00,
            alto: 2.60,
            desperdicio: 10,
            canoDiam: '3/4" (Ø 20mm)',
            aberturas: [
                { id: 'ab1', tipo: 'PUERTA',  pared: 'OESTE', offset: 0.25, ancho: 0.80 },
                { id: 'ab2', tipo: 'VENTANA', pared: 'NORTE', offset: 1.50, ancho: 1.40, z: 0.90 }
            ],
            elementos: [
                { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.40, y: 1.50, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: 'Centro cocina' },
                { id: 'el2', tag: 'B2',  tipo: 'BOCA_TECHO', x: 3.10, y: 1.50, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: 'Centro comedor' },
                { id: 'el3', tag: 'LL1', tipo: 'LLAVE_2P',   x: 0.00, y: 1.25, z: 1.10, muro: 'OESTE', rot: 270, circ: 'C1', nota: '2 efectos' },
                { id: 'el4', tag: 'TE1', tipo: 'TOMA_20A',   x: 1.80, y: 0.00, z: 1.10, muro: 'NORTE', rot: 0,   circ: 'C3', nota: 'Mesada 20A' },
                { id: 'el5', tag: 'T1',  tipo: 'TOMA_DOBLE', x: 2.70, y: 0.00, z: 1.10, muro: 'NORTE', rot: 0,   circ: 'C2', nota: 'Mesada TUG' },
                { id: 'el6', tag: 'T2',  tipo: 'TOMA_10A',   x: 0.60, y: 0.00, z: 0.30, muro: 'NORTE', rot: 0,   circ: 'C2', nota: 'Heladera' }
            ],
            tramos: [
                { id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO', rol: 'ALIM_IUG',  circuito: 'C1', seccion: '1.5', nota: '' },
                { id: 'tr2', desde: 'el1', hasta: 'el3', via: 'TECHO', rol: 'BAJADA_2P', circuito: 'C1', seccion: '1.5', nota: '' },
                { id: 'tr3', desde: 'el6', hasta: 'el5', via: 'PARED', rol: 'ALIM_TUG',  circuito: 'C2', seccion: '2.5', nota: '' }
            ]
        };
    } else if (tipo === 'bano') {
        estadoCroquis = {
            nombre: 'Baño Completo',
            ancho: 2.40,
            largo: 1.80,
            alto: 2.60,
            desperdicio: 10,
            canoDiam: '3/4" (Ø 20mm)',
            aberturas: [
                { id: 'ab1', tipo: 'PUERTA',    pared: 'SUR',   offset: 0.20, ancho: 0.70 },
                { id: 'ab2', tipo: 'VENTANUCO', pared: 'NORTE', offset: 0.90, ancho: 0.60, z: 1.60 }
            ],
            elementos: [
                { id: 'el1', tag: 'B1',  tipo: 'BOCA_TECHO', x: 1.20, y: 0.90, z: 2.60, muro: 'TECHO', rot: 0,   circ: 'C1', nota: '' },
                { id: 'el2', tag: 'AP1', tipo: 'APLIQUE',    x: 0.00, y: 0.90, z: 1.90, muro: 'OESTE', rot: 270, circ: 'C1', nota: 'Sobre espejo' },
                { id: 'el3', tag: 'LL1', tipo: 'LLAVE_2P',   x: 1.10, y: 1.80, z: 1.10, muro: 'SUR',   rot: 180, circ: 'C1', nota: 'Centro + espejo' },
                { id: 'el4', tag: 'T1',  tipo: 'TOMA_10A',   x: 0.00, y: 1.30, z: 1.10, muro: 'OESTE', rot: 270, circ: 'C2', nota: 'Con tapa IP' }
            ],
            tramos: [
                { id: 'tr1', desde: 'el1', hasta: 'el2', via: 'TECHO', rol: 'ALIM_IUG',  circuito: 'C1', seccion: '1.5', nota: '' },
                { id: 'tr2', desde: 'el1', hasta: 'el3', via: 'TECHO', rol: 'BAJADA_2P', circuito: 'C1', seccion: '1.5', nota: '' }
            ]
        };
    } else {
        estadoCroquis = {
            nombre: 'Ambiente Nuevo',
            ancho: 4.00,
            largo: 3.50,
            alto: 2.60,
            desperdicio: 10,
            canoDiam: '3/4" (Ø 20mm)',
            aberturas: [
                { id: 'ab1', tipo: 'PUERTA', pared: 'SUR', offset: 0.30, ancho: 0.80 }
            ],
            elementos: [],
            tramos: []
        };
    }

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    abrirModalEditarNombreAmbiente(true);
}


function abrirModalImportarPotencia() {
    const uid = obtenerUid();
    if (!uid || !db) {
        mostrarAlertaCorp('Sin Sesión', 'Iniciá sesión en la nube para importar ambientes desde el módulo Potencia.');
        return;
    }

    const modal = document.getElementById('modalImportarPotencia');
    const lista = document.getElementById('listaBorradoresPotencia');
    lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);"><i class="fa-solid fa-circle-notch fa-spin"></i> Buscando ambientes...</p>';
    modal.classList.remove('oculto');

    db.collection('perfiles').doc(uid).collection('borradores_potencia').get()
        .then(snap => {
            if (snap.empty) {
                lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);">No tenés proyectos guardados en Potencia.</p>';
                return;
            }
            lista.innerHTML = '';
            snap.forEach(doc => {
                const d = doc.data();
                const ambs = Array.isArray(d.listaAmbientes) ? d.listaAmbientes : [];
                if (ambs.length === 0) return;

                ambs.forEach((amb, idx) => {
                    const div = document.createElement('div');
                    div.className = 'modal-list-item';
                    div.innerHTML = `
                        <div style="flex:1; min-width:0;">
                            <h4 style="font-size:0.86rem;">${escapeHtml(amb.nombre || amb.tipo || 'Ambiente')}</h4>
                            <small>${escapeHtml(d.cliNombre || d.nombreBorrador || doc.id)} • IUG: ${amb.bIUG || 0} | TUG: ${amb.bTUG || 0}</small>
                        </div>
                        <button type="button" class="corp-btn-small primary-action" onclick="importarAmbientePotencia('${escapeJs(doc.id)}', ${idx})">
                            Importar
                        </button>
                    `;
                    lista.appendChild(div);
                });
            });

            if (!lista.innerHTML.trim()) {
                lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);">Los borradores de Potencia no tienen ambientes cargados.</p>';
            }
        })
        .catch(() => {
            lista.innerHTML = '<p style="color:var(--error-red); text-align:center;">Error al consultar Potencia.</p>';
        });
}

function cerrarModalImportarPotencia() {
    document.getElementById('modalImportarPotencia').classList.add('oculto');
}

async function importarAmbientePotencia(docId, ambIndex) {
    const uid = obtenerUid();
    if (!uid || !db) return;

    try {
        const doc = await db.collection('perfiles').doc(uid).collection('borradores_potencia').doc(docId).get();
        if (!doc.exists) return;
        const data = doc.data();
        const amb = (data.listaAmbientes || [])[ambIndex];
        if (!amb) return;

        registrarHistorialCroquis();
        materialesEditadosDesdeCatalogo = null;

        const ancho = Math.max(1.5, parseFloat(amb.ancho) || 3.50);
        const largo = Math.max(1.5, parseFloat(amb.largo) || 3.20);
        const elementos = [];
        const tramos = [];
        const circIUG = amb.circIUG || 'C1';
        const circTUG = amb.circTUG || 'C2';

        const cantIUG = parseInt(amb.bIUG, 10) || 1;
        for (let i = 0; i < Math.min(4, cantIUG); i++) {
            const fracX = (i + 1) / (Math.min(4, cantIUG) + 1);
            elementos.push({
                id: `el_b${i + 1}`,
                tag: `B${i + 1}`,
                tipo: 'BOCA_TECHO',
                x: redondear05(ancho * fracX),
                y: redondear05(largo / 2),
                z: 2.60,
                muro: 'TECHO',
                rot: 0,
                circ: circIUG,
                nota: ''
            });
        }

        elementos.push({
            id: 'el_ll1',
            tag: 'LL1',
            tipo: cantIUG > 1 ? 'LLAVE_2P' : 'LLAVE_1P',
            x: redondear05(Math.min(ancho - 0.25, 1.15)),
            y: largo,
            z: 1.10,
            muro: 'SUR',
            rot: 180,
            circ: circIUG,
            nota: ''
        });

        if (elementos.length >= 2) {
            tramos.push({
                id: 'tr_bajada',
                desde: 'el_b1',
                hasta: 'el_ll1',
                via: 'TECHO',
                rol: cantIUG > 1 ? 'BAJADA_2P' : 'BAJADA_1P',
                circuito: circIUG,
                seccion: '1.5',
                nota: ''
            });
        }

        const cantTUG = Math.min(6, parseInt(amb.bTUG, 10) || 2);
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
                x: redondear05(m.x),
                y: redondear05(m.y),
                z: 0.30,
                muro: m.muro,
                rot: m.rot,
                circ: circTUG,
                nota: ''
            });
            if (t > 0) {
                tramos.push({
                    id: `tr_t${t}`,
                    desde: `el_t${t}`,
                    hasta: idT,
                    via: 'CONTRAPISO',
                    rol: 'ALIM_TUG',
                    circuito: circTUG,
                    seccion: '2.5',
                    nota: ''
                });
            }
        }

        estadoCroquis = {
            nombre: amb.nombre || amb.tipo || 'Ambiente Importado',
            ancho,
            largo,
            alto: 2.60,
            desperdicio: 10,
            canoDiam: '3/4" (Ø 20mm)',
            aberturas: [{ id: 'ab1', tipo: 'PUERTA', pared: 'SUR', offset: 0.25, ancho: 0.80 }],
            elementos,
            tramos
        };

        elementoSeleccionadoId = null;
        tramoSeleccionadoId = null;
        origenConexionId = null;
        cerrarModalImportarPotencia();
        guardarEstadoLocal(true);
        renderizarTodoCroquis();
        mostrarToast('Importado de Potencia', `${estadoCroquis.nombre} (${ancho}×${largo} m) replanteado.`);
    } catch (e) {
        mostrarAlertaCorp('Error', 'No se pudo importar el ambiente.');
    }
}

// ==========================================================================
// CONFIGURACIÓN DE AMBIENTE, ABERTURAS Y ELEMENTOS
// ==========================================================================
let draftFormaModal = 'RECT';
let draftInvXModal = false;
let draftInvYModal = false;
let pasoMedidaAmbiente = 0.10; // Por defecto 10 cm (0.10 m)
let timerRepeatMedida = null;
let intervalRepeatMedida = null;

function cambiarPasoMedidaAmbiente(paso) {
    if (Math.abs(paso - 0.50) < 0.001) pasoMedidaAmbiente = 0.50;
    else if (Math.abs(paso - 0.01) < 0.001) pasoMedidaAmbiente = 0.01;
    else pasoMedidaAmbiente = 0.10;

    const btn50 = document.getElementById('btnPasoMedida50');
    const btn10 = document.getElementById('btnPasoMedida10');
    const btn1  = document.getElementById('btnPasoMedida1');

    if (btn50) btn50.className = Math.abs(pasoMedidaAmbiente - 0.50) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
    if (btn10) btn10.className = Math.abs(pasoMedidaAmbiente - 0.10) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
    if (btn1)  btn1.className  = Math.abs(pasoMedidaAmbiente - 0.01) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
}

function iniciarAjusteMedidaContinuo(inputId, direccion, evt) {
    if (evt) {
        if (evt.pointerType === 'mouse' && evt.button !== 0) return;
        evt.preventDefault();
    }
    detenerAjusteMedidaContinuo();
    ajustarMedidaAmbiente(inputId, direccion);

    timerRepeatMedida = setTimeout(() => {
        intervalRepeatMedida = setInterval(() => {
            ajustarMedidaAmbiente(inputId, direccion);
        }, 95);
    }, 360);
}

function detenerAjusteMedidaContinuo() {
    if (timerRepeatMedida) {
        clearTimeout(timerRepeatMedida);
        timerRepeatMedida = null;
    }
    if (intervalRepeatMedida) {
        clearInterval(intervalRepeatMedida);
        intervalRepeatMedida = null;
    }
}

function ajustarMedidaAmbiente(inputId, direccion) {
    const inp = document.getElementById(inputId);
    if (!inp) return;

    const inpW  = document.getElementById('ambAncho');
    const inpL  = document.getElementById('ambLargo');
    const inpW2 = document.getElementById('ambAnchoAla');
    const inpL2 = document.getElementById('ambLargoAla');

    const W = parseFloat(inpW?.value) || 3.50;
    const L = parseFloat(inpL?.value) || 3.20;

    let minVal = 1.20;
    let maxVal = 25.00;

    if (inputId === 'ambAnchoAla') {
        minVal = 0.60;
        maxVal = Math.max(0.60, +(W - 0.50).toFixed(2));
    } else if (inputId === 'ambLargoAla') {
        minVal = 0.60;
        maxVal = Math.max(0.60, +(L - 0.50).toFixed(2));
    }

    const actual = parseFloat(inp.value) || minVal;
    const raw = actual + (direccion * pasoMedidaAmbiente);
    const redondeado = Math.round(raw * 100) / 100;
    const clamped = Math.max(minVal, Math.min(maxVal, redondeado));

    inp.value = clamped.toFixed(2);

    // Si se reduce el ancho o largo total en modo L, ajustar los brazos para mantener el quiebre válido
    if (draftFormaModal === 'L') {
        if (inputId === 'ambAncho' && inpW2) {
            const maxW2 = Math.max(0.60, +(clamped - 0.50).toFixed(2));
            if ((parseFloat(inpW2.value) || 0) > maxW2) {
                inpW2.value = maxW2.toFixed(2);
            }
        }
        if (inputId === 'ambLargo' && inpL2) {
            const maxL2 = Math.max(0.60, +(clamped - 0.50).toFixed(2));
            if ((parseFloat(inpL2.value) || 0) > maxL2) {
                inpL2.value = maxL2.toFixed(2);
            }
        }
    }

    actualizarPreviewModalAmbiente();
}

function abrirModalAmbiente() {
    draftFormaModal = estadoCroquis.forma === 'L' ? 'L' : 'RECT';
    draftInvXModal = Boolean(estadoCroquis.invX);
    draftInvYModal = Boolean(estadoCroquis.invY);

    document.getElementById('ambNombre').value = estadoCroquis.nombre || 'Ambiente';
    document.getElementById('ambAncho').value = (estadoCroquis.ancho || 3.50).toFixed(2);
    document.getElementById('ambLargo').value = (estadoCroquis.largo || 3.20).toFixed(2);
    document.getElementById('ambAnchoAla').value = (estadoCroquis.anchoAla || +(estadoCroquis.ancho * 0.5).toFixed(2)).toFixed(2);
    document.getElementById('ambLargoAla').value = (estadoCroquis.largoAla || +(estadoCroquis.largo * 0.5).toFixed(2)).toFixed(2);
    document.getElementById('ambAlto').value = (estadoCroquis.alto || 2.60).toFixed(2);
    document.getElementById('ambDesperdicio').value = String(estadoCroquis.desperdicio || 10);
    document.getElementById('ambCanoDiam').value = estadoCroquis.canoDiam || '3/4" (Ø 20mm)';

    cambiarPasoMedidaAmbiente(0.10);
    seleccionarFormaAmbiente(draftFormaModal);
    document.getElementById('modalAmbiente').classList.remove('oculto');
}

function cerrarModalAmbiente() {
    detenerAjusteMedidaContinuo();
    document.getElementById('modalAmbiente').classList.add('oculto');
}

function seleccionarFormaAmbiente(forma) {
    draftFormaModal = forma === 'L' ? 'L' : 'RECT';
    const esL = draftFormaModal === 'L';

    document.getElementById('btnFormaRect')?.classList.toggle('active', !esL);
    document.getElementById('btnFormaL')?.classList.toggle('active', esL);
    document.getElementById('panelConfigFormaL')?.classList.toggle('oculto', !esL);

    const lblW  = document.getElementById('lblAmbAncho');
    const lblL  = document.getElementById('lblAmbLargo');
    const lblW2 = document.getElementById('lblAmbAnchoAla');
    const lblL2 = document.getElementById('lblAmbLargoAla');

    const wrapW  = document.getElementById('wrapAmbAncho');
    const wrapL  = document.getElementById('wrapAmbLargo');
    const wrapW2 = document.getElementById('wrapAmbAnchoAla');
    const wrapL2 = document.getElementById('wrapAmbLargoAla');

    if (lblW) lblW.innerText = esL ? 'Ancho Total X (m)' : 'Ancho X (m)';
    if (lblL) lblL.innerText = esL ? 'Largo Total Y (m)' : 'Largo Y (m)';

    [lblW, wrapW].forEach(el => el?.classList.toggle('croq-ref-w', esL));
    [lblL, wrapL].forEach(el => el?.classList.toggle('croq-ref-l', esL));
    [lblW2, wrapW2].forEach(el => el?.classList.toggle('croq-ref-w2', esL));
    [lblL2, wrapL2].forEach(el => el?.classList.toggle('croq-ref-l2', esL));

    if (esL) actualizarPreviewModalAmbiente();
}

function invertirFormaL(eje) {
    if (eje === 'X') draftInvXModal = !draftInvXModal;
    if (eje === 'Y') draftInvYModal = !draftInvYModal;
    actualizarPreviewModalAmbiente();
}

function actualizarPreviewModalAmbiente() {
    if (draftFormaModal !== 'L') return;
    const W = Math.max(1.2, parseFloat(document.getElementById('ambAncho')?.value) || 3.50);
    const L = Math.max(1.2, parseFloat(document.getElementById('ambLargo')?.value) || 3.20);
    const w2 = Math.max(0.60, Math.min(+(W - 0.50).toFixed(2), parseFloat(document.getElementById('ambAnchoAla')?.value) || +(W * 0.5).toFixed(2)));
    const l2 = Math.max(0.60, Math.min(+(L - 0.50).toFixed(2), parseFloat(document.getElementById('ambLargoAla')?.value) || +(L * 0.5).toFixed(2)));

    const pol = obtenerGeometriaPoligonoAmbiente({
        forma: 'L', ancho: W, largo: L, anchoAla: w2, largoAla: l2, invX: draftInvXModal, invY: draftInvYModal
    });

    const resEl = document.getElementById('txtResumenQuiebreL');
    if (resEl) {
        const remX = Math.max(0.5, W - w2).toFixed(2).replace('.', ',');
        const remY = Math.max(0.5, L - l2).toFixed(2).replace('.', ',');
        resEl.innerText = `Quiebre interior: ${remX} m × ${remY} m • Sup: ${calcularSuperficieAmbiente({ forma: 'L', ancho: W, largo: L, anchoAla: w2, largoAla: l2 }).toFixed(2).replace('.', ',')} m²`;
    }

    const wrap = document.getElementById('previewFormaLModal');
    if (!wrap) return;

    const vbW = 240, vbH = 120, pad = 22;
    const sc = Math.min((vbW - pad * 2) / W, (vbH - pad * 2) / L);
    const ox = (vbW - W * sc) / 2;
    const oy = (vbH - L * sc) / 2;

    const COLORES_L = {
        W:       { stroke: '#2563eb', text: '#2563eb', width: 3.0 }, // Azul: Ancho Total X
        L:       { stroke: '#059669', text: '#059669', width: 3.0 }, // Verde: Largo Total Y
        W2:      { stroke: '#ea580c', text: '#ea580c', width: 3.0 }, // Naranja: Ancho Brazo X2
        L2:      { stroke: '#9333ea', text: '#9333ea', width: 3.0 }, // Violeta: Largo Brazo Y2
        NEUTRO:  { stroke: '#94a3b8', text: '#64748b', width: 1.8 }  // Gris: Quiebre interior
    };

    const obtenerEstiloLado = (m) => {
        const esHoriz = Math.abs(m.y1 - m.y2) < 0.001;
        if (esHoriz) {
            if (Math.abs(m.longitud - W) < 0.001) return COLORES_L.W;
            const enBordeExtH = (!draftInvYModal && Math.abs(m.y1 - 0) < 0.001) ||
                                (draftInvYModal && Math.abs(m.y1 - L) < 0.001);
            return enBordeExtH ? COLORES_L.W2 : COLORES_L.NEUTRO;
        } else {
            if (Math.abs(m.longitud - L) < 0.001) return COLORES_L.L;
            const enBordeExtV = (!draftInvXModal && Math.abs(m.x1 - W) < 0.001) ||
                                (draftInvXModal && Math.abs(m.x1 - 0) < 0.001);
            return enBordeExtV ? COLORES_L.L2 : COLORES_L.NEUTRO;
        }
    };

    const pts = pol.vertices.map(v => `${(ox + v.x * sc).toFixed(1)},${(oy + v.y * sc).toFixed(1)}`).join(' ');
    let svg = `<svg viewBox="0 0 ${vbW} ${vbH}" width="100%" height="100%">`;
    svg += `<polygon points="${pts}" fill="rgba(148,163,184,0.12)" stroke="none"/>`;

    pol.muros.forEach(m => {
        const est = obtenerEstiloLado(m);
        const x1 = ox + m.x1 * sc;
        const y1 = oy + m.y1 * sc;
        const x2 = ox + m.x2 * sc;
        const y2 = oy + m.y2 * sc;
        svg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${est.stroke}" stroke-width="${est.width}" stroke-linecap="round"/>`;
    });

    pol.muros.forEach(m => {
        const est = obtenerEstiloLado(m);
        const mx = ox + ((m.x1 + m.x2) / 2) * sc + m.nx * 10;
        const my = oy + ((m.y1 + m.y2) / 2) * sc + m.ny * 10 + 3;
        svg += `<text x="${mx.toFixed(1)}" y="${my.toFixed(1)}" fill="${est.text}" font-size="8.8" font-weight="bold" text-anchor="middle">${m.longitud.toFixed(2)}</text>`;
    });

    svg += `</svg>`;
    wrap.innerHTML = svg;
}

function guardarConfigAmbiente() {
    registrarHistorialCroquis();

    const nuevoW = Math.max(1.2, Math.min(25, parseFloat(document.getElementById('ambAncho')?.value) || 3.50));
    const nuevoL = Math.max(1.2, Math.min(25, parseFloat(document.getElementById('ambLargo')?.value) || 3.20));
    const oldW = Math.max(0.1, parseFloat(estadoCroquis.ancho) || nuevoW);
    const oldL = Math.max(0.1, parseFloat(estadoCroquis.largo) || nuevoL);

    const altoRaw = parseFloat(document.getElementById('ambAlto')?.value);
    const nuevoAlto = Math.max(2, Math.min(6, Number.isFinite(altoRaw) ? altoRaw : 2.60));

    const despRaw = parseFloat(document.getElementById('ambDesperdicio')?.value);
    const nuevoDesp = Number.isFinite(despRaw) ? Math.max(0, despRaw) : 10;

    estadoCroquis.nombre = document.getElementById('ambNombre')?.value.trim() || 'Ambiente';
    estadoCroquis.forma = draftFormaModal === 'L' ? 'L' : 'RECT';
    estadoCroquis.ancho = nuevoW;
    estadoCroquis.largo = nuevoL;
    estadoCroquis.alto = nuevoAlto;
    estadoCroquis.desperdicio = nuevoDesp;
    estadoCroquis.canoDiam = document.getElementById('ambCanoDiam')?.value || estadoCroquis.canoDiam || '3/4" (Ø 20mm)';

    if (estadoCroquis.forma === 'L') {
        const anchoAlaRaw = parseFloat(document.getElementById('ambAnchoAla')?.value);
        const largoAlaRaw = parseFloat(document.getElementById('ambLargoAla')?.value);
        estadoCroquis.anchoAla = Math.max(
            0.60,
            Math.min(+(nuevoW - 0.50).toFixed(2), Number.isFinite(anchoAlaRaw) ? anchoAlaRaw : +(nuevoW * 0.5).toFixed(2))
        );
        estadoCroquis.largoAla = Math.max(
            0.60,
            Math.min(+(nuevoL - 0.50).toFixed(2), Number.isFinite(largoAlaRaw) ? largoAlaRaw : +(nuevoL * 0.5).toFixed(2))
        );
        estadoCroquis.invX = Boolean(draftInvXModal);
        estadoCroquis.invY = Boolean(draftInvYModal);
    } else {
        estadoCroquis.invX = false;
        estadoCroquis.invY = false;
    }

    const polNuevo = obtenerGeometriaPoligonoAmbiente(estadoCroquis);
    const murosPorId = new Map(polNuevo.muros.map(m => [m.id, m]));

    (estadoCroquis.elementos || []).forEach(el => {
        const escX = ((parseFloat(el.x) || 0) / oldW) * nuevoW;
        const escY = ((parseFloat(el.y) || 0) / oldL) * nuevoL;
        const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;

        if (preset.pared) {
            const snap = ajustarAParedCercana(escX, escY, 0.05);
            el.x = snap.x;
            el.y = snap.y;
            el.muro = snap.muro;
            el.rot = snap.rot;
        } else {
            const pt = clampPuntoEnAmbiente(escX, escY, 0.05);
            el.x = pt.x;
            el.y = pt.y;
            el.muro = el.tipo === 'CODO_CANERIA' ? 'LOSA / RECTA' : 'TECHO';
            el.rot = 0;
        }

        if (el.tipo === 'BOCA_TECHO') {
            el.z = estadoCroquis.alto;
        } else {
            const zRaw = parseFloat(el.z);
            el.z = Math.min(
                estadoCroquis.alto,
                Math.max(0, Number.isFinite(zRaw) ? zRaw : (preset.zDefault ?? 1.10))
            );
        }
    });

    const maxZVentana = Math.max(0.30, +(estadoCroquis.alto - 0.30).toFixed(2));
    estadoCroquis.aberturas = (estadoCroquis.aberturas || [])
        .filter(ab => murosPorId.has(ab.pared))
        .map(ab => {
            const muro = murosPorId.get(ab.pared);
            const maxLen = +Math.max(0, muro.longitud).toFixed(2);
            const anchoRaw = parseFloat(ab.ancho);
            const anchoBase = Number.isFinite(anchoRaw) ? anchoRaw : 0.80;
            const anchoAjust = maxLen <= 0.40
                ? maxLen
                : Math.max(0.40, Math.min(maxLen, anchoBase));

            const maxOffset = Math.max(0, +(maxLen - anchoAjust).toFixed(2));
            const offRaw = parseFloat(ab.offset);
            const offBase = Number.isFinite(offRaw) ? offRaw : 0;
            const offsetAjust = Math.max(0, Math.min(maxOffset, Math.round(offBase * 100) / 100));

            const esVentana = String(ab.tipo || '').startsWith('VENTAN');
            const zDefault = ab.tipo === 'VENTANUCO' ? 1.60 : 0.90;
            const zRaw = parseFloat(ab.z);
            const zAjust = esVentana
                ? Math.max(0, Math.min(maxZVentana, Number.isFinite(zRaw) ? zRaw : zDefault))
                : 0;

            return {
                ...ab,
                ancho: Math.round(anchoAjust * 100) / 100,
                offset: offsetAjust,
                z: Math.round(zAjust * 100) / 100
            };
        });

    aberturaSeleccionadaIndex = null;

    cerrarModalAmbiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    const descForma = estadoCroquis.forma === 'L' ? 'en L' : 'Rectangular';
    mostrarToast('Ambiente Actualizado', `${estadoCroquis.nombre} (${descForma} • ${nuevoW.toFixed(2)}×${nuevoL.toFixed(2)} m)`);
}

function abrirModalEditarNombreAmbiente(desdePlantilla = false) {
    const modal = document.getElementById('modalNombreAmbiente');
    const input = document.getElementById('inputNombreAmbienteRapido');
    if (!modal || !input) return;

    input.value = estadoCroquis.nombre || 'Ambiente';
    modal.dataset.desdePlantilla = desdePlantilla ? '1' : '0';
    modal.classList.remove('oculto');

    setTimeout(() => {
        input.focus();
        input.select();
    }, 60);
}

function cerrarModalNombreAmbiente() {
    const modal = document.getElementById('modalNombreAmbiente');
    if (modal) modal.classList.add('oculto');
}

function guardarNombreAmbienteRapido() {
    const input = document.getElementById('inputNombreAmbienteRapido');
    const modal = document.getElementById('modalNombreAmbiente');
    if (!input) return;

    const nuevoNombre = input.value.trim();
    if (!nuevoNombre) {
        mostrarAlertaCorp('Nombre Vacío', 'Ingresá un nombre para identificar el ambiente.');
        return;
    }

    if (modal?.dataset.desdePlantilla !== '1' && nuevoNombre !== estadoCroquis.nombre) {
        registrarHistorialCroquis();
    }

    estadoCroquis.nombre = nuevoNombre;
    cerrarModalNombreAmbiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Ambiente Renombrado', `Nombre actualizado a "${estadoCroquis.nombre}".`);
}

const ETIQUETAS_ABERTURA = {
    PUERTA: 'Puerta',
    PUERTA_DOBLE: 'Puerta Doble',
    VENTANA: 'Ventana',
    VENTANUCO: 'Ventanuco'
};

const ANCHOS_SUGERIDOS_ABERTURA = {
    PUERTA: 0.80,
    PUERTA_DOBLE: 1.40,
    VENTANA: 1.20,
    VENTANUCO: 0.60
};

function cambiarPasoMedidaAbertura(paso) {
    if (Math.abs(paso - 0.10) < 0.001) pasoMedidaAbertura = 0.10;
    else if (Math.abs(paso - 0.05) < 0.001) pasoMedidaAbertura = 0.05;
    else pasoMedidaAbertura = 0.01;

    const btn10 = document.getElementById('btnPasoAb10');
    const btn5  = document.getElementById('btnPasoAb5');
    const btn1  = document.getElementById('btnPasoAb1');

    if (btn10) btn10.className = Math.abs(pasoMedidaAbertura - 0.10) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
    if (btn5)  btn5.className  = Math.abs(pasoMedidaAbertura - 0.05) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
    if (btn1)  btn1.className  = Math.abs(pasoMedidaAbertura - 0.01) < 0.001 ? 'corp-btn-small primary-action' : 'corp-btn-small';
}

function iniciarAjusteMedidaAberturaContinuo(inputId, direccion, evt) {
    if (evt) {
        if (evt.pointerType === 'mouse' && evt.button !== 0) return;
        evt.preventDefault();
    }
    detenerAjusteMedidaAberturaContinuo();
    ajustarMedidaAbertura(inputId, direccion);

    timerRepeatMedidaAb = setTimeout(() => {
        intervalRepeatMedidaAb = setInterval(() => {
            ajustarMedidaAbertura(inputId, direccion);
        }, 95);
    }, 360);
}

function detenerAjusteMedidaAberturaContinuo() {
    if (timerRepeatMedidaAb) {
        clearTimeout(timerRepeatMedidaAb);
        timerRepeatMedidaAb = null;
    }
    if (intervalRepeatMedidaAb) {
        clearInterval(intervalRepeatMedidaAb);
        intervalRepeatMedidaAb = null;
    }
}

function ajustarMedidaAbertura(inputId, direccion) {
    const inp = document.getElementById(inputId);
    if (!inp) return;

    const paredId = document.getElementById('abPared')?.value;
    const pol = obtenerGeometriaPoligonoAmbiente();
    const muroObj = pol.muros.find(m => m.id === paredId) || pol.muros[0];
    const maxLen = muroObj ? muroObj.longitud : 4.00;
    const H = estadoCroquis.alto || 2.60;

    let minVal = 0.00;
    let maxVal = maxLen;

    if (inputId === 'abAncho') {
        minVal = 0.40;
        maxVal = Math.max(0.40, +maxLen.toFixed(2));
    } else if (inputId === 'abOffset') {
        const anchoActual = parseFloat(document.getElementById('abAncho')?.value) || 0.80;
        minVal = 0.00;
        maxVal = Math.max(0.00, +(maxLen - anchoActual).toFixed(2));
    } else if (inputId === 'abAlturaZ') {
        minVal = 0.00;
        maxVal = Math.max(0.30, +(H - 0.30).toFixed(2));
    }

    const actual = parseFloat(inp.value);
    const baseVal = Number.isNaN(actual) ? minVal : actual;
    const raw = baseVal + (direccion * pasoMedidaAbertura);
    const redondeado = Math.round(raw * 100) / 100;
    const clamped = Math.max(minVal, Math.min(maxVal, redondeado));

    inp.value = clamped.toFixed(2);

    if (inputId === 'abAncho') {
        const inpOffset = document.getElementById('abOffset');
        if (inpOffset) {
            const maxOff = Math.max(0, +(maxLen - clamped).toFixed(2));
            if ((parseFloat(inpOffset.value) || 0) > maxOff) {
                inpOffset.value = maxOff.toFixed(2);
            }
        }
    }
}

function abrirModalAbertura() {
    indiceAberturaEditando = null;

    const selPared = document.getElementById('abPared');
    if (selPared) {
        const pol = obtenerGeometriaPoligonoAmbiente();
        selPared.innerHTML = pol.muros.map(m =>
            `<option value="${m.id}">${escapeHtml(m.nombre)} — ${m.longitud.toFixed(2).replace('.', ',')} m</option>`
        ).join('');
    }

    const selTipo = document.getElementById('abTipo');
    if (selTipo) selTipo.value = 'PUERTA';
    if (selPared && selPared.options.length > 0) selPared.selectedIndex = 0;

    const inpOffset = document.getElementById('abOffset');
    const inpAncho = document.getElementById('abAncho');
    const inpAlturaZ = document.getElementById('abAlturaZ');
    if (inpOffset) inpOffset.value = '0.20';
    if (inpAncho) inpAncho.value = '0.80';
    if (inpAlturaZ) inpAlturaZ.value = '0.90';

    document.getElementById('rowAbAlturaModal')?.classList.add('oculto');
    cambiarPasoMedidaAbertura(0.10);
    document.getElementById('modalAbertura').classList.remove('oculto');
}

function cerrarModalAbertura() {
    detenerAjusteMedidaAberturaContinuo();
    indiceAberturaEditando = null;
    document.getElementById('modalAbertura').classList.add('oculto');
}

function actualizarAnchoSugeridoAbertura() {
    const tipo = document.getElementById('abTipo')?.value || 'PUERTA';
    const inpAncho = document.getElementById('abAncho');
    const rowAlt = document.getElementById('rowAbAlturaModal');
    const inpAlt = document.getElementById('abAlturaZ');

    if (inpAncho && ANCHOS_SUGERIDOS_ABERTURA[tipo]) {
        inpAncho.value = ANCHOS_SUGERIDOS_ABERTURA[tipo].toFixed(2);
    }

    const esVentana = tipo.startsWith('VENTAN');
    if (rowAlt) rowAlt.classList.toggle('oculto', !esVentana);
    if (esVentana && inpAlt) {
        inpAlt.value = tipo === 'VENTANUCO' ? '1.60' : '0.90';
    }
}

function agregarAbertura() {
    registrarHistorialCroquis();
    const tipo = document.getElementById('abTipo').value;
    const pared = document.getElementById('abPared').value;
    const pol = obtenerGeometriaPoligonoAmbiente();
    const muroObj = pol.muros.find(m => m.id === pared) || pol.muros[0];
    const maxLen = muroObj ? muroObj.longitud : 3.0;
    const H = estadoCroquis.alto || 2.60;

    const ancho = Math.max(0.40, Math.min(maxLen, parseFloat(document.getElementById('abAncho').value) || 0.80));
    const offset = Math.max(0, Math.min(Math.max(0, maxLen - ancho), parseFloat(document.getElementById('abOffset').value) || 0.20));
    const esVentana = tipo.startsWith('VENTAN');
    const zDefault = tipo === 'VENTANUCO' ? 1.60 : 0.90;
    const zVal = esVentana
        ? Math.max(0, Math.min(H - 0.30, parseFloat(document.getElementById('abAlturaZ')?.value) ?? zDefault))
        : 0;

    if (!estadoCroquis.aberturas) estadoCroquis.aberturas = [];

    const nuevaAb = {
        id: 'ab_' + Date.now(),
        tipo,
        pared,
        offset,
        ancho,
        z: zVal,
        fijado: false
    };

    estadoCroquis.aberturas.push(nuevaAb);
    aberturaSeleccionadaIndex = estadoCroquis.aberturas.length - 1;
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;

    cerrarModalAbertura();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Abertura Agregada', `${ETIQUETAS_ABERTURA[tipo] || tipo} agregada. Configurala en el editor inferior.`);
}

function guardarAbertura() {
    agregarAbertura();
}

function eliminarAbertura(idx) {
    if (!estadoCroquis.aberturas || !estadoCroquis.aberturas[idx]) return;
    registrarHistorialCroquis();
    estadoCroquis.aberturas.splice(idx, 1);

    if (aberturaSeleccionadaIndex === idx) {
        aberturaSeleccionadaIndex = null;
    } else if (aberturaSeleccionadaIndex !== null && idx < aberturaSeleccionadaIndex) {
        aberturaSeleccionadaIndex--;
    }

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function alTocarAberturaSVG(evt, idx) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        ignorarClickLienzo = true;
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        return;
    }

    evt.stopPropagation();
    ignorarClickLienzo = true;

    aberturaSeleccionadaIndex = idx;
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    origenConexionId = null;

    const abTocada = (estadoCroquis.aberturas || [])[idx];
    if (modoInteraccion === 'mover' && abTocada && !abTocada.fijado) {
        arrastrandoAberturaIndex = idx;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoAberturaIndex = null;
    }

    renderizarTodoCroquis();
}

function moverAberturaJoystick(dx, dy) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab) return;

    if (ab.fijado) {
        mostrarToast('Abertura Fijada', 'Tocá "Desfijar" para poder moverla.');
        return;
    }

    const pol = obtenerGeometriaPoligonoAmbiente();
    const muroObj = pol.muros.find(m => m.id === ab.pared);
    if (!muroObj || muroObj.longitud <= 0.05) return;

    const ux = (muroObj.x2 - muroObj.x1) / muroObj.longitud;
    const uy = (muroObj.y2 - muroObj.y1) / muroObj.longitud;
    const delta = (dx * ux + dy * uy) * pasoJoystick;

    if (Math.abs(delta) < 0.0001) return;

    const maxOffset = Math.max(0, +(muroObj.longitud - ab.ancho).toFixed(2));
    const nuevoOffset = Math.max(0, Math.min(maxOffset, Math.round((ab.offset + delta) * 100) / 100));

    if (Math.abs(nuevoOffset - ab.offset) < 0.0001) return;

    registrarHistorialCroquis();
    ab.offset = nuevoOffset;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function ajustarAlturaAberturaSeleccionada(direccion) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab || !ab.tipo.startsWith('VENTAN')) return;

    if (ab.fijado) {
        mostrarToast('Ventana Fijada', 'Tocá "Desfijar" para ajustar la altura.');
        return;
    }

    const H = estadoCroquis.alto || 2.60;
    const zDefault = ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.90, H * 0.35);
    const zActual = typeof ab.z === 'number' && !Number.isNaN(ab.z) ? ab.z : zDefault;
    const maxZ = Math.max(0.30, +(H - 0.30).toFixed(2));
    const nuevoZ = Math.max(0, Math.min(maxZ, Math.round((zActual + direccion * pasoJoystick) * 100) / 100));

    if (Math.abs(nuevoZ - zActual) < 0.0001) return;

    registrarHistorialCroquis();
    ab.z = nuevoZ;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function ajustarAnchoAberturaSeleccionada(direccion) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab) return;

    if (ab.fijado) {
        mostrarToast('Abertura Fijada', 'Tocá "Desfijar" para modificar el ancho.');
        return;
    }

    const pol = obtenerGeometriaPoligonoAmbiente();
    const muroObj = pol.muros.find(m => m.id === ab.pared);
    const maxLen = muroObj ? muroObj.longitud : 4.00;
    const nuevoAncho = Math.max(0.40, Math.min(+maxLen.toFixed(2), Math.round((ab.ancho + direccion * pasoJoystick) * 100) / 100));

    if (Math.abs(nuevoAncho - ab.ancho) < 0.0001) return;

    registrarHistorialCroquis();
    ab.ancho = nuevoAncho;
    const maxOffset = Math.max(0, +(maxLen - ab.ancho).toFixed(2));
    if (ab.offset > maxOffset) {
        ab.offset = maxOffset;
    }
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function toggleFijarAberturaSeleccionada() {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab) return;

    registrarHistorialCroquis();
    ab.fijado = !ab.fijado;
    arrastrandoAberturaIndex = null;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();

    if (ab.fijado) {
        mostrarToast('Abertura Fijada', 'Posición bloqueada. Tocá "Desfijar" para volver a moverla.');
    } else {
        mostrarToast('Abertura Desfijada', 'Abertura habilitada para desplazar con el joystick.');
    }
}

function eliminarAberturaSeleccionada() {
    if (aberturaSeleccionadaIndex === null) return;
    eliminarAbertura(aberturaSeleccionadaIndex);
    mostrarToast('Abertura Eliminada', 'Se quitó la abertura del plano.');
}

function actualizarBarraAberturaContextual() {
    const ab = (aberturaSeleccionadaIndex !== null && Array.isArray(estadoCroquis.aberturas))
        ? estadoCroquis.aberturas[aberturaSeleccionadaIndex]
        : null;
    if (!ab) return;

    const pol = obtenerGeometriaPoligonoAmbiente();
    const muroObj = pol.muros.find(m => m.id === ab.pared);
    const nombrePared = muroObj ? muroObj.nombre : (ab.pared || 'Pared');
    const etiquetaTipo = ETIQUETAS_ABERTURA[ab.tipo] || ab.tipo || 'Abertura';
    const bloqueado = Boolean(ab.fijado);
    const esVentana = Boolean(ab.tipo && ab.tipo.startsWith('VENTAN'));

    const tituloEl = document.getElementById('ui-ab-titulo');
    if (tituloEl) {
        tituloEl.innerText = `${etiquetaTipo} • ${nombrePared}${bloqueado ? ' (Fijada)' : ''}`;
    }

    const subEl = document.getElementById('ui-ab-sub');
    if (subEl) {
        const offTxt = (Number(ab.offset) || 0).toFixed(2).replace('.', ',');
        const ancTxt = (Number(ab.ancho) || 0).toFixed(2).replace('.', ',');
        const H = estadoCroquis.alto || 2.60;
        const zDefault = ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.90, H * 0.35);
        const zVal = typeof ab.z === 'number' && !Number.isNaN(ab.z) ? ab.z : zDefault;
        const extraZ = esVentana ? ` • Alt Z: ${zVal.toFixed(2).replace('.', ',')} m` : '';
        subEl.innerText = `Esq: ${offTxt} m • Ancho: ${ancTxt} m${extraZ}`;
    }

    const btnFijar = document.getElementById('btnFijarAbertura');
    if (btnFijar) {
        btnFijar.classList.toggle('is-locked', bloqueado);
        btnFijar.innerHTML = bloqueado
            ? '<i class="fa-solid fa-lock"></i> Desfijar'
            : '<i class="fa-solid fa-lock-open"></i> Fijar';
    }

    const btnZMenos = document.getElementById('btnAbZMenos');
    const btnZMas = document.getElementById('btnAbZMas');
    if (btnZMenos) btnZMenos.disabled = !esVentana || bloqueado;
    if (btnZMas) btnZMas.disabled = !esVentana || bloqueado;

    const btnAnchoMenos = document.getElementById('btnAbAnchoMenos');
    const btnAnchoMas = document.getElementById('btnAbAnchoMas');
    if (btnAnchoMenos) btnAnchoMenos.disabled = bloqueado;
    if (btnAnchoMas) btnAnchoMas.disabled = bloqueado;

    const joyCluster = document.getElementById('croqAbJoystickCluster');
    if (joyCluster) {
        joyCluster.classList.toggle('is-locked', bloqueado);
    }

    const b10 = document.getElementById('btnPasoAbJoy10');
    const b5 = document.getElementById('btnPasoAbJoy5');
    const b1 = document.getElementById('btnPasoAbJoy1');
    if (b10) b10.classList.toggle('active', Math.abs(pasoJoystick - 0.10) < 0.001);
    if (b5) b5.classList.toggle('active', Math.abs(pasoJoystick - 0.05) < 0.001);
    if (b1) b1.classList.toggle('active', Math.abs(pasoJoystick - 0.01) < 0.001);
}

function sincronizarBarrasContextualesCroquis() {
    const barraStandby = document.getElementById('ui-barra-standby');
    const barraEl = document.getElementById('ui-barra-seleccion');
    const barraTr = document.getElementById('ui-barra-tramo');
    const barraAb = document.getElementById('ui-barra-abertura');

    const elSel = elementoSeleccionadoId
        ? (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId)
        : null;
    const trSel = tramoSeleccionadoId
        ? (estadoCroquis.tramos || []).find(t => t.id === tramoSeleccionadoId)
        : null;
    const abSel = (aberturaSeleccionadaIndex !== null && Array.isArray(estadoCroquis.aberturas))
        ? estadoCroquis.aberturas[aberturaSeleccionadaIndex]
        : null;

    if (!abSel && aberturaSeleccionadaIndex !== null) {
        aberturaSeleccionadaIndex = null;
    }

    if (elSel) {
        if (barraStandby) barraStandby.classList.add('oculto');
        if (barraTr) barraTr.classList.add('oculto');
        if (barraAb) barraAb.classList.add('oculto');
        if (barraEl) barraEl.classList.remove('oculto');
        return;
    }

    if (trSel) {
        if (barraStandby) barraStandby.classList.add('oculto');
        if (barraEl) barraEl.classList.add('oculto');
        if (barraAb) barraAb.classList.add('oculto');
        if (barraTr) barraTr.classList.remove('oculto');
        return;
    }

    if (abSel) {
        if (barraStandby) barraStandby.classList.add('oculto');
        if (barraEl) barraEl.classList.add('oculto');
        if (barraTr) barraTr.classList.add('oculto');
        if (barraAb) barraAb.classList.remove('oculto');
        actualizarBarraAberturaContextual();
        return;
    }

    if (barraEl) barraEl.classList.add('oculto');
    if (barraTr) barraTr.classList.add('oculto');
    if (barraAb) barraAb.classList.add('oculto');
    if (barraStandby) barraStandby.classList.remove('oculto');
}

function actualizarBotonesColocacionPendiente() {
    document.querySelectorAll('[data-tipo-punto]').forEach(btn => {
        btn.classList.toggle('is-placing', btn.dataset.tipoPunto === elementoPendienteColocar);
    });
}

function cancelarColocacionElemento(silencioso = false) {
    if (!elementoPendienteColocar) return;
    elementoPendienteColocar = null;
    actualizarBotonesColocacionPendiente();
    sincronizarControlesModoInteraccion();
    if (!silencioso) mostrarToast('Cancelado', 'Se canceló la ubicación del punto.');
}

function agregarElementoRapido(tipo) {
    cerrarAcordeonRibbon();

    // Si vuelve a tocar el mismo botón, cancela la colocación pendiente
    if (elementoPendienteColocar === tipo) {
        cancelarColocacionElemento(false);
        return;
    }

    elementoPendienteColocar = tipo;
    origenConexionId = null;
    arrastrandoId = null;
    actualizarBotonesColocacionPendiente();
    sincronizarControlesModoInteraccion();

    const preset = PRESETS_ELEMENTOS[tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    mostrarToast('Ubicar en Croquis', `Tocá en el plano dónde colocar: ${preset.nombre}.`);
}

function colocarElementoEnCoordenada(clientX, clientY) {
    const tipo = elementoPendienteColocar;
    if (!tipo) return;

    const wrap = document.getElementById('croquis-canvas-wrap');
    const svg = wrap?.querySelector('svg');
    if (!svg) return;

    const rect = svg.getBoundingClientRect();
    const vbW = 500;
    const vbH = 490;
    const px = ((clientX - rect.left) / rect.width) * vbW;
    const py = ((clientY - rect.top) / rect.height) * vbH;

    const geom = calcularGeometriaPlano(vbW, vbH);
    const preset = PRESETS_ELEMENTOS[tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    const z = tipo === 'BOCA_TECHO' ? estadoCroquis.alto : preset.zDefault;

    const f = modoVista3D ? factorEscalaPerspectiva3D(z) : 1;
    const cx = geom.ox + geom.roomW / 2;
    const cy = geom.oy + geom.roomH / 2;
    const planoX = cx + (px - cx) / f;
    const planoY = cy + (py - cy) / f;

    const rx = Math.max(0, Math.min(estadoCroquis.ancho, (planoX - geom.ox) / geom.scale));
    const ry = Math.max(0, Math.min(estadoCroquis.largo, (planoY - geom.oy) / geom.scale));

    let x = rx;
    let y = ry;
    let muro = 'TECHO';
    let rot = 0;

    if (preset.pared) {
        const snap = ajustarAParedCercana(rx, ry, 0.05);
        x = snap.x;
        y = snap.y;
        muro = snap.muro;
        rot = snap.rot;
    } else {
        const pt = clampPuntoEnAmbiente(rx, ry, 0.05);
        x = pt.x;
        y = pt.y;
        muro = tipo === 'CODO_CANERIA' ? 'LOSA / RECTA' : 'TECHO';
    }

    registrarHistorialCroquis();
    const tag = generarSiguienteTag(preset.prefijo);
    const nuevo = {
        id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        tag,
        tipo,
        x,
        y,
        z,
        muro,
        rot,
        circ: preset.circ,
        fijado: false,
        nota: ''
    };

    estadoCroquis.elementos.push(nuevo);
    elementoPendienteColocar = null;
    elementoSeleccionadoId = nuevo.id;
    tramoSeleccionadoId = null;

    actualizarBotonesColocacionPendiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Punto Ubicado', `[${tag}] ${preset.nombre} agregado en (${x.toFixed(2)}m, ${y.toFixed(2)}m).`);
}

function duplicarElementoSeleccionado() {
    const orig = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!orig) return;

    registrarHistorialCroquis();
    const preset = PRESETS_ELEMENTOS[orig.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    const tag = generarSiguienteTag(preset.prefijo);
    let nx = orig.x;
    let ny = orig.y;
    let muro = orig.muro;
    let rot = orig.rot;

    if (preset.pared) {
        const pol = obtenerGeometriaPoligonoAmbiente();
        const mObj = pol.muros.find(m => m.id === orig.muro);
        if (mObj && mObj.longitud > 0) {
            const ux = (mObj.x2 - mObj.x1) / mObj.longitud;
            const uy = (mObj.y2 - mObj.y1) / mObj.longitud;
            const snap = ajustarAParedCercana(orig.x + ux * 0.40, orig.y + uy * 0.40, 0.05);
            nx = snap.x;
            ny = snap.y;
            muro = snap.muro;
            rot = snap.rot;
        }
    } else {
        const pt = clampPuntoEnAmbiente(orig.x + 0.40, orig.y, 0.05);
        nx = pt.x;
        ny = pt.y;
    }

    const copia = {
        ...orig,
        id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        tag,
        x: nx,
        y: ny,
        muro,
        rot,
        fijado: false
    };

    estadoCroquis.elementos.push(copia);
    elementoSeleccionadoId = copia.id;
    tramoSeleccionadoId = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Caja Duplicada', `[${tag}] creada junto a [${orig.tag}].`);
}

function eliminarElementoSeleccionado() {
    if (!elementoSeleccionadoId) return;
    registrarHistorialCroquis();
    const idBorrar = elementoSeleccionadoId;
    estadoCroquis.elementos = estadoCroquis.elementos.filter(e => e.id !== idBorrar);
    estadoCroquis.tramos = estadoCroquis.tramos.filter(t => t.desde !== idBorrar && t.hasta !== idBorrar);
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function abrirModalEditarElemento() {
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    const bloqueado = Boolean(el.fijado);
    document.getElementById('elTag').value = el.tag;
    document.getElementById('elTipo').value = el.tipo;
    document.getElementById('elCircuito').value = el.circ || 'C1';
    document.getElementById('elZ').value = el.z ?? 1.10;
    document.getElementById('elX').value = el.x.toFixed(2);
    document.getElementById('elY').value = el.y.toFixed(2);
    document.getElementById('elNota').value = el.nota || '';

    document.getElementById('elZ').disabled = bloqueado;
    document.getElementById('elX').disabled = bloqueado;
    document.getElementById('elY').disabled = bloqueado;

    document.getElementById('modalElemento').classList.remove('oculto');
}

function cerrarModalElemento() {
    document.getElementById('modalElemento').classList.add('oculto');
}

function actualizarAlturaPorTipo() {
    const tipo = document.getElementById('elTipo').value;
    const p = PRESETS_ELEMENTOS[tipo];
    if (p) {
        document.getElementById('elZ').value = tipo === 'BOCA_TECHO' ? estadoCroquis.alto : p.zDefault;
        document.getElementById('elCircuito').value = p.circ;
    }
}

function guardarEdicionElemento() {
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    registrarHistorialCroquis();
    const nuevoTipo = document.getElementById('elTipo').value;
    const preset = PRESETS_ELEMENTOS[nuevoTipo] || PRESETS_ELEMENTOS.TOMA_10A;

    el.tag = document.getElementById('elTag').value.trim() || el.tag;
    el.tipo = nuevoTipo;
    el.circ = document.getElementById('elCircuito').value;
    el.nota = document.getElementById('elNota').value.trim();

    if (!el.fijado) {
        el.z = Math.max(0, Math.min(estadoCroquis.alto || 2.60, parseFloat(document.getElementById('elZ').value) || 0));
        const rawX = Math.max(0, Math.min(estadoCroquis.ancho, parseFloat(document.getElementById('elX').value) || 0));
        const rawY = Math.max(0, Math.min(estadoCroquis.largo, parseFloat(document.getElementById('elY').value) || 0));

        if (preset.pared) {
            const snap = ajustarAParedCercana(rawX, rawY, 0.01);
            el.x = snap.x;
            el.y = snap.y;
            el.muro = snap.muro;
            el.rot = snap.rot;
        } else {
            const pt = clampPuntoEnAmbiente(rawX, rawY, 0.01);
            el.x = pt.x;
            el.y = pt.y;
            el.muro = 'TECHO';
            el.rot = 0;
        }
    }

    cerrarModalElemento();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

// ==========================================================================
// CONEXIÓN, SELECCIÓN Y EDICIÓN DE CABLES / TRAMOS 2.5D
// ==========================================================================
function inferirViaTramo(a, b) {
    if (!a || !b) return 'TECHO';
    if (a.tipo === 'CODO_CANERIA' || b.tipo === 'CODO_CANERIA') return 'CABLE_CANAL';
    if (a.muro === 'TECHO' || b.muro === 'TECHO') return 'TECHO';
    if ((a.z ?? 0) <= 0.60 && (b.z ?? 0) <= 0.60 && a.muro !== b.muro) return 'CONTRAPISO';
    if (a.muro === b.muro) return 'PARED';
    return 'TECHO';
}

function actualizarResumenHilosLibre(prefijo) {
    const mapIds = prefijo === 'editTramo'
        ? { f: 'editTramoHiloF', n: 'editTramoHiloN', r: 'editTramoHiloR', pe: 'editTramoHiloPE', res: 'resumenHilosLibreEditTramo' }
        : { f: 'tramoHiloF',     n: 'tramoHiloN',     r: 'tramoHiloR',     pe: 'tramoHiloPE',     res: 'resumenHilosLibreTramo' };

    const f  = parseInt(document.getElementById(mapIds.f)?.innerText, 10)  || 0;
    const n  = parseInt(document.getElementById(mapIds.n)?.innerText, 10)  || 0;
    const r  = parseInt(document.getElementById(mapIds.r)?.innerText, 10)  || 0;
    const pe = parseInt(document.getElementById(mapIds.pe)?.innerText, 10) || 0;
    const total = f + n + r + pe;

    const partes = [];
    if (f > 0)  partes.push(`${f}F`);
    if (n > 0)  partes.push(`${n}N`);
    if (r > 0)  partes.push(`${r}R`);
    if (pe > 0) partes.push(`${pe}PE`);

    const elRes = document.getElementById(mapIds.res);
    if (elRes) {
        elRes.innerText = total > 0
            ? `${total} ${total === 1 ? 'hilo' : 'hilos'} (${partes.join(' + ')})`
            : '0 hilos (elegí al menos 1)';
    }
}

function cargarHilosEnPanelLibre(prefijo, hilosObj) {
    const h = hilosObj || { f: 0, n: 1, r: 1, pe: 0 };
    const mapIds = prefijo === 'editTramo'
        ? { f: 'editTramoHiloF', n: 'editTramoHiloN', r: 'editTramoHiloR', pe: 'editTramoHiloPE' }
        : { f: 'tramoHiloF',     n: 'tramoHiloN',     r: 'tramoHiloR',     pe: 'tramoHiloPE' };

    const elF  = document.getElementById(mapIds.f);
    const elN  = document.getElementById(mapIds.n);
    const elR  = document.getElementById(mapIds.r);
    const elPE = document.getElementById(mapIds.pe);

    if (elF)  elF.innerText  = String(Math.max(0, Math.min(10, parseInt(h.f, 10)  || 0)));
    if (elN)  elN.innerText  = String(Math.max(0, Math.min(10, parseInt(h.n, 10)  || 0)));
    if (elR)  elR.innerText  = String(Math.max(0, Math.min(10, parseInt(h.r, 10)  || 0)));
    if (elPE) elPE.innerText = String(Math.max(0, Math.min(10, parseInt(h.pe, 10) || 0)));

    actualizarResumenHilosLibre(prefijo);
}

function leerHilosDesdePanelLibre(prefijo) {
    const mapIds = prefijo === 'editTramo'
        ? { f: 'editTramoHiloF', n: 'editTramoHiloN', r: 'editTramoHiloR', pe: 'editTramoHiloPE' }
        : { f: 'tramoHiloF',     n: 'tramoHiloN',     r: 'tramoHiloR',     pe: 'tramoHiloPE' };

    return {
        f:  Math.max(0, Math.min(10, parseInt(document.getElementById(mapIds.f)?.innerText, 10)  || 0)),
        n:  Math.max(0, Math.min(10, parseInt(document.getElementById(mapIds.n)?.innerText, 10)  || 0)),
        r:  Math.max(0, Math.min(10, parseInt(document.getElementById(mapIds.r)?.innerText, 10)  || 0)),
        pe: Math.max(0, Math.min(10, parseInt(document.getElementById(mapIds.pe)?.innerText, 10) || 0))
    };
}

function ajustarHiloLibre(prefijo, conductor, delta) {
    const sufijoMap = { f: 'HiloF', n: 'HiloN', r: 'HiloR', pe: 'HiloPE' };
    const el = document.getElementById(`${prefijo}${sufijoMap[conductor]}`);
    if (!el) return;

    const actual = parseInt(el.innerText, 10) || 0;
    const nuevo = Math.max(0, Math.min(10, actual + delta));
    el.innerText = String(nuevo);
    actualizarResumenHilosLibre(prefijo);
}

function actualizarEstadoExistenteTramo(prefijo) {
    const chkCano = document.getElementById(`${prefijo}CanoExistente`);
    const chkCables = document.getElementById(`${prefijo}CablesExistentes`);
    const selTipoCano = document.getElementById(`${prefijo}TipoCano`);
    const avisoEl = document.getElementById(
        prefijo === 'editTramo' ? 'avisoExistenteEditTramo' : 'avisoExistenteTramo'
    );

    const canoEx = Boolean(chkCano?.checked);
    const cablesEx = Boolean(chkCables?.checked);

    if (selTipoCano) {
        selTipoCano.style.opacity = canoEx ? '0.55' : '1';
    }

    if (avisoEl) {
        const msgs = [];
        if (canoEx) msgs.push('El caño no se sumará al cómputo de materiales.');
        if (cablesEx) msgs.push('Los conductores no se sumarán al cómputo de materiales.');
        if (msgs.length > 0) {
            avisoEl.innerHTML = `<i class="fa-solid fa-circle-info"></i> ${msgs.join(' ')}`;
            avisoEl.classList.remove('oculto');
        } else {
            avisoEl.classList.add('oculto');
            avisoEl.innerHTML = '';
        }
    }
}

function activarConfiguracionLibreTramo(prefijo) {
    const idRol = prefijo === 'editTramo' ? 'editTramoRol' : 'tramoRol';
    const idSec = prefijo === 'editTramo' ? 'editTramoSeccion' : 'tramoSeccion';
    const idCirc = prefijo === 'editTramo' ? 'editTramoCircuito' : 'tramoCircuito';
    const selRol = document.getElementById(idRol);
    if (!selRol) return;

    selRol.value = 'PERSONALIZADO';
    sincronizarSeccionPorRol(idRol, idSec, idCirc);

    const panel = document.getElementById(
        prefijo === 'editTramo' ? 'panelHilosLibreEditTramo' : 'panelHilosLibreTramo'
    );
    if (panel) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function sincronizarSeccionPorRol(idRol, idSeccion, idCircuito) {
    const rol = document.getElementById(idRol)?.value;
    const prefijo = idRol === 'editTramoRol' ? 'editTramo' : 'tramo';
    const esLibre = rol === 'PERSONALIZADO';

    const panelLibre = document.getElementById(
        prefijo === 'editTramo' ? 'panelHilosLibreEditTramo' : 'panelHilosLibreTramo'
    );
    if (panelLibre) {
        panelLibre.classList.toggle('oculto', !esLibre);
        if (esLibre) {
            actualizarResumenHilosLibre(prefijo);
        }
    }

    const btnDirecto = document.getElementById(
        prefijo === 'editTramo' ? 'btnEditTramoLibreDirecto' : 'btnTramoLibreDirecto'
    );
    if (btnDirecto) {
        btnDirecto.classList.toggle('primary-action', esLibre);
    }

    const cfg = CONFIG_DEFAULT_POR_ROL[rol];
    if (!cfg) return;
    const selSec = document.getElementById(idSeccion);
    const selCirc = document.getElementById(idCircuito);
    if (selSec) selSec.value = cfg.seccion;
    if (selCirc) selCirc.value = cfg.circuito;
}

function conectarDosCajas(idA, idB) {
    const a = estadoCroquis.elementos.find(e => e.id === idA);
    const b = estadoCroquis.elementos.find(e => e.id === idB);
    if (!a || !b) return;

    const existente = estadoCroquis.tramos.find(
        t => (t.desde === idA && t.hasta === idB) || (t.desde === idB && t.hasta === idA)
    );
    if (existente) {
        tramoSeleccionadoId = existente.id;
        elementoSeleccionadoId = null;
        renderizarTodoCroquis();
        mostrarToast('Tramo Seleccionado', `El tramo ${a.tag} → ${b.tag} ya existe. Podés configurarlo abajo.`);
        return;
    }

    registrarHistorialCroquis();

    const elAlim = a.tipo === 'ALIM_AMBIENTE' ? a : (b.tipo === 'ALIM_AMBIENTE' ? b : null);
    let rol = 'ALIM_TUG';
    const tipos = [a.tipo, b.tipo];
    const esLumA = a.tipo === 'BOCA_TECHO' || a.tipo === 'APLIQUE';
    const esLumB = b.tipo === 'BOCA_TECHO' || b.tipo === 'APLIQUE';

    if (tipos.includes('LLAVE_3P')) rol = 'BAJADA_3P';
    else if (tipos.includes('LLAVE_2P')) rol = 'BAJADA_2P';
    else if (tipos.includes('LLAVE_1P')) rol = 'BAJADA_1P';
    else if (tipos.includes('LLAVE_COMB')) rol = 'COMBINACION';
    else if (tipos.includes('TOMA_LLAVE_BANO')) rol = 'ALIM_TUG';
    else if (esLumA && esLumB) {
        const tieneLlaveMultiple = (idBoca) => estadoCroquis.tramos.some(t => {
            if (t.desde !== idBoca && t.hasta !== idBoca) return false;
            const otroId = t.desde === idBoca ? t.hasta : t.desde;
            const otroEl = estadoCroquis.elementos.find(e => e.id === otroId);
            return (otroEl && (otroEl.tipo === 'LLAVE_2P' || otroEl.tipo === 'LLAVE_3P'))
                || t.rol === 'BAJADA_2P' || t.rol === 'BAJADA_3P';
        });
        rol = (tieneLlaveMultiple(a.id) || tieneLlaveMultiple(b.id)) ? 'DERIV_LUM_1R' : 'ALIM_IUG';
    } else if (esLumA || esLumB) {
        rol = 'ALIM_IUG';
    } else if (tipos.includes('TOMA_20A')) {
        rol = 'ALIM_TUE';
    } else if (elAlim) {
        if (elAlim.circ === 'C1') rol = 'ALIM_IUG';
        else if (elAlim.circ === 'C3' || elAlim.circ === 'C4') rol = 'ALIM_TUE';
        else rol = 'ALIM_TUG';
    }

    const cfgRol = CONFIG_DEFAULT_POR_ROL[rol] || { seccion: '2.5', circuito: 'C2' };
    const via = inferirViaTramo(a, b);
    const nuevoTramo = {
        id: 'tr_' + Date.now(),
        desde: idA,
        hasta: idB,
        via,
        tipoCano: via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO',
        canoExistente: false,
        cablesExistentes: false,
        rol,
        hilos: null,
        circuito: elAlim?.circ || a.circ || b.circ || cfgRol.circuito,
        seccion: cfgRol.seccion,
        curva: 0.12,
        fijado: false,
        nota: ''
    };

    estadoCroquis.tramos.push(nuevoTramo);
    tramoSeleccionadoId = nuevoTramo.id;
    elementoSeleccionadoId = null;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    const cond = obtenerConductoresDeTramo(nuevoTramo);
    mostrarToast('Tramo Conectado', `${a.tag} → ${b.tag} (${via} • ${cond.resumenCorto} • ${nuevoTramo.seccion} mm²)`);
}

function abrirModalTramoManual() {
    if (estadoCroquis.elementos.length < 2) {
        mostrarAlertaCorp('Faltan Cajas', 'Necesitás al menos 2 cajas ubicadas en el plano para conectar un caño.');
        return;
    }
    const opts = estadoCroquis.elementos.map(e =>
        `<option value="${e.id}">[${escapeHtml(e.tag)}] ${escapeHtml(PRESETS_ELEMENTOS[e.tipo]?.nombre || e.tipo)}</option>`
    ).join('');
    document.getElementById('tramoDesde').innerHTML = opts;
    document.getElementById('tramoHasta').innerHTML = opts;
    if (estadoCroquis.elementos.length >= 2) {
        document.getElementById('tramoHasta').selectedIndex = 1;
    }

    const selTipoCano = document.getElementById('tramoTipoCano');
    if (selTipoCano) selTipoCano.value = 'CORRUGADO';

    const chkCanoEx = document.getElementById('tramoCanoExistente');
    const chkCablesEx = document.getElementById('tramoCablesExistentes');
    if (chkCanoEx) chkCanoEx.checked = false;
    if (chkCablesEx) chkCablesEx.checked = false;
    actualizarEstadoExistenteTramo('tramo');

    cargarHilosEnPanelLibre('tramo', { f: 0, n: 1, r: 1, pe: 0 });
    sincronizarSeccionPorRol('tramoRol', 'tramoSeccion', 'tramoCircuito');
    document.getElementById('modalTramo').classList.remove('oculto');
}

function cerrarModalTramo() {
    document.getElementById('modalTramo').classList.add('oculto');
}

function guardarTramoManual() {
    const desde = document.getElementById('tramoDesde').value;
    const hasta = document.getElementById('tramoHasta').value;
    const via = document.getElementById('tramoVia')?.value || 'TECHO';
    const tipoCano = document.getElementById('tramoTipoCano')?.value || 'CORRUGADO';
    const canoExistente = Boolean(document.getElementById('tramoCanoExistente')?.checked);
    const cablesExistentes = Boolean(document.getElementById('tramoCablesExistentes')?.checked);
    const circuito = document.getElementById('tramoCircuito')?.value || 'C2';
    const seccion = document.getElementById('tramoSeccion')?.value || '2.5';
    const rol = document.getElementById('tramoRol')?.value || 'ALIM_TUG';

    if (desde === hasta) {
        mostrarAlertaCorp('Misma Caja', 'Seleccioná dos cajas diferentes.');
        return;
    }

    let hilos = null;
    if (rol === 'PERSONALIZADO') {
        hilos = leerHilosDesdePanelLibre('tramo');
        if ((hilos.f + hilos.n + hilos.r + hilos.pe) === 0 && !cablesExistentes) {
            mostrarAlertaCorp('Sin Conductores', 'Seleccioná al menos 1 conductor en la configuración libre.');
            return;
        }
    }

    registrarHistorialCroquis();
    const nuevoTramo = {
        id: 'tr_' + Date.now(),
        desde,
        hasta,
        via,
        tipoCano,
        canoExistente,
        cablesExistentes,
        rol,
        hilos,
        circuito,
        seccion,
        curva: 0.12,
        fijado: false,
        nota: ''
    };
    estadoCroquis.tramos.push(nuevoTramo);
    tramoSeleccionadoId = nuevoTramo.id;
    elementoSeleccionadoId = null;

    cerrarModalTramo();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Agregado', 'Canalización 2.5D incorporada al cómputo.');
        }
    

function alTocarTramoSVG(evt, id) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        ignorarClickLienzo = true;
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        return;
    }

    evt.stopPropagation();
    ignorarClickLienzo = true;

    tramoSeleccionadoId = id;
    elementoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    origenConexionId = null;

    const trTocado = estadoCroquis.tramos.find(t => t.id === id);
    const a = trTocado ? estadoCroquis.elementos.find(e => e.id === trTocado.desde) : null;
    const b = trTocado ? estadoCroquis.elementos.find(e => e.id === trTocado.hasta) : null;
    const via = trTocado ? (trTocado.via || inferirViaTramo(a, b)) : 'TECHO';

    if (trTocado && via === 'TECHO' && !trTocado.fijado) {
        arrastrandoCurvaTramoId = id;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoCurvaTramoId = null;
    }

    renderizarTodoCroquis();
}

function actualizarCurvaTramoPorPuntero(tr, clientX, clientY, svg) {
    if (!tr || tr.fijado || !svg) return false;
    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    if (!a || !b) return false;

    const via = tr.via || inferirViaTramo(a, b);
    if (via !== 'TECHO') return false;

    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;

    const vbW = 500;
    const vbH = 490;
    const px = ((clientX - rect.left) / rect.width) * vbW;
    const py = ((clientY - rect.top) / rect.height) * vbH;

    const geom = calcularGeometriaPlano(vbW, vbH);
    const H = estadoCroquis.alto || 2.60;
    const pPlanoA = proyectarPunto3D(a.x, a.y, H, geom);
    const pPlanoB = proyectarPunto3D(b.x, b.y, H, geom);

    const dx = pPlanoB.px - pPlanoA.px;
    const dy = pPlanoB.py - pPlanoA.py;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return false;

    const midX = (pPlanoA.px + pPlanoB.px) / 2;
    const midY = (pPlanoA.py + pPlanoB.py) / 2;

    const dotNormal = (px - midX) * (-dy) + (py - midY) * dx;
    const rawCurva = (2 * dotNormal) / lenSq;
    const nuevaCurva = Math.max(-0.90, Math.min(0.90, Math.round(rawCurva * 100) / 100));

    const previa = typeof tr.curva === 'number' ? tr.curva : 0.12;
    if (Math.abs(nuevaCurva - previa) >= 0.01) {
        tr.curva = nuevaCurva;
        return true;
    }
    return false;
}

function flexionarTramoSeleccionado(delta) {
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;

    if (tr.fijado) {
        mostrarToast('Tramo Fijado', 'Tocá "Desfijar" para modificar la curvatura.');
        return;
    }

    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    const via = tr.via || inferirViaTramo(a, b);
    if (via !== 'TECHO') {
        mostrarToast('Solo en Techo / Losa', 'La curvatura flexible aplica a tramos por techo o losa.');
        return;
    }

    registrarHistorialCroquis();
    const actual = typeof tr.curva === 'number' && !Number.isNaN(tr.curva) ? tr.curva : 0.12;
    tr.curva = Math.max(-0.90, Math.min(0.90, Math.round((actual + delta) * 100) / 100));

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function toggleFijarTramoSeleccionado() {
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;

    registrarHistorialCroquis();
    tr.fijado = !tr.fijado;
    arrastrandoCurvaTramoId = null;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();

    if (tr.fijado) {
        mostrarToast('Tramo Fijado', 'Trazado bloqueado. Tocá "Desfijar" para volver a curvarlo.');
    } else {
        mostrarToast('Tramo Desfijado', 'Trazado habilitado para ajustar su arco.');
    }
}

function ciclarViaTramoSeleccionado() {
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;
    if (tr.fijado) {
        mostrarToast('Tramo Fijado', 'Tocá "Desfijar" para cambiar la vía de recorrido.');
        return;
    }
    registrarHistorialCroquis();

    const orden = ['TECHO', 'PARED', 'CONTRAPISO', 'CABLE_CANAL'];
    const actual = tr.via || 'TECHO';
    const siguiente = orden[(orden.indexOf(actual) + 1) % orden.length];
    tr.via = siguiente;
    if (siguiente === 'TECHO' && (typeof tr.curva !== 'number' || Number.isNaN(tr.curva))) {
        tr.curva = 0.12;
    }

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Recorrido Actualizado', `Trazado cambiado a ${siguiente}.`);
}

function abrirModalEditarTramo(idOpcional = null) {
    if (idOpcional) {
        tramoSeleccionadoId = idOpcional;
        elementoSeleccionadoId = null;
    }
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;

    const selVia = document.getElementById('editTramoVia');
    selVia.value = tr.via || 'TECHO';
    selVia.disabled = Boolean(tr.fijado);

    const selTipoCano = document.getElementById('editTramoTipoCano');
    if (selTipoCano) {
        selTipoCano.value = (tr.tipoCano && TIPOS_CANO_LABEL[tr.tipoCano])
            ? tr.tipoCano
            : (tr.via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');
    }

    const chkCanoEx = document.getElementById('editTramoCanoExistente');
    const chkCablesEx = document.getElementById('editTramoCablesExistentes');
    if (chkCanoEx) chkCanoEx.checked = Boolean(tr.canoExistente);
    if (chkCablesEx) chkCablesEx.checked = Boolean(tr.cablesExistentes);
    actualizarEstadoExistenteTramo('editTramo');

    document.getElementById('editTramoCircuito').value = tr.circuito || 'C1';
    document.getElementById('editTramoSeccion').value = String(tr.seccion || '2.5');
    document.getElementById('editTramoRol').value = tr.rol || 'ALIM_TUG';
    document.getElementById('editTramoNota').value = tr.nota || '';

    const esLibre = tr.rol === 'PERSONALIZADO';
    const condActual = obtenerConductoresDeTramo(tr);
    cargarHilosEnPanelLibre('editTramo', tr.hilos || condActual);

    const panelLibre = document.getElementById('panelHilosLibreEditTramo');
    if (panelLibre) {
        panelLibre.classList.toggle('oculto', !esLibre);
    }

    const btnDirecto = document.getElementById('btnEditTramoLibreDirecto');
    if (btnDirecto) {
        btnDirecto.classList.toggle('primary-action', esLibre);
    }

    actualizarPreviewLongitudEditTramo();
    document.getElementById('modalEditarTramo').classList.remove('oculto');
}

function cerrarModalEditarTramo() {
    document.getElementById('modalEditarTramo').classList.add('oculto');
}

function actualizarPreviewLongitudEditTramo() {
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    const infoEl = document.getElementById('editTramoHeaderInfo');
    if (!tr || !infoEl) return;

    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    const tagA = a ? a.tag : '?';
    const tagB = b ? b.tag : '?';
    const viaTmp = document.getElementById('editTramoVia')?.value || tr.via || 'TECHO';
    const L = calcularLongitudTramo25D({ ...tr, via: viaTmp });
    infoEl.innerText = `${tagA} → ${tagB} • Longitud 2.5D (${viaTmp}): ${L.toFixed(2).replace('.', ',')} m`;
}

function guardarEdicionTramo() {
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;

    const nuevoRol = document.getElementById('editTramoRol').value || 'ALIM_TUG';
    const canoExistente = Boolean(document.getElementById('editTramoCanoExistente')?.checked);
    const cablesExistentes = Boolean(document.getElementById('editTramoCablesExistentes')?.checked);
    let nuevosHilos = null;

    if (nuevoRol === 'PERSONALIZADO') {
        nuevosHilos = leerHilosDesdePanelLibre('editTramo');
        if ((nuevosHilos.f + nuevosHilos.n + nuevosHilos.r + nuevosHilos.pe) === 0 && !cablesExistentes) {
            mostrarAlertaCorp('Sin Conductores', 'Seleccioná al menos 1 conductor en la configuración libre.');
            return;
        }
    }

    registrarHistorialCroquis();
    if (!tr.fijado) {
        tr.via = document.getElementById('editTramoVia').value || 'TECHO';
        if (tr.via === 'TECHO' && (typeof tr.curva !== 'number' || Number.isNaN(tr.curva))) {
            tr.curva = 0.12;
        }
    }
    tr.tipoCano = document.getElementById('editTramoTipoCano')?.value || 'CORRUGADO';
    tr.canoExistente = canoExistente;
    tr.cablesExistentes = cablesExistentes;
    tr.circuito = document.getElementById('editTramoCircuito').value || 'C1';
    tr.seccion = document.getElementById('editTramoSeccion').value || '2.5';
    tr.rol = nuevoRol;
    tr.hilos = nuevosHilos;
    tr.nota = document.getElementById('editTramoNota').value.trim();

    cerrarModalEditarTramo();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();

    const cond = obtenerConductoresDeTramo(tr);
    const nombreCano = TIPOS_CANO_LABEL[tr.tipoCano] || tr.tipoCano;
    mostrarToast('Tramo Actualizado', `${nombreCano} • ${cond.resumenCorto} • ${tr.seccion.replace('.', ',')} mm²`);
}

function eliminarTramoSeleccionado() {
    if (!tramoSeleccionadoId) return;
    registrarHistorialCroquis();
    estadoCroquis.tramos = estadoCroquis.tramos.filter(t => t.id !== tramoSeleccionadoId);
    tramoSeleccionadoId = null;
    arrastrandoCurvaTramoId = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Eliminado', 'Se quitó la canalización del plano.');
}

function cambiarViaTramo(idx, nuevaVia) {
    const tr = estadoCroquis.tramos[idx];
    if (!tr) return;
    if (tr.fijado) {
        mostrarToast('Tramo Fijado', 'Desfijá el tramo en el plano para cambiar su vía.');
        renderizarTodoCroquis();
        return;
    }
    registrarHistorialCroquis();
    tr.via = nuevaVia;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function eliminarTramo(idx) {
    if (!estadoCroquis.tramos[idx]) return;
    registrarHistorialCroquis();
    const borrado = estadoCroquis.tramos[idx];
    if (borrado && borrado.id === tramoSeleccionadoId) {
        tramoSeleccionadoId = null;
    }
    estadoCroquis.tramos.splice(idx, 1);
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function accionEditarSeleccionActual() {
    if (tramoSeleccionadoId) {
        abrirModalEditarTramo();
    } else if (elementoSeleccionadoId) {
        abrirModalEditarElemento();
    } else if (aberturaSeleccionadaIndex !== null) {
        toggleFijarAberturaSeleccionada();
    }
}

function obtenerPuntosRecorridoPared(a, b) {
    const H = estadoCroquis.alto || 2.60;
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    const mA = a.muro || 'TECHO';
    const mB = b.muro || 'TECHO';

    if (mA === 'TECHO' && mB === 'TECHO') {
        return [{ x: a.x, y: a.y, z: zA }, { x: b.x, y: b.y, z: zB }];
    }
    if (mA === 'TECHO') {
        return [{ x: a.x, y: a.y, z: zA }, { x: b.x, y: b.y, z: H }, { x: b.x, y: b.y, z: zB }];
    }
    if (mB === 'TECHO') {
        return [{ x: a.x, y: a.y, z: zA }, { x: a.x, y: a.y, z: H }, { x: b.x, y: b.y, z: zB }];
    }

    const pol = obtenerGeometriaPoligonoAmbiente();
    const N = pol.muros.length;
    const idxA = pol.muros.findIndex(m => m.id === mA);
    const idxB = pol.muros.findIndex(m => m.id === mB);

    const pts = [{ x: a.x, y: a.y, z: zA }];

    if (idxA === -1 || idxB === -1 || idxA === idxB) {
        if (Math.abs(zB - zA) > 0.01) pts.push({ x: b.x, y: b.y, z: zA });
        pts.push({ x: b.x, y: b.y, z: zB });
        return pts;
    }

    // Camino 1: sentido horario a lo largo del perímetro
    const cwCorners = [];
    let distCW = 0;
    let cur = { x: a.x, y: a.y };
    let idx = idxA;
    while (idx !== idxB) {
        const vNext = pol.vertices[(idx + 1) % N];
        distCW += Math.hypot(vNext.x - cur.x, vNext.y - cur.y);
        cwCorners.push({ x: vNext.x, y: vNext.y, z: zA });
        cur = vNext;
        idx = (idx + 1) % N;
    }
    distCW += Math.hypot(b.x - cur.x, b.y - cur.y);

    // Camino 2: sentido antihorario a lo largo del perímetro
    const ccwCorners = [];
    let distCCW = 0;
    cur = { x: a.x, y: a.y };
    idx = idxA;
    while (idx !== idxB) {
        const vPrev = pol.vertices[idx];
        distCCW += Math.hypot(vPrev.x - cur.x, vPrev.y - cur.y);
        ccwCorners.push({ x: vPrev.x, y: vPrev.y, z: zA });
        cur = vPrev;
        idx = (idx - 1 + N) % N;
    }
    distCCW += Math.hypot(b.x - cur.x, b.y - cur.y);

    const mejoresEsquinas = distCW <= distCCW ? cwCorners : ccwCorners;
    mejoresEsquinas.forEach(c => pts.push(c));

    if (Math.abs(zB - zA) > 0.01) {
        pts.push({ x: b.x, y: b.y, z: zA });
    }
    pts.push({ x: b.x, y: b.y, z: zB });
    return pts;
}

function segmentoCruzaHuecoL(x1, y1, x2, y2, hueco) {
    if (!hueco) return false;
    const eps = 0.005;
    const minX = hueco.x1 + eps;
    const maxX = hueco.x2 - eps;
    const minY = hueco.y1 + eps;
    const maxY = hueco.y2 - eps;
    if (minX >= maxX || minY >= maxY) return false;

    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;

    const checks = [
        [-dx, x1 - minX],
        [ dx, maxX - x1],
        [-dy, y1 - minY],
        [ dy, maxY - y1]
    ];

    for (let i = 0; i < checks.length; i++) {
        const p = checks[i][0];
        const q = checks[i][1];
        if (Math.abs(p) < 1e-9) {
            if (q <= 0) return false;
        } else {
            const r = q / p;
            if (p < 0) {
                if (r > t1) return false;
                if (r > t0) t0 = r;
            } else {
                if (r < t0) return false;
                if (r < t1) t1 = r;
            }
        }
    }

    return t1 > t0 + 1e-6;
}

function calcularLongitudTramo25D(tramo) {
    if (!tramo) return 0;
    const a = (estadoCroquis.elementos || []).find(e => e.id === tramo.desde);
    const b = (estadoCroquis.elementos || []).find(e => e.id === tramo.hasta);
    if (!a || !b) return 0;

    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    const dz = Math.abs(zB - zA);
    const altoRaw = parseFloat(estadoCroquis.alto);
    const techo = Number.isFinite(altoRaw) && altoRaw > 0 ? altoRaw : 2.60;
    const via = tramo.via || inferirViaTramo(a, b);

    if (via === 'CABLE_CANAL') {
        const pol = obtenerGeometriaPoligonoAmbiente();
        let distPlanta = Math.hypot(dx, dy);

        if (pol.forma === 'L' && pol.hueco && segmentoCruzaHuecoL(a.x, a.y, b.x, b.y, pol.hueco)) {
            const cornerX = pol.invX ? pol.hueco.x2 : pol.hueco.x1;
            const cornerY = pol.invY ? pol.hueco.y1 : pol.hueco.y2;
            distPlanta = Math.hypot(cornerX - a.x, cornerY - a.y)
                       + Math.hypot(b.x - cornerX, b.y - cornerY);
        }

        return distPlanta + dz;
    }

    if (via === 'CONTRAPISO') {
        return zA + dx + dy + zB;
    }

    if (via === 'PARED') {
        const pts = obtenerPuntosRecorridoPared(a, b);
        let total = 0;
        for (let i = 1; i < pts.length; i++) {
            total += Math.abs(pts[i].x - pts[i - 1].x)
                   + Math.abs(pts[i].y - pts[i - 1].y)
                   + Math.abs(pts[i].z - pts[i - 1].z);
        }
        return total;
    }

    if (a.muro === 'TECHO' || b.muro === 'TECHO') {
        return dx + dy + dz;
    }

    return Math.abs(techo - zA) + dx + dy + Math.abs(techo - zB);
}

function esItemCanalizacion(item) {
    if (!item) return false;
    const rubro = String(item.rubro || '').toLowerCase();
    const desc = String(item.desc || item.material || '').toLowerCase();
    const unid = String(item.unid || item.unidad || '').trim().toUpperCase();

    if (unid === 'UNID' || unid === 'U' || unid === 'CAJA' || unid === 'BOLSA') {
        return false;
    }

    if (
        rubro.includes('accesorio') ||
        desc.includes('codo') ||
        desc.includes('curva') ||
        desc.includes('conector') ||
        desc.includes('grampa')
    ) {
        return false;
    }

    return rubro.includes('canalización') ||
        rubro.includes('canalizacion') ||
        desc.includes('caño') ||
        desc.includes('cable canal');
}

function calcularComputo25D() {
    if (
        typeof materialesEditadosDesdeCatalogo !== 'undefined' &&
        Array.isArray(materialesEditadosDesdeCatalogo) &&
        materialesEditadosDesdeCatalogo.length > 0
    ) {
        const itemsAdaptados = materialesEditadosDesdeCatalogo.map(it => ({
            rubro: (it.nota || 'Catálogo').split('•')[0].trim() || 'Catálogo',
            desc: it.material || '',
            cant: Number(it.cantidad || 0),
            unid: it.unidad || 'UNID'
        }));
        const canoTotal = itemsAdaptados
            .filter(esItemCanalizacion)
            .reduce((acc, it) => acc + (Number.isFinite(it.cant) ? it.cant : 0), 0);
        return {
            canoNeto: +canoTotal.toFixed(2),
            canoTotal: +canoTotal.toFixed(2),
            items: itemsAdaptados
        };
    }

    if (
        Array.isArray(estadoCroquis.itemsPersonalizados) &&
        estadoCroquis.itemsPersonalizados.length > 0
    ) {
        const canoTotal = estadoCroquis.itemsPersonalizados
            .filter(esItemCanalizacion)
            .reduce((acc, it) => {
                const c = Number(it.cant ?? it.cantidad ?? 0);
                return acc + (Number.isFinite(c) ? c : 0);
            }, 0);
        return {
            canoNeto: +canoTotal.toFixed(2),
            canoTotal: +canoTotal.toFixed(2),
            items: estadoCroquis.itemsPersonalizados,
            editadoEnMateriales: true
        };
    }

    const despRaw = parseFloat(estadoCroquis.desperdicio);
    const despPct = Number.isFinite(despRaw) ? Math.max(0, despRaw) : 10;
    const factorDesp = 1 + (despPct / 100);
    let canoNetoTotal = 0;

    const metrosPorTipoCano = {
        CORRUGADO: 0,
        PVC_RIGIDO: 0,
        CABLE_CANAL: 0,
        ACERO_LIVIANO: 0,
        ACERO_SEMIPESADO: 0,
        ACERO_GALVANIZADO: 0,
        FLEXIBLE_METALICO: 0
    };

    const cables = {
        f15: 0,  n15: 0,  pe15: 0,  ret15: 0,
        f25: 0,  n25: 0,  pe25: 0,  ret25: 0,
        f40: 0,  n40: 0,  pe40: 0,  ret40: 0,
        f60: 0,  n60: 0,  pe60: 0,  ret60: 0,
        f100: 0, n100: 0, pe100: 0, ret100: 0
    };

    (estadoCroquis.tramos || []).forEach(tr => {
        const L = calcularLongitudTramo25D(tr);
        if (L <= 0) return;

        const elA = (estadoCroquis.elementos || []).find(e => e.id === tr.desde);
        const elB = (estadoCroquis.elementos || []).find(e => e.id === tr.hasta);
        const via = tr.via || inferirViaTramo(elA, elB);

        // 1. Sumar cañería SOLO si NO está marcada como existente
        if (!tr.canoExistente) {
            canoNetoTotal += L;
            const tipoCano = (tr.tipoCano && Object.prototype.hasOwnProperty.call(metrosPorTipoCano, tr.tipoCano))
                ? tr.tipoCano
                : (via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');
            metrosPorTipoCano[tipoCano] += L;
        }

        // 2. Sumar conductores SOLO si NO están marcados como existentes
        if (!tr.cablesExistentes) {
            const Lhilo = L + 0.40;
            const sec = String(tr.seccion || '1.5').replace(',', '.');
            const cond = obtenerConductoresDeTramo(tr);

            if (sec === '10' || sec === '10.0') {
                cables.f100   += Lhilo * cond.f;
                cables.n100   += Lhilo * cond.n;
                cables.pe100  += Lhilo * cond.pe;
                cables.ret100 += Lhilo * cond.r;
            } else if (sec === '6' || sec === '6.0') {
                cables.f60    += Lhilo * cond.f;
                cables.n60    += Lhilo * cond.n;
                cables.pe60   += Lhilo * cond.pe;
                cables.ret60  += Lhilo * cond.r;
            } else if (sec === '4' || sec === '4.0') {
                cables.f40    += Lhilo * cond.f;
                cables.n40    += Lhilo * cond.n;
                cables.pe40   += Lhilo * cond.pe;
                cables.ret40  += Lhilo * cond.r;
            } else if (sec === '2.5') {
                cables.f25    += Lhilo * cond.f;
                cables.n25    += Lhilo * cond.n;
                cables.pe25   += Lhilo * cond.pe;
                cables.ret25  += Lhilo * cond.r;
            } else {
                cables.f15    += Lhilo * cond.f;
                cables.n15    += Lhilo * cond.n;
                cables.pe15   += Lhilo * cond.pe;
                cables.ret15  += Lhilo * cond.r;
            }
        }
    });

    let octoGrandes = 0, octoChicas = 0, rect10x5 = 0, cajasPaso = 0, gabinetes = 0, codosAccesorios = 0;
    let modPunto = 0, modComb = 0, modToma10 = 0, modToma20 = 0;

    (estadoCroquis.elementos || []).forEach(el => {
        if (el.tipo === 'BOCA_TECHO') octoGrandes++;
        else if (el.tipo === 'APLIQUE') octoChicas++;
        else if (el.tipo === 'CAJA_PASO') cajasPaso++;
        else if (el.tipo === 'TABLERO') gabinetes++;
        else if (el.tipo === 'CODO_CANERIA') codosAccesorios++;
        else if (el.tipo === 'ALIM_AMBIENTE') {
            // Punto de acometida / llegada de alimentación
        } else {
            rect10x5++;
            if (el.tipo === 'LLAVE_1P') modPunto += 1;
            else if (el.tipo === 'LLAVE_2P') modPunto += 2;
            else if (el.tipo === 'LLAVE_3P') modPunto += 3;
            else if (el.tipo === 'LLAVE_COMB') modComb += 1;
            else if (el.tipo === 'TOMA_10A') modToma10 += 1;
            else if (el.tipo === 'TOMA_DOBLE') modToma10 += 2;
            else if (el.tipo === 'TOMA_20A') modToma20 += 1;
            else if (el.tipo === 'TOMA_LLAVE_BANO') {
                modPunto += 1;
                modToma10 += 1;
            }
        }
    });

    const items = [];
    let sumaCanoTotal = 0;

    const definicionCanos = [
        { key: 'CORRUGADO',         rubro: 'Canalización',       largoComercial: 25, unidComercial: 'rollo/s × 25m', usaDiam: true },
        { key: 'PVC_RIGIDO',        rubro: 'Canalización',       largoComercial: 3,  unidComercial: 'tira/s × 3m',   usaDiam: true },
        { key: 'CABLE_CANAL',       rubro: 'Canalización Recta', largoComercial: 2,  unidComercial: 'tira/s × 2m',   usaDiam: false },
        { key: 'ACERO_LIVIANO',     rubro: 'Canalización Acero', largoComercial: 3,  unidComercial: 'tira/s × 3m',   usaDiam: true },
        { key: 'ACERO_SEMIPESADO',  rubro: 'Canalización Acero', largoComercial: 3,  unidComercial: 'tira/s × 3m',   usaDiam: true },
        { key: 'ACERO_GALVANIZADO', rubro: 'Canalización Acero', largoComercial: 3,  unidComercial: 'tira/s × 3m',   usaDiam: true },
        { key: 'FLEXIBLE_METALICO', rubro: 'Canalización',       largoComercial: 0,  unidComercial: '',              usaDiam: true }
    ];

    definicionCanos.forEach(def => {
        const neto = metrosPorTipoCano[def.key] || 0;
        if (neto <= 0) return;

        const totalMts = Math.ceil(neto * factorDesp);
        sumaCanoTotal += totalMts;

        const baseNombre = TIPOS_CANO_LABEL[def.key] || def.key;
        const diamTxt = def.usaDiam ? ` ${estadoCroquis.canoDiam}` : '';
        const envaseTxt = def.largoComercial > 0
            ? ` (~${Math.ceil(totalMts / def.largoComercial)} ${def.unidComercial})`
            : '';

        items.push({
            rubro: def.rubro,
            desc: `${baseNombre}${diamTxt}${envaseTxt}`,
            cant: totalMts,
            unid: 'MTS'
        });
    });

    if (codosAccesorios > 0) {
        items.push({
            rubro: 'Accesorios Cañería',
            desc: 'Codo / Curva / Accesorio de Giro 90° (Cañería Recta)',
            cant: codosAccesorios,
            unid: 'UNID'
        });
    }

    if (octoGrandes > 0) items.push({ rubro: 'Cajas', desc: 'Caja Octogonal Grande (Losa / Centro)', cant: octoGrandes, unid: 'UNID' });
    if (octoChicas > 0) items.push({ rubro: 'Cajas', desc: 'Caja Octogonal Chica / Mignon (Aplique)', cant: octoChicas, unid: 'UNID' });
    if (rect10x5 > 0) {
        items.push({ rubro: 'Cajas', desc: 'Caja Rectangular Embutir 10×5 cm', cant: rect10x5, unid: 'UNID' });
        items.push({ rubro: 'Mecanismos', desc: 'Conjunto Bastidor + Tapa 10×5 cm', cant: rect10x5, unid: 'UNID' });
    }
    if (cajasPaso > 0) items.push({ rubro: 'Cajas', desc: 'Caja de Paso / Derivación con Tapa', cant: cajasPaso, unid: 'UNID' });
    if (gabinetes > 0) items.push({ rubro: 'Tableros', desc: 'Gabinete Seccional DIN Embutir', cant: gabinetes, unid: 'UNID' });

    const definicionConductores = [
        { key: 'f15',    desc: 'Cable Unipolar 1,5 mm² IRAM 247-3 — Fase (Marrón)' },
        { key: 'n15',    desc: 'Cable Unipolar 1,5 mm² IRAM 247-3 — Neutro (Celeste)' },
        { key: 'ret15',  desc: 'Cable Unipolar 1,5 mm² IRAM 247-3 — Retorno / Puente (Negro/Blanco)' },
        { key: 'pe15',   desc: 'Cable Unipolar 1,5 mm² IRAM 247-3 — Protección PE (Verde/Amarillo)' },
        { key: 'f25',    desc: 'Cable Unipolar 2,5 mm² IRAM 247-3 — Fase (Marrón)' },
        { key: 'n25',    desc: 'Cable Unipolar 2,5 mm² IRAM 247-3 — Neutro (Celeste)' },
        { key: 'ret25',  desc: 'Cable Unipolar 2,5 mm² IRAM 247-3 — Retorno / Puente (Negro/Blanco)' },
        { key: 'pe25',   desc: 'Cable Unipolar 2,5 mm² IRAM 247-3 — Protección PE (Verde/Amarillo)' },
        { key: 'f40',    desc: 'Cable Unipolar 4,0 mm² IRAM 247-3 — Fase (Marrón)' },
        { key: 'n40',    desc: 'Cable Unipolar 4,0 mm² IRAM 247-3 — Neutro (Celeste)' },
        { key: 'ret40',  desc: 'Cable Unipolar 4,0 mm² IRAM 247-3 — Retorno / Auxiliar' },
        { key: 'pe40',   desc: 'Cable Unipolar 4,0 mm² IRAM 247-3 — Protección PE (Verde/Amarillo)' },
        { key: 'f60',    desc: 'Cable Unipolar 6,0 mm² IRAM 247-3 — Fase (Marrón)' },
        { key: 'n60',    desc: 'Cable Unipolar 6,0 mm² IRAM 247-3 — Neutro (Celeste)' },
        { key: 'ret60',  desc: 'Cable Unipolar 6,0 mm² IRAM 247-3 — Retorno / Auxiliar' },
        { key: 'pe60',   desc: 'Cable Unipolar 6,0 mm² IRAM 247-3 — Protección PE (Verde/Amarillo)' },
        { key: 'f100',   desc: 'Cable Unipolar 10,0 mm² IRAM 247-3 — Fase (Marrón)' },
        { key: 'n100',   desc: 'Cable Unipolar 10,0 mm² IRAM 247-3 — Neutro (Celeste)' },
        { key: 'ret100', desc: 'Cable Unipolar 10,0 mm² IRAM 247-3 — Retorno / Auxiliar' },
        { key: 'pe100',  desc: 'Cable Unipolar 10,0 mm² IRAM 247-3 — Protección PE (Verde/Amarillo)' }
    ];

    definicionConductores.forEach(c => {
        const mts = Math.ceil((cables[c.key] || 0) * factorDesp);
        if (mts > 0) {
            items.push({
                rubro: 'Conductores',
                desc: c.desc,
                cant: mts,
                unid: 'MTS'
            });
        }
    });

    if (modPunto > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Interruptor 1 Punto 10A', cant: modPunto, unid: 'UNID' });
    if (modComb > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Interruptor Combinación 10A', cant: modComb, unid: 'UNID' });
    if (modToma10 > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Tomacorriente 2P+T 10A', cant: modToma10, unid: 'UNID' });
    if (modToma20 > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Tomacorriente 2P+T 20A', cant: modToma20, unid: 'UNID' });

    return {
        canoNeto: +canoNetoTotal.toFixed(2),
        canoTotal: sumaCanoTotal,
        items
    };
}

function renderizarListaTramos() {
    const cont = document.getElementById('ui-lista-tramos');
    if (!cont) return;

    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];
    const elementos = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];

    if (tramos.length === 0) {
        cont.innerHTML = `
            <div style="text-align: center; padding: 12px 8px; font-size: 0.78rem; color: var(--ngc-text-faded); border: 1px dashed var(--ngc-privacy-border); border-radius: 8px;">
                Aún no hay tramos conectados. Usá <b>Conectar</b> en el plano o tocá <b>+ Conectar Tramo</b>.
            </div>
        `;
        return;
    }

    cont.innerHTML = tramos.map((tr, idx) => {
        const elA = elementos.find(e => e.id === tr.desde);
        const elB = elementos.find(e => e.id === tr.hasta);
        const tagA = elA ? elA.tag : '?';
        const tagB = elB ? elB.tag : '?';
        const via = tr.via || inferirViaTramo(elA, elB);
        const longM = calcularLongitudTramo25D(tr);
        const cond = obtenerConductoresDeTramo(tr);
        const secTxt = String(tr.seccion || '2.5').replace('.', ',');
        const nombreCano = TIPOS_CANO_LABEL[tr.tipoCano] || 'Caño Corrugado';
        const seleccionado = tr.id === tramoSeleccionadoId;
        const bordeEstilo = seleccionado
            ? 'border-color: var(--ngc-warning); background: rgba(245, 195, 59, 0.1);'
            : 'border-color: var(--ngc-privacy-border); background: var(--ngc-glass);';

        const badgesExist = [
            tr.canoExistente ? '<span style="font-size: 0.66rem; padding: 1px 5px; border-radius: 4px; background: rgba(245, 158, 11, 0.18); color: var(--ngc-warning);">Caño exist.</span>' : '',
            tr.cablesExistentes ? '<span style="font-size: 0.66rem; padding: 1px 5px; border-radius: 4px; background: rgba(245, 158, 11, 0.18); color: var(--ngc-warning);">Cables exist.</span>' : ''
        ].filter(Boolean).join(' ');

        return `
            <div style="border: 1px solid; ${bordeEstilo} border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
                    <div style="min-width: 0; flex: 1;">
                        <div style="font-size: 0.82rem; font-weight: 800; color: var(--ngc-text-main); display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                            <span>${escapeHtml(tagA)} → ${escapeHtml(tagB)}</span>
                            <span style="font-size: 0.72rem; padding: 1px 6px; border-radius: 4px; background: rgba(35, 116, 225, 0.15); color: var(--ngc-neon);">
                                ${longM.toFixed(2).replace('.', ',')} m
                            </span>
                            <span style="font-size: 0.7rem; padding: 1px 6px; border-radius: 4px; background: rgba(49, 162, 76, 0.14); color: var(--success-green);">
                                ${escapeHtml(tr.circuito || 'C1')}
                            </span>
                            ${badgesExist}
                            ${tr.fijado ? '<i class="fa-solid fa-lock" style="font-size: 0.7rem; color: var(--ngc-warning);" title="Tramo fijado"></i>' : ''}
                        </div>
                        <div style="font-size: 0.72rem; color: var(--ngc-text-faded); margin-top: 2px;">
                            ${escapeHtml(nombreCano)} • ${escapeHtml(cond.resumenCorto)} • ${secTxt} mm²${tr.nota ? ' • ' + escapeHtml(tr.nota) : ''}
                        </div>
                    </div>

                    <div style="display: flex; align-items: center; gap: 4px; flex-shrink: 0;">
                        <select class="corp-input" style="padding: 4px 6px; font-size: 0.72rem; width: auto; height: 28px;" onchange="cambiarViaTramo(${idx}, this.value)" ${tr.fijado ? 'disabled' : ''}>
                            <option value="TECHO" ${via === 'TECHO' ? 'selected' : ''}>Techo</option>
                            <option value="PARED" ${via === 'PARED' ? 'selected' : ''}>Pared</option>
                            <option value="CONTRAPISO" ${via === 'CONTRAPISO' ? 'selected' : ''}>Piso</option>
                            <option value="CABLE_CANAL" ${via === 'CABLE_CANAL' ? 'selected' : ''}>Recta</option>
                        </select>
                        <button type="button" class="corp-btn-small primary-action" style="padding: 4px 7px; height: 28px;" onclick="abrirModalEditarTramo('${escapeJs(tr.id)}')" title="Configurar tramo">
                            <i class="fa-solid fa-sliders"></i>
                        </button>
                        <button type="button" class="corp-btn-small danger" style="padding: 4px 7px; height: 28px;" onclick="eliminarTramo(${idx})" title="Eliminar tramo">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
            }
                    

function renderizarListaComputo(computoPrecalc = null) {
    const computo = computoPrecalc || calcularComputo25D();
    const elementos = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];

    const totalCajas = elementos.filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length;
    const totalTramos = tramos.length;
    const totalCano = computo.canoTotal || 0;
    const totalItems = Array.isArray(computo.items) ? computo.items.length : 0;

    const kpiCajas = document.getElementById('kpiCajasTotal');
    const kpiTramos = document.getElementById('kpiTramosTotal');
    const kpiCano = document.getElementById('kpiCanoTotal');
    const kpiItems = document.getElementById('kpiItemsComputo');

    if (kpiCajas) kpiCajas.innerText = String(totalCajas);
    if (kpiTramos) kpiTramos.innerText = String(totalTramos);
    if (kpiCano) kpiCano.innerText = `${totalCano} m`;
    if (kpiItems) kpiItems.innerText = String(totalItems);

    const esEditadoCatalogo = Boolean(
        (Array.isArray(materialesEditadosDesdeCatalogo) && materialesEditadosDesdeCatalogo.length > 0) ||
        computo.editadoEnMateriales
    );
    const bannerCat = document.getElementById('bannerMaterialesCatalogo');
    const btnRecalc = document.getElementById('btnRecalcularGeometria');
    if (bannerCat) bannerCat.classList.toggle('oculto', !esEditadoCatalogo);
    if (btnRecalc) btnRecalc.classList.toggle('oculto', !esEditadoCatalogo);

    const cont = document.getElementById('ui-lista-computo');
    if (!cont) return;

    if (totalItems === 0) {
        cont.innerHTML = `
            <div style="text-align: center; padding: 12px 8px; font-size: 0.78rem; color: var(--ngc-text-faded); border: 1px dashed var(--ngc-privacy-border); border-radius: 8px;">
                Agregá puntos o conectá tramos en el plano para calcular automáticamente caños, cables, cajas y módulos.
            </div>
        `;
        return;
    }

    cont.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 6px;">
            ${computo.items.map(it => `
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; background: var(--ngc-glass); border: 1px solid var(--ngc-privacy-border); border-radius: 7px; padding: 7px 9px;">
                    <div style="min-width: 0; flex: 1;">
                        <span style="display: inline-block; font-size: 0.64rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; color: var(--ngc-neon); margin-bottom: 1px;">
                            ${escapeHtml(it.rubro || 'Material')}
                        </span>
                        <div style="font-size: 0.78rem; font-weight: 600; color: var(--ngc-text-main); line-height: 1.3;">
                            ${escapeHtml(it.desc || '')}
                        </div>
                    </div>
                    <div style="flex-shrink: 0; text-align: right; background: var(--ngc-bg-input); border: 1px solid var(--ngc-privacy-border); border-radius: 6px; padding: 4px 8px;">
                        <strong style="font-size: 0.84rem; color: var(--ngc-text-main);">${it.cant}</strong>
                        <span style="font-size: 0.66rem; font-weight: 700; color: var(--ngc-text-faded); margin-left: 2px;">${escapeHtml(it.unid || 'UNID')}</span>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

// ==========================================================================
// INTERACCIÓN TÁCTIL Y CONVERSIÓN DE COORDENADAS SVG (2D Y 3D CUBO)
// ==========================================================================
function sincronizarControlesModoInteraccion() {
    const btnExp = document.getElementById('btnModoExplorar');
    const btnMover = document.getElementById('btnModoMover');
    const btnCon = document.getElementById('btnModoConectar');
    const wrap = document.getElementById('croquis-canvas-wrap');

    if (btnExp) btnExp.className = modoInteraccion === 'explorar' ? 'corp-btn-small primary-action croq-mobile-only-btn' : 'corp-btn-small croq-mobile-only-btn';
    if (btnMover) btnMover.className = modoInteraccion === 'mover' ? 'corp-btn-small primary-action' : 'corp-btn-small';
    if (btnCon) btnCon.className = modoInteraccion === 'conectar' ? 'corp-btn-small primary-action' : 'corp-btn-small';

    if (wrap) {
        wrap.classList.toggle('modo-explorar', modoInteraccion === 'explorar' && !elementoPendienteColocar);
        wrap.style.cursor = elementoPendienteColocar ? 'crosshair' : '';
    }

    const hint = document.getElementById('ui-hint-plano');
    if (hint) {
        if (elementoPendienteColocar) {
            const nom = PRESETS_ELEMENTOS[elementoPendienteColocar]?.nombre || elementoPendienteColocar;
            hint.innerHTML = `<strong style="color:var(--ngc-neon);">Modo Ubicar:</strong> Tocá en el croquis dónde colocar <b>${escapeHtml(nom)}</b> (tocá el mismo botón o ESC para cancelar).`;
        } else if (modoInteraccion === 'explorar') {
            hint.innerHTML = 'Modo Explorar: tocá una caja o cable para configurarlo. Activá <b>Mover</b> para arrastrar cajas.';
        } else if (modoInteraccion === 'conectar') {
            hint.innerHTML = 'Modo Conectar: tocá la caja de origen y luego la caja de destino para tender cañería.';
        } else {
            hint.innerHTML = 'Modo Mover: arrastrá cualquier caja sobre muros o losa, o tocá un cable para configurarlo.';
        }
    }
}

function cambiarModoInteraccion(modo) {
    modoInteraccion = modo;
    origenConexionId = null;
    arrastrandoId = null;
    sincronizarControlesModoInteraccion();
    renderizarTodoCroquis();
}

function zoomPlano(delta) {
    zoomCanvas = Math.max(0.7, Math.min(2.4, +(zoomCanvas + delta).toFixed(2)));
    aplicarTransformZoomPlano();
}

function resetZoomPlano() {
    zoomCanvas = 1;
    panX = 0;
    panY = 0;
    aplicarTransformZoomPlano();
}

function aplicarTransformZoomPlano() {
    const txt = document.getElementById('txtZoomPlano');
    if (txt) txt.innerText = `${Math.round(zoomCanvas * 100)}%`;

    const svg = document.querySelector('#ui-svg-croquis svg');
    if (svg) {
        svg.style.transformOrigin = 'center center';
        svg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoomCanvas})`;
    }
}

function inicializarZoomTactilPlano() {
    const wrap = document.getElementById('croquis-canvas-wrap');
    if (!wrap) return;

    const punterosActivos = new Map();
    let distPinchInicial = 0;
    let zoomPinchInicial = 1;

    wrap.addEventListener('touchmove', e => {
        e.preventDefault();
    }, { passive: false });

    wrap.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        punterosActivos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        try {
            wrap.setPointerCapture(e.pointerId);
        } catch (_) {}

        if (punterosActivos.size === 2) {
            paneandoLienzo = false;
            arrastrandoId = null;
            arrastrandoCurvaTramoId = null;
            arrastrandoAberturaIndex = null;
            const pts = Array.from(punterosActivos.values());
            distPinchInicial = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            zoomPinchInicial = zoomCanvas;
            return;
        }

        if (arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null) return;

        paneandoLienzo = true;
        panInicioX = e.clientX - panX;
        panInicioY = e.clientY - panY;
        wrap.classList.add('is-panning');
    });

    wrap.addEventListener('pointermove', e => {
        if (punterosActivos.has(e.pointerId)) {
            punterosActivos.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (punterosActivos.size === 2) {
            const pts = Array.from(punterosActivos.values());
            const distActual = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (distPinchInicial > 0) {
                zoomCanvas = Math.max(0.7, Math.min(2.4, +(zoomPinchInicial * (distActual / distPinchInicial)).toFixed(2)));
                aplicarTransformZoomPlano();
            }
            ignorarClickLienzo = true;
            return;
        }

        if (arrastrandoAberturaIndex !== null) {
            const svg = wrap.querySelector('svg');
            if (!svg) return;

            const ab = (estadoCroquis.aberturas || [])[arrastrandoAberturaIndex];
            if (!ab || ab.fijado) {
                arrastrandoAberturaIndex = null;
                return;
            }

            const pol = obtenerGeometriaPoligonoAmbiente();
            const muroObj = pol.muros.find(m => m.id === ab.pared);
            if (!muroObj || muroObj.longitud <= 0.05) return;

            const rect = svg.getBoundingClientRect();
            const vbW = 500;
            const vbH = 490;
            const px = ((e.clientX - rect.left) / rect.width) * vbW;
            const py = ((e.clientY - rect.top) / rect.height) * vbH;

            const geom = calcularGeometriaPlano(vbW, vbH);
            const zRef = ab.tipo.startsWith('VENTAN') ? (ab.z ?? 0.90) : 0;
            const fDrag = modoVista3D ? factorEscalaPerspectiva3D(zRef) : 1;
            const cx = geom.ox + geom.roomW / 2;
            const cy = geom.oy + geom.roomH / 2;
            const planoX = cx + (px - cx) / fDrag;
            const planoY = cy + (py - cy) / fDrag;

            const rx = (planoX - geom.ox) / geom.scale;
            const ry = (planoY - geom.oy) / geom.scale;

            const ux = (muroObj.x2 - muroObj.x1) / muroObj.longitud;
            const uy = (muroObj.y2 - muroObj.y1) / muroObj.longitud;
            const proj = (rx - muroObj.x1) * ux + (ry - muroObj.y1) * uy - (ab.ancho / 2);
            const maxOff = Math.max(0, +(muroObj.longitud - ab.ancho).toFixed(2));
            const nuevoOff = Math.max(0, Math.min(maxOff, Math.round(proj * 20) / 20));

            if (Math.abs(nuevoOff - ab.offset) > 0.001) {
                ab.offset = nuevoOff;
                arrastreMovio = true;
                renderizarTodoCroquis();
            }
            return;
        }

        if (arrastrandoCurvaTramoId) {
            const svg = wrap.querySelector('svg');
            if (!svg) return;

            const tr = estadoCroquis.tramos.find(item => item.id === arrastrandoCurvaTramoId);
            if (!tr || tr.fijado) {
                arrastrandoCurvaTramoId = null;
                return;
            }

            if (actualizarCurvaTramoPorPuntero(tr, e.clientX, e.clientY, svg)) {
                arrastreMovio = true;
                renderizarTodoCroquis();
            }
            return;
        }

        if (arrastrandoId) {
            const svg = wrap.querySelector('svg');
            if (!svg) return;

            const el = estadoCroquis.elementos.find(item => item.id === arrastrandoId);
            if (!el || el.fijado) {
                arrastrandoId = null;
                return;
            }

            const rect = svg.getBoundingClientRect();
            const vbW = 500;
            const vbH = 490;
            const px = ((e.clientX - rect.left) / rect.width) * vbW;
            const py = ((e.clientY - rect.top) / rect.height) * vbH;

            const geom = calcularGeometriaPlano(vbW, vbH);
            const fDrag = modoVista3D ? factorEscalaPerspectiva3D(el.z ?? 0) : 1;
            const cx = geom.ox + geom.roomW / 2;
            const cy = geom.oy + geom.roomH / 2;
            const planoX = cx + (px - cx) / fDrag;
            const planoY = cy + (py - cy) / fDrag;

            const rx = Math.max(0, Math.min(estadoCroquis.ancho, (planoX - geom.ox) / geom.scale));
            const ry = Math.max(0, Math.min(estadoCroquis.largo, (planoY - geom.oy) / geom.scale));

            const prevX = el.x;
            const prevY = el.y;
            const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
            if (preset.pared) {
                const snap = ajustarAParedCercana(rx, ry);
                el.x = snap.x;
                el.y = snap.y;
                el.muro = snap.muro;
                el.rot = snap.rot;
            } else {
                const pt = clampPuntoEnAmbiente(rx, ry, 0.05);
                el.x = pt.x;
                el.y = pt.y;
                el.muro = 'TECHO';
                el.rot = 0;
            }

            if (Math.abs(el.x - prevX) > 0.001 || Math.abs(el.y - prevY) > 0.001) {
                arrastreMovio = true;
            }

            renderizarTodoCroquis();
            return;
        }

        if (paneandoLienzo) {
            const nx = e.clientX - panInicioX;
            const ny = e.clientY - panInicioY;
            if (Math.hypot(nx - panX, ny - panY) > 4) {
                ignorarClickLienzo = true;
            }
            panX = nx;
            panY = ny;
            aplicarTransformZoomPlano();
        }
    });

    const finalizarArrastre = e => {
        if (e && punterosActivos.has(e.pointerId)) {
            punterosActivos.delete(e.pointerId);
            try {
                if (wrap.hasPointerCapture && wrap.hasPointerCapture(e.pointerId)) {
                    wrap.releasePointerCapture(e.pointerId);
                }
            } catch (_) {}
        }

        if (punterosActivos.size === 1) {
            const restante = Array.from(punterosActivos.values())[0];
            distPinchInicial = 0;
            paneandoLienzo = true;
            panInicioX = restante.x - panX;
            panInicioY = restante.y - panY;
            wrap.classList.add('is-panning');
            return;
        }

        distPinchInicial = 0;

        if (arrastrandoAberturaIndex !== null) {
            ignorarClickLienzo = true;
            if (arrastreMovio && arrastreSnapshotPendiente) {
                registrarHistorialCroquis(arrastreSnapshotPendiente);
            }
            arrastrandoAberturaIndex = null;
            arrastreSnapshotPendiente = null;
            arrastreMovio = false;
            guardarEstadoLocal(true);
        }

        if (arrastrandoCurvaTramoId) {
            ignorarClickLienzo = true;
            if (arrastreMovio && arrastreSnapshotPendiente) {
                registrarHistorialCroquis(arrastreSnapshotPendiente);
            }
            arrastrandoCurvaTramoId = null;
            arrastreSnapshotPendiente = null;
            arrastreMovio = false;
            guardarEstadoLocal(true);
        }

        if (arrastrandoId) {
            ignorarClickLienzo = true;
            if (arrastreMovio && arrastreSnapshotPendiente) {
                registrarHistorialCroquis(arrastreSnapshotPendiente);
            }
            arrastrandoId = null;
            arrastreSnapshotPendiente = null;
            arrastreMovio = false;
            guardarEstadoLocal(true);
        }

        if (paneandoLienzo) {
            paneandoLienzo = false;
            wrap.classList.remove('is-panning');
        }
    };

    wrap.addEventListener('pointerup', finalizarArrastre);
    wrap.addEventListener('pointercancel', finalizarArrastre);
}

function alTocarElementoSVG(evt, id) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        ignorarClickLienzo = true;
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        return;
    }

    evt.stopPropagation();
    ignorarClickLienzo = true;

    if (modoInteraccion === 'conectar') {
        if (!origenConexionId) {
            origenConexionId = id;
            elementoSeleccionadoId = id;
            tramoSeleccionadoId = null;
            aberturaSeleccionadaIndex = null;
            renderizarTodoCroquis();
            mostrarToast('Origen Seleccionado', 'Ahora tocá la caja o codo de destino.');
        } else if (origenConexionId === id) {
            origenConexionId = null;
            renderizarTodoCroquis();
        } else {
            const desde = origenConexionId;
            origenConexionId = null;
            elementoSeleccionadoId = id;
            tramoSeleccionadoId = null;
            aberturaSeleccionadaIndex = null;
            conectarDosCajas(desde, id);
        }
        return;
    }

    elementoSeleccionadoId = id;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;

    const elTocado = estadoCroquis.elementos.find(e => e.id === id);
    if (modoInteraccion === 'mover' && elTocado && !elTocado.fijado) {
        arrastrandoId = id;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoId = null;
    }

    renderizarTodoCroquis();
}

function alHacerClickLienzo(evt) {
    if (arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null || ignorarClickLienzo) {
        ignorarClickLienzo = false;
        return;
    }
    if (elementoPendienteColocar) {
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        return;
    }
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    origenConexionId = null;
    renderizarTodoCroquis();
}
        
function calcularGeometriaPlano(vbW, vbH) {
    const padX = 68;
    const padTop = 58;
    const padBot = 62;
    const availW = vbW - padX * 2;
    const availH = vbH - padTop - padBot;

    const W = estadoCroquis.ancho || 3.5;
    const L = estadoCroquis.largo || 3.2;
    const scale = Math.min(availW / W, availH / L);
    const roomW = W * scale;
    const roomH = L * scale;
    const ox = (vbW - roomW) / 2;
    const oy = padTop + (availH - roomH) / 2;

    return { ox, oy, roomW, roomH, scale };
}

// ==========================================================================
// RENDERIZADO VECTORIAL SVG (CUBO 3D CENITAL + PLANTA 2D DESDE ARRIBA)
// ==========================================================================
function generarSVGCroquis(mostrarSeleccion = true) {
    const vbW = 500;
    const vbH = 490;
    const geom = calcularGeometriaPlano(vbW, vbH);
    const { ox, oy, roomW, roomH, scale } = geom;
    const pol = obtenerGeometriaPoligonoAmbiente();
    const W = pol.W;
    const L = pol.L;
    const H = estadoCroquis.alto || 2.60;
    const esL = pol.forma === 'L';

    const segmentosMurosSolidos = [];
    const segmentosEstructuraTenue = [];
    const segmentosTramosPx = [];
    const segmentosCotasPx = [];
    const cajasCotas = [];
    const cajasAberturas = [];

    // Registrar muros exteriores del perímetro principal como obstáculos sólidos
    pol.vertices.forEach((v1, idx) => {
        const v2 = pol.vertices[(idx + 1) % pol.vertices.length];
        segmentosMurosSolidos.push({
            x1: ox + v1.x * scale,
            y1: oy + v1.y * scale,
            x2: ox + v2.x * scale,
            y2: oy + v2.y * scale
        });
    });

    const ptsTecho = pol.vertices.map(v => `${(ox + v.x * scale).toFixed(1)},${(oy + v.y * scale).toFixed(1)}`).join(' ');

    let s = `<svg viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" onclick="alHacerClickLienzo(event)">`;
    s += `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="#ffffff"/>`;

    // Fondo exterior (plano de techo en 3D o planta general en 2D)
    s += `<polygon points="${ptsTecho}" fill="${modoVista3D ? '#f8fafc' : '#fafafa'}" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>`;

    // Estructura de profundidad en perspectiva cenital (Cubo / Prisma 3D) o grilla 2D
    if (modoVista3D) {
        const verticesPiso = pol.vertices.map(v => proyectarPunto3D(v.x, v.y, 0, geom));
        const ptsPiso = verticesPiso.map(p => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');

        s += `<defs><clipPath id="clipPisoCroquis"><polygon points="${ptsPiso}"/></clipPath></defs>`;
        s += `<polygon points="${ptsPiso}" fill="#f1f5f9" stroke="none"/>`;

        s += `<g clip-path="url(#clipPisoCroquis)">`;
        for (let gx = 0.5; gx < W; gx += 0.5) {
            const g1 = proyectarPunto3D(gx, 0, 0, geom);
            const g2 = proyectarPunto3D(gx, L, 0, geom);
            s += `<line x1="${g1.px.toFixed(1)}" y1="${g1.py.toFixed(1)}" x2="${g2.px.toFixed(1)}" y2="${g2.py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
        }
        for (let gy = 0.5; gy < L; gy += 0.5) {
            const g1 = proyectarPunto3D(0, gy, 0, geom);
            const g2 = proyectarPunto3D(W, gy, 0, geom);
            s += `<line x1="${g1.px.toFixed(1)}" y1="${g1.py.toFixed(1)}" x2="${g2.px.toFixed(1)}" y2="${g2.py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
        }
        s += `</g>`;

        s += `<polygon points="${ptsPiso}" fill="none" stroke="#64748b" stroke-width="1.6" stroke-linejoin="round"/>`;

        verticesPiso.forEach((p1, idx) => {
            const p2 = verticesPiso[(idx + 1) % verticesPiso.length];
            segmentosEstructuraTenue.push({ x1: p1.px, y1: p1.py, x2: p2.px, y2: p2.py });
        });

        pol.vertices.forEach((v, idx) => {
            const topX = ox + v.x * scale;
            const topY = oy + v.y * scale;
            const bot = verticesPiso[idx];
            s += `<line x1="${topX.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${bot.px.toFixed(1)}" y2="${bot.py.toFixed(1)}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4,3"/>`;
            segmentosEstructuraTenue.push({ x1: topX, y1: topY, x2: bot.px, y2: bot.py });
        });
    } else {
        s += `<defs><clipPath id="clipPlanta2DCroquis"><polygon points="${ptsTecho}"/></clipPath></defs>`;
        s += `<g clip-path="url(#clipPlanta2DCroquis)">`;
        for (let gx = 0.5; gx < W; gx += 0.5) {
            const px = ox + gx * scale;
            s += `<line x1="${px.toFixed(1)}" y1="${oy.toFixed(1)}" x2="${px.toFixed(1)}" y2="${(oy + roomH).toFixed(1)}" stroke="#f1f5f9" stroke-width="1"/>`;
        }
        for (let gy = 0.5; gy < L; gy += 0.5) {
            const py = oy + gy * scale;
            s += `<line x1="${ox.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(ox + roomW).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#f1f5f9" stroke-width="1"/>`;
        }
        s += `</g>`;
    }

    s += `<polygon points="${ptsTecho}" fill="none" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>`;

    // Cotas exteriores
    if (!esL) {
        s += `<line x1="${ox}" y1="${oy - 22}" x2="${ox + roomW}" y2="${oy - 22}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox}" y1="${oy - 27}" x2="${ox}" y2="${oy - 17}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox + roomW}" y1="${oy - 27}" x2="${ox + roomW}" y2="${oy - 17}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<rect x="${ox + roomW / 2 - 28}" y="${oy - 30}" width="56" height="15" fill="#ffffff"/>`;
        s += `<text x="${ox + roomW / 2}" y="${oy - 19}" fill="#0f172a" font-size="10.5" font-weight="bold" text-anchor="middle">${W.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: ox + roomW / 2 - 30, y1: oy - 31, x2: ox + roomW / 2 + 30, y2: oy - 14 });
        segmentosEstructuraTenue.push({ x1: ox, y1: oy - 22, x2: ox + roomW, y2: oy - 22 });

        s += `<line x1="${ox - 22}" y1="${oy}" x2="${ox - 22}" y2="${oy + roomH}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox - 27}" y1="${oy}" x2="${ox - 17}" y2="${oy}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox - 27}" y1="${oy + roomH}" x2="${ox - 17}" y2="${oy + roomH}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${ox - 28}" y="${oy + roomH / 2}" fill="#0f172a" font-size="10.5" font-weight="bold" text-anchor="middle" transform="rotate(-90 ${ox - 28} ${oy + roomH / 2})">${L.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: ox - 36, y1: oy + roomH / 2 - 28, x2: ox - 16, y2: oy + roomH / 2 + 28 });
        segmentosEstructuraTenue.push({ x1: ox - 22, y1: oy, x2: ox - 22, y2: oy + roomH });
    } else {
        const topX1 = pol.invY ? ox : (pol.invX ? ox + (W - pol.w2) * scale : ox);
        const topX2 = pol.invY ? ox + roomW : (pol.invX ? ox + roomW : ox + pol.w2 * scale);
        const topVal = pol.invY ? W : pol.w2;

        const botX1 = !pol.invY ? ox : (pol.invX ? ox + (W - pol.w2) * scale : ox);
        const botX2 = !pol.invY ? ox + roomW : (pol.invX ? ox + roomW : ox + pol.w2 * scale);
        const botVal = !pol.invY ? W : pol.w2;

        const leftY1 = !pol.invX ? oy : (pol.invY ? oy : oy + (L - pol.l2) * scale);
        const leftY2 = !pol.invX ? oy + roomH : (pol.invY ? oy + pol.l2 * scale : oy + roomH);
        const leftVal = !pol.invX ? L : pol.l2;

        const rightY1 = pol.invX ? oy : (pol.invY ? oy : oy + (L - pol.l2) * scale);
        const rightY2 = pol.invX ? oy + roomH : (pol.invY ? oy + pol.l2 * scale : oy + roomH);
        const rightVal = pol.invX ? L : pol.l2;

        s += `<line x1="${topX1.toFixed(1)}" y1="${oy - 20}" x2="${topX2.toFixed(1)}" y2="${oy - 20}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${topX1.toFixed(1)}" y1="${oy - 25}" x2="${topX1.toFixed(1)}" y2="${oy - 15}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${topX2.toFixed(1)}" y1="${oy - 25}" x2="${topX2.toFixed(1)}" y2="${oy - 15}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${((topX1 + topX2) / 2).toFixed(1)}" y="${oy - 24}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle">${topVal.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: (topX1 + topX2) / 2 - 26, y1: oy - 34, x2: (topX1 + topX2) / 2 + 26, y2: oy - 18 });
        segmentosEstructuraTenue.push({ x1: topX1, y1: oy - 20, x2: topX2, y2: oy - 20 });

        const yCotaBot = oy + roomH + 14;
        s += `<line x1="${botX1.toFixed(1)}" y1="${yCotaBot}" x2="${botX2.toFixed(1)}" y2="${yCotaBot}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${botX1.toFixed(1)}" y1="${yCotaBot - 4}" x2="${botX1.toFixed(1)}" y2="${yCotaBot + 4}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${botX2.toFixed(1)}" y1="${yCotaBot - 4}" x2="${botX2.toFixed(1)}" y2="${yCotaBot + 4}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${((botX1 + botX2) / 2).toFixed(1)}" y="${yCotaBot + 11}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle">${botVal.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: (botX1 + botX2) / 2 - 26, y1: yCotaBot - 2, x2: (botX1 + botX2) / 2 + 26, y2: yCotaBot + 15 });

        s += `<line x1="${ox - 20}" y1="${leftY1.toFixed(1)}" x2="${ox - 20}" y2="${leftY2.toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox - 25}" y1="${leftY1.toFixed(1)}" x2="${ox - 15}" y2="${leftY1.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox - 25}" y1="${leftY2.toFixed(1)}" x2="${ox - 15}" y2="${leftY2.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${ox - 26}" y="${((leftY1 + leftY2) / 2).toFixed(1)}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle" transform="rotate(-90 ${ox - 26} ${((leftY1 + leftY2) / 2).toFixed(1)})">${leftVal.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: ox - 34, y1: (leftY1 + leftY2) / 2 - 26, x2: ox - 15, y2: (leftY1 + leftY2) / 2 + 26 });
        segmentosEstructuraTenue.push({ x1: ox - 20, y1: leftY1, x2: ox - 20, y2: leftY2 });

        const xCotaDer = ox + roomW + 20;
        s += `<line x1="${xCotaDer}" y1="${rightY1.toFixed(1)}" x2="${xCotaDer}" y2="${rightY2.toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${xCotaDer - 5}" y1="${rightY1.toFixed(1)}" x2="${xCotaDer + 5}" y2="${rightY1.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${xCotaDer - 5}" y1="${rightY2.toFixed(1)}" x2="${xCotaDer + 5}" y2="${rightY2.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${xCotaDer + 11}" y="${((rightY1 + rightY2) / 2).toFixed(1)}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle" transform="rotate(90 ${xCotaDer + 11} ${((rightY1 + rightY2) / 2).toFixed(1)})">${rightVal.toFixed(2)} m</text>`;
        cajasCotas.push({ x1: xCotaDer - 3, y1: (rightY1 + rightY2) / 2 - 26, x2: xCotaDer + 20, y2: (rightY1 + rightY2) / 2 + 26 });
        segmentosEstructuraTenue.push({ x1: xCotaDer, y1: rightY1, x2: xCotaDer, y2: rightY2 });
    }

    // Aberturas vectoriales (con resaltado de selección y altura dinámica en ventanas)
    (estadoCroquis.aberturas || []).forEach((ab, idxAb) => {
        const muroObj = pol.muros.find(m => m.id === ab.pared);
        if (!muroObj || muroObj.longitud <= 0.05) return;

        const maxMuro = muroObj.longitud;
        const lenM = Math.min(ab.ancho, maxMuro);
        const offM = Math.min(ab.offset, Math.max(0, maxMuro - lenM));
        const abW = lenM * scale;
        const esAbSel = mostrarSeleccion && idxAb === aberturaSeleccionadaIndex;

        const ux = (muroObj.x2 - muroObj.x1) / muroObj.longitud;
        const uy = (muroObj.y2 - muroObj.y1) / muroObj.longitud;
        const nx = muroObj.nx;
        const ny = muroObj.ny;

        const x1 = muroObj.x1 + ux * offM;
        const y1 = muroObj.y1 + uy * offM;
        const x2 = muroObj.x1 + ux * (offM + lenM);
        const y2 = muroObj.y1 + uy * (offM + lenM);

        s += `<g style="cursor:pointer;" onpointerdown="alTocarAberturaSVG(event, ${idxAb})" onclick="event.stopPropagation()">`;

        if (modoVista3D) {
            if (ab.tipo.startsWith('VENTAN')) {
                const zDefaultVent = ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.90, H * 0.35);
                const zInf = typeof ab.z === 'number' && !Number.isNaN(ab.z)
                    ? Math.max(0, Math.min(H - 0.30, ab.z))
                    : zDefaultVent;
                const altoVent = ab.tipo === 'VENTANUCO' ? 0.50 : 1.10;
                const zSup = Math.min(H - 0.05, Math.max(zInf + 0.25, zInf + altoVent));
                const zMid = (zInf + zSup) / 2;

                const v1 = proyectarPunto3D(x1, y1, zInf, geom);
                const v2 = proyectarPunto3D(x2, y2, zInf, geom);
                const v3 = proyectarPunto3D(x2, y2, zSup, geom);
                const v4 = proyectarPunto3D(x1, y1, zSup, geom);
                const m1 = proyectarPunto3D(x1, y1, zMid, geom);
                const m2 = proyectarPunto3D(x2, y2, zMid, geom);

                if (esAbSel) {
                    const selStroke = ab.fijado ? '#d97706' : '#2374E1';
                    s += `<polygon points="${v1.px},${v1.py} ${v2.px},${v2.py} ${v3.px},${v3.py} ${v4.px},${v4.py}" fill="rgba(35,116,225,0.22)" stroke="${selStroke}" stroke-width="5"/>`;
                }
                s += `<polygon points="${v1.px},${v1.py} ${v2.px},${v2.py} ${v3.px},${v3.py} ${v4.px},${v4.py}" fill="#e0f2fe" stroke="${esAbSel ? '#1d4ed8' : '#0284c7'}" stroke-width="${esAbSel ? '2' : '1.3'}"/>`;
                s += `<line x1="${m1.px}" y1="${m1.py}" x2="${m2.px}" y2="${m2.py}" stroke="#0284c7" stroke-width="1.2"/>`;
                s += `<polygon points="${v1.px},${v1.py} ${v2.px},${v2.py} ${v3.px},${v3.py} ${v4.px},${v4.py}" fill="transparent" stroke="transparent" stroke-width="14"/>`;

                cajasAberturas.push({
                    x1: Math.min(v1.px, v2.px, v3.px, v4.px),
                    y1: Math.min(v1.py, v2.py, v3.py, v4.py),
                    x2: Math.max(v1.px, v2.px, v3.px, v4.px),
                    y2: Math.max(v1.py, v2.py, v3.py, v4.py)
                });
            } else {
                const zPuerta = Math.min(2.05, H - 0.10);
                const d1 = proyectarPunto3D(x1, y1, 0, geom);
                const d2 = proyectarPunto3D(x2, y2, 0, geom);
                const d3 = proyectarPunto3D(x2, y2, zPuerta, geom);
                const d4 = proyectarPunto3D(x1, y1, zPuerta, geom);
                const hEnd = proyectarPunto3D(x1 + nx * lenM, y1 + ny * lenM, 0, geom);
                const rArc = abW * factorEscalaPerspectiva3D(0);

                if (esAbSel) {
                    const selStroke = ab.fijado ? '#d97706' : '#2374E1';
                    s += `<polygon points="${d1.px},${d1.py} ${d2.px},${d2.py} ${d3.px},${d3.py} ${d4.px},${d4.py}" fill="rgba(35,116,225,0.18)" stroke="${selStroke}" stroke-width="5"/>`;
                }
                s += `<polygon points="${d1.px},${d1.py} ${d2.px},${d2.py} ${d3.px},${d3.py} ${d4.px},${d4.py}" fill="#ffffff" stroke="${esAbSel ? '#1d4ed8' : '#0f172a'}" stroke-width="${esAbSel ? '2' : '1.3'}"/>`;
                s += `<line x1="${d1.px}" y1="${d1.py}" x2="${hEnd.px}" y2="${hEnd.py}" stroke="#0f172a" stroke-width="1.4"/>`;
                s += `<path d="M ${hEnd.px} ${hEnd.py} A ${rArc} ${rArc} 0 0 0 ${d2.px} ${d2.py}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>`;
                s += `<polygon points="${d1.px},${d1.py} ${d2.px},${d2.py} ${d3.px},${d3.py} ${d4.px},${d4.py}" fill="transparent" stroke="transparent" stroke-width="14"/>`;

                cajasAberturas.push({
                    x1: Math.min(d1.px, d2.px, d3.px, d4.px, hEnd.px),
                    y1: Math.min(d1.py, d2.py, d3.py, d4.py, hEnd.py),
                    x2: Math.max(d1.px, d2.px, d3.px, d4.px, hEnd.px),
                    y2: Math.max(d1.py, d2.py, d3.py, d4.py, hEnd.py)
                });
            }
        } else {
            const px1 = ox + x1 * scale;
            const py1 = oy + y1 * scale;
            const px2 = ox + x2 * scale;
            const py2 = oy + y2 * scale;

            if (esAbSel) {
                const selStroke = ab.fijado ? 'rgba(245, 158, 11, 0.45)' : 'rgba(35, 116, 225, 0.40)';
                s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${selStroke}" stroke-width="13" stroke-linecap="round"/>`;
            }

            s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="#ffffff" stroke-width="7" stroke-linecap="butt"/>`;
            s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="#0f172a" stroke-width="1"/>`;

            if (ab.tipo.startsWith('VENTAN')) {
                s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${esAbSel ? '#1d4ed8' : '#0284c7'}" stroke-width="${esAbSel ? '3' : '2.2'}"/>`;
                cajasAberturas.push({
                    x1: Math.min(px1, px2) - 4,
                    y1: Math.min(py1, py2) - 4,
                    x2: Math.max(px1, px2) + 4,
                    y2: Math.max(py1, py2) + 4
                });
            } else {
                const hx = px1 + nx * abW;
                const hy = py1 + ny * abW;
                s += `<line x1="${px1}" y1="${py1}" x2="${hx}" y2="${hy}" stroke="${esAbSel ? '#1d4ed8' : '#0f172a'}" stroke-width="${esAbSel ? '2' : '1.5'}"/>`;
                s += `<path d="M ${hx} ${hy} A ${abW} ${abW} 0 0 0 ${px2} ${py2}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>`;
                cajasAberturas.push({
                    x1: Math.min(px1, px2, hx),
                    y1: Math.min(py1, py2, hy),
                    x2: Math.max(px1, px2, hx),
                    y2: Math.max(py1, py2, hy)
                });
            }
            s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="transparent" stroke-width="16"/>`;
        }

        // Cota dinámica de distancia a esquina cuando la abertura está seleccionada
        if (esAbSel && offM > 0.02) {
            const c0 = proyectarPunto3D(muroObj.x1, muroObj.y1, 0, geom);
            const c1 = proyectarPunto3D(x1, y1, 0, geom);
            s += `<line x1="${c0.px}" y1="${c0.py}" x2="${c1.px}" y2="${c1.py}" stroke="#2374E1" stroke-width="1.5" stroke-dasharray="2,2"/>`;
            s += `<text x="${((c0.px + c1.px) / 2 + nx * 10).toFixed(1)}" y="${((c0.py + c1.py) / 2 + ny * 10).toFixed(1)}" fill="#1d4ed8" font-size="8.5" font-weight="bold" text-anchor="middle">${offM.toFixed(2)}m</text>`;
            segmentosCotasPx.push({ x1: c0.px, y1: c0.py, x2: c1.px, y2: c1.py });
        }

        s += `</g>`;
    });

    // Tramos de cañería proyectados en 3D o 2D (registrando TODA la geometría real como obstáculo)
    (estadoCroquis.tramos || []).forEach(tr => {
        const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
        const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
        if (!a || !b) return;

        const via = tr.via || inferirViaTramo(a, b);
        const esTramoSel = mostrarSeleccion && tr.id === tramoSeleccionadoId;
        const esBajada = (tr.rol || '').startsWith('BAJADA') || tr.rol === 'COMBINACION';

        let strokeColor = '#2563eb';
        let dash = '';
        if (via === 'CONTRAPISO') {
            strokeColor = '#059669';
            dash = 'stroke-dasharray="4,2"';
        } else if (via === 'PARED') {
            strokeColor = '#16a34a';
            dash = '';
        } else if (via === 'CABLE_CANAL') {
            strokeColor = '#7c3aed';
            dash = '';
        } else if (esBajada) {
            strokeColor = '#ea580c';
            dash = 'stroke-dasharray="4,2"';
        }

        s += `<g style="cursor:pointer;" onpointerdown="alTocarTramoSVG(event, '${escapeJs(tr.id)}')" onclick="event.stopPropagation()">`;

        if (via === 'PARED') {
            const pts3D = obtenerPuntosRecorridoPared(a, b);
            const ptsPx = pts3D.map(p => proyectarPunto3D(p.x, p.y, p.z, geom));
            const dPared = ptsPx.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.px} ${pt.py}`).join(' ');

            for (let i = 1; i < ptsPx.length; i++) {
                segmentosTramosPx.push({ x1: ptsPx[i - 1].px, y1: ptsPx[i - 1].py, x2: ptsPx[i].px, y2: ptsPx[i].py });
            }

            if (esTramoSel) {
                s += `<path d="${dPared}" fill="none" stroke="rgba(245, 158, 11, 0.35)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
            }
            s += `<path d="${dPared}" fill="none" stroke="${strokeColor}" stroke-width="${esTramoSel ? '2.6' : '1.9'}" stroke-linejoin="round" ${dash}/>`;
            s += `<path d="${dPared}" fill="none" stroke="transparent" stroke-width="16"/>`;
        } else {
            const zA = a.z ?? 0;
            const zB = b.z ?? 0;
            const zPlano = via === 'CONTRAPISO'
                ? 0
                : (via === 'CABLE_CANAL' ? (zA + zB) / 2 : H);

            const ptA = proyectarPunto3D(a.x, a.y, zA, geom);
            const ptB = proyectarPunto3D(b.x, b.y, zB, geom);
            const pPlanoA = proyectarPunto3D(a.x, a.y, zPlano, geom);
            const pPlanoB = proyectarPunto3D(b.x, b.y, zPlano, geom);

            if (modoVista3D && Math.abs(zA - zPlano) > 0.02) {
                s += `<line x1="${ptA.px}" y1="${ptA.py}" x2="${pPlanoA.px}" y2="${pPlanoA.py}" stroke="${strokeColor}" stroke-width="${esTramoSel ? '2.4' : '1.6'}" ${dash}/>`;
                segmentosTramosPx.push({ x1: ptA.px, y1: ptA.py, x2: pPlanoA.px, y2: pPlanoA.py });
            }
            if (modoVista3D && Math.abs(zB - zPlano) > 0.02) {
                s += `<line x1="${pPlanoB.px}" y1="${pPlanoB.py}" x2="${ptB.px}" y2="${ptB.py}" stroke="${strokeColor}" stroke-width="${esTramoSel ? '2.4' : '1.6'}" ${dash}/>`;
                segmentosTramosPx.push({ x1: pPlanoB.px, y1: pPlanoB.py, x2: ptB.px, y2: ptB.py });
            }

            const esRecto = via === 'CABLE_CANAL' || a.tipo === 'CODO_CANERIA' || b.tipo === 'CODO_CANERIA';
            const curvaFactor = esRecto
                ? 0
                : (typeof tr.curva === 'number' && !Number.isNaN(tr.curva) ? tr.curva : 0.12);

            const ptMid = proyectarPunto3D((a.x + b.x) / 2, (a.y + b.y) / 2, zPlano, geom);
            const dx = pPlanoB.px - pPlanoA.px;
            const dy = pPlanoB.py - pPlanoA.py;
            const cx = esRecto ? ptMid.px : (ptMid.px - dy * curvaFactor);
            const cy = esRecto ? ptMid.py : (ptMid.py + dx * curvaFactor);
            const dTramo = esRecto
                ? `M ${pPlanoA.px} ${pPlanoA.py} L ${pPlanoB.px} ${pPlanoB.py}`
                : `M ${pPlanoA.px} ${pPlanoA.py} Q ${cx} ${cy} ${pPlanoB.px} ${pPlanoB.py}`;

            if (esRecto) {
                segmentosTramosPx.push({ x1: pPlanoA.px, y1: pPlanoA.py, x2: pPlanoB.px, y2: pPlanoB.py });
            } else {
                const pasos = 12;
                let prevPt = pPlanoA;
                for (let step = 1; step <= pasos; step++) {
                    const t = step / pasos;
                    const mt = 1 - t;
                    const curPt = {
                        px: mt * mt * pPlanoA.px + 2 * mt * t * cx + t * t * pPlanoB.px,
                        py: mt * mt * pPlanoA.py + 2 * mt * t * cy + t * t * pPlanoB.py
                    };
                    segmentosTramosPx.push({ x1: prevPt.px, y1: prevPt.py, x2: curPt.px, y2: curPt.py });
                    prevPt = curPt;
                }
            }

            if (esTramoSel) {
                s += `<path d="${dTramo}" fill="none" stroke="rgba(245, 158, 11, 0.35)" stroke-width="8" stroke-linecap="round"/>`;
            }
            s += `<path d="${dTramo}" fill="none" stroke="${strokeColor}" stroke-width="${esTramoSel ? '2.6' : '1.8'}" ${dash}/>`;
            s += `<path d="${dTramo}" fill="none" stroke="transparent" stroke-width="16"/>`;

            if (esTramoSel && via === 'TECHO' && !esRecto) {
                const apexX = 0.25 * pPlanoA.px + 0.5 * cx + 0.25 * pPlanoB.px;
                const apexY = 0.25 * pPlanoA.py + 0.5 * cy + 0.25 * pPlanoB.py;
                if (tr.fijado) {
                    s += `<circle cx="${apexX.toFixed(1)}" cy="${apexY.toFixed(1)}" r="5.5" fill="#fef3c7" stroke="#d97706" stroke-width="1.6"/>`;
                    s += `<circle cx="${apexX.toFixed(1)}" cy="${apexY.toFixed(1)}" r="2" fill="#d97706"/>`;
                } else {
                    s += `<circle cx="${apexX.toFixed(1)}" cy="${apexY.toFixed(1)}" r="11" fill="rgba(35, 116, 225, 0.18)" stroke="#2374E1" stroke-width="1.2" stroke-dasharray="2,2"/>`;
                    s += `<circle cx="${apexX.toFixed(1)}" cy="${apexY.toFixed(1)}" r="5.5" fill="#ffffff" stroke="#2374E1" stroke-width="2"/>`;
                    s += `<circle cx="${apexX.toFixed(1)}" cy="${apexY.toFixed(1)}" r="18" fill="transparent"/>`;
                }
            }
        }

        s += `</g>`;
    });

    // Cotas dinámicas del elemento seleccionado (Izquierda, Derecha, Arriba y Abajo)
    if (mostrarSeleccion && elementoSeleccionadoId) {
        const sel = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
        if (sel) {
            const zSel = sel.z ?? 0;

            let xIzq = 0;
            let xDer = W;
            let yArr = 0;
            let yAbj = L;

            if (esL && pol.hueco) {
                const h = pol.hueco;
                const enRangoYHueco = (!pol.invY && sel.y < h.y2 - 0.001) || (pol.invY && sel.y > h.y1 + 0.001);
                const enRangoXHueco = (!pol.invX && sel.x > h.x1 + 0.001) || (pol.invX && sel.x < h.x2 - 0.001);

                if (enRangoYHueco) {
                    if (!pol.invX) xDer = h.x1;
                    else xIzq = h.x2;
                }
                if (enRangoXHueco) {
                    if (!pol.invY) yArr = h.y2;
                    else yAbj = h.y1;
                }
            }

            const distIzq = Math.max(0, sel.x - xIzq);
            const distDer = Math.max(0, xDer - sel.x);
            const distArr = Math.max(0, sel.y - yArr);
            const distAbj = Math.max(0, yAbj - sel.y);

            const ptSel = proyectarPunto3D(sel.x, sel.y, zSel, geom);
            const ptRefIzq = proyectarPunto3D(xIzq, sel.y, zSel, geom);
            const ptRefDer = proyectarPunto3D(xDer, sel.y, zSel, geom);
            const ptRefArr = proyectarPunto3D(sel.x, yArr, zSel, geom);
            const ptRefAbj = proyectarPunto3D(sel.x, yAbj, zSel, geom);

            if (distIzq > 0.05) {
                s += `<line x1="${ptRefIzq.px}" y1="${ptRefIzq.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptRefIzq.px + ptSel.px) / 2}" y="${(ptRefIzq.py + ptSel.py) / 2 - 4}" fill="#1d4ed8" font-size="8.5" font-weight="bold" text-anchor="middle">${distIzq.toFixed(2)}m</text>`;
                segmentosCotasPx.push({ x1: ptRefIzq.px, y1: ptRefIzq.py, x2: ptSel.px, y2: ptSel.py });
            }
            if (distDer > 0.05) {
                s += `<line x1="${ptSel.px}" y1="${ptSel.py}" x2="${ptRefDer.px}" y2="${ptRefDer.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptSel.px + ptRefDer.px) / 2}" y="${(ptSel.py + ptRefDer.py) / 2 - 4}" fill="#1d4ed8" font-size="8.5" font-weight="bold" text-anchor="middle">${distDer.toFixed(2)}m</text>`;
                segmentosCotasPx.push({ x1: ptSel.px, y1: ptSel.py, x2: ptRefDer.px, y2: ptRefDer.py });
            }
            if (distArr > 0.05) {
                const alinearIzqArr = distDer <= 0.05;
                const offsetArrX = alinearIzqArr ? -5 : 5;
                const anchorArr = alinearIzqArr ? 'end' : 'start';
                s += `<line x1="${ptRefArr.px}" y1="${ptRefArr.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptRefArr.px + ptSel.px) / 2 + offsetArrX}" y="${(ptRefArr.py + ptSel.py) / 2}" fill="#1d4ed8" font-size="8.5" font-weight="bold" text-anchor="${anchorArr}">${distArr.toFixed(2)}m</text>`;
                segmentosCotasPx.push({ x1: ptRefArr.px, y1: ptRefArr.py, x2: ptSel.px, y2: ptSel.py });
            }
            if (distAbj > 0.05) {
                const alinearDerAbj = distIzq <= 0.05;
                const offsetAbjX = alinearDerAbj ? 5 : -5;
                const anchorAbj = alinearDerAbj ? 'start' : 'end';
                s += `<line x1="${ptSel.px}" y1="${ptSel.py}" x2="${ptRefAbj.px}" y2="${ptRefAbj.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptSel.px + ptRefAbj.px) / 2 + offsetAbjX}" y="${(ptSel.py + ptRefAbj.py) / 2}" fill="#1d4ed8" font-size="8.5" font-weight="bold" text-anchor="${anchorAbj}">${distAbj.toFixed(2)}m</text>`;
                segmentosCotasPx.push({ x1: ptSel.px, y1: ptSel.py, x2: ptRefAbj.px, y2: ptRefAbj.py });
            }
            if (modoVista3D && zSel > 0.05) {
                const ptPiso = proyectarPunto3D(sel.x, sel.y, 0, geom);
                s += `<line x1="${ptPiso.px}" y1="${ptPiso.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#0ea5e9" stroke-width="1.2" stroke-dasharray="2,2"/>`;
                s += `<circle cx="${ptPiso.px}" cy="${ptPiso.py}" r="2.5" fill="#0ea5e9"/>`;
                s += `<text x="${(ptPiso.px + ptSel.px) / 2 + 6}" y="${(ptPiso.py + ptSel.py) / 2 + 3}" fill="#0369a1" font-size="8" font-weight="bold">Z:${zSel.toFixed(2)}m</text>`;
                segmentosCotasPx.push({ x1: ptPiso.px, y1: ptPiso.py, x2: ptSel.px, y2: ptSel.py });
            }
        }
    }

    // Dibujo de símbolos normalizados proyectados
    const nodosProyectados = [];
    (estadoCroquis.elementos || []).forEach(el => {
        const pt = proyectarPunto3D(el.x, el.y, el.z ?? 0, geom);
        nodosProyectados.push({ el, px: pt.px, py: pt.py });
        const esSel = mostrarSeleccion && (el.id === elementoSeleccionadoId || el.id === origenConexionId);

        s += `<g style="cursor:pointer;" onpointerdown="alTocarElementoSVG(event, '${escapeJs(el.id)}')" onclick="event.stopPropagation()">`;
        if (esSel) {
            const colorHalo = el.id === origenConexionId ? '#f59e0b' : '#2374E1';
            const fillHalo = el.id === origenConexionId ? 'rgba(245,158,11,0.18)' : 'rgba(35,116,225,0.16)';
            s += `<circle cx="${pt.px}" cy="${pt.py}" r="18" fill="${fillHalo}" stroke="${colorHalo}" stroke-width="1.5" stroke-dasharray="3,2"/>`;
        }
        s += dibujarSimboloCroquis(el, pt.px, pt.py);
        s += `<circle cx="${pt.px}" cy="${pt.py}" r="18" fill="transparent"/>`;
        s += `</g>`;
    });

    // Proteger la zona de leyenda inferior (y cota inferior en forma L)
    cajasCotas.push({ x1: 6, y1: oy + roomH + (esL ? 11 : 12), x2: vbW - 6, y2: vbH });

    // Capa superior independiente de etiquetas sin superposición
    s += dibujarCapaEtiquetasCroquis(
        nodosProyectados,
        {
            tramos: segmentosTramosPx,
            muros: segmentosMurosSolidos,
            tenues: segmentosEstructuraTenue,
            cotas: segmentosCotasPx,
            cajasCotas,
            cajasAberturas
        },
        vbW,
        vbH,
        mostrarSeleccion
    );

    // Leyenda inferior
    const centroPlanoX = ox + (roomW / 2);
    const yLinea1 = oy + roomH + (esL ? 36 : 22);
    const yLinea2 = oy + roomH + (esL ? 50 : 38);
    const supM2 = calcularSuperficieAmbiente().toFixed(2);
    const desperdicioPct = estadoCroquis.desperdicio ?? 10;
    const modoTexto = modoVista3D ? 'Vista 3D Cubo' : 'Planta 2D';
    const tituloPlano = esL
        ? `${escapeXml(estadoCroquis.nombre.toUpperCase())} [EN L] • ${W.toFixed(2)}×${L.toFixed(2)} m (Brazo ${pol.w2.toFixed(2)}×${pol.l2.toFixed(2)} m • ${supM2} m²)`
        : `${escapeXml(estadoCroquis.nombre.toUpperCase())} • ${W.toFixed(2)} m × ${L.toFixed(2)} m (${supM2} m²)`;

    s += `<text x="${centroPlanoX.toFixed(1)}" y="${yLinea1.toFixed(1)}" fill="#0f172a" font-size="9.6" font-weight="bold" text-anchor="middle">${tituloPlano}</text>`;
    s += `<text x="${centroPlanoX.toFixed(1)}" y="${yLinea2.toFixed(1)}" fill="#64748b" font-size="8.6" font-weight="bold" text-anchor="middle">Altura: ${H.toFixed(2)} m • Desperdicio: +${desperdicioPct}% • ${modoTexto} • AEA 90364</text>`;

    s += `</svg>`;
    return s;
}
                
function distanciaPuntoASegmento(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function estimarAnchoTextoEtiquetaSVG(texto) {
    const str = String(texto || '');
    let ancho = 0;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (ch === '·' || ch === '.' || ch === 'I' || ch === 'l' || ch === 'i' || ch === '1') {
            ancho += 3.6;
        } else if (ch === 'M' || ch === 'W' || ch === 'm' || ch === 'w') {
            ancho += 7.2;
        } else {
            ancho += 5.5;
        }
    }
    return Math.max(22, Math.ceil(ancho + 8));
}

function obtenerBBoxSimboloCroquis(el, px, py) {
    let b;
    switch (el.tipo) {
        case 'BOCA_TECHO':
            b = { x1: -10.5, y1: -10.5, x2: 10.5, y2: 10.5 };
            break;
        case 'CODO_CANERIA':
            b = { x1: -6.5, y1: -6.5, x2: 6.5, y2: 6.5 };
            break;
        case 'APLIQUE':
            b = { x1: -7.0, y1: -1.0, x2: 7.0, y2: 21.5 };
            break;
        case 'LLAVE_1P':
            b = { x1: -5.5, y1: -1.0, x2: 14.0, y2: 20.0 };
            break;
        case 'LLAVE_2P':
            b = { x1: -13.8, y1: -1.0, x2: 13.8, y2: 19.8 };
            break;
        case 'LLAVE_3P':
            b = { x1: -13.8, y1: -1.0, x2: 13.8, y2: 22.5 };
            break;
        case 'LLAVE_COMB':
            b = { x1: -11.2, y1: -1.0, x2: 11.2, y2: 15.8 };
            break;
        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A':
            b = { x1: -7.5, y1: -1.0, x2: 7.5, y2: 16.5 };
            break;
        case 'TOMA_LLAVE_BANO':
            b = { x1: -13.8, y1: -1.0, x2: 18.8, y2: 18.8 };
            break;
        case 'CAJA_PASO':
            b = { x1: -7.0, y1: -1.0, x2: 7.0, y2: 16.0 };
            break;
        case 'TABLERO':
            b = { x1: -13.0, y1: -1.0, x2: 13.0, y2: 15.0 };
            break;
        case 'ALIM_AMBIENTE':
            b = { x1: -5.5, y1: 0.0, x2: 5.5, y2: 21.0 };
            break;
        default:
            b = { x1: -7.0, y1: -7.0, x2: 7.0, y2: 7.0 };
            break;
    }

    const rad = ((el.rot || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rotarPt = (lx, ly) => ({
        x: px + lx * cos - ly * sin,
        y: py + lx * sin + ly * cos
    });

    const esquinas = [
        rotarPt(b.x1, b.y1),
        rotarPt(b.x2, b.y1),
        rotarPt(b.x2, b.y2),
        rotarPt(b.x1, b.y2)
    ];

    let x1 = Math.min(...esquinas.map(p => p.x));
    let y1 = Math.min(...esquinas.map(p => p.y));
    let x2 = Math.max(...esquinas.map(p => p.x));
    let y2 = Math.max(...esquinas.map(p => p.y));

    // Incluir calificadores contra-rotados (texto derecho en los 4 muros)
    if (el.tipo === 'TOMA_DOBLE') {
        const cTxt = rotarPt(14.5, 12.0);
        x1 = Math.min(x1, cTxt.x - 5.5);
        y1 = Math.min(y1, cTxt.y - 4.5);
        x2 = Math.max(x2, cTxt.x + 5.5);
        y2 = Math.max(y2, cTxt.y + 4.5);
    } else if (el.tipo === 'TOMA_20A') {
        const cTxt = rotarPt(16.5, 12.0);
        x1 = Math.min(x1, cTxt.x - 8.5);
        y1 = Math.min(y1, cTxt.y - 4.5);
        x2 = Math.max(x2, cTxt.x + 8.5);
        y2 = Math.max(y2, cTxt.y + 4.5);
    }

    return { x1, y1, x2, y2 };
}

function rectanguloSolapa(a, b, margen = 0) {
    return a.x1 < b.x2 + margen && a.x2 > b.x1 - margen &&
           a.y1 < b.y2 + margen && a.y2 > b.y1 - margen;
}

function segmentoIntersectaRectangulo(x1, y1, x2, y2, rect) {
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const checks = [
        [-dx, x1 - rect.x1],
        [ dx, rect.x2 - x1],
        [-dy, y1 - rect.y1],
        [ dy, rect.y2 - y1]
    ];

    for (let i = 0; i < checks.length; i++) {
        const p = checks[i][0];
        const q = checks[i][1];
        if (Math.abs(p) < 1e-9) {
            if (q < 0) return false;
        } else {
            const r = q / p;
            if (p < 0) {
                if (r > t1) return false;
                if (r > t0) t0 = r;
            } else {
                if (r < t0) return false;
                if (r < t1) t1 = r;
            }
        }
    }

    return t1 >= t0;
}

function distanciaSegmentoARectangulo(x1, y1, x2, y2, rect) {
    if (segmentoIntersectaRectangulo(x1, y1, x2, y2, rect)) return 0;

    const puntos = [
        [rect.x1, rect.y1],
        [rect.x2, rect.y1],
        [rect.x2, rect.y2],
        [rect.x1, rect.y2],
        [(rect.x1 + rect.x2) / 2, rect.y1],
        [(rect.x1 + rect.x2) / 2, rect.y2]
    ];
    let minD = Infinity;
    for (let i = 0; i < puntos.length; i++) {
        const d = distanciaPuntoASegmento(puntos[i][0], puntos[i][1], x1, y1, x2, y2);
        if (d < minD) minD = d;
    }

    const dP1 = Math.hypot(
        Math.max(rect.x1 - x1, 0, x1 - rect.x2),
        Math.max(rect.y1 - y1, 0, y1 - rect.y2)
    );
    const dP2 = Math.hypot(
        Math.max(rect.x1 - x2, 0, x2 - rect.x2),
        Math.max(rect.y1 - y2, 0, y2 - rect.y2)
    );

    return Math.min(minD, dP1, dP2);
}

function dibujarCapaEtiquetasCroquis(nodos, obstaculos, vbW, vbH, mostrarSeleccion = true) {
    const obs = Array.isArray(obstaculos)
        ? { tramos: obstaculos, muros: [], tenues: [], cotas: [], cajasCotas: [], cajasAberturas: [] }
        : (obstaculos || {});

    const segTramos = obs.tramos || [];
    const segMuros = obs.muros || [];
    const segTenues = obs.tenues || [];
    const segCotas = obs.cotas || [];
    const cajasCotas = obs.cajasCotas || [];
    const cajasAberturas = obs.cajasAberturas || [];

    // Precalcular bbox real rotado de cada símbolo y priorizar zonas congestionadas
    const preparados = nodos.map(n => {
        const esAlim = n.el.tipo === 'ALIM_AMBIENTE';
        const textoTag = esAlim ? `${n.el.tag}·${n.el.circ || 'C1'}` : String(n.el.tag || '');
        const pillW = estimarAnchoTextoEtiquetaSVG(textoTag);
        const pillH = 12.5;
        const bbox = obtenerBBoxSimboloCroquis(n.el, n.px, n.py);
        return { ...n, esAlim, textoTag, pillW, pillH, bbox, vecinos: 0 };
    });

    preparados.forEach(item => {
        let count = 0;
        preparados.forEach(otro => {
            if (otro.el.id === item.el.id) return;
            if (Math.hypot(otro.px - item.px, otro.py - item.py) < 70) count++;
        });
        item.vecinos = count;
    });

    preparados.sort((a, b) =>
        (b.vecinos - a.vecinos) ||
        (b.pillW - a.pillW) ||
        a.textoTag.localeCompare(b.textoTag)
    );

    const cajasOcupadas = [];
    let lineasDirectrices = '';
    let pillasSvg = '';

    const anillosGap = [
        { gap: 6,  penal: 0  },
        { gap: 14, penal: 28 },
        { gap: 24, penal: 68 }
    ];

    preparados.forEach(({ el, esAlim, textoTag, pillW, pillH, bbox }) => {
        const hw = pillW / 2;
        const hh = pillH / 2;
        const bcx = (bbox.x1 + bbox.x2) / 2;
        const bcy = (bbox.y1 + bbox.y2) / 2;

        // En símbolos de muro, el lado "limpio" apunta en dirección opuesta al dibujo (+Y local)
        const esPared = Boolean(
            el.muro &&
            el.muro !== 'TECHO' &&
            el.muro !== 'LOSA / RECTA' &&
            el.tipo !== 'CODO_CANERIA' &&
            el.tipo !== 'BOCA_TECHO'
        );
        const rad = ((el.rot || 0) * Math.PI) / 180;
        const outX = Math.sin(rad);
        const outY = -Math.cos(rad);

        let mejor = null;
        let mejorCosto = Infinity;

        anillosGap.forEach(({ gap, penal }) => {
            const shiftX = hw * 0.8 + 4;
            const shiftY = hh + 5;

            const candidatas = [
                // 4 cardinales estrictamente fuera del bbox real
                { cx: bcx,              cy: bbox.y1 - gap - hh, dx: 0,  dy: -1 },
                { cx: bcx,              cy: bbox.y2 + gap + hh, dx: 0,  dy: 1  },
                { cx: bbox.x1 - gap - hw, cy: bcy,              dx: -1, dy: 0  },
                { cx: bbox.x2 + gap + hw, cy: bcy,              dx: 1,  dy: 0  },
                // 8 desplazamientos laterales (ideales para esquivar cables centrales)
                { cx: bcx - shiftX,       cy: bbox.y1 - gap - hh, dx: -0.6, dy: -0.8 },
                { cx: bcx + shiftX,       cy: bbox.y1 - gap - hh, dx: 0.6,  dy: -0.8 },
                { cx: bcx - shiftX,       cy: bbox.y2 + gap + hh, dx: -0.6, dy: 0.8  },
                { cx: bcx + shiftX,       cy: bbox.y2 + gap + hh, dx: 0.6,  dy: 0.8  },
                { cx: bbox.x1 - gap - hw, cy: bcy - shiftY,       dx: -0.8, dy: -0.6 },
                { cx: bbox.x1 - gap - hw, cy: bcy + shiftY,       dx: -0.8, dy: 0.6  },
                { cx: bbox.x2 + gap + hw, cy: bcy - shiftY,       dx: 0.8,  dy: -0.6 },
                { cx: bbox.x2 + gap + hw, cy: bcy + shiftY,       dx: 0.8,  dy: 0.6  },
                // 4 diagonales puras
                { cx: bbox.x1 - gap - hw, cy: bbox.y1 - gap - hh, dx: -0.7, dy: -0.7 },
                { cx: bbox.x2 + gap + hw, cy: bbox.y1 - gap - hh, dx: 0.7,  dy: -0.7 },
                { cx: bbox.x1 - gap - hw, cy: bbox.y2 + gap + hh, dx: -0.7, dy: 0.7  },
                { cx: bbox.x2 + gap + hw, cy: bbox.y2 + gap + hh, dx: 0.7,  dy: 0.7  }
            ];

            candidatas.forEach(c => {
                const rect = {
                    x1: c.cx - hw,
                    y1: c.cy - hh,
                    x2: c.cx + hw,
                    y2: c.cy + hh
                };

                let costo = penal;

                // Orientación preferida: hacia afuera del muro (detrás de la base) o arriba en techo
                if (esPared) {
                    const dot = c.dx * outX + c.dy * outY;
                    if (dot > 0.5) costo += 0;
                    else if (dot > -0.2) costo += 8;
                    else costo += 20;
                } else {
                    if (c.dy < -0.5) costo += 0;
                    else if (c.dx > 0.5) costo += 3;
                    else costo += 6;
                }

                // 1. Mantener siempre dentro del lienzo visible
                if (rect.x1 < 6 || rect.x2 > vbW - 6 || rect.y1 < 6 || rect.y2 > vbH - 4) {
                    costo += 4000;
                }

                // 2. Prohibir colisión con TODOS los símbolos (incluido el propio)
                for (let i = 0; i < preparados.length; i++) {
                    const margen = preparados[i].el.id === el.id ? 2.5 : 3.5;
                    if (rectanguloSolapa(rect, preparados[i].bbox, margen)) {
                        costo += 5000;
                    }
                }

                // 3. Prohibir colisión con etiquetas ya colocadas
                for (let i = 0; i < cajasOcupadas.length; i++) {
                    if (rectanguloSolapa(rect, cajasOcupadas[i], 2.5)) {
                        costo += 4500;
                    }
                }

                // 4. Evitar cotas exteriores y leyenda inferior
                for (let i = 0; i < cajasCotas.length; i++) {
                    if (rectanguloSolapa(rect, cajasCotas[i], 2)) {
                        costo += 3000;
                    }
                }

                // 5. Evitar cruzar cañerías reales (incluyendo bajadas verticales 3D)
                for (let i = 0; i < segTramos.length; i++) {
                    const seg = segTramos[i];
                    const d = distanciaSegmentoARectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect);
                    if (d === 0) costo += 900;
                    else if (d < 4) costo += (4 - d) * 65;
                }

                // 6. Evitar muros exteriores gruesos
                for (let i = 0; i < segMuros.length; i++) {
                    const seg = segMuros[i];
                    const d = distanciaSegmentoARectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect);
                    if (d === 0) costo += 550;
                    else if (d < 3.5) costo += (3.5 - d) * 40;
                }

                // 7. Evitar cotas dinámicas de selección
                for (let i = 0; i < segCotas.length; i++) {
                    const seg = segCotas[i];
                    if (segmentoIntersectaRectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect)) {
                        costo += 320;
                    }
                }

                // 8. Evitar puertas y ventanas
                for (let i = 0; i < cajasAberturas.length; i++) {
                    if (rectanguloSolapa(rect, cajasAberturas[i], 1.5)) {
                        costo += 260;
                    }
                }

                // 9. Penalización leve por aristas 3D / líneas auxiliares finas
                for (let i = 0; i < segTenues.length; i++) {
                    const seg = segTenues[i];
                    if (segmentoIntersectaRectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect)) {
                        costo += 160;
                    }
                }

                if (costo < mejorCosto) {
                    mejorCosto = costo;
                    mejor = { cx: c.cx, cy: c.cy, rect };
                }
            });
        });

        cajasOcupadas.push(mejor.rect);

        // Si tuvo que alejarse por congestión, dibujar directriz técnica fina
        const rx = Math.max(mejor.rect.x1, Math.min(mejor.rect.x2, bcx));
        const ry = Math.max(mejor.rect.y1, Math.min(mejor.rect.y2, bcy));
        const sx = Math.max(bbox.x1, Math.min(bbox.x2, rx));
        const sy = Math.max(bbox.y1, Math.min(bbox.y2, ry));
        if (Math.hypot(rx - sx, ry - sy) > 10.5) {
            lineasDirectrices += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${rx.toFixed(1)}" y2="${ry.toFixed(1)}" stroke="#94a3b8" stroke-width="0.75" pointer-events="none"/>`;
        }

        const esOrigen = mostrarSeleccion && el.id === origenConexionId;
        const esSelPill = mostrarSeleccion && el.id === elementoSeleccionadoId;

        let bgFill = '#ffffff';
        let borderStroke = '#94a3b8';
        let textFill = '#0f172a';

        if (esAlim) {
            bgFill = esSelPill ? '#fee2e2' : '#fef2f2';
            borderStroke = esSelPill ? '#dc2626' : '#fca5a5';
            textFill = '#b91c1c';
        } else if (esOrigen) {
            bgFill = '#fffbeb';
            borderStroke = '#d97706';
            textFill = '#b45309';
        } else if (esSelPill) {
            bgFill = '#eff6ff';
            borderStroke = '#2563eb';
            textFill = '#1d4ed8';
        }

        pillasSvg += `<g style="cursor:pointer;" onpointerdown="alTocarElementoSVG(event, '${escapeJs(el.id)}')" onclick="event.stopPropagation()">`;
        pillasSvg += `<rect x="${mejor.rect.x1.toFixed(1)}" y="${mejor.rect.y1.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="3" fill="${bgFill}" fill-opacity="0.96" stroke="${borderStroke}" stroke-width="0.8"/>`;
        pillasSvg += `<text x="${mejor.cx.toFixed(1)}" y="${(mejor.cy + 2.9).toFixed(1)}" fill="${textFill}" font-size="8.2" font-weight="bold" text-anchor="middle">${escapeXml(textoTag)}</text>`;
        pillasSvg += `</g>`;
    });

    return `<g id="capa-etiquetas-croquis">${lineasDirectrices}${pillasSvg}</g>`;
}

function dibujarSimboloCroquis(el, x, y) {
    const rot = el.rot || 0;
    const stroke = '#0f172a';
    let g = `<g transform="translate(${x}, ${y})">`;
    g += `<g transform="rotate(${rot})">`;

    switch (el.tipo) {
        case 'BOCA_TECHO':
            // Punto de luz / luminaria de techo (ref. IEC 60617 S00481; círculo blanco para oclusión limpia de cañerías)
            g += `<circle cx="0" cy="0" r="9.5" fill="#ffffff" stroke="${stroke}" stroke-width="1.8"/>`;
            g += `<line x1="-6.7" y1="-6.7" x2="6.7" y2="6.7" stroke="${stroke}" stroke-width="1.5"/>`;
            g += `<line x1="6.7" y1="-6.7" x2="-6.7" y2="6.7" stroke="${stroke}" stroke-width="1.5"/>`;
            break;

        case 'CODO_CANERIA':
            // Símbolo auxiliar de replanteo 2.5D centrado exactamente en (0,0)
            g += `<rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<circle cx="0" cy="0" r="2" fill="${stroke}"/>`;
            break;

        case 'APLIQUE':
            // Luminaria / punto de espera en pared (ref. IEC 60617 S00482)
            g += `<line x1="0" y1="0" x2="0" y2="8.5" stroke="${stroke}" stroke-width="1.8"/>`;
            g += `<circle cx="0" cy="14.5" r="6" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-4.2" y1="10.3" x2="4.2" y2="18.7" stroke="${stroke}" stroke-width="1.3"/>`;
            g += `<line x1="4.2" y1="10.3" x2="-4.2" y2="18.7" stroke="${stroke}" stroke-width="1.3"/>`;
            break;

        case 'LLAVE_1P':
            // Interruptor unipolar 1 efecto (IEC 60617 Parte 11): 1 brazo con 1 gancho hacia el interior (+Y)
            g += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${stroke}" stroke-width="1.5"/>`;
            g += `<circle cx="0" cy="9" r="4.2" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="3.0" y1="12.0" x2="9.8" y2="18.8" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="9.8" y1="18.8" x2="12.8" y2="15.8" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;

        case 'LLAVE_2P':
            // Interruptor doble / 2 efectos (serie, IEC 60617 Parte 11): 2 brazos con gancho (sin texto ×2 rotado)
            g += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${stroke}" stroke-width="1.5"/>`;
            g += `<circle cx="0" cy="9" r="4.2" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-3.0" y1="12.0" x2="-9.5" y2="18.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="-9.5" y1="18.5" x2="-12.5" y2="15.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="3.0" y1="12.0" x2="9.5" y2="18.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="9.5" y1="18.5" x2="12.5" y2="15.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;

        case 'LLAVE_3P':
            // Interruptor triple / 3 efectos (IEC 60617 Parte 11): 3 brazos con gancho (sin texto ×3 rotado)
            g += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${stroke}" stroke-width="1.5"/>`;
            g += `<circle cx="0" cy="9" r="4.2" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-3.0" y1="12.0" x2="-9.6" y2="18.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="-9.6" y1="18.6" x2="-12.6" y2="15.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="0" y1="13.2" x2="0" y2="21.2" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="0" y1="21.2" x2="3.6" y2="21.2" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="3.0" y1="12.0" x2="9.6" y2="18.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="9.6" y1="18.6" x2="12.6" y2="15.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;

        case 'LLAVE_COMB':
            // Conmutador / combinación de 2 direcciones (IEC 60617 Parte 11): 2 brazos opuestos en Z sin invadir el muro
            g += `<line x1="0" y1="0" x2="0" y2="6.5" stroke="${stroke}" stroke-width="1.5"/>`;
            g += `<circle cx="0" cy="10.5" r="4.0" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-3.6" y1="8.8" x2="-8.6" y2="6.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="-8.6" y1="6.5" x2="-10.0" y2="9.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="3.6" y1="12.2" x2="8.6" y2="14.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="8.6" y1="14.5" x2="10.0" y2="11.5" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;

        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A': {
            // Tomacorriente 2P+T estricto IEC 60617 Parte 11: vástago al muro + barra transversal PE + semicírculo abierto al cuarto (sin alas)
            g += `<line x1="0" y1="0" x2="0" y2="9.0" stroke="${stroke}" stroke-width="1.8"/>`;
            g += `<line x1="-5.8" y1="6.0" x2="5.8" y2="6.0" stroke="${stroke}" stroke-width="1.6" stroke-linecap="square"/>`;
            g += `<path d="M -6.5 15.5 A 6.5 6.5 0 0 1 6.5 15.5" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="square"/>`;
            // Calificadores contra-rotados alrededor de su propio centro óptico para lectura derecha en los 4 muros
            if (el.tipo === 'TOMA_DOBLE') {
                g += `<text x="14.5" y="14.8" fill="${stroke}" font-size="8" font-weight="bold" text-anchor="middle" transform="rotate(${-rot} 14.5 12)">×2</text>`;
            } else if (el.tipo === 'TOMA_20A') {
                g += `<text x="16.5" y="14.8" fill="#dc2626" font-size="7.5" font-weight="bold" text-anchor="middle" transform="rotate(${-rot} 16.5 12)">20A</text>`;
            }
            break;
        }

        case 'TOMA_LLAVE_BANO':
            // Boca de salida mixta (caja común: toma 2P+T IEC 60617 + interruptor 1P con gancho)
            g += `<line x1="0" y1="0" x2="0" y2="3.6" stroke="${stroke}" stroke-width="1.8"/>`;
            g += `<line x1="-8.0" y1="3.6" x2="8.0" y2="3.6" stroke="${stroke}" stroke-width="1.5" stroke-linecap="square"/>`;
            // Módulo izquierdo: Tomacorriente 2P+T 10A (con barra PE, sin alas)
            g += `<line x1="-8.0" y1="3.6" x2="-8.0" y2="10.2" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-12.2" y1="7.0" x2="-3.8" y2="7.0" stroke="${stroke}" stroke-width="1.5" stroke-linecap="square"/>`;
            g += `<path d="M -12.6 14.8 A 4.6 4.6 0 0 1 -3.4 14.8" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linecap="square"/>`;
            // Módulo derecho: Interruptor 1P IEC 60617
            g += `<line x1="8.0" y1="3.6" x2="8.0" y2="6.8" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<circle cx="8.0" cy="10.4" r="3.6" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="10.5" y1="12.9" x2="15.2" y2="17.6" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            g += `<line x1="15.2" y1="17.6" x2="17.6" y2="15.2" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
            break;

        case 'CAJA_PASO':
            // Caja de paso / derivación (cuadrado blanco separado del muro con cruz en aspa)
            g += `<line x1="0" y1="0" x2="0" y2="2.8" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<rect x="-6" y="2.8" width="12" height="12" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<line x1="-6" y1="2.8" x2="6" y2="14.8" stroke="${stroke}" stroke-width="1.2"/>`;
            g += `<line x1="6" y1="2.8" x2="-6" y2="14.8" stroke="${stroke}" stroke-width="1.2"/>`;
            break;

        case 'TABLERO':
            // Tablero de distribución (rectángulo con mitad diagonal sombreada; evita empastado en impresión láser)
            g += `<line x1="0" y1="0" x2="0" y2="2.8" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<rect x="-12" y="2.8" width="24" height="11" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            g += `<polygon points="-12,2.8 12,2.8 -12,13.8" fill="${stroke}"/>`;
            break;

        case 'ALIM_AMBIENTE':
            // Símbolo auxiliar: punto de ingreso / alimentación de circuito al ambiente
            g += `<circle cx="0" cy="4.2" r="3.2" fill="#dc2626" stroke="#ffffff" stroke-width="1"/>`;
            g += `<line x1="0" y1="4.2" x2="0" y2="15.8" stroke="#dc2626" stroke-width="2.2"/>`;
            g += `<polygon points="-4.5,13 4.5,13 0,20" fill="#dc2626"/>`;
            break;

        default:
            g += `<rect x="-6" y="-6" width="12" height="12" fill="#ffffff" stroke="${stroke}" stroke-width="1.6"/>`;
            break;
    }

    g += `</g></g>`;
    return g;
}

// ==========================================================================
// RENDERIZADO GENERAL DE INTERFAZ, DOCK Y CAJÓN FULLSCREEN
// ==========================================================================
function actualizarDockCroquis(computoPrecalc = null) {
    const computo = computoPrecalc || calcularComputo25D();
    const elementos = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];

    const totalCajas = elementos.filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE').length;
    const totalTramos = tramos.length;
    const totalCano = computo.canoTotal || 0;
    const totalItems = Array.isArray(computo.items) ? computo.items.length : 0;

    const txtTop = document.getElementById('dockUltimoCroquisTexto');
    if (txtTop) {
        txtTop.innerHTML = `<span>Plano:</span> <strong>${totalCajas} cajas · ${totalTramos} tramos</strong>`;
    }

    const txtCount = document.getElementById('dockCountText');
    if (txtCount) {
        txtCount.innerText = `Cómputo y Tramos (${totalItems})`;
    }

    const txtResumen = document.getElementById('dockResumenCano');
    if (txtResumen) {
        txtResumen.innerText = `${totalCajas} cajas · ${totalTramos} tramos · ${totalCano} m caño`;
    }

    const subDrawer = document.getElementById('drawerCroquisSub');
    if (subDrawer) {
        subDrawer.innerText = `${estadoCroquis.nombre || 'Ambiente'} • ${totalCajas} cajas · ${totalTramos} tramos · ${totalCano} m caño`;
    }

    const badgeCat = document.getElementById('dockBadgeCatalogo');
    if (badgeCat) {
        const activoCat = Array.isArray(materialesEditadosDesdeCatalogo) && materialesEditadosDesdeCatalogo.length > 0;
        badgeCat.classList.toggle('oculto', !activoCat);
    }

    const btnAccion2 = document.getElementById('btnDockAccion2');
    if (btnAccion2) {
        const haySel = Boolean(elementoSeleccionadoId || tramoSeleccionadoId || aberturaSeleccionadaIndex !== null);
        btnAccion2.classList.toggle('oculto', !haySel);
    }
}

function renderizarSVGPlano() {
    const cont = document.getElementById('ui-svg-croquis');
    if (!cont) return;
    cont.innerHTML = generarSVGCroquis(true);
    aplicarTransformZoomPlano();
}

function renderizarTodoCroquis() {
    try {
        const cliNom = document.getElementById('cliNombre')?.value.trim() || 'Cliente';
        const cliDir = document.getElementById('cliDireccion')?.value.trim() || '';
        const cliProy = document.getElementById('cliProyecto')?.value.trim() || '';

        const elProyCli = document.getElementById('ui-proyecto-cliente');
        if (elProyCli) elProyCli.innerText = cliNom;

        const elProyDet = document.getElementById('ui-proyecto-detalle');
        if (elProyDet) {
            const partes = [estadoCroquis.nombre || 'Ambiente', cliProy, cliDir].filter(Boolean);
            elProyDet.innerText = partes.join(' • ');
        }

        const elAmbRes = document.getElementById('ui-amb-resumen');
        if (elAmbRes) {
            const wTxt = (estadoCroquis.ancho || 3.5).toFixed(2).replace('.', ',');
            const lTxt = (estadoCroquis.largo || 3.2).toFixed(2).replace('.', ',');
            const hTxt = (estadoCroquis.alto || 2.6).toFixed(2).replace('.', ',');
            const sufijoL = estadoCroquis.forma === 'L' ? ' [L]' : '';
            elAmbRes.innerText = `${estadoCroquis.nombre || 'Ambiente'}${sufijoL} • ${wTxt} × ${lTxt} m (H: ${hTxt} m)`;
        }
    } catch (e) {
        console.warn('Error actualizando encabezados de croquis:', e);
    }

    try {
        renderizarSVGPlano();
    } catch (e) {
        console.warn('Error renderizando SVG del plano:', e);
    }

    try {
        sincronizarBarrasContextualesCroquis();
        if (typeof actualizarBarraSeleccion === 'function') {
            actualizarBarraSeleccion();
        }
    } catch (e) {
        console.warn('Error sincronizando barras contextuales:', e);
    }

    try {
        const computo = calcularComputo25D();
        renderizarListaTramos();
        renderizarListaComputo(computo);
        actualizarDockCroquis(computo);
    } catch (e) {
        console.warn('Error calculando o renderizando cómputo 2.5D:', e);
    }
}

// ==========================================================================
// PUENTE BIDIRECCIONAL: CROQUIS <-> MATERIALES
// ==========================================================================
function exportarComputoAMateriales() {
    const calculo25D = calcularComputo25D();
    const itemsBase = (Array.isArray(materialesEditadosDesdeCatalogo) && materialesEditadosDesdeCatalogo.length > 0)
        ? materialesEditadosDesdeCatalogo
        : calculo25D.items.map((it, idx) => ({
            id: Date.now() + idx,
            material: it.desc,
            cantidad: it.cant,
            unidad: it.unid,
            nota: `${it.rubro} • ${estadoCroquis.nombre || 'Ambiente'}`
        }));

    if (!itemsBase || itemsBase.length === 0) {
        mostrarAlertaCorp('Sin Cómputo', 'Cargá al menos un elemento y tramo en el croquis antes de enviar a Materiales.');
        return;
    }

    const cliNombre = (document.getElementById('cliNombre')?.value || '').trim();
    const cliDireccion = (document.getElementById('cliDireccion')?.value || '').trim();
    const cliProyecto = (document.getElementById('cliProyecto')?.value || '').trim();
    const ambienteNombre = (estadoCroquis.nombre || 'Ambiente').trim();
    const desperdicio = parseFloat(estadoCroquis.desperdicio || 10);

    localStorage.setItem(STORAGE_KEY_CLIENTE_GLOBAL, JSON.stringify({
        nombre: cliNombre,
        direccion: cliDireccion,
        proyecto: cliProyecto || `Instalación ${ambienteNombre}`,
        telefono: telefonoClienteActual || ''
    }));

    guardarEstadoLocal(true);

    const paqueteExportacion = {
        origen: 'croquis',
        timestamp: Date.now(),
        cliNombre,
        cliDireccion,
        cliProyecto: cliProyecto || `Instalación ${ambienteNombre}`,
        telefonoClienteActual: telefonoClienteActual || '',
        clienteDesdeAgenda: Boolean(clienteDesdeAgenda),
        permiteGuardarNube: Boolean(permiteGuardarNube),
        ambienteNombre,
        desperdicio,
        items: itemsBase.map((it, idx) => ({
            id: it.id || (Date.now() + idx),
            material: it.material || '',
            cantidad: Number(it.cantidad || 1),
            unidad: it.unidad || 'UNID',
            nota: it.nota || `Croquis: ${ambienteNombre}`
        }))
    };

    localStorage.setItem('villaser_computo_croquis', JSON.stringify(paqueteExportacion));
    window.location.href = '../materiales/index.html?from=croquis';
}

function verificarRetornoDesdeMateriales() {
    const params = new URLSearchParams(window.location.search);
    const retornoRaw = localStorage.getItem('villaser_computo_croquis_return');

    if (!retornoRaw && params.get('from') !== 'materiales') return false;

    try {
        if (retornoRaw) {
            const datosRetorno = JSON.parse(retornoRaw);

            if (Array.isArray(datosRetorno.items)) {
                materialesEditadosDesdeCatalogo = datosRetorno.items;
            }
            if (datosRetorno.cliNombre && document.getElementById('cliNombre')) {
                document.getElementById('cliNombre').value = datosRetorno.cliNombre;
            }
            if (datosRetorno.cliDireccion && document.getElementById('cliDireccion')) {
                document.getElementById('cliDireccion').value = datosRetorno.cliDireccion;
            }
            if (datosRetorno.cliProyecto && document.getElementById('cliProyecto')) {
                document.getElementById('cliProyecto').value = datosRetorno.cliProyecto;
            }
            if (datosRetorno.ambienteNombre) {
                estadoCroquis.nombre = datosRetorno.ambienteNombre;
            }
            if (datosRetorno.desperdicio !== undefined) {
                estadoCroquis.desperdicio = parseFloat(datosRetorno.desperdicio) || 10;
            }
            if (datosRetorno.clienteDesdeAgenda !== undefined) {
                clienteDesdeAgenda = Boolean(datosRetorno.clienteDesdeAgenda);
            }
            if (datosRetorno.permiteGuardarNube !== undefined) {
                permiteGuardarNube = Boolean(datosRetorno.permiteGuardarNube);
            }
            if (datosRetorno.telefonoClienteActual) {
                telefonoClienteActual = datosRetorno.telefonoClienteActual;
            }

            localStorage.removeItem('villaser_computo_croquis_return');
            guardarEstadoLocal(true);
            avanzarPasoTrabajo(true);
            abrirCajonCroquis(false);
            mostrarToast('Cómputo Actualizado', 'Se aplicaron los materiales editados desde el catálogo.');
        } else {
            avanzarPasoTrabajo(true);
        }
    } catch (err) {
        console.error('Error al procesar retorno desde Materiales:', err);
        localStorage.removeItem('villaser_computo_croquis_return');
    } finally {
        if (params.has('from')) {
            params.delete('from');
            const nuevaUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
            window.history.replaceState({}, '', nuevaUrl);
        }
    }
    return true;
}

// ==========================================================================
// LÁMINA A4, VISTA PREVIA FULLSCREEN, PDF RASTERIZADO Y WHATSAPP
// ==========================================================================
function actualizarPDFHeaders() {
    const profNombre = localStorage.getItem('villaser_conf_nombre') || 'PROFESIONAL INDEPENDIENTE';
    const profTel = localStorage.getItem('villaser_conf_telefono') || '';
    const profSlogan = localStorage.getItem('villaser_conf_slogan') || '¡Electricidad Segura, Hogar Tranquilo!';
    const profLogo = localStorage.getItem('villaser_conf_logo') || '';
    const profCuit = localStorage.getItem('villaser_conf_cuit') || '';
    const profMatricula = localStorage.getItem('villaser_conf_matricula') || '';

    let profEmail = localStorage.getItem('villaser_conf_email') || '';
    if (!profEmail && typeof firebase !== 'undefined' && firebase.auth && typeof firebase.auth === 'function' && firebase.auth().currentUser) {
        profEmail = firebase.auth().currentUser.email || '';
    }

    const tieneLogo = Boolean(profLogo && profLogo.startsWith('data:image'));

    ['', '-p2'].forEach(suf => {
        const imgPdf = document.getElementById(`pdf-img-logo${suf}`);
        const txtPdf = document.getElementById(`pdf-text-logo${suf}`);
        if (imgPdf && txtPdf) {
            if (tieneLogo) {
                imgPdf.src = profLogo;
                imgPdf.style.display = 'block';
                txtPdf.innerText = profNombre.toUpperCase();
                txtPdf.style.fontSize = '13px';
                txtPdf.style.display = 'block';
            } else {
                imgPdf.style.display = 'none';
                txtPdf.innerText = profNombre.toUpperCase();
                txtPdf.style.fontSize = '17px';
                txtPdf.style.display = 'block';
            }
        }

        const elHeaderSlogan = document.getElementById(`pdf-header-slogan${suf}`);
        if (elHeaderSlogan) elHeaderSlogan.innerText = profSlogan;

        const lineaRegistro = [
            profMatricula ? `Mat.: ${escapeHtml(profMatricula)}` : '',
            profCuit ? `CUIT: ${escapeHtml(profCuit)}` : ''
        ].filter(Boolean).join('  |  ');

        const lineaContacto = [
            profTel ? `Tel: ${escapeHtml(profTel)}` : '',
            profEmail ? `Email: ${escapeHtml(profEmail)}` : ''
        ].filter(Boolean).join('  |  ');

        const elHeaderContacto = document.getElementById(`pdf-header-contacto${suf}`);
        if (elHeaderContacto) {
            elHeaderContacto.innerHTML = [lineaRegistro, lineaContacto].filter(Boolean).join('<br>');
        }

        const elFirmaProfNombre = document.getElementById(`pdf-firma-prof-nombre${suf}`);
        if (elFirmaProfNombre) elFirmaProfNombre.innerText = profNombre.toUpperCase();

        const elFirmaProfMat = document.getElementById(`pdf-firma-prof-mat${suf}`);
        if (elFirmaProfMat) {
            elFirmaProfMat.innerText = profMatricula ? `Mat.: ${profMatricula}` : 'Firma y Sello Profesional';
        }

        const elSlogan = document.getElementById(`pdf-slogan${suf}`);
        if (elSlogan) elSlogan.innerText = profSlogan;

        const elTelFooter = document.getElementById(`pdf-tel-footer${suf}`);
        if (elTelFooter) {
            elTelFooter.innerText = profTel ? `villaser.com.ar  •  Tel: ${profTel}` : 'villaser.com.ar';
        }
    });
}

function abrirVistaPreviaMobile() {
    actualizarVistaPreviaPDF();

    const modal = document.getElementById('modalVistaPrevia');
    const cont = document.getElementById('contenedorVistaPreviaMobile');
    const plantilla = document.getElementById('plantilla-pdf');
    if (!modal || !cont || !plantilla) {
        console.error('[Croquis] Faltan nodos para abrir Vista Previa (#modalVistaPrevia, #contenedorVistaPreviaMobile o #plantilla-pdf).');
        return;
    }

    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }

    const activo = document.activeElement;
    if (activo && !modal.contains(activo) && typeof activo.blur === 'function') {
        activo.blur();
    }

    cont.style.transform = '';
    cont.style.overflow = 'auto';
    cont.style.display = 'block';
    cont.style.webkitOverflowScrolling = 'touch';
    cont.innerHTML = '';

    const sizer = document.createElement('div');
    sizer.id = 'previewScaleSizer';
    sizer.className = 'croq-preview-sizer';
    sizer.style.cssText = 'position: relative; margin: 0 auto 24px auto; overflow: visible; flex-shrink: 0;';

    const clon = plantilla.cloneNode(true);
    clon.id = 'plantilla-pdf-preview-clon';
    clon.classList.remove('oculto', 'is-exporting-pdf');

    const estiloHojaPreview = 'display: flex; flex-direction: column; justify-content: space-between; width: 794px; min-height: 1122px; height: auto; max-height: none; overflow: visible; box-sizing: border-box; background: #ffffff; color: #0f172a; padding: 10mm 12mm; margin: 0; flex-shrink: 0; opacity: 1; visibility: visible; transform: none; box-shadow: 0 8px 28px rgba(0, 0, 0, 0.42);';

    const pag1Clon = clon.querySelector('#pdf-pagina-1');
    const pag2Clon = clon.querySelector('#pdf-pagina-2');

    // Blindaje estructural: si #pdf-pagina-2 quedó anidada dentro de #pdf-pagina-1, separarla
    if (pag1Clon && pag2Clon && pag1Clon.contains(pag2Clon)) {
        console.error('[Croquis] ERROR HTML: #pdf-pagina-2 está anidado dentro de #pdf-pagina-1. Se separa en Vista Previa como resguardo.');
        clon.appendChild(pag2Clon);
    }

    if (pag1Clon) {
        pag1Clon.style.cssText = estiloHojaPreview;
    }
    if (pag2Clon) {
        pag2Clon.style.cssText = estiloHojaPreview;
        const tbodyClon = pag2Clon.querySelector('#pdf-tbody-computo') || pag2Clon.querySelector('tbody');
        if (tbodyClon) {
            let anc = tbodyClon.parentElement;
            while (anc && anc !== pag2Clon) {
                anc.style.overflow = 'visible';
                anc.style.maxHeight = 'none';
                anc.style.height = 'auto';
                anc = anc.parentElement;
            }
        }
    }

    // Evitar IDs duplicados preservando referencias url(#id) internas (ej. clipPath de SVG)
    const mapaIds = new Map();
    clon.querySelectorAll('[id]').forEach(el => {
        const oldId = el.id;
        const newId = `prev-${oldId}`;
        mapaIds.set(oldId, newId);
        el.id = newId;
    });

    if (mapaIds.size > 0) {
        const attrsUrl = ['clip-path', 'mask', 'fill', 'stroke', 'filter', 'marker-start', 'marker-mid', 'marker-end'];
        clon.querySelectorAll('*').forEach(el => {
            attrsUrl.forEach(attr => {
                const val = el.getAttribute(attr);
                if (!val || !val.includes('url(#')) return;
                const actualizado = val.replace(/url\(#([^)]+)\)/g, (m, refId) => (
                    mapaIds.has(refId) ? `url(#${mapaIds.get(refId)})` : m
                ));
                if (actualizado !== val) el.setAttribute(attr, actualizado);
            });
        });
    }

    clon.style.cssText = 'position: absolute; top: 0; left: 0; width: 794px; height: auto; max-height: none; overflow: visible; display: flex; flex-direction: column; gap: 16px; transform-origin: top left; transform: none; margin: 0; background: transparent;';

    sizer.appendChild(clon);
    cont.appendChild(sizer);

    const anchoDisp = Math.max(300, window.innerWidth - 24);
    escalaPreviewActual = Math.min(1, +(anchoDisp / 794).toFixed(2));

    if (modal.style.pointerEvents === 'none') {
        modal.style.pointerEvents = '';
    }
    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    aplicarZoomPreview();
    cont.scrollTop = 0;
    cont.scrollLeft = 0;

    requestAnimationFrame(() => aplicarZoomPreview());
}

window.abrirVistaPrevia = abrirVistaPreviaMobile;

function cambiarZoomPreview(delta) {
    escalaPreviewActual = Math.max(0.35, Math.min(1.6, +(escalaPreviewActual + delta).toFixed(2)));
    aplicarZoomPreview();
}

function aplicarZoomPreview() {
    const clon = document.getElementById('plantilla-pdf-preview-clon');
    const sizer = document.getElementById('previewScaleSizer');
    const cont = document.getElementById('contenedorVistaPreviaMobile');
    const txt = document.getElementById('txtZoomPreview');

    if (cont) {
        cont.style.transform = '';
    }

    if (clon) {
        clon.style.transformOrigin = 'top left';
        clon.style.transform = 'none';
        const alturaNatural = Math.max(clon.scrollHeight || 0, clon.offsetHeight || 0, 1122);
        clon.style.transform = `scale(${escalaPreviewActual})`;

        if (sizer) {
            sizer.style.width = `${Math.ceil(794 * escalaPreviewActual)}px`;
            sizer.style.height = `${Math.ceil(alturaNatural * escalaPreviewActual)}px`;
        }
    }

    if (txt) {
        txt.innerText = `${Math.round(escalaPreviewActual * 100)}%`;
    }
}

function cerrarVistaPrevia() {
    const modal = document.getElementById('modalVistaPrevia');
    if (modal) modal.classList.add('oculto');

    const cont = document.getElementById('contenedorVistaPreviaMobile');
    if (cont) {
        cont.innerHTML = '';
        cont.style.transform = '';
    }

    const cajonAbierto = !document.getElementById('modalListaCroquis')?.classList.contains('oculto');
    const pdfAbierto = !document.getElementById('modalDescargarPDF')?.classList.contains('oculto');
    if (!cajonAbierto && !pdfAbierto) {
        document.body.style.overflow = '';
    }
}

function generarPDF() {
    actualizarVistaPreviaPDF();

    const modal = document.getElementById('modalDescargarPDF');
    const inpCli = document.getElementById('cliNombre');
    const inpArchivo = document.getElementById('nombreArchivoPDF');
    if (!modal) {
        console.error('[Croquis] No se encontró #modalDescargarPDF en el DOM.');
        return;
    }

    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }

    const cli = (inpCli?.value || '').trim().replace(/\s+/g, '_') || 'Cliente';
    const amb = (estadoCroquis.nombre || 'Ambiente').trim().replace(/\s+/g, '_');
    const sufijo = Math.floor(Math.random() * 9000) + 1000;
    if (inpArchivo) {
        inpArchivo.value = `Croquis_${amb}_${cli}_${sufijo}`;
    }

    const activo = document.activeElement;
    if (activo && !modal.contains(activo) && typeof activo.blur === 'function') {
        activo.blur();
    }

    if (modal.style.pointerEvents === 'none') {
        modal.style.pointerEvents = '';
    }

    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function cerrarModalPDF() {
    const modal = document.getElementById('modalDescargarPDF');
    if (modal) modal.classList.add('oculto');

    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = false;
        btn.innerHTML = 'Descargar';
    }

    const cajonAbierto = !document.getElementById('modalListaCroquis')?.classList.contains('oculto');
    const previewAbierto = !document.getElementById('modalVistaPrevia')?.classList.contains('oculto');
    if (!cajonAbierto && !previewAbierto) {
        document.body.style.overflow = '';
    }
}

async function convertirSvgCroquisAImagen() {
    const contenedor = document.getElementById('pdf-svg-container');
    if (!contenedor) return () => {};

    const svgOriginalHTML = contenedor.innerHTML;
    const svgEl = contenedor.querySelector('svg');
    if (!svgEl) return () => {};

    const svgClon = svgEl.cloneNode(true);
    svgClon.removeAttribute('style');
    svgClon.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svgClon.setAttribute('viewBox', '0 0 500 490');
    svgClon.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svgClon.setAttribute('width', '500');
    svgClon.setAttribute('height', '490');
    svgClon.style.fontFamily = '"Segoe UI", Arial, sans-serif';

    const xml = new XMLSerializer().serializeToString(svgClon);
    const dataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`);

    try {
        const pngDataUrl = await new Promise((resolve, reject) => {
            const imgLoader = new Image();
            imgLoader.onload = () => {
                try {
                    const escala = 3;
                    const canvas = document.createElement('canvas');
                    canvas.width = 500 * escala;
                    canvas.height = 490 * escala;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.scale(escala, escala);
                    ctx.drawImage(imgLoader, 0, 0, 500, 490);
                    resolve(canvas.toDataURL('image/png'));
                } catch (err) {
                    reject(err);
                }
            };
            imgLoader.onerror = reject;
            imgLoader.src = dataUri;
        });

        const imgFinal = document.createElement('img');
        imgFinal.src = pngDataUrl;
        imgFinal.alt = 'Croquis de Replanteo';
        imgFinal.style.cssText = 'width: auto; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; display: block; margin: 0 auto;';
        contenedor.innerHTML = '';
        contenedor.appendChild(imgFinal);

        return () => { contenedor.innerHTML = svgOriginalHTML; };
    } catch (e) {
        console.warn('Error rasterizando SVG de croquis:', e);
        return () => { contenedor.innerHTML = svgOriginalHTML; };
    }
}

// ==========================================================================
// SINCRONIZACIÓN DE LÁMINA A4 (2 PÁGINAS) Y EXPORTACIÓN PDF
// ==========================================================================
function actualizarCuadroReferenciasPDF(elementos = [], raiz = document) {
    const scope = raiz && typeof raiz.querySelector === 'function' ? raiz : document;
    const cuadro = scope.querySelector('#pdf-cuadro-referencias');
    if (!cuadro) return;

    const lista = Array.isArray(elementos) ? elementos : [];
    const conteoPorTipo = {};
    lista.forEach(el => {
        if (!el || !el.tipo) return;
        conteoPorTipo[el.tipo] = (conteoPorTipo[el.tipo] || 0) + 1;
    });

    const totalPuntos = lista.length;
    const hayElementos = totalPuntos > 0;
    let refsUsadas = 0;

    // 1. Limpiar estado previo para evitar arrastre entre vistas previas
    cuadro.querySelectorAll('.croq-ref-item').forEach(item => {
        item.classList.remove('is-used', 'is-unused', 'has-sub-used');
        const badge = item.querySelector(':scope > .croq-ref-badge');
        if (badge) badge.textContent = '';
        const subtxt = item.querySelector('.croq-ref-subtxt');
        if (subtxt) {
            subtxt.textContent = '';
            subtxt.classList.remove('has-detail');
        }
    });

    cuadro.querySelectorAll('.croq-ref-sub').forEach(sub => {
        sub.classList.remove('is-used', 'is-unused');
        const badge = sub.querySelector('.croq-ref-badge');
        if (badge) badge.textContent = '';
    });

    // 2. Aplicar estado activo / inactivo según los puntos presentes en el lienzo
    cuadro.querySelectorAll('.croq-ref-item[data-ref-tipos]').forEach(item => {
        if (item.classList.contains('croq-ref-duo')) {
            const subs = item.querySelectorAll('.croq-ref-sub[data-ref-sub]');
            let algunoSubActivo = false;

            subs.forEach(sub => {
                const tipoSub = sub.getAttribute('data-ref-sub') || '';
                const cantSub = conteoPorTipo[tipoSub] || 0;
                const badgeSub = sub.querySelector('.croq-ref-badge');

                if (cantSub > 0) {
                    sub.classList.add('is-used');
                    if (badgeSub) badgeSub.textContent = `×${cantSub}`;
                    algunoSubActivo = true;
                    refsUsadas++;
                } else if (hayElementos) {
                    sub.classList.add('is-unused');
                }
            });

            if (algunoSubActivo) {
                item.classList.add('has-sub-used');
            } else if (hayElementos) {
                subs.forEach(sub => sub.classList.remove('is-unused'));
                item.classList.add('is-unused');
            }
            return;
        }

        const tiposAttr = (item.getAttribute('data-ref-tipos') || '')
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);

        const cantidad = tiposAttr.reduce((acc, t) => acc + (conteoPorTipo[t] || 0), 0);
        const badge = item.querySelector(':scope > .croq-ref-badge');

        if (cantidad > 0) {
            item.classList.add('is-used');
            if (badge) badge.textContent = `×${cantidad}`;
            refsUsadas++;

            if (tiposAttr.includes('TOMA_10A') && tiposAttr.includes('TOMA_DOBLE')) {
                const subtxt = item.querySelector('.croq-ref-subtxt');
                if (subtxt) {
                    const simples = conteoPorTipo.TOMA_10A || 0;
                    const dobles = conteoPorTipo.TOMA_DOBLE || 0;
                    const partes = [];
                    if (simples > 0) partes.push(`${simples} ${simples === 1 ? 'simple' : 'simples'}`);
                    if (dobles > 0) partes.push(`${dobles} ${dobles === 1 ? 'doble' : 'dobles'}`);
                    if (partes.length > 0) {
                        subtxt.textContent = partes.join(' · ');
                        subtxt.classList.add('has-detail');
                    }
                }
            }
        } else if (hayElementos) {
            item.classList.add('is-unused');
        }
    });

    // 3. Actualizar contador compacto en el encabezado del cuadro
    const resumenEl = scope.querySelector('#pdf-ref-resumen');
    if (resumenEl) {
        if (hayElementos) {
            resumenEl.textContent = `En croquis: ${refsUsadas} ref. · ${totalPuntos} ${totalPuntos === 1 ? 'pto.' : 'ptos.'}`;
            resumenEl.classList.add('is-active');
        } else {
            resumenEl.textContent = 'Sin puntos en el plano';
            resumenEl.classList.remove('is-active');
        }
    }
}

function actualizarVistaPreviaPDF() {
    const plantilla = document.getElementById('plantilla-pdf');
    if (!plantilla) return;

    const esc = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const q = (id) => plantilla.querySelector(`#${id}`);
    const setText = (id, val) => {
        const el = q(id);
        if (el) el.textContent = val;
    };

    const pag1 = q('pdf-pagina-1');
    const pag2 = q('pdf-pagina-2');
    if (pag1 && pag2 && pag1.contains(pag2)) {
        console.error('[Croquis] ERROR HTML CRÍTICO: #pdf-pagina-2 está anidado dentro de #pdf-pagina-1. Falta cerrar un </div> en #pdf-pagina-1.');
    }

    // 1. Datos profesionales desde Configuración (localStorage)
    const profNombre = localStorage.getItem('villaser_conf_nombre') || 'VILLASER GESTIÓN';
    const profTel = localStorage.getItem('villaser_conf_telefono') || '';
    const profSlogan = localStorage.getItem('villaser_conf_slogan') || '¡Electricidad Segura, Hogar Tranquilo!';
    const profLogo = localStorage.getItem('villaser_conf_logo') || '';
    const profCuit = localStorage.getItem('villaser_conf_cuit') || '';
    const profMatricula = localStorage.getItem('villaser_conf_matricula') || '';

    let profEmail = localStorage.getItem('villaser_conf_email') || '';
    if (!profEmail && typeof firebase !== 'undefined' && firebase.auth && typeof firebase.auth === 'function' && firebase.auth().currentUser) {
        profEmail = firebase.auth().currentUser.email || '';
    }

    const lineaRegistro = [
        profMatricula ? `Mat.: ${profMatricula}` : '',
        profCuit ? `CUIT: ${profCuit}` : ''
    ].filter(Boolean).join(' | ');

    const lineaContacto = [
        profTel ? `Tel: ${profTel}` : '',
        profEmail ? `Email: ${profEmail}` : ''
    ].filter(Boolean).join(' • ');

    const htmlContacto = [esc(lineaRegistro), esc(lineaContacto)].filter(Boolean).join('<br>');

    // Aplicar membrete y pie en Página 1 y Página 2
    ['', '-p2'].forEach(suf => {
        const imgLogo = q(`pdf-img-logo${suf}`);
        if (imgLogo) {
            if (profLogo && profLogo.startsWith('data:image')) {
                imgLogo.src = profLogo;
                imgLogo.style.display = 'block';
            } else {
                imgLogo.removeAttribute('src');
                imgLogo.style.display = 'none';
            }
        }
        setText(`pdf-text-logo${suf}`, profNombre.toUpperCase());
        setText(`pdf-header-slogan${suf}`, profSlogan);

        const elContacto = q(`pdf-header-contacto${suf}`);
        if (elContacto) elContacto.innerHTML = htmlContacto;

        setText(`pdf-slogan${suf}`, profSlogan);
        setText(`pdf-tel-footer${suf}`, [profTel ? `Tel: ${profTel}` : '', profEmail, 'villaser.com.ar'].filter(Boolean).join(' • '));
        setText(`pdf-firma-prof-nombre${suf}`, profNombre.toUpperCase());
        setText(`pdf-firma-prof-mat${suf}`, profMatricula ? `Mat.: ${profMatricula}` : 'Firma y Sello');
    });

    // 2. Datos del cliente, ambiente y medidas reales
    const cliNombre = (document.getElementById('cliNombre')?.value || '').trim() || 'Sin especificar';
    const cliDir = (document.getElementById('cliDireccion')?.value || '').trim() || '-';
    const cliProy = (document.getElementById('cliProyecto')?.value || '').trim() || '-';
    const telCli = (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual) ? telefonoClienteActual : '-';

    const ambNombre = (estadoCroquis.nombre || document.getElementById('ambNombre')?.value || 'Ambiente').trim();
    const ancho = parseFloat(estadoCroquis.ancho) || 3.50;
    const largo = parseFloat(estadoCroquis.largo) || 3.20;
    const alto = parseFloat(estadoCroquis.alto) || 2.60;
    const sup = calcularSuperficieAmbiente().toFixed(2);
    const fechaHoy = new Date().toLocaleDateString('es-AR');

    const resumenMedidas = estadoCroquis.forma === 'L'
        ? `${ambNombre} en L (${ancho.toFixed(2)} × ${largo.toFixed(2)} m)`
        : `${ambNombre} (${ancho.toFixed(2)} × ${largo.toFixed(2)} m)`;

    const detalleAmbiente = estadoCroquis.forma === 'L'
        ? `${ambNombre} [En L] — Total: ${ancho.toFixed(2)} × ${largo.toFixed(2)} m | Brazo: ${(estadoCroquis.anchoAla || 0).toFixed(2)} × ${(estadoCroquis.largoAla || 0).toFixed(2)} m (${sup} m²) • Altura Z: ${alto.toFixed(2)} m`
        : `${ambNombre} — ${ancho.toFixed(2)} m × ${largo.toFixed(2)} m (${sup} m²) • Altura Z: ${alto.toFixed(2)} m`;

    setText('pdf-sub-ambiente', resumenMedidas);
    setText('pdf-sub-ambiente-p2', resumenMedidas);
    setText('pdf-fecha', fechaHoy);
    setText('pdf-fecha-p2', fechaHoy);

    setText('pdf-cliente', cliNombre);
    setText('pdf-cliente-p2', cliNombre);
    setText('pdf-cliente-tel', telCli);
    setText('pdf-dir', cliDir);
    setText('pdf-dir-p2', cliDir);
    setText('pdf-proyecto-sector', cliProy);
    setText('pdf-proyecto', detalleAmbiente);
    setText('pdf-ambiente-p2', detalleAmbiente);

    // 3. Generar el plano SVG limpio (sin halo de selección) dentro de Página 1
    const pdfSvgCont = q('pdf-svg-container');
    if (pdfSvgCont) {
        let svgMarkup = '';
        if (typeof generarSVGCroquis === 'function') {
            const resSvg = generarSVGCroquis(false);
            if (typeof resSvg === 'string' && resSvg.includes('<svg')) {
                svgMarkup = resSvg;
            }
        }
        if (svgMarkup) {
            pdfSvgCont.innerHTML = svgMarkup;
        } else {
            const svgVivo = document.querySelector('#ui-svg-croquis svg');
            pdfSvgCont.innerHTML = '';
            if (svgVivo) {
                const clon = svgVivo.cloneNode(true);
                clon.removeAttribute('id');
                pdfSvgCont.appendChild(clon);
            }
        }
        const svgInsertado = pdfSvgCont.querySelector('svg');
        if (svgInsertado) {
            svgInsertado.style.cssText = 'width: auto; height: 100%; max-width: 100%; max-height: 548px; display: block; margin: 0 auto;';
        }
    }

    // 4. Resaltar en el Cuadro de Referencias los puntos efectivamente usados en el lienzo
    const cajas = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const cajasComputables = cajas.filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE');
    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];

    actualizarCuadroReferenciasPDF(cajas, plantilla);

    // 5. KPIs y Tabla de Cómputo de Materiales en Página 2 (fuente única: calcularComputo25D)
    let itemsComputo = [];
    let metrosCanoTexto = document.getElementById('kpiCanoTotal')?.textContent?.trim() || '0 m';

    if (typeof calcularComputo25D === 'function') {
        const resComp = calcularComputo25D();
        if (Array.isArray(resComp)) {
            itemsComputo = resComp;
        } else if (resComp && Array.isArray(resComp.items)) {
            itemsComputo = resComp.items;
            const mCano = resComp.canoTotal ?? resComp.metrosCanoConDesp ?? resComp.canoNeto;
            if (typeof mCano === 'number') metrosCanoTexto = `${mCano} m`;
        }
    }

    const rawDesp = Number(estadoCroquis.desperdicio ?? document.getElementById('ambDesperdicio')?.value ?? 10);
    const despPct = Number.isFinite(rawDesp)
        ? (rawDesp > 0 && rawDesp < 1 ? Math.round(rawDesp * 100) : Math.round(Math.max(0, rawDesp)))
        : 10;

    setText('pdf-kpi-cajas', String(cajasComputables.length));
    setText('pdf-kpi-tramos', String(tramos.length));
    setText('pdf-kpi-cano', metrosCanoTexto);
    setText('pdf-kpi-desp', `+${despPct}%`);

    const tbody = q('pdf-tbody-computo');
    if (tbody) {
        if (pag2 && !pag2.contains(tbody)) {
            console.error('[Croquis] ERROR HTML CRÍTICO: #pdf-tbody-computo está FUERA de #pdf-pagina-2.');
        }

        if (itemsComputo.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding: 10px; border: 1px solid #cbd5e1; text-align: center; color: #64748b; background: #ffffff;">
                        Sin materiales calculados. Agregá cajas y tramos de cañería en el plano.
                    </td>
                </tr>`;
        } else {
            tbody.innerHTML = itemsComputo.map((it, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const rubro = esc(it.rubro || it.categoria || 'Material');
                const desc = esc(it.desc || it.descripcion || it.material || '-');
                const cant = esc(it.cant ?? it.cantidad ?? it.neto ?? 0);
                const unid = esc(it.unid || it.unidad || it.unidadMateriales || 'UNID');
                return `
                    <tr style="background: ${bg};">
                        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; font-weight: 700; color: #334155; font-size: 10px; line-height: 1.3;">${rubro}</td>
                        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; color: #0f172a; font-size: 10px; line-height: 1.3;">${desc}</td>
                        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: 800; color: #0f172a; font-size: 10px; line-height: 1.3;">${cant}</td>
                        <td style="padding: 5px 8px; border: 1px solid #cbd5e1; text-align: center; color: #475569; font-size: 10px; line-height: 1.3;">${unid}</td>
                    </tr>`;
            }).join('');
        }
    } else {
        console.error('[Croquis] No se encontró #pdf-tbody-computo dentro de #plantilla-pdf.');
    }

    // 6. Notas Técnicas conforme AEA 90364-7-770 / 771 e IEC 60617
    const obsEl = document.getElementById('obsGenerales');
    const obsTexto = (obsEl ? obsEl.value : '').trim();
    const notaDefaultP1 = 'Cotas en metros desde ejes interiores. Alturas de referencia NPT (verificar según local y normativa): interruptores centro 0,90–1,30 m (rec. 1,10 m; ≤0,15 m del marco, AEA 90364-7-771, 771.8.6.1); tomacorrientes arista inf. 0,20–0,30 m (AEA 770, 770.7.2) o ≥0,15 m (AEA 771, 771.8.6.2); apliques s/proyecto. Cuartos de baño según AEA 90364-7-701. Cómputo en Pág. 2.';
    const notaDefaultP2 = 'Cotas en metros desde ejes interiores. Conductores IRAM NM 247-3, tomacorrientes 2P+T IRAM 2071 (con pantalla de protección hasta 0,90 m NPT en viviendas BA2) y canalizaciones según AEA 90364-7-770 / 771. Verificar llegada del conductor PE a bocas y cajas (AEA 90364-5-54). Simbología IEC 60617 y auxiliares detallados en Pág. 1.';

    setText('pdf-notas-p1', obsTexto || notaDefaultP1);
    setText('pdf-notas-texto', obsTexto || notaDefaultP2);
}

async function esperarPintadoPDF() {
    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch (_) {}
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function ejecutarDescargaPDF() {
    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Generando...';
    }

    actualizarVistaPreviaPDF();

    const plantilla = document.getElementById('plantilla-pdf');
    const pag1 = plantilla?.querySelector('#pdf-pagina-1');
    const pag2 = plantilla?.querySelector('#pdf-pagina-2');

    if (!plantilla || !pag1 || !pag2) {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }
        if (typeof mostrarAlertaCorp === 'function') {
            mostrarAlertaCorp('Plantilla Incompleta', 'No se encontraron #pdf-pagina-1 y #pdf-pagina-2 dentro de #plantilla-pdf.');
        }
        return;
    }

    // Blindaje definitivo: nunca capturar #pdf-pagina-2 si quedó anidada dentro de #pdf-pagina-1
    if (pag1.contains(pag2)) {
        console.error('[Croquis] ERROR HTML: #pdf-pagina-2 estaba dentro de #pdf-pagina-1. Se reubica como hermana antes de exportar.');
        plantilla.appendChild(pag2);
    }

    const tbodyP2 = pag2.querySelector('#pdf-tbody-computo') || pag2.querySelector('tbody');
    if (!tbodyP2) {
        console.error('[Croquis] ADVERTENCIA: #pdf-pagina-2 no contiene #pdf-tbody-computo. Revisá el HTML en index.html.');
    }

    const padreOriginal = plantilla.parentNode;
    const siguienteOriginal = plantilla.nextSibling;
    const prevPlantillaStyle = plantilla.getAttribute('style') || '';
    const prevStyleP1 = pag1.getAttribute('style') || '';
    const prevStyleP2 = pag2.getAttribute('style') || '';

    const estilosAncestrosTabla = [];
    if (tbodyP2) {
        let anc = tbodyP2.parentElement;
        while (anc && anc !== pag2) {
            estilosAncestrosTabla.push({ el: anc, style: anc.getAttribute('style') || '' });
            anc.style.overflow = 'visible';
            anc.style.maxHeight = 'none';
            anc.style.height = 'auto';
            anc = anc.parentElement;
        }
    }

    const hostCaptura = document.createElement('div');
    hostCaptura.id = 'croq-pdf-capture-host';
    hostCaptura.style.cssText = 'position: fixed; left: -12000px; top: 0; width: 794px; height: auto; min-height: 1122px; overflow: visible; background: #ffffff; pointer-events: none;';
    document.body.appendChild(hostCaptura);

    plantilla.style.cssText = 'position: static; transform: none; width: 794px; height: auto; max-height: none; overflow: visible; display: block; margin: 0;';
    hostCaptura.appendChild(plantilla);

    const estiloHojaA4Captura = 'width: 794px; min-height: 1122px; height: auto; max-height: none; box-sizing: border-box; background: #ffffff; color: #0f172a; padding: 10mm 12mm; display: flex; flex-direction: column; justify-content: space-between; overflow: visible; font-family: "Segoe UI", Arial, sans-serif; opacity: 1; visibility: visible; transform: none; margin: 0;';

    const crearOptsCanvas = (targetId, alto) => ({
        scale: 2,
        useCORS: false,
        allowTaint: false,
        logging: false,
        backgroundColor: '#ffffff',
        width: 794,
        height: alto,
        windowWidth: 794,
        windowHeight: alto,
        scrollX: 0,
        scrollY: 0,
        ignoreElements: (el) => {
            if (el.tagName !== 'IMG') return false;
            const src = el.getAttribute('src') || '';
            return !src || !src.startsWith('data:image');
        },
        onclone: (clonedDoc) => {
            clonedDoc.documentElement.style.cssText = 'margin: 0 !important; padding: 0 !important; overflow: visible !important; background: #ffffff !important;';
            clonedDoc.body.style.cssText = 'margin: 0 !important; padding: 0 !important; overflow: visible !important; background: #ffffff !important; transform: none !important;';

            Array.from(clonedDoc.body.children).forEach(child => {
                if (child.id !== 'croq-pdf-capture-host') {
                    child.style.setProperty('display', 'none', 'important');
                }
            });

            const hostClon = clonedDoc.getElementById('croq-pdf-capture-host');
            if (hostClon) {
                hostClon.style.cssText = 'position: static !important; left: 0 !important; top: 0 !important; width: 794px !important; height: auto !important; overflow: visible !important; background: #ffffff !important; transform: none !important; opacity: 1 !important; visibility: visible !important;';
            }

            const plantClon = clonedDoc.getElementById('plantilla-pdf');
            if (plantClon) {
                plantClon.style.cssText = 'position: static !important; width: 794px !important; height: auto !important; max-height: none !important; overflow: visible !important; display: block !important; transform: none !important; margin: 0 !important;';
            }

            const targetClon = clonedDoc.getElementById(targetId);
            if (targetClon) {
                targetClon.style.setProperty('display', 'flex', 'important');
                targetClon.style.setProperty('opacity', '1', 'important');
                targetClon.style.setProperty('visibility', 'visible', 'important');
                targetClon.style.setProperty('height', 'auto', 'important');
                targetClon.style.setProperty('max-height', 'none', 'important');
                targetClon.style.setProperty('overflow', 'visible', 'important');
                targetClon.style.setProperty('transform', 'none', 'important');
            }
        }
    });

    let restaurarSvg = () => {};
    try {
        // 1. Preparar y capturar Hoja 1 (Croquis + Referencias)
        pag1.style.cssText = estiloHojaA4Captura;
        pag2.style.cssText = 'display: none !important;';

        if (typeof convertirSvgCroquisAImagen === 'function') {
            restaurarSvg = await convertirSvgCroquisAImagen();
        }

        await esperarPintadoPDF();
        void pag1.offsetHeight;
        const rectP1 = pag1.getBoundingClientRect().height;
        const altoP1 = Math.max(1122, Math.ceil(pag1.scrollHeight), Math.ceil(rectP1));
        const canvas1 = await html2canvas(pag1, crearOptsCanvas('pdf-pagina-1', altoP1));

        // 2. Preparar y capturar Hoja 2 (Materiales) esperando layout y pintado completo
        pag1.style.cssText = 'display: none !important;';
        pag2.style.cssText = estiloHojaA4Captura;

        await esperarPintadoPDF();
        void pag2.offsetHeight;
        const rectP2 = pag2.getBoundingClientRect().height;
        if (rectP2 <= 0) {
            throw new Error('La Página 2 no tiene altura visible al momento de capturar.');
        }
        const altoP2 = Math.max(1122, Math.ceil(pag2.scrollHeight), Math.ceil(rectP2));
        const canvas2 = await html2canvas(pag2, crearOptsCanvas('pdf-pagina-2', altoP2));

        // 3. Instanciar jsPDF y construir el PDF sin recortar nunca la tabla de materiales
        const nombreInput = document.getElementById('nombreArchivoPDF')?.value.trim() || '';
        const nombreFinal = (nombreInput || `Croquis_${estadoCroquis.nombre || 'Ambiente'}`)
            .replace(/\.pdf$/i, '')
            .replace(/[^a-zA-Z0-9_\-\s]/g, '_');

        const JsPDFCtor = (window.jspdf && window.jspdf.jsPDF) || window.jsPDF;
        let pdf = null;
        if (JsPDFCtor) {
            pdf = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
        } else if (typeof html2pdf === 'function') {
            pdf = await html2pdf()
                .set({ margin: 0, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true } })
                .from(document.createElement('div'))
                .toPdf()
                .get('pdf');
        }

        if (!pdf) {
            throw new Error('No se pudo inicializar el motor PDF.');
        }

        // Hoja 1 ajustada a A4 manteniendo proporción
        const hMm1 = (canvas1.height / canvas1.width) * 210;
        if (hMm1 <= 297.5) {
            pdf.addImage(canvas1.toDataURL('image/png'), 'PNG', 0, 0, 210, Math.min(297, hMm1));
        } else {
            const wFit = (297 / hMm1) * 210;
            pdf.addImage(canvas1.toDataURL('image/png'), 'PNG', (210 - wFit) / 2, 0, wFit, 297);
        }

        // Hoja 2 (y 3+ automáticamente si la lista de materiales supera 1 página A4)
        const slicePxMax = Math.round(canvas2.width * (297 / 210));
        const toleranciaPx = 8;
        for (let offsetY = 0; offsetY < canvas2.height; offsetY += slicePxMax) {
            const restante = canvas2.height - offsetY;
            if (offsetY > 0 && restante <= toleranciaPx) break;

            const sliceH = Math.min(slicePxMax, restante);
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas2.width;
            sliceCanvas.height = sliceH;
            const sCtx = sliceCanvas.getContext('2d');
            sCtx.fillStyle = '#ffffff';
            sCtx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
            sCtx.drawImage(canvas2, 0, offsetY, canvas2.width, sliceH, 0, 0, canvas2.width, sliceH);

            const sliceMmH = (sliceH / canvas2.width) * 210;
            pdf.addPage('a4', 'portrait');
            pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', 0, 0, 210, sliceMmH);
        }

        const totalPags = pdf.getNumberOfPages();
        pdf.save(`${nombreFinal}.pdf`);

        if (typeof cerrarModalPDF === 'function') cerrarModalPDF();
        if (typeof mostrarToast === 'function') {
            mostrarToast('PDF Descargado', `Lámina técnica exportada en ${totalPags} ${totalPags === 1 ? 'hoja' : 'hojas'} A4.`);
        }
        if (typeof permiteGuardarNube !== 'undefined' && permiteGuardarNube && typeof guardarBorradorFirebase === 'function') {
            guardarBorradorFirebase(false, true);
        }
    } catch (error) {
        console.error('Error al exportar PDF de Croquis:', error);
        if (typeof mostrarAlertaCorp === 'function') {
            mostrarAlertaCorp('Error al Exportar', `No se pudo generar el PDF (${error.message || 'error interno'}).`);
        }
    } finally {
        restaurarSvg();
        estilosAncestrosTabla.forEach(({ el, style }) => {
            el.setAttribute('style', style);
        });
        pag1.setAttribute('style', prevStyleP1);
        pag2.setAttribute('style', prevStyleP2);
        plantilla.setAttribute('style', prevPlantillaStyle);

        if (padreOriginal) {
            if (siguienteOriginal && siguienteOriginal.parentNode === padreOriginal) {
                padreOriginal.insertBefore(plantilla, siguienteOriginal);
            } else {
                padreOriginal.appendChild(plantilla);
            }
        }
        hostCaptura.remove();

        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }
    }
}
function prepararEnvioWhatsApp() {
    const cli = document.getElementById('cliNombre').value.trim() || 'Cliente';
    const comp = calcularComputo25D();
    const resumenItems = comp.items.slice(0, 12).map(it => `• ${it.cant} ${it.unid} — ${it.desc}`).join('\n');
    const sup = calcularSuperficieAmbiente().toFixed(2).replace('.', ',');
    const infoForma = estadoCroquis.forma === 'L'
        ? `En L (${estadoCroquis.ancho.toFixed(2)}×${estadoCroquis.largo.toFixed(2)} m | Brazo ${(estadoCroquis.anchoAla || 0).toFixed(2)}×${(estadoCroquis.largoAla || 0).toFixed(2)} m • ${sup} m²)`
        : `${estadoCroquis.ancho.toFixed(2)}×${estadoCroquis.largo.toFixed(2)}×${estadoCroquis.alto.toFixed(2)} m (${sup} m²)`;

    const msg = `*VILLASER GESTIÓN — REPLANTEO Y CÓMPUTO 2.5D*\n\n` +
        `👤 *Cliente:* ${cli}\n` +
        `📐 *Ambiente:* ${estadoCroquis.nombre} — ${infoForma}\n` +
        `🔌 *Puntos / Cajas:* ${estadoCroquis.elementos.length} | *Tramos:* ${estadoCroquis.tramos.length}\n\n` +
        `*Materiales Estimados (+${estadoCroquis.desperdicio}% desp.):*\n` +
        `${resumenItems || '• Sin materiales calculados aún'}`;

    if (typeof abrirModalWspGlobal === 'function') {
        abrirModalWspGlobal(telefonoClienteActual, msg);
    } else {
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    }
}

// ==========================================================================
// BORRADORES EN FIREBASE (perfiles/{uid}/borradores_croquis)
// ==========================================================================
function obtenerUid() {
    if (uidSeguro) return uidSeguro;
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        uidSeguro = firebase.auth().currentUser.uid;
        return uidSeguro;
    }
    return null;
}

function guardarBorradorFirebase(pedirNombre = true, silencioso = false) {
    const uid = obtenerUid();
    if (!uid || !db) {
        if (!silencioso) mostrarAlertaCorp('Sin Sesión', 'No se detectó sesión activa para guardar en la nube.');
        return;
    }
    if (!permiteGuardarNube || !clienteDesdeAgenda) {
        if (!silencioso) mostrarAlertaCorp('Cliente no Agendado', 'Vinculá el cliente desde Agenda para respaldar en la nube.');
        return;
    }

    const cli = document.getElementById('cliNombre').value.trim() || 'Cliente';
    const sugerido = nombreBorradorActual || `${cli} - ${estadoCroquis.nombre}`;

    if (pedirNombre) {
        document.getElementById('inputNombreBorrador').value = sugerido;
        document.getElementById('modalGuardarBorrador').classList.remove('oculto');
    } else {
        ejecutarGuardarNube(sugerido, !silencioso);
    }
}

function cerrarModalGuardarBorrador() {
    document.getElementById('modalGuardarBorrador').classList.add('oculto');
}

function ejecutarGuardarBorrador() {
    const nombreIngresado = document.getElementById('inputNombreBorrador').value.trim();
    if (!nombreIngresado) {
        mostrarAlertaCorp('Faltan Datos', 'Debes ingresar un nombre para el borrador.');
        return;
    }
    nombreBorradorActual = nombreIngresado;
    cerrarModalGuardarBorrador();
    ejecutarGuardarNube(nombreBorradorActual, true);
}

function ejecutarGuardarNube(nombreFinal, mostrarAlerta) {
    const uid = obtenerUid();
    if (!uid || !db) return;

    const docId = nombreFinal.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('croquis_' + Date.now());
    const payload = {
        nombreBorrador: nombreFinal,
        cliNombre: document.getElementById('cliNombre').value.trim(),
        cliDireccion: document.getElementById('cliDireccion').value.trim(),
        cliProyecto: document.getElementById('cliProyecto').value.trim(),
        telefonoClienteActual: telefonoClienteActual || '',
        obsGenerales: document.getElementById('obsGenerales')?.value || '',
        materialesEditadosDesdeCatalogo: materialesEditadosDesdeCatalogo || null,
        estadoCroquis,
        fechaGuardado: new Date().toISOString()
    };

    db.collection('perfiles').doc(uid).collection('borradores_croquis').doc(docId).set(payload)
        .then(() => {
            actualizarBadgeNube();
            guardarEstadoLocal(false);
            if (mostrarAlerta) mostrarToast('Guardado en Nube', `"${nombreFinal}" respaldado correctamente.`);
        })
        .catch(err => {
            console.error('Error guardando croquis:', err);
            if (mostrarAlerta) mostrarAlertaCorp('Error', 'No se pudo guardar en la nube.');
        });
}

function abrirModalBorradores() {
    const uid = obtenerUid();
    if (!uid || !db) {
        mostrarAlertaCorp('Sin Sesión', 'Iniciá sesión para consultar tus borradores en la nube.');
        return;
    }

    const modal = document.getElementById('modalBorradores');
    const lista = document.getElementById('listaBorradores');
    lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);"><i class="fa-solid fa-circle-notch fa-spin"></i> Cargando...</p>';
    modal.classList.remove('oculto');

    db.collection('perfiles').doc(uid).collection('borradores_croquis').get()
        .then(snap => {
            if (snap.empty) {
                lista.innerHTML = '<p style="text-align:center; color:var(--ngc-text-faded);">No tenés croquis guardados en la nube aún.</p>';
                return;
            }
            const docs = [];
            snap.forEach(doc => docs.push({ id: doc.id, ...doc.data() }));
            docs.sort((a, b) => String(b.fechaGuardado || '').localeCompare(String(a.fechaGuardado || '')));

            lista.innerHTML = '';
            docs.forEach(d => {
                const div = document.createElement('div');
                div.className = 'modal-list-item';
                div.innerHTML = `
                    <div style="flex:1; min-width:0;">
                        <h4 style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(d.nombreBorrador || d.id)}</h4>
                        <small>${escapeHtml(d.cliNombre || 'Cliente')} • ${escapeHtml(d.estadoCroquis?.nombre || 'Ambiente')}</small>
                    </div>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="corp-btn-small primary-action" onclick="cargarBorradorCroquis('${escapeJs(d.id)}')">Abrir</button>
                        <button type="button" class="corp-btn-small danger" onclick="confirmarEliminarBorrador('${escapeJs(d.id)}')"><i class="fa-solid fa-trash"></i></button>
                    </div>
                `;
                lista.appendChild(div);
            });
        })
        .catch(() => {
            lista.innerHTML = '<p style="color:var(--error-red); text-align:center;">Error al cargar borradores.</p>';
        });
}

function cerrarModalBorradores() {
    document.getElementById('modalBorradores').classList.add('oculto');
}

function cargarBorradorCroquis(docId) {
    const uid = obtenerUid();
    if (!uid || !db) return;

    db.collection('perfiles').doc(uid).collection('borradores_croquis').doc(docId).get()
        .then(doc => {
            if (!doc.exists) return;
            const d = doc.data();
            document.getElementById('cliNombre').value = d.cliNombre || '';
            document.getElementById('cliDireccion').value = d.cliDireccion || '';
            document.getElementById('cliProyecto').value = d.cliProyecto || '';
            if (document.getElementById('obsGenerales')) {
                document.getElementById('obsGenerales').value = d.obsGenerales || '';
            }

            estadoCroquis = normalizarEstadoCroquis(d.estadoCroquis);
            materialesEditadosDesdeCatalogo = Array.isArray(d.materialesEditadosDesdeCatalogo) ? d.materialesEditadosDesdeCatalogo : null;
            nombreBorradorActual = d.nombreBorrador || doc.id;
            telefonoClienteActual = d.telefonoClienteActual || '';
            clienteDesdeAgenda = true;
            permiteGuardarNube = true;
            elementoSeleccionadoId = null;
            tramoSeleccionadoId = null;
            origenConexionId = null;
            historialCroquis = [];

            cerrarModalBorradores();
            avanzarPasoTrabajo(false);
            mostrarToast('Croquis Cargado', `"${nombreBorradorActual}" listo para editar.`);
        });
}

function confirmarEliminarBorrador(docId) {
    borradorPendienteEliminar = docId;
    document.getElementById('modalConfirmarEliminar').classList.remove('oculto');
}

function cerrarModalEliminarBorrador() {
    borradorPendienteEliminar = null;
    document.getElementById('modalConfirmarEliminar').classList.add('oculto');
}

function ejecutarEliminarBorrador() {
    const uid = obtenerUid();
    const idBorrar = borradorPendienteEliminar;
    cerrarModalEliminarBorrador();
    if (!uid || !db || !idBorrar) return;

    db.collection('perfiles').doc(uid).collection('borradores_croquis').doc(idBorrar).delete()
        .then(() => {
            mostrarToast('Eliminado', 'Borrador borrado de la nube.');
            abrirModalBorradores();
        });
}

// ==========================================================================
// REINICIO DE MÓDULO Y UTILIDADES
// ==========================================================================
function ejecutarNuevoCroquis() {
    materialesEditadosDesdeCatalogo = null;
    if (typeof cerrarModalConfirmarNuevoGlobal === 'function') cerrarModalConfirmarNuevoGlobal();
    cerrarCajonCroquis();

    localStorage.removeItem(STORAGE_KEY_CROQUIS);

    document.getElementById('cliNombre').value = '';
    document.getElementById('cliDireccion').value = '';
    document.getElementById('cliProyecto').value = '';
    if (document.getElementById('obsGenerales')) document.getElementById('obsGenerales').value = '';

    estadoCroquis = crearPlantillaDormitorio();
    historialCroquis = [];
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    origenConexionId = null;
    clienteDesdeAgenda = false;
    permiteGuardarNube = true;
    nombreBorradorActual = null;
    telefonoClienteActual = '';
    modoFoco = false;
    resetZoomPlano();

    const dock = document.getElementById('dockCroquisFlotante');
    if (dock) dock.classList.add('oculto');

    const btnIniciar = document.getElementById('btnIniciarCroquis');
    if (btnIniciar) btnIniciar.innerHTML = `<i class="fa-solid fa-play"></i> Abrir Plano Interactivo`;

    document.getElementById('step-trabajo').classList.add('oculto');
    document.getElementById('step-cliente').classList.remove('oculto');
    sincronizarLayoutDispositivo();
    renderizarTodoCroquis();
}

function generarSiguienteTag(prefijo) {
    let n = 1;
    while (estadoCroquis.elementos.some(e => e.tag.toUpperCase() === `${prefijo}${n}`)) {
        n++;
    }
    return `${prefijo}${n}`;
}

function redondear05(val) {
    return Math.round(val * 20) / 20;
}

function redondearCm(val) {
    return Math.round(val * 100) / 100;
}

function cambiarPasoJoystick(paso) {
    if (Math.abs(paso - 0.10) < 0.001) pasoJoystick = 0.10;
    else if (Math.abs(paso - 0.01) < 0.001) pasoJoystick = 0.01;
    else pasoJoystick = 0.05;

    const es10 = Math.abs(pasoJoystick - 0.10) < 0.001;
    const es5 = Math.abs(pasoJoystick - 0.05) < 0.001;
    const es1 = Math.abs(pasoJoystick - 0.01) < 0.001;

    ['btnPaso10', 'btnPasoAbJoy10'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', es10);
    });
    ['btnPaso5', 'btnPasoAbJoy5'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', es5);
    });
    ['btnPaso1', 'btnPasoAbJoy1'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', es1);
    });
}

function moverElementoJoystick(dx, dy) {
    if (!elementoSeleccionadoId) return;
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    if (el.fijado) {
        mostrarToast('Elemento Fijado', 'Tocá "Desfijar" para poder moverlo.');
        return;
    }

    const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    const targetX = el.x + dx * pasoJoystick;
    const targetY = el.y + dy * pasoJoystick;

    let nuevoX = el.x;
    let nuevoY = el.y;
    let nuevoMuro = el.muro;
    let nuevaRot = el.rot;

    if (preset.pared) {
        const snap = ajustarAParedCercana(targetX, targetY, 0.01);
        nuevoX = snap.x;
        nuevoY = snap.y;
        nuevoMuro = snap.muro;
        nuevaRot = snap.rot;
    } else {
        const pt = clampPuntoEnAmbiente(targetX, targetY, 0.01);
        nuevoX = pt.x;
        nuevoY = pt.y;
        nuevoMuro = el.tipo === 'CODO_CANERIA' ? 'LOSA / RECTA' : 'TECHO';
        nuevaRot = 0;
    }

    if (
        Math.abs(nuevoX - el.x) < 0.0001 &&
        Math.abs(nuevoY - el.y) < 0.0001 &&
        nuevoMuro === el.muro
    ) {
        return;
    }

    registrarHistorialCroquis();
    el.x = nuevoX;
    el.y = nuevoY;
    el.muro = nuevoMuro;
    el.rot = nuevaRot;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function actualizarBarraSeleccion() {
    const barStandby  = document.getElementById('ui-barra-standby');
    const barPunto    = document.getElementById('ui-barra-seleccion');
    const barTramo    = document.getElementById('ui-barra-tramo');
    const barAbertura = document.getElementById('ui-barra-abertura');

    if (!barStandby || !barPunto || !barTramo) return;

    barStandby.classList.add('oculto');
    barPunto.classList.add('oculto');
    barTramo.classList.add('oculto');
    if (barAbertura) barAbertura.classList.add('oculto');

    // 1. Abertura seleccionada
    if (aberturaSeleccionadaIndex !== null && estadoCroquis.aberturas?.[aberturaSeleccionadaIndex]) {
        const ab = estadoCroquis.aberturas[aberturaSeleccionadaIndex];
        if (barAbertura) {
            barAbertura.classList.remove('oculto');
            const pol = obtenerGeometriaPoligonoAmbiente();
            const mInfo = pol.muros.find(m => m.id === ab.pared);
            const nombrePared = mInfo ? mInfo.nombre : ab.pared;
            const nombreTipo = ETIQUETAS_ABERTURA[ab.tipo] || ab.tipo;
            const esVentana = ab.tipo.startsWith('VENTAN');
            const bloqueado = Boolean(ab.fijado);

            const tituloEl = document.getElementById('ui-ab-titulo');
            const subEl = document.getElementById('ui-ab-sub');
            if (tituloEl) {
                tituloEl.innerHTML = `${bloqueado ? '<i class="fa-solid fa-lock"></i> ' : ''}${escapeHtml(nombreTipo)} • ${escapeHtml(nombrePared)}`;
            }
            if (subEl) {
                const H = estadoCroquis.alto || 2.60;
                const zDefault = ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.90, H * 0.35);
                const zVal = typeof ab.z === 'number' && !Number.isNaN(ab.z) ? ab.z : zDefault;
                subEl.innerText = esVentana
                    ? `Esq: ${ab.offset.toFixed(2).replace('.', ',')} m • Ancho: ${ab.ancho.toFixed(2).replace('.', ',')} m • Alt: ${zVal.toFixed(2).replace('.', ',')} m`
                    : `Esq: ${ab.offset.toFixed(2).replace('.', ',')} m • Ancho: ${ab.ancho.toFixed(2).replace('.', ',')} m`;
            }

            const btnAltMenos = document.getElementById('btnAbZMenos');
            const btnAltMas = document.getElementById('btnAbZMas');
            const btnAncMenos = document.getElementById('btnAbAnchoMenos');
            const btnAncMas = document.getElementById('btnAbAnchoMas');
            const btnFijar = document.getElementById('btnFijarAbertura');
            const joyCluster = document.getElementById('croqAbJoystickCluster');

            if (btnAltMenos) btnAltMenos.disabled = !esVentana || bloqueado;
            if (btnAltMas) btnAltMas.disabled = !esVentana || bloqueado;
            if (btnAncMenos) btnAncMenos.disabled = bloqueado;
            if (btnAncMas) btnAncMas.disabled = bloqueado;
            if (joyCluster) joyCluster.classList.toggle('is-locked', bloqueado);

            if (btnFijar) {
                btnFijar.classList.toggle('is-locked', bloqueado);
                btnFijar.innerHTML = bloqueado
                    ? '<i class="fa-solid fa-lock"></i> Desfijar'
                    : '<i class="fa-solid fa-lock-open"></i> Fijar';
            }
            return;
        }
    }

    // 2. Caja / Punto eléctrico seleccionado
    if (elementoSeleccionadoId) {
        const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
        if (el) {
            barPunto.classList.remove('oculto');
            const preset = PRESETS_ELEMENTOS[el.tipo] || { nombre: el.tipo };
            const bloqueado = Boolean(el.fijado);

            const tituloEl = document.getElementById('ui-sel-titulo');
            const subEl = document.getElementById('ui-sel-sub');
            if (tituloEl) {
                tituloEl.innerHTML = `${bloqueado ? '<i class="fa-solid fa-lock"></i> ' : ''}[${escapeHtml(el.tag)}] ${escapeHtml(preset.nombre)}`;
            }
            if (subEl) {
                subEl.innerText = `${el.muro || 'TECHO'} • X:${el.x.toFixed(2)} Y:${el.y.toFixed(2)} Z:${(el.z ?? 0).toFixed(2)}m`;
            }

            const btnZMenos = document.getElementById('btnZMenos');
            const btnZMas = document.getElementById('btnZMas');
            const btnFijar = document.getElementById('btnFijarElemento');
            const joyCluster = document.getElementById('croqJoystickCluster');

            if (btnZMenos) btnZMenos.disabled = bloqueado;
            if (btnZMas) btnZMas.disabled = bloqueado;
            if (joyCluster) joyCluster.classList.toggle('is-locked', bloqueado);

            if (btnFijar) {
                btnFijar.classList.toggle('is-locked', bloqueado);
                btnFijar.innerHTML = bloqueado
                    ? '<i class="fa-solid fa-lock"></i> Desfijar'
                    : '<i class="fa-solid fa-lock-open"></i> Fijar';
            }
            return;
        }
    }

    // 3. Tramo de cañería seleccionado
    if (tramoSeleccionadoId) {
        const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
        if (tr) {
            barTramo.classList.remove('oculto');
            const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
            const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
            const tagA = a ? a.tag : '?';
            const tagB = b ? b.tag : '?';
            const via = tr.via || inferirViaTramo(a, b);
            const longM = calcularLongitudTramo25D(tr).toFixed(2).replace('.', ',');
            const bloqueado = Boolean(tr.fijado);
            const cond = obtenerConductoresDeTramo(tr);
            const nombreCano = TIPOS_CANO_LABEL[tr.tipoCano] || 'Corrugado';

            const tagsExist = [
                tr.canoExistente ? 'Caño exist.' : '',
                tr.cablesExistentes ? 'Cables exist.' : ''
            ].filter(Boolean).join(' · ');

            const tituloEl = document.getElementById('ui-tramo-titulo');
            const subEl = document.getElementById('ui-tramo-sub');
            const notaEl = document.getElementById('ui-tramo-nota-preview');
            if (tituloEl) {
                tituloEl.innerHTML = `${bloqueado ? '<i class="fa-solid fa-lock"></i> ' : ''}Tramo ${escapeHtml(tagA)} → ${escapeHtml(tagB)} (${longM} m)`;
            }
            if (subEl) {
                subEl.innerText = `${via} • ${nombreCano} • ${cond.resumenCorto} (${String(tr.seccion || '2.5').replace('.', ',')} mm²)`;
            }
            if (notaEl) {
                if (tagsExist) {
                    notaEl.innerText = `${tagsExist}${tr.nota ? ' • ' + tr.nota : ''}`;
                } else {
                    notaEl.innerText = tr.nota
                        ? tr.nota
                        : (bloqueado ? 'Tramo fijado. Tocá "Desfijar" para modificar su curvatura.' : 'Arrastrá el arco en el plano para curvar o tocá Fijar.');
                }
            }

            const btnCurvaMenos = document.getElementById('btnCurvaMenos');
            const btnCurvaMas = document.getElementById('btnCurvaMas');
            const btnVia = document.getElementById('btnViaTramo');
            const btnFijarTr = document.getElementById('btnFijarTramo');

            if (btnCurvaMenos) btnCurvaMenos.disabled = bloqueado || via !== 'TECHO';
            if (btnCurvaMas) btnCurvaMas.disabled = bloqueado || via !== 'TECHO';
            if (btnVia) btnVia.disabled = bloqueado;
            if (btnFijarTr) {
                btnFijarTr.classList.toggle('is-locked', bloqueado);
                btnFijarTr.innerHTML = bloqueado
                    ? '<i class="fa-solid fa-lock"></i> Desfijar'
                    : '<i class="fa-solid fa-lock-open"></i> Fijar';
            }
            return;
        }
    }

    // 4. Sin selección activa
    barStandby.classList.remove('oculto');
                    }


function toggleFijarElementoSeleccionado() {
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    registrarHistorialCroquis();
    el.fijado = !el.fijado;
    arrastrandoId = null;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();

    if (el.fijado) {
        mostrarToast('Elemento Fijado', `[${el.tag}] bloqueado. Tocá "Desfijar" para moverlo.`);
    } else {
        mostrarToast('Elemento Desfijado', `[${el.tag}] habilitado para mover nuevamente.`);
    }
}

function mostrarAlertaCorp(titulo, mensaje) {
    document.getElementById('modalAlertaTitulo').innerText = titulo;
    document.getElementById('modalAlertaMensaje').innerText = mensaje;
    document.getElementById('modalAlertaCorp').classList.remove('oculto');
}

function cerrarModalAlertaCorp() {
    document.getElementById('modalAlertaCorp').classList.add('oculto');
}

function mostrarToast(titulo, mensaje) {
    if (typeof window.mostrarToastGlobal === 'function') {
        window.mostrarToastGlobal(titulo, mensaje);
        return;
    }
    let toast = document.getElementById('toastCroquisLocal');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'toastCroquisLocal';
        toast.className = 'toast-corp';
        toast.innerHTML = `<i class="fa-solid fa-circle-check"></i><div><strong id="toastCroqTit" style="display:block;font-size:0.84rem;"></strong><span id="toastCroqMsg" style="font-size:0.76rem;color:var(--ngc-text-faded);"></span></div>`;
        document.body.appendChild(toast);
    }
    document.getElementById('toastCroqTit').innerText = titulo;
    document.getElementById('toastCroqMsg').innerText = mensaje;
    toast.classList.remove('oculto');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.add('oculto'), 2800);
}

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function escapeXml(str) {
    return String(str || '').replace(/[<>&'"]/g, m => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[m]));
}

function escapeJs(str) {
    return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

// ==========================================================================
// CONTROL DE MENÚ RIBBON DESPLEGABLE Y COLUMNAS FIJADAS (AMBIENTE / PUNTOS)
// ==========================================================================
function toggleAcordeonRibbon(tab) {
    if (!tab) return;
    if (ribbonTabActiva === tab) {
        cerrarAcordeonRibbon();
        return;
    }

    ribbonTabActiva = tab;
    const drawer = document.getElementById('croqRibbonDrawer');
    if (drawer) drawer.classList.remove('oculto');

    const mapaTabs = [
        { key: 'cliente',  btnId: 'btnRibbonCliente',  panelId: 'ribbonPanelCliente' },
        { key: 'ambiente', btnId: 'btnRibbonAmbiente', panelId: 'ribbonPanelAmbiente' },
        { key: 'puntos',   btnId: 'btnRibbonPuntos',   panelId: 'ribbonPanelPuntos' }
    ];

    mapaTabs.forEach(item => {
        const activo = item.key === tab;
        const btn = document.getElementById(item.btnId);
        const panel = document.getElementById(item.panelId);
        if (btn) {
            btn.classList.toggle('active', activo);
            btn.setAttribute('aria-expanded', activo ? 'true' : 'false');
        }
        if (panel) {
            panel.classList.toggle('oculto', !activo);
        }
    });

    sincronizarPanelesFijados();
}

function cerrarAcordeonRibbon() {
    ribbonTabActiva = null;
    const drawer = document.getElementById('croqRibbonDrawer');
    if (drawer) drawer.classList.add('oculto');

    ['Cliente', 'Ambiente', 'Puntos'].forEach(nombre => {
        const btn = document.getElementById(`btnRibbon${nombre}`);
        const panel = document.getElementById(`ribbonPanel${nombre}`);
        if (btn) {
            btn.classList.remove('active');
            btn.setAttribute('aria-expanded', 'false');
        }
        if (panel) panel.classList.add('oculto');
    });
}

function accionDesdeRibbon(callback) {
    cerrarAcordeonRibbon();
    if (typeof callback === 'function') {
        callback();
    }
}

function fijarPanelLateral(tipo) {
    if (tipo !== 'ambiente' && tipo !== 'puntos') return;

    if (panelesFijados.includes(tipo)) {
        quitarPanelLateral(tipo);
        return;
    }

    const esDesktop = window.innerWidth >= 992;
    if (esDesktop) {
        panelesFijados.push(tipo);
    } else {
        // En móvil/tablet se mantiene máximo 1 columna fijada para no reducir el lienzo
        panelesFijados = [tipo];
    }

    localStorage.setItem('croq_pinned_panels', JSON.stringify(panelesFijados));
    cerrarAcordeonRibbon();
    sincronizarPanelesFijados();
}

function quitarPanelLateral(tipo) {
    panelesFijados = panelesFijados.filter(p => p !== tipo);
    localStorage.setItem('croq_pinned_panels', JSON.stringify(panelesFijados));
    sincronizarPanelesFijados();
}

function sincronizarPanelesFijados() {
    const esDesktop = window.innerWidth >= 992;
    const enTrabajo = !document.getElementById('step-trabajo')?.classList.contains('oculto');
    const enFocoActivo = Boolean(modoFoco && enTrabajo);

    if (!esDesktop && panelesFijados.length > 1) {
        panelesFijados = [panelesFijados[panelesFijados.length - 1]];
        localStorage.setItem('croq_pinned_panels', JSON.stringify(panelesFijados));
    }

    const tieneAmb = panelesFijados.includes('ambiente');
    const tienePts = panelesFijados.includes('puntos');
    const hayFijados = tieneAmb || tienePts;

    const rail = document.getElementById('croqPinnedContainer');
    const colAmb = document.getElementById('pinnedColAmbiente');
    const colPts = document.getElementById('pinnedColPuntos');

    if (colAmb) colAmb.classList.toggle('oculto', !tieneAmb);
    if (colPts) colPts.classList.toggle('oculto', !tienePts);
    if (rail) {
        rail.classList.toggle('oculto', !hayFijados);
        rail.classList.toggle('croq-pinned-top-bar', hayFijados && enFocoActivo);
    }

    document.body.classList.toggle('croq-has-pinned', hayFijados && !enFocoActivo);
    document.body.classList.toggle('croq-has-pinned-top', hayFijados && enFocoActivo);

    const btnPinAmb = document.getElementById('btnFijarAmbiente');
    if (btnPinAmb) {
        btnPinAmb.classList.toggle('active', tieneAmb);
        btnPinAmb.innerHTML = tieneAmb
            ? '<i class="fa-solid fa-thumbtack"></i> Fijado'
            : '<i class="fa-solid fa-thumbtack"></i> Fijar';
    }

    const btnPinPts = document.getElementById('btnFijarPuntos');
    if (btnPinPts) {
        btnPinPts.classList.toggle('active', tienePts);
        btnPinPts.innerHTML = tienePts
            ? '<i class="fa-solid fa-thumbtack"></i> Fijado'
            : '<i class="fa-solid fa-thumbtack"></i> Fijar';
    }
}

function inicializarRibbonCroquis() {
    sincronizarPanelesFijados();

    if (window._croqRibbonOutsideReady) return;
    window._croqRibbonOutsideReady = true;

    document.addEventListener('click', e => {
        if (!ribbonTabActiva) return;
        const ribbon = document.getElementById('croqRibbonBar');
        if (ribbon && !ribbon.contains(e.target)) {
            cerrarAcordeonRibbon();
        }
    });
}

// ==========================================================================
// ADAPTACIÓN RESPONSIVE (PC + MÓVIL/TABLET), MODO FOCO Y ATAJOS
// ==========================================================================
function toggleModoFocoCroquis() {
    modoFoco = !modoFoco;
    if (modoFoco) cerrarAcordeonRibbon();
    sincronizarLayoutDispositivo();
    renderizarTodoCroquis();
}

function actualizarControlesPanelesResponsive() {
    const btnFoco = document.getElementById('btnToggleFocusMode');
    if (btnFoco) {
        btnFoco.classList.toggle('primary-action', modoFoco);
        btnFoco.innerHTML = modoFoco
            ? '<i class="fa-solid fa-compress"></i><span class="croq-tool-label"> Salir Foco</span>'
            : '<i class="fa-solid fa-expand"></i><span class="croq-tool-label"> Foco</span>';
    }
}

function sincronizarLayoutDispositivo() {
    const esDesktop = window.innerWidth >= 992;
    const pasoTrabajo = document.getElementById('step-trabajo');
    const enTrabajo = pasoTrabajo && !pasoTrabajo.classList.contains('oculto');

    document.body.classList.toggle('croq-desktop-workstation', esDesktop && enTrabajo);
    document.body.classList.toggle('croq-mobile-focus-mode', !esDesktop && enTrabajo && modoFoco);
    document.body.classList.toggle('croq-focus-mode', enTrabajo && modoFoco);

    actualizarControlesPanelesResponsive();
    sincronizarPanelesFijados();

    const bodyDrawer = document.getElementById('drawerCroquisBody');
    const footerDrawer = document.getElementById('drawerCroquisFooterMount');
    const mountDesktopBody = document.getElementById('desktopInspectorMount');
    const mountDesktopFooter = document.getElementById('desktopInspectorFooterMount');
    const bloqueContenido = document.getElementById('croquis-computo-contenido');
    const bloqueAcciones = document.getElementById('croquis-export-acciones');

    if (esDesktop) {
        cerrarCajonCroquis();
        if (mountDesktopBody && bloqueContenido && bloqueContenido.parentElement !== mountDesktopBody) {
            mountDesktopBody.appendChild(bloqueContenido);
        }
        if (mountDesktopFooter && bloqueAcciones && bloqueAcciones.parentElement !== mountDesktopFooter) {
            mountDesktopFooter.appendChild(bloqueAcciones);
        }
    } else {
        if (bodyDrawer && bloqueContenido && bloqueContenido.parentElement !== bodyDrawer) {
            bodyDrawer.appendChild(bloqueContenido);
        }
        if (footerDrawer && bloqueAcciones && bloqueAcciones.parentElement !== footerDrawer) {
            footerDrawer.appendChild(bloqueAcciones);
        }
    }
}

function abrirCajonCroquis(irAExportar = false) {
    const modal = document.getElementById('modalListaCroquis');
    if (!modal) return;

    const bodyDrawer = document.getElementById('drawerCroquisBody');
    const footerDrawer = document.getElementById('drawerCroquisFooterMount');
    const bloqueContenido = document.getElementById('croquis-computo-contenido');
    const bloqueAcciones = document.getElementById('croquis-export-acciones');

    if (bodyDrawer && bloqueContenido && bloqueContenido.parentElement !== bodyDrawer) {
        bodyDrawer.appendChild(bloqueContenido);
    }
    if (footerDrawer && bloqueAcciones && bloqueAcciones.parentElement !== footerDrawer) {
        footerDrawer.appendChild(bloqueAcciones);
    }

    const computo = calcularComputo25D();
    renderizarListaTramos();
    renderizarListaComputo(computo);
    actualizarDockCroquis(computo);

    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    if (irAExportar && bloqueAcciones) {
        requestAnimationFrame(() => {
            bloqueAcciones.classList.add('is-highlighted');
            setTimeout(() => bloqueAcciones.classList.remove('is-highlighted'), 1400);
        });
    } else if (bodyDrawer) {
        bodyDrawer.scrollTop = 0;
    }
}

function ajustarAlturaSeleccionado(deltaZ) {
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;
    if (el.fijado) {
        mostrarToast('Elemento Fijado', 'Tocá "Desfijar" para modificar la altura Z.');
        return;
    }
    registrarHistorialCroquis();
    const altoMax = estadoCroquis.alto || 2.60;
    const nuevoZ = Math.max(0, Math.min(altoMax, redondearCm((el.z ?? 0) + deltaZ)));
    el.z = nuevoZ;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function moverSeleccionadoConTeclado(dx, dy) {
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el || el.fijado) return;

    registrarHistorialCroquis();
    const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;

    if (preset.pared) {
        const snap = ajustarAParedCercana(el.x + dx, el.y + dy, 0.01);
        el.x = snap.x;
        el.y = snap.y;
        el.muro = snap.muro;
        el.rot = snap.rot;
    } else {
        const pt = clampPuntoEnAmbiente(el.x + dx, el.y + dy, 0.01);
        el.x = pt.x;
        el.y = pt.y;
    }

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function inicializarControlesDesktopCroquis() {
    if (window._croqKeyboardReady) return;
    window._croqKeyboardReady = true;

    document.addEventListener('keydown', e => {
        const tag = (e.target?.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        const enTrabajo = !document.getElementById('step-trabajo')?.classList.contains('oculto');
        if (!enTrabajo) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            deshacerCroquis();
            return;
        }

        if (e.key === 'Escape') {
            cancelarColocacionElemento(false);
            return;
        }

        const tecla = e.key.toLowerCase();
        if (tecla === 'm') { cambiarModoInteraccion('mover'); return; }
        if (tecla === 'c') { cambiarModoInteraccion('conectar'); return; }
        if (tecla === 'v') { alternarModoVista3D(); return; }
        if (tecla === 'f') { toggleModoFocoCroquis(); return; }

        if (e.key === 'Delete' || e.key === 'Supr') {
            if (elementoSeleccionadoId) eliminarElementoSeleccionado();
            else if (tramoSeleccionadoId) eliminarTramoSeleccionado();
            else if (aberturaSeleccionadaIndex !== null) eliminarAberturaSeleccionada();
            return;
        }

        const paso = e.shiftKey ? 0.01 : pasoJoystick;
        if (e.key === 'ArrowUp')    { e.preventDefault(); moverSeleccionadoConTeclado(0, -paso); }
        if (e.key === 'ArrowDown')  { e.preventDefault(); moverSeleccionadoConTeclado(0, paso); }
        if (e.key === 'ArrowLeft')  { e.preventDefault(); moverSeleccionadoConTeclado(-paso, 0); }
        if (e.key === 'ArrowRight') { e.preventDefault(); moverSeleccionadoConTeclado(paso, 0); }
    });
}
