/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 2/9: croquis-motor-25d.js
   Responsabilidad: Geometría Rect/L, snap a muros, proyección 3D, recorrido
                    en pared y cómputo 2.5D de materiales (cero DOM).
   Depende de:      croquis-config.js (estadoCroquis, modoVista3D, SVG_VIEWBOX_*,
                    TIPOS_CANO_LABEL, obtenerConductoresDeTramo, redondearCm).
   Alimenta a:      3/9..9/9 y vista-cliente.js (vía funciones globales).
   Contrato clave:  calcularComputo25D() -> { canoNeto, canoTotal, items[] }.
   ========================================================================== */


function obtenerGeometriaPoligonoAmbiente() {
    const W = Math.max(1.0, parseFloat(estadoCroquis.ancho) || 3.50);
    const L = Math.max(1.0, parseFloat(estadoCroquis.largo) || 3.20);
    const forma = estadoCroquis.forma === 'L' ? 'L' : 'RECT';

    if (forma !== 'L') {
        const vertices = [
            { x: 0, y: 0 },
            { x: W, y: 0 },
            { x: W, y: L },
            { x: 0, y: L }
        ];
        const muros = [
            { id: 'NORTE', x1: 0, y1: 0, x2: W, y2: 0, len: W },
            { id: 'ESTE',  x1: W, y1: 0, x2: W, y2: L, len: L },
            { id: 'SUR',   x1: 0, y1: L, x2: W, y2: L, len: W },
            { id: 'OESTE', x1: 0, y1: 0, x2: 0, y2: L, len: L }
        ];
        return {
            forma: 'RECT',
            W,
            L,
            vertices,
            muros,
            cut: null,
            area: W * L
        };
    }

    const wA = Math.min(W - 0.5, Math.max(0.60, parseFloat(estadoCroquis.anchoAla) || (W * 0.52)));
    const lA = Math.min(L - 0.5, Math.max(0.60, parseFloat(estadoCroquis.largoAla) || (L * 0.52)));
    const invX = Boolean(estadoCroquis.invX);
    const invY = Boolean(estadoCroquis.invY);

    // Rectángulo ausente (recorte) en coordenadas base (0..W, 0..L)
    const cx1 = invX ? 0 : wA;
    const cx2 = invX ? (W - wA) : W;
    const cy1 = invY ? 0 : lA;
    const cy2 = invY ? (L - lA) : L;

    let vertices;
    if (!invX && !invY) {
        // Recorte abajo-derecha
        vertices = [
            { x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: cy1 },
            { x: cx1, y: cy1 }, { x: cx1, y: L }, { x: 0, y: L }
        ];
    } else if (invX && !invY) {
        // Recorte abajo-izquierda
        vertices = [
            { x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L },
            { x: cx2, y: L }, { x: cx2, y: cy1 }, { x: 0, y: cy1 }
        ];
    } else if (!invX && invY) {
        // Recorte arriba-derecha
        vertices = [
            { x: 0, y: 0 }, { x: cx1, y: 0 }, { x: cx1, y: cy2 },
            { x: W, y: cy2 }, { x: W, y: L }, { x: 0, y: L }
        ];
    } else {
        // Recorte arriba-izquierda
        vertices = [
            { x: cx2, y: 0 }, { x: W, y: 0 }, { x: W, y: L },
            { x: 0, y: L }, { x: 0, y: cy2 }, { x: cx2, y: cy2 }
        ];
    }

    const muros = [];
    for (let i = 0; i < vertices.length; i++) {
        const p1 = vertices[i];
        const p2 = vertices[(i + 1) % vertices.length];
        const esHoriz = Math.abs(p1.y - p2.y) < 0.001;
        let id = 'MURO_' + (i + 1);
        if (esHoriz && Math.abs(p1.y) < 0.001) id = 'NORTE';
        else if (esHoriz && Math.abs(p1.y - L) < 0.001) id = 'SUR';
        else if (!esHoriz && Math.abs(p1.x) < 0.001) id = 'OESTE';
        else if (!esHoriz && Math.abs(p1.x - W) < 0.001) id = 'ESTE';
        else if (esHoriz) id = 'HORIZ_INT';
        else id = 'VERT_INT';

        muros.push({
            id,
            x1: Math.min(p1.x, p2.x),
            y1: Math.min(p1.y, p2.y),
            x2: Math.max(p1.x, p2.x),
            y2: Math.max(p1.y, p2.y),
            len: Math.hypot(p2.x - p1.x, p2.y - p1.y)
        });
    }

    const areaCut = (cx2 - cx1) * (cy2 - cy1);
    return {
        forma: 'L',
        W,
        L,
        vertices,
        muros,
        cut: { x1: cx1, y1: cy1, x2: cx2, y2: cy2 },
        area: Math.max(0.5, W * L - areaCut)
    };
}

function calcularSuperficieAmbiente() {
    return obtenerGeometriaPoligonoAmbiente().area;
}

function clampPuntoEnAmbiente(x, y, margen = 0) {
    const poly = obtenerGeometriaPoligonoAmbiente();
    let nx = Math.max(margen, Math.min(poly.W - margen, parseFloat(x) || 0));
    let ny = Math.max(margen, Math.min(poly.L - margen, parseFloat(y) || 0));

    if (poly.cut) {
        const c = poly.cut;
        const dentroX = nx > c.x1 - margen && nx < c.x2 + margen;
        const dentroY = ny > c.y1 - margen && ny < c.y2 + margen;
        if (dentroX && dentroY) {
            const dists = [
                { val: Math.abs(nx - (c.x1 - margen)), x: c.x1 - margen, y: ny },
                { val: Math.abs((c.x2 + margen) - nx), x: c.x2 + margen, y: ny },
                { val: Math.abs(ny - (c.y1 - margen)), x: nx, y: c.y1 - margen },
                { val: Math.abs((c.y2 + margen) - ny), x: nx, y: c.y2 + margen }
            ].filter(d => d.x >= margen - 0.001 && d.x <= poly.W - margen + 0.001 && d.y >= margen - 0.001 && d.y <= poly.L - margen + 0.001);
            dists.sort((a, b) => a.val - b.val);
            if (dists[0]) {
                nx = Math.max(margen, Math.min(poly.W - margen, dists[0].x));
                ny = Math.max(margen, Math.min(poly.L - margen, dists[0].y));
            }
        }
    }
    return { x: redondearCm(nx), y: redondearCm(ny) };
}

function ajustarAParedCercana(x, y) {
    const poly = obtenerGeometriaPoligonoAmbiente();
    const px = Math.max(0, Math.min(poly.W, parseFloat(x) || 0));
    const py = Math.max(0, Math.min(poly.L, parseFloat(y) || 0));

    let mejor = null;
    for (const m of poly.muros) {
        const esHoriz = Math.abs(m.y1 - m.y2) < 0.001;
        const cx = esHoriz ? Math.max(m.x1, Math.min(m.x2, px)) : m.x1;
        const cy = esHoriz ? m.y1 : Math.max(m.y1, Math.min(m.y2, py));
        const d = Math.hypot(px - cx, py - cy);
        if (!mejor || d < mejor.d) {
            mejor = { d, muro: m.id, x: redondearCm(cx), y: redondearCm(cy) };
        }
    }
    return mejor || { muro: 'NORTE', x: redondearCm(px), y: 0 };
}

function resolverUbicacionElemento(tipo, rx, ry, opciones = {}) {
    const preset = (typeof PRESETS_ELEMENTOS !== 'undefined' && PRESETS_ELEMENTOS[tipo])
        ? PRESETS_ELEMENTOS[tipo]
        : { pared: true };
    const usarSnapPared = Boolean(opciones.snapPared);
    const redondearPaso = Boolean(opciones.redondear05);
    const rawX = Number.isFinite(parseFloat(rx)) ? parseFloat(rx) : 0;
    const rawY = Number.isFinite(parseFloat(ry)) ? parseFloat(ry) : 0;

    // 1. Elementos adosados a muro (tomas, llaves, apliques, cajas de paso, tableros)
    if (preset.pared) {
        const base = ajustarAParedCercana(rawX, rawY);
        if (redondearPaso) {
            return ajustarAParedCercana(redondear05(base.x), redondear05(base.y));
        }
        return base;
    }

    // 2. Codo / Curva de cañería: libre en todo el ambiente (margen 0),
    //    con snap opcional a esquinas y filo exacto del muro (0.00 m)
    if (tipo === 'CODO_CANERIA') {
        const poly = obtenerGeometriaPoligonoAmbiente();
        const ptBase = clampPuntoEnAmbiente(rawX, rawY, 0);

        if (usarSnapPared) {
            // Prioridad 1: esquinas exactas (incluye esquina interior en forma de L)
            let mejorVert = null;
            for (const v of poly.vertices) {
                const dv = Math.hypot(ptBase.x - v.x, ptBase.y - v.y);
                if (dv <= 0.12 && (!mejorVert || dv < mejorVert.d)) {
                    mejorVert = { d: dv, x: redondearCm(v.x), y: redondearCm(v.y) };
                }
            }
            if (mejorVert) {
                const snapV = ajustarAParedCercana(mejorVert.x, mejorVert.y);
                return { x: mejorVert.x, y: mejorVert.y, muro: snapV.muro, rot: 0 };
            }

            // Prioridad 2: filo exacto de cualquier muro
            const snapM = ajustarAParedCercana(ptBase.x, ptBase.y);
            if (snapM.d <= 0.08) {
                const snapGrid = redondearPaso
                    ? ajustarAParedCercana(redondear05(snapM.x), redondear05(snapM.y))
                    : snapM;
                return { x: snapGrid.x, y: snapGrid.y, muro: snapGrid.muro, rot: 0 };
            }
        }

        const ptFinal = redondearPaso
            ? clampPuntoEnAmbiente(redondear05(ptBase.x), redondear05(ptBase.y), 0)
            : ptBase;
        const snapFinal = ajustarAParedCercana(ptFinal.x, ptFinal.y);
        return {
            x: ptFinal.x,
            y: ptFinal.y,
            muro: snapFinal.d <= 0.005 ? snapFinal.muro : 'LOSA / RECTA',
            rot: 0
        };
    }

    // 3. Resto de puntos libres (BOCA_TECHO y ALIM_AMBIENTE): mantienen margen de 0.15 m
    const candX = redondearPaso ? redondear05(rawX) : rawX;
    const candY = redondearPaso ? redondear05(rawY) : rawY;
    const pt = clampPuntoEnAmbiente(candX, candY, 0.15);
    return {
        x: pt.x,
        y: pt.y,
        muro: tipo === 'ALIM_AMBIENTE' ? 'LOSA / RECTA' : 'TECHO',
        rot: 0
    };
}

function factorEscalaPerspectiva3D(z, H) {
    if (!modoVista3D) return 1.0;
    const hSafe = Math.max(2.0, H || 2.60);
    const ratio = Math.max(0, Math.min(1.05, (z || 0) / hSafe));
    return 0.78 + 0.22 * ratio;
}

function proyectarPunto3D(x, y, z, geom) {
    const s = factorEscalaPerspectiva3D(z, estadoCroquis.alto || 2.60);
    const cx = geom.ox + geom.pxW / 2;
    const cy = geom.oy + geom.pxL / 2;
    const pxBase = geom.ox + x * geom.escala;
    const pyBase = geom.oy + y * geom.escala;
    return {
        px: cx + (pxBase - cx) * s,
        py: cy + (pyBase - cy) * s
    };
}

function calcularGeometriaPlano(vbW = SVG_VIEWBOX_W, vbH = SVG_VIEWBOX_H) {
    const W = Math.max(1.0, parseFloat(estadoCroquis.ancho) || 3.50);
    const L = Math.max(1.0, parseFloat(estadoCroquis.largo) || 3.20);
    const padX = 68;
    const padTop = 58;
    const padBottom = 104;
    const areaW = Math.max(120, vbW - padX * 2);
    const areaH = Math.max(120, vbH - padTop - padBottom);
    const escala = Math.min(areaW / W, areaH / L);
    const pxW = W * escala;
    const pxL = L * escala;
    const ox = (vbW - pxW) / 2;
    const oy = padTop + (areaH - pxL) / 2;
    return { W, L, ox, oy, pxW, pxL, escala, vbW, vbH };
}

function inferirViaTramo(a, b) {
    if (!a || !b) return 'TECHO';
    const esLosa = m => m === 'TECHO' || m === 'LOSA / RECTA';
    if (esLosa(a.muro) || esLosa(b.muro)) return 'TECHO';
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    if (zA <= 0.65 && zB <= 0.65) return 'CONTRAPISO';
    if (a.muro === b.muro) return 'PARED';
    return 'TECHO';
}

function obtenerPuntosRecorridoPared(a, b) {
    const poly = obtenerGeometriaPoligonoAmbiente();
    const W = poly.W;
    const L = poly.L;
    const H = estadoCroquis.alto || 2.60;
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    const mA = a.muro || 'TECHO';
    const mB = b.muro || 'TECHO';
    const esLosa = m => m === 'TECHO' || m === 'LOSA / RECTA';

    if (esLosa(mA) && esLosa(mB)) {
        return [{ x: a.x, y: a.y, z: zA }, { x: b.x, y: b.y, z: zB }];
    }
    if (esLosa(mA)) {
        return [
            { x: a.x, y: a.y, z: zA },
            { x: b.x, y: b.y, z: H },
            { x: b.x, y: b.y, z: zB }
        ];
    }
    if (esLosa(mB)) {
        return [
            { x: a.x, y: a.y, z: zA },
            { x: a.x, y: a.y, z: H },
            { x: b.x, y: b.y, z: zB }
        ];
    }

    const pts = [{ x: a.x, y: a.y, z: zA }];

    if (
        mA === mB &&
        (mA === 'NORTE' || mA === 'SUR' || mA === 'ESTE' || mA === 'OESTE' || mA === 'HORIZ_INT' || mA === 'VERT_INT')
    ) {
        if (Math.abs(zB - zA) > 0.01) pts.push({ x: b.x, y: b.y, z: zA });
        pts.push({ x: b.x, y: b.y, z: zB });
        return pts;
    }

    if (poly.forma !== 'L') {
        if ((mA === 'OESTE' && mB === 'ESTE') || (mA === 'ESTE' && mB === 'OESTE')) {
            const distNorte = a.y + W + b.y;
            const distSur = (L - a.y) + W + (L - b.y);
            const yEsquina = distNorte <= distSur ? 0 : L;
            if (Math.abs(a.y - yEsquina) > 0.005) pts.push({ x: a.x, y: yEsquina, z: zA });
            pts.push({ x: b.x, y: yEsquina, z: zA });
            if (Math.abs(b.y - yEsquina) > 0.005 && Math.abs(zB - zA) > 0.01) {
                pts.push({ x: b.x, y: b.y, z: zA });
            }
            if (Math.abs(b.y - yEsquina) > 0.005 || Math.abs(zB - zA) > 0.01) {
                pts.push({ x: b.x, y: b.y, z: zB });
            }
            return pts;
        }
        if ((mA === 'NORTE' && mB === 'SUR') || (mA === 'SUR' && mB === 'NORTE')) {
            const distOeste = a.x + L + b.x;
            const distEste = (W - a.x) + L + (W - b.x);
            const xEsquina = distOeste <= distEste ? 0 : W;
            if (Math.abs(a.x - xEsquina) > 0.005) pts.push({ x: xEsquina, y: a.y, z: zA });
            pts.push({ x: xEsquina, y: b.y, z: zA });
            if (Math.abs(b.x - xEsquina) > 0.005 && Math.abs(zB - zA) > 0.01) {
                pts.push({ x: b.x, y: b.y, z: zA });
            }
            if (Math.abs(b.x - xEsquina) > 0.005 || Math.abs(zB - zA) > 0.01) {
                pts.push({ x: b.x, y: b.y, z: zB });
            }
            return pts;
        }
    }

    if (Math.abs(a.x - b.x) > 0.01 && Math.abs(a.y - b.y) > 0.01) {
        const p1 = { x: a.x, y: b.y };
        const p2 = { x: b.x, y: a.y };
        const esValido1 = !segmentoCruzaHuecoL(a, p1) && !segmentoCruzaHuecoL(p1, b);
        const esValido2 = !segmentoCruzaHuecoL(a, p2) && !segmentoCruzaHuecoL(p2, b);
        const aEsHoriz = mA === 'NORTE' || mA === 'SUR' || mA === 'HORIZ_INT';
        const pref = aEsHoriz
            ? [{ pt: p2, ok: esValido2 }, { pt: p1, ok: esValido1 }]
            : [{ pt: p1, ok: esValido1 }, { pt: p2, ok: esValido2 }];
        const elegido = pref.find(c => c.ok);

        if (elegido) {
            pts.push({ x: elegido.pt.x, y: elegido.pt.y, z: zA });
        } else if (poly.cut) {
            const ic = {
                x: poly.cut.x1 < 0.001 ? poly.cut.x2 : poly.cut.x1,
                y: poly.cut.y1 < 0.001 ? poly.cut.y2 : poly.cut.y1
            };
            pts.push({ x: ic.x, y: ic.y, z: zA });
        } else {
            pts.push({ x: pref[0].pt.x, y: pref[0].pt.y, z: zA });
        }
    }

    if (Math.abs(zB - zA) > 0.01) pts.push({ x: b.x, y: b.y, z: zA });
    pts.push({ x: b.x, y: b.y, z: zB });
    return pts;
}

function puntoFueraDePoligonoL(x, y, poly, eps = 0.01) {
    if (!poly || !poly.cut) return false;
    const c = poly.cut;
    const tocaIzq = c.x1 < 0.001;
    const tocaArr = c.y1 < 0.001;
    const fueraX = tocaIzq ? (x < c.x2 - eps) : (x > c.x1 + eps);
    const fueraY = tocaArr ? (y < c.y2 - eps) : (y > c.y1 + eps);
    return fueraX && fueraY;
}

function segmentoCruzaHuecoL(p1, p2) {
    const poly = obtenerGeometriaPoligonoAmbiente();
    if (!poly.cut) return false;
    const pasos = 10;
    for (let i = 0; i <= pasos; i++) {
        const t = i / pasos;
        const x = p1.x + (p2.x - p1.x) * t;
        const y = p1.y + (p2.y - p1.y) * t;
        if (puntoFueraDePoligonoL(x, y, poly, 0.02)) {
            return true;
        }
    }
    return false;
}

function calcularLongitudTramo25D(tramo) {
    if (!tramo) return 0;
    const elementos = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const a = elementos.find(e => e.id === tramo.desde);
    const b = elementos.find(e => e.id === tramo.hasta);
    if (!a || !b) return 0;

    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    const dz = Math.abs(zB - zA);
    const techo = estadoCroquis.alto || 2.60;
    const via = tramo.via || inferirViaTramo(a, b);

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
    if (via === 'CABLE_CANAL') {
        return Math.hypot(dx, dy) + dz;
    }
    if (a.muro === 'TECHO' || b.muro === 'TECHO') {
        return dx + dy + dz;
    }
    return Math.abs(techo - zA) + dx + dy + Math.abs(techo - zB);
}

function esItemCanalizacion(item) {
    const rubro = String(item?.rubro || '').toLowerCase();
    return rubro.includes('canalización') || rubro.includes('canalizacion');
}

function calcularComputo25D() {
    const despRaw = parseFloat(estadoCroquis.desperdicio);
    const despPct = Number.isFinite(despRaw) ? Math.max(0, Math.min(50, despRaw)) : 10;
    const factorDesp = 1 + (despPct / 100);

    const elementos = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];

    const canoPorTipo = {};
    const cables = {};
    let canoNetoTotal = 0;

    tramos.forEach(tr => {
        if (!tr) return;
        const L = calcularLongitudTramo25D(tr);
        if (L <= 0) return;

        const a = elementos.find(e => e.id === tr.desde);
        const b = elementos.find(e => e.id === tr.hasta);
        const via = tr.via || inferirViaTramo(a, b);
        const tipoCano = (tr.tipoCano && TIPOS_CANO_LABEL[tr.tipoCano])
            ? tr.tipoCano
            : (via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');

        if (!tr.canoExistente) {
            canoPorTipo[tipoCano] = (canoPorTipo[tipoCano] || 0) + L;
            canoNetoTotal += L;
        }

        if (!tr.cablesExistentes) {
            const cond = obtenerConductoresDeTramo(tr);
            const sec = String(tr.seccion || '2.5').replace(',', '.');
            if (!cables[sec]) {
                cables[sec] = { fase: 0, neutro: 0, retorno: 0, pe: 0 };
            }
            cables[sec].fase    += L * cond.f;
            cables[sec].neutro  += L * cond.n;
            cables[sec].retorno += L * cond.r;
            cables[sec].pe      += L * cond.pe;
        }
    });

    const items = [];
    let canoTotal = 0;

    Object.keys(canoPorTipo).forEach(tipoKey => {
        const metros = Math.ceil(canoPorTipo[tipoKey] * factorDesp);
        if (metros <= 0) return;
        canoTotal += metros;
        const label = TIPOS_CANO_LABEL[tipoKey] || tipoKey;
        const esTira = tipoKey === 'PVC_RIGIDO' || tipoKey === 'CABLE_CANAL' || tipoKey.startsWith('ACERO_');
        const descExtra = esTira
            ? ` (~${Math.ceil(metros / (tipoKey === 'CABLE_CANAL' ? 2 : 3))} tira/s)`
            : '';
        items.push({
            rubro: esTira ? 'Canalización Recta' : 'Canalización',
            desc: `${label}${descExtra} (+${despPct}%)`,
            cant: metros,
            unid: 'MTS'
        });
    });

    const seccionesOrden = ['1.5', '2.5', '4', '6', '10'];
    const secKeys = Object.keys(cables).sort((a, b) => {
        const ia = seccionesOrden.indexOf(a);
        const ib = seccionesOrden.indexOf(b);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    secKeys.forEach(sec => {
        const c = cables[sec];
        const secTxt = sec.replace('.', ',');
        const mFase = Math.ceil(c.fase * factorDesp);
        const mNeutro = Math.ceil(c.neutro * factorDesp);
        const mRetorno = Math.ceil(c.retorno * factorDesp);
        const mPe = Math.ceil(c.pe * factorDesp);

        if (mFase > 0)    items.push({ rubro: 'Conductores IRAM', desc: `Cable Unipolar ${secTxt} mm² — Fase (Marrón/Rojo/Negro)`, cant: mFase, unid: 'MTS' });
        if (mNeutro > 0)  items.push({ rubro: 'Conductores IRAM', desc: `Cable Unipolar ${secTxt} mm² — Neutro (Celeste)`, cant: mNeutro, unid: 'MTS' });
        if (mRetorno > 0) items.push({ rubro: 'Conductores IRAM', desc: `Cable Unipolar ${secTxt} mm² — Retorno / Puente`, cant: mRetorno, unid: 'MTS' });
        if (mPe > 0)      items.push({ rubro: 'Conductores IRAM', desc: `Cable Unipolar ${secTxt} mm² — Tierra PE (Verde/Amarillo)`, cant: mPe, unid: 'MTS' });
    });

    // Conteo explícito de cajas, módulos y accesorios
    let octoGrandes = 0;
    let octoChicas = 0;
    let rect10x5 = 0;
    let cajasPaso = 0;
    let gabinetes = 0;
    let codosAccesorios = 0;
    let modPunto = 0;
    let modComb = 0;
    let modToma10 = 0;
    let modToma20 = 0;

    elementos.forEach(el => {
        if (!el || !el.tipo) return;
        if (el.tipo === 'BOCA_TECHO') octoGrandes++;
        else if (el.tipo === 'APLIQUE') octoChicas++;
        else if (el.tipo === 'CAJA_PASO') cajasPaso++;
        else if (el.tipo === 'TABLERO') gabinetes++;
        else if (el.tipo === 'CODO_CANERIA') codosAccesorios++;
        else if (el.tipo === 'ALIM_AMBIENTE') {
            // Punto de acometida / referencia (no lleva caja propia)
        } else if (el.tipo === 'LLAVE_1P') {
            rect10x5++;
            modPunto += 1;
        } else if (el.tipo === 'LLAVE_2P') {
            rect10x5++;
            modPunto += 2;
        } else if (el.tipo === 'LLAVE_3P') {
            rect10x5++;
            modPunto += 3;
        } else if (el.tipo === 'LLAVE_COMB') {
            rect10x5++;
            modComb += 1;
        } else if (el.tipo === 'TOMA_10A') {
            rect10x5++;
            modToma10 += 1;
        } else if (el.tipo === 'TOMA_DOBLE') {
            rect10x5++;
            modToma10 += 2;
        } else if (el.tipo === 'TOMA_20A') {
            rect10x5++;
            modToma20 += 1;
        } else if (el.tipo === 'TOMA_LLAVE_BANO') {
            rect10x5++;
            modPunto += 1;
            modToma10 += 1;
        } else {
            console.warn('Tipo de elemento no reconocido en cómputo 2.5D:', el.tipo, el.id);
        }
    });

    if (octoGrandes > 0) items.push({ rubro: 'Cajas', desc: 'Caja Octogonal Grande (Boca de Techo)', cant: octoGrandes, unid: 'UNID' });
    if (octoChicas > 0)  items.push({ rubro: 'Cajas', desc: 'Caja Octogonal Chica / Mignon (Aplique)', cant: octoChicas, unid: 'UNID' });
    if (rect10x5 > 0)    items.push({ rubro: 'Cajas', desc: 'Caja Rectangular 10×5 cm (con bastidor y tapa)', cant: rect10x5, unid: 'UNID' });
    if (cajasPaso > 0)   items.push({ rubro: 'Cajas', desc: 'Caja de Paso / Derivación', cant: cajasPaso, unid: 'UNID' });
    if (gabinetes > 0)   items.push({ rubro: 'Tableros', desc: 'Gabinete Tablero Seccional (Riel DIN)', cant: gabinetes, unid: 'UNID' });
    if (codosAccesorios > 0) items.push({ rubro: 'Accesorios Cañería', desc: 'Codo / Curva de Giro 90° (Cañería Recta)', cant: codosAccesorios, unid: 'UNID' });

    if (modPunto > 0)  items.push({ rubro: 'Mecanismos', desc: 'Módulo Interruptor 1 Punto', cant: modPunto, unid: 'UNID' });
    if (modComb > 0)   items.push({ rubro: 'Mecanismos', desc: 'Módulo Interruptor Combinación', cant: modComb, unid: 'UNID' });
    if (modToma10 > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Tomacorriente 10A 2P+T', cant: modToma10, unid: 'UNID' });
    if (modToma20 > 0) items.push({ rubro: 'Mecanismos', desc: 'Módulo Tomacorriente Especial 20A 2P+T', cant: modToma20, unid: 'UNID' });

    // Anexar ítems personalizados si existen
    if (Array.isArray(estadoCroquis.itemsPersonalizados)) {
        estadoCroquis.itemsPersonalizados.forEach(it => {
            if (it && it.desc) {
                items.push({
                    rubro: it.rubro || 'Varios',
                    desc: it.desc,
                    cant: parseFloat(it.cant) || 1,
                    unid: it.unid || 'UNID'
                });
            }
        });
    }

    return {
        canoNeto: Math.round(canoNetoTotal * 100) / 100,
        canoTotal,
        items
    };
}
