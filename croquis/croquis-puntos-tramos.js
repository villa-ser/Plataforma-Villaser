/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 5/9: croquis-puntos-tramos.js
   Responsabilidad: CRUD de puntos/cajas, tramos 2.5D, panel de hilos libres
                    (F/N/R/PE) y flags de caño/cables existentes.
   Depende de:      1/9 (presets/roles/historial), 2/9 (geometría/longitud) y
                    8/9 (guardarEstadoLocal en runtime).
   Alimenta a:      6/9 (interacción/edición), 9/9 (listas y render integral).
   DOM clave:       #modalElemento, #modalTramo, #modalEditarTramo.
   ========================================================================== */


function agregarElementoRapido(tipo) {
    const preset = PRESETS_ELEMENTOS[tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    elementoPendienteColocar = tipo;
    origenConexionId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;

    if (String(modoInteraccion || '').toLowerCase() === 'conectar') {
        cambiarModoInteraccion('mover');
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
    const zBase = (tipo === 'BOCA_TECHO' || tipo === 'ALIM_AMBIENTE' || tipo === 'CODO_CANERIA')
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
        muro = (tipo === 'CODO_CANERIA' || tipo === 'ALIM_AMBIENTE') ? 'LOSA / RECTA' : 'TECHO';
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
        muro = (orig.tipo === 'CODO_CANERIA' || orig.tipo === 'ALIM_AMBIENTE') ? 'LOSA / RECTA' : 'TECHO';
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

    const tagInp = document.getElementById('elTag');
    const tipoSel = document.getElementById('elTipo');
    const circSel = document.getElementById('elCircuito');
    const zInp = document.getElementById('elZ');
    const xInp = document.getElementById('elX');
    const yInp = document.getElementById('elY');
    const notaInp = document.getElementById('elNota');

    const zNum = Number.isFinite(parseFloat(el.z)) ? parseFloat(el.z) : 1.10;
    const xNum = Number.isFinite(parseFloat(el.x)) ? parseFloat(el.x) : 0;
    const yNum = Number.isFinite(parseFloat(el.y)) ? parseFloat(el.y) : 0;

    if (tagInp) tagInp.value = el.tag || '';
    if (tipoSel) tipoSel.value = el.tipo || 'TOMA_10A';
    if (circSel) circSel.value = el.circ || 'C1';
    if (zInp) zInp.value = zNum.toFixed(2);
    if (xInp) xInp.value = xNum.toFixed(2);
    if (yInp) yInp.value = yNum.toFixed(2);
    if (notaInp) notaInp.value = el.nota || '';

    document.getElementById('modalElemento')?.classList.remove('oculto');
}

function cerrarModalElemento() {
    document.getElementById('modalElemento')?.classList.add('oculto');
}

function actualizarAlturaPorTipo() {
    const tipo = document.getElementById('elTipo')?.value;
    const zInp = document.getElementById('elZ');
    if (!tipo || !zInp) return;
    const preset = PRESETS_ELEMENTOS[tipo];
    if (!preset) return;
    const zVal = (tipo === 'BOCA_TECHO' || tipo === 'ALIM_AMBIENTE' || tipo === 'CODO_CANERIA')
        ? (estadoCroquis.alto || 2.60)
        : (preset.zDefault ?? 1.10);
    zInp.value = Math.min(zVal, estadoCroquis.alto || 2.60).toFixed(2);
}

function guardarEdicionElemento() {
    if (!elementoSeleccionadoId) return;
    const el = estadoCroquis.elementos.find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    const altoAmb = estadoCroquis.alto || 2.60;
    const nuevoTag = document.getElementById('elTag')?.value.trim().toUpperCase() || el.tag;
    const nuevoTipo = document.getElementById('elTipo')?.value || el.tipo;
    const nuevoCirc = document.getElementById('elCircuito')?.value || el.circ || 'C1';
    const rawZ = parseFloat(document.getElementById('elZ')?.value);
    const rawX = parseFloat(document.getElementById('elX')?.value);
    const rawY = parseFloat(document.getElementById('elY')?.value);

    const nuevoZ = Math.max(0, Math.min(altoAmb, Number.isFinite(rawZ) ? rawZ : (el.z ?? 0)));
    const nuevoX = Number.isFinite(rawX) ? rawX : el.x;
    const nuevoY = Number.isFinite(rawY) ? rawY : el.y;
    const nuevaNota = document.getElementById('elNota')?.value.trim() || '';

    registrarHistorialCroquis();
    el.tag = nuevoTag;
    el.tipo = nuevoTipo;
    el.circ = nuevoCirc;
    el.z = redondearCm(nuevoZ);
    el.x = nuevoX;
    el.y = nuevoY;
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

// Mapa centralizado de IDs reales en croquis/index.html para #modalTramo y #modalEditarTramo
function obtenerIdsPanelTramo(prefijoId = 'tramo') {
    const sufCap = prefijoId === 'editTramo' ? 'EditTramo' : 'Tramo';
    return {
        desde: prefijoId === 'editTramo' ? null : 'tramoDesde',
        hasta: prefijoId === 'editTramo' ? null : 'tramoHasta',
        rol: `${prefijoId}Rol`,
        via: `${prefijoId}Via`,
        tipoCano: `${prefijoId}TipoCano`,
        circuito: `${prefijoId}Circuito`,
        seccion: `${prefijoId}Seccion`,
        canoExistente: `${prefijoId}CanoExistente`,
        cablesExistentes: `${prefijoId}CablesExistentes`,
        avisoExistente: `avisoExistente${sufCap}`,
        panelLibre: `panelHilosLibre${sufCap}`,
        resumenLibre: `resumenHilosLibre${sufCap}`,
        hiloF: `${prefijoId}HiloF`,
        hiloN: `${prefijoId}HiloN`,
        hiloR: `${prefijoId}HiloR`,
        hiloPE: `${prefijoId}HiloPE`,
        nota: `${prefijoId}Nota`
    };
}

function leerHilosDesdePanelLibre(prefijoId = 'tramo') {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const leerNum = (id) => {
        const val = parseInt(document.getElementById(id)?.textContent, 10) || 0;
        return Math.max(0, Math.min(10, val));
    };
    return {
        f:  leerNum(ids.hiloF),
        n:  leerNum(ids.hiloN),
        r:  leerNum(ids.hiloR),
        pe: leerNum(ids.hiloPE)
    };
}

function actualizarResumenHilosLibre(prefijoId = 'tramo') {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const { f, n, r, pe } = leerHilosDesdePanelLibre(prefijoId);
    const total = f + n + r + pe;

    const partes = [];
    if (f > 0)  partes.push(`${f}F`);
    if (n > 0)  partes.push(`${n}N`);
    if (r > 0)  partes.push(`${r}R`);
    if (pe > 0) partes.push(`${pe}PE`);

    const lbl = document.getElementById(ids.resumenLibre);
    if (lbl) {
        lbl.textContent = total > 0
            ? `${total} ${total === 1 ? 'hilo' : 'hilos'} (${partes.join(' + ')})`
            : '0 hilos';
    }
}

function cargarHilosEnPanelLibre(prefijoId, hilos) {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const h = hilos || { f: 1, n: 1, r: 0, pe: 1 };
    const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(Math.max(0, Math.min(10, parseInt(val, 10) || 0)));
    };
    setTxt(ids.hiloF, h.f);
    setTxt(ids.hiloN, h.n);
    setTxt(ids.hiloR, h.r);
    setTxt(ids.hiloPE, h.pe);
    actualizarResumenHilosLibre(prefijoId);
}

function ajustarHiloLibre(prefijoId, letra, delta) {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const mapa = {
        f: ids.hiloF,
        n: ids.hiloN,
        r: ids.hiloR,
        pe: ids.hiloPE
    };
    const targetId = mapa[String(letra || '').toLowerCase()];
    if (!targetId) return;
    const el = document.getElementById(targetId);
    if (!el) return;
    const actual = parseInt(el.textContent, 10) || 0;
    el.textContent = String(Math.max(0, Math.min(10, actual + delta)));
    actualizarResumenHilosLibre(prefijoId);
}

function actualizarEstadoExistenteTramo(prefijoId = 'tramo') {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const chkCano = document.getElementById(ids.canoExistente);
    const chkCables = document.getElementById(ids.cablesExistentes);
    const selTipoCano = document.getElementById(ids.tipoCano);
    const panelLibre = document.getElementById(ids.panelLibre);
    const aviso = document.getElementById(ids.avisoExistente);

    const canoEx = Boolean(chkCano?.checked);
    const cablesEx = Boolean(chkCables?.checked);

    if (selTipoCano) {
        selTipoCano.disabled = canoEx;
        selTipoCano.style.opacity = canoEx ? '0.55' : '1';
    }
    if (panelLibre) {
        panelLibre.style.opacity = cablesEx ? '0.55' : '1';
    }
    if (aviso) {
        if (canoEx && cablesEx) {
            aviso.textContent = 'Caño y cables existentes: no suman al cómputo de compra (solo referencia visual).';
            aviso.classList.remove('oculto');
        } else if (canoEx) {
            aviso.textContent = 'Caño existente: se excluye del cómputo de cañería; los cables sí se calculan.';
            aviso.classList.remove('oculto');
        } else if (cablesEx) {
            aviso.textContent = 'Cables existentes: se excluyen del cómputo de conductores; el caño sí se calcula.';
            aviso.classList.remove('oculto');
        } else {
            aviso.classList.add('oculto');
        }
    }
}

function activarConfiguracionLibreTramo(prefijoId = 'tramo') {
    const ids = obtenerIdsPanelTramo(prefijoId);
    const selRol = document.getElementById(ids.rol);
    if (selRol) selRol.value = 'PERSONALIZADO';
    sincronizarSeccionPorRol(prefijoId);
    document.getElementById(ids.panelLibre)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function sincronizarSeccionPorRol(rolIdOPrefijo = 'tramo', seccionIdOpcional = null, circuitoIdOpcional = null) {
    let prefijoId = String(rolIdOPrefijo || 'tramo');
    if (prefijoId === 'editTramoRol') prefijoId = 'editTramo';
    else if (prefijoId === 'tramoRol') prefijoId = 'tramo';
    else if (prefijoId.endsWith('Rol')) prefijoId = prefijoId.slice(0, -3);

    const ids = obtenerIdsPanelTramo(prefijoId);
    const rolEl = document.getElementById(seccionIdOpcional ? rolIdOPrefijo : ids.rol);
    const secEl = document.getElementById(seccionIdOpcional || ids.seccion);
    const circEl = document.getElementById(circuitoIdOpcional || ids.circuito);
    const panelLibre = document.getElementById(ids.panelLibre);

    const rolRaw = rolEl?.value || 'ALIM_TUG';
    const rolCanon = (typeof ALIAS_ROLES_TRAMO !== 'undefined' && ALIAS_ROLES_TRAMO[rolRaw])
        ? ALIAS_ROLES_TRAMO[rolRaw]
        : rolRaw;
    const def = CONFIG_DEFAULT_POR_ROL[rolCanon] || CONFIG_DEFAULT_POR_ROL[rolRaw] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG;
    const esLibre = rolCanon === 'PERSONALIZADO';

    if (panelLibre) {
        panelLibre.classList.toggle('oculto', !esLibre);
    }

    if (!esLibre) {
        if (secEl) secEl.value = def.seccion;
        if (circEl) circEl.value = def.circuito;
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
    if (a.tipo === 'LLAVE_1P' || b.tipo === 'LLAVE_1P') rol = 'BAJADA_1P';
    else if (a.tipo === 'LLAVE_2P' || b.tipo === 'LLAVE_2P') rol = 'BAJADA_2P';
    else if (a.tipo === 'LLAVE_3P' || b.tipo === 'LLAVE_3P') rol = 'BAJADA_3P';
    else if (a.tipo === 'LLAVE_COMB' || b.tipo === 'LLAVE_COMB') rol = 'COMBINACION';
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

    const ids = obtenerIdsPanelTramo('tramo');
    const selDesde = document.getElementById(ids.desde);
    const selHasta = document.getElementById(ids.hasta);
    if (selDesde) selDesde.innerHTML = opts;
    if (selHasta) {
        selHasta.innerHTML = opts;
        selHasta.selectedIndex = 1;
    }

    const selRol = document.getElementById(ids.rol);
    if (selRol) selRol.value = 'ALIM_TUG';
    const selVia = document.getElementById(ids.via);
    if (selVia) selVia.value = 'TECHO';
    const selTipoCano = document.getElementById(ids.tipoCano);
    if (selTipoCano) selTipoCano.value = 'CORRUGADO';
    const chkCano = document.getElementById(ids.canoExistente);
    if (chkCano) chkCano.checked = false;
    const chkCables = document.getElementById(ids.cablesExistentes);
    if (chkCables) chkCables.checked = false;
    const inpNota = document.getElementById(ids.nota);
    if (inpNota) inpNota.value = '';

    sincronizarSeccionPorRol('tramo');
    actualizarEstadoExistenteTramo('tramo');
    document.getElementById('modalTramo')?.classList.remove('oculto');
}

function cerrarModalTramo() {
    document.getElementById('modalTramo')?.classList.add('oculto');
}

function guardarTramoManual() {
    const ids = obtenerIdsPanelTramo('tramo');
    const desde = document.getElementById(ids.desde)?.value;
    const hasta = document.getElementById(ids.hasta)?.value;
    if (!desde || !hasta || desde === hasta) {
        mostrarAlertaCorp('Selección inválida', 'Elegí dos puntos diferentes para conectar el tramo.');
        return;
    }

    const rolRaw = document.getElementById(ids.rol)?.value || 'ALIM_TUG';
    const rol = (typeof ALIAS_ROLES_TRAMO !== 'undefined' && ALIAS_ROLES_TRAMO[rolRaw])
        ? ALIAS_ROLES_TRAMO[rolRaw]
        : rolRaw;
    const via = document.getElementById(ids.via)?.value || 'TECHO';
    const tipoCano = document.getElementById(ids.tipoCano)?.value || (via === 'CABLE_CANAL' ? 'CABLE_CANAL' : 'CORRUGADO');
    const canoExistente = Boolean(document.getElementById(ids.canoExistente)?.checked);
    const cablesExistentes = Boolean(document.getElementById(ids.cablesExistentes)?.checked);
    const circuito = document.getElementById(ids.circuito)?.value || 'C2';
    const seccion = document.getElementById(ids.seccion)?.value || '2.5';
    const hilos = rol === 'PERSONALIZADO' ? leerHilosDesdePanelLibre('tramo') : null;
    const nota = document.getElementById(ids.nota)?.value.trim() || '';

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

    const ids = obtenerIdsPanelTramo('editTramo');
    const selRol = document.getElementById(ids.rol);
    const selVia = document.getElementById(ids.via);
    const selTipoCano = document.getElementById(ids.tipoCano);
    const chkCano = document.getElementById(ids.canoExistente);
    const chkCables = document.getElementById(ids.cablesExistentes);
    const selCirc = document.getElementById(ids.circuito);
    const selSec = document.getElementById(ids.seccion);
    const inpNota = document.getElementById(ids.nota);
    const panelLibre = document.getElementById(ids.panelLibre);

    const rolRaw = tr.rol || 'ALIM_TUG';
    const rolCanon = (typeof ALIAS_ROLES_TRAMO !== 'undefined' && ALIAS_ROLES_TRAMO[rolRaw])
        ? ALIAS_ROLES_TRAMO[rolRaw]
        : rolRaw;
    const existeEnSelect = selRol ? Array.from(selRol.options).some(opt => opt.value === rolCanon) : false;
    const mostrarComoLibre = rolCanon === 'PERSONALIZADO' || !existeEnSelect;

    if (selRol) selRol.value = mostrarComoLibre ? 'PERSONALIZADO' : rolCanon;
    if (selVia) selVia.value = tr.via || 'TECHO';
    if (selTipoCano) selTipoCano.value = tr.tipoCano || 'CORRUGADO';
    if (chkCano) chkCano.checked = Boolean(tr.canoExistente);
    if (chkCables) chkCables.checked = Boolean(tr.cablesExistentes);
    if (selCirc) selCirc.value = tr.circuito || 'C2';
    if (selSec) selSec.value = String(tr.seccion || '2.5').replace(',', '.');
    if (inpNota) inpNota.value = tr.nota || '';

    if (mostrarComoLibre) {
        panelLibre?.classList.remove('oculto');
        cargarHilosEnPanelLibre('editTramo', obtenerConductoresDeTramo(tr));
    } else {
        panelLibre?.classList.add('oculto');
        cargarHilosEnPanelLibre('editTramo', tr.hilos || CONFIG_DEFAULT_POR_ROL[rolCanon] || CONFIG_DEFAULT_POR_ROL.ALIM_TUG);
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

    const ids = obtenerIdsPanelTramo('editTramo');
    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    const viaTemp = document.getElementById(ids.via)?.value || tr.via;
    const len = calcularLongitudTramo25D({ ...tr, via: viaTemp });

    const headerInfo = document.getElementById('editTramoHeaderInfo');
    if (headerInfo) {
        headerInfo.textContent = `${a?.tag || '?'} → ${b?.tag || '?'} • Longitud 2.5D: ${len.toFixed(2).replace('.', ',')} m`;
    }
}

function guardarEdicionTramo() {
    if (!tramoSeleccionadoId) return;
    const idx = estadoCroquis.tramos.findIndex(t => t.id === tramoSeleccionadoId);
    if (idx === -1) return;

    const ids = obtenerIdsPanelTramo('editTramo');
    const tr = estadoCroquis.tramos[idx];
    const rolRaw = document.getElementById(ids.rol)?.value || tr.rol || 'ALIM_TUG';
    const rol = (typeof ALIAS_ROLES_TRAMO !== 'undefined' && ALIAS_ROLES_TRAMO[rolRaw])
        ? ALIAS_ROLES_TRAMO[rolRaw]
        : rolRaw;
    const via = document.getElementById(ids.via)?.value || tr.via || 'TECHO';
    const tipoCano = document.getElementById(ids.tipoCano)?.value || tr.tipoCano || 'CORRUGADO';
    const canoExistente = Boolean(document.getElementById(ids.canoExistente)?.checked);
    const cablesExistentes = Boolean(document.getElementById(ids.cablesExistentes)?.checked);
    const circuito = document.getElementById(ids.circuito)?.value || tr.circuito || 'C2';
    const seccion = document.getElementById(ids.seccion)?.value || tr.seccion || '2.5';
    const nota = document.getElementById(ids.nota)?.value.trim() || '';
    const hilos = rol === 'PERSONALIZADO' ? leerHilosDesdePanelLibre('editTramo') : null;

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
