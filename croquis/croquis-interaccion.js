/* ==========================================================================
   MÓDULO CROQUIS ELÉCTRICO 3D / 2.5D — VILLASER GESTIÓN
   Archivo 6/9: croquis-interaccion.js
   Responsabilidad: Puntero/touch, pinch-zoom, pan, drag con rAF, joystick,
                    atajos de teclado y barras contextuales de selección.
   Depende de:      1/9 (estado/flags), 2/9 (geometría), 3/9 (render SVG),
                    4/9 (aberturas en runtime) y 5/9 (puntos/tramos en runtime).
   Alimenta a:      3/9 (handlers inline SVG) y 9/9 (inicialización y render).
   DOM clave:       #croquis-canvas-wrap, #ui-barra-{standby,seleccion,tramo,abertura}.
   ========================================================================== */


// Estado interno de gestos multitáctiles y throttling por fotograma
const _punterosLienzo = new Map();
let _pinchActivo = false;
let _pinchDistIni = 0;
let _pinchZoomIni = 1;
let _pinchMidXIni = 0;
let _pinchMidYIni = 0;
let _pinchPanXIni = 0;
let _pinchPanYIni = 0;
let _rafDragPendiente = false;
let _timerIgnorarClick = null;

function _rotacionPorMuro(muroId, x, y) {
    if (muroId === 'NORTE') return 0;
    if (muroId === 'ESTE') return 90;
    if (muroId === 'SUR') return 180;
    if (muroId === 'OESTE') return 270;
    const poly = obtenerGeometriaPoligonoAmbiente();
    const wRef = poly?.W ?? estadoCroquis.ancho ?? 3.50;
    const lRef = poly?.L ?? estadoCroquis.largo ?? 3.20;
    if (muroId === 'HORIZ_INT') return y < (lRef / 2) ? 0 : 180;
    if (muroId === 'VERT_INT') return x < (wRef / 2) ? 270 : 90;
    return 0;
}

function _clienteAPuntoSVG(svg, clientX, clientY) {
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    let drawW = rect.width;
    let drawH = rect.height;
    let offsetX = 0;
    let offsetY = 0;

    // Descuenta el margen interno de preserveAspectRatio="xMidYMid meet" (inmune a transform y quirks de iOS)
    const par = (svg.getAttribute('preserveAspectRatio') || '').trim().toLowerCase();
    if (par !== 'none') {
        const vbRatio = SVG_VIEWBOX_W / SVG_VIEWBOX_H;
        const rectRatio = rect.width / rect.height;
        if (rectRatio > vbRatio) {
            drawW = rect.height * vbRatio;
            offsetX = (rect.width - drawW) / 2;
        } else if (rectRatio < vbRatio) {
            drawH = rect.width / vbRatio;
            offsetY = (rect.height - drawH) / 2;
        }
    }

    return {
        x: ((clientX - rect.left - offsetX) / drawW) * SVG_VIEWBOX_W,
        y: ((clientY - rect.top - offsetY) / drawH) * SVG_VIEWBOX_H
    };
}

function _activarBloqueoClickLienzo() {
    clearTimeout(_timerIgnorarClick);
    _timerIgnorarClick = null;
    ignorarClickLienzo = true;
}

function _programarLimpiezaIgnorarClick() {
    clearTimeout(_timerIgnorarClick);
    _timerIgnorarClick = setTimeout(() => {
        ignorarClickLienzo = false;
        _timerIgnorarClick = null;
    }, 120);
}

function _registrarPunteroLienzo(evt) {
    const wrap = document.getElementById('croquis-canvas-wrap');
    if (!wrap || !evt || evt.pointerId === undefined) return;
    _punterosLienzo.set(evt.pointerId, { x: evt.clientX, y: evt.clientY });
    try {
        wrap.setPointerCapture(evt.pointerId);
    } catch (_) {
        // Algunos navegadores ignoran captura si el evento es sintético
    }

    if (_punterosLienzo.size === 2) {
        _iniciarPinchZoom();
    }
}

function _iniciarPinchZoom() {
    const pts = Array.from(_punterosLienzo.values());
    if (pts.length < 2) return;

    // Si había un arrastre con movimiento, se consolida con su snapshot Undo antes del pinch
    const huboArrastre = Boolean(arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null);
    const movio = arrastreMovio;
    const snap = arrastreSnapshotPendiente;

    if (huboArrastre) {
        arrastrandoId = null;
        arrastrandoCurvaTramoId = null;
        arrastrandoAberturaIndex = null;
        arrastreSnapshotPendiente = null;
        arrastreMovio = false;
        if (movio) {
            if (snap) registrarHistorialCroquis(snap);
            guardarEstadoLocal(true);
            renderizarTodoCroquis();
        }
    }
    paneandoLienzo = false;
    document.getElementById('croquis-canvas-wrap')?.classList.remove('is-panning');

    _pinchActivo = true;
    _pinchDistIni = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
    _pinchZoomIni = zoomCanvas;
    _pinchMidXIni = (pts[0].x + pts[1].x) / 2;
    _pinchMidYIni = (pts[0].y + pts[1].y) / 2;
    _pinchPanXIni = panX;
    _pinchPanYIni = panY;
    _activarBloqueoClickLienzo();
}

function _programarRenderDragSVG() {
    if (_rafDragPendiente) return;
    _rafDragPendiente = true;
    requestAnimationFrame(() => {
        _rafDragPendiente = false;
        renderizarSVGPlano();
        sincronizarBarrasContextualesCroquis();
    });
}

// =========================================================================
// LIENZO, MODOS, ZOOM, PAN Y GESTOS TÁCTILES
// =========================================================================

function sincronizarControlesModoInteraccion() {
    const modo = String(modoInteraccion || 'mover').trim().toLowerCase();
    const btnExp = document.getElementById('btnModoExplorar');
    const btnMover = document.getElementById('btnModoMover');
    const btnCon = document.getElementById('btnModoConectar');
    const wrap = document.getElementById('croquis-canvas-wrap');

    if (btnExp) {
        btnExp.className = modo === 'explorar'
            ? 'corp-btn-small primary-action croq-mobile-only-btn'
            : 'corp-btn-small croq-mobile-only-btn';
    }
    if (btnMover) {
        btnMover.className = modo === 'mover'
            ? 'corp-btn-small primary-action'
            : 'corp-btn-small';
    }
    if (btnCon) {
        btnCon.className = modo === 'conectar'
            ? 'corp-btn-small primary-action'
            : 'corp-btn-small';
    }

    if (wrap) {
        wrap.classList.toggle('modo-explorar', modo === 'explorar' && !elementoPendienteColocar);
        wrap.style.cursor = elementoPendienteColocar ? 'crosshair' : '';
    }

    const hint = document.getElementById('ui-hint-plano');
    if (hint) {
        if (elementoPendienteColocar) {
            const nom = PRESETS_ELEMENTOS[elementoPendienteColocar]?.label || elementoPendienteColocar;
            hint.innerHTML = `<strong style="color:var(--ngc-neon);">Modo Ubicar:</strong> Tocá en el croquis dónde colocar <b>${escapeHtml(nom)}</b> (Esc para cancelar).`;
        } else if (modo === 'explorar') {
            hint.innerHTML = 'Modo Explorar: tocá una caja, tramo o abertura para editarlo. Activá <b>Mover</b> para arrastrar.';
        } else if (modo === 'conectar') {
            hint.innerHTML = 'Modo Conectar: tocá la caja de origen y luego la de destino para tender cañería.';
        } else {
            hint.innerHTML = 'Modo Mover: arrastrá cajas o aberturas, o tocá un tramo para configurarlo.';
        }
    }
}

function cambiarModoInteraccion(modo) {
    const norm = String(modo || 'mover').trim().toLowerCase();
    modoInteraccion = ['explorar', 'mover', 'conectar'].includes(norm) ? norm : 'mover';
    origenConexionId = null;

    if (modoInteraccion === 'conectar') {
        elementoPendienteColocar = null;
        actualizarBotonesColocacionPendiente();
    }

    sincronizarControlesModoInteraccion();
    renderizarSVGPlano();
}

function zoomPlano(delta) {
    zoomCanvas = Math.max(0.60, Math.min(3.50, redondearCm(zoomCanvas + delta)));
    aplicarTransformZoomPlano();
}

function resetZoomPlano() {
    zoomCanvas = 1.0;
    panX = 0;
    panY = 0;
    aplicarTransformZoomPlano();
}

function aplicarTransformZoomPlano() {
    const txt = document.getElementById('txtZoomPlano');
    if (txt) txt.innerText = `${Math.round(zoomCanvas * 100)}%`;

    const svg = document.querySelector('#ui-svg-croquis svg');
    if (svg) {
        svg.style.transformOrigin = 'center center';
        svg.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${zoomCanvas})`;
    }
}

function inicializarZoomTactilPlano() {
    const wrap = document.getElementById('croquis-canvas-wrap');
    if (!wrap || wrap.dataset.zoomReady === '1') return;
    wrap.dataset.zoomReady = '1';

    wrap.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;

        _registrarPunteroLienzo(e);
        if (_pinchActivo) return;

        if (arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null) return;
        if (elementoPendienteColocar) return;

        paneandoLienzo = true;
        panInicioX = e.clientX - panX;
        panInicioY = e.clientY - panY;
        wrap.classList.add('is-panning');
    });

    wrap.addEventListener('pointermove', e => {
        if (_punterosLienzo.has(e.pointerId)) {
            _punterosLienzo.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Gesto multitáctil: pinch-to-zoom + desplazamiento por punto medio
        if (_pinchActivo && _punterosLienzo.size >= 2) {
            const pts = Array.from(_punterosLienzo.values());
            const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
            const midX = (pts[0].x + pts[1].x) / 2;
            const midY = (pts[0].y + pts[1].y) / 2;

            zoomCanvas = Math.max(0.60, Math.min(3.50, redondearCm(_pinchZoomIni * (dist / _pinchDistIni))));
            panX = _pinchPanXIni + (midX - _pinchMidXIni);
            panY = _pinchPanYIni + (midY - _pinchMidYIni);
            aplicarTransformZoomPlano();
            return;
        }

        // 1. Arrastre de elemento / caja eléctrica
        if (arrastrandoId) {
            const svg = wrap.querySelector('svg');
            if (!svg) return;
            const el = (estadoCroquis.elementos || []).find(item => item.id === arrastrandoId);
            if (!el || el.fijado) return;

            const ptSvg = _clienteAPuntoSVG(svg, e.clientX, e.clientY);
            if (!ptSvg) return;
            const px = ptSvg.x;
            const py = ptSvg.y;

            const geom = calcularGeometriaPlano(SVG_VIEWBOX_W, SVG_VIEWBOX_H);
            const fDrag = modoVista3D ? factorEscalaPerspectiva3D(el.z ?? 0, estadoCroquis.alto || 2.60) : 1;
            const cx = geom.ox + geom.pxW / 2;
            const cy = geom.oy + geom.pxL / 2;
            const planoX = cx + (px - cx) / fDrag;
            const planoY = cy + (py - cy) / fDrag;

            const rx = (planoX - geom.ox) / geom.escala;
            const ry = (planoY - geom.oy) / geom.escala;

            const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
            const pos = resolverUbicacionElemento(el.tipo, rx, ry, {
                snapPared: true,
                redondear05: true
            });
            const nx = pos.x;
            const ny = pos.y;
            const nMuro = pos.muro;
            const nRot = preset.pared
                ? (typeof pos.rot === 'number' ? pos.rot : _rotacionPorMuro(nMuro, nx, ny))
                : 0;

            if (nx !== el.x || ny !== el.y || nMuro !== el.muro || nRot !== (el.rot || 0)) {
                el.x = nx;
                el.y = ny;
                el.muro = nMuro;
                el.rot = nRot;
                arrastreMovio = true;
                _activarBloqueoClickLienzo();
                _programarRenderDragSVG();
            }
            return;
        }

        // 2. Arrastre de curvatura Bézier en tramo de techo
        if (arrastrandoCurvaTramoId) {
            if (actualizarCurvaTramoPorPuntero(e.clientX, e.clientY, arrastrandoCurvaTramoId)) {
                arrastreMovio = true;
                _activarBloqueoClickLienzo();
                _programarRenderDragSVG();
            }
            return;
        }

        // 3. Arrastre de abertura sobre su muro
        if (arrastrandoAberturaIndex !== null) {
            const svg = wrap.querySelector('svg');
            const ab = (estadoCroquis.aberturas || [])[arrastrandoAberturaIndex];
            if (!svg || !ab || ab.fijado) return;

            const ptSvg = _clienteAPuntoSVG(svg, e.clientX, e.clientY);
            if (!ptSvg) return;
            const px = ptSvg.x;
            const py = ptSvg.y;

            const geom = calcularGeometriaPlano(SVG_VIEWBOX_W, SVG_VIEWBOX_H);
            const zAbParsed = parseFloat(ab.z);
            const zBaseAb = Number.isFinite(zAbParsed)
                ? zAbParsed
                : (String(ab.tipo || '') === 'VENTANUCO' ? 1.80 : 1.00);
            const zRef = String(ab.tipo || '').startsWith('VENTAN')
                ? zBaseAb + (parseFloat(ab.alto) || 1.1) / 2
                : 0;
            const fDrag = modoVista3D ? factorEscalaPerspectiva3D(zRef, estadoCroquis.alto || 2.60) : 1;
            const cx = geom.ox + geom.pxW / 2;
            const cy = geom.oy + geom.pxL / 2;
            const rx = ((cx + (px - cx) / fDrag) - geom.ox) / geom.escala;
            const ry = ((cy + (py - cy) / fDrag) - geom.oy) / geom.escala;

            const poly = obtenerGeometriaPoligonoAmbiente();
            const muroObj = poly.muros.find(m => m.id === (ab.muro || ab.pared));
            if (!muroObj) return;

            const esHoriz = Math.abs(muroObj.y1 - muroObj.y2) < 0.001;
            const anchoAb = parseFloat(ab.ancho) || 0.80;
            const rawOff = esHoriz
                ? (rx - muroObj.x1 - anchoAb / 2)
                : (ry - muroObj.y1 - anchoAb / 2);
            const nuevoOff = redondearCm(Math.max(0, Math.min(Math.max(0, muroObj.len - anchoAb), redondear05(rawOff))));

            if (nuevoOff !== (parseFloat(ab.offset) || 0)) {
                ab.offset = nuevoOff;
                arrastreMovio = true;
                _activarBloqueoClickLienzo();
                _programarRenderDragSVG();
            }
            return;
        }

        // 4. Paneo libre del lienzo con 1 dedo / mouse
        if (paneandoLienzo) {
            const nx = e.clientX - panInicioX;
            const ny = e.clientY - panInicioY;
            if (Math.hypot(nx - panX, ny - panY) > 4) {
                _activarBloqueoClickLienzo();
            }
            panX = nx;
            panY = ny;
            aplicarTransformZoomPlano();
        }
    });

    const finalizarGesto = e => {
        if (e && e.pointerId !== undefined) {
            _punterosLienzo.delete(e.pointerId);
            try {
                if (wrap.hasPointerCapture(e.pointerId)) {
                    wrap.releasePointerCapture(e.pointerId);
                }
            } catch (_) {
                // Sin captura activa
            }
        }

        if (_pinchActivo && _punterosLienzo.size < 2) {
            _pinchActivo = false;
            if (_punterosLienzo.size === 1) {
                const restante = Array.from(_punterosLienzo.values())[0];
                paneandoLienzo = true;
                panInicioX = restante.x - panX;
                panInicioY = restante.y - panY;
            } else {
                _programarLimpiezaIgnorarClick();
            }
            return;
        }

        const huboArrastre = Boolean(arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null);
        if (huboArrastre) {
            const movio = arrastreMovio;
            const snap = arrastreSnapshotPendiente;

            arrastrandoId = null;
            arrastrandoCurvaTramoId = null;
            arrastrandoAberturaIndex = null;
            arrastreSnapshotPendiente = null;
            arrastreMovio = false;
            _activarBloqueoClickLienzo();

            if (movio) {
                if (snap) registrarHistorialCroquis(snap);
                guardarEstadoLocal(true);
                renderizarTodoCroquis();
            }
        }

        if (paneandoLienzo && _punterosLienzo.size === 0) {
            paneandoLienzo = false;
            wrap.classList.remove('is-panning');
        }

        if (_punterosLienzo.size === 0 && ignorarClickLienzo) {
            _programarLimpiezaIgnorarClick();
        }
    };

    wrap.addEventListener('pointerup', finalizarGesto);
    wrap.addEventListener('pointercancel', finalizarGesto);
}

function alTocarElementoSVG(evt, id) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        _activarBloqueoClickLienzo();
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        _programarLimpiezaIgnorarClick();
        return;
    }

    _registrarPunteroLienzo(evt);
    evt.stopPropagation();
    _activarBloqueoClickLienzo();

    if (_pinchActivo) return;

    const modo = String(modoInteraccion || 'mover').trim().toLowerCase();
    if (modo === 'conectar') {
        if (!origenConexionId) {
            origenConexionId = id;
            elementoSeleccionadoId = id;
            tramoSeleccionadoId = null;
            aberturaSeleccionadaIndex = null;
            renderizarTodoCroquis();
            mostrarToast('Origen seleccionado', 'Ahora tocá la caja o codo de destino.');
        } else if (origenConexionId === id) {
            origenConexionId = null;
            renderizarTodoCroquis();
        } else {
            const desde = origenConexionId;
            origenConexionId = null;
            elementoSeleccionadoId = id;
            tramoSeleccionadoId = null;
            aberturaSeleccionadaIndex = null;
            conectarDosCajas(desde, id);
        }
        return;
    }

    elementoSeleccionadoId = id;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;

    const elTocado = (estadoCroquis.elementos || []).find(e => e.id === id);
    if (modo === 'mover' && elTocado && !elTocado.fijado) {
        arrastrandoId = id;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoId = null;
    }

    renderizarSVGPlano();
    sincronizarBarrasContextualesCroquis();
    if (typeof actualizarDockCroquis === 'function') actualizarDockCroquis();
}

function alTocarTramoSVG(evt, id) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        _activarBloqueoClickLienzo();
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        _programarLimpiezaIgnorarClick();
        return;
    }

    _registrarPunteroLienzo(evt);
    evt.stopPropagation();
    _activarBloqueoClickLienzo();

    if (_pinchActivo) return;

    tramoSeleccionadoId = id;
    elementoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    origenConexionId = null;

    const modo = String(modoInteraccion || 'mover').trim().toLowerCase();
    const trTocado = (estadoCroquis.tramos || []).find(t => t.id === id);
    const a = trTocado ? estadoCroquis.elementos.find(e => e.id === trTocado.desde) : null;
    const b = trTocado ? estadoCroquis.elementos.find(e => e.id === trTocado.hasta) : null;
    const via = trTocado ? (trTocado.via || inferirViaTramo(a, b)) : 'TECHO';
    const tipoA = (typeof normalizarTipoSimboloCroquis === 'function')
        ? normalizarTipoSimboloCroquis(a?.tipo)
        : String(a?.tipo || '').toUpperCase();
    const tipoB = (typeof normalizarTipoSimboloCroquis === 'function')
        ? normalizarTipoSimboloCroquis(b?.tipo)
        : String(b?.tipo || '').toUpperCase();
    const esRecto = via === 'CABLE_CANAL' || tipoA === 'CODO_CANERIA' || tipoB === 'CODO_CANERIA';

    if (trTocado && via === 'TECHO' && !esRecto && !trTocado.fijado && modo === 'mover') {
        arrastrandoCurvaTramoId = id;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoCurvaTramoId = null;
    }

    renderizarSVGPlano();
    sincronizarBarrasContextualesCroquis();
    if (typeof actualizarDockCroquis === 'function') actualizarDockCroquis();
}

function alTocarAberturaSVG(evt, idx) {
    if (elementoPendienteColocar) {
        evt.stopPropagation();
        _activarBloqueoClickLienzo();
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        _programarLimpiezaIgnorarClick();
        return;
    }

    _registrarPunteroLienzo(evt);
    evt.stopPropagation();
    _activarBloqueoClickLienzo();

    if (_pinchActivo) return;

    const ab = (estadoCroquis.aberturas || [])[idx];
    if (!ab) return;

    aberturaSeleccionadaIndex = idx;
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    origenConexionId = null;

    const modo = String(modoInteraccion || 'mover').trim().toLowerCase();
    if (modo === 'mover' && !ab.fijado) {
        arrastrandoAberturaIndex = idx;
        arrastreSnapshotPendiente = crearSnapshotCroquis();
        arrastreMovio = false;
    } else {
        arrastrandoAberturaIndex = null;
    }

    renderizarSVGPlano();
    sincronizarBarrasContextualesCroquis();
    if (typeof actualizarDockCroquis === 'function') actualizarDockCroquis();
}

function alHacerClickLienzo(evt) {
    if (arrastrandoId || arrastrandoCurvaTramoId || arrastrandoAberturaIndex !== null || ignorarClickLienzo) {
        clearTimeout(_timerIgnorarClick);
        _timerIgnorarClick = null;
        ignorarClickLienzo = false;
        return;
    }
    if (elementoPendienteColocar) {
        colocarElementoEnCoordenada(evt.clientX, evt.clientY);
        return;
    }
    elementoSeleccionadoId = null;
    tramoSeleccionadoId = null;
    aberturaSeleccionadaIndex = null;
    origenConexionId = null;
    renderizarTodoCroquis();
}

function actualizarCurvaTramoPorPuntero(clientX, clientY, tramoId) {
    const svg = document.querySelector('#ui-svg-croquis svg');
    const tr = (estadoCroquis.tramos || []).find(t => t.id === tramoId);
    if (!svg || !tr || tr.fijado) return false;

    const a = estadoCroquis.elementos.find(e => e.id === tr.desde);
    const b = estadoCroquis.elementos.find(e => e.id === tr.hasta);
    if (!a || !b) return false;

    const ptSvg = _clienteAPuntoSVG(svg, clientX, clientY);
    if (!ptSvg) return false;
    const px = ptSvg.x;
    const py = ptSvg.y;

    const geom = calcularGeometriaPlano(SVG_VIEWBOX_W, SVG_VIEWBOX_H);
    const H = estadoCroquis.alto || 2.60;
    const via = tr.via || inferirViaTramo(a, b);
    const zPlano = via === 'CONTRAPISO' ? 0 : (via === 'CABLE_CANAL' ? ((a.z ?? 0) + (b.z ?? 0)) / 2 : H);

    const pA = proyectarPunto3D(a.x, a.y, zPlano, geom);
    const pB = proyectarPunto3D(b.x, b.y, zPlano, geom);
    const ptMid = proyectarPunto3D((a.x + b.x) / 2, (a.y + b.y) / 2, zPlano, geom);

    const dx = pB.px - pA.px;
    const dy = pB.py - pA.py;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1) return false;

    const vx = px - ptMid.px;
    const vy = py - ptMid.py;
    const curvaRaw = (2 * (vx * (-dy) + vy * dx)) / lenSq;
    const nuevaCurva = Math.max(-0.90, Math.min(0.90, redondearCm(curvaRaw)));

    if (nuevaCurva !== (tr.curva ?? 0.12)) {
        tr.curva = nuevaCurva;
        return true;
    }
    return false;
}

// =========================================================================
// JOYSTICK, TECLADO, ALTURA Y FIJADO
// =========================================================================

function cambiarPasoJoystick(paso) {
    if (Math.abs(paso - 0.10) < 0.001) pasoJoystick = 0.10;
    else if (Math.abs(paso - 0.01) < 0.001) pasoJoystick = 0.01;
    else pasoJoystick = 0.05;

    const es10 = Math.abs(pasoJoystick - 0.10) < 0.001;
    const es5 = Math.abs(pasoJoystick - 0.05) < 0.001;
    const es1 = Math.abs(pasoJoystick - 0.01) < 0.001;

    ['btnPaso10', 'btnPasoAbJoy10'].forEach(id => {
        document.getElementById(id)?.classList.toggle('active', es10);
    });
    ['btnPaso5', 'btnPasoAbJoy5'].forEach(id => {
        document.getElementById(id)?.classList.toggle('active', es5);
    });
    ['btnPaso1', 'btnPasoAbJoy1'].forEach(id => {
        document.getElementById(id)?.classList.toggle('active', es1);
    });
}

function moverElementoJoystick(dx, dy) {
    if (!elementoSeleccionadoId) return;
    const el = (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId);
    if (!el) return;
    if (el.fijado) {
        mostrarToast('Punto fijado', 'Tocá "Desfijar" para poder moverlo.');
        return;
    }

    const paso = pasoJoystick || 0.05;
    moverSeleccionadoConTeclado(dx * paso, dy * paso);
}

function moverAberturaJoystick(dx, dy) {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab) return;
    if (ab.fijado) {
        mostrarToast('Abertura fijada', 'Tocá "Desfijar" para poder moverla.');
        return;
    }

    const poly = obtenerGeometriaPoligonoAmbiente();
    const muroObj = poly.muros.find(m => m.id === (ab.muro || ab.pared));
    if (!muroObj) return;

    const esHoriz = Math.abs(muroObj.y1 - muroObj.y2) < 0.001;
    const delta = esHoriz ? dx : dy;
    if (delta === 0) return;

    const paso = pasoJoystick || 0.05;
    const maxOff = Math.max(0, muroObj.len - (parseFloat(ab.ancho) || 0.80));
    const nuevoOff = redondearCm(Math.max(0, Math.min(maxOff, (parseFloat(ab.offset) || 0) + delta * paso)));
    if (nuevoOff === (parseFloat(ab.offset) || 0)) return;

    registrarHistorialCroquis();
    ab.offset = nuevoOff;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function ajustarAlturaSeleccionado(delta) {
    const dNum = parseFloat(delta);
    if (!Number.isFinite(dNum) || dNum === 0) return;

    if (elementoSeleccionadoId) {
        const el = (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId);
        if (!el) return;
        if (el.fijado) {
            mostrarToast('Punto fijado', 'Tocá "Desfijar" para cambiar la altura.');
            return;
        }
        // Admite metros directos (-0.05 / +0.05 desde index.html) o dirección unitaria (-1 / +1)
        const paso = pasoJoystick || 0.05;
        const variacion = Math.abs(dNum) >= 0.5 ? dNum * paso : dNum;
        const nuevoZ = redondearCm(Math.max(0, Math.min(estadoCroquis.alto || 2.60, (el.z ?? 0) + variacion)));
        if (nuevoZ === (el.z ?? 0)) return;

        registrarHistorialCroquis();
        el.z = nuevoZ;
        guardarEstadoLocal(true);
        renderizarTodoCroquis();
        return;
    }

    if (aberturaSeleccionadaIndex !== null && typeof ajustarAlturaAberturaSeleccionada === 'function') {
        const dir = Math.abs(dNum) >= 0.5 ? dNum : Math.sign(dNum);
        ajustarAlturaAberturaSeleccionada(dir);
    }
}

function moverSeleccionadoConTeclado(dx, dy) {
    if (!elementoSeleccionadoId) return;
    const el = (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId);
    if (!el || el.fijado) return;

    const preset = PRESETS_ELEMENTOS[el.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
    const pos = resolverUbicacionElemento(el.tipo, el.x + dx, el.y + dy, {
        snapPared: false,
        redondear05: false
    });
    const nx = pos.x;
    const ny = pos.y;
    const nMuro = pos.muro;
    const nRot = preset.pared
        ? (typeof pos.rot === 'number' ? pos.rot : _rotacionPorMuro(nMuro, nx, ny))
        : 0;

    if (nx === el.x && ny === el.y && nMuro === el.muro && nRot === (el.rot || 0)) return;

    registrarHistorialCroquis();
    el.x = nx;
    el.y = ny;
    el.muro = nMuro;
    el.rot = nRot;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
}

function accionEditarSeleccionActual() {
    if (tramoSeleccionadoId) {
        abrirModalEditarTramo();
    } else if (elementoSeleccionadoId) {
        abrirModalEditarElemento();
    } else if (aberturaSeleccionadaIndex !== null) {
        mostrarToast('Abertura seleccionada', 'Usá los controles inferiores para mover, redimensionar o fijar la abertura.');
    }
}

function toggleFijarElementoSeleccionado() {
    if (!elementoSeleccionadoId) return;
    const el = (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId);
    if (!el) return;

    registrarHistorialCroquis();
    el.fijado = !el.fijado;
    guardarEstadoLocal(true);
    renderizarTodoCroquis();
    mostrarToast(
        el.fijado ? 'Punto fijado' : 'Punto liberado',
        el.fijado ? `${el.tag} bloqueado contra arrastre accidental.` : `${el.tag} ya se puede mover.`
    );
}

// =========================================================================
// BARRAS CONTEXTUALES (FUENTE ÚNICA DE VERDAD) Y COLOCACIÓN PENDIENTE
// =========================================================================

function sincronizarBarrasContextualesCroquis() {
    const barraStandby = document.getElementById('ui-barra-standby');
    const barraEl = document.getElementById('ui-barra-seleccion');
    const barraTr = document.getElementById('ui-barra-tramo');
    const barraAb = document.getElementById('ui-barra-abertura');

    const elSel = elementoSeleccionadoId
        ? (estadoCroquis.elementos || []).find(e => e.id === elementoSeleccionadoId)
        : null;
    const trSel = tramoSeleccionadoId
        ? (estadoCroquis.tramos || []).find(t => t.id === tramoSeleccionadoId)
        : null;
    const abSel = (aberturaSeleccionadaIndex !== null && Array.isArray(estadoCroquis.aberturas))
        ? estadoCroquis.aberturas[aberturaSeleccionadaIndex]
        : null;

    if (!elSel && elementoSeleccionadoId) elementoSeleccionadoId = null;
    if (!trSel && tramoSeleccionadoId) tramoSeleccionadoId = null;
    if (!abSel && aberturaSeleccionadaIndex !== null) aberturaSeleccionadaIndex = null;

    const btnAccion2 = document.getElementById('btnDockAccion2');
    if (btnAccion2) {
        btnAccion2.classList.toggle('oculto', !(elSel || trSel));
    }

    if (elSel) {
        barraStandby?.classList.add('oculto');
        barraTr?.classList.add('oculto');
        barraAb?.classList.add('oculto');
        barraEl?.classList.remove('oculto');

        const preset = PRESETS_ELEMENTOS[elSel.tipo] || PRESETS_ELEMENTOS.TOMA_10A;
        const tituloEl = document.getElementById('ui-sel-titulo');
        if (tituloEl) {
            const iconoLock = elSel.fijado ? ' <i class="fa-solid fa-lock" style="color:#d97706;"></i>' : '';
            tituloEl.innerHTML = `[${escapeHtml(elSel.tag)}] ${escapeHtml(preset.label)}${iconoLock}`;
        }

        const subEl = document.getElementById('ui-sel-sub');
        if (subEl) {
            subEl.innerText = `${elSel.muro || 'TECHO'} • X:${(elSel.x || 0).toFixed(2)} Y:${(elSel.y || 0).toFixed(2)} Z:${(elSel.z ?? 0).toFixed(2)} m • ${elSel.circ || 'C1'}`;
        }

        const btnFijar = document.getElementById('btnFijarElemento');
        if (btnFijar) {
            btnFijar.innerHTML = elSel.fijado
                ? '<i class="fa-solid fa-lock"></i> Desfijar'
                : '<i class="fa-solid fa-lock-open"></i> Fijar';
            btnFijar.classList.toggle('primary-action', Boolean(elSel.fijado));
        }

        ['btnZMenos', 'btnZMas'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = Boolean(elSel.fijado);
        });
        return;
    }

    if (trSel) {
        barraStandby?.classList.add('oculto');
        barraEl?.classList.add('oculto');
        barraAb?.classList.add('oculto');
        barraTr?.classList.remove('oculto');

        const a = estadoCroquis.elementos.find(e => e.id === trSel.desde);
        const b = estadoCroquis.elementos.find(e => e.id === trSel.hasta);
        const viaTr = trSel.via || (typeof inferirViaTramo === 'function' ? inferirViaTramo(a, b) : 'TECHO');
        const tipoA = (typeof normalizarTipoSimboloCroquis === 'function')
            ? normalizarTipoSimboloCroquis(a?.tipo)
            : String(a?.tipo || '').toUpperCase();
        const tipoB = (typeof normalizarTipoSimboloCroquis === 'function')
            ? normalizarTipoSimboloCroquis(b?.tipo)
            : String(b?.tipo || '').toUpperCase();
        const esRecto = viaTr === 'CABLE_CANAL' || tipoA === 'CODO_CANERIA' || tipoB === 'CODO_CANERIA';
        const len = calcularLongitudTramo25D(trSel);

        const tituloTr = document.getElementById('ui-tramo-titulo');
        if (tituloTr) {
            const iconoLock = trSel.fijado ? ' <i class="fa-solid fa-lock" style="color:#d97706;"></i>' : '';
            tituloTr.innerHTML = `${escapeHtml(a?.tag || '?')} → ${escapeHtml(b?.tag || '?')} (${escapeHtml(viaTr)})${iconoLock}`;
        }

        const subTr = document.getElementById('ui-tramo-sub');
        if (subTr) {
            const rolTxt = ROLES_TRAMO_LABEL[trSel.rol] || trSel.rol || 'Tramo';
            const tipoCanoTxt = TIPOS_CANO_LABEL[trSel.tipoCano] || trSel.tipoCano || 'Caño';
            const flags = [
                trSel.canoExistente ? 'Caño exist.' : '',
                trSel.cablesExistentes ? 'Cables exist.' : ''
            ].filter(Boolean).join(' · ');
            subTr.innerText = `${len.toFixed(2)} m • ${trSel.seccion || '2.5'} mm² • ${trSel.circuito || 'C2'} • ${rolTxt} • ${tipoCanoTxt}${flags ? ' • ' + flags : ''}`;
        }

        const notaTr = document.getElementById('ui-tramo-nota-preview');
        if (notaTr) {
            if (trSel.nota && trSel.nota.trim()) {
                notaTr.innerText = trSel.nota.trim();
            } else if (trSel.fijado) {
                notaTr.innerText = 'Tramo fijado. Tocá Desfijar para curvar o cambiar vía.';
            } else if (viaTr === 'TECHO' && !esRecto) {
                notaTr.innerText = 'Arrastrá el arco en el plano para curvar o tocá Fijar.';
            } else {
                notaTr.innerText = 'Usá Vía o Config. para ajustar recorrido y conductores.';
            }
        }

        const btnFijarTr = document.getElementById('btnFijarTramo');
        if (btnFijarTr) {
            btnFijarTr.innerHTML = trSel.fijado
                ? '<i class="fa-solid fa-lock"></i> Desfijar'
                : '<i class="fa-solid fa-lock-open"></i> Fijar';
            btnFijarTr.classList.toggle('primary-action', Boolean(trSel.fijado));
        }

        const bloquearCurva = Boolean(trSel.fijado || viaTr !== 'TECHO' || esRecto);
        ['btnCurvaMenos', 'btnCurvaMas'].forEach(id => {
            const btn = document.getElementById(id);
            if (btn) btn.disabled = bloquearCurva;
        });

        const btnVia = document.getElementById('btnViaTramo');
        if (btnVia) btnVia.disabled = Boolean(trSel.fijado);
        return;
    }

    if (abSel) {
        barraStandby?.classList.add('oculto');
        barraEl?.classList.add('oculto');
        barraTr?.classList.add('oculto');
        barraAb?.classList.remove('oculto');
        actualizarBarraAberturaContextual();
        return;
    }

    barraEl?.classList.add('oculto');
    barraTr?.classList.add('oculto');
    barraAb?.classList.add('oculto');
    barraStandby?.classList.remove('oculto');
}

// Alias compatible para llamadas externas puntuales
function actualizarBarraSeleccion() {
    sincronizarBarrasContextualesCroquis();
}

function actualizarBarraAberturaContextual() {
    if (aberturaSeleccionadaIndex === null) return;
    const ab = (estadoCroquis.aberturas || [])[aberturaSeleccionadaIndex];
    if (!ab) return;

    const tituloAb = document.getElementById('ui-ab-titulo');
    if (tituloAb) {
        const nom = ETIQUETAS_ABERTURA[ab.tipo] || ab.tipo || 'Abertura';
        const iconoLock = ab.fijado ? ' <i class="fa-solid fa-lock" style="color:#d97706;"></i>' : '';
        tituloAb.innerHTML = `${escapeHtml(nom)} • Muro ${escapeHtml(ab.muro || ab.pared || 'SUR')}${iconoLock}`;
    }

    const subAb = document.getElementById('ui-ab-sub');
    if (subAb) {
        const offTxt = (parseFloat(ab.offset) || 0).toFixed(2);
        const ancTxt = (parseFloat(ab.ancho) || 0.80).toFixed(2);
        const altTxt = (parseFloat(ab.alto) || 1.10).toFixed(2);
        const zTxt = (parseFloat(ab.z) || 0).toFixed(2);
        subAb.innerText = `Dist: ${offTxt} m • Ancho: ${ancTxt} m • Alto: ${altTxt} m • Z: ${zTxt} m`;
    }

    const btnFijarAb = document.getElementById('btnFijarAbertura');
    if (btnFijarAb) {
        btnFijarAb.innerHTML = ab.fijado
            ? '<i class="fa-solid fa-lock"></i> Desfijar'
            : '<i class="fa-solid fa-lock-open"></i> Fijar';
        btnFijarAb.classList.toggle('primary-action', Boolean(ab.fijado));
    }

    ['btnAbZMenos', 'btnAbZMas', 'btnAbAnchoMenos', 'btnAbAnchoMas'].forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = Boolean(ab.fijado);
    });
}

function actualizarBotonesColocacionPendiente() {
    document.querySelectorAll('[onclick*="agregarElementoRapido"]').forEach(btn => {
        const onClickTxt = btn.getAttribute('onclick') || '';
        const match = onClickTxt.match(/agregarElementoRapido\(\s*['"]([^'"]+)['"]\s*\)/);
        const activo = Boolean(elementoPendienteColocar && match && match[1] === elementoPendienteColocar);
        btn.classList.toggle('primary-action', activo);
        btn.classList.toggle('active', activo);
    });
    sincronizarControlesModoInteraccion();
}

function cancelarColocacionElemento(silencioso = false) {
    if (!elementoPendienteColocar) return;
    elementoPendienteColocar = null;
    actualizarBotonesColocacionPendiente();
    if (!silencioso) {
        mostrarToast('Cancelado', 'Se canceló la colocación del punto.');
    }
}

function inicializarControlesDesktopCroquis() {
    const wrap = document.getElementById('croquis-canvas-wrap');
    if (wrap && !wrap.dataset.wheelReady) {
        wrap.dataset.wheelReady = '1';
        wrap.addEventListener('wheel', e => {
            e.preventDefault();
            zoomPlano(e.deltaY < 0 ? 0.12 : -0.12);
        }, { passive: false });
    }

    if (window._croqKeysReady) return;
    window._croqKeysReady = true;

    document.addEventListener('keydown', e => {
        const stepTrabajo = document.getElementById('step-trabajo');
        if (!stepTrabajo || stepTrabajo.classList.contains('oculto')) return;

        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        const hayModalAbierto = Array.from(document.querySelectorAll('.modal-overlay'))
            .some(m => m.id !== 'modalListaCroquis' && !m.classList.contains('oculto'));
        if (hayModalAbierto) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            deshacerCroquis();
            return;
        }

        const paso = e.shiftKey ? 0.25 : 0.05;

        if (e.key === 'Escape') {
            if (typeof cerrarAcordeonRibbon === 'function') cerrarAcordeonRibbon();
            elementoSeleccionadoId = null;
            tramoSeleccionadoId = null;
            aberturaSeleccionadaIndex = null;
            origenConexionId = null;
            cancelarColocacionElemento(true);
            renderizarTodoCroquis();
            return;
        }

        if ((e.key === 'Delete' || e.key === 'Backspace') && (elementoSeleccionadoId || tramoSeleccionadoId || aberturaSeleccionadaIndex !== null)) {
            e.preventDefault();
            if (tramoSeleccionadoId) {
                eliminarTramoSeleccionado();
            } else if (aberturaSeleccionadaIndex !== null) {
                eliminarAberturaSeleccionada();
            } else {
                eliminarElementoSeleccionado();
            }
            return;
        }

        if (e.key === 'ArrowLeft' && (elementoSeleccionadoId || aberturaSeleccionadaIndex !== null)) {
            e.preventDefault();
            if (aberturaSeleccionadaIndex !== null) moverAberturaJoystick(-1, 0);
            else moverSeleccionadoConTeclado(-paso, 0);
            return;
        }
        if (e.key === 'ArrowRight' && (elementoSeleccionadoId || aberturaSeleccionadaIndex !== null)) {
            e.preventDefault();
            if (aberturaSeleccionadaIndex !== null) moverAberturaJoystick(1, 0);
            else moverSeleccionadoConTeclado(paso, 0);
            return;
        }
        if (e.key === 'ArrowUp' && (elementoSeleccionadoId || aberturaSeleccionadaIndex !== null)) {
            e.preventDefault();
            if (aberturaSeleccionadaIndex !== null) moverAberturaJoystick(0, -1);
            else moverSeleccionadoConTeclado(0, -paso);
            return;
        }
        if (e.key === 'ArrowDown' && (elementoSeleccionadoId || aberturaSeleccionadaIndex !== null)) {
            e.preventDefault();
            if (aberturaSeleccionadaIndex !== null) moverAberturaJoystick(0, 1);
            else moverSeleccionadoConTeclado(0, paso);
            return;
        }

        // No interceptar atajos del navegador (Ctrl+C, Ctrl+V, Ctrl+F, etc.)
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        const keyLow = e.key.toLowerCase();
        if (keyLow === 'm') {
            cambiarModoInteraccion('mover');
        } else if (keyLow === 'c') {
            cambiarModoInteraccion('conectar');
        } else if (keyLow === 'v') {
            alternarModoVista3D();
        } else if (keyLow === 'f') {
            if (typeof toggleModoFocoCroquis === 'function') toggleModoFocoCroquis();
        }
    });
}
