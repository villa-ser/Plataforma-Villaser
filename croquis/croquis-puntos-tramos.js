/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 5/9: croquis-puntos-tramos.js
   CRUD de puntos/cajas, tramos 2.5D, hilos libres y caños/cables existentes.
   ========================================================================== */

// =========================================================================
// PUNTOS / CAJAS: ALTA, COLOCACIÓN, DUPLICADO, BORRADO Y EDICIÓN
// =========================================================================

function agregarElementoRapido(tipo) {
    const preset = PRESETS_ELEMENTOS[tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    elementoPendienteColocar = tipo;
    origenConexionId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;

    if (modoInteraccion === 'CONECTAR') {
        cambiarModoInteraccion('MOVER');
    } else {
        actualizarBotonesColocacionPendiente();
    }

    cerrarAcordeonRibbon();
    if (window.innerWidth < 992) {
        cerrarCajonCroquis();
    }
    mostrarToast('Tocá el croquis', `Tocá donde querés ubicar: ${preset.label}.`);
}

function colocarElementoEnCoordenada(clientX, clientY) {
    const tipo = elementoPendienteColocar;
    if (!tipo) return;

    const svg = document.querySelector('#ui-svg-croquis svg');
    if (!svg) return;

    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = ((clientX - rect.left) / rect.width) * SVG_VIEWBOX_W;
    const py = ((clientY - rect.top) / rect.height) * SVG_VIEWBOX_H;

    const preset = PRESETS_ELEMENTOS[tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    const geom = calcularGeometriaPlano(SVG_VIEWBOX_W, SVG_VIEWBOX_H);
    const zBase = tipo === 'BOCA_TECHO' || tipo === 'ALIM_AMBIENTE'
        ? (estadoCroquis.alto || 2.60)
        : (preset.zDefault ?? 1.10);

    const fProj = modoVista3D ? factorEscalaPerspectiva3D(zBase, estadoCroquis.alto || 2.60) : 1;
    const cx = geom.ox + geom.pxW / 2;
    const cy = geom.oy + geom.pxL / 2;
    const planoX = cx + (px - cx) / fProj;
    const planoY = cy + (py - cy) / fProj;

    const rx = (planoX - geom.ox) / geom.escala;
    const ry = (planoY - geom.oy) / geom.escala;

    let x = 0, y = 0, muro = 'TECHO';
    if (preset.pared) {
        const snap = ajustarAParedCercana(rx, ry);
        x = snap.x;
        y = snap.y;
        muro = snap.muro;
    } else {
        const pt = clampPuntoEnAmbiente(rx, ry, 0.15);
        x = pt.x;
        y = pt.y;
        muro = 'TECHO';
    }

    registrarHistorialCroquis();
    const nuevo = {
        id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        tipo,
        tag: generarSiguienteTag(tipo),
        x,
        y,
        z: redondearCm(Math.min(zBase, estadoCroquis.alto || 2.60)),
        muro,
        circ: preset.circ || 'C1',
        nota: '',
        fijado: false
    };

    estadoCroquis.elementos.push(nuevo);
    elementoSeleccionadoId = nuevo.id;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    elementoPendienteColocar = null;

    actualizarBotonesColocacionPendiente();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Punto Ubicado', `${nuevo.tag} (${preset.label}) en ${muro}.`);
}

function duplicarElementoSeleccionado() {
    if (!elementoSeleccionadoId) return;
    const orig = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!orig) return;

    registrarHistorialCroquis();
    const preset = PRESETS_ELEMENTOS[orig.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    let x = orig.x;
    let y = orig.y;
    let muro = orig.muro || 'TECHO';

    if (preset.pared) {
        const snap = ajustarAParedCercana(orig.x + 0.35, orig.y + 0.35);
        x = snap.x;
        y = snap.y;
        muro = snap.muro;
    } else {
        const pt = clampPuntoEnAmbiente(orig.x + 0.35, orig.y + 0.35, 0.15);
        x = pt.x;
        y = pt.y;
        muro = 'TECHO';
    }

    const copia = {
        ...orig,
        id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        tag: generarSiguienteTag(orig.tipo),
        x,
        y,
        muro,
        fijado: false
    };

    estadoCroquis.elementos.push(copia);
    elementoSeleccionadoId = copia.id;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Duplicado', `Se creó ${copia.tag} a partir de ${orig.tag}.`);
}

function eliminarElementoSeleccionado() {
    if (!elementoSeleccionadoId) return;
    const id = elementoSeleccionadoId;
    const el = estadoCroquis.elementos.find(e => e.id === id);
    registrarHistorialCroquis();

    estadoCroquis.elementos = estadoCroquis.elementos.filter(e => e.id !== id);
    estadoCroquis.tramos = estadoCroquis.tramos.filter(t => t.desde !== id && t.hasta !== id);

    if (elementoSeleccionadoId === id) elementoSeleccionadoId = null;
    if (origenConexionId === id) origenConexionId = null;

    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Eliminado', `Se quitó ${el?.tag || 'el punto'} y sus tramos asociados.`);
}

function abrirModalEditarElemento() {
    if (!elementoSeleccionadoId) return;
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    const tagInp = document.getElementById('editElTag');
    const tipoSel = document.getElementById('editElTipo');
    const circSel = document.getElementById('editElCirc');
    const zInp = document.getElementById('editElZ');
    const notaInp = document.getElementById('editElNota');

    if (tagInp) tagInp.value = el.tag || '';
    if (tipoSel) tipoSel.value = el.tipo || 'TOMA_10A';
    if (circSel) circSel.value = el.circ || 'C1';
    if (zInp) zInp.value = (el.z ?? 1.10).toFixed(2);
    if (notaInp) notaInp.value = el.nota || '';

    document.getElementById('modalElemento')?.classList.remove('oculto');
}

function cerrarModalElemento() {
    document.getElementById('modalElemento')?.classList.add('oculto');
}

function actualizarAlturaPorTipo() {
    const tipo = document.getElementById('editElTipo')?.value;
    const zInp = document.getElementById('editElZ');
    if (!tipo || !zInp) return;
    const preset = PRESETS_ELEMENTOS[tipo];
    if (!preset) return;
    const zVal = tipo === 'BOCA_TECHO' || tipo === 'ALIM_AMBIENTE'
        ? (estadoCroquis.alto || 2.60)
        : (preset.zDefault ?? 1.10);
    zInp.value = Math.min(zVal, estadoCroquis.alto || 2.60).toFixed(2);
}

function guardarEdicionElemento() {
    if (!elementoSeleccionadoId) return;
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    const nuevoTag = document.getElementById('editElTag')?.value.trim().toUpperCase() || el.tag;
    const nuevoTipo = document.getElementById('editElTipo')?.value || el.tipo;
    const nuevoCirc = document.getElementById('editElCirc')?.value || el.circ || 'C1';
    const nuevoZ = Math.max(0, Math.min(estadoCroquis.alto || 2.60, parseFloat(document.getElementById('editElZ')?.value) || 0));
    const nuevaNota = document.getElementById('editElNota')?.value.trim() || '';

    registrarHistorialCroquis();
    el.tag = nuevoTag;
    el.tipo = nuevoTipo;
    el.circ = nuevoCirc;
    el.z = redondearCm(nuevoZ);
    el.nota = nuevaNota;

    const preset = PRESETS_ELEMENTOS[nuevoTipo] || PRESETS_ELEMENTOS.TOMA_10A;
    if (preset.pared) {
        const snap = ajustarAParedCercana(el.x, el.y);
        el.x = snap.x;
        el.y = snap.y;
        el.muro = snap.muro;
    } else {
        const pt = clampPuntoEnAmbiente(el.x, el.y, 0.15);
        el.x = pt.x;
        el.y = pt.y;
        el.muro = (nuevoTipo === 'CODO_CANERIA' || nuevoTipo === 'ALIM_AMBIENTE') ? 'LOSA / RECTA' : 'TECHO';
    }

    cerrarModalElemento();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Punto Actualizado', `${el.tag} (${preset.label}).`);
}

// =========================================================================
// TRAMOS 2.5D: CONEXIÓN, HILOS LIBRES, EXISTENTES Y EDICIÓN
// =========================================================================

function actualizarResumenHilosLibre(prefijoId = 'tramo') {
    const f  = Math.max(0, parseInt(document.getElementById(`${prefijoId}HilosF`)?.value, 10)  || 0);
    const n  = Math.max(0, parseInt(document.getElementById(`${prefijoId}HilosN`)?.value, 10)  || 0);
    const r  = Math.max(0, parseInt(document.getElementById(`${prefijoId}HilosR`)?.value, 10)  || 0);
    const pe = Math.max(0, parseInt(document.getElementById(`${prefijoId}HilosPE`)?.value, 10) || 0);
    const total = f + n + r + pe;

    const partes = [];
    if (f > 0)  partes.push(`${f}F`);
    if (n > 0)  partes.push(`${n}N`);
    if (r > 0)  partes.push(`${r}R`);
    if (pe > 0) partes.push(`${pe}PE`);

    const lbl = document.getElementById(`${prefijoId}HilosResumen`);
    if (lbl) {
        lbl.innerText = total > 0 ? `${total} conductor/es (${partes.join(' + ')})` : '0 conductores';
    }
}

function cargarHilosEnPanelLibre(prefijoId, hilos) {
    const h = hilos || { f: 1, n: 1, r: 0, pe: 1 };
    const setVal = (suf, val) => {
        const el = document.getElementById(`${prefijoId}Hilos${suf}`);
        if (el) el.value = String(Math.max(0, parseInt(val, 10) || 0));
    };
    setVal('F', h.f);
    setVal('N', h.n);
    setVal('R', h.r);
    setVal('PE', h.pe);
    actualizarResumenHilosLibre(prefijoId);
}

function leerHilosDesdePanelLibre(prefijoId) {
    return {
        f:  Math.max(0, Math.min(10, parseInt(document.getElementById(`${prefijoId}HilosF`)?.value, 10)  || 0)),
        n:  Math.max(0, Math.min(10, parseInt(document.getElementById(`${prefijoId}HilosN`)?.value, 10)  || 0)),
        r:  Math.max(0, Math.min(10, parseInt(document.getElementById(`${prefijoId}HilosR`)?.value, 10)  || 0)),
        pe: Math.max(0, Math.min(10, parseInt(document.getElementById(`${prefijoId}HilosPE`)?.value, 10) || 0))
    };
}

function ajustarHiloLibre(prefijoId, letra, delta) {
    const input = document.getElementById(`${prefijoId}Hilos${letra}`);
    if (!input) return;
    const actual = parseInt(input.value, 10) || 0;
    input.value = String(Math.max(0, Math.min(10, actual + delta)));
    actualizarResumenHilosLibre(prefijoId);
}

function actualizarEstadoExistenteTramo(prefijoId = 'tramo') {
    const chkCano = document.getElementById(`${prefijoId}CanoExistente`);
    const chkCables = document.getElementById(`${prefijoId}CablesExistentes`);
    const selTipoCano = document.getElementById(`${prefijoId}TipoCano`);
    const panelHilos = document.getElementById(`${prefijoId}PanelHilos`);
    const aviso = document.getElementById(`${prefijoId}ExistenteAviso`);

    const canoEx = Boolean(chkCano?.checked);
    const cablesEx = Boolean(chkCables?.checked);

    if (selTipoCano) {
        selTipoCano.disabled = canoEx;
        selTipoCano.style.opacity = canoEx ? '0.55' : '1';
    }
    if (panelHilos) {
        panelHilos.style.opacity = cablesEx ? '0.55' : '1';
    }
    if (aviso) {
        if (canoEx && cablesEx) {
            aviso.innerText = 'Caño y cables existentes: no suman al cómputo de compra (solo referencia visual).';
            aviso.classList.remove('oculto');
        } else if (canoEx) {
            aviso.innerText = 'Caño existente: se excluye del cómputo de cañería; los cables sí se calculan.';
            aviso.classList.remove('oculto');
        } else if (cablesEx) {
            aviso.innerText = 'Cables existentes: se excluyen del cómputo de conductores; el caño sí se calcula.';
            aviso.classList.remove('oculto');
        } else {
            aviso.classList.add('oculto');
        }
    }
}

function activarConfiguracionLibreTramo(prefijoId = 'tramo') {
    const selRol = document.getElementById(`${prefijoId}Rol`);
    if (selRol) selRol.value = 'LIBRE';
    sincronizarSeccionPorRol(prefijoId);
}

function sincronizarSeccionPorRol(prefijoId = 'tramo') {
    const rol = document.getElementById(`${prefijoId}Rol`)?.value || 'ALIM_TUG';
    const def = CONFIG_DEFAULT_POR_ROL[rol] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG;
    const panelLibre = document.getElementById(`${prefijoId}PanelLibre`);
    const esLibre = rol === 'LIBRE';

    if (panelLibre) {
        panelLibre.classList.toggle('oculto', !esLibre);
    }

    const selSec = document.getElementById(`${prefijoId}Seccion`);
    const selCirc = document.getElementById(`${prefijoId}Circuito`);
    if (!esLibre) {
        if (selSec) selSec.value = def.seccion;
        if (selCirc) selCirc.value = def.circuito;
        cargarHilosEnPanelLibre(prefijoId, def);
    } else {
        actualizarResumenHilosLibre(prefijoId);
    }
}

function conectarDosCajas(idA, idB) {
    const a = estadoCroquis.elementos.find(e => e.id === idA);
    const b = estadoCroquis.elementos.find(e => e.id === idB);
    if (!a || !b) return;

    const existente = estadoCroquis.tramos.find(
        t => (t.desde === idA && t.hasta === idB) || (t.desde === idB && t.hasta === idA)
    );
    if (existente) {
        tramoSeleccionadoId = existente.id;
        elementoSeleccionadoId = null;
        aberturaSeleccionadaIndex = null;
        renderizarTodoCroquis();
        mostrarToast('Tramo Seleccionado', `${a.tag} → ${b.tag} ya existe.`);
        return;
    }

    registrarHistorialCroquis();
    const via = inferirViaTramo(a, b);
    let rol = 'ALIM_TUG';
    if (a.tipo === 'LLAVE_1P' || b.tipo === 'LLAVE_1P') rol = 'RETORNO_1';
    else if (a.tipo === 'LLAVE_2P' || b.tipo === 'LLAVE_2P') rol = 'RETORNO_2';
    else if (a.tipo === 'LLAVE_3P' || b.tipo === 'LLAVE_3P') rol = 'RETORNO_3';
    else if (a.tipo === 'LLAVE_COMB' || b.tipo === 'LLAVE_COMB') rol = 'COMB_IDA';
    else if (a.tipo === 'BOCA_TECHO' || b.tipo === 'BOCA_TECHO' || a.tipo === 'APLIQUE' || b.tipo === 'APLIQUE') rol = 'ALIM_IUG';
    else if (a.tipo === 'TOMA_20A' || b.tipo === 'TOMA_20A') rol = 'ALIM_TUE';

    const def = CONFIG_DEFAULT_POR_ROL[rol] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG;
    const nuevo = normalizarTramo({
        id: 'tr_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        desde: idA,
        hasta: idB,
        via,
        tipoCano: via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO',
        canoExistente: false,
        cablesExistentes: false,
        rol,
        hilos: null,
        circuito: a.circ || b.circ || def.circuito,
        seccion: def.seccion,
        curva: 0.14,
        fijado: false,
        nota: ''
    }, estadoCroquis.elementos);

    estadoCroquis.tramos.push(nuevo);
    tramoSeleccionadoId = nuevo.id;
    elementoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Conectado', `${a.tag} → ${b.tag} (${via}).`);
}

function abrirModalTramoManual() {
    if (estadoCroquis.elementos.length < 2) {
        mostrarAlertaCorp('Faltan puntos', 'Necesitás al menos 2 puntos en el plano para conectar un tramo.');
        return;
    }
    const opts = estadoCroquis.elementos
        .map(e => `<option value="${escapeHtml(e.id)}">[${escapeHtml(e.tag)}] ${escapeHtml(PRESETS_ELEMENTOS[e.tipo]?.label || e.tipo)}</option>`)
        .join('');

    const selDesde = document.getElementById('tramoDesde');
    const selHasta = document.getElementById('tramoHasta');
    if (selDesde) selDesde.innerHTML = opts;
    if (selHasta) {
        selHasta.innerHTML = opts;
        selHasta.selectedIndex = 1;
    }

    const selRol = document.getElementById('tramoRol');
    if (selRol) selRol.value = 'ALIM_TUG';
    const selVia = document.getElementById('tramoVia');
    if (selVia) selVia.value = 'TECHO';
    const selTipoCano = document.getElementById('tramoTipoCano');
    if (selTipoCano) selTipoCano.value = 'CORRUGADO';
    const chkCano = document.getElementById('tramoCanoExistente');
    if (chkCano) chkCano.checked = false;
    const chkCables = document.getElementById('tramoCablesExistentes');
    if (chkCables) chkCables.checked = false;

    sincronizarSeccionPorRol('tramo');
    actualizarEstadoExistenteTramo('tramo');
    document.getElementById('modalTramo')?.classList.remove('oculto');
}

function cerrarModalTramo() {
    document.getElementById('modalTramo')?.classList.add('oculto');
}

function guardarTramoManual() {
    const desde = document.getElementById('tramoDesde')?.value;
    const hasta = document.getElementById('tramoHasta')?.value;
    if (!desde || !hasta || desde === hasta) {
        mostrarAlertaCorp('Selección inválida', 'Elegí dos puntos diferentes para conectar el tramo.');
        return;
    }

    const rol = document.getElementById('tramoRol')?.value || 'ALIM_TUG';
    const via = document.getElementById('tramoVia')?.value || 'TECHO';
    const tipoCano = document.getElementById('tramoTipoCano')?.value || (via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');
    const canoExistente = Boolean(document.getElementById('tramoCanoExistente')?.checked);
    const cablesExistentes = Boolean(document.getElementById('tramoCablesExistentes')?.checked);
    const circuito = document.getElementById('tramoCircuito')?.value || 'C2';
    const seccion = document.getElementById('tramoSeccion')?.value || '2.5';
    const hilos = rol === 'LIBRE' ? leerHilosDesdePanelLibre('tramo') : null;
    const nota = document.getElementById('tramoNota')?.value.trim() || '';

    registrarHistorialCroquis();
    const nuevo = normalizarTramo({
        id: 'tr_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        desde,
        hasta,
        via,
        tipoCano,
        canoExistente,
        cablesExistentes,
        rol,
        hilos,
        circuito,
        seccion,
        curva: 0.14,
        fijado: false,
        nota
    }, estadoCroquis.elementos);

    estadoCroquis.tramos.push(nuevo);
    tramoSeleccionadoId = nuevo.id;
    elementoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;

    cerrarModalTramo();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Agregado', 'Canalización 2.5D incorporada al plano.');
}

function flexionarTramoSeleccionado(delta) {
    if (!tramoSeleccionadoId) return;
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr || tr.fijado) return;
    registrarHistorialCroquis();
    tr.curva = Math.max(-0.90, Math.min(0.90, redondearCm((tr.curva || 0) + delta)));
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function toggleFijarTramoSeleccionado() {
    if (!tramoSeleccionadoId) return;
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;
    registrarHistorialCroquis();
    tr.fijado = !tr.fijado;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast(tr.fijado ? 'Tramo fijado' : 'Tramo liberado', tr.fijado ? 'Curvatura bloqueada.' : 'Curvatura editable.');
}

function ciclarViaTramoSeleccionado() {
    if (!tramoSeleccionadoId) return;
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr || tr.fijado) return;
    const orden = ['TECHO', 'PARED', 'CONTRAPISO', 'CABLE_CANAL'];
    const idx = orden.indexOf(tr.via || 'TECHO');
    const sig = orden[(idx + 1) % orden.length];
    cambiarViaTramo(tr.id, sig);
}

function abrirModalEditarTramo() {
    if (!tramoSeleccionadoId) return;
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;

    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    const lbl = document.getElementById('editTramoLabel');
    if (lbl) lbl.innerText = `${a?.tag || '?'} → ${b?.tag || '?'}`;

    const selRol = document.getElementById('editTramoRol');
    if (selRol) selRol.value = tr.rol || 'ALIM_TUG';
    const selVia = document.getElementById('editTramoVia');
    if (selVia) selVia.value = tr.via || 'TECHO';
    const selTipoCano = document.getElementById('editTramoTipoCano');
    if (selTipoCano) selTipoCano.value = tr.tipoCano || 'CORRUGADO';
    const chkCano = document.getElementById('editTramoCanoExistente');
    if (chkCano) chkCano.checked = Boolean(tr.canoExistente);
    const chkCables = document.getElementById('editTramoCablesExistentes');
    if (chkCables) chkCables.checked = Boolean(tr.cablesExistentes);
    const selCirc = document.getElementById('editTramoCircuito');
    if (selCirc) selCirc.value = tr.circuito || 'C2';
    const selSec = document.getElementById('editTramoSeccion');
    if (selSec) selSec.value = tr.seccion || '2.5';
    const inpNota = document.getElementById('editTramoNota');
    if (inpNota) inpNota.value = tr.nota || '';

    if (tr.rol === 'LIBRE') {
        document.getElementById('editTramoPanelLibre')?.classList.remove('oculto');
        cargarHilosEnPanelLibre('editTramo', obtenerConductoresDeTramo(tr));
    } else {
        document.getElementById('editTramoPanelLibre')?.classList.add('oculto');
        cargarHilosEnPanelLibre('editTramo', CONFIG_DEFAULT_POR_ROL[tr.rol] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG);
    }

    actualizarEstadoExistenteTramo('editTramo');
    actualizarPreviewLongitudEditTramo();
    document.getElementById('modalEditarTramo')?.classList.remove('oculto');
}

function cerrarModalEditarTramo() {
    document.getElementById('modalEditarTramo')?.classList.add('oculto');
}

function actualizarPreviewLongitudEditTramo() {
    if (!tramoSeleccionadoId) return;
    const tr = estadoCroquis.tramos.find(t => t.id === tramoSeleccionadoId);
    if (!tr) return;
    const viaTemp = document.getElementById('editTramoVia')?.value || tr.via;
    const len = calcularLongitudTramo25D({ ...tr, via: viaTemp });
    const el = document.getElementById('editTramoLongitudPreview');
    if (el) el.innerText = `${len.toFixed(2)} m (2.5D)`;
}

function guardarEdicionTramo() {
    if (!tramoSeleccionadoId) return;
    const idx = estadoCroquis.tramos.findIndex(t => t.id === tramoSeleccionadoId);
    if (idx === -1) return;

    const tr = estadoCroquis.tramos[idx];
    const rol = document.getElementById('editTramoRol')?.value || tr.rol || 'ALIM_TUG';
    const via = document.getElementById('editTramoVia')?.value || tr.via || 'TECHO';
    const tipoCano = document.getElementById('editTramoTipoCano')?.value || tr.tipoCano || 'CORRUGADO';
    const canoExistente = Boolean(document.getElementById('editTramoCanoExistente')?.checked);
    const cablesExistentes = Boolean(document.getElementById('editTramoCablesExistentes')?.checked);
    const circuito = document.getElementById('editTramoCircuito')?.value || tr.circuito || 'C2';
    const seccion = document.getElementById('editTramoSeccion')?.value || tr.seccion || '2.5';
    const nota = document.getElementById('editTramoNota')?.value.trim() || '';
    const hilos = rol === 'LIBRE' ? leerHilosDesdePanelLibre('editTramo') : null;

    registrarHistorialCroquis();
    estadoCroquis.tramos[idx] = normalizarTramo({
        ...tr,
        rol,
        via,
        tipoCano,
        canoExistente,
        cablesExistentes,
        circuito,
        seccion,
        hilos,
        nota
    }, estadoCroquis.elementos);

    cerrarModalEditarTramo();
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Actualizado', 'Configuración 2.5D guardada.');
}

function eliminarTramoSeleccionado() {
    if (!tramoSeleccionadoId) return;
    eliminarTramo(tramoSeleccionadoId);
}

function cambiarViaTramo(id, nuevaVia) {
    const tr = estadoCroquis.tramos.find(t => t.id === id);
    if (!tr) return;
    registrarHistorialCroquis();
    tr.via = nuevaVia;
    if (nuevaVia === 'CABLE_CANAL' && tr.tipoCano === 'CORRUGADO') {
        tr.tipoCano = 'CABLE_CANAL';
    }
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function eliminarTramo(id) {
    registrarHistorialCroquis();
    estadoCroquis.tramos = estadoCroquis.tramos.filter(t => t.id !== id);
    if (tramoSeleccionadoId === id) tramoSeleccionadoId = null;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast('Tramo Eliminado', 'Se quitó la canalización del cómputo.');
}