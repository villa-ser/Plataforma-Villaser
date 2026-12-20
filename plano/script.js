/* ==========================================================================
   VILLASER GESTIÓN - MOTOR CAD INTEGRAL DE VIVIENDA (ETAPA 1: ARQUITECTURA)
   Escala base: 1.00 m = 65 px a Zoom 100%
   Soporta: Terreno (Exterior/Interior), Arrastre de muros, ambientes y
   etiquetas, acople magnético, 8 tiradores y trazo Clic+Arrastre / 2-Clics
   ========================================================================== */

const BASE_PX_PER_M = 65;
const STORAGE_KEY_PLANO_PREFIX = 'villaser_plano_integral_v1';
const CIRCUITOS_DEFAULT_PLANO = [
    { id: 'C1', nombre: 'C1 - IUG General', color: '#2563eb' },
    { id: 'C2', nombre: 'C2 - TUG General', color: '#059669' },
    { id: 'C3', nombre: 'C3 - TUG Cocina/Lavadero', color: '#d97706' },
    { id: 'C4', nombre: 'C4 - ACU Aire Acond.', color: '#dc2626' }
];

function crearEstadoPlanoVacio(ownerUid = null) {
    return {
        id: null,
        ownerUid,
        nombre: 'Vivienda Unifamiliar - Planta Baja',
        cliente: null,
        alturaLosaDefault: 2.60,
        terreno: {
            activo: false,
            x: -1.50,
            y: -1.50,
            ancho: 12.00,
            largo: 20.00,
            frente: 'SUR' // 'NORTE' | 'SUR' | 'ESTE' | 'OESTE'
        },
        ambientes: [],
        muros: [],
        aberturas: [],
        cotas: [],
        circuitos: CIRCUITOS_DEFAULT_PLANO.map(c => ({ ...c })),
        elementosElectricos: [],
        tramosElectricos: [],
        materialesEditados: null,
        computoDesactualizado: false
    };
}

let estadoPlano = crearEstadoPlanoVacio(null);

const cadUI = {
    soloLectura: false,
    herramienta: 'SELECCIONAR', // SELECCIONAR | PAN | TERRENO | AMBIENTE | MURO | PUERTA | VENTANA | COTA
    ortoActivo: true,
    snapActivo: true,
    pasoGrilla: 0.10,
    espesorMuroActivo: 0.15,
    anchoAberturaActivo: 0.80,
    capas: {
        grilla: true,
        terreno: true,
        ambientes: true,
        aberturas: true,
        cotas: true,
        electricidad: true
    },
    viewport: {
        panX: 140,
        panY: 110,
        zoom: 1.0
    },
    seleccion: null,      // { tipo: 'TERRENO'|'AMBIENTE'|'MURO'|'ABERTURA'|'COTA'|'ELEM_ELEC'|'TRAMO_ELEC', id }
    dibujoActivo: null,   // { tipo: 'TERRENO'|'AMBIENTE'|'MURO'|'COTA', inicio: {x,y}, arrastreDetectado: bool }
    interaccion: null,    // { tipo: 'MOVER_ETIQUETA'|'MOVER_TERRENO'|'RESIZE_TERRENO'|'MOVER_AMBIENTE'|'RESIZE_AMBIENTE'|'MOVER_MURO'|'MOVER_MURO_NODO'|'MOVER_ABERTURA'|'MOVER_COTA'|'MOVER_COTA_NODO'|'MOVER_COTA_OFFSET', ... }
    guiasAcople: [],      // Líneas/puntos verdes de acople magnético activo durante arrastre
    mouseMundo: { x: 0, y: 0 },
    snapActual: null,
    paneando: false,
    espacioPresionado: false,
    shiftPresionado: false,
    ultimoMousePantalla: { x: 0, y: 0 },
   _undoRotAmbPendiente: false, 
   historialUndo: []
};

let listaAgendaCache = [];
let listaBorradoresPlanoCache = [];
let db = null;
let uidSeguro = null;
let uidActivoActual = null;
let authListenerPlanoRegistrado = false;

// ==========================================================================
// 1. INICIALIZACIÓN, FIREBASE Y HISTORIAL UNDO
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    sincronizarTemaPlano();
    aplicarModoDispositivo(true);
    estadoPlano = crearEstadoPlanoVacio(null);
    inicializarEventosLienzo();
    inicializarEventosTactilesLienzo();
    inicializarAtajosTeclado();
    inicializarMenuAccionesPlano();
    renderizarTodoPlano();
    inicializarFirebasePlano();

    window.addEventListener('resize', () => {
        aplicarModoDispositivo(false);
        renderizarTodoPlano();
    });
});

function sincronizarTemaPlano() {
    const temaGuardado = localStorage.getItem('temaVillaser') || 'system';
    const prefiereClaro = window.matchMedia('(prefers-color-scheme: light)').matches;
    if (temaGuardado === 'light' || (temaGuardado === 'system' && prefiereClaro)) {
        document.documentElement.setAttribute('data-theme', 'light');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function detectarDispositivoSoloLectura() {
    const anchoMenorAPc = window.innerWidth < 992;
    const esTactilSinMouse = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
    return anchoMenorAPc || esTactilSinMouse;
}

function ubicarMetadatosProyecto(soloLectura) {
    const meta = document.getElementById('cadProjectMeta');
    const ribbonLeft = document.getElementById('cadRibbonLeft');
    const inspectorSlot = document.getElementById('cadMetaSlotInspector');
    if (!meta) return;

    const destino = soloLectura ? ribbonLeft : inspectorSlot;
    if (destino && meta.parentElement !== destino) {
        destino.appendChild(meta);
    }
    if (typeof actualizarFlechasCintaElectrica === 'function') {
        requestAnimationFrame(actualizarFlechasCintaElectrica);
    }
}

function aplicarModoDispositivo(forzar = false) {
    const eraSoloLectura = cadUI.soloLectura;
    const nuevoModo = detectarDispositivoSoloLectura();
    ubicarMetadatosProyecto(nuevoModo);
    if (!forzar && eraSoloLectura === nuevoModo) return false;

    cadUI.soloLectura = nuevoModo;
    document.body.classList.toggle('modo-visualizacion', nuevoModo);
    document.getElementById('badgeSoloLectura')?.classList.toggle('oculto', !nuevoModo);

    const inpProyecto = document.getElementById('inputNombreProyecto');
    if (inpProyecto) {
        inpProyecto.readOnly = nuevoModo;
        inpProyecto.tabIndex = nuevoModo ? -1 : 0;
    }

    const wrap = document.getElementById('cadCanvasWrapper');
    if (nuevoModo) {
        cadUI.herramienta = 'PAN';
        cadUI.seleccion = null;
        cadUI.dibujoActivo = null;
        cadUI.interaccion = null;
        cadUI.guiasAcople = [];
        if (typeof elecUI !== 'undefined' && elecUI) {
            elecUI.etapaActiva = 'ARQ';
            elecUI.herramienta = null;
            elecUI.origenTramoId = null;
            elecUI.arrastrandoElemId = null;
        }
        if (wrap) {
            wrap.classList.remove('cursor-select');
            wrap.classList.add('cursor-pan');
        }
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) {
            hud.innerHTML = `<i class="fa-solid fa-eye"></i> Modo Visualizar • 1 dedo: mover • 2 dedos: zoom`;
        }
        cerrarMenuAccionesPlano();
        document.getElementById('modalGuiaCad')?.classList.add('oculto');
        document.getElementById('modalAgenda')?.classList.add('oculto');
        document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
    } else if (eraSoloLectura) {
        cerrarModalCapasViewer();
        seleccionarHerramienta('SELECCIONAR');
    }
    return true;
}

window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', sincronizarTemaPlano);
window.addEventListener('storage', (e) => {
    if (e.key === 'temaVillaser') sincronizarTemaPlano();
});

function inicializarFirebasePlano() {
    try {
        if (typeof firebase === 'undefined') {
            actualizarEstadoNubeUI(false);
            return;
        }
        if (!firebase.apps.length && typeof firebaseConfig !== 'undefined') {
            firebase.initializeApp(firebaseConfig);
        }
        if (firebase.apps.length > 0) {
            db = firebase.firestore();
            if (typeof firebase.auth === 'function' && !authListenerPlanoRegistrado) {
                authListenerPlanoRegistrado = true;
                firebase.auth().onAuthStateChanged(user => {
                    sincronizarSesionPlano(user);
                });
            }
        }
    } catch (e) {
        console.warn('Error inicializando Firebase en Plano:', e);
    }
}

function limpiarEstadoTransitorioPlano() {
    cadUI.seleccion = null;
    cadUI.dibujoActivo = null;
    cadUI.interaccion = null;
    cadUI.guiasAcople = [];
    cadUI.historialUndo = [];
    cadUI._undoRotAmbPendiente = false;
    listaAgendaCache = [];
    listaBorradoresPlanoCache = [];
    if (typeof resetearEstadoElectricoUI === 'function') {
        resetearEstadoElectricoUI();
    }
}

function sincronizarSesionPlano(user) {
    const nuevoUid = user ? user.uid : null;
    const cambioUsuario = uidActivoActual !== nuevoUid;

    if (!nuevoUid) {
        uidSeguro = null;
        uidActivoActual = null;
        estadoPlano = crearEstadoPlanoVacio(null);
        limpiarEstadoTransitorioPlano();

        document.getElementById('modalAgenda')?.classList.add('oculto');
        document.getElementById('modalBorradoresPlano')?.classList.add('oculto');
        document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
        document.getElementById('modalComputoElectrico')?.classList.add('oculto');

        const inp = document.getElementById('inputNombreProyecto');
        if (inp) inp.value = estadoPlano.nombre;
        actualizarBadgeCliente();
        if (typeof actualizarSelectCircuitosUI === 'function') actualizarSelectCircuitosUI();
        if (typeof actualizarBadgeBotonComputo === 'function') actualizarBadgeBotonComputo();
        actualizarEstadoNubeUI(false);
        renderizarTodoPlano();
        encuadrarPlano();
        return;
    }

    uidSeguro = nuevoUid;

    if (cambioUsuario) {
        uidActivoActual = nuevoUid;
        limpiarEstadoTransitorioPlano();
        estadoPlano = crearEstadoPlanoVacio(nuevoUid);
        cargarEstadoLocalPlano(nuevoUid);

        if (typeof verificarRetornoMaterialesPlano === 'function') {
            verificarRetornoMaterialesPlano(nuevoUid);
        }

        const inp = document.getElementById('inputNombreProyecto');
        if (inp) inp.value = estadoPlano.nombre;
        actualizarBadgeCliente();
        if (typeof actualizarSelectCircuitosUI === 'function') actualizarSelectCircuitosUI();
        if (typeof actualizarBadgeBotonComputo === 'function') actualizarBadgeBotonComputo();
        renderizarTodoPlano();

        if (estadoPlano.muros.length > 0 || estadoPlano.ambientes.length > 0 || estadoPlano.terreno?.activo) {
            setTimeout(encuadrarPlano, 60);
        } else {
            encuadrarPlano();
        }
    }

    actualizarEstadoNubeUI(true);

    if (cambioUsuario) {
        const modalAg = document.getElementById('modalAgenda');
        if (modalAg && !modalAg.classList.contains('oculto')) {
            abrirModalAgendaPlano();
        }
        const modalBorr = document.getElementById('modalBorradoresPlano');
        if (modalBorr && !modalBorr.classList.contains('oculto')) {
            abrirModalBorradoresPlano();
        }
    }
}

function obtenerUidPlano() {
    if (typeof firebase !== 'undefined' && firebase.auth) {
        const current = firebase.auth().currentUser;
        if (current && current.uid) {
            uidSeguro = current.uid;
            return current.uid;
        }
        return null;
    }
    if (uidSeguro) return uidSeguro;
    if (typeof obtenerUid === 'function' && obtenerUid()) return obtenerUid();
    return null;
}

function obtenerClaveStoragePlano(uid = obtenerUidPlano()) {
    return uid ? `${STORAGE_KEY_PLANO_PREFIX}_${uid}` : null;
}

function actualizarEstadoNubeUI(conectado) {
    const lbl = document.getElementById('lblEstadoGuardado');
    if (!lbl) return;
    if (conectado) {
        lbl.innerHTML = `<i class="fa-solid fa-cloud" style="color: var(--success-green);"></i> Nube lista`;
    } else {
        lbl.innerHTML = `<i class="fa-solid fa-hard-drive"></i> Sin sesión`;
    }
}

function guardarSnapshotUndo() {
    const copia = JSON.stringify({
        terreno: estadoPlano.terreno || null,
        ambientes: estadoPlano.ambientes || [],
        muros: estadoPlano.muros || [],
        aberturas: estadoPlano.aberturas || [],
        cotas: estadoPlano.cotas || [],
        circuitos: estadoPlano.circuitos || [],
        elementosElectricos: estadoPlano.elementosElectricos || [],
        tramosElectricos: estadoPlano.tramosElectricos || [],
        materialesEditados: estadoPlano.materialesEditados || null,
        computoDesactualizado: Boolean(estadoPlano.computoDesactualizado)
    });
    cadUI.historialUndo.push(copia);
    if (cadUI.historialUndo.length > 30) {
        cadUI.historialUndo.shift();
    }
}

function deshacerAccion() {
    if (cadUI.dibujoActivo || cadUI.interaccion) {
        cadUI.dibujoActivo = null;
        cadUI.interaccion = null;
        cadUI.guiasAcople = [];
        renderizarPreview();
        return;
    }
    if (cadUI.historialUndo.length === 0) {
        notificarCad('Historial', 'No hay acciones previas para deshacer.');
        return;
    }
    const anterior = JSON.parse(cadUI.historialUndo.pop());
    if (anterior.terreno !== undefined) {
        estadoPlano.terreno = anterior.terreno;
    }
    estadoPlano.ambientes = anterior.ambientes || [];
    estadoPlano.muros = anterior.muros || [];
    estadoPlano.aberturas = anterior.aberturas || [];
    estadoPlano.cotas = anterior.cotas || [];
    estadoPlano.circuitos = anterior.circuitos || estadoPlano.circuitos;
    estadoPlano.elementosElectricos = anterior.elementosElectricos || [];
    estadoPlano.tramosElectricos = anterior.tramosElectricos || [];
    estadoPlano.materialesEditados = anterior.materialesEditados ?? null;
    estadoPlano.computoDesactualizado = Boolean(anterior.computoDesactualizado);

    cadUI.seleccion = null;
    cadUI.guiasAcople = [];
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

// ==========================================================================
// 2. CONVERSIÓN DE COORDENADAS MUNDO (METROS) <-> PANTALLA (PÍXELES)
// ==========================================================================
function pantallaAMundo(sx, sy) {
    const escala = BASE_PX_PER_M * cadUI.viewport.zoom;
    return {
        x: (sx - cadUI.viewport.panX) / escala,
        y: (sy - cadUI.viewport.panY) / escala
    };
}

function redondearPaso(val, paso) {
    return Math.round(val / paso) * paso;
}

// ==========================================================================
// 3. MOTOR DE SNAPPING Y ACOPLAMIENTO MAGNÉTICO
// ==========================================================================
function obtenerPuntoSnap(rawX, rawY, puntoReferencia = null, forzarGrid = false, excluirMuroId = null) {
    let x = rawX;
    let y = rawY;
    let tipoSnap = 'LIBRE';

    const usarOrto = cadUI.ortoActivo ^ cadUI.shiftPresionado;
    if (usarOrto && puntoReferencia) {
        const dx = Math.abs(x - puntoReferencia.x);
        const dy = Math.abs(y - puntoReferencia.y);
        if (dx >= dy) y = puntoReferencia.y;
        else x = puntoReferencia.x;
    }

    if (cadUI.snapActivo) {
        if (!forzarGrid) {
            const umbralMetros = 0.24 / Math.min(1.4, Math.max(0.7, cadUI.viewport.zoom));
            let mejorDist = umbralMetros;
            let puntoMagnetico = null;

            estadoPlano.muros.forEach(m => {
                if (excluirMuroId && m.id === excluirMuroId) return;
                const candidatos = [
                    { x: m.x1, y: m.y1 },
                    { x: m.x2, y: m.y2 },
                    { x: (m.x1 + m.x2) / 2, y: (m.y1 + m.y2) / 2, medio: true }
                ];
                candidatos.forEach(c => {
                    const d = Math.hypot(rawX - c.x, rawY - c.y);
                    if (d < mejorDist) {
                        mejorDist = d;
                        puntoMagnetico = { x: c.x, y: c.y, tipo: c.medio ? 'MIDPOINT' : 'ENDPOINT' };
                    }
                });
            });

            if (puntoMagnetico) {
                return {
                    x: Number(puntoMagnetico.x.toFixed(3)),
                    y: Number(puntoMagnetico.y.toFixed(3)),
                    tipo: puntoMagnetico.tipo
                };
            }
        }

        const paso = cadUI.pasoGrilla;
        x = redondearPaso(x, paso);
        y = redondearPaso(y, paso);
        tipoSnap = 'GRID';
    }

    return {
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        tipo: tipoSnap
    };
}

function obtenerLineasReferenciaAcople(excluirAmbId = null) {
    const xs = new Set();
    const ys = new Set();
    const murosExcluidos = new Set();

    if (excluirAmbId) {
        const ambEx = estadoPlano.ambientes.find(a => a.id === excluirAmbId);
        if (ambEx && Array.isArray(ambEx.muroIds)) {
            ambEx.muroIds.forEach(id => {
                const compartido = estadoPlano.ambientes.some(
                    o => o.id !== excluirAmbId && Array.isArray(o.muroIds) && o.muroIds.includes(id)
                );
                if (!compartido) murosExcluidos.add(id);
            });
        }
    }

    if (estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        xs.add(Number(t.x.toFixed(3)));
        xs.add(Number((t.x + t.ancho).toFixed(3)));
        ys.add(Number(t.y.toFixed(3)));
        ys.add(Number((t.y + t.largo).toFixed(3)));
    }

    estadoPlano.ambientes.forEach(a => {
        if (a.id === excluirAmbId) return;
        xs.add(Number(a.x.toFixed(3)));
        xs.add(Number((a.x + a.ancho).toFixed(3)));
        ys.add(Number(a.y.toFixed(3)));
        ys.add(Number((a.y + a.largo).toFixed(3)));
    });

    estadoPlano.muros.forEach(m => {
        if (murosExcluidos.has(m.id)) return;
        if (Math.abs(m.x1 - m.x2) < 0.02) xs.add(Number(m.x1.toFixed(3)));
        if (Math.abs(m.y1 - m.y2) < 0.02) ys.add(Number(m.y1.toFixed(3)));
        xs.add(Number(m.x1.toFixed(3)));
        xs.add(Number(m.x2.toFixed(3)));
        ys.add(Number(m.y1.toFixed(3)));
        ys.add(Number(m.y2.toFixed(3)));
    });

    return { xs: Array.from(xs), ys: Array.from(ys) };
}

function buscarMuroCercano(wx, wy, anchoAbertura) {
    const umbral = 0.35;
    let mejor = null;

    estadoPlano.muros.forEach(m => {
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.30) return;

        const t = ((wx - m.x1) * dx + (wy - m.y1) * dy) / (len * len);
        const distPerp = Math.abs((wx - m.x1) * dy - (wy - m.y1) * dx) / len;

        if (distPerp <= umbral && t >= -0.05 && t <= 1.05) {
            const anchoReal = Math.min(anchoAbertura, len - 0.10);
            if (anchoReal <= 0.25) return;
            const centroDist = Math.max(anchoReal / 2 + 0.05, Math.min(len - anchoReal / 2 - 0.05, t * len));
            const offset = Number((centroDist - anchoReal / 2).toFixed(3));

            if (!mejor || distPerp < mejor.dist) {
                mejor = {
                    muro: m,
                    offset,
                    ancho: Number(anchoReal.toFixed(2)),
                    dist: distPerp
                };
            }
        }
    });

    return mejor;
}

// ==========================================================================
// 4. INTERACCIÓN CON EL LIENZO (SELECCIÓN, ETIQUETAS, ARRASTRE, RESIZE Y TRAZO)
// ==========================================================================
function inicializarEventosLienzo() {
    const wrap = document.getElementById('cadCanvasWrapper');

    wrap.addEventListener('wheel', (e) => {
        e.preventDefault();
        const rect = wrap.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        aplicarZoomEnPunto(cadUI.viewport.zoom * factor, mx, my);
    }, { passive: false });

    wrap.addEventListener('mousedown', (e) => {
        const rect = wrap.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        // Paneo con rueda del mouse, Espacio o herramienta PAN
        if (e.button === 1 || cadUI.espacioPresionado || cadUI.herramienta === 'PAN' || cadUI.soloLectura) {
        if (cadUI.soloLectura && e.button !== 0 && e.button !== 1) return;
           
            e.preventDefault();
            cadUI.paneando = true;
            cadUI.ultimoMousePantalla = { x: e.clientX, y: e.clientY };
            wrap.classList.add('cursor-panning');
            return;
        }

        // Clic derecho: cancelar acción activa
    if (e.button === 2) {
        e.preventDefault();
        if (cadUI.dibujoActivo || cadUI.interaccion) {
            if (cadUI.interaccion?.tipo === 'ROTAR_ETIQUETA_AMB') {
                const amb = estadoPlano.ambientes.find(a => a.id === cadUI.interaccion.id);
                if (amb) amb.labelRot = cadUI.interaccion.prevLabelRot;
            }
            cadUI.dibujoActivo = null;
            cadUI.interaccion = null;
            cadUI.guiasAcople = [];
            renderizarTodoPlano();
        } else {
            seleccionarHerramienta('SELECCIONAR');
        }
        return;
    }

        if (e.button !== 0) return;

        const mundoRaw = pantallaAMundo(sx, sy);
        const h = cadUI.herramienta;

        // MODO SELECCIONAR: Etiquetas movibles, Tiradores (handles) o arrastre de objetos
        if (h === 'SELECCIONAR') {
           // 0. Tirador azul para inclinar etiqueta de Ambiente
        const ambRotHandle = e.target.closest('[data-amb-label-rot-handle]');
        if (ambRotHandle) {
            const ambId = ambRotHandle.getAttribute('data-amb-label-rot-handle');
            const amb = estadoPlano.ambientes.find(a => a.id === ambId);
            if (amb) {
                const datos = calcularDatosEtiquetaAmbiente(amb);
                guardarSnapshotUndo();
                cadUI.seleccion = { tipo: 'AMBIENTE', id: amb.id };
                cadUI.interaccion = {
                    tipo: 'ROTAR_ETIQUETA_AMB',
                    id: amb.id,
                    cx: datos.cx,
                    cy: datos.cy,
                    prevLabelRot: datos.labelRot
                };
                renderizarTodoPlano();
                return;
            }
        }
            // 1. Prioridad: arrastrar etiquetas de Ambientes, Cañerías o Elementos Eléctricos
            const labelEl = e.target.closest('[data-cad-label-tipo]');
            if (labelEl) {
                const targetTipo = labelEl.getAttribute('data-cad-label-tipo');
                const id = labelEl.getAttribute('data-cad-id');
                cadUI.seleccion = { tipo: targetTipo, id };

                let itemRef = null;
                if (targetTipo === 'AMBIENTE') itemRef = estadoPlano.ambientes.find(a => a.id === id);
                else if (targetTipo === 'TRAMO_ELEC') itemRef = estadoPlano.tramosElectricos.find(t => t.id === id);
                else if (targetTipo === 'ELEM_ELEC') itemRef = estadoPlano.elementosElectricos.find(el => el.id === id);

                if (itemRef) {
                    if (targetTipo === 'TRAMO_ELEC' && itemRef.fijado) {
                        renderizarTodoPlano();
                        return;
                    }
                    cadUI.interaccion = {
                        tipo: 'MOVER_ETIQUETA',
                        targetTipo,
                        id,
                        startMundoX: mundoRaw.x,
                        startMundoY: mundoRaw.y,
                        origOffX: itemRef.labelOffsetX || 0,
                        origOffY: itemRef.labelOffsetY || 0,
                        movido: false
                    };
                    renderizarTodoPlano();
                    return;
                }
            }

            // 2. Tiradores de redimensionado (Terreno, Ambientes, Muros, Cotas)
            const handleEl = e.target.closest('[data-handle]');
            if (handleEl && cadUI.seleccion) {
                const handle = handleEl.getAttribute('data-handle');
                if (cadUI.seleccion.tipo === 'TERRENO' && estadoPlano.terreno?.activo) {
                    guardarSnapshotUndo();
                    cadUI.interaccion = {
                        tipo: 'RESIZE_TERRENO',
                        handle,
                        origTerreno: { ...estadoPlano.terreno }
                    };
                    return;
                } else if (cadUI.seleccion.tipo === 'AMBIENTE') {
                    const amb = estadoPlano.ambientes.find(a => a.id === cadUI.seleccion.id);
                    if (amb) {
                        guardarSnapshotUndo();
                        const wallIds = prepararMurosAmbienteParaMover(amb);
                        cadUI.interaccion = {
                            tipo: 'RESIZE_AMBIENTE',
                            ambId: amb.id,
                            handle,
                            origAmb: { ...amb },
                            wallIds
                        };
                        return;
                    }
                } else if (cadUI.seleccion.tipo === 'MURO') {
                    const m = estadoPlano.muros.find(w => w.id === cadUI.seleccion.id);
                    if (m) {
                        guardarSnapshotUndo();
                        cadUI.interaccion = {
                            tipo: 'MOVER_MURO_NODO',
                            muroId: m.id,
                            nodo: handle
                        };
                        return;
                    }
                } else if (cadUI.seleccion.tipo === 'COTA') {
                    const ct = estadoPlano.cotas.find(c => c.id === cadUI.seleccion.id);
                    if (ct) {
                        guardarSnapshotUndo();
                        cadUI.interaccion = {
                            tipo: handle === 'offset' ? 'MOVER_COTA_OFFSET' : 'MOVER_COTA_NODO',
                            cotaId: ct.id,
                            nodo: handle
                        };
                        return;
                    }
                }
            }

            // 3. Selección y arrastre de cuerpos
            const targetEl = e.target.closest('[data-cad-tipo]');
            if (targetEl) {
                const tipo = targetEl.getAttribute('data-cad-tipo');
                const id = targetEl.getAttribute('data-cad-id');
                cadUI.seleccion = { tipo, id };

                if (tipo === 'TERRENO' && estadoPlano.terreno?.activo) {
                    cadUI.interaccion = {
                        tipo: 'MOVER_TERRENO',
                        startMundoX: mundoRaw.x,
                        startMundoY: mundoRaw.y,
                        origX: estadoPlano.terreno.x,
                        origY: estadoPlano.terreno.y,
                        movido: false
                    };
                } else if (tipo === 'AMBIENTE') {
                    const amb = estadoPlano.ambientes.find(a => a.id === id);
                    if (amb) {
                        cadUI.interaccion = {
                            tipo: 'MOVER_AMBIENTE',
                            ambId: amb.id,
                            startMundoX: mundoRaw.x,
                            startMundoY: mundoRaw.y,
                            origX: amb.x,
                            origY: amb.y,
                            prevX: amb.x,
                            prevY: amb.y,
                            wallIds: null,
                            movido: false
                        };
                    }
                } else if (tipo === 'MURO') {
                    const m = estadoPlano.muros.find(w => w.id === id);
                    if (m) {
                        cadUI.interaccion = {
                            tipo: 'MOVER_MURO',
                            muroId: m.id,
                            startMundoX: mundoRaw.x,
                            startMundoY: mundoRaw.y,
                            origX1: m.x1,
                            origY1: m.y1,
                            origX2: m.x2,
                            origY2: m.y2,
                            movido: false
                        };
                    }
                } else if (tipo === 'ABERTURA') {
                    const ab = estadoPlano.aberturas.find(a => a.id === id);
                    if (ab) {
                        cadUI.interaccion = {
                            tipo: 'MOVER_ABERTURA',
                            abId: ab.id,
                            movido: false
                        };
                    }
                } else if (tipo === 'COTA') {
                    const ct = estadoPlano.cotas.find(c => c.id === id);
                    if (ct) {
                        cadUI.interaccion = {
                            tipo: 'MOVER_COTA',
                            cotaId: ct.id,
                            startMundoX: mundoRaw.x,
                            startMundoY: mundoRaw.y,
                            origX1: ct.x1,
                            origY1: ct.y1,
                            origX2: ct.x2,
                            origY2: ct.y2,
                            movido: false
                        };
                    }
                }
                renderizarTodoPlano();
            } else {
                cadUI.seleccion = null;
                renderizarTodoPlano();
            }
            return;
        }

        // MODO TERRENO / AMBIENTE / MURO / COTA (Soporta Clic+Arrastre Y 2 Clics)
        if (h === 'TERRENO' || h === 'AMBIENTE' || h === 'MURO' || h === 'COTA') {
            const ref = (cadUI.dibujoActivo && h !== 'AMBIENTE' && h !== 'TERRENO') ? cadUI.dibujoActivo.inicio : null;
            const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref, false);

            if (!cadUI.dibujoActivo) {
                cadUI.dibujoActivo = {
                    tipo: h,
                    inicio: { x: snap.x, y: snap.y },
                    arrastreDetectado: false
                };
                renderizarPreview();
            } else {
                finalizarTrazoActual(snap);
            }
            return;
        }

        // MODO PUERTA / VENTANA
        if (h === 'PUERTA' || h === 'VENTANA') {
            const ajuste = buscarMuroCercano(mundoRaw.x, mundoRaw.y, cadUI.anchoAberturaActivo);
            if (!ajuste) {
                notificarCad('Acercate a un muro', 'Hacé clic sobre un muro existente para insertar la abertura.');
                return;
            }
            guardarSnapshotUndo();
            const nuevaAb = {
                id: 'ab_' + Date.now(),
                muroId: ajuste.muro.id,
                tipo: h,
                offset: ajuste.offset,
                ancho: ajuste.ancho,
                invertirHinge: false,
                invertirLado: false
            };
            estadoPlano.aberturas.push(nuevaAb);
            cadUI.seleccion = { tipo: 'ABERTURA', id: nuevaAb.id };
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
        }
    });

    window.addEventListener('mousemove', (e) => {
        const rect = wrap.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;

        if (cadUI.paneando) {
            const dx = e.clientX - cadUI.ultimoMousePantalla.x;
            const dy = e.clientY - cadUI.ultimoMousePantalla.y;
            cadUI.viewport.panX += dx;
            cadUI.viewport.panY += dy;
            cadUI.ultimoMousePantalla = { x: e.clientX, y: e.clientY };
            actualizarTransformacionViewport();
            return;
        }
        
        if (cadUI.soloLectura) return;
       
        const mundoRaw = pantallaAMundo(sx, sy);
        cadUI.mouseMundo = mundoRaw;

        if (cadUI.interaccion) {
            procesarArrastreInteraccion(mundoRaw);
            return;
        }

        const ref = (cadUI.dibujoActivo && cadUI.dibujoActivo.tipo !== 'AMBIENTE' && cadUI.dibujoActivo.tipo !== 'TERRENO')
            ? cadUI.dibujoActivo.inicio
            : null;
        const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref, false);
        cadUI.snapActual = snap;

        if (cadUI.dibujoActivo) {
            const dist = Math.hypot(snap.x - cadUI.dibujoActivo.inicio.x, snap.y - cadUI.dibujoActivo.inicio.y);
            if (dist >= 0.35) {
                cadUI.dibujoActivo.arrastreDetectado = true;
            }
        }

        const hudCoords = document.getElementById('hudCoords');
        if (hudCoords) {
            hudCoords.textContent = `X: ${snap.x.toFixed(2)} m | Y: ${snap.y.toFixed(2)} m`;
        }

        if (sx >= 0 && sy >= 0 && sx <= rect.width && sy <= rect.height) {
            renderizarPreview();
        }
    });

    window.addEventListener('mouseup', () => {
        if (cadUI.paneando) {
            cadUI.paneando = false;
            wrap.classList.remove('cursor-panning');
        }
        if (cadUI.soloLectura) return;
       
        if (cadUI.interaccion) {
            cadUI.interaccion = null;
            cadUI.guiasAcople = [];
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
        }

        if (cadUI.dibujoActivo && cadUI.dibujoActivo.arrastreDetectado && cadUI.snapActual) {
            finalizarTrazoActual(cadUI.snapActual);
        }
    });

    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
}

function inicializarEventosTactilesLienzo() {
    const wrap = document.getElementById('cadCanvasWrapper');
    if (!wrap) return;

    let estadoTouch = null;

    wrap.addEventListener('touchstart', (e) => {
        if (!cadUI.soloLectura && cadUI.herramienta !== 'PAN') return;

        if (e.touches.length === 1) {
            estadoTouch = {
                modo: 'PAN',
                lastX: e.touches[0].clientX,
                lastY: e.touches[0].clientY
            };
        } else if (e.touches.length === 2) {
            const t0 = e.touches[0];
            const t1 = e.touches[1];
            const rect = wrap.getBoundingClientRect();
            const midX = ((t0.clientX + t1.clientX) / 2) - rect.left;
            const midY = ((t0.clientY + t1.clientY) / 2) - rect.top;
            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;
            estadoTouch = {
                modo: 'PINCH',
                distInicial: dist,
                zoomInicial: cadUI.viewport.zoom,
                mundoMid: pantallaAMundo(midX, midY)
            };
        }
    }, { passive: false });

    wrap.addEventListener('touchmove', (e) => {
        if (!estadoTouch) return;
        e.preventDefault();

        if (estadoTouch.modo === 'PAN' && e.touches.length === 1) {
            const t0 = e.touches[0];
            const dx = t0.clientX - estadoTouch.lastX;
            const dy = t0.clientY - estadoTouch.lastY;
            cadUI.viewport.panX += dx;
            cadUI.viewport.panY += dy;
            estadoTouch.lastX = t0.clientX;
            estadoTouch.lastY = t0.clientY;
            actualizarTransformacionViewport();
        } else if (estadoTouch.modo === 'PINCH' && e.touches.length === 2) {
            const t0 = e.touches[0];
            const t1 = e.touches[1];
            const rect = wrap.getBoundingClientRect();
            const midX = ((t0.clientX + t1.clientX) / 2) - rect.left;
            const midY = ((t0.clientY + t1.clientY) / 2) - rect.top;
            const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY) || 1;

            const nuevoZoom = Math.max(0.25, Math.min(4.0, estadoTouch.zoomInicial * (dist / estadoTouch.distInicial)));
            cadUI.viewport.zoom = nuevoZoom;
            const escalaNueva = BASE_PX_PER_M * nuevoZoom;
            cadUI.viewport.panX = midX - estadoTouch.mundoMid.x * escalaNueva;
            cadUI.viewport.panY = midY - estadoTouch.mundoMid.y * escalaNueva;
            actualizarTransformacionViewport();
        }
    }, { passive: false });

    wrap.addEventListener('touchend', (e) => {
        if (e.touches.length === 1) {
            estadoTouch = {
                modo: 'PAN',
                lastX: e.touches[0].clientX,
                lastY: e.touches[0].clientY
            };
        } else if (e.touches.length === 0) {
            estadoTouch = null;
        }
    });

    wrap.addEventListener('touchcancel', () => {
        estadoTouch = null;
    });
}

function finalizarTrazoActual(snap) {
    if (!cadUI.dibujoActivo) return;
    const tipo = cadUI.dibujoActivo.tipo;
    const p1 = cadUI.dibujoActivo.inicio;
    const p2 = { x: snap.x, y: snap.y };

    if (tipo === 'TERRENO') {
        const xMin = Math.min(p1.x, p2.x);
        const yMin = Math.min(p1.y, p2.y);
        const ancho = Number(Math.abs(p2.x - p1.x).toFixed(2));
        const largo = Number(Math.abs(p2.y - p1.y).toFixed(2));

        if (ancho >= 2.0 && largo >= 2.0) {
            guardarSnapshotUndo();
            estadoPlano.terreno = {
                activo: true,
                x: Number(xMin.toFixed(3)),
                y: Number(yMin.toFixed(3)),
                ancho,
                largo,
                frente: estadoPlano.terreno?.frente || 'SUR'
            };
            cadUI.dibujoActivo = null;
            cadUI.seleccion = { tipo: 'TERRENO', id: 'terreno_principal' };
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
            seleccionarHerramienta('SELECCIONAR');
        } else {
            cadUI.dibujoActivo = null;
            renderizarPreview();
        }
        return;
    }

    if (tipo === 'AMBIENTE') {
        const xMin = Math.min(p1.x, p2.x);
        const yMin = Math.min(p1.y, p2.y);
        const ancho = Number(Math.abs(p2.x - p1.x).toFixed(2));
        const largo = Number(Math.abs(p2.y - p1.y).toFixed(2));

        if (ancho >= 0.60 && largo >= 0.60) {
            guardarSnapshotUndo();
            crearAmbienteRectangular(xMin, yMin, ancho, largo);
            cadUI.dibujoActivo = null;
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
            seleccionarHerramienta('SELECCIONAR');
        } else {
            cadUI.dibujoActivo = null;
            renderizarPreview();
        }
        return;
    }

    if (tipo === 'MURO') {
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        if (dist >= 0.15) {
            guardarSnapshotUndo();
            const muro = agregarMuroSiNoExiste(p1.x, p1.y, p2.x, p2.y, cadUI.espesorMuroActivo);
            cadUI.seleccion = { tipo: 'MURO', id: muro.id };
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
            if (cadUI.dibujoActivo.arrastreDetectado) {
                cadUI.dibujoActivo = null;
                renderizarPreview();
            } else {
                cadUI.dibujoActivo = { tipo: 'MURO', inicio: p2, arrastreDetectado: false };
            }
        }
        return;
    }

    if (tipo === 'COTA') {
        if (Math.hypot(p2.x - p1.x, p2.y - p1.y) >= 0.15) {
            guardarSnapshotUndo();
            const nuevaCota = {
                id: 'ct_' + Date.now(),
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                offset: 0.35
            };
            estadoPlano.cotas.push(nuevaCota);
            cadUI.dibujoActivo = null;
            cadUI.seleccion = { tipo: 'COTA', id: nuevaCota.id };
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
            seleccionarHerramienta('SELECCIONAR');
        }
    }
}

// ==========================================================================
// 5. MOVIMIENTO, REDIMENSIONADO Y ACOPLAMIENTO MAGNÉTICO
// ==========================================================================
function prepararMurosAmbienteParaMover(amb) {
    if (!Array.isArray(amb.muroIds)) {
        amb.muroIds = [null, null, null, null];
        return amb.muroIds;
    }

    amb.muroIds = amb.muroIds.map((mId, idx) => {
        if (!mId) return null;
        const mExistente = estadoPlano.muros.find(w => w.id === mId);
        if (!mExistente) return null;

        const compartido = estadoPlano.ambientes.some(
            otro => otro.id !== amb.id && Array.isArray(otro.muroIds) && otro.muroIds.includes(mId)
        );
        if (!compartido) return mExistente.id;

        const clon = {
            ...mExistente,
            id: 'm_' + Date.now() + '_' + idx + '_' + Math.floor(Math.random() * 9999)
        };
        estadoPlano.muros.push(clon);
        return clon.id;
    });

    return amb.muroIds;
}

function trasladarMurosDeAmbiente(wallIds, dx, dy) {
    if (!Array.isArray(wallIds) || (Math.abs(dx) < 0.0001 && Math.abs(dy) < 0.0001)) return;
    wallIds.forEach(id => {
        if (!id) return;
        const m = estadoPlano.muros.find(w => w.id === id);
        if (m) {
            m.x1 = Number((m.x1 + dx).toFixed(3));
            m.y1 = Number((m.y1 + dy).toFixed(3));
            m.x2 = Number((m.x2 + dx).toFixed(3));
            m.y2 = Number((m.y2 + dy).toFixed(3));
        }
    });
}

function redimensionarMurosDeAmbiente(amb, oldBox) {
    const wallIds = Array.isArray(amb.muroIds) ? amb.muroIds : [];
    const oldLeft = oldBox.x;
    const oldTop = oldBox.y;
    const oldRight = oldBox.x + oldBox.ancho;
    const oldBottom = oldBox.y + oldBox.largo;

    const newLeft = amb.x;
    const newTop = amb.y;
    const newRight = amb.x + amb.ancho;
    const newBottom = amb.y + amb.largo;

    const mapX = (val) => {
        if (Math.abs(val - oldLeft) < 0.05) return newLeft;
        if (Math.abs(val - oldRight) < 0.05) return newRight;
        const ratio = (val - oldLeft) / (oldBox.ancho || 1);
        return newLeft + ratio * amb.ancho;
    };

    const mapY = (val) => {
        if (Math.abs(val - oldTop) < 0.05) return newTop;
        if (Math.abs(val - oldBottom) < 0.05) return newBottom;
        const ratio = (val - oldTop) / (oldBox.largo || 1);
        return newTop + ratio * amb.largo;
    };

    wallIds.forEach(id => {
        if (!id) return;
        const m = estadoPlano.muros.find(w => w.id === id);
        if (m) {
            m.x1 = Number(mapX(m.x1).toFixed(3));
            m.y1 = Number(mapY(m.y1).toFixed(3));
            m.x2 = Number(mapX(m.x2).toFixed(3));
            m.y2 = Number(mapY(m.y2).toFixed(3));
        }
    });
}

function procesarArrastreInteraccion(mundoRaw) {
    const it = cadUI.interaccion;
    if (!it) return;
    const paso = cadUI.snapActivo ? cadUI.pasoGrilla : 0.01;
    cadUI.guiasAcople = [];

    // 0A. MOVER ETIQUETA DE AMBIENTE, CAÑERÍA O ELEMENTO ELÉCTRICO
    if (it.tipo === 'MOVER_ETIQUETA') {
        const rawDx = mundoRaw.x - it.startMundoX;
        const rawDy = mundoRaw.y - it.startMundoY;
        if (!it.movido && Math.hypot(rawDx, rawDy) > 0.02) {
            guardarSnapshotUndo();
            it.movido = true;
        }
        if (!it.movido) return;

        let itemRef = null;
        if (it.targetTipo === 'AMBIENTE') itemRef = estadoPlano.ambientes.find(a => a.id === it.id);
        else if (it.targetTipo === 'TRAMO_ELEC') itemRef = estadoPlano.tramosElectricos.find(t => t.id === it.id);
        else if (it.targetTipo === 'ELEM_ELEC') itemRef = estadoPlano.elementosElectricos.find(el => el.id === it.id);

        if (itemRef) {
            if (it.targetTipo === 'TRAMO_ELEC' && itemRef.fijado) return;
            itemRef.labelOffsetX = Number((it.origOffX + rawDx).toFixed(3));
            itemRef.labelOffsetY = Number((it.origOffY + rawDy).toFixed(3));
            renderizarTodoPlano();
        }
        return;
    }

    // 0A-BIS. ROTAR ETIQUETA DE AMBIENTE CON TIRADOR AZUL
if (it.tipo === 'ROTAR_ETIQUETA_AMB') {
    const amb = estadoPlano.ambientes.find(a => a.id === it.id);
    if (amb) {
        const angDeg = Math.atan2(mundoRaw.y - it.cy, mundoRaw.x - it.cx) * (180 / Math.PI);
        const paso = cadUI.shiftPresionado ? 1 : 5;
        let angSnap = Math.round(angDeg / paso) * paso;
        if (angSnap > 180) angSnap -= 360;
        if (angSnap <= -180) angSnap += 360;
        amb.labelRot = Number(angSnap.toFixed(1));
        renderizarTodoPlano();
    }
    return;
}
   
    // 0B. MOVER TERRENO PRINCIPAL
    if (it.tipo === 'MOVER_TERRENO' && estadoPlano.terreno?.activo) {
        const rawDx = mundoRaw.x - it.startMundoX;
        const rawDy = mundoRaw.y - it.startMundoY;
        if (!it.movido && Math.hypot(rawDx, rawDy) > 0.04) {
            guardarSnapshotUndo();
            it.movido = true;
        }
        if (!it.movido) return;

        estadoPlano.terreno.x = Number(redondearPaso(it.origX + rawDx, paso).toFixed(3));
        estadoPlano.terreno.y = Number(redondearPaso(it.origY + rawDy, paso).toFixed(3));
        renderizarTodoPlano();
        return;
    }

    // 0C. REDIMENSIONAR TERRENO PRINCIPAL CON 8 TIRADORES
    if (it.tipo === 'RESIZE_TERRENO' && estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        const o = it.origTerreno;
        const minSize = 2.0;
        let left = o.x;
        let top = o.y;
        let right = o.x + o.ancho;
        let bottom = o.y + o.largo;

        const snapX = redondearPaso(mundoRaw.x, paso);
        const snapY = redondearPaso(mundoRaw.y, paso);
        const h = it.handle;

        if (h.includes('W')) left = Math.min(right - minSize, snapX);
        if (h.includes('E')) right = Math.max(left + minSize, snapX);
        if (h.includes('N')) top = Math.min(bottom - minSize, snapY);
        if (h.includes('S')) bottom = Math.max(top + minSize, snapY);

        t.x = Number(left.toFixed(3));
        t.y = Number(top.toFixed(3));
        t.ancho = Number((right - left).toFixed(2));
        t.largo = Number((bottom - top).toFixed(2));
        renderizarTodoPlano();
        return;
    }

    // 1. MOVER AMBIENTE COMPLETO CON ACOPLAMIENTO MAGNÉTICO
    if (it.tipo === 'MOVER_AMBIENTE') {
        const amb = estadoPlano.ambientes.find(a => a.id === it.ambId);
        if (!amb) return;

        const rawDx = mundoRaw.x - it.startMundoX;
        const rawDy = mundoRaw.y - it.startMundoY;

        if (!it.movido && Math.hypot(rawDx, rawDy) > 0.04) {
            guardarSnapshotUndo();
            it.wallIds = prepararMurosAmbienteParaMover(amb);
            it.movido = true;
        }
        if (!it.movido) return;

        let nx = redondearPaso(it.origX + rawDx, paso);
        let ny = redondearPaso(it.origY + rawDy, paso);

        if (cadUI.snapActivo) {
            const refs = obtenerLineasReferenciaAcople(amb.id);
            const tolAcople = 0.24;

            let mejorDiffX = tolAcople;
            let snapXVal = null;
            refs.xs.forEach(rx => {
                const dIzq = Math.abs(nx - rx);
                if (dIzq < mejorDiffX) { mejorDiffX = dIzq; snapXVal = rx; }
                const dDer = Math.abs((nx + amb.ancho) - rx);
                if (dDer < mejorDiffX) { mejorDiffX = dDer; snapXVal = rx; }
            });
            if (snapXVal !== null) {
                if (Math.abs(nx - snapXVal) <= Math.abs((nx + amb.ancho) - snapXVal)) nx = snapXVal;
                else nx = snapXVal - amb.ancho;
                cadUI.guiasAcople.push({ tipo: 'V', pos: snapXVal });
            }

            let mejorDiffY = tolAcople;
            let snapYVal = null;
            refs.ys.forEach(ry => {
                const dSup = Math.abs(ny - ry);
                if (dSup < mejorDiffY) { mejorDiffY = dSup; snapYVal = ry; }
                const dInf = Math.abs((ny + amb.largo) - ry);
                if (dInf < mejorDiffY) { mejorDiffY = dInf; snapYVal = ry; }
            });
            if (snapYVal !== null) {
                if (Math.abs(ny - snapYVal) <= Math.abs((ny + amb.largo) - snapYVal)) ny = snapYVal;
                else ny = snapYVal - amb.largo;
                cadUI.guiasAcople.push({ tipo: 'H', pos: snapYVal });
            }
        }

        const nuevoX = Number(nx.toFixed(3));
        const nuevoY = Number(ny.toFixed(3));
        const stepDx = nuevoX - it.prevX;
        const stepDy = nuevoY - it.prevY;

        amb.x = nuevoX;
        amb.y = nuevoY;
        it.prevX = nuevoX;
        it.prevY = nuevoY;

        trasladarMurosDeAmbiente(it.wallIds, stepDx, stepDy);
        renderizarTodoPlano();
        return;
    }

    // 2. REDIMENSIONAR AMBIENTE CON CUALQUIERA DE LOS 8 TIRADORES
    if (it.tipo === 'RESIZE_AMBIENTE') {
        const amb = estadoPlano.ambientes.find(a => a.id === it.ambId);
        if (!amb) return;

        const prevBox = { x: amb.x, y: amb.y, ancho: amb.ancho, largo: amb.largo };
        const o = it.origAmb;
        const minSize = 0.60;
        let left = o.x;
        let top = o.y;
        let right = o.x + o.ancho;
        let bottom = o.y + o.largo;

        let snapX = redondearPaso(mundoRaw.x, paso);
        let snapY = redondearPaso(mundoRaw.y, paso);
        const h = it.handle;

        if (cadUI.snapActivo) {
            const refs = obtenerLineasReferenciaAcople(amb.id);
            const tolAcople = 0.22;
            if (h.includes('W') || h.includes('E')) {
                let bestX = tolAcople;
                refs.xs.forEach(rx => {
                    if (Math.abs(snapX - rx) < bestX) { bestX = Math.abs(snapX - rx); snapX = rx; }
                });
                if (bestX < tolAcople) cadUI.guiasAcople.push({ tipo: 'V', pos: snapX });
            }
            if (h.includes('N') || h.includes('S')) {
                let bestY = tolAcople;
                refs.ys.forEach(ry => {
                    if (Math.abs(snapY - ry) < bestY) { bestY = Math.abs(snapY - ry); snapY = ry; }
                });
                if (bestY < tolAcople) cadUI.guiasAcople.push({ tipo: 'H', pos: snapY });
            }
        }

        if (h.includes('W')) left = Math.min(right - minSize, snapX);
        if (h.includes('E')) right = Math.max(left + minSize, snapX);
        if (h.includes('N')) top = Math.min(bottom - minSize, snapY);
        if (h.includes('S')) bottom = Math.max(top + minSize, snapY);

        amb.x = Number(left.toFixed(3));
        amb.y = Number(top.toFixed(3));
        amb.ancho = Number((right - left).toFixed(2));
        amb.largo = Number((bottom - top).toFixed(2));

        redimensionarMurosDeAmbiente(amb, prevBox);
        renderizarTodoPlano();
        return;
    }

    // 3. MOVER MURO COMPLETO ARRASTRANDO SU CUERPO
    if (it.tipo === 'MOVER_MURO') {
        const m = estadoPlano.muros.find(w => w.id === it.muroId);
        if (!m) return;

        const rawDx = mundoRaw.x - it.startMundoX;
        const rawDy = mundoRaw.y - it.startMundoY;

        if (!it.movido && Math.hypot(rawDx, rawDy) > 0.04) {
            guardarSnapshotUndo();
            it.movido = true;
        }
        if (!it.movido) return;

        let dx = redondearPaso(rawDx, paso);
        let dy = redondearPaso(rawDy, paso);

        let nx1 = it.origX1 + dx;
        let ny1 = it.origY1 + dy;
        let nx2 = it.origX2 + dx;
        let ny2 = it.origY2 + dy;

        if (cadUI.snapActivo) {
            const snapP1 = obtenerPuntoSnap(nx1, ny1, null, false, m.id);
            const snapP2 = obtenerPuntoSnap(nx2, ny2, null, false, m.id);
            if (snapP1.tipo === 'ENDPOINT' || snapP1.tipo === 'MIDPOINT') {
                const corrX = snapP1.x - nx1;
                const corrY = snapP1.y - ny1;
                nx1 += corrX; ny1 += corrY;
                nx2 += corrX; ny2 += corrY;
                cadUI.guiasAcople.push({ tipo: 'PT', x: snapP1.x, y: snapP1.y });
            } else if (snapP2.tipo === 'ENDPOINT' || snapP2.tipo === 'MIDPOINT') {
                const corrX = snapP2.x - nx2;
                const corrY = snapP2.y - ny2;
                nx1 += corrX; ny1 += corrY;
                nx2 += corrX; ny2 += corrY;
                cadUI.guiasAcople.push({ tipo: 'PT', x: snapP2.x, y: snapP2.y });
            }
        }

        m.x1 = Number(nx1.toFixed(3));
        m.y1 = Number(ny1.toFixed(3));
        m.x2 = Number(nx2.toFixed(3));
        m.y2 = Number(ny2.toFixed(3));
        renderizarTodoPlano();
        return;
    }

    // 4. MOVER EXTREMO DE UN MURO
    if (it.tipo === 'MOVER_MURO_NODO') {
        const m = estadoPlano.muros.find(w => w.id === it.muroId);
        if (!m) return;
        const ref = it.nodo === 'p1' ? { x: m.x2, y: m.y2 } : { x: m.x1, y: m.y1 };
        const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref, false, m.id);
        if (snap.tipo === 'ENDPOINT' || snap.tipo === 'MIDPOINT') {
            cadUI.guiasAcople.push({ tipo: 'PT', x: snap.x, y: snap.y });
        }
        if (it.nodo === 'p1') {
            m.x1 = snap.x;
            m.y1 = snap.y;
        } else {
            m.x2 = snap.x;
            m.y2 = snap.y;
        }
        renderizarTodoPlano();
        return;
    }

    // 5. DESLIZAR PUERTA O VENTANA SOBRE SU MURO
    if (it.tipo === 'MOVER_ABERTURA') {
        const ab = estadoPlano.aberturas.find(a => a.id === it.abId);
        if (!ab) return;
        const m = estadoPlano.muros.find(w => w.id === ab.muroId);
        if (!m) return;

        if (!it.movido) {
            guardarSnapshotUndo();
            it.movido = true;
        }
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy) || 1;
        const t = ((mundoRaw.x - m.x1) * dx + (mundoRaw.y - m.y1) * dy) / (len * len);
        const centro = Math.max(ab.ancho / 2 + 0.05, Math.min(len - ab.ancho / 2 - 0.05, t * len));
        ab.offset = Number(redondearPaso(centro - ab.ancho / 2, 0.05).toFixed(2));
        renderizarTodoPlano();
        return;
    }

    // 6. MOVER COTA COMPLETA
    if (it.tipo === 'MOVER_COTA') {
        const ct = estadoPlano.cotas.find(c => c.id === it.cotaId);
        if (!ct) return;

        const rawDx = mundoRaw.x - it.startMundoX;
        const rawDy = mundoRaw.y - it.startMundoY;

        if (!it.movido && Math.hypot(rawDx, rawDy) > 0.04) {
            guardarSnapshotUndo();
            it.movido = true;
        }
        if (!it.movido) return;

        const dx = redondearPaso(rawDx, paso);
        const dy = redondearPaso(rawDy, paso);
        ct.x1 = Number((it.origX1 + dx).toFixed(3));
        ct.y1 = Number((it.origY1 + dy).toFixed(3));
        ct.x2 = Number((it.origX2 + dx).toFixed(3));
        ct.y2 = Number((it.origY2 + dy).toFixed(3));
        renderizarTodoPlano();
        return;
    }

    // 7. MOVER EXTREMO DE UNA COTA (p1 o p2)
    if (it.tipo === 'MOVER_COTA_NODO') {
        const ct = estadoPlano.cotas.find(c => c.id === it.cotaId);
        if (!ct) return;
        const ref = it.nodo === 'p1' ? { x: ct.x2, y: ct.y2 } : { x: ct.x1, y: ct.y1 };
        const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref, false);
        if (snap.tipo === 'ENDPOINT' || snap.tipo === 'MIDPOINT') {
            cadUI.guiasAcople.push({ tipo: 'PT', x: snap.x, y: snap.y });
        }
        if (it.nodo === 'p1') {
            ct.x1 = snap.x;
            ct.y1 = snap.y;
        } else {
            ct.x2 = snap.x;
            ct.y2 = snap.y;
        }
        renderizarTodoPlano();
        return;
    }

    // 8. DESPLAZAR SEPARACIÓN PERPENDICULAR (OFFSET) DE LA COTA
    if (it.tipo === 'MOVER_COTA_OFFSET') {
        const ct = estadoPlano.cotas.find(c => c.id === it.cotaId);
        if (!ct) return;
        const dx = ct.x2 - ct.x1;
        const dy = ct.y2 - ct.y1;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const rawOff = (mundoRaw.x - ct.x1) * nx + (mundoRaw.y - ct.y1) * ny;
        ct.offset = Number(redondearPaso(rawOff, 0.05).toFixed(2));
        renderizarTodoPlano();
    }
}

// ==========================================================================
// 6. CREACIÓN DE MUROS Y AMBIENTES SIN DUPLICADOS
// ==========================================================================
function agregarMuroSiNoExiste(x1, y1, x2, y2, espesor = 0.15) {
    const tol = 0.04;
    const existe = estadoPlano.muros.find(m =>
        (Math.hypot(m.x1 - x1, m.y1 - y1) < tol && Math.hypot(m.x2 - x2, m.y2 - y2) < tol) ||
        (Math.hypot(m.x1 - x2, m.y1 - y2) < tol && Math.hypot(m.x2 - x1, m.y2 - y1) < tol)
    );
    if (existe) return existe;

    const nuevoMuro = {
        id: 'm_' + Date.now() + '_' + Math.floor(Math.random() * 9999),
        x1: Number(x1.toFixed(3)),
        y1: Number(y1.toFixed(3)),
        x2: Number(x2.toFixed(3)),
        y2: Number(y2.toFixed(3)),
        espesor
    };
    estadoPlano.muros.push(nuevoMuro);
    return nuevoMuro;
}

function crearAmbienteRectangular(x, y, ancho, largo, nombreCustom = null, zonaCustom = 'INTERIOR') {
    const esp = cadUI.espesorMuroActivo;
    const mTop = agregarMuroSiNoExiste(x, y, x + ancho, y, esp);
    const mRight = agregarMuroSiNoExiste(x + ancho, y, x + ancho, y + largo, esp);
    const mBottom = agregarMuroSiNoExiste(x + ancho, y + largo, x, y + largo, esp);
    const mLeft = agregarMuroSiNoExiste(x, y + largo, x, y, esp);

    const num = estadoPlano.ambientes.length + 1;
    const nuevoAmb = {
        id: 'amb_' + Date.now() + '_' + num,
        nombre: nombreCustom || `Ambiente ${num}`,
        tipo: 'GENERAL',
        zona: zonaCustom,
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        ancho: Number(ancho.toFixed(2)),
        largo: Number(largo.toFixed(2)),
        alto: estadoPlano.alturaLosaDefault || 2.60,
        muroIds: [mTop.id, mRight.id, mBottom.id, mLeft.id],
        labelOffsetX: 0,
        labelOffsetY: 0,
        labelRot: 0
    };
    estadoPlano.ambientes.push(nuevoAmb);
    cadUI.seleccion = { tipo: 'AMBIENTE', id: nuevoAmb.id };
    return nuevoAmb;
}

// ==========================================================================
// 7. RENDERIZADO VECTORIAL SVG + REGLAS + 8 TIRADORES + TERRENO + ETIQUETAS
// ==========================================================================
function actualizarTransformacionViewport() {
    const g = document.getElementById('viewportTransformGroup');
    if (g) {
        const s = BASE_PX_PER_M * cadUI.viewport.zoom;
        g.setAttribute('transform', `translate(${cadUI.viewport.panX}, ${cadUI.viewport.panY}) scale(${s})`);
    }
    const hudZoom = document.getElementById('hudZoomPct');
    if (hudZoom) {
        hudZoom.textContent = `${Math.round(cadUI.viewport.zoom * 100)}%`;
    }
    renderizarReglasMetricas();
    renderizarGrillaInfinita();
    renderizarTiradoresSeleccion();
}

function esTemaClaroPlano() {
    return document.documentElement.getAttribute('data-theme') === 'light';
}

function renderizarReglasMetricas() {
    const rTop = document.getElementById('cadRulerTop');
    const rLeft = document.getElementById('cadRulerLeft');
    if (!rTop || !rLeft) return;

    const claro = esTemaClaroPlano();
    const strokeTick = claro ? '#64748b' : '#6e7681';
    const fillTxt = claro ? '#334155' : '#cbd5e1';

    const wTop = rTop.clientWidth || 800;
    const hLeft = rLeft.clientHeight || 600;
    const escala = BASE_PX_PER_M * cadUI.viewport.zoom;

    let pasoMayor = 1.0;
    if (cadUI.viewport.zoom < 0.55) pasoMayor = 2.0;
    else if (cadUI.viewport.zoom > 1.8) pasoMayor = 0.5;

    const mStartX = Math.floor((-cadUI.viewport.panX / escala) / pasoMayor) * pasoMayor;
    const mEndX = Math.ceil(((wTop - cadUI.viewport.panX) / escala) / pasoMayor) * pasoMayor;
    let svgTop = '';
    for (let m = mStartX; m <= mEndX; m = Number((m + pasoMayor).toFixed(2))) {
        const px = m * escala + cadUI.viewport.panX;
        svgTop += `<line x1="${px}" y1="12" x2="${px}" y2="24" stroke="${strokeTick}" stroke-width="1"/>`;
        svgTop += `<text x="${px + 3}" y="11" fill="${fillTxt}" font-size="9.5" font-family="monospace">${m}m</text>`;
    }
    rTop.innerHTML = svgTop;

    const mStartY = Math.floor((-cadUI.viewport.panY / escala) / pasoMayor) * pasoMayor;
    const mEndY = Math.ceil(((hLeft - cadUI.viewport.panY) / escala) / pasoMayor) * pasoMayor;
    let svgLeft = '';
    for (let m = mStartY; m <= mEndY; m = Number((m + pasoMayor).toFixed(2))) {
        const py = m * escala + cadUI.viewport.panY;
        svgLeft += `<line x1="12" y1="${py}" x2="24" y2="${py}" stroke="${strokeTick}" stroke-width="1"/>`;
        svgLeft += `<text x="10" y="${py - 3}" fill="${fillTxt}" font-size="9.5" font-family="monospace" transform="rotate(-90 10 ${py - 3})">${m}m</text>`;
    }
    rLeft.innerHTML = svgLeft;
}

function renderizarGrillaInfinita() {
    const g = document.getElementById('layerGrilla');
    if (!g) return;
    if (!cadUI.capas.grilla) {
        g.innerHTML = '';
        return;
    }

    const claro = esTemaClaroPlano();
    const colorMetro = claro ? '#cbd5e1' : '#2d3136';
    const colorSub = claro ? '#f1f5f9' : '#1f2226';

    const wrap = document.getElementById('cadCanvasWrapper');
    const topLeft = pantallaAMundo(0, 0);
    const botRight = pantallaAMundo(wrap?.clientWidth || 1200, wrap?.clientHeight || 800);

    const x0 = Math.floor(topLeft.x);
    const x1 = Math.ceil(botRight.x);
    const y0 = Math.floor(topLeft.y);
    const y1 = Math.ceil(botRight.y);

    const swFina = 0.008 / cadUI.viewport.zoom;
    const swMayor = 0.016 / cadUI.viewport.zoom;
    let s = '';

    for (let x = x0; x <= x1; x += 0.5) {
        const esMetro = Math.abs(x % 1) < 0.01;
        s += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${esMetro ? colorMetro : colorSub}" stroke-width="${esMetro ? swMayor : swFina}"/>`;
    }
    for (let y = y0; y <= y1; y += 0.5) {
        const esMetro = Math.abs(y % 1) < 0.01;
        s += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${esMetro ? colorMetro : colorSub}" stroke-width="${esMetro ? swMayor : swFina}"/>`;
    }

    s += `<line x1="-0.3" y1="0" x2="0.3" y2="0" stroke="#2374E1" stroke-width="${swMayor * 1.5}"/>`;
    s += `<line x1="0" y1="-0.3" x2="0" y2="0.3" stroke="#2374E1" stroke-width="${swMayor * 1.5}"/>`;

    g.innerHTML = s;
}

function calcularDatosEtiquetaAmbiente(amb) {
    const esExt = amb.zona === 'EXTERIOR';
    const sup = (amb.ancho * amb.largo).toFixed(2);
    const offX = amb.labelOffsetX || 0;
    const offY = amb.labelOffsetY || 0;
    const cx = amb.x + amb.ancho / 2 + offX;
    const cy = amb.y + amb.largo / 2 + offY;
    const labelRot = (typeof amb.labelRot === 'number' && !isNaN(amb.labelRot)) ? amb.labelRot : 0;
    const tagZona = esExt ? ' [EXT]' : '';
    const titulo = (amb.nombre || 'Ambiente').toUpperCase() + tagZona;
    const subtitulo = `${amb.ancho.toFixed(2)}×${amb.largo.toFixed(2)} m (${sup} m²)`;
    const halfW = Math.max(0.65, titulo.length * 0.145, subtitulo.length * 0.092) / 2;

    return { cx, cy, offX, offY, labelRot, halfW, titulo, subtitulo, esExt };
}

function renderizarTodoPlano() {
    actualizarTransformacionViewport();
    const claro = esTemaClaroPlano();

    // 0. TERRENO / ZONA PRINCIPAL (EXTERIOR VS INTERIOR)
    const gTerreno = document.getElementById('layerTerreno');
    if (gTerreno) {
        if (cadUI.capas.terreno && estadoPlano.terreno?.activo) {
            const t = estadoPlano.terreno;
            const selT = cadUI.seleccion?.tipo === 'TERRENO';
            const supT = (t.ancho * t.largo).toFixed(2);
            const fillExt = claro ? 'rgba(220, 252, 231, 0.45)' : 'rgba(16, 185, 129, 0.06)';
            const strokeMed = selT ? '#2374E1' : '#10b981';

            let lmLine = `<line x1="${t.x}" y1="${t.y + t.largo}" x2="${t.x + t.ancho}" y2="${t.y + t.largo}" stroke="#f59e0b" stroke-width="0.12"/>`;
            let lmText = `<text x="${t.x + t.ancho / 2}" y="${t.y + t.largo + 0.34}" font-size="0.18" font-weight="bold" fill="#f59e0b" text-anchor="middle">LÍNEA MUNICIPAL / FRENTE (EXTERIOR)</text>`;
            if (t.frente === 'NORTE') {
                lmLine = `<line x1="${t.x}" y1="${t.y}" x2="${t.x + t.ancho}" y2="${t.y}" stroke="#f59e0b" stroke-width="0.12"/>`;
                lmText = `<text x="${t.x + t.ancho / 2}" y="${t.y - 0.18}" font-size="0.18" font-weight="bold" fill="#f59e0b" text-anchor="middle">LÍNEA MUNICIPAL / FRENTE (EXTERIOR)</text>`;
            } else if (t.frente === 'OESTE') {
                lmLine = `<line x1="${t.x}" y1="${t.y}" x2="${t.x}" y2="${t.y + t.largo}" stroke="#f59e0b" stroke-width="0.12"/>`;
                lmText = `<text x="${t.x - 0.22}" y="${t.y + t.largo / 2}" font-size="0.18" font-weight="bold" fill="#f59e0b" text-anchor="middle" transform="rotate(-90 ${t.x - 0.22} ${t.y + t.largo / 2})">LÍNEA MUNICIPAL / FRENTE</text>`;
            } else if (t.frente === 'ESTE') {
                lmLine = `<line x1="${t.x + t.ancho}" y1="${t.y}" x2="${t.x + t.ancho}" y2="${t.y + t.largo}" stroke="#f59e0b" stroke-width="0.12"/>`;
                lmText = `<text x="${t.x + t.ancho + 0.32}" y="${t.y + t.largo / 2}" font-size="0.18" font-weight="bold" fill="#f59e0b" text-anchor="middle" transform="rotate(90 ${t.x + t.ancho + 0.32} ${t.y + t.largo / 2})">LÍNEA MUNICIPAL / FRENTE</text>`;
            }

            gTerreno.innerHTML = `
                <g data-cad-tipo="TERRENO" data-cad-id="terreno_principal" style="cursor: ${selT ? 'move' : 'pointer'};">
                    <rect x="${t.x}" y="${t.y}" width="${t.ancho}" height="${t.largo}"
                          fill="${fillExt}" stroke="${strokeMed}" stroke-width="0.06" stroke-dasharray="0.45,0.14,0.08,0.14"/>
                    ${lmLine}
                    ${lmText}
                    <text x="${t.x + 0.20}" y="${t.y + 0.32}" font-size="0.18" font-weight="bold" fill="${strokeMed}">
                        TERRENO / ZONA PRINCIPAL • ${t.ancho.toFixed(2)}×${t.largo.toFixed(2)} m (${supT} m²) — ÁREA EXTERIOR
                    </text>
                </g>
            `;
        } else {
            gTerreno.innerHTML = '';
        }
    }

    // 1. AMBIENTES (CON ETIQUETAS MOVIBLES, INCLINABLES Y DISTINCIÓN INTERIOR / EXTERIOR)
const gAmb = document.getElementById('layerAmbientes');
if (gAmb) {
    if (cadUI.capas.ambientes) {
        gAmb.innerHTML = estadoPlano.ambientes.map(amb => {
            const sel = cadUI.seleccion?.tipo === 'AMBIENTE' && cadUI.seleccion?.id === amb.id;
            const lbl = calcularDatosEtiquetaAmbiente(amb);

            const fillAmb = sel
                ? 'rgba(35,116,225,0.18)'
                : lbl.esExt
                    ? (claro ? 'rgba(254,243,199,0.55)' : 'rgba(245,158,11,0.12)')
                    : (claro ? 'rgba(241,245,249,0.88)' : 'rgba(30,41,59,0.52)');

            const strokeAmb = sel ? '#2374E1' : (lbl.esExt ? '#f59e0b' : 'none');
            const titleColor = sel ? '#2563eb' : (lbl.esExt ? '#f59e0b' : (claro ? '#334155' : '#e2e8f0'));
            const subColor = claro ? '#64748b' : '#94a3b8';

            return `
                <g data-cad-tipo="AMBIENTE" data-cad-id="${amb.id}" style="cursor: ${sel ? 'move' : 'pointer'};">
                    <rect x="${amb.x}" y="${amb.y}" width="${amb.ancho}" height="${amb.largo}"
                          fill="${fillAmb}"
                          stroke="${strokeAmb}" stroke-width="0.035" stroke-dasharray="0.08,0.05"/>
                    <g data-cad-label-tipo="AMBIENTE" data-cad-id="${amb.id}"
                       transform="translate(${lbl.cx.toFixed(3)}, ${lbl.cy.toFixed(3)}) rotate(${lbl.labelRot.toFixed(1)})"
                       style="cursor: grab;" title="Arrastrá para mover o usá el punto azul para inclinar">
                        <rect x="${(-lbl.halfW).toFixed(3)}" y="-0.27" width="${(lbl.halfW * 2).toFixed(3)}" height="0.50" fill="transparent"/>
                        <text x="0" y="-0.06" font-size="0.22" font-weight="bold" fill="${titleColor}" text-anchor="middle">${escapeXmlPlano(lbl.titulo)}</text>
                        <text x="0" y="0.16" font-size="0.16" fill="${subColor}" text-anchor="middle">${lbl.subtitulo}</text>
                    </g>
                </g>
            `;
        }).join('');
    } else {
        gAmb.innerHTML = '';
    }
}

    // 2. MUROS
    const gMuros = document.getElementById('layerMuros');
    if (gMuros) {
        gMuros.innerHTML = estadoPlano.muros.map(m => {
            const sel = cadUI.seleccion?.tipo === 'MURO' && cadUI.seleccion?.id === m.id;
            const fillColor = sel
                ? '#2374E1'
                : (claro
                    ? (m.espesor >= 0.25 ? '#1e293b' : '#334155')
                    : (m.espesor >= 0.25 ? '#cbd5e1' : '#94a3b8'));
            return `
                <g data-cad-tipo="MURO" data-cad-id="${m.id}" style="cursor: ${sel ? 'move' : 'pointer'};">
                    <line x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}"
                          stroke="${fillColor}" stroke-width="${m.espesor}" stroke-linecap="square"/>
                    ${sel ? `<line x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}" stroke="#93c5fd" stroke-width="0.03"/>` : ''}
                </g>
            `;
        }).join('');
    }

    // 3. ABERTURAS (Puertas con arco convexo real de apertura y doble inversión)
    const gAb = document.getElementById('layerAberturas');
    if (gAb) {
        if (cadUI.capas.aberturas) {
            const bgCutout = claro ? '#ffffff' : '#181a1f';
            const hojaStroke = claro ? '#0f172a' : '#f8fafc';

            gAb.innerHTML = estadoPlano.aberturas.map(ab => {
                const m = estadoPlano.muros.find(w => w.id === ab.muroId);
                if (!m) return '';
                const sel = cadUI.seleccion?.tipo === 'ABERTURA' && cadUI.seleccion?.id === ab.id;
                const dx = m.x2 - m.x1;
                const dy = m.y2 - m.y1;
                const len = Math.hypot(dx, dy) || 1;
                const ux = dx / len;
                const uy = dy / len;
                const angDeg = Math.atan2(dy, dx) * (180 / Math.PI);

                const startX = m.x1 + ux * ab.offset;
                const startY = m.y1 + uy * ab.offset;
                const esp = m.espesor + 0.02;
                const w = ab.ancho;
                const dir = ab.invertirHinge ? -1 : 1;

                if (ab.tipo === 'VENTANA') {
                    return `
                        <g data-cad-tipo="ABERTURA" data-cad-id="${ab.id}" transform="translate(${startX}, ${startY}) rotate(${angDeg})" style="cursor: move;">
                            <rect x="0" y="${-esp / 2}" width="${w}" height="${esp}" fill="${bgCutout}" stroke="${sel ? '#2374E1' : '#0284c7'}" stroke-width="0.025"/>
                            <line x1="0" y1="0" x2="${w}" y2="0" stroke="#0284c7" stroke-width="0.02"/>
                        </g>
                    `;
                } else {
                    const yHoja = dir * w;
                    const xBisagra = ab.invertirLado ? w : 0;
                    const xCierre = ab.invertirLado ? 0 : w;
                    const sweep = (!ab.invertirLado)
                        ? (dir > 0 ? 0 : 1)
                        : (dir > 0 ? 1 : 0);

                    return `
                        <g data-cad-tipo="ABERTURA" data-cad-id="${ab.id}" transform="translate(${startX}, ${startY}) rotate(${angDeg})" style="cursor: move;">
                            <rect x="0" y="${-esp / 2}" width="${w}" height="${esp}" fill="${bgCutout}" stroke="none"/>
                            <line x1="${xBisagra}" y1="0" x2="${xBisagra}" y2="${yHoja}" stroke="${sel ? '#2374E1' : hojaStroke}" stroke-width="0.032"/>
                            <path d="M ${xBisagra} ${yHoja} A ${w} ${w} 0 0 ${sweep} ${xCierre} 0" fill="none" stroke="${sel ? '#2374E1' : '#64748b'}" stroke-width="0.018" stroke-dasharray="0.06,0.04"/>
                        </g>
                    `;
                }
            }).join('');
        } else {
            gAb.innerHTML = '';
        }
    }

    // 4. COTAS
    const gCotas = document.getElementById('layerCotas');
    if (gCotas) {
        if (cadUI.capas.cotas) {
            const pillBg = claro ? '#ffffff' : '#1e293b';
            gCotas.innerHTML = estadoPlano.cotas.map(ct => {
                const sel = cadUI.seleccion?.tipo === 'COTA' && cadUI.seleccion?.id === ct.id;
                const dx = ct.x2 - ct.x1;
                const dy = ct.y2 - ct.y1;
                const dist = Math.hypot(dx, dy);
                if (dist < 0.05) return '';
                const nx = -dy / dist;
                const ny = dx / dist;
                const off = ct.offset ?? 0.35;

                const ax1 = ct.x1 + nx * off;
                const ay1 = ct.y1 + ny * off;
                const ax2 = ct.x2 + nx * off;
                const ay2 = ct.y2 + ny * off;
                const mx = (ax1 + ax2) / 2;
                const my = (ay1 + ay2) / 2;
                let ang = Math.atan2(dy, dx) * (180 / Math.PI);
                if (ang > 90 || ang < -90) ang += 180;

                const color = sel ? '#2374E1' : (claro ? '#475569' : '#94a3b8');
                const pillTxt = sel ? '#2374E1' : (claro ? '#334155' : '#f1f5f9');
                return `
                    <g data-cad-tipo="COTA" data-cad-id="${ct.id}" style="cursor: ${sel ? 'move' : 'pointer'};">
                        <line x1="${ax1}" y1="${ay1}" x2="${ax2}" y2="${ay2}" stroke="transparent" stroke-width="0.28"/>
                        <line x1="${ct.x1}" y1="${ct.y1}" x2="${ax1}" y2="${ay1}" stroke="${color}" stroke-width="0.012" stroke-dasharray="0.04,0.03"/>
                        <line x1="${ct.x2}" y1="${ct.y2}" x2="${ax2}" y2="${ay2}" stroke="${color}" stroke-width="0.012" stroke-dasharray="0.04,0.03"/>
                        <line x1="${ax1}" y1="${ay1}" x2="${ax2}" y2="${ay2}" stroke="${color}" stroke-width="0.018"/>
                        <circle cx="${ax1}" cy="${ay1}" r="0.035" fill="${color}"/>
                        <circle cx="${ax2}" cy="${ay2}" r="0.035" fill="${color}"/>
                        <g transform="translate(${mx}, ${my}) rotate(${ang})">
                            <rect x="-0.32" y="-0.11" width="0.64" height="0.20" rx="0.03" fill="${pillBg}" stroke="${color}" stroke-width="0.012"/>
                            <text x="0" y="0.04" font-size="0.14" font-weight="bold" fill="${pillTxt}" text-anchor="middle">${dist.toFixed(2)} m</text>
                        </g>
                    </g>
                `;
            }).join('');
        } else {
            gCotas.innerHTML = '';
        }
    }

    // 5. CAPA ELÉCTRICA (Etapa 2)
    if (typeof inyectarCapasSvgElectricas === 'function') inyectarCapasSvgElectricas();
    if (typeof renderizarCapaElectrica === 'function') renderizarCapaElectrica();

    renderizarTiradoresSeleccion();
    renderizarPreview();
    actualizarSidebarAmbientes();
    actualizarInspectorDerecho();
}

function renderizarTiradoresSeleccion() {
    const gHandles = document.getElementById('layerHandles');
    if (!gHandles) return;

    if (cadUI.soloLectura || !cadUI.seleccion || cadUI.herramienta !== 'SELECCIONAR') {
        gHandles.innerHTML = '';
        return;
    }

    const sz = 0.13 / cadUI.viewport.zoom;
    const half = sz / 2;
    const sw = 0.025 / cadUI.viewport.zoom;

    if (cadUI.seleccion.tipo === 'TERRENO' && estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        const pts = [
            { id: 'NW', x: t.x, y: t.y, cur: 'nwse-resize' },
            { id: 'N',  x: t.x + t.ancho / 2, y: t.y, cur: 'ns-resize' },
            { id: 'NE', x: t.x + t.ancho, y: t.y, cur: 'nesw-resize' },
            { id: 'E',  x: t.x + t.ancho, y: t.y + t.largo / 2, cur: 'ew-resize' },
            { id: 'SE', x: t.x + t.ancho, y: t.y + t.largo, cur: 'nwse-resize' },
            { id: 'S',  x: t.x + t.ancho / 2, y: t.y + t.largo, cur: 'ns-resize' },
            { id: 'SW', x: t.x, y: t.y + t.largo, cur: 'nesw-resize' },
            { id: 'W',  x: t.x, y: t.y + t.largo / 2, cur: 'ew-resize' }
        ];

        gHandles.innerHTML = pts.map(p => `
            <rect data-handle="${p.id}" x="${p.x - half}" y="${p.y - half}" width="${sz}" height="${sz}"
                  fill="#10b981" stroke="#ffffff" stroke-width="${sw}" style="cursor: ${p.cur};"/>
        `).join('');
        return;
    }

    if (cadUI.seleccion.tipo === 'AMBIENTE') {
        const amb = estadoPlano.ambientes.find(a => a.id === cadUI.seleccion.id);
        if (!amb) { gHandles.innerHTML = ''; return; }

        const pts = [
            { id: 'NW', x: amb.x, y: amb.y, cur: 'nwse-resize' },
            { id: 'N',  x: amb.x + amb.ancho / 2, y: amb.y, cur: 'ns-resize' },
            { id: 'NE', x: amb.x + amb.ancho, y: amb.y, cur: 'nesw-resize' },
            { id: 'E',  x: amb.x + amb.ancho, y: amb.y + amb.largo / 2, cur: 'ew-resize' },
            { id: 'SE', x: amb.x + amb.ancho, y: amb.y + amb.largo, cur: 'nwse-resize' },
            { id: 'S',  x: amb.x + amb.ancho / 2, y: amb.y + amb.largo, cur: 'ns-resize' },
            { id: 'SW', x: amb.x, y: amb.y + amb.largo, cur: 'nesw-resize' },
            { id: 'W',  x: amb.x, y: amb.y + amb.largo / 2, cur: 'ew-resize' }
        ];

        const lbl = calcularDatosEtiquetaAmbiente(amb);
        const zoom = Math.max(0.4, Math.min(2.5, cadUI.viewport?.zoom || 1));
        const rRot = 0.085 / zoom;
        const swRot = 0.020 / zoom;
        const radRot = (lbl.labelRot * Math.PI) / 180;
        const sx0 = lbl.cx + Math.cos(radRot) * lbl.halfW;
        const sy0 = lbl.cy + Math.sin(radRot) * lbl.halfW;
        const rotDist = lbl.halfW + (0.28 / zoom);
        const rhx = lbl.cx + Math.cos(radRot) * rotDist;
        const rhy = lbl.cy + Math.sin(radRot) * rotDist;
        const draggingRot = cadUI.interaccion?.tipo === 'ROTAR_ETIQUETA_AMB' && cadUI.interaccion?.id === amb.id;
        const txtAng = `${lbl.labelRot > 0 ? '+' : ''}${lbl.labelRot.toFixed(0)}°`;

        const handlesResize = pts.map(p => `
            <rect data-handle="${p.id}" x="${p.x - half}" y="${p.y - half}" width="${sz}" height="${sz}"
                  fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: ${p.cur};"/>
        `).join('');

        const handleRot = `
            <g>
                <line x1="${sx0.toFixed(3)}" y1="${sy0.toFixed(3)}" x2="${rhx.toFixed(3)}" y2="${rhy.toFixed(3)}"
                      stroke="#2563eb" stroke-width="${0.015 / zoom}" stroke-opacity="0.8" pointer-events="none"/>
                <circle data-amb-label-rot-handle="${amb.id}" cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 1.6}"
                        fill="transparent" style="cursor:${draggingRot ? 'grabbing' : 'grab'};"/>
                <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot}"
                        fill="${draggingRot ? '#2563eb' : '#ffffff'}" stroke="#2563eb" stroke-width="${swRot}" pointer-events="none"/>
                <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 0.36}"
                        fill="${draggingRot ? '#ffffff' : '#2563eb'}" pointer-events="none"/>
                ${draggingRot ? `
                <rect x="${(rhx - 0.28).toFixed(3)}" y="${(rhy - 0.32).toFixed(3)}" width="0.56" height="0.19" rx="0.04" fill="#0f172a" pointer-events="none"/>
                <text x="${rhx.toFixed(3)}" y="${(rhy - 0.19).toFixed(3)}" font-size="0.105" font-weight="bold" fill="#ffffff" text-anchor="middle" pointer-events="none">${txtAng}</text>
                ` : ''}
            </g>
        `;

        gHandles.innerHTML = handlesResize + handleRot;
        return;
    }

    if (cadUI.seleccion.tipo === 'MURO') {
        const m = estadoPlano.muros.find(w => w.id === cadUI.seleccion.id);
        if (!m) { gHandles.innerHTML = ''; return; }

        gHandles.innerHTML = `
            <circle data-handle="p1" cx="${m.x1}" cy="${m.y1}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
            <circle data-handle="p2" cx="${m.x2}" cy="${m.y2}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
        `;
        return;
    }

    if (cadUI.seleccion.tipo === 'COTA') {
        const ct = estadoPlano.cotas.find(c => c.id === cadUI.seleccion.id);
        if (!ct) { gHandles.innerHTML = ''; return; }

        const dx = ct.x2 - ct.x1;
        const dy = ct.y2 - ct.y1;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const off = ct.offset ?? 0.35;
        const mx = (ct.x1 + ct.x2) / 2 + nx * off;
        const my = (ct.y1 + ct.y2) / 2 + ny * off;
        const zoomCota = Math.max(0.4, Math.min(2.5, cadUI.viewport?.zoom || 1));

        gHandles.innerHTML = `
            <circle data-handle="p1" cx="${ct.x1}" cy="${ct.y1}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
            <circle data-handle="p2" cx="${ct.x2}" cy="${ct.y2}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
            <rect data-handle="offset" x="${mx - half}" y="${my - half - (0.16 / zoomCota)}" width="${sz}" height="${sz}"
                  fill="#2374E1" stroke="#ffffff" stroke-width="${sw}" style="cursor: grab;" title="Arrastrar separación de cota"/>
        `;
        return;
    }

    gHandles.innerHTML = '';
}

function renderizarPreview() {
    const gPrev = document.getElementById('layerPreview');
    if (!gPrev) return;
    let s = '';
    const snap = cadUI.snapActual;

    if (Array.isArray(cadUI.guiasAcople) && cadUI.guiasAcople.length > 0) {
        const swG = 0.022 / cadUI.viewport.zoom;
        cadUI.guiasAcople.forEach(g => {
            if (g.tipo === 'V') {
                s += `<line x1="${g.pos}" y1="-30" x2="${g.pos}" y2="30" stroke="#10b981" stroke-width="${swG}" stroke-dasharray="0.12,0.08"/>`;
            } else if (g.tipo === 'H') {
                s += `<line x1="-30" y1="${g.pos}" x2="30" y2="${g.pos}" stroke="#10b981" stroke-width="${swG}" stroke-dasharray="0.12,0.08"/>`;
            } else if (g.tipo === 'PT') {
                s += `<circle cx="${g.x}" cy="${g.y}" r="${0.12 / cadUI.viewport.zoom}" fill="rgba(16,185,129,0.28)" stroke="#10b981" stroke-width="${swG * 1.4}"/>`;
            }
        });
    }

    if (snap && cadUI.herramienta !== 'SELECCIONAR' && cadUI.herramienta !== 'PAN') {
        const r = 0.09 / cadUI.viewport.zoom;
        const colorSnap = snap.tipo === 'ENDPOINT' ? '#10b981' : (snap.tipo === 'MIDPOINT' ? '#f59e0b' : '#2374E1');
        s += `<circle cx="${snap.x}" cy="${snap.y}" r="${r}" fill="rgba(35,116,225,0.2)" stroke="${colorSnap}" stroke-width="${0.028 / cadUI.viewport.zoom}"/>`;
    }

    if (cadUI.dibujoActivo && (cadUI.dibujoActivo.tipo === 'MURO' || cadUI.dibujoActivo.tipo === 'COTA') && snap) {
        const p1 = cadUI.dibujoActivo.inicio;
        const dist = Math.hypot(snap.x - p1.x, snap.y - p1.y);
        const mx = (p1.x + snap.x) / 2;
        const my = (p1.y + snap.y) / 2;

        s += `<line x1="${p1.x}" y1="${p1.y}" x2="${snap.x}" y2="${snap.y}" stroke="#2374E1" stroke-width="${cadUI.dibujoActivo.tipo === 'MURO' ? cadUI.espesorMuroActivo : 0.02}" stroke-opacity="0.7" stroke-dasharray="0.08,0.05"/>`;
        if (dist > 0.05) {
            s += `<rect x="${mx - 0.36}" y="${my - 0.26}" width="0.72" height="0.22" rx="0.04" fill="#0f172a"/>`;
            s += `<text x="${mx}" y="${my - 0.11}" font-size="0.14" font-weight="bold" fill="#ffffff" text-anchor="middle">${dist.toFixed(2)} m</text>`;
        }
    }

    if (cadUI.dibujoActivo && (cadUI.dibujoActivo.tipo === 'AMBIENTE' || cadUI.dibujoActivo.tipo === 'TERRENO') && snap) {
        const p1 = cadUI.dibujoActivo.inicio;
        const x = Math.min(p1.x, snap.x);
        const y = Math.min(p1.y, snap.y);
        const w = Math.abs(snap.x - p1.x);
        const h = Math.abs(snap.y - p1.y);
        const esTerreno = cadUI.dibujoActivo.tipo === 'TERRENO';
        const strokeColor = esTerreno ? '#10b981' : '#2374E1';
        const fillColor = esTerreno ? 'rgba(16,185,129,0.16)' : 'rgba(35,116,225,0.20)';

        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="0.05" stroke-dasharray="0.10,0.06"/>`;
        if (w > 0.15 && h > 0.15) {
            s += `<rect x="${x + w / 2 - 0.70}" y="${y + h / 2 - 0.15}" width="1.40" height="0.28" rx="0.04" fill="#0f172a"/>`;
            s += `<text x="${x + w / 2}" y="${y + h / 2 + 0.04}" font-size="0.15" font-weight="bold" fill="#ffffff" text-anchor="middle">${w.toFixed(2)} × ${h.toFixed(2)} m</text>`;
        }
    }

    if ((cadUI.herramienta === 'PUERTA' || cadUI.herramienta === 'VENTANA') && cadUI.mouseMundo) {
        const ajuste = buscarMuroCercano(cadUI.mouseMundo.x, cadUI.mouseMundo.y, cadUI.anchoAberturaActivo);
        if (ajuste) {
            const m = ajuste.muro;
            const dx = m.x2 - m.x1;
            const dy = m.y2 - m.y1;
            const len = Math.hypot(dx, dy) || 1;
            const angDeg = Math.atan2(dy, dx) * (180 / Math.PI);
            const sx = m.x1 + (dx / len) * ajuste.offset;
            const sy = m.y1 + (dy / len) * ajuste.offset;
            s += `<g transform="translate(${sx}, ${sy}) rotate(${angDeg})">
                    <rect x="0" y="${-m.espesor / 2 - 0.02}" width="${ajuste.ancho}" height="${m.espesor + 0.04}" fill="rgba(16,185,129,0.4)" stroke="#10b981" stroke-width="0.03"/>
                  </g>`;
        }
    }

    if (typeof renderizarPreviewElectrica === 'function') {
        s += renderizarPreviewElectrica();
    }

    gPrev.innerHTML = s;
}

// ==========================================================================
// 8. MÉTRICAS TERRENO/EXTERIOR/INTERIOR, PANEL IZQUIERDO E INSPECTOR DERECHO
// ==========================================================================
function calcularMetricasSuperficie() {
    let supCubierta = 0;
    let supAmbExterior = 0;

    estadoPlano.ambientes.forEach(a => {
        const area = a.ancho * a.largo;
        if (a.zona === 'EXTERIOR') supAmbExterior += area;
        else supCubierta += area;
    });

    const t = estadoPlano.terreno;
    const supTerreno = (t && t.activo) ? (t.ancho * t.largo) : 0;
    const supExterior = supTerreno > 0
        ? Math.max(supAmbExterior, supTerreno - supCubierta)
        : supAmbExterior;

    return { supTerreno, supCubierta, supExterior };
}

function activarTerrenoAutomatico() {
    guardarSnapshotUndo();
    if (estadoPlano.ambientes.length === 0 && estadoPlano.muros.length === 0) {
        estadoPlano.terreno = { activo: true, x: -1.50, y: -1.50, ancho: 12.00, largo: 20.00, frente: 'SUR' };
    } else {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        estadoPlano.ambientes.forEach(a => {
            minX = Math.min(minX, a.x); minY = Math.min(minY, a.y);
            maxX = Math.max(maxX, a.x + a.ancho); maxY = Math.max(maxY, a.y + a.largo);
        });
        estadoPlano.muros.forEach(m => {
            minX = Math.min(minX, m.x1, m.x2); minY = Math.min(minY, m.y1, m.y2);
            maxX = Math.max(maxX, m.x1, m.x2); maxY = Math.max(maxY, m.y1, m.y2);
        });
        estadoPlano.terreno = {
            activo: true,
            x: Number((minX - 1.50).toFixed(2)),
            y: Number((minY - 2.50).toFixed(2)),
            ancho: Number(((maxX - minX) + 3.00).toFixed(2)),
            largo: Number(((maxY - minY) + 5.50).toFixed(2)),
            frente: estadoPlano.terreno?.frente || 'SUR'
        };
    }
    cadUI.seleccion = { tipo: 'TERRENO', id: 'terreno_principal' };
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    encuadrarPlano();
}

function actualizarSidebarAmbientes() {
    const lista = document.getElementById('listaAmbientesSidebar');
    const count = document.getElementById('countAmbientes');
    const kpiTerr = document.getElementById('kpiSuperficieTerreno');
    const kpiSup = document.getElementById('kpiSuperficieTotal');
    const kpiExt = document.getElementById('kpiSuperficieExterior');
    const kpiMA = document.getElementById('kpiMurosAberturas');

    if (count) count.textContent = estadoPlano.ambientes.length;

    const metricas = calcularMetricasSuperficie();
    if (kpiTerr) kpiTerr.textContent = metricas.supTerreno > 0 ? `${metricas.supTerreno.toFixed(2)} m²` : 'Sin definir';
    if (kpiSup) kpiSup.textContent = `${metricas.supCubierta.toFixed(2)} m²`;
    if (kpiExt) kpiExt.textContent = `${metricas.supExterior.toFixed(2)} m²`;
    if (kpiMA) kpiMA.textContent = `${estadoPlano.muros.length} / ${estadoPlano.aberturas.length}`;

    if (!lista) return;
    if (estadoPlano.ambientes.length === 0) {
        lista.innerHTML = `<div style="font-size: 0.74rem; color: var(--ngc-text-faded); padding: 8px; text-align: center;">
            Usá <strong>Ambiente (R)</strong> y arrastrá en el plano para crear cuartos, o cargá <strong>Demo</strong>.
        </div>`;
        return;
    }

    lista.innerHTML = estadoPlano.ambientes.map(amb => {
        const sel = cadUI.seleccion?.tipo === 'AMBIENTE' && cadUI.seleccion?.id === amb.id;
        const badgeExt = amb.zona === 'EXTERIOR'
            ? `<span style="font-size:0.62rem; color:#f59e0b; font-weight:700;"> [EXT]</span>`
            : '';
        return `
            <div class="cad-room-item ${sel ? 'selected' : ''}" onclick="seleccionarYCentrarAmbiente('${amb.id}')">
                <div>
                    <div class="cad-room-item-title">${escapeXmlPlano(amb.nombre)}${badgeExt}</div>
                    <div class="cad-room-item-sub">${amb.ancho.toFixed(2)} × ${amb.largo.toFixed(2)} m • ${(amb.ancho * amb.largo).toFixed(2)} m²</div>
                </div>
                <i class="fa-solid fa-chevron-right" style="font-size: 0.68rem; color: var(--ngc-text-faded);"></i>
            </div>
        `;
    }).join('');
}

function seleccionarYCentrarAmbiente(id) {
    seleccionarHerramienta('SELECCIONAR');
    cadUI.seleccion = { tipo: 'AMBIENTE', id };
    const amb = estadoPlano.ambientes.find(a => a.id === id);
    if (amb) {
        const wrap = document.getElementById('cadCanvasWrapper');
        const cx = amb.x + amb.ancho / 2;
        const cy = amb.y + amb.largo / 2;
        const escala = BASE_PX_PER_M * cadUI.viewport.zoom;
        cadUI.viewport.panX = (wrap.clientWidth / 2) - cx * escala;
        cadUI.viewport.panY = (wrap.clientHeight / 2) - cy * escala;
    }
    renderizarTodoPlano();
}

function actualizarInspectorDerecho() {
    const box = document.getElementById('inspectorContenido');
    const badge = document.getElementById('badgeTipoSeleccion');
    if (!box || !badge) return;
    if (typeof actualizarInspectorElectrico === 'function' && actualizarInspectorElectrico(box, badge)) return;

    const sel = cadUI.seleccion;
    if (!sel) {
        badge.textContent = 'Planta General';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div class="cad-section-title" style="margin:0;">Propiedades del Proyecto</div>
                <div>
                    <label class="cad-prop-label">Altura de Losa por Defecto (m)</label>
                    <input type="number" step="0.05" min="2.0" max="6.0" class="cad-input-mini" value="${estadoPlano.alturaLosaDefault}"
                           onchange="estadoPlano.alturaLosaDefault = parseFloat(this.value) || 2.60; guardarEstadoLocalPlano();">
                </div>
                <button type="button" class="corp-btn-small" style="width:100%;" onclick="activarTerrenoAutomatico()">
                    <i class="fa-solid fa-draw-polygon" style="color:#10b981;"></i> ${estadoPlano.terreno?.activo ? 'Ajustar Terreno / Zona Principal' : 'Definir Terreno (Exterior/Interior)'}
                </button>
                <div style="font-size: 0.73rem; color: var(--ngc-text-faded); line-height: 1.4;">
                    • Arrastrá cualquier <strong>Ambiente, Muro o Nombre</strong> para acomodarlo libremente.<br>
                    • Definí el <strong>Terreno (Z)</strong> para diferenciar áreas exteriores e interiores.
                </div>
            </div>
        `;
        return;
    }

    if (sel.tipo === 'TERRENO' && estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        badge.textContent = 'Terreno / Predio';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.78rem; font-weight:700; color:#10b981;">Zona Principal (Exterior / Interior)</div>
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Ancho Lote (m)</label>
                        <input type="number" step="0.50" min="2" class="cad-input-mini" value="${t.ancho}"
                               onchange="guardarSnapshotUndo(); estadoPlano.terreno.ancho = Math.max(2, parseFloat(this.value)||10); guardarEstadoLocalPlano(); renderizarTodoPlano();">
                    </div>
                    <div>
                        <label class="cad-prop-label">Largo Lote (m)</label>
                        <input type="number" step="0.50" min="2" class="cad-input-mini" value="${t.largo}"
                               onchange="guardarSnapshotUndo(); estadoPlano.terreno.largo = Math.max(2, parseFloat(this.value)||20); guardarEstadoLocalPlano(); renderizarTodoPlano();">
                    </div>
                </div>
                <div>
                    <label class="cad-prop-label">Ubicación Línea Municipal (Frente)</label>
                    <select class="cad-input-mini" onchange="guardarSnapshotUndo(); estadoPlano.terreno.frente = this.value; guardarEstadoLocalPlano(); renderizarTodoPlano();">
                        <option value="SUR" ${t.frente === 'SUR' ? 'selected' : ''}>Sur (Abajo)</option>
                        <option value="NORTE" ${t.frente === 'NORTE' ? 'selected' : ''}>Norte (Arriba)</option>
                        <option value="OESTE" ${t.frente === 'OESTE' ? 'selected' : ''}>Oeste (Izquierda)</option>
                        <option value="ESTE" ${t.frente === 'ESTE' ? 'selected' : ''}>Este (Derecha)</option>
                    </select>
                </div>
                <div style="font-size:0.75rem; font-weight:700; color:#10b981;">
                    Superficie Total Terreno: ${(t.ancho * t.largo).toFixed(2)} m²
                </div>
                <button type="button" class="corp-btn-small danger" style="width:100%;" onclick="guardarSnapshotUndo(); estadoPlano.terreno.activo = false; cadUI.seleccion = null; guardarEstadoLocalPlano(); renderizarTodoPlano();">
                    <i class="fa-solid fa-eye-slash"></i> Quitar Terreno
                </button>
            </div>
        `;
        return;
    }

    if (sel.tipo === 'AMBIENTE') {
    const amb = estadoPlano.ambientes.find(a => a.id === sel.id);
    if (!amb) return;
    const labelRot = (typeof amb.labelRot === 'number' && !isNaN(amb.labelRot)) ? amb.labelRot : 0;
    badge.textContent = 'Ambiente';
    box.innerHTML = `
        <div class="cad-prop-card">
            <div>
                <label class="cad-prop-label">Nombre del Ambiente</label>
                <input type="text" class="cad-input-mini" value="${escapeXmlPlano(amb.nombre)}"
                       onchange="editarPropiedadAmbiente('${amb.id}', 'nombre', this.value)">
            </div>
            <div>
                <label class="cad-prop-label">Clasificación de Zona</label>
                <select class="cad-input-mini" onchange="editarPropiedadAmbiente('${amb.id}', 'zona', this.value)">
                    <option value="INTERIOR" ${(amb.zona || 'INTERIOR') === 'INTERIOR' ? 'selected' : ''}>Interior (Superficie Cubierta)</option>
                    <option value="EXTERIOR" ${amb.zona === 'EXTERIOR' ? 'selected' : ''}>Exterior / Patio / Galería (Descubierta)</option>
                </select>
            </div>
            <div class="cad-prop-grid-2">
                <div>
                    <label class="cad-prop-label">Posición X (m)</label>
                    <input type="number" step="0.10" class="cad-input-mini" value="${amb.x}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'x', parseFloat(this.value))">
                </div>
                <div>
                    <label class="cad-prop-label">Posición Y (m)</label>
                    <input type="number" step="0.10" class="cad-input-mini" value="${amb.y}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'y', parseFloat(this.value))">
                </div>
            </div>
            <div class="cad-prop-grid-2">
                <div>
                    <label class="cad-prop-label">Ancho X (m)</label>
                    <input type="number" step="0.05" min="0.60" class="cad-input-mini" value="${amb.ancho}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'ancho', parseFloat(this.value))">
                </div>
                <div>
                    <label class="cad-prop-label">Largo Y (m)</label>
                    <input type="number" step="0.05" min="0.60" class="cad-input-mini" value="${amb.largo}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'largo', parseFloat(this.value))">
                </div>
            </div>
            <div>
                <label class="cad-prop-label">Altura Losa Z (m)</label>
                <input type="number" step="0.05" class="cad-input-mini" value="${amb.alto || 2.60}"
                       onchange="editarPropiedadAmbiente('${amb.id}', 'alto', parseFloat(this.value))">
            </div>
            <div style="font-size: 0.75rem; font-weight: 700; color: var(--ngc-neon);">
                Superficie: ${(amb.ancho * amb.largo).toFixed(2)} m²
            </div>

            <div class="cad-label-control-box">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <label class="cad-prop-label" style="margin:0;">Etiqueta en el Plano (Mover / Inclinar)</label>
                    <span id="lblAngEtiquetaAmb" class="cad-mono" style="font-size:0.70rem; color:var(--ngc-neon);">${labelRot > 0 ? '+' : ''}${labelRot.toFixed(0)}°</span>
                </div>
                <input type="range" min="-180" max="180" step="1" value="${labelRot}" class="cad-rot-slider"
                       oninput="ajustarRotacionEtiquetaAmbiente('${amb.id}', parseFloat(this.value), true)"
                       onchange="ajustarRotacionEtiquetaAmbiente('${amb.id}', parseFloat(this.value), false)">
                <input id="inpAngEtiquetaAmb" type="number" step="1" min="-180" max="180" class="cad-input-mini" value="${labelRot.toFixed(0)}"
                       onchange="ajustarRotacionEtiquetaAmbiente('${amb.id}', parseFloat(this.value), false)">
                <div class="cad-btn-row-3">
                    <button type="button" class="corp-btn-small" onclick="ajustarRotacionEtiquetaAmbiente('${amb.id}', 0, false)">0° Horiz.</button>
                    <button type="button" class="corp-btn-small" onclick="ajustarRotacionEtiquetaAmbiente('${amb.id}', -90, false)">-90° Vert.</button>
                    <button type="button" class="corp-btn-small" onclick="centrarEtiquetaAmbiente('${amb.id}')">
                        <i class="fa-solid fa-crosshairs"></i> Centrar
                    </button>
                </div>
                <div style="font-size:0.68rem; color:var(--ngc-text-faded); line-height:1.3;">
                    Arrastrá el nombre para moverlo o su <strong>punto azul</strong> para inclinarlo (Shift: 1°).
                </div>
            </div>

            <button type="button" class="corp-btn-small danger" style="width: 100%; margin-top: 4px;" onclick="eliminarElementoSeleccionado()">
                <i class="fa-solid fa-trash-can"></i> Eliminar Ambiente
            </button>
        </div>
    `;
    return;
}

    if (sel.tipo === 'MURO') {
        const m = estadoPlano.muros.find(w => w.id === sel.id);
        if (!m) return;
        const len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1);
        badge.textContent = 'Muro';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size: 0.8rem; font-weight: 700;">Longitud: ${len.toFixed(2)} m</div>
                <div style="font-size: 0.72rem; color: var(--ngc-text-faded);">
                    Arrastrá el cuerpo del muro para trasladarlo o mové sus 2 extremos circulares para estirarlo.
                </div>
                <div>
                    <label class="cad-prop-label">Espesor Constructivo (m)</label>
                    <select class="cad-input-mini" onchange="editarPropiedadMuro('${m.id}', 'espesor', parseFloat(this.value))">
                        <option value="0.15" ${m.espesor === 0.15 ? 'selected' : ''}>0,15 m (Tabique Interior)</option>
                        <option value="0.20" ${m.espesor === 0.20 ? 'selected' : ''}>0,20 m (Muro Medio)</option>
                        <option value="0.30" ${m.espesor === 0.30 ? 'selected' : ''}>0,30 m (Portante / Exterior)</option>
                    </select>
                </div>
                <button type="button" class="corp-btn-small danger" style="width: 100%; margin-top: 4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Muro
                </button>
            </div>
        `;
        return;
    }

    if (sel.tipo === 'ABERTURA') {
        const ab = estadoPlano.aberturas.find(a => a.id === sel.id);
        if (!ab) return;
        badge.textContent = ab.tipo === 'PUERTA' ? 'Puerta' : 'Ventana';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Ancho (m)</label>
                        <input type="number" step="0.05" min="0.30" max="4.0" class="cad-input-mini" value="${ab.ancho}"
                               onchange="editarPropiedadAbertura('${ab.id}', 'ancho', parseFloat(this.value))">
                    </div>
                    <div>
                        <label class="cad-prop-label">Dist. Esquina (m)</label>
                        <input type="number" step="0.05" min="0" class="cad-input-mini" value="${ab.offset}"
                               onchange="editarPropiedadAbertura('${ab.id}', 'offset', parseFloat(this.value))">
                    </div>
                </div>
                ${ab.tipo === 'PUERTA' ? `
                <button type="button" class="corp-btn-small" style="width: 100%;" onclick="invertirAperturaPuerta('${ab.id}', 'invertirHinge')">
                    <i class="fa-solid fa-up-down"></i> Abrir Adentro / Afuera
                </button>
                <button type="button" class="corp-btn-small" style="width: 100%;" onclick="invertirAperturaPuerta('${ab.id}', 'invertirLado')">
                    <i class="fa-solid fa-left-right"></i> Cambiar Mano Bisagra (Izq/Der)
                </button>` : ''}
                <button type="button" class="corp-btn-small danger" style="width: 100%; margin-top: 4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Abertura
                </button>
            </div>
        `;
        return;
    }

    if (sel.tipo === 'COTA') {
        const ct = estadoPlano.cotas.find(c => c.id === sel.id);
        if (!ct) return;
        const distActual = Math.hypot(ct.x2 - ct.x1, ct.y2 - ct.y1).toFixed(2);
        badge.textContent = 'Cota Métrica';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Medida / Longitud (m)</label>
                        <input type="number" step="0.05" min="0.10" class="cad-input-mini" value="${distActual}"
                               onchange="redimensionarLongitudCota('${ct.id}', parseFloat(this.value))">
                    </div>
                    <div>
                        <label class="cad-prop-label">Separación (m)</label>
                        <input type="number" step="0.10" class="cad-input-mini" value="${ct.offset ?? 0.35}"
                               onchange="editarPropiedadCota('${ct.id}', 'offset', parseFloat(this.value))">
                    </div>
                </div>
                <button type="button" class="corp-btn-small" style="width: 100%;" onclick="editarPropiedadCota('${ct.id}', 'offset', -(${ct.offset ?? 0.35}))">
                    <i class="fa-solid fa-arrows-up-down"></i> Invertir Lado de Cota
                </button>
                <div style="font-size: 0.71rem; color: var(--ngc-text-faded);">
                    Arrastrá el cuerpo de la cota para moverla, los círculos para reanclar puntos o el cuadro azul para variar la separación.
                </div>
                <button type="button" class="corp-btn-small danger" style="width: 100%; margin-top: 4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Cota
                </button>
            </div>
        `;
    }
}

function editarPropiedadAmbiente(id, prop, val) {
    const amb = estadoPlano.ambientes.find(a => a.id === id);
    if (!amb) return;
    if (typeof val === 'number') {
        if (isNaN(val)) return;
        if ((prop === 'ancho' || prop === 'largo') && val < 0.60) return;
    }
    guardarSnapshotUndo();
    const prevBox = { x: amb.x, y: amb.y, ancho: amb.ancho, largo: amb.largo };
    const wallIds = (prop === 'x' || prop === 'y' || prop === 'ancho' || prop === 'largo')
        ? prepararMurosAmbienteParaMover(amb)
        : null;

    amb[prop] = val;

    if (prop === 'x') {
        trasladarMurosDeAmbiente(wallIds, amb.x - prevBox.x, 0);
    } else if (prop === 'y') {
        trasladarMurosDeAmbiente(wallIds, 0, amb.y - prevBox.y);
    } else if (prop === 'ancho' || prop === 'largo') {
        redimensionarMurosDeAmbiente(amb, prevBox);
    }
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function ajustarRotacionEtiquetaAmbiente(id, valor, enVivo = false) {
    const amb = estadoPlano.ambientes.find(a => a.id === id);
    if (!amb) return;
    const num = parseFloat(valor);
    if (isNaN(num)) return;

    let ang = num;
    while (ang > 180) ang -= 360;
    while (ang <= -180) ang += 360;
    ang = Number(ang.toFixed(1));

    if (enVivo) {
        if (!cadUI._undoRotAmbPendiente) {
            guardarSnapshotUndo();
            cadUI._undoRotAmbPendiente = true;
        }
        amb.labelRot = ang;
        const lbl = document.getElementById('lblAngEtiquetaAmb');
        if (lbl) lbl.textContent = `${ang > 0 ? '+' : ''}${ang.toFixed(0)}°`;
        const numInp = document.getElementById('inpAngEtiquetaAmb');
        if (numInp && document.activeElement !== numInp) numInp.value = ang.toFixed(0);
        const datos = calcularDatosEtiquetaAmbiente(amb);
        const gLabel = document.querySelector(`[data-cad-label-tipo="AMBIENTE"][data-cad-id="${amb.id}"]`);
        if (gLabel) {
            gLabel.setAttribute('transform', `translate(${datos.cx.toFixed(3)}, ${datos.cy.toFixed(3)}) rotate(${datos.labelRot.toFixed(1)})`);
        }
        renderizarTiradoresSeleccion();
        return;
    }

    if (!cadUI._undoRotAmbPendiente && (amb.labelRot || 0) !== ang) {
        guardarSnapshotUndo();
    }
    cadUI._undoRotAmbPendiente = false;
    amb.labelRot = ang;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function centrarEtiquetaAmbiente(id) {
    const amb = estadoPlano.ambientes.find(a => a.id === id);
    if (!amb) return;
    guardarSnapshotUndo();
    amb.labelOffsetX = 0;
    amb.labelOffsetY = 0;
    amb.labelRot = 0;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function editarPropiedadMuro(id, prop, val) {
    const m = estadoPlano.muros.find(w => w.id === id);
    if (!m) return;
    guardarSnapshotUndo();
    m[prop] = val;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function editarPropiedadAbertura(id, prop, val) {
    const ab = estadoPlano.aberturas.find(a => a.id === id);
    if (!ab || isNaN(val) || val < 0) return;
    const m = estadoPlano.muros.find(w => w.id === ab.muroId);
    guardarSnapshotUndo();
    if (m) {
        const len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1);
        if (prop === 'ancho') {
            ab.ancho = Number(Math.max(0.30, Math.min(len - 0.10, val)).toFixed(2));
            if (ab.offset + ab.ancho > len - 0.05) {
                ab.offset = Number(Math.max(0.05, len - ab.ancho - 0.05).toFixed(2));
            }
        } else if (prop === 'offset') {
            ab.offset = Number(Math.max(0.05, Math.min(len - ab.ancho - 0.05, val)).toFixed(2));
        } else {
            ab[prop] = val;
        }
    } else {
        ab[prop] = val;
    }
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function invertirAperturaPuerta(id, campo = 'invertirHinge') {
    const ab = estadoPlano.aberturas.find(a => a.id === id);
    if (!ab) return;
    guardarSnapshotUndo();
    ab[campo] = !ab[campo];
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function editarPropiedadCota(id, prop, val) {
    const ct = estadoPlano.cotas.find(c => c.id === id);
    if (!ct || isNaN(val)) return;
    guardarSnapshotUndo();
    ct[prop] = Number(val.toFixed(2));
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function redimensionarLongitudCota(id, nuevaLong) {
    const ct = estadoPlano.cotas.find(c => c.id === id);
    if (!ct || isNaN(nuevaLong) || nuevaLong < 0.10) return;
    const dx = ct.x2 - ct.x1;
    const dy = ct.y2 - ct.y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01) return;

    guardarSnapshotUndo();
    const ux = dx / dist;
    const uy = dy / dist;
    ct.x2 = Number((ct.x1 + ux * nuevaLong).toFixed(3));
    ct.y2 = Number((ct.y1 + uy * nuevaLong).toFixed(3));
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function eliminarElementoSeleccionado() {
    if (cadUI.soloLectura) return;
    const sel = cadUI.seleccion;
    if (!sel) return;
    if (typeof eliminarSeleccionElectrica === 'function' && eliminarSeleccionElectrica()) return;
    guardarSnapshotUndo();

    if (sel.tipo === 'TERRENO') {
        if (estadoPlano.terreno) estadoPlano.terreno.activo = false;
    } else if (sel.tipo === 'AMBIENTE') {
        const amb = estadoPlano.ambientes.find(a => a.id === sel.id);
        if (amb && Array.isArray(amb.muroIds)) {
            amb.muroIds.forEach(mId => {
                if (!mId) return;
                const compartido = estadoPlano.ambientes.some(
                    otro => otro.id !== amb.id && Array.isArray(otro.muroIds) && otro.muroIds.includes(mId)
                );
                if (!compartido) {
                    estadoPlano.muros = estadoPlano.muros.filter(m => m.id !== mId);
                    estadoPlano.aberturas = estadoPlano.aberturas.filter(a => a.muroId !== mId);
                }
            });
        }
        estadoPlano.ambientes = estadoPlano.ambientes.filter(a => a.id !== sel.id);
    } else if (sel.tipo === 'MURO') {
        estadoPlano.ambientes.forEach(amb => {
            if (Array.isArray(amb.muroIds)) {
                amb.muroIds = amb.muroIds.map(mId => (mId === sel.id ? null : mId));
            }
        });
        estadoPlano.muros = estadoPlano.muros.filter(m => m.id !== sel.id);
        estadoPlano.aberturas = estadoPlano.aberturas.filter(a => a.muroId !== sel.id);
    } else if (sel.tipo === 'ABERTURA') {
        estadoPlano.aberturas = estadoPlano.aberturas.filter(a => a.id !== sel.id);
    } else if (sel.tipo === 'COTA') {
        estadoPlano.cotas = estadoPlano.cotas.filter(c => c.id !== sel.id);
    }

    cadUI.seleccion = null;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

// ==========================================================================
// 9. HERRAMIENTAS, ZOOM, ENCUADRE Y ATAJOS DE TECLADO
// ==========================================================================
function seleccionarHerramienta(nombre) {
   if (cadUI.soloLectura && nombre !== 'PAN') return;
    cadUI.herramienta = nombre;
    cadUI.dibujoActivo = null;
    cadUI.interaccion = null;
    cadUI.guiasAcople = [];

    document.querySelectorAll('.cad-tool-btn, .elec-tool-btn').forEach(b => b.classList.remove('active'));
    if (typeof elecUI !== 'undefined' && elecUI) {
        elecUI.herramienta = null;
        elecUI.origenTramoId = null;
    }
    const btn = document.getElementById(`tool-${nombre}`);
    if (btn) btn.classList.add('active');

    const wrap = document.getElementById('cadCanvasWrapper');
    wrap.classList.remove('cursor-select', 'cursor-pan');
    if (nombre === 'SELECCIONAR') wrap.classList.add('cursor-select');
    else if (nombre === 'PAN') wrap.classList.add('cursor-pan');

    const textosAyuda = {
        SELECCIONAR: 'Clic para seleccionar • Arrastrá cualquier Ambiente, Muro o Etiqueta para acomodarlo',
        PAN: 'Arrastrá el lienzo para desplazarte libremente',
        TERRENO: 'Hacé clic y arrastrá en diagonal para delimitar el Terreno / Zona Principal (Exterior e Interior)',
        AMBIENTE: 'Hacé clic y arrastrá en diagonal de esquina a esquina para crear el ambiente',
        MURO: 'Clic y arrastrá (o 2 clics) para trazar muro • Clic derecho o Esc para soltar',
        PUERTA: 'Acercate a cualquier muro y hacé clic para insertar la puerta',
        VENTANA: 'Acercate a cualquier muro y hacé clic para insertar la ventana',
        COTA: 'Hacé clic y arrastrá entre dos puntos para medir distancia real'
    };
    const hud = document.getElementById('hudAyudaHerramienta');
    if (hud) hud.innerHTML = `<i class="fa-solid fa-circle-info"></i> ${textosAyuda[nombre] || ''}`;

    renderizarTodoPlano();
}

function toggleOrtogonal() {
    cadUI.ortoActivo = !cadUI.ortoActivo;
    document.getElementById('btnToggleOrto')?.classList.toggle('active', cadUI.ortoActivo);
}

function toggleSnap() {
    cadUI.snapActivo = !cadUI.snapActivo;
    document.getElementById('btnToggleSnap')?.classList.toggle('active', cadUI.snapActivo);
}

function cambiarParametroActivo() {
    cadUI.espesorMuroActivo = parseFloat(document.getElementById('selEspesorMuroActivo').value) || 0.15;
    cadUI.anchoAberturaActivo = parseFloat(document.getElementById('selAnchoAberturaActivo').value) || 0.80;
}

function cambiarPasoGrilla(val) {
    cadUI.pasoGrilla = parseFloat(val) || 0.10;
}

function toggleCapa(nombre, visible) {
    cadUI.capas[nombre] = visible;
    if (nombre === 'electricidad' && typeof elecUI !== 'undefined' && elecUI) {
        elecUI.capaVisible = visible;
    }
    const chkPc = document.getElementById(`layer-${nombre}`);
    const chkViewer = document.getElementById(`viewer-layer-${nombre}`);
    if (chkPc) chkPc.checked = visible;
    if (chkViewer) chkViewer.checked = visible;
    renderizarTodoPlano();
}


function toggleSidebarIzquierda() {
    const sb = document.getElementById('cadLeftSidebar');
    const tab = document.getElementById('btnExpandLeftSidebar');
    const oculta = sb.classList.toggle('colapsada');
    tab.classList.toggle('oculto', !oculta);
    setTimeout(renderizarTodoPlano, 30);
}

function aplicarZoomEnPunto(nuevoZoom, screenX, screenY) {
    const zClamped = Math.max(0.25, Math.min(4.0, nuevoZoom));
    const mundoAntes = pantallaAMundo(screenX, screenY);

    cadUI.viewport.zoom = zClamped;
    const escalaNueva = BASE_PX_PER_M * zClamped;
    cadUI.viewport.panX = screenX - mundoAntes.x * escalaNueva;
    cadUI.viewport.panY = screenY - mundoAntes.y * escalaNueva;

    actualizarTransformacionViewport();
}

function cambiarZoomCentro(delta) {
    const wrap = document.getElementById('cadCanvasWrapper');
    aplicarZoomEnPunto(cadUI.viewport.zoom + delta, wrap.clientWidth / 2, wrap.clientHeight / 2);
}

function encuadrarPlano() {
    const wrap = document.getElementById('cadCanvasWrapper');
    const w = wrap.clientWidth || 900;
    const h = wrap.clientHeight || 650;

    if (estadoPlano.muros.length === 0 && estadoPlano.ambientes.length === 0 && !estadoPlano.terreno?.activo) {
        cadUI.viewport = { panX: 120, panY: 100, zoom: 1.0 };
        actualizarTransformacionViewport();
        return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    if (estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        minX = Math.min(minX, t.x);
        minY = Math.min(minY, t.y);
        maxX = Math.max(maxX, t.x + t.ancho);
        maxY = Math.max(maxY, t.y + t.largo);
    }
    estadoPlano.muros.forEach(m => {
        minX = Math.min(minX, m.x1, m.x2);
        minY = Math.min(minY, m.y1, m.y2);
        maxX = Math.max(maxX, m.x1, m.x2);
        maxY = Math.max(maxY, m.y1, m.y2);
    });
    estadoPlano.ambientes.forEach(a => {
        minX = Math.min(minX, a.x);
        minY = Math.min(minY, a.y);
        maxX = Math.max(maxX, a.x + a.ancho);
        maxY = Math.max(maxY, a.y + a.largo);
    });

    const spanX = Math.max(2, maxX - minX);
    const spanY = Math.max(2, maxY - minY);
    const margenPx = 110;
    const zoomX = (w - margenPx) / (spanX * BASE_PX_PER_M);
    const zoomY = (h - margenPx) / (spanY * BASE_PX_PER_M);
    const zoomOptimo = Math.max(0.30, Math.min(2.2, Math.min(zoomX, zoomY)));

    cadUI.viewport.zoom = zoomOptimo;
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    cadUI.viewport.panX = (w / 2) - cx * BASE_PX_PER_M * zoomOptimo;
    cadUI.viewport.panY = (h / 2) - cy * BASE_PX_PER_M * zoomOptimo;

    actualizarTransformacionViewport();
}

function inicializarAtajosTeclado() {
    window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
        if (cadUI.soloLectura) {
            const k = e.key.toLowerCase();
            if (k === 'escape') {
                cerrarModalCapasViewer();
                cerrarModalBorradoresPlano();
                if (typeof cerrarModalPdfPlano === 'function') cerrarModalPdfPlano();
                document.getElementById('modalComputoElectrico')?.classList.add('oculto');
            } else if (k === 'f') {
                encuadrarPlano();
            }
            return;
        }

        if (e.code === 'Space') {
            cadUI.espacioPresionado = true;
            document.getElementById('cadCanvasWrapper')?.classList.add('cursor-pan');
        }
        if (e.key === 'Shift') cadUI.shiftPresionado = true;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            deshacerAccion();
            return;
        }

        // Mover terreno, ambiente o muro seleccionado con flechas del teclado (0.10 m)
        if (cadUI.seleccion && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
            const paso = e.shiftKey ? 0.50 : 0.10;
            const dx = e.key === 'ArrowLeft' ? -paso : (e.key === 'ArrowRight' ? paso : 0);
            const dy = e.key === 'ArrowUp' ? -paso : (e.key === 'ArrowDown' ? paso : 0);

            if (cadUI.seleccion.tipo === 'TERRENO' && estadoPlano.terreno?.activo) {
                e.preventDefault();
                estadoPlano.terreno.x = Number((estadoPlano.terreno.x + dx).toFixed(2));
                estadoPlano.terreno.y = Number((estadoPlano.terreno.y + dy).toFixed(2));
                guardarEstadoLocalPlano();
                renderizarTodoPlano();
                return;
            }

            if (cadUI.seleccion.tipo === 'AMBIENTE') {
                e.preventDefault();
                const amb = estadoPlano.ambientes.find(a => a.id === cadUI.seleccion.id);
                if (amb) {
                    const wallIds = prepararMurosAmbienteParaMover(amb);
                    amb.x = Number((amb.x + dx).toFixed(2));
                    amb.y = Number((amb.y + dy).toFixed(2));
                    trasladarMurosDeAmbiente(wallIds, dx, dy);
                    guardarEstadoLocalPlano();
                    renderizarTodoPlano();
                }
                return;
            }

            if (cadUI.seleccion.tipo === 'MURO') {
                e.preventDefault();
                const m = estadoPlano.muros.find(w => w.id === cadUI.seleccion.id);
                if (m) {
                    m.x1 = Number((m.x1 + dx).toFixed(2));
                    m.x2 = Number((m.x2 + dx).toFixed(2));
                    m.y1 = Number((m.y1 + dy).toFixed(2));
                    m.y2 = Number((m.y2 + dy).toFixed(2));
                    guardarEstadoLocalPlano();
                    renderizarTodoPlano();
                }
                return;
            }
        }

        const k = e.key.toLowerCase();
        if (k === 'escape' || k === 'v') {
            cerrarMenuAccionesPlano();
           if (cadUI.interaccion?.tipo === 'ROTAR_ETIQUETA_AMB') {
            const amb = estadoPlano.ambientes.find(a => a.id === cadUI.interaccion.id);
            if (amb) amb.labelRot = cadUI.interaccion.prevLabelRot;
        }
            cerrarModalGuiaCad();
            cerrarModalAgendaPlano();
            if (typeof cerrarModalPdfPlano === 'function') cerrarModalPdfPlano();
            document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
            document.getElementById('modalComputoElectrico')?.classList.add('oculto');
            seleccionarHerramienta('SELECCIONAR');
        }
        else if (k === 'h') seleccionarHerramienta('PAN');
        else if (k === 'z') seleccionarHerramienta('TERRENO');
        else if (k === 'r') seleccionarHerramienta('AMBIENTE');
        else if (k === 'm') seleccionarHerramienta('MURO');
        else if (k === 'p') seleccionarHerramienta('PUERTA');
        else if (k === 'n') seleccionarHerramienta('VENTANA');
        else if (k === 'c') seleccionarHerramienta('COTA');
        else if (k === 'o') toggleOrtogonal();
        else if (k === 's') toggleSnap();
        else if (k === 'f') encuadrarPlano();
        else if (e.key === '?' || e.key === 'F1') { e.preventDefault(); abrirModalGuiaCad(); }
        else if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            eliminarElementoSeleccionado();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'Space') {
            cadUI.espacioPresionado = false;
            document.getElementById('cadCanvasWrapper')?.classList.remove('cursor-pan');
        }
        if (e.key === 'Shift') cadUI.shiftPresionado = false;
    });
}

// ==========================================================================
// 10. MODALES, VIVIENDA DEMO Y PERSISTENCIA
// ==========================================================================
function abrirModalGuiaCad() {
    document.getElementById('modalGuiaCad')?.classList.remove('oculto');
}

function cerrarModalGuiaCad() {
    document.getElementById('modalGuiaCad')?.classList.add('oculto');
}

function cargarViviendaEjemplo() {
   if (cadUI.soloLectura) return;
    guardarSnapshotUndo();
    estadoPlano.nombre = 'Vivienda Tipo - Planta Baja (92 m²)';
    const inp = document.getElementById('inputNombreProyecto');
    if (inp) inp.value = estadoPlano.nombre;

    estadoPlano.terreno = {
        activo: true,
        x: -1.50,
        y: -2.00,
        ancho: 13.70,
        largo: 14.50,
        frente: 'SUR'
    };

    estadoPlano.ambientes = [];
    estadoPlano.muros = [];
    estadoPlano.aberturas = [];
    estadoPlano.cotas = [];
    estadoPlano.elementosElectricos = [];
    estadoPlano.tramosElectricos = [];
    estadoPlano.materialesEditados = null;
    estadoPlano.computoDesactualizado = false;

    cadUI.espesorMuroActivo = 0.30;
    crearAmbienteRectangular(0, 0, 3.20, 5.50, 'Garage');
    crearAmbienteRectangular(3.20, 0, 4.50, 5.50, 'Living - Comedor');
    crearAmbienteRectangular(7.70, 0, 3.00, 3.50, 'Cocina');

    cadUI.espesorMuroActivo = 0.15;
    crearAmbienteRectangular(7.70, 3.50, 1.40, 2.00, 'Paso');
    crearAmbienteRectangular(9.10, 3.50, 1.60, 2.00, 'Baño');

    cadUI.espesorMuroActivo = 0.30;
    crearAmbienteRectangular(7.70, 5.50, 3.00, 3.40, 'Dormitorio 1');

    const buscarMuroPorCoords = (x1, y1, x2, y2) => estadoPlano.muros.find(m =>
        (Math.hypot(m.x1 - x1, m.y1 - y1) < 0.05 && Math.hypot(m.x2 - x2, m.y2 - y2) < 0.05) ||
        (Math.hypot(m.x1 - x2, m.y1 - y2) < 0.05 && Math.hypot(m.x2 - x1, m.y2 - y1) < 0.05)
    );

    const mPorton = buscarMuroPorCoords(0, 5.50, 3.20, 5.50);
    if (mPorton) estadoPlano.aberturas.push({ id: 'ab_demo1', muroId: mPorton.id, tipo: 'VENTANA', offset: 0.40, ancho: 2.40, invertirHinge: false, invertirLado: false });

    const mEntrada = buscarMuroPorCoords(3.20, 5.50, 7.70, 5.50);
    if (mEntrada) {
        estadoPlano.aberturas.push({ id: 'ab_demo2', muroId: mEntrada.id, tipo: 'PUERTA', offset: 0.45, ancho: 0.90, invertirHinge: true, invertirLado: false });
        estadoPlano.aberturas.push({ id: 'ab_demo3', muroId: mEntrada.id, tipo: 'VENTANA', offset: 2.10, ancho: 1.80, invertirHinge: false, invertirLado: false });
    }

    const mCocina = buscarMuroPorCoords(7.70, 0, 7.70, 3.50);
    if (mCocina) estadoPlano.aberturas.push({ id: 'ab_demo4', muroId: mCocina.id, tipo: 'PUERTA', offset: 2.40, ancho: 0.80, invertirHinge: false, invertirLado: false });

    const mBano = buscarMuroPorCoords(9.10, 3.50, 9.10, 5.50);
    if (mBano) estadoPlano.aberturas.push({ id: 'ab_demo5', muroId: mBano.id, tipo: 'PUERTA', offset: 0.60, ancho: 0.70, invertirHinge: false, invertirLado: false });

    const mDorm = buscarMuroPorCoords(7.70, 5.50, 10.70, 5.50);
    if (mDorm) estadoPlano.aberturas.push({ id: 'ab_demo6', muroId: mDorm.id, tipo: 'PUERTA', offset: 0.30, ancho: 0.80, invertirHinge: false, invertirLado: false });

    estadoPlano.cotas.push(
        { id: 'ct_demo1', x1: 0, y1: 0, x2: 10.70, y2: 0, offset: -0.55 },
        { id: 'ct_demo2', x1: 0, y1: 0, x2: 0, y2: 5.50, offset: 0.55 }
    );

    cadUI.seleccion = null;
    cadUI.espesorMuroActivo = 0.15;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    encuadrarPlano();
}

function actualizarMetadatosProyecto() {
   if (cadUI.soloLectura) return;
    estadoPlano.nombre = document.getElementById('inputNombreProyecto').value.trim() || 'Plano Sin Título';
    guardarEstadoLocalPlano();
}

function guardarEstadoLocalPlano() {
    try {
        const uid = obtenerUidPlano();
        const key = obtenerClaveStoragePlano(uid);
        const lbl = document.getElementById('lblEstadoGuardado');

        if (!uid || !key) {
            if (lbl) {
                lbl.innerHTML = cadUI.soloLectura
                    ? `<i class="fa-solid fa-eye" style="color:#f59e0b;"></i> Solo lectura`
                    : `<i class="fa-solid fa-hard-drive"></i> Sin sesión`;
            }
            return;
        }

        if (estadoPlano.ownerUid && estadoPlano.ownerUid !== uid) {
            console.warn('Guardado local bloqueado: el plano en memoria pertenece a otro usuario.');
            return;
        }

        estadoPlano.ownerUid = uid;
        localStorage.setItem(key, JSON.stringify(estadoPlano));

        if (lbl) {
            lbl.innerHTML = cadUI.soloLectura
                ? `<i class="fa-solid fa-eye" style="color:#f59e0b;"></i> Solo lectura`
                : `<i class="fa-solid fa-check"></i> Guardado`;
        }
    } catch (e) {}
}

function cargarEstadoLocalPlano(uidForzado = null) {
    try {
        const uid = uidForzado || obtenerUidPlano();
        const key = obtenerClaveStoragePlano(uid);
        estadoPlano = crearEstadoPlanoVacio(uid || null);

        if (uid && key) {
            const raw = localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && parsed.ownerUid === uid) {
                    const base = crearEstadoPlanoVacio(uid);
                    estadoPlano = {
                        ...base,
                        ...parsed,
                        ownerUid: uid,
                        terreno: parsed.terreno || base.terreno,
                        ambientes: Array.isArray(parsed.ambientes) ? parsed.ambientes : [],
                        muros: Array.isArray(parsed.muros) ? parsed.muros : [],
                        aberturas: Array.isArray(parsed.aberturas) ? parsed.aberturas : [],
                        cotas: Array.isArray(parsed.cotas) ? parsed.cotas : [],
                        circuitos: (Array.isArray(parsed.circuitos) && parsed.circuitos.length > 0)
                            ? parsed.circuitos
                            : base.circuitos,
                        elementosElectricos: Array.isArray(parsed.elementosElectricos) ? parsed.elementosElectricos : [],
                        tramosElectricos: Array.isArray(parsed.tramosElectricos) ? parsed.tramosElectricos : [],
                        materialesEditados: Array.isArray(parsed.materialesEditados) ? parsed.materialesEditados : null,
                        computoDesactualizado: Boolean(parsed.computoDesactualizado)
                    };
                }
            }

            if (!estadoPlano.cliente) {
                const rawCli = localStorage.getItem('villaser_cliente_global');
                if (rawCli) {
                    const cli = JSON.parse(rawCli);
                    const cliOwner = cli?.ownerUid || cli?.uid || null;
                    if (cli && cli.nombre && cliOwner === uid) {
                        estadoPlano.cliente = {
                            id: cli.id || 'global',
                            nombre: cli.nombre,
                            direccion: cli.direccion || '',
                            telefono: cli.telefono || ''
                        };
                    }
                }
            }
        }

        const inp = document.getElementById('inputNombreProyecto');
        if (inp) inp.value = estadoPlano.nombre;
        actualizarBadgeCliente();
    } catch (e) {
        console.warn('Error cargando estado local del plano:', e);
        estadoPlano = crearEstadoPlanoVacio(uidForzado || obtenerUidPlano() || null);
    }
}

function confirmarLimpiarPlano() {
    if (cadUI.soloLectura) return;
    if (!confirm('¿Iniciar un nuevo plano en blanco? Se borrará el dibujo actual.')) return;
    guardarSnapshotUndo();
    estadoPlano = crearEstadoPlanoVacio(obtenerUidPlano());
    cadUI.seleccion = null;
    cadUI.dibujoActivo = null;
    cadUI.interaccion = null;
    cadUI.guiasAcople = [];
    if (typeof resetearEstadoElectricoUI === 'function') resetearEstadoElectricoUI();

    const inp = document.getElementById('inputNombreProyecto');
    if (inp) inp.value = estadoPlano.nombre;
    actualizarBadgeCliente();
    if (typeof actualizarSelectCircuitosUI === 'function') actualizarSelectCircuitosUI();
    if (typeof actualizarBadgeBotonComputo === 'function') actualizarBadgeBotonComputo();

    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    encuadrarPlano();
}

async function guardarPlanoNube() {
   if (cadUI.soloLectura) return;
    if (!db) inicializarFirebasePlano();
    const uid = obtenerUidPlano();
    if (!uid || !db) {
        notificarCad('Guardado Local', 'Iniciá sesión para respaldar en la nube.');
        return;
    }

    const lbl = document.getElementById('lblEstadoGuardado');
    if (lbl) lbl.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando...`;

    try {
       if (estadoPlano.ownerUid && estadoPlano.ownerUid !== uid) {
    notificarCad('Sesión cambiada', 'El plano en pantalla no pertenece a este usuario. Recargá la página.');
    return;
}
estadoPlano.ownerUid = uid;
       
        const docId = estadoPlano.id || ('plano_' + Date.now());
        estadoPlano.id = docId;
        const payload = JSON.parse(JSON.stringify(estadoPlano));
        await db.collection('perfiles').doc(uid).collection('borradores_planos').doc(docId).set({
            ...payload,
            actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()
        });
        guardarEstadoLocalPlano();
        if (lbl) lbl.innerHTML = `<i class="fa-solid fa-cloud-check" style="color: var(--success-green);"></i> Nube OK`;
        notificarCad('Plano Guardado', 'Proyecto respaldado en Firebase.');
    } catch (e) {
        console.error('Error guardando plano en Firebase:', e);
        if (lbl) lbl.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color: var(--error-red);"></i> Error Nube`;
        notificarCad('Error', 'No se pudo conectar con Firebase.');
    }
}

async function abrirModalAgendaPlano() {
   if (cadUI.soloLectura) return;
    document.getElementById('modalAgenda')?.classList.remove('oculto');
    const lista = document.getElementById('listaAgenda');
    lista.innerHTML = '<p style="text-align:center; padding: 15px;">Cargando clientes...</p>';

    if (!db) inicializarFirebasePlano();
    const uid = obtenerUidPlano();
    if (!uid || !db) {
        lista.innerHTML = '<p style="text-align:center; padding: 15px;">Sin conexión con Agenda. Verificá tu sesión.</p>';
        return;
    }

    try {
        let snap = await db.collection('perfiles').doc(uid).collection('clientes').get();
        if (snap.empty) {
            snap = await db.collection('perfiles').doc(uid).collection('contactos').get();
        }
        listaAgendaCache = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
        renderizarListaAgendaPlano(listaAgendaCache);
    } catch (e) {
        console.error('Error leyendo Agenda en Plano:', e);
        lista.innerHTML = '<p style="text-align:center; padding: 15px;">Error al leer la Agenda.</p>';
    }
}

function filtrarAgendaPlano() {
    const q = (document.getElementById('buscadorAgenda').value || '').toLowerCase();
    const filtrados = listaAgendaCache.filter(c =>
        (c.nombre || '').toLowerCase().includes(q) || (c.direccion || '').toLowerCase().includes(q)
    );
    renderizarListaAgendaPlano(filtrados);
}

function renderizarListaAgendaPlano(items) {
    const lista = document.getElementById('listaAgenda');
    if (items.length === 0) {
        lista.innerHTML = '<p style="text-align:center; padding: 15px;">No se encontraron clientes.</p>';
        return;
    }
    lista.innerHTML = items.map(c => `
        <div class="cad-room-item" onclick="vincularClientePlano('${c.id}')">
            <div>
                <div class="cad-room-item-title">${escapeXmlPlano(c.nombre || 'Sin nombre')}</div>
                <div class="cad-room-item-sub">${escapeXmlPlano(c.direccion || 'Sin dirección')}</div>
            </div>
            <i class="fa-solid fa-check corp-accent-color"></i>
        </div>
    `).join('');
}

function vincularClientePlano(clienteId) {
    const cli = listaAgendaCache.find(c => c.id === clienteId);
    if (!cli) return;
    estadoPlano.cliente = { id: cli.id, nombre: cli.nombre, direccion: cli.direccion || '', telefono: cli.telefono || '' };
    actualizarBadgeCliente();
    guardarEstadoLocalPlano();
    cerrarModalAgendaPlano();
}

function actualizarBadgeCliente() {
    const lbl = document.getElementById('lblClienteActivo');
    if (!lbl) return;
    if (estadoPlano.cliente?.nombre) {
        lbl.innerHTML = `<i class="fa-solid fa-user-check" style="color: var(--success-green);"></i> ${escapeXmlPlano(estadoPlano.cliente.nombre)}`;
    } else {
        lbl.innerHTML = `<i class="fa-solid fa-user-tag"></i> Sin cliente`;
    }
}

function cerrarModalAgendaPlano() {
    document.getElementById('modalAgenda')?.classList.add('oculto');
}

function notificarCad(titulo, msg) {
    if (typeof mostrarToast === 'function') {
        mostrarToast(titulo, msg);
    } else {
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) hud.innerHTML = `<strong style="color: var(--corp-accent, #2374E1);">${titulo}:</strong> ${msg}`;
    }
}

function escapeXmlPlano(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// ==========================================================================
// 11. GESTOR DE BORRADORES EN FIREBASE (PC Y MÓVIL) + PANEL CAPAS VISOR
// ==========================================================================
async function abrirModalBorradoresPlano() {
    const modal = document.getElementById('modalBorradoresPlano');
    const lista = document.getElementById('listaBorradoresPlano');
    const busq = document.getElementById('buscadorBorradoresPlano');
    if (!modal || !lista) return;

    if (busq) busq.value = '';
    modal.classList.remove('oculto');
    lista.innerHTML = '<p style="text-align:center; padding:18px; color:var(--ngc-text-faded);"><i class="fa-solid fa-circle-notch fa-spin"></i> Cargando borradores...</p>';

    if (!db) inicializarFirebasePlano();
    const uid = obtenerUidPlano();
    if (!uid || !db) {
        lista.innerHTML = '<p style="text-align:center; padding:18px; color:var(--ngc-text-faded);">Iniciá sesión para ver tus planos guardados en la nube.</p>';
        return;
    }

    try {
        const snap = await db.collection('perfiles').doc(uid).collection('borradores_planos').get();
        listaBorradoresPlanoCache = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => {
                const ta = a.actualizadoEn && typeof a.actualizadoEn.toMillis === 'function' ? a.actualizadoEn.toMillis() : 0;
                const tb = b.actualizadoEn && typeof b.actualizadoEn.toMillis === 'function' ? b.actualizadoEn.toMillis() : 0;
                return tb - ta;
            });
        renderizarListaBorradoresPlano(listaBorradoresPlanoCache);
    } catch (e) {
        console.error('Error leyendo borradores_planos:', e);
        lista.innerHTML = '<p style="text-align:center; padding:18px; color:var(--error-red);">No se pudieron cargar los borradores desde Firebase.</p>';
    }
}

function cerrarModalBorradoresPlano() {
    document.getElementById('modalBorradoresPlano')?.classList.add('oculto');
}

function filtrarBorradoresPlano() {
    const q = (document.getElementById('buscadorBorradoresPlano')?.value || '').trim().toLowerCase();
    const filtrados = listaBorradoresPlanoCache.filter(b => {
        const nom = (b.nombre || '').toLowerCase();
        const cli = (b.cliente?.nombre || '').toLowerCase();
        const dir = (b.cliente?.direccion || '').toLowerCase();
        return nom.includes(q) || cli.includes(q) || dir.includes(q);
    });
    renderizarListaBorradoresPlano(filtrados);
}

function renderizarListaBorradoresPlano(items) {
    const lista = document.getElementById('listaBorradoresPlano');
    if (!lista) return;

    if (items.length === 0) {
        lista.innerHTML = '<p style="text-align:center; padding:18px; color:var(--ngc-text-faded);">No hay borradores de planos guardados.</p>';
        return;
    }

    const textoAccion = cadUI.soloLectura ? 'Ver' : 'Abrir';

    lista.innerHTML = items.map(b => {
        const cantAmb = Array.isArray(b.ambientes) ? b.ambientes.length : 0;
        const cantBocas = Array.isArray(b.elementosElectricos) ? b.elementosElectricos.length : 0;
        const supCub = Array.isArray(b.ambientes)
            ? b.ambientes
                .filter(a => a.zona !== 'EXTERIOR')
                .reduce((acc, a) => acc + ((Number(a.ancho) || 0) * (Number(a.largo) || 0)), 0)
            : 0;
        const fechaTxt = (b.actualizadoEn && typeof b.actualizadoEn.toDate === 'function')
            ? b.actualizadoEn.toDate().toLocaleDateString('es-AR')
            : 'Sin fecha';
        const cliTxt = b.cliente?.nombre ? escapeXmlPlano(b.cliente.nombre) : 'Sin cliente';
        const idSafe = escapeXmlPlano(b.id);

        return `
            <div class="cad-room-item" style="gap:8px; cursor:pointer;" onclick="cargarBorradorPlano('${idSafe}')">
                <div style="flex:1; min-width:0;">
                    <div class="cad-room-item-title" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                        ${escapeXmlPlano(b.nombre || 'Plano Sin Título')}
                    </div>
                    <div class="cad-room-item-sub">
                        <i class="fa-solid fa-user-tag"></i> ${cliTxt} • ${fechaTxt}
                    </div>
                    <div class="cad-room-item-sub">
                        ${cantAmb} amb. • ${supCub.toFixed(1)} m² cub. • ${cantBocas} bocas
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                    <button type="button" class="corp-btn-small primary-action" onclick="event.stopPropagation(); cargarBorradorPlano('${idSafe}');">
                        <i class="fa-solid ${cadUI.soloLectura ? 'fa-eye' : 'fa-folder-open'}"></i> ${textoAccion}
                    </button>
                    <button type="button" class="corp-btn-small danger cad-only-edit" onclick="eliminarBorradorPlano('${idSafe}', event)" title="Eliminar borrador de la nube">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function cargarBorradorPlano(docId) {
    const borrador = listaBorradoresPlanoCache.find(b => b.id === docId);
    if (!borrador) return;

    const { actualizadoEn, ...datosPlano } = borrador;
    const copiaLimpia = JSON.parse(JSON.stringify(datosPlano));

    const circuitosDefault = [
        { id: 'C1', nombre: 'C1 - IUG General', color: '#2563eb' },
        { id: 'C2', nombre: 'C2 - TUG General', color: '#059669' },
        { id: 'C3', nombre: 'C3 - TUG Cocina/Lavadero', color: '#d97706' },
        { id: 'C4', nombre: 'C4 - ACU Aire Acond.', color: '#dc2626' }
    ];

    estadoPlano = {
        id: docId,
        nombre: copiaLimpia.nombre || 'Plano Sin Título',
        cliente: copiaLimpia.cliente || null,
        ownerUid: obtenerUidPlano(),
        alturaLosaDefault: Number(copiaLimpia.alturaLosaDefault) || 2.60,
        terreno: copiaLimpia.terreno || { activo: false, x: -1.50, y: -1.50, ancho: 12.00, largo: 20.00, frente: 'SUR' },
        ambientes: Array.isArray(copiaLimpia.ambientes) ? copiaLimpia.ambientes : [],
        muros: Array.isArray(copiaLimpia.muros) ? copiaLimpia.muros : [],
        aberturas: Array.isArray(copiaLimpia.aberturas) ? copiaLimpia.aberturas : [],
        cotas: Array.isArray(copiaLimpia.cotas) ? copiaLimpia.cotas : [],
        circuitos: (Array.isArray(copiaLimpia.circuitos) && copiaLimpia.circuitos.length > 0) ? copiaLimpia.circuitos : circuitosDefault,
        elementosElectricos: Array.isArray(copiaLimpia.elementosElectricos) ? copiaLimpia.elementosElectricos : [],
        tramosElectricos: Array.isArray(copiaLimpia.tramosElectricos) ? copiaLimpia.tramosElectricos : [],
        materialesEditados: Array.isArray(copiaLimpia.materialesEditados) ? copiaLimpia.materialesEditados : null,
        computoDesactualizado: Boolean(copiaLimpia.computoDesactualizado)
    };

    cadUI.seleccion = null;
    cadUI.dibujoActivo = null;
    cadUI.interaccion = null;
    cadUI.guiasAcople = [];
    cadUI.historialUndo = [];

    const inp = document.getElementById('inputNombreProyecto');
    if (inp) inp.value = estadoPlano.nombre;

    actualizarBadgeCliente();
    if (typeof actualizarSelectCircuitosUI === 'function') actualizarSelectCircuitosUI();
    if (typeof actualizarBadgeBotonComputo === 'function') actualizarBadgeBotonComputo();

    guardarEstadoLocalPlano();
    cerrarModalBorradoresPlano();
    renderizarTodoPlano();
    setTimeout(encuadrarPlano, 40);
    notificarCad(cadUI.soloLectura ? 'Vista Previa Cargada' : 'Borrador Abierto', estadoPlano.nombre);
}

async function eliminarBorradorPlano(docId, ev) {
    if (ev) ev.stopPropagation();
    if (cadUI.soloLectura) return;
    if (!confirm('¿Eliminar este borrador de la nube? Esta acción no se puede deshacer.')) return;

    if (!db) inicializarFirebasePlano();
    const uid = obtenerUidPlano();
    if (!uid || !db) return;

    try {
        await db.collection('perfiles').doc(uid).collection('borradores_planos').doc(docId).delete();
        listaBorradoresPlanoCache = listaBorradoresPlanoCache.filter(b => b.id !== docId);
        if (estadoPlano.id === docId) estadoPlano.id = null;
        renderizarListaBorradoresPlano(listaBorradoresPlanoCache);
        notificarCad('Eliminado', 'El borrador se borró de Firebase.');
    } catch (e) {
        console.error('Error eliminando borrador:', e);
        notificarCad('Error', 'No se pudo eliminar el borrador.');
    }
}

function abrirModalCapasViewer() {
    const modal = document.getElementById('modalCapasViewer');
    if (!modal) return;

    ['grilla', 'ambientes', 'aberturas', 'electricidad', 'cotas', 'terreno'].forEach(nombre => {
        const chk = document.getElementById(`viewer-layer-${nombre}`);
        if (chk) chk.checked = cadUI.capas[nombre] !== false;
    });

    const boxKpi = document.getElementById('resumenKpisViewer');
    if (boxKpi) {
        const m = calcularMetricasSuperficie();
        const bocas = (estadoPlano.elementosElectricos || []).length;
        const tramos = (estadoPlano.tramosElectricos || []).length;
        boxKpi.innerHTML = `
            <div class="cad-section-title" style="margin-bottom: 4px;">Resumen Técnico</div>
            <div class="cad-kpi-mini"><span>Sup. Terreno / Lote:</span><strong>${m.supTerreno > 0 ? m.supTerreno.toFixed(2) + ' m²' : 'Sin definir'}</strong></div>
            <div class="cad-kpi-mini"><span>Sup. Interior (Cub.):</span><strong>${m.supCubierta.toFixed(2)} m²</strong></div>
            <div class="cad-kpi-mini"><span>Sup. Exterior / Libre:</span><strong>${m.supExterior.toFixed(2)} m²</strong></div>
            <div class="cad-kpi-mini"><span>Ambientes / Muros:</span><strong>${estadoPlano.ambientes.length} / ${estadoPlano.muros.length}</strong></div>
            <div class="cad-kpi-mini"><span>Aberturas:</span><strong>${estadoPlano.aberturas.length}</strong></div>
            <div class="cad-kpi-mini"><span>Bocas / Cañerías:</span><strong>${bocas} / ${tramos}</strong></div>
        `;
    }

    modal.classList.remove('oculto');
}

function cerrarModalCapasViewer() {
    document.getElementById('modalCapasViewer')?.classList.add('oculto');
}

// ==========================================================================
// 12. MENÚ DESPLEGABLE DE ACCIONES DERECHA (SOLO PC)
// ==========================================================================
function toggleMenuAccionesPlano(e) {
    if (e) e.stopPropagation();
    if (cadUI.soloLectura) return;
    const panel = document.getElementById('cadMenuAccionesPanel');
    const btn = document.getElementById('btnMenuAccionesPlano');
    if (!panel || !btn) return;

    const estaCerrado = panel.classList.contains('oculto');
    panel.classList.toggle('oculto', !estaCerrado);
    btn.classList.toggle('active', estaCerrado);
    btn.setAttribute('aria-expanded', estaCerrado ? 'true' : 'false');
}

function cerrarMenuAccionesPlano() {
    const panel = document.getElementById('cadMenuAccionesPanel');
    const btn = document.getElementById('btnMenuAccionesPlano');
    if (panel) panel.classList.add('oculto');
    if (btn) {
        btn.classList.remove('active');
        btn.setAttribute('aria-expanded', 'false');
    }
}

function inicializarMenuAccionesPlano() {
    document.addEventListener('mousedown', (e) => {
        const panel = document.getElementById('cadMenuAccionesPanel');
        if (!panel || panel.classList.contains('oculto') || cadUI.soloLectura) return;
        const rightBar = document.querySelector('.cad-ribbon-right');
        if (rightBar && !rightBar.contains(e.target)) {
            cerrarMenuAccionesPlano();
        }
    });

    // Cierra con Esc tanto en etapa Arquitectura como en etapa Electricidad
    window.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || cadUI.soloLectura) return;
        const panel = document.getElementById('cadMenuAccionesPanel');
        if (panel && !panel.classList.contains('oculto')) {
            e.preventDefault();
            e.stopImmediatePropagation();
            cerrarMenuAccionesPlano();
        }
    }, true);
}
