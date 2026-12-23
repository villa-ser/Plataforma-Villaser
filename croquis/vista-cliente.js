// ==========================================================================
// MÓDULO VISTA CLIENTE 3D Y ALZADOS DE PARED — VILLASER GESTIÓN
// Archivo acoplado (10): vista-cliente.js (IIFE independiente)
// Responsabilidad: Modal 3D limpio, alzados frontales de pared, guía legible
//                  por muro y exportación PNG 1-toque para WhatsApp/descarga.
// Depende de:      1/9 (estadoCroquis, PRESETS_ELEMENTOS), 2/9 (geometría vía
//                  window.*), global.js (abrirModalWspGlobal) y #btnToggleVista3D.
// Cargar después de: croquis-init.js (9/9).
// ==========================================================================

(function () {
    'use strict';

    let tabVistaCliente = '3D';          // '3D' | 'ALZADO'
    let muroAlzadoActivo = 'NORTE';      // 'NORTE' | 'SUR' | 'ESTE' | 'OESTE' | 'TODAS' | id muro L
    let mostrarLineaMesada = true;       // Línea de referencia Z = 0,90 m
    let etiquetasCompactas = false;      // Alterna descripción completa vs corta en 3D
    let mostrarDetalleLista = true;      // Muestra tarjetas resumen muro por muro debajo

        const NOMBRES_HUMANOS = {
        BOCA_TECHO:      'Luz de Techo',
        APLIQUE:         'Aplique de Pared',
        LLAVE_1P:        'Llave de Luz',
        LLAVE_2P:        'Llave Doble (2 pts)',
        LLAVE_3P:        'Llave Triple (3 pts)',
        LLAVE_COMB:      'Llave Combinada',
        TOMA_10A:        'Tomacorriente',
        TOMA_DOBLE:      'Toma Doble',
        TOMA_20A:        'Toma Especial (20A)',
        TOMA_LLAVE_BANO: 'Toma + Llave (Baño)',
        CODO_CANERIA:    'Codo de Cañería',
        TABLERO:         'Tablero Eléctrico',
        CAJA_PASO:       'Caja de Registro',
        ALIM_AMBIENTE:   'Entrada de Alimentación'
    };

    function nombreCortoMuro(muro) {
        if (!muro) return '';
        if (muro.id === 'NORTE') return 'Norte';
        if (muro.id === 'SUR') return 'Sur';
        if (muro.id === 'ESTE') return 'Este';
        if (muro.id === 'OESTE') return 'Oeste';
        if (muro.id === 'QUIEBRE_H') return 'Quiebre H';
        if (muro.id === 'QUIEBRE_V') return 'Quiebre V';
        return muro.nombre || muro.id;
    }

    function obtenerSegmentoAbertura(ab, muroObj, H) {
        if (!ab || !muroObj) return null;

        const len = Math.max(0.01, Number(muroObj.longitud) || 0.01);
        const anchoAb = Math.max(0.10, Math.min(Number(ab.ancho) || 0.80, len));
        const off = Math.max(0, Math.min(Math.max(0, len - anchoAb), Number(ab.offset) || 0));

        const dx = muroObj.x2 - muroObj.x1;
        const dy = muroObj.y2 - muroObj.y1;
        const norm = Math.hypot(dx, dy) || len;
        const ux = dx / norm;
        const uy = dy / norm;

        const x1 = muroObj.x1 + ux * off;
        const y1 = muroObj.y1 + uy * off;
        const x2 = muroObj.x1 + ux * (off + anchoAb);
        const y2 = muroObj.y1 + uy * (off + anchoAb);
        const distIzqAb = off;

        const esVentana = ab.tipo === 'VENTANA' || ab.tipo === 'VENTANUCO';
        const esPuertaDoble = ab.tipo === 'PUERTA_DOBLE';
        const zDefault = ab.tipo === 'VENTANUCO'
            ? Math.min(1.60, H * 0.60)
            : Math.min(0.90, H * 0.35);
        const zBaseRaw = esVentana
            ? (typeof ab.z === 'number' && !Number.isNaN(ab.z) ? ab.z : zDefault)
            : 0;
        const zBase = Math.max(0, Math.min(Math.max(0, H - 0.30), zBaseRaw));
        const zTopDef = Math.min(2.05, H * 0.85);
        const zTop = esVentana
            ? Math.min(H, Math.max(zBase + 0.30, zTopDef))
            : Math.max(0.30, zTopDef);

        const etiqueta = esVentana
            ? (ab.tipo === 'VENTANUCO' ? 'VENTANUCO' : 'VENTANA')
            : (esPuertaDoble ? 'PUERTA DOBLE' : 'PUERTA');

        return {
            x1,
            y1,
            x2,
            y2,
            anchoAb,
            distIzqAb,
            zBase,
            zTop,
            esVentana,
            esPuertaDoble,
            etiqueta
        };
    }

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
        // z-index 10005 supera a .corp-bottom-nav (9999) de global.css
        modal.style.cssText = 'z-index: 10005; padding: 0; align-items: stretch; justify-content: center;';

        modal.innerHTML = `
            <div style="width: 100%; max-width: 860px; height: 100dvh; max-height: 100dvh; background: var(--bg-body, #18191A); color: var(--ngc-text-main, #E4E6EB); display: flex; flex-direction: column; overflow: hidden;">
                
                <!-- Cabecera -->
                <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: calc(12px + env(safe-area-inset-top)) 14px 12px 14px; background: var(--ngc-glass, #242526); border-bottom: 1px solid var(--ngc-privacy-border, #3E4042); flex-shrink: 0;">
                    <div style="min-width: 0; flex: 1;">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span style="background: rgba(35, 116, 225, 0.16); color: var(--ngc-neon, #2374E1); font-size: 0.68rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; text-transform: uppercase;">Modo Cliente</span>
                            <h3 id="vcTituloAmbiente" style="margin: 0; font-size: 0.98rem; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Vista del Proyecto</h3>
                        </div>
                        <small id="vcSubtituloCliente" style="color: var(--ngc-text-faded, #B0B3B8); font-size: 0.75rem; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">Presentación visual limpia sin códigos técnicos</small>
                    </div>
                    <button type="button" class="corp-btn-small danger" onclick="cerrarVistaCliente()" style="flex-shrink: 0;">
                        <i class="fa-solid fa-xmark"></i> Cerrar
                    </button>
                </div>

                <!-- Selector Principal de Vista (Cubo 3D vs Alzado de Pared) -->
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; padding: 10px 14px; background: var(--ngc-glass, #242526); border-bottom: 1px solid var(--ngc-privacy-border, #3E4042); flex-shrink: 0;">
                    <button type="button" id="vcTab3D" class="corp-btn-small primary-action" onclick="cambiarTabVistaCliente('3D')" style="justify-content: center; padding: 8px 10px; font-weight: 800;">
                        <i class="fa-solid fa-cube"></i> 3D Cubo Limpio
                    </button>
                    <button type="button" id="vcTabAlzado" class="corp-btn-small" onclick="cambiarTabVistaCliente('ALZADO')" style="justify-content: center; padding: 8px 10px; font-weight: 800;">
                        <i class="fa-solid fa-border-all"></i> Alzado de Pared
                    </button>
                </div>

                <!-- Barra Contextual de Controles -->
                <div id="vcBarraControles" style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 14px; background: var(--ngc-bg-input, #3A3B3C); border-bottom: 1px solid var(--ngc-privacy-border, #3E4042); flex-shrink: 0;"></div>

                <!-- Área Central Scrolleable -->
                <div style="flex: 1; overflow-y: auto; padding: 12px 14px; display: flex; flex-direction: column; gap: 12px; -webkit-overflow-scrolling: touch;">
                    
                    <!-- Lienzo SVG Limpio -->
                    <div id="vcLienzoWrapper" style="background: #ffffff; border: 1px solid var(--ngc-privacy-border, #3E4042); border-radius: 14px; padding: 6px; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);">
                        <div id="vcSvgContainer" style="width: 100%; overflow: hidden;"></div>
                    </div>

                    <!-- Resumen Amigable por Pared para el Cliente -->
                    <div id="vcResumenParedes" style="display: flex; flex-direction: column; gap: 8px;"></div>
                </div>

                <!-- Dock Inferior de Exportación 1-Toque -->
                <div style="display: grid; grid-template-columns: 1.35fr 1fr; gap: 8px; padding: 10px 14px calc(10px + env(safe-area-inset-bottom)) 14px; background: var(--ngc-glass, #242526); border-top: 1px solid var(--ngc-privacy-border, #3E4042); flex-shrink: 0;">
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
        const W = Number(estadoCroquis.ancho) || 0;
        const L = Number(estadoCroquis.largo) || 0;
        const H = Number(estadoCroquis.alto || 2.60);
        const esL = estadoCroquis.forma === 'L';
        const sup = typeof window.calcularSuperficieAmbiente === 'function'
            ? window.calcularSuperficieAmbiente(estadoCroquis)
            : W * L;
        const medidasTxt = esL
            ? `En L (${W.toFixed(2)} × ${L.toFixed(2)} m máx. • ${sup.toFixed(2).replace('.', ',')} m²)`
            : `${W.toFixed(2)} × ${L.toFixed(2)} m`;

        document.getElementById('vcTituloAmbiente').innerText = estadoCroquis.nombre || 'Ambiente';
        document.getElementById('vcSubtituloCliente').innerText = cli
            ? `Cliente: ${cli} • ${medidasTxt}`
            : `${medidasTxt} • Altura ${H.toFixed(2)} m`;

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

        if (typeof window.obtenerGeometriaPoligonoAmbiente === 'function') {
            try {
                const poly = window.obtenerGeometriaPoligonoAmbiente(estadoCroquis);
                const listaMuros = poly?.muros || poly?.paredes || poly?.segmentos;
                if (Array.isArray(listaMuros) && listaMuros.length >= 4) {
                    return listaMuros.map((m, i) => {
                        const x1 = Number(m.x1) || 0;
                        const y1 = Number(m.y1) || 0;
                        const x2 = Number(m.x2) || 0;
                        const y2 = Number(m.y2) || 0;
                        const id = m.id || m.pared || `MURO_${i + 1}`;
                        const longitud = Number(m.longitud ?? m.largo) || Math.hypot(x2 - x1, y2 - y1);
                        const dx = x2 - x1;
                        const dy = y2 - y1;
                        const esHoriz = Math.abs(dy) < 0.001;
                        const nx = typeof m.nx === 'number' ? m.nx : (esHoriz ? 0 : (dy > 0 ? -1 : 1));
                        const ny = typeof m.ny === 'number' ? m.ny : (esHoriz ? (dx > 0 ? 1 : -1) : 0);
                        return {
                            id,
                            nombre: m.etiqueta || m.nombre || id,
                            x1,
                            y1,
                            x2,
                            y2,
                            nx,
                            ny,
                            rot: typeof m.rot === 'number' ? m.rot : 0,
                            longitud
                        };
                    });
                }
            } catch (e) {
                console.warn('Fallback geometría rectangular en Vista Cliente:', e);
            }
        }

        return [
            { id: 'NORTE', nombre: 'Pared Superior (Norte)',  x1: 0, y1: 0, x2: W, y2: 0, nx: 0,  ny: 1,  rot: 0,   longitud: W },
            { id: 'ESTE',  nombre: 'Pared Derecha (Este)',    x1: W, y1: 0, x2: W, y2: L, nx: -1, ny: 0,  rot: 90,  longitud: L },
            { id: 'SUR',   nombre: 'Pared Inferior (Sur)',    x1: W, y1: L, x2: 0, y2: L, nx: 0,  ny: -1, rot: 180, longitud: W },
            { id: 'OESTE', nombre: 'Pared Izquierda (Oeste)', x1: 0, y1: L, x2: 0, y2: 0, nx: 1,  ny: 0,  rot: 270, longitud: L }
        ];
    }

        function obtenerVerticesPoligono() {
        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;

        if (typeof window.obtenerGeometriaPoligonoAmbiente === 'function') {
            try {
                const poly = window.obtenerGeometriaPoligonoAmbiente(estadoCroquis);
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
        const esTecho = el.muro === 'TECHO' || el.muro === 'LOSA / RECTA' || el.tipo === 'BOCA_TECHO' || el.tipo === 'CODO_CANERIA';
        const cotaZ = esTecho ? '' : formatearMetros(el.z ?? 0);

        if (compacta) {
            if (notaLimpia) return cotaZ ? `${notaLimpia} (${cotaZ})` : notaLimpia;
            return cotaZ ? `${base} ${cotaZ}` : base;
        }

        if (notaLimpia) {
            const yaIncluyeTipo = notaLimpia.toLowerCase().includes(base.split(' ')[0].toLowerCase());
            const titulo = yaIncluyeTipo ? notaLimpia : `${base} • ${notaLimpia}`;
            return cotaZ ? `${titulo} (${cotaZ})` : titulo;
        }

        return cotaZ ? `${base} (${cotaZ})` : base;
    }

    function calcularAnchoPildora(texto, fontSize = 8.2) {
        // Ancho holgado para Arial Bold en móvil y escritorio sin recortes
        return Math.max(78, Math.ceil(texto.length * (fontSize * 0.68) + 20));
    }

        function dividirTextoEnLineasEtiqueta(texto, maxChars = 20) {
        const limpio = String(texto || '').trim().replace(/\s+/g, ' ');
        if (!limpio) return ['Punto'];
        if (limpio.length <= maxChars) return [limpio];

        // 1. Si tiene separador " • ", dividir allí para mantener jerarquía visual
        if (limpio.includes(' • ')) {
            const partes = limpio.split(' • ').map(p => p.trim()).filter(Boolean);
            if (partes.length === 2) {
                const l1 = partes[0];
                const l2 = partes[1];
                if (l2.length <= maxChars + 8) {
                    return [l1, l2];
                }
                const subL2 = partirEnDosLineasPorPalabras(l2, maxChars + 2);
                return [l1, ...subL2].slice(0, 3);
            }
            return [partes[0], partes.slice(1).join(' • ')];
        }

        // 2. Si termina con altura entre paréntesis "(0,30 m)", evitar cortar el número o unidad
        const matchCota = limpio.match(/^(.*?)(\s*\([^)]+\))$/);
        if (matchCota) {
            const base = matchCota[1].trim();
            const cota = matchCota[2].trim();
            if (base && base.length <= maxChars + 6) {
                return [base, cota];
            }
            if (base) {
                const subBase = partirEnDosLineasPorPalabras(base, maxChars);
                if (subBase.length === 1) return [subBase[0], cota];
                return [subBase[0], `${subBase[1]} ${cota}`];
            }
        }

        return partirEnDosLineasPorPalabras(limpio, maxChars);
    }

    function partirEnDosLineasPorPalabras(texto, maxChars = 20) {
        const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
        if (palabras.length <= 1) return [texto];

        const ideal = Math.max(Math.ceil(texto.length / 2), Math.min(maxChars, texto.length - 4));
        let mejorIdx = 1;
        let mejorDiff = Infinity;
        let acc = '';

        for (let i = 0; i < palabras.length - 1; i++) {
            acc = acc ? `${acc} ${palabras[i]}` : palabras[i];
            const resto = palabras.slice(i + 1).join(' ');
            const diff = Math.abs(acc.length - resto.length) + (acc.length > maxChars + 4 ? 10 : 0);
            if (diff < mejorDiff && Math.abs(acc.length - ideal) < texto.length) {
                mejorDiff = diff;
                mejorIdx = i + 1;
            }
        }

        const l1 = palabras.slice(0, mejorIdx).join(' ');
        const l2 = palabras.slice(mejorIdx).join(' ');
        return l2 ? [l1, l2] : [l1];
    }

    function calcularDimensionesPildora(texto, fontSize = 8.2, maxChars = 20) {
        const lineas = dividirTextoEnLineasEtiqueta(texto, maxChars);
        let maxAnchoTxt = 0;

        lineas.forEach((lin, idx) => {
            const fs = idx === 0 ? fontSize : Math.max(6.8, fontSize - 0.8);
            const factor = idx === 0 ? 0.68 : 0.62;
            const anchoEst = lin.length * fs * factor;
            if (anchoEst > maxAnchoTxt) maxAnchoTxt = anchoEst;
        });

        const w = Math.max(64, Math.ceil(maxAnchoTxt + 18));
        const h = lineas.length === 1 ? 20 : (lineas.length === 2 ? 30 : 40);
        return { lineas, w, h };
    }

    function obtenerCajaObstaculoElemento(el, modo = '3D') {
        if (modo === '3D') {
            return { hw: 12.5, hh: 12.5 };
        }
        if (el.tipo === 'TABLERO') return { hw: 16.5, hh: 19.5 };
        if (el.tipo === 'APLIQUE' || el.tipo === 'ALIM_AMBIENTE') return { hw: 11.5, hh: 11.5 };
        if (el.tipo === 'TOMA_LLAVE_BANO') return { hw: 11.5, hh: 13.5 };
        return { hw: 9.5, hh: 13.5 };
    }

    function areaSolapamientoRects(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2) {
        const ox = Math.min(ax2, bx2) - Math.max(ax1, bx1);
        const oy = Math.min(ay2, by2) - Math.max(ay1, by1);
        if (ox <= 0 || oy <= 0) return 0;
        return ox * oy;
    }

    function segmentoCruzaRect(x1, y1, x2, y2, rx1, ry1, rx2, ry2) {
        const pasos = [0.2, 0.35, 0.5, 0.65, 0.8];
        for (let i = 0; i < pasos.length; i++) {
            const t = pasos[i];
            const px = x1 + (x2 - x1) * t;
            const py = y1 + (y2 - y1) * t;
            if (px >= rx1 && px <= rx2 && py >= ry1 && py <= ry2) {
                return true;
            }
        }
        return false;
    }

    function calcularAnclajeLeaderLine(ix, iy, hw, hh, lx, ly, lw, lh, gapIcono = 2.5, circular = false) {
        const dx = lx - ix;
        const dy = ly - iy;
        const dist = Math.hypot(dx, dy);
        if (dist < 1) return { visible: false, x1: ix, y1: iy, x2: lx, y2: ly };

        const ux = dx / dist;
        const uy = dy / dist;

        let tIcon = 0;
        if (circular) {
            tIcon = Math.max(hw, hh) + gapIcono;
        } else {
            const tx = Math.abs(ux) > 1e-6 ? (hw + gapIcono) / Math.abs(ux) : Infinity;
            const ty = Math.abs(uy) > 1e-6 ? (hh + gapIcono) / Math.abs(uy) : Infinity;
            tIcon = Math.min(tx, ty);
        }

        const pxW = lw / 2;
        const pxH = lh / 2;
        const txP = Math.abs(ux) > 1e-6 ? pxW / Math.abs(ux) : Infinity;
        const tyP = Math.abs(uy) > 1e-6 ? pxH / Math.abs(uy) : Infinity;
        const tPill = Math.min(txP, tyP);

        if (dist <= tIcon + tPill + 1.5) {
            return { visible: false, x1: ix, y1: iy, x2: lx, y2: ly };
        }

        return {
            visible: true,
            x1: ix + ux * tIcon,
            y1: iy + uy * tIcon,
            x2: lx - ux * tPill,
            y2: ly - uy * tPill
        };
    }

    function resolverLayoutEtiquetas(nodos, obstaculosElementos, obstaculosSuaves, bounds, opciones = {}) {
        const gapIconoMin = opciones.gapIconoMin ?? 14;
        const gapIconoHard = opciones.gapIconoHard ?? 10;
        const gapPildora = opciones.gapPildora ?? 6;
        const iteraciones = opciones.iteraciones ?? 34;

        if (!Array.isArray(nodos) || nodos.length === 0) return nodos;

        const obsMap = new Map(obstaculosElementos.map(o => [o.id, o]));
        const dirsBase = [
            [0, -1], [0, 1], [1, 0], [-1, 0],
            [1, -1], [-1, -1], [1, 1], [-1, 1],
            [0.5, -1], [-0.5, -1], [0.5, 1], [-0.5, 1],
            [1, -0.5], [-1, -0.5], [1, 0.5], [-1, 0.5]
        ];

        const clampearNodo = (n, x, y) => {
            const minX = bounds.minX + n.w / 2;
            const maxX = Math.max(minX, bounds.maxX - n.w / 2);
            const minY = bounds.minY + n.h / 2;
            const maxY = Math.max(minY, bounds.maxY - n.h / 2);
            return {
                lx: Math.max(minX, Math.min(maxX, x)),
                ly: Math.max(minY, Math.min(maxY, y))
            };
        };

        // Ubicar primero las etiquetas más grandes (más difíciles de encajar)
        const orden = nodos.map((_, idx) => idx).sort((a, b) => (nodos[b].w * nodos[b].h) - (nodos[a].w * nodos[a].h));
        const colocados = [];

        const evaluarCandidato = (n, cx, cy, idPropio) => {
            const x1 = cx - n.w / 2;
            const y1 = cy - n.h / 2;
            const x2 = cx + n.w / 2;
            const y2 = cy + n.h / 2;
            let costo = 0;

            for (let k = 0; k < obstaculosElementos.length; k++) {
                const ob = obstaculosElementos[k];
                const padOb = ob.id === idPropio ? gapIconoMin - 2 : gapIconoHard;
                const area = areaSolapamientoRects(
                    x1, y1, x2, y2,
                    ob.px - ob.hw - padOb, ob.py - ob.hh - padOb,
                    ob.px + ob.hw + padOb, ob.py + ob.hh + padOb
                );
                if (area > 0) costo += area * 800;

                if (ob.id !== idPropio && segmentoCruzaRect(n.px, n.py, cx, cy, ob.px - ob.hw - 2, ob.py - ob.hh - 2, ob.px + ob.hw + 2, ob.py + ob.hh + 2)) {
                    costo += 180;
                }
            }

            const halfGap = gapPildora / 2;
            for (let k = 0; k < colocados.length; k++) {
                const other = colocados[k];
                const area = areaSolapamientoRects(
                    x1 - halfGap, y1 - halfGap, x2 + halfGap, y2 + halfGap,
                    other.lx - other.w / 2 - halfGap, other.ly - other.h / 2 - halfGap,
                    other.lx + other.w / 2 + halfGap, other.ly + other.h / 2 + halfGap
                );
                if (area > 0) costo += area * 160;

                if (segmentoCruzaRect(n.px, n.py, cx, cy, other.lx - other.w / 2, other.ly - other.h / 2, other.lx + other.w / 2, other.ly + other.h / 2)) {
                    costo += 55;
                }
            }

            for (let k = 0; k < obstaculosSuaves.length; k++) {
                const os = obstaculosSuaves[k];
                const area = areaSolapamientoRects(x1, y1, x2, y2, os.x1, os.y1, os.x2, os.y2);
                if (area > 0) costo += area * 22;
            }

            const dx = cx - n.px;
            const dy = cy - n.py;
            const dist = Math.hypot(dx, dy);
            costo += dist * 0.24;

            const prefX = n.prefDx || 0;
            const prefY = n.prefDy || 0;
            const prefLen = Math.hypot(prefX, prefY);
            if (dist > 0.1 && prefLen > 0.1) {
                const cos = (dx * prefX + dy * prefY) / (dist * prefLen);
                costo += (1 - cos) * 18;
            }

            return costo;
        };

        // Fase 1: Selección greedy por anillos radiales
        const anillos = [gapIconoMin, gapIconoMin + 20, gapIconoMin + 44, gapIconoMin + 70];
        orden.forEach(idx => {
            const n = nodos[idx];
            const obPropio = obsMap.get(n.id) || { px: n.px, py: n.py, hw: 12, hh: 12 };
            let mejorCosto = Infinity;
            let mejorPos = clampearNodo(n, n.px, n.py - (obPropio.hh + n.h / 2 + gapIconoMin));

            for (let rIdx = 0; rIdx < anillos.length; rIdx++) {
                const extra = anillos[rIdx];
                const stepX = obPropio.hw + n.w / 2 + extra;
                const stepY = obPropio.hh + n.h / 2 + extra;

                for (let dIdx = 0; dIdx < dirsBase.length; dIdx++) {
                    const rawDx = dirsBase[dIdx][0];
                    const rawDy = dirsBase[dIdx][1];
                    const maxAbs = Math.max(Math.abs(rawDx), Math.abs(rawDy)) || 1;
                    const cand = clampearNodo(
                        n,
                        n.px + (rawDx / maxAbs) * stepX,
                        n.py + (rawDy / maxAbs) * stepY
                    );
                    const c = evaluarCandidato(n, cand.lx, cand.ly, n.id);
                    if (c < mejorCosto) {
                        mejorCosto = c;
                        mejorPos = cand;
                    }
                }
            }

            n.lx = mejorPos.lx;
            n.ly = mejorPos.ly;
            colocados.push(n);
        });

        // Fase 2: Relajación física 2D (píldora↔píldora y expulsión dura píldora↔ícono)
        for (let iter = 0; iter < iteraciones; iter++) {
            for (let i = 0; i < nodos.length; i++) {
                for (let j = i + 1; j < nodos.length; j++) {
                    const a = nodos[i];
                    const b = nodos[j];
                    const minDistX = (a.w + b.w) / 2 + gapPildora;
                    const minDistY = (a.h + b.h) / 2 + gapPildora;
                    const diffX = b.lx - a.lx;
                    const diffY = b.ly - a.ly;
                    const ovX = minDistX - Math.abs(diffX);
                    const ovY = minDistY - Math.abs(diffY);

                    if (ovX > 0 && ovY > 0) {
                        if (ovX < ovY) {
                            const dirX = Math.abs(diffX) < 0.01 ? (i % 2 === 0 ? 1 : -1) : Math.sign(diffX);
                            const push = ovX / 2 + 0.5;
                            a.lx -= dirX * push;
                            b.lx += dirX * push;
                        } else {
                            const dirY = Math.abs(diffY) < 0.01 ? (i % 2 === 0 ? 1 : -1) : Math.sign(diffY);
                            const push = ovY / 2 + 0.5;
                            a.ly -= dirY * push;
                            b.ly += dirY * push;
                        }
                    }
                }
            }

            for (let i = 0; i < nodos.length; i++) {
                const n = nodos[i];
                for (let k = 0; k < obstaculosElementos.length; k++) {
                    const ob = obstaculosElementos[k];
                    const minDistX = n.w / 2 + ob.hw + gapIconoHard;
                    const minDistY = n.h / 2 + ob.hh + gapIconoHard;
                    const diffX = n.lx - ob.px;
                    const diffY = n.ly - ob.py;
                    const ovX = minDistX - Math.abs(diffX);
                    const ovY = minDistY - Math.abs(diffY);

                    if (ovX > 0 && ovY > 0) {
                        if (ovX < ovY) {
                            const dirX = Math.abs(diffX) < 0.01 ? (n.prefDx ? Math.sign(n.prefDx) : 1) : Math.sign(diffX);
                            n.lx += dirX * (ovX + 1);
                        } else {
                            const dirY = Math.abs(diffY) < 0.01 ? (n.prefDy ? Math.sign(n.prefDy) : -1) : Math.sign(diffY);
                            n.ly += dirY * (ovY + 1);
                        }
                    }
                }
                const cl = clampearNodo(n, n.lx, n.ly);
                n.lx = cl.lx;
                n.ly = cl.ly;
            }
        }

        // Fase 3: Rescate final si algún ambiente muy denso dejó una píldora rozando un ícono
        nodos.forEach(n => {
            const sigueTocando = obstaculosElementos.some(ob =>
                areaSolapamientoRects(
                    n.lx - n.w / 2, n.ly - n.h / 2, n.lx + n.w / 2, n.ly + n.h / 2,
                    ob.px - ob.hw - 4, ob.py - ob.hh - 4, ob.px + ob.hw + 4, ob.py + ob.hh + 4
                ) > 0
            );
            if (!sigueTocando) return;

            const obPropio = obsMap.get(n.id) || { px: n.px, py: n.py, hw: 12, hh: 12 };
            let mejorCosto = Infinity;
            let mejorPos = { lx: n.lx, ly: n.ly };

            [gapIconoMin + 12, gapIconoMin + 34, gapIconoMin + 58, gapIconoMin + 84].forEach(extra => {
                const stepX = obPropio.hw + n.w / 2 + extra;
                const stepY = obPropio.hh + n.h / 2 + extra;
                dirsBase.forEach(([rawDx, rawDy]) => {
                    const maxAbs = Math.max(Math.abs(rawDx), Math.abs(rawDy)) || 1;
                    const cand = clampearNodo(n, n.px + (rawDx / maxAbs) * stepX, n.py + (rawDy / maxAbs) * stepY);
                    let c = 0;
                    obstaculosElementos.forEach(ob => {
                        c += areaSolapamientoRects(
                            cand.lx - n.w / 2, cand.ly - n.h / 2, cand.lx + n.w / 2, cand.ly + n.h / 2,
                            ob.px - ob.hw - 6, ob.py - ob.hh - 6, ob.px + ob.hw + 6, ob.py + ob.hh + 6
                        ) * 1000;
                    });
                    nodos.forEach(other => {
                        if (other === n) return;
                        c += areaSolapamientoRects(
                            cand.lx - n.w / 2 - 2, cand.ly - n.h / 2 - 2, cand.lx + n.w / 2 + 2, cand.ly + n.h / 2 + 2,
                            other.lx - other.w / 2 - 2, other.ly - other.h / 2 - 2, other.lx + other.w / 2 + 2, other.ly + other.h / 2 + 2
                        ) * 200;
                    });
                    c += Math.hypot(cand.lx - n.px, cand.ly - n.py) * 0.2;
                    if (c < mejorCosto) {
                        mejorCosto = c;
                        mejorPos = cand;
                    }
                });
            });

            n.lx = mejorPos.lx;
            n.ly = mejorPos.ly;
        });

        return nodos;
    }

    function renderizarPildoraSVG(nodo, colorBorde, fontSize = 8.2) {
        const x = nodo.lx - nodo.w / 2;
        const y = nodo.ly - nodo.h / 2;
        const lineas = Array.isArray(nodo.lineas) && nodo.lineas.length > 0 ? nodo.lineas : [nodo.texto];
        const fsSub = Math.max(6.8, fontSize - 0.8);

        let g = `<g>`;
        // Sombra vectorial pura (compatible con SVG -> Canvas PNG en iOS y Android)
        g += `<rect x="${(x + 1.2).toFixed(1)}" y="${(y + 1.6).toFixed(1)}" width="${nodo.w.toFixed(1)}" height="${nodo.h.toFixed(1)}" rx="6" fill="#0f172a" fill-opacity="0.09"/>`;
        g += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${nodo.w.toFixed(1)}" height="${nodo.h.toFixed(1)}" rx="6" fill="#ffffff" fill-opacity="0.98" stroke="${colorBorde}" stroke-width="1.35"/>`;

        if (lineas.length === 1) {
            g += `<text x="${nodo.lx.toFixed(1)}" y="${(nodo.ly + fontSize * 0.35).toFixed(1)}" fill="#0f172a" font-size="${fontSize}" font-weight="bold" text-anchor="middle">${escapeXml(lineas[0])}</text>`;
        } else if (lineas.length === 2) {
            g += `<text x="${nodo.lx.toFixed(1)}" text-anchor="middle">`;
            g += `<tspan x="${nodo.lx.toFixed(1)}" y="${(nodo.ly - 2.3).toFixed(1)}" fill="#0f172a" font-size="${fontSize}" font-weight="bold">${escapeXml(lineas[0])}</tspan>`;
            g += `<tspan x="${nodo.lx.toFixed(1)}" y="${(nodo.ly + 8.2).toFixed(1)}" fill="#334155" font-size="${fsSub.toFixed(1)}" font-weight="600">${escapeXml(lineas[1])}</tspan>`;
            g += `</text>`;
        } else {
            g += `<text x="${nodo.lx.toFixed(1)}" text-anchor="middle">`;
            g += `<tspan x="${nodo.lx.toFixed(1)}" y="${(nodo.ly - 7.0).toFixed(1)}" fill="#0f172a" font-size="${fontSize}" font-weight="bold">${escapeXml(lineas[0])}</tspan>`;
            g += `<tspan x="${nodo.lx.toFixed(1)}" y="${(nodo.ly + 3.0).toFixed(1)}" fill="#334155" font-size="${fsSub.toFixed(1)}" font-weight="600">${escapeXml(lineas[1])}</tspan>`;
            g += `<tspan x="${nodo.lx.toFixed(1)}" y="${(nodo.ly + 13.0).toFixed(1)}" fill="#475569" font-size="${fsSub.toFixed(1)}" font-weight="600">${escapeXml(lineas[2])}</tspan>`;
            g += `</text>`;
        }

        g += `</g>`;
        return g;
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
                        ${escapeXml(nombreCortoMuro(m))} ${cant > 0 ? `(${cant})` : ''}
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
        const vbW = 680;
        const vbH = 560;
        const padL = 82, padR = 82, padT = 62, padB = 64;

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

        const muros = obtenerMurosAmbiente();
        const murosMap = new Map(muros.map(m => [m.id, m]));
        const verts = obtenerVerticesPoligono();
        const pisoPts = verts.map(v => proj(v.x, v.y, 0));
        const techoPts = verts.map(v => proj(v.x, v.y, H));

        const obstaculosSuaves = [];

        let s = `<svg viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" style="width:100%; height:auto; display:block;">`;
        s += `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="#ffffff"/>`;

        // Piso del ambiente
        const polyPiso = pisoPts.map(p => `${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(' ');
        s += `<polygon points="${polyPiso}" fill="#f8fafc" stroke="#475569" stroke-width="1.8"/>`;

        // Grilla sutil cada 0,50 m recortada al polígono real
        const clipId = 'vcPisoClip';
        s += `<defs><clipPath id="${clipId}"><polygon points="${polyPiso}"/></clipPath></defs>`;
        s += `<g clip-path="url(#${clipId})">`;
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
        s += `</g>`;

        // Paredes del cubo 3D (ordenadas de fondo hacia adelante)
        const caras = [];
        for (let i = 0; i < verts.length; i++) {
            const j = (i + 1) % verts.length;
            const vA = verts[i];
            const vB = verts[j];
            const midY = (vA.y + vB.y) / 2;
            const esFrontal = Math.abs(vA.y - L) < 0.01 && Math.abs(vB.y - L) < 0.01;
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

        // Aberturas
        (estadoCroquis.aberturas || []).forEach(ab => {
            const muroObj = murosMap.get(ab.pared);
            const seg = obtenerSegmentoAbertura(ab, muroObj, H);
            if (!seg) return;

            const p1 = proj(seg.x1, seg.y1, seg.zBase);
            const p2 = proj(seg.x2, seg.y2, seg.zBase);
            const p3 = proj(seg.x2, seg.y2, seg.zTop);
            const p4 = proj(seg.x1, seg.y1, seg.zTop);

            const fillAb = seg.esVentana ? 'rgba(186, 230, 253, 0.85)' : '#ffffff';
            const strokeAb = seg.esVentana ? '#0284c7' : '#334155';
            s += `<polygon points="${p1.px.toFixed(1)},${p1.py.toFixed(1)} ${p2.px.toFixed(1)},${p2.py.toFixed(1)} ${p3.px.toFixed(1)},${p3.py.toFixed(1)} ${p4.px.toFixed(1)},${p4.py.toFixed(1)}" fill="${fillAb}" stroke="${strokeAb}" stroke-width="1.6"/>`;

            if (seg.esPuertaDoble) {
                const pmB = proj((seg.x1 + seg.x2) / 2, (seg.y1 + seg.y2) / 2, seg.zBase);
                const pmT = proj((seg.x1 + seg.x2) / 2, (seg.y1 + seg.y2) / 2, seg.zTop);
                s += `<line x1="${pmB.px.toFixed(1)}" y1="${pmB.py.toFixed(1)}" x2="${pmT.px.toFixed(1)}" y2="${pmT.py.toFixed(1)}" stroke="${strokeAb}" stroke-width="1.1"/>`;
            }

            const mx = (p1.px + p2.px + p3.px + p4.px) / 4;
            const my = (p1.py + p2.py + p3.py + p4.py) / 4;
            s += `<text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" fill="${strokeAb}" font-size="7.6" font-weight="bold" text-anchor="middle">${escapeXml(seg.etiqueta)}</text>`;

            // Proteger el texto central de VENTANA / PUERTA como obstáculo suave
            const halfWAb = Math.max(24, seg.etiqueta.length * 2.8);
            obstaculosSuaves.push({ x1: mx - halfWAb, y1: my - 9, x2: mx + halfWAb, y2: my + 8 });
        });

        // Etiquetas dinámicas de pared con longitud real
        muros.forEach(m => {
            const midX = (m.x1 + m.x2) / 2;
            const midY = (m.y1 + m.y2) / 2;
            const pMid = proj(midX, midY, H);
            const esHoriz = Math.abs(m.y2 - m.y1) < 0.001;
            const offPx = 16;
            const tx = Math.max(26, Math.min(vbW - 26, pMid.px - m.nx * offPx));
            const ty = Math.max(20, Math.min(vbH - 14, pMid.py - m.ny * offPx));
            const label = `${nombreCortoMuro(m).toUpperCase()} (${formatearMetros(m.longitud)})`;

            if (esHoriz) {
                s += `<text x="${tx.toFixed(1)}" y="${(ty + 3).toFixed(1)}" fill="#64748b" font-size="8.4" font-weight="bold" text-anchor="middle">${escapeXml(label)}</text>`;
                const hwT = Math.max(40, label.length * 2.6);
                obstaculosSuaves.push({ x1: tx - hwT, y1: ty - 8, x2: tx + hwT, y2: ty + 8 });
            } else {
                const ang = m.nx < 0 ? 90 : -90;
                s += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#64748b" font-size="8.4" font-weight="bold" text-anchor="middle" transform="rotate(${ang} ${tx.toFixed(1)} ${ty.toFixed(1)})">${escapeXml(label)}</text>`;
                const hhT = Math.max(40, label.length * 2.6);
                obstaculosSuaves.push({ x1: tx - 9, y1: ty - hhT, x2: tx + 9, y2: ty + hhT });
            }
        });

        // Preparar nodos, dimensiones multilínea y obstáculos reales de todos los puntos
        const elementos = estadoCroquis.elementos || [];
        const obstaculosElementos = [];
        const nodos = elementos.map((el, idx) => {
            const id = el.id || `vc_el_${idx}`;
            const pt = proj(el.x, el.y, el.z ?? 0);
            const texto = obtenerDescripcionHumana(el, etiquetasCompactas);
            const dim = calcularDimensionesPildora(texto, 8.2, 20);
            const caja = obtenerCajaObstaculoElemento(el, '3D');
            const muroEl = murosMap.get(el.muro);

            obstaculosElementos.push({ id, px: pt.px, py: pt.py, hw: caja.hw, hh: caja.hh });

            return {
                id,
                el,
                px: pt.px,
                py: pt.py,
                hw: caja.hw,
                hh: caja.hh,
                prefDx: muroEl ? muroEl.nx : 0,
                prefDy: muroEl ? muroEl.ny : -1,
                lx: pt.px,
                ly: pt.py,
                w: dim.w,
                h: dim.h,
                lineas: dim.lineas,
                texto
            };
        });

        resolverLayoutEtiquetas(
            nodos,
            obstaculosElementos,
            obstaculosSuaves,
            { minX: 10, maxX: vbW - 10, minY: 12, maxY: vbH - 12 },
            { gapIconoMin: 15, gapIconoHard: 11, gapPildora: 7, iteraciones: 36 }
        );

        // Capa 1: Guías verticales al piso
        nodos.forEach(n => {
            const el = n.el;
            const esEnLosa = el.muro === 'TECHO' || el.muro === 'LOSA / RECTA';
            if ((el.z ?? 0) > 0.05 && !esEnLosa) {
                const ptPiso = proj(el.x, el.y, 0);
                s += `<line x1="${n.px.toFixed(1)}" y1="${n.py.toFixed(1)}" x2="${ptPiso.px.toFixed(1)}" y2="${ptPiso.py.toFixed(1)}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="2,2"/>`;
                s += `<circle cx="${ptPiso.px.toFixed(1)}" cy="${ptPiso.py.toFixed(1)}" r="2" fill="#94a3b8"/>`;
            }
        });

        // Capa 2: Líneas guía limpias borde-a-borde (detrás de íconos y píldoras)
        nodos.forEach(n => {
            const color = colorPorTipoCliente(n.el.tipo);
            const anc = calcularAnclajeLeaderLine(n.px, n.py, n.hw, n.hh, n.lx, n.ly, n.w, n.h, 2.5, true);
            if (anc.visible) {
                s += `<line x1="${anc.x1.toFixed(1)}" y1="${anc.y1.toFixed(1)}" x2="${anc.x2.toFixed(1)}" y2="${anc.y2.toFixed(1)}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-opacity="0.9"/>`;
                s += `<line x1="${anc.x1.toFixed(1)}" y1="${anc.y1.toFixed(1)}" x2="${anc.x2.toFixed(1)}" y2="${anc.y2.toFixed(1)}" stroke="${color}" stroke-width="1.2" stroke-linecap="round"/>`;
            }
        });

        // Capa 3: Íconos de puntos (siempre 100 % visibles)
        nodos.forEach(n => {
            s += dibujarIconoCliente3D(n.el, n.px, n.py);
        });

        // Capa 4: Píldoras de etiqueta
        nodos.forEach(n => {
            s += renderizarPildoraSVG(n, colorPorTipoCliente(n.el.tipo), 8.2);
        });

        s += `</svg>`;
        return s;
    }

    function colorPorTipoCliente(tipo) {
        if (tipo === 'BOCA_TECHO' || tipo === 'APLIQUE') return '#f59e0b';
        if (tipo === 'TOMA_LLAVE_BANO') return '#0ea5e9';
        if (tipo === 'CODO_CANERIA') return '#64748b';
        if (tipo === 'ALIM_AMBIENTE') return '#7c3aed';
        if (tipo.startsWith('LLAVE_')) return '#0284c7';
        if (tipo === 'TOMA_20A') return '#dc2626';
        if (tipo.startsWith('TOMA_')) return '#16a34a';
        return '#475569';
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
        } else if (el.tipo === 'TOMA_LLAVE_BANO') {
            g += `<rect x="-5.5" y="-4" width="4.5" height="8" rx="1" fill="#e0f2fe" stroke="${color}" stroke-width="1.2"/>`;
            g += `<circle cx="2.8" cy="-1.5" r="1.1" fill="${color}"/>`;
            g += `<line x1="2.8" y1="1.2" x2="2.8" y2="4" stroke="${color}" stroke-width="1.3"/>`;
        } else if (el.tipo === 'CODO_CANERIA') {
            g += `<path d="M -4.5 4.5 L -4.5 -1 Q -4.5 -4.5 -1 -4.5 L 4.5 -4.5" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`;
        } else if (el.tipo === 'ALIM_AMBIENTE') {
            g += `<polygon points="-1,-6 3,-1 0.5,-1 1.5,6 -3,0.5 -0.5,0.5" fill="${color}"/>`;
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
        const muros = obtenerMurosAmbiente();
        const idx = muros.findIndex(m => m.id === muroId);
        if (idx !== -1) {
            const muroObj = muros[idx];
            const prevMuro = muros[(idx - 1 + muros.length) % muros.length];
            const nextMuro = muros[(idx + 1) % muros.length];
            const dx = muroObj.x2 - muroObj.x1;
            const dy = muroObj.y2 - muroObj.y1;
            const len = Math.max(0.01, muroObj.longitud || Math.hypot(dx, dy));
            const ux = dx / len;
            const uy = dy / len;
            const distIzq = Math.max(0, Math.min(len, (x - muroObj.x1) * ux + (y - muroObj.y1) * uy));
            return {
                distIzq,
                largoMuro: len,
                esqIzq: `Pared ${nombreCortoMuro(prevMuro)}`,
                esqDer: `Pared ${nombreCortoMuro(nextMuro)}`
            };
        }

        return { distIzq: Math.max(0, x), largoMuro: W, esqIzq: 'Izquierda', esqDer: 'Derecha' };
    }

        function generarSVGAlzadoPared(muroId, compacto = false) {
        const vbW = compacto ? 520 : 660;
        const vbH = compacto ? 370 : 460;
        const padL = compacto ? 56 : 70;
        const padR = compacto ? 38 : 54;
        const padT = compacto ? 54 : 66;
        const padB = compacto ? 58 : 70;

        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;
        const H = Number(estadoCroquis.alto) || 2.60;

        const muros = obtenerMurosAmbiente();
        const muroObj = muros.find(m => m.id === muroId) || null;
        const tituloPared = muroObj ? nombreCortoMuro(muroObj).toUpperCase() : String(muroId).toUpperCase();
        const infoMuro = calcularCoordenadaHorizontalEnMuro(muroId, 0, 0, W, L);
        const largoMuro = Math.max(0.5, infoMuro.largoMuro);

        const dispW = vbW - padL - padR;
        const dispH = vbH - padT - padB;
        const scale = Math.min(dispW / largoMuro, dispH / H);
        const wallW = largoMuro * scale;
        const wallH = H * scale;
        const ox = padL + (dispW - wallW) / 2;
        const oy = padT + (dispH - wallH) / 2;
        const topPiso = oy + wallH - 1.75;

        const toPxX = d => ox + Math.max(0, Math.min(largoMuro, d)) * scale;
        const toPxY = z => oy + wallH - Math.max(0, Math.min(H, z)) * scale;

        const obstaculosSuaves = [];

        let s = `<svg viewBox="0 0 ${vbW} ${vbH}" width="${vbW}" height="${vbH}" xmlns="http://www.w3.org/2000/svg" font-family="Arial, Helvetica, sans-serif" style="width:100%; height:auto; display:block;">`;
        s += `<rect x="0" y="0" width="${vbW}" height="${vbH}" fill="#ffffff"/>`;

        s += `<text x="${vbW / 2}" y="21" fill="#0f172a" font-size="${compacto ? 11 : 12.5}" font-weight="bold" text-anchor="middle">VISTA DE FRENTE: PARED ${escapeXml(tituloPared)} (${formatearMetros(largoMuro)} × ${formatearMetros(H)})</text>`;
        s += `<text x="${ox}" y="${oy - 8}" fill="#64748b" font-size="8.5" font-weight="bold">← ${escapeXml(infoMuro.esqIzq)}</text>`;
        s += `<text x="${ox + wallW}" y="${oy - 8}" fill="#64748b" font-size="8.5" font-weight="bold" text-anchor="end">${escapeXml(infoMuro.esqDer)} →</text>`;

        // Pared y grilla
        s += `<rect x="${ox}" y="${oy}" width="${wallW}" height="${wallH}" fill="#f8fafc" stroke="#1e293b" stroke-width="2.6"/>`;

        for (let gz = 0.5; gz < H; gz += 0.5) {
            const py = toPxY(gz);
            s += `<line x1="${ox}" y1="${py.toFixed(1)}" x2="${(ox + wallW).toFixed(1)}" y2="${py.toFixed(1)}" stroke="#e2e8f0" stroke-width="1"/>`;
            s += `<text x="${ox - 6}" y="${(py + 3).toFixed(1)}" fill="#64748b" font-size="8" text-anchor="end">${gz.toFixed(2).replace('.', ',')}m</text>`;
        }

        s += `<text x="${ox - 6}" y="${oy + 4}" fill="#0f172a" font-size="8.5" font-weight="bold" text-anchor="end">${formatearMetros(H)}</text>`;
        s += `<text x="${ox - 6}" y="${oy + wallH}" fill="#0f172a" font-size="8.5" font-weight="bold" text-anchor="end">0,00m</text>`;
        s += `<line x1="${ox - 14}" y1="${oy + wallH}" x2="${ox + wallW + 14}" y2="${oy + wallH}" stroke="#0f172a" stroke-width="3.5"/>`;

        // Aberturas
        const aberturasMuro = (estadoCroquis.aberturas || []).filter(ab => ab.pared === muroId);
        aberturasMuro.forEach(ab => {
            const seg = obtenerSegmentoAbertura(ab, muroObj, H);
            if (!seg) return;

            const ax = toPxX(seg.distIzqAb);
            const aw = seg.anchoAb * scale;
            const ay = toPxY(seg.zTop);
            const ah = Math.max(2, (seg.zTop - seg.zBase) * scale);
            const labelAb = `${seg.etiqueta} (${formatearMetros(seg.anchoAb)})`;

            if (seg.esVentana) {
                s += `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${aw.toFixed(1)}" height="${ah.toFixed(1)}" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>`;
                s += `<line x1="${(ax + aw / 2).toFixed(1)}" y1="${ay.toFixed(1)}" x2="${(ax + aw / 2).toFixed(1)}" y2="${(ay + ah).toFixed(1)}" stroke="#0284c7" stroke-width="1.2"/>`;
                s += `<text x="${(ax + aw / 2).toFixed(1)}" y="${(ay + ah / 2 + 3).toFixed(1)}" fill="#0369a1" font-size="8" font-weight="bold" text-anchor="middle">${escapeXml(labelAb)}</text>`;
            } else {
                s += `<rect x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" width="${aw.toFixed(1)}" height="${ah.toFixed(1)}" fill="#ffffff" stroke="#334155" stroke-width="2"/>`;
                if (seg.esPuertaDoble) {
                    s += `<line x1="${(ax + aw / 2).toFixed(1)}" y1="${ay.toFixed(1)}" x2="${(ax + aw / 2).toFixed(1)}" y2="${(ay + ah).toFixed(1)}" stroke="#334155" stroke-width="1.4"/>`;
                    s += `<circle cx="${(ax + aw / 2 - 5).toFixed(1)}" cy="${(ay + ah * 0.52).toFixed(1)}" r="2.2" fill="#475569"/>`;
                    s += `<circle cx="${(ax + aw / 2 + 5).toFixed(1)}" cy="${(ay + ah * 0.52).toFixed(1)}" r="2.2" fill="#475569"/>`;
                } else {
                    s += `<circle cx="${(ax + aw - 8).toFixed(1)}" cy="${(ay + ah * 0.52).toFixed(1)}" r="2.5" fill="#475569"/>`;
                }
                s += `<text x="${(ax + aw / 2).toFixed(1)}" y="${(ay + ah / 2 + 3).toFixed(1)}" fill="#334155" font-size="8" font-weight="bold" text-anchor="middle">${escapeXml(labelAb)}</text>`;
            }

            const halfWAb = Math.max(32, labelAb.length * 2.5);
            obstaculosSuaves.push({ x1: ax + aw / 2 - halfWAb, y1: ay + ah / 2 - 10, x2: ax + aw / 2 + halfWAb, y2: ay + ah / 2 + 10 });
        });

        // Línea de referencia mesada
        if (mostrarLineaMesada && H >= 1.10) {
            const yMesada = toPxY(0.90);
            s += `<line x1="${ox}" y1="${yMesada.toFixed(1)}" x2="${(ox + wallW).toFixed(1)}" y2="${yMesada.toFixed(1)}" stroke="#d97706" stroke-width="1.8" stroke-dasharray="6,4"/>`;
            s += `<rect x="${ox + 6}" y="${(yMesada - 13).toFixed(1)}" width="112" height="12" rx="3" fill="#fef3c7" stroke="#f59e0b" stroke-width="0.8"/>`;
            s += `<text x="${ox + 62}" y="${(yMesada - 4.5).toFixed(1)}" fill="#b45309" font-size="7.5" font-weight="bold" text-anchor="middle">Ref. Mesada (0,90 m)</text>`;
            obstaculosSuaves.push({ x1: ox + 4, y1: yMesada - 15, x2: ox + 120, y2: yMesada + 2 });
        }

        // Recolectar elementos de la pared ordenados de izquierda a derecha
        const elemsPared = (estadoCroquis.elementos || [])
            .filter(el => el.muro === muroId)
            .map((el, idx) => {
                const posH = calcularCoordenadaHorizontalEnMuro(muroId, el.x, el.y, W, L);
                return {
                    id: el.id || `alz_el_${idx}`,
                    el,
                    posH,
                    px: toPxX(posH.distIzq),
                    py: toPxY(el.z ?? 0),
                    caja: obtenerCajaObstaculoElemento(el, 'ALZADO'),
                    color: colorPorTipoCliente(el.tipo)
                };
            })
            .sort((a, b) => a.px - b.px);

        const obstaculosElementos = [];
        const nodos = [];
        const fontSize = compacto ? 7.6 : 8.2;

        // Capa 1: Cotas verticales Z y cotas horizontales en piso (sin pisar bastidores ni piso)
        let ultimoXFila0 = -999;
        elemsPared.forEach(item => {
            const { id, el, posH, px, py, caja, color } = item;
            const botBastidor = py + caja.hh;
            const espacioLibre = topPiso - botBastidor;

            if ((el.z ?? 0) > 0.05) {
                if (espacioLibre > 3) {
                    s += `<line x1="${px.toFixed(1)}" y1="${(botBastidor + 1).toFixed(1)}" x2="${px.toFixed(1)}" y2="${topPiso.toFixed(1)}" stroke="${color}" stroke-width="1.2" stroke-dasharray="3,2"/>`;
                }

                const zTxt = formatearMetros(el.z);
                if (espacioLibre >= 20) {
                    const midY = (botBastidor + topPiso) / 2;
                    s += `<rect x="${(px - 21).toFixed(1)}" y="${(midY - 6).toFixed(1)}" width="42" height="12" rx="3" fill="#ffffff" stroke="${color}" stroke-width="0.9"/>`;
                    s += `<text x="${px.toFixed(1)}" y="${(midY + 2.6).toFixed(1)}" fill="${color}" font-size="7.5" font-weight="bold" text-anchor="middle">${zTxt}</text>`;
                    obstaculosSuaves.push({ x1: px - 23, y1: midY - 8, x2: px + 23, y2: midY + 8 });
                } else {
                    const lado = (px + caja.hw + 50 < ox + wallW) ? 1 : -1;
                    const bx = px + lado * (caja.hw + 27);
                    const by = Math.min(topPiso - 7, Math.max(oy + 10, py + caja.hh - 6));
                    const edgeX = lado === 1 ? bx - 21 : bx + 21;
                    s += `<line x1="${(px + lado * (caja.hw + 1)).toFixed(1)}" y1="${by.toFixed(1)}" x2="${edgeX.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${color}" stroke-width="0.9" stroke-dasharray="2,2"/>`;
                    s += `<rect x="${(bx - 21).toFixed(1)}" y="${(by - 6).toFixed(1)}" width="42" height="12" rx="3" fill="#ffffff" stroke="${color}" stroke-width="0.9"/>`;
                    s += `<text x="${bx.toFixed(1)}" y="${(by + 2.6).toFixed(1)}" fill="${color}" font-size="7.5" font-weight="bold" text-anchor="middle">${zTxt}</text>`;
                    obstaculosSuaves.push({ x1: bx - 23, y1: by - 8, x2: bx + 23, y2: by + 8 });
                }
            }

            if (posH.distIzq > 0.08) {
                let fila = 0;
                if (px - ultimoXFila0 < 46) {
                    fila = 1;
                } else {
                    ultimoXFila0 = px;
                }
                const tickEnd = oy + wallH + (fila === 0 ? 6 : 18);
                const textY = oy + wallH + (fila === 0 ? 15 : 27);
                s += `<line x1="${px.toFixed(1)}" y1="${(oy + wallH + 1.5).toFixed(1)}" x2="${px.toFixed(1)}" y2="${tickEnd.toFixed(1)}" stroke="#64748b" stroke-width="1"/>`;
                s += `<text x="${px.toFixed(1)}" y="${textY.toFixed(1)}" fill="#334155" font-size="8" font-weight="bold" text-anchor="middle">${formatearMetros(posH.distIzq)}</text>`;
            }

            obstaculosElementos.push({ id, px, py, hw: caja.hw, hh: caja.hh });

            const desc = obtenerDescripcionHumana(el, true);
            const dim = calcularDimensionesPildora(desc, fontSize, 18);
            nodos.push({
                id,
                el,
                px,
                py,
                hw: caja.hw,
                hh: caja.hh,
                prefDx: 0,
                prefDy: -1,
                lx: px,
                ly: py,
                w: dim.w,
                h: dim.h,
                lineas: dim.lineas,
                texto: desc,
                color
            });
        });

        resolverLayoutEtiquetas(
            nodos,
            obstaculosElementos,
            obstaculosSuaves,
            { minX: 10, maxX: vbW - 10, minY: 36, maxY: topPiso - 4 },
            { gapIconoMin: 15, gapIconoHard: 11, gapPildora: 7, iteraciones: 36 }
        );

        // Capa 2: Líneas guía borde-a-borde (detrás de bastidores y píldoras)
        nodos.forEach(n => {
            const anc = calcularAnclajeLeaderLine(n.px, n.py, n.hw, n.hh, n.lx, n.ly, n.w, n.h, 2.5, false);
            if (anc.visible) {
                s += `<line x1="${anc.x1.toFixed(1)}" y1="${anc.y1.toFixed(1)}" x2="${anc.x2.toFixed(1)}" y2="${anc.y2.toFixed(1)}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-opacity="0.9"/>`;
                s += `<line x1="${anc.x1.toFixed(1)}" y1="${anc.y1.toFixed(1)}" x2="${anc.x2.toFixed(1)}" y2="${anc.y2.toFixed(1)}" stroke="${n.color}" stroke-width="1.2" stroke-linecap="round"/>`;
            }
        });

        // Capa 3: Bastidores frontales (siempre limpios y sin rayas encima)
        elemsPared.forEach(item => {
            s += dibujarBastidorFrontal(item.el, item.px, item.py);
        });

        // Capa 4: Píldoras de etiqueta
        nodos.forEach(n => {
            s += renderizarPildoraSVG(n, n.color, fontSize);
        });

        if (elemsPared.length === 0 && aberturasMuro.length === 0) {
            s += `<text x="${ox + wallW / 2}" y="${oy + wallH / 2}" fill="#94a3b8" font-size="10" font-weight="bold" text-anchor="middle">Pared libre sin cajas ni aberturas</text>`;
        }

        s += `<text x="${ox + wallW / 2}" y="${vbH - 10}" fill="#475569" font-size="8.4" font-weight="bold" text-anchor="middle">Distancia medida desde esquina izquierda (${escapeXml(infoMuro.esqIzq)}) • Ancho total ${formatearMetros(largoMuro)}</text>`;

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
        } else if (el.tipo === 'ALIM_AMBIENTE') {
            g += `<rect x="-10" y="-10" width="20" height="20" rx="4" fill="#f3e8ff" stroke="${color}" stroke-width="2"/>`;
            g += `<polygon points="-1,-6 3,-1 0.5,-1 1.5,6 -3,0.5 -0.5,0.5" fill="${color}"/>`;
        } else if (el.tipo === 'TOMA_LLAVE_BANO') {
            g += `<rect x="-10" y="-12" width="20" height="24" rx="2.5" fill="#ffffff" stroke="${color}" stroke-width="2"/>`;
            g += `<rect x="-6.5" y="-6" width="5" height="12" rx="1" fill="#e0f2fe" stroke="${color}" stroke-width="1"/>`;
            g += `<circle cx="3.5" cy="-2" r="2.2" fill="none" stroke="${color}" stroke-width="1.2"/>`;
            g += `<line x1="3.5" y1="2" x2="3.5" y2="5.5" stroke="${color}" stroke-width="1.2"/>`;
        } else {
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
            { id: 'TECHO', ids: ['TECHO', 'LOSA / RECTA'], titulo: 'Techo / Iluminación y Losa', icono: 'fa-lightbulb', color: '#f59e0b' },
            ...muros.map(m => ({ id: m.id, ids: [m.id], titulo: `Pared ${nombreCortoMuro(m)}`, icono: 'fa-border-all', color: 'var(--ngc-neon, #2374E1)' }))
        ];

        const W = Number(estadoCroquis.ancho) || 3.50;
        const L = Number(estadoCroquis.largo) || 3.20;

        const tarjetas = grupos.map(gr => {
            const lista = (estadoCroquis.elementos || []).filter(el => gr.ids.includes(el.muro));
            if (lista.length === 0) return '';

            const filas = lista.map(el => {
                const desc = obtenerDescripcionHumana(el, false);
                let ubicTxt = '';
                if (gr.id === 'TECHO') {
                    ubicTxt = `A ${formatearMetros(el.x)} de Oeste y ${formatearMetros(el.y)} de Norte`;
                } else {
                    const posH = calcularCoordenadaHorizontalEnMuro(gr.id, el.x, el.y, W, L);
                    ubicTxt = `A ${formatearMetros(posH.distIzq)} de ${posH.esqIzq} • Altura ${formatearMetros(el.z ?? 0)}`;
                }

                return `
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px dashed var(--ngc-privacy-border, #3E4042);">
                        <span style="font-size: 0.8rem; font-weight: 700; color: var(--ngc-text-main, #E4E6EB);">${escapeXml(desc)}</span>
                        <span style="font-size: 0.72rem; color: var(--ngc-text-faded, #B0B3B8); text-align: right;">${escapeXml(ubicTxt)}</span>
                    </div>
                `;
            }).join('');

            return `
                <div style="background: var(--ngc-glass, #242526); border: 1px solid var(--ngc-privacy-border, #3E4042); border-radius: 12px; padding: 10px 12px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                        <span style="font-size: 0.82rem; font-weight: 800; color: ${gr.color};">
                            <i class="fa-solid ${gr.icono}"></i> ${escapeXml(gr.titulo)}
                        </span>
                        <span style="font-size: 0.7rem; font-weight: 700; color: var(--ngc-text-faded, #B0B3B8);">${lista.length} punto(s)</span>
                    </div>
                    ${filas}
                </div>
            `;
        }).filter(Boolean).join('');

        return tarjetas || `<div style="text-align: center; padding: 12px; font-size: 0.8rem; color: var(--ngc-text-faded, #B0B3B8);">Agregá bocas, llaves o tomas en el croquis para ver el detalle por pared.</div>`;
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

            let svgExport = '';
            let outW = 1360;
            let outH = 1120;

            if (tabVistaCliente === '3D') {
                svgExport = generarSVG3DCliente();
                outW = 1360;
                outH = 1120;
            } else if (!esAlzadoTodas) {
                svgExport = generarSVGAlzadoPared(muroAlzadoActivo, false);
                outW = 1320;
                outH = 920;
            } else {
                const cols = 2;
                const rows = Math.ceil(muros.length / cols);
                const cellW = 660;
                const cellH = 460;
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

            const headerH = 110;
            const canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH + headerH;
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width, headerH);

            const empresa = (localStorage.getItem('villaser_conf_nombre') || 'PROYECTO ELÉCTRICO').toUpperCase();
            const cliente = (document.getElementById('cliNombre')?.value || '').trim();
            const ambiente = estadoCroquis.nombre || 'Ambiente';
            const muroObjSub = muros.find(m => m.id === muroAlzadoActivo);
            const subVista = tabVistaCliente === '3D'
                ? 'Vista 3D de Ubicación de Bocas, Llaves y Tomas'
                : (muroAlzadoActivo === 'TODAS'
                    ? 'Alzado Frontal de Todas las Paredes'
                    : `Alzado Frontal — Pared ${muroObjSub ? nombreCortoMuro(muroObjSub) : muroAlzadoActivo}`);

            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 20px Arial, Helvetica, sans-serif';
            ctx.fillText(empresa, 36, 40);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 26px Arial, Helvetica, sans-serif';
            ctx.fillText(`${ambiente}${cliente ? ' • Cliente: ' + cliente : ''}`, 36, 74);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = '18px Arial, Helvetica, sans-serif';
            ctx.fillText(subVista, 36, 98);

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
 
