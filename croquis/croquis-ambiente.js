/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 4/9: croquis-ambiente.js
   Responsabilidad: Edición de dimensiones, forma Rect/L y CRUD de aberturas
                    (puertas, ventanas, ventanucos).
   Depende de:      1/9 (config/historial), 2/9 (polígono/clamp) y 3/9 (render).
   Alimenta a:      6/9 (ajustarAlturaAberturaSeleccionada, eliminarAberturaSeleccionada)
                    y 9/9 (panel Ambiente).
   Estado:          Cabecera provisional — pendiente lectura directa del archivo.
   ========================================================================== */


function cambiarPasoMedidaAmbiente(paso) {
    if (Math.abs(paso - 0.50) < 0.001) pasoMedidaAmbiente = 0.50;
    else if (Math.abs(paso - 0.01) < 0.001) pasoMedidaAmbiente = 0.01;
    else pasoMedidaAmbiente = 0.10;

    const es50 = Math.abs(pasoMedidaAmbiente - 0.50) < 0.001;
    const es10 = Math.abs(pasoMedidaAmbiente - 0.10) < 0.001;
    const es1  = Math.abs(pasoMedidaAmbiente - 0.01) < 0.001;

    document.getElementById('btnPasoMedida50')?.classList.toggle('primary-action', es50);
    document.getElementById('btnPasoMedida10')?.classList.toggle('primary-action', es10);
    document.getElementById('btnPasoMedida1')?.classList.toggle('primary-action', es1);
}

function iniciarAjusteMedidaContinuo(inputId, direccion, evt) {
    if (evt && evt.button !== undefined && evt.button !== 0) return;
    detenerAjusteMedidaContinuo();
    ajustarMedidaAmbiente(inputId, direccion);
    timerRepeatMedida = setTimeout(() => {
        intervalRepeatMedida = setInterval(() => {
            ajustarMedidaAmbiente(inputId, direccion);
        }, 90);
    }, 380);
}

function detenerAjusteMedidaContinuo() {
    if (timerRepeatMedida) { clearTimeout(timerRepeatMedida); timerRepeatMedida = null; }
    if (intervalRepeatMedida) { clearInterval(intervalRepeatMedida); intervalRepeatMedida = null; }
}

function ajustarMedidaAmbiente(inputId, direccion) {
    const input = document.getElementById(inputId);
    if (!input) return;

    const minVal = parseFloat(input.min) || 0.50;
    const maxVal = parseFloat(input.max) || 30.00;
    const actual = parseFloat(input.value) || minVal;
    let nuevo = Math.round((actual + direccion * pasoMedidaAmbiente) * 100) / 100;
    nuevo = Math.max(minVal, Math.min(maxVal, nuevo));
    input.value = nuevo.toFixed(2);

    if (inputId === 'ambAncho' || inputId === 'ambLargo' || inputId === 'ambAnchoAla' || inputId === 'ambLargoAla') {
        actualizarPreviewModalAmbiente();
    }
}

function abrirModalAmbiente() {
    const nomEl = document.getElementById('ambNombre');
    const ancEl = document.getElementById('ambAncho');
    const larEl = document.getElementById('ambLargo');
    const altEl = document.getElementById('ambAlto');
    const aAlaEl = document.getElementById('ambAnchoAla');
    const lAlaEl = document.getElementById('ambLargoAla');
    const despEl = document.getElementById('ambDesperdicio');

    if (nomEl) nomEl.value = estadoCroquis.nombre || 'Ambiente';
    if (ancEl) ancEl.value = (estadoCroquis.ancho || 3.50).toFixed(2);
    if (larEl) larEl.value = (estadoCroquis.largo || 3.20).toFixed(2);
    if (altEl) altEl.value = (estadoCroquis.alto || 2.60).toFixed(2);
    if (aAlaEl) aAlaEl.value = (estadoCroquis.anchoAla || 1.80).toFixed(2);
    if (lAlaEl) lAlaEl.value = (estadoCroquis.largoAla || 1.60).toFixed(2);
    if (despEl) despEl.value = String(estadoCroquis.desperdicio ?? 10);

    draftFormaModal = estadoCroquis.forma === 'L' ? 'L' : 'RECT';
    draftInvXModal = Boolean(estadoCroquis.invX);
    draftInvYModal = Boolean(estadoCroquis.invY);

    cambiarPasoMedidaAmbiente(pasoMedidaAmbiente);
    seleccionarFormaAmbiente(draftFormaModal);
    document.getElementById('modalAmbiente')?.classList.remove('oculto');
}

function cerrarModalAmbiente() {
    detenerAjusteMedidaContinuo();
    document.getElementById('modalAmbiente')?.classList.add('oculto');
}

function seleccionarFormaAmbiente(forma) {
    draftFormaModal = forma === 'L' ? 'L' : 'RECT';
    document.getElementById('btnFormaRect')?.classList.toggle('active', draftFormaModal === 'RECT');
    document.getElementById('btnFormaL')?.classList.toggle('active', draftFormaModal === 'L');
    document.getElementById('panelConfigFormaL')?.classList.toggle('oculto', draftFormaModal !== 'L');
    actualizarPreviewModalAmbiente();
}

function invertirFormaL(eje) {
    if (eje === 'X') draftInvXModal = !draftInvXModal;
    else if (eje === 'Y') draftInvYModal = !draftInvYModal;
    actualizarPreviewModalAmbiente();
}

function actualizarPreviewModalAmbiente() {
    const previewWrap = document.getElementById('previewFormaLModal');
    const lblResto = document.getElementById('txtResumenQuiebreL');
    const btnInvX = document.getElementById('btnInvLHorizontal');
    const btnInvY = document.getElementById('btnInvLVertical');
    const esL = draftFormaModal === 'L';

    const refPairs = [
        ['lblAmbAncho',    'wrapAmbAncho',    'croq-ref-w'],
        ['lblAmbLargo',    'wrapAmbLargo',    'croq-ref-l'],
        ['lblAmbAnchoAla', 'wrapAmbAnchoAla', 'croq-ref-w2'],
        ['lblAmbLargoAla', 'wrapAmbLargoAla', 'croq-ref-l2']
    ];
    refPairs.forEach(([lblId, wrapId, cls]) => {
        document.getElementById(lblId)?.classList.toggle(cls, esL);
        document.getElementById(wrapId)?.classList.toggle(cls, esL);
    });

    btnInvX?.classList.toggle('primary-action', draftInvXModal);
    btnInvY?.classList.toggle('primary-action', draftInvYModal);

    if (!previewWrap && !lblResto) return;

    const W = Math.max(1.0, parseFloat(document.getElementById('ambAncho')?.value) || 3.50);
    const L = Math.max(1.0, parseFloat(document.getElementById('ambLargo')?.value) || 3.20);
    const wA = Math.max(0.8, Math.min(W - 0.5, parseFloat(document.getElementById('ambAnchoAla')?.value) || (W * 0.52)));
    const lA = Math.max(0.8, Math.min(L - 0.5, parseFloat(document.getElementById('ambLargoAla')?.value) || (L * 0.52)));

    let area = W * L;
    let pts = [];
    let solidCx = W / 2;
    let solidCy = L / 2;

    if (esL) {
        const cx1 = draftInvXModal ? 0 : wA;
        const cx2 = draftInvXModal ? (W - wA) : W;
        const cy1 = draftInvYModal ? 0 : lA;
        const cy2 = draftInvYModal ? (L - lA) : L;
        area = Math.max(0.5, W * L - (cx2 - cx1) * (cy2 - cy1));

        if (!draftInvXModal && !draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: cy1 }, { x: cx1, y: cy1 }, { x: cx1, y: L }, { x: 0, y: L }];
            solidCx = wA / 2;
            solidCy = lA / 2;
        } else if (draftInvXModal && !draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: cx2, y: L }, { x: cx2, y: cy1 }, { x: 0, y: cy1 }];
            solidCx = W - wA / 2;
            solidCy = lA / 2;
        } else if (!draftInvXModal && draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: cx1, y: 0 }, { x: cx1, y: cy2 }, { x: W, y: cy2 }, { x: W, y: L }, { x: 0, y: L }];
            solidCx = wA / 2;
            solidCy = L - lA / 2;
        } else {
            pts = [{ x: cx2, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }, { x: 0, y: cy2 }, { x: cx2, y: cy2 }];
            solidCx = W - wA / 2;
            solidCy = L - lA / 2;
        }
    } else {
        pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }];
    }

    const restX = Math.max(0, W - wA);
    const restY = Math.max(0, L - lA);
    if (lblResto) {
        lblResto.textContent = esL
            ? `Tramos restantes: ${restX.toFixed(2).replace('.', ',')} m × ${restY.toFixed(2).replace('.', ',')} m • Sup: ${area.toFixed(2).replace('.', ',')} m²`
            : `Superficie total: ${area.toFixed(2).replace('.', ',')} m²`;
    }

    if (previewWrap) {
        const vbW = 200, vbH = 120, pad = 22;
        const esc = Math.min((vbW - pad * 2) / W, (vbH - pad * 2) / L);
        const ox = (vbW - W * esc) / 2;
        const oy = (vbH - L * esc) / 2;
        const sx = x => (ox + x * esc).toFixed(1);
        const sy = y => (oy + y * esc).toFixed(1);
        const polyStr = pts.map(p => `${sx(p.x)},${sy(p.y)}`).join(' ');

        let guiasSvg = '';
        if (esL) {
            const yX = draftInvYModal ? L : 0;
            const yXOff = draftInvYModal ? oy + L * esc + 13 : oy - 7;
            const xY = draftInvXModal ? W : 0;
            const xYOff = draftInvXModal ? ox + W * esc + 5 : ox - 5;
            const anchorY = draftInvXModal ? 'start' : 'end';

            const x2Start = draftInvXModal ? (W - wA) : 0;
            const x2End = draftInvXModal ? W : wA;
            const yX2 = draftInvYModal ? 0 : L;
            const yX2Off = draftInvYModal ? oy - 7 : oy + L * esc + 13;

            const y2Start = draftInvYModal ? (L - lA) : 0;
            const y2End = draftInvYModal ? L : lA;
            const xY2 = draftInvXModal ? 0 : W;
            const xY2Off = draftInvXModal ? ox - 5 : ox + W * esc + 5;
            const anchorY2 = draftInvXModal ? 'end' : 'start';

            guiasSvg = `
                <line x1="${sx(0)}" y1="${sy(yX)}" x2="${sx(W)}" y2="${sy(yX)}" stroke="#3b82f6" stroke-width="3.2" stroke-linecap="round"/>
                <text x="${(ox + (W * esc) / 2).toFixed(1)}" y="${yXOff.toFixed(1)}" fill="#3b82f6" font-size="9.5" font-weight="800" text-anchor="middle">X</text>

                <line x1="${sx(xY)}" y1="${sy(0)}" x2="${sx(xY)}" y2="${sy(L)}" stroke="#10b981" stroke-width="3.2" stroke-linecap="round"/>
                <text x="${xYOff.toFixed(1)}" y="${(oy + (L * esc) / 2 + 3).toFixed(1)}" fill="#10b981" font-size="9.5" font-weight="800" text-anchor="${anchorY}">Y</text>

                <line x1="${sx(x2Start)}" y1="${sy(yX2)}" x2="${sx(x2End)}" y2="${sy(yX2)}" stroke="#f97316" stroke-width="3.2" stroke-linecap="round"/>
                <text x="${(ox + ((x2Start + x2End) / 2) * esc).toFixed(1)}" y="${yX2Off.toFixed(1)}" fill="#f97316" font-size="9" font-weight="800" text-anchor="middle">X2</text>

                <line x1="${sx(xY2)}" y1="${sy(y2Start)}" x2="${sx(xY2)}" y2="${sy(y2End)}" stroke="#a855f7" stroke-width="3.2" stroke-linecap="round"/>
                <text x="${xY2Off.toFixed(1)}" y="${(oy + ((y2Start + y2End) / 2) * esc + 3).toFixed(1)}" fill="#a855f7" font-size="9" font-weight="800" text-anchor="${anchorY2}">Y2</text>
            `;
        }

        previewWrap.innerHTML = `<svg viewBox="0 0 ${vbW} ${vbH}" width="100%" style="max-width: 220px; height: auto; display: block; margin: 0 auto;" aria-label="Vista previa de forma del ambiente"><polygon points="${polyStr}" fill="rgba(35,116,225,0.14)" stroke="#2374E1" stroke-width="2" stroke-linejoin="round"/>${guiasSvg}<text x="${sx(solidCx)}" y="${(oy + solidCy * esc + 3).toFixed(1)}" fill="#2374E1" font-size="8.8" font-weight="800" text-anchor="middle">${area.toFixed(1).replace('.', ',')} m²</text></svg>`;
    }
}

function guardarConfigAmbiente() {
    const nuevoNombre = document.getElementById('ambNombre')?.value.trim() || 'Ambiente';
    const nuevoAncho = Math.max(1.0, parseFloat(document.getElementById('ambAncho')?.value) || 3.50);
    const nuevoLargo = Math.max(1.0, parseFloat(document.getElementById('ambLargo')?.value) || 3.20);
    const nuevoAlto = Math.max(2.0, Math.min(6.0, parseFloat(document.getElementById('ambAlto')?.value) || 2.60));
    const despRaw = parseFloat(document.getElementById('ambDesperdicio')?.value);
    const nuevoDesp = Number.isFinite(despRaw) ? Math.max(0, Math.min(50, despRaw)) : 10;
    const nuevoAnchoAla = Math.max(0.8, Math.min(nuevoAncho - 0.5, parseFloat(document.getElementById('ambAnchoAla')?.value) || (nuevoAncho * 0.52)));
    const nuevoLargoAla = Math.max(0.8, Math.min(nuevoLargo - 0.5, parseFloat(document.getElementById('ambLargoAla')?.value) || (nuevoLargo * 0.52)));

    registrarHistorialCroquis();

    estadoCroquis.nombre = nuevoNombre;
    estadoCroquis.forma = draftFormaModal === 'L' ? 'L' : 'RECT';
    estadoCroquis.ancho = redondearCm(nuevoAncho);
    estadoCroquis.largo = redondearCm(nuevoLargo);
    estadoCroquis.alto = redondearCm(nuevoAlto);
    estadoCroquis.anchoAla = redondearCm(nuevoAnchoAla);
    estadoCroquis.largoAla = redondearCm(nuevoLargoAla);
    estadoCroquis.invX = Boolean(draftInvXModal);
    estadoCroquis.invY = Boolean(draftInvYModal);
    estadoCroquis.desperdicio = nuevoDesp;

    const poly = obtenerGeometriaPoligonoAmbiente();
    const maxZAbertura = Math.max(0, estadoCroquis.alto - 0.20);

    // Ajustar aberturas para que no queden fuera de muro ni sobre el techo
    if (Array.isArray(estadoCroquis.aberturas)) {
        estadoCroquis.aberturas.forEach(ab => {
            const muroObj = poly.muros.find(m => m.id === (ab.muro || ab.pared));
            if (!muroObj) {
                const sur = poly.muros.find(m => m.id === 'SUR') || poly.muros[0];
                ab.muro = sur ? sur.id : 'SUR';
                if (sur) {
                    ab.ancho = Math.min(parseFloat(ab.ancho) || 0.80, sur.len);
                    ab.offset = Math.min(parseFloat(ab.offset) || 0, Math.max(0, sur.len - ab.ancho));
                }
            } else {
                ab.ancho = Math.min(parseFloat(ab.ancho) || 0.80, muroObj.len);
                ab.offset = Math.min(parseFloat(ab.offset) || 0, Math.max(0, muroObj.len - ab.ancho));
            }
            ab.z = redondearCm(Math.min(Math.max(0, parseFloat(ab.z) || 0), maxZAbertura));
        });
    }

    // Reubicar elementos dentro del polígono válido
    (estadoCroquis.elementos || []).forEach(el => {
        if (el.tipo === 'BOCA_TECHO' || el.tipo === 'ALIM_AMBIENTE') {
            el.z = estadoCroquis.alto;
        } else {
            el.z = Math.min(el.z ?? 1.10, estadoCroquis.alto);
        }

        const preset = PRESETS_ELEMENTOS[el.tipo];
        if (preset && preset.pared) {
            const snap = ajustarAParedCercana(el.x, el.y);
            el.x = snap.x;
            el.y = snap.y;
            el.muro = snap.muro;
        } else {
            const clamped = clampPuntoEnAmbiente(el.x, el.y, 0.15);
            el.x = clamped.x;
            el.y = clamped.y;
        }
    });

    cerrarModalAmbiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Ambiente Actualizado', `${estadoCroquis.nombre} (${calcularSuperficieAmbiente().toFixed(2)} m²).`);
}

function abrirModalEditarNombreAmbiente() {
    const inp = document.getElementById('inputNombreAmbienteRapido');
    if (inp) inp.value = estadoCroquis.nombre || '';
    document.getElementById('modalNombreAmbiente')?.classList.remove('oculto');
    setTimeout(() => inp?.focus(), 60);
}

function cerrarModalNombreAmbiente() {
    document.getElementById('modalNombreAmbiente')?.classList.add('oculto');
}

function guardarNombreAmbienteRapido() {
    const inp = document.getElementById('inputNombreAmbienteRapido');
    const nuevo = inp ? inp.value.trim() : '';
    if (!nuevo) {
        mostrarAlertaCorp('Nombre vacío', 'Ingresá un nombre para el ambiente.');
        return;
    }
    registrarHistorialCroquis();
    estadoCroquis.nombre = nuevo;
    cerrarModalNombreAmbiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Nombre actualizado', `Ambiente: ${nuevo}`);
}

// =========================================================================
// ABERTURAS: PASOS, MODAL Y AJUSTE CONTEXTUAL
// =========================================================================

function cambiarPasoMedidaAbertura(paso) {
    if (Math.abs(paso - 0.05) < 0.001) pasoMedidaAbertura = 0.05;
    else if (Math.abs(paso - 0.01) < 0.001) pasoMedidaAbertura = 0.01;
    else pasoMedidaAbertura = 0.10;

    const es10 = Math.abs(pasoMedidaAbertura - 0.10) < 0.001;
    const es5  = Math.abs(pasoMedidaAbertura - 0.05) < 0.001;
    const es1  = Math.abs(pasoMedidaAbertura - 0.01) < 0.001;

    document.getElementById('btnPasoAb10')?.classList.toggle('primary-action', es10);
    document.getElementById('btnPasoAb5')?.classList.toggle('primary-action', es5);
    document.getElementById('btnPasoAb1')?.classList.toggle('primary-action', es1);
}

function iniciarAjusteMedidaAberturaContinuo(inputId, direccion, evt) {
    if (evt && evt.button !== undefined && evt.button !== 0) return;
    detenerAjusteMedidaAberturaContinuo();
    ajustarMedidaAbertura(inputId, direccion);
    timerRepeatMedidaAb = setTimeout(() => {
        intervalRepeatMedidaAb = setInterval(() => {
            ajustarMedidaAbertura(inputId, direccion);
        }, 90);
    }, 380);
}

function detenerAjusteMedidaAberturaContinuo() {
    if (timerRepeatMedidaAb) { clearTimeout(timerRepeatMedidaAb); timerRepeatMedidaAb = null; }
    if (intervalRepeatMedidaAb) { clearInterval(intervalRepeatMedidaAb); intervalRepeatMedidaAb = null; }
}

function ajustarMedidaAbertura(inputId, direccion) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const minVal = parseFloat(input.min) || 0.00;
    const maxVal = parseFloat(input.max) || 15.00;
    const actual = parseFloat(input.value) || 0;
    let nuevo = Math.round((actual + direccion * pasoMedidaAbertura) * 100) / 100;
    nuevo = Math.max(minVal, Math.min(maxVal, nuevo));
    input.value = nuevo.toFixed(2);
}

function abrirModalAbertura() {
    const selMuro = document.getElementById('abPared') || document.getElementById('abMuro');
    if (selMuro) {
        const poly = obtenerGeometriaPoligonoAmbiente();
        selMuro.innerHTML = poly.muros.map(m => `<option value="${m.id}">${m.id} (${m.len.toFixed(2)} m)</option>`).join('');
    }
    cambiarPasoMedidaAbertura(pasoMedidaAbertura);
    actualizarAnchoSugeridoAbertura();
    document.getElementById('modalAbertura')?.classList.remove('oculto');
}

function cerrarModalAbertura() {
    detenerAjusteMedidaAberturaContinuo();
    document.getElementById('modalAbertura')?.classList.add('oculto');
}

function actualizarAnchoSugeridoAbertura() {
    const tipo = document.getElementById('abTipo')?.value || 'PUERTA';
    const inpAncho = document.getElementById('abAncho');
    const inpAlto = document.getElementById('abAlto');
    const inpZ = document.getElementById('abAlturaZ') || document.getElementById('abZ');
    const rowAltura = document.getElementById('rowAbAlturaModal');
    const requiereAntepecho = (tipo === 'VENTANA' || tipo === 'VENTANUCO');

    rowAltura?.classList.toggle('oculto', !requiereAntepecho);
    if (inpAncho) inpAncho.value = (ANCHOS_SUGERIDOS_ABERTURA[tipo] || 0.80).toFixed(2);

    if (tipo === 'PUERTA' || tipo === 'PUERTA_DOBLE') {
        if (inpAlto) inpAlto.value = '2.05';
        if (inpZ) inpZ.value = '0.00';
    } else if (tipo === 'VENTANA') {
        if (inpAlto) inpAlto.value = '1.10';
        if (inpZ) inpZ.value = '1.00';
    } else if (tipo === 'VENTANUCO') {
        if (inpAlto) inpAlto.value = '0.45';
        if (inpZ) inpZ.value = '1.80';
    } else {
        if (inpAlto) inpAlto.value = '2.10';
        if (inpZ) inpZ.value = '0.00';
    }
}

function agregarAbertura() {
    const tipo = document.getElementById('abTipo')?.value || 'PUERTA';
    const muro = (document.getElementById('abPared') || document.getElementById('abMuro'))?.value || 'SUR';
    const anchoRaw = parseFloat(document.getElementById('abAncho')?.value);
    const ancho = Math.max(0.30, Number.isFinite(anchoRaw) ? anchoRaw : (ANCHOS_SUGERIDOS_ABERTURA[tipo] || 0.80));
    const offsetRaw = parseFloat(document.getElementById('abOffset')?.value);
    const offset = Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0.20;

    const altoDefaults = {
        PUERTA:       2.05,
        PUERTA_DOBLE: 2.05,
        VENTANA:      1.10,
        VENTANUCO:    0.45,
        VANOS:        2.10
    };
    const altoRaw = parseFloat(document.getElementById('abAlto')?.value);
    const alto = Math.max(0.30, Number.isFinite(altoRaw) ? altoRaw : (altoDefaults[tipo] || 1.10));

    const requiereAntepecho = (tipo === 'VENTANA' || tipo === 'VENTANUCO');
    const zDefault = tipo === 'VENTANUCO' ? 1.80 : (tipo === 'VENTANA' ? 1.00 : 0.00);
    const zRaw = parseFloat((document.getElementById('abAlturaZ') || document.getElementById('abZ'))?.value);
    const maxZAbertura = Math.max(0, (estadoCroquis.alto || 2.60) - 0.20);
    const z = requiereAntepecho
        ? Math.max(0, Math.min(maxZAbertura, Number.isFinite(zRaw) ? zRaw : zDefault))
        : 0;

    const poly = obtenerGeometriaPoligonoAmbiente();
    const muroObj = poly.muros.find(m => m.id === muro) || poly.muros[0];
    const maxLen = muroObj ? muroObj.len : estadoCroquis.ancho;
    const anchoFinal = Math.min(ancho, maxLen);
    const offsetFinal = Math.min(offset, Math.max(0, maxLen - anchoFinal));

    registrarHistorialCroquis();
    if (!Array.isArray(estadoCroquis.aberturas)) estadoCroquis.aberturas = [];
    estadoCroquis.aberturas.push({
        tipo,
        muro: muroObj ? muroObj.id : muro,
        offset: redondearCm(offsetFinal),
        ancho: redondearCm(anchoFinal),
        alto: redondearCm(alto),
        z: redondearCm(z),
        fijado: false
    });

    aberturaSeleccionadaIndex = estadoCroquis.aberturas.length - 1;
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;

    cerrarModalAbertura();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Abertura agregada', `${ETIQUETAS_ABERTURA[tipo] || tipo} en muro ${muroObj ? muroObj.id : muro}.`);
}

function eliminarAbertura(idx) {
    if (!Array.isArray(estadoCroquis.aberturas) || !estadoCroquis.aberturas[idx]) return;
    registrarHistorialCroquis();
    estadoCroquis.aberturas.splice(idx, 1);
    if (aberturaSeleccionadaIndex === idx) aberturaSeleccionadaIndex = null;
    else if (aberturaSeleccionadaIndex !== null && aberturaSeleccionadaIndex > idx) aberturaSeleccionadaIndex--;
    if (arrastrandoAberturaIndex !== null) arrastrandoAberturaIndex = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function ajustarAlturaAberturaSeleccionada(delta) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = estadoCroquis.aberturas[aberturaSeleccionadaIndex];
    if (!ab || ab.fijado) return;
    registrarHistorialCroquis();
    const paso = pasoJoystick || 0.05;
    const nuevoZ = Math.max(0, Math.min((estadoCroquis.alto || 2.60) - 0.20, (parseFloat(ab.z) || 0) + delta * paso));
    ab.z = redondearCm(nuevoZ);
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function ajustarAnchoAberturaSeleccionada(delta) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = estadoCroquis.aberturas[aberturaSeleccionadaIndex];
    if (!ab || ab.fijado) return;
    const poly = obtenerGeometriaPoligonoAmbiente();
    const muroObj = poly.muros.find(m => m.id === (ab.muro || ab.pared));
    const maxLen = muroObj ? muroObj.len : estadoCroquis.ancho;

    registrarHistorialCroquis();
    const paso = pasoJoystick || 0.05;
    const nuevoAncho = Math.max(0.30, Math.min(maxLen, (parseFloat(ab.ancho) || 0.80) + delta * paso));
    ab.ancho = redondearCm(nuevoAncho);
    ab.offset = redondearCm(Math.min(parseFloat(ab.offset) || 0, Math.max(0, maxLen - ab.ancho)));
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function toggleFijarAberturaSeleccionada() {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = estadoCroquis.aberturas[aberturaSeleccionadaIndex];
    if (!ab) return;
    ab.fijado = !ab.fijado;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast(ab.fijado ? 'Abertura fijada' : 'Abertura liberada', ab.fijado ? 'Bloqueada contra arrastre accidental.' : 'Ya podés moverla libremente.');
}

function eliminarAberturaSeleccionada() {
    if (aberturaSeleccionadaIndex === null) return;
    eliminarAbertura(aberturaSeleccionadaIndex);
    mostrarToast('Eliminada', 'Se quitó la abertura del muro.');
}
