/* ==========================================================================
   VILLASER GESTIÓN - MOTOR CAD INTEGRAL DE VIVIENDA (ETAPA 1: ARQUITECTURA)
   Escala base: 1.00 m = 65 px a Zoom 100%
   Soporta: Arrastre de muros y ambientes, acople magnético, 8 tiradores y
   trazo Clic+Arrastre / 2-Clics
   ========================================================================== */

const BASE_PX_PER_M = 65;
const STORAGE_KEY_PLANO = 'villaser_plano_integral_v1';

let estadoPlano = {
    id: null,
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
    ambientes: [],   // { id, nombre, tipo, x, y, ancho, largo, alto, muroIds: [] }
    muros: [],       // { id, x1, y1, x2, y2, espesor }
    aberturas: [],   // { id, muroId, tipo: 'PUERTA'|'VENTANA', offset, ancho, invertirHinge, invertirLado }
    cotas: [],       // { id, x1, y1, x2, y2, offset }
    circuitos: [
        { id: 'C1', nombre: 'C1 - IUG General', color: '#2563eb' },
        { id: 'C2', nombre: 'C2 - TUG General', color: '#059669' },
        { id: 'C3', nombre: 'C3 - TUG Cocina/Lavadero', color: '#d97706' },
        { id: 'C4', nombre: 'C4 - ACU Aire Acond.', color: '#dc2626' }
    ],
    elementosElectricos: [],
    tramosElectricos: []
};

const cadUI = {
    herramienta: 'SELECCIONAR', // SELECCIONAR | PAN | AMBIENTE | MURO | PUERTA | VENTANA | COTA
    ortoActivo: true,
    snapActivo: true,
    pasoGrilla: 0.10,
    espesorMuroActivo: 0.15,
    anchoAberturaActivo: 0.80,
    capas: {
        grilla: true,
        ambientes: true,
        aberturas: true,
        cotas: true,
        terreno: true,
        electricidad: true
    },
    viewport: {
        panX: 140,
        panY: 110,
        zoom: 1.0
    },
    seleccion: null,      // { tipo: 'AMBIENTE'|'MURO'|'ABERTURA'|'COTA', id }
    dibujoActivo: null,   // { tipo: 'AMBIENTE'|'MURO'|'COTA', inicio: {x,y}, arrastreDetectado: bool }
    interaccion: null,    // { tipo: 'MOVER_AMBIENTE'|'RESIZE_AMBIENTE'|'MOVER_MURO'|'MOVER_MURO_NODO'|'MOVER_ABERTURA', ... }
    guiasAcople: [],      // Líneas/puntos verdes de acople magnético activo durante arrastre
    mouseMundo: { x: 0, y: 0 },
    snapActual: null,
    paneando: false,
    espacioPresionado: false,
    shiftPresionado: false,
    ultimoMousePantalla: { x: 0, y: 0 },
    historialUndo: []
};

let listaAgendaCache = [];
let db = null;
let uidSeguro = null;

// ==========================================================================
// 1. INICIALIZACIÓN, FIREBASE Y HISTORIAL UNDO
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    sincronizarTemaPlano();
    inicializarFirebasePlano();
    cargarEstadoLocalPlano();
    inicializarEventosLienzo();
    inicializarAtajosTeclado();
    window.addEventListener('resize', renderizarTodoPlano);

    if (estadoPlano.muros.length > 0 || estadoPlano.ambientes.length > 0) {
        setTimeout(encuadrarPlano, 60);
    } else {
        renderizarTodoPlano();
    }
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

window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', sincronizarTemaPlano);
window.addEventListener('storage', (e) => {
    if (e.key === 'temaVillaser') sincronizarTemaPlano();
});

function inicializarFirebasePlano() {
    try {
        if (typeof firebase === 'undefined') return;
        if (!firebase.apps.length && typeof firebaseConfig !== 'undefined') {
            firebase.initializeApp(firebaseConfig);
        }
        if (firebase.apps.length > 0) {
            db = firebase.firestore();
            if (typeof firebase.auth === 'function') {
                const userActual = firebase.auth().currentUser;
                if (userActual) {
                    uidSeguro = userActual.uid;
                    actualizarEstadoNubeUI(true);
                }
                firebase.auth().onAuthStateChanged(user => {
                    if (user) {
                        uidSeguro = user.uid;
                        actualizarEstadoNubeUI(true);
                        const modalAg = document.getElementById('modalAgenda');
                        if (modalAg && !modalAg.classList.contains('oculto')) {
                            abrirModalAgendaPlano();
                        }
                    } else {
                        uidSeguro = null;
                        actualizarEstadoNubeUI(false);
                    }
                });
            }
        }
    } catch (e) {
        console.warn('Error inicializando Firebase en Plano:', e);
    }
}

function obtenerUidPlano() {
    if (uidSeguro) return uidSeguro;
    if (typeof obtenerUid === 'function' && obtenerUid()) return obtenerUid();
    if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        uidSeguro = firebase.auth().currentUser.uid;
        return uidSeguro;
    }
    return null;
}

function actualizarEstadoNubeUI(conectado) {
    const lbl = document.getElementById('lblEstadoGuardado');
    if (!lbl) return;
    if (conectado) {
        lbl.innerHTML = `<i class="fa-solid fa-cloud" style="color: var(--success-green);"></i> Nube lista`;
    } else {
        lbl.innerHTML = `<i class="fa-solid fa-hard-drive"></i> Local`;
    }
}

function guardarSnapshotUndo() {
    const copia = JSON.stringify({
        ambientes: estadoPlano.ambientes,
        muros: estadoPlano.muros,
        aberturas: estadoPlano.aberturas,
        cotas: estadoPlano.cotas,
        circuitos: estadoPlano.circuitos,
        elementosElectricos: estadoPlano.elementosElectricos,
        tramosElectricos: estadoPlano.tramosElectricos
    });
    cadUI.historialUndo.push(copia);
    if (cadUI.historialUndo.length > 30) cadUI.historialUndo.shift();
}

function deshacerAccion() {
    if (cadUI.dibujoActivo) {
        cadUI.dibujoActivo = null;
        cadUI.guiasAcople = [];
        renderizarPreview();
        return;
    }
    if (cadUI.historialUndo.length === 0) {
        notificarCad('Historial', 'No hay acciones previas para deshacer.');
        return;
    }
    const anterior = JSON.parse(cadUI.historialUndo.pop());
    estadoPlano.ambientes = anterior.ambientes || [];
    estadoPlano.muros = anterior.muros || [];
    estadoPlano.aberturas = anterior.aberturas || [];
    estadoPlano.cotas = anterior.cotas || [];
    estadoPlano.circuitos = anterior.circuitos || estadoPlano.circuitos;
    estadoPlano.elementosElectricos = anterior.elementosElectricos || [];
    estadoPlano.tramosElectricos = anterior.tramosElectricos || [];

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
                const compartido = estadoPlano.ambientes.some(o => o.id !== excluirAmbId && Array.isArray(o.muroIds) && o.muroIds.includes(id));
                if (!compartido) murosExcluidos.add(id);
            });
        }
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
// 4. INTERACCIÓN CON EL LIENZO (SELECCIÓN, ARRASTRE, RESIZE Y TRAZO)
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
        if (e.button === 1 || cadUI.espacioPresionado || cadUI.herramienta === 'PAN') {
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

        // MODO SELECCIONAR: Tiradores (handles) o arrastre de Ambiente / Muro / Abertura / Cota
        if (h === 'SELECCIONAR') {
            const handleEl = e.target.closest('[data-handle]');
            if (handleEl && cadUI.seleccion) {
                const handle = handleEl.getAttribute('data-handle');
                if (cadUI.seleccion.tipo === 'AMBIENTE') {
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

            const targetEl = e.target.closest('[data-cad-tipo]');
            if (targetEl) {
                const tipo = targetEl.getAttribute('data-cad-tipo');
                const id = targetEl.getAttribute('data-cad-id');
                cadUI.seleccion = { tipo, id };

                if (tipo === 'AMBIENTE') {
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

        // MODO AMBIENTE / MURO / COTA (Soporta Clic+Arrastre Y 2 Clics)
        // Importante: en AMBIENTE ref debe ser null para que ORTO no aplaste el rectángulo a 1 eje
        if (h === 'AMBIENTE' || h === 'MURO' || h === 'COTA') {
            const ref = (cadUI.dibujoActivo && h !== 'AMBIENTE') ? cadUI.dibujoActivo.inicio : null;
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

        const mundoRaw = pantallaAMundo(sx, sy);
        cadUI.mouseMundo = mundoRaw;

        if (cadUI.interaccion) {
            procesarArrastreInteraccion(mundoRaw);
            return;
        }

        const ref = (cadUI.dibujoActivo && cadUI.dibujoActivo.tipo !== 'AMBIENTE') ? cadUI.dibujoActivo.inicio : null;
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

function finalizarTrazoActual(snap) {
    if (!cadUI.dibujoActivo) return;
    const tipo = cadUI.dibujoActivo.tipo;
    const p1 = cadUI.dibujoActivo.inicio;
    const p2 = { x: snap.x, y: snap.y };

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
    // Respeta los muros eliminados (null) y conserva las medidas/posiciones editadas de cada muro.
    // Solo clona si un muro existente estaba compartido con otro ambiente vecino.
    if (!Array.isArray(amb.muroIds)) {
        amb.muroIds = [null, null, null, null];
        return amb.muroIds;
    }

    amb.muroIds = amb.muroIds.map((mId, idx) => {
        if (!mId) return null;
        const mExistente = estadoPlano.muros.find(w => w.id === mId);
        if (!mExistente) return null; // Fue eliminado: mantener en null para que no reaparezca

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
    // Solo ajusta los muros que siguen existiendo (no null) sin resucitar los borrados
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

    // 1. MOVER AMBIENTE COMPLETO CON ACOPLAMIENTO MAGNÉTICO (CONSERVANDO EDICIONES DE MUROS)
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

function crearAmbienteRectangular(x, y, ancho, largo, nombreCustom = null) {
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
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        ancho: Number(ancho.toFixed(2)),
        largo: Number(largo.toFixed(2)),
        alto: estadoPlano.alturaLosaDefault || 2.60,
        muroIds: [mTop.id, mRight.id, mBottom.id, mLeft.id]
    };
    estadoPlano.ambientes.push(nuevoAmb);
    cadUI.seleccion = { tipo: 'AMBIENTE', id: nuevoAmb.id };
    return nuevoAmb;
}

// ==========================================================================
// 7. RENDERIZADO VECTORIAL SVG + REGLAS + 8 TIRADORES + PUERTAS CORREGIDAS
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

function renderizarTodoPlano() {
    actualizarTransformacionViewport();
    const claro = esTemaClaroPlano();

    // 1. AMBIENTES
    const gAmb = document.getElementById('layerAmbientes');
    if (gAmb) {
        if (cadUI.capas.ambientes) {
            gAmb.innerHTML = estadoPlano.ambientes.map(amb => {
                const sel = cadUI.seleccion?.tipo === 'AMBIENTE' && cadUI.seleccion?.id === amb.id;
                const sup = (amb.ancho * amb.largo).toFixed(2);
                const cx = amb.x + amb.ancho / 2;
                const cy = amb.y + amb.largo / 2;
                const fillAmb = sel
                    ? 'rgba(35,116,225,0.16)'
                    : (claro ? 'rgba(241,245,249,0.55)' : 'rgba(30,41,59,0.32)');
                const titleColor = sel ? '#2563eb' : (claro ? '#334155' : '#e2e8f0');
                const subColor = claro ? '#64748b' : '#94a3b8';

                return `
                    <g data-cad-tipo="AMBIENTE" data-cad-id="${amb.id}" style="cursor: ${sel ? 'move' : 'pointer'};">
                        <rect x="${amb.x}" y="${amb.y}" width="${amb.ancho}" height="${amb.largo}"
                              fill="${fillAmb}"
                              stroke="${sel ? '#2374E1' : 'none'}" stroke-width="0.035" stroke-dasharray="0.08,0.05"/>
                        <text x="${cx}" y="${cy - 0.06}" font-size="0.22" font-weight="bold" fill="${titleColor}" text-anchor="middle">${escapeXmlPlano(amb.nombre.toUpperCase())}</text>
                        <text x="${cx}" y="${cy + 0.16}" font-size="0.16" fill="${subColor}" text-anchor="middle">${amb.ancho.toFixed(2)}×${amb.largo.toFixed(2)} m (${sup} m²)</text>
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

    if (!cadUI.seleccion || cadUI.herramienta !== 'SELECCIONAR') {
        gHandles.innerHTML = '';
        return;
    }

    const sz = 0.13 / cadUI.viewport.zoom;
    const half = sz / 2;
    const sw = 0.025 / cadUI.viewport.zoom;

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

        gHandles.innerHTML = pts.map(p => `
            <rect data-handle="${p.id}" x="${p.x - half}" y="${p.y - half}" width="${sz}" height="${sz}"
                  fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: ${p.cur};"/>
        `).join('');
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

        gHandles.innerHTML = `
            <circle data-handle="p1" cx="${ct.x1}" cy="${ct.y1}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
            <circle data-handle="p2" cx="${ct.x2}" cy="${ct.y2}" r="${half * 1.15}" fill="#ffffff" stroke="#2374E1" stroke-width="${sw}" style="cursor: move;"/>
            <rect data-handle="offset" x="${mx - half}" y="${my - half - 0.16}" width="${sz}" height="${sz}"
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

    // Guías verdes de acople magnético durante arrastre de Ambiente o Muro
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

    if (cadUI.dibujoActivo && cadUI.dibujoActivo.tipo === 'AMBIENTE' && snap) {
        const p1 = cadUI.dibujoActivo.inicio;
        const x = Math.min(p1.x, snap.x);
        const y = Math.min(p1.y, snap.y);
        const w = Math.abs(snap.x - p1.x);
        const h = Math.abs(snap.y - p1.y);
        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(35,116,225,0.20)" stroke="#2374E1" stroke-width="0.05" stroke-dasharray="0.10,0.06"/>`;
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
// 8. PANEL IZQUIERDO E INSPECTOR DERECHO
// ==========================================================================
function actualizarSidebarAmbientes() {
    const lista = document.getElementById('listaAmbientesSidebar');
    const count = document.getElementById('countAmbientes');
    const kpiSup = document.getElementById('kpiSuperficieTotal');
    const kpiMA = document.getElementById('kpiMurosAberturas');

    if (count) count.textContent = estadoPlano.ambientes.length;

    let supTotal = 0;
    estadoPlano.ambientes.forEach(a => supTotal += (a.ancho * a.largo));
    if (kpiSup) kpiSup.textContent = `${supTotal.toFixed(2)} m²`;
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
        return `
            <div class="cad-room-item ${sel ? 'selected' : ''}" onclick="seleccionarYCentrarAmbiente('${amb.id}')">
                <div>
                    <div class="cad-room-item-title">${escapeXmlPlano(amb.nombre)}</div>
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
                <div style="font-size: 0.73rem; color: var(--ngc-text-faded); line-height: 1.4;">
                    • Seleccioná y <strong>arrastrá cualquier Ambiente o Muro</strong> para moverlo y acoplarlo con imán verde.<br>
                    • Usá los <strong>8 tiradores</strong> de un ambiente para cambiar su tamaño.
                </div>
            </div>
        `;
        return;
    }

    if (sel.tipo === 'AMBIENTE') {
        const amb = estadoPlano.ambientes.find(a => a.id === sel.id);
        if (!amb) return;
        badge.textContent = 'Ambiente';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div>
                    <label class="cad-prop-label">Nombre del Ambiente</label>
                    <input type="text" class="cad-input-mini" value="${escapeXmlPlano(amb.nombre)}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'nombre', this.value)">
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
    const wallIds = prepararMurosAmbienteParaMover(amb);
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
    const sel = cadUI.seleccion;
    if (!sel) return;
    guardarSnapshotUndo();
    if (typeof eliminarSeleccionElectrica === 'function' && eliminarSeleccionElectrica()) return;

    if (sel.tipo === 'AMBIENTE') {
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
        // Marcar como null en los ambientes que lo contenían para que nunca vuelva a regenerarse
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
        SELECCIONAR: 'Clic para seleccionar • Arrastrá cualquier Ambiente o Muro para moverlo y acoplarlo',
        PAN: 'Arrastrá el lienzo para desplazarte libremente',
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

    if (estadoPlano.muros.length === 0 && estadoPlano.ambientes.length === 0) {
        cadUI.viewport = { panX: 120, panY: 100, zoom: 1.0 };
        actualizarTransformacionViewport();
        return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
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

        // Mover ambiente o muro seleccionado con flechas del teclado (0.10 m)
        if (cadUI.seleccion && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
            const paso = e.shiftKey ? 0.50 : 0.10;
            const dx = e.key === 'ArrowLeft' ? -paso : (e.key === 'ArrowRight' ? paso : 0);
            const dy = e.key === 'ArrowUp' ? -paso : (e.key === 'ArrowDown' ? paso : 0);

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
            cerrarModalGuiaCad();
            cerrarModalAgendaPlano();
            document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
            document.getElementById('modalComputoElectrico')?.classList.add('oculto');
            seleccionarHerramienta('SELECCIONAR');
        }
        else if (k === 'h') seleccionarHerramienta('PAN');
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
    guardarSnapshotUndo();
    estadoPlano.nombre = 'Vivienda Tipo - Planta Baja (92 m²)';
    const inp = document.getElementById('inputNombreProyecto');
    if (inp) inp.value = estadoPlano.nombre;

    estadoPlano.ambientes = [];
    estadoPlano.muros = [];
    estadoPlano.aberturas = [];
    estadoPlano.cotas = [];
    estadoPlano.elementosElectricos = [];
    estadoPlano.tramosElectricos = [];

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
    estadoPlano.nombre = document.getElementById('inputNombreProyecto').value.trim() || 'Plano Sin Título';
    guardarEstadoLocalPlano();
}

function guardarEstadoLocalPlano() {
    try {
        localStorage.setItem(STORAGE_KEY_PLANO, JSON.stringify(estadoPlano));
        const lbl = document.getElementById('lblEstadoGuardado');
        if (lbl) lbl.innerHTML = `<i class="fa-solid fa-check"></i> Guardado`;
    } catch (e) {}
}

function cargarEstadoLocalPlano() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_PLANO);
        if (raw) {
            const parsed = JSON.parse(raw);
            estadoPlano = { ...estadoPlano, ...parsed };
            const inp = document.getElementById('inputNombreProyecto');
            if (inp) inp.value = estadoPlano.nombre || 'Vivienda Unifamiliar';
        }
        if (!estadoPlano.cliente) {
            const rawCli = localStorage.getItem('villaser_cliente_global');
            if (rawCli) {
                const cli = JSON.parse(rawCli);
                if (cli && cli.nombre) {
                    estadoPlano.cliente = {
                        id: cli.id || 'global',
                        nombre: cli.nombre,
                        direccion: cli.direccion || '',
                        telefono: cli.telefono || ''
                    };
                }
            }
        }
        actualizarBadgeCliente();
    } catch (e) {}
}

function confirmarLimpiarPlano() {
    if (!confirm('¿Iniciar un nuevo plano en blanco? Se borrará el dibujo actual.')) return;
    guardarSnapshotUndo();
    estadoPlano.id = null;
    estadoPlano.ambientes = [];
    estadoPlano.muros = [];
    estadoPlano.aberturas = [];
    estadoPlano.cotas = [];
    estadoPlano.elementosElectricos = [];
    estadoPlano.tramosElectricos = [];
    cadUI.seleccion = null;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    encuadrarPlano();
}

async function guardarPlanoNube() {
    if (!db) inicializarFirebasePlano();
    const uid = obtenerUidPlano();
    if (!uid || !db) {
        notificarCad('Guardado Local', 'Iniciá sesión para respaldar en la nube.');
        return;
    }

    const lbl = document.getElementById('lblEstadoGuardado');
    if (lbl) lbl.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Guardando...`;

    try {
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
