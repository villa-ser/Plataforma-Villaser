/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 4/9: croquis-ambiente.js
   Modales y lógica de ambiente (forma Rect/L) y aberturas.
   ========================================================================== */

// =========================================================================
// AMBIENTE: PASOS, AJUSTE CONTINUO, MODAL RECT/L Y NOMBRE RÁPIDO
// =========================================================================

function cambiarPasoMedidaAmbiente(paso) {
    if (Math.abs(paso - 1.00) < 0.001) pasoMedidaAmbiente = 1.00;
    else if (Math.abs(paso - 0.05) < 0.001) pasoMedidaAmbiente = 0.05;
    else if (Math.abs(paso - 0.01) < 0.001) pasoMedidaAmbiente = 0.01;
    else pasoMedidaAmbiente = 0.10;

    document.querySelectorAll('.amb-step-pill').forEach(btn => {
        const val = parseFloat(btn.getAttribute('data-step'));
        btn.classList.toggle('active', Math.abs(val - pasoMedidaAmbiente) < 0.001);
    });
}

function iniciarAjusteMedidaContinuo(inputId, direccion) {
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
    document.getElementById('camposFormaL')?.classList.toggle('oculto', draftFormaModal !== 'L');
    actualizarPreviewModalAmbiente();
}

function invertirFormaL(eje) {
    if (eje === 'X') draftInvXModal = !draftInvXModal;
    else if (eje === 'Y') draftInvYModal = !draftInvYModal;
    actualizarPreviewModalAmbiente();
}

function actualizarPreviewModalAmbiente() {
    const svgEl = document.getElementById('previewModalAmbienteSvg');
    const lblSup = document.getElementById('previewModalAmbienteSup');
    if (!svgEl && !lblSup) return;

    const W = Math.max(1.0, parseFloat(document.getElementById('ambAncho')?.value) || 3.50);
    const L = Math.max(1.0, parseFloat(document.getElementById('ambLargo')?.value) || 3.20);
    const wA = Math.max(0.8, Math.min(W - 0.5, parseFloat(document.getElementById('ambAnchoAla')?.value) || (W * 0.52)));
    const lA = Math.max(0.8, Math.min(L - 0.5, parseFloat(document.getElementById('ambLargoAla')?.value) || (L * 0.52)));

    let area = W * L;
    let pts = [];
    if (draftFormaModal === 'L') {
        const cx1 = draftInvXModal ? 0 : wA;
        const cx2 = draftInvXModal ? (W - wA) : W;
        const cy1 = draftInvYModal ? 0 : lA;
        const cy2 = draftInvYModal ? (L - lA) : L;
        area = Math.max(0.5, W * L - (cx2 - cx1) * (cy2 - cy1));

        if (!draftInvXModal && !draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: cy1 }, { x: cx1, y: cy1 }, { x: cx1, y: L }, { x: 0, y: L }];
        } else if (draftInvXModal && !draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: cx2, y: L }, { x: cx2, y: cy1 }, { x: 0, y: cy1 }];
        } else if (!draftInvXModal && draftInvYModal) {
            pts = [{ x: 0, y: 0 }, { x: cx1, y: 0 }, { x: cx1, y: cy2 }, { x: W, y: cy2 }, { x: W, y: L }, { x: 0, y: L }];
        } else {
            pts = [{ x: cx2, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }, { x: 0, y: cy2 }, { x: cx2, y: cy2 }];
        }
    } else {
        pts = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: L }, { x: 0, y: L }];
    }

    if (lblSup) lblSup.innerText = `${area.toFixed(2).replace('.', ',')} m²`;

    if (svgEl) {
        const vbW = 200, vbH = 110, pad = 16;
        const esc = Math.min((vbW - pad * 2) / W, (vbH - pad * 2) / L);
        const ox = (vbW - W * esc) / 2;
        const oy = (vbH - L * esc) / 2;
        const polyStr = pts.map(p => `${(ox + p.x * esc).toFixed(1)},${(oy + p.y * esc).toFixed(1)}`).join(' ');
        svgEl.innerHTML = `<polygon points="${polyStr}" fill="rgba(35,116,225,0.14)" stroke="#2374E1" stroke-width="2" stroke-linejoin="round"/>`;
    }
}

function guardarConfigAmbiente() {
    const nuevoNombre = document.getElementById('ambNombre')?.value.trim() || 'Ambiente';
    const nuevoAncho = Math.max(1.0, parseFloat(document.getElementById('ambAncho')?.value) || 3.50);
    const nuevoLargo = Math.max(1.0, parseFloat(document.getElementById('ambLargo')?.value) || 3.20);
    const nuevoAlto = Math.max(2.0, parseFloat(document.getElementById('ambAlto')?.value) || 2.60);
    const nuevoDesp = Math.max(0, Math.min(50, parseFloat(document.getElementById('ambDesperdicio')?.value) || 10));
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

    // Ajustar aberturas para que no queden fuera de muro
    if (Array.isArray(estadoCroquis.aberturas)) {
        estadoCroquis.aberturas.forEach(ab => {
            const muroObj = poly.muros.find(m => m.id === (ab.muro || ab.pared));
            if (!muroObj) {
                ab.muro = 'SUR';
                const sur = poly.muros.find(m => m.id === 'SUR') || poly.muros[0];
                if (sur) {
                    ab.ancho = Math.min(parseFloat(ab.ancho) || 0.80, sur.len);
                    ab.offset = Math.min(parseFloat(ab.offset) || 0, Math.max(0, sur.len - ab.ancho));
                }
            } else {
                ab.ancho = Math.min(parseFloat(ab.ancho) || 0.80, muroObj.len);
                ab.offset = Math.min(parseFloat(ab.offset) || 0, Math.max(0, muroObj.len - ab.ancho));
            }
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
    if (Math.abs(paso - 1.00) < 0.001) pasoMedidaAbertura = 1.00;
    else if (Math.abs(paso - 0.05) < 0.001) pasoMedidaAbertura = 0.05;
    else if (Math.abs(paso - 0.01) < 0.001) pasoMedidaAbertura = 0.01;
    else pasoMedidaAbertura = 0.10;

    document.querySelectorAll('.ab-step-pill').forEach(btn => {
        const val = parseFloat(btn.getAttribute('data-step'));
        btn.classList.toggle('active', Math.abs(val - pasoMedidaAbertura) < 0.001);
    });
}

function iniciarAjusteMedidaAberturaContinuo(inputId, direccion) {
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
    const selMuro = document.getElementById('abMuro') || document.getElementById('abPared');
    if (selMuro) {
        const poly = obtenerGeometriaPoligonoAmbiente();
        selMuro.innerHTML = poly.muros.map(m => `<option value="${m.id}">${m.id} (${m.len.toFixed(2)} m)</option>`).join('');
    }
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
    const inpZ = document.getElementById('abZ');

    if (inpAncho) inpAncho.value = (ANCHOS_SUGERIDOS_ABERTURA[tipo] || 0.80).toFixed(2);
    if (tipo === 'PUERTA') {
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
    const muro = (document.getElementById('abMuro') || document.getElementById('abPared'))?.value || 'SUR';
    const ancho = Math.max(0.30, parseFloat(document.getElementById('abAncho')?.value) || 0.80);
    const offset = Math.max(0, parseFloat(document.getElementById('abOffset')?.value) || 0.30);
    const alto = Math.max(0.30, parseFloat(document.getElementById('abAlto')?.value) || (tipo === 'PUERTA' ? 2.05 : 1.10));
    const z = Math.max(0, parseFloat(document.getElementById('abZ')?.value) || (tipo === 'VENTANA' ? 1.00 : 0));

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