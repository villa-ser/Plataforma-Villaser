/* ==========================================================================
   VILLASER GESTIÓN - MOTOR CAD INTEGRAL DE VIVIENDA (ETAPA 1: ARQUITECTURA)
   Escala base: 1.00 m = 65 px a Zoom 100%
   ========================================================================== */

const BASE_PX_PER_M = 65;
const STORAGE_KEY_PLANO = 'villaser_plano_integral_v1';

// Estado global del proyecto arquitectónico + base preparada para Etapa 2 (Eléctrica)
let estadoPlano = {
    id: null,
    nombre: 'Vivienda Unifamiliar - Planta Baja',
    cliente: null,
    alturaLosaDefault: 2.60,
    ambientes: [],   // { id, nombre, tipo, x, y, ancho, largo, alto }
    muros: [],       // { id, x1, y1, x2, y2, espesor, tipo }
    aberturas: [],   // { id, muroId, tipo: 'PUERTA'|'VENTANA', offset, ancho, invertirHinge: boolean }
    cotas: [],       // { id, x1, y1, x2, y2, offset }
    // Estructuras reservadas para Etapa 2 (Electricidad Multi-Ambiente)
    circuitos: [
        { id: 'C1', nombre: 'C1 - IUG General', color: '#2563eb' },
        { id: 'C2', nombre: 'C2 - TUG General', color: '#059669' },
        { id: 'C3', nombre: 'C3 - TUG Cocina/Lavadero', color: '#d97706' },
        { id: 'C4', nombre: 'C4 - ACU Aire Acond.', color: '#dc2626' }
    ],
    elementosElectricos: [],
    tramosElectricos: []
};

// Estado de interfaz, cámara y herramientas CAD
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
        cotas: true
    },
    viewport: {
        panX: 140,
        panY: 110,
        zoom: 1.0
    },
    seleccion: null, // { tipo: 'AMBIENTE'|'MURO'|'ABERTURA'|'COTA', id }
    dibujoActivo: null, // Estado transitorio mientras se traza un muro, ambiente o cota
    mouseMundo: { x: 0, y: 0 },
    snapActual: null,
    paneando: false,
    espacioPresionado: false,
    shiftPresionado: false,
    ultimoMousePantalla: { x: 0, y: 0 },
    historialUndo: []
};

let listaAgendaCache = [];

// ==========================================================================
// 1. INICIALIZACIÓN Y EVENTOS GLOBALES
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    cargarEstadoLocalPlano();
    inicializarEventosLienzo();
    inicializarAtajosTeclado();
    window.addEventListener('resize', renderizarTodoPlano);

    // Si es la primera vez y está vacío, encuadramos el origen cómodamente
    if (estadoPlano.muros.length > 0 || estadoPlano.ambientes.length > 0) {
        setTimeout(encuadrarPlano, 60);
    } else {
        renderizarTodoPlano();
    }
});

function guardarSnapshotUndo() {
    const copia = JSON.stringify({
        ambientes: estadoPlano.ambientes,
        muros: estadoPlano.muros,
        aberturas: estadoPlano.aberturas,
        cotas: estadoPlano.cotas
    });
    cadUI.historialUndo.push(copia);
    if (cadUI.historialUndo.length > 30) cadUI.historialUndo.shift();
}

function deshacerAccion() {
    if (cadUI.dibujoActivo) {
        cadUI.dibujoActivo = null;
        renderizarPreview();
        return;
    }
    if (cadUI.historialUndo.length === 0) {
        notificarCad('Nada para deshacer', 'No hay acciones previas en el historial.');
        return;
    }
    const anterior = JSON.parse(cadUI.historialUndo.pop());
    estadoPlano.ambientes = anterior.ambientes || [];
    estadoPlano.muros = anterior.muros || [];
    estadoPlano.aberturas = anterior.aberturas || [];
    estadoPlano.cotas = anterior.cotas || [];
    cadUI.seleccion = null;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

// ==========================================================================
// 2. CONVERSIÓN DE COORDENADAS MUNDO (METROS) <-> PANTALLA (PÍXELES)
// ==========================================================================
function mundoAPantalla(wx, wy) {
    return {
        x: wx * BASE_PX_PER_M * cadUI.viewport.zoom + cadUI.viewport.panX,
        y: wy * BASE_PX_PER_M * cadUI.viewport.zoom + cadUI.viewport.panY
    };
}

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
// 3. MOTOR DE SNAPPING INTELIGENTE (ESQUINAS, ORTOGONAL Y GRILLA)
// ==========================================================================
function obtenerPuntoSnap(rawX, rawY, puntoReferencia = null) {
    let x = rawX;
    let y = rawY;
    let tipoSnap = 'LIBRE';

    // 1. Bloqueo ortogonal (0° o 90° respecto al punto de inicio del trazo)
    const usarOrto = cadUI.ortoActivo ^ cadUI.shiftPresionado;
    if (usarOrto && puntoReferencia) {
        const dx = Math.abs(x - puntoReferencia.x);
        const dy = Math.abs(y - puntoReferencia.y);
        if (dx >= dy) {
            y = puntoReferencia.y;
        } else {
            x = puntoReferencia.x;
        }
    }

    // 2. Snap magnético a vértices/extremos de muros existentes
    if (cadUI.snapActivo) {
        const umbralMetros = 0.22 / cadUI.viewport.zoom;
        let mejorDist = umbralMetros;
        let puntoMagnetico = null;

        estadoPlano.muros.forEach(m => {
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

        // 3. Snap a grilla métrica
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

// Proyección sobre muro más cercano (para Puertas y Ventanas)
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
// 4. INTERACCIÓN CON EL LIENZO (MOUSE, RUEDA DE ZOOM, PAN Y CLICS)
// ==========================================================================
function inicializarEventosLienzo() {
    const wrap = document.getElementById('cadCanvasWrapper');

    // Zoom centrado en el cursor con rueda del mouse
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

        // Botón central (rueda) o Espacio presionado o herramienta PAN -> Paneo
        if (e.button === 1 || cadUI.espacioPresionado || cadUI.herramienta === 'PAN') {
            e.preventDefault();
            cadUI.paneando = true;
            cadUI.ultimoMousePantalla = { x: e.clientX, y: e.clientY };
            wrap.classList.add('cursor-panning');
            return;
        }

        // Clic derecho: cancelar dibujo en curso o volver a seleccionar
        if (e.button === 2) {
            e.preventDefault();
            if (cadUI.dibujoActivo) {
                cadUI.dibujoActivo = null;
                renderizarPreview();
            } else {
                seleccionarHerramienta('SELECCIONAR');
            }
            return;
        }

        if (e.button !== 0) return;

        const mundoRaw = pantallaAMundo(sx, sy);
        const ref = cadUI.dibujoActivo ? cadUI.dibujoActivo.inicio : null;
        const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref);

        manejarClicHerramienta(snap, mundoRaw, e);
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
        const ref = cadUI.dibujoActivo ? cadUI.dibujoActivo.inicio : null;
        const snap = obtenerPuntoSnap(mundoRaw.x, mundoRaw.y, ref);

        cadUI.mouseMundo = mundoRaw;
        cadUI.snapActual = snap;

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
    });

    wrap.addEventListener('contextmenu', (e) => e.preventDefault());
}

function manejarClicHerramienta(snap, mundoRaw, event) {
    const h = cadUI.herramienta;

    // 1. HERRAMIENTA SELECCIONAR
    if (h === 'SELECCIONAR') {
        const targetEl = event.target.closest('[data-cad-tipo]');
        if (targetEl) {
            cadUI.seleccion = {
                tipo: targetEl.getAttribute('data-cad-tipo'),
                id: targetEl.getAttribute('data-cad-id')
            };
        } else {
            cadUI.seleccion = null;
        }
        renderizarTodoPlano();
        return;
    }

    // 2. HERRAMIENTA MURO (Polilínea continua)
    if (h === 'MURO') {
        if (!cadUI.dibujoActivo) {
            cadUI.dibujoActivo = { tipo: 'MURO', inicio: { x: snap.x, y: snap.y } };
        } else {
            const p1 = cadUI.dibujoActivo.inicio;
            const p2 = { x: snap.x, y: snap.y };
            const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (dist >= 0.15) {
                guardarSnapshotUndo();
                agregarMuroSiNoExiste(p1.x, p1.y, p2.x, p2.y, cadUI.espesorMuroActivo);
                guardarEstadoLocalPlano();
                renderizarTodoPlano();
                // Encadena automáticamente desde el punto final
                cadUI.dibujoActivo = { tipo: 'MURO', inicio: p2 };
            }
        }
        return;
    }

    // 3. HERRAMIENTA AMBIENTE (2 clics: esquina opuesta A -> B)
    if (h === 'AMBIENTE') {
        if (!cadUI.dibujoActivo) {
            cadUI.dibujoActivo = { tipo: 'AMBIENTE', inicio: { x: snap.x, y: snap.y } };
        } else {
            const p1 = cadUI.dibujoActivo.inicio;
            const p2 = { x: snap.x, y: snap.y };
            const xMin = Math.min(p1.x, p2.x);
            const yMin = Math.min(p1.y, p2.y);
            const ancho = Number(Math.abs(p2.x - p1.x).toFixed(2));
            const largo = Number(Math.abs(p2.y - p1.y).toFixed(2));

            if (ancho >= 0.80 && largo >= 0.80) {
                guardarSnapshotUndo();
                crearAmbienteRectangular(xMin, yMin, ancho, largo);
                cadUI.dibujoActivo = null;
                guardarEstadoLocalPlano();
                renderizarTodoPlano();
                seleccionarHerramienta('SELECCIONAR');
            }
        }
        return;
    }

    // 4. HERRAMIENTA PUERTA O VENTANA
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
            invertirHinge: false
        };
        estadoPlano.aberturas.push(nuevaAb);
        cadUI.seleccion = { tipo: 'ABERTURA', id: nuevaAb.id };
        guardarEstadoLocalPlano();
        renderizarTodoPlano();
        return;
    }

    // 5. HERRAMIENTA COTA
    if (h === 'COTA') {
        if (!cadUI.dibujoActivo) {
            cadUI.dibujoActivo = { tipo: 'COTA', inicio: { x: snap.x, y: snap.y } };
        } else {
            const p1 = cadUI.dibujoActivo.inicio;
            const p2 = { x: snap.x, y: snap.y };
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
            }
        }
    }
}

// ==========================================================================
// 5. LÓGICA GEOMÉTRICA DE AMBIENTES Y MUROS SIN DUPLICADOS
// ==========================================================================
function agregarMuroSiNoExiste(x1, y1, x2, y2, espesor = 0.15) {
    const tol = 0.04;
    const existe = estadoPlano.muros.find(m =>
        (Math.hypot(m.x1 - x1, m.y1 - y1) < tol && Math.hypot(m.x2 - x2, m.y2 - y2) < tol) ||
        (Math.hypot(m.x1 - x2, m.y1 - y2) < tol && Math.hypot(m.x2 - x1, m.y2 - y1) < tol)
    );
    if (existe) return existe;

    const nuevoMuro = {
        id: 'm_' + Date.now() + '_' + Math.floor(Math.random() * 999),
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
    agregarMuroSiNoExiste(x, y, x + ancho, y, esp);
    agregarMuroSiNoExiste(x + ancho, y, x + ancho, y + largo, esp);
    agregarMuroSiNoExiste(x + ancho, y + largo, x, y + largo, esp);
    agregarMuroSiNoExiste(x, y + largo, x, y, esp);

    const num = estadoPlano.ambientes.length + 1;
    const nuevoAmb = {
        id: 'amb_' + Date.now() + '_' + num,
        nombre: nombreCustom || `Ambiente ${num}`,
        tipo: 'GENERAL',
        x: Number(x.toFixed(3)),
        y: Number(y.toFixed(3)),
        ancho: Number(ancho.toFixed(2)),
        largo: Number(largo.toFixed(2)),
        alto: estadoPlano.alturaLosaDefault || 2.60
    };
    estadoPlano.ambientes.push(nuevoAmb);
    cadUI.seleccion = { tipo: 'AMBIENTE', id: nuevoAmb.id };
    return nuevoAmb;
}

// ==========================================================================
// 6. RENDERIZADO VECTORIAL SVG + REGLAS + PREVIEW EN VIVO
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
}

function renderizarReglasMetricas() {
    const rTop = document.getElementById('cadRulerTop');
    const rLeft = document.getElementById('cadRulerLeft');
    if (!rTop || !rLeft) return;

    const wTop = rTop.clientWidth || 800;
    const hLeft = rLeft.clientHeight || 600;
    const escala = BASE_PX_PER_M * cadUI.viewport.zoom;

    // Intervalo mayor según nivel de zoom
    let pasoMayor = 1.0;
    if (cadUI.viewport.zoom < 0.55) pasoMayor = 2.0;
    else if (cadUI.viewport.zoom > 1.8) pasoMayor = 0.5;

    // Regla Superior (X)
    const mStartX = Math.floor((-cadUI.viewport.panX / escala) / pasoMayor) * pasoMayor;
    const mEndX = Math.ceil(((wTop - cadUI.viewport.panX) / escala) / pasoMayor) * pasoMayor;
    let svgTop = '';
    for (let m = mStartX; m <= mEndX; m = Number((m + pasoMayor).toFixed(2))) {
        const px = m * escala + cadUI.viewport.panX;
        svgTop += `<line x1="${px}" y1="12" x2="${px}" y2="24" stroke="#64748b" stroke-width="1"/>`;
        svgTop += `<text x="${px + 3}" y="11" fill="#334155" font-size="9.5" font-family="monospace">${m}m</text>`;
    }
    rTop.innerHTML = svgTop;

    // Regla Izquierda (Y)
    const mStartY = Math.floor((-cadUI.viewport.panY / escala) / pasoMayor) * pasoMayor;
    const mEndY = Math.ceil(((hLeft - cadUI.viewport.panY) / escala) / pasoMayor) * pasoMayor;
    let svgLeft = '';
    for (let m = mStartY; m <= mEndY; m = Number((m + pasoMayor).toFixed(2))) {
        const py = m * escala + cadUI.viewport.panY;
        svgLeft += `<line x1="12" y1="${py}" x2="24" y2="${py}" stroke="#64748b" stroke-width="1"/>`;
        svgLeft += `<text x="10" y="${py - 3}" fill="#334155" font-size="9.5" font-family="monospace" transform="rotate(-90 10 ${py - 3})">${m}m</text>`;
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

    const wrap = document.getElementById('cadCanvasWrapper');
    const topLeft = pantallaAMundo(0, 0);
    const botRight = pantallaAMundo(wrap.clientWidth || 1200, wrap.clientHeight || 800);

    const x0 = Math.floor(topLeft.x);
    const x1 = Math.ceil(botRight.x);
    const y0 = Math.floor(topLeft.y);
    const y1 = Math.ceil(botRight.y);

    const swFina = 0.008 / cadUI.viewport.zoom;
    const swMayor = 0.016 / cadUI.viewport.zoom;
    let s = '';

    // Líneas cada 0.50m y 1.00m
    for (let x = x0; x <= x1; x += 0.5) {
        const esMetro = Math.abs(x % 1) < 0.01;
        s += `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${esMetro ? '#cbd5e1' : '#f1f5f9'}" stroke-width="${esMetro ? swMayor : swFina}"/>`;
    }
    for (let y = y0; y <= y1; y += 0.5) {
        const esMetro = Math.abs(y % 1) < 0.01;
        s += `<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${esMetro ? '#cbd5e1' : '#f1f5f9'}" stroke-width="${esMetro ? swMayor : swFina}"/>`;
    }

    // Ejes de origen (0,0)
    s += `<line x1="-0.3" y1="0" x2="0.3" y2="0" stroke="#2374E1" stroke-width="${swMayor * 1.5}"/>`;
    s += `<line x1="0" y1="-0.3" x2="0" y2="0.3" stroke="#2374E1" stroke-width="${swMayor * 1.5}"/>`;

    g.innerHTML = s;
}

function renderizarTodoPlano() {
    actualizarTransformacionViewport();

    // 1. AMBIENTES (Áreas y Etiquetas)
    const gAmb = document.getElementById('layerAmbientes');
    if (cadUI.capas.ambientes) {
        gAmb.innerHTML = estadoPlano.ambientes.map(amb => {
            const sel = cadUI.seleccion?.tipo === 'AMBIENTE' && cadUI.seleccion?.id === amb.id;
            const sup = (amb.ancho * amb.largo).toFixed(2);
            const cx = amb.x + amb.ancho / 2;
            const cy = amb.y + amb.largo / 2;
            return `
                <g data-cad-tipo="AMBIENTE" data-cad-id="${amb.id}" style="cursor: pointer;">
                    <rect x="${amb.x}" y="${amb.y}" width="${amb.ancho}" height="${amb.largo}"
                          fill="${sel ? 'rgba(35,116,225,0.12)' : 'rgba(241,245,249,0.55)'}"
                          stroke="${sel ? '#2374E1' : 'none'}" stroke-width="0.03" stroke-dasharray="0.08,0.05"/>
                    <text x="${cx}" y="${cy - 0.06}" font-size="0.22" font-weight="bold" fill="${sel ? '#1d4ed8' : '#334155'}" text-anchor="middle">${escapeXmlPlano(amb.nombre.toUpperCase())}</text>
                    <text x="${cx}" y="${cy + 0.16}" font-size="0.16" fill="#64748b" text-anchor="middle">${amb.ancho.toFixed(2)}×${amb.largo.toFixed(2)} m (${sup} m²)</text>
                </g>
            `;
        }).join('');
    } else {
        gAmb.innerHTML = '';
    }

    // 2. MUROS CON ESPESOR REAL
    const gMuros = document.getElementById('layerMuros');
    gMuros.innerHTML = estadoPlano.muros.map(m => {
        const sel = cadUI.seleccion?.tipo === 'MURO' && cadUI.seleccion?.id === m.id;
        const fillColor = sel ? '#2374E1' : (m.espesor >= 0.25 ? '#1e293b' : '#334155');
        return `
            <g data-cad-tipo="MURO" data-cad-id="${m.id}" style="cursor: pointer;">
                <line x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}"
                      stroke="${fillColor}" stroke-width="${m.espesor}" stroke-linecap="square"/>
                ${sel ? `<line x1="${m.x1}" y1="${m.y1}" x2="${m.x2}" y2="${m.y2}" stroke="#60a5fa" stroke-width="0.03"/>` : ''}
            </g>
        `;
    }).join('');

    // 3. ABERTURAS (PUERTAS Y VENTANAS ORIENTADAS AL MURO)
    const gAb = document.getElementById('layerAberturas');
    if (cadUI.capas.aberturas) {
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
                    <g data-cad-tipo="ABERTURA" data-cad-id="${ab.id}" transform="translate(${startX}, ${startY}) rotate(${angDeg})" style="cursor: pointer;">
                        <rect x="0" y="${-esp / 2}" width="${w}" height="${esp}" fill="#ffffff" stroke="${sel ? '#2374E1' : '#0284c7'}" stroke-width="0.025"/>
                        <line x1="0" y1="0" x2="${w}" y2="0" stroke="#0284c7" stroke-width="0.02"/>
                    </g>
                `;
            } else {
                // Puerta con hoja y arco de barrido de 90°
                const yHoja = dir * w;
                const sweep = dir > 0 ? 1 : 0;
                return `
                    <g data-cad-tipo="ABERTURA" data-cad-id="${ab.id}" transform="translate(${startX}, ${startY}) rotate(${angDeg})" style="cursor: pointer;">
                        <rect x="0" y="${-esp / 2}" width="${w}" height="${esp}" fill="#ffffff" stroke="none"/>
                        <line x1="0" y1="0" x2="0" y2="${yHoja}" stroke="${sel ? '#2374E1' : '#0f172a'}" stroke-width="0.03"/>
                        <path d="M 0 ${yHoja} A ${w} ${w} 0 0 ${sweep} ${w} 0" fill="none" stroke="${sel ? '#2374E1' : '#64748b'}" stroke-width="0.018" stroke-dasharray="0.06,0.04"/>
                    </g>
                `;
            }
        }).join('');
    } else {
        gAb.innerHTML = '';
    }

    // 4. COTAS ARQUITECTÓNICAS
    const gCotas = document.getElementById('layerCotas');
    if (cadUI.capas.cotas) {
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

            const color = sel ? '#2374E1' : '#475569';
            return `
                <g data-cad-tipo="COTA" data-cad-id="${ct.id}" style="cursor: pointer;">
                    <line x1="${ct.x1}" y1="${ct.y1}" x2="${ax1}" y2="${ay1}" stroke="${color}" stroke-width="0.012" stroke-dasharray="0.04,0.03"/>
                    <line x1="${ct.x2}" y1="${ct.y2}" x2="${ax2}" y2="${ay2}" stroke="${color}" stroke-width="0.012" stroke-dasharray="0.04,0.03"/>
                    <line x1="${ax1}" y1="${ay1}" x2="${ax2}" y2="${ay2}" stroke="${color}" stroke-width="0.018"/>
                    <circle cx="${ax1}" cy="${ay1}" r="0.035" fill="${color}"/>
                    <circle cx="${ax2}" cy="${ay2}" r="0.035" fill="${color}"/>
                    <g transform="translate(${mx}, ${my}) rotate(${ang})">
                        <rect x="-0.32" y="-0.11" width="0.64" height="0.20" rx="0.03" fill="#ffffff" stroke="${color}" stroke-width="0.012"/>
                        <text x="0" y="0.04" font-size="0.14" font-weight="bold" fill="${color}" text-anchor="middle">${dist.toFixed(2)} m</text>
                    </g>
                </g>
            `;
        }).join('');
    } else {
        gCotas.innerHTML = '';
    }

    renderizarPreview();
    actualizarSidebarAmbientes();
    actualizarInspectorDerecho();
}

function renderizarPreview() {
    const gPrev = document.getElementById('layerPreview');
    if (!gPrev) return;
    let s = '';
    const snap = cadUI.snapActual;

    // Indicador visual del punto Snap bajo el cursor
    if (snap && cadUI.herramienta !== 'SELECCIONAR' && cadUI.herramienta !== 'PAN') {
        const r = 0.08 / cadUI.viewport.zoom;
        const colorSnap = snap.tipo === 'ENDPOINT' ? '#10b981' : (snap.tipo === 'MIDPOINT' ? '#f59e0b' : '#2374E1');
        s += `<circle cx="${snap.x}" cy="${snap.y}" r="${r}" fill="none" stroke="${colorSnap}" stroke-width="${0.025 / cadUI.viewport.zoom}"/>`;
    }

    // Preview de Muro o Cota en trazado
    if (cadUI.dibujoActivo && (cadUI.dibujoActivo.tipo === 'MURO' || cadUI.dibujoActivo.tipo === 'COTA') && snap) {
        const p1 = cadUI.dibujoActivo.inicio;
        const dist = Math.hypot(snap.x - p1.x, snap.y - p1.y);
        const mx = (p1.x + snap.x) / 2;
        const my = (p1.y + snap.y) / 2;

        s += `<line x1="${p1.x}" y1="${p1.y}" x2="${snap.x}" y2="${snap.y}" stroke="#2374E1" stroke-width="${cadUI.dibujoActivo.tipo === 'MURO' ? cadUI.espesorMuroActivo : 0.02}" stroke-opacity="0.65" stroke-dasharray="0.08,0.05"/>`;
        if (dist > 0.05) {
            s += `<rect x="${mx - 0.36}" y="${my - 0.26}" width="0.72" height="0.22" rx="0.04" fill="#0f172a"/>`;
            s += `<text x="${mx}" y="${my - 0.11}" font-size="0.14" font-weight="bold" fill="#ffffff" text-anchor="middle">${dist.toFixed(2)} m</text>`;
        }
    }

    // Preview de Ambiente Rectangular
    if (cadUI.dibujoActivo && cadUI.dibujoActivo.tipo === 'AMBIENTE' && snap) {
        const p1 = cadUI.dibujoActivo.inicio;
        const x = Math.min(p1.x, snap.x);
        const y = Math.min(p1.y, snap.y);
        const w = Math.abs(snap.x - p1.x);
        const h = Math.abs(snap.y - p1.y);
        s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="rgba(35,116,225,0.14)" stroke="#2374E1" stroke-width="0.04" stroke-dasharray="0.10,0.06"/>`;
        if (w > 0.2 && h > 0.2) {
            s += `<rect x="${x + w / 2 - 0.65}" y="${y + h / 2 - 0.14}" width="1.30" height="0.26" rx="0.04" fill="#0f172a"/>`;
            s += `<text x="${x + w / 2}" y="${y + h / 2 + 0.04}" font-size="0.14" font-weight="bold" fill="#ffffff" text-anchor="middle">${w.toFixed(2)} × ${h.toFixed(2)} m</text>`;
        }
    }

    // Preview fantasma de Puerta/Ventana sobre muro cercano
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
                    <rect x="0" y="${-m.espesor / 2 - 0.02}" width="${ajuste.ancho}" height="${m.espesor + 0.04}" fill="rgba(16,185,129,0.35)" stroke="#10b981" stroke-width="0.03"/>
                  </g>`;
        }
    }

    gPrev.innerHTML = s;
}

// ==========================================================================
// 7. PANEL IZQUIERDO (AMBIENTES) E INSPECTOR DERECHO (PROPIEDADES)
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
        lista.innerHTML = `<div style="font-size: 0.75rem; color: var(--ngc-text-faded); padding: 8px; text-align: center;">
            Usá la herramienta <strong>Ambiente (R)</strong> para trazar los cuartos o cargá <strong>Demo Casa</strong>.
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
                <i class="fa-solid fa-chevron-right" style="font-size: 0.7rem; color: var(--ngc-text-faded);"></i>
            </div>
        `;
    }).join('');
}

function seleccionarYCentrarAmbiente(id) {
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
                <div style="font-size: 0.74rem; color: var(--ngc-text-faded); line-height: 1.4;">
                    Hacé clic sobre cualquier <strong>Ambiente</strong>, <strong>Muro</strong>, <strong>Puerta</strong>, <strong>Ventana</strong> o <strong>Cota</strong> en el plano para editar sus medidas exactas.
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
                           oninput="editarPropiedadAmbiente('${amb.id}', 'nombre', this.value)">
                </div>
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Ancho X (m)</label>
                        <input type="number" step="0.05" class="cad-input-mini" value="${amb.ancho}"
                               onchange="editarPropiedadAmbiente('${amb.id}', 'ancho', parseFloat(this.value))">
                    </div>
                    <div>
                        <label class="cad-prop-label">Largo Y (m)</label>
                        <input type="number" step="0.05" class="cad-input-mini" value="${amb.largo}"
                               onchange="editarPropiedadAmbiente('${amb.id}', 'largo', parseFloat(this.value))">
                    </div>
                </div>
                <div>
                    <label class="cad-prop-label">Altura Losa Z (m)</label>
                    <input type="number" step="0.05" class="cad-input-mini" value="${amb.alto || 2.60}"
                           onchange="editarPropiedadAmbiente('${amb.id}', 'alto', parseFloat(this.value))">
                </div>
                <div style="font-size: 0.76rem; font-weight: 700; color: var(--ngc-neon);">
                    Superficie: ${(amb.ancho * amb.largo).toFixed(2)} m²
                </div>
                <button type="button" class="corp-btn-small danger" style="width: 100%; margin-top: 4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Etiqueta de Ambiente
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
                <div style="font-size: 0.82rem; font-weight: 700;">Longitud: ${len.toFixed(2)} m</div>
                <div>
                    <label class="cad-prop-label">Espesor Constructivo (m)</label>
                    <select class="cad-input-mini" onchange="editarPropiedadMuro('${m.id}', 'espesor', parseFloat(this.value))">
                        <option value="0.15" ${m.espesor === 0.15 ? 'selected' : ''}>0,15 m (Tabique Interior)</option>
                        <option value="0.20" ${m.espesor === 0.20 ? 'selected' : ''}>0,20 m (Muro Medio)</option>
                        <option value="0.30" ${m.espesor === 0.30 ? 'selected' : ''}>0,30 m (Portante / Exterior)</option>
                    </select>
                </div>
                <div class="cad-prop-grid-2" style="font-size: 0.72rem; color: var(--ngc-text-faded);">
                    <span>Inicio: (${m.x1}, ${m.y1})</span>
                    <span>Fin: (${m.x2}, ${m.y2})</span>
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
                        <input type="number" step="0.05" min="0.40" max="4.0" class="cad-input-mini" value="${ab.ancho}"
                               onchange="editarPropiedadAbertura('${ab.id}', 'ancho', parseFloat(this.value))">
                    </div>
                    <div>
                        <label class="cad-prop-label">Distancia Esquina (m)</label>
                        <input type="number" step="0.05" min="0" class="cad-input-mini" value="${ab.offset}"
                               onchange="editarPropiedadAbertura('${ab.id}', 'offset', parseFloat(this.value))">
                    </div>
                </div>
                ${ab.tipo === 'PUERTA' ? `
                <button type="button" class="corp-btn-small" style="width: 100%;" onclick="invertirAperturaPuerta('${ab.id}')">
                    <i class="fa-solid fa-arrows-left-right"></i> Invertir Sentido de Hoja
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
        badge.textContent = 'Cota Métrica';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div>
                    <label class="cad-prop-label">Desplazamiento Línea Cota (m)</label>
                    <input type="number" step="0.10" class="cad-input-mini" value="${ct.offset ?? 0.35}"
                           onchange="ct.offset = parseFloat(this.value) || 0.35; guardarEstadoLocalPlano(); renderizarTodoPlano();">
                </div>
                <button type="button" class="corp-btn-small danger" style="width: 100%;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Cota
                </button>
            </div>
        `;
    }
}

function editarPropiedadAmbiente(id, prop, val) {
    const amb = estadoPlano.ambientes.find(a => a.id === id);
    if (!amb || (typeof val === 'number' && (isNaN(val) || val < 0.5))) return;
    amb[prop] = val;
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
    guardarSnapshotUndo();
    ab[prop] = val;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function invertirAperturaPuerta(id) {
    const ab = estadoPlano.aberturas.find(a => a.id === id);
    if (!ab) return;
    guardarSnapshotUndo();
    ab.invertirHinge = !ab.invertirHinge;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function eliminarElementoSeleccionado() {
    const sel = cadUI.seleccion;
    if (!sel) return;
    guardarSnapshotUndo();

    if (sel.tipo === 'AMBIENTE') {
        estadoPlano.ambientes = estadoPlano.ambientes.filter(a => a.id !== sel.id);
    } else if (sel.tipo === 'MURO') {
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
// 8. CONTROLES DE BARRA SUPERIOR, ZOOM, ENCUADRE Y ATAJOS DE TECLADO
// ==========================================================================
function seleccionarHerramienta(nombre) {
    cadUI.herramienta = nombre;
    cadUI.dibujoActivo = null;

    document.querySelectorAll('.cad-tool-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`tool-${nombre}`);
    if (btn) btn.classList.add('active');

    const wrap = document.getElementById('cadCanvasWrapper');
    wrap.classList.remove('cursor-select', 'cursor-pan');
    if (nombre === 'SELECCIONAR') wrap.classList.add('cursor-select');
    else if (nombre === 'PAN') wrap.classList.add('cursor-pan');

    const textosAyuda = {
        SELECCIONAR: 'Clic para seleccionar • Rueda para zoom • Espacio + Arrastrar para mover',
        PAN: 'Arrastrá el lienzo para desplazarte libremente',
        AMBIENTE: 'Clic en una esquina y clic en la esquina opuesta para crear el recinto completo',
        MURO: 'Clic para iniciar muro • Clic sucesivos para encadenar • Clic derecho o Esc para terminar',
        PUERTA: 'Acercate a cualquier muro y hacé clic para insertar la puerta',
        VENTANA: 'Acercate a cualquier muro y hacé clic para insertar la ventana',
        COTA: 'Clic en punto inicial y clic en punto final para medir distancia real'
    };
    const hud = document.getElementById('hudAyudaHerramienta');
    if (hud) hud.innerHTML = `<i class="fa-solid fa-circle-info"></i> ${textosAyuda[nombre] || ''}`;

    renderizarPreview();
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

    if (estadoPlano.muros.length === 0) {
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

        const k = e.key.toLowerCase();
        if (k === 'escape' || k === 'v') seleccionarHerramienta('SELECCIONAR');
        else if (k === 'h') seleccionarHerramienta('PAN');
        else if (k === 'r') seleccionarHerramienta('AMBIENTE');
        else if (k === 'm') seleccionarHerramienta('MURO');
        else if (k === 'p') seleccionarHerramienta('PUERTA');
        else if (k === 'n') seleccionarHerramienta('VENTANA');
        else if (k === 'c') seleccionarHerramienta('COTA');
        else if (k === 'o') toggleOrtogonal();
        else if (k === 's') toggleSnap();
        else if (k === 'f') encuadrarPlano();
        else if (e.key === 'Delete' || e.key === 'Backspace') eliminarElementoSeleccionado();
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
// 9. PLANTA DE VIVIENDA DE EJEMPLO (DEMO 1 CLIC)
// ==========================================================================
function cargarViviendaEjemplo() {
    guardarSnapshotUndo();
    estadoPlano.nombre = 'Vivienda Tipo - Planta Baja (92 m²)';
    document.getElementById('inputNombreProyecto').value = estadoPlano.nombre;

    estadoPlano.ambientes = [];
    estadoPlano.muros = [];
    estadoPlano.aberturas = [];
    estadoPlano.cotas = [];

    // 1. Garage (0,0 -> 3.20 x 5.50)
    cadUI.espesorMuroActivo = 0.30;
    crearAmbienteRectangular(0, 0, 3.20, 5.50, 'Garage');

    // 2. Living - Comedor (3.20, 0 -> 4.50 x 5.50)
    crearAmbienteRectangular(3.20, 0, 4.50, 5.50, 'Living - Comedor');

    // 3. Cocina - Lavadero (7.70, 0 -> 3.00 x 3.50)
    crearAmbienteRectangular(7.70, 0, 3.00, 3.50, 'Cocina');

    // 4. Paso / Distribuidor (7.70, 3.50 -> 1.40 x 2.00)
    cadUI.espesorMuroActivo = 0.15;
    crearAmbienteRectangular(7.70, 3.50, 1.40, 2.00, 'Paso');

    // 5. Baño Principal (9.10, 3.50 -> 1.60 x 2.00)
    crearAmbienteRectangular(9.10, 3.50, 1.60, 2.00, 'Baño');

    // 6. Dormitorio Principal (7.70, 5.50 -> 3.00 x 3.40)
    cadUI.espesorMuroActivo = 0.30;
    crearAmbienteRectangular(7.70, 5.50, 3.00, 3.40, 'Dormitorio 1');

    // Insertar aberturas principales
    const buscarMuroPorCoords = (x1, y1, x2, y2) => estadoPlano.muros.find(m =>
        (Math.hypot(m.x1 - x1, m.y1 - y1) < 0.05 && Math.hypot(m.x2 - x2, m.y2 - y2) < 0.05) ||
        (Math.hypot(m.x1 - x2, m.y1 - y2) < 0.05 && Math.hypot(m.x2 - x1, m.y2 - y1) < 0.05)
    );

    const mPorton = buscarMuroPorCoords(0, 5.50, 3.20, 5.50);
    if (mPorton) estadoPlano.aberturas.push({ id: 'ab_demo1', muroId: mPorton.id, tipo: 'VENTANA', offset: 0.40, ancho: 2.40, invertirHinge: false });

    const mEntrada = buscarMuroPorCoords(3.20, 5.50, 7.70, 5.50);
    if (mEntrada) {
        estadoPlano.aberturas.push({ id: 'ab_demo2', muroId: mEntrada.id, tipo: 'PUERTA', offset: 0.45, ancho: 0.90, invertirHinge: true });
        estadoPlano.aberturas.push({ id: 'ab_demo3', muroId: mEntrada.id, tipo: 'VENTANA', offset: 2.10, ancho: 1.80, invertirHinge: false });
    }

    const mCocina = buscarMuroPorCoords(7.70, 0, 7.70, 3.50);
    if (mCocina) estadoPlano.aberturas.push({ id: 'ab_demo4', muroId: mCocina.id, tipo: 'PUERTA', offset: 2.40, ancho: 0.80, invertirHinge: false });

    const mBano = buscarMuroPorCoords(9.10, 3.50, 9.10, 5.50);
    if (mBano) estadoPlano.aberturas.push({ id: 'ab_demo5', muroId: mBano.id, tipo: 'PUERTA', offset: 0.60, ancho: 0.70, invertirHinge: false });

    const mDorm = buscarMuroPorCoords(7.70, 5.50, 10.70, 5.50);
    if (mDorm) estadoPlano.aberturas.push({ id: 'ab_demo6', muroId: mDorm.id, tipo: 'PUERTA', offset: 0.30, ancho: 0.80, invertirHinge: false });

    // Cotas generales
    estadoPlano.cotas.push(
        { id: 'ct_demo1', x1: 0, y1: 0, x2: 10.70, y2: 0, offset: -0.55 },
        { id: 'ct_demo2', x1: 0, y1: 0, x2: 0, y2: 5.50, offset: 0.55 }
    );

    cadUI.seleccion = null;
    cadUI.espesorMuroActivo = 0.15;
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    encuadrarPlano();
    notificarCad('Vivienda Demo Cargada', 'Planta completa con 6 ambientes, aberturas y cotas lista para editar.');
      }

// ==========================================================================
// 10. PERSISTENCIA LOCAL, CLOUD FIREBASE Y AGENDA PWA
// ==========================================================================
function actualizarMetadatosProyecto() {
    estadoPlano.nombre = document.getElementById('inputNombreProyecto').value.trim() || 'Plano Sin Título';
    guardarEstadoLocalPlano();
}

function guardarEstadoLocalPlano() {
    try {
        localStorage.setItem(STORAGE_KEY_PLANO, JSON.stringify(estadoPlano));
        const lbl = document.getElementById('lblEstadoGuardado');
        if (lbl) lbl.innerHTML = `<i class="fa-solid fa-check"></i> Guardado local`;
    } catch (e) {
        console.warn('No se pudo guardar localmente el plano:', e);
    }
}

function cargarEstadoLocalPlano() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY_PLANO);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        estadoPlano = { ...estadoPlano, ...parsed };
        const inp = document.getElementById('inputNombreProyecto');
        if (inp) inp.value = estadoPlano.nombre || 'Vivienda Unifamiliar';
        actualizarBadgeCliente();
    } catch (e) {
        console.warn('Error leyendo borrador local de plano:', e);
    }
}

function confirmarLimpiarPlano() {
    if (!confirm('¿Iniciar un nuevo plano en blanco? Se borrará el dibujo actual del lienzo.')) return;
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
    const uid = typeof obtenerUid === 'function' ? obtenerUid() : (firebase?.auth()?.currentUser?.uid || null);
    if (!uid || typeof db === 'undefined') {
        notificarCad('Guardado Local', 'Iniciá sesión y vinculá un cliente de Agenda para respaldar en la nube.');
        return;
    }

    try {
        const docId = estadoPlano.id || ('plano_' + Date.now());
        estadoPlano.id = docId;
        await db.collection('perfiles').doc(uid).collection('borradores_planos').doc(docId).set({
            ...estadoPlano,
            actualizadoEn: firebase.firestore.FieldValue.serverTimestamp()
        });
        guardarEstadoLocalPlano();
        const lbl = document.getElementById('lblEstadoGuardado');
        if (lbl) lbl.innerHTML = `<i class="fa-solid fa-cloud-check"></i> Sincronizado en nube`;
        notificarCad('Plano Guardado', 'El proyecto arquitectónico se respaldó en Firebase.');
    } catch (e) {
        notificarCad('Error al guardar', 'No se pudo conectar con la nube.');
    }
}

async function abrirModalAgendaPlano() {
    document.getElementById('modalAgenda').classList.remove('oculto');
    const lista = document.getElementById('listaAgenda');
    lista.innerHTML = '<p style="text-align:center; padding: 15px;">Cargando clientes...</p>';

    const uid = typeof obtenerUid === 'function' ? obtenerUid() : (firebase?.auth()?.currentUser?.uid || null);
    if (!uid || typeof db === 'undefined') {
        lista.innerHTML = '<p style="text-align:center; padding: 15px;">Sin conexión con Agenda en la nube.</p>';
        return;
    }

    try {
        const snap = await db.collection('perfiles').doc(uid).collection('clientes').get();
        listaAgendaCache = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        renderizarListaAgendaPlano(listaAgendaCache);
    } catch (e) {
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
        lbl.innerHTML = `<i class="fa-solid fa-user-tag"></i> Sin cliente vinculado`;
    }
}

function cerrarModalAgendaPlano() {
    document.getElementById('modalAgenda').classList.add('oculto');
}

function cerrarModalAlertaCorp() {
    document.getElementById('modalAlertaCorp').classList.add('oculto');
}

function notificarCad(titulo, msg) {
    if (typeof mostrarToast === 'function') {
        mostrarToast(titulo, msg);
    } else {
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) hud.innerHTML = `<strong style="color:#60a5fa;">${titulo}:</strong> ${msg}`;
    }
}

function escapeXmlPlano(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
