/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 3/9: croquis-svg-render.js
   Render SVG 3D/2D, símbolos IEC 60617 y etiquetas anticolisión.
   ========================================================================== */

function generarSVGCroquis(mostrarSeleccion = true) {
    const vbW = SVG_VIEWBOX_W;
    const vbH = SVG_VIEWBOX_H;
    const geom = calcularGeometriaPlano(vbW, vbH);
    const { ox, oy, pxW: roomW, pxL: roomH, escala: scale } = geom;
    const pol = obtenerGeometriaPoligonoAmbiente();
    const W = pol.W;
    const L = pol.L;
    const H = estadoCroquis.alto || 2.60;
    const esL = pol.forma === 'L';
    const w2 = Math.max(0.8, Math.min(W - 0.5, parseFloat(estadoCroquis.anchoAla) || (W * 0.52)));
    const l2 = Math.max(0.8, Math.min(L - 0.5, parseFloat(estadoCroquis.largoAla) || (L * 0.52)));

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

        pol.vertices.forEach((v, idx) => {
            const topX = ox + v.x * scale;
            const topY = oy + v.y * scale;
            const bot = verticesPiso[idx];
            s += `<line x1="${topX.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${bot.px.toFixed(1)}" y2="${bot.py.toFixed(1)}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4,3"/>`;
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

    // Reafirmar contorno superior de muros
    s += `<polygon points="${ptsTecho}" fill="none" stroke="#0f172a" stroke-width="5" stroke-linejoin="round"/>`;

    // Cotas exteriores
    if (!esL) {
        s += `<line x1="${ox}" y1="${oy - 22}" x2="${ox + roomW}" y2="${oy - 22}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox}" y1="${oy - 27}" x2="${ox}" y2="${oy - 17}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox + roomW}" y1="${oy - 27}" x2="${ox + roomW}" y2="${oy - 17}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<rect x="${ox + roomW / 2 - 28}" y="${oy - 30}" width="56" height="15" fill="#ffffff"/>`;
        s += `<text x="${ox + roomW / 2}" y="${oy - 19}" fill="#0f172a" font-size="10.5" font-weight="bold" text-anchor="middle">${W.toFixed(2)} m</text>`;

        s += `<line x1="${ox - 22}" y1="${oy}" x2="${ox - 22}" y2="${oy + roomH}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox - 27}" y1="${oy}" x2="${ox - 17}" y2="${oy}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox - 27}" y1="${oy + roomH}" x2="${ox - 17}" y2="${oy + roomH}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${ox - 28}" y="${oy + roomH / 2}" fill="#0f172a" font-size="10.5" font-weight="bold" text-anchor="middle" transform="rotate(-90 ${ox - 28} ${oy + roomH / 2})">${L.toFixed(2)} m</text>`;
    } else {
        const invX = Boolean(estadoCroquis.invX);
        const invY = Boolean(estadoCroquis.invY);
        const topX1 = invY ? ox : (invX ? ox + (W - w2) * scale : ox);
        const topX2 = invY ? ox + roomW : (invX ? ox + roomW : ox + w2 * scale);
        const topVal = invY ? W : w2;

        const botX1 = !invY ? ox : (invX ? ox + (W - w2) * scale : ox);
        const botX2 = !invY ? ox + roomW : (invX ? ox + roomW : ox + w2 * scale);
        const botVal = !invY ? W : w2;

        const leftY1 = !invX ? oy : (invY ? oy : oy + (L - l2) * scale);
        const leftY2 = !invX ? oy + roomH : (invY ? oy + l2 * scale : oy + roomH);
        const leftVal = !invX ? L : l2;

        const rightY1 = invX ? oy : (invY ? oy : oy + (L - l2) * scale);
        const rightY2 = invX ? oy + roomH : (invY ? oy + l2 * scale : oy + roomH);
        const rightVal = invX ? L : l2;

        s += `<line x1="${topX1.toFixed(1)}" y1="${oy - 20}" x2="${topX2.toFixed(1)}" y2="${oy - 20}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${topX1.toFixed(1)}" y1="${oy - 25}" x2="${topX1.toFixed(1)}" y2="${oy - 15}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${topX2.toFixed(1)}" y1="${oy - 25}" x2="${topX2.toFixed(1)}" y2="${oy - 15}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${((topX1 + topX2) / 2).toFixed(1)}" y="${oy - 24}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle">${topVal.toFixed(2)} m</text>`;

        const yCotaBot = oy + roomH + 14;
        s += `<line x1="${botX1.toFixed(1)}" y1="${yCotaBot}" x2="${botX2.toFixed(1)}" y2="${yCotaBot}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${botX1.toFixed(1)}" y1="${yCotaBot - 4}" x2="${botX1.toFixed(1)}" y2="${yCotaBot + 4}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${botX2.toFixed(1)}" y1="${yCotaBot - 4}" x2="${botX2.toFixed(1)}" y2="${yCotaBot + 4}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${((botX1 + botX2) / 2).toFixed(1)}" y="${yCotaBot + 11}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle">${botVal.toFixed(2)} m</text>`;

        s += `<line x1="${ox - 20}" y1="${leftY1.toFixed(1)}" x2="${ox - 20}" y2="${leftY2.toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${ox - 25}" y1="${leftY1.toFixed(1)}" x2="${ox - 15}" y2="${leftY1.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${ox - 25}" y1="${leftY2.toFixed(1)}" x2="${ox - 15}" y2="${leftY2.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${ox - 26}" y="${((leftY1 + leftY2) / 2).toFixed(1)}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle" transform="rotate(-90 ${ox - 26} ${((leftY1 + leftY2) / 2).toFixed(1)})">${leftVal.toFixed(2)} m</text>`;

        const xCotaDer = ox + roomW + 20;
        s += `<line x1="${xCotaDer}" y1="${rightY1.toFixed(1)}" x2="${xCotaDer}" y2="${rightY2.toFixed(1)}" stroke="#475569" stroke-width="1"/>`;
        s += `<line x1="${xCotaDer - 5}" y1="${rightY1.toFixed(1)}" x2="${xCotaDer + 5}" y2="${rightY1.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<line x1="${xCotaDer - 5}" y1="${rightY2.toFixed(1)}" x2="${xCotaDer + 5}" y2="${rightY2.toFixed(1)}" stroke="#475569" stroke-width="1.2"/>`;
        s += `<text x="${xCotaDer + 11}" y="${((rightY1 + rightY2) / 2).toFixed(1)}" fill="#0f172a" font-size="9.5" font-weight="bold" text-anchor="middle" transform="rotate(90 ${xCotaDer + 11} ${((rightY1 + rightY2) / 2).toFixed(1)})">${rightVal.toFixed(2)} m</text>`;
    }

    // Aberturas vectoriales (compatibles con Rect y L)
    (estadoCroquis.aberturas || []).forEach((ab, idxAb) => {
        const muroId = ab.muro || ab.pared || 'SUR';
        const muroObj = pol.muros.find(m => m.id === muroId);
        if (!muroObj || muroObj.len <= 0.05) return;

        const maxMuro = muroObj.len;
        const lenM = Math.min(parseFloat(ab.ancho) || 0.80, maxMuro);
        const offM = Math.min(parseFloat(ab.offset) || 0, Math.max(0, maxMuro - lenM));
        const abW = lenM * scale;

        const esHoriz = Math.abs(muroObj.y1 - muroObj.y2) < 0.001;
        const x1 = esHoriz ? (muroObj.x1 + offM) : muroObj.x1;
        const y1 = esHoriz ? muroObj.y1 : (muroObj.y1 + offM);
        const x2 = esHoriz ? (x1 + lenM) : x1;
        const y2 = esHoriz ? y1 : (y1 + lenM);

        let nx = 0, ny = 1;
        if (muroId === 'NORTE') { nx = 0; ny = 1; }
        else if (muroId === 'SUR') { nx = 0; ny = -1; }
        else if (muroId === 'OESTE') { nx = 1; ny = 0; }
        else if (muroId === 'ESTE') { nx = -1; ny = 0; }
        else if (esHoriz) { nx = 0; ny = (muroObj.y1 < L / 2) ? 1 : -1; }
        else { nx = (muroObj.x1 < W / 2) ? 1 : -1; ny = 0; }

        const esSelAb = mostrarSeleccion && idxAb === aberturaSeleccionadaIndex;
        const tipoAb = String(ab.tipo || 'PUERTA');

        s += `<g style="cursor:pointer;" onpointerdown="alTocarAberturaSVG(event, ${idxAb})" onclick="event.stopPropagation()">`;

        if (modoVista3D) {
            if (tipoAb.startsWith('VENTAN')) {
                const zInf = parseFloat(ab.z ?? (tipoAb === 'VENTANUCO' ? 1.80 : 1.00));
                const zSup = Math.min(H - 0.05, zInf + (parseFloat(ab.alto) || 1.10));
                const zMid = (zInf + zSup) / 2;

                const v1 = proyectarPunto3D(x1, y1, zInf, geom);
                const v2 = proyectarPunto3D(x2, y2, zInf, geom);
                const v3 = proyectarPunto3D(x2, y2, zSup, geom);
                const v4 = proyectarPunto3D(x1, y1, zSup, geom);
                const m1 = proyectarPunto3D(x1, y1, zMid, geom);
                const m2 = proyectarPunto3D(x2, y2, zMid, geom);

                s += `<polygon points="${v1.px},${v1.py} ${v2.px},${v2.py} ${v3.px},${v3.py} ${v4.px},${v4.py}" fill="${esSelAb ? '#bae6fd' : '#e0f2fe'}" stroke="${esSelAb ? '#2563eb' : '#0284c7'}" stroke-width="${esSelAb ? '2.2' : '1.3'}"/>`;
                s += `<line x1="${m1.px}" y1="${m1.py}" x2="${m2.px}" y2="${m2.py}" stroke="#0284c7" stroke-width="1.2"/>`;
            } else {
                const zPuerta = Math.min(parseFloat(ab.alto) || 2.05, H - 0.05);
                const d1 = proyectarPunto3D(x1, y1, 0, geom);
                const d2 = proyectarPunto3D(x2, y2, 0, geom);
                const d3 = proyectarPunto3D(x2, y2, zPuerta, geom);
                const d4 = proyectarPunto3D(x1, y1, zPuerta, geom);

                s += `<polygon points="${d1.px},${d1.py} ${d2.px},${d2.py} ${d3.px},${d3.py} ${d4.px},${d4.py}" fill="${esSelAb ? '#eff6ff' : '#ffffff'}" stroke="${esSelAb ? '#2563eb' : '#0f172a'}" stroke-width="${esSelAb ? '2.2' : '1.3'}"/>`;
                if (tipoAb === 'PUERTA') {
                    const hEnd = proyectarPunto3D(x1 + nx * lenM, y1 + ny * lenM, 0, geom);
                    const rArc = abW * factorEscalaPerspectiva3D(0, H);
                    const sweep = (muroId === 'SUR' || muroId === 'OESTE') ? 1 : 0;
                    s += `<line x1="${d1.px}" y1="${d1.py}" x2="${hEnd.px}" y2="${hEnd.py}" stroke="#0f172a" stroke-width="1.4"/>`;
                    s += `<path d="M ${hEnd.px} ${hEnd.py} A ${rArc} ${rArc} 0 0 ${sweep} ${d2.px} ${d2.py}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>`;
                }
            }
        } else {
            const px1 = ox + x1 * scale;
            const py1 = oy + y1 * scale;
            const px2 = ox + x2 * scale;
            const py2 = oy + y2 * scale;

            s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="#ffffff" stroke-width="7" stroke-linecap="butt"/>`;
            s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="${esSelAb ? '#2563eb' : '#0f172a'}" stroke-width="${esSelAb ? '2' : '1'}"/>`;

            if (tipoAb.startsWith('VENTAN')) {
                s += `<line x1="${px1}" y1="${py1}" x2="${px2}" y2="${py2}" stroke="#0284c7" stroke-width="2.2"/>`;
            } else if (tipoAb === 'PUERTA') {
                const hx = px1 + nx * abW;
                const hy = py1 + ny * abW;
                const sweep = (muroId === 'SUR' || muroId === 'OESTE') ? 1 : 0;
                s += `<line x1="${px1}" y1="${py1}" x2="${hx}" y2="${hy}" stroke="#0f172a" stroke-width="1.5"/>`;
                s += `<path d="M ${hx} ${hy} A ${abW} ${abW} 0 0 ${sweep} ${px2} ${py2}" fill="none" stroke="#64748b" stroke-width="1" stroke-dasharray="3,2"/>`;
            }
        }

        s += `</g>`;
    });

    // Tramos de cañería proyectados en 3D o 2D
    (estadoCroquis.tramos || []).forEach(tr => {
        const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
        const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
        if (!a || !b) return;

        const via = tr.via || inferirViaTramo(a, b);
        const esTramoSel = mostrarSeleccion && tr.id === tramoSeleccionadoId;
        const esBajada = (tr.rol || '').startsWith('RETORNO') || (tr.rol || '').startsWith('COMB');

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
            }
            if (modoVista3D && Math.abs(zB - zPlano) > 0.02) {
                s += `<line x1="${pPlanoB.px}" y1="${pPlanoB.py}" x2="${ptB.px}" y2="${ptB.py}" stroke="${strokeColor}" stroke-width="${esTramoSel ? '2.4' : '1.6'}" ${dash}/>`;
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

    // Cotas dinámicas del elemento seleccionado (Izq, Der, Arriba, Abajo y Z)
    if (mostrarSeleccion && elementoSeleccionadoId) {
        const sel = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
        if (sel) {
            const zSel = sel.z ?? 0;
            const ptSel = proyectarPunto3D(sel.x, sel.y, zSel, geom);
            const ptRefIzq = proyectarPunto3D(0, sel.y, zSel, geom);
            const ptRefDer = proyectarPunto3D(W, sel.y, zSel, geom);
            const ptRefArr = proyectarPunto3D(sel.x, 0, zSel, geom);
            const ptRefAbj = proyectarPunto3D(sel.x, L, zSel, geom);

            if (sel.x > 0.05) {
                s += `<line x1="${ptRefIzq.px}" y1="${ptRefIzq.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptRefIzq.px + ptSel.px) / 2}" y="${(ptRefIzq.py + ptSel.py) / 2 - 4}" fill="#1d4ed8" font-size="8.2" font-weight="bold" text-anchor="middle">${sel.x.toFixed(2)}m</text>`;
            }
            const distDer = Math.max(0, W - sel.x);
            if (distDer > 0.05) {
                s += `<line x1="${ptSel.px}" y1="${ptSel.py}" x2="${ptRefDer.px}" y2="${ptRefDer.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptSel.px + ptRefDer.px) / 2}" y="${(ptSel.py + ptRefDer.py) / 2 - 4}" fill="#1d4ed8" font-size="8.2" font-weight="bold" text-anchor="middle">${distDer.toFixed(2)}m</text>`;
            }
            if (sel.y > 0.05) {
                s += `<line x1="${ptRefArr.px}" y1="${ptRefArr.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptRefArr.px + ptSel.px) / 2 + 5}" y="${(ptRefArr.py + ptSel.py) / 2}" fill="#1d4ed8" font-size="8.2" font-weight="bold">${sel.y.toFixed(2)}m</text>`;
            }
            const distAbj = Math.max(0, L - sel.y);
            if (distAbj > 0.05) {
                s += `<line x1="${ptSel.px}" y1="${ptSel.py}" x2="${ptRefAbj.px}" y2="${ptRefAbj.py}" stroke="#2374E1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<text x="${(ptSel.px + ptRefAbj.px) / 2 + 5}" y="${(ptSel.py + ptRefAbj.py) / 2}" fill="#1d4ed8" font-size="8.2" font-weight="bold">${distAbj.toFixed(2)}m</text>`;
            }
            if (modoVista3D && zSel > 0.05) {
                const ptPiso = proyectarPunto3D(sel.x, sel.y, 0, geom);
                s += `<line x1="${ptPiso.px}" y1="${ptPiso.py}" x2="${ptSel.px}" y2="${ptSel.py}" stroke="#0ea5e9" stroke-width="1.2" stroke-dasharray="2,2"/>`;
                s += `<circle cx="${ptPiso.px}" cy="${ptPiso.py}" r="2.5" fill="#0ea5e9"/>`;
                s += `<text x="${(ptPiso.px + ptSel.px) / 2 + 6}" y="${(ptPiso.py + ptSel.py) / 2 + 3}" fill="#0369a1" font-size="8" font-weight="bold">Z:${zSel.toFixed(2)}m</text>`;
            }
        }
    }

    // Recolectar segmentos proyectados para anticolisión de etiquetas
    const segmentosTramosPx = [];
    (estadoCroquis.tramos || []).forEach(tr => {
        const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
        const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
        if (!a || !b) return;
        const via = tr.via || inferirViaTramo(a, b);
        if (via === 'PARED') {
            const pts3D = obtenerPuntosRecorridoPared(a, b);
            const ptsPx = pts3D.map(p => proyectarPunto3D(p.x, p.y, p.z, geom));
            for (let i = 1; i < ptsPx.length; i++) {
                segmentosTramosPx.push({ x1: ptsPx[i - 1].px, y1: ptsPx[i - 1].py, x2: ptsPx[i].px, y2: ptsPx[i].py });
            }
        } else {
            const zA = a.z ?? 0;
            const zB = b.z ?? 0;
            const zPlano = via === 'CONTRAPISO' ? 0 : (via === 'CABLE_CANAL' ? (zA + zB) / 2 : H);
            const pA = proyectarPunto3D(a.x, a.y, zPlano, geom);
            const pB = proyectarPunto3D(b.x, b.y, zPlano, geom);
            const esRectoSeg = via === 'CABLE_CANAL' || a.tipo === 'CODO_CANERIA' || b.tipo === 'CODO_CANERIA';
            const curvaSeg = esRectoSeg ? 0 : (typeof tr.curva === 'number' && !Number.isNaN(tr.curva) ? tr.curva : 0.12);
            const ctrlX = (pA.px + pB.px) / 2 - (pB.py - pA.py) * curvaSeg;
            const ctrlY = (pA.py + pB.py) / 2 + (pB.px - pA.px) * curvaSeg;

            let prevPt = pA;
            for (let step = 1; step <= 4; step++) {
                const t = step / 4;
                const mt = 1 - t;
                const curPt = {
                    px: mt * mt * pA.px + 2 * mt * t * ctrlX + t * t * pB.px,
                    py: mt * mt * pA.py + 2 * mt * t * ctrlY + t * t * pB.py
                };
                segmentosTramosPx.push({ x1: prevPt.px, y1: prevPt.py, x2: curPt.px, y2: curPt.py });
                prevPt = curPt;
            }
        }
    });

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

    // Capa superior independiente de etiquetas
    s += dibujarCapaEtiquetasCroquis(nodosProyectados, segmentosTramosPx, vbW, vbH);

    // Leyenda inferior
    const centroPlanoX = ox + (roomW / 2);
    const yLinea1 = oy + roomH + (esL ? 36 : 22);
    const yLinea2 = oy + roomH + (esL ? 50 : 38);
    const supM2 = calcularSuperficieAmbiente().toFixed(2);
    const desperdicioPct = estadoCroquis.desperdicio ?? 10;
    const modoTexto = modoVista3D ? 'Vista 3D Cubo' : 'Planta 2D';
    const tituloPlano = esL
        ? `${escapeXml(estadoCroquis.nombre.toUpperCase())} [EN L] • ${W.toFixed(2)}×${L.toFixed(2)} m (Brazo ${w2.toFixed(2)}×${l2.toFixed(2)} m • ${supM2} m²)`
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
    return Math.max(26, String(texto || '').length * 5.6 + 8);
}

function obtenerBBoxSimboloCroquis(el, px, py) {
    if (el.tipo === 'BOCA_TECHO') {
        return { x1: px - 12, y1: py - 12, x2: px + 12, y2: py + 12 };
    }
    if (el.tipo === 'CODO_CANERIA') {
        return { x1: px - 7, y1: py - 7, x2: px + 7, y2: py + 7 };
    }
    const rot = el.rot || 0;
    const r = 18;
    if (rot === 0)   return { x1: px - r, y1: py - 4,  x2: px + r, y2: py + 22 };
    if (rot === 180) return { x1: px - r, y1: py - 22, x2: px + r, y2: py + 4  };
    if (rot === 90)  return { x1: px - 22, y1: py - r, x2: px + 4,  y2: py + r };
    if (rot === 270) return { x1: px - 4,  y1: py - r, x2: px + 22, y2: py + r };
    return { x1: px - r, y1: py - r, x2: px + r, y2: py + r };
}

function rectanguloSolapa(a, b, margen = 0) {
    return a.x1 < b.x2 + margen && a.x2 > b.x1 - margen &&
           a.y1 < b.y2 + margen && a.y2 > b.y1 - margen;
}

function segmentoIntersectaRectangulo(x1, y1, x2, y2, r) {
    const inside = (x, y) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2;
    if (inside(x1, y1) || inside(x2, y2)) return true;
    for (let i = 1; i <= 4; i++) {
        const t = i / 5;
        if (inside(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return true;
    }
    return false;
}

function distanciaSegmentoARectangulo(x1, y1, x2, y2, r) {
    if (segmentoIntersectaRectangulo(x1, y1, x2, y2, r)) return 0;
    const corners = [
        { x: r.x1, y: r.y1 }, { x: r.x2, y: r.y1 },
        { x: r.x1, y: r.y2 }, { x: r.x2, y: r.y2 },
        { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
    ];
    let minD = Infinity;
    for (const c of corners) {
        const d = distanciaPuntoASegmento(c.x, c.y, x1, y1, x2, y2);
        if (d < minD) minD = d;
    }
    return minD;
}

function dibujarCapaEtiquetasCroquis(nodos, segmentos, vbW, vbH) {
    const cajasOcupadas = [];
    let capa = `<g id="capa-etiquetas-croquis">`;

    nodos.forEach(({ el, px, py }) => {
        const esAlim = el.tipo === 'ALIM_AMBIENTE';
        const textoTag = esAlim ? `${el.tag}·${el.circ || 'C1'}` : el.tag;
        const pillW = estimarAnchoTextoEtiquetaSVG(textoTag);
        const pillH = 12;
        const rot = el.rot || 0;

        const dx = pillW / 2 + 16;
        const dy = 24;
        const candidatas = [
            { ox: 0,   oy: -dy, pref: rot === 0   },
            { ox: 0,   oy: dy,  pref: rot === 180 },
            { ox: dx,  oy: 0,   pref: rot === 90  },
            { ox: -dx, oy: 0,   pref: rot === 270 },
            { ox: dx,  oy: -dy, pref: false },
            { ox: -dx, oy: -dy, pref: false },
            { ox: dx,  oy: dy,  pref: false },
            { ox: -dx, oy: dy,  pref: false }
        ];

        let mejor = null;
        let mejorCosto = Infinity;

        candidatas.forEach(c => {
            const cx = px + c.ox;
            const cy = py + c.oy;
            const rect = {
                x1: cx - pillW / 2,
                y1: cy - pillH + 3,
                x2: cx + pillW / 2,
                y2: cy + 3
            };

            let costo = c.pref ? 0 : 12;

            if (rect.x1 < 6 || rect.x2 > vbW - 6 || rect.y1 < 6 || rect.y2 > vbH - 42) {
                costo += 500;
            }

            segmentos.forEach(seg => {
                const dMin = distanciaSegmentoARectangulo(seg.x1, seg.y1, seg.x2, seg.y2, rect);
                if (dMin < 10) costo += (10 - dMin) * 32;
            });

            nodos.forEach(otro => {
                const bbox = obtenerBBoxSimboloCroquis(otro.el, otro.px, otro.py);
                if (rectanguloSolapa(rect, bbox, 2)) {
                    costo += otro.el.id === el.id ? 450 : 380;
                }
            });

            cajasOcupadas.forEach(b => {
                if (rectanguloSolapa(rect, b, 2)) costo += 600;
            });

            if (costo < mejorCosto) {
                mejorCosto = costo;
                mejor = { cx, cy, rect };
            }
        });

        cajasOcupadas.push(mejor.rect);

        const bgFill = esAlim ? '#fef2f2' : '#ffffff';
        const borderStroke = esAlim ? '#fca5a5' : '#cbd5e1';
        const textFill = esAlim ? '#b91c1c' : '#0f172a';

        capa += `<g style="cursor:pointer;" onpointerdown="alTocarElementoSVG(event, '${escapeJs(el.id)}')" onclick="event.stopPropagation()">`;
        capa += `<rect x="${mejor.rect.x1.toFixed(1)}" y="${mejor.rect.y1.toFixed(1)}" width="${pillW.toFixed(1)}" height="${pillH}" rx="2.5" fill="${bgFill}" stroke="${borderStroke}" stroke-width="0.8"/>`;
        capa += `<text x="${mejor.cx.toFixed(1)}" y="${mejor.cy.toFixed(1)}" fill="${textFill}" font-size="8.2" font-weight="bold" text-anchor="middle">${escapeXml(textoTag)}</text>`;
        capa += `</g>`;
    });

    capa += `</g>`;
    return capa;
}

function dibujarSimboloCroquis(el, x, y) {
    const rot = el.rot || 0;
    let g = `<g transform="translate(${x}, ${y})">`;
    g += `<g transform="rotate(${rot})">`;

    switch (el.tipo) {
        case 'BOCA_TECHO':
            g += `<circle cx="0" cy="0" r="10" fill="#ffffff" stroke="#0f172a" stroke-width="1.8"/>`;
            g += `<line x1="-7" y1="-7" x2="7" y2="7" stroke="#0f172a" stroke-width="1.4"/>`;
            g += `<line x1="7" y1="-7" x2="-7" y2="7" stroke="#0f172a" stroke-width="1.4"/>`;
            break;
        case 'CODO_CANERIA':
            g += `<rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`;
            g += `<circle cx="0" cy="0" r="2" fill="#0f172a"/>`;
            break;
        case 'APLIQUE':
            g += `<line x1="0" y1="0" x2="0" y2="8" stroke="#0f172a" stroke-width="1.8"/>`;
            g += `<circle cx="0" cy="14" r="6.5" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`;
            g += `<line x1="-4.5" y1="9.5" x2="4.5" y2="18.5" stroke="#0f172a" stroke-width="1.2"/>`;
            g += `<line x1="4.5" y1="9.5" x2="-4.5" y2="18.5" stroke="#0f172a" stroke-width="1.2"/>`;
            break;
        case 'LLAVE_1P':
        case 'LLAVE_2P':
        case 'LLAVE_3P':
        case 'LLAVE_COMB':
            g += `<circle cx="0" cy="8" r="5" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`;
            g += `<line x1="0" y1="3" x2="8" y2="-4" stroke="#0f172a" stroke-width="1.6"/>`;
            if (el.tipo === 'LLAVE_COMB') {
                g += `<line x1="0" y1="13" x2="-8" y2="20" stroke="#0f172a" stroke-width="1.6"/>`;
            }
            break;
        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A':
            // Nuevo diseño de arco semicircular abierto con alas laterales inferiores
            g += `<line x1="0" y1="0" x2="0" y2="5.5" stroke="#0f172a" stroke-width="1.8" stroke-linecap="butt"/>`;
            g += `<path d="M -6.8 13 A 6.8 6.8 0 0 1 6.8 13" fill="none" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>`;
            g += `<line x1="-10.5" y1="12.2" x2="-6.5" y2="12.2" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round"/>`;
            g += `<line x1="6.5" y1="12.2" x2="10.5" y2="12.2" stroke="#0f172a" stroke-width="1.7" stroke-linecap="round"/>`;
            break;
        case 'TOMA_LLAVE_BANO':
            g += `<line x1="-5" y1="0" x2="-5" y2="5" stroke="#0f172a" stroke-width="1.6"/>`;
            g += `<path d="M -9.5 11 A 4.5 4.5 0 0 1 -0.5 11" fill="none" stroke="#0f172a" stroke-width="1.6"/>`;
            g += `<line x1="-11.5" y1="10.5" x2="-9.2" y2="10.5" stroke="#0f172a" stroke-width="1.5"/>`;
            g += `<line x1="-0.8" y1="10.5" x2="1.5" y2="10.5" stroke="#0f172a" stroke-width="1.5"/>`;
            g += `<circle cx="7" cy="9" r="3.8" fill="#ffffff" stroke="#0f172a" stroke-width="1.5"/>`;
            g += `<line x1="7" y1="5.2" x2="12" y2="0.5" stroke="#0f172a" stroke-width="1.5"/>`;
            break;
        case 'TABLERO':
            g += `<rect x="-12" y="2" width="24" height="10" fill="#0f172a" stroke="#0f172a" stroke-width="1.4"/>`;
            g += `<line x1="-12" y1="2" x2="12" y2="12" stroke="#ffffff" stroke-width="1.2"/>`;
            break;
        case 'ALIM_AMBIENTE':
            g += `<circle cx="0" cy="4" r="3.5" fill="#dc2626" stroke="#ffffff" stroke-width="1"/>`;
            g += `<line x1="0" y1="4" x2="0" y2="16" stroke="#dc2626" stroke-width="2.2"/>`;
            g += `<polygon points="-4.5,13 4.5,13 0,20" fill="#dc2626"/>`;
            break;
        default:
            g += `<rect x="-6" y="-6" width="12" height="12" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`;
            break;
    }

    g += `</g>`;

    // Calificadores siempre derechos (fuera de rotate)
    if (el.tipo === 'LLAVE_2P' || el.tipo === 'LLAVE_3P') {
        const cant = el.tipo === 'LLAVE_3P' ? 3 : 2;
        g += `<text x="12" y="3" fill="#0f172a" font-size="8" font-weight="bold">×${cant}</text>`;
    } else if (el.tipo === 'TOMA_DOBLE') {
        g += `<text x="12" y="13" fill="#0f172a" font-size="8" font-weight="bold">×2</text>`;
    } else if (el.tipo === 'TOMA_20A') {
        g += `<text x="12" y="13" fill="#dc2626" font-size="7.5" font-weight="bold">20A</text>`;
    }

    g += `</g>`;
    return g;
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
    btn.innerHTML = modoVista3D
        ? '<i class="fa-solid fa-cube"></i> 3D Cubo'
        : '<i class="fa-solid fa-vector-square"></i> Planta 2D';
}