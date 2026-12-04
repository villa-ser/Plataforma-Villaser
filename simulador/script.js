/* ========================================================================== */
/* VILLASER GESTIÓN - MOTOR CAD Y SIMULADOR ELÉCTRICO EN VIVO (ETAPA 1)       */
/* ========================================================================== */

const GRID = 20;

const estadoSim = {
    nombreProyecto: 'Arranque Directo 3F',
    simulating: false,
    tool: 'SELECT', // 'SELECT' | 'WIRE' | 'PLACE'
    placingType: null,
    selected: null, // { kind: 'COMP' | 'WIRE', id }
    components: [],
    wires: [],
    undoStack: [],

    // Cámara y gestos
    camera: { x: 40, y: 20, zoom: 1 },
    panning: false,
    panStart: { x: 0, y: 0 },
    draggingComp: null,
    dragOffset: { x: 0, y: 0 },
    wireDraft: null, // { x1, y1, x2, y2, invertCorner }
    mouseGrid: { x: 0, y: 0 },
    momentaryPressedId: null,

    // Estado eléctrico calculado en tiempo real
    live: {
        netPotentials: new Map(), // "x,y" -> Set(['L1','N',...])
        shortCircuit: false,
        shortMessage: '',
        energizedTags: new Set(),
        litComponents: new Set(),
        motorStates: {},
        timers: {},        // compId -> { elapsedMs, offRemainingMs }
        timerProgress: {}  // compId -> 0..1
    }
};

let canvas, ctx;
let lastTickTime = performance.now();

// ==========================================================================
// 1. INICIALIZACIÓN Y MENÚ INFERIOR PWA
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('simCanvas');
    ctx = canvas.getContext('2d');

    inicializarFooterModulos();
    renderizarPaletaSimbolos();
    cargarPlantilla('ARRANQUE_DIRECTO', true);
    ajustarTamanoCanvas();
    inicializarEventosCanvas();

    window.addEventListener('resize', ajustarTamanoCanvas);
    requestAnimationFrame(buclePrincipal);
});

function inicializarFooterModulos() {
    const footer = document.getElementById('corpFooterMenu');
    if (!footer) return;
    const modulos = [
        { nombre: 'Inicio', icon: 'fa-house', url: '../index.html' },
        { nombre: 'Simulador', icon: 'fa-microchip', url: '#', active: true },
        { nombre: 'Unifilar', icon: 'fa-diagram-project', url: '../unifilar/index.html' },
        { nombre: 'Topográfico', icon: 'fa-table-cells', url: '../topografico/index.html' },
        { nombre: 'Potencia', icon: 'fa-bolt', url: '../potencia/index.html' },
        { nombre: 'Materiales', icon: 'fa-boxes-stacked', url: '../materiales/index.html' },
        { nombre: 'Presupuestos', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html' }
    ];
    modulos.forEach(mod => {
        const btn = document.createElement('button');
        btn.className = `corp-nav-item ${mod.active ? 'active' : ''}`;
        btn.innerHTML = `<i class="fa-solid ${mod.icon}"></i><span>${mod.nombre}</span>`;
        btn.onclick = () => { if (!mod.active) window.location.replace(mod.url); };
        footer.appendChild(btn);
    });
}

function ajustarTamanoCanvas() {
    const stage = document.getElementById('canvasStage');
    if (!stage || !canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = stage.clientWidth * dpr;
    canvas.height = stage.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ==========================================================================
// 2. PALETA DE SÍMBOLOS IEC Y MODO HÍBRIDO MÓVIL
// ==========================================================================
function renderizarPaletaSimbolos(filtro = '') {
    const cont = document.getElementById('contenedorPaletaIEC');
    if (!cont) return;
    cont.innerHTML = '';

    const q = filtro.trim().toLowerCase();
    const porCat = {};

    Object.entries(IEC_CATALOGO).forEach(([type, def]) => {
        if (q && !def.nombre.toLowerCase().includes(q) && !def.categoria.toLowerCase().includes(q)) return;
        if (!porCat[def.categoria]) porCat[def.categoria] = [];
        porCat[def.categoria].push({ type, def });
    });

    Object.entries(porCat).forEach(([cat, items]) => {
        const sec = document.createElement('div');
        sec.innerHTML = `<div class="sim-cat-title">${cat}</div>`;
        const grid = document.createElement('div');
        grid.className = 'sim-cat-grid';

        items.forEach(({ type, def }) => {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `sim-sym-card ${estadoSim.tool === 'PLACE' && estadoSim.placingType === type ? 'active' : ''}`;
            card.innerHTML = `<canvas width="64" height="64"></canvas><span>${def.nombre}</span>`;
            card.onclick = () => {
                if (estadoSim.simulating) toggleSimulacion();
                estadoSim.tool = 'PLACE';
                estadoSim.placingType = type;
                actualizarBotonesHerramienta();
                renderizarPaletaSimbolos(document.getElementById('buscadorSimbolos').value);
                if (window.innerWidth < 992) document.body.classList.remove('mobile-edit-open');
                actualizarHudAyuda(`Hacé clic en el lienzo para insertar: ${def.nombre}`);
            };

            const mini = card.querySelector('canvas').getContext('2d');
            mini.translate(32, 32);
            mini.scale(0.52, 0.52);
            mini.lineWidth = 2.4;
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            def.draw(mini, { tag: def.defaultTag, closed: def.defaultClosed ?? true, color: def.defaultColor }, {
                stroke: isLight ? '#0f172a' : '#e4e6eb',
                text: isLight ? '#0f172a' : '#e4e6eb'
            }, null);

            grid.appendChild(card);
        });

        sec.appendChild(grid);
        cont.appendChild(sec);
    });
}

function filtrarPaletaSimbolos(val) {
    renderizarPaletaSimbolos(val);
}

function toggleModoEdicionMovil() {
    document.body.classList.toggle('mobile-edit-open');
}

function actualizarBotonesHerramienta() {
    document.getElementById('btnToolSelect')?.classList.toggle('active', estadoSim.tool === 'SELECT');
    document.getElementById('btnToolWire')?.classList.toggle('active', estadoSim.tool === 'WIRE');
}

function setHerramienta(tool) {
    if (estadoSim.simulating && tool !== 'SELECT') toggleSimulacion();
    estadoSim.tool = tool;
    estadoSim.placingType = null;
    estadoSim.wireDraft = null;
    actualizarBotonesHerramienta();
    renderizarPaletaSimbolos(document.getElementById('buscadorSimbolos')?.value || '');

    if (tool === 'WIRE') {
        actualizarHudAyuda('Clic en un borne de inicio y luego clic en el borne destino (Tab cambia esquina)');
    } else {
        actualizarHudAyuda('Arrastrá componentes, seleccioná cables o presioná F5 para simular');
    }
}

function actualizarHudAyuda(txt) {
    const el = document.getElementById('hudAyuda');
    if (el) el.textContent = txt;
}

// ==========================================================================
// 3. COORDENADAS, ROTACIÓN DE PINES Y AUTO-EMPALMES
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
    const def = IEC_CATALOGO[comp.type];
    if (!def) return [];
    const rot = ((comp.rot || 0) % 360 + 360) % 360;
    return def.pins.map(p => {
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
    actualizarInspector();
}

function agregarCableOrtogonal(x1, y1, x2, y2, invertCorner = false) {
    x1 = snapGrid(x1); y1 = snapGrid(y1);
    x2 = snapGrid(x2); y2 = snapGrid(y2);
    if (x1 === x2 && y1 === y2) return;

    const nuevos = [];
    if (x1 === x2 || y1 === y2) {
        nuevos.push({ id: 'w_' + Date.now() + Math.random(), x1, y1, x2, y2 });
    } else if (!invertCorner) {
        nuevos.push({ id: 'w_' + Date.now() + '_1', x1, y1, x2, y2: y1 });
        nuevos.push({ id: 'w_' + Date.now() + '_2', x1: x2, y1, x2, y2 });
    } else {
        nuevos.push({ id: 'w_' + Date.now() + '_1', x1, y1, x1, y2 });
        nuevos.push({ id: 'w_' + Date.now() + '_2', x1, y1: y2, x2, y2 });
    }

    nuevos.forEach(seg => insertarSegmentoConEmpalmes(seg));
}

function insertarSegmentoConEmpalmes(seg) {
    // Divide cables existentes si el extremo cae sobre un tramo recto (T-junction)
    const puntos = [{ x: seg.x1, y: seg.y1 }, { x: seg.x2, y: seg.y2 }];
    puntos.forEach(pt => {
        const divididos = [];
        estadoSim.wires.forEach(w => {
            if (puntoSobreInteriorSegmento(pt.x, pt.y, w)) {
                divididos.push({ id: 'w_' + Math.random(), x1: w.x1, y1: w.y1, x2: pt.x, y2: pt.y });
                divididos.push({ id: 'w_' + Math.random(), x1: pt.x, y1: pt.y, x2: w.x2, y2: w.y2 });
            } else {
                divididos.push(w);
            }
        });
        estadoSim.wires = divididos;
    });
    estadoSim.wires.push(seg);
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

// ==========================================================================
// 4. EVENTOS DE MOUSE, TECLADO Y GESTOS TÁCTILES
// ==========================================================================
function inicializarEventosCanvas() {
    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const wPos = screenToWorld(sx, sy);
        const gx = snapGrid(wPos.x);
        const gy = snapGrid(wPos.y);

        // Botón central o Alt -> Paneo
        if (e.button === 1 || e.altKey) {
            estadoSim.panning = true;
            estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
            return;
        }

        // MODO SIMULACIÓN EN VIVO: Interactuar con protecciones, pulsadores y setas
        if (estadoSim.simulating) {
            const hit = detectarComponenteEnPunto(wPos.x, wPos.y);
            if (hit) {
                const def = IEC_CATALOGO[hit.type];
                if (def.interactive === 'TOGGLE' || def.interactive === 'LATCH_NC') {
                    hit.closed = !hit.closed;
                    actualizarControlesRapidosMovil();
                } else if (def.interactive === 'MOMENTARY_NA') {
                    hit.closed = true;
                    estadoSim.momentaryPressedId = hit.id;
                } else if (def.interactive === 'MOMENTARY_NC') {
                    hit.closed = false;
                    estadoSim.momentaryPressedId = hit.id;
                }
            } else {
                estadoSim.panning = true;
                estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
            }
            return;
        }

        // MODO EDICIÓN: Insertar símbolo nuevo
        if (estadoSim.tool === 'PLACE' && estadoSim.placingType) {
            guardarSnapshotUndo();
            const def = IEC_CATALOGO[estadoSim.placingType];
            const count = estadoSim.components.filter(c => def.prefijo && c.tag.startsWith(def.prefijo)).length + 1;
            const nuevo = {
                id: 'comp_' + Date.now(),
                type: estadoSim.placingType,
                tag: def.prefijo === 'X' ? def.defaultTag : `${def.prefijo}${count}`,
                x: gx,
                y: gy,
                rot: 0,
                closed: def.defaultClosed ?? true,
                delayMs: def.defaultDelayMs || 3000,
                color: def.defaultColor || '#22c55e'
            };
            estadoSim.components.push(nuevo);
            estadoSim.selected = { kind: 'COMP', id: nuevo.id };
            setHerramienta('SELECT');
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
            }
            return;
        }

        // MODO EDICIÓN: Seleccionar y arrastrar
        const hitComp = detectarComponenteEnPunto(wPos.x, wPos.y);
        if (hitComp) {
            estadoSim.selected = { kind: 'COMP', id: hitComp.id };
            estadoSim.draggingComp = hitComp;
            estadoSim.dragOffset = { x: gx - hitComp.x, y: gy - hitComp.y };
            guardarSnapshotUndo();
            actualizarInspector();
            return;
        }

        const hitWire = detectarCableEnPunto(wPos.x, wPos.y);
        if (hitWire) {
            estadoSim.selected = { kind: 'WIRE', id: hitWire.id };
            actualizarInspector();
            return;
        }

        // Clic vacío: deseleccionar y permitir paneo
        estadoSim.selected = null;
        actualizarInspector();
        estadoSim.panning = true;
        estadoSim.panStart = { x: sx - estadoSim.camera.x, y: sy - estadoSim.camera.y };
    });

    canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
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

        if (estadoSim.draggingComp && !estadoSim.simulating) {
            estadoSim.draggingComp.x = snapGrid(gx - estadoSim.dragOffset.x);
            estadoSim.draggingComp.y = snapGrid(gy - estadoSim.dragOffset.y);
        }

        if (estadoSim.wireDraft) {
            estadoSim.wireDraft.x2 = gx;
            estadoSim.wireDraft.y2 = gy;
        }
    });

    const soltarPuntero = () => {
        estadoSim.panning = false;
        estadoSim.draggingComp = null;

        if (estadoSim.momentaryPressedId) {
            const comp = estadoSim.components.find(c => c.id === estadoSim.momentaryPressedId);
            if (comp) {
                const def = IEC_CATALOGO[comp.type];
                comp.closed = def.interactive === 'MOMENTARY_NC';
            }
            estadoSim.momentaryPressedId = null;
        }
    };

    canvas.addEventListener('pointerup', soltarPuntero);
    canvas.addEventListener('pointercancel', soltarPuntero);

    // Zoom con rueda del mouse
    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.12 : -0.12;
        ajustarZoom(delta, e.offsetX, e.offsetY);
    }, { passive: false });

    // Atajos de teclado profesionales
    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;

        if (e.key === 'F5') { e.preventDefault(); toggleSimulacion(); }
        if (e.key === 'Escape') { estadoSim.wireDraft = null; setHerramienta('SELECT'); }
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
    });
}

function detectarComponenteEnPunto(wx, wy) {
    for (let i = estadoSim.components.length - 1; i >= 0; i--) {
        const c = estadoSim.components[i];
        if (Math.abs(wx - c.x) <= 34 && Math.abs(wy - c.y) <= 38) return c;
    }
    return null;
}

function detectarCableEnPunto(wx, wy) {
    for (const w of estadoSim.wires) {
        const minX = Math.min(w.x1, w.x2) - 8;
        const maxX = Math.max(w.x1, w.x2) + 8;
        const minY = Math.min(w.y1, w.y2) - 8;
        const maxY = Math.max(w.y1, w.y2) + 8;
        if (wx >= minX && wx <= maxX && wy >= minY && wy <= maxY) return w;
    }
    return null;
}

function rotarSeleccion() {
    if (!estadoSim.selected || estadoSim.selected.kind !== 'COMP') return;
    const comp = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!comp) return;
    guardarSnapshotUndo();
    comp.rot = ((comp.rot || 0) + 90) % 360;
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
    actualizarInspector();
}

function ajustarZoom(delta, cx = null, cy = null) {
    const oldZoom = estadoSim.camera.zoom;
    const newZoom = Math.min(2.4, Math.max(0.4, Number((oldZoom + delta).toFixed(2))));
    if (cx !== null && cy !== null) {
        estadoSim.camera.x = cx - (cx - estadoSim.camera.x) * (newZoom / oldZoom);
        estadoSim.camera.y = cy - (cy - estadoSim.camera.y) * (newZoom / oldZoom);
    }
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
        minX = Math.min(minX, c.x - 50);
        minY = Math.min(minY, c.y - 50);
        maxX = Math.max(maxX, c.x + 50);
        maxY = Math.max(maxY, c.y + 70);
    });
    const stage = document.getElementById('canvasStage');
    const w = stage.clientWidth;
    const h = stage.clientHeight - (window.innerWidth < 992 ? 95 : 50);
    const zoom = Math.min(1.35, Math.max(0.45, Math.min(w / (maxX - minX), h / (maxY - minY))));
    estadoSim.camera.zoom = zoom;
    estadoSim.camera.x = (w - (maxX - minX) * zoom) / 2 - minX * zoom;
    estadoSim.camera.y = (h - (maxY - minY) * zoom) / 2 - minY * zoom + 10;
    const lbl = document.getElementById('hudZoomPct');
    if (lbl) lbl.textContent = `${Math.round(zoom * 100)}%`;
}

// ==========================================================================
// 5. MOTOR DE SIMULACIÓN ELÉCTRICA (NETLIST + BFS + TIMERS + MOTORES 3F)
// ==========================================================================
function toggleSimulacion() {
    estadoSim.simulating = !estadoSim.simulating;
    estadoSim.wireDraft = null;
    estadoSim.selected = null;

    const btn = document.getElementById('btnSimPlay');
    const sub = document.getElementById('uiEstadoSistema');

    if (estadoSim.simulating) {
        document.body.classList.remove('mobile-edit-open');
        resetearFallasSim();
        btn.classList.add('running');
        btn.innerHTML = '<i class="fa-solid fa-stop"></i> <span>DETENER (F5)</span>';
        if (sub) sub.textContent = 'SIMULACIÓN EN VIVO • Tocá pulsadores y protecciones';
        actualizarControlesRapidosMovil();
    } else {
        btn.classList.remove('running');
        btn.innerHTML = '<i class="fa-solid fa-play"></i> <span>SIMULAR (F5)</span>';
        if (sub) sub.textContent = 'Modo Edición • Grilla 20px';
        estadoSim.live.netPotentials.clear();
        estadoSim.live.energizedTags.clear();
        estadoSim.live.litComponents.clear();
        estadoSim.live.motorStates = {};
        estadoSim.live.timers = {};
        estadoSim.live.timerProgress = {};
        document.getElementById('bannerFallaSim')?.classList.add('oculto');
        document.getElementById('mobilePulsadoresRapidos').innerHTML = '';
    }
    actualizarInspector();
}

function resetearFallasSim() {
    estadoSim.live.shortCircuit = false;
    estadoSim.live.shortMessage = '';
    document.getElementById('bannerFallaSim')?.classList.add('oculto');
}

function actualizarControlesRapidosMovil() {
    const cont = document.getElementById('mobilePulsadoresRapidos');
    if (!cont) return;
    cont.innerHTML = '';
    if (!estadoSim.simulating) return;

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def || !def.interactive) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `sim-touch-btn ${comp.closed ? 'is-on' : ''} ${def.interactive.includes('NC') ? 'is-nc' : ''}`;
        btn.textContent = `${comp.tag} (${comp.closed ? 'ON' : 'OFF'})`;

        if (def.interactive === 'TOGGLE' || def.interactive === 'LATCH_NC') {
            btn.onclick = () => {
                comp.closed = !comp.closed;
                actualizarControlesRapidosMovil();
            };
        } else if (def.interactive === 'MOMENTARY_NA') {
            btn.onpointerdown = () => { comp.closed = true; btn.classList.add('is-on'); };
            btn.onpointerup = btn.onpointerleave = () => { comp.closed = false; btn.classList.remove('is-on'); };
        } else if (def.interactive === 'MOMENTARY_NC') {
            btn.onpointerdown = () => { comp.closed = false; btn.classList.remove('is-on'); };
            btn.onpointerup = btn.onpointerleave = () => { comp.closed = true; btn.classList.add('is-on'); };
        }
        cont.appendChild(btn);
    });
}

function ejecutarPasoSimulacion(dtMs) {
    if (!estadoSim.simulating) return;

    // 1. Construir grafo de continuidad (Nodos por coordenada "x,y")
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

    const sourceSeeds = []; // { key, potential }

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const wPins = getWorldPins(comp);
        const pinMap = {};
        wPins.forEach(p => {
            const k = `${p.wx},${p.wy}`;
            pinMap[p.id] = k;
            if (!adj.has(k)) adj.set(k, []);
            if (p.source) sourceSeeds.push({ key: k, potential: p.source });
        });

        if (typeof def.links === 'function') {
            const pairs = def.links(comp, estadoSim.live);
            pairs.forEach(([pA, pB]) => {
                if (pinMap[pA] && pinMap[pB]) addEdge(pinMap[pA], pinMap[pB]);
            });
        }
    });

    // 2. Propagación de potenciales desde fuentes (BFS)
    const netPotentials = new Map();
    sourceSeeds.forEach(({ key, potential }) => {
        const visited = new Set([key]);
        const queue = [key];
        while (queue.length > 0) {
            const curr = queue.shift();
            if (!netPotentials.has(curr)) netPotentials.set(curr, new Set());
            netPotentials.get(curr).add(potential);

            const neighbors = adj.get(curr) || [];
            for (const nxt of neighbors) {
                if (!visited.has(nxt)) {
                    visited.add(nxt);
                    queue.push(nxt);
                }
            }
        }
    });
    estadoSim.live.netPotentials = netPotentials;

    // 3. Detección de cortocircuitos (dos fuentes distintas de potencia en el mismo nodo)
    let cortoDetectado = null;
    netPotentials.forEach((pots) => {
        const activas = [...pots].filter(p => ['L1', 'L2', 'L3', 'N'].includes(p));
        if (activas.length > 1) {
            cortoDetectado = `¡CORTOCIRCUITO DETECTADO entre ${activas.join(' y ')}!`;
        }
    });

    if (cortoDetectado) {
        estadoSim.live.shortCircuit = true;
        estadoSim.live.shortMessage = cortoDetectado;
        const banner = document.getElementById('bannerFallaSim');
        const txt = document.getElementById('textoFallaSim');
        if (banner && txt) {
            txt.textContent = cortoDetectado;
            banner.classList.remove('oculto');
        }
        // Disparo magnético automático de térmicas y guardamotores
        estadoSim.components.forEach(c => {
            if (c.type.startsWith('TERMICA_') || c.type.startsWith('GUARDAMOTOR_')) c.closed = false;
        });
        actualizarControlesRapidosMovil();
        return;
    }

    // 4. Evaluar Bobinas, Temporizadores TON/TOF, Pilotos y Motores
    const nextEnergizedTags = new Set();
    const nextLit = new Set();
    const nextMotors = {};

    const tieneDiferenciaPotencial = (setA, setB) => {
        if (!setA || !setB) return false;
        const vivas = ['L1', 'L2', 'L3', 'N'];
        for (const a of setA) {
            if (!vivas.includes(a)) continue;
            for (const b of setB) {
                if (vivas.includes(b) && a !== b) return true;
            }
        }
        return false;
    };

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const wPins = getWorldPins(comp);
        const pots = {};
        wPins.forEach(p => { pots[p.id] = netPotentials.get(`${p.wx},${p.wy}`) || new Set(); });

        // Bobinas y Temporizadores
        if (def.isCoil) {
            const powered = tieneDiferenciaPotencial(pots.A1, pots.A2);
            const delay = comp.delayMs || 3000;
            if (!estadoSim.live.timers[comp.id]) {
                estadoSim.live.timers[comp.id] = { elapsedMs: 0, offRemainingMs: 0, active: false };
            }
            const tState = estadoSim.live.timers[comp.id];

            if (def.isCoil === 'NORMAL') {
                if (powered) nextEnergizedTags.add(comp.tag);
            } else if (def.isCoil === 'TON') {
                if (powered) {
                    tState.elapsedMs = Math.min(delay, tState.elapsedMs + dtMs);
                    estadoSim.live.timerProgress[comp.id] = tState.elapsedMs / delay;
                    if (tState.elapsedMs >= delay) nextEnergizedTags.add(comp.tag);
                } else {
                    tState.elapsedMs = 0;
                    estadoSim.live.timerProgress[comp.id] = 0;
                }
            } else if (def.isCoil === 'TOF') {
                if (powered) {
                    tState.offRemainingMs = delay;
                    estadoSim.live.timerProgress[comp.id] = 1;
                    nextEnergizedTags.add(comp.tag);
                } else if (tState.offRemainingMs > 0) {
                    tState.offRemainingMs = Math.max(0, tState.offRemainingMs - dtMs);
                    estadoSim.live.timerProgress[comp.id] = tState.offRemainingMs / delay;
                    nextEnergizedTags.add(comp.tag);
                }
            }
        }

        // Pilotos
        if (def.isPilot && tieneDiferenciaPotencial(pots.X1, pots.X2)) {
            nextLit.add(comp.id);
        }

        // Motor 1F
        if (def.isMotor1F) {
            const run1F = tieneDiferenciaPotencial(pots.U1, pots.U2);
            nextMotors[comp.id] = { running: run1F, dir: 1, fault: null };
        }

        // Motor 3F (Verifica las 3 fases y secuencia de giro)
        if (def.isMotor3F) {
            const pU = [...pots.U1].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pV = [...pots.V1].find(x => ['L1', 'L2', 'L3'].includes(x));
            const pW = [...pots.W1].find(x => ['L1', 'L2', 'L3'].includes(x));
            const unicas = new Set([pU, pV, pW].filter(Boolean));

            if (unicas.size === 3) {
                const seq = `${pU}-${pV}-${pW}`;
                const horarias = ['L1-L2-L3', 'L2-L3-L1', 'L3-L1-L2'];
                const dir = horarias.includes(seq) ? 1 : -1;
                nextMotors[comp.id] = { running: true, dir, fault: null };
            } else if (unicas.size > 0) {
                nextMotors[comp.id] = { running: false, dir: 0, fault: 'FALTA DE FASE' };
            } else {
                nextMotors[comp.id] = { running: false, dir: 0, fault: null };
            }
        }
    });

    estadoSim.live.energizedTags = nextEnergizedTags;
    estadoSim.live.litComponents = nextLit;
    estadoSim.live.motorStates = nextMotors;

    actualizarMonitorTiempoReal();
}

// ==========================================================================
// 6. RENDERIZADO CANVAS 2D (GRILLA, CABLES CON TENSIÓN Y SÍMBOLOS)
// ==========================================================================
function buclePrincipal(now) {
    const dt = Math.min(100, now - lastTickTime);
    lastTickTime = now;

    if (estadoSim.simulating) ejecutarPasoSimulacion(dt);
    dibujarEscenaCanvas();
    requestAnimationFrame(buclePrincipal);
}

function dibujarEscenaCanvas() {
    if (!ctx || !canvas) return;
    const stage = document.getElementById('canvasStage');
    const w = stage.clientWidth;
    const h = stage.clientHeight;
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

    ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.12)';
    for (let gx = startX; gx < endX; gx += step) {
        for (let gy = startY; gy < endY; gy += step) {
            ctx.fillRect(gx - 0.8, gy - 0.8, 1.6, 1.6);
        }
    }

    // 2. Cables y nodos de empalme
    const nodeCounts = new Map();
    estadoSim.wires.forEach(wire => {
        const k1 = `${wire.x1},${wire.y1}`;
        const k2 = `${wire.x2},${wire.y2}`;
        nodeCounts.set(k1, (nodeCounts.get(k1) || 0) + 1);
        nodeCounts.set(k2, (nodeCounts.get(k2) || 0) + 1);

        const isSelected = estadoSim.selected?.kind === 'WIRE' && estadoSim.selected?.id === wire.id;
        let strokeColor = isLight ? '#334155' : '#94a3b8';

        if (estadoSim.simulating) {
            const pots = estadoSim.live.netPotentials.get(k1);
            if (pots && pots.size > 0) {
                if (pots.size > 1 && [...pots].filter(p => p !== 'PE').length > 1) strokeColor = '#ef4444';
                else if (pots.has('L1')) strokeColor = '#ef4444';
                else if (pots.has('L2')) strokeColor = '#f59e0b';
                else if (pots.has('L3')) strokeColor = '#8b5cf6';
                else if (pots.has('N'))  strokeColor = '#3b82f6';
                else if (pots.has('PE')) strokeColor = '#22c55e';
            }
        }
        if (isSelected) strokeColor = '#2374E1';

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isSelected ? 3.5 : 2.4;
        ctx.beginPath();
        ctx.moveTo(wire.x1, wire.y1);
        ctx.lineTo(wire.x2, wire.y2);
        ctx.stroke();
    });

    // Puntos de empalme (3 o más cables en un mismo punto)
    nodeCounts.forEach((count, key) => {
        if (count >= 3) {
            const [nx, ny] = key.split(',').map(Number);
            ctx.fillStyle = isLight ? '#0f172a' : '#e4e6eb';
            ctx.beginPath();
            ctx.arc(nx, ny, 3.6, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // 3. Cable en borrador (mientras se dibuja)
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

    // 4. Componentes IEC
    const themeColors = {
        stroke: isLight ? '#0f172a' : '#e4e6eb',
        text: isLight ? '#0f172a' : '#e4e6eb'
    };

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const isSel = estadoSim.selected?.kind === 'COMP' && estadoSim.selected?.id === comp.id;

        ctx.save();
        ctx.translate(comp.x, comp.y);
        ctx.rotate(((comp.rot || 0) * Math.PI) / 180);
        ctx.lineWidth = 2.1;

        if (isSel) {
            ctx.strokeStyle = 'rgba(35, 116, 225, 0.7)';
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(-32, -38, 64, 76);
            ctx.setLineDash([]);
        }

        def.draw(ctx, comp, themeColors, estadoSim.simulating ? estadoSim.live : null);
        ctx.restore();

        // Etiqueta del componente (KM1, Q1, S1, etc.)
        ctx.fillStyle = isSel ? '#2374E1' : themeColors.text;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(comp.tag || '', comp.x + 26, comp.y + 4);

        // Bornes de conexión en modo edición
        if (!estadoSim.simulating) {
            const wPins = getWorldPins(comp);
            wPins.forEach(p => {
                ctx.fillStyle = '#2374E1';
                ctx.beginPath();
                ctx.arc(p.wx, p.wy, 2.8, 0, Math.PI * 2);
                ctx.fill();
            });
        }
    });

    // Cursor de grilla activo
    if (!estadoSim.simulating && (estadoSim.tool === 'WIRE' || estadoSim.tool === 'PLACE')) {
        ctx.strokeStyle = '#2374E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(estadoSim.mouseGrid.x, estadoSim.mouseGrid.y, 5, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

// ==========================================================================
// 7. INSPECTOR DE PROPIEDADES Y MONITOR EN TIEMPO REAL
// ==========================================================================
function actualizarInspector() {
    const box = document.getElementById('inspectorContenido');
    if (!box) return;

    if (!estadoSim.selected) {
        box.innerHTML = `<p class="sim-empty-hint">Seleccioná un componente o cable en el esquema para editar su etiqueta (<code>KM1</code>, <code>Q1</code>, <code>S1</code>), tiempo (<code>TON/TOF</code>) o color.</p>`;
        return;
    }

    if (estadoSim.selected.kind === 'WIRE') {
        box.innerHTML = `
            <div class="sim-prop-grid">
                <strong>Cable Seleccionado</strong>
                <button type="button" class="corp-btn danger-btn" style="padding: 9px;" onclick="eliminarSeleccion()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Cable
                </button>
            </div>`;
        return;
    }

    const comp = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!comp) return;
    const def = IEC_CATALOGO[comp.type];

    box.innerHTML = `
        <div class="sim-prop-grid">
            <strong style="color: var(--ngc-neon); font-size: 0.82rem;">${def.nombre}</strong>
            <div>
                <label>Etiqueta / Vinculación (ej. KM1, Q1, S1)</label>
                <input type="text" class="corp-input" value="${comp.tag}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">
            </div>
            ${(comp.type === 'BOBINA_TON' || comp.type === 'BOBINA_TOF') ? `
            <div>
                <label>Tiempo de Retardo (segundos)</label>
                <input type="number" step="0.5" min="0.5" max="60" class="corp-input" value="${(comp.delayMs || 3000) / 1000}"
                       onchange="editarPropComp('${comp.id}', 'delayMs', Math.max(500, parseFloat(this.value) * 1000))">
            </div>` : ''}
            ${comp.type === 'PILOTO' ? `
            <div>
                <label>Color del Piloto</label>
                <select class="corp-input" onchange="editarPropComp('${comp.id}', 'color', this.value)">
                    <option value="#22c55e" ${comp.color === '#22c55e' ? 'selected' : ''}>Verde (Marcha)</option>
                    <option value="#ef4444" ${comp.color === '#ef4444' ? 'selected' : ''}>Rojo (Falla / Paro)</option>
                    <option value="#f59e0b" ${comp.color === '#f59e0b' ? 'selected' : ''}>Ámbar (Alerta)</option>
                    <option value="#3b82f6" ${comp.color === '#3b82f6' ? 'selected' : ''}>Azul (Tensión)</option>
                </select>
            </div>` : ''}
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 4px;">
                <button type="button" class="corp-btn" style="padding: 8px; font-size: 0.78rem;" onclick="rotarSeleccion()">
                    <i class="fa-solid fa-rotate-right"></i> Rotar
                </button>
                <button type="button" class="corp-btn danger-btn" style="padding: 8px; font-size: 0.78rem;" onclick="eliminarSeleccion()">
                    <i class="fa-solid fa-trash-can"></i> Borrar
                </button>
            </div>
        </div>
    `;
}

function editarPropComp(id, prop, val) {
    const comp = estadoSim.components.find(c => c.id === id);
    if (comp) comp[prop] = val;
}

function actualizarMonitorTiempoReal() {
    const mon = document.getElementById('monitorTiempoReal');
    if (!mon) return;

    const filas = [];
    estadoSim.live.energizedTags.forEach(tag => {
        filas.push(`<div class="sim-diag-pill active"><span>Bobina / Relé <b>${tag}</b></span><span>ENERGIZADO</span></div>`);
    });

    Object.entries(estadoSim.live.motorStates).forEach(([id, st]) => {
        const comp = estadoSim.components.find(c => c.id === id);
        if (!comp) return;
        if (st.fault) {
            filas.push(`<div class="sim-diag-pill" style="border-color:var(--error-red); color:var(--error-red);"><span>Motor <b>${comp.tag}</b></span><span>${st.fault}</span></div>`);
        } else if (st.running) {
            const giro = st.dir > 0 ? 'HORARIO (CW)' : 'ANTIHORARIO (CCW)';
            filas.push(`<div class="sim-diag-pill active"><span>Motor <b>${comp.tag}</b></span><span>${giro}</span></div>`);
        }
    });

    mon.innerHTML = filas.length > 0
        ? filas.join('')
        : `<small style="color: var(--ngc-text-faded);">Circuito en reposo. Accioná térmicas o pulsadores para probar.</small>`;
}

// ==========================================================================
// 8. PLANTILLAS Y PERSISTENCIA EN FIREBASE FIRESTORE
// ==========================================================================
function abrirModalPlantillas() {
    document.getElementById('modalPlantillas')?.classList.remove('oculto');
}

function cerrarModal(id) {
    document.getElementById(id)?.classList.add('oculto');
}

function cargarPlantilla(clave, silencioso = false) {
    const tpl = PLANTILLAS_CIRCUITOS[clave];
    if (!tpl) return;
    if (estadoSim.simulating) toggleSimulacion();

    estadoSim.nombreProyecto = tpl.nombre;
    estadoSim.components = JSON.parse(JSON.stringify(tpl.components));
    estadoSim.wires = JSON.parse(JSON.stringify(tpl.wires));
    estadoSim.selected = null;
    estadoSim.undoStack = [];

    document.getElementById('uiProyectoNombre').textContent = tpl.nombre;
    cerrarModal('modalPlantillas');
    actualizarInspector();
    setTimeout(centrarCamara, 40);

    if (!silencioso) mostrarToastSim('Esquema Cargado', tpl.nombre);
}

function obtenerUidSim() {
    return (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser)
        ? firebase.auth().currentUser.uid
        : null;
}

function abrirModalGuardarSim() {
    document.getElementById('inputNombreProyectoSim').value = estadoSim.nombreProyecto || '';
    document.getElementById('modalGuardarSim')?.classList.remove('oculto');
}

async function guardarProyectoEnNube() {
    const uid = obtenerUidSim();
    if (!uid || typeof db === 'undefined') {
        mostrarToastSim('Sin Sesión', 'Iniciá sesión en el menú principal para guardar en la nube.');
        return;
    }
    const nombre = document.getElementById('inputNombreProyectoSim').value.trim() || 'Esquema Sin Título';
    estadoSim.nombreProyecto = nombre;
    document.getElementById('uiProyectoNombre').textContent = nombre;

    try {
        await db.collection('perfiles').doc(uid).collection('borradores_simulador').doc(nombre.replace(/[^\w\-]+/g, '_')).set({
            nombre,
            components: estadoSim.components,
            wires: estadoSim.wires,
            actualizado: firebase.firestore.FieldValue.serverTimestamp()
        });
        cerrarModal('modalGuardarSim');
        mostrarToastSim('Guardado en Nube', `"${nombre}" sincronizado correctamente.`);
    } catch (err) {
        mostrarToastSim('Error', 'No se pudo guardar en Firestore.');
    }
}

async function abrirModalBorradoresSim() {
    const uid = obtenerUidSim();
    const modal = document.getElementById('modalBorradores');
    const lista = document.getElementById('listaBorradoresSim');
    if (!modal || !lista) return;

    modal.classList.remove('oculto');
    if (!uid || typeof db === 'undefined') {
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
                document.getElementById('uiProyectoNombre').textContent = estadoSim.nombreProyecto;
                cerrarModalBorradoresGlobal();
                setTimeout(centrarCamara, 40);
                mostrarToastSim('Esquema Abierto', estadoSim.nombreProyecto);
            };
            lista.appendChild(item);
        });
    } catch (e) {
        lista.innerHTML = `<p style="text-align:center; color:var(--error-red);">Error al leer borradores.</p>`;
    }
}

function mostrarToastSim(titulo, msg) {
    const t = document.getElementById('toastSim');
    if (!t) return;
    document.getElementById('toastSimTitle').textContent = titulo;
    document.getElementById('toastSimMsg').textContent = msg;
    t.classList.add('mostrar');
    setTimeout(() => t.classList.remove('mostrar'), 2800);
}
