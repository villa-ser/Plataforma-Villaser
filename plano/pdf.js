/* ==========================================================================
   VILLASER GESTIÓN - RENDERIZACIÓN Y EXPORTACIÓN PDF (HORIZONTAL / VERTICAL)
   Lámina Técnica A4 con Rótulo Corporativo, Referencias IRAM y Cómputo 2.5D
   ========================================================================== */

const pdfPlanoUI = {
    orientacion: 'landscape', // 'landscape' (Horizontal) | 'portrait' (Vertical)
    titulo: '',
    subtitulo: 'Planta de Arquitectura e Instalación Eléctrica • Reglamentación AEA 90364',
    incluirReferencias: true,
    incluirComputo: true,
    mostrarGrilla: false
};

document.addEventListener('DOMContentLoaded', () => {
    inyectarModalPdfPlano();
    window.addEventListener('resize', () => {
        const modal = document.getElementById('modalExportarPdfPlano');
        if (modal && !modal.classList.contains('oculto')) {
            actualizarVistaPreviaPdfPlano();
        }
    });
});

function inyectarModalPdfPlano() {
    if (document.getElementById('modalExportarPdfPlano')) return;

    const div = document.createElement('div');
    div.innerHTML = `
        <div id="modalExportarPdfPlano" class="modal-overlay oculto gpu-accel" style="z-index: 10020;" onclick="if(event.target === this) cerrarModalPdfPlano()">
            <div class="corp-modal-card plano-pdf-modal-shell">
                <div class="plano-pdf-modal-header">
                    <h3 style="margin:0; font-size:1rem;">
                        <i class="fa-solid fa-file-pdf" style="color:#ef4444;"></i> Exportar Lámina Técnica en PDF
                    </h3>
                    <button type="button" class="corp-btn-icon" onclick="cerrarModalPdfPlano()">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="plano-pdf-modal-body">
                    <!-- Panel izquierdo de configuración -->
                    <div class="plano-pdf-controls">
                        <div>
                            <label class="cad-prop-label">Orientación de Hoja A4</label>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:4px;">
                                <button type="button" id="btnPdfOrientHorizontal" class="corp-btn-small primary-action" onclick="cambiarOrientacionPdfPlano('landscape')">
                                    <i class="fa-solid fa-image"></i> Horizontal
                                </button>
                                <button type="button" id="btnPdfOrientVertical" class="corp-btn-small" onclick="cambiarOrientacionPdfPlano('portrait')">
                                    <i class="fa-solid fa-file-lines"></i> Vertical
                                </button>
                            </div>
                        </div>

                        <div>
                            <label class="cad-prop-label">Título del Plano / Lámina</label>
                            <input type="text" id="pdfPlanoTituloInput" class="cad-input-mini" oninput="pdfPlanoUI.titulo = this.value; actualizarVistaPreviaPdfPlano();">
                        </div>

                        <div>
                            <label class="cad-prop-label">Subtítulo / Descripción Técnica</label>
                            <input type="text" id="pdfPlanoSubtituloInput" class="cad-input-mini" oninput="pdfPlanoUI.subtitulo = this.value; actualizarVistaPreviaPdfPlano();">
                        </div>

                        <div>
                            <label class="cad-prop-label">Nombre del Archivo PDF</label>
                            <input type="text" id="pdfPlanoNombreArchivo" class="cad-input-mini">
                        </div>

                        <div class="cad-prop-card" style="padding:8px;">
                            <div class="cad-section-title" style="margin-bottom:4px;">Contenido de la Lámina</div>
                            <label class="cad-layer-check">
                                <input type="checkbox" id="chkPdfReferencias" checked onchange="pdfPlanoUI.incluirReferencias = this.checked; actualizarVistaPreviaPdfPlano();">
                                <span>Cuadro de Referencias y Circuitos</span>
                            </label>
                            <label class="cad-layer-check">
                                <input type="checkbox" id="chkPdfComputo" checked onchange="pdfPlanoUI.incluirComputo = this.checked; actualizarVistaPreviaPdfPlano();">
                                <span>Hoja 2: Planilla de Materiales 2.5D</span>
                            </label>
                            <label class="cad-layer-check" style="margin-bottom:0;">
                                <input type="checkbox" id="chkPdfGrilla" onchange="pdfPlanoUI.mostrarGrilla = this.checked; actualizarVistaPreviaPdfPlano();">
                                <span>Incluir grilla métrica tenue</span>
                            </label>
                        </div>

                        <div style="margin-top:auto; display:flex; flex-direction:column; gap:7px;">
                            <button type="button" id="btnDescargarPdfPlanoFinal" class="corp-btn primary-action" style="width:100%;" onclick="ejecutarDescargaPdfPlano()">
                                <i class="fa-solid fa-download"></i> Descargar PDF A4
                            </button>
                            <button type="button" class="corp-btn" style="width:100%;" onclick="cerrarModalPdfPlano()">
                                Cancelar
                            </button>
                        </div>
                    </div>

                    <!-- Panel derecho de vista previa en vivo -->
                    <div class="plano-pdf-preview-stage" id="planoPdfPreviewStage">
                        <div id="contenedorLaminasPdfPlano"></div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(div);
}

function abrirModalExportarPdfPlano() {
    const sinElementos = (estadoPlano.muros || []).length === 0 &&
        (estadoPlano.ambientes || []).length === 0 &&
        !estadoPlano.terreno?.activo &&
        (estadoPlano.elementosElectricos || []).length === 0;

    if (sinElementos) {
        notificarCad('Plano vacío', 'Dibujá al menos un ambiente, muro, terreno o símbolo antes de exportar a PDF.');
        return;
    }

    inyectarModalPdfPlano();

    pdfPlanoUI.titulo = estadoPlano.nombre || 'Plano de Vivienda';
    document.getElementById('pdfPlanoTituloInput').value = pdfPlanoUI.titulo;
    document.getElementById('pdfPlanoSubtituloInput').value = pdfPlanoUI.subtitulo;

    const cliRaw = (estadoPlano.cliente?.nombre || estadoPlano.nombre || 'Plano_CAD')
        .trim()
        .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_-]+/g, '_');
    const sufijo = Math.floor(1000 + Math.random() * 9000);
    document.getElementById('pdfPlanoNombreArchivo').value = `${cliRaw}_Plano_${sufijo}`;

    document.getElementById('modalExportarPdfPlano').classList.remove('oculto');
    actualizarVistaPreviaPdfPlano();
}

function cerrarModalPdfPlano() {
    document.getElementById('modalExportarPdfPlano')?.classList.add('oculto');
}

function cambiarOrientacionPdfPlano(orient) {
    pdfPlanoUI.orientacion = orient;
    document.getElementById('btnPdfOrientHorizontal')?.classList.toggle('primary-action', orient === 'landscape');
    document.getElementById('btnPdfOrientVertical')?.classList.toggle('primary-action', orient === 'portrait');
    actualizarVistaPreviaPdfPlano();
}

function calcularBoundingBoxPlanoCompleto() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    const expandir = (x, y, margen = 0) => {
        if (typeof x !== 'number' || typeof y !== 'number' || isNaN(x) || isNaN(y)) return;
        minX = Math.min(minX, x - margen);
        minY = Math.min(minY, y - margen);
        maxX = Math.max(maxX, x + margen);
        maxY = Math.max(maxY, y + margen);
    };

    if (estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        expandir(t.x, t.y, 0.35);
        expandir(t.x + t.ancho, t.y + t.largo, 0.35);
    }

    (estadoPlano.ambientes || []).forEach(a => {
        expandir(a.x, a.y, 0.25);
        expandir(a.x + a.ancho, a.y + a.largo, 0.25);
        const cx = a.x + a.ancho / 2 + (a.labelOffsetX || 0);
        const cy = a.y + a.largo / 2 + (a.labelOffsetY || 0);
        expandir(cx, cy, 0.8);
    });

    (estadoPlano.muros || []).forEach(m => {
        const esp = (m.espesor || 0.15) / 2 + 0.15;
        expandir(m.x1, m.y1, esp);
        expandir(m.x2, m.y2, esp);
    });

    (estadoPlano.cotas || []).forEach(ct => {
        const off = Math.abs(ct.offset || 0.35) + 0.45;
        expandir(ct.x1, ct.y1, off);
        expandir(ct.x2, ct.y2, off);
    });

    (estadoPlano.elementosElectricos || []).forEach(el => {
        expandir(el.x, el.y, 0.45);
        expandir(el.x + (el.labelOffsetX || 0), el.y + (el.labelOffsetY || 0), 0.55);
    });

    (estadoPlano.tramosElectricos || []).forEach(tr => {
        const elA = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.origenId);
        const elB = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.destinoId);
        if (elA && elB) {
            const dist = Math.hypot(elB.x - elA.x, elB.y - elA.y);
            const margenCurva = Math.max(0.55, dist * 0.22);
            const mx = (elA.x + elB.x) / 2 + (tr.labelOffsetX || 0);
            const my = (elA.y + elB.y) / 2 + (tr.labelOffsetY || 0);
            expandir(mx, my, margenCurva);
        }
    });

    if (!isFinite(minX)) {
        return { minX: 0, minY: 0, width: 10, height: 8 };
    }

    const pad = 0.65;
    return {
        minX: minX - pad,
        minY: minY - pad,
        width: Math.max(2, (maxX - minX) + pad * 2),
        height: Math.max(2, (maxY - minY) + pad * 2)
    };
}

function generarImagenPlanoParaPdf() {
    const svgOrig = document.getElementById('cadSvgMain');
    if (!svgOrig) return '';

    const bbox = calcularBoundingBoxPlanoCompleto();
    const svgClone = svgOrig.cloneNode(true);

    svgClone.querySelector('#layerHandles')?.remove();
    svgClone.querySelector('#layerPreview')?.remove();

    const gGrilla = svgClone.querySelector('#layerGrilla');
    if (gGrilla) {
        if (!pdfPlanoUI.mostrarGrilla) {
            gGrilla.innerHTML = '';
        } else {
            gGrilla.querySelectorAll('line').forEach(ln => {
                const st = (ln.getAttribute('stroke') || '').trim().toLowerCase();
                if (st === '#2d3136' || st === '#cbd5e1') {
                    ln.setAttribute('stroke', '__GRILLA_MAYOR__');
                } else if (st === '#1f2226' || st === '#f1f5f9') {
                    ln.setAttribute('stroke', '__GRILLA_FINA__');
                }
            });
        }
    }

    const vp = svgClone.querySelector('#viewportTransformGroup');
    if (vp) vp.removeAttribute('transform');

    const pxPerM = 95;
    const imgW = Math.min(2600, Math.max(900, Math.round(bbox.width * pxPerM)));
    const imgH = Math.min(2600, Math.max(700, Math.round(bbox.height * pxPerM)));

    svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svgClone.setAttribute('viewBox', `${bbox.minX.toFixed(3)} ${bbox.minY.toFixed(3)} ${bbox.width.toFixed(3)} ${bbox.height.toFixed(3)}`);
    svgClone.setAttribute('width', imgW);
    svgClone.setAttribute('height', imgH);
    svgClone.setAttribute('style', 'background:#ffffff; font-family: "Segoe UI", Arial, sans-serif;');

    let xml = new XMLSerializer().serializeToString(svgClone);
    xml = xml
        .replace(/rgba\(\s*30\s*,\s*41\s*,\s*59\s*,\s*0\.52\s*\)/gi, 'rgba(241,245,249,0.88)')
        .replace(/rgba\(\s*30\s*,\s*41\s*,\s*59\s*,\s*0\.32\s*\)/gi, 'rgba(241,245,249,0.75)')
        .replace(/rgba\(\s*245\s*,\s*158\s*,\s*11\s*,\s*0\.12\s*\)/gi, 'rgba(254,243,199,0.55)')
        .replace(/rgba\(\s*16\s*,\s*185\s*,\s*129\s*,\s*0\.06\s*\)/gi, 'rgba(220,252,231,0.55)')
        .replace(/fill="#1e293b"/gi, 'fill="#ffffff"')
        .replace(/#181a1f/gi, '#ffffff')
        .replace(/#16181a/gi, '#ffffff')
        .replace(/#f1f5f9/gi, '#334155')
        .replace(/#e2e8f0/gi, '#0f172a')
        .replace(/#f8fafc/gi, '#0f172a')
        .replace(/#cbd5e1/gi, '#1e293b')
        .replace(/#94a3b8/gi, '#334155')
        .replace(/__GRILLA_MAYOR__/g, '#cbd5e1')
        .replace(/__GRILLA_FINA__/g, '#e2e8f0');

    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
}

function rasterizarImagenesSvgEnContenedor(contenedor) {
    const imgs = Array.from(contenedor.querySelectorAll('img.pdf-plano-img'));
    const tareas = imgs.map(img => new Promise(resolve => {
        let resuelto = false;
        let timer = null;
        const safeResolve = () => {
            if (resuelto) return;
            resuelto = true;
            if (timer) clearTimeout(timer);
            resolve();
        };
        timer = setTimeout(safeResolve, 2500);

        const src = img.getAttribute('src') || '';
        if (!src.startsWith('data:image/svg+xml')) {
            if (img.complete) {
                safeResolve();
            } else {
                img.addEventListener('load', safeResolve, { once: true });
                img.addEventListener('error', safeResolve, { once: true });
            }
            return;
        }

        const ajustarTamanoEnMarco = (natW, natH) => {
            const frame = img.closest('.pdf-plano-drawing-frame');
            if (!frame || frame.clientWidth < 100 || frame.clientHeight < 100 || !natW || !natH) return;
            const cs = window.getComputedStyle(frame);
            const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
            const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
            const maxW = Math.max(80, frame.clientWidth - padX - 2);
            const maxH = Math.max(80, frame.clientHeight - padY - 2);
            const ratio = Math.min(maxW / natW, maxH / natH);

            img.style.width = `${Math.floor(natW * ratio)}px`;
            img.style.height = `${Math.floor(natH * ratio)}px`;
            img.style.maxWidth = 'none';
            img.style.maxHeight = 'none';
            img.style.objectFit = 'fill';
        };

        const loader = new Image();
        loader.onload = () => {
            try {
                const w = loader.naturalWidth || 1600;
                const h = loader.naturalHeight || 1100;
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(loader, 0, 0, w, h);

                const pngUrl = canvas.toDataURL('image/png');
                ajustarTamanoEnMarco(w, h);

                const finalizar = () => {
                    if (typeof img.decode === 'function') {
                        img.decode().then(safeResolve).catch(safeResolve);
                    } else {
                        safeResolve();
                    }
                };
                img.addEventListener('load', finalizar, { once: true });
                img.addEventListener('error', safeResolve, { once: true });
                img.src = pngUrl;
            } catch (e) {
                console.warn('Fallback SVG directo en PDF:', e);
                safeResolve();
            }
        };
        loader.onerror = safeResolve;
        loader.src = src;
    }));
    return Promise.all(tareas);
}

function obtenerDatosProfesionalPdf() {
    return {
        nombre: localStorage.getItem('villaser_conf_nombre') || 'PROFESIONAL INSTALADOR',
        telefono: localStorage.getItem('villaser_conf_telefono') || '',
        slogan: localStorage.getItem('villaser_conf_slogan') || 'Instalaciones Eléctricas y Proyectos',
        cuit: localStorage.getItem('villaser_conf_cuit') || '',
        matricula: localStorage.getItem('villaser_conf_matricula') || '',
        logo: localStorage.getItem('villaser_conf_logo') || ''
    };
}

function construirHtmlReferenciasPdf() {
    if (!pdfPlanoUI.incluirReferencias) return '';

    const elems = estadoPlano.elementosElectricos || [];
    const tramos = estadoPlano.tramosElectricos || [];
    const circuitos = estadoPlano.circuitos || [];

    const circuitosUsadosIds = new Set([
        ...elems.map(e => e.circuitoId),
        ...tramos.map(t => t.circuitoId)
    ]);
    const circuitosMostrar = circuitos.filter(c => circuitosUsadosIds.has(c.id));
    const tiposUsados = Array.from(new Set(elems.map(e => e.tipo)));

    const htmlCircuitos = circuitosMostrar.length > 0
        ? circuitosMostrar.map(c => {
            const sec = parseFloat(c.seccion) || (c.id === 'C1' ? 1.5 : (c.id === 'C4' ? 4 : 2.5));
            const secTxt = String(sec).replace('.', ',');
            return `
                <div class="pdf-ref-chip">
                    <span class="pdf-color-dot" style="background:${c.color};"></span>
                    <span><strong>${escapeXmlPlano(c.id)}</strong>: ${escapeXmlPlano(c.nombre)} (${secTxt} mm²)</span>
                </div>
            `;
        }).join('')
        : `<span style="color:#64748b; font-size:9.5px;">Sin circuitos eléctricos cargados</span>`;

    const htmlSimbolos = tiposUsados.length > 0
        ? tiposUsados.map(t => {
            const meta = (typeof CATALOGO_ELEM_IRAM !== 'undefined' && CATALOGO_ELEM_IRAM[t]) || { prefijo: t, nombre: t };
            return `<div class="pdf-ref-chip"><strong>[${escapeXmlPlano(meta.prefijo)}]</strong> ${escapeXmlPlano(meta.nombre)}</div>`;
        }).join('')
        : `<span style="color:#64748b; font-size:9.5px;">Planta Arquitectónica</span>`;

    return `
        <div class="pdf-plano-refs-box">
            <div class="pdf-ref-col">
                <div class="pdf-ref-title">REFERENCIAS DE CIRCUITOS (LÍNEA CONTINUA)</div>
                <div class="pdf-ref-list">${htmlCircuitos}</div>
            </div>
            <div class="pdf-ref-col">
                <div class="pdf-ref-title">SIMBOLOGÍA IRAM / IEC 60617 EN PLANTA</div>
                <div class="pdf-ref-list">${htmlSimbolos}</div>
            </div>
        </div>
    `;
}

function construirHtmlLaminasPdf() {
    const esHorizontal = pdfPlanoUI.orientacion === 'landscape';
    const sheetClass = esHorizontal ? 'plano-pdf-sheet landscape' : 'plano-pdf-sheet portrait';
    const imgSrc = generarImagenPlanoParaPdf();
    const prof = obtenerDatosProfesionalPdf();
    const fechaHoy = new Date().toLocaleDateString('es-AR');

    const metricas = typeof calcularMetricasSuperficie === 'function'
        ? calcularMetricasSuperficie()
        : { supTerreno: 0, supCubierta: 0, supExterior: 0 };

    const compActiva = (pdfPlanoUI.incluirComputo && typeof obtenerItemsComputoActivos === 'function')
        ? obtenerItemsComputoActivos()
        : null;
    const tieneHoja2 = Boolean(compActiva && Array.isArray(compActiva.items) && compActiva.items.length > 0);

    const cliNombre = estadoPlano.cliente?.nombre || 'A definir';
    const cliDir = estadoPlano.cliente?.direccion || 'Sin especificar';
    const logoHtml = (prof.logo && prof.logo.startsWith('data:image'))
        ? `<img src="${prof.logo}" alt="Logo" style="max-height:38px; max-width:130px; object-fit:contain;">`
        : `<div style="font-weight:800; font-size:12px; color:#0088aa;">${escapeXmlPlano(prof.nombre.toUpperCase())}</div>`;

    const credParts = [];
    if (prof.matricula) credParts.push(`Mat: ${escapeXmlPlano(prof.matricula)}`);
    if (prof.cuit) credParts.push(`CUIT: ${escapeXmlPlano(prof.cuit)}`);
    if (prof.telefono) credParts.push(`Tel: ${escapeXmlPlano(prof.telefono)}`);

    let html = `
        <div class="${sheetClass}">
            <!-- Encabezado Técnico -->
            <div class="pdf-plano-topbar">
                <div>
                    <div class="pdf-plano-main-title">${escapeXmlPlano(pdfPlanoUI.titulo || 'PLANO DE VIVIENDA')}</div>
                    <div class="pdf-plano-sub-title">${escapeXmlPlano(pdfPlanoUI.subtitulo)}</div>
                </div>
                <div style="text-align:right;">
                    ${logoHtml}
                </div>
            </div>

            <!-- Área Central del Plano Vectorial -->
            <div class="pdf-plano-drawing-frame">
                <img src="${imgSrc}" alt="Plano Técnico" class="pdf-plano-img">
            </div>

            <!-- Referencias y Rótulo Técnico Inferior -->
            <div class="pdf-plano-bottom-block">
                ${construirHtmlReferenciasPdf()}

                <table class="pdf-rotulo-table">
                    <tr>
                        <td style="width:28%;"><strong>CLIENTE:</strong> ${escapeXmlPlano(cliNombre)}</td>
                        <td style="width:34%;"><strong>OBRA / DIR.:</strong> ${escapeXmlPlano(cliDir)}</td>
                        <td style="width:18%;"><strong>FECHA:</strong> ${fechaHoy}</td>
                        <td style="width:20%;"><strong>TERRENO:</strong> ${metricas.supTerreno > 0 ? metricas.supTerreno.toFixed(2) + ' m²' : 'No def.'}</td>
                    </tr>
                    <tr>
                        <td><strong>SUP. CUBIERTA (INT.):</strong> ${metricas.supCubierta.toFixed(2)} m²</td>
                        <td><strong>SUP. EXTERIOR / LIBRE:</strong> ${metricas.supExterior.toFixed(2)} m²</td>
                        <td><strong>ALTURA LOSA:</strong> ${(estadoPlano.alturaLosaDefault || 2.60).toFixed(2)} m</td>
                        <td><strong>LÁMINA:</strong> 1 ${tieneHoja2 ? 'de 2' : 'de 1'}</td>
                    </tr>
                    <tr>
                        <td colspan="2">
                            <strong style="color:#0088aa;">${escapeXmlPlano(prof.nombre)}</strong>
                            ${credParts.length > 0 ? ` • ${credParts.join(' | ')}` : ''}
                        </td>
                        <td colspan="2" style="text-align:right; color:#475569; font-style:italic;">
                            ${escapeXmlPlano(prof.slogan)}
                        </td>
                    </tr>
                </table>
            </div>
        </div>
    `;

    // Hoja 2 opcional: Cómputo de Materiales 2.5D
    if (tieneHoja2) {
        const despPct = (typeof elecUI !== 'undefined' && elecUI.desperdicioPct) ? elecUI.desperdicioPct : 10;
        const resumenCano = compActiva.metrosCanoConDesp
            ? `${compActiva.metrosCanoNeto} m netos / ${compActiva.metrosCanoConDesp} m (+${despPct}%)`
            : `${compActiva.metrosCanoNeto} m netos`;

        const filas = compActiva.items.map((it, idx) => `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeXmlPlano(it.rubro || 'Material')}</td>
                <td><strong>${escapeXmlPlano(it.material)}</strong></td>
                <td style="text-align:right; font-weight:700;">${it.cantidad}</td>
                <td style="text-align:center;">${escapeXmlPlano(it.unidad)}</td>
            </tr>
        `).join('');

        html += `
            <div class="${sheetClass}" style="page-break-before: always; break-before: page;">
                <div class="pdf-plano-topbar">
                    <div>
                        <div class="pdf-plano-main-title">PLANILLA DE CÓMPUTO DE MATERIALES (2.5D)</div>
                        <div class="pdf-plano-sub-title">${escapeXmlPlano(pdfPlanoUI.titulo)} • Cliente: ${escapeXmlPlano(cliNombre)} • Fecha: ${fechaHoy}</div>
                    </div>
                    <div style="text-align:right;">${logoHtml}</div>
                </div>

                <div style="flex:1; overflow:hidden; margin-top:8px;">
                    <table class="pdf-computo-table">
                        <thead>
                            <tr>
                                <th style="width:42px; text-align:center;">#</th>
                                <th style="width:140px;">Rubro</th>
                                <th>Descripción del Material</th>
                                <th style="width:80px; text-align:right;">Cantidad</th>
                                <th style="width:65px; text-align:center;">Unidad</th>
                            </tr>
                        </thead>
                        <tbody>${filas}</tbody>
                    </table>
                </div>

                <table class="pdf-rotulo-table" style="margin-top:8px;">
                    <tr>
                        <td><strong>BOCAS / CAJAS:</strong> ${compActiva.totalBocas} unid.</td>
                        <td><strong>CAÑERÍA 2.5D:</strong> ${compActiva.totalTramos} tramos (${resumenCano})</td>
                        <td style="text-align:right;"><strong>LÁMINA:</strong> 2 de 2</td>
                    </tr>
                </table>
            </div>
        `;
    }

    return html;
}

function actualizarVistaPreviaPdfPlano() {
    const cont = document.getElementById('contenedorLaminasPdfPlano');
    const stage = document.getElementById('planoPdfPreviewStage');
    if (!cont || !stage) return;

    cont.innerHTML = `<div class="pdf-scale-inner">${construirHtmlLaminasPdf()}</div>`;

    const esHorizontal = pdfPlanoUI.orientacion === 'landscape';
    const sheetW = esHorizontal ? 1122 : 793;
    const sheetH = esHorizontal ? 793 : 1122;
    const cantHojas = cont.querySelectorAll('.plano-pdf-sheet').length || 1;
    const altoNatural = cantHojas * (sheetH + 18);

    const pad = window.innerWidth < 992 ? 20 : 36;
    const availW = Math.max(200, stage.clientWidth - pad);
    const scale = Math.min(0.78, availW / sheetW);

    cont.style.width = `${Math.ceil(sheetW * scale)}px`;
    cont.style.height = `${Math.ceil(altoNatural * scale)}px`;
    cont.style.margin = '0 auto';
    cont.style.transform = 'none';

    const inner = cont.querySelector('.pdf-scale-inner');
    if (inner) {
        inner.style.width = `${sheetW}px`;
        inner.style.transform = `scale(${scale})`;
        inner.style.transformOrigin = 'top left';
    }
}


async function ejecutarDescargaPdfPlano() {
    if (typeof html2pdf === 'undefined') {
        notificarCad('Error PDF', 'La librería html2pdf no está cargada en index.html.');
        return;
    }

    const btn = document.getElementById('btnDescargarPdfPlanoFinal');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Generando PDF...';
    }

    const nombreArchivo = (document.getElementById('pdfPlanoNombreArchivo')?.value || 'Plano_Vivienda').trim();
    const orient = pdfPlanoUI.orientacion === 'portrait' ? 'portrait' : 'landscape';
    const sheetW = orient === 'landscape' ? 1122 : 793;
    const sheetH = orient === 'landscape' ? 790 : 1118; // ~3px de resguardo contra hoja extra en blanco
    const pageWmm = orient === 'landscape' ? 297 : 210;
    const pageHmm = orient === 'landscape' ? 210 : 297;

    // Host en flujo absoluto (detrás del modal z-index:10020) y NUNCA pasar un nodo position:fixed a html2pdf
    const host = document.createElement('div');
    host.className = 'pdf-export-host';
    host.style.cssText = `position:absolute; left:0; top:0; width:${sheetW}px; background:#ffffff; z-index:10018; pointer-events:none; margin:0; padding:0; box-sizing:border-box;`;
    host.innerHTML = construirHtmlLaminasPdf();
    document.body.appendChild(host);

    try {
        const sheets = Array.from(host.querySelectorAll('.plano-pdf-sheet'));
        if (sheets.length === 0) {
            throw new Error('No se generaron láminas para exportar.');
        }

        sheets.forEach(sheet => {
            sheet.style.position = 'relative';
            sheet.style.margin = '0';
            sheet.style.boxShadow = 'none';
            sheet.style.width = `${sheetW}px`;
            sheet.style.height = `${sheetH}px`;
            sheet.style.maxHeight = `${sheetH}px`;
            sheet.style.overflow = 'hidden';
            sheet.style.pageBreakBefore = 'auto';
            sheet.style.breakBefore = 'auto';
            sheet.style.background = '#ffffff';
        });

        // Quitar cualquier <img> vacío o externo no Base64 para evitar bloqueos en html2canvas
        host.querySelectorAll('img').forEach(img => {
            const src = (img.getAttribute('src') || '').trim();
            if (!src || !src.startsWith('data:image')) {
                img.remove();
            }
        });

        await rasterizarImagenesSvgEnContenedor(host);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        const optBase = {
            margin: 0,
            filename: `${nombreArchivo}.pdf`,
            image: { type: 'png' },
            html2canvas: {
                scale: 2,
                useCORS: false,
                logging: false,
                backgroundColor: '#ffffff',
                x: 0,
                y: 0,
                scrollX: 0,
                scrollY: 0,
                width: sheetW,
                height: sheetH,
                windowWidth: sheetW,
                windowHeight: sheetH
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: orient, compress: true }
        };

        // Capturar cada lámina por separado evita position:fixed, hojas blancas y cortes entre páginas
        let pdfFinal = null;
        for (let i = 0; i < sheets.length; i++) {
            const worker = html2pdf().set(optBase).from(sheets[i]);
            if (i === 0) {
                await worker.toPdf();
                const c0 = await worker.get('canvas');
                if (!c0 || c0.width === 0 || c0.height === 0) {
                    throw new Error('El lienzo capturado de la hoja 1 quedó vacío.');
                }
                pdfFinal = await worker.get('pdf');
                while (pdfFinal.internal.getNumberOfPages() > 1) {
                    pdfFinal.deletePage(pdfFinal.internal.getNumberOfPages());
                }
            } else {
                const canvasExtra = await worker.toCanvas().get('canvas');
                if (!canvasExtra || canvasExtra.width === 0 || canvasExtra.height === 0) {
                    throw new Error(`El lienzo capturado de la hoja ${i + 1} quedó vacío.`);
                }
                pdfFinal.addPage('a4', orient);
                pdfFinal.addImage(canvasExtra.toDataURL('image/png'), 'PNG', 0, 0, pageWmm, pageHmm, undefined, 'FAST');
            }
        }

        if (!pdfFinal) {
            throw new Error('No se pudo construir el documento PDF.');
        }

        pdfFinal.save(`${nombreArchivo}.pdf`);
        notificarCad('PDF Generado', `Se descargó ${nombreArchivo}.pdf (${orient === 'landscape' ? 'Horizontal' : 'Vertical'}).`);
        cerrarModalPdfPlano();
    } catch (err) {
        console.error('Error exportando PDF del plano:', err);
        notificarCad('Error', 'No se pudo generar el archivo PDF.');
    } finally {
        host.remove();
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = prevHtml;
        }
    }
}
