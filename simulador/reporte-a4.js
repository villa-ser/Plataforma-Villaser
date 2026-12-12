// ==========================================================================
// 10. VISTA PREVIA HOJA A4 Y EXPORTACIÓN PDF PROFESIONAL
// ==========================================================================
const estadoPdfA4 = {
    orientation: 'portrait', // 'portrait' | 'landscape'
    zoom: 0.9
};

function abrirVistaPreviaPDF() {
    if (typeof IEC_CATALOGO === 'undefined') {
        mostrarToastSim('Error', 'No se cargó la librería IEC.');
        return;
    }

    const modal = document.getElementById('modalVistaPreviaSim');
    const cont = document.getElementById('contenidoHojaA4Sim');
    const titleHeader = document.getElementById('pdfModalHeaderTitle');
    if (!modal || !cont) return;

    if (typeof normalizarEmpalmesCables === 'function') {
        normalizarEmpalmesCables();
    }

    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
        viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes');
    }

    const imgDataUrl = renderizarPlanoEsquemaParaPDF();
    const tablaComponentesHtml = construirTablaComponentesPDF();
    const tablaBornesHtml = construirTablaBorneABornePDF();

    const fechaHoy = new Date().toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });

    const totalComp = estadoSim.components.filter(c => !c.type.startsWith('ALIM_')).length;
    const totalFuentes = estadoSim.components.filter(c => c.type.startsWith('ALIM_')).length;
    const totalCables = estadoSim.wires.length;
    const orientTxt = estadoPdfA4.orientation === 'landscape' ? 'A4 Horizontal' : 'A4 Vertical';

    if (titleHeader) {
        titleHeader.textContent = `${estadoSim.nombreProyecto} (${orientTxt} • 2 Hojas)`;
    }

    cont.innerHTML = `
        <!-- ==================== HOJA 1: ESQUEMA ELÉCTRICO COMPLETO ==================== -->
        <section class="sim-a4-page sheet-page-1">
            <div class="sim-pdf-watermark">
                <img src="../img/negro1024.png" alt="Villaser" onerror="this.style.display='none'">
                <div class="sim-pdf-watermark-text">PLATAFORMA<br>VILLASER</div>
            </div>

            <div class="sim-a4-header">
                <div>
                    <h1 class="sim-a4-title">${escaparHtmlPdf(estadoSim.nombreProyecto || 'Esquema Eléctrico')}</h1>
                    <div class="sim-a4-subtitle">Esquema Eléctrico Funcional del Tablero (Norma IEC 60617)</div>
                    <div class="sim-a4-meta-grid">
                        <span><b>Fecha:</b> ${fechaHoy}</span>
                        <span><b>Alimentaciones:</b> ${totalFuentes}</span>
                        <span><b>Dispositivos:</b> ${totalComp}</span>
                        <span><b>Tramos:</b> ${totalCables}</span>
                        <span><b>Formato:</b> ${orientTxt}</span>
                    </div>
                </div>
                <div class="sim-a4-brand">
                    <img src="../img/negro1024.png" alt="Logo Villaser" onerror="this.style.display='none'">
                    <div class="sim-a4-brand-name">VILLASER GESTIÓN</div>
                    <div style="font-size: 9px; color: #64748b;">Ingeniería &amp; Automatización</div>
                </div>
            </div>

            <div class="sim-a4-section-label">
                <span>1. Esquema Eléctrico del Tablero</span>
                <span style="font-weight: 600; color: #64748b;">Plano Funcional • Grilla Modular 20px</span>
            </div>

            <div class="sim-a4-schematic-box is-full-page">
                ${imgDataUrl
                    ? `<img src="${imgDataUrl}" alt="Esquema Eléctrico IEC">`
                    : `<div style="padding: 40px; color: #64748b; font-style: italic;">El lienzo está vacío. Agregá símbolos o cargá un esquema base para previsualizar.</div>`}
            </div>

            <div class="sim-a4-footer">
                <span>Documento generado desde Plataforma Villaser — Módulo Simulador Eléctrico</span>
                <span><b>Hoja 1 / 2</b> • Esquema Funcional IEC 60617</span>
            </div>
        </section>

        <!-- ==================== HOJA 2: COMPONENTES Y BORNE A BORNE ==================== -->
        <section class="sim-a4-page sheet-page-2">
            <div class="sim-pdf-watermark">
                <img src="../img/negro1024.png" alt="Villaser" onerror="this.style.display='none'">
                <div class="sim-pdf-watermark-text">PLATAFORMA<br>VILLASER</div>
            </div>

            <div class="sim-a4-header is-compact">
                <div>
                    <h2 class="sim-a4-title" style="font-size: 14px;">${escaparHtmlPdf(estadoSim.nombreProyecto || 'Esquema Eléctrico')}</h2>
                    <div class="sim-a4-subtitle">Planilla Técnica de Elementos y Conexionado Borne a Borne (Entradas / Salidas)</div>
                </div>
                <div class="sim-a4-brand">
                    <div class="sim-a4-brand-name">VILLASER GESTIÓN</div>
                    <div style="font-size: 9px; color: #64748b;">Fecha: ${fechaHoy} • Hoja 2 / 2</div>
                </div>
            </div>

            <div class="sim-a4-section-label">
                <span>2. Listado Técnico de Elementos y Componentes</span>
                <span style="font-weight: 600; color: #64748b;">Total: ${totalComp + totalFuentes} elementos</span>
            </div>

            ${tablaComponentesHtml}

            <div class="sim-a4-section-label" style="margin-top: 12px;">
                <span>3. Conexionado Borne a Borne (Entradas y Salidas por Elemento)</span>
                <span style="font-weight: 600; color: #64748b;">Referencia Origen → Destino</span>
            </div>

            ${tablaBornesHtml}

            <div class="sim-a4-footer">
                <span>Documento generado desde Plataforma Villaser — Módulo Simulador Eléctrico</span>
                <span><b>Hoja 2 / 2</b> • Planilla de Borneras IEC 60617 / 60947</span>
            </div>
        </section>
    `;

    modal.classList.remove('oculto');
    aplicarEstiloHojaA4();
}

function cerrarVistaPreviaPDF() {
    document.getElementById('modalVistaPreviaSim')?.classList.add('oculto');

    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport) {
        viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
    }
}

function cambiarOrientacionA4(orient) {
    estadoPdfA4.orientation = orient === 'landscape' ? 'landscape' : 'portrait';
    document.getElementById('btnPdfOrientPortrait')?.classList.toggle('active', estadoPdfA4.orientation === 'portrait');
    document.getElementById('btnPdfOrientLandscape')?.classList.toggle('active', estadoPdfA4.orientation === 'landscape');
    abrirVistaPreviaPDF();
}

function ajustarZoomVistaPreviaA4(delta) {
    estadoPdfA4.zoom = Math.min(1.4, Math.max(0.5, Number((estadoPdfA4.zoom + delta).toFixed(2))));
    aplicarEstiloHojaA4();
}

function aplicarEstiloHojaA4() {
    const contenedor = document.getElementById('hojaA4Simulador');
    const lbl = document.getElementById('lblZoomPdfA4');
    if (!contenedor) return;

    contenedor.classList.toggle('is-portrait', estadoPdfA4.orientation === 'portrait');
    contenedor.classList.toggle('is-landscape', estadoPdfA4.orientation === 'landscape');

    if (window.innerWidth >= 900) {
        contenedor.style.zoom = `${estadoPdfA4.zoom}`;
        contenedor.style.transform = 'none';
        contenedor.style.marginBottom = '0px';
    } else {
        contenedor.style.zoom = '1';
        contenedor.style.transform = 'none';
        contenedor.style.marginBottom = '0px';
    }

    if (lbl) lbl.textContent = `${Math.round(estadoPdfA4.zoom * 100)}%`;
        }

function renderizarPlanoEsquemaParaPDF() {
    if (estadoSim.components.length === 0 && estadoSim.wires.length === 0) return null;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    estadoSim.components.forEach(comp => {
        const b = obtenerLimitesComponente(comp);
        minX = Math.min(minX, b.minX - 18);
        minY = Math.min(minY, b.minY - 24);
        maxX = Math.max(maxX, b.maxX + 95);
        maxY = Math.max(maxY, b.maxY + 22);
    });

    estadoSim.wires.forEach(w => {
        minX = Math.min(minX, w.x1, w.x2);
        minY = Math.min(minY, w.y1, w.y2);
        maxX = Math.max(maxX, w.x1, w.x2);
        maxY = Math.max(maxY, w.y1, w.y2);
    });

    const pad = 34;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;

    const worldW = Math.max(240, maxX - minX);
    const worldH = Math.max(180, maxY - minY);

    const maxPx = 2800;
    const scale = Math.min(3.0, Math.max(1.4, Math.min(maxPx / worldW, maxPx / worldH)));

    const offCanvas = document.createElement('canvas');
    offCanvas.width = Math.round(worldW * scale);
    offCanvas.height = Math.round(worldH * scale);
    const octx = offCanvas.getContext('2d');
    if (!octx) return null;

    octx.scale(scale, scale);

    octx.fillStyle = '#ffffff';
    octx.fillRect(0, 0, worldW, worldH);

    octx.translate(-minX, -minY);

    const startX = Math.floor(minX / GRID) * GRID;
    const startY = Math.floor(minY / GRID) * GRID;
    octx.fillStyle = 'rgba(15, 23, 42, 0.09)';
    for (let gx = startX; gx <= maxX; gx += GRID) {
        for (let gy = startY; gy <= maxY; gy += GRID) {
            octx.fillRect(gx - 0.7, gy - 0.7, 1.4, 1.4);
        }
    }

    const intersecciones = obtenerInterseccionesCables();
    const crucesAislados = intersecciones.filter(pt => !pt.spliced);
    const cablesOrdenados = [...estadoSim.wires].sort((a, b) => (a.y1 === a.y2 ? 1 : 0) - (b.y1 === b.y2 ? 1 : 0));

    cablesOrdenados.forEach(wire => {
        const strokeColor = obtenerColorManualCable(wire) || '#1e293b';
        const secNum = parseFloat(wire.section || '1.5');
        octx.strokeStyle = strokeColor;
        octx.lineWidth = secNum >= 4 ? 3.0 : (secNum >= 2.5 ? 2.5 : 2.0);
        trazarSegmentoCableConSaltos(octx, wire, crucesAislados);
        octx.stroke();
    });

    intersecciones.forEach(pt => {
        if (pt.spliced) {
            octx.fillStyle = '#0f172a';
            octx.beginPath();
            octx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
            octx.fill();
        }
    });

    estadoSim.wires.forEach(wire => {
        if (!wire.label) return;
        const mx = (wire.x1 + wire.x2) / 2;
        const my = (wire.y1 + wire.y2) / 2;
        octx.save();
        octx.font = 'bold 9.5px sans-serif';
        const tw = octx.measureText(wire.label).width + 8;
        octx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        octx.fillRect(mx - tw / 2, my - 13, tw, 13);
        octx.fillStyle = obtenerColorManualCable(wire) || '#006688';
        octx.textAlign = 'center';
        octx.fillText(wire.label, mx, my - 3);
        octx.restore();
    });

    const themePrint = { stroke: '#0f172a', text: '#0f172a' };
    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const bounds = obtenerLimitesComponente(comp);

        octx.save();
        octx.translate(comp.x, comp.y);
        octx.rotate(((comp.rot || 0) * Math.PI) / 180);
        octx.lineWidth = 2.0;
        def.draw(octx, comp, themePrint, null);
        octx.restore();

        if (comp.tag) {
            const esMotor = comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B';
            const esConfigurable = comp.type === 'CONTACTOR_3P' || comp.type === 'RELE_TERMICO_3P' || esMotor;
            const mostrarNombre = esConfigurable ? (comp.showTagOnCanvas !== false) : true;
            const mostrarDetalles = esConfigurable ? Boolean(comp.showDetailsOnCanvas) : true;

            let subInfo = '';
            if (mostrarDetalles) {
                if (def.isConverter || def.isTransformer) {
                    subInfo = `${comp.voltageIn ?? def.defaultVoltageIn}→${comp.voltageOut ?? def.defaultVoltageOut}V`;
                } else if (comp.type === 'CONTACTOR_3P') {
                    subInfo = `${comp.powerCurrentType || 'AC'} ${comp.ratedCurrent ?? 18}A • Bob:${comp.coilVoltage ?? 220}V`;
                } else if (comp.type === 'RELE_TERMICO_3P') {
                    subInfo = `Ir:${comp.settingIr ?? 12}A • Cl.${comp.tripClass || '10A'}`;
                } else if (esMotor) {
                    const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                        ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw).texto
                        : `${comp.powerKw || 2.2}kW`;
                    subInfo = pot;
                }
            }

            if (mostrarNombre || subInfo) {
                octx.save();
                octx.font = 'bold 11px sans-serif';
                if (bounds.esHoriz) {
                    const cx = (bounds.minX + bounds.maxX) / 2;
                    const ty = bounds.minY - 8;
                    const fullTxt = (mostrarNombre && subInfo) ? `${comp.tag} (${subInfo})` : (mostrarNombre ? comp.tag : subInfo);
                    octx.fillStyle = '#0f172a';
                    octx.textAlign = 'center';
                    octx.fillText(fullTxt, cx, ty);
                } else {
                    octx.fillStyle = '#0f172a';
                    octx.textAlign = 'left';
                    if (mostrarNombre) octx.fillText(comp.tag, bounds.maxX + 6, subInfo ? comp.y - 1 : comp.y + 4);
                    if (subInfo) {
                        octx.font = 'bold 9px sans-serif';
                        octx.fillStyle = '#0369a1';
                        octx.fillText(subInfo, bounds.maxX + 6, mostrarNombre ? comp.y + 11 : comp.y + 4);
                    }
                }
                octx.restore();
            }
        }
    });

    return offCanvas.toDataURL('image/png');
}


function construirTablaComponentesPDF() {
    const dispositivos = estadoSim.components.filter(c => !c.type.startsWith('ALIM_'));
    if (dispositivos.length === 0) {
        return `<p style="font-size: 10.5px; color: #64748b;">Sin dispositivos cargados en el esquema.</p>`;
    }

    const filas = dispositivos.map(c => {
        const def = IEC_CATALOGO[c.type];
        if (!def) return '';

        let detalle = 'Estándar IEC';
        if (def.isConverter || def.isTransformer) {
            detalle = `Entrada ${c.voltageIn ?? def.defaultVoltageIn}V → Salida ${c.voltageOut ?? def.defaultVoltageOut}V`;
        } else if (c.type === 'CONTACTOR_3P') {
            detalle = `Fuerza ${c.powerCurrentType || 'AC'} ${c.ratedCurrent ?? 18}A (${c.utilCategory || 'AC-3'}) • Bobina ${c.coilVoltage ?? 220}V ${c.coilCurrentType || 'AC'} • ${c.auxNA ?? 1}NA+${c.auxNC ?? 1}NC`;
        } else if (c.type === 'RELE_TERMICO_3P') {
            detalle = `Rango ${c.rangeMin ?? 9}-${c.rangeMax ?? 13}A • Ajuste Ir: ${c.settingIr ?? 12}A • Clase ${c.tripClass || '10A'} • Rearme ${c.resetMode === 'AUTO' ? 'Automático' : 'Manual'}`;
        } else if (c.type === 'MOTOR_1F' || c.type === 'MOTOR_3F' || c.type === 'MOTOR_3F_6B') {
            const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                ? obtenerEtiquetaPotenciaMotor(c.powerKw ?? def.defaultPowerKw).texto
                : `${c.powerKw || 2.2}kW`;
            const tens = typeof obtenerTensionesMotor === 'function'
                ? obtenerTensionesMotor(c).label
                : `${c.nominalVoltage || 380}V`;
            const rpm = typeof calcularRpmNominalMotor === 'function'
                ? calcularRpmNominalMotor(c).rpmNominal
                : 1445;
            const iNom = typeof calcularCorrienteNominalMotor === 'function'
                ? calcularCorrienteNominalMotor(c)
                : 4.8;
            detalle = `${pot} • ${tens} (${c.frequency ?? 50}Hz) • ${c.poles ?? 4}P (${rpm} RPM) • In: ${iNom}A • ${c.efficiencyClass || 'IE3'} ${c.ipRating || 'IP55'}`;
        } else if (c.type === 'BOBINA_TON' || c.type === 'BOBINA_TOF') {
            detalle = `Retardo configurado: ${((c.delayMs || 3000) / 1000).toFixed(1)} s`;
        }

        return `
            <tr>
                <td style="font-weight: 800; white-space: nowrap;">${escaparHtmlPdf(c.tag || '-')}</td>
                <td style="font-weight: 600;">${escaparHtmlPdf(def.nombre)}</td>
                <td>${escaparHtmlPdf(detalle)}</td>
                <td style="text-align: center; font-weight: 700;">1</td>
            </tr>
        `;
    }).join('');

    return `
        <table class="sim-a4-table">
            <thead>
                <tr>
                    <th style="width: 14%;">Código</th>
                    <th style="width: 30%;">Componente IEC</th>
                    <th style="width: 48%;">Especificaciones / Parámetros</th>
                    <th style="width: 8%; text-align: center;">Cant.</th>
                </tr>
            </thead>
            <tbody>${filas}</tbody>
        </table>
    `;
}

function imprimirHojaA4Sim() {
    const marca = document.getElementById('marcaAguaPDF');
    if (marca) marca.style.display = 'none';
    window.print();
    setTimeout(() => {
        if (marca) marca.style.display = 'flex';
    }, 300);
}

async function generarPDFSimulador() {
    const hoja = document.getElementById('hojaA4Simulador');
    const marca = document.getElementById('marcaAguaPDF');
    const btn = document.getElementById('btnDescargarPdfSim');
    if (!hoja) return;

    const nombreArchivo = (estadoSim.nombreProyecto || 'Esquema_Electrico')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\-]+/g, '_')
        .replace(/^_+|_+$/g, '') + '_A4.pdf';

    // Si html2pdf no cargó (sin conexión), usar impresión nativa A4 limpia
    if (typeof html2pdf === 'undefined') {
        imprimirHojaA4Sim();
        return;
    }

    const htmlOriginalBtn = btn ? btn.innerHTML : '';
    const transformPrev = hoja.style.transform;
    const marginPrev = hoja.style.marginBottom;

    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>Generando...</span>';
    }

    // Ocultar sello de agua y normalizar escala 1:1 antes de capturar el PDF
    if (marca) marca.style.display = 'none';
    hoja.style.transform = 'none';
    hoja.style.marginBottom = '0px';

    const opt = {
        margin: 0,
        filename: nombreArchivo,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: {
            unit: 'mm',
            format: 'a4',
            orientation: estadoPdfA4.orientation
        }
    };

    try {
        await html2pdf().set(opt).from(hoja).save();
        mostrarToastSim('PDF Generado', `Se descargó "${nombreArchivo}" correctamente.`);
    } catch (err) {
        console.error('Error generando PDF A4:', err);
        mostrarToastSim('Error PDF', 'No se pudo generar el archivo PDF.');
    } finally {
        // Restaurar sello de agua y escala de previsualización
        if (marca) marca.style.display = 'flex';
        hoja.style.transform = transformPrev;
        hoja.style.marginBottom = marginPrev;
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = htmlOriginalBtn;
        }
    }
}

function escaparHtmlPdf(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
  
function obtenerOrdenCategoriaIEC(comp) {
    if (!comp || !comp.type) return 99;
    if (comp.type.startsWith('ALIM_')) return 1;
    if (comp.type.startsWith('TERMICA_') || comp.type.startsWith('DIFERENCIAL_') || comp.type.startsWith('GUARDAMOTOR_') || comp.type === 'RELE_TERMICO_3P') return 2;
    if (comp.type.startsWith('CONVERTIDOR_') || comp.type.startsWith('TRAFO_')) return 3;
    if (comp.type === 'CONTACTOR_3P' || comp.type.startsWith('CONTACTO_')) return 4;
    if (comp.type.startsWith('BOBINA_')) return 5;
    if (comp.type.startsWith('PULSADOR_') || comp.type.startsWith('SELECTOR_') || comp.type === 'SETA_EMERGENCIA' || comp.type === 'FINAL_CARRERA') return 6;
    if (comp.type === 'PILOTO' || comp.type.startsWith('MOTOR_')) return 7;
    return 8;
}

function obtenerComponentesOrdenadosPDF() {
    return [...estadoSim.components].sort((a, b) => {
        const catA = obtenerOrdenCategoriaIEC(a);
        const catB = obtenerOrdenCategoriaIEC(b);
        if (catA !== catB) return catA - catB;
        return String(a.tag || '').localeCompare(String(b.tag || ''), 'es', { numeric: true });
    });
}

function obtenerSubtipoElementoPDF(comp) {
    const def = IEC_CATALOGO[comp.type];
    if (!def) return '';
    const mapaCorto = {
        CONTACTOR_3P: 'Contactor 3P',
        CONTACTO_NA: 'Aux. NA',
        CONTACTO_NC: 'Aux. NC',
        CONTACTO_TON_NA: 'Temp. NA',
        CONTACTO_TON_NC: 'Temp. NC',
        BOBINA_KM: 'Bobina KM',
        BOBINA_TON: 'Bobina TON',
        BOBINA_TOF: 'Bobina TOF',
        RELE_TERMICO_3P: 'Relé Térmico',
        GUARDAMOTOR_3P: 'Guardamotor',
        PULSADOR_NA: 'Pulsador NA',
        PULSADOR_NC: 'Pulsador NC',
        SETA_EMERGENCIA: 'Emergencia',
        SELECTOR_01: 'Selector',
        FINAL_CARRERA: 'Final Carrera',
        PILOTO: 'Piloto',
        MOTOR_1F: 'Motor 1~',
        MOTOR_3F: 'Motor 3~',
        MOTOR_3F_6B: 'Motor 3~ Y-Δ'
    };
    return mapaCorto[comp.type] || def.nombre;
}

function clasificarBorneComponente(comp, pin) {
    const t = comp.type;
    const pid = String(pin.id || '');

    if (t.startsWith('ALIM_')) {
        if (pid === 'PE') return { rol: 'Tierra PE', css: 'is-pe' };
        return { rol: 'Salida (Alim.)', css: 'is-out' };
    }

    if (pid === 'PE') {
        return { rol: 'Tierra PE', css: 'is-pe' };
    }

    if (t === 'CONVERTIDOR_DC_AC') {
        if (pid === 'IN_POS' || pid === 'IN_NEG') return { rol: 'Entrada (DC)', css: 'is-in' };
        return { rol: 'Salida (AC)', css: 'is-out' };
    }

    if (t === 'CONVERTIDOR_AC_DC') {
        if (pid === 'L1' || pid === 'N') return { rol: 'Entrada (AC)', css: 'is-in' };
        return { rol: 'Salida (DC)', css: 'is-out' };
    }

    if (t.startsWith('TRAFO_')) {
        if (pid === 'P1' || pid === 'P2') return { rol: 'Entrada (Prim.)', css: 'is-in' };
        return { rol: 'Salida (Sec.)', css: 'is-out' };
    }

    if (t === 'MOTOR_3F_6B') {
        if (['U1', 'V1', 'W1'].includes(pid)) return { rol: 'Entrada (Dev. 1)', css: 'is-in' };
        if (['W2', 'U2', 'V2'].includes(pid)) return { rol: 'Salida / Puente', css: 'is-out' };
        if (pid === 'T1') return { rol: 'Entrada (Sonda)', css: 'is-in' };
        if (pid === 'T2') return { rol: 'Salida (Sonda)', css: 'is-out' };
    }

    if (t === 'MOTOR_1F' || t === 'MOTOR_3F') {
        if (pid === 'T1') return { rol: 'Entrada (Sonda)', css: 'is-in' };
        if (pid === 'T2') return { rol: 'Salida (Sonda)', css: 'is-out' };
        return { rol: 'Entrada (Fuerza)', css: 'is-in' };
    }

    if (t === 'PILOTO') {
        return pid === 'X1' ? { rol: 'Entrada', css: 'is-in' } : { rol: 'Salida (Retorno)', css: 'is-out' };
    }

    if (t.startsWith('BOBINA_')) {
        return pid === 'A1' ? { rol: 'Entrada (Bobina)', css: 'is-in' } : { rol: 'Salida (Retorno)', css: 'is-out' };
    }

    if (t === 'CONTACTOR_3P') {
        if (['1', '3', '5'].includes(pid)) return { rol: 'Entrada (Fuerza)', css: 'is-in' };
        if (['2', '4', '6'].includes(pid)) return { rol: 'Salida (Fuerza)', css: 'is-out' };
        if (pid === 'A1') return { rol: 'Entrada (Bobina)', css: 'is-in' };
        if (pid === 'A2') return { rol: 'Salida (Bobina)', css: 'is-out' };
        const num = parseInt(pid, 10);
        if (!Number.isNaN(num)) {
            return (num % 2 === 1) ? { rol: 'Entrada (Aux.)', css: 'is-in' } : { rol: 'Salida (Aux.)', css: 'is-out' };
        }
    }

    if (t === 'RELE_TERMICO_3P') {
        if (['1', '3', '5'].includes(pid)) return { rol: 'Entrada (Fuerza)', css: 'is-in' };
        if (['2', '4', '6'].includes(pid)) return { rol: 'Salida (Fuerza)', css: 'is-out' };
        if (['95', '97'].includes(pid)) return { rol: 'Entrada (Aux.)', css: 'is-in' };
        if (['96', '98'].includes(pid)) return { rol: 'Salida (Aux.)', css: 'is-out' };
    }

    if (['1', '3', '5', 'N1', '11', '13', '21', '55', '67'].includes(pid)) {
        return { rol: 'Entrada', css: 'is-in' };
    }
    if (['2', '4', '6', 'N2', '12', '14', '22', '56', '68'].includes(pid)) {
        return { rol: 'Salida', css: 'is-out' };
    }

    return pin.dy < 0 ? { rol: 'Entrada', css: 'is-in' } : { rol: 'Salida', css: 'is-out' };
}

function construirMapaConexionadoBorneABorne() {
    const wireAdj = new Map();
    const addWireEdge = (k1, k2, meta) => {
        if (!wireAdj.has(k1)) wireAdj.set(k1, []);
        if (!wireAdj.has(k2)) wireAdj.set(k2, []);
        wireAdj.get(k1).push({ to: k2, meta });
        wireAdj.get(k2).push({ to: k1, meta });
    };

    estadoSim.wires.forEach(w => {
        const k1 = `${w.x1},${w.y1}`;
        const k2 = `${w.x2},${w.y2}`;
        addWireEdge(k1, k2, {
            id: w.id,
            label: (w.label || '').trim(),
            section: w.section || '1.5'
        });
    });

    const coordToPins = new Map();
    const componentesOrdenados = obtenerComponentesOrdenadosPDF();

    componentesOrdenados.forEach(comp => {
        const pins = getWorldPins(comp);
        pins.forEach(pin => {
            const k = `${pin.wx},${pin.wy}`;
            if (!coordToPins.has(k)) coordToPins.set(k, []);
            coordToPins.get(k).push({
                comp,
                pin,
                infoBorne: clasificarBorneComponente(comp, pin)
            });
        });
    });

    return componentesOrdenados.map(comp => {
        const pins = getWorldPins(comp);
        const bornes = pins.map(pin => {
            const startKey = `${pin.wx},${pin.wy}`;
            const infoBorne = clasificarBorneComponente(comp, pin);

            const visited = new Set([startKey]);
            const queue = [startKey];
            const destinosMap = new Map();
            const etiquetasCable = new Set();
            const seccionesCable = new Set();

            while (queue.length > 0) {
                const currKey = queue.shift();
                const enNodo = coordToPins.get(currKey) || [];
                enNodo.forEach(item => {
                    if (item.comp.id === comp.id && item.pin.id === pin.id) return;
                    const destUid = `${item.comp.id}::${item.pin.id}`;
                    if (!destinosMap.has(destUid)) {
                        destinosMap.set(destUid, item);
                    }
                });

                const vecinos = wireAdj.get(currKey) || [];
                vecinos.forEach(({ to, meta }) => {
                    if (meta.label) etiquetasCable.add(meta.label);
                    if (meta.section) seccionesCable.add(`${meta.section} mm²`);
                    if (!visited.has(to)) {
                        visited.add(to);
                        queue.push(to);
                    }
                });
            }

            let notaInterna = '';
            if (comp.type === 'MOTOR_3F_6B' && ['W2', 'U2', 'V2'].includes(pin.id)) {
                if (comp.terminalBridge === 'PUENTE_Y') notaInterna = 'Puente interno Estrella (W2-U2-V2)';
                else if (comp.terminalBridge === 'PUENTE_D') notaInterna = 'Puente interno Triángulo (Δ)';
            }

            return {
                pinId: pin.id,
                pinLabel: pin.label || pin.id,
                rol: infoBorne.rol,
                rolCss: infoBorne.css,
                destinos: [...destinosMap.values()],
                etiquetasCable: [...etiquetasCable],
                seccionesCable: [...seccionesCable],
                notaInterna
            };
        });

        return {
            comp,
            subtipo: obtenerSubtipoElementoPDF(comp),
            bornes
        };
    });
                                                  }
            
