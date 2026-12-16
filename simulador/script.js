/* ========================================================================== */
/* VILLASER GESTIÓN - MOTOR CAD Y SIMULADOR ELÉCTRICO EN VIVO (ETAPA 3 PRO)   */
/* ========================================================================== */

const GRID = 20;
const STORAGE_KEY_SIM = 'villaser_simulador_estado_v2';
const VOLTAJES_RAPIDOS = [380, 220, 120, 50, 24, 12];

const STORAGE_KEY_CUSTOM_COLORS = 'villaser_sim_colores_custom_v1';

const COLORES_CABLE_MANUAL = {
    AUTO: null,
    L1:   '#ef4444',
    L2:   '#f59e0b',
    L3:   '#8b5cf6',
    N:    '#3b82f6',
    PE:   '#22c55e',
    CTRL: '#f97316'
};

const SECCIONES_CABLE = [
    { val: '1.5', label: '1,5 mm² (Mando / IUG)' },
    { val: '2.5', label: '2,5 mm² (Fuerza / TUG)' },
    { val: '4',   label: '4 mm² (Potencia)' },
    { val: '6',   label: '6 mm² (Acometida / Motor)' },
    { val: '10',  label: '10 mm² (Principal)' }
];

function cargarColoresCustomSim() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_COLORS);
        const parsed = raw ? JSON.parse(raw) : {};
        return {
            CUSTOM1: parsed.CUSTOM1 || '',
            CUSTOM2: parsed.CUSTOM2 || ''
        };
    } catch (e) {
        return { CUSTOM1: '', CUSTOM2: '' };
    }
}

function guardarColoresCustomSim() {
    try {
        localStorage.setItem(STORAGE_KEY_CUSTOM_COLORS, JSON.stringify(estadoSim.customWireColors));
    } catch (e) {}
}

function obtenerColorManualCable(wire) {
    if (!wire || !wire.wireType || wire.wireType === 'AUTO') return null;
    if (wire.wireType === 'CUSTOM1' || wire.wireType === 'CUSTOM2') {
        return wire.customColor || estadoSim.customWireColors[wire.wireType] || null;
    }
    return COLORES_CABLE_MANUAL[wire.wireType] || null;
}

const estadoSim = {
    nombreProyecto: 'Arranque Directo 3F + Relé Térmico',
    simulating: false,
    simSpeed: 1,
    simPaused: false,
    stepOnceRequested: false,
    flowPhase: 0,

    tool: 'SELECT', // 'SELECT' | 'WIRE' | 'PLACE'
    placingType: null,
    expandedCategories: new Set(),
    selected: null, // { kind: 'COMP' | 'WIRE' | 'CROSSING', ... }
    
    components: [],
    wires: [],
    undoStack: [],

    // Opciones de pintado de conductores y pestaña activa de acordeones
    pintarCableEmpalmado: true,
    editingCustomSlot: null,
    customWireColors: cargarColoresCustomSim(),
    contactorAccordionTab: 'IDENT',
    releTermicoAccordionTab: 'IDENT',
    motorAccordionTab: 'IDENT',
    bobinaAccordionTab: 'IDENT',
    timerAccordionTab: 'IDENT',

    // Cámara, zoom y gestos táctiles
    camera: { x: 40, y: 20, zoom: 1 },
    panning: false,
    panStart: { x: 0, y: 0 },
    activePointers: new Map(),
    lastPinchDist: null,
    lastPinchMid: null,
    touchHoldCandidate: null,
    lastTapInfo: null,

    // Arrastre de componentes con cables elásticos
    pendingDrag: null,
    draggingComp: null,
    dragOffset: { x: 0, y: 0 },
    attachedWireEndpoints: [],

    // Edición y arrastre de cables
    draggingWire: null,
    wireDraft: null,
    mouseGrid: { x: 0, y: 0 },
    momentaryPressedId: null,

    // Estado eléctrico calculado en tiempo real
    live: {
        netPotentials: new Map(),
        netVoltages: new Map(),
        shortCircuit: false,
        shortMessage: '',
        energizedTags: new Set(),
        activeConverters: new Set(),
        armatureTimers: {},
        latchedCoilTags: new Set(),
        prevCoilPowered: {},
        breakerClosedTags: new Set(),
        thermalTrippedTags: new Set(),
        thermalHeat: {},
        thermalAutoResetTimers: {},
        litComponents: new Set(),
        motorStates: {},
        motorHeat: {},
        motorTrippedTags: new Set(),
        timers: {},
        timerProgress: {},
        timerVisualInfo: {},
        simElapsedMs: 0,
        eventLog: []
    }
    
};

        
let canvas, ctx;
let lastTickTime = performance.now();

// ==========================================================================
// 1. INICIALIZACIÓN Y MENÚ INFERIOR PWA
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('simCanvas');
    ctx = canvas ? canvas.getContext('2d') : null;

    inicializarFooterModulos();
    ajustarTamanoCanvas();

    const stage = document.getElementById('canvasStage');
    if (typeof ResizeObserver !== 'undefined' && stage) {
        new ResizeObserver(() => ajustarTamanoCanvas()).observe(stage);
    }
    window.addEventListener('resize', ajustarTamanoCanvas);

    if (typeof IEC_CATALOGO === 'undefined' || typeof PLANTILLAS_CIRCUITOS === 'undefined') {
        console.error('Error crítico: No se cargó libreria-iec.js.');
        mostrarToastSim('Error de Librería', 'No se encontró libreria-iec.js.');
        inicializarEventosCanvas();
        requestAnimationFrame(buclePrincipal);
        return;
    }

    renderizarPaletaSimbolos();

    if (!restaurarEstadoLocalSim()) {
        cargarPlantilla('ARRANQUE_DIRECTO', true);
    }

    inicializarEventosCanvas();
    requestAnimationFrame(buclePrincipal);
});

function inicializarFooterModulos() {
    const footer = document.getElementById('corpFooterMenu');
    if (!footer) return;
    footer.innerHTML = '';
    const modulos = [
        { nombre: 'Inicio', icon: 'fa-house', url: '../index.html' },
        { nombre: 'Presupuestos', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html' },
        { nombre: 'Materiales', icon: 'fa-boxes-stacked', url: '../materiales/index.html' },
        { nombre: 'Informes', icon: 'fa-clipboard-check', url: '../informes/index.html' },
        { nombre: 'Potencia', icon: 'fa-bolt', url: '../potencia/index.html' },
        { nombre: 'Unifilar', icon: 'fa-diagram-project', url: '../unifilar/index.html' },
        { nombre: 'Topográfico', icon: 'fa-table-cells', url: '../topografico/index.html' },
        { nombre: 'Croquis', icon: 'fa-compass-drafting', url: '../croquis/index.html' },
        { nombre: 'Agenda', icon: 'fa-address-book', url: '../agenda/index.html' },
        { nombre: 'Mano de Obra', icon: 'fa-hand-holding-dollar', url: '../costos/index.html' },
        { nombre: 'Calculadora', icon: 'fa-calculator', url: '../leyescalc/index.html' },
        { nombre: 'Proveedores', icon: 'fa-truck-fast', url: '../proveedores/index.html' },
        { nombre: 'Catálogos', icon: 'fa-book-open', url: '../catalogos/index.html' },
        { nombre: 'Simulador', icon: 'fa-microchip', url: '#', active: true }
    ];
    modulos.forEach(mod => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `corp-nav-item ${mod.active ? 'active' : ''}`;
        btn.innerHTML = `<i class="fa-solid ${mod.icon}"></i><span>${mod.nombre}</span>`;
        btn.onclick = () => { if (!mod.active) window.location.replace(mod.url); };
        footer.appendChild(btn);
    });
}

function ajustarTamanoCanvas() {
    const stage = document.getElementById('canvasStage');
    if (!stage || !canvas || !ctx) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w === 0 || h === 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function guardarEstadoLocalSim() {
    try {
        localStorage.setItem(STORAGE_KEY_SIM, JSON.stringify({
            nombreProyecto: estadoSim.nombreProyecto,
            components: estadoSim.components,
            wires: estadoSim.wires
        }));
    } catch (e) {}
}

function restaurarEstadoLocalSim() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_SIM);
        if (!raw) return false;
        const data = JSON.parse(raw);
        if (!Array.isArray(data.components)) return false;
        estadoSim.nombreProyecto = data.nombreProyecto || 'Esquema Guardado';
        estadoSim.components = data.components;
        estadoSim.wires = data.wires || [];
        normalizarEmpalmesCables();
        const titleEl = document.getElementById('uiProyectoNombre');
        if (titleEl) titleEl.textContent = estadoSim.nombreProyecto;
        actualizarInspector();
        setTimeout(centrarCamara, 50);
        return true;
    } catch (e) {
        return false;
    }
}

// ==========================================================================
// 2. PALETA DE SÍMBOLOS IEC, MENÚ MÓVIL Y CONTROLES DE VELOCIDAD
// ==========================================================================
const ICONOS_CATEGORIA_IEC = {
    'Alimentación': 'fa-plug-circle-bolt',
    'Conversión y Trafos': 'fa-right-left',
    'Protecciones': 'fa-shield-halved',
    'Contactores y Relés': 'fa-toggle-on',
    'Bobinas y Timers': 'fa-clock-rotate-left',
    'Mando y Sensores': 'fa-hand-pointer',
    'Cargas y Pilotos': 'fa-fan',
    'Tanques': 'fa-water'
};

function toggleCategoriaPaleta(categoria) {
    if (estadoSim.expandedCategories.has(categoria)) {
        estadoSim.expandedCategories.delete(categoria);
    } else {
        estadoSim.expandedCategories.add(categoria);
    }
    renderizarPaletaSimbolos(document.getElementById('buscadorSimbolos')?.value || '');
}

function limpiarBuscadorSimbolos() {
    const input = document.getElementById('buscadorSimbolos');
    if (input) {
        input.value = '';
        input.focus();
    }
    renderizarPaletaSimbolos('');
}

function cerrarPaletaMovil() {
    document.body.classList.remove('mobile-edit-open');
    document.getElementById('btnMobileEditToggle')?.classList.remove('active');
}

function escaparHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderizarPaletaSimbolos(filtro = '') {
    const cont = document.getElementById('contenedorPaletaIEC');
    if (!cont || typeof IEC_CATALOGO === 'undefined') return;
    cont.innerHTML = '';

    const q = filtro.trim().toLowerCase();
    const btnClear = document.getElementById('btnLimpiarBuscadorSim');
    if (btnClear) btnClear.classList.toggle('oculto', q.length === 0);

    const porCat = {};

    Object.entries(IEC_CATALOGO).forEach(([type, def]) => {
        const textoBusqueda = `${def.nombre} ${def.categoria} ${def.prefijo || ''} ${def.keywords || ''}`.toLowerCase();
        if (q && !textoBusqueda.includes(q)) return;
        if (!porCat[def.categoria]) porCat[def.categoria] = [];
        porCat[def.categoria].push({ type, def });
    });

    const categorias = Object.entries(porCat);

    if (categorias.length === 0) {
        cont.innerHTML = `
            <p class="sim-empty-hint" style="text-align:center; padding:18px 10px;">
                No se encontraron elementos para <b>"${escaparHtml(filtro)}"</b>.
            </p>`;
        return;
    }

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    categorias.forEach(([cat, items]) => {
        // Si hay texto en el buscador, desplegar automáticamente las categorías coincidentes
        const estaAbierta = q.length > 0 || estadoSim.expandedCategories.has(cat);
        const iconCat = ICONOS_CATEGORIA_IEC[cat] || 'fa-folder-open';

        const acc = document.createElement('div');
        acc.className = `sim-cat-accordion ${estaAbierta ? 'is-open' : ''}`;

        const header = document.createElement('button');
        header.type = 'button';
        header.className = 'sim-cat-header';
        header.innerHTML = `
            <span class="sim-cat-header-left">
                <i class="fa-solid ${iconCat}"></i>
                <span>${cat}</span>
            </span>
            <span class="sim-cat-header-right">
                <span class="sim-cat-count">${items.length}</span>
                <i class="fa-solid fa-chevron-down sim-cat-chevron"></i>
            </span>
        `;
        header.onclick = () => toggleCategoriaPaleta(cat);
        acc.appendChild(header);

        if (estaAbierta) {
            const list = document.createElement('div');
            list.className = 'sim-cat-list';

            items.forEach(({ type, def }) => {
                const row = document.createElement('button');
                row.type = 'button';
                const esActivo = estadoSim.tool === 'PLACE' && estadoSim.placingType === type;
                row.className = `sim-sym-row ${esActivo ? 'active' : ''}`;
                row.innerHTML = `
                    <div class="sim-sym-thumb">
                        <canvas width="64" height="64"></canvas>
                    </div>
                    <div class="sim-sym-info">
                        <span class="sim-sym-name">${def.nombre}</span>
                        <span class="sim-sym-meta">Designador: ${def.prefijo || '-'} • Tocar para insertar</span>
                    </div>
                `;

                row.onclick = () => {
                    if (estadoSim.simulating) toggleSimulacion();
                    estadoSim.tool = 'PLACE';
                    estadoSim.placingType = type;
                    actualizarBotonesHerramienta();
                    renderizarPaletaSimbolos(document.getElementById('buscadorSimbolos')?.value || '');
                    if (window.innerWidth < 900) {
                        cerrarPaletaMovil();
                        mostrarToastSim('Insertar Símbolo', `Tocá en el plano para ubicar: ${def.nombre}`);
                    }
                    actualizarHudAyuda(`Tocá en el lienzo para insertar: ${def.nombre}`);
                };

                const mini = row.querySelector('canvas').getContext('2d');
                mini.translate(32, 36);
                mini.scale(0.46, 0.46);
                mini.lineWidth = 2.4;
                def.draw(mini, {
                    tag: def.defaultTag,
                    voltage: def.defaultVoltage,
                    voltageIn: def.defaultVoltageIn,
                    voltageOut: def.defaultVoltageOut,
                    closed: def.defaultClosed ?? true,
                    color: def.defaultColor
                }, {
                    stroke: isLight ? '#0f172a' : '#e4e6eb',
                    text: isLight ? '#0f172a' : '#e4e6eb'
                }, null);

                list.appendChild(row);
            });

            acc.appendChild(list);
        }

        cont.appendChild(acc);
    });
}

function filtrarPaletaSimbolos(val) {
    renderizarPaletaSimbolos(val);
}

function togglePanelIzquierdo() {
    document.getElementById('simWorkspace')?.classList.toggle('left-collapsed');
}

function toggleModoEdicionMovil() {
    cerrarMenuProyectoMovil();
    const abierto = document.body.classList.toggle('mobile-edit-open');
    document.getElementById('btnMobileEditToggle')?.classList.toggle('active', abierto);
}

function toggleMenuProyectoMovil(e) {
    if (e) e.stopPropagation();
    document.getElementById('mobileMoreDropdown')?.classList.toggle('oculto');
}

function cerrarMenuProyectoMovil() {
    document.getElementById('mobileMoreDropdown')?.classList.add('oculto');
}

document.addEventListener('click', (e) => {
    if (!e.target.closest('.sim-more-wrap')) cerrarMenuProyectoMovil();
});

function setVelocidadSimulacion(speed) {
    estadoSim.simSpeed = speed;
    estadoSim.simPaused = false;
    document.querySelectorAll('.sim-speed-btn[data-speed]').forEach(btn => {
        btn.classList.toggle('active', parseFloat(btn.dataset.speed) === speed);
    });
    const btnPause = document.getElementById('btnSimPauseStep');
    if (btnPause) {
        btnPause.classList.remove('active');
        btnPause.innerHTML = '<i class="fa-solid fa-pause"></i>';
        btnPause.title = 'Pausar o avanzar paso a paso';
    }
}

function alternarPausaPasoSim() {
    if (!estadoSim.simulating) return;
    const btnPause = document.getElementById('btnSimPauseStep');
    if (!estadoSim.simPaused) {
        estadoSim.simPaused = true;
        if (btnPause) {
            btnPause.classList.add('active');
            btnPause.innerHTML = '<i class="fa-solid fa-forward-step"></i>';
            btnPause.title = 'Avanzar un paso de cascada';
        }
        registrarEventoCascada('Pausado (tocá ⏭ para avanzar paso a paso)');
    } else {
        estadoSim.stepOnceRequested = true;
    }
}

function registrarEventoCascada(texto) {
    const seg = (estadoSim.live.simElapsedMs / 1000).toFixed(2) + 's';
    estadoSim.live.eventLog.unshift({ time: seg, text: texto });
    if (estadoSim.live.eventLog.length > 30) estadoSim.live.eventLog.pop();
    renderizarLogCascada();
}

function limpiarLogCascada() {
    estadoSim.live.eventLog = [];
    renderizarLogCascada();
}

function renderizarLogCascada() {
    const box = document.getElementById('monitorLogCascada');
    if (box) {
        box.innerHTML = estadoSim.live.eventLog.length === 0
            ? `<small style="color: var(--ngc-text-faded);">Sin eventos registrados.</small>`
            : estadoSim.live.eventLog
                .map(ev => `<div class="sim-log-row"><span>${ev.text}</span><time>${ev.time}</time></div>`)
                .join('');
    }

    const mobHint = document.getElementById('mobileCascadeUltimoEvento');
    if (mobHint && estadoSim.simulating && estadoSim.live.eventLog.length > 0) {
        const last = estadoSim.live.eventLog[0];
        mobHint.innerHTML = `<i class="fa-solid fa-bolt" style="color:var(--ngc-neon);"></i><span><b>[${last.time}]</b> ${last.text}</span>`;
    }
}

function actualizarBotonesHerramienta() {
    document.getElementById('btnToolSelect')?.classList.toggle('active', estadoSim.tool === 'SELECT');
    document.getElementById('btnToolWire')?.classList.toggle('active', estadoSim.tool === 'WIRE');
    document.getElementById('btnMobSelect')?.classList.toggle('active', estadoSim.tool === 'SELECT');
    document.getElementById('btnMobWire')?.classList.toggle('active', estadoSim.tool === 'WIRE');
    document.getElementById('btnMobFlipCorner')?.classList.toggle('oculto', estadoSim.tool !== 'WIRE');
}

function invertirEsquinaCable() {
    if (estadoSim.wireDraft) {
        estadoSim.wireDraft.invertCorner = !estadoSim.wireDraft.invertCorner;
    } else {
        mostrarToastSim('Cableado', 'Marcá primero el borne de inicio en el plano.');
    }
}

function setHerramienta(tool) {
    if (estadoSim.simulating && tool !== 'SELECT') toggleSimulacion();
    estadoSim.tool = tool;
    if (tool !== 'PLACE') estadoSim.placingType = null;
    estadoSim.wireDraft = null;
    actualizarBotonesHerramienta();
    renderizarPaletaSimbolos(document.getElementById('buscadorSimbolos')?.value || '');

    if (tool === 'WIRE') {
        actualizarHudAyuda('Tocá borne de inicio y luego destino (Tab invierte esquina)');
    } else if (tool === 'SELECT') {
        actualizarHudAyuda('Seleccioná un símbolo o cable para editarlo, arrastrá tramos o usá Cablear (W)');
    }
}

function actualizarHudAyuda(txt) {
    const el = document.getElementById('hudAyuda');
    if (el) el.textContent = txt;
}

// ==========================================================================
// 3. COORDENADAS, ROTACIÓN DE PINES, LÍMITES Y NORMALIZACIÓN DE EMPALMES
// ==========================================================================
function snapGrid(v) {
    return Math.round(v / GRID) * GRID;
}

function screenToWorld(sx, sy) {
    return {
        x: (sx - estadoSim.camera.x) / estadoSim.camera.zoom,
        y: (sy - estadoSim.camera.y) / estadoSim.camera.zoom
    };
}

function getWorldPins(comp) {
    if (typeof IEC_CATALOGO === 'undefined') return [];
    const def = IEC_CATALOGO[comp.type];
    if (!def) return [];
    const rawPins = typeof def.getPins === 'function' ? def.getPins(comp) : (def.pins || []);
    const rot = ((comp.rot || 0) % 360 + 360) % 360;
    return rawPins.map(p => {
        let rx = p.dx, ry = p.dy;
        if (rot === 90)  { rx = -p.dy; ry = p.dx; }
        if (rot === 180) { rx = -p.dx; ry = -p.dy; }
        if (rot === 270) { rx = p.dy;  ry = -p.dx; }
        return {
            ...p,
            wx: snapGrid(comp.x + rx),
            wy: snapGrid(comp.y + ry)
        };
    });
}

function obtenerLimitesComponente(comp) {
    const rot = ((comp.rot || 0) % 360 + 360) % 360;
    const esHoriz = rot === 90 || rot === 270;

    let baseW = 24;
    let baseH = 34;
    if (comp.type === 'ALIM_3F_PE') { baseW = 46; baseH = 44; }
    else if (comp.type === 'ALIM_1F_PE' || comp.type === 'ALIM_DC') { baseW = 28; baseH = 44; }
    else if (comp.type.startsWith('CONVERTIDOR_') || comp.type.startsWith('TRAFO_')) { baseW = 30; baseH = 36; }

    const halfW = esHoriz ? baseH : baseW;
    const halfH = esHoriz ? baseW : baseH;

    let minX = comp.x - halfW;
    let maxX = comp.x + halfW;
    let minY = comp.y - halfH;
    let maxY = comp.y + halfH;

    getWorldPins(comp).forEach(p => {
        const extraX = ((comp.type === 'CONTACTOR_3P' && p.id === 'A1') || (comp.type.startsWith('MOTOR_') && (p.id === 'T1' || p.id === 'T2'))) ? 14 : 6;
        minX = Math.min(minX, p.wx - extraX);
        maxX = Math.max(maxX, p.wx + 8);
        minY = Math.min(minY, p.wy - 4);
        maxY = Math.max(maxY, p.wy + 4);
    });

    return { minX, maxX, minY, maxY, esHoriz };
}

function crearComponenteDesdeDefinicion(type, gx, gy) {
    const def = IEC_CATALOGO[type];
    const count = estadoSim.components.filter(c => def.prefijo && c.tag.startsWith(def.prefijo)).length + 1;
    const defaultTag = (def.prefijo === 'X' || def.prefijo === 'G') ? def.defaultTag : `${def.prefijo}${count}`;

    const nuevo = {
        id: 'comp_' + Date.now(),
        type,
        tag: defaultTag,
        x: gx,
        y: gy,
        rot: 0,
        closed: def.defaultClosed ?? true,
        delayMs: def.defaultDelayMs || 3000,
        color: def.defaultColor || '#22c55e',
        voltage: def.defaultVoltage ?? undefined,
        voltageIn: def.defaultVoltageIn ?? undefined,
        voltageOut: def.defaultVoltageOut ?? undefined
    };

    if (type === 'CONTACTOR_3P') {
        nuevo.powerCurrentType = def.powerCurrentType || 'AC';
        nuevo.powerVoltageMax = def.powerVoltageMax ?? 400;
        nuevo.ratedCurrent = def.ratedCurrent ?? 18;
        nuevo.utilCategory = def.utilCategory || 'AC-3';
        nuevo.coilCurrentType = def.coilCurrentType || 'AC';
        nuevo.coilVoltage = def.coilVoltage ?? 220;
        nuevo.hasCoilPins = Boolean(def.hasCoilPins);
        nuevo.maxAuxContacts = def.maxAuxContacts ?? 6;
        nuevo.auxNA = def.auxNA ?? 1;
        nuevo.auxNC = def.auxNC ?? 1;
        nuevo.auxCurrentType = def.auxCurrentType || 'AC_DC';
        nuevo.auxVoltageMax = def.auxVoltageMax ?? 250;
        nuevo.showAuxPins = Boolean(def.showAuxPins);
        nuevo.showTagOnCanvas = true;
        nuevo.showDetailsOnCanvas = false;
    }

    if (type === 'RELE_TERMICO_3P') {
        nuevo.relayTech = def.relayTech || 'BIMETAL_DIF';
        nuevo.rangeMin = def.rangeMin ?? 9;
        nuevo.rangeMax = def.rangeMax ?? 13;
        nuevo.settingIr = def.settingIr ?? 12;
        nuevo.simLoadCurrent = def.simLoadCurrent ?? 10.5;
        nuevo.tripClass = def.tripClass || '10A';
        nuevo.phaseLossSens = def.phaseLossSens !== false;
        nuevo.resetMode = def.resetMode || 'MANUAL';
        nuevo.autoResetSec = def.autoResetSec ?? 5;
        nuevo.powerCurrentType = def.powerCurrentType || 'AC';
        nuevo.powerVoltageMax = def.powerVoltageMax ?? 690;
        nuevo.auxConfig = def.auxConfig || 'NC_NA';
        nuevo.auxCurrentType = def.auxCurrentType || 'AC_DC';
        nuevo.auxVoltageMax = def.auxVoltageMax ?? 250;
        nuevo.showAuxPins = Boolean(def.showAuxPins);
        nuevo.showTagOnCanvas = true;
        nuevo.showDetailsOnCanvas = false;
    }

    if (type === 'MOTOR_1F' || type === 'MOTOR_3F' || type === 'MOTOR_3F_6B') {
        nuevo.powerKw = def.defaultPowerKw ?? (type === 'MOTOR_1F' ? 1.1 : (type === 'MOTOR_3F_6B' ? 4.0 : 2.2));
        if (type === 'MOTOR_3F_6B') {
            nuevo.dualVoltage = def.defaultDualVoltage || '380/660';
            nuevo.terminalBridge = def.defaultTerminalBridge || 'EXTERNO';
        } else {
            nuevo.nominalVoltage = def.defaultNominalVoltage ?? (type === 'MOTOR_1F' ? 220 : 380);
            if (type === 'MOTOR_3F') nuevo.internalConn = def.defaultInternalConn || 'Y';
            if (type === 'MOTOR_1F') nuevo.startType1F = def.defaultStartType1F || 'PSC';
        }
        nuevo.frequency = def.defaultFrequency ?? 50;
        nuevo.poles = def.defaultPoles ?? (type === 'MOTOR_1F' ? 2 : 4);
        nuevo.slipPct = def.defaultSlipPct ?? 3.5;
        nuevo.cosPhi = def.defaultCosPhi ?? 0.84;
        nuevo.efficiencyClass = def.defaultEfficiencyClass || 'IE3';
        nuevo.manualRatedCurrent = false;
        nuevo.ratedCurrent = typeof calcularCorrienteNominalMotor === 'function'
            ? calcularCorrienteNominalMotor(nuevo)
            : 4.8;
        nuevo.startCurrentMult = def.defaultStartCurrentMult ?? 6.5;
        nuevo.dutyType = def.defaultDutyType || 'S1';
        nuevo.insulationClass = def.defaultInsulationClass || 'F';
        nuevo.thermalSensor = def.defaultThermalSensor || 'NINGUNA';
        nuevo.hasThermalProbePins = false;
        nuevo.mounting = def.defaultMounting || 'B3';
        nuevo.ipRating = def.defaultIpRating || 'IP55';
        nuevo.cooling = def.defaultCooling || 'IC411';
        nuevo.hasBrake = false;
        nuevo.mechanicalLoadPct = def.defaultMechanicalLoadPct ?? 85;
        nuevo.syncThermalRelay = true;
        nuevo.showTagOnCanvas = true;
        nuevo.showDetailsOnCanvas = false;
    }

    if (type === 'BOBINA_KM') {
        nuevo.coilRole = def.coilRole || 'CONTACTOR';
        nuevo.coilTech = def.coilTech || 'STD_ACDC';
        nuevo.coilCurrentType = def.coilCurrentType || 'AC';
        nuevo.coilVoltage = def.coilVoltage ?? 220;
        nuevo.coilVoltageAlt = def.coilVoltageAlt ?? 110;
        nuevo.coilFrequency = def.coilFrequency || '50/60';
        nuevo.coilTerminals = def.coilTerminals || '2_BORNES';
        nuevo.pickupPct = def.pickupPct ?? 80;
        nuevo.dropoutPct = def.dropoutPct ?? 35;
        nuevo.pullInMs = def.pullInMs ?? 40;
        nuevo.holdingVaW = def.holdingVaW ?? 7.5;
        nuevo.suppressorType = def.suppressorType || 'NINGUNO';
        nuevo.coilFaultMode = def.coilFaultMode || 'OK';
        nuevo.syncWithContactor = true;
        nuevo.showTagOnCanvas = true;
        nuevo.showDetailsOnCanvas = false;
    }

    if (type === 'BOBINA_TON' || type === 'BOBINA_TOF' || type === 'TEMPORIZADOR_MULTI') {
        nuevo.timerMode = def.timerMode || (type === 'BOBINA_TOF' ? 'TOF' : 'TON');
        nuevo.timerTech = def.timerTech || 'ELECTRONICO';
        nuevo.timeScale = def.timeScale || '0.1_30S';
        nuevo.delayMs = def.defaultDelayMs ?? 3000;
        nuevo.offDelayMs = def.defaultOffDelayMs ?? 3000;
        nuevo.transitionMs = def.defaultTransitionMs ?? 50;
        nuevo.resetBehavior = def.resetBehavior || 'INSTANT';
        nuevo.coilCurrentType = def.coilCurrentType || 'AC';
        nuevo.coilVoltage = def.coilVoltage ?? 220;
        nuevo.timerContactConfig = def.timerContactConfig || '1NA_1NC';
        nuevo.auxCurrentType = def.auxCurrentType || 'AC_DC';
        nuevo.auxVoltageMax = def.auxVoltageMax ?? 250;
        nuevo.showTimerPins = Boolean(def.showTimerPins);
        nuevo.showTagOnCanvas = true;
        nuevo.showDetailsOnCanvas = false;
    }

    return nuevo;
}

function guardarSnapshotUndo() {
    estadoSim.undoStack.push(JSON.stringify({
        components: estadoSim.components,
        wires: estadoSim.wires
    }));
    if (estadoSim.undoStack.length > 40) estadoSim.undoStack.shift();
}

function deshacerAccion() {
    if (estadoSim.simulating || estadoSim.undoStack.length === 0) return;
    const prev = JSON.parse(estadoSim.undoStack.pop());
    estadoSim.components = prev.components;
    estadoSim.wires = prev.wires;
    estadoSim.selected = null;
    guardarEstadoLocalSim();
    actualizarInspector();
}

function agregarCableOrtogonal(x1, y1, x2, y2, invertCorner = false) {
    x1 = snapGrid(x1); y1 = snapGrid(y1);
    x2 = snapGrid(x2); y2 = snapGrid(y2);
    if (x1 === x2 && y1 === y2) return;

    if (invertCorner && x1 !== x2 && y1 !== y2) {
        estadoSim.wires.push({ id: 'w_' + Date.now() + '_1', x1, y1, x2: x1, y2, wireType: 'AUTO', section: '1.5', label: '' });
        estadoSim.wires.push({ id: 'w_' + Date.now() + '_2', x1, y1: y2, x2, y2, wireType: 'AUTO', section: '1.5', label: '' });
        normalizarEmpalmesCables();
        return;
    }

    const puntosRuta = calcularRutaEsquivandoObstaculos(x1, y1, x2, y2);
    for (let i = 0; i < puntosRuta.length - 1; i++) {
        const a = puntosRuta[i];
        const b = puntosRuta[i + 1];
        if (a.x !== b.x || a.y !== b.y) {
            estadoSim.wires.push({
                id: 'w_' + Date.now() + '_' + i + '_' + Math.random().toString(36).slice(2, 6),
                x1: a.x, y1: a.y, x2: b.x, y2: b.y,
                wireType: 'AUTO',
                section: '1.5',
                label: ''
            });
        }
    }
    normalizarEmpalmesCables();
}

function calcularRutaEsquivandoObstaculos(x1, y1, x2, y2) {
    const pad = GRID * 6;
    const minX = Math.min(x1, x2) - pad;
    const maxX = Math.max(x1, x2) + pad;
    const minY = Math.min(y1, y2) - pad;
    const maxY = Math.max(y1, y2) + pad;

    const esLibre = (gx, gy) => {
        if ((gx === x1 && gy === y1) || (gx === x2 && gy === y2)) return true;
        for (const c of estadoSim.components) {
            if (c.type.startsWith('ALIM_')) {
                if (Math.abs(gx - c.x) <= 40 && gy >= c.y - 20 && gy <= c.y) return false;
            } else {
                if (Math.abs(gx - c.x) <= 20 && Math.abs(gy - c.y) <= 20) return false;
            }
            for (const p of getWorldPins(c)) {
                if (p.wx === gx && p.wy === gy) return false;
            }
        }
        return true;
    };

    const solapaCable = (ax, ay, bx, by) => {
        const horiz = ay === by;
        for (const w of estadoSim.wires) {
            if (horiz && w.y1 === w.y2 && w.y1 === ay) {
                const aMin = Math.min(ax, bx), aMax = Math.max(ax, bx);
                const wMin = Math.min(w.x1, w.x2), wMax = Math.max(w.x1, w.x2);
                if (Math.max(aMin, wMin) < Math.min(aMax, wMax)) return true;
            }
            if (!horiz && w.x1 === w.x2 && w.x1 === ax) {
                const aMin = Math.min(ay, by), aMax = Math.max(ay, by);
                const wMin = Math.min(w.y1, w.y2), wMax = Math.max(w.y1, w.y2);
                if (Math.max(aMin, wMin) < Math.min(aMax, wMax)) return true;
            }
        }
        return false;
    };

    const key = (x, y, dir) => `${x},${y},${dir}`;
    const open = [{ x: x1, y: y1, dir: 'NONE', g: 0, f: Math.abs(x2 - x1) + Math.abs(y2 - y1), parent: null }];
    const bestG = new Map();
    const dirs = [
        { dx: GRID, dy: 0, name: 'H' },
        { dx: -GRID, dy: 0, name: 'H' },
        { dx: 0, dy: GRID, name: 'V' },
        { dx: 0, dy: -GRID, name: 'V' }
    ];

    let iter = 0;
    while (open.length > 0 && iter++ < 2500) {
        open.sort((a, b) => a.f - b.f);
        const cur = open.shift();
        if (cur.x === x2 && cur.y === y2) {
            const raw = [];
            let n = cur;
            while (n) { raw.unshift({ x: n.x, y: n.y }); n = n.parent; }
            const compact = [raw[0]];
            for (let i = 1; i < raw.length - 1; i++) {
                const p0 = compact[compact.length - 1];
                const p1 = raw[i];
                const p2 = raw[i + 1];
                if (!((p0.x === p1.x && p1.x === p2.x) || (p0.y === p1.y && p1.y === p2.y))) {
                    compact.push(p1);
                }
            }
            compact.push(raw[raw.length - 1]);
            return compact;
        }

        for (const d of dirs) {
            const nx = cur.x + d.dx;
            const ny = cur.y + d.dy;
            if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;

            let stepCost = GRID;
            if (cur.dir !== 'NONE' && cur.dir !== d.name) stepCost += 8;
            if (!esLibre(nx, ny)) stepCost += 600;
            if (solapaCable(cur.x, cur.y, nx, ny)) stepCost += 140;

            const ng = cur.g + stepCost;
            const k = key(nx, ny, d.name);
            if (!bestG.has(k) || ng < bestG.get(k)) {
                bestG.set(k, ng);
                const h = Math.abs(x2 - nx) + Math.abs(y2 - ny);
                open.push({ x: nx, y: ny, dir: d.name, g: ng, f: ng + h, parent: cur });
            }
        }
    }

    return [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }];
}

function normalizarEmpalmesCables() {
    let wires = estadoSim.wires
        .map(w => ({
            id: w.id || ('w_' + Math.random()),
            x1: snapGrid(w.x1),
            y1: snapGrid(w.y1),
            x2: snapGrid(w.x2),
            y2: snapGrid(w.y2),
            wireType: w.wireType || 'AUTO',
            customColor: w.customColor || '',
            section: w.section || '1.5',
            label: w.label || ''
        }))
        .filter(w => !(w.x1 === w.x2 && w.y1 === w.y2));

    const splitPoints = [];
    wires.forEach(w => {
        splitPoints.push({ x: w.x1, y: w.y1 });
        splitPoints.push({ x: w.x2, y: w.y2 });
    });
    estadoSim.components.forEach(c => {
        getWorldPins(c).forEach(p => splitPoints.push({ x: p.wx, y: p.wy }));
    });

    splitPoints.forEach(pt => {
        const next = [];
        wires.forEach(w => {
            if (puntoSobreInteriorSegmento(pt.x, pt.y, w)) {
                next.push({ ...w, id: 'w_' + Math.random(), x2: pt.x, y2: pt.y });
                next.push({ ...w, id: 'w_' + Math.random(), x1: pt.x, y1: pt.y });
            } else {
                next.push(w);
            }
        });
        wires = next;
    });

    const seen = new Set();
    estadoSim.wires = wires.filter(w => {
        const kA = `${w.x1},${w.y1}-${w.x2},${w.y2}`;
        const kB = `${w.x2},${w.y2}-${w.x1},${w.y1}`;
        if (seen.has(kA) || seen.has(kB)) return false;
        seen.add(kA);
        return true;
    });
}

function puntoSobreInteriorSegmento(px, py, w) {
    if (w.x1 === w.x2 && px === w.x1) {
        const minY = Math.min(w.y1, w.y2), maxY = Math.max(w.y1, w.y2);
        return py > minY && py < maxY;
    }
    if (w.y1 === w.y2 && py === w.y1) {
        const minX = Math.min(w.x1, w.x2), maxX = Math.max(w.x1, w.x2);
        return px > minX && px < maxX;
    }
    return false;
}

function obtenerInterseccionesCables() {
    const puntos = new Map();
    const horizontales = estadoSim.wires.filter(w => w.y1 === w.y2);
    const verticales = estadoSim.wires.filter(w => w.x1 === w.x2);

    for (const h of horizontales) {
        const minX = Math.min(h.x1, h.x2), maxX = Math.max(h.x1, h.x2);
        const yH = h.y1;
        for (const v of verticales) {
            const minY = Math.min(v.y1, v.y2), maxY = Math.max(v.y1, v.y2);
            const xV = v.x1;
            if (xV > minX && xV < maxX && yH > minY && yH < maxY) {
                puntos.set(`${xV},${yH}`, { x: xV, y: yH, spliced: false });
            }
        }
    }

    const nodeCounts = new Map();
    estadoSim.wires.forEach(w => {
        const k1 = `${w.x1},${w.y1}`, k2 = `${w.x2},${w.y2}`;
        nodeCounts.set(k1, (nodeCounts.get(k1) || 0) + 1);
        nodeCounts.set(k2, (nodeCounts.get(k2) || 0) + 1);
    });
    nodeCounts.forEach((count, key) => {
        if (count >= 3) {
            const [x, y] = key.split(',').map(Number);
            puntos.set(key, { x, y, spliced: true, degree: count });
        }
    });

    return [...puntos.values()];
}

function detectarInterseccionEnPunto(wx, wy) {
    const tol = 11 / estadoSim.camera.zoom;
    let best = null, bestDist = tol;
    for (const pt of obtenerInterseccionesCables()) {
        const d = Math.hypot(wx - pt.x, wy - pt.y);
        if (d <= bestDist) {
            bestDist = d;
            best = pt;
        }
    }
    return best;
}

function alternarEmpalmeSeleccionado() {
    if (!estadoSim.selected || estadoSim.selected.kind !== 'CROSSING') return;
    const { x, y, spliced } = estadoSim.selected;
    guardarSnapshotUndo();

    if (!spliced) {
        const next = [];
        estadoSim.wires.forEach(w => {
            if (puntoSobreInteriorSegmento(x, y, w)) {
                next.push({ ...w, id: 'w_' + Date.now() + '_a_' + Math.random(), x2: x, y2: y });
                next.push({ ...w, id: 'w_' + Date.now() + '_b_' + Math.random(), x1: x, y1: y });
            } else {
                next.push(w);
            }
        });
        estadoSim.wires = next;
        estadoSim.selected = { kind: 'CROSSING', x, y, spliced: true };
        mostrarToastSim('Empalme Creado', 'Los conductores quedaron unidos eléctricamente en ese punto.');
    } else {
        const horiz = estadoSim.wires.filter(w => w.y1 === w.y2 && w.y1 === y && (w.x1 === x || w.x2 === x));
        const vert  = estadoSim.wires.filter(w => w.x1 === w.x2 && w.x1 === x && (w.y1 === y || w.y2 === y));

        if (horiz.length === 2 && vert.length === 2) {
            const xs = [horiz[0].x1, horiz[0].x2, horiz[1].x1, horiz[1].x2];
            const ys = [vert[0].y1, vert[0].y2, vert[1].y1, vert[1].y2];
            const idsBorrar = new Set([...horiz.map(w => w.id), ...vert.map(w => w.id)]);
            estadoSim.wires = estadoSim.wires.filter(w => !idsBorrar.has(w.id));
            estadoSim.wires.push({ ...horiz[0], id: 'w_' + Date.now() + '_h', x1: Math.min(...xs), y1: y, x2: Math.max(...xs), y2: y });
            estadoSim.wires.push({ ...vert[0],  id: 'w_' + Date.now() + '_v', x1: x, y1: Math.min(...ys), x2: x, y2: Math.max(...ys) });
            estadoSim.selected = { kind: 'CROSSING', x, y, spliced: false };
            mostrarToastSim('Cruce Aislado', 'Los conductores ahora cruzan sin tocarse.');
        } else {
            mostrarToastSim('Derivación en T', 'Este empalme es una derivación en T. Borrá el tramo derivado si querés abrirlo.');
        }
    }

    guardarEstadoLocalSim();
    actualizarInspector();
}

// ==========================================================================
// 4. EVENTOS DE MOUSE, TECLADO Y GESTOS MULTI-TOUCH
// ==========================================================================
function inicializarEventosCanvas() {
    if (!canvas) return;

    const cancelarTouchHold = () => {
        if (estadoSim.touchHoldCandidate?.timerId) {
            clearTimeout(estadoSim.touchHoldCandidate.timerId);
        }
        estadoSim.touchHoldCandidate = null;
    };

    const armarArrastreDesdeTarget = (target, sx, sy, gx, gy) => {
        if (target.kind === 'COMP') {
            estadoSim.pendingDrag = {
                kind: 'COMP',
                comp: target.comp,
                startScreen: { x: sx, y: sy },
                offset: { x: gx - target.comp.x, y: gy - target.comp.y }
            };
        } else if (target.kind === 'WIRE') {
            estadoSim.pendingDrag = {
                kind: 'WIRE',
                wire: target.wire,
                startScreen: { x: sx, y: sy },
                startGrid: { x: gx, y: gy }
            };
        }
    };

    const seleccionarTarget = (target) => {
        if (target.kind === 'CROSSING') {
            estadoSim.selected = {
                kind: 'CROSSING',
                x: target.cross.x,
                y: target.cross.y,
                spliced: target.cross.spliced
            };
        } else if (target.kind === 'WIRE') {
            estadoSim.selected = { kind: 'WIRE', id: target.wire.id };
        } else if (target.kind === 'COMP') {
            estadoSim.selected = { kind: 'COMP', id: target.comp.id };
        }
        actualizarInspector();
    };

    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const esTactil = e.pointerType === 'touch' || e.pointerType === 'pen';

        estadoSim.activePointers.set(e.pointerId, { x: sx, y: sy });

        if (estadoSim.activePointers.size === 2) {
            cancelarTouchHold();
            estadoSim.pendingDrag = null;
            estadoSim.draggingComp = null;
            estadoSim.draggingWire = null;
            estadoSim.panning = false;
            const pts = [...estadoSim.activePointers.values()];
            estadoSim.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            estadoSim.lastPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
            return;
        }

        const wPos = screenToWorld(sx, sy);
        const gx = snapGrid(wPos.x);
        const gy = snapGrid(wPos.y);

        if (e.button === 1 || e.altKey) {
            cancelarTouchHold();
            estadoSim.panning = true;
            estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
            return;
        }

        // MODO SIMULACIÓN EN VIVO
        if (estadoSim.simulating && typeof IEC_CATALOGO !== 'undefined') {
            const hit = detectarComponenteEnPunto(wPos.x, wPos.y);
            if (hit) {
                const def = IEC_CATALOGO[hit.type];
                if (def.interactive === 'TOGGLE' || def.interactive === 'LATCH_NC' || def.interactive === 'TRIP_TOGGLE') {
                    hit.closed = !hit.closed;
                    registrarEventoCascada(`${hit.tag} → ${hit.closed ? 'CERRADO / OK' : 'ABIERTO / DISPARADO'}`);
                    actualizarControlesRapidosMovil();
                } else if (def.interactive === 'MOMENTARY_NA') {
                    hit.closed = true;
                    estadoSim.momentaryPressedId = hit.id;
                    registrarEventoCascada(`Pulsador ${hit.tag} → PRESIONADO`);
                } else if (def.interactive === 'MOMENTARY_NC') {
                    hit.closed = false;
                    estadoSim.momentaryPressedId = hit.id;
                    registrarEventoCascada(`Pulsador ${hit.tag} → PRESIONADO`);
                }
            } else {
                estadoSim.panning = true;
                estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
            }
            return;
        }

        // MODO EDICIÓN: Insertar símbolo nuevo
        if (estadoSim.tool === 'PLACE' && estadoSim.placingType && typeof IEC_CATALOGO !== 'undefined') {
            guardarSnapshotUndo();
            const nuevo = crearComponenteDesdeDefinicion(estadoSim.placingType, gx, gy);
            estadoSim.components.push(nuevo);
            normalizarEmpalmesCables();
            estadoSim.selected = { kind: 'COMP', id: nuevo.id };
            setHerramienta('SELECT');
            guardarEstadoLocalSim();
            actualizarInspector();
            return;
        }

        // MODO EDICIÓN: Trazado de cables
        if (estadoSim.tool === 'WIRE') {
            if (!estadoSim.wireDraft) {
                estadoSim.wireDraft = { x1: gx, y1: gy, x2: gx, y2: gy, invertCorner: false };
            } else {
                guardarSnapshotUndo();
                agregarCableOrtogonal(
                    estadoSim.wireDraft.x1,
                    estadoSim.wireDraft.y1,
                    gx,
                    gy,
                    estadoSim.wireDraft.invertCorner
                );
                estadoSim.wireDraft = null;
                guardarEstadoLocalSim();
            }
            return;
        }

        // 1. Arrastrar extremos azules de cable ya seleccionado
        if (estadoSim.selected?.kind === 'WIRE') {
            const selWire = estadoSim.wires.find(w => w.id === estadoSim.selected.id);
            if (selWire) {
                const tolEnd = (esTactil ? 18 : 14) / estadoSim.camera.zoom;
                if (Math.hypot(wPos.x - selWire.x1, wPos.y - selWire.y1) <= tolEnd) {
                    guardarSnapshotUndo();
                    estadoSim.draggingWire = { wireId: selWire.id, mode: 'P1', origWire: { ...selWire } };
                    return;
                }
                if (Math.hypot(wPos.x - selWire.x2, wPos.y - selWire.y2) <= tolEnd) {
                    guardarSnapshotUndo();
                    estadoSim.draggingWire = { wireId: selWire.id, mode: 'P2', origWire: { ...selWire } };
                    return;
                }
            }
        }

        // Detectar elemento bajo el puntero
        let target = null;
        const hitCross = detectarInterseccionEnPunto(wPos.x, wPos.y);
        if (hitCross) {
            target = { kind: 'CROSSING', cross: hitCross, targetKey: `CROSS_${hitCross.x}_${hitCross.y}` };
        } else {
            const hitWire = detectarCableEnPunto(wPos.x, wPos.y);
            if (hitWire) {
                target = { kind: 'WIRE', wire: hitWire, targetKey: `WIRE_${hitWire.id}` };
            } else {
                const hitComp = detectarComponenteEnPunto(wPos.x, wPos.y);
                if (hitComp) {
                    target = { kind: 'COMP', comp: hitComp, targetKey: `COMP_${hitComp.id}` };
                }
            }
        }

        // FLUJO TÁCTIL MÓVIL: Evita arrastrar elementos al querer mover el lienzo con 1 dedo
        if (esTactil) {
            cancelarTouchHold();

            if (!target) {
                estadoSim.selected = null;
                estadoSim.lastTapInfo = null;
                actualizarInspector();
                estadoSim.panning = true;
                estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
                return;
            }

            const yaSeleccionado =
                (target.kind === 'COMP' && estadoSim.selected?.kind === 'COMP' && estadoSim.selected.id === target.comp.id) ||
                (target.kind === 'WIRE' && estadoSim.selected?.kind === 'WIRE' && estadoSim.selected.id === target.wire.id);

            // Si el elemento YA estaba seleccionado, permitir arrastrarlo directamente
            if (yaSeleccionado) {
                armarArrastreDesdeTarget(target, sx, sy, gx, gy);
                return;
            }

            // Verificar si es doble toque sobre el mismo elemento
            const ahora = performance.now();
            const prevTap = estadoSim.lastTapInfo;
            const esDobleToque = Boolean(
                prevTap &&
                prevTap.targetKey === target.targetKey &&
                (ahora - prevTap.time) <= 340 &&
                Math.hypot(sx - prevTap.x, sy - prevTap.y) <= 28
            );

            if (esDobleToque && target.kind !== 'CROSSING') {
                estadoSim.lastTapInfo = null;
                seleccionarTarget(target);
                if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25);
                estadoSim.touchHoldCandidate = {
                    target,
                    startScreen: { x: sx, y: sy },
                    readyToDrag: true,
                    timerId: null
                };
                armarArrastreDesdeTarget(target, sx, sy, gx, gy);
                return;
            }

            // Toque inicial sobre elemento no seleccionado:
            // - Si desliza antes de 280ms -> cancela y mueve el lienzo.
            // - Si suelta antes de 280ms -> selecciona y abre opciones abajo.
            // - Si sostiene 280ms quieto -> vibra, selecciona, abre opciones abajo y habilita arrastre.
            const candidate = {
                target,
                startScreen: { x: sx, y: sy },
                readyToDrag: false,
                timerId: setTimeout(() => {
                    if (estadoSim.touchHoldCandidate !== candidate) return;
                    candidate.readyToDrag = true;
                    seleccionarTarget(target);
                    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(25);
                    if (target.kind !== 'CROSSING') {
                        armarArrastreDesdeTarget(target, sx, sy, gx, gy);
                    }
                }, 280)
            };
            estadoSim.touchHoldCandidate = candidate;
            return;
        }

        // FLUJO PC / RATÓN: Selección y arrastre directo inmediato
        if (target) {
            seleccionarTarget(target);
            if (target.kind !== 'CROSSING') {
                armarArrastreDesdeTarget(target, sx, sy, gx, gy);
            }
            return;
        }

        estadoSim.selected = null;
        actualizarInspector();
        estadoSim.panning = true;
        estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
    });

    canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        if (estadoSim.activePointers.has(e.pointerId)) {
            estadoSim.activePointers.set(e.pointerId, { x: sx, y: sy });
        }

        if (estadoSim.activePointers.size === 2 && estadoSim.lastPinchDist) {
            const pts = [...estadoSim.activePointers.values()];
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };

            const factor = dist / estadoSim.lastPinchDist;
            const oldZoom = estadoSim.camera.zoom;
            const newZoom = Math.min(3.0, Math.max(0.3, oldZoom * factor));

            estadoSim.camera.x = mid.x - (estadoSim.lastPinchMid.x - estadoSim.camera.x) * (newZoom / oldZoom);
            estadoSim.camera.y = mid.y - (estadoSim.lastPinchMid.y - estadoSim.camera.y) * (newZoom / oldZoom);
            estadoSim.camera.zoom = newZoom;

            estadoSim.lastPinchDist = dist;
            estadoSim.lastPinchMid = mid;
            const lbl = document.getElementById('hudZoomPct');
            if (lbl) lbl.textContent = `${Math.round(newZoom * 100)}%`;
            return;
        }

        // Si en móvil tocó un elemento pero empieza a deslizar antes de 280ms -> mover el lienzo
        if (estadoSim.touchHoldCandidate && !estadoSim.touchHoldCandidate.readyToDrag) {
            const dMove = Math.hypot(
                sx - estadoSim.touchHoldCandidate.startScreen.x,
                sy - estadoSim.touchHoldCandidate.startScreen.y
            );
            if (dMove >= 8) {
                cancelarTouchHold();
                estadoSim.pendingDrag = null;
                estadoSim.panning = true;
                estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
            } else {
                return;
            }
        }

        const wPos = screenToWorld(sx, sy);
        const gx = snapGrid(wPos.x);
        const gy = snapGrid(wPos.y);
        estadoSim.mouseGrid = { x: gx, y: gy };

        const hudCoord = document.getElementById('hudCoordenadas');
        if (hudCoord) hudCoord.textContent = `X: ${gx} | Y: ${gy}`;

        if (estadoSim.panning) {
            estadoSim.camera.x = sx - estadoSim.panStart.x;
            estadoSim.camera.y = sy - estadoSim.panStart.y;
            return;
        }

        if (estadoSim.pendingDrag && !estadoSim.simulating) {
            const distPx = Math.hypot(sx - estadoSim.pendingDrag.startScreen.x, sy - estadoSim.pendingDrag.startScreen.y);
            if (distPx >= 8) {
                const pd = estadoSim.pendingDrag;
                estadoSim.pendingDrag = null;
                guardarSnapshotUndo();

                if (pd.kind === 'COMP') {
                    estadoSim.draggingComp = pd.comp;
                    estadoSim.dragOffset = pd.offset;
                    const pins = getWorldPins(pd.comp);
                    const attached = [];
                    estadoSim.wires.forEach(w => {
                        pins.forEach(p => {
                            if (w.x1 === p.wx && w.y1 === p.wy) attached.push({ wireId: w.id, end: 'P1', pinId: p.id });
                            if (w.x2 === p.wx && w.y2 === p.wy) attached.push({ wireId: w.id, end: 'P2', pinId: p.id });
                        });
                    });
                    estadoSim.attachedWireEndpoints = attached;
                } else if (pd.kind === 'WIRE') {
                    const hw = pd.wire;
                    const mode = hw.y1 === hw.y2 ? 'BODY_H' : (hw.x1 === hw.x2 ? 'BODY_V' : 'FREE');
                    estadoSim.draggingWire = {
                        wireId: hw.id,
                        mode,
                        startGrid: pd.startGrid,
                        origWire: { ...hw }
                    };
                }
            }
        }

        if (estadoSim.draggingComp && !estadoSim.simulating) {
            estadoSim.draggingComp.x = snapGrid(gx - estadoSim.dragOffset.x);
            estadoSim.draggingComp.y = snapGrid(gy - estadoSim.dragOffset.y);
            const newPins = getWorldPins(estadoSim.draggingComp);
            estadoSim.attachedWireEndpoints.forEach(att => {
                const w = estadoSim.wires.find(wire => wire.id === att.wireId);
                const p = newPins.find(pin => pin.id === att.pinId);
                if (w && p) {
                    if (att.end === 'P1') { w.x1 = p.wx; w.y1 = p.wy; }
                    else { w.x2 = p.wx; w.y2 = p.wy; }
                }
            });
            return;
        }

        if (estadoSim.draggingWire && !estadoSim.simulating) {
            const dw = estadoSim.draggingWire;
            const w = estadoSim.wires.find(wire => wire.id === dw.wireId);
            if (w) {
                if (dw.mode === 'P1') {
                    w.x1 = gx; w.y1 = gy;
                } else if (dw.mode === 'P2') {
                    w.x2 = gx; w.y2 = gy;
                } else if (dw.mode === 'BODY_H') {
                    const dy = gy - dw.startGrid.y;
                    w.y1 = dw.origWire.y1 + dy;
                    w.y2 = dw.origWire.y2 + dy;
                } else if (dw.mode === 'BODY_V') {
                    const dx = gx - dw.startGrid.x;
                    w.x1 = dw.origWire.x1 + dx;
                    w.x2 = dw.origWire.x2 + dx;
                }
            }
            return;
        }

        if (estadoSim.wireDraft) {
            estadoSim.wireDraft.x2 = gx;
            estadoSim.wireDraft.y2 = gy;
        }
    });

    const soltarPuntero = (e) => {
        estadoSim.activePointers.delete(e.pointerId);
        if (estadoSim.activePointers.size < 2) {
            estadoSim.lastPinchDist = null;
            estadoSim.lastPinchMid = null;
        }

        // Si levantó el dedo antes de 280ms sin mover -> fue un toque corto para seleccionar
        if (estadoSim.touchHoldCandidate) {
            const cand = estadoSim.touchHoldCandidate;
            if (!cand.readyToDrag) {
                seleccionarTarget(cand.target);
                estadoSim.lastTapInfo = {
                    time: performance.now(),
                    x: cand.startScreen.x,
                    y: cand.startScreen.y,
                    targetKey: cand.target.targetKey
                };
            }
            cancelarTouchHold();
        }

        if (estadoSim.draggingComp || estadoSim.draggingWire) {
            normalizarEmpalmesCables();
            guardarEstadoLocalSim();
            actualizarInspector();
        }

        estadoSim.panning = false;
        estadoSim.pendingDrag = null;
        estadoSim.draggingComp = null;
        estadoSim.attachedWireEndpoints = [];
        estadoSim.draggingWire = null;

        if (estadoSim.momentaryPressedId && typeof IEC_CATALOGO !== 'undefined') {
            const comp = estadoSim.components.find(c => c.id === estadoSim.momentaryPressedId);
            if (comp) {
                const def = IEC_CATALOGO[comp.type];
                comp.closed = def.interactive === 'MOMENTARY_NC';
                registrarEventoCascada(`Pulsador ${comp.tag} → SOLTADO`);
            }
            estadoSim.momentaryPressedId = null;
        }
    };

    canvas.addEventListener('pointerup', soltarPuntero);
    canvas.addEventListener('pointercancel', soltarPuntero);

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.14 : -0.14;
        ajustarZoom(delta, e.offsetX, e.offsetY);
    }, { passive: false });

    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

        if (e.key === 'F5') { e.preventDefault(); toggleSimulacion(); }
                if (e.key === 'Escape') {
            estadoSim.wireDraft = null;
            cerrarPaletaMovil();
            setHerramienta('SELECT');
                }
        
        if (e.key.toLowerCase() === 'w' && !estadoSim.simulating) setHerramienta('WIRE');
        if (e.key.toLowerCase() === 'r' && !estadoSim.simulating) rotarSeleccion();
        if (e.key === 'Tab' && estadoSim.wireDraft) {
            e.preventDefault();
            estadoSim.wireDraft.invertCorner = !estadoSim.wireDraft.invertCorner;
        }
        if ((e.key === 'Delete' || e.key === 'Backspace') && !estadoSim.simulating) {
            eliminarSeleccion();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            deshacerAccion();
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && !estadoSim.simulating) {
            e.preventDefault();
            duplicarSeleccion();
        }
    });
                }
                                              

function calcularAlimentacionEntrePines(keyA, keyB, netPotentials, netVoltages, netIs3Phase) {
    const setA = netPotentials.get(keyA);
    const setB = netPotentials.get(keyB);
    if (!setA || !setB) return { powered: false, type: null, voltage: 0 };

    const acVivas = ['L1', 'L2', 'L3', 'N'];
    const fases3F = ['L1', 'L2', 'L3'];
    const dcVivas = ['DC+', 'DC-'];

    const aTieneAC = [...setA].some(p => acVivas.includes(p));
    const bTieneAC = [...setB].some(p => acVivas.includes(p));
    const aTieneDC = [...setA].some(p => dcVivas.includes(p));
    const bTieneDC = [...setB].some(p => dcVivas.includes(p));

    // Mezcla directa de AC y DC en extremos distintos
    if ((aTieneAC && bTieneDC) || (aTieneDC && bTieneAC)) {
        const vMax = Math.max(netVoltages.get(keyA) || 0, netVoltages.get(keyB) || 0);
        return { powered: true, type: 'MIXED', voltage: vMax };
    }

    // Alimentación Corriente Continua (DC+ y DC-)
    if ((setA.has('DC+') && setB.has('DC-')) || (setA.has('DC-') && setB.has('DC+'))) {
        const vDC = Math.max(netVoltages.get(keyA) || 0, netVoltages.get(keyB) || 0);
        return { powered: true, type: 'DC', voltage: vDC };
    }

    // Alimentación Corriente Alterna (AC)
    for (const a of setA) {
        if (!acVivas.includes(a)) continue;
        for (const b of setB) {
            if (!acVivas.includes(b) || a === b) continue;
            const vLine = Math.max(netVoltages.get(keyA) || 0, netVoltages.get(keyB) || 0);
            const aEsFase3F = fases3F.includes(a) && Boolean(netIs3Phase.get(keyA));
            const bEsFase3F = fases3F.includes(b) && Boolean(netIs3Phase.get(keyB));
            const es3F = aEsFase3F || bEsFase3F;
            const conNeutro = a === 'N' || b === 'N';
            const vAplicada = (es3F && conNeutro && vLine > 0)
                ? Math.round(vLine / Math.sqrt(3))
                : vLine;
            return { powered: true, type: 'AC', voltage: vAplicada };
        }
    }

    return { powered: false, type: null, voltage: 0 };
}

function validarContactoresYBobinas(netPotentials, netVoltages, netIs3Phase, compPinKeys) {
    const contactoresPorTag = new Map();
    const relesTermicosPorTag = new Map();

    estadoSim.components.forEach(c => {
        if (c.type === 'CONTACTOR_3P' && c.tag) contactoresPorTag.set(c.tag, c);
        if (c.type === 'RELE_TERMICO_3P' && c.tag) relesTermicosPorTag.set(c.tag, c);
    });

    // 1. Validar cantidad de auxiliares externos vinculados vs configurados en cada contactor
    for (const [tag, km] of contactoresPorTag.entries()) {
        const maxAux = Number(km.maxAuxContacts ?? 6);
        const confNA = Number(km.auxNA ?? 1);
        const confNC = Number(km.auxNC ?? 1);

        const extNA = estadoSim.components.filter(c => c.type === 'CONTACTO_NA' && c.tag === tag).length;
        const extNC = estadoSim.components.filter(c => c.type === 'CONTACTO_NC' && c.tag === tag).length;

        if (extNA > confNA) {
            return {
                fault: `¡FALLA EN ${tag}: El esquema usa ${extNA} aux. NA y el contactor solo tiene ${confNA} NA configurados!`
            };
        }
        if (extNC > confNC) {
            return {
                fault: `¡FALLA EN ${tag}: El esquema usa ${extNC} aux. NC y el contactor solo tiene ${confNC} NC configurados!`
            };
        }
        if ((extNA + extNC) > maxAux) {
            return {
                fault: `¡FALLA EN ${tag}: Se superó el máximo de ${maxAux} auxiliares acoplables!`
            };
        }
    }

    // 1b. Validar auxiliares externos vinculados a un Relé Térmico si está configurado como Solo NC (95-96)
    for (const [tag, rt] of relesTermicosPorTag.entries()) {
        if ((rt.auxConfig || 'NC_NA') === 'ONLY_NC') {
            const extNA = estadoSim.components.filter(c => c.type === 'CONTACTO_NA' && c.tag === tag).length;
            if (extNA > 0) {
                return {
                    fault: `¡FALLA EN ${tag}: El relé térmico está configurado solo con 95-96 (NC) y el esquema usa contacto NA (97-98)!`
                };
            }
        }
    }

    // 2. Validar circuito de fuerza, bobinas, temporizadores y auxiliares de cada dispositivo
    for (const comp of estadoSim.components) {
        const pinMap = compPinKeys.get(comp.id) || {};

        if (comp.type === 'RELE_TERMICO_3P') {
            const pwrType = comp.powerCurrentType || 'AC';
            const pwrMaxV = Number(comp.powerVoltageMax ?? 690);
            const polosFuerza = ['1', '2', '3', '4', '5', '6'];

            for (const pid of polosFuerza) {
                const k = pinMap[pid];
                const pots = netPotentials.get(k);
                if (!pots || pots.size === 0) continue;

                const tieneDC = pots.has('DC+') || pots.has('DC-');
                const tieneAC = pots.has('L1') || pots.has('L2') || pots.has('L3') || pots.has('N');

                if (pwrType === 'AC' && tieneDC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Polos configurados para AC y reciben alimentación DC — Rearmar!` };
                }
                if (pwrType === 'DC' && tieneAC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Polos configurados para DC y reciben alimentación AC — Rearmar!` };
                }
            }

            const paresFuerza = [['1', '3'], ['3', '5'], ['1', '5'], ['2', '4'], ['4', '6']];
            for (const [pA, pB] of paresFuerza) {
                if (!pinMap[pA] || !pinMap[pB]) continue;
                const alimF = calcularAlimentacionEntrePines(pinMap[pA], pinMap[pB], netPotentials, netVoltages, netIs3Phase);
                if (alimF.powered && alimF.voltage > pwrMaxV * 1.15) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Recibe ${alimF.voltage}V y soporta máx. ${pwrMaxV}V!` };
                }
            }

            if (comp.showAuxPins && typeof generarListaAuxiliaresReleTermico === 'function') {
                const auxType = comp.auxCurrentType || 'AC_DC';
                const auxMaxV = Number(comp.auxVoltageMax ?? 250);
                const auxiliares = generarListaAuxiliaresReleTermico(comp);

                for (const aux of auxiliares) {
                    const kTop = pinMap[aux.pinTop];
                    const kBot = pinMap[aux.pinBot];
                    if (!kTop || !kBot) continue;

                    for (const kAux of [kTop, kBot]) {
                        const pots = netPotentials.get(kAux);
                        if (!pots || pots.size === 0) continue;
                        const tieneDC = pots.has('DC+') || pots.has('DC-');
                        const tieneAC = pots.has('L1') || pots.has('L2') || pots.has('L3') || pots.has('N');

                        if (auxType === 'AC' && tieneDC) {
                            return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Configurado para AC y recibe DC!` };
                        }
                        if (auxType === 'DC' && tieneAC) {
                            return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Configurado para DC y recibe AC!` };
                        }
                    }

                    const alimAux = calcularAlimentacionEntrePines(kTop, kBot, netPotentials, netVoltages, netIs3Phase);
                    if (alimAux.powered && alimAux.voltage > auxMaxV * 1.15) {
                        return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Recibe ${alimAux.voltage}V y soporta máx. ${auxMaxV}V!` };
                    }
                }
            }
        }

        if (comp.type === 'CONTACTOR_3P') {
            const pwrType = comp.powerCurrentType || 'AC';
            const pwrMaxV = Number(comp.powerVoltageMax ?? 400);
            const polosFuerza = ['1', '2', '3', '4', '5', '6'];

            for (const pid of polosFuerza) {
                const k = pinMap[pid];
                const pots = netPotentials.get(k);
                if (!pots || pots.size === 0) continue;

                const tieneDC = pots.has('DC+') || pots.has('DC-');
                const tieneAC = pots.has('L1') || pots.has('L2') || pots.has('L3') || pots.has('N');

                if (pwrType === 'AC' && tieneDC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Polos configurados para AC y reciben alimentación DC — Arco eléctrico / Rearmar!` };
                }
                if (pwrType === 'DC' && tieneAC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Polos configurados para DC y reciben alimentación AC — Rearmar!` };
                }
            }

            const paresFuerza = [['1', '3'], ['3', '5'], ['1', '5'], ['2', '4'], ['4', '6']];
            for (const [pA, pB] of paresFuerza) {
                if (!pinMap[pA] || !pinMap[pB]) continue;
                const alimF = calcularAlimentacionEntrePines(pinMap[pA], pinMap[pB], netPotentials, netVoltages, netIs3Phase);
                if (alimF.powered && alimF.voltage > pwrMaxV * 1.15) {
                    return { fault: `¡FALLA EN ${comp.tag} (Fuerza): Recibe ${alimF.voltage}V y soporta máx. ${pwrMaxV}V!` };
                }
            }

            if (comp.hasCoilPins && pinMap.A1 && pinMap.A2) {
                const alimBob = calcularAlimentacionEntrePines(pinMap.A1, pinMap.A2, netPotentials, netVoltages, netIs3Phase);
                if (alimBob.powered) {
                    const reqType = comp.coilCurrentType || 'AC';
                    const reqVolt = Number(comp.coilVoltage ?? 220);

                    if (alimBob.type === 'MIXED' || (reqType !== 'AC_DC' && alimBob.type !== reqType)) {
                        return { fault: `¡FALLA EN ${comp.tag} (Bobina): Configurada para ${reqType} (${reqVolt}V) y recibe entrada ${alimBob.type} (${alimBob.voltage}V) — Rearmar!` };
                    }
                    if (alimBob.voltage > reqVolt * 1.15) {
                        return { fault: `¡FALLA EN ${comp.tag} (Bobina): Recibe ${alimBob.voltage}V ${alimBob.type} y soporta ${reqVolt}V (Sobretensión / Quemada)!` };
                    }
                }
            }

            if (comp.showAuxPins && typeof generarListaAuxiliaresContactor === 'function') {
                const auxType = comp.auxCurrentType || 'AC_DC';
                const auxMaxV = Number(comp.auxVoltageMax ?? 250);
                const auxiliares = generarListaAuxiliaresContactor(comp);

                for (const aux of auxiliares) {
                    const kTop = pinMap[aux.pinTop];
                    const kBot = pinMap[aux.pinBot];
                    if (!kTop || !kBot) continue;

                    for (const kAux of [kTop, kBot]) {
                        const pots = netPotentials.get(kAux);
                        if (!pots || pots.size === 0) continue;
                        const tieneDC = pots.has('DC+') || pots.has('DC-');
                        const tieneAC = pots.has('L1') || pots.has('L2') || pots.has('L3') || pots.has('N');

                        if (auxType === 'AC' && tieneDC) {
                            return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Configurado para AC y recibe DC!` };
                        }
                        if (auxType === 'DC' && tieneAC) {
                            return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Configurado para DC y recibe AC!` };
                        }
                    }

                    const alimAux = calcularAlimentacionEntrePines(kTop, kBot, netPotentials, netVoltages, netIs3Phase);
                    if (alimAux.powered && alimAux.voltage > auxMaxV * 1.15) {
                        return { fault: `¡FALLA EN ${comp.tag} (Aux. ${aux.pinTop}-${aux.pinBot}): Recibe ${alimAux.voltage}V y soporta máx. ${auxMaxV}V!` };
                    }
                }
            }
        }

        if (comp.type === 'BOBINA_KM' && pinMap.A1) {
            const es3Bornes = comp.coilTerminals === '3_BORNES' && pinMap.A3;
            const alimA1A2 = pinMap.A2 ? calcularAlimentacionEntrePines(pinMap.A1, pinMap.A2, netPotentials, netVoltages, netIs3Phase) : { powered: false };
            const alimA1A3 = es3Bornes ? calcularAlimentacionEntrePines(pinMap.A1, pinMap.A3, netPotentials, netVoltages, netIs3Phase) : { powered: false };

            if (alimA1A2.powered && alimA1A3.powered) {
                return { fault: `¡FALLA EN ${comp.tag}: En bobina bitensión (A1-A2-A3) no se deben alimentar A2 y A3 simultáneamente!` };
            }

            const alimBob = alimA1A3.powered ? alimA1A3 : alimA1A2;
            const kmVinculado = (comp.syncWithContactor !== false) ? contactoresPorTag.get(comp.tag) : null;
            const reqType = kmVinculado ? (kmVinculado.coilCurrentType || 'AC') : (comp.coilCurrentType || 'AC');
            const reqVolt = alimA1A3.powered
                ? Number(comp.coilVoltage ?? 220)
                : (es3Bornes ? Number(comp.coilVoltageAlt ?? 110) : (kmVinculado ? Number(kmVinculado.coilVoltage ?? 220) : Number(comp.coilVoltage ?? 220)));

            if (alimBob.powered) {
                if (comp.coilFaultMode === 'SHORT') {
                    return { fault: `¡CORTOCIRCUITO EN BOBINA ${comp.tag}: Espiras en corto — Protección disparada!` };
                }
                if (alimBob.type === 'MIXED' || (reqType !== 'AC_DC' && alimBob.type !== reqType)) {
                    return { fault: `¡FALLA EN ${comp.tag} (Bobina): Configurada para ${reqType} (${reqVolt}V) y recibe entrada ${alimBob.type} (${alimBob.voltage}V) — Rearmar!` };
                }
                if ((comp.suppressorType || 'NINGUNO') === 'DIODO' && alimBob.type === 'DC') {
                    const pA1 = netPotentials.get(pinMap.A1);
                    if (pA1 && pA1.has('DC-')) {
                        return { fault: `¡FALLA EN ${comp.tag}: Diodo de rueda libre en cortocircuito por polaridad invertida (- en A1, + en A2)!` };
                    }
                }
                if (alimBob.voltage > reqVolt * 1.15) {
                    return { fault: `¡FALLA EN ${comp.tag} (Bobina): Recibe ${alimBob.voltage}V ${alimBob.type} y soporta ${reqVolt}V (Sobretensión / Quemada)!` };
                }
            }
        }

        if ((comp.type === 'BOBINA_TON' || comp.type === 'BOBINA_TOF' || comp.type === 'TEMPORIZADOR_MULTI') && pinMap.A1 && pinMap.A2) {
            const alimTimer = calcularAlimentacionEntrePines(pinMap.A1, pinMap.A2, netPotentials, netVoltages, netIs3Phase);
            if (alimTimer.powered) {
                const reqType = comp.coilCurrentType || 'AC';
                const reqVolt = Number(comp.coilVoltage ?? 220);

                if (alimTimer.type === 'MIXED' || (reqType !== 'AC_DC' && alimTimer.type !== reqType)) {
                    return { fault: `¡FALLA EN ${comp.tag} (Temporizador): Configurado para ${reqType} (${reqVolt}V) y recibe ${alimTimer.type} (${alimTimer.voltage}V)!` };
                }
                if (reqType !== 'AC_DC' && alimTimer.voltage > reqVolt * 1.15) {
                    return { fault: `¡FALLA EN ${comp.tag} (Temporizador): Recibe ${alimTimer.voltage}V y soporta ${reqVolt}V (Sobretensión)!` };
                }
                if (reqType === 'AC_DC' && alimTimer.voltage > 265) {
                    return { fault: `¡FALLA EN ${comp.tag} (Temporizador): Recibe ${alimTimer.voltage}V y excede el rango universal 24-240V AC/DC!` };
                }
            }

            if (comp.showTimerPins) {
                const auxMaxV = Number(comp.auxVoltageMax ?? 250);
                const paresAux = [['15', '16'], ['15', '18'], ['55', '56'], ['67', '68'], ['17', '18'], ['17', '28']];
                for (const [pA, pB] of paresAux) {
                    if (!pinMap[pA] || !pinMap[pB]) continue;
                    const alimOut = calcularAlimentacionEntrePines(pinMap[pA], pinMap[pB], netPotentials, netVoltages, netIs3Phase);
                    if (alimOut.powered && alimOut.voltage > auxMaxV * 1.15) {
                        return { fault: `¡FALLA EN ${comp.tag} (Salida ${pA}-${pB}): Recibe ${alimOut.voltage}V y soporta máx. ${auxMaxV}V!` };
                    }
                }
            }
        }

        if ((comp.type === 'CONTACTO_NA' || comp.type === 'CONTACTO_NC') && (contactoresPorTag.has(comp.tag) || relesTermicosPorTag.has(comp.tag))) {
            const devVinculado = contactoresPorTag.get(comp.tag) || relesTermicosPorTag.get(comp.tag);
            const auxType = devVinculado.auxCurrentType || 'AC_DC';
            const auxMaxV = Number(devVinculado.auxVoltageMax ?? 250);
            const keysAux = Object.values(pinMap);

            for (const kAux of keysAux) {
                const pots = netPotentials.get(kAux);
                if (!pots || pots.size === 0) continue;
                const tieneDC = pots.has('DC+') || pots.has('DC-');
                const tieneAC = pots.has('L1') || pots.has('L2') || pots.has('L3') || pots.has('N');

                if (auxType === 'AC' && tieneDC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Auxiliares): Configurados para AC y reciben DC!` };
                }
                if (auxType === 'DC' && tieneAC) {
                    return { fault: `¡FALLA EN ${comp.tag} (Auxiliares): Configurados para DC y reciben AC!` };
                }
            }

            if (keysAux.length >= 2) {
                const alimAux = calcularAlimentacionEntrePines(keysAux[0], keysAux[1], netPotentials, netVoltages, netIs3Phase);
                if (alimAux.powered && alimAux.voltage > auxMaxV * 1.15) {
                    return { fault: `¡FALLA EN ${comp.tag} (Auxiliares): Reciben ${alimAux.voltage}V y soportan máx. ${auxMaxV}V!` };
                }
            }
        }
    }

    return { fault: null };
                    }
                                   
function detectarComponenteEnPunto(wx, wy) {
    for (let i = estadoSim.components.length - 1; i >= 0; i--) {
        const c = estadoSim.components[i];
        const b = obtenerLimitesComponente(c);
        if (wx >= b.minX - 2 && wx <= b.maxX + 2 && wy >= b.minY - 2 && wy <= b.maxY + 2) {
            return c;
        }
    }
    return null;
}

function distanciaPuntoASegmento(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function detectarCableEnPunto(wx, wy) {
    const tol = 10 / estadoSim.camera.zoom;
    let best = null;
    let bestDist = tol;
    for (const w of estadoSim.wires) {
        const d = distanciaPuntoASegmento(wx, wy, w.x1, w.y1, w.x2, w.y2);
        if (d <= bestDist) {
            bestDist = d;
            best = w;
        }
    }
    return best;
}

function duplicarSeleccion() {
    if (!estadoSim.selected || estadoSim.selected.kind !== 'COMP') return;
    const orig = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!orig) return;
    guardarSnapshotUndo();
    const copia = {
        ...JSON.parse(JSON.stringify(orig)),
        id: 'comp_' + Date.now(),
        x: orig.x + 60,
        y: orig.y + 40
    };
    estadoSim.components.push(copia);
    estadoSim.selected = { kind: 'COMP', id: copia.id };
    guardarEstadoLocalSim();
    actualizarInspector();
}

function rotarSeleccion() {
    if (!estadoSim.selected || estadoSim.selected.kind !== 'COMP') return;
    const comp = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!comp) return;
    guardarSnapshotUndo();
    comp.rot = ((comp.rot || 0) + 90) % 360;
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
}

function dividirCableSeleccionado() {
    if (!estadoSim.selected || estadoSim.selected.kind !== 'WIRE') return;
    const idx = estadoSim.wires.findIndex(w => w.id === estadoSim.selected.id);
    if (idx === -1) return;
    const w = estadoSim.wires[idx];
    const mx = snapGrid((w.x1 + w.x2) / 2);
    const my = snapGrid((w.y1 + w.y2) / 2);
    if ((mx === w.x1 && my === w.y1) || (mx === w.x2 && my === w.y2)) return;

    guardarSnapshotUndo();
    const w1 = { ...w, id: 'w_' + Date.now() + '_a', x2: mx, y2: my };
    const w2 = { ...w, id: 'w_' + Date.now() + '_b', x1: mx, y1: my };
    estadoSim.wires.splice(idx, 1, w1, w2);
    estadoSim.selected = { kind: 'WIRE', id: w1.id };
    guardarEstadoLocalSim();
    actualizarInspector();
}

function eliminarSeleccion() {
    if (!estadoSim.selected) return;
    guardarSnapshotUndo();
    if (estadoSim.selected.kind === 'COMP') {
        estadoSim.components = estadoSim.components.filter(c => c.id !== estadoSim.selected.id);
    } else if (estadoSim.selected.kind === 'WIRE') {
        estadoSim.wires = estadoSim.wires.filter(w => w.id !== estadoSim.selected.id);
    }
    estadoSim.selected = null;
    guardarEstadoLocalSim();
    actualizarInspector();
}

function ajustarZoom(delta, cx = null, cy = null) {
    const stage = document.getElementById('canvasStage');
    const centerX = cx !== null ? cx : (stage ? stage.clientWidth / 2 : 200);
    const centerY = cy !== null ? cy : (stage ? stage.clientHeight / 2 : 200);

    const oldZoom = estadoSim.camera.zoom;
    const newZoom = Math.min(3.0, Math.max(0.3, Number((oldZoom + delta).toFixed(2))));
    estadoSim.camera.x = centerX - (centerX - estadoSim.camera.x) * (newZoom / oldZoom);
    estadoSim.camera.y = centerY - (centerY - estadoSim.camera.y) * (newZoom / oldZoom);
    estadoSim.camera.zoom = newZoom;

    const lbl = document.getElementById('hudZoomPct');
    if (lbl) lbl.textContent = `${Math.round(newZoom * 100)}%`;
}

function centrarCamara() {
    if (estadoSim.components.length === 0) {
        estadoSim.camera = { x: 40, y: 20, zoom: 1 };
        return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    estadoSim.components.forEach(c => {
        const b = obtenerLimitesComponente(c);
        minX = Math.min(minX, b.minX - 24);
        minY = Math.min(minY, b.minY - 24);
        maxX = Math.max(maxX, b.maxX + 44);
        maxY = Math.max(maxY, b.maxY + 24);
    });

    const stage = document.getElementById('canvasStage');
    const w = stage ? stage.clientWidth : 360;
    const stageH = stage ? stage.clientHeight : 600;

    const esMovil = window.innerWidth < 900;
    const mobBar = document.getElementById('mobileSimQuickBar');
    const topMargin = (esMovil && estadoSim.simulating) ? 44 : 16;
    const bottomMargin = esMovil
        ? ((mobBar && mobBar.offsetHeight > 0 ? mobBar.offsetHeight : (estadoSim.simulating ? 156 : 74)) + 22)
        : 50;

    const hUtil = Math.max(180, stageH - topMargin - bottomMargin);
    const zoom = Math.min(1.3, Math.max(0.4, Math.min(w / (maxX - minX), hUtil / (maxY - minY))));

    estadoSim.camera.zoom = zoom;
    estadoSim.camera.x = (w - (maxX - minX) * zoom) / 2 - minX * zoom;
    estadoSim.camera.y = topMargin + (hUtil - (maxY - minY) * zoom) / 2 - minY * zoom;

    const lbl = document.getElementById('hudZoomPct');
    if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
}


// ==========================================================================
// 5. MOTOR DE SIMULACIÓN ELÉCTRICA (CA/CD + CONVERTIDORES + TRANSFORMADORES)
// ==========================================================================
function toggleSimulacion() {
    if (typeof IEC_CATALOGO === 'undefined') {
        mostrarToastSim('Error de Librería', 'Falta cargar libreria-iec.js.');
        return;
    }

    estadoSim.simulating = !estadoSim.simulating;
    estadoSim.wireDraft = null;
    estadoSim.selected = null;
    estadoSim.simPaused = false;
    estadoSim.stepOnceRequested = false;

    const btn = document.getElementById('btnSimPlay');
    const sub = document.getElementById('uiEstadoSistema');
    const speedBar = document.getElementById('simSpeedControls');
    const mobEdit = document.getElementById('mobileEditToolsRow');
    const mobLive = document.getElementById('mobileLiveControlsWrap');

    if (estadoSim.simulating) {
        normalizarEmpalmesCables();
        document.body.classList.remove('mobile-edit-open');
        document.body.classList.add('sim-live-active');
        resetearFallasSim();
        setVelocidadSimulacion(estadoSim.simSpeed || 1);
        speedBar?.classList.remove('oculto');
        btn.classList.add('running');
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> <span>DETENER</span>';
        if (sub) sub.textContent = 'SIMULACIÓN EN VIVO • Tocá pulsadores y protecciones';
        mobEdit?.classList.add('oculto');
        mobLive?.classList.remove('oculto');
        estadoSim.live.simElapsedMs = 0;
        estadoSim.live.armatureTimers = {};
        if (estadoSim.live.latchedCoilTags) {
            estadoSim.live.latchedCoilTags.clear();
        } else {
            estadoSim.live.latchedCoilTags = new Set();
        }
        estadoSim.live.prevCoilPowered = {};
        estadoSim.live.eventLog = [];
        registrarEventoCascada('Simulación iniciada');
        actualizarControlesRapidosMovil();
    } else {
        document.body.classList.remove('sim-live-active');
        speedBar?.classList.add('oculto');
        btn.classList.remove('running');
        btn.innerHTML = '<i class="fa-solid fa-play"></i> <span>SIMULAR</span>';
        if (sub) sub.textContent = 'Modo Edición • Grilla 20px';
        mobEdit?.classList.remove('oculto');
        mobLive?.classList.add('oculto');
        estadoSim.live.netPotentials.clear();
        estadoSim.live.netVoltages.clear();
        estadoSim.live.energizedTags.clear();
        estadoSim.live.activeConverters.clear();
        estadoSim.live.armatureTimers = {};
        if (estadoSim.live.latchedCoilTags) estadoSim.live.latchedCoilTags.clear();
        estadoSim.live.prevCoilPowered = {};
        estadoSim.live.breakerClosedTags.clear();
        estadoSim.live.thermalTrippedTags.clear();
        estadoSim.live.litComponents.clear();
        estadoSim.live.motorStates = {};
        estadoSim.live.timers = {};
        estadoSim.live.timerProgress = {};
        document.getElementById('bannerFallaSim')?.classList.add('oculto');

        const contPot = document.getElementById('mobileBotonesPotencia');
        const contCmd = document.getElementById('mobileBotonesComando');
        if (contPot) contPot.innerHTML = '';
        if (contCmd) contCmd.innerHTML = '';
        document.getElementById('mobilePotenciaGroup')?.classList.add('oculto');
        document.getElementById('mobileComandoGroup')?.classList.add('oculto');
    }

    actualizarInspector();
    if (window.innerWidth < 900) {
        requestAnimationFrame(() => centrarCamara());
    }
}

function resetearFallasSim() {
    estadoSim.live.shortCircuit = false;
    estadoSim.live.shortMessage = '';
    document.getElementById('bannerFallaSim')?.classList.add('oculto');
}

function activarBannerFallaSim(mensaje) {
    const esNuevaFalla = !estadoSim.live.shortCircuit || estadoSim.live.shortMessage !== mensaje;
    estadoSim.live.shortCircuit = true;
    estadoSim.live.shortMessage = mensaje;

    if (esNuevaFalla) {
        registrarEventoCascada(mensaje);
    }

    const banner = document.getElementById('bannerFallaSim');
    const txt = document.getElementById('textoFallaSim');
    if (banner && txt) {
        txt.textContent = mensaje;
        banner.classList.remove('oculto');
    }

    estadoSim.live.activeConverters.clear();
    estadoSim.live.energizedTags.clear();
    estadoSim.live.litComponents.clear();
    estadoSim.live.motorStates = {};

    let disparoProteccion = false;
    estadoSim.components.forEach(c => {
        if ((c.type.startsWith('TERMICA_') || c.type.startsWith('GUARDAMOTOR_')) && c.closed) {
            c.closed = false;
            disparoProteccion = true;
        }
    });
    if (disparoProteccion) {
        actualizarControlesRapidosMovil();
    }
    actualizarMonitorTiempoReal();
}

function actualizarControlesRapidosMovil() {
    const contPotencia = document.getElementById('mobileBotonesPotencia');
    const contComando = document.getElementById('mobileBotonesComando');
    const grpPotencia = document.getElementById('mobilePotenciaGroup');
    const grpComando = document.getElementById('mobileComandoGroup');

    if (!contPotencia || !contComando || typeof IEC_CATALOGO === 'undefined') return;

    contPotencia.innerHTML = '';
    contComando.innerHTML = '';

    if (!estadoSim.simulating) {
        grpPotencia?.classList.add('oculto');
        grpComando?.classList.add('oculto');
        return;
    }

    let cantPotencia = 0;
    let cantComando = 0;

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def || !def.interactive) return;

        const esPotencia = def.categoria === 'Protecciones'
            || def.interactive === 'TRIP_TOGGLE'
            || comp.type.startsWith('TERMICA_')
            || comp.type.startsWith('GUARDAMOTOR_')
            || comp.type.startsWith('DIFERENCIAL_')
            || comp.type === 'RELE_TERMICO_3P';

        const claseGrupo = esPotencia ? 'is-power' : 'is-cmd';
        const btn = document.createElement('button');
        btn.type = 'button';

        if (def.interactive === 'TRIP_TOGGLE') {
            const tripped = comp.closed === false;
            btn.className = `sim-touch-btn ${claseGrupo} ${tripped ? 'is-nc' : 'is-on'}`;
            btn.textContent = `${comp.tag} (${tripped ? 'DISPARADO' : 'OK'})`;
            btn.onclick = () => {
                comp.closed = !comp.closed;
                registrarEventoCascada(`Relé ${comp.tag} → ${comp.closed ? 'REARMADO' : 'DISPARADO'}`);
                actualizarControlesRapidosMovil();
            };
        } else if (def.interactive === 'TOGGLE' || def.interactive === 'LATCH_NC') {
            btn.className = `sim-touch-btn ${claseGrupo} ${comp.closed ? 'is-on' : ''} ${def.interactive.includes('NC') ? 'is-nc' : ''}`;
            btn.textContent = `${comp.tag} (${comp.closed ? 'ON' : 'OFF'})`;
            btn.onclick = () => {
                comp.closed = !comp.closed;
                registrarEventoCascada(`${comp.tag} → ${comp.closed ? 'ON' : 'OFF'}`);
                actualizarControlesRapidosMovil();
            };
        } else if (def.interactive === 'MOMENTARY_NA') {
            btn.className = `sim-touch-btn ${claseGrupo} ${comp.closed ? 'is-on' : ''}`;
            btn.textContent = `${comp.tag} (Pulsar)`;
            btn.onpointerdown = () => {
                comp.closed = true;
                btn.classList.add('is-on');
                registrarEventoCascada(`Pulsador ${comp.tag} → PRESIONADO`);
            };
            btn.onpointerup = btn.onpointerleave = btn.onpointercancel = () => {
                if (comp.closed) {
                    comp.closed = false;
                    btn.classList.remove('is-on');
                    registrarEventoCascada(`Pulsador ${comp.tag} → SOLTADO`);
                }
            };
        } else if (def.interactive === 'MOMENTARY_NC') {
            btn.className = `sim-touch-btn ${claseGrupo} is-nc`;
            btn.textContent = `${comp.tag} (Paro)`;
            btn.onpointerdown = () => {
                comp.closed = false;
                registrarEventoCascada(`Pulsador ${comp.tag} → PRESIONADO`);
            };
            btn.onpointerup = btn.onpointerleave = btn.onpointercancel = () => {
                if (!comp.closed) {
                    comp.closed = true;
                    registrarEventoCascada(`Pulsador ${comp.tag} → SOLTADO`);
                }
            };
        }

        if (esPotencia) {
            contPotencia.appendChild(btn);
            cantPotencia++;
        } else {
            contComando.appendChild(btn);
            cantComando++;
        }
    });

    grpPotencia?.classList.toggle('oculto', cantPotencia === 0);
    grpComando?.classList.toggle('oculto', cantComando === 0);
}

function evaluarEntradaEquipoConversion(comp, def, pinMap, netPotentials, netVoltages) {
    const tieneAC = (setA, setB) => {
        if (!setA || !setB) return false;
        const acVivas = ['L1', 'L2', 'L3', 'N'];
        for (const a of setA) {
            if (!acVivas.includes(a)) continue;
            for (const b of setB) {
                if (acVivas.includes(b) && a !== b) return true;
            }
        }
        return false;
    };

    const tieneDC = (setA, setB) => {
        if (!setA || !setB) return false;
        return (setA.has('DC+') && setB.has('DC-')) || (setA.has('DC-') && setB.has('DC+'));
    };

    const vNominalIn = Number(comp.voltageIn ?? def.defaultVoltageIn ?? 220);
    const tolMax = vNominalIn * 1.15;
    const tolMin = vNominalIn * 0.85;

    if (def.isConverter === 'AC_DC') {
        const pL1 = netPotentials.get(pinMap.L1);
        const pN  = netPotentials.get(pinMap.N);

        if (tieneDC(pL1, pN)) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Se conectó CC/DC en entrada de CA — Equipo quemado!`
            };
        }
        if (!tieneAC(pL1, pN)) return { ok: false, fault: null };

        const vAplicada = Math.max(netVoltages.get(pinMap.L1) || 0, netVoltages.get(pinMap.N) || 0);
        if (vAplicada > tolMax) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Recibe ${vAplicada}V AC y soporta ${vNominalIn}V (Sobretensión / Quemado)!`
            };
        }
        if (vAplicada < tolMin) return { ok: false, fault: null };
        return { ok: true, fault: null };
    }

    if (def.isConverter === 'DC_AC') {
        const pPos = netPotentials.get(pinMap.IN_POS);
        const pNeg = netPotentials.get(pinMap.IN_NEG);

        if (tieneAC(pPos, pNeg)) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Se conectó CA en entrada de CC/DC — Equipo quemado!`
            };
        }
        if (!tieneDC(pPos, pNeg)) return { ok: false, fault: null };

        const vAplicada = Math.max(netVoltages.get(pinMap.IN_POS) || 0, netVoltages.get(pinMap.IN_NEG) || 0);
        if (vAplicada > tolMax) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Recibe ${vAplicada}V DC y soporta ${vNominalIn}V (Sobretensión / Quemado)!`
            };
        }
        if (vAplicada < tolMin) return { ok: false, fault: null };
        return { ok: true, fault: null };
    }

    if (def.isTransformer) {
        const pP1 = netPotentials.get(pinMap.P1);
        const pP2 = netPotentials.get(pinMap.P2);

        if (tieneDC(pP1, pP2)) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Se conectó CC/DC en transformador de CA — Bobinado quemado!`
            };
        }
        if (!tieneAC(pP1, pP2)) return { ok: false, fault: null };

        const vAplicada = Math.max(netVoltages.get(pinMap.P1) || 0, netVoltages.get(pinMap.P2) || 0);
        if (vAplicada > tolMax) {
            return {
                ok: false,
                fault: `¡FALLA EN ${comp.tag}: Recibe ${vAplicada}V AC en primario de ${vNominalIn}V (Sobretensión / Quemado)!`
            };
        }
        if (vAplicada < tolMin) return { ok: false, fault: null };
        return { ok: true, fault: null };
    }

    return { ok: false, fault: null };
                                        }

function ejecutarPasoSimulacion(dtMs) {
    if (!estadoSim.simulating || typeof IEC_CATALOGO === 'undefined') return;
    if (estadoSim.live.shortCircuit) return;

    const effectiveDt = dtMs * (estadoSim.simSpeed || 1);
    estadoSim.live.simElapsedMs += effectiveDt;

    const breakerClosedTags = new Set();
    const thermalTrippedTags = new Set();
    estadoSim.components.forEach(c => {
        if ((c.type.startsWith('TERMICA_') || c.type.startsWith('GUARDAMOTOR_') || c.type.startsWith('DIFERENCIAL_')) && c.closed) {
            breakerClosedTags.add(c.tag);
        }
        if (c.type === 'RELE_TERMICO_3P' && c.closed === false) {
            thermalTrippedTags.add(c.tag);
        }
    });
    estadoSim.live.breakerClosedTags = breakerClosedTags;
    estadoSim.live.thermalTrippedTags = thermalTrippedTags;

    const adj = new Map();
    const addEdge = (k1, k2) => {
        if (!adj.has(k1)) adj.set(k1, []);
        if (!adj.has(k2)) adj.set(k2, []);
        adj.get(k1).push(k2);
        adj.get(k2).push(k1);
    };

    estadoSim.wires.forEach(w => {
        addEdge(`${w.x1},${w.y1}`, `${w.x2},${w.y2}`);
    });

    const sourceSeeds = [];
    const compPinKeys = new Map();

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const wPins = getWorldPins(comp);
        const pinMap = {};
        wPins.forEach(p => {
            const k = `${p.wx},${p.wy}`;
            pinMap[p.id] = k;
            if (!adj.has(k)) adj.set(k, []);
            if (p.source) {
                const vVal = comp.voltage ?? def.defaultVoltage ?? (p.source === 'L1' || p.source === 'L2' || p.source === 'L3' ? 220 : 0);
                sourceSeeds.push({
                    key: k,
                    potential: p.source,
                    voltage: vVal,
                    is3Phase: comp.type === 'ALIM_3F_PE'
                });
            }
        });
        compPinKeys.set(comp.id, pinMap);

        if (typeof def.links === 'function') {
            const pairs = def.links(comp, estadoSim.live);
            pairs.forEach(([pA, pB]) => {
                if (pinMap[pA] && pinMap[pB]) addEdge(pinMap[pA], pinMap[pB]);
            });
        }
    });

    const tieneDiferenciaPotencialAC = (setA, setB) => {
        if (!setA || !setB) return false;
        const acVivas = ['L1', 'L2', 'L3', 'N'];
        for (const a of setA) {
            if (!acVivas.includes(a)) continue;
            for (const b of setB) {
                if (acVivas.includes(b) && a !== b) return true;
            }
        }
        return false;
    };

    const tieneDiferenciaPotencialDC = (setA, setB) => {
        if (!setA || !setB) return false;
        return (setA.has('DC+') && setB.has('DC-')) || (setA.has('DC-') && setB.has('DC+'));
    };

    const tieneDiferenciaPotencial = (setA, setB) => {
        return tieneDiferenciaPotencialAC(setA, setB) || tieneDiferenciaPotencialDC(setA, setB);
    };

    let netPotentials = new Map();
    let netVoltages = new Map();
    let netIs3Phase = new Map();
    const activeConverters = new Set();
    let fallaEquipo = null;

    for (let pass = 0; pass < 5; pass++) {
        netPotentials = new Map();
        netVoltages = new Map();
        netIs3Phase = new Map();

        sourceSeeds.forEach(({ key, potential, voltage, is3Phase }) => {
            const visited = new Set([key]);
            const queue = [key];
            while (queue.length > 0) {
                const curr = queue.shift();
                if (!netPotentials.has(curr)) netPotentials.set(curr, new Set());
                netPotentials.get(curr).add(potential);
                if (voltage && ['L1', 'L2', 'L3', 'DC+'].includes(potential)) {
                    netVoltages.set(curr, voltage);
                }
                if (is3Phase) {
                    netIs3Phase.set(curr, true);
                }

                const neighbors = adj.get(curr) || [];
                for (const nxt of neighbors) {
                    if (!visited.has(nxt)) {
                        visited.add(nxt);
                        queue.push(nxt);
                    }
                }
            }
        });

        let cortoEnEtapa = false;
        netPotentials.forEach((pots) => {
            const activas = [...pots].filter(p => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(p));
            if (activas.length > 1) cortoEnEtapa = true;
        });
        if (cortoEnEtapa) break;

        let nuevosSeedsAgregados = false;
        for (const comp of estadoSim.components) {
            const def = IEC_CATALOGO[comp.type];
            if (!def || (!def.isConverter && !def.isTransformer)) continue;
            const pinMap = compPinKeys.get(comp.id) || {};

            const evalIn = evaluarEntradaEquipoConversion(comp, def, pinMap, netPotentials, netVoltages);
            if (evalIn.fault) {
                fallaEquipo = evalIn.fault;
                break;
            }
            if (!evalIn.ok) continue;

            if (def.isConverter === 'AC_DC') {
                activeConverters.add(comp.id);
                const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? 24;
                if (!sourceSeeds.some(s => s.key === pinMap.POS && s.potential === 'DC+')) {
                    sourceSeeds.push({ key: pinMap.POS, potential: 'DC+', voltage: vOut, is3Phase: false });
                    sourceSeeds.push({ key: pinMap.NEG, potential: 'DC-', voltage: 0, is3Phase: false });
                    nuevosSeedsAgregados = true;
                }
            } else if (def.isConverter === 'DC_AC') {
                activeConverters.add(comp.id);
                const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? 220;
                if (!sourceSeeds.some(s => s.key === pinMap.L1 && s.potential === 'L1')) {
                    sourceSeeds.push({ key: pinMap.L1, potential: 'L1', voltage: vOut, is3Phase: false });
                    sourceSeeds.push({ key: pinMap.N,  potential: 'N',  voltage: 0, is3Phase: false });
                    nuevosSeedsAgregados = true;
                }
            } else if (def.isTransformer) {
                activeConverters.add(comp.id);
                const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? (def.isTransformer === 'STEP_DOWN' ? 24 : 380);
                if (!sourceSeeds.some(s => s.key === pinMap.S1 && s.potential === 'L1')) {
                    sourceSeeds.push({ key: pinMap.S1, potential: 'L1', voltage: vOut, is3Phase: false });
                    sourceSeeds.push({ key: pinMap.S2, potential: 'N',  voltage: 0, is3Phase: false });
                    nuevosSeedsAgregados = true;
                }
            }
        }

        if (fallaEquipo || !nuevosSeedsAgregados) break;
    }

    estadoSim.live.netPotentials = netPotentials;
    estadoSim.live.netVoltages = netVoltages;

    let cortoDetectado = null;
    netPotentials.forEach((pots) => {
        const activas = [...pots].filter(p => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(p));
        if (activas.length > 1) {
            cortoDetectado = `¡CORTOCIRCUITO DETECTADO entre ${activas.join(' y ')}!`;
        }
    });

    if (cortoDetectado) {
        activarBannerFallaSim(cortoDetectado);
        return;
    }

    if (fallaEquipo) {
        activarBannerFallaSim(fallaEquipo);
        return;
    }

    const evalContactor = validarContactoresYBobinas(netPotentials, netVoltages, netIs3Phase, compPinKeys);
    if (evalContactor.fault) {
        activarBannerFallaSim(evalContactor.fault);
        return;
    }

    // Construir mapa de nodos conectados a cargas aguas abajo
    const nodosConCarga = new Set();
    estadoSim.components.forEach(c => {
        const d = IEC_CATALOGO[c.type];
        if (!d) return;
        if (d.isMotor3F || d.isMotor3F6B || d.isMotor1F || d.isPilot || d.isCoil || d.isConverter || d.isTransformer) {
            const pm = compPinKeys.get(c.id) || {};
            Object.entries(pm).forEach(([pid, nodeKey]) => {
                if (pid === 'PE' || pid === 'T1' || pid === 'T2') return;
                const vis = new Set([nodeKey]);
                const q = [nodeKey];
                while (q.length) {
                    const cur = q.shift();
                    nodosConCarga.add(cur);
                    for (const nxt of (adj.get(cur) || [])) {
                        if (!vis.has(nxt)) {
                            vis.add(nxt);
                            q.push(nxt);
                        }
                    }
                }
            });
        }
    });

    const contactoresPorTag = new Map();
    estadoSim.components.forEach(c => {
        if (c.type === 'CONTACTOR_3P' && c.tag) contactoresPorTag.set(c.tag, c);
    });

    const prevEnergized = estadoSim.live.energizedTags;
    const prevConverters = estadoSim.live.activeConverters;
    const prevMotors = estadoSim.live.motorStates;
    const nextEnergizedTags = new Set();
    const nextLit = new Set();
    const nextMotors = {};
    const armaturePullMs = 65;

    // 1. Evaluar motores primero para calcular consumo real (A), RPM y temperatura
    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def || (!def.isMotor1F && !def.isMotor3F && !def.isMotor3F6B)) return;

        const wPins = getWorldPins(comp);
        const pots = {};
        const keys = {};
        wPins.forEach(p => {
            const k = `${p.wx},${p.wy}`;
            keys[p.id] = k;
            pots[p.id] = netPotentials.get(k) || new Set();
        });

        const iNominal = typeof calcularCorrienteNominalMotor === 'function' ? calcularCorrienteNominalMotor(comp) : 4.8;
        const { rpmSync, rpmNominal } = typeof calcularRpmNominalMotor === 'function' ? calcularRpmNominalMotor(comp) : { rpmSync: 1500, rpmNominal: 1445 };
        const tens = typeof obtenerTensionesMotor === 'function' ? obtenerTensionesMotor(comp) : { vDelta: 380, vStar: 660, vLineNominal: 380 };
        const loadPct = Math.max(0, Math.min(250, Number(comp.mechanicalLoadPct ?? 85)));
        const startMult = Number(comp.startCurrentMult ?? 6.5);
        const dtSec = effectiveDt / 1000;
        let mHeat = estadoSim.live.motorHeat[comp.id] || 0;

        let running = false;
        let dir = 0;
        let mode = null;
        let fault = null;
        let vApplied = 0;
        let iReal = 0;
        let rpmActual = 0;

        if (def.isMotor1F) {
            const pU1 = pots.U1 || new Set();
            const pU2 = pots.U2 || new Set();
            const tieneDC = pU1.has('DC+') || pU1.has('DC-') || pU2.has('DC+') || pU2.has('DC-');
            if (tieneDC) {
                fault = 'ALIMENTACIÓN DC EN MOTOR CA';
            } else if (tieneDiferenciaPotencialAC(pU1, pU2)) {
                vApplied = Math.max(netVoltages.get(keys.U1) || 0, netVoltages.get(keys.U2) || 0) || tens.vLineNominal;
                if (vApplied > tens.vLineNominal * 1.15) {
                    fault = `SOBRETENSIÓN (${vApplied}V > ${tens.vLineNominal}V)`;
                } else if (vApplied < tens.vLineNominal * 0.75) {
                    fault = `SUBTENSIÓN (${vApplied}V)`;
                } else {
                    running = true;
                    dir = 1;
                }
            }
        } else if (def.isMotor3F) {
            const pU = [...(pots.U1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pV = [...(pots.V1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pW = [...(pots.W1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const unicas = new Set([pU, pV, pW].filter(Boolean));
            const tieneDC = ['U1', 'V1', 'W1'].some(id => (pots[id]?.has('DC+') || pots[id]?.has('DC-')));

            if (tieneDC) {
                fault = 'ALIMENTACIÓN DC EN MOTOR CA';
            } else if (unicas.size === 3) {
                vApplied = Math.max(netVoltages.get(keys.U1) || 0, netVoltages.get(keys.V1) || 0, netVoltages.get(keys.W1) || 0) || tens.vLineNominal;
                if (vApplied > tens.vLineNominal * 1.15) {
                    fault = `SOBRETENSIÓN (${vApplied}V > ${tens.vLineNominal}V)`;
                } else if (vApplied < tens.vLineNominal * 0.75) {
                    fault = `SUBTENSIÓN (${vApplied}V)`;
                } else {
                    const horarias = ['L1-L2-L3', 'L2-L3-L1', 'L3-L1-L2'];
                    dir = horarias.includes(`${pU}-${pV}-${pW}`) ? 1 : -1;
                    running = true;
                }
            } else if (unicas.size > 0) {
                fault = 'FALTA DE FASE';
            }
        } else if (def.isMotor3F6B) {
            const pU1 = [...(pots.U1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pV1 = [...(pots.V1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pW1 = [...(pots.W1 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
            const topSet = new Set([pU1, pV1, pW1].filter(Boolean));
            const tieneDC = ['U1', 'V1', 'W1'].some(id => (pots[id]?.has('DC+') || pots[id]?.has('DC-')));

            if (tieneDC) {
                fault = 'ALIMENTACIÓN DC EN MOTOR CA';
            } else if (topSet.size === 3) {
                vApplied = Math.max(netVoltages.get(keys.U1) || 0, netVoltages.get(keys.V1) || 0, netVoltages.get(keys.W1) || 0) || tens.vDelta;
                const horarias = ['L1-L2-L3', 'L2-L3-L1', 'L3-L1-L2'];
                const calcDir = horarias.includes(`${pU1}-${pV1}-${pW1}`) ? 1 : -1;

                const areConnected = (kStart, kTarget) => {
                    if (!kStart || !kTarget) return false;
                    const vis = new Set([kStart]);
                    const q = [kStart];
                    while (q.length) {
                        const cur = q.shift();
                        if (cur === kTarget) return true;
                        for (const n of (adj.get(cur) || [])) {
                            if (!vis.has(n)) { vis.add(n); q.push(n); }
                        }
                    }
                    return false;
                };

                const isStar = areConnected(keys.W2, keys.U2) && areConnected(keys.U2, keys.V2);
                const pW2 = [...(pots.W2 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
                const pU2 = [...(pots.U2 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
                const pV2 = [...(pots.V2 || [])].find(x => ['L1', 'L2', 'L3'].includes(x));
                const isDelta = !isStar && pW2 && pU2 && pV2 && pW2 !== pU1 && pU2 !== pV1 && pV2 !== pW1;

                if (!isStar && !isDelta) {
                    fault = 'DEVANADOS ABIERTOS';
                } else {
                    mode = isStar ? 'Y' : 'Δ';
                    const vWinding = isStar ? Math.round(vApplied / Math.sqrt(3)) : vApplied;
                    if (vWinding > tens.vDelta * 1.15) {
                        fault = `SOBRETENSIÓN ${mode} (${vWinding}V/fase > ${tens.vDelta}V)`;
                    } else {
                        running = true;
                        dir = calcDir;
                    }
                }
            } else if (topSet.size > 0) {
                fault = 'FALTA DE FASE';
            }
        }

        if (running) {
            const factorStar = (mode === 'Y' && tens.vDelta >= 380) ? 0.34 : 1.0;
            if (loadPct >= 200) {
                rpmActual = 0;
                iReal = Number((iNominal * startMult * factorStar).toFixed(2));
                mHeat = Math.min(100, mHeat + 26 * dtSec);
            } else {
                const factorCarga = 0.32 + 0.68 * (loadPct / 100);
                iReal = Number((iNominal * factorCarga * factorStar).toFixed(2));
                const slipReal = ((rpmSync - rpmNominal) / Math.max(1, rpmSync)) * (loadPct / 100);
                rpmActual = Math.max(0, Math.round(rpmSync * (1 - Math.min(0.35, slipReal))));

                if (iReal > iNominal * 1.05) {
                    const sob = Math.max(0.2, (iReal / iNominal) ** 2 - 1.1);
                    mHeat = Math.min(100, mHeat + sob * 11 * dtSec);
                } else {
                    const eq = Math.min(48, (iReal / Math.max(0.1, iNominal)) * 48);
                    mHeat = mHeat < eq ? Math.min(eq, mHeat + 7 * dtSec) : Math.max(eq, mHeat - 8 * dtSec);
                }
            }
        } else {
            mHeat = Math.max(0, mHeat - 10 * dtSec);
        }

        estadoSim.live.motorHeat[comp.id] = mHeat;

        const sensor = comp.thermalSensor || 'NINGUNA';
        if (sensor !== 'NINGUNA' && mHeat >= 100 && !estadoSim.live.motorTrippedTags.has(comp.id)) {
            estadoSim.live.motorTrippedTags.add(comp.id);
            registrarEventoCascada(`Motor ${comp.tag} → DISPARO SONDA ${sensor} (Sobretemperatura)`);
        }

        // Sincronizar corriente real con el Relé Térmico conectado aguas arriba
        if (comp.syncThermalRelay !== false && running && iReal > 0) {
            const kTop = keys.U1;
            if (kTop) {
                const vis = new Set([kTop]);
                const q = [kTop];
                while (q.length) {
                    const cur = q.shift();
                    for (const rt of estadoSim.components) {
                        if (rt.type !== 'RELE_TERMICO_3P') continue;
                        const rtPins = compPinKeys.get(rt.id) || {};
                        if (rtPins['2'] === cur || rtPins['4'] === cur || rtPins['6'] === cur) {
                            rt.simLoadCurrent = Number(iReal.toFixed(1));
                        }
                    }
                    for (const nxt of (adj.get(cur) || [])) {
                        if (!vis.has(nxt)) { vis.add(nxt); q.push(nxt); }
                    }
                }
            }
        }

        nextMotors[comp.id] = {
            running,
            dir,
            mode,
            fault,
            vApplied,
            iReal,
            iNominal,
            rpm: rpmActual,
            loadPct,
            tempPct: Math.round(mHeat)
        };
    });

    // 2. Evaluar Relés Térmicos, Contactores, Bobinas y Pilotos
    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const wPins = getWorldPins(comp);
        const pots = {};
        const keys = {};
        wPins.forEach(p => {
            const k = `${p.wx},${p.wy}`;
            keys[p.id] = k;
            pots[p.id] = netPotentials.get(k) || new Set();
        });

        if (comp.type === 'RELE_TERMICO_3P') {
            let heat = estadoSim.live.thermalHeat[comp.id] || 0;
            const dtSec = effectiveDt / 1000;

            const v2 = [...pots['2']].find(x => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(x));
            const v4 = [...pots['4']].find(x => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(x));
            const v6 = [...pots['6']].find(x => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(x));

            const polosVivos = [
                { p: v2, k: keys['2'] },
                { p: v4, k: keys['4'] },
                { p: v6, k: keys['6'] }
            ].filter(item => item.p && nodosConCarga.has(item.k));

            const distintasVivas = new Set(polosVivos.map(item => item.p));
            const hayCirculacion = distintasVivas.size >= 2;
            const fasesAC = [...distintasVivas].filter(x => ['L1', 'L2', 'L3'].includes(x));
            const hayFaltaFase = (comp.powerCurrentType || 'AC') === 'AC'
                && fasesAC.length === 2
                && !distintasVivas.has('N');

            if (comp.closed !== false) {
                estadoSim.live.thermalAutoResetTimers[comp.id] = 0;

                if (hayCirculacion) {
                    const ir = Math.max(0.1, Number(comp.settingIr ?? 12));
                    const iLoad = Math.max(0, Number(comp.simLoadCurrent ?? 10.5));
                    const kRatio = iLoad / ir;

                    const classMultMap = { '10A': 1.0, '10': 1.25, '20': 2.0, '30': 3.0 };
                    const classMult = classMultMap[comp.tripClass || '10A'] || 1.0;

                    if (hayFaltaFase && comp.phaseLossSens !== false) {
                        const tasaDif = 38 / Math.sqrt(classMult);
                        heat = Math.min(100, heat + tasaDif * dtSec);
                        if (heat >= 100) {
                            comp.closed = false;
                            registrarEventoCascada(`Relé ${comp.tag} → DISPARO DIFERENCIAL (Pérdida de fase)`);
                            actualizarControlesRapidosMovil();
                        }
                    } else if (kRatio > 1.05) {
                        const sobrecarga = Math.max(0.25, kRatio * kRatio - 1.05 * 1.05);
                        const tasaCalor = (sobrecarga * 14) / classMult;
                        heat = Math.min(100, heat + tasaCalor * dtSec);
                        if (heat >= 100) {
                            comp.closed = false;
                            registrarEventoCascada(`Relé ${comp.tag} → DISPARO TÉRMICO (${iLoad.toFixed(1)}A > Ir ${ir.toFixed(1)}A • Cl.${comp.tripClass || '10A'})`);
                            actualizarControlesRapidosMovil();
                        }
                    } else {
                        const eqTemp = Math.min(45, (kRatio / 1.05) * 45);
                        if (heat < eqTemp) heat = Math.min(eqTemp, heat + 8 * dtSec);
                        else heat = Math.max(eqTemp, heat - 10 * dtSec);
                    }
                } else {
                    heat = Math.max(0, heat - 12 * dtSec);
                }
            } else {
                heat = Math.max(0, heat - 14 * dtSec);
                if (comp.resetMode === 'AUTO') {
                    const resetDelayMs = Math.max(1000, Number(comp.autoResetSec ?? 5) * 1000);
                    const curAuto = (estadoSim.live.thermalAutoResetTimers[comp.id] || 0) + effectiveDt;
                    estadoSim.live.thermalAutoResetTimers[comp.id] = curAuto;
                    if (curAuto >= resetDelayMs) {
                        comp.closed = true;
                        estadoSim.live.thermalAutoResetTimers[comp.id] = 0;
                        registrarEventoCascada(`Relé ${comp.tag} → REARME AUTOMÁTICO`);
                        actualizarControlesRapidosMovil();
                    }
                }
            }

            estadoSim.live.thermalHeat[comp.id] = heat;
        }

        if (comp.type === 'CONTACTOR_3P' && comp.hasCoilPins && keys.A1 && keys.A2) {
            const alimBob = calcularAlimentacionEntrePines(keys.A1, keys.A2, netPotentials, netVoltages, netIs3Phase);
            const reqType = comp.coilCurrentType || 'AC';
            const reqVolt = Number(comp.coilVoltage ?? 220);
            const voltOk = alimBob.powered
                && alimBob.type === reqType
                && alimBob.voltage >= reqVolt * 0.80
                && alimBob.voltage <= reqVolt * 1.15;

            const curArm = estadoSim.live.armatureTimers[comp.id] || 0;
            const nxtArm = voltOk
                ? Math.min(armaturePullMs, curArm + effectiveDt)
                : Math.max(0, curArm - effectiveDt);
            estadoSim.live.armatureTimers[comp.id] = nxtArm;
            if (nxtArm >= armaturePullMs) nextEnergizedTags.add(comp.tag);
        }

        if (def.isCoil) {
            if (comp.type === 'BOBINA_KM') {
                const es3Bornes = comp.coilTerminals === '3_BORNES' && keys.A3;
                const alimA1A2 = keys.A2 ? calcularAlimentacionEntrePines(keys.A1, keys.A2, netPotentials, netVoltages, netIs3Phase) : { powered: false };
                const alimA1A3 = es3Bornes ? calcularAlimentacionEntrePines(keys.A1, keys.A3, netPotentials, netVoltages, netIs3Phase) : { powered: false };
                const alimBob = alimA1A3.powered ? alimA1A3 : alimA1A2;

                const kmVinculado = (comp.syncWithContactor !== false) ? contactoresPorTag.get(comp.tag) : null;
                const reqType = kmVinculado ? (kmVinculado.coilCurrentType || 'AC') : (comp.coilCurrentType || 'AC');
                const reqVolt = alimA1A3.powered
                    ? Number(comp.coilVoltage ?? 220)
                    : (es3Bornes ? Number(comp.coilVoltageAlt ?? 110) : (kmVinculado ? Number(kmVinculado.coilVoltage ?? 220) : Number(comp.coilVoltage ?? 220)));

                const pickupFrac = Math.max(0.5, Math.min(0.95, Number(comp.pickupPct ?? 80) / 100));
                const dropoutFrac = Math.max(0.1, Math.min(0.75, Number(comp.dropoutPct ?? 35) / 100));
                const pullIn = Math.max(10, Number(comp.pullInMs ?? 40));
                const faultOk = (comp.coilFaultMode || 'OK') === 'OK';
                const prevOn = prevEnergized.has(comp.tag);

                const voltValido = faultOk
                    && alimBob.powered
                    && (reqType === 'AC_DC' || alimBob.type === reqType)
                    && alimBob.voltage <= reqVolt * 1.15
                    && alimBob.voltage >= reqVolt * (prevOn ? dropoutFrac : pickupFrac);

                if (comp.coilTech === 'LATCHING') {
                    const wasPowered = Boolean(estadoSim.live.prevCoilPowered[comp.id]);
                    if (voltValido && !wasPowered) {
                        if (estadoSim.live.latchedCoilTags.has(comp.tag)) {
                            estadoSim.live.latchedCoilTags.delete(comp.tag);
                        } else {
                            estadoSim.live.latchedCoilTags.add(comp.tag);
                        }
                    }
                    estadoSim.live.prevCoilPowered[comp.id] = voltValido;
                    if (estadoSim.live.latchedCoilTags.has(comp.tag)) {
                        nextEnergizedTags.add(comp.tag);
                    }
                } else {
                    const curArm = estadoSim.live.armatureTimers[comp.id] || 0;
                    const nxtArm = voltValido
                        ? Math.min(pullIn, curArm + effectiveDt)
                        : Math.max(0, curArm - effectiveDt);
                    estadoSim.live.armatureTimers[comp.id] = nxtArm;
                    if (nxtArm >= pullIn) nextEnergizedTags.add(comp.tag);
                }
            } else {
                // Temporizadores: TON, TOF, TON_TOF, TP, FLASH, STAR_DELTA
                const alimTimer = (keys.A1 && keys.A2)
                    ? calcularAlimentacionEntrePines(keys.A1, keys.A2, netPotentials, netVoltages, netIs3Phase)
                    : { powered: false };
                const reqType = comp.coilCurrentType || 'AC';
                const reqVolt = Number(comp.coilVoltage ?? 220);
                const minV = reqType === 'AC_DC' ? 20 : reqVolt * 0.80;
                const maxV = reqType === 'AC_DC' ? 265 : reqVolt * 1.15;

                const powered = alimTimer.powered
                    && (reqType === 'AC_DC' || alimTimer.type === reqType)
                    && alimTimer.voltage >= minV
                    && alimTimer.voltage <= maxV;

                const modo = comp.timerMode || (def.isCoil === 'TOF' ? 'TOF' : 'TON');
                const tOnMs = Math.max(100, Number(comp.delayMs ?? 3000));
                const tOffMs = Math.max(100, Number(comp.offDelayMs ?? 3000));
                const tTransMs = Math.max(20, Number(comp.transitionMs ?? 50));
                const accum = comp.resetBehavior === 'ACCUM';

                if (!estadoSim.live.timers[comp.id]) {
                    estadoSim.live.timers[comp.id] = {
                        elapsedMs: 0,
                        offRemainingMs: 0,
                        pulseDone: false,
                        flashOn: true,
                        sdElapsedMs: 0
                    };
                }
                const tState = estadoSim.live.timers[comp.id];

                if (modo === 'TON') {
                    if (powered) {
                        tState.elapsedMs = Math.min(tOnMs, tState.elapsedMs + effectiveDt);
                        const p = tState.elapsedMs / tOnMs;
                        estadoSim.live.timerProgress[comp.id] = p;
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: tState.elapsedMs < tOnMs,
                            remainingSec: Math.max(0, (tOnMs - tState.elapsedMs) / 1000).toFixed(1),
                            label: tState.elapsedMs >= tOnMs ? 'ACTIVADO' : 'CONTANDO TON'
                        };
                        if (tState.elapsedMs >= tOnMs) nextEnergizedTags.add(comp.tag);
                    } else {
                        if (!accum) tState.elapsedMs = 0;
                        const p = tState.elapsedMs / tOnMs;
                        estadoSim.live.timerProgress[comp.id] = p;
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: false,
                            remainingSec: Math.max(0, (tOnMs - tState.elapsedMs) / 1000).toFixed(1),
                            label: accum && tState.elapsedMs > 0 ? 'PAUSADO' : 'REPOSO'
                        };
                    }
                } else if (modo === 'TOF') {
                    if (powered) {
                        tState.offRemainingMs = tOffMs;
                        estadoSim.live.timerProgress[comp.id] = 1;
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: false,
                            remainingSec: (tOffMs / 1000).toFixed(1),
                            label: 'ENERGIZADO'
                        };
                        nextEnergizedTags.add(comp.tag);
                    } else if (tState.offRemainingMs > 0) {
                        tState.offRemainingMs = Math.max(0, tState.offRemainingMs - effectiveDt);
                        estadoSim.live.timerProgress[comp.id] = tState.offRemainingMs / tOffMs;
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: true,
                            remainingSec: (tState.offRemainingMs / 1000).toFixed(1),
                            label: 'CONTANDO TOF'
                        };
                        if (tState.offRemainingMs > 0) nextEnergizedTags.add(comp.tag);
                    } else {
                        estadoSim.live.timerProgress[comp.id] = 0;
                        estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'REPOSO' };
                    }
                } else if (modo === 'TON_TOF') {
                    if (powered) {
                        tState.elapsedMs = Math.min(tOnMs, tState.elapsedMs + effectiveDt);
                        if (tState.elapsedMs >= tOnMs) {
                            tState.offRemainingMs = tOffMs;
                            nextEnergizedTags.add(comp.tag);
                            estadoSim.live.timerProgress[comp.id] = 1;
                            estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: (tOffMs / 1000).toFixed(1), label: 'ACTIVADO' };
                        } else {
                            estadoSim.live.timerProgress[comp.id] = tState.elapsedMs / tOnMs;
                            estadoSim.live.timerVisualInfo[comp.id] = { counting: true, remainingSec: ((tOnMs - tState.elapsedMs) / 1000).toFixed(1), label: 'RET. CONEXIÓN' };
                        }
                    } else {
                        tState.elapsedMs = 0;
                        if (tState.offRemainingMs > 0) {
                            tState.offRemainingMs = Math.max(0, tState.offRemainingMs - effectiveDt);
                            estadoSim.live.timerProgress[comp.id] = tState.offRemainingMs / tOffMs;
                            estadoSim.live.timerVisualInfo[comp.id] = { counting: true, remainingSec: (tState.offRemainingMs / 1000).toFixed(1), label: 'RET. DESCONEXIÓN' };
                            if (tState.offRemainingMs > 0) nextEnergizedTags.add(comp.tag);
                        } else {
                            estadoSim.live.timerProgress[comp.id] = 0;
                            estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'REPOSO' };
                        }
                    }
                } else if (modo === 'TP') {
                    if (powered) {
                        if (!tState.pulseDone) {
                            tState.elapsedMs = Math.min(tOnMs, tState.elapsedMs + effectiveDt);
                            estadoSim.live.timerProgress[comp.id] = 1 - (tState.elapsedMs / tOnMs);
                            if (tState.elapsedMs < tOnMs) {
                                nextEnergizedTags.add(comp.tag);
                                estadoSim.live.timerVisualInfo[comp.id] = { counting: true, remainingSec: ((tOnMs - tState.elapsedMs) / 1000).toFixed(1), label: 'IMPULSO ON' };
                            } else {
                                tState.pulseDone = true;
                                estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'PULSO FIN' };
                            }
                        } else {
                            estadoSim.live.timerProgress[comp.id] = 0;
                            estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'PULSO FIN' };
                        }
                    } else {
                        tState.elapsedMs = 0;
                        tState.pulseDone = false;
                        estadoSim.live.timerProgress[comp.id] = 0;
                        estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'REPOSO' };
                            }
                    } else if (modo === 'FLASH') {
                    if (powered) {
                        const lim = tState.flashOn ? tOnMs : tOffMs;
                        tState.elapsedMs += effectiveDt;
                        if (tState.elapsedMs >= lim) {
                            tState.elapsedMs = 0;
                            tState.flashOn = !tState.flashOn;
                        }
                        const curLim = tState.flashOn ? tOnMs : tOffMs;
                        estadoSim.live.timerProgress[comp.id] = tState.elapsedMs / curLim;
                        if (tState.flashOn) nextEnergizedTags.add(comp.tag);
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: true,
                            remainingSec: Math.max(0, (curLim - tState.elapsedMs) / 1000).toFixed(1),
                            label: tState.flashOn ? 'CICLO ON' : 'CICLO OFF'
                        };
                    } else {
                        tState.elapsedMs = 0;
                        tState.flashOn = true;
                        estadoSim.live.timerProgress[comp.id] = 0;
                        estadoSim.live.timerVisualInfo[comp.id] = { counting: false, remainingSec: '0.0', label: 'REPOSO' };
                    }
                } else if (modo === 'STAR_DELTA') {
                    if (powered) {
                        tState.sdElapsedMs = Math.min(tOnMs + tTransMs, tState.sdElapsedMs + effectiveDt);
                        if (tState.sdElapsedMs < tOnMs) {
                            estadoSim.live.timerProgress[comp.id] = tState.sdElapsedMs / tOnMs;
                            estadoSim.live.timerVisualInfo[comp.id] = {
                                counting: true,
                                sdPhase: 'STAR',
                                remainingSec: ((tOnMs - tState.sdElapsedMs) / 1000).toFixed(1),
                                label: 'ESTRELLA (Y)'
                            };
                        } else if (tState.sdElapsedMs < tOnMs + tTransMs) {
                            estadoSim.live.timerProgress[comp.id] = 1;
                            estadoSim.live.timerVisualInfo[comp.id] = {
                                counting: true,
                                sdPhase: 'TRANS',
                                remainingSec: '0.0',
                                label: 'PAUSA Y→Δ'
                            };
                        } else {
                            nextEnergizedTags.add(comp.tag);
                            estadoSim.live.timerProgress[comp.id] = 1;
                            estadoSim.live.timerVisualInfo[comp.id] = {
                                counting: false,
                                sdPhase: 'DELTA',
                                remainingSec: '0.0',
                                label: 'TRIÁNGULO (Δ)'
                            };
                        }
                    } else {
                        tState.sdElapsedMs = 0;
                        estadoSim.live.timerProgress[comp.id] = 0;
                        estadoSim.live.timerVisualInfo[comp.id] = {
                            counting: false,
                            sdPhase: 'OFF',
                            remainingSec: '0.0',
                            label: 'REPOSO'
                        };
                    }
                }
            }
        }

        if (def.isPilot && tieneDiferenciaPotencial(pots.X1, pots.X2)) {
            nextLit.add(comp.id);
        }
    });

    activeConverters.forEach(id => {
        if (!prevConverters.has(id)) {
            const c = estadoSim.components.find(item => item.id === id);
            if (c) registrarEventoCascada(`${c.tag} (${c.voltageIn || ''}V→${c.voltageOut || ''}V) → ACTIVO`);
        }
    });
    nextEnergizedTags.forEach(tag => {
        if (!prevEnergized.has(tag)) registrarEventoCascada(`Contactor / Bobina ${tag} → ENERGIZADO`);
    });
    prevEnergized.forEach(tag => {
        if (!nextEnergizedTags.has(tag)) registrarEventoCascada(`Contactor / Bobina ${tag} → DESENERGIZADO`);
    });
    Object.entries(nextMotors).forEach(([id, st]) => {
        const prev = prevMotors[id];
        const comp = estadoSim.components.find(c => c.id === id);
        if (!comp) return;
        if (st.fault && (!prev || prev.fault !== st.fault)) {
            registrarEventoCascada(`Motor ${comp.tag} → FALLA: ${st.fault}`);
        } else if (st.running && (!prev || !prev.running || prev.mode !== st.mode || prev.dir !== st.dir)) {
            const mod = st.mode ? ` [${st.mode}]` : '';
            registrarEventoCascada(`Motor ${comp.tag}${mod} → EN MARCHA (${st.rpm} RPM • ${st.iReal}A)`);
        } else if (!st.running && prev && prev.running) {
            registrarEventoCascada(`Motor ${comp.tag} → DETENIDO`);
        }
    });

    estadoSim.live.activeConverters = activeConverters;
    estadoSim.live.energizedTags = nextEnergizedTags;
    estadoSim.live.litComponents = nextLit;
    estadoSim.live.motorStates = nextMotors;

    actualizarMonitorTiempoReal();
                    }
              

// ==========================================================================
// 6. RENDERIZADO CANVAS 2D
// ==========================================================================
function buclePrincipal(now) {
    const dt = Math.min(100, now - lastTickTime);
    lastTickTime = now;

    if (estadoSim.simulating) {
        if (!estadoSim.simPaused) {
            ejecutarPasoSimulacion(dt);
            estadoSim.flowPhase = (estadoSim.flowPhase + dt * 0.045 * (estadoSim.simSpeed || 1)) % 32;
            estadoSim.motorSpinPhase = ((estadoSim.motorSpinPhase || 0) + dt * 0.0085 * (estadoSim.simSpeed || 1)) % (Math.PI * 200);
        } else if (estadoSim.stepOnceRequested) {
            estadoSim.stepOnceRequested = false;
            ejecutarPasoSimulacion(70);
            estadoSim.flowPhase = (estadoSim.flowPhase + 6) % 32;
            estadoSim.motorSpinPhase = ((estadoSim.motorSpinPhase || 0) + 0.55) % (Math.PI * 200);
        }
        estadoSim.live.spinPhase = estadoSim.motorSpinPhase || 0;
    }

    dibujarEscenaCanvas();
    requestAnimationFrame(buclePrincipal);
}

function trazarSegmentoCableConSaltos(ctx, wire, crucesAislados) {
    ctx.beginPath();
    if (wire.y1 === wire.y2 && wire.x1 !== wire.x2) {
        const y = wire.y1;
        const minX = Math.min(wire.x1, wire.x2);
        const maxX = Math.max(wire.x1, wire.x2);
        const dir = wire.x2 >= wire.x1 ? 1 : -1;
        const radio = 5.5;

        const saltos = crucesAislados
            .filter(pt => pt.y === y && pt.x > minX + radio && pt.x < maxX - radio)
            .sort((a, b) => (dir === 1 ? a.x - b.x : b.x - a.x));

        ctx.moveTo(wire.x1, y);
        if (dir === 1) {
            saltos.forEach(pt => {
                ctx.lineTo(pt.x - radio, y);
                ctx.arc(pt.x, y, radio, Math.PI, 0, false);
            });
        } else {
            saltos.forEach(pt => {
                ctx.lineTo(pt.x + radio, y);
                ctx.arc(pt.x, y, radio, 0, Math.PI, true);
            });
        }
        ctx.lineTo(wire.x2, y);
    } else {
        ctx.moveTo(wire.x1, wire.y1);
        ctx.lineTo(wire.x2, wire.y2);
    }
}

function dibujarEscenaCanvas() {
    if (!ctx || !canvas) return;
    const stage = document.getElementById('canvasStage');
    if (!stage) return;
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (w === 0 || h === 0) return;

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(estadoSim.camera.x, estadoSim.camera.y);
    ctx.scale(estadoSim.camera.zoom, estadoSim.camera.zoom);

    // 1. Grilla de puntos
    const step = GRID;
    const startX = Math.floor(-estadoSim.camera.x / estadoSim.camera.zoom / step) * step;
    const startY = Math.floor(-estadoSim.camera.y / estadoSim.camera.zoom / step) * step;
    const endX = startX + w / estadoSim.camera.zoom + step * 2;
    const endY = startY + h / estadoSim.camera.zoom + step * 2;

    ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.14)';
    for (let gx = startX; gx < endX; gx += step) {
        for (let gy = startY; gy < endY; gy += step) {
            ctx.fillRect(gx - 0.9, gy - 0.9, 1.8, 1.8);
        }
    }

    // 2. Cables con salto limpio en cruces sin empalme y pulsos animados de flujo
    const intersecciones = obtenerInterseccionesCables();
    const crucesAislados = intersecciones.filter(pt => !pt.spliced);
    const cablesOrdenados = [...estadoSim.wires].sort((a, b) => {
        const aHoriz = a.y1 === a.y2 ? 1 : 0;
        const bHoriz = b.y1 === b.y2 ? 1 : 0;
        return aHoriz - bHoriz;
    });

    cablesOrdenados.forEach(wire => {
        const k1 = `${wire.x1},${wire.y1}`;
        const isSelected = estadoSim.selected?.kind === 'WIRE' && estadoSim.selected?.id === wire.id;
        const isUnlockedMove = isSelected && (
            Boolean(estadoSim.draggingWire && estadoSim.draggingWire.wireId === wire.id) ||
            Boolean(estadoSim.touchHoldCandidate?.readyToDrag && estadoSim.touchHoldCandidate?.target?.wire?.id === wire.id)
        );
        let strokeColor = obtenerColorManualCable(wire) || (isLight ? '#334155' : '#94a3b8');
        let isEnergized = false;

        if (estadoSim.simulating) {
            const pots = estadoSim.live.netPotentials.get(k1);
            if (pots && pots.size > 0) {
                isEnergized = [...pots].some(p => ['L1', 'L2', 'L3', 'N', 'DC+', 'DC-'].includes(p));
                if (pots.size > 1 && [...pots].filter(p => p !== 'PE').length > 1) strokeColor = '#ef4444';
                else if (pots.has('L1') || pots.has('DC+')) strokeColor = '#ef4444';
                else if (pots.has('L2')) strokeColor = '#f59e0b';
                else if (pots.has('L3')) strokeColor = '#8b5cf6';
                else if (pots.has('N') || pots.has('DC-')) strokeColor = '#3b82f6';
                else if (pots.has('PE')) strokeColor = '#22c55e';
            }
        }
        if (isUnlockedMove) strokeColor = '#06b6d4';
        else if (isSelected) strokeColor = '#2374E1';

        const secNum = parseFloat(wire.section || '1.5');
        const baseWidth = secNum >= 4 ? 3.2 : (secNum >= 2.5 ? 2.7 : 2.2);

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isSelected ? baseWidth + 1.5 : baseWidth;
        trazarSegmentoCableConSaltos(ctx, wire, crucesAislados);
        ctx.stroke();

        if (estadoSim.simulating && isEnergized) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 12]);
            ctx.lineDashOffset = -estadoSim.flowPhase;
            trazarSegmentoCableConSaltos(ctx, wire, crucesAislados);
            ctx.stroke();
            ctx.restore();
        }

        if (isSelected && !estadoSim.simulating) {
            [{ x: wire.x1, y: wire.y1 }, { x: wire.x2, y: wire.y2 }].forEach(pt => {
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = isUnlockedMove ? '#06b6d4' : '#2374E1';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
        }
    });

    // 3. Puntos de empalme y resaltado al seleccionar un cruce
    intersecciones.forEach(pt => {
        const isSelCross = estadoSim.selected?.kind === 'CROSSING' && estadoSim.selected.x === pt.x && estadoSim.selected.y === pt.y;
        if (pt.spliced) {
            ctx.fillStyle = isSelCross ? '#2374E1' : (isLight ? '#0f172a' : '#e4e6eb');
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isSelCross ? 5.2 : 3.6, 0, Math.PI * 2);
            ctx.fill();
        } else if (isSelCross) {
            ctx.save();
            ctx.strokeStyle = '#2374E1';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 5.5, Math.PI, 0, false);
            ctx.stroke();
            ctx.restore();
        }
        if (isSelCross) {
            ctx.strokeStyle = '#2374E1';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
            ctx.stroke();
        }
    });

    // 4. Etiquetas en cada tramo de cable
    estadoSim.wires.forEach(wire => {
        if (!wire.label) return;
        const mx = (wire.x1 + wire.x2) / 2;
        const my = (wire.y1 + wire.y2) / 2;
        ctx.save();
        ctx.font = 'bold 9.5px sans-serif';
        const tw = ctx.measureText(wire.label).width + 8;
        ctx.fillStyle = isLight ? 'rgba(240,242,245,0.92)' : 'rgba(24,25,26,0.92)';
        ctx.fillRect(mx - tw / 2, my - 13, tw, 13);
        ctx.fillStyle = obtenerColorManualCable(wire) || '#2374E1';
        ctx.textAlign = 'center';
        ctx.fillText(wire.label, mx, my - 3);
        ctx.restore();
    });

    // 5. Cable en borrador
    if (estadoSim.wireDraft) {
        const d = estadoSim.wireDraft;
        ctx.save();
        ctx.strokeStyle = '#2374E1';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(d.x1, d.y1);
        if (!d.invertCorner) {
            ctx.lineTo(d.x2, d.y1);
            ctx.lineTo(d.x2, d.y2);
        } else {
            ctx.lineTo(d.x1, d.y2);
            ctx.lineTo(d.x2, d.y2);
        }
        ctx.stroke();
        ctx.restore();
    }

    // 6. Componentes IEC con rótulo configurable
    if (typeof IEC_CATALOGO !== 'undefined') {
        const themeColors = {
            stroke: isLight ? '#0f172a' : '#e4e6eb',
            text: isLight ? '#0f172a' : '#e4e6eb'
        };

        estadoSim.components.forEach(comp => {
            const def = IEC_CATALOGO[comp.type];
            if (!def) return;
            const isSel = estadoSim.selected?.kind === 'COMP' && estadoSim.selected?.id === comp.id;
            const isUnlockedMove = isSel && (
                Boolean(estadoSim.draggingComp && estadoSim.draggingComp.id === comp.id) ||
                Boolean(estadoSim.touchHoldCandidate?.readyToDrag && estadoSim.touchHoldCandidate?.target?.comp?.id === comp.id)
            );
            const bounds = obtenerLimitesComponente(comp);

            ctx.save();
            ctx.translate(comp.x, comp.y);
            ctx.rotate(((comp.rot || 0) * Math.PI) / 180);
            ctx.lineWidth = 2.1;
            def.draw(ctx, comp, themeColors, estadoSim.simulating ? estadoSim.live : null);
            ctx.restore();

            if (isSel) {
                ctx.save();
                if (isUnlockedMove) {
                    ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
                    ctx.fillRect(
                        bounds.minX - 5,
                        bounds.minY - 5,
                        (bounds.maxX - bounds.minX) + 10,
                        (bounds.maxY - bounds.minY) + 10
                    );
                    ctx.strokeStyle = '#06b6d4';
                    ctx.lineWidth = 2;
                } else {
                    ctx.strokeStyle = 'rgba(35, 116, 225, 0.85)';
                    ctx.setLineDash([4, 3]);
                    ctx.lineWidth = 1.6;
                }
                ctx.strokeRect(
                    bounds.minX - 4,
                    bounds.minY - 4,
                    (bounds.maxX - bounds.minX) + 8,
                    (bounds.maxY - bounds.minY) + 8
                );
                ctx.restore();
            }

                        if (comp.tag) {
                const esMotor = comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B';
                const esTimer = comp.type === 'BOBINA_TON' || comp.type === 'BOBINA_TOF' || comp.type === 'TEMPORIZADOR_MULTI';
                const esConfigurableCanvas = comp.type === 'CONTACTOR_3P' || comp.type === 'RELE_TERMICO_3P' || esMotor || comp.type === 'BOBINA_KM' || esTimer;
                const mostrarNombre = esConfigurableCanvas
                    ? (comp.showTagOnCanvas !== false)
                    : true;
                const mostrarDetalles = esConfigurableCanvas
                    ? Boolean(comp.showDetailsOnCanvas)
                    : true;

                let subInfo = '';
                if (mostrarDetalles) {
                    if (def.isConverter || def.isTransformer) {
                        subInfo = `${comp.voltageIn ?? def.defaultVoltageIn}→${comp.voltageOut ?? def.defaultVoltageOut}V`;
                    } else if (comp.type === 'CONTACTOR_3P') {
                        const pType = comp.powerCurrentType || 'AC';
                        const ratedI = comp.ratedCurrent ?? 18;
                        const bType = comp.coilCurrentType || 'AC';
                        const bVolt = comp.coilVoltage ?? 220;
                        const na = comp.auxNA ?? 1;
                        const nc = comp.auxNC ?? 1;
                        subInfo = `${pType} ${ratedI}A • Bob:${bVolt}V ${bType} • ${na}NA+${nc}NC`;
                    } else if (comp.type === 'RELE_TERMICO_3P') {
                        const ir = comp.settingIr ?? 12;
                        const cl = comp.tripClass || '10A';
                        const rst = comp.resetMode === 'AUTO' ? 'Auto' : 'Man';
                        subInfo = `Ir:${ir}A • Cl.${cl} • ${rst}`;
                    } else if (esMotor) {
                        const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                            ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw).texto
                            : `${comp.powerKw || 2.2}kW`;
                        const tens = typeof obtenerTensionesMotor === 'function'
                            ? obtenerTensionesMotor(comp).label
                            : `${comp.nominalVoltage || 380}V`;
                        const rpm = typeof calcularRpmNominalMotor === 'function'
                            ? calcularRpmNominalMotor(comp).rpmNominal
                            : 1445;
                        const inVal = typeof calcularCorrienteNominalMotor === 'function'
                            ? calcularCorrienteNominalMotor(comp)
                            : 4.8;
                        subInfo = `${pot} • ${tens} • ${rpm}RPM • ${inVal}A`;
                    } else if (comp.type === 'BOBINA_KM') {
                        const bVolt = comp.coilVoltage ?? 220;
                        const bType = comp.coilCurrentType === 'AC_DC' ? 'AC/DC' : (comp.coilCurrentType || 'AC');
                        const mapTech = { STD_ACDC: 'Estándar', LOW_CONS: 'Bajo Cons.', ELEC_WIDE: 'Electrónica', LATCHING: 'Biestable' };
                        subInfo = `${bVolt}V ${bType} • ${mapTech[comp.coilTech || 'STD_ACDC'] || 'Estándar'}`;
                    } else if (esTimer) {
                        const modo = comp.timerMode || (comp.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
                        const seg = ((comp.delayMs ?? 3000) / 1000).toFixed(1);
                        const bVolt = comp.coilVoltage ?? 220;
                        const bType = comp.coilCurrentType === 'AC_DC' ? 'AC/DC' : (comp.coilCurrentType || 'AC');
                        subInfo = `${modo} • ${seg}s • ${bVolt}V ${bType}`;
                    }
                }

                if (mostrarNombre || subInfo) {
                    ctx.save();
                    ctx.font = 'bold 11px sans-serif';
                    if (bounds.esHoriz) {
                        const cx = (bounds.minX + bounds.maxX) / 2;
                        const ty = bounds.minY - 8;
                        const fullTxt = (mostrarNombre && subInfo)
                            ? `${comp.tag} (${subInfo})`
                            : (mostrarNombre ? comp.tag : subInfo);
                        const tw = ctx.measureText(fullTxt).width + 8;
                        ctx.fillStyle = isLight ? 'rgba(240, 242, 245, 0.92)' : 'rgba(24, 25, 26, 0.92)';
                        ctx.fillRect(cx - tw / 2, ty - 10, tw, 13);
                        ctx.fillStyle = isSel ? '#2374E1' : themeColors.text;
                        ctx.textAlign = 'center';
                        ctx.fillText(fullTxt, cx, ty);
                    } else {
                        ctx.fillStyle = isSel ? '#2374E1' : themeColors.text;
                        ctx.textAlign = 'left';
                        if (mostrarNombre) {
                            ctx.fillText(comp.tag, bounds.maxX + 6, subInfo ? comp.y - 1 : comp.y + 4);
                        }
                        if (subInfo) {
                            ctx.font = 'bold 9px sans-serif';
                            ctx.fillStyle = '#06b6d4';
                            ctx.fillText(subInfo, bounds.maxX + 6, mostrarNombre ? comp.y + 11 : comp.y + 4);
                        }
                    }
                    ctx.restore();
                }
                        }
            

            if (!estadoSim.simulating) {
                getWorldPins(comp).forEach(p => {
                    ctx.fillStyle = '#2374E1';
                    ctx.beginPath();
                    ctx.arc(p.wx, p.wy, 2.8, 0, Math.PI * 2);
                    ctx.fill();
                });
            }
        });
    }

    if (!estadoSim.simulating && (estadoSim.tool === 'WIRE' || estadoSim.tool === 'PLACE')) {
        ctx.strokeStyle = '#2374E1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(estadoSim.mouseGrid.x, estadoSim.mouseGrid.y, 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
        }
                         
    

function ajustarAuxiliarContactor(id, tipo, delta) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'CONTACTOR_3P') return;

    guardarSnapshotUndo();
    const maxAux = Number(comp.maxAuxContacts ?? 6);
    let na = Number(comp.auxNA ?? 1);
    let nc = Number(comp.auxNC ?? 1);

    if (tipo === 'NA') {
        na = Math.max(0, Math.min(maxAux - nc, na + delta));
        comp.auxNA = na;
    } else if (tipo === 'NC') {
        nc = Math.max(0, Math.min(maxAux - na, nc + delta));
        comp.auxNC = nc;
    }

    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function cambiarTopeAuxiliaresContactor(id, nuevoMax) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'CONTACTOR_3P') return;

    guardarSnapshotUndo();
    const tope = Math.max(2, Math.min(8, Number(nuevoMax) || 6));
    comp.maxAuxContacts = tope;

    let na = Number(comp.auxNA ?? 1);
    let nc = Number(comp.auxNC ?? 1);
    if (na + nc > tope) {
        if (nc > 0 && na + nc > tope) {
            nc = Math.max(0, tope - na);
            comp.auxNC = nc;
        }
        if (na + nc > tope) {
            na = Math.max(0, tope - nc);
            comp.auxNA = na;
        }
    }

    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function toggleOpcionContactor(id, prop) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'CONTACTOR_3P') return;

    guardarSnapshotUndo();
    comp[prop] = !comp[prop];
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

// ==========================================================================
// 7. INSPECTOR DE PROPIEDADES (SELECTORES DE VOLTAJE CA/CD + TRAFOS)
// ==========================================================================
function toggleSeccionContactor(seccion) {
    estadoSim.contactorAccordionTab = (estadoSim.contactorAccordionTab === seccion) ? null : seccion;
    actualizarInspector();
}

function aplicarPresetContactor(id, presetKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'CONTACTOR_3P') return;

    const presets = {
        AC3_220AC: { powerCurrentType: 'AC', powerVoltageMax: 400, ratedCurrent: 18, utilCategory: 'AC-3', coilCurrentType: 'AC', coilVoltage: 220, auxNA: 1, auxNC: 1, auxCurrentType: 'AC_DC', auxVoltageMax: 250 },
        AC3_24DC:  { powerCurrentType: 'AC', powerVoltageMax: 400, ratedCurrent: 18, utilCategory: 'AC-3', coilCurrentType: 'DC', coilVoltage: 24,  auxNA: 1, auxNC: 1, auxCurrentType: 'AC_DC', auxVoltageMax: 250 },
        AC3_24AC:  { powerCurrentType: 'AC', powerVoltageMax: 400, ratedCurrent: 18, utilCategory: 'AC-3', coilCurrentType: 'AC', coilVoltage: 24,  auxNA: 1, auxNC: 1, auxCurrentType: 'AC_DC', auxVoltageMax: 250 },
        AC1_220AC: { powerCurrentType: 'AC', powerVoltageMax: 400, ratedCurrent: 25, utilCategory: 'AC-1', coilCurrentType: 'AC', coilVoltage: 220, auxNA: 2, auxNC: 0, auxCurrentType: 'AC_DC', auxVoltageMax: 250 }
    };

    const p = presets[presetKey];
    if (!p) return;

    guardarSnapshotUndo();
    Object.assign(comp, p);
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
    mostrarToastSim('Contactor Configurado', `Preset aplicado en ${comp.tag}`);
}

function toggleSeccionReleTermico(seccion) {
    estadoSim.releTermicoAccordionTab = (estadoSim.releTermicoAccordionTab === seccion) ? null : seccion;
    actualizarInspector();
}

function aplicarPresetReleTermico(id, presetKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    const presets = {
        M55_10A:  { relayTech: 'BIMETAL_DIF', rangeMin: 9,  rangeMax: 13, settingIr: 11, simLoadCurrent: 9.5,  tripClass: '10A', phaseLossSens: true,  resetMode: 'MANUAL', powerCurrentType: 'AC', powerVoltageMax: 690, auxConfig: 'NC_NA' },
        M75_10A:  { relayTech: 'BIMETAL_DIF', rangeMin: 12, rangeMax: 18, settingIr: 15, simLoadCurrent: 13.0, tripClass: '10A', phaseLossSens: true,  resetMode: 'MANUAL', powerCurrentType: 'AC', powerVoltageMax: 690, auxConfig: 'NC_NA' },
        PES_CL20: { relayTech: 'BIMETAL_DIF', rangeMin: 17, rangeMax: 25, settingIr: 21, simLoadCurrent: 18.0, tripClass: '20',  phaseLossSens: true,  resetMode: 'MANUAL', powerCurrentType: 'AC', powerVoltageMax: 690, auxConfig: 'NC_NA' },
        AUTO_CL10:{ relayTech: 'ELECTRONICO', rangeMin: 4,  rangeMax: 6,  settingIr: 5,  simLoadCurrent: 4.2,  tripClass: '10',  phaseLossSens: true,  resetMode: 'AUTO',   autoResetSec: 5, powerCurrentType: 'AC', powerVoltageMax: 690, auxConfig: 'NC_NA' }
    };

    const p = presets[presetKey];
    if (!p) return;

    guardarSnapshotUndo();
    Object.assign(comp, p);
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
    mostrarToastSim('Relé Térmico Configurado', `Preset aplicado en ${comp.tag}`);
}

function cambiarRangoReleTermico(id, minVal, maxVal) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    guardarSnapshotUndo();
    const rMin = Number(minVal);
    const rMax = Number(maxVal);
    comp.rangeMin = rMin;
    comp.rangeMax = rMax;

    const actualIr = Number(comp.settingIr ?? rMin);
    if (actualIr < rMin || actualIr > rMax) {
        comp.settingIr = Number(((rMin + rMax) / 2).toFixed(1));
    }
    comp.simLoadCurrent = Number((comp.settingIr * 0.88).toFixed(1));

    guardarEstadoLocalSim();
    actualizarInspector();
}

function ajustarCorrienteIrRele(id, nuevoIr, desdeInput = false) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    const rMin = Number(comp.rangeMin ?? 9);
    const rMax = Number(comp.rangeMax ?? 13);
    const valClamped = Math.max(rMin, Math.min(rMax, Number(Number(nuevoIr).toFixed(1))));
    comp.settingIr = valClamped;

    guardarEstadoLocalSim();
    if (!desdeInput) actualizarInspector();
}

function setCargaSimuladaRele(id, factorIr) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    const ir = Number(comp.settingIr ?? 12);
    comp.simLoadCurrent = Number((ir * factorIr).toFixed(1));
    guardarEstadoLocalSim();
    actualizarInspector();
}

function toggleOpcionReleTermico(id, prop) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    guardarSnapshotUndo();
    comp[prop] = !comp[prop];
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function dispararORearmarReleManual(id) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'RELE_TERMICO_3P') return;

    comp.closed = comp.closed === false ? true : false;
    if (estadoSim.live && estadoSim.live.thermalHeat) {
        estadoSim.live.thermalHeat[comp.id] = comp.closed ? 0 : 100;
    }
    if (estadoSim.simulating) {
        registrarEventoCascada(`Relé ${comp.tag} → ${comp.closed ? 'REARMADO (OK)' : 'DISPARO TEST'}`);
        actualizarControlesRapidosMovil();
    }
    guardarEstadoLocalSim();
    actualizarInspector();
}
    
function esComponenteMotor(comp) {
    return Boolean(comp && (comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B'));
}

function toggleSeccionMotor(seccion) {
    estadoSim.motorAccordionTab = (estadoSim.motorAccordionTab === seccion) ? null : seccion;
    actualizarInspector();
}

function aplicarPresetMotor(id, presetKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    const presets = {
        M3F_075_4P: { powerKw: 0.75, nominalVoltage: 380, frequency: 50, poles: 4, slipPct: 4.5, cosPhi: 0.80, efficiencyClass: 'IE3', internalConn: 'Y', startCurrentMult: 6.0, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M3F_22_4P:  { powerKw: 2.2,  nominalVoltage: 380, frequency: 50, poles: 4, slipPct: 3.5, cosPhi: 0.84, efficiencyClass: 'IE3', internalConn: 'Y', startCurrentMult: 6.5, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M3F_55_4P:  { powerKw: 5.5,  nominalVoltage: 380, frequency: 50, poles: 4, slipPct: 3.0, cosPhi: 0.86, efficiencyClass: 'IE3', internalConn: 'D', startCurrentMult: 7.0, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M3F_75_2P:  { powerKw: 7.5,  nominalVoltage: 380, frequency: 50, poles: 2, slipPct: 2.5, cosPhi: 0.88, efficiencyClass: 'IE3', internalConn: 'D', startCurrentMult: 7.5, dutyType: 'S1', insulationClass: 'F', mounting: 'B35', ipRating: 'IP55', cooling: 'IC411' },

        M6B_40_YD:  { powerKw: 4.0,  dualVoltage: '380/660', frequency: 50, poles: 4, slipPct: 3.2, cosPhi: 0.85, efficiencyClass: 'IE3', terminalBridge: 'EXTERNO', startCurrentMult: 6.8, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M6B_75_YD:  { powerKw: 7.5,  dualVoltage: '380/660', frequency: 50, poles: 4, slipPct: 2.8, cosPhi: 0.86, efficiencyClass: 'IE3', terminalBridge: 'EXTERNO', startCurrentMult: 7.2, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M6B_11_YD:  { powerKw: 11.0, dualVoltage: '380/660', frequency: 50, poles: 4, slipPct: 2.5, cosPhi: 0.87, efficiencyClass: 'IE3', terminalBridge: 'EXTERNO', startCurrentMult: 7.5, dutyType: 'S1', insulationClass: 'F', mounting: 'B35', ipRating: 'IP55', cooling: 'IC411' },
        M6B_22_220: { powerKw: 2.2,  dualVoltage: '220/380', frequency: 50, poles: 4, slipPct: 3.5, cosPhi: 0.84, efficiencyClass: 'IE3', terminalBridge: 'PUENTE_Y', startCurrentMult: 6.5, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },

        M1F_055_2P: { powerKw: 0.55, nominalVoltage: 220, frequency: 50, poles: 2, slipPct: 4.5, cosPhi: 0.82, efficiencyClass: 'IE2', startType1F: 'PSC',  startCurrentMult: 4.8, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP54', cooling: 'IC411' },
        M1F_11_4P:  { powerKw: 1.1,  nominalVoltage: 220, frequency: 50, poles: 4, slipPct: 4.0, cosPhi: 0.85, efficiencyClass: 'IE2', startType1F: 'PSC',  startCurrentMult: 5.5, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M1F_15_2P:  { powerKw: 1.5,  nominalVoltage: 220, frequency: 50, poles: 2, slipPct: 3.8, cosPhi: 0.87, efficiencyClass: 'IE2', startType1F: 'CSIR', startCurrentMult: 6.0, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' },
        M1F_22_2P:  { powerKw: 2.2,  nominalVoltage: 220, frequency: 50, poles: 2, slipPct: 3.5, cosPhi: 0.88, efficiencyClass: 'IE3', startType1F: 'CSR',  startCurrentMult: 6.2, dutyType: 'S1', insulationClass: 'F', mounting: 'B3', ipRating: 'IP55', cooling: 'IC411' }
    };

    const p = presets[presetKey];
    if (!p) return;

    guardarSnapshotUndo();
    Object.assign(comp, p);
    comp.manualRatedCurrent = false;
    if (typeof calcularCorrienteNominalMotor === 'function') {
        comp.ratedCurrent = calcularCorrienteNominalMotor(comp);
    }
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
    mostrarToastSim('Motor Configurado', `Placa aplicada en ${comp.tag}`);
}

function cambiarPotenciaMotor(id, kwVal) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    guardarSnapshotUndo();
    comp.powerKw = Number(kwVal);
    comp.manualRatedCurrent = false;
    if (typeof calcularCorrienteNominalMotor === 'function') {
        comp.ratedCurrent = calcularCorrienteNominalMotor(comp);
    }
    guardarEstadoLocalSim();
    actualizarInspector();
}

function cambiarTensionMotor(id, val) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    guardarSnapshotUndo();
    if (comp.type === 'MOTOR_3F_6B') {
        comp.dualVoltage = String(val);
    } else {
        comp.nominalVoltage = Number(val);
    }
    comp.manualRatedCurrent = false;
    if (typeof calcularCorrienteNominalMotor === 'function') {
        comp.ratedCurrent = calcularCorrienteNominalMotor(comp);
    }
    guardarEstadoLocalSim();
    actualizarInspector();
}

function cambiarPolosMotor(id, polesVal) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    guardarSnapshotUndo();
    comp.poles = Number(polesVal);
    guardarEstadoLocalSim();
    actualizarInspector();
}

function ajustarCargaMecanicaMotor(id, loadPct, desdeInput = false) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    const clamped = Math.max(0, Math.min(250, Number(loadPct) || 0));
    comp.mechanicalLoadPct = clamped;
    guardarEstadoLocalSim();
    if (!desdeInput) actualizarInspector();
}

function toggleOpcionMotor(id, prop) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    guardarSnapshotUndo();
    comp[prop] = !comp[prop];
    if (prop === 'manualRatedCurrent' && !comp.manualRatedCurrent && typeof calcularCorrienteNominalMotor === 'function') {
        comp.ratedCurrent = calcularCorrienteNominalMotor(comp);
    }
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function rearmarSondaMotor(id) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteMotor(comp)) return;

    if (estadoSim.live && estadoSim.live.motorTrippedTags) {
        if (estadoSim.live.motorTrippedTags.has(comp.id)) {
            estadoSim.live.motorTrippedTags.delete(comp.id);
            estadoSim.live.motorHeat[comp.id] = 0;
            if (estadoSim.simulating) registrarEventoCascada(`Motor ${comp.tag} → SONDA TÉRMICA REARMADA`);
        } else {
            estadoSim.live.motorTrippedTags.add(comp.id);
            estadoSim.live.motorHeat[comp.id] = 100;
            if (estadoSim.simulating) registrarEventoCascada(`Motor ${comp.tag} → TEST DISPARO SONDA`);
        }
    }
    actualizarInspector();
}

function esComponenteTimer(comp) {
    return Boolean(comp && (comp.type === 'BOBINA_TON' || comp.type === 'BOBINA_TOF' || comp.type === 'TEMPORIZADOR_MULTI'));
}

function toggleSeccionBobina(seccion) {
    estadoSim.bobinaAccordionTab = (estadoSim.bobinaAccordionTab === seccion) ? null : seccion;
    actualizarInspector();
}

function aplicarPresetBobina(id, presetKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'BOBINA_KM') return;

    const presets = {
        AC_220:   { coilRole: 'CONTACTOR', coilTech: 'STD_ACDC',  coilCurrentType: 'AC',    coilVoltage: 220, coilTerminals: '2_BORNES', pickupPct: 80, dropoutPct: 35, pullInMs: 40, holdingVaW: 7.5, suppressorType: 'NINGUNO', coilFaultMode: 'OK' },
        DC_24:    { coilRole: 'CONTACTOR', coilTech: 'LOW_CONS',  coilCurrentType: 'DC',    coilVoltage: 24,  coilTerminals: '2_BORNES', pickupPct: 80, dropoutPct: 20, pullInMs: 35, holdingVaW: 2.4, suppressorType: 'DIODO',   coilFaultMode: 'OK' },
        AC_24:    { coilRole: 'CONTACTOR', coilTech: 'STD_ACDC',  coilCurrentType: 'AC',    coilVoltage: 24,  coilTerminals: '2_BORNES', pickupPct: 80, dropoutPct: 35, pullInMs: 40, holdingVaW: 7.5, suppressorType: 'RC',      coilFaultMode: 'OK' },
        ACDC_110: { coilRole: 'RELE_AUX',  coilTech: 'ELEC_WIDE', coilCurrentType: 'AC_DC', coilVoltage: 110, coilTerminals: '2_BORNES', pickupPct: 75, dropoutPct: 25, pullInMs: 25, holdingVaW: 3.0, suppressorType: 'VARISTOR',coilFaultMode: 'OK' }
    };

    const p = presets[presetKey];
    if (!p) return;

    guardarSnapshotUndo();
    Object.assign(comp, p);
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
    mostrarToastSim('Bobina Configurada', `Preset aplicado en ${comp.tag}`);
}

function toggleOpcionBobina(id, prop) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp || comp.type !== 'BOBINA_KM') return;

    guardarSnapshotUndo();
    comp[prop] = !comp[prop];
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function toggleSeccionTimer(seccion) {
    estadoSim.timerAccordionTab = (estadoSim.timerAccordionTab === seccion) ? null : seccion;
    actualizarInspector();
}

function aplicarPresetTimer(id, presetKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteTimer(comp)) return;

    const presets = {
        TON_3S:   { timerMode: 'TON',        timerTech: 'ELECTRONICO', timeScale: '0.1_30S', delayMs: 3000, offDelayMs: 3000, transitionMs: 50, resetBehavior: 'INSTANT', coilCurrentType: 'AC',    coilVoltage: 220 },
        TOF_5S:   { timerMode: 'TOF',        timerTech: 'ELECTRONICO', timeScale: '0.1_30S', delayMs: 5000, offDelayMs: 5000, transitionMs: 50, resetBehavior: 'INSTANT', coilCurrentType: 'AC',    coilVoltage: 220 },
        YD_4S:    { timerMode: 'STAR_DELTA', timerTech: 'ELECTRONICO', timeScale: '0.1_30S', delayMs: 4000, offDelayMs: 2000, transitionMs: 50, resetBehavior: 'INSTANT', coilCurrentType: 'AC_DC', coilVoltage: 220 },
        FLASH_1S: { timerMode: 'FLASH',      timerTech: 'ELECTRONICO', timeScale: '0.1_3S',  delayMs: 1000, offDelayMs: 1000, transitionMs: 50, resetBehavior: 'INSTANT', coilCurrentType: 'DC',    coilVoltage: 24  }
    };

    const p = presets[presetKey];
    if (!p) return;

    guardarSnapshotUndo();
    Object.assign(comp, p);
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
    mostrarToastSim('Temporizador Configurado', `Preset aplicado en ${comp.tag}`);
}

function cambiarEscalaTimer(id, scaleKey) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteTimer(comp)) return;

    const rangos = {
        '0.1_3S':  { min: 100,   max: 3000   },
        '0.1_30S': { min: 100,   max: 30000  },
        '1_60S':   { min: 1000,  max: 60000  },
        '10_180S': { min: 10000, max: 180000 },
        '1_60M':   { min: 60000, max: 3600000}
    };
    const r = rangos[scaleKey] || rangos['0.1_30S'];

    guardarSnapshotUndo();
    comp.timeScale = scaleKey;
    comp.delayMs = Math.max(r.min, Math.min(r.max, Number(comp.delayMs ?? 3000)));
    comp.offDelayMs = Math.max(r.min, Math.min(r.max, Number(comp.offDelayMs ?? 3000)));
    guardarEstadoLocalSim();
    actualizarInspector();
}

function ajustarTiempoTimer(id, prop, nuevoSeg, desdeInput = false) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteTimer(comp)) return;

    const ms = Math.max(100, Math.min(3600000, Math.round((Number(nuevoSeg) || 0.1) * 1000)));
    comp[prop] = ms;
    guardarEstadoLocalSim();
    if (!desdeInput) actualizarInspector();
}

function toggleOpcionTimer(id, prop) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteTimer(comp)) return;

    guardarSnapshotUndo();
    comp[prop] = !comp[prop];
    normalizarEmpalmesCables();
    guardarEstadoLocalSim();
    actualizarInspector();
}

function resetearTimerEnVivo(id) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!esComponenteTimer(comp)) return;

    if (estadoSim.live) {
        if (estadoSim.live.timers) delete estadoSim.live.timers[comp.id];
        if (estadoSim.live.timerProgress) estadoSim.live.timerProgress[comp.id] = 0;
        if (estadoSim.live.timerVisualInfo) delete estadoSim.live.timerVisualInfo[comp.id];
        if (estadoSim.live.energizedTags) estadoSim.live.energizedTags.delete(comp.tag);
        if (estadoSim.simulating) registrarEventoCascada(`Temporizador ${comp.tag} → RESET MANUAL`);
    }
    actualizarInspector();
}
    

function actualizarInspector() {
    const html = generarHtmlInspector();
    const box = document.getElementById('inspectorContenido');
    const mobBox = document.getElementById('inspectorMovilContenido');
    if (box) box.innerHTML = html;
    if (mobBox) mobBox.innerHTML = html;

    const kind = estadoSim.selected?.kind;
    const hasSel = Boolean(estadoSim.selected) && !estadoSim.simulating;
    const isComp = kind === 'COMP';
    const isCross = kind === 'CROSSING';

    document.getElementById('btnMobProps')?.classList.toggle('oculto', !hasSel || isCross);
    document.getElementById('btnMobDelete')?.classList.toggle('oculto', !hasSel || isCross);
    document.getElementById('btnMobRotate')?.classList.toggle('oculto', !isComp);

    const btnJunc = document.getElementById('btnMobToggleJunction');
    const lblJunc = document.getElementById('lblMobJunction');
    if (btnJunc && lblJunc) {
        btnJunc.classList.toggle('oculto', !isCross || estadoSim.simulating);
        if (isCross) {
            lblJunc.textContent = estadoSim.selected.spliced ? 'Separar Cruce' : 'Empalmar';
        }
    }
}

function abrirModalInspectorMovil() {
    if (!estadoSim.selected) return;
    actualizarInspector();
    document.getElementById('modalInspectorMovil')?.classList.remove('oculto');
}

function renderSelectorVoltajeHtml(comp, prop, valorActual, titulo) {
    const botones = VOLTAJES_RAPIDOS.map(v => `
        <button type="button"
                class="sim-volt-btn ${Number(valorActual) === v ? 'active' : ''}"
                onclick="seleccionarVoltajeComp('${comp.id}', '${prop}', ${v})">
            ${v}V
        </button>
    `).join('');

    return `
        <div>
            <label>${titulo}</label>
            <div class="sim-volt-grid">${botones}</div>
            <div style="display:flex; align-items:center; gap:6px; margin-top:6px;">
                <input type="number" min="1" max="100000" step="any" class="corp-input"
                       value="${valorActual}"
                       placeholder="Voltaje manual"
                       oninput="seleccionarVoltajeComp('${comp.id}', '${prop}', parseFloat(this.value) || 0, true)">
                <span style="font-size:0.78rem; font-weight:700; color:var(--ngc-text-faded);">V</span>
            </div>
        </div>
    `;
}

function seleccionarVoltajeComp(id, prop, val, desdeInputManual = false) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (!comp) return;
    comp[prop] = val;

    // Si es fuente de alimentación y conserva etiqueta estándar, actualizarla automáticamente
    if (prop === 'voltage' && val > 0) {
        if (comp.type === 'ALIM_1F_PE' && /^RED\s+\d+V$/i.test(comp.tag)) {
            comp.tag = `RED ${val}V`;
        } else if (comp.type === 'ALIM_3F_PE' && /^RED\s+\d+V$/i.test(comp.tag)) {
            comp.tag = `RED ${val}V`;
        } else if (comp.type === 'ALIM_DC' && /^DC\s+\d+V$/i.test(comp.tag)) {
            comp.tag = `DC ${val}V`;
        }
    }

    guardarEstadoLocalSim();
    if (!desdeInputManual) {
        actualizarInspector();
    } else {
        document.querySelectorAll('.sim-volt-btn').forEach(btn => {
            btn.classList.toggle('active', btn.textContent.trim() === `${val}V`);
        });
    }
}

function generarHtmlInspector() {
    if (!estadoSim.selected) {
        return `<p class="sim-empty-hint">Seleccioná un componente, cable o cruce en el esquema para editar su etiqueta, tensión, color, sección o tipo de empalme.</p>`;
    }

    if (estadoSim.selected.kind === 'CROSSING') {
        const isSpl = estadoSim.selected.spliced;
        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">Intersección de Conductores</strong>
                <p class="sim-empty-hint">
                    Estado actual: <b>${isSpl ? 'EMPALME (Conectados)' : 'CRUCE SIN TOCARSE (Aislados)'}</b>
                </p>
                <button type="button" class="corp-btn primary-action" style="padding: 9px; font-size: 0.78rem;" onclick="alternarEmpalmeSeleccionado()">
                    <i class="fa-solid fa-circle-nodes"></i> ${isSpl ? 'Convertir en Cruce sin tocarse' : 'Convertir en Empalme'}
                </button>
            </div>`;
    }

    if (estadoSim.selected.kind === 'WIRE') {
        const w = estadoSim.wires.find(wire => wire.id === estadoSim.selected.id);
        if (!w) return '';

        const tramosEmpalmados = obtenerTramosEmpalmados(w.id);
        const cantEmpalme = tramosEmpalmados.length;
        const seccionObj = SECCIONES_CABLE.find(s => s.val === (w.section || '1.5')) || SECCIONES_CABLE[0];

        const coloresBase = [
            { k: 'AUTO', col: '#64748b', txt: 'A',  title: 'Automático' },
            { k: 'L1',   col: '#ef4444', txt: 'L1', title: 'Fase L1 / Positivo +' },
            { k: 'L2',   col: '#f59e0b', txt: 'L2', title: 'Fase L2' },
            { k: 'L3',   col: '#8b5cf6', txt: 'L3', title: 'Fase L3' },
            { k: 'N',    col: '#3b82f6', txt: 'N',  title: 'Neutro N / Negativo -' },
            { k: 'PE',   col: '#22c55e', txt: 'PE', title: 'Tierra PE' },
            { k: 'CTRL', col: '#f97316', txt: 'M',  title: 'Mando / Retorno' }
        ];

        const swatchesFijos = coloresBase.map(s => `
            <button type="button" class="sim-swatch-btn ${(w.wireType || 'AUTO') === s.k ? 'active' : ''}"
                    style="background:${s.col};" title="${s.title}"
                    onclick="aplicarColorWire('${w.id}', '${s.k}')">${s.txt}</button>
        `).join('');

        const swatchesOpcionales = ['CUSTOM1', 'CUSTOM2'].map((slot, idx) => {
            const hex = estadoSim.customWireColors[slot];
            const activo = w.wireType === slot;
            const enBlanco = !hex;
            return `
                <button type="button"
                        class="sim-swatch-btn ${enBlanco ? 'is-blank' : ''} ${activo ? 'active' : ''}"
                        style="${enBlanco ? '' : `background:${hex};`}"
                        title="${enBlanco ? `Color opcional ${idx + 1} (tocar para configurar)` : `Color opcional ${idx + 1} (${hex})`}"
                        onclick="aplicarColorWire('${w.id}', '${slot}')">
                    ${enBlanco ? '+' : `O${idx + 1}`}
                </button>
            `;
        }).join('');

        const slotEdit = estadoSim.editingCustomSlot;
        const hexEditActual = slotEdit ? (estadoSim.customWireColors[slotEdit] || '#78350f') : '#78350f';
        const tonosSugeridos = [
            { hex: '#78350f', nombre: 'Marrón' },
            { hex: '#1e293b', nombre: 'Negro' },
            { hex: '#06b6d4', nombre: 'Celeste' },
            { hex: '#f8fafc', nombre: 'Blanco' },
            { hex: '#ec4899', nombre: 'Rosa' },
            { hex: '#eab308', nombre: 'Amarillo' },
            { hex: '#991b1b', nombre: 'Bordó' },
            { hex: '#6b7280', nombre: 'Gris' }
        ];

        const panelConfigCustomHtml = slotEdit ? `
            <div class="sim-custom-color-panel">
                <div class="sim-custom-color-head">
                    <span>Configurar ${slotEdit === 'CUSTOM1' ? 'Opcional 1' : 'Opcional 2'}</span>
                    <button type="button" class="sim-mini-link" onclick="cerrarEditorColorOpcional()">Listo</button>
                </div>
                <div class="sim-custom-presets">
                    ${tonosSugeridos.map(t => `
                        <button type="button" class="sim-preset-dot ${hexEditActual.toLowerCase() === t.hex ? 'active' : ''}"
                                style="background:${t.hex};" title="${t.nombre}"
                                onclick="configurarColorOpcionalWire('${slotEdit}', '${t.hex}')"></button>
                    `).join('')}
                </div>
                <div class="sim-custom-picker-row">
                    <label class="sim-color-wheel-btn">
                        <input type="color" value="${hexEditActual}"
                               onchange="configurarColorOpcionalWire('${slotEdit}', this.value)">
                        <i class="fa-solid fa-eye-dropper"></i> Otro tono
                    </label>
                    <button type="button" class="sim-mini-link danger" onclick="configurarColorOpcionalWire('${slotEdit}', '')">
                        Dejar en blanco
                    </button>
                </div>
            </div>
        ` : '';

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">Conductor / Tramo Seleccionado</strong>
                <div>
                    <label>Referencia / Identificación del Cable (ej. L1, +24V, A1)</label>
                    <input type="text" class="corp-input" value="${w.label || ''}" placeholder="Sin etiqueta"
                           oninput="editarPropWire('${w.id}', 'label', this.value.toUpperCase())">
                </div>
                <div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px;">
                        <label style="margin:0;">Color / Función del Conductor</label>
                        <button type="button" class="sim-mini-link" onclick="alternarEditorColorOpcional()">
                            <i class="fa-solid fa-palette"></i> Opcionales
                        </button>
                    </div>
                    <div class="sim-color-swatches">
                        ${swatchesFijos}
                        ${swatchesOpcionales}
                    </div>
                    ${panelConfigCustomHtml}
                    <div class="sim-splice-scope-row">
                        <button type="button"
                                class="sim-scope-btn ${!estadoSim.pintarCableEmpalmado ? 'active' : ''}"
                                onclick="setModoPintadoEmpalme(false)">
                            Solo este tramo
                        </button>
                        <button type="button"
                                class="sim-scope-btn ${estadoSim.pintarCableEmpalmado ? 'active' : ''}"
                                onclick="setModoPintadoEmpalme(true)">
                            <i class="fa-solid fa-code-merge"></i> Cable empalmado${cantEmpalme > 1 ? ` (${cantEmpalme})` : ''}
                        </button>
                    </div>
                </div>
                <div>
                    <label>Sección Nominal (mm²)</label>
                    <details id="detWireSection" class="corp-custom-select sim-custom-select">
                        <summary class="corp-input sim-select-summary">
                            <span>${seccionObj.label}</span>
                            <i class="fa-solid fa-chevron-down sim-select-arrow"></i>
                        </summary>
                        <div class="corp-select-list sim-select-options">
                            ${SECCIONES_CABLE.map(sec => `
                                <button type="button"
                                        class="sim-select-opt ${(w.section || '1.5') === sec.val ? 'active' : ''}"
                                        onclick="seleccionarSeccionWire('${w.id}', '${sec.val}')">
                                    <span>${sec.label}</span>
                                    ${(w.section || '1.5') === sec.val ? '<i class="fa-solid fa-check"></i>' : ''}
                                </button>
                            `).join('')}
                        </div>
                    </details>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 4px;">
                    <button type="button" class="corp-btn" style="padding: 8px; font-size: 0.76rem;" onclick="dividirCableSeleccionado()">
                        <i class="fa-solid fa-scissors"></i> Dividir Tramo
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px; font-size: 0.76rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>`;
    }

    if (typeof IEC_CATALOGO === 'undefined') return '';
    const comp = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!comp) return '';
    const def = IEC_CATALOGO[comp.type];

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: BOBINA CONTACTOR / RELÉ (IEC 60947-4-1 / 60947-5-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'BOBINA_KM') {
        const tab = estadoSim.bobinaAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const coilRole = comp.coilRole || 'CONTACTOR';
        const coilTech = comp.coilTech || 'STD_ACDC';
        const coilType = comp.coilCurrentType || 'AC';
        const coilV = Number(comp.coilVoltage ?? 220);
        const coilVAlt = Number(comp.coilVoltageAlt ?? 110);
        const coilFreq = comp.coilFrequency || '50/60';
        const coilTerminals = comp.coilTerminals || '2_BORNES';

        const pickupPct = Number(comp.pickupPct ?? 80);
        const dropoutPct = Number(comp.dropoutPct ?? 35);
        const pullInMs = Number(comp.pullInMs ?? 40);
        const holdingVaW = Number(comp.holdingVaW ?? 7.5);
        const suppressor = comp.suppressorType || 'NINGUNO';
        const faultMode = comp.coilFaultMode || 'OK';
        const syncContactor = comp.syncWithContactor !== false;

        const mapTechShort = {
            STD_ACDC: 'Estándar',
            LOW_CONS: 'Bajo Cons.',
            ELEC_WIDE: 'Electrónica',
            LATCHING: 'Biestable'
        };

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-magnet"></i> ${def.nombre} (IEC 60947)
                </strong>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${coilRole === 'RELE_AUX' ? 'Relé KA' : 'Contactor KM'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KM1, KM2, KA1)</label>
                        <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Función del Órgano de Mando</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilRole === 'CONTACTOR' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilRole', 'CONTACTOR'); actualizarInspector();">
                                Contactor (KM)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilRole === 'RELE_AUX' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilRole', 'RELE_AUX'); actualizarInspector();">
                                Relé Auxiliar (KA)
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KM1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar tensión y tipo en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'AC_220')">220V AC • Estándar</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'DC_24')">24V DC • Rueda Libre</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'AC_24')">24V AC • Red RC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'ACDC_110')">110V AC/DC • Varistor</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'ALIM' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('ALIM')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Alimentación (Uc)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilV}V ${coilType === 'AC_DC' ? 'AC/DC' : coilType} • ${coilTerminals === '3_BORNES' ? 'A1-A2-A3' : 'A1-A2'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'ALIM' ? `
                    <div class="sim-acc-body">
                        <label>Tipo de Corriente de Bobina</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${coilType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Nominal Principal (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${coilV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Bornes de Conexión (Editex Fig. 5.40)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilTerminals === '2_BORNES' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilTerminals', '2_BORNES'); normalizarEmpalmesCables(); actualizarInspector();">
                                2 Bornes (A1-A2)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilTerminals === '3_BORNES' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilTerminals', '3_BORNES'); normalizarEmpalmesCables(); actualizarInspector();">
                                3 Bornes (A1-A2-A3)
                            </button>
                        </div>

                        ${coilTerminals === '3_BORNES' ? `
                        <div class="sim-aux-summary">
                            <b>Bitensión:</b> A1-A2 = <b>${coilVAlt}V</b> | A1-A3 = <b>${coilV}V</b>. Usá solo dos bornes.
                        </div>
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:4px;">
                            <label style="margin:0;">Tensión borne A2 (V)</label>
                            <input type="number" min="12" max="400" step="1" class="corp-input" style="width:84px; padding:5px 8px;"
                                   value="${coilVAlt}"
                                   onchange="editarPropComp('${comp.id}', 'coilVoltageAlt', Math.max(12, parseInt(this.value, 10) || 110)); actualizarInspector();">
                        </div>` : ''}

                        ${coilType !== 'DC' ? `
                        <label style="margin-top:4px;">Frecuencia de Red</label>
                        <div class="sim-pill-row">
                            ${['50/60', '50', '60'].map(f => `
                                <button type="button" class="sim-volt-btn ${coilFreq === f ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilFrequency', '${f}'); actualizarInspector();">
                                    ${f} Hz
                                </button>
                            `).join('')}
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MAG' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('MAG')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-sliders"></i> 3. Circuito Magnético</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${mapTechShort[coilTech]} • ${pullInMs}ms</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MAG' ? `
                    <div class="sim-acc-body">
                        <label>Tecnología del Circuito Magnético</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'coilTech', this.value); actualizarInspector();">
                            <option value="STD_ACDC"  ${coilTech === 'STD_ACDC'  ? 'selected' : ''}>Electromagnética Estándar</option>
                            <option value="LOW_CONS"  ${coilTech === 'LOW_CONS'  ? 'selected' : ''}>Bajo Consumo DC (Interfaz PLC)</option>
                            <option value="ELEC_WIDE" ${coilTech === 'ELEC_WIDE' ? 'selected' : ''}>Electrónica Rango Amplio</option>
                            <option value="LATCHING"  ${coilTech === 'LATCHING'  ? 'selected' : ''}>Enganche Mecánico / Biestable</option>
                        </select>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Umbral Atracción (Cierre)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pickupPct', Math.max(65, ${pickupPct} - 5)); actualizarInspector();">-</button>
                                <strong>${pickupPct}% Uc</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pickupPct', Math.min(90, ${pickupPct} + 5)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Umbral Caída (Apertura)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'dropoutPct', Math.max(10, ${dropoutPct} - 5)); actualizarInspector();">-</button>
                                <strong>${dropoutPct}% Uc</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'dropoutPct', Math.min(65, ${dropoutPct} + 5)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Inercia Mecánica Cierre</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pullInMs', Math.max(15, ${pullInMs} - 10)); actualizarInspector();">-</button>
                                <strong>${pullInMs} ms</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pullInMs', Math.min(120, ${pullInMs} + 10)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-motor-kpi-grid" style="margin-top:4px;">
                            <div class="sim-motor-kpi-item">
                                <span>Tensión Mín. Cierre</span>
                                <strong>${Math.round(coilV * pickupPct / 100)} V</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Consumo Mantenim.</span>
                                <strong>${holdingVaW} ${coilType === 'DC' ? 'W' : 'VA'}</strong>
                            </div>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'PROT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('PROT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-shield-halved"></i> 4. Supresor y Diagnóstico</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${suppressor === 'NINGUNO' ? 'Sin supresor' : suppressor} • ${faultMode === 'OK' ? 'OK' : 'FALLA'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'PROT' ? `
                    <div class="sim-acc-body">
                        <label>Módulo Antiparasitario / Supresor de Picos</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'suppressorType', this.value); actualizarInspector();">
                            <option value="NINGUNO"  ${suppressor === 'NINGUNO'  ? 'selected' : ''}>Ninguno (Sin módulo)</option>
                            <option value="DIODO"    ${suppressor === 'DIODO'    ? 'selected' : ''}>Diodo Rueda Libre (Solo DC)</option>
                            <option value="VARISTOR" ${suppressor === 'VARISTOR' ? 'selected' : ''}>Varistor MOV (AC / DC)</option>
                            <option value="RC"       ${suppressor === 'RC'       ? 'selected' : ''}>Circuito RC (Solo AC)</option>
                            <option value="ZENER"    ${suppressor === 'ZENER'    ? 'selected' : ''}>Diodo Zener Bidireccional</option>
                        </select>

                        <button type="button" class="sim-toggle-row ${syncContactor ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'syncWithContactor')">
                            <span>Vincular tensión con Contactor ${comp.tag || 'KM'}</span>
                            <strong>${syncContactor ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Simulación de Estado / Falla de Bobina</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${faultMode === 'OK' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'OK'); actualizarInspector();">
                                Operativa
                            </button>
                            <button type="button" class="sim-volt-btn ${faultMode === 'OPEN' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'OPEN'); actualizarInspector();">
                                Cortada (Abierta)
                            </button>
                            <button type="button" class="sim-volt-btn ${faultMode === 'SHORT' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'SHORT'); actualizarInspector();">
                                Cortocircuito
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: TEMPORIZADORES (TON, TOF, MULTIFUNCIÓN, Y-Δ)
    // ----------------------------------------------------------------------
    if (esComponenteTimer(comp)) {
        const tab = estadoSim.timerAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const modo = comp.timerMode || (comp.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
        const tech = comp.timerTech || 'ELECTRONICO';
        const scale = comp.timeScale || '0.1_30S';
        const resetBeh = comp.resetBehavior || 'INSTANT';

        const segOn = Number(((comp.delayMs ?? 3000) / 1000).toFixed(1));
        const segOff = Number(((comp.offDelayMs ?? 3000) / 1000).toFixed(1));
        const transMs = Number(comp.transitionMs ?? 50);

        const coilType = comp.coilCurrentType || 'AC';
        const coilV = Number(comp.coilVoltage ?? 220);
        const contactCfg = comp.timerContactConfig || '1NA_1NC';
        const auxMaxV = Number(comp.auxVoltageMax ?? 250);
        const showPins = Boolean(comp.showTimerPins);

        const mapEscalas = {
            '0.1_3S':  { lbl: '0,1 s – 3 s',   min: 0.1, max: 3,   step: 0.1 },
            '0.1_30S': { lbl: '0,1 s – 30 s',  min: 0.1, max: 30,  step: 0.5 },
            '1_60S':   { lbl: '1 s – 60 s',    min: 1,   max: 60,  step: 1   },
            '10_180S': { lbl: '10 s – 180 s',  min: 10,  max: 180, step: 5   },
            '1_60M':   { lbl: '1 min – 60 min (60s–3600s)', min: 60, max: 3600, step: 60 }
        };
        const escObj = mapEscalas[scale] || mapEscalas['0.1_30S'];

        const modosLista = [
            { val: 'TON',        lbl: 'TON • Retardo Conexión',    desc: 'Retarda el cierre tras energizar A1-A2 (al trabajo).' },
            { val: 'TOF',        lbl: 'TOF • Retardo Desconexión', desc: 'Cierra al instante y retarda apertura al cortar (al reposo).' },
            { val: 'TON_TOF',    lbl: 'TON+TOF • Doble Función',   desc: 'Retardo independiente a la conexión y desconexión.' },
            { val: 'TP',         lbl: 'TP • Impulso / Paso',       desc: 'Genera un pulso único de duración T al recibir tensión.' },
            { val: 'FLASH',      lbl: 'INT • Intermitente Cíclico',desc: 'Oscila continuamente entre ON y OFF mientras esté alimentado.' },
            { val: 'STAR_DELTA', lbl: 'Y-Δ • Estrella-Triángulo',  desc: 'Secuencia Y-Δ con tiempo muerto de transición (30-100ms).' }
        ];
        const modoObj = modosLista.find(m => m.val === modo) || modosLista[0];

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-clock-rotate-left"></i> ${def.nombre}
                </strong>

                ${estadoSim.simulating ? `
                <button type="button" class="corp-btn" style="padding: 7px; font-size: 0.75rem;"
                        onclick="resetearTimerEnVivo('${comp.id}')">
                    <i class="fa-solid fa-rotate-left"></i> Reiniciar Contador (${comp.tag})
                </button>` : ''}

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Tecnología</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'KT1'} • ${tech === 'NEUMATICO' ? 'Neumático' : (tech === 'TERMICO' ? 'Térmico' : 'Electrónico')}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KT1, KT2)</label>
                        <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Tecnología Constructiva (Telesquemario)</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${tech === 'ELECTRONICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'ELECTRONICO'); actualizarInspector();">
                                Electrónico
                            </button>
                            <button type="button" class="sim-volt-btn ${tech === 'NEUMATICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'NEUMATICO'); actualizarInspector();">
                                Neumático
                            </button>
                            <button type="button" class="sim-volt-btn ${tech === 'TERMICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'TERMICO'); actualizarInspector();">
                                Térmico
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KT1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar modo y tiempo en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'TON_3S')">TON 3s • 220V AC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'TOF_5S')">TOF 5s • 220V AC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'YD_4S')">Y-Δ 4s • 50ms</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'FLASH_1S')">Intermitente 1s/1s</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MODO' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('MODO')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-wave-square"></i> 2. Función / Modo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${modo} • ${resetBeh === 'ACCUM' ? 'Acumulativo' : 'Reset Inst.'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MODO' ? `
                    <div class="sim-acc-body">
                        <label>Selector Multifunción de Temporización</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'timerMode', this.value); normalizarEmpalmesCables(); actualizarInspector();">
                            ${modosLista.map(m => `<option value="${m.val}" ${modo === m.val ? 'selected' : ''}>${m.lbl}</option>`).join('')}
                        </select>

                        <div class="sim-aux-summary">${modoObj.desc}</div>

                        <label style="margin-top:4px;">Comportamiento al Desenergizar (Reset)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${resetBeh === 'INSTANT' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetBehavior', 'INSTANT'); actualizarInspector();">
                                Reset Instantáneo
                            </button>
                            <button type="button" class="sim-volt-btn ${resetBeh === 'ACCUM' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetBehavior', 'ACCUM'); actualizarInspector();">
                                Acumulativo
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'TIEMPO' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('TIEMPO')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-stopwatch"></i> 3. Tiempos y Gama</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${modo === 'TOF' ? `${segOff}s` : `${segOn}s`}${modo === 'TON_TOF' || modo === 'FLASH' ? ` / ${segOff}s` : ''}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'TIEMPO' ? `
                    <div class="sim-acc-body">
                        <label>Gama / Escala del Dial (Telesquemario)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="cambiarEscalaTimer('${comp.id}', this.value)">
                            ${Object.entries(mapEscalas).map(([k, v]) => `<option value="${k}" ${scale === k ? 'selected' : ''}>${v.lbl}</option>`).join('')}
                        </select>

                        ${modo !== 'TOF' ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>${modo === 'STAR_DELTA' ? 'Tiempo Estrella (T1)' : (modo === 'FLASH' ? 'Tiempo ON (T1)' : 'Tiempo Ajuste (T1)')}</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'delayMs', ${Math.max(escObj.min, segOn - escObj.step)})">-</button>
                                <strong>${segOn}s</strong>
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'delayMs', ${Math.min(escObj.max, segOn + escObj.step)})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${escObj.min}" max="${escObj.max}" step="${escObj.step}" value="${segOn}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarTiempoTimer('${comp.id}', 'delayMs', parseFloat(this.value))"
                               onchange="actualizarInspector()">` : ''}

                        ${(modo === 'TOF' || modo === 'TON_TOF' || modo === 'FLASH') ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>${modo === 'FLASH' ? 'Tiempo OFF (T2)' : 'Retardo Desconexión (T2)'}</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'offDelayMs', ${Math.max(escObj.min, segOff - escObj.step)})">-</button>
                                <strong>${segOff}s</strong>
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'offDelayMs', ${Math.min(escObj.max, segOff + escObj.step)})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${escObj.min}" max="${escObj.max}" step="${escObj.step}" value="${segOff}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarTiempoTimer('${comp.id}', 'offDelayMs', parseFloat(this.value))"
                               onchange="actualizarInspector()">` : ''}

                        ${modo === 'STAR_DELTA' ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Tiempo Muerto Transición (Y→Δ)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'transitionMs', Math.max(30, ${transMs} - 10)); actualizarInspector();">-</button>
                                <strong>${transMs} ms</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'transitionMs', Math.min(200, ${transMs} + 10)); actualizarInspector();">+</button>
                            </div>
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'SALIDA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('SALIDA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-plug"></i> 4. Alimentación y Salida</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilType === 'AC_DC' ? '24-240V AC/DC' : `${coilV}V ${coilType}`}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'SALIDA' ? `
                    <div class="sim-acc-body">
                        <label>Alimentación de Bobina Temporizador</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${coilType === 'AC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC'); actualizarInspector();">
                                AC (~)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'DC'); actualizarInspector();">
                                DC (=)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'AC_DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC_DC'); actualizarInspector();">
                                24-240V Univ.
                            </button>
                        </div>

                        ${coilType !== 'AC_DC' ? `
                        <label style="margin-top:4px;">Tensión Nominal (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${coilV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>` : `
                        <div class="sim-aux-summary">
                            <b>Multitensión Universal:</b> Admite de 24V a 240V en CA o CC indistintamente.
                        </div>`}

                        ${modo !== 'STAR_DELTA' ? `
                        <label style="margin-top:4px;">Contactos de Salida del Temporizador</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${contactCfg === '1NA_1NC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerContactConfig', '1NA_1NC'); normalizarEmpalmesCables(); actualizarInspector();">
                                55-56 NC + 67-68 NA
                            </button>
                            <button type="button" class="sim-volt-btn ${contactCfg === '1_CO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerContactConfig', '1_CO'); normalizarEmpalmesCables(); actualizarInspector();">
                                1 Conmutado (15-16/18)
                            </button>
                        </div>` : ''}

                        <label style="margin-top:4px;">Tensión Máxima en Contactos Salida</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${auxMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showPins ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showTimerPins')">
                            <span>Mostrar bornes de salida en el bloque</span>
                            <strong>${showPins ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: CONTACTOR DE FUERZA 3P (IEC 60947-4-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'CONTACTOR_3P') {
        const tab = estadoSim.contactorAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const pwrType = comp.powerCurrentType || 'AC';
        const pwrMaxV = comp.powerVoltageMax ?? 400;
        const ratedI = comp.ratedCurrent ?? 18;
        const utilCat = comp.utilCategory || 'AC-3';

        const coilType = comp.coilCurrentType || 'AC';
        const coilV = comp.coilVoltage ?? 220;
        const hasCoil = Boolean(comp.hasCoilPins);

        const maxAux = Number(comp.maxAuxContacts ?? 6);
        const auxNA = Number(comp.auxNA ?? 1);
        const auxNC = Number(comp.auxNC ?? 1);
        const auxTotal = auxNA + auxNC;
        const auxType = comp.auxCurrentType || 'AC_DC';
        const auxMaxV = comp.auxVoltageMax ?? 250;
        const showAux = Boolean(comp.showAuxPins);

        const calibres = [9, 12, 18, 25, 32, 40, 50, 65, 80, 95];
        const categorias = [
            { val: 'AC-3', lbl: 'AC-3 (Motores Jaula)' },
            { val: 'AC-1', lbl: 'AC-1 (Resistivo)' },
            { val: 'AC-4', lbl: 'AC-4 (Servicio Pesado)' },
            { val: 'DC-1', lbl: 'DC-1 (Resistivo CC)' },
            { val: 'DC-3', lbl: 'DC-3 (Motores CC)' }
        ];

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-microchip"></i> ${def.nombre} (IEC 60947-4-1)
                </strong>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KM1, KM2)</label>
                        <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KM'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar detalles técnicos en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_220AC')">220V AC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_24DC')">24V DC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_24AC')">24V AC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC1_220AC')">AC-1 25A (2NA)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'FUERZA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('FUERZA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Circuito de Fuerza</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${pwrType === 'AC_DC' ? 'AC/DC' : pwrType} • ${ratedI}A • ${pwrMaxV}V</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'FUERZA' ? `
                    <div class="sim-acc-body">
                        <label>Corriente Admitida en Polos (1-2 / 3-4 / 5-6)</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${pwrType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima de Fuerza (Ue)</label>
                        <div class="sim-volt-grid">
                            ${[220, 380, 440, 500, 690, 1000].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(pwrMaxV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <div style="display:grid; grid-template-columns: 1fr 1.25fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Corriente (Ie)</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'ratedCurrent', parseInt(this.value, 10)); actualizarInspector();">
                                    ${calibres.map(a => `<option value="${a}" ${Number(ratedI) === a ? 'selected' : ''}>${a} A</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Categoría Empleo</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'utilCategory', this.value); actualizarInspector();">
                                    ${categorias.map(cat => `<option value="${cat.val}" ${utilCat === cat.val ? 'selected' : ''}>${cat.lbl}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'BOBINA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('BOBINA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-magnet"></i> 3. Bobina (A1-A2)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilV}V ${coilType}${hasCoil ? ' • Integrada' : ''}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'BOBINA' ? `
                    <div class="sim-acc-body">
                        <label>Tipo de Alimentación de Bobina</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilType === 'AC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC'); actualizarInspector();">
                                AC (Alterna ~)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'DC'); actualizarInspector();">
                                DC (Continua =)
                            </button>
                        </div>

                        <label style="margin-top:4px;">Tensión Nominal de Bobina (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(coilV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${hasCoil ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'hasCoilPins')">
                            <span>Bornes A1-A2 integrados en este bloque</span>
                            <strong>${hasCoil ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AUX' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('AUX')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-puzzle-piece"></i> 4. Auxiliares</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${auxNA}NA + ${auxNC}NC (Máx ${maxAux})</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AUX' ? `
                    <div class="sim-acc-body">
                        <label>Límite Máximo Acoplable (Base + Bloques LADN)</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[2, 4, 6, 8].map(m => `
                                <button type="button" class="sim-volt-btn ${maxAux === m ? 'active' : ''}"
                                        onclick="cambiarTopeAuxiliaresContactor('${comp.id}', ${m})">
                                    Máx ${m}
                                </button>
                            `).join('')}
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Contactos NA (Cierre)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NA', -1)">-</button>
                                <strong>${auxNA}</strong>
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NA', 1)">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Contactos NC (Apertura)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NC', -1)">-</button>
                                <strong>${auxNC}</strong>
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NC', 1)">+</button>
                            </div>
                        </div>

                        <div class="sim-aux-summary">
                            Acoplados: <b>${auxTotal} / ${maxAux} máx.</b> (${auxNA} NA + ${auxNC} NC)
                        </div>

                        <label style="margin-top:4px;">Corriente Admitida en Auxiliares</label>
                        <div class="sim-pill-row">
                            ${['AC_DC', 'AC', 'DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${auxType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : `Solo ${t}`}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima en Auxiliares</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(auxMaxV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showAux ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showAuxPins')">
                            <span>Mostrar bornes auxiliares en el contactor</span>
                            <strong>${showAux ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
                            }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: RELÉ TÉRMICO 3P (IEC 60947-4-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'RELE_TERMICO_3P') {
        const tab = estadoSim.releTermicoAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);
        const tripped = comp.closed === false;

        const relayTech = comp.relayTech || 'BIMETAL_DIF';
        const rMin = Number(comp.rangeMin ?? 9);
        const rMax = Number(comp.rangeMax ?? 13);
        const ir = Number(comp.settingIr ?? 12);
        const iLoad = Number(comp.simLoadCurrent ?? 10.5);
        const tripClass = comp.tripClass || '10A';
        const phaseLoss = comp.phaseLossSens !== false;
        const resetMode = comp.resetMode || 'MANUAL';
        const autoResetSec = Number(comp.autoResetSec ?? 5);

        const pwrType = comp.powerCurrentType || 'AC';
        const pwrMaxV = Number(comp.powerVoltageMax ?? 690);

        const auxConfig = comp.auxConfig || 'NC_NA';
        const auxType = comp.auxCurrentType || 'AC_DC';
        const auxMaxV = Number(comp.auxVoltageMax ?? 250);
        const showAux = Boolean(comp.showAuxPins);

        const rangosComerciales = [
            { min: 1.0,  max: 1.6  },
            { min: 1.6,  max: 2.5  },
            { min: 2.5,  max: 4.0  },
            { min: 4.0,  max: 6.0  },
            { min: 5.5,  max: 8.0  },
            { min: 7.0,  max: 10.0 },
            { min: 9.0,  max: 13.0 },
            { min: 12.0, max: 18.0 },
            { min: 17.0, max: 25.0 },
            { min: 23.0, max: 32.0 },
            { min: 30.0, max: 40.0 },
            { min: 37.0, max: 50.0 },
            { min: 48.0, max: 65.0 },
            { min: 63.0, max: 80.0 }
        ];

        const clasesIEC = [
            { val: '10A', lbl: 'Cl. 10A', desc: 'Estándar (2-10s)' },
            { val: '10',  lbl: 'Cl. 10',  desc: 'Rápida (4-10s)' },
            { val: '20',  lbl: 'Cl. 20',  desc: 'Semi-pesada (6-20s)' },
            { val: '30',  lbl: 'Cl. 30',  desc: 'Pesada (9-30s)' }
        ];

        const ratioCarga = (iLoad / Math.max(0.1, ir)).toFixed(2);
        const esSobrecarga = iLoad > ir * 1.05;

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-temperature-half"></i> ${def.nombre} (IEC 60947-4-1)
                </strong>

                <button type="button" class="corp-btn ${tripped ? 'primary-action' : 'danger-btn'}"
                        style="padding: 8px; font-size: 0.76rem; font-weight: 700;"
                        onclick="dispararORearmarReleManual('${comp.id}')">
                    <i class="fa-solid ${tripped ? 'fa-rotate-left' : 'fa-bolt'}"></i>
                    ${tripped ? `REARMAR RELÉ ${comp.tag} (Estado: DISPARADO)` : `TEST / DISPARO MANUAL (${comp.tag})`}
                </button>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. F1, F2)</label>
                        <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Tecnología del Relé Térmico</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${relayTech === 'BIMETAL_DIF' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'BIMETAL_DIF'); editarPropComp('${comp.id}', 'phaseLossSens', true); actualizarInspector();">
                                Diferencial
                            </button>
                            <button type="button" class="sim-volt-btn ${relayTech === 'BIMETAL_STD' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'BIMETAL_STD'); editarPropComp('${comp.id}', 'phaseLossSens', false); actualizarInspector();">
                                Bimetálico
                            </button>
                            <button type="button" class="sim-volt-btn ${relayTech === 'ELECTRONICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'ELECTRONICO'); actualizarInspector();">
                                Electrónico
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'F1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar detalles técnicos en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'M55_10A')">9-13A • Cl.10A (Man)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'M75_10A')">12-18A • Cl.10A (Man)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'PES_CL20')">17-25A • Cl.20 (Pesado)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'AUTO_CL10')">4-6A • Cl.10 (Auto)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AJUSTE' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('AJUSTE')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-sliders"></i> 2. Ajuste Térmico (Ir)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">Ir:${ir}A • Cl.${tripClass} • ${resetMode === 'AUTO' ? 'Auto' : 'Man'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AJUSTE' ? `
                    <div class="sim-acc-body">
                        <label>Rango de Calibre del Relé (A)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="const [mn, mx] = this.value.split('-'); cambiarRangoReleTermico('${comp.id}', mn, mx);">
                            ${rangosComerciales.map(r => {
                                const key = `${r.min}-${r.max}`;
                                const sel = (Number(rMin) === r.min && Number(rMax) === r.max);
                                return `<option value="${key}" ${sel ? 'selected' : ''}>${r.min} A – ${r.max} A</option>`;
                            }).join('')}
                        </select>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Dial Corriente (Ir): <b>${ir} A</b></span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarCorrienteIrRele('${comp.id}', ${ir - 0.5})">-</button>
                                <strong>${ir}A</strong>
                                <button type="button" onclick="ajustarCorrienteIrRele('${comp.id}', ${ir + 0.5})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${rMin}" max="${rMax}" step="0.1" value="${ir}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarCorrienteIrRele('${comp.id}', parseFloat(this.value))"
                               onchange="actualizarInspector()">

                        <label style="margin-top:4px;">Clase de Disparo (Curva IEC 60947-4-1)</label>
                        <div class="sim-preset-grid">
                            ${clasesIEC.map(cl => `
                                <button type="button" class="sim-volt-btn ${tripClass === cl.val ? 'active' : ''}"
                                        title="${cl.desc}"
                                        onclick="editarPropComp('${comp.id}', 'tripClass', '${cl.val}'); actualizarInspector();">
                                    ${cl.lbl}
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${phaseLoss ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'phaseLossSens')">
                            <span>Sensibilidad a falta / desequilibrio de fase</span>
                            <strong>${phaseLoss ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Modo de Rearme (RESET)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${resetMode === 'MANUAL' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetMode', 'MANUAL'); actualizarInspector();">
                                Manual (H / M)
                            </button>
                            <button type="button" class="sim-volt-btn ${resetMode === 'AUTO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetMode', 'AUTO'); actualizarInspector();">
                                Automático (A)
                            </button>
                        </div>
                        ${resetMode === 'AUTO' ? `
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:4px;">
                            <label style="margin:0;">Tiempo enfriamiento auto (s)</label>
                            <input type="number" min="1" max="60" step="1" class="corp-input" style="width:74px; padding:5px 8px;"
                                   value="${autoResetSec}"
                                   onchange="editarPropComp('${comp.id}', 'autoResetSec', Math.max(1, parseInt(this.value, 10) || 5)); actualizarInspector();">
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'FUERZA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('FUERZA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 3. Circuito de Fuerza</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${pwrType === 'AC_DC' ? 'AC/DC' : pwrType} • Carga ${iLoad}A (${ratioCarga}×Ir)</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'FUERZA' ? `
                    <div class="sim-acc-body">
                        <label>Corriente Admitida en Polos (1-2 / 3-4 / 5-6)</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${pwrType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima de Aislamiento (Ue)</label>
                        <div class="sim-volt-grid">
                            ${[220, 380, 440, 500, 690, 1000].map(v => `
                                <button type="button" class="sim-volt-btn ${pwrMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Corriente Real del Motor en Simulación</label>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <input type="number" min="0" max="500" step="0.1" class="corp-input"
                                   value="${iLoad}"
                                   oninput="editarPropComp('${comp.id}', 'simLoadCurrent', parseFloat(this.value) || 0)"
                                   onchange="actualizarInspector()">
                            <span style="font-size:0.78rem; font-weight:700; color:${esSobrecarga ? 'var(--error-red)' : 'var(--success-green)'}; white-space:nowrap;">
                                A (${ratioCarga}×Ir)
                            </span>
                        </div>
                        <div class="sim-preset-grid" style="margin-top:4px;">
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 0.85)">Normal (0.85×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 1.0)">Nominal (1.0×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 1.35)">Sobrecarga (1.35×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 3.0)">Rotor Bloq. (3×Ir)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AUX' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('AUX')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-puzzle-piece"></i> 4. Auxiliares</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${auxConfig === 'ONLY_NC' ? '95-96 NC' : '95-96 NC + 97-98 NA'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AUX' ? `
                    <div class="sim-acc-body">
                        <label>Contactos de Mando y Señalización</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${auxConfig === 'NC_NA' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'auxConfig', 'NC_NA'); normalizarEmpalmesCables(); actualizarInspector();">
                                95-96 NC + 97-98 NA
                            </button>
                            <button type="button" class="sim-volt-btn ${auxConfig === 'ONLY_NC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'auxConfig', 'ONLY_NC'); normalizarEmpalmesCables(); actualizarInspector();">
                                Solo 95-96 NC
                            </button>
                        </div>

                        <div class="sim-aux-summary">
                            <b>95-96 (NC):</b> Corta bobina KM al disparar.<br>
                            ${auxConfig !== 'ONLY_NC' ? '<b>97-98 (NA):</b> Enciende piloto de falla H2.' : 'Sin contacto de alarma 97-98.'}
                        </div>

                        <label style="margin-top:4px;">Corriente Admitida en Auxiliares</label>
                        <div class="sim-pill-row">
                            ${['AC_DC', 'AC', 'DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${auxType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : `Solo ${t}`}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima en Auxiliares</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${auxMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showAux ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showAuxPins')">
                            <span>Mostrar bornes 95-96 / 97-98 en el bloque</span>
                            <strong>${showAux ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: MOTORES ELÉCTRICOS (IEC 60034)
    // ----------------------------------------------------------------------
    if (comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B') {
        const tab = estadoSim.motorAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const potObj = typeof obtenerEtiquetaPotenciaMotor === 'function'
            ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw)
            : { kw: 2.2, cv: '3', texto: '2.2kW (3CV)' };
        const tensObj = typeof obtenerTensionesMotor === 'function'
            ? obtenerTensionesMotor(comp)
            : { label: '380V', vLineNominal: 380 };
        const freq = Number(comp.frequency ?? 50);
        const poles = Number(comp.poles ?? (comp.type === 'MOTOR_1F' ? 2 : 4));
        const slipPct = Number(comp.slipPct ?? 3.5);
        const { rpmSync, rpmNominal } = typeof calcularRpmNominalMotor === 'function'
            ? calcularRpmNominalMotor(comp)
            : { rpmSync: 1500, rpmNominal: 1445 };

        const cosPhi = Number(comp.cosPhi ?? 0.84);
        const effClass = comp.efficiencyClass || 'IE3';
        const etaPct = typeof obtenerEficienciaIE === 'function' ? Math.round(obtenerEficienciaIE(effClass) * 100) : 89;
        const iNom = typeof calcularCorrienteNominalMotor === 'function' ? calcularCorrienteNominalMotor(comp) : 4.8;
        const startMult = Number(comp.startCurrentMult ?? 6.5);

        const terminalBridge = comp.terminalBridge || 'EXTERNO';
        const internalConn = comp.internalConn || 'Y';
        const startType1F = comp.startType1F || 'PSC';

        const dutyType = comp.dutyType || 'S1';
        const insClass = comp.insulationClass || 'F';
        const thermalSensor = comp.thermalSensor || 'NINGUNA';
        const hasProbePins = Boolean(comp.hasThermalProbePins);
        const mounting = comp.mounting || 'B3';
        const ipRating = comp.ipRating || 'IP55';
        const cooling = comp.cooling || 'IC411';
        const hasBrake = Boolean(comp.hasBrake);
        const loadPct = Number(comp.mechanicalLoadPct ?? 85);
        const syncThermal = comp.syncThermalRelay !== false;
        const probeTripped = Boolean(estadoSim.live && estadoSim.live.motorTrippedTags && estadoSim.live.motorTrippedTags.has(comp.id));

        const listaPotencias = typeof TABLA_POTENCIAS_MOTOR !== 'undefined'
            ? TABLA_POTENCIAS_MOTOR
            : [{ kw: 0.75, cv: '1' }, { kw: 1.5, cv: '2' }, { kw: 2.2, cv: '3' }, { kw: 4.0, cv: '5.5' }, { kw: 7.5, cv: '10' }];

        let presetsHtml = '';
        if (comp.type === 'MOTOR_3F') {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_075_4P')">0.75kW (1CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_22_4P')">2.2kW (3CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_55_4P')">5.5kW (7.5CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_75_2P')">7.5kW (10CV) 2P</button>
            `;
        } else if (comp.type === 'MOTOR_3F_6B') {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_40_YD')">4kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_75_YD')">7.5kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_11_YD')">11kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_22_220')">2.2kW • 220/380V</button>
            `;
        } else {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_055_2P')">0.55kW (0.75CV) 2P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_11_4P')">1.1kW (1.5CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_15_2P')">1.5kW (2CV) CSIR</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_22_2P')">2.2kW (3CV) CSR</button>
            `;
        }

        let selectorTensionMotorHtml = '';
        if (comp.type === 'MOTOR_3F_6B') {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Bitensión de Placa (Δ / Y)</label>
                <div class="sim-preset-grid">
                    ${['220/380', '230/400', '380/660', '400/690'].map(dv => `
                        <button type="button" class="sim-volt-btn ${(comp.dualVoltage || '380/660') === dv ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', '${dv}')">
                            ${dv}V (Δ/Y)
                        </button>
                    `).join('')}
                </div>
            `;
        } else if (comp.type === 'MOTOR_3F') {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Tensión Nominal de Línea (Un)</label>
                <div class="sim-volt-grid">
                    ${[220, 380, 400, 440, 480, 660].map(v => `
                        <button type="button" class="sim-volt-btn ${Number(comp.nominalVoltage ?? 380) === v ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', ${v})">
                            ${v}V
                        </button>
                    `).join('')}
                </div>
            `;
        } else {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Tensión Nominal Monofásica (Un)</label>
                <div class="sim-volt-grid">
                    ${[110, 120, 220, 230, 240].map(v => `
                        <button type="button" class="sim-volt-btn ${Number(comp.nominalVoltage ?? 220) === v ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', ${v})">
                            ${v}V
                        </button>
                    `).join('')}
                </div>
            `;
        }

        let conexionadoBorneraHtml = '';
        if (comp.type === 'MOTOR_3F_6B') {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Puentes en Caja de Bornes (U1-V1-W1 / W2-U2-V2)</label>
                <div class="sim-pill-row">
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'EXTERNO' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'EXTERNO'); normalizarEmpalmesCables(); actualizarInspector();">
                        Externo Y-Δ
                    </button>
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'PUENTE_Y' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'PUENTE_Y'); normalizarEmpalmesCables(); actualizarInspector();">
                        Puente Y
                    </button>
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'PUENTE_D' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'PUENTE_D'); normalizarEmpalmesCables(); actualizarInspector();">
                        Puente Δ
                    </button>
                </div>
                <div class="sim-aux-summary">
                    ${terminalBridge === 'EXTERNO'
                        ? '<b>Sin puentes fijos:</b> Controlado por contactores de arranque Estrella-Triángulo.'
                        : (terminalBridge === 'PUENTE_Y'
                            ? '<b>Puente Estrella (Y):</b> Une W2-U2-V2 internamente (tensión alta de placa).'
                            : '<b>Puente Triángulo (Δ):</b> Une W2-U1, U2-V1 y V2-W1 (tensión baja de placa).')}
                </div>
            `;
        } else if (comp.type === 'MOTOR_3F') {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Conexionado Interno de Estator</label>
                <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                    <button type="button" class="sim-volt-btn ${internalConn === 'Y' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'internalConn', 'Y'); actualizarInspector();">
                        Estrella (Y)
                    </button>
                    <button type="button" class="sim-volt-btn ${internalConn === 'D' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'internalConn', 'D'); actualizarInspector();">
                        Triángulo (Δ)
                    </button>
                </div>
            `;
        } else {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Sistema de Arranque Monofásico</label>
                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                        onchange="editarPropComp('${comp.id}', 'startType1F', this.value); actualizarInspector();">
                    <option value="PSC"  ${startType1F === 'PSC'  ? 'selected' : ''}>PSC — Capacitor Permanente</option>
                    <option value="CSIR" ${startType1F === 'CSIR' ? 'selected' : ''}>CSIR — Capacitor Arranque + Centrífugo</option>
                    <option value="CSR"  ${startType1F === 'CSR'  ? 'selected' : ''}>CSR — Doble Capacitor (Arranque + Marcha)</option>
                    <option value="RSIR" ${startType1F === 'RSIR' ? 'selected' : ''}>RSIR — Fase Partida Resistiva</option>
                </select>
            `;
        }

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-gear"></i> ${def.nombre} (IEC 60034)
                </strong>

                ${thermalSensor !== 'NINGUNA' ? `
                <button type="button" class="corp-btn ${probeTripped ? 'primary-action' : 'danger-btn'}"
                        style="padding: 8px; font-size: 0.76rem; font-weight: 700;"
                        onclick="rearmarSondaMotor('${comp.id}')">
                    <i class="fa-solid ${probeTripped ? 'fa-rotate-left' : 'fa-temperature-arrow-up'}"></i>
                    ${probeTripped ? `REARMAR SONDA ${thermalSensor} (${comp.tag})` : `TEST / DISPARO SONDA ${thermalSensor} (${comp.tag})`}
                </button>` : ''}

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador del Motor (ej. M1, M2)</label>
                        <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'M1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar placa resumida en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar IEC)</label>
                        <div class="sim-preset-grid">
                            ${presetsHtml}
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'ELEC' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('ELEC')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Placa Eléctrica</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${potObj.texto} • ${tensObj.label} • ${iNom}A</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'ELEC' ? `
                    <div class="sim-acc-body">
                        <label>Potencia Nominal en el Eje (Pn)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="cambiarPotenciaMotor('${comp.id}', this.value)">
                            ${listaPotencias.map(p => `
                                <option value="${p.kw}" ${Math.abs(potObj.kw - p.kw) < 0.02 ? 'selected' : ''}>
                                    ${p.kw} kW / ${p.cv} CV
                                </option>
                            `).join('')}
                        </select>

                        ${selectorTensionMotorHtml}

                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Frecuencia (fn)</label>
                                <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                                    ${[50, 60].map(hz => `
                                        <button type="button" class="sim-volt-btn ${freq === hz ? 'active' : ''}"
                                                onclick="editarPropComp('${comp.id}', 'frequency', ${hz}); actualizarInspector();">
                                            ${hz} Hz
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                            <div>
                                <label>Eficiencia (IEC)</label>
                                <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                                    ${['IE1', 'IE2', 'IE3', 'IE4'].map(ie => `
                                        <button type="button" class="sim-volt-btn ${effClass === ie ? 'active' : ''}"
                                                onclick="editarPropComp('${comp.id}', 'efficiencyClass', '${ie}'); actualizarInspector();">
                                            ${ie}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Factor de Potencia (cos φ)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'cosPhi', Math.max(0.65, Number((${cosPhi} - 0.02).toFixed(2)))); actualizarInspector();">-</button>
                                <strong>${cosPhi.toFixed(2)}</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'cosPhi', Math.min(0.96, Number((${cosPhi} + 0.02).toFixed(2)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-motor-kpi-grid">
                            <div class="sim-motor-kpi-item">
                                <span>Corriente In</span>
                                <strong>${iNom} A</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Rendimiento η</span>
                                <strong>${etaPct}% (${effClass})</strong>
                            </div>
                        </div>

                        <button type="button" class="sim-toggle-row ${comp.manualRatedCurrent ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'manualRatedCurrent')">
                            <span>Ajustar Corriente Nominal (In) manualmente</span>
                            <strong>${comp.manualRatedCurrent ? 'SÍ' : 'AUTO'}</strong>
                        </button>
                        ${comp.manualRatedCurrent ? `
                        <div style="display:flex; align-items:center; gap:6px;">
                            <input type="number" min="0.1" max="1000" step="0.1" class="corp-input"
                                   value="${iNom}"
                                   onchange="editarPropComp('${comp.id}', 'ratedCurrent', Math.max(0.1, parseFloat(this.value) || 1)); actualizarInspector();">
                            <span style="font-size:0.78rem; font-weight:700; color:var(--ngc-text-faded);">A</span>
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MECH_CONN' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('MECH_CONN')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-arrows-spin"></i> 3. Polos y Bornera</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${poles}P • ${rpmNominal} RPM</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MECH_CONN' ? `
                    <div class="sim-acc-body">
                        <label>Número de Polos (Velocidad Síncrona @ ${freq}Hz)</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[2, 4, 6, 8].map(p => `
                                <button type="button" class="sim-volt-btn ${poles === p ? 'active' : ''}"
                                        onclick="cambiarPolosMotor('${comp.id}', ${p})">
                                    ${p} Polos
                                </button>
                            `).join('')}
                        </div>

                        <div class="sim-motor-kpi-grid" style="margin-top:4px;">
                            <div class="sim-motor-kpi-item">
                                <span>Vel. Síncrona</span>
                                <strong>${rpmSync} RPM</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Vel. Nominal</span>
                                <strong>${rpmNominal} RPM</strong>
                            </div>
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Deslizamiento Nominal (s%)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'slipPct', Math.max(0.5, Number((${slipPct} - 0.5).toFixed(1)))); actualizarInspector();">-</button>
                                <strong>${slipPct}%</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'slipPct', Math.min(12, Number((${slipPct} + 0.5).toFixed(1)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Pico de Arranque (Ia / In)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'startCurrentMult', Math.max(3, Number((${startMult} - 0.5).toFixed(1)))); actualizarInspector();">-</button>
                                <strong>${startMult}×In</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'startCurrentMult', Math.min(10, Number((${startMult} + 0.5).toFixed(1)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        ${conexionadoBorneraHtml}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'THERM_LOAD' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('THERM_LOAD')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-gauge-high"></i> 4. Térmico y Carga</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">Carga ${loadPct}% • ${dutyType} • ${ipRating}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'THERM_LOAD' ? `
                    <div class="sim-acc-body">
                        <div class="sim-stepper-row">
                            <span>Carga Mecánica Eje: <b>${loadPct}%</b></span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarCargaMecanicaMotor('${comp.id}', ${loadPct - 10})">-</button>
                                <strong>${loadPct}%</strong>
                                <button type="button" onclick="ajustarCargaMecanicaMotor('${comp.id}', ${loadPct + 10})">+</button>
                            </div>
                        </div>
                        <input type="range" min="0" max="220" step="5" value="${loadPct}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarCargaMecanicaMotor('${comp.id}', parseInt(this.value, 10), true)"
                               onchange="actualizarInspector()">

                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 0)">Vacío (0%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 85)">Normal (85%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 135)">Sobrecarga (135%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 220)">Rotor Bloq. (220%)</button>
                        </div>

                        <button type="button" class="sim-toggle-row ${syncThermal ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'syncThermalRelay')">
                            <span>Acoplar corriente real al Relé Térmico</span>
                            <strong>${syncThermal ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Régimen Servicio</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'dutyType', this.value); actualizarInspector();">
                                    <option value="S1" ${dutyType === 'S1' ? 'selected' : ''}>S1 (Continuo)</option>
                                    <option value="S2" ${dutyType === 'S2' ? 'selected' : ''}>S2 (Temporal)</option>
                                    <option value="S3" ${dutyType === 'S3' ? 'selected' : ''}>S3 (Intermitente)</option>
                                    <option value="S4" ${dutyType === 'S4' ? 'selected' : ''}>S4 (Arranques)</option>
                                </select>
                            </div>
                            <div>
                                <label>Aislamiento</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'insulationClass', this.value); actualizarInspector();">
                                    <option value="B" ${insClass === 'B' ? 'selected' : ''}>Clase B (130°C)</option>
                                    <option value="F" ${insClass === 'F' ? 'selected' : ''}>Clase F (155°C)</option>
                                    <option value="H" ${insClass === 'H' ? 'selected' : ''}>Clase H (180°C)</option>
                                </select>
                            </div>
                        </div>

                        <label style="margin-top:4px;">Sonda Térmica Interna en Devanados</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[
                                { val: 'NINGUNA', lbl: 'Ninguna' },
                                { val: 'PTC', lbl: 'PTC' },
                                { val: 'KLIXON', lbl: 'Klixon' },
                                { val: 'PT100', lbl: 'PT100' }
                            ].map(s => `
                                <button type="button" class="sim-volt-btn ${thermalSensor === s.val ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'thermalSensor', '${s.val}'); normalizarEmpalmesCables(); actualizarInspector();">
                                    ${s.lbl}
                                </button>
                            `).join('')}
                        </div>

                        ${thermalSensor !== 'NINGUNA' ? `
                        <button type="button" class="sim-toggle-row ${hasProbePins ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'hasThermalProbePins')">
                            <span>Mostrar bornes T1-T2 de sonda en el motor</span>
                            <strong>${hasProbePins ? 'SÍ' : 'NO'}</strong>
                        </button>` : ''}

                        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px; margin-top:4px;">
                            <div>
                                <label>Montaje</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'mounting', this.value); actualizarInspector();">
                                    ${['B3', 'B5', 'B14', 'B35', 'B34'].map(m => `<option value="${m}" ${mounting === m ? 'selected' : ''}>${m}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Grado IP</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'ipRating', this.value); actualizarInspector();">
                                    ${['IP23', 'IP54', 'IP55', 'IP56', 'IP65', 'IP66'].map(ip => `<option value="${ip}" ${ipRating === ip ? 'selected' : ''}>${ip}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Enfriam.</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'cooling', this.value); actualizarInspector();">
                                    ${['IC411', 'IC416', 'IC410'].map(ic => `<option value="${ic}" ${cooling === ic ? 'selected' : ''}>${ic}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <button type="button" class="sim-toggle-row ${hasBrake ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'hasBrake')">
                            <span>Freno electromagnético integrado</span>
                            <strong>${hasBrake ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
                                       }

    // Bloque de tensión para Fuentes de Alimentación CA y CD
    let bloqueTensionHtml = '';
    if (def.isPowerSource) {
        const vActual = comp.voltage ?? def.defaultVoltage ?? 220;
        const tipoTxt = def.currentType === 'DC' ? 'Corriente Directa (CD)' : (comp.type === 'ALIM_3F_PE' ? 'Trifásica CA' : 'Monofásica CA');
        bloqueTensionHtml = renderSelectorVoltajeHtml(comp, 'voltage', vActual, `Tensión de Alimentación ${tipoTxt}`);
    } else if (def.isConverter || def.isTransformer) {
        const vIn = comp.voltageIn ?? def.defaultVoltageIn ?? 220;
        const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? 24;
        bloqueTensionHtml = `
            ${renderSelectorVoltajeHtml(comp, 'voltageIn', vIn, 'Tensión de Entrada (Primario)')}
            ${renderSelectorVoltajeHtml(comp, 'voltageOut', vOut, 'Tensión de Salida (Secundario)')}
        `;
    }

    return `
        <div class="sim-prop-grid">
            <strong style="color: var(--ngc-neon); font-size: 0.82rem;">${def.nombre}</strong>
            <div>
                <label>Etiqueta / Vinculación (ej. KM1, F1, KT1, T1)</label>
                <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">
            </div>
            ${bloqueTensionHtml}
            ${comp.type === 'PILOTO' ? `
            <div>
                <label>Color del Piloto</label>
                <div class="sim-piloto-grid">
                    ${[
                        { val: '#22c55e', nombre: 'Verde', desc: 'Marcha' },
                        { val: '#ef4444', nombre: 'Rojo',  desc: 'Falla / Paro' },
                        { val: '#f59e0b', nombre: 'Ámbar', desc: 'Alerta' },
                        { val: '#3b82f6', nombre: 'Azul',  desc: 'Tensión' }
                    ].map(opt => {
                        const activo = (comp.color || '#22c55e').toLowerCase() === opt.val;
                        return `
                            <button type="button"
                                    class="sim-piloto-btn ${activo ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'color', '${opt.val}'); actualizarInspector();">
                                <span class="sim-piloto-dot" style="background:${opt.val}; box-shadow: 0 0 8px ${opt.val};"></span>
                                <span class="sim-piloto-info">
                                    <strong>${opt.nombre}</strong>
                                    <small>${opt.desc}</small>
                                </span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>` : ''}
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 4px;">
                <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                    <i class="fa-solid fa-rotate-right"></i> Rotar
                </button>
                <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                    <i class="fa-solid fa-clone"></i> Duplicar
                </button>
                <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                    <i class="fa-solid fa-trash-can"></i> Borrar
                </button>
            </div>
        </div>
    `;
}

function editarPropComp(id, prop, val) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (comp) {
        comp[prop] = val;
        guardarEstadoLocalSim();
    }
}

function editarPropWire(id, prop, val) {
    const w = estadoSim.wires.find(wire => wire.id === id);
    if (w) {
        w[prop] = val;
        guardarEstadoLocalSim();
    }
}

function obtenerTramosEmpalmados(startWireId) {
    const startWire = estadoSim.wires.find(w => w.id === startWireId);
    if (!startWire) return [];

    const pinCoords = new Set();
    estadoSim.components.forEach(c => {
        getWorldPins(c).forEach(p => {
            pinCoords.add(`${p.wx},${p.wy}`);
        });
    });

    const endpointToWires = new Map();
    estadoSim.wires.forEach(w => {
        const k1 = `${w.x1},${w.y1}`;
        const k2 = `${w.x2},${w.y2}`;
        if (!endpointToWires.has(k1)) endpointToWires.set(k1, []);
        if (!endpointToWires.has(k2)) endpointToWires.set(k2, []);
        endpointToWires.get(k1).push(w);
        endpointToWires.get(k2).push(w);
    });

    const visited = new Set([startWire.id]);
    const queue = [startWire];

    while (queue.length > 0) {
        const curr = queue.shift();
        const ends = [`${curr.x1},${curr.y1}`, `${curr.x2},${curr.y2}`];
        for (const ptKey of ends) {
            if (pinCoords.has(ptKey)) continue;
            const vecinos = endpointToWires.get(ptKey) || [];
            for (const nw of vecinos) {
                if (!visited.has(nw.id)) {
                    visited.add(nw.id);
                    queue.push(nw);
                }
            }
        }
    }

    return estadoSim.wires.filter(w => visited.has(w.id));
}

function setModoPintadoEmpalme(activo) {
    estadoSim.pintarCableEmpalmado = Boolean(activo);
    actualizarInspector();
}

function aplicarColorWire(wireId, wireType, customHex = null) {
    const w = estadoSim.wires.find(wire => wire.id === wireId);
    if (!w) return;

    if ((wireType === 'CUSTOM1' || wireType === 'CUSTOM2') && !customHex && !estadoSim.customWireColors[wireType]) {
        estadoSim.editingCustomSlot = wireType;
        actualizarInspector();
        return;
    }

    const hexFinal = (wireType === 'CUSTOM1' || wireType === 'CUSTOM2')
        ? (customHex || estadoSim.customWireColors[wireType] || '')
        : '';

    guardarSnapshotUndo();
    const objetivos = estadoSim.pintarCableEmpalmado ? obtenerTramosEmpalmados(wireId) : [w];
    objetivos.forEach(tramo => {
        tramo.wireType = wireType;
        tramo.customColor = hexFinal;
    });

    guardarEstadoLocalSim();
    actualizarInspector();

    if (estadoSim.pintarCableEmpalmado && objetivos.length > 1) {
        mostrarToastSim('Cable Pintado', `Color aplicado a ${objetivos.length} tramos empalmados.`);
    }
}

function alternarEditorColorOpcional() {
    estadoSim.editingCustomSlot = estadoSim.editingCustomSlot ? null : 'CUSTOM1';
    actualizarInspector();
}

function cerrarEditorColorOpcional() {
    estadoSim.editingCustomSlot = null;
    actualizarInspector();
}

function configurarColorOpcionalWire(slot, hexColor) {
    estadoSim.customWireColors[slot] = hexColor;
    guardarColoresCustomSim();

    if (estadoSim.selected?.kind === 'WIRE' && hexColor) {
        aplicarColorWire(estadoSim.selected.id, slot, hexColor);
    } else {
        if (!hexColor && estadoSim.selected?.kind === 'WIRE') {
            const w = estadoSim.wires.find(wire => wire.id === estadoSim.selected.id);
            if (w && w.wireType === slot) {
                w.wireType = 'AUTO';
                w.customColor = '';
            }
        }
        guardarEstadoLocalSim();
        actualizarInspector();
    }
}

function seleccionarSeccionWire(wireId, val) {
    const w = estadoSim.wires.find(wire => wire.id === wireId);
    if (!w) return;
    guardarSnapshotUndo();
    w.section = val;
    guardarEstadoLocalSim();
    actualizarInspector();
}

function actualizarMonitorTiempoReal() {
    const mon = document.getElementById('monitorTiempoReal');
    if (!mon) return;

    const filas = [];
    estadoSim.live.activeConverters.forEach(id => {
        const comp = estadoSim.components.find(c => c.id === id);
        if (!comp) return;
        const def = IEC_CATALOGO[comp.type];
        const vIn = comp.voltageIn ?? def.defaultVoltageIn;
        const vOut = comp.voltageOut ?? def.defaultVoltageOut;
        filas.push(`<div class="sim-diag-pill active"><span><b>${comp.tag}</b> (${vIn}V→${vOut}V)</span><span>ACTIVO</span></div>`);
    });

    estadoSim.live.energizedTags.forEach(tag => {
        filas.push(`<div class="sim-diag-pill active"><span>Bobina / Relé <b>${tag}</b></span><span>ENERGIZADO</span></div>`);
    });

    estadoSim.components.forEach(comp => {
        if (!esComponenteTimer(comp)) return;
        const tInfo = estadoSim.live.timerVisualInfo && estadoSim.live.timerVisualInfo[comp.id];
        if (tInfo && tInfo.counting) {
            filas.push(`<div class="sim-diag-pill" style="border-color:var(--ngc-warning); color:var(--ngc-warning);"><span>Timer <b>${comp.tag}</b> (${tInfo.label})</span><span>${tInfo.remainingSec}s</span></div>`);
        }
    });

    estadoSim.components.forEach(comp => {
        if (comp.type !== 'RELE_TERMICO_3P') return;
        const tripped = comp.closed === false;
        const heat = Math.round(estadoSim.live.thermalHeat[comp.id] || 0);
        const ir = comp.settingIr ?? 12;
        const iLoad = comp.simLoadCurrent ?? 10.5;
        if (tripped) {
            filas.push(`<div class="sim-diag-pill" style="border-color:var(--error-red); color:var(--error-red); font-weight:700;"><span>Relé <b>${comp.tag}</b> (Ir:${ir}A)</span><span>DISPARADO</span></div>`);
        } else if (heat > 2) {
            const warn = iLoad > ir * 1.05;
            const style = warn ? 'border-color:var(--ngc-warning); color:var(--ngc-warning);' : '';
            filas.push(`<div class="sim-diag-pill" style="${style}"><span>Relé <b>${comp.tag}</b> (${iLoad}A / Ir:${ir}A)</span><span>Temp: ${heat}%</span></div>`);
        }
    });

    Object.entries(estadoSim.live.motorStates).forEach(([id, st]) => {
        const comp = estadoSim.components.find(c => c.id === id);
        if (!comp) return;
        if (st.fault) {
            filas.push(`<div class="sim-diag-pill" style="border-color:var(--error-red); color:var(--error-red);"><span>Motor <b>${comp.tag}</b></span><span>${st.fault}</span></div>`);
        } else if (st.running) {
            const esDer = st.dir > 0;
            const giro = esDer ? '↻ DER (CW)' : '↺ IZQ (CCW)';
            const pillStyle = esDer ? '' : 'border-color:#06b6d4; color:#06b6d4; font-weight:700;';
            const mod = st.mode ? ` [${st.mode}]` : '';
            filas.push(`<div class="sim-diag-pill active" style="${pillStyle}"><span>Motor <b>${comp.tag}</b>${mod} (${st.iReal}A • ${st.rpm}RPM)</span><span>${giro}</span></div>`);
        }
    });

    mon.innerHTML = filas.length > 0
        ? filas.join('')
        : `<small style="color: var(--ngc-text-faded);">Circuito en reposo. Accioná térmicas o pulsadores para probar.</small>`;
}

// ==========================================================================
// 8. PUENTE DIRECTO CON MÓDULO MATERIALES (BOM AUTOMÁTICO)
// ==========================================================================
function exportarBOMAMateriales() {
    if (estadoSim.components.length === 0 || typeof IEC_CATALOGO === 'undefined') {
        mostrarToastSim('Tablero Vacío', 'Agregá componentes al circuito antes de exportar.');
        return;
    }

    const conteo = {};
    estadoSim.components.forEach(c => {
        if (c.type.startsWith('ALIM_')) return;
        const def = IEC_CATALOGO[c.type];
        if (!def) return;
        let desc = def.nombre;
        if (def.isConverter || def.isTransformer) {
            desc += ` (${c.voltageIn ?? def.defaultVoltageIn}V → ${c.voltageOut ?? def.defaultVoltageOut}V)`;
        } else if (c.type === 'CONTACTOR_3P') {
            const ie = c.ratedCurrent ?? 18;
            const cat = c.utilCategory || 'AC-3';
            const bV = c.coilVoltage ?? 220;
            const bT = c.coilCurrentType || 'AC';
            const na = c.auxNA ?? 1;
            const nc = c.auxNC ?? 1;
            desc += ` ${ie}A ${cat} (Bobina ${bV}V ${bT}, ${na}NA+${nc}NC)`;
        } else if (c.type === 'RELE_TERMICO_3P') {
            const rMin = c.rangeMin ?? 9;
            const rMax = c.rangeMax ?? 13;
            const ir = c.settingIr ?? 12;
            const cl = c.tripClass || '10A';
            const rst = c.resetMode === 'AUTO' ? 'Rearme Auto' : 'Rearme Manual';
            desc += ` ${rMin}-${rMax}A (Ajuste ${ir}A, Clase ${cl}, ${rst})`;
        } else if (c.type === 'MOTOR_1F' || c.type === 'MOTOR_3F' || c.type === 'MOTOR_3F_6B') {
            const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                ? obtenerEtiquetaPotenciaMotor(c.powerKw ?? def.defaultPowerKw).texto
                : `${c.powerKw || 2.2}kW`;
            const tens = typeof obtenerTensionesMotor === 'function'
                ? obtenerTensionesMotor(c).label
                : `${c.nominalVoltage || 380}V`;
            const poles = c.poles ?? (c.type === 'MOTOR_1F' ? 2 : 4);
            const ie = c.efficiencyClass || 'IE3';
            const mnt = c.mounting || 'B3';
            const ip = c.ipRating || 'IP55';
            desc += ` ${pot} ${tens} ${poles}P ${ie} ${mnt} ${ip}`;
        } else if (c.type === 'BOBINA_KM') {
            const bV = c.coilVoltage ?? 220;
            const bT = c.coilCurrentType === 'AC_DC' ? 'AC/DC' : (c.coilCurrentType || 'AC');
            const sup = c.suppressorType && c.suppressorType !== 'NINGUNO' ? `, Supresor ${c.suppressorType}` : '';
            desc += ` ${bV}V ${bT}${sup}`;
        } else if (esComponenteTimer(c)) {
            const modo = c.timerMode || (c.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
            const seg = ((c.delayMs ?? 3000) / 1000).toFixed(1);
            const bV = c.coilCurrentType === 'AC_DC' ? '24-240V AC/DC' : `${c.coilVoltage ?? 220}V ${c.coilCurrentType || 'AC'}`;
            desc += ` (${modo}, ${seg}s, ${bV})`;
        }
        conteo[desc] = (conteo[desc] || 0) + 1;
    });

    const items = Object.entries(conteo).map(([nombre, cantidad], idx) => ({
        id: Date.now() + idx,
        material: nombre,
        cantidad,
        unidad: 'UNID',
        nota: `Tablero: ${estadoSim.nombreProyecto}`
    }));

    if (items.length === 0) {
        mostrarToastSim('Sin Materiales', 'No hay dispositivos para computar.');
        return;
    }

    localStorage.setItem('villaser_import_materiales_desde_croquis', JSON.stringify({
        origen: 'simulador',
        proyecto: estadoSim.nombreProyecto,
        items,
        fecha: Date.now()
    }));

    mostrarToastSim('Exportando...', 'Abriendo módulo Materiales con el listado del tablero.');
    setTimeout(() => {
        window.location.href = '../materiales/index.html?import=croquis';
    }, 400);
}

// ==========================================================================
// 9. PLANTILLAS Y PERSISTENCIA EN FIREBASE FIRESTORE
// ==========================================================================
function abrirModalPlantillas() {
    document.getElementById('modalPlantillas')?.classList.remove('oculto');
}

function cerrarModal(id) {
    document.getElementById(id)?.classList.add('oculto');
}

function cargarPlantilla(clave, silencioso = false) {
    if (typeof PLANTILLAS_CIRCUITOS === 'undefined') {
        mostrarToastSim('Error de Librería', 'No se cargó libreria-iec.js.');
        return;
    }
    const tpl = PLANTILLAS_CIRCUITOS[clave];
    if (!tpl) return;
    if (estadoSim.simulating) toggleSimulacion();

    estadoSim.nombreProyecto = tpl.nombre;
    estadoSim.components = JSON.parse(JSON.stringify(tpl.components));
    estadoSim.wires = JSON.parse(JSON.stringify(tpl.wires));
    normalizarEmpalmesCables();

    estadoSim.selected = null;
    estadoSim.undoStack = [];

    const titleEl = document.getElementById('uiProyectoNombre');
    if (titleEl) titleEl.textContent = tpl.nombre;
    cerrarModal('modalPlantillas');
    guardarEstadoLocalSim();
    actualizarInspector();
    setTimeout(centrarCamara, 50);

    if (!silencioso) mostrarToastSim('Esquema Cargado', tpl.nombre);
}

let db = null;
let uidSeguroSim = null;

function inicializarFirebaseSim() {
    try {
        if (typeof firebase !== 'undefined') {
            if (!firebase.apps.length && typeof firebaseConfig !== 'undefined') {
                firebase.initializeApp(firebaseConfig);
            }
            if (firebase.apps.length > 0) {
                if (!db) db = firebase.firestore();
                if (typeof firebase.auth === 'function') {
                    firebase.auth().onAuthStateChanged(user => {
                        uidSeguroSim = user ? user.uid : null;
                        if (user) window.currentUserUid = user.uid;
                    });
                }
            }
        }
    } catch (e) {
        console.warn('Error inicializando Firebase en Simulador:', e);
    }
}

inicializarFirebaseSim();

function obtenerUidSim() {
    if (!db) inicializarFirebaseSim();
    if (uidSeguroSim) return uidSeguroSim;
    if (typeof window.currentUserUid !== 'undefined' && window.currentUserUid) return window.currentUserUid;
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        uidSeguroSim = firebase.auth().currentUser.uid;
        return uidSeguroSim;
    }
    return null;
}

function abrirModalGuardarSim() {
    document.getElementById('inputNombreProyectoSim').value = estadoSim.nombreProyecto || '';
    document.getElementById('modalGuardarSim')?.classList.remove('oculto');
}

async function guardarProyectoEnNube() {
    const uid = obtenerUidSim();
    if (!uid || !db) {
        mostrarToastSim('Sin Sesión', 'Iniciá sesión en el menú principal para guardar en la nube.');
        return;
    }
    const nombre = document.getElementById('inputNombreProyectoSim').value.trim() || 'Esquema Sin Título';
    estadoSim.nombreProyecto = nombre;
    document.getElementById('uiProyectoNombre').textContent = nombre;
    guardarEstadoLocalSim();

    const docId = nombre
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\-]+/g, '_')
        .replace(/^_+|_+$/g, '') || ('esquema_' + Date.now());

    const btnGuardar = document.getElementById('btnConfirmarGuardarSim');
    const htmlOriginal = btnGuardar ? btnGuardar.innerHTML : '';
    if (btnGuardar) {
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando...';
    }

    try {
        await db.collection('perfiles').doc(uid).collection('borradores_simulador').doc(docId).set({
            nombre,
            components: estadoSim.components,
            wires: estadoSim.wires,
            actualizado: firebase.firestore.FieldValue.serverTimestamp()
        });
        cerrarModal('modalGuardarSim');
        mostrarToastSim('Guardado en Nube', `"${nombre}" sincronizado correctamente.`);
    } catch (err) {
        console.error('Error Firestore Simulador:', err);
        mostrarToastSim('Error', 'No se pudo guardar en Firestore.');
    } finally {
        if (btnGuardar) {
            btnGuardar.disabled = false;
            btnGuardar.innerHTML = htmlOriginal;
        }
    }
}

async function abrirModalBorradoresSim() {
    const uid = obtenerUidSim();
    const modal = document.getElementById('modalBorradores');
    const lista = document.getElementById('listaBorradoresSim');
    if (!modal || !lista) return;

    modal.classList.remove('oculto');
    if (!uid || !db) {
        lista.innerHTML = `<p style="text-align:center; color:var(--ngc-text-faded);">Iniciá sesión para ver tus esquemas guardados.</p>`;
        return;
    }

    lista.innerHTML = `<p style="text-align:center; color:var(--ngc-text-faded);">Cargando esquemas...</p>`;
    try {
        const snap = await db.collection('perfiles').doc(uid).collection('borradores_simulador').get();
        if (snap.empty) {
            lista.innerHTML = `<p style="text-align:center; color:var(--ngc-text-faded);">Aún no guardaste esquemas en la nube.</p>`;
            return;
        }
        lista.innerHTML = '';
        snap.forEach(doc => {
            const d = doc.data();
            const item = document.createElement('div');
            item.className = 'modal-list-item';
            item.innerHTML = `
                <div>
                    <h4>${d.nombre || doc.id}</h4>
                    <small>${(d.components || []).length} símbolos • ${(d.wires || []).length} tramos</small>
                </div>
                <button type="button" class="corp-btn-small">Abrir</button>
            `;
            item.querySelector('button').onclick = () => {
                if (estadoSim.simulating) toggleSimulacion();
                estadoSim.nombreProyecto = d.nombre || doc.id;
                estadoSim.components = d.components || [];
                estadoSim.wires = d.wires || [];
                normalizarEmpalmesCables();
                document.getElementById('uiProyectoNombre').textContent = estadoSim.nombreProyecto;
                cerrarModal('modalBorradores');
                guardarEstadoLocalSim();
                setTimeout(centrarCamara, 50);
                mostrarToastSim('Esquema Abierto', estadoSim.nombreProyecto);
            };
            lista.appendChild(item);
        });
    } catch (e) {
        console.error('Error leyendo borradores Simulador:', e);
        lista.innerHTML = `<p style="text-align:center; color:var(--error-red);">Error al leer borradores.</p>`;
    }
}

let toastSimTimer = null;

function ocultarToastSim() {
    if (toastSimTimer) {
        clearTimeout(toastSimTimer);
        toastSimTimer = null;
    }
    const t = document.getElementById('toastSim');
    if (t) t.classList.remove('mostrar');
}

function mostrarToastSim(titulo, msg) {
    const t = document.getElementById('toastSim');
    if (!t) return;
    if (toastSimTimer) clearTimeout(toastSimTimer);

    document.getElementById('toastSimTitle').textContent = titulo;
    document.getElementById('toastSimMsg').textContent = msg;
    t.classList.add('mostrar');

    toastSimTimer = setTimeout(() => {
        ocultarToastSim();
    }, 2500);
}
