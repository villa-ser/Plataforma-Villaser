/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 3/9: croquis-svg-render.js
   Responsabilidad: Render SVG 3D/2D, delegación de símbolos IEC 60617 / AEA
                    a window.SimbolosAEA (31 claves), halos adaptativos y
                    capa de etiquetas anticolisión.
   Depende de:      ./shared/simbolos-aea.js, 1/9 (config/helpers) y
                    2/9 (geometría y proyección 3D).
   Alimenta a:      6/9 (canvas vivo), 7/9 (exportación PDF), 9/9 (orquestador).
   DOM clave:       #ui-svg-croquis, #btnToggleVista3D.
   ========================================================================== */

let _avisoSimbolosAeaEmitido = false;

function obtenerSimbolosAEA() {
    if (
        typeof window !== 'undefined' &&
        window.SimbolosAEA &&
        typeof window.SimbolosAEA.renderizarSimboloAEA === 'function'
    ) {
        return window.SimbolosAEA;
    }
    if (!_avisoSimbolosAeaEmitido) {
        _avisoSimbolosAeaEmitido = true;
        console.error('[Croquis] Falta cargar ./shared/simbolos-aea.js antes de croquis-svg-render.js.');
    }
    return null;
}

function obtenerRotacionElemento(el) {
    const api = obtenerSimbolosAEA();
    if (api && typeof api.obtenerRotacionSimboloAEA === 'function') {
        return api.obtenerRotacionSimboloAEA(el);
    }
    if (typeof el?.rot === 'number' && !Number.isNaN(el.rot)) {
        return ((el.rot % 360) + 360) % 360;
    }
    const muro = String(el?.muro || '').toUpperCase();
    if (muro === 'ESTE') return 90;
    if (muro === 'SUR') return 180;
    if (muro === 'OESTE') return 270;
    return 0;
}

function rotarPuntoLocal(lx, ly, rotDeg) {
    const api = obtenerSimbolosAEA();
    if (api && typeof api.rotarPuntoLocalAEA === 'function') {
        return api.rotarPuntoLocalAEA(lx, ly, rotDeg);
    }
    const rad = ((Number(rotDeg) || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
        x: lx * cos - ly * sin,
        y: lx * sin + ly * cos
    };
}

function escapeAtributoJs(str) {
    return escapeXml(escapeJs(str));
}

function generarSVGCroquis(mostrarSeleccion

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
    const cx = Number(px) || 0;
    const cy = Number(py) || 0;
    const api = obtenerSimbolosAEA();
    if (api && typeof api.obtenerBBoxSimboloAEA === 'function') {
        const clave = (typeof normalizarTipoSimboloCroquis === 'function')
            ? normalizarTipoSimboloCroquis(el?.tipo)
            : String(el?.tipo || '').trim().toUpperCase();
        const rot = obtenerRotacionElemento(el);
        const bb = api.obtenerBBoxSimboloAEA(clave, {
            px: cx,
            py: cy,
            rot,
            escala: 1,
            margen: 0
        });
        return { x1: bb.x1, y1: bb.y1, x2: bb.x2, y2: bb.y2 };
    }
    return { x1: cx - 10, y1: cy - 10, x2: cx + 10, y2: cy + 10 };
}

function dibujarHaloSeleccionCroquis(el, px, py, colorHalo = '#2374E1', fillHalo = 'rgba(35,116,225,0.16)') {
    const cx = Number(px) || 0;
    const cy = Number(py) || 0;
    const api = obtenerSimbolosAEA();
    if (api && typeof api.dibujarHaloSimboloAEA === 'function') {
        const clave = (typeof normalizarTipoSimboloCroquis === 'function')
            ? normalizarTipoSimboloCroquis(el?.tipo)
            : String(el?.tipo || '').trim().toUpperCase();
        const rot = obtenerRotacionElemento(el);
        return api.dibujarHaloSimboloAEA(clave, {
            px: cx,
            py: cy,
            rot,
            escala: 1,
            zoom: 1,
            stroke: colorHalo,
            fill: fillHalo,
            strokeWidth: 1.5,
            pad: 1.5,
            incluirTransform: true
        });
    }
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="16" fill="${escapeXml(fillHalo)}" stroke="${escapeXml(colorHalo)}" stroke-width="1.5" stroke-dasharray="3,2"/>`;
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

    const vertices = [
        [rect.x1, rect.y1],
        [rect.x2, rect.y1],
        [rect.x2, rect.y2],
        [rect.x1, rect.y2]
    ];
    let minD = Infinity;
    for (let i = 0; i < vertices.length; i++) {
        const d = distanciaPuntoASegmento(vertices[i][0], vertices[i][1], x1, y1, x2, y2);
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

function dibujarCapaEtiquetasCroquis(nodos, segmentos, vbW, vbH, obstaculosExtra = null) {
    const cajasOcupadas = [];
    const cajasCota = Array.isArray(obstaculosExtra?.cajasCota) ? obstaculosExtra.cajasCota : [];
    const lineasCota = Array.isArray(obstaculosExtra?.lineasCota) ? obstaculosExtra.lineasCota : [];
    const limiteInferiorY = Number.isFinite(obstaculosExtra?.limiteInferiorY)
        ? obstaculosExtra.limiteInferiorY
        : (vbH - 42);
    const idCapa = obstaculosExtra?.idCapa || 'capa-etiquetas-croquis';
    const interactivo = obstaculosExtra?.interactivo !== false;

    const bboxesNodos = nodos.map(n => obtenerBBoxSimboloCroquis(n.el, n.px, n.py));

    // Ordenar primero los nodos más congestionados para resolver esquinas críticas antes
    const orden = nodos.map((n, idx) => {
        let vecinos = 0;
        for (let j = 0; j < nodos.length; j++) {
            if (j !== idx && Math.hypot(n.px - nodos[j].px, n.py - nodos[j].py) < 65) {
                vecinos++;
            }
        }
        return { idx, vecinos };
    }).sort((a, b) => (b.vecinos - a.vecinos) || (a.idx - b.idx));

    const etiquetasResueltas = new Array(nodos.length);

    orden.forEach(({ idx }) => {
        const { el, px, py } = nodos[idx];
        const claveEl = (typeof normalizarTipoSimboloCroquis === 'function')
            ? normalizarTipoSimboloCroquis(el?.tipo)
            : String(el?.tipo || '').trim().toUpperCase();
        const esAlim = claveEl === 'ALIM_AMBIENTE';
        const tagSafe = String(el?.tag || (esAlim ? 'AL' : ''));
        const textoTag = esAlim ? `${tagSafe}·${el?.circ || 'C1'}` : tagSafe;
        const pillW = estimarAnchoTextoEtiquetaSVG(textoTag);
        const pillH = 12;
        const rot = obtenerRotacionElemento(el);

        const dx = pillW / 2 + 16;
        const dy = 26;
        const dxFar = pillW / 2 + 28;
        const dyFar = 38;

        const candidatas = [
            { ox: 0,      oy: -dy,    pref: rot === 0   },
            { ox: 0,      oy: dy,     pref: rot === 180 },
            { ox: dx,     oy: 0,      pref: rot === 90  },
            { ox: -dx,    oy: 0,      pref: rot === 270 },
            { ox: dx,     oy: -dy,    pref: false },
            { ox: -dx,    oy: -dy,    pref: false },
            { ox: dx,     oy: dy,     pref: false },
            { ox: -dx,    oy: dy,     pref: false },
            { ox: 0,      oy: -dyFar, pref: false },
            { ox: 0,      oy: dyFar,  pref: false },
            { ox: dxFar,  oy: 0,      pref: false },
            { ox: -dxFar, oy: 0,      pref: false }
        ];

        let mejor = null;
        let mejorCosto = Infinity;

        candidatas.forEach(c => {
            const cx = px + c.ox;
            const cy = py + c.oy;
            const rect = {
                x1: cx - pillW / 2,
                y1: cy - pillH / 2,
                x2: cx + pillW / 2,
                y2: cy + pillH / 2
            };

            let costo = (c.pref ? 0 : 12) + Math.hypot(c.ox, c.oy) * 0.15;

            if (rect.x1 < 6 || rect.x2 > vbW - 6 || rect.y1 < 6 || rect.y2 > limiteInferiorY) {
                costo += 550;
            }

            segmentos.forEach(seg => {
                const dMin = distanciaSegmentoARectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect);
                if (dMin < 10) costo += (10 - dMin) * 35;
            });

            bboxesNodos.forEach((bbox, otroIdx) => {
                if (rectanguloSolapa(rect, bbox, 2)) {
                    costo += otroIdx === idx ? 480 : 420;
                }
            });

            cajasOcupadas.forEach(b => {
                if (rectanguloSolapa(rect, b, 2.5)) costo += 650;
            });

            cajasCota.forEach(b => {
                if (rectanguloSolapa(rect, b, 2)) costo += 200;
            });

            lineasCota.forEach(seg => {
                const dMin = distanciaSegmentoARectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect);
                if (dMin < 4) costo += 95;
            });

            if (costo < mejorCosto) {
                mejorCosto = costo;
                mejor = { cx, cy, rect, pillW, pillH, esAlim, textoTag, elId: el.id };
            }
        });

        cajasOcupadas.push(mejor.rect);
        etiquetasResueltas[idx] = mejor;
    });

    let capa = `<g id="${idCapa}">`;
    etiquetasResueltas.forEach(et => {
        if (!et) return;
        const bgFill = et.esAlim ? '#fef2f2' : '#ffffff';
        const borderStroke = et.esAlim ? '#fca5a5' : '#cbd5e1';
        const textFill = et.esAlim ? '#b91c1c' : '#0f172a';
        const attrs = interactivo
            ? ` style="cursor:pointer;" onpointerdown="alTocarElementoSVG(event, '${escapeAtributoJs(et.elId)}')" onclick="event.stopPropagation()"`
            : '';

        capa += `<g${attrs}>`;
        capa += `<rect x="${et.rect.x1.toFixed(1)}" y="${et.rect.y1.toFixed(1)}" width="${et.pillW.toFixed(1)}" height="${et.pillH}" rx="2.5" fill="${bgFill}" stroke="${borderStroke}" stroke-width="0.8"/>`;
        capa += `<text x="${et.cx.toFixed(1)}" y="${et.cy.toFixed(1)}" dy="0.35em" fill="${textFill}" font-size="8.2" font-weight="bold" text-anchor="middle">${escapeXml(et.textoTag)}</text>`;
        capa += `</g>`;
    });

    capa += `</g>`;
    return capa;
}

function dibujarSimboloCroquis(el, x, y) {
    const px = Number(x) || 0;
    const py = Number(y) || 0;
    const api = obtenerSimbolosAEA();
    if (!api) {
        return `<g transform="translate(${px.toFixed(1)}, ${py.toFixed(1)})"><rect x="-7" y="-7" width="14" height="14" rx="2" fill="#fef2f2" stroke="#dc2626" stroke-width="1.6"/><text x="0" y="0" dy="0.35em" fill="#dc2626" font-size="9" font-weight="bold" text-anchor="middle">?</text></g>`;
    }

    const clave = (typeof normalizarTipoSimboloCroquis === 'function')
        ? normalizarTipoSimboloCroquis(el?.tipo)
        : String(el?.tipo || '').trim().toUpperCase();
    const rot = obtenerRotacionElemento(el);

    return api.renderizarSimboloAEA(clave, {
        px,
        py,
        rot,
        escala: 1,
        stroke: '#0f172a',
        fill: '#ffffff',
        color20A: '#dc2626',
        colorAlim: '#dc2626',
        strokeWidth: 1.8,
        fontFamily: 'Arial, Helvetica, sans-serif',
        mostrarCalificadores: true,
        incluirHalo: false,
        incluirTransform: true
    });
}

function renderizarSVGPlano() {
    const cont = document.getElementById('ui-svg-croquis');
    if (!cont) return;
    cont.innerHTML = generarSVGCroquis(true);
    aplicarTransformZoomPlano();
}

function alternarModoVista3D() {
    modoVista3D = !modoVista3D;
    actualizarBotonVista3D();
    renderizarTodoCroquis();
}

function actualizarBotonVista3D() {
    const btn = document.getElementById('btnToggleVista3D');
    if (!btn) return;
    btn.classList.toggle('primary-action', modoVista3D);
    btn.setAttribute('aria-pressed', modoVista3D ? 'true' : 'false');
    btn.innerHTML = modoVista3D
        ? '<i class="fa-solid fa-cube"></i><span class="croq-tool-label"> 3D Cubo</span>'
        : '<i class="fa-solid fa-vector-square"></i><span class="croq-tool-label"> Planta 2D</span>';
}
