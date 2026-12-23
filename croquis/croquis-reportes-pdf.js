/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 7/9: croquis-reportes-pdf.js
   Responsabilidad: Membretes, cuadro IEC 60617, vista previa A4 (clon prev-),
                    PDF blindado con SVG->PNG 3x, WhatsApp y puente Materiales.
   Depende de:      1/9, 2/9 (cómputo), 3/9 (SVG limpio) y 8/9 (respaldo auto).
   Alimenta a:      9/9 (actualizarPDFHeaders / actualizarVistaPreviaPDF) y
                    ../materiales/index.html (villaser_computo_croquis).
   DOM clave:       #plantilla-pdf, #modalVistaPrevia, #modalDescargarPDF, #modalWhatsApp.
   ========================================================================== */


let _escalaPreviewCroq = 1;
let _resizePreviewReady = false;

// =========================================================================
// HELPERS INTERNOS SEGUROS (XSS, XML, CONFIG, DESPERDICIO Y MODALES)
// =========================================================================

function _escHtmlPdf(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function _escXmlPdf(str) {
    return String(str ?? '').replace(/[<>&'"]/g, m => ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        "'": '&apos;',
        '"': '&quot;'
    }[m]));
}

function _sanitizarEntidadesXml(svgMarkup) {
    return String(svgMarkup || '').replace(
        /&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g,
        '&amp;'
    );
}

function _obtenerProfConfigPdf() {
    const profNombre = localStorage.getItem('villaser_conf_nombre') || 'VILLASER GESTIÓN';
    const profTel = localStorage.getItem('villaser_conf_telefono') || '';
    const profSlogan = localStorage.getItem('villaser_conf_slogan') || '¡Electricidad Segura, Hogar Tranquilo!';
    const profLogo = localStorage.getItem('villaser_conf_logo') || '';
    const profCuit = localStorage.getItem('villaser_conf_cuit') || '';
    const profMatricula = localStorage.getItem('villaser_conf_matricula') || '';

    let profEmail = localStorage.getItem('villaser_conf_email') || '';
    if (
        !profEmail &&
        typeof firebase !== 'undefined' &&
        firebase.auth &&
        typeof firebase.auth === 'function' &&
        firebase.auth().currentUser
    ) {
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

    return {
        profNombre,
        profTel,
        profSlogan,
        profLogo,
        profCuit,
        profMatricula,
        profEmail,
        htmlContacto: [_escHtmlPdf(lineaRegistro), _escHtmlPdf(lineaContacto)].filter(Boolean).join('<br>'),
        pieContacto: [profTel ? `Tel: ${profTel}` : '', profEmail, 'villaser.com.ar'].filter(Boolean).join(' • ')
    };
}

function _normalizarPorcentajeDespPdf() {
    const inp = document.getElementById('ambDesperdicio');
    const tieneEstado = typeof estadoCroquis !== 'undefined' &&
        estadoCroquis.desperdicio !== undefined &&
        estadoCroquis.desperdicio !== null &&
        estadoCroquis.desperdicio !== '';

    const raw = tieneEstado
        ? Number(estadoCroquis.desperdicio)
        : (inp && inp.value !== '' ? Number(inp.value) : 10);

    if (!Number.isFinite(raw) || raw < 0) return 10;
    return raw > 0 && raw < 1 ? Math.round(raw * 100) : Math.round(raw);
}

function _desbloquearScrollSiNoHayModales() {
    const hayOtroModalAbierto = Array.from(document.querySelectorAll('.modal-overlay'))
        .some(m => !m.classList.contains('oculto'));
    if (!hayOtroModalAbierto) {
        document.body.style.overflow = '';
    }
}

function _setEscalaPreviewGlobal(val) {
    _escalaPreviewCroq = val;
    try {
        if (typeof escalaPreviewActual !== 'undefined') {
            escalaPreviewActual = val;
        }
    } catch (_) {}
}

function _getEscalaPreviewGlobal() {
    try {
        if (typeof escalaPreviewActual === 'number' && Number.isFinite(escalaPreviewActual)) {
            return escalaPreviewActual;
        }
    } catch (_) {}
    return _escalaPreviewCroq;
}

function _contarElementosPorTipoPdf(cajas) {
    const conteo = {};
    (Array.isArray(cajas) ? cajas : []).forEach(el => {
        const tipo = String(el?.tipo || '').trim();
        if (!tipo) return;
        conteo[tipo] = (conteo[tipo] || 0) + 1;
    });
    return conteo;
}

function _contarTramosPorViaPdf(tramos) {
    const conteo = {
        TECHO: 0,
        PARED: 0,
        CONTRAPISO: 0,
        CABLE_CANAL: 0,
        BAJADA: 0
    };
    const elems = Array.isArray(estadoCroquis?.elementos) ? estadoCroquis.elementos : [];

    (Array.isArray(tramos) ? tramos : []).forEach(tr => {
        const via = String(tr?.via || 'TECHO').toUpperCase();
        const a = elems.find(e => e.id === tr.desde);
        const b = elems.find(e => e.id === tr.hasta);
        if (via === 'PARED') conteo.PARED++;
        else if (via === 'CONTRAPISO') conteo.CONTRAPISO++;
        else if (via === 'CABLE_CANAL') conteo.CABLE_CANAL++;
        else conteo.TECHO++;

        const zA = a ? (a.z ?? 0) : 0;
        const zB = b ? (b.z ?? 0) : 0;
        if (Math.abs(zA - zB) > 0.25 && via !== 'CABLE_CANAL') {
            conteo.BAJADA++;
        }
    });
    return conteo;
}

function _obtenerItemsYResumenComputoPdf() {
    const editados = (typeof materialesEditadosDesdeCatalogo !== 'undefined' && Array.isArray(materialesEditadosDesdeCatalogo) && materialesEditadosDesdeCatalogo.length > 0)
        ? materialesEditadosDesdeCatalogo
        : ((typeof window !== 'undefined' && Array.isArray(window.materialesEditadosDesdeCatalogo) && window.materialesEditadosDesdeCatalogo.length > 0)
            ? window.materialesEditadosDesdeCatalogo
            : null);

    if (editados) {
        let metrosEditados = 0;
        editados.forEach(it => {
            const rubro = String(it?.rubro || '');
            const desc = String(it?.material || it?.desc || it?.descripcion || '');
            const unid = String(it?.unidad || it?.unid || '').trim();
            const cant = Number(it?.cantidad ?? it?.cant ?? 0);
            const esCano = (typeof esItemCanalizacion === 'function' && esItemCanalizacion(it))
                || /ca[ñn](er[ií]a|o|os)|canalizaci[oó]n|cable\s*canal/i.test(`${rubro} ${desc}`);
            if (esCano && /^m(ts|etros)?\.?$/i.test(unid) && Number.isFinite(cant)) {
                metrosEditados += cant;
            }
        });
        const kpiTxt = document.getElementById('kpiCanoTotal')?.textContent?.trim();
        return {
            items: editados,
            metrosCanoTexto: metrosEditados > 0
                ? `${Number.isInteger(metrosEditados) ? metrosEditados : metrosEditados.toFixed(1).replace('.', ',')} m`
                : (kpiTxt || '0 m'),
            metrosCanoNum: metrosEditados > 0 ? metrosEditados : null,
            desdeCatalogo: true
        };
    }

    let items = [];
    let metrosCanoTexto = document.getElementById('kpiCanoTotal')?.textContent?.trim() || '0 m';
    let metrosCanoNum = null;

    if (typeof calcularComputo25D === 'function') {
        const res = calcularComputo25D();
        if (Array.isArray(res)) {
            items = res;
        } else if (res && Array.isArray(res.items)) {
            items = res.items;
            const mCano = res.canoTotal ?? res.metrosCanoConDesp ?? res.canoNeto;
            if (typeof mCano === 'number' && Number.isFinite(mCano)) {
                metrosCanoNum = mCano;
                metrosCanoTexto = `${mCano} m`;
            }
        }
    }

    return { items, metrosCanoTexto, metrosCanoNum, desdeCatalogo: false };
}

function _obtenerViewBoxSvgPdf(svgEl) {
    if (!svgEl) return { w: 500, h: 490 };
    const vb = (svgEl.getAttribute('viewBox') || '').trim();
    if (vb) {
        const p = vb.split(/[\s,]+/).map(Number);
        if (p.length === 4 && p[2] > 0 && p[3] > 0) {
            return { w: p[2], h: p[3] };
        }
    }
    const wAttr = parseFloat(svgEl.getAttribute('width'));
    const hAttr = parseFloat(svgEl.getAttribute('height'));
    if (wAttr > 0 && hAttr > 0) return { w: wAttr, h: hAttr };
    if (typeof SVG_VIEWBOX_W === 'number' && typeof SVG_VIEWBOX_H === 'number') {
        return { w: SVG_VIEWBOX_W, h: SVG_VIEWBOX_H };
    }
    return { w: 500, h: 490 };
}

function _aplicarEstilosInactivoSvg(node) {
    if (!node || typeof node.querySelectorAll !== 'function') return;
    node.querySelectorAll('[stroke]').forEach(s => {
        const val = (s.getAttribute('stroke') || '').toLowerCase();
        if (val && val !== 'none') s.setAttribute('stroke', '#94a3b8');
    });
    node.querySelectorAll('[fill]').forEach(f => {
        const val = (f.getAttribute('fill') || '').toLowerCase();
        if (val && val !== 'none' && val !== '#ffffff' && val !== 'white') {
            f.setAttribute('fill', '#94a3b8');
        }
    });
}

function _esperarPromesaConTimeout(promesa, ms = 8000) {
    let timer = null;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Tiempo de espera agotado')), ms);
    });
    return Promise.race([promesa, timeout]).finally(() => {
        if (timer) clearTimeout(timer);
    });
}

// =========================================================================
// CUADRO DE REFERENCIAS Y SIMBOLOGÍA (RESPETA TABLA IEC 60617 DE index.html)
// =========================================================================

function _miniSvgSimboloPdf(clave, strokeColor, fillColor) {
    const s = strokeColor || '#0f172a';
    const f = fillColor || '#ffffff';
    switch (clave) {
        case 'BOCA_TECHO':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="9" fill="${f}" stroke="${s}" stroke-width="2"/><line x1="7.6" y1="7.6" x2="20.4" y2="20.4" stroke="${s}" stroke-width="1.8"/><line x1="20.4" y1="7.6" x2="7.6" y2="20.4" stroke="${s}" stroke-width="1.8"/></svg>`;
        case 'APLIQUE':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><line x1="3" y1="4" x2="25" y2="4" stroke="${s}" stroke-width="2.2"/><line x1="14" y1="4" x2="14" y2="9" stroke="${s}" stroke-width="1.8"/><circle cx="14" cy="16" r="7" fill="${f}" stroke="${s}" stroke-width="1.9"/><line x1="9" y1="11" x2="19" y2="21" stroke="${s}" stroke-width="1.6"/><line x1="19" y1="11" x2="9" y2="21" stroke="${s}" stroke-width="1.6"/></svg>`;
        case 'TOMA':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><line x1="3" y1="4" x2="25" y2="4" stroke="${s}" stroke-width="2.2"/><line x1="14" y1="4" x2="14" y2="11" stroke="${s}" stroke-width="1.8"/><path d="M 7 18 A 7 7 0 0 1 21 18" fill="none" stroke="${s}" stroke-width="2"/><line x1="5" y1="18" x2="23" y2="18" stroke="${s}" stroke-width="1.8"/></svg>`;
        case 'TOMA_20A':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><line x1="3" y1="4" x2="25" y2="4" stroke="${s}" stroke-width="2.2"/><line x1="14" y1="4" x2="14" y2="10" stroke="${s}" stroke-width="1.8"/><path d="M 7 16.5 A 7 7 0 0 1 21 16.5" fill="none" stroke="${s}" stroke-width="2.2"/><line x1="5" y1="16.5" x2="23" y2="16.5" stroke="${s}" stroke-width="2"/><text x="14" y="25" font-size="6.8" font-weight="800" fill="${s}" text-anchor="middle" font-family="sans-serif">20A</text></svg>`;
        case 'TOMA_LLAVE_BANO':
            return `<svg viewBox="0 0 32 28" width="26" height="24"><rect x="3" y="5" width="26" height="18" rx="2" fill="${f}" stroke="${s}" stroke-width="1.6"/><path d="M 7 17 A 4.5 4.5 0 0 1 16 17" fill="none" stroke="${s}" stroke-width="1.6"/><line x1="6" y1="17" x2="17" y2="17" stroke="${s}" stroke-width="1.4"/><circle cx="23" cy="14" r="3.2" fill="none" stroke="${s}" stroke-width="1.5"/></svg>`;
        case 'LLAVE_1P':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="7.5" fill="${f}" stroke="${s}" stroke-width="2"/><text x="14" y="16.8" font-size="8" font-weight="800" fill="${s}" text-anchor="middle" font-family="sans-serif">1</text></svg>`;
        case 'LLAVE_2P':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="7.5" fill="${f}" stroke="${s}" stroke-width="2"/><text x="14" y="16.8" font-size="8" font-weight="800" fill="${s}" text-anchor="middle" font-family="sans-serif">2</text></svg>`;
        case 'LLAVE_3P':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="7.5" fill="${f}" stroke="${s}" stroke-width="2"/><text x="14" y="16.8" font-size="8" font-weight="800" fill="${s}" text-anchor="middle" font-family="sans-serif">3</text></svg>`;
        case 'LLAVE_COMB':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="7.5" fill="${f}" stroke="${s}" stroke-width="2"/><line x1="9" y1="19" x2="19" y2="9" stroke="${s}" stroke-width="1.8"/><circle cx="14" cy="14" r="2" fill="${s}"/></svg>`;
        case 'TABLERO':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><rect x="3" y="7" width="22" height="14" fill="${f}" stroke="${s}" stroke-width="2"/><line x1="3" y1="21" x2="25" y2="7" stroke="${s}" stroke-width="1.8"/></svg>`;
        case 'CAJA_PASO':
            return `<svg viewBox="0 0 28 28" width="24" height="24"><rect x="6" y="6" width="16" height="16" fill="${f}" stroke="${s}" stroke-width="2"/><circle cx="14" cy="14" r="2.2" fill="${s}"/></svg>`;
        case 'CODO_CANERIA':
            return `<svg viewBox="0 0 20 20" width="18" height="18"><circle cx="10" cy="10" r="6" fill="none" stroke="${s}" stroke-width="2"/><circle cx="10" cy="10" r="2.2" fill="${s}"/></svg>`;
        case 'ALIM_AMBIENTE':
            return `<svg viewBox="0 0 20 20" width="18" height="18"><polygon points="10,2 18,10 10,18 2,10" fill="none" stroke="${s}" stroke-width="2"/><circle cx="10" cy="10" r="2.2" fill="${s}"/></svg>`;
        default:
            return `<svg viewBox="0 0 28 28" width="24" height="24"><rect x="7" y="7" width="14" height="14" fill="${f}" stroke="${s}" stroke-width="2"/></svg>`;
    }
}

function generarHTMLCuadroReferenciasPDF(cajas, tramos) {
    const conteo = _contarElementosPorTipoPdf(cajas);
    const vias = _contarTramosPorViaPdf(tramos);

    const defs = [
        { tipos: ['BOCA_TECHO'], icono: 'BOCA_TECHO', code: 'B', label: 'Boca techo' },
        { tipos: ['APLIQUE'], icono: 'APLIQUE', code: 'AP', label: 'Aplique pared' },
        { tipos: ['TOMA_10A', 'TOMA_DOBLE'], icono: 'TOMA', code: 'T', label: 'Toma 10A (×1 / ×2)' },
        { tipos: ['TOMA_20A'], icono: 'TOMA_20A', code: 'T20', label: 'Toma 20A esp.' },
        { tipos: ['TOMA_LLAVE_BANO'], icono: 'TOMA_LLAVE_BANO', code: 'T+LL', label: 'Toma + llave baño' },
        { tipos: ['LLAVE_1P'], icono: 'LLAVE_1P', code: 'LL1', label: 'Llave 1 punto' },
        { tipos: ['LLAVE_2P'], icono: 'LLAVE_2P', code: 'LL2', label: 'Llave 2 puntos' },
        { tipos: ['LLAVE_3P'], icono: 'LLAVE_3P', code: 'LL3', label: 'Llave 3 puntos' },
        { tipos: ['LLAVE_COMB'], icono: 'LLAVE_COMB', code: 'LLC', label: 'Combinación' },
        { tipos: ['TABLERO'], icono: 'TABLERO', code: 'TS', label: 'Tablero seccional' },
        { tipos: ['CAJA_PASO'], icono: 'CAJA_PASO', code: 'CP', label: 'Caja de paso' },
        { tipos: ['CODO_CANERIA', 'ALIM_AMBIENTE'], icono: 'AUX', code: 'CD / AL', label: 'Codo / Acometida' }
    ];

    let tiposUsados = 0;
    let totalPuntos = 0;

    const celdasHtml = defs.map(d => {
        const cant = d.tipos.reduce((acc, t) => acc + (conteo[t] || 0), 0);
        const usado = cant > 0;
        if (usado) {
            tiposUsados++;
            totalPuntos += cant;
        }

        let subTxt = '';
        if (d.code === 'T' && usado) {
            const c1 = conteo.TOMA_10A || 0;
            const c2 = conteo.TOMA_DOBLE || 0;
            subTxt = [
                c1 > 0 ? `${c1} simple${c1 > 1 ? 's' : ''}` : '',
                c2 > 0 ? `${c2} doble${c2 > 1 ? 's' : ''}` : ''
            ].filter(Boolean).join(' · ');
        }

        let svgHtml = '';
        if (d.icono === 'AUX') {
            const cCodo = conteo.CODO_CANERIA || 0;
            const cAlim = conteo.ALIM_AMBIENTE || 0;
            svgHtml = `
                <div style="display:flex;align-items:center;gap:2px;flex-shrink:0;">
                    ${_miniSvgSimboloPdf('CODO_CANERIA', cCodo > 0 ? '#1d4ed8' : '#94a3b8')}
                    ${_miniSvgSimboloPdf('ALIM_AMBIENTE', cAlim > 0 ? '#dc2626' : '#94a3b8')}
                </div>`;
            if (usado) {
                subTxt = [
                    cCodo > 0 ? `CD ×${cCodo}` : '',
                    cAlim > 0 ? `AL ×${cAlim}` : ''
                ].filter(Boolean).join(' · ');
            }
        } else {
            svgHtml = `<div style="flex-shrink:0;display:flex;align-items:center;">${_miniSvgSimboloPdf(d.icono, usado ? '#0f172a' : '#94a3b8')}</div>`;
        }

        const bg = usado ? '#eff6ff' : '#ffffff';
        const border = usado ? '#2563eb' : '#cbd5e1';
        const barLeft = usado ? '3px solid #1d4ed8' : '1px solid #cbd5e1';
        const txtColor = usado ? '#0f172a' : '#64748b';
        const fontW = usado ? '800' : '600';
        const badge = usado
            ? `<span style="margin-left:auto;background:#1d4ed8;color:#ffffff;font-size:8.5px;font-weight:800;padding:1px 5px;border-radius:9px;line-height:1.3;">×${cant}</span>`
            : '';

        return `
            <div style="display:flex;align-items:center;gap:6px;padding:4px 6px;background:${bg};border:1px solid ${border};border-left:${barLeft};border-radius:4px;min-height:32px;box-sizing:border-box;">
                ${svgHtml}
                <div style="min-width:0;flex:1;line-height:1.15;">
                    <div style="font-size:8.5px;font-weight:${fontW};color:${txtColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${_escHtmlPdf(d.code)} — ${_escHtmlPdf(d.label)}</div>
                    ${subTxt ? `<div style="font-size:7.5px;color:#1d4ed8;font-weight:700;">${_escHtmlPdf(subTxt)}</div>` : ''}
                </div>
                ${badge}
            </div>`;
    }).join('');

    const leyendaVias = [
        { k: 'TECHO', label: 'Techo troncal', color: '#2563eb', dash: false },
        { k: 'BAJADA', label: 'Bajada / Comb.', color: '#ea580c', dash: true },
        { k: 'PARED', label: 'Pared', color: '#16a34a', dash: false },
        { k: 'CONTRAPISO', label: 'Contrapiso', color: '#059669', dash: true },
        { k: 'CABLE_CANAL', label: 'Cañ. recta / CC', color: '#7c3aed', dash: false }
    ].map(v => {
        const cant = vias[v.k] || 0;
        const activa = cant > 0;
        const lineColor = activa ? v.color : '#94a3b8';
        const lineStyle = v.dash ? 'dashed' : 'solid';
        return `
            <div style="display:flex;align-items:center;gap:4px;font-size:7.8px;color:${activa ? '#0f172a' : '#64748b'};font-weight:${activa ? '700' : '500'};">
                <span style="display:inline-block;width:16px;height:0;border-top:2.2px ${lineStyle} ${lineColor};"></span>
                <span>${_escHtmlPdf(v.label)}${activa ? ` (×${cant})` : ''}</span>
            </div>`;
    }).join('');

    return `
        <div style="border:1px solid #1e293b;border-radius:4px;overflow:hidden;background:#ffffff;">
            <div style="display:flex;justify-content:space-between;align-items:center;background:#0f172a;color:#ffffff;padding:3px 8px;font-size:8.5px;font-weight:800;letter-spacing:0.4px;">
                <span>CUADRO DE REFERENCIAS Y SIMBOLOGÍA (IEC 60617)</span>
                <span style="background:#2563eb;color:#ffffff;padding:1px 7px;border-radius:9px;font-size:8px;font-weight:700;">En croquis: ${tiposUsados} tipo${tiposUsados === 1 ? '' : 's'} · ${totalPuntos} pto${totalPuntos === 1 ? '' : 's'}.</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;padding:5px;">
                ${celdasHtml}
            </div>
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;padding:3px 8px;background:#f8fafc;border-top:1px solid #cbd5e1;">
                ${leyendaVias}
            </div>
        </div>`;
}

function actualizarCuadroReferenciasPDF(cajas, plantillaOTramos, plantillaOpt) {
    let plantilla = document.getElementById('plantilla-pdf');
    let tramos = Array.isArray(estadoCroquis?.tramos) ? estadoCroquis.tramos : [];

    if (plantillaOTramos && typeof plantillaOTramos.querySelectorAll === 'function') {
        plantilla = plantillaOTramos;
    } else if (Array.isArray(plantillaOTramos)) {
        tramos = plantillaOTramos;
        if (plantillaOpt && typeof plantillaOpt.querySelectorAll === 'function') {
            plantilla = plantillaOpt;
        }
    }

    if (!plantilla) return;

    // 1. Ruta prioritaria: tabla estática IEC 60617 de index.html (.croq-ref-item[data-ref-tipos])
    const itemsRef = plantilla.querySelectorAll('.croq-ref-item[data-ref-tipos]');
    if (!itemsRef.length) {
        const contDinamico = plantilla.querySelector('#pdf-cuadro-referencias');
        if (contDinamico) {
            contDinamico.innerHTML = generarHTMLCuadroReferenciasPDF(cajas, tramos);
        }
        return;
    }

    const conteo = _contarElementosPorTipoPdf(cajas);
    let refActivas = 0;
    let totalPtos = 0;

    itemsRef.forEach(item => {
        const tiposStr = (item.getAttribute('data-ref-tipos') || '').trim();
        const tipos = tiposStr.split(',').map(t => t.trim()).filter(Boolean);
        const cant = tipos.reduce((acc, t) => acc + (conteo[t] || 0), 0);
        const usado = cant > 0;

        if (usado) {
            refActivas++;
            totalPtos += cant;
        }

        // Clases exactas del CSS de croquis/index.html (.is-used / .is-unused / .has-sub-used)
        const subItems = item.querySelectorAll('.croq-ref-sub[data-ref-sub]');
        item.classList.toggle('is-used', usado && !subItems.length);
        item.classList.toggle('is-unused', !usado);
        item.classList.toggle('has-sub-used', usado && subItems.length > 0);

        // Restaurar SVG original antes de aplicar grisado seguro para html2canvas
        item.querySelectorAll('svg').forEach(svg => {
            if (!svg.dataset.origMarkup) {
                svg.dataset.origMarkup = svg.innerHTML;
            }
            svg.innerHTML = svg.dataset.origMarkup;
        });

        // Sub-celdas agrupadas (CD / AL)
        if (subItems.length) {
            subItems.forEach(sub => {
                const key = (sub.getAttribute('data-ref-sub') || '').trim();
                const cSub = conteo[key] || 0;
                const subUsado = cSub > 0;
                sub.classList.toggle('is-used', subUsado);
                sub.classList.toggle('is-unused', !subUsado);
                if (!subUsado) {
                    sub.querySelectorAll('svg').forEach(svg => _aplicarEstilosInactivoSvg(svg));
                }
                const subBadge = sub.querySelector('.croq-ref-badge');
                if (subBadge) {
                    subBadge.textContent = subUsado ? `×${cSub}` : '';
                }
            });
            return;
        }

        if (!usado) {
            item.querySelectorAll('svg').forEach(svg => _aplicarEstilosInactivoSvg(svg));
        }

        // Detalle simple / doble en tomas (.croq-ref-subtxt)
        const subTxtEl = item.querySelector('.croq-ref-subtxt');
        if (subTxtEl) {
            if (tipos.includes('TOMA_10A') && tipos.includes('TOMA_DOBLE') && usado) {
                const c1 = conteo.TOMA_10A || 0;
                const c2 = conteo.TOMA_DOBLE || 0;
                const detalle = [
                    c1 > 0 ? `${c1} simple${c1 > 1 ? 's' : ''}` : '',
                    c2 > 0 ? `${c2} doble${c2 > 1 ? 's' : ''}` : ''
                ].filter(Boolean).join(' · ');
                subTxtEl.textContent = detalle;
                subTxtEl.classList.toggle('has-detail', Boolean(detalle));
            } else {
                subTxtEl.textContent = '';
                subTxtEl.classList.remove('has-detail');
            }
        }

        const badge = item.querySelector('.croq-ref-badge');
        if (badge) {
            badge.textContent = usado ? `×${cant}` : '';
        }
    });

    const resumenEl = plantilla.querySelector('#pdf-ref-resumen');
    if (resumenEl) {
        if (totalPtos > 0) {
            resumenEl.textContent = `En croquis: ${refActivas} ref. · ${totalPtos} pto${totalPtos === 1 ? '' : 's'}.`;
            resumenEl.classList.add('is-active');
        } else {
            resumenEl.textContent = 'Sin puntos en el plano';
            resumenEl.classList.remove('is-active');
        }
    }
}

// =========================================================================
// MEMBRETE Y POBLADO DE LA PLANTILLA PDF (2 O 3 HOJAS)
// =========================================================================

function actualizarPDFHeaders() {
    const plantilla = document.getElementById('plantilla-pdf');
    if (!plantilla) return;

    const cfg = _obtenerProfConfigPdf();
    const q = id => plantilla.querySelector(`#${id}`);
    const setText = (id, val) => {
        const el = q(id);
        if (el) el.textContent = val;
    };

    ['', '-p2', '-p3'].forEach(suf => {
        const imgLogo = q(`pdf-img-logo${suf}`);
        const txtLogo = q(`pdf-text-logo${suf}`);

        if (imgLogo) {
            if (cfg.profLogo && cfg.profLogo.startsWith('data:image')) {
                imgLogo.src = cfg.profLogo;
                imgLogo.style.display = 'block';
            } else {
                imgLogo.removeAttribute('src');
                imgLogo.style.display = 'none';
            }
        }
        if (txtLogo) {
            txtLogo.textContent = cfg.profNombre.toUpperCase();
            txtLogo.style.display = 'block';
        }
        setText(`pdf-header-slogan${suf}`, cfg.profSlogan);

        const elContacto = q(`pdf-header-contacto${suf}`);
        if (elContacto) elContacto.innerHTML = cfg.htmlContacto;

        setText(`pdf-slogan${suf}`, cfg.profSlogan);
        setText(`pdf-tel-footer${suf}`, cfg.pieContacto);
        setText(`pdf-firma-prof-nombre${suf}`, cfg.profNombre.toUpperCase());
        setText(`pdf-firma-prof-mat${suf}`, cfg.profMatricula ? `Mat.: ${cfg.profMatricula}` : 'Firma y Sello');
    });
}

function _poblarPlanillaReplanteoOpcional(plantilla, cajas, tramos, aberturas) {
    const tbAb = plantilla.querySelector('#pdf-tbody-aberturas');
    if (tbAb) {
        if (!aberturas.length) {
            tbAb.innerHTML = `<tr><td colspan="5" style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:#64748b;">Sin aberturas cargadas.</td></tr>`;
        } else {
            tbAb.innerHTML = aberturas.map((ab, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const nom = (typeof ETIQUETAS_ABERTURA !== 'undefined' && ETIQUETAS_ABERTURA[ab.tipo]) || ab.tipo || 'Abertura';
                return `
                    <tr style="background:${bg};">
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;font-weight:700;">${_escHtmlPdf(nom)}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(ab.muro || ab.pared || 'SUR')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${(parseFloat(ab.offset) || 0).toFixed(2)} m</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${(parseFloat(ab.ancho) || 0.80).toFixed(2)} × ${(parseFloat(ab.alto) || 1.10).toFixed(2)} m</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${(parseFloat(ab.z) || 0).toFixed(2)} m</td>
                    </tr>`;
            }).join('');
        }
    }

    const tbPts = plantilla.querySelector('#pdf-tbody-puntos');
    if (tbPts) {
        if (!cajas.length) {
            tbPts.innerHTML = `<tr><td colspan="6" style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:#64748b;">Sin puntos ubicados.</td></tr>`;
        } else {
            tbPts.innerHTML = cajas.map((el, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const lbl = (typeof PRESETS_ELEMENTOS !== 'undefined' && PRESETS_ELEMENTOS[el.tipo]?.label) || el.tipo || '-';
                return `
                    <tr style="background:${bg};">
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;font-weight:800;">${_escHtmlPdf(el.tag || '-')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;">${_escHtmlPdf(lbl)}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(el.muro || 'TECHO')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">X:${(el.x || 0).toFixed(2)} · Y:${(el.y || 0).toFixed(2)} · Z:${(el.z ?? 0).toFixed(2)}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(el.circ || 'C1')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;">${_escHtmlPdf(el.nota || '-')}</td>
                    </tr>`;
            }).join('');
        }
    }

    const tbTr = plantilla.querySelector('#pdf-tbody-tramos');
    if (tbTr) {
        if (!tramos.length) {
            tbTr.innerHTML = `<tr><td colspan="6" style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:#64748b;">Sin tramos conectados.</td></tr>`;
        } else {
            tbTr.innerHTML = tramos.map((tr, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const a = cajas.find(e => e.id === tr.desde);
                const b = cajas.find(e => e.id === tr.hasta);
                const len = typeof calcularLongitudTramo25D === 'function' ? calcularLongitudTramo25D(tr) : 0;
                const tipoCano = (typeof TIPOS_CANO_LABEL !== 'undefined' && TIPOS_CANO_LABEL[tr.tipoCano]) || tr.tipoCano || 'Corrugado';
                const cond = typeof obtenerConductoresDeTramo === 'function'
                    ? obtenerConductoresDeTramo(tr)
                    : { f: 1, n: 1, r: 0, pe: 1 };
                const hilosTxt = [
                    cond.f ? `${cond.f}F` : '',
                    cond.n ? `${cond.n}N` : '',
                    cond.r ? `${cond.r}R` : '',
                    cond.pe ? `${cond.pe}PE` : ''
                ].filter(Boolean).join('+');
                const estadoTxt = [
                    tr.canoExistente ? 'Caño exist.' : '',
                    tr.cablesExistentes ? 'Cables exist.' : ''
                ].filter(Boolean).join(', ') || 'Nuevo';

                return `
                    <tr style="background:${bg};">
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;font-weight:700;">${_escHtmlPdf(a?.tag || '?')} → ${_escHtmlPdf(b?.tag || '?')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(tr.via || 'TECHO')}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;font-weight:700;">${len.toFixed(2)} m</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;">${_escHtmlPdf(tipoCano)}</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(hilosTxt)} (${_escHtmlPdf(tr.seccion || '2.5')} mm²)</td>
                        <td style="padding:4px 6px;border:1px solid #cbd5e1;text-align:center;">${_escHtmlPdf(estadoTxt)}</td>
                    </tr>`;
            }).join('');
        }
    }
}

function actualizarVistaPreviaPDF() {
    const plantilla = document.getElementById('plantilla-pdf');
    if (!plantilla) return;

    const q = id => plantilla.querySelector(`#${id}`);
    const setText = (id, val) => {
        const el = q(id);
        if (el) el.textContent = val;
    };

    const pag1 = q('pdf-pagina-1');
    const pag2 = q('pdf-pagina-2');
    if (pag1 && pag2 && pag1.contains(pag2)) {
        console.error('[Croquis] ERROR HTML CRÍTICO: #pdf-pagina-2 está anidado dentro de #pdf-pagina-1.');
    }

    // 1. Membretes, logos, contactos y firmas
    actualizarPDFHeaders();

    // 2. Datos del cliente y ambiente
    const cliNombre = (document.getElementById('cliNombre')?.value || '').trim() || 'Sin especificar';
    const cliDir = (document.getElementById('cliDireccion')?.value || '').trim() || '-';
    const cliProy = (document.getElementById('cliProyecto')?.value || '').trim() || '-';
    const telCli = (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual) ? telefonoClienteActual : '-';

    const ambNombre = (estadoCroquis.nombre || document.getElementById('ambNombre')?.value || 'Ambiente').trim();
    const ancho = parseFloat(estadoCroquis.ancho) || 3.50;
    const largo = parseFloat(estadoCroquis.largo) || 3.20;
    const alto = parseFloat(estadoCroquis.alto) || 2.60;
    const sup = (typeof calcularSuperficieAmbiente === 'function' ? calcularSuperficieAmbiente() : ancho * largo).toFixed(2);
    const fechaHoy = new Date().toLocaleDateString('es-AR');

    const resumenMedidas = estadoCroquis.forma === 'L'
        ? `${ambNombre} en L (${ancho.toFixed(2)} × ${largo.toFixed(2)} m)`
        : `${ambNombre} (${ancho.toFixed(2)} × ${largo.toFixed(2)} m)`;

    const detalleAmbiente = estadoCroquis.forma === 'L'
        ? `${ambNombre} [En L] — Total: ${ancho.toFixed(2)} × ${largo.toFixed(2)} m | Brazo: ${(estadoCroquis.anchoAla || 0).toFixed(2)} × ${(estadoCroquis.largoAla || 0).toFixed(2)} m (${sup} m²) • Altura Z: ${alto.toFixed(2)} m`
        : `${ambNombre} — ${ancho.toFixed(2)} m × ${largo.toFixed(2)} m (${sup} m²) • Altura Z: ${alto.toFixed(2)} m`;

    ['', '-p2', '-p3'].forEach(suf => {
        setText(`pdf-sub-ambiente${suf}`, resumenMedidas);
        setText(`pdf-fecha${suf}`, fechaHoy);
        setText(`pdf-cliente${suf}`, cliNombre);
        setText(`pdf-dir${suf}`, cliDir);
    });
    setText('pdf-cliente-tel', telCli);
    setText('pdf-proyecto-sector', cliProy);
    setText('pdf-proyecto', detalleAmbiente);
    setText('pdf-ambiente-p2', detalleAmbiente);
    setText('pdf-ambiente-p3', detalleAmbiente);

    // 3. Plano SVG limpio (sin selecciones ni tirador de curva)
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
            svgInsertado.setAttribute('preserveAspectRatio', 'xMidYMid meet');
            svgInsertado.style.width = 'auto';
            svgInsertado.style.height = '100%';
            svgInsertado.style.maxWidth = '100%';
            svgInsertado.style.maxHeight = '540px';
            svgInsertado.style.display = 'block';
            svgInsertado.style.margin = '0 auto';
        }
    }

    // 4. Cuadro de Referencias y Planilla de Replanteo opcional
    const cajas = Array.isArray(estadoCroquis.elementos) ? estadoCroquis.elementos : [];
    const cajasComputables = cajas.filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE');
    const tramos = Array.isArray(estadoCroquis.tramos) ? estadoCroquis.tramos : [];
    const aberturas = Array.isArray(estadoCroquis.aberturas) ? estadoCroquis.aberturas : [];

    actualizarCuadroReferenciasPDF(cajas, tramos, plantilla);
    _poblarPlanillaReplanteoOpcional(plantilla, cajas, tramos, aberturas);

    // 5. KPIs y Tabla de Cómputo de Materiales 2.5D
    const { items: itemsComputo, metrosCanoTexto } = _obtenerItemsYResumenComputoPdf();
    const despPct = _normalizarPorcentajeDespPdf();

    setText('pdf-kpi-cajas', String(cajasComputables.length));
    setText('pdf-kpi-tramos', String(tramos.length));
    setText('pdf-kpi-cano', metrosCanoTexto);
    setText('pdf-kpi-desp', `+${despPct}%`);

    const tbody = q('pdf-tbody-computo');
    if (tbody) {
        if (pag2 && !pag2.contains(tbody) && !q('pdf-pagina-3')?.contains(tbody)) {
            console.error('[Croquis] ERROR HTML CRÍTICO: #pdf-tbody-computo está fuera de #pdf-pagina-2 / #pdf-pagina-3.');
        }

        if (!itemsComputo.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding:10px;border:1px solid #cbd5e1;text-align:center;color:#64748b;background:#ffffff;">
                        Sin materiales calculados. Agregá cajas y tramos de cañería en el plano.
                    </td>
                </tr>`;
        } else {
            tbody.innerHTML = itemsComputo.map((it, idx) => {
                const bg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
                const rubro = _escHtmlPdf(it.rubro || it.categoria || 'Material');
                const desc = _escHtmlPdf(it.desc || it.descripcion || it.material || '-');
                const cant = _escHtmlPdf(it.cant ?? it.cantidad ?? it.neto ?? 0);
                const unid = _escHtmlPdf(it.unid || it.unidad || it.unidadMateriales || 'UNID');
                return `
                    <tr style="background:${bg};">
                        <td style="padding:5px 8px;border:1px solid #cbd5e1;font-weight:700;color:#334155;font-size:10px;line-height:1.3;">${rubro}</td>
                        <td style="padding:5px 8px;border:1px solid #cbd5e1;color:#0f172a;font-size:10px;line-height:1.3;">${desc}</td>
                        <td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;font-weight:800;color:#0f172a;font-size:10px;line-height:1.3;">${cant}</td>
                        <td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;color:#475569;font-size:10px;line-height:1.3;">${unid}</td>
                    </tr>`;
            }).join('');
        }
    }

    // 6. Notas técnicas conforme AEA 90364-7-770 / 771 e IEC 60617
    const obsTexto = (document.getElementById('obsGenerales')?.value || '').trim();
    const notaDefaultP1 = 'Cotas en metros desde ejes interiores. Alturas de referencia NPT (verificar según local y normativa): interruptores centro 0,90–1,30 m (rec. 1,10 m; ≤0,15 m del marco, AEA 90364-7-771, 771.8.6.1); tomacorrientes arista inf. 0,20–0,30 m (AEA 770, 770.7.2) o ≥0,15 m (AEA 771, 771.8.6.2); apliques s/proyecto. Cuartos de baño según AEA 90364-7-701. Cómputo detallado en lámina siguiente.';
    const notaDefaultP2 = 'Cotas en metros desde ejes interiores. Conductores IRAM NM 247-3, tomacorrientes 2P+T IRAM 2071 (con pantalla de protección hasta 0,90 m NPT en viviendas BA2) y canalizaciones según AEA 90364-7-770 / 771. Verificar llegada del conductor PE a bocas y cajas (AEA 90364-5-54). Simbología IEC 60617 y vías detalladas en Pág. 1.';

    setText('pdf-notas-p1', obsTexto || notaDefaultP1);
    setText('pdf-notas-texto', obsTexto || notaDefaultP2);
}

// =========================================================================
// VISTA PREVIA A4 MÓVIL / DESKTOP (CLON SEGURO CON REESCRITURA DE url(#...))
// =========================================================================

function aplicarEscalaVistaPrevia(escala) {
    const clamped = Math.max(0.32, Math.min(1.6, Number(escala) || 1));
    _setEscalaPreviewGlobal(clamped);

    const cont = document.getElementById('contenedorVistaPreviaMobile');
    const clon = document.getElementById('plantilla-pdf-preview-clon');
    const sizer = cont?.querySelector('.croq-preview-sizer');

    if (cont) {
        cont.style.transform = 'none';
    }
    if (!clon) return;

    clon.style.transformOrigin = 'top left';
    clon.style.transform = `scale(${clamped})`;

    if (sizer) {
        const rawW = 794;
        const rawH = Math.max(clon.scrollHeight || 1122, 1122);
        sizer.style.width = `${Math.ceil(rawW * clamped)}px`;
        sizer.style.height = `${Math.ceil(rawH * clamped)}px`;
    }

    const txtZoom = document.getElementById('txtZoomPreview') || document.getElementById('txtZoomVistaPrevia');
    if (txtZoom) txtZoom.textContent = `${Math.round(clamped * 100)}%`;
}

function ajustarZoomVistaPrevia(delta) {
    aplicarEscalaVistaPrevia(_getEscalaPreviewGlobal() + delta);
}

function cambiarZoomPreview(delta) {
    ajustarZoomVistaPrevia(delta);
}

function resetZoomVistaPrevia() {
    const area = document.getElementById('areaScrollVistaPrevia') || document.getElementById('contenedorVistaPreviaMobile');
    const anchoDisp = area ? Math.max(280, area.clientWidth - 24) : Math.max(280, window.innerWidth - 24);
    aplicarEscalaVistaPrevia(Math.min(1, anchoDisp / 794));
}

function _prefijarIdsYReferenciasSvg(root, prefijo = 'prev-') {
    const mapa = new Map();
    root.querySelectorAll('[id]').forEach(el => {
        const oldId = el.getAttribute('id');
        if (!oldId) return;
        const newId = `${prefijo}${oldId}`;
        mapa.set(oldId, newId);
        el.setAttribute('id', newId);
    });

    const attrsUrl = ['style', 'clip-path', 'mask', 'fill', 'stroke', 'filter', 'marker-start', 'marker-mid', 'marker-end'];
    const reescribirUrl = val => val.replace(/url\(\s*#([^)'"\s]+)\s*\)/g, (m, id) => {
        return mapa.has(id) ? `url(#${mapa.get(id)})` : m;
    });

    const nodos = [root, ...root.querySelectorAll('*')];
    nodos.forEach(n => {
        attrsUrl.forEach(attr => {
            const v = n.getAttribute(attr);
            if (v && v.includes('url(#')) {
                n.setAttribute(attr, reescribirUrl(v));
            }
        });
        ['href', 'xlink:href'].forEach(attr => {
            const v = n.getAttribute(attr);
            if (v && v.startsWith('#')) {
                const key = v.slice(1);
                if (mapa.has(key)) n.setAttribute(attr, `#${mapa.get(key)}`);
            }
        });
    });
}

function abrirVistaPreviaMobile() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    const modal = document.getElementById('modalVistaPrevia');
    const cont = document.getElementById('contenedorVistaPreviaMobile');
    const plantilla = document.getElementById('plantilla-pdf');
    if (!modal || !cont || !plantilla) return;

    // Blindaje Portal: asegurar hijo directo de document.body
    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }

    actualizarVistaPreviaPDF();

    // Clon limpio para no alterar la plantilla real de exportación
    const clon = plantilla.cloneNode(true);
    clon.id = 'plantilla-pdf-preview-clon';
    clon.classList.remove('oculto');
    clon.style.cssText = 'display:flex;flex-direction:column;gap:18px;width:794px;height:auto;max-height:none;overflow:visible;background:transparent;';

    _prefijarIdsYReferenciasSvg(clon, 'prev-');

    const paginas = clon.querySelectorAll('.croq-pdf-page, [id^="prev-pdf-pagina-"]');
    paginas.forEach(p => {
        p.style.display = 'flex';
        p.style.flexDirection = 'column';
        p.style.width = '794px';
        p.style.height = 'auto';
        p.style.minHeight = '1122px';
        p.style.maxHeight = 'none';
        p.style.overflow = 'visible';
        p.style.background = '#ffffff';
        p.style.boxShadow = '0 10px 28px rgba(0,0,0,0.28)';
        p.style.borderRadius = '2px';
    });

    cont.innerHTML = '';
    const sizer = document.createElement('div');
    sizer.className = 'croq-preview-sizer';
    sizer.style.cssText = 'position:relative;margin:0 auto 24px auto;overflow:visible;';
    sizer.appendChild(clon);
    cont.appendChild(sizer);

    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
        resetZoomVistaPrevia();
        requestAnimationFrame(() => aplicarEscalaVistaPrevia(_getEscalaPreviewGlobal()));
    });

    if (!_resizePreviewReady) {
        _resizePreviewReady = true;
        window.addEventListener('resize', () => {
            const m = document.getElementById('modalVistaPrevia');
            if (m && !m.classList.contains('oculto')) {
                resetZoomVistaPrevia();
            }
        });
    }
}

function cerrarVistaPrevia() {
    const modal = document.getElementById('modalVistaPrevia');
    const cont = document.getElementById('contenedorVistaPreviaMobile');
    if (cont) cont.innerHTML = '';
    if (modal) modal.classList.add('oculto');
    _desbloquearScrollSiNoHayModales();
}

// =========================================================================
// RASTERIZACIÓN SVG -> PNG 3× Y EXPORTACIÓN PDF BLINDADA
// =========================================================================

async function esperarPintadoPDF() {
    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch (_) {}
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

async function convertirSvgCroquisAImagen(targetContainer) {
    const cont = targetContainer || document.getElementById('pdf-svg-container');
    if (!cont) return () => {};
    const svgEl = cont.querySelector('svg');
    if (!svgEl) return () => {};

    const htmlOriginal = cont.innerHTML;
    try {
        const vb = _obtenerViewBoxSvgPdf(svgEl);
        const ratio = vb.w / vb.h;
        const rect = cont.getBoundingClientRect();

        const maxW = rect.width > 120 ? Math.min(730, rect.width - 8) : 680;
        const maxH = rect.height > 120 ? Math.max(240, Math.min(540, rect.height - 8)) : 520;

        let renderW = maxW;
        let renderH = renderW / ratio;
        if (renderH > maxH) {
            renderH = maxH;
            renderW = renderH * ratio;
        }
        renderW = Math.max(120, Math.round(renderW));
        renderH = Math.max(120, Math.round(renderH));

        const clonSvg = svgEl.cloneNode(true);
        clonSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clonSvg.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        clonSvg.setAttribute('width', String(vb.w));
        clonSvg.setAttribute('height', String(vb.h));
        clonSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

        let xml = new XMLSerializer().serializeToString(clonSvg);
        xml = _sanitizarEntidadesXml(xml);

        const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
        const img = new Image();
        img.src = dataUri;

        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error('No se pudo cargar el SVG como Data URI'));
        });
        if (typeof img.decode === 'function') {
            try { await img.decode(); } catch (_) {}
        }

        const scale = 3;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(renderW * scale));
        canvas.height = Math.max(1, Math.round(renderH * scale));

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const pngData = canvas.toDataURL('image/png');
        cont.innerHTML = `<img src="${pngData}" alt="Plano Croquis" style="width:${renderW}px;height:${renderH}px;display:block;margin:0 auto;">`;
    } catch (err) {
        console.warn('[Croquis] Falló rasterización SVG -> PNG, se conserva SVG vectorial:', err);
        cont.innerHTML = htmlOriginal;
    }

    return () => {
        cont.innerHTML = htmlOriginal;
    };
}

function generarPDF() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
    }

    const modal = document.getElementById('modalDescargarPDF');
    if (!modal) return;

    // Blindaje Portal: asegurar hijo directo de document.body
    if (modal.parentElement !== document.body) {
        document.body.appendChild(modal);
    }

    actualizarVistaPreviaPDF();

    const amb = (estadoCroquis.nombre || 'Ambiente')
        .trim()
        .replace(/[^\wáéíóúÁÉÍÓÚñÑ-]+/g, '_')
        .slice(0, 28);
    const cli = (document.getElementById('cliNombre')?.value || 'Cliente')
        .trim()
        .replace(/[^\wáéíóúÁÉÍÓÚñÑ-]+/g, '_')
        .slice(0, 24);
    const uniqueSuffix = Math.floor(Math.random() * 9000) + 1000;

    const inpNombre = document.getElementById('nombreArchivoPDF');
    if (inpNombre) {
        inpNombre.value = `Croquis_${amb}_${cli}_${uniqueSuffix}`;
    }

    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';
}

function cerrarModalPDF() {
    const modal = document.getElementById('modalDescargarPDF');
    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = false;
        btn.innerHTML = 'Descargar';
    }
    if (modal) modal.classList.add('oculto');
    _desbloquearScrollSiNoHayModales();
}

function _recolectarPaginasPdf(plantilla) {
    const porId = [
        plantilla.querySelector('#pdf-pagina-1'),
        plantilla.querySelector('#pdf-pagina-2'),
        plantilla.querySelector('#pdf-pagina-3')
    ].filter(Boolean);

    if (porId.length) {
        for (let i = 1; i < porId.length; i++) {
            const prev = porId[i - 1];
            const curr = porId[i];
            if (prev.contains(curr) && prev.parentNode) {
                console.warn(`[Croquis] Autocurando hoja anidada: #${curr.id} extraída de #${prev.id}.`);
                prev.parentNode.insertBefore(curr, prev.nextSibling);
            }
        }
        return porId;
    }

    const porClase = Array.from(plantilla.querySelectorAll('.croq-pdf-page'));
    return porClase.length ? porClase : [plantilla];
}

function _agregarCanvasSlicingA4(pdfDoc, canvas) {
    if (!canvas || canvas.width < 2 || canvas.height < 2) return;
    const pageWmm = 210;
    const pageHmm = 297;
    const sliceHpx = Math.max(100, Math.round(canvas.width * (pageHmm / pageWmm)));

    let offsetY = 0;
    while (offsetY < canvas.height - 8) {
        const chunkH = Math.min(sliceHpx, canvas.height - offsetY);
        const tmp = document.createElement('canvas');
        tmp.width = canvas.width;
        tmp.height = chunkH;
        const ctx = tmp.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tmp.width, tmp.height);
        ctx.drawImage(canvas, 0, offsetY, canvas.width, chunkH, 0, 0, canvas.width, chunkH);

        const imgData = tmp.toDataURL('image/jpeg', 0.95);
        const renderHmm = (chunkH / canvas.width) * pageWmm;

        pdfDoc.addPage();
        pdfDoc.addImage(imgData, 'JPEG', 0, 0, pageWmm, Math.min(pageHmm, renderHmm));
        offsetY += sliceHpx;
    }
}

async function ejecutarDescargaPDF() {
    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Generando...';
    }

    if (typeof html2pdf !== 'function') {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }
        mostrarAlertaCorp('Librería no disponible', 'No se cargó el motor PDF (html2pdf). Revisá tu conexión y recargá la app.');
        return;
    }

    const plantilla = document.getElementById('plantilla-pdf');
    if (!plantilla) {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }
        mostrarAlertaCorp('Plantilla faltante', 'No se encontró #plantilla-pdf en la página.');
        return;
    }

    actualizarVistaPreviaPDF();

    const padreOriginal = plantilla.parentNode;
    const hermanoOriginal = plantilla.nextSibling;
    const estiloOriginalPlantilla = plantilla.getAttribute('style') || '';
    const teniaOculto = plantilla.classList.contains('oculto');
    const paginas = _recolectarPaginasPdf(plantilla);
    const estilosOriginalesPaginas = paginas.map(p => p.getAttribute('style') || '');
    const marcaAgua = document.getElementById('marcaAguaPDF');
    const dispMarcaOriginal = marcaAgua ? marcaAgua.style.display : '';

    let restaurarSvg = () => {};
    let movidoAlBody = false;

    try {
        if (marcaAgua) marcaAgua.style.display = 'none';

        document.body.appendChild(plantilla);
        movidoAlBody = true;
        plantilla.classList.remove('oculto');
        plantilla.style.cssText = 'position:fixed;left:0;top:0;width:794px;height:auto;max-height:none;overflow:visible;background:#ffffff;z-index:1;pointer-events:none;display:block;opacity:1;visibility:visible;transform:none;';

        const svgCont = plantilla.querySelector('#pdf-svg-container');
        if (svgCont) {
            await esperarPintadoPDF();
            restaurarSvg = await convertirSvgCroquisAImagen(svgCont);
        }

        const inputNombre = document.getElementById('nombreArchivoPDF');
        const nombreFinal = (inputNombre?.value || '').trim().replace(/[\\/:*?"<>|]+/g, '_') || 'Croquis_Electrico';

        const filtrarIgnorados = el => {
            if (!el) return false;
            if (el.id === 'marcaAguaPDF') return true;
            if (el.tagName === 'IMG') {
                const src = el.getAttribute('src') || '';
                if (!src || (!src.startsWith('data:image') && !src.startsWith('http'))) return true;
            }
            return false;
        };

        const crearOpcionesCaptura = (altoPx) => ({
            margin: 0,
            filename: `${nombreFinal}.pdf`,
            image: { type: 'jpeg', quality: 0.95 },
            html2canvas: {
                scale: 2,
                useCORS: false,
                allowTaint: false,
                backgroundColor: '#ffffff',
                logging: false,
                scrollX: 0,
                scrollY: 0,
                x: 0,
                y: 0,
                width: 794,
                windowWidth: 794,
                height: altoPx,
                ignoreElements: filtrarIgnorados,
                onclone: clonedDoc => {
                    const clonedRoot = clonedDoc.getElementById('plantilla-pdf');
                    if (clonedRoot) {
                        clonedRoot.style.position = 'static';
                        clonedRoot.style.left = '0';
                        clonedRoot.style.top = '0';
                        clonedRoot.style.margin = '0';
                        clonedRoot.style.transform = 'none';
                        clonedRoot.style.opacity = '1';
                        clonedRoot.style.visibility = 'visible';
                    }
                    clonedDoc.body.style.margin = '0';
                    clonedDoc.body.style.padding = '0';
                    clonedDoc.body.style.background = '#ffffff';
                }
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true }
        });

        let pdfDoc = null;

        for (let i = 0; i < paginas.length; i++) {
            const pag = paginas[i];
            paginas.forEach((otra, idx) => {
                otra.style.display = idx === i ? 'flex' : 'none';
            });

            pag.style.flexDirection = 'column';
            pag.style.width = '794px';
            pag.style.height = 'auto';
            pag.style.minHeight = '1122px';
            pag.style.maxHeight = 'none';
            pag.style.overflow = 'visible';
            pag.style.background = '#ffffff';
            pag.style.margin = '0';
            pag.style.boxSizing = 'border-box';

            await esperarPintadoPDF();

            const altoReal = Math.max(
                1122,
                Math.ceil(pag.scrollHeight || 0),
                Math.ceil(pag.getBoundingClientRect().height || 0)
            );
            const esHoja1Fija = i === 0 && altoReal <= 1130;
            const altoCaptura = esHoja1Fija ? 1122 : altoReal;

            if (i === 0) {
                pdfDoc = await html2pdf()
                    .set(crearOpcionesCaptura(altoCaptura))
                    .from(pag)
                    .toPdf()
                    .get('pdf');

                if (esHoja1Fija && pdfDoc) {
                    const total = pdfDoc.internal.getNumberOfPages();
                    for (let p = total; p > 1; p--) {
                        pdfDoc.deletePage(p);
                    }
                }
            } else {
                const canvasPag = await html2pdf()
                    .set(crearOpcionesCaptura(altoCaptura))
                    .from(pag)
                    .toCanvas()
                    .get('canvas');

                _agregarCanvasSlicingA4(pdfDoc, canvasPag);
            }
        }

        if (!pdfDoc) {
            throw new Error('No se pudo inicializar el documento PDF.');
        }

        pdfDoc.save(`${nombreFinal}.pdf`);
        cerrarModalPDF();
        mostrarToast('Éxito', 'Croquis Eléctrico PDF generado.');

        if (typeof permiteGuardarNube !== 'undefined' && permiteGuardarNube && typeof guardarBorradorFirebase === 'function') {
            try {
                await _esperarPromesaConTimeout(Promise.resolve(guardarBorradorFirebase(false, true)), 8000);
            } catch (errNube) {
                console.warn('[Croquis] Respaldo automático omitido/lento:', errNube);
            }
        }
    } catch (error) {
        console.error('[Croquis] Error generando PDF:', error);
        mostrarAlertaCorp('Error al Exportar', `No se pudo generar el PDF (${error?.message || 'error interno'}).`);
    } finally {
        try { restaurarSvg(); } catch (_) {}

        paginas.forEach((p, idx) => {
            p.setAttribute('style', estilosOriginalesPaginas[idx]);
        });
        plantilla.setAttribute('style', estiloOriginalPlantilla);
        if (teniaOculto) plantilla.classList.add('oculto');

        if (movidoAlBody && padreOriginal) {
            if (hermanoOriginal && hermanoOriginal.parentNode === padreOriginal) {
                padreOriginal.insertBefore(plantilla, hermanoOriginal);
            } else {
                padreOriginal.appendChild(plantilla);
            }
        }

        if (marcaAgua) marcaAgua.style.display = dispMarcaOriginal;

        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }

        const modalPrev = document.getElementById('modalVistaPrevia');
        if (modalPrev && !modalPrev.classList.contains('oculto')) {
            aplicarEscalaVistaPrevia(_getEscalaPreviewGlobal());
        }
    }
}

// =========================================================================
// WHATSAPP (COMPATIBLE CON #modalWhatsApp DE index.html Y global.js)
// =========================================================================

function _construirTextoResumenWhatsAppPdf() {
    const cli = (document.getElementById('cliNombre')?.value || '').trim() || 'Cliente';
    const amb = (estadoCroquis.nombre || 'Ambiente').trim();
    const W = (parseFloat(estadoCroquis.ancho) || 3.5).toFixed(2);
    const L = (parseFloat(estadoCroquis.largo) || 3.2).toFixed(2);
    const H = (parseFloat(estadoCroquis.alto) || 2.6).toFixed(2);
    const sup = (typeof calcularSuperficieAmbiente === 'function' ? calcularSuperficieAmbiente() : 0).toFixed(2);

    const cajas = (estadoCroquis.elementos || []).filter(e => e.tipo !== 'CODO_CANERIA' && e.tipo !== 'ALIM_AMBIENTE');
    const tramos = estadoCroquis.tramos || [];
    const { items, metrosCanoTexto } = _obtenerItemsYResumenComputoPdf();
    const desp = _normalizarPorcentajeDespPdf();

    const lineas = [
        `*CROQUIS ELÉCTRICO 2.5D — ${amb.toUpperCase()}*`,
        `Cliente: ${cli}`,
        `Medidas: ${W} × ${L} m${estadoCroquis.forma === 'L' ? ' (en L)' : ''} | H: ${H} m (${sup} m²)`,
        `Puntos: ${cajas.length} cajas | ${tramos.length} tramos | Caño total: ${metrosCanoTexto} (+${desp}%)`,
        ''
    ];

    if (items.length) {
        lineas.push('*Materiales estimados:*');
        items.slice(0, 18).forEach(it => {
            const desc = it.desc || it.descripcion || it.material || '-';
            const cant = it.cant ?? it.cantidad ?? 0;
            const unid = it.unid || it.unidad || 'UNID';
            lineas.push(`• ${desc}: ${cant} ${unid}`);
        });
        if (items.length > 18) {
            lineas.push(`... (+${items.length - 18} ítems más en el PDF)`);
        }
    }

    return lineas.join('\n');
}

function prepararEnvioWhatsApp() {
    const texto = _construirTextoResumenWhatsAppPdf();
    const telGuardado = (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual)
        ? String(telefonoClienteActual).trim()
        : '';

    window._ultimoMensajeWspCroquis = texto;

    if (typeof abrirModalWspGlobal === 'function') {
        abrirModalWspGlobal(telGuardado || null, texto);
        const modal = document.getElementById('modalWhatsApp');
        if (modal && modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        return;
    }

    const modal = document.getElementById('modalWhatsApp');
    if (modal) {
        if (modal.parentElement !== document.body) {
            document.body.appendChild(modal);
        }
        const btnGuardado = document.getElementById('btnWspGuardado');
        if (btnGuardado) {
            btnGuardado.style.display = telGuardado ? 'flex' : 'none';
        }
        const inpManual = document.getElementById('inputWspManual');
        if (inpManual && !inpManual.value && telGuardado) {
            inpManual.value = telGuardado.replace(/\D/g, '');
        }
        modal.classList.remove('oculto');
        document.body.style.overflow = 'hidden';
        return;
    }

    const tel = telGuardado.replace(/\D/g, '');
    const url = tel
        ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
}

function cerrarModalWhatsApp() {
    if (typeof cerrarModalWspGlobal === 'function') {
        cerrarModalWspGlobal();
    } else {
        const modal = document.getElementById('modalWhatsApp');
        if (modal) modal.classList.add('oculto');
    }
    _desbloquearScrollSiNoHayModales();
}

function ejecutarEnvioWhatsApp() {
    const texto = window._ultimoMensajeWspCroquis || _construirTextoResumenWhatsAppPdf();
    const telInp = document.getElementById('inputWspManual')?.value || '';
    const telRaw = telInp || (typeof telefonoClienteActual !== 'undefined' ? telefonoClienteActual : '');
    const tel = String(telRaw || '').replace(/\D/g, '');

    const url = tel
        ? `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
        : `https://wa.me/?text=${encodeURIComponent(texto)}`;
    cerrarModalWhatsApp();
    window.open(url, '_blank', 'noopener,noreferrer');
}

// =========================================================================
// PUENTE DE EXPORTACIÓN HACIA MATERIALES (CLAVE REAL: villaser_computo_croquis)
// =========================================================================

function exportarComputoAMateriales() {
    const { items } = _obtenerItemsYResumenComputoPdf();
    if (!items.length) {
        mostrarAlertaCorp('Sin materiales', 'Agregá cajas y tramos de cañería en el croquis antes de exportar a Materiales.');
        return;
    }

    const cliNombre = (document.getElementById('cliNombre')?.value || '').trim();
    const cliDireccion = (document.getElementById('cliDireccion')?.value || '').trim();
    const cliProyecto = (document.getElementById('cliProyecto')?.value || '').trim();
    const ambienteNombre = (estadoCroquis.nombre || document.getElementById('ambNombre')?.value || 'Ambiente').trim();
    const desperdicio = _normalizarPorcentajeDespPdf();
    const telefono = (typeof telefonoClienteActual !== 'undefined' && telefonoClienteActual)
        ? String(telefonoClienteActual).trim()
        : '';
    const desdeAgenda = (() => {
        try {
            return typeof clienteDesdeAgenda !== 'undefined' && Boolean(clienteDesdeAgenda);
        } catch (_) {
            return false;
        }
    })();
    const permiteNube = (() => {
        try {
            return typeof permiteGuardarNube !== 'undefined' && Boolean(permiteGuardarNube);
        } catch (_) {
            return false;
        }
    })();

    if (typeof guardarEstadoLocal === 'function') {
        guardarEstadoLocal(false);
    }

    const paquete = {
        origen: 'croquis',
        retornoUrl: '../croquis/index.html?from=materiales',
        timestamp: Date.now(),
        cliNombre,
        cliDireccion,
        cliProyecto: cliProyecto || `Instalación ${ambienteNombre}`,
        telefonoClienteActual: telefono,
        clienteDesdeAgenda: desdeAgenda,
        permiteGuardarNube: permiteNube,
        ambienteNombre,
        desperdicio,
        items: items.map((it, idx) => ({
            id: it.id || (Date.now() + idx),
            rubro: String(it.rubro || it.categoria || 'Croquis').trim(),
            material: String(it.material || it.desc || it.descripcion || '').trim(),
            cantidad: Number(it.cantidad ?? it.cant ?? it.neto ?? 1),
            unidad: String(it.unidad || it.unid || it.unidadMateriales || 'UNID').trim(),
            nota: String(it.nota || `${it.rubro || 'Croquis'} • ${ambienteNombre}`).trim()
        }))
    };

    try {
        localStorage.setItem('villaser_computo_croquis', JSON.stringify(paquete));
        mostrarToast('Exportando a Materiales', `${paquete.items.length} ítems listos para editar.`);
        setTimeout(() => {
            window.location.href = '../materiales/index.html?from=croquis';
        }, 450);
    } catch (err) {
        console.error('[Croquis] Error exportando a Materiales:', err);
        mostrarAlertaCorp('Error al exportar', 'No se pudo guardar el paquete en memoria local (almacenamiento lleno o bloqueado).');
    }
}
