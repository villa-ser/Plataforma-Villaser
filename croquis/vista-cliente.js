// ==========================================================================
// MÓDULO VISTA CLIENTE 3D Y ALZADOS DE PARED - VILLASER (OPCIÓN A)
// Se acopla sobre croquis/script.js sin modificar la lógica técnica base.
// ==========================================================================
(function () {
    'use strict';

    let tabVistaCliente = '3D';          // '3D' | 'ALZADO'
    let muroAlzadoActivo = 'NORTE';      // 'NORTE' | 'SUR' | 'ESTE' | 'OESTE' | 'TODAS' | id muro L
    let mostrarLineaMesada = true;       // Línea de referencia Z = 0,90 m
    let etiquetasCompactas = false;      // Alterna descripción completa vs corta en 3D
    let mostrarDetalleLista = true;      // Muestra tarjetas resumen muro por muro debajo

    const NOMBRES_HUMANOS = {
        BOCA_TECHO: 'Luz de Techo',
        APLIQUE:    'Aplique de Pared',
        LLAVE_1P:   'Llave de Luz',
        LLAVE_2P:   'Llave Doble (2 pts)',
        LLAVE_3P:   'Llave Triple (3 pts)',
        LLAVE_COMB: 'Llave Combinada',
        TOMA_10A:   'Tomacorriente',
        TOMA_DOBLE: 'Toma Doble',
        TOMA_20A:   'Toma Especial (20A)',
        TABLERO:    'Tablero Eléctrico',
        CAJA_PASO:  'Caja de Registro'
    };

    // ======================================================================
    // 1. INYECCIÓN AUTOMÁTICA DE BOTÓN Y MODAL EN EL DOM
    // ======================================================================
    function inicializarVistaCliente() {
        inyectarBotonToolbar();
        inyectarModalVistaCliente();
    }

    function inyectarBotonToolbar() {
        if (document.getElementById('btnAbrirVistaCliente')) return;

        const btn3D = document.getElementById('btnToggleVista3D');
        if (btn3D && btn3D.parentElement) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btnAbrirVistaCliente';
            btn.className = 'corp-btn-small';
            btn.style.cssText = 'border-color: #0ea5e9; color: #0284c7; font-weight: 800;';
            btn.innerHTML = '<i class="fa-solid fa-eye"></i> Vista Cliente';
            btn.onclick = window.abrirVistaCliente;
            btn3D.insertAdjacentElement('afterend', btn);
        }
    }

    function inyectarModalVistaCliente() {
        if (document.getElementById('modalVistaCliente')) return;

        const modal = document.createElement('div');
        modal.id = 'modalVistaCliente';
        modal.className = 'modal-overlay oculto';
        modal.style.cssText = 'z-index: 9995; padding: 0; align-items: stretch; justify-content: center;';

        modal.innerHTML = `
            <div style="width: 100%; max-width: 860px; height: 100dvh; max-height: 100dvh; background: var(--ngc-bg-body, #f8fafc); color: var(--ngc-text-main, #0f172a); display: flex; flex-direction: column; overflow: hidden;">
                
                <!-- Cabecera -->
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; background: var(--ngc-bg-card, #ffffff); border-bottom: 1px solid var(--ngc-border, #e2e8f0); flex-shrink: 0;">
                    <div style="min-width: 0; flex: 1;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="background: rgba(14, 165, 233, 0.14); color: #0284c7; font-size: 0.68rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; text-transform: uppercase;">Modo Cliente</span>
                            <h3 id="vcTituloAmbiente" style="margin: 0; font-size: 0.98rem; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Vista del Proyecto</h3>
                        </div>
                        <small id="vcSubtituloCliente" style="color: var(--ngc-text-faded, #64748b); font-size: 0.75rem; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Presentación visual limpia sin códigos técnicos</small>
                    </div>
                    <button type="button" class="corp-btn-small danger" onclick="cerrarVistaCliente()" style="flex-shrink: 0;">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>

                <!-- Selector Principal de Vista (Cubo 3D vs Alzado de Pared) -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 10px 14px; background: var(--ngc-bg-card, #ffffff); border-bottom: 1px solid var(--ngc-border, #e2e8f0); flex-shrink: 0;">
                    <button type="button" id="vcTab3D" class="corp-btn-small primary-action" onclick="cambiarTabVistaCliente('3D')" style="justify-content: center; padding: 8px 10px; font-weight: 800;">
                        <i class="fa-solid fa-cube"></i> 3D Cubo Limpio
                    </button>
                    <button type="button" id="vcTabAlzado" class="corp-btn-small" onclick="cambiarTabVistaCliente('ALZADO')" style="justify-content: center; padding: 8px 10px; font-weight: 800;">
                        <i class="fa-solid fa-border-all"></i> Alzado de Pared
                    </button>
                </div>

                <!-- Barra Contextual de Controles -->
                <div id="vcBarraControles" style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 14px; background: var(--ngc-bg-body, #f1f5f9); border-bottom: 1px solid var(--ngc-border, #e2e8f0); flex-shrink: 0;"></div>

                <!-- Área Central Scrolleable -->
                <div style="flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px; -webkit-overflow-scrolling: touch;">
                    
                    <!-- Lienzo SVG Limpio -->
                    <div id="vcLienzoWrapper" style="background: #ffffff; border: 1px solid var(--ngc-border, #cbd5e1); border-radius: 14px; padding: 8px; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);">
                        <div id="vcSvgContainer" style="width: 100%; overflow: hidden;"></div>
                    </div>

                    <!-- Resumen Amigable por Pared para el Cliente -->
                    <div id="vcResumenParedes" style="display: flex; flex-direction: column; gap: 8px;"></div>
                </div>

                <!-- Dock Inferior de Exportación 1-Toque -->
                <div style="display: grid; grid-template-columns: 1.35fr 1fr; gap: 8px; padding: 10px 14px; background: var(--ngc-bg-card, #ffffff); border-top: 1px solid var(--ngc-border, #e2e8f0); flex-shrink: 0;">
                    <button type="button" id="btnVcCompartirWsp" class="corp-btn-small" onclick="exportarVistaClientePNG(true)" style="background: #16a34a; color: #ffffff; border-color: #15803d; justify-content: center; padding: 10px 12px; font-weight: 800; font-size: 0.84rem;">
                        <i class="fa-brands fa-whatsapp" style="font-size: 1.05rem;"></i> Enviar PNG a WhatsApp
                    </button>
                    <button type="button" id="btnVcDescargarPng" class="corp-btn-small primary-action" onclick="exportarVistaClientePNG(false)" style="justify-content: center; padding: 10px 12px; font-weight: 800; font-size: 0.84rem;">
                        <i class="fa-solid fa-download"></i> Guardar PNG
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);
    }

    // ======================================================================
    // 2. API PÚBLICA DE APERTURA, CIERRE Y NAVEGACIÓN
    // ======================================================================
    window.abrirVistaCliente = function () {
        if (typeof estadoCroquis === 'undefined' || !estadoCroquis) {
            if (typeof mostrarAlertaCorp === 'function') {
                mostrarAlertaCorp('Sin Datos', 'No se encontró un croquis activo para previsualizar.');
            }
            return;
        }

        inyectarModalVistaCliente();

        // Auto-activar línea de mesada (0,90 m) si el nombre sugiere cocina, baño o lavadero
        const nomAmb = (estadoCroquis.nombre || '').toLowerCase();
        mostrarLineaMesada = /cocina|baño|bano|lavadero|quincho|mesada/.test(nomAmb);

        // Elegir por defecto la pared que tenga más elementos para el alzado
        const muros = obtenerMurosAmbiente();
        if (muros.length > 0 && !muros.some(m => m.id === muroAlzadoActivo) && muroAlzadoActivo !== 'TODAS') {
            let mejorMuro = muros[0].id;
            let maxElem = -1;
            muros.forEach(m => {
                const cant = (estadoCroquis.elementos || []).filter(el => el.muro === m.id).length;
                if (cant > maxElem) {
                    maxElem = cant;
                    mejorMuro = m.id;
                }
            });
            muroAlzadoActivo = mejorMuro;
        }

        const cli = (document.getElementById('cliNombre')?.value || '').trim();
        document.getElementById('vcTituloAmbiente').innerText = estadoCroquis.nombre || 'Ambiente';
        document.getElementById('vcSubtituloCliente').innerText = cli
            ? `Cliente: ${cli} • ${estadoCroquis.ancho.toFixed(2)} × ${estadoCroquis.largo.toFixed(2)} m`
            : `${estadoCroquis.ancho.toFixed(2)} × ${estadoCroquis.largo.toFixed(2)} m • Altura ${Number(estadoCroquis.alto || 2.6).toFixed(2)} m`;

        const modal = document.getElementById('modalVistaCliente');
        modal.classList.remove('oculto');
        document.body.style.overflow = 'hidden';

        renderizarVistaCliente();
    };

    window.cerrarVistaCliente = function () {
        const modal = document.getElementById('modalVistaCliente');
        if (modal) modal.classList.add('oculto');
        document.body.style.overflow = '';
    };

    window.cambiarTabVistaCliente = function (tab) {
        tabVistaCliente = tab;
        renderizarVistaCliente();
    };

    window.seleccionarMuroAlzado = function (muroId) {
        muroAlzadoActivo = muroId;
        renderizarVistaCliente();
    };

    window.toggleLineaMesadaCliente = function () {
        mostrarLineaMesada = !mostrarLineaMesada;
        renderizarVistaCliente();
    };

    window.toggleEtiquetasCompactasCliente = function () {
        etiquetasCompactas = !etiquetasCompactas;
        renderizarVistaCliente();
    };

    window.toggleResumenParedesCliente = function () {
        mostrarDetalleLista = !mostrarDetalleLista;
        renderizarVistaCliente();
    };

    // ======================================================================
    // 3. LECTURA DE GEOMETRÍA (SOPORTA RECTANGULAR Y AMBIENTES EN L)
    // ======================================================================
    function obtenerMurosAmbiente() {
        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;

        // Intentar leer la geometría poligonal global de script.js (ambientes en L)
        if (typeof window.obtenerGeometriaPoligonoAmbiente === 'function') {
            try {
                const poly = window.obtenerGeometriaPoligonoAmbiente();
                if (poly) {
                    const listaMuros = poly.muros || poly.paredes || poly.segmentos;
                    if (Array.isArray(listaMuros) && listaMuros.length >= 4) {
                        return listaMuros.map((m, i) => {
                            const id = m.id || m.nombre || m.pared || `MURO_${i + 1}`;
                            const largo = m.largo ?? Math.hypot((m.x2 ?? 0) - (m.x1 ?? 0), (m.y2 ?? 0) - (m.y1 ?? 0));
                            return {
                                id,
                                nombre: m.etiqueta || m.nombre || id,
                                x1: m.x1 ?? 0,
                                y1: m.y1 ?? 0,
                                x2: m.x2 ?? W,
                                y2: m.y2 ?? 0,
                                largo
                            };
                        });
                    }

                    const verts = poly.vertices || poly.puntos || (Array.isArray(poly) ? poly : null);
                    if (Array.isArray(verts) && verts.length >= 4) {
                        const res = [];
                        for (let i = 0; i < verts.length; i++) {
                            const a = verts[i];
                            const b = verts[(i + 1) % verts.length];
                            const largo = Math.hypot(b.x - a.x, b.y - a.y);
                            let id = `PARED_${i + 1}`;
                            if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.y) < 0.01) id = 'NORTE';
                            else if (Math.abs(a.y - b.y) < 0.01 && Math.abs(a.y - L) < 0.01) id = 'SUR';
                            else if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.x) < 0.01) id = 'OESTE';
                            else if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.x - W) < 0.01) id = 'ESTE';

                            res.push({
                                id: a.muro || id,
                                nombre: a.muro || id,
                                x1: a.x,
                                y1: a.y,
                                x2: b.x,
                                y2: b.y,
                                largo
                            });
                        }
                        return res;
                    }
                }
            } catch (e) {
                console.warn('Fallback geometría rectangular en Vista Cliente:', e);
            }
        }

        // Geometría estándar de 4 muros
        return [
            { id: 'NORTE', nombre: 'NORTE', x1: 0, y1: 0, x2: W, y2: 0, largo: W },
            { id: 'ESTE',  nombre: 'ESTE',  x1: W, y1: 0, x2: W, y2: L, largo: L },
            { id: 'SUR',   nombre: 'SUR',   x1: W, y1: L, x2: 0, y2: L, largo: W },
            { id: 'OESTE', nombre: 'OESTE', x1: 0, y1: L, x2: 0, y2: 0, largo: L }
        ];
    }

    function obtenerVerticesPoligono() {
        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;

        if (typeof window.obtenerGeometriaPoligonoAmbiente === 'function') {
            try {
                const poly = window.obtenerGeometriaPoligonoAmbiente();
                const verts = poly?.vertices || poly?.puntos || (Array.isArray(poly) ? poly : null);
                if (Array.isArray(verts) && verts.length >= 4) {
                    return verts.map(v => ({ x: Number(v.x) || 0, y: Number(v.y) || 0 }));
                }
            } catch (e) {}
        }

        return [
            { x: 0, y: 0 },
            { x: W, y: 0 },
            { x: W, y: L },
            { x: 0, y: L }
        ];
    }

    // ======================================================================
    // 4. TRADUCCIÓN DE ETIQUETAS TÉCNICAS A LENGUAJE HUMANO
    // ======================================================================
    function formatearMetros(m) {
        return Number(m || 0).toFixed(2).replace('.', ',') + ' m';
    }

    function obtenerDescripcionHumana(el, compacta = false) {
        const base = NOMBRES_HUMANOS[el.tipo]
            || (typeof PRESETS_ELEMENTOS !== 'undefined' && PRESETS_ELEMENTOS[el.tipo]?.nombre)
            || 'Punto Eléctrico';

        const notaLimpia = (el.nota || '').trim();
        const esTecho = el.muro === 'TECHO' || el.tipo === 'BOCA_TECHO';
        const cotaZ = esTecho ? '' : formatearMetros(el.z ?? 0);

        if (compacta) {
            if (notaLimpia) return cotaZ ? `${notaLimpia} (${cotaZ})` : notaLimpia;
            return cotaZ ? `${base} ${cotaZ}` : base;
        }

        if (notaLimpia) {
            // Evitar duplicar palabras si la nota ya dice "Toma" o "Llave"
            const yaIncluyeTipo = notaLimpia.toLowerCase().includes(base.split(' ')[0].toLowerCase());
            const titulo = yaIncluyeTipo ? notaLimpia : `${base} • ${notaLimpia}`;
            return cotaZ ? `${titulo} (${cotaZ})` : titulo;
        }

        return cotaZ ? `${base} (${cotaZ})` : base;
    }

    // ======================================================================
    // 5. RENDERIZADO DE CONTROLES, SVG Y RESUMEN POR PARED
    // ======================================================================
    function renderizarVistaCliente() {
        const btn3D = document.getElementById('vcTab3D');
        const btnAlz = document.getElementById('vcTabAlzado');
        if (btn3D && btnAlz) {
            btn3D.classList.toggle('primary-action', tabVistaCliente === '3D');
            btnAlz.classList.toggle('primary-action', tabVistaCliente === 'ALZADO');
        }

        const barra = document.getElementById('vcBarraControles');
        const svgCont = document.getElementById('vcSvgContainer');
        const resCont = document.getElementById('vcResumenParedes');

        if (tabVistaCliente === '3D') {
            barra.innerHTML = `
                <button type="button" class="corp-btn-small ${!etiquetasCompactas ? 'primary-action' : ''}" onclick="toggleEtiquetasCompactasCliente()">
                    <i class="fa-solid fa-tag"></i> ${etiquetasCompactas ? 'Etiquetas Cortas' : 'Etiquetas Completas'}
                </button>
                <button type="button" class="corp-btn-small ${mostrarDetalleLista ? 'primary-action' : ''}" onclick="toggleResumenParedesCliente()">
                    <i class="fa-solid fa-list-check"></i> Guía por Pared
                </button>
            `;
            svgCont.innerHTML = generarSVG3DCliente();
        } else {
            const muros = obtenerMurosAmbiente();
            const btnsMuros = muros.map(m => {
                const cant = (estadoCroquis.elementos || []).filter(el => el.muro === m.id).length;
                const activo = muroAlzadoActivo === m.id;
                return `
                    <button type="button" class="corp-btn-small ${activo ? 'primary-action' : ''}" onclick="seleccionarMuroAlzado('${escapeAttr(m.id)}')">
                        ${escapeXml(m.nombre)} ${cant > 0 ? `(${cant})` : ''}
                    </button>
                `;
            }).join('');

            barra.innerHTML = `
                ${btnsMuros}
                <button type="button" class="corp-btn-small ${muroAlzadoActivo === 'TODAS' ? 'primary-action' : ''}" onclick="seleccionarMuroAlzado('TODAS')">
                    <i class="fa-solid fa-table-cells-large"></i> Todas (${muros.length})
                </button>
                <button type="button" class="corp-btn-small ${mostrarLineaMesada ? 'success-btn' : ''}" onclick="toggleLineaMesadaCliente()" style="margin-left: auto;">
                    <i class="fa-solid fa-ruler-horizontal"></i> Mesada 0,90 m
                </button>
            `;

            svgCont.innerHTML = muroAlzadoActivo === 'TODAS'
                ? generarSVGTodasLasParedes()
                : generarSVGAlzadoPared(muroAlzadoActivo);
        }

        if (mostrarDetalleLista) {
            resCont.classList.remove('oculto');
            resCont.innerHTML = generarHTMLGuiaClientePorPared();
        } else {
            resCont.classList.add('oculto');
        }
    }

// ======================================================================
    // 6. MOTOR SVG 1: CUBO 3D LIMPIO PARA CLIENTE (SIN CÓDIGOS NI CAÑOS)
    // ======================================================================
    function generarSVG3DCliente() {
        const vbW = 560;
        const vbH = 500;
        const padL = 44, padR = 44, padT = 46, padB = 46;

        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;
        const H = Number(estadoCroquis.alto) || 2.60;

        const dispW = vbW - padL - padR;
        const dispH = vbH - padT - padB;
        const scale = Math.min(dispW / W, dispH / L);
        const roomW = W * scale;
        const roomH = L * scale;
        const ox = padL + (dispW - roomW) / 2;
        const oy = padT + (dispH - roomH) / 2;
        const cx = ox + roomW / 2;
        const cy = oy + roomH / 2;

        const proj = (x, y, z) => {
            const ratio = Math.max(0, Math.min(1, (z ?? 0) / H));
            const f = 0.70 + 0.30 * ratio;
            const bx = ox + x * scale;
            const by = oy + y * scale;
            return {
                px: cx + (bx - cx) * f,
                py: cy + (by - cy) * f
            };
        };

        const verts = obtenerVerticesPoligono();
        const pisoPts = verts.map(v => proj(v.x, v.y, 0));
        const techoPts = verts.map(v => proj(v.x, v.y, H));

        let s = `<svg viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" style="width:100%; height:auto; display:block;">`;
        s += `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="#ffffff"/>`;

        // Piso del ambiente
        const polyPiso = pisoPts.map(p => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');
        s += `<polygon points="${polyPiso}" fill="#f8fafc" stroke="#475569" stroke-width="1.8"/>`;

        // Grilla sutil de cerámicos en el piso cada 0,50 m
        for (let gx = 0.5; gx < W; gx += 0.5) {
            const p1 = proj(gx, 0, 0);
            const p2 = proj(gx, L, 0);
            s += `<line x1="${p1.px.toFixed(1)}" y1="${p1.py.toFixed(1)}" x2="${p2.px.toFixed(1)}" y2="${p2.py.toFixed(1)}" stroke="#eef2f6" stroke-width="1"/>`;
        }
        for (let gy = 0.5; gy < L; gy += 0.5) {
            const p1 = proj(0, gy, 0);
            const p2 = proj(W, gy, 0);
            s += `<line x1="${p1.px.toFixed(1)}" y1="${p1.py.toFixed(1)}" x2="${p2.px.toFixed(1)}" y2="${p2.py.toFixed(1)}" stroke="#eef2f6" stroke-width="1"/>`;
        }

        // Paredes del cubo 3D (ordenadas de fondo hacia adelante)
        const caras = [];
        for (let i = 0; i < verts.length; i++) {
            const j = (i + 1) % verts.length;
            const vA = verts[i];
            const vB = verts[j];
            const midY = (vA.y + vB.y) / 2;
            const esFrontal = midY > L * 0.75; // Pared Sur (frente) translúcida para no tapar llaves junto a puerta
            caras.push({
                t1: techoPts[i],
                t2: techoPts[j],
                f2: pisoPts[j],
                f1: pisoPts[i],
                midY,
                esFrontal
            });
        }
        caras.sort((a, b) => a.midY - b.midY);

        caras.forEach(c => {
            const fill = c.esFrontal ? 'rgba(241, 245, 249, 0.32)' : '#eef2f6';
            const stroke = c.esFrontal ? '#94a3b8' : '#64748b';
            s += `<polygon points="${c.t1.px.toFixed(1)},${c.t1.py.toFixed(1)} ${c.t2.px.toFixed(1)},${c.t2.py.toFixed(1)} ${c.f2.px.toFixed(1)},${c.f2.py.toFixed(1)} ${c.f1.px.toFixed(1)},${c.f1.py.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>`;
        });

        // Borde superior de losa/techo y aristas verticales
        const polyTecho = techoPts.map(p => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');
        s += `<polygon points="${polyTecho}" fill="none" stroke="#1e293b" stroke-width="2.6"/>`;
        for (let i = 0; i < verts.length; i++) {
            s += `<line x1="${techoPts[i].px.toFixed(1)}" y1="${techoPts[i].py.toFixed(1)}" x2="${pisoPts[i].px.toFixed(1)}" y2="${pisoPts[i].py.toFixed(1)}" stroke="#475569" stroke-width="1.4"/>`;
        }

        // Aberturas (Puertas y Ventanas limpias)
        (estadoCroquis.aberturas || []).forEach(ab => {
            const esHoriz = ab.pared === 'NORTE' || ab.pared === 'SUR';
            const maxDim = esHoriz ? W : L;
            const anchoAb = Math.min(ab.ancho, maxDim);
            const off = Math.min(ab.offset, Math.max(0, maxDim - anchoAb));
            const esVentana = ab.tipo === 'VENTANA' || ab.tipo === 'VENTANUCO';

            const zBase = esVentana ? (ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.95, H * 0.36)) : 0;
            const zTop = Math.min(2.05, H * 0.85);

            let x1 = 0, y1 = 0, x2 = 0, y2 = 0;
            if (ab.pared === 'NORTE') { x1 = off; y1 = 0; x2 = off + anchoAb; y2 = 0; }
            else if (ab.pared === 'SUR') { x1 = off; y1 = L; x2 = off + anchoAb; y2 = L; }
            else if (ab.pared === 'OESTE') { x1 = 0; y1 = off; x2 = 0; y2 = off + anchoAb; }
            else if (ab.pared === 'ESTE') { x1 = W; y1 = off; x2 = W; y2 = off + anchoAb; }

            const p1 = proj(x1, y1, zBase);
            const p2 = proj(x2, y2, zBase);
            const p3 = proj(x2, y2, zTop);
            const p4 = proj(x1, y1, zTop);

            const fillAb = esVentana ? 'rgba(186, 230, 253, 0.85)' : '#ffffff';
            const strokeAb = esVentana ? '#0284c7' : '#334155';
            s += `<polygon points="${p1.px.toFixed(1)},${p1.py.toFixed(1)} ${p2.px.toFixed(1)},${p2.py.toFixed(1)} ${p3.px.toFixed(1)},${p3.py.toFixed(1)} ${p4.px.toFixed(1)},${p4.py.toFixed(1)}" fill="${fillAb}" stroke="${strokeAb}" stroke-width="1.6"/>`;

            const mx = (p1.px + p2.px + p3.px + p4.px) / 4;
            const my = (p1.py + p2.py + p3.py + p4.py) / 4;
            s += `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" fill="${strokeAb}" font-size="7.5" font-weight="bold" text-anchor="middle">${esVentana ? 'VENTANA' : 'PUERTA'}</text>`;
        });

        // Etiquetas cardinales discretas de orientación
        s += `<text x="${cx}" y="${oy - 12}" fill="#64748b" font-size="9" font-weight="bold" text-anchor="middle">PARED NORTE (${formatearMetros(W)})</text>`;
        s += `<text x="${cx}" y="${oy + roomH + 18}" fill="#64748b" font-size="9" font-weight="bold" text-anchor="middle">PARED SUR</text>`;
        s += `<text x="${ox - 12}" y="${cy}" fill="#64748b" font-size="9" font-weight="bold" text-anchor="middle" transform="rotate(-90 ${ox - 12} ${cy})">PARED OESTE (${formatearMetros(L)})</text>`;
        s += `<text x="${ox + roomW + 12}" y="${cy}" fill="#64748b" font-size="9" font-weight="bold" text-anchor="middle" transform="rotate(90 ${ox + roomW + 12} ${cy})">PARED ESTE</text>`;

        // Preparar nodos y etiquetas humanas con antisolapamiento
        const nodos = (estadoCroquis.elementos || []).map(el => {
            const pt = proj(el.x, el.y, el.z ?? 0);
            const texto = obtenerDescripcionHumana(el, etiquetasCompactas);
            const anchoBox = Math.min(185, Math.max(76, texto.length * 5.2 + 16));
            const altoBox = 18;

            // Posición inicial inteligente según pared
            let lx = pt.px;
            let ly = pt.py - 22;
            if (el.muro === 'NORTE') { lx = pt.px; ly = pt.py - 22; }
            else if (el.muro === 'SUR') { lx = pt.px; ly = pt.py + 24; }
            else if (el.muro === 'OESTE') { lx = pt.px + anchoBox / 2 + 14; ly = pt.py; }
            else if (el.muro === 'ESTE') { lx = pt.px - anchoBox / 2 - 14; ly = pt.py; }

            return {
                el,
                px: pt.px,
                py: pt.py,
                lx,
                ly,
                w: anchoBox,
                h: altoBox,
                texto
            };
        });

        // Relajación de colisiones entre etiquetas
        for (let iter = 0; iter < 14; iter++) {
            for (let i = 0; i < nodos.length; i++) {
                for (let j = i + 1; j < nodos.length; j++) {
                    const a = nodos[i];
                    const b = nodos[j];
                    const overlapX = (a.w + b.w) / 2 + 4 - Math.abs(a.lx - b.lx);
                    const overlapY = (a.h + b.h) / 2 + 4 - Math.abs(a.ly - b.ly);
                    if (overlapX > 0 && overlapY > 0) {
                        const push = overlapY / 2 + 2;
                        if (a.ly <= b.ly) {
                            a.ly -= push;
                            b.ly += push;
                        } else {
                            a.ly += push;
                            b.ly -= push;
                        }
                    }
                }
                // Mantener dentro del lienzo SVG
                const n = nodos[i];
                n.lx = Math.max(n.w / 2 + 6, Math.min(vbW - n.w / 2 - 6, n.lx));
                n.ly = Math.max(24, Math.min(vbH - 22, n.ly));
            }
        }

        // Dibujar guía vertical al piso, ícono amigable y etiqueta humana
        nodos.forEach(n => {
            const el = n.el;
            if ((el.z ?? 0) > 0.05 && el.muro !== 'TECHO') {
                const ptPiso = proj(el.x, el.y, 0);
                s += `<line x1="${n.px.toFixed(1)}" y1="${n.py.toFixed(1)}" x2="${ptPiso.px.toFixed(1)}" y2="${ptPiso.py.toFixed(1)}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<circle cx="${ptPiso.px.toFixed(1)}" cy="${ptPiso.py.toFixed(1)}" r="2" fill="#94a3b8"/>`;
            }

            // Línea guía del nodo a su etiqueta si se desplazó
            if (Math.hypot(n.lx - n.px, n.ly - n.py) > 16) {
                s += `<line x1="${n.px.toFixed(1)}" y1="${n.py.toFixed(1)}" x2="${n.lx.toFixed(1)}" y2="${n.ly.toFixed(1)}" stroke="#64748b" stroke-width="1"/>`;
            }

            s += dibujarIconoCliente3D(el, n.px, n.py);
        });

        // Dibujar todas las píldoras de texto por encima de los íconos para máxima legibilidad
        nodos.forEach(n => {
            const colorBorde = colorPorTipoCliente(n.el.tipo);
            s += `<rect x="${(n.lx - n.w / 2).toFixed(1)}" y="${(n.ly - n.h / 2).toFixed(1)}" width="${n.w.toFixed(1)}" height="${n.h}" rx="6" fill="#ffffff" stroke="${colorBorde}" stroke-width="1.3"/>`;
            s += `<text x="${n.lx.toFixed(1)}" y="${(n.ly + 3.2).toFixed(1)}" fill="#0f172a" font-size="8.2" font-weight="bold" text-anchor="middle">${escapeXml(n.texto)}</text>`;
        });

        s += `</svg>`;
        return s;
    }

    function colorPorTipoCliente(tipo) {
        if (tipo === 'BOCA_TECHO' || tipo === 'APLIQUE') return '#f59e0b'; // Iluminación (ámbar)
        if (tipo.startsWith('LLAVE_')) return '#0284c7';                    // Interruptores (azul)
        if (tipo === 'TOMA_20A') return '#dc2626';                          // Toma especial (rojo)
        if (tipo.startsWith('TOMA_')) return '#16a34a';                     // Tomacorrientes (verde)
        return '#475569';                                                   // Tablero / otros
    }

    function dibujarIconoCliente3D(el, x, y) {
        const color = colorPorTipoCliente(el.tipo);
        let g = `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">`;
        g += `<circle cx="0" cy="0" r="10.5" fill="#ffffff" stroke="${color}" stroke-width="2"/>`;

        if (el.tipo === 'BOCA_TECHO' || el.tipo === 'APLIQUE') {
            g += `<circle cx="0" cy="0" r="4.5" fill="#fef08a" stroke="${color}" stroke-width="1.4"/>`;
            g += `<line x1="0" y1="-7.5" x2="0" y2="-5.5" stroke="${color}" stroke-width="1.4"/>`;
            g += `<line x1="0" y1="5.5" x2="0" y2="7.5" stroke="${color}" stroke-width="1.4"/>`;
            g += `<line x1="-7.5" y1="0" x2="-5.5" y2="0" stroke="${color}" stroke-width="1.4"/>`;
            g += `<line x1="5.5" y1="0" x2="7.5" y2="0" stroke="${color}" stroke-width="1.4"/>`;
        } else if (el.tipo.startsWith('LLAVE_')) {
            g += `<rect x="-3.5" y="-5" width="7" height="10" rx="1.5" fill="none" stroke="${color}" stroke-width="1.6"/>`;
            g += `<line x1="-3.5" y1="0" x2="3.5" y2="0" stroke="${color}" stroke-width="1.3"/>`;
        } else if (el.tipo.startsWith('TOMA_')) {
            g += `<circle cx="-2.5" cy="-1.5" r="1.2" fill="${color}"/>`;
            g += `<circle cx="2.5" cy="-1.5" r="1.2" fill="${color}"/>`;
            g += `<line x1="0" y1="2" x2="0" y2="4.5" stroke="${color}" stroke-width="1.5"/>`;
        } else {
            g += `<rect x="-4.5" y="-4.5" width="9" height="9" rx="1.5" fill="${color}"/>`;
        }

        g += `</g>`;
        return g;
    }

 // ======================================================================
    // 7. MOTOR SVG 2: ALZADO / ELEVACIÓN FRONTAL DE PARED
    // ======================================================================
    function calcularCoordenadaHorizontalEnMuro(muroId, x, y, W, L) {
        // Coordenada horizontal mirando la pared de frente desde el INTERIOR del ambiente
        if (muroId === 'NORTE') return { distIzq: x, largoMuro: W, esqIzq: 'Pared Oeste', esqDer: 'Pared Este' };
        if (muroId === 'SUR')   return { distIzq: W - x, largoMuro: W, esqIzq: 'Pared Este', esqDer: 'Pared Oeste' };
        if (muroId === 'ESTE')  return { distIzq: y, largoMuro: L, esqIzq: 'Pared Norte', esqDer: 'Pared Sur' };
        if (muroId === 'OESTE') return { distIzq: L - y, largoMuro: L, esqIzq: 'Pared Sur', esqDer: 'Pared Norte' };

        const muroObj = obtenerMurosAmbiente().find(m => m.id === muroId);
        if (muroObj) {
            const d = Math.hypot(x - muroObj.x1, y - muroObj.y1);
            return { distIzq: d, largoMuro: muroObj.largo || W, esqIzq: 'Izquierda', esqDer: 'Derecha' };
        }
        return { distIzq: x, largoMuro: W, esqIzq: 'Izquierda', esqDer: 'Derecha' };
    }

    function generarSVGAlzadoPared(muroId, compacto = false) {
        const vbW = compacto ? 460 : 580;
        const vbH = compacto ? 340 : 420;
        const padL = compacto ? 48 : 62;
        const padR = compacto ? 28 : 42;
        const padT = compacto ? 44 : 52;
        const padB = compacto ? 46 : 56;

        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;
        const H = Number(estadoCroquis.alto) || 2.60;

        const infoMuro = calcularCoordenadaHorizontalEnMuro(muroId, 0, 0, W, L);
        const largoMuro = Math.max(1, infoMuro.largoMuro);

        const dispW = vbW - padL - padR;
        const dispH = vbH - padT - padB;
        const scale = Math.min(dispW / largoMuro, dispH / H);
        const wallW = largoMuro * scale;
        const wallH = H * scale;
        const ox = padL + (dispW - wallW) / 2;
        const oy = padT + (dispH - wallH) / 2;

        const toPxX = d => ox + Math.max(0, Math.min(largoMuro, d)) * scale;
        const toPxY = z => oy + wallH - Math.max(0, Math.min(H, z)) * scale;

        let s = `<svg viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" style="width:100%; height:auto; display:block;">`;
        s += `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="#ffffff"/>`;

        // Título de la vista frontal
        s += `<text x="${vbW / 2}" y="22" fill="#0f172a" font-size="${compacto ? 11 : 12.5}" font-weight="bold" text-anchor="middle">VISTA DE FRENTE: PARED ${escapeXml(muroId)} (${formatearMetros(largoMuro)} × ${formatearMetros(H)})</text>`;
        s += `<text x="${ox}" y="${oy - 8}" fill="#64748b" font-size="8.5" font-weight="bold">← ${escapeXml(infoMuro.esqIzq)}</text>`;
        s += `<text x="${ox + wallW}" y="${oy - 8}" fill="#64748b" font-size="8.5" font-weight="bold" text-anchor="end">${escapeXml(infoMuro.esqDer)} →</text>`;

        // Superficie del muro
        s += `<rect x="${ox}" y="${oy}" width="${wallW}" height="${wallH}" fill="#f8fafc" stroke="#1e293b" stroke-width="2.6"/>`;

        // Líneas horizontales de referencia cada 0,50 m
        for (let gz = 0.5; gz < H; gz += 0.5) {
            const py = toPxY(gz);
            s += `<line x1="${ox}" y1="${py.toFixed(1)}" x2="${(ox + wallW).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
            s += `<text x="${ox - 6}" y="${(py + 3).toFixed(1)}" fill="#64748b" font-size="8" text-anchor="end">${gz.toFixed(2).replace('.', ',')}m</text>`;
        }

        // Cota vertical total de altura a la izquierda
        s += `<text x="${ox - 6}" y="${oy + 4}" fill="#0f172a" font-size="8.5" font-weight="bold" text-anchor="end">${formatearMetros(H)}</text>`;
        s += `<text x="${ox - 6}" y="${oy + wallH}" fill="#0f172a" font-size="8.5" font-weight="bold" text-anchor="end">0,00m</text>`;

        // Línea de piso (NPT) reforzada
        s += `<line x1="${ox - 14}" y1="${oy + wallH}" x2="${ox + wallW + 14}" y2="${oy + wallH}" stroke="#0f172a" stroke-width="3.5"/>`;

        // Aberturas ubicadas en esta pared
        const aberturasMuro = (estadoCroquis.aberturas || []).filter(ab => ab.pared === muroId);
        aberturasMuro.forEach(ab => {
            const anchoAb = Math.min(ab.ancho, largoMuro);
            const off = Math.min(ab.offset, Math.max(0, largoMuro - anchoAb));
            // Si la pared se mira invertida (SUR / OESTE), reflejar el offset desde esquina izquierda
            const distIzqAb = (muroId === 'SUR' || muroId === 'OESTE')
                ? Math.max(0, largoMuro - (off + anchoAb))
                : off;

            const esVentana = ab.tipo === 'VENTANA' || ab.tipo === 'VENTANUCO';
            const zBase = esVentana ? (ab.tipo === 'VENTANUCO' ? Math.min(1.60, H * 0.6) : Math.min(0.95, H * 0.36)) : 0;
            const zTop = Math.min(2.05, H * 0.85);

            const ax = toPxX(distIzqAb);
            const aw = anchoAb * scale;
            const ay = toPxY(zTop);
            const ah = (zTop - zBase) * scale;

            if (esVentana) {
                s += `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${aw.toFixed(1)}" height="${ah.toFixed(1)}" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>`;
                s += `<line x1="${(ax + aw / 2).toFixed(1)}" y1="${ay.toFixed(1)}" x2="${(ax + aw / 2).toFixed(1)}" y2="${(ay + ah).toFixed(1)}" stroke="#0284c7" stroke-width="1.2"/>`;
                s += `<text x="${(ax + aw / 2).toFixed(1)}" y="${(ay + ah / 2 + 3).toFixed(1)}" fill="#0369a1" font-size="8.5" font-weight="bold" text-anchor="middle">VENTANA (${formatearMetros(anchoAb)})</text>`;
            } else {
                s += `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${aw.toFixed(1)}" height="${ah.toFixed(1)}" fill="#ffffff" stroke="#334155" stroke-width="2"/>`;
                // Picaporte simbólico
                s += `<circle cx="${(ax + aw - 8).toFixed(1)}" cy="${(ay + ah * 0.52).toFixed(1)}" r="2.5" fill="#475569"/>`;
                s += `<text x="${(ax + aw / 2).toFixed(1)}" y="${(ay + ah / 2 + 3).toFixed(1)}" fill="#334155" font-size="8.5" font-weight="bold" text-anchor="middle">PUERTA (${formatearMetros(anchoAb)})</text>`;
            }
        });

        // Línea de referencia de Mesada / Escritorio (Z = 0,90 m)
        if (mostrarLineaMesada && H >= 1.10) {
            const yMesada = toPxY(0.90);
            s += `<line x1="${ox}" y1="${yMesada.toFixed(1)}" x2="${(ox + wallW).toFixed(1)}" y2="${yMesada.toFixed(1)}" stroke="#d97706" stroke-width="1.8" stroke-dasharray="6,4"/>`;
            s += `<rect x="${ox + 6}" y="${(yMesada - 13).toFixed(1)}" width="112" height="12" rx="3" fill="#fef3c7" stroke="#f59e0b" stroke-width="0.8"/>`;
            s += `<text x="${ox + 62}" y="${(yMesada - 4.5).toFixed(1)}" fill="#b45309" font-size="7.5" font-weight="bold" text-anchor="middle">Ref. Mesada (0,90 m)</text>`;
        }

        // Cajas y apliques montados en esta pared
        const elemsPared = (estadoCroquis.elementos || []).filter(el => el.muro === muroId);
        const etiquetasAlzado = [];

        elemsPared.forEach(el => {
            const posH = calcularCoordenadaHorizontalEnMuro(muroId, el.x, el.y, W, L);
            const px = toPxX(posH.distIzq);
            const py = toPxY(el.z ?? 0);
            const color = colorPorTipoCliente(el.tipo);

            // Línea de cota vertical hasta el piso (NPT)
            if ((el.z ?? 0) > 0.05) {
                s += `<line x1="${px.toFixed(1)}" y1="${(py + 12).toFixed(1)}" x2="${px.toFixed(1)}" y2="${(oy + wallH).toFixed(1)}" stroke="${color}" stroke-width="1.2" stroke-dasharray="3,2"/>`;
                const midY = (py + 12 + oy + wallH) / 2;
                s += `<rect x="${(px - 22).toFixed(1)}" y="${(midY - 6).toFixed(1)}" width="44" height="12" rx="3" fill="#ffffff" stroke="${color}" stroke-width="0.8"/>`;
                s += `<text x="${px.toFixed(1)}" y="${(midY + 2.5).toFixed(1)}" fill="${color}" font-size="7.8" font-weight="bold" text-anchor="middle">${formatearMetros(el.z)}</text>`;
            }

            // Cota horizontal desde esquina izquierda del muro
            if (posH.distIzq > 0.08) {
                s += `<text x="${px.toFixed(1)}" y="${oy + wallH + 14}" fill="#334155" font-size="8" font-weight="bold" text-anchor="middle">${formatearMetros(posH.distIzq)}</text>`;
            }

            // Dibujo frontal realista de la caja/bastidor
            s += dibujarBastidorFrontal(el, px, py);

            const desc = obtenerDescripcionHumana(el, true);
            const wPill = Math.min(165, Math.max(74, desc.length * 5.2 + 14));
            etiquetasAlzado.push({
                px,
                py,
                lx: px,
                ly: Math.max(oy + 16, py - 24),
                w: wPill,
                h: 17,
                texto: desc,
                color
            });
        });

        // Evitar que dos etiquetas en el mismo alzado se pisen
        for (let iter = 0; iter < 12; iter++) {
            for (let i = 0; i < etiquetasAlzado.length; i++) {
                for (let j = i + 1; j < etiquetasAlzado.length; j++) {
                    const a = etiquetasAlzado[i];
                    const b = etiquetasAlzado[j];
                    const oxP = (a.w + b.w) / 2 + 4 - Math.abs(a.lx - b.lx);
                    const oyP = (a.h + b.h) / 2 + 4 - Math.abs(a.ly - b.ly);
                    if (oxP > 0 && oyP > 0) {
                        const push = oyP / 2 + 2;
                        if (a.ly <= b.ly) { a.ly -= push; b.ly += push; }
                        else { a.ly += push; b.ly -= push; }
                    }
                }
                const item = etiquetasAlzado[i];
                item.lx = Math.max(ox + item.w / 2 + 4, Math.min(ox + wallW - item.w / 2 - 4, item.lx));
                item.ly = Math.max(oy + 12, Math.min(oy + wallH - 14, item.ly));
            }
        }

        etiquetasAlzado.forEach(et => {
            s += `<line x1="${et.px.toFixed(1)}" y1="${(et.py - 10).toFixed(1)}" x2="${et.lx.toFixed(1)}" y2="${(et.ly + 8).toFixed(1)}" stroke="${et.color}" stroke-width="1"/>`;
            s += `<rect x="${(et.lx - et.w / 2).toFixed(1)}" y="${(et.ly - et.h / 2).toFixed(1)}" width="${et.w.toFixed(1)}" height="${et.h}" rx="5" fill="#ffffff" stroke="${et.color}" stroke-width="1.3"/>`;
            s += `<text x="${et.lx.toFixed(1)}" y="${(et.ly + 3).toFixed(1)}" fill="#0f172a" font-size="8" font-weight="bold" text-anchor="middle">${escapeXml(et.texto)}</text>`;
        });

        if (elemsPared.length === 0 && aberturasMuro.length === 0) {
            s += `<text x="${ox + wallW / 2}" y="${oy + wallH / 2}" fill="#94a3b8" font-size="10" font-weight="bold" text-anchor="middle">Pared libre sin cajas ni aberturas</text>`;
        }

        // Cota total inferior del ancho de la pared
        s += `<text x="${ox + wallW / 2}" y="${vbH - 10}" fill="#475569" font-size="8.5" font-weight="bold" text-anchor="middle">Distancia medida desde esquina izquierda (${escapeXml(infoMuro.esqIzq)}) • Ancho total ${formatearMetros(largoMuro)}</text>`;

        s += `</svg>`;
        return s;
    }

    function generarSVGTodasLasParedes() {
        const muros = obtenerMurosAmbiente();
        const items = muros.map(m => `
            <div style="border: 1px solid #e2e8f0; border-radius: 10px; padding: 6px; background: #ffffff;">
                ${generarSVGAlzadoPared(m.id, true)}
            </div>
        `).join('');

        return `<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px;">${items}</div>`;
    }

    function dibujarBastidorFrontal(el, x, y) {
        const color = colorPorTipoCliente(el.tipo);
        let g = `<g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">`;

        if (el.tipo === 'APLIQUE') {
            g += `<circle cx="0" cy="0" r="10" fill="#fef08a" stroke="${color}" stroke-width="2"/>`;
            g += `<circle cx="0" cy="0" r="4" fill="#ffffff" stroke="${color}" stroke-width="1.4"/>`;
        } else if (el.tipo === 'TABLERO') {
            g += `<rect x="-15" y="-18" width="30" height="36" rx="3" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>`;
            g += `<rect x="-10" y="-11" width="20" height="22" rx="1.5" fill="#ffffff" stroke="#475569" stroke-width="1.2"/>`;
        } else {
            // Caja rectangular 10×5 cm vista de frente
            g += `<rect x="-8" y="-12" width="16" height="24" rx="2.5" fill="#ffffff" stroke="${color}" stroke-width="2"/>`;
            if (el.tipo.startsWith('LLAVE_')) {
                const n = el.tipo === 'LLAVE_3P' ? 3 : (el.tipo === 'LLAVE_2P' ? 2 : 1);
                for (let i = 0; i < n; i++) {
                    const ry = -6 + i * (12 / n);
                    g += `<rect x="-4" y="${ry.toFixed(1)}" width="8" height="${(10 / n).toFixed(1)}" rx="1" fill="#e0f2fe" stroke="${color}" stroke-width="1"/>`;
                }
            } else if (el.tipo.startsWith('TOMA_')) {
                g += `<circle cx="0" cy="-4.5" r="3" fill="none" stroke="${color}" stroke-width="1.3"/>`;
                if (el.tipo === 'TOMA_DOBLE') {
                    g += `<circle cx="0" cy="4.5" r="3" fill="none" stroke="${color}" stroke-width="1.3"/>`;
                }
            }
        }

        g += `</g>`;
        return g;
                                                     }

 // ======================================================================
    // 8. GUÍA AMIGABLE POR PARED DEBAJO DEL PLANO
    // ======================================================================
    function generarHTMLGuiaClientePorPared() {
        const muros = obtenerMurosAmbiente();
        const grupos = [
            { id: 'TECHO', titulo: 'Techo / Iluminación Central', icono: 'fa-lightbulb', color: '#f59e0b' },
            ...muros.map(m => ({ id: m.id, titulo: `Pared ${m.nombre}`, icono: 'fa-border-all', color: '#0284c7' }))
        ];

        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;

        const tarjetas = grupos.map(gr => {
            const lista = (estadoCroquis.elementos || []).filter(el => el.muro === gr.id);
            if (lista.length === 0) return '';

            const filas = lista.map(el => {
                const desc = obtenerDescripcionHumana(el, false);
                let ubicTxt = '';
                if (gr.id === 'TECHO') {
                    ubicTxt = `A ${formatearMetros(el.x)} de Pared Oeste y ${formatearMetros(el.y)} de Pared Norte`;
                } else {
                    const posH = calcularCoordenadaHorizontalEnMuro(gr.id, el.x, el.y, W, L);
                    ubicTxt = `A ${formatearMetros(posH.distIzq)} de ${posH.esqIzq} • Altura ${formatearMetros(el.z ?? 0)}`;
                }

                return `
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px dashed var(--ngc-border, #e2e8f0);">
                        <span style="font-size: 0.8rem; font-weight: 700; color: var(--ngc-text-main, #0f172a);">${escapeXml(desc)}</span>
                        <span style="font-size: 0.72rem; color: var(--ngc-text-faded, #64748b); text-align: right;">${escapeXml(ubicTxt)}</span>
                    </div>
                `;
            }).join('');

            return `
                <div style="background: var(--ngc-bg-card, #ffffff); border: 1px solid var(--ngc-border, #e2e8f0); border-radius: 12px; padding: 10px 12px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                        <span style="font-size: 0.82rem; font-weight: 800; color: ${gr.color};">
                            <i class="fa-solid ${gr.icono}"></i> ${escapeXml(gr.titulo)}
                        </span>
                        <span style="font-size: 0.7rem; font-weight: 700; color: var(--ngc-text-faded, #64748b);">${lista.length} punto(s)</span>
                    </div>
                    ${filas}
                </div>
            `;
        }).filter(Boolean).join('');

        return tarjetas || `<div style="text-align: center; padding: 12px; font-size: 0.8rem; color: var(--ngc-text-faded, #64748b);">Agregá bocas, llaves o tomas en el croquis para ver el detalle por pared.</div>`;
    }

    // ======================================================================
    // 9. EXPORTACIÓN PNG LIMPIA EN 1 TOQUE PARA WHATSAPP O DESCARGA
    // ======================================================================
    window.exportarVistaClientePNG = async function (compartirWhatsApp = true) {
        const btnWsp = document.getElementById('btnVcCompartirWsp');
        const btnPng = document.getElementById('btnVcDescargarPng');
        if (btnWsp) btnWsp.disabled = true;
        if (btnPng) btnPng.disabled = true;

        try {
            const esAlzadoTodas = tabVistaCliente === 'ALZADO' && muroAlzadoActivo === 'TODAS';
            const muros = obtenerMurosAmbiente();

            // Generar SVG compuesto para exportación
            let svgExport = '';
            let outW = 1200;
            let outH = 1120;

            if (tabVistaCliente === '3D') {
                svgExport = generarSVG3DCliente();
                outW = 1200;
                outH = 1080;
            } else if (!esAlzadoTodas) {
                svgExport = generarSVGAlzadoPared(muroAlzadoActivo, false);
                outW = 1240;
                outH = 920;
            } else {
                // Componer las paredes en una sola lámina SVG 2×2
                const cols = 2;
                const rows = Math.ceil(muros.length / cols);
                const cellW = 580;
                const cellH = 420;
                outW = cols * cellW;
                outH = rows * cellH;
                let inner = `<svg viewBox="0 0 ${outW} ${outH}" width="${outW}" height="${outH}" xmlns="http://www.w3.org/2000/svg">`;
                inner += `<rect x="0" y="0" width="${outW}" height="${outH}" fill="#ffffff"/>`;
                muros.forEach((m, idx) => {
                    const col = idx % cols;
                    const row = Math.floor(idx / cols);
                    const subSvg = generarSVGAlzadoPared(m.id, false)
                        .replace(/^<svg[^>]*>/, '')
                        .replace(/<\/svg>$/, '');
                    inner += `<g transform="translate(${col * cellW}, ${row * cellH})">${subSvg}</g>`;
                });
                inner += `</svg>`;
                svgExport = inner;
            }

            // Rasterizar SVG a Canvas HD con encabezado profesional
            const headerH = 110;
            const canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH + headerH;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Encabezado limpio corporativo
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, headerH);

            const empresa = (localStorage.getItem('villaser_conf_nombre') || 'PROYECTO ELÉCTRICO').toUpperCase();
            const cliente = (document.getElementById('cliNombre')?.value || '').trim();
            const ambiente = estadoCroquis.nombre || 'Ambiente';
            const subVista = tabVistaCliente === '3D'
                ? 'Vista 3D de Ubicación de Bocas, Llaves y Tomas'
                : (muroAlzadoActivo === 'TODAS' ? 'Alzado Frontal de Todas las Paredes' : `Alzado Frontal — Pared ${muroAlzadoActivo}`);

            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
            ctx.fillText(empresa, 36, 40);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 26px Arial, Helvetica, sans-serif';
            ctx.fillText(`${ambiente}${cliente ? ' • Cliente: ' + cliente : ''}`, 36, 74);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '18px Arial, Helvetica, sans-serif';
            ctx.fillText(subVista, 36, 98);

            // Cargar SVG en Image
            const parser = new DOMParser();
            const docSvg = parser.parseFromString(svgExport, 'image/svg+xml');
            const svgNode = docSvg.documentElement;
            svgNode.setAttribute('width', outW);
            svgNode.setAttribute('height', outH);
            const xml = new XMLSerializer().serializeToString(svgNode);
            const svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);

            const img = await new Promise((resolve, reject) => {
                const im = new Image();
                im.onload = () => resolve(im);
                im.onerror = reject;
                im.src = svgUrl;
            });

            ctx.drawImage(img, 0, headerH, outW, outH);

            const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 0.96));
            const nombreLimpio = `${ambiente}_${cliente || 'Cliente'}`.replace(/[^a-zA-Z0-9_-]/g, '_');
            const sufijoVista = tabVistaCliente === '3D' ? '3D' : `Pared_${muroAlzadoActivo}`;
            const fileName = `Croquis_${nombreLimpio}_${sufijoVista}.png`;

            // Compartir directo como imagen en móvil (WhatsApp / Share Sheet)
            if (compartirWhatsApp && navigator.share && blob) {
                const file = new File([blob], fileName, { type: 'image/png' });
                if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: `Croquis ${ambiente}`,
                        text: `Te comparto la vista del replanteo eléctrico para *${ambiente}* (${subVista}).`
                    });
                    if (typeof mostrarToast === 'function') {
                        mostrarToast('Imagen Compartida', 'Vista cliente enviada correctamente.');
                    }
                    return;
                }
            }

            // Descarga PNG directa (PC o fallback)
            const urlDescarga = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = urlDescarga;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(urlDescarga), 4000);

            if (compartirWhatsApp) {
                const msg = `Hola${cliente ? ' ' + cliente : ''}, te adjunto la imagen del replanteo eléctrico de *${ambiente}* (${subVista}) para tu confirmación.`;
                if (typeof abrirModalWspGlobal === 'function') {
                    abrirModalWspGlobal(typeof telefonoClienteActual !== 'undefined' ? telefonoClienteActual : '', msg);
                } else {
                    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`, '_blank');
                }
                if (typeof mostrarToast === 'function') {
                    mostrarToast('PNG Descargado', 'Adjuntá la imagen descargada en el chat de WhatsApp.');
                }
            } else if (typeof mostrarToast === 'function') {
                mostrarToast('PNG Guardado', `Archivo ${fileName} descargado.`);
            }
        } catch (err) {
            if (err && err.name !== 'AbortError') {
                console.error('Error exportando Vista Cliente PNG:', err);
                if (typeof mostrarAlertaCorp === 'function') {
                    mostrarAlertaCorp('Error al Exportar', 'No se pudo generar la imagen PNG.');
                }
            }
        } finally {
            if (btnWsp) btnWsp.disabled = false;
            if (btnPng) btnPng.disabled = false;
        }
    };

    function escapeXml(str) {
        return String(str || '').replace(/[<>&'"]/g, m => ({
            '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;'
        }[m]));
    }

    function escapeAttr(str) {
        return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inicializarVistaCliente);
    } else {
        inicializarVistaCliente();
    }
})();
