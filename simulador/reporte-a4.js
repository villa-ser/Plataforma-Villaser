// ==========================================================================
// 10. VISTA PREVIA HOJA A4 Y EXPORTACIÓN PDF PROFESIONAL (PAGINACIÓN EXACTA)
// ==========================================================================
const estadoPdfA4 = {
    orientation: 'portrait', // 'portrait' | 'landscape'
    zoom: 0.9
};

function escaparHtmlPdf(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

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
    const filasComponentes = construirFilasComponentesPDF();
    const gruposBornes = construirGruposBorneABornePDF();

    const fechaHoy = new Date().toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });

    const totalComp = estadoSim.components.filter(c => !c.type.startsWith('ALIM_')).length;
    const totalFuentes = estadoSim.components.filter(c => c.type.startsWith('ALIM_')).length;
    const totalCables = estadoSim.wires.length;
    const orientTxt = estadoPdfA4.orientation === 'landscape' ? 'A4 Horizontal' : 'A4 Vertical';

    // Mostrar modal antes de medir alturas reales en DOM
    modal.classList.remove('oculto');
    aplicarEstiloHojaA4();

    // Paginar dinámicamente las planillas (Hoja 2, Hoja 3, ..., Hoja N) sin cortar filas ni rowspan
    const hojasPlanillasHtml = paginarPlanillasEnHojasA4({
        filasComponentes,
        gruposBornes,
        fechaHoy,
        totalElementos: totalComp + totalFuentes
    });

    const totalPaginas = 1 + hojasPlanillasHtml.length;

    if (titleHeader) {
        titleHeader.textContent = `${estadoSim.nombreProyecto} (${orientTxt} • ${totalPaginas} ${totalPaginas === 1 ? 'Hoja' : 'Hojas'})`;
    }

    const hoja1Html = `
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
                <span><b>Hoja 1 / ${totalPaginas}</b> • Esquema Funcional IEC 60617</span>
            </div>
        </section>
    `;

    cont.innerHTML = hoja1Html + hojasPlanillasHtml.join('');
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

// ==========================================================================
// CONSTRUCCIÓN DE FILAS DE ELEMENTOS Y GRUPOS BORNE A BORNE
// ==========================================================================
function construirFilasComponentesPDF() {
    if (estadoSim.components.length === 0) {
        return [`
            <tr>
                <td colspan="4" style="text-align:center; color:#64748b; font-style:italic; padding:10px;">
                    No hay elementos cargados en el tablero.
                </td>
            </tr>
        `];
    }

    const nombresColorPiloto = {
        '#22c55e': 'Verde',
        '#ef4444': 'Rojo',
        '#f59e0b': 'Ámbar',
        '#3b82f6': 'Azul'
    };

    return estadoSim.components.map(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return '';

        let parametros = '-';

        if (def.isPowerSource) {
            const v = comp.voltage ?? def.defaultVoltage ?? 220;
            const tipo = def.currentType === 'DC' ? 'DC' : 'AC';
            parametros = `${v}V ${tipo}`;
        } else if (def.isConverter || def.isTransformer) {
            const vIn = comp.voltageIn ?? def.defaultVoltageIn ?? 220;
            const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? 24;
            parametros = `Entrada: ${vIn}V → Salida: ${vOut}V`;
        } else if (comp.type === 'CONTACTOR_3P') {
            const ie = comp.ratedCurrent ?? 18;
            const cat = comp.utilCategory || 'AC-3';
            const bV = comp.coilVoltage ?? 220;
            const bT = comp.coilCurrentType || 'AC';
            const na = comp.auxNA ?? 1;
            const nc = comp.auxNC ?? 1;
            parametros = `${ie}A ${cat} • Bobina ${bV}V ${bT} • ${na}NA+${nc}NC`;
        } else if (comp.type === 'RELE_TERMICO_3P') {
            const rMin = comp.rangeMin ?? 9;
            const rMax = comp.rangeMax ?? 13;
            const ir = comp.settingIr ?? 12;
            const cl = comp.tripClass || '10A';
            const rst = comp.resetMode === 'AUTO' ? `Auto (${comp.autoResetSec ?? 5}s)` : 'Manual';
            parametros = `Rango ${rMin}-${rMax}A • Ir: ${ir}A • Cl. ${cl} • Rearme ${rst}`;
        } else if (comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B') {
            const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw).texto
                : `${comp.powerKw || 2.2}kW`;
            const tens = typeof obtenerTensionesMotor === 'function'
                ? obtenerTensionesMotor(comp).label
                : `${comp.nominalVoltage || 380}V`;
            const poles = comp.poles ?? (comp.type === 'MOTOR_1F' ? 2 : 4);
            const rpm = typeof calcularRpmNominalMotor === 'function'
                ? calcularRpmNominalMotor(comp).rpmNominal
                : 1445;
            const iNom = typeof calcularCorrienteNominalMotor === 'function'
                ? calcularCorrienteNominalMotor(comp)
                : 4.8;
            parametros = `${pot} • ${tens} • ${poles}P (${rpm} RPM) • In: ${iNom}A`;
        } else if (comp.type === 'BOBINA_TON' || comp.type === 'BOBINA_TOF') {
            const seg = ((comp.delayMs || 3000) / 1000).toFixed(1);
            parametros = `Retardo: ${seg} s (${comp.tag})`;
        } else if (comp.type === 'BOBINA_KM') {
            parametros = `Bobina instantánea (${comp.tag})`;
        } else if (comp.type === 'PILOTO') {
            const hex = (comp.color || '#22c55e').toLowerCase();
            parametros = `Color: ${nombresColorPiloto[hex] || comp.color || 'Verde'}`;
        } else if (comp.type === 'PULSADOR_NA' || comp.type === 'SELECTOR_01') {
            parametros = 'Normal Abierto (NA)';
        } else if (comp.type === 'PULSADOR_NC' || comp.type === 'SETA_EMERGENCIA') {
            parametros = 'Normal Cerrado (NC)';
        } else if (comp.type === 'FINAL_CARRERA') {
            parametros = 'Conmutado (11-12 NC / 11-14 NA)';
        } else if (comp.type.startsWith('CONTACTO_')) {
            parametros = `Vinculado a: ${comp.tag}`;
        } else if (def.interactive === 'TOGGLE') {
            parametros = `Estado inicial: ${comp.closed ? 'Cerrado' : 'Abierto'}`;
        }

        return `
            <tr>
                <td><strong>${escaparHtmlPdf(comp.tag || '-')}</strong></td>
                <td>${escaparHtmlPdf(def.nombre)}</td>
                <td>${escaparHtmlPdf(def.categoria)}</td>
                <td>${escaparHtmlPdf(parametros)}</td>
            </tr>
        `;
    }).filter(Boolean);
}

function construirGruposBorneABornePDF() {
    if (estadoSim.components.length === 0) return [];

    // Mapa coordenada -> cables incidentes
    const coordToWires = new Map();
    estadoSim.wires.forEach(w => {
        const k1 = `${w.x1},${w.y1}`;
        const k2 = `${w.x2},${w.y2}`;
        if (!coordToWires.has(k1)) coordToWires.set(k1, []);
        if (!coordToWires.has(k2)) coordToWires.set(k2, []);
        coordToWires.get(k1).push(w);
        coordToWires.get(k2).push(w);
    });

    // Mapa coordenada -> lista de pines de componentes ubicados allí
    const coordToPins = new Map();
    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        getWorldPins(comp).forEach(pin => {
            const k = `${pin.wx},${pin.wy}`;
            if (!coordToPins.has(k)) coordToPins.set(k, []);
            coordToPins.get(k).push({ comp, def, pin });
        });
    });

    const grupos = [];

    estadoSim.components.forEach(comp => {
        const def = IEC_CATALOGO[comp.type];
        if (!def) return;
        const wPins = getWorldPins(comp);
        if (wPins.length === 0) return;

        const pinRows = wPins.map(pin => {
            const startKey = `${pin.wx},${pin.wy}`;

            // Determinar sentido eléctrico del borne
            let sentidoTxt = 'Salida';
            let sentidoClass = 'is-out';
            if (pin.id === 'PE') {
                sentidoTxt = 'Tierra PE';
                sentidoClass = 'is-pe';
            } else if (def.isPowerSource) {
                sentidoTxt = 'Salida';
                sentidoClass = 'is-out';
            } else if (pin.dy < 0) {
                sentidoTxt = 'Entrada';
                sentidoClass = 'is-in';
            }

            // Recorrer red de cables desde el borne hasta los bornes destino
            const visitedNodes = new Set([startKey]);
            const queue = [startKey];
            const incidentWires = new Set();
            const destinos = [];
            const seenDestKeys = new Set();

            // Verificar contacto directo borne-a-borne sin tramo intermedio
            (coordToPins.get(startKey) || []).forEach(entry => {
                if (entry.comp.id === comp.id && entry.pin.id === pin.id) return;
                const dKey = `${entry.comp.id}:${entry.pin.id}`;
                if (!seenDestKeys.has(dKey)) {
                    seenDestKeys.add(dKey);
                    destinos.push(`${entry.comp.tag}:${entry.pin.label}`);
                }
            });

            while (queue.length > 0) {
                const currKey = queue.shift();
                const wiresHere = coordToWires.get(currKey) || [];

                for (const w of wiresHere) {
                    incidentWires.add(w);
                    const kA = `${w.x1},${w.y1}`;
                    const kB = `${w.x2},${w.y2}`;
                    const nextKey = kA === currKey ? kB : kA;

                    if (visitedNodes.has(nextKey)) continue;
                    visitedNodes.add(nextKey);

                    const pinsEnNodo = coordToPins.get(nextKey) || [];
                    if (pinsEnNodo.length > 0) {
                        pinsEnNodo.forEach(entry => {
                            if (entry.comp.id === comp.id && entry.pin.id === pin.id) return;
                            const dKey = `${entry.comp.id}:${entry.pin.id}`;
                            if (!seenDestKeys.has(dKey)) {
                                seenDestKeys.add(dKey);
                                const lbl = w.label ? ` (${w.label})` : '';
                                destinos.push(`${entry.comp.tag}:${entry.pin.label}${lbl}`);
                            }
                        });
                    }

                    // Continuar atravesando empalmes de cables
                    queue.push(nextKey);
                }
            }

            // Sección y referencia del conductor conectado
            const wireArr = [...incidentWires];
            let conductorTxt = '-';
            if (wireArr.length > 0) {
                const secciones = [...new Set(wireArr.map(w => `${w.section || '1.5'} mm²`))];
                const etiquetas = [...new Set(wireArr.map(w => w.label).filter(Boolean))];
                conductorTxt = secciones.join(' / ');
                if (etiquetas.length > 0) {
                    conductorTxt += ` [${etiquetas.join(', ')}]`;
                }
            }

            const destinosHtml = destinos.length > 0
                ? destinos.map(d => `<span class="sim-wire-dest-chip">${escaparHtmlPdf(d)}</span>`).join(' ')
                : `<span style="color:#94a3b8; font-style:italic;">Sin conexión</span>`;

            return {
                pinLabel: pin.label,
                sentidoTxt,
                sentidoClass,
                conductorTxt,
                destinosHtml
            };
        });

        grupos.push({
            compTag: comp.tag || '-',
            compNombre: def.nombre,
            pinRows
        });
    });

    return grupos;
}

function renderizarTbodyGrupoBornes(grupo, subRows, esContinuacion = false) {
    const tituloComp = esContinuacion
        ? `${escaparHtmlPdf(grupo.compTag)} <span style="font-weight:600; color:#64748b;">(cont.)</span>`
        : escaparHtmlPdf(grupo.compTag);

    const filasHtml = subRows.map((r, idx) => {
        const firstCell = idx === 0
            ? `<td rowspan="${subRows.length}" class="sim-borne-comp-cell">
                   <strong>${tituloComp}</strong><br>
                   <small style="color:#64748b;">${escaparHtmlPdf(grupo.compNombre)}</small>
               </td>`
            : '';

        return `
            <tr class="${idx === 0 ? 'sim-borne-group-start' : ''}">
                ${firstCell}
                <td><strong>${escaparHtmlPdf(r.pinLabel)}</strong></td>
                <td><span class="sim-borne-badge ${r.sentidoClass}">${escaparHtmlPdf(r.sentidoTxt)}</span></td>
                <td>${escaparHtmlPdf(r.conductorTxt)}</td>
                <td>${r.destinosHtml}</td>
            </tr>
        `;
    }).join('');

    return `<tbody>${filasHtml}</tbody>`;
}

 // ==========================================================================
// PAGINADOR DINÁMICO A4 (EVITA CORTES ENTRE HOJA 2, HOJA 3, ..., HOJA N)
// ==========================================================================
function paginarPlanillasEnHojasA4({ filasComponentes, gruposBornes, fechaHoy, totalElementos }) {
    const orientClass = estadoPdfA4.orientation === 'landscape' ? 'is-landscape' : 'is-portrait';

    // Contenedor oculto a escala 1:1 para medir alturas reales en píxeles
    const medidor = document.createElement('div');
    medidor.className = `pdf-container sim-a4-sheet ${orientClass}`;
    medidor.style.cssText = 'position:fixed; left:-99999px; top:0; visibility:hidden; pointer-events:none; zoom:1; transform:none;';

    medidor.innerHTML = `
        <section class="sim-a4-page sheet-page-data" id="probePageA4">
            <div class="sim-a4-header is-compact" id="probeHeaderA4">
                <div>
                    <h2 class="sim-a4-title" style="font-size: 14px;">${escaparHtmlPdf(estadoSim.nombreProyecto || 'Esquema Eléctrico')}</h2>
                    <div class="sim-a4-subtitle">Planilla Técnica de Elementos y Conexionado Borne a Borne (Entradas / Salidas)</div>
                </div>
                <div class="sim-a4-brand">
                    <div class="sim-a4-brand-name">VILLASER GESTIÓN</div>
                    <div style="font-size: 9px; color: #64748b;">Fecha: ${fechaHoy} • Hoja 99 / 99</div>
                </div>
            </div>

            <div class="sim-a4-section-label" id="probeLabelSec2">
                <span>2. Listado Técnico de Elementos y Componentes</span>
                <span style="font-weight: 600; color: #64748b;">Total: ${totalElementos} elementos</span>
            </div>

            <table class="sim-a4-table" id="probeTableSec2">
                <thead>
                    <tr>
                        <th style="width:12%;">Tag</th>
                        <th style="width:27%;">Tipo / Elemento</th>
                        <th style="width:21%;">Descripción Técnica</th>
                        <th style="width:40%;">Parámetros / Ajuste</th>
                    </tr>
                </thead>
                <tbody>${filasComponentes.join('')}</tbody>
            </table>

            <div class="sim-a4-section-label" id="probeLabelSec3" style="margin-top: 12px;">
                <span>3. Conexionado Borne a Borne (Entradas y Salidas por Elemento)</span>
                <span style="font-weight: 600; color: #64748b;">Referencia Origen → Destino</span>
            </div>

            <table class="sim-a4-table sim-borne-table" id="probeTableSec3">
                <thead>
                    <tr>
                        <th style="width:22%;">Elemento</th>
                        <th style="width:9%;">Borne</th>
                        <th style="width:12%;">Sentido</th>
                        <th style="width:18%;">Conductor</th>
                        <th style="width:39%;">Destino(s) Conectado(s)</th>
                    </tr>
                </thead>
                ${gruposBornes.map(g => renderizarTbodyGrupoBornes(g, g.pinRows, false)).join('')}
            </table>

            <div class="sim-a4-footer" id="probeFooterA4">
                <span>Documento generado desde Plataforma Villaser — Módulo Simulador Eléctrico</span>
                <span><b>Hoja 99 / 99</b> • Planilla de Borneras IEC 60617 / 60947</span>
            </div>
        </section>
    `;

    document.body.appendChild(medidor);

    const probePage = medidor.querySelector('#probePageA4');
    const csPage = getComputedStyle(probePage);
    const padVertical = (parseFloat(csPage.paddingTop) || 0) + (parseFloat(csPage.paddingBottom) || 0);
    const altoInteriorHoja = probePage.clientHeight - padVertical;

    const probeHeader = medidor.querySelector('#probeHeaderA4');
    const altoHeader = probeHeader.offsetHeight + (parseFloat(getComputedStyle(probeHeader).marginBottom) || 8);

    const probeFooter = medidor.querySelector('#probeFooterA4');
    const altoFooter = probeFooter.offsetHeight + (parseFloat(getComputedStyle(probeFooter).marginTop) || 6);

    // Margen de seguridad de 12px (~3mm) para evitar cualquier desborde sub-píxel
    const altoUtilPagina = Math.max(180, Math.floor(altoInteriorHoja - altoHeader - altoFooter - 12));

    // Alturas de Sección 2 (Elementos)
    const probeLabel2 = medidor.querySelector('#probeLabelSec2');
    const altoLabel2 = probeLabel2.offsetHeight + 6;
    const probeTable2 = medidor.querySelector('#probeTableSec2');
    const altoThead2 = probeTable2.querySelector('thead').offsetHeight;
    const alturasFilas2 = [...probeTable2.querySelectorAll('tbody tr')].map(tr => tr.offsetHeight);

    // Alturas de Sección 3 (Borne a Borne)
    const probeLabel3 = medidor.querySelector('#probeLabelSec3');
    const altoLabel3Base = probeLabel3.offsetHeight + 6;
    const probeTable3 = medidor.querySelector('#probeTableSec3');
    const altoThead3 = probeTable3.querySelector('thead').offsetHeight;
    const tbodies3 = [...probeTable3.querySelectorAll('tbody')];
    const alturasGrupos3 = tbodies3.map(tb => ({
        total: tb.offsetHeight,
        filas: [...tb.querySelectorAll('tr')].map(tr => tr.offsetHeight)
    }));

    document.body.removeChild(medidor);

    // Armado de páginas discretas
    const paginas = [];
    let paginaActual = { bloques: [], usado: 0 };

    const cerrarYAbrirPagina = () => {
        if (paginaActual.bloques.length > 0) {
            paginas.push(paginaActual);
        }
        paginaActual = { bloques: [], usado: 0 };
    };

    const theadSec2Html = `
        <thead>
            <tr>
                <th style="width:12%;">Tag</th>
                <th style="width:27%;">Tipo / Elemento</th>
                <th style="width:21%;">Descripción Técnica</th>
                <th style="width:40%;">Parámetros / Ajuste</th>
            </tr>
        </thead>
    `;

    const theadSec3Html = `
        <thead>
            <tr>
                <th style="width:22%;">Elemento</th>
                <th style="width:9%;">Borne</th>
                <th style="width:12%;">Sentido</th>
                <th style="width:18%;">Conductor</th>
                <th style="width:39%;">Destino(s) Conectado(s)</th>
            </tr>
        </thead>
    `;

    // 1) Distribuir Sección 2: Listado Técnico de Elementos
    let filasChunk2 = [];
    let esContinuacionSec2 = false;

    const volcarChunkSec2 = () => {
        if (filasChunk2.length === 0) return;
        const tituloSec2 = esContinuacionSec2
            ? '2. Listado Técnico de Elementos y Componentes (continuación)'
            : '2. Listado Técnico de Elementos y Componentes';
        paginaActual.bloques.push(`
            <div class="sim-a4-section-label">
                <span>${tituloSec2}</span>
                <span style="font-weight: 600; color: #64748b;">Total: ${totalElementos} elementos</span>
            </div>
            <table class="sim-a4-table">
                ${theadSec2Html}
                <tbody>${filasChunk2.join('')}</tbody>
            </table>
        `);
        filasChunk2 = [];
    };

    filasComponentes.forEach((filaHtml, idx) => {
        const altoFila = alturasFilas2[idx] || 24;
        const costoCabecera = filasChunk2.length === 0 ? (altoLabel2 + altoThead2) : 0;

        if (paginaActual.usado + costoCabecera + altoFila > altoUtilPagina && (paginaActual.usado > 0 || filasChunk2.length > 0)) {
            volcarChunkSec2();
            cerrarYAbrirPagina();
            esContinuacionSec2 = true;
        }

        if (filasChunk2.length === 0) {
            paginaActual.usado += altoLabel2 + altoThead2;
        }
        filasChunk2.push(filaHtml);
        paginaActual.usado += altoFila;
    });
    volcarChunkSec2();

    // 2) Distribuir Sección 3: Conexionado Borne a Borne (sin partir componentes ni rowspan)
    if (gruposBornes.length > 0) {
        let tbodiesChunk3 = [];
        let esContinuacionSec3 = false;

        const volcarChunkSec3 = () => {
            if (tbodiesChunk3.length === 0) return;
            const margenSup = paginaActual.bloques.length > 0 ? 'margin-top: 12px;' : '';
            const tituloSec3 = esContinuacionSec3
                ? '3. Conexionado Borne a Borne (continuación)'
                : '3. Conexionado Borne a Borne (Entradas y Salidas por Elemento)';
            paginaActual.bloques.push(`
                <div class="sim-a4-section-label" style="${margenSup}">
                    <span>${tituloSec3}</span>
                    <span style="font-weight: 600; color: #64748b;">Referencia Origen → Destino</span>
                </div>
                <table class="sim-a4-table sim-borne-table">
                    ${theadSec3Html}
                    ${tbodiesChunk3.join('')}
                </table>
            `);
            tbodiesChunk3 = [];
        };

        const altoMaxEnPaginaNueva = altoUtilPagina - (altoLabel3Base + altoThead3);

        gruposBornes.forEach((grupo, gIdx) => {
            const infoAlto = alturasGrupos3[gIdx] || { total: 40, filas: grupo.pinRows.map(() => 22) };
            const extraMargen = (paginaActual.bloques.length > 0 && tbodiesChunk3.length === 0) ? 12 : 0;
            const costoCabecera = tbodiesChunk3.length === 0 ? (altoLabel3Base + altoThead3 + extraMargen) : 0;

            // Caso A: El componente completo entra en la hoja actual
            if (paginaActual.usado + costoCabecera + infoAlto.total <= altoUtilPagina) {
                if (tbodiesChunk3.length === 0) {
                    paginaActual.usado += altoLabel3Base + altoThead3 + extraMargen;
                }
                tbodiesChunk3.push(renderizarTbodyGrupoBornes(grupo, grupo.pinRows, false));
                paginaActual.usado += infoAlto.total;
                return;
            }

            // Caso B: No entra en la hoja actual, pero SÍ entra entero en la hoja siguiente -> saltar página limpio
            if (infoAlto.total <= altoMaxEnPaginaNueva) {
                volcarChunkSec3();
                cerrarYAbrirPagina();
                esContinuacionSec3 = true;

                paginaActual.usado += altoLabel3Base + altoThead3;
                tbodiesChunk3.push(renderizarTbodyGrupoBornes(grupo, grupo.pinRows, false));
                paginaActual.usado += infoAlto.total;
                return;
            }

            // Caso C (respaldo): Componente gigante con más bornes de los que entran en 1 hoja completa -> dividir entre filas completas manteniendo rowspan válido
            let subFilas = [];
            let subAlto = 0;
            let yaPartioEsteGrupo = false;

            grupo.pinRows.forEach((pinRow, rIdx) => {
                const hRow = infoAlto.filas[rIdx] || 22;
                const extraCab = tbodiesChunk3.length === 0
                    ? (altoLabel3Base + altoThead3 + (paginaActual.bloques.length > 0 ? 12 : 0))
                    : 0;

                if (paginaActual.usado + extraCab + subAlto + hRow > altoUtilPagina && (paginaActual.usado > 0 || subFilas.length > 0)) {
                    if (subFilas.length > 0) {
                        if (tbodiesChunk3.length === 0) {
                            paginaActual.usado += altoLabel3Base + altoThead3 + (paginaActual.bloques.length > 0 ? 12 : 0);
                        }
                        tbodiesChunk3.push(renderizarTbodyGrupoBornes(grupo, subFilas, yaPartioEsteGrupo));
                        paginaActual.usado += subAlto;
                        subFilas = [];
                        subAlto = 0;
                        yaPartioEsteGrupo = true;
                    }
                    volcarChunkSec3();
                    cerrarYAbrirPagina();
                    esContinuacionSec3 = true;
                }

                subFilas.push(pinRow);
                subAlto += hRow;
            });

            if (subFilas.length > 0) {
                if (tbodiesChunk3.length === 0) {
                    paginaActual.usado += altoLabel3Base + altoThead3 + (paginaActual.bloques.length > 0 ? 12 : 0);
                }
                tbodiesChunk3.push(renderizarTbodyGrupoBornes(grupo, subFilas, yaPartioEsteGrupo));
                paginaActual.usado += subAlto;
            }
        });

        volcarChunkSec3();
    }

    if (paginaActual.bloques.length > 0) {
        paginas.push(paginaActual);
    }

    const totalPaginas = 1 + paginas.length;

    return paginas.map((pag, idx) => {
        const numHoja = idx + 2;
        return `
            <!-- ==================== HOJA ${numHoja}: PLANILLAS TÉCNICAS ==================== -->
            <section class="sim-a4-page sheet-page-data">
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
                        <div style="font-size: 9px; color: #64748b;">Fecha: ${fechaHoy} • Hoja ${numHoja} / ${totalPaginas}</div>
                    </div>
                </div>

                ${pag.bloques.join('')}

                <div class="sim-a4-footer">
                    <span>Documento generado desde Plataforma Villaser — Módulo Simulador Eléctrico</span>
                    <span><b>Hoja ${numHoja} / ${totalPaginas}</b> • Planilla de Borneras IEC 60617 / 60947</span>
                </div>
            </section>
        `;
    });
}

// ==========================================================================
// RENDERIZADO VECTORIAL DE ALTA RESOLUCIÓN DEL ESQUEMA PARA HOJA 1
// ==========================================================================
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
                    const pType = comp.powerCurrentType || 'AC';
                    const ratedI = comp.ratedCurrent ?? 18;
                    const bType = comp.coilCurrentType || 'AC';
                    const bVolt = comp.coilVoltage ?? 220;
                    const na = comp.auxNA ?? 1;
                    const nc = comp.auxNC ?? 1;
                    subInfo = `${pType} ${ratedI}A • Bob:${bVolt}V ${bType} • ${na}NA+${nc}NC`;
                } else if (comp.type === 'RELE_TERMICO_3P') {
                    const ir = comp.settingIr ?? 12;
                    const cl = comp.tripClass || '10A';
                    const rst = comp.resetMode === 'AUTO' ? 'Auto' : 'Man';
                    subInfo = `Ir:${ir}A • Cl.${cl} • ${rst}`;
                } else if (esMotor) {
                    const pot = typeof obtenerEtiquetaPotenciaMotor === 'function'
                        ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw).texto
                        : `${comp.powerKw || 2.2}kW`;
                    const tens = typeof obtenerTensionesMotor === 'function'
                        ? obtenerTensionesMotor(comp).label
                        : `${comp.nominalVoltage || 380}V`;
                    const rpm = typeof calcularRpmNominalMotor === 'function'
                        ? calcularRpmNominalMotor(comp).rpmNominal
                        : 1445;
                    const inVal = typeof calcularCorrienteNominalMotor === 'function'
                        ? calcularCorrienteNominalMotor(comp)
                        : 4.8;
                    subInfo = `${pot} • ${tens} • ${rpm}RPM • ${inVal}A`;
                }
            }

            if (mostrarNombre || subInfo) {
                octx.save();
                octx.font = 'bold 11px sans-serif';
                if (bounds.esHoriz) {
                    const cx = (bounds.minX + bounds.maxX) / 2;
                    const ty = bounds.minY - 8;
                    const fullTxt = (mostrarNombre && subInfo)
                        ? `${comp.tag} (${subInfo})`
                        : (mostrarNombre ? comp.tag : subInfo);
                    const tw = octx.measureText(fullTxt).width + 8;
                    octx.fillStyle = 'rgba(255, 255, 255, 0.94)';
                    octx.fillRect(cx - tw / 2, ty - 10, tw, 13);
                    octx.fillStyle = '#0f172a';
                    octx.textAlign = 'center';
                    octx.fillText(fullTxt, cx, ty);
                } else {
                    octx.fillStyle = '#0f172a';
                    octx.textAlign = 'left';
                    if (mostrarNombre) {
                        octx.fillText(comp.tag, bounds.maxX + 6, subInfo ? comp.y - 1 : comp.y + 4);
                    }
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

    return offCanvas.toDataURL('image/png', 1.0);
}

// ==========================================================================
// EXPORTACIÓN PDF (HTML2PDF) E IMPRESIÓN DIRECTA A4
// ==========================================================================
async function generarPDFSimulador() {
    if (typeof html2pdf === 'undefined') {
        mostrarToastSim('Error', 'No se cargó la librería html2pdf.');
        return;
    }

    const modal = document.getElementById('modalVistaPreviaSim');
    const hoja = document.getElementById('hojaA4Simulador');
    const btnDesc = document.getElementById('btnDescargarPdfSim');
    if (!modal || !hoja) return;

    const htmlOriginal = btnDesc ? btnDesc.innerHTML : '';
    if (btnDesc) {
        btnDesc.disabled = true;
        btnDesc.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> <span>Generando PDF...</span>';
    }

    const zoomPrevio = hoja.style.zoom;
    const watermarks = hoja.querySelectorAll('.sim-pdf-watermark');

    try {
        document.body.classList.add('is-exporting-pdf');
        modal.classList.add('is-exporting-pdf');
        hoja.classList.add('is-exporting-pdf');
        hoja.style.zoom = '1';
        hoja.style.transform = 'none';
        watermarks.forEach(w => { w.style.display = 'none'; });

        const nombreLimpio = (estadoSim.nombreProyecto || 'Esquema_Electrico')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^\w\-]+/g, '_')
            .replace(/^_+|_+$/g, '');

        const opt = {
            margin: 0,
            filename: `${nombreLimpio || 'Esquema_Electrico'}_A4.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: {
                scale: 2,
                useCORS: true,
                backgroundColor: '#ffffff',
                scrollX: 0,
                scrollY: 0
            },
            jsPDF: {
                unit: 'mm',
                format: 'a4',
                orientation: estadoPdfA4.orientation
            },
            pagebreak: {
                mode: ['css'],
                after: '.sim-a4-page:not(:last-child)'
            }
        };

        await html2pdf().set(opt).from(hoja).save();
        mostrarToastSim('PDF Descargado', 'El plano y las planillas se exportaron correctamente.');
    } catch (err) {
        console.error('Error generando PDF:', err);
        mostrarToastSim('Error PDF', 'No se pudo generar el archivo PDF.');
    } finally {
        watermarks.forEach(w => { w.style.display = ''; });
        document.body.classList.remove('is-exporting-pdf');
        modal.classList.remove('is-exporting-pdf');
        hoja.classList.remove('is-exporting-pdf');
        hoja.style.zoom = zoomPrevio;
        aplicarEstiloHojaA4();

        if (btnDesc) {
            btnDesc.disabled = false;
            btnDesc.innerHTML = htmlOriginal;
        }
    }
}

function imprimirHojaA4Sim() {
    window.print();
}
