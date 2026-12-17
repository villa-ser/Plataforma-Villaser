/* ==========================================================================
   VILLASER GESTIÓN - MOTOR CAD ELÉCTRICO (ETAPA 2: SIMBOLOGÍA IRAM + 2.5D)
   - Inyección automática del selector de etapa (Arq / Eléc) y cinta IRAM
   - Navegación horizontal con flechas adaptativas y rueda del mouse
   - Imán a doble cara de muro con orientación automática hacia el ambiente
   - Captura magnética por proximidad para trazado ágil de cañerías
   - Trazado de cañerías por circuito con carriles paralelos (Techo / Pared / Contrapiso)
   - Etiquetas arrastrables libremente para cañerías y bocas eléctricas
   - Cómputo 2.5D (AEA 90364) + Puente bidireccional con Potencia y Materiales
   ========================================================================== */

const CATALOGO_ELEM_IRAM = {
    BOCA_TECHO: { prefijo: 'B',  nombre: 'Boca de Centro (Techo)',      zDefault: 2.60, enPared: false, circDefault: 'C1' },
    APLIQUE:    { prefijo: 'AP', nombre: 'Aplique de Pared',            zDefault: 2.10, enPared: true,  circDefault: 'C1' },
    LLAVE_1P:   { prefijo: 'LL', nombre: 'Llave 1 Punto',               zDefault: 1.10, enPared: true,  circDefault: 'C1' },
    LLAVE_2P:   { prefijo: 'LL', nombre: 'Llave 2 Puntos',              zDefault: 1.10, enPared: true,  circDefault: 'C1' },
    LLAVE_3P:   { prefijo: 'LL', nombre: 'Llave 3 Puntos',              zDefault: 1.10, enPared: true,  circDefault: 'C1' },
    LLAVE_COMB: { prefijo: 'LC', nombre: 'Llave Combinación',           zDefault: 1.10, enPared: true,  circDefault: 'C1' },
    TOMA_10A:   { prefijo: 'T',  nombre: 'Tomacorriente Simple 10A',    zDefault: 0.30, enPared: true,  circDefault: 'C2' },
    TOMA_DOBLE: { prefijo: 'T',  nombre: 'Tomacorriente Doble 2×10A',   zDefault: 0.30, enPared: true,  circDefault: 'C2' },
    TOMA_20A:   { prefijo: 'TE', nombre: 'Tomacorriente Especial 20A',  zDefault: 1.10, enPared: true,  circDefault: 'C3' },
    TABLERO:    { prefijo: 'TS', nombre: 'Tablero Seccional / Principal', zDefault: 1.60, enPared: true, circDefault: 'C1' },
    CAJA_PASO:  { prefijo: 'CP', nombre: 'Caja de Paso / Derivación',   zDefault: 2.40, enPared: true,  circDefault: 'C1' }
};

const elecUI = {
    etapaActiva: 'ARQ', // 'ARQ' | 'ELEC'
    herramienta: null,  // 'ELEC_BOCA_TECHO' | 'ELEC_TOMA_10A' | ... | 'ELEC_TRAMO'
    circuitoActivo: 'C1',
    recorridoActivo: 'TECHO', // 'TECHO' | 'PARED' | 'CONTRAPISO'
    canoDiamActivo: '3/4" (Ø 20mm)',
    desperdicioPct: 10,
    capaVisible: true,
    origenTramoId: null,
    snapMuroActual: null,
    arrastrandoElemId: null,
    proyectosPotenciaCache: []
};

// ==========================================================================
// 1. INICIALIZACIÓN, INYECCIÓN DE BARRA Y SINCRONIZACIÓN DE CAPAS SVG
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    inyectarCapasSvgElectricas();
    inyectarInterfazElectrica();
    inicializarEventosLienzoElectrico();
    verificarRetornoMaterialesPlano();
    actualizarSelectCircuitosUI();
    actualizarBadgeBotonComputo();
    if (typeof renderizarTodoPlano === 'function') {
        renderizarTodoPlano();
    }
});

function inyectarCapasSvgElectricas() {
    const vp = document.getElementById('viewportTransformGroup');
    if (!vp) return;
    const handles = document.getElementById('layerHandles');

    if (!document.getElementById('layerTramosElectricos')) {
        const gTr = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gTr.setAttribute('id', 'layerTramosElectricos');
        if (handles) vp.insertBefore(gTr, handles);
        else vp.appendChild(gTr);
    }

    if (!document.getElementById('layerElementosElectricos')) {
        const gEl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gEl.setAttribute('id', 'layerElementosElectricos');
        if (handles) vp.insertBefore(gEl, handles);
        else vp.appendChild(gEl);
    }
}

function inyectarInterfazElectrica() {
    const ribbon = document.querySelector('.cad-ribbon');
    const ribArq = document.querySelector('.cad-tools-bar');
    if (!ribbon || !ribArq) return;

    if (!ribArq.id) {
        ribArq.id = 'ribbonArquitectura';
    }

    if (!document.getElementById('elecRibbonScrollStyles')) {
        const st = document.createElement('style');
        st.id = 'elecRibbonScrollStyles';
        st.textContent = `
            #ribbonElectricidadScroll::-webkit-scrollbar {
                display: none;
            }
            .elec-scroll-arrow {
                display: none;
                align-items: center;
                justify-content: center;
                width: 24px;
                min-width: 24px;
                height: 30px;
                padding: 0;
                border-radius: 6px;
                border: 1px solid var(--ngc-privacy-border);
                background: var(--ngc-bg-input);
                color: var(--ngc-neon);
                cursor: pointer;
                flex-shrink: 0;
                transition: opacity 0.15s ease, background 0.15s ease;
            }
            .elec-scroll-arrow:hover:not(:disabled) {
                background: rgba(var(--ngc-neon-rgb, 37, 99, 235), 0.16);
            }
            .elec-scroll-arrow:disabled {
                opacity: 0.32;
                cursor: default;
            }
        `;
        document.head.appendChild(st);
    }

    // 1. Selector de Etapa (Arquitectura / Electricidad) en la barra superior
    if (!document.getElementById('elecStageSwitcher')) {
        const switcher = document.createElement('div');
        switcher.id = 'elecStageSwitcher';
        switcher.style.cssText = 'display:inline-flex; align-items:center; gap:3px; background:var(--ngc-bg-input); padding:3px; border-radius:8px; border:1px solid var(--ngc-privacy-border); flex-shrink:0;';
        switcher.innerHTML = `
            <button type="button" id="btnEtapaArq" class="cad-mod-btn active" onclick="cambiarEtapaPlano('ARQ')" title="Etapa 1: Muros, Ambientes y Aberturas">
                <i class="fa-solid fa-compass-drafting"></i> Arq.
            </button>
            <button type="button" id="btnEtapaElec" class="cad-mod-btn" onclick="cambiarEtapaPlano('ELEC')" title="Etapa 2: Símbolos IRAM, Cañerías y Cómputo 2.5D">
                <i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> Eléc.
            </button>
        `;
        ribbon.insertBefore(switcher, ribArq);
    }

    // 2. Cinta de Herramientas Eléctricas con flechas laterales adaptativas
    if (!document.getElementById('ribbonElectricidad')) {
        const ribElec = document.createElement('div');
        ribElec.id = 'ribbonElectricidad';
        ribElec.className = 'cad-ribbon-group cad-tools-bar oculto';
        ribElec.style.cssText = 'display:flex; align-items:center; gap:4px; flex:1; min-width:0;';
        ribElec.innerHTML = `
            <button type="button" id="btnElecScrollLeft" class="elec-scroll-arrow" onclick="desplazarCintaElectrica(-1)" title="Ver herramientas anteriores">
                <i class="fa-solid fa-chevron-left"></i>
            </button>

            <div id="ribbonElectricidadScroll" style="display:flex; align-items:center; gap:5px; overflow-x:auto; scrollbar-width:none; -ms-overflow-style:none; scroll-behavior:smooth; flex:1; min-width:0;">
                <button type="button" id="tool-ELEC-SELECT" class="cad-tool-btn active" onclick="seleccionarHerramientaElectrica('SELECCIONAR')" title="Seleccionar y mover símbolos o etiquetas">
                    <i class="fa-solid fa-arrow-pointer"></i>
                    <span>Sel.</span>
                </button>
                <button type="button" id="tool-ELEC_BOCA_TECHO" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_BOCA_TECHO')" title="Boca de Centro (Techo)">
                    <i class="fa-regular fa-lightbulb"></i>
                    <span>Boca</span>
                </button>
                <button type="button" id="tool-ELEC_APLIQUE" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_APLIQUE')" title="Aplique de Pared">
                    <i class="fa-solid fa-sun"></i>
                    <span>Aplique</span>
                </button>
                <button type="button" id="tool-ELEC_LLAVE_1P" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_1P')" title="Llave 1 Punto">
                    <i class="fa-solid fa-toggle-on"></i>
                    <span>Llave 1P</span>
                </button>
                <button type="button" id="tool-ELEC_LLAVE_2P" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_2P')" title="Llave 2 Puntos">
                    <i class="fa-solid fa-toggle-off"></i>
                    <span>Llave 2P</span>
                </button>
                <button type="button" id="tool-ELEC_LLAVE_3P" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_3P')" title="Llave 3 Puntos">
                    <i class="fa-solid fa-sliders"></i>
                    <span>Llave 3P</span>
                </button>
                <button type="button" id="tool-ELEC_LLAVE_COMB" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_COMB')" title="Llave Combinación">
                    <i class="fa-solid fa-shuffle"></i>
                    <span>Comb.</span>
                </button>
                <button type="button" id="tool-ELEC_TOMA_10A" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_10A')" title="Tomacorriente Simple 10A">
                    <i class="fa-solid fa-plug"></i>
                    <span>Toma 10A</span>
                </button>
                <button type="button" id="tool-ELEC_TOMA_DOBLE" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_DOBLE')" title="Tomacorriente Doble 2×10A">
                    <i class="fa-solid fa-plug-circle-plus"></i>
                    <span>Toma 2×</span>
                </button>
                <button type="button" id="tool-ELEC_TOMA_20A" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_20A')" title="Tomacorriente Especial 20A">
                    <i class="fa-solid fa-plug-circle-bolt"></i>
                    <span>Toma 20A</span>
                </button>
                <button type="button" id="tool-ELEC_TABLERO" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TABLERO')" title="Tablero Seccional / Principal">
                    <i class="fa-solid fa-server"></i>
                    <span>Tablero</span>
                </button>
                <button type="button" id="tool-ELEC_CAJA_PASO" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_CAJA_PASO')" title="Caja de Paso / Derivación">
                    <i class="fa-regular fa-square-plus"></i>
                    <span>Caja</span>
                </button>

                <div class="cad-divider"></div>

                <button type="button" id="tool-ELEC_TRAMO" class="cad-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TRAMO')" title="Trazar Cañería entre dos bocas/cajas">
                    <i class="fa-solid fa-route" style="color:#10b981;"></i>
                    <span>Cañería</span>
                </button>

                <select id="selCircuitoElectricoActivo" class="cad-select-mini" style="width:auto; min-width:95px; height:30px;" onchange="cambiarCircuitoActivo(this.value)" title="Circuito activo"></select>

                <select id="selRecorridoElectricoActivo" class="cad-select-mini" style="width:auto; min-width:88px; height:30px;" onchange="cambiarRecorridoActivo(this.value)" title="Vía de canalización">
                    <option value="TECHO" selected>Por Techo</option>
                    <option value="PARED">Por Pared</option>
                    <option value="CONTRAPISO">Contrapiso</option>
                </select>

                <button type="button" class="corp-btn-small" onclick="abrirModalCircuitosPlano()" title="Gestionar circuitos e importar desde Potencia">
                    <i class="fa-solid fa-diagram-project"></i> Circuitos
                </button>
                <button type="button" id="btnAbrirComputoPlano" class="corp-btn-small primary-action" onclick="abrirModalComputoElectrico()" title="Ver cómputo de materiales 2.5D">
                    <i class="fa-solid fa-calculator"></i> Cómputo 2.5D (0)
                </button>
            </div>

            <button type="button" id="btnElecScrollRight" class="elec-scroll-arrow" onclick="desplazarCintaElectrica(1)" title="Ver más herramientas eléctricas">
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        `;
        ribArq.insertAdjacentElement('afterend', ribElec);

        const scrollBox = document.getElementById('ribbonElectricidadScroll');
        if (scrollBox) {
            scrollBox.addEventListener('scroll', actualizarFlechasCintaElectrica);
            scrollBox.addEventListener('wheel', (e) => {
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.preventDefault();
                    scrollBox.scrollLeft += e.deltaY;
                }
            }, { passive: false });
        }
        window.addEventListener('resize', actualizarFlechasCintaElectrica);
    }
}

function desplazarCintaElectrica(direccion) {
    const scrollBox = document.getElementById('ribbonElectricidadScroll');
    if (!scrollBox) return;
    const paso = Math.max(180, Math.floor(scrollBox.clientWidth * 0.65));
    scrollBox.scrollBy({ left: direccion * paso, behavior: 'smooth' });
}

function actualizarFlechasCintaElectrica() {
    const ribElec = document.getElementById('ribbonElectricidad');
    const scrollBox = document.getElementById('ribbonElectricidadScroll');
    const btnLeft = document.getElementById('btnElecScrollLeft');
    const btnRight = document.getElementById('btnElecScrollRight');
    if (!ribElec || !scrollBox || !btnLeft || !btnRight) return;

    if (ribElec.classList.contains('oculto')) {
        btnLeft.style.display = 'none';
        btnRight.style.display = 'none';
        return;
    }

    const hayDesborde = scrollBox.scrollWidth > scrollBox.clientWidth + 2;
    if (!hayDesborde) {
        btnLeft.style.display = 'none';
        btnRight.style.display = 'none';
        return;
    }

    btnLeft.style.display = 'inline-flex';
    btnRight.style.display = 'inline-flex';
    btnLeft.disabled = scrollBox.scrollLeft <= 2;
    btnRight.disabled = (scrollBox.scrollLeft + scrollBox.clientWidth) >= (scrollBox.scrollWidth - 2);
}

function cambiarEtapaPlano(etapa) {
    if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    elecUI.etapaActiva = etapa;
    elecUI.herramienta = null;
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;

    const btnArq = document.getElementById('btnEtapaArq');
    const btnElec = document.getElementById('btnEtapaElec');
    const ribArq = document.getElementById('ribbonArquitectura');
    const ribElec = document.getElementById('ribbonElectricidad');

    if (btnArq) btnArq.classList.toggle('active', etapa === 'ARQ');
    if (btnElec) btnElec.classList.toggle('active', etapa === 'ELEC');
    if (ribArq) ribArq.classList.toggle('oculto', etapa !== 'ARQ');
    if (ribElec) ribElec.classList.toggle('oculto', etapa !== 'ELEC');

    if (etapa === 'ELEC') {
        cadUI.herramienta = 'SELECCIONAR';
        document.querySelectorAll('.cad-tool-btn, .elec-tool-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('tool-ELEC-SELECT')?.classList.add('active');
        actualizarSelectCircuitosUI();
        actualizarBadgeBotonComputo();
        requestAnimationFrame(actualizarFlechasCintaElectrica);
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) {
            hud.innerHTML = `<i class="fa-solid fa-bolt"></i> Etapa Eléctrica: Elegí un símbolo IRAM (se acopla a la cara del muro) o trazá cañerías por circuito.`;
        }
    } else {
        if (typeof seleccionarHerramienta === 'function') {
            seleccionarHerramienta('SELECCIONAR');
        }
    }
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function seleccionarHerramientaElectrica(tool) {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    elecUI.etapaActiva = 'ELEC';
    elecUI.herramienta = tool;
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;

    if (tool === 'SELECCIONAR') {
        cadUI.herramienta = 'SELECCIONAR';
        elecUI.herramienta = null;
    } else {
        cadUI.herramienta = tool;
    }

    document.querySelectorAll('.cad-tool-btn, .elec-tool-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`tool-${tool}`) || document.getElementById('tool-ELEC-SELECT');
    if (btn) {
        btn.classList.add('active');
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
    requestAnimationFrame(actualizarFlechasCintaElectrica);

    const textos = {
        SELECCIONAR: 'Clic para seleccionar • Arrastrá símbolos o etiquetas libremente • Supr para borrar',
        ELEC_BOCA_TECHO: 'Hacé clic en el techo de cualquier ambiente para ubicar la Boca de Centro',
        ELEC_APLIQUE: 'Acercate a una cara de muro y hacé clic para fijar el Aplique',
        ELEC_LLAVE_1P: 'Acercate a la cara interior del muro (junto a puerta) para colocar Llave 1P',
        ELEC_LLAVE_2P: 'Acercate a la cara del muro para colocar Llave 2 Puntos',
        ELEC_LLAVE_3P: 'Acercate a la cara del muro para colocar Llave 3 Puntos',
        ELEC_LLAVE_COMB: 'Acercate a la cara del muro para colocar Llave Combinación',
        ELEC_TOMA_10A: 'Acercate a la cara del muro para colocar Tomacorriente Simple 10A',
        ELEC_TOMA_DOBLE: 'Acercate a la cara del muro para colocar Tomacorriente Doble 2×10A',
        ELEC_TOMA_20A: 'Acercate a la cara del muro para colocar Toma Especial 20A',
        ELEC_TABLERO: 'Acercate a un muro para ubicar el Tablero Seccional / Principal',
        ELEC_CAJA_PASO: 'Acercate a un muro para ubicar Caja de Paso / Derivación',
        ELEC_TRAMO: 'Paso 1: Hacé clic cerca de la boca, llave, toma o tablero de ORIGEN'
    };
    const hud = document.getElementById('hudAyudaHerramienta');
    if (hud) hud.innerHTML = `<i class="fa-solid fa-bolt"></i> ${textos[tool] || ''}`;

    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function cambiarCircuitoActivo(circId) {
    elecUI.circuitoActivo = circId || 'C1';
}

function cambiarRecorridoActivo(via) {
    elecUI.recorridoActivo = via || 'TECHO';
}

function actualizarSelectCircuitosUI() {
    const sel = document.getElementById('selCircuitoElectricoActivo');
    if (!sel) return;
    const prev = elecUI.circuitoActivo;
    sel.innerHTML = (estadoPlano.circuitos || []).map(c =>
        `<option value="${escapeXmlPlano(c.id)}" ${c.id === prev ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
    ).join('');
    if (!estadoPlano.circuitos.some(c => c.id === prev) && estadoPlano.circuitos.length > 0) {
        elecUI.circuitoActivo = estadoPlano.circuitos[0].id;
    }
    requestAnimationFrame(actualizarFlechasCintaElectrica);
}

// ==========================================================================
// 2. IMÁN A DOBLE CARA DE MURO Y DETECCIÓN DE AMBIENTE / EXTERIOR
// ==========================================================================
function buscarSnapMuroDobleCara(wx, wy) {
    const umbral = 0.42;
    let mejor = null;

    (estadoPlano.muros || []).forEach(m => {
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.25) return;

        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;

        const relX = wx - m.x1;
        const relY = wy - m.y1;
        const proj = relX * ux + relY * uy;
        const signedDist = relX * nx + relY * ny;
        const absDist = Math.abs(signedDist);

        if (absDist <= umbral && proj >= -0.05 && proj <= len + 0.05) {
            const distSobreMuro = Math.max(0.12, Math.min(len - 0.12, proj));
            const lado = signedDist >= 0 ? 1 : -1;
            const halfEsp = (m.espesor || 0.15) / 2;

            const snapX = m.x1 + ux * distSobreMuro + nx * halfEsp * lado;
            const snapY = m.y1 + uy * distSobreMuro + ny * halfEsp * lado;

            const outNx = nx * lado;
            const outNy = ny * lado;
            const rotacion = Number(((Math.atan2(outNy, outNx) * 180) / Math.PI - 90).toFixed(1));

            if (!mejor || absDist < mejor.dist) {
                mejor = {
                    muroId: m.id,
                    distSobreMuro: Number(distSobreMuro.toFixed(3)),
                    lado,
                    x: Number(snapX.toFixed(3)),
                    y: Number(snapY.toFixed(3)),
                    rotacion,
                    dist: absDist
                };
            }
        }
    });

    return mejor;
}

function buscarElementoElectricoCercano(wx, wy, radioMax = 0.40) {
    let mejor = null;
    let minDist = radioMax;

    (estadoPlano.elementosElectricos || []).forEach(el => {
        let d = Math.hypot(el.x - wx, el.y - wy);

        if (el.muroId) {
            const rad = ((el.rotacion || 0) * Math.PI) / 180;
            const visX = el.x + Math.cos(rad + Math.PI / 2) * 0.12;
            const visY = el.y + Math.sin(rad + Math.PI / 2) * 0.12;
            d = Math.min(d, Math.hypot(visX - wx, visY - wy));
        }

        if (d <= minDist) {
            minDist = d;
            mejor = el;
        }
    });

    return mejor;
}

function sincronizarElementosConMuros() {
    (estadoPlano.elementosElectricos || []).forEach(el => {
        if (!el.muroId) return;
        const m = estadoPlano.muros.find(w => w.id === el.muroId);
        if (!m) {
            el.muroId = null;
            return;
        }
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.15) return;

        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const lado = el.lado || 1;
        const halfEsp = (m.espesor || 0.15) / 2;
        const distClamped = Math.max(0.10, Math.min(len - 0.10, el.distSobreMuro || 0.20));

        el.distSobreMuro = Number(distClamped.toFixed(3));
        el.x = Number((m.x1 + ux * distClamped + nx * halfEsp * lado).toFixed(3));
        el.y = Number((m.y1 + uy * distClamped + ny * halfEsp * lado).toFixed(3));

        const outNx = nx * lado;
        const outNy = ny * lado;
        el.rotacion = Number(((Math.atan2(outNy, outNx) * 180) / Math.PI - 90).toFixed(1));
    });
}

function detectarAmbienteEnPunto(x, y) {
    const tol = 0.18;
    return (estadoPlano.ambientes || []).find(a =>
        x >= a.x - tol && x <= a.x + a.ancho + tol &&
        y >= a.y - tol && y <= a.y + a.largo + tol
    ) || null;
}

function detectarUbicacionTerreno(x, y) {
    const amb = detectarAmbienteEnPunto(x, y);
    if (amb) {
        const esExt = amb.zona === 'EXTERIOR';
        return {
            zona: esExt ? 'EXTERIOR' : 'INTERIOR',
            detalle: `${esExt ? 'Exterior' : 'Interior'} • ${amb.nombre}`
        };
    }
    if (estadoPlano.terreno?.activo) {
        const t = estadoPlano.terreno;
        const dentroLote = x >= t.x && x <= t.x + t.ancho && y >= t.y && y <= t.y + t.largo;
        if (dentroLote) {
            return { zona: 'EXTERIOR', detalle: 'Exterior • Patio / Terreno Libre' };
        }
    }
    return { zona: 'EXTERIOR', detalle: 'Exterior • Fuera de ambiente' };
}

function generarSiguienteTagElectrico(prefijo) {
    let n = 1;
    while ((estadoPlano.elementosElectricos || []).some(e => (e.tag || '').toUpperCase() === `${prefijo}${n}`)) {
        n++;
    }
    return `${prefijo}${n}`;
}

// ==========================================================================
// 3. EVENTOS EN LIENZO (COLOCACIÓN IRAM, ARRASTRE Y CONEXIÓN DE CAÑERÍAS)
// ==========================================================================
function inicializarEventosLienzoElectrico() {
    const wrap = document.getElementById('cadCanvasWrapper');
    if (!wrap) return;

    wrap.addEventListener('mousedown', (e) => {
        if ((typeof cadUI !== 'undefined' && cadUI.soloLectura) || e.button !== 0 || cadUI.espacioPresionado || cadUI.herramienta === 'PAN') return;

        const rect = wrap.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const mundoRaw = pantallaAMundo(sx, sy);
        const h = cadUI.herramienta;

        // 1. MODO SELECCIONAR: arrastrar cajas eléctricas (cede etiquetas a script.js)
        if (h === 'SELECCIONAR') {
            if (e.target.closest('[data-cad-label-tipo]')) return;

            const targetEl = e.target.closest('[data-cad-tipo]');
            if (!targetEl) return;

            const tipo = targetEl.getAttribute('data-cad-tipo');
            const id = targetEl.getAttribute('data-cad-id');

            if (tipo === 'ELEM_ELEC') {
                e.stopPropagation();
                cadUI.seleccion = { tipo: 'ELEM_ELEC', id };
                elecUI.arrastrandoElemId = id;
                guardarSnapshotUndo();
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            } else if (tipo === 'TRAMO_ELEC') {
                e.stopPropagation();
                cadUI.seleccion = { tipo: 'TRAMO_ELEC', id };
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            }
            return;
        }

        // 2. MODO TRAZAR CAÑERÍA ENTRE DOS BOCAS/CAJAS (CON DETECCIÓN MAGNÉTICA POR PROXIMIDAD)
        if (h === 'ELEC_TRAMO') {
            e.stopPropagation();
            const targetDom = e.target.closest('[data-cad-tipo="ELEM_ELEC"]');
            const elemCercano = targetDom
                ? (estadoPlano.elementosElectricos || []).find(x => x.id === targetDom.getAttribute('data-cad-id'))
                : buscarElementoElectricoCercano(mundoRaw.x, mundoRaw.y, 0.40);

            if (!elemCercano) {
                notificarCad('Trazado de Cañería', 'Hacé clic cerca de una boca, llave, toma o tablero.');
                return;
            }

            const elemId = elemCercano.id;
            if (!elecUI.origenTramoId) {
                elecUI.origenTramoId = elemId;
                cadUI.seleccion = { tipo: 'ELEM_ELEC', id: elemId };
                const hud = document.getElementById('hudAyudaHerramienta');
                if (hud) {
                    hud.innerHTML = `<i class="fa-solid fa-route"></i> Origen: <strong>[${escapeXmlPlano(elemCercano.tag)}]</strong>. Ahora hacé clic cerca de la boca/caja de DESTINO.`;
                }
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            } else if (elecUI.origenTramoId !== elemId) {
                crearTramoElectrico(elecUI.origenTramoId, elemId);
                elecUI.origenTramoId = elemId;
                const hud = document.getElementById('hudAyudaHerramienta');
                if (hud) {
                    hud.innerHTML = `<i class="fa-solid fa-route"></i> Tramo conectado • Nuevo origen: <strong>[${escapeXmlPlano(elemCercano.tag)}]</strong> (Esc para soltar).`;
                }
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            }
            return;
        }

        // 3. MODO INSERCIÓN DE SÍMBOLOS ELÉCTRICOS IRAM
        if (h && h.startsWith('ELEC_')) {
            e.stopPropagation();
            const tipoSym = h.replace('ELEC_', '');
            const meta = CATALOGO_ELEM_IRAM[tipoSym];
            if (!meta) return;

            let posX = Number(redondearPaso(mundoRaw.x, cadUI.pasoGrilla).toFixed(3));
            let posY = Number(redondearPaso(mundoRaw.y, cadUI.pasoGrilla).toFixed(3));
            let muroId = null;
            let distSobreMuro = 0;
            let lado = 1;
            let rotacion = 0;

            if (meta.enPared) {
                const snapM = buscarSnapMuroDobleCara(mundoRaw.x, mundoRaw.y);
                if (!snapM) {
                    notificarCad('Imán de Muro', 'Acercá el cursor a una cara de muro para apoyar este elemento.');
                    return;
                }
                posX = snapM.x;
                posY = snapM.y;
                muroId = snapM.muroId;
                distSobreMuro = snapM.distSobreMuro;
                lado = snapM.lado;
                rotacion = snapM.rotacion;
            }

            const amb = detectarAmbienteEnPunto(posX, posY);
            const zVal = tipoSym === 'BOCA_TECHO'
                ? (amb?.alto || estadoPlano.alturaLosaDefault || 2.60)
                : meta.zDefault;

            guardarSnapshotUndo();
            const nuevoElem = {
                id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
                tag: generarSiguienteTagElectrico(meta.prefijo),
                tipo: tipoSym,
                circuitoId: elecUI.circuitoActivo || meta.circDefault,
                x: posX,
                y: posY,
                z: Number(zVal.toFixed(2)),
                muroId,
                distSobreMuro,
                lado,
                rotacion,
                letraEncendido: '',
                labelOffsetX: 0,
                labelOffsetY: 0
            };

            estadoPlano.elementosElectricos.push(nuevoElem);
            cadUI.seleccion = { tipo: 'ELEM_ELEC', id: nuevoElem.id };
            marcarComputoDesactualizado();
            guardarEstadoLocalPlano();
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        }
    }, true);

    window.addEventListener('mousemove', (e) => {
       if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
        const rect = wrap.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const mundoRaw = pantallaAMundo(sx, sy);

        if (elecUI.arrastrandoElemId) {
            const el = estadoPlano.elementosElectricos.find(x => x.id === elecUI.arrastrandoElemId);
            if (el) {
                const meta = CATALOGO_ELEM_IRAM[el.tipo];
                if (meta && meta.enPared) {
                    const snapM = buscarSnapMuroDobleCara(mundoRaw.x, mundoRaw.y);
                    if (snapM) {
                        el.x = snapM.x;
                        el.y = snapM.y;
                        el.muroId = snapM.muroId;
                        el.distSobreMuro = snapM.distSobreMuro;
                        el.lado = snapM.lado;
                        el.rotacion = snapM.rotacion;
                    }
                } else {
                    el.x = Number(redondearPaso(mundoRaw.x, cadUI.pasoGrilla).toFixed(3));
                    el.y = Number(redondearPaso(mundoRaw.y, cadUI.pasoGrilla).toFixed(3));
                }
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            }
            return;
        }

        if (cadUI.herramienta === 'ELEC_TRAMO') {
            cadUI.mouseMundo = mundoRaw;
            if (typeof renderizarPreview === 'function') renderizarPreview();
            return;
        }

        if (cadUI.herramienta && cadUI.herramienta.startsWith('ELEC_') && cadUI.herramienta !== 'ELEC_TRAMO') {
            const tipoSym = cadUI.herramienta.replace('ELEC_', '');
            const meta = CATALOGO_ELEM_IRAM[tipoSym];
            if (meta && meta.enPared) {
                elecUI.snapMuroActual = buscarSnapMuroDobleCara(mundoRaw.x, mundoRaw.y);
            } else {
                elecUI.snapMuroActual = {
                    x: Number(redondearPaso(mundoRaw.x, cadUI.pasoGrilla).toFixed(3)),
                    y: Number(redondearPaso(mundoRaw.y, cadUI.pasoGrilla).toFixed(3)),
                    rotacion: 0
                };
            }
            if (typeof renderizarPreview === 'function') renderizarPreview();
        }
    });

    window.addEventListener('mouseup', () => {
        if (elecUI.arrastrandoElemId) {
            elecUI.arrastrandoElemId = null;
            marcarComputoDesactualizado();
            guardarEstadoLocalPlano();
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        }
    });

    window.addEventListener('keydown', (e) => {
       if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
        if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.key === 'Escape' && elecUI.etapaActiva === 'ELEC') {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (elecUI.origenTramoId) {
                elecUI.origenTramoId = null;
                const hud = document.getElementById('hudAyudaHerramienta');
                if (hud) hud.innerHTML = `<i class="fa-solid fa-bolt"></i> Tramo suelto • Hacé clic cerca de una boca/caja para iniciar otro.`;
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            } else {
                seleccionarHerramientaElectrica('SELECCIONAR');
            }
        }
    }, true);
}

// ==========================================================================
// 4. TRAZADO DE CAÑERÍAS, RUTAS POR PARED Y DETECCIÓN DE ABERTURAS
// ==========================================================================
function crearTramoElectrico(origenId, destinoId) {
    const elA = estadoPlano.elementosElectricos.find(e => e.id === origenId);
    const elB = estadoPlano.elementosElectricos.find(e => e.id === destinoId);
    if (!elA || !elB) return;

    let recorrido = elecUI.recorridoActivo || 'TECHO';
    if (elA.tipo === 'BOCA_TECHO' || elB.tipo === 'BOCA_TECHO') {
        recorrido = 'TECHO';
    }

    const obstruido = recorrido === 'PARED' ? verificarObstruccionAbertura(elA, elB) : false;

    guardarSnapshotUndo();
    const nuevoTramo = {
        id: 'tr_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        origenId,
        destinoId,
        circuitoId: elA.circuitoId || elecUI.circuitoActivo || 'C1',
        recorrido,
        obstruido,
        labelOffsetX: 0,
        labelOffsetY: 0
    };

    estadoPlano.tramosElectricos.push(nuevoTramo);
    cadUI.seleccion = { tipo: 'TRAMO_ELEC', id: nuevoTramo.id };
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();

    if (obstruido) {
        notificarCad('Cruce de Abertura', 'El trazado horizontal por pared cruza una puerta o ventana. Considerá pasarlo por Techo o Contrapiso.');
    }
}

function obtenerRutaPared2D(elA, elB) {
    if (elA.muroId && elA.muroId === elB.muroId) {
        return [{ x: elA.x, y: elA.y }, { x: elB.x, y: elB.y }];
    }
    return [
        { x: elA.x, y: elA.y },
        { x: elB.x, y: elA.y },
        { x: elB.x, y: elB.y }
    ];
}

function verificarObstruccionAbertura(elA, elB) {
    if (!elA.muroId || elA.muroId !== elB.muroId) return false;
    const minD = Math.min(elA.distSobreMuro || 0, elB.distSobreMuro || 0);
    const maxD = Math.max(elA.distSobreMuro || 0, elB.distSobreMuro || 0);

    return (estadoPlano.aberturas || []).some(ab => {
        if (ab.muroId !== elA.muroId) return false;
        const abIni = ab.offset;
        const abFin = ab.offset + ab.ancho;
        const seCruzan = maxD > abIni + 0.05 && minD < abFin - 0.05;
        if (!seCruzan) return false;
        if (ab.tipo === 'PUERTA') return true;
        const zMin = Math.min(elA.z || 0, elB.z || 0);
        const zMax = Math.max(elA.z || 0, elB.z || 0);
        return zMax > 0.85 && zMin < 2.15;
    });
}

function calcularLongitudTramo25D(tr) {
    const elA = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.origenId);
    const elB = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.destinoId);
    if (!elA || !elB) return 0;

    const dx = Math.abs(elB.x - elA.x);
    const dy = Math.abs(elB.y - elA.y);
    const dist2D = dx + dy;
    const zA = elA.z ?? 1.10;
    const zB = elB.z ?? 1.10;
    const techo = estadoPlano.alturaLosaDefault || 2.60;

    if (tr.recorrido === 'CONTRAPISO') {
        return Number((zA + dist2D + zB).toFixed(2));
    }
    if (tr.recorrido === 'PARED') {
        return Number((dist2D + Math.abs(zB - zA)).toFixed(2));
    }
    if (!elA.muroId || !elB.muroId || elA.tipo === 'BOCA_TECHO' || elB.tipo === 'BOCA_TECHO') {
        return Number((dist2D + Math.abs(zB - zA)).toFixed(2));
    }
    return Number((Math.abs(techo - zA) + dist2D + Math.abs(techo - zB)).toFixed(2));
}

// ==========================================================================
// 5. RENDERIZADO SVG DE CAÑERÍAS (CARRILES PARALELOS) Y SÍMBOLOS IRAM
// ==========================================================================
function calcularGeometriaVisualTramos() {
    const PASO_CARRIL_PARED = 0.045;
    const tramos = estadoPlano.tramosElectricos || [];
    const elems = estadoPlano.elementosElectricos || [];
    const resultado = {};

    const segmentosPared = [];
    const gruposCurvas = {};

    tramos.forEach(tr => {
        const elA = elems.find(e => e.id === tr.origenId);
        const elB = elems.find(e => e.id === tr.destinoId);
        if (!elA || !elB) return;

        if (tr.recorrido === 'PARED') {
            const ptsBase = obtenerRutaPared2D(elA, elB);
            const segsTramo = [];

            for (let i = 0; i < ptsBase.length - 1; i++) {
                const p1 = ptsBase[i];
                const p2 = ptsBase[i + 1];
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const len = Math.hypot(dx, dy);
                if (len < 0.01) continue;

                const ux = dx / len;
                const uy = dy / len;
                const mx = (p1.x + p2.x) / 2;
                const my = (p1.y + p2.y) / 2;

                let nx = -uy;
                let ny = ux;
                const snapM = buscarSnapMuroDobleCara(mx, my);
                if (snapM) {
                    const rad = ((snapM.rotacion + 90) * Math.PI) / 180;
                    nx = Math.cos(rad);
                    ny = Math.sin(rad);
                } else {
                    const refEl = (i === 0 && elA.muroId) ? elA : (elB.muroId ? elB : elA);
                    if (refEl && refEl.muroId) {
                        const rad = (((refEl.rotacion || 0) + 90) * Math.PI) / 180;
                        nx = Math.cos(rad);
                        ny = Math.sin(rad);
                    }
                }

                const segObj = {
                    tramoId: tr.id,
                    segIdx: i,
                    x1: p1.x,
                    y1: p1.y,
                    x2: p2.x,
                    y2: p2.y,
                    ux,
                    uy,
                    nx,
                    ny,
                    len,
                    lane: 0
                };
                segsTramo.push(segObj);
                segmentosPared.push(segObj);
            }

            resultado[tr.id] = { tipo: 'PARED', elA, elB, ptsBase, segsTramo };
        } else {
            const parOrdenado = [elA.id, elB.id].sort().join('__');
            const claveGrupo = `${tr.recorrido}__${parOrdenado}`;
            if (!gruposCurvas[claveGrupo]) gruposCurvas[claveGrupo] = [];
            gruposCurvas[claveGrupo].push(tr.id);

            resultado[tr.id] = { tipo: 'CURVA', elA, elB, curveIndex: 0 };
        }
    });

    for (let i = 0; i < segmentosPared.length; i++) {
        const sA = segmentosPared[i];
        const carrilesOcupados = new Set();

        for (let j = 0; j < i; j++) {
            const sB = segmentosPared[j];
            const cross = Math.abs(sA.ux * sB.uy - sA.uy * sB.ux);
            if (cross > 0.05) continue;

            const distPerp = Math.abs((sB.x1 - sA.x1) * (-sA.uy) + (sB.y1 - sA.y1) * sA.ux);
            if (distPerp > 0.03) continue;

            const a1 = sA.x1 * sA.ux + sA.y1 * sA.uy;
            const a2 = sA.x2 * sA.ux + sA.y2 * sA.uy;
            const b1 = sB.x1 * sA.ux + sB.y1 * sA.uy;
            const b2 = sB.x2 * sA.ux + sB.y2 * sA.uy;

            const minA = Math.min(a1, a2), maxA = Math.max(a1, a2);
            const minB = Math.min(b1, b2), maxB = Math.max(b1, b2);

            if (Math.min(maxA, maxB) - Math.max(minA, minB) > 0.05) {
                carrilesOcupados.add(sB.lane);
            }
        }

        let lane = 0;
        while (carrilesOcupados.has(lane)) lane++;
        sA.lane = lane;
    }

    Object.values(resultado).forEach(info => {
        if (info.tipo !== 'PARED') return;
        const { elA, elB, segsTramo } = info;

        if (segsTramo.length === 0) {
            info.ptsFinal = [{ x: elA.x, y: elA.y }, { x: elB.x, y: elB.y }];
            info.maxLane = 0;
            return;
        }

        if (segsTramo.length === 1) {
            const s0 = segsTramo[0];
            const d0 = s0.lane * PASO_CARRIL_PARED;
            info.maxLane = s0.lane;
            if (d0 === 0) {
                info.ptsFinal = [{ x: s0.x1, y: s0.y1 }, { x: s0.x2, y: s0.y2 }];
            } else {
                info.ptsFinal = [
                    { x: s0.x1, y: s0.y1 },
                    { x: s0.x1 + s0.nx * d0, y: s0.y1 + s0.ny * d0 },
                    { x: s0.x2 + s0.nx * d0, y: s0.y2 + s0.ny * d0 },
                    { x: s0.x2, y: s0.y2 }
                ];
            }
            return;
        }

        const s0 = segsTramo[0];
        const s1 = segsTramo[1];
        const d0 = s0.lane * PASO_CARRIL_PARED;
        const d1 = s1.lane * PASO_CARRIL_PARED;
        info.maxLane = Math.max(s0.lane, s1.lane);

        const pts = [{ x: s0.x1, y: s0.y1 }];
        if (d0 > 0) {
            pts.push({ x: s0.x1 + s0.nx * d0, y: s0.y1 + s0.ny * d0 });
        }

        const esS0Horiz = Math.abs(s0.ux) > Math.abs(s0.uy);
        const cornerX = esS0Horiz ? (s1.x1 + s1.nx * d1) : (s0.x1 + s0.nx * d0);
        const cornerY = esS0Horiz ? (s0.y1 + s0.ny * d0) : (s1.y1 + s1.ny * d1);
        pts.push({ x: cornerX, y: cornerY });

        if (d1 > 0) {
            pts.push({ x: s1.x2 + s1.nx * d1, y: s1.y2 + s1.ny * d1 });
        }
        pts.push({ x: s1.x2, y: s1.y2 });

        info.ptsFinal = pts;
    });

    Object.values(gruposCurvas).forEach(listaIds => {
        listaIds.forEach((trId, idx) => {
            if (resultado[trId]) resultado[trId].curveIndex = idx;
        });
    });

    return resultado;
}

function renderizarCapaElectrica() {
    const gTramos = document.getElementById('layerTramosElectricos');
    const gElems = document.getElementById('layerElementosElectricos');
    if (!gTramos || !gElems) return;

    actualizarBadgeBotonComputo();

    if (cadUI.capas && cadUI.capas.electricidad === false) {
        gTramos.innerHTML = '';
        gElems.innerHTML = '';
        return;
    }

    sincronizarElementosConMuros();
    const geomTramos = calcularGeometriaVisualTramos();

    gTramos.innerHTML = (estadoPlano.tramosElectricos || []).map(tr => {
        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        if (!elA || !elB) return '';

        const sel = cadUI.seleccion?.tipo === 'TRAMO_ELEC' && cadUI.seleccion?.id === tr.id;
        const circ = (estadoPlano.circuitos || []).find(c => c.id === tr.circuitoId) || { color: '#2563eb' };
        const color = tr.obstruido ? '#ef4444' : (sel ? '#f59e0b' : circ.color);
        const geom = geomTramos[tr.id];

        let dPath = '';
        let lx = (elA.x + elB.x) / 2;
        let ly = (elA.y + elB.y) / 2;

        if (tr.recorrido === 'PARED') {
            const pts = geom?.ptsFinal || obtenerRutaPared2D(elA, elB);
            dPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ');

            let maxSegLen = -1;
            let bestUx = 1, bestUy = 0;
            for (let i = 1; i < pts.length; i++) {
                const segDx = pts[i].x - pts[i - 1].x;
                const segDy = pts[i].y - pts[i - 1].y;
                const segLen = Math.hypot(segDx, segDy);
                if (segLen > maxSegLen) {
                    maxSegLen = segLen;
                    bestUx = segDx / (segLen || 1);
                    bestUy = segDy / (segLen || 1);
                    lx = (pts[i - 1].x + pts[i].x) / 2;
                    ly = (pts[i - 1].y + pts[i].y) / 2;
                }
            }

            const lane = geom?.maxLane || 0;
            if (lane > 0 && maxSegLen > 0.9) {
                const signo = lane % 2 === 1 ? 1 : -1;
                const despLong = Math.min(0.42, maxSegLen * 0.22) * Math.ceil(lane / 2) * signo;
                lx += bestUx * despLong;
                ly += bestUy * despLong;
            }
        } else {
            const invertir = String(elA.id) > String(elB.id);
            const pBase1 = invertir ? elB : elA;
            const pBase2 = invertir ? elA : elB;
            const dx = pBase2.x - pBase1.x;
            const dy = pBase2.y - pBase1.y;
            const mx = (elA.x + elB.x) / 2;
            const my = (elA.y + elB.y) / 2;

            const k = geom?.curveIndex || 0;
            const signo = tr.recorrido === 'CONTRAPISO' ? -1 : 1;
            const factorCurva = signo * (0.14 + k * 0.11);
            const cx = mx - dy * factorCurva;
            const cy = my + dx * factorCurva;
            dPath = `M ${elA.x} ${elA.y} Q ${cx.toFixed(3)} ${cy.toFixed(3)} ${elB.x} ${elB.y}`;

            lx = 0.25 * elA.x + 0.5 * cx + 0.25 * elB.x;
            ly = 0.25 * elA.y + 0.5 * cy + 0.25 * elB.y;
        }

        const long25 = calcularLongitudTramo25D(tr);
        const offX = tr.labelOffsetX || 0;
        const offY = tr.labelOffsetY || 0;
        const labelX = lx + offX;
        const labelY = ly + offY;
        const lineaGuia = Math.hypot(offX, offY) > 0.25
            ? `<line x1="${lx}" y1="${ly}" x2="${labelX}" y2="${labelY}" stroke="${color}" stroke-width="0.01" stroke-opacity="0.55"/>`
            : '';

        return `
            <g data-cad-tipo="TRAMO_ELEC" data-cad-id="${tr.id}" style="cursor:pointer;">
                <path d="${dPath}" fill="none" stroke="transparent" stroke-width="0.22"/>
                <path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.042 : 0.028}" stroke-linecap="round" stroke-linejoin="round"/>
                ${lineaGuia}
                <g data-cad-label-tipo="TRAMO_ELEC" data-cad-id="${tr.id}" style="cursor:grab;" title="Arrastrá para mover la etiqueta de cañería">
                    <rect x="${labelX - 0.34}" y="${labelY - 0.10}" width="0.68" height="0.18" rx="0.03" fill="#ffffff" stroke="${color}" stroke-width="0.012"/>
                    <text x="${labelX}" y="${labelY + 0.03}" font-size="0.11" font-weight="bold" fill="${color}" text-anchor="middle">${escapeXmlPlano(tr.circuitoId)} • ${long25.toFixed(1)}m</text>
                </g>
            </g>
        `;
    }).join('');

    gElems.innerHTML = (estadoPlano.elementosElectricos || []).map(el => {
        const sel = (cadUI.seleccion?.tipo === 'ELEM_ELEC' && cadUI.seleccion?.id === el.id) || (elecUI.origenTramoId === el.id);
        const rad = ((el.rotacion || 0) * Math.PI) / 180;
        const labelDist = el.tipo === 'BOCA_TECHO' ? 0.28 : 0.42;
        const baseTx = el.x + Math.cos(rad + Math.PI / 2) * labelDist;
        const baseTy = el.y + Math.sin(rad + Math.PI / 2) * labelDist + (el.tipo === 'BOCA_TECHO' ? 0.06 : 0.04);

        const offX = el.labelOffsetX || 0;
        const offY = el.labelOffsetY || 0;
        const tx = baseTx + offX;
        const ty = baseTy + offY;
        const lineaGuia = Math.hypot(offX, offY) > 0.25
            ? `<line x1="${el.x}" y1="${el.y}" x2="${tx}" y2="${ty - 0.03}" stroke="#64748b" stroke-width="0.01" stroke-opacity="0.55"/>`
            : '';

        const subTag = el.letraEncendido ? `${el.tag} (${el.circuitoId}·${el.letraEncendido})` : `${el.tag} (${el.circuitoId})`;

        return `
            <g data-cad-tipo="ELEM_ELEC" data-cad-id="${el.id}" style="cursor:move;">
                <circle cx="${el.x}" cy="${el.y}" r="0.34" fill="${sel ? 'rgba(245,158,11,0.22)' : 'transparent'}" stroke="${sel ? '#f59e0b' : 'none'}" stroke-width="0.02"/>
                <g transform="translate(${el.x}, ${el.y}) rotate(${el.rotacion || 0})">
                    ${dibujarSimboloIRAM(el, sel)}
                </g>
                ${lineaGuia}
                <text data-cad-label-tipo="ELEM_ELEC" data-cad-id="${el.id}" x="${tx}" y="${ty}" font-size="0.12" font-weight="bold" fill="#0f172a" stroke="#ffffff" stroke-width="0.03" paint-order="stroke" text-anchor="middle" style="cursor:grab;" title="Arrastrá para acomodar el nombre">${escapeXmlPlano(subTag)}</text>
            </g>
        `;
    }).join('');
}

function dibujarSimboloIRAM(el, seleccionado = false) {
    const circ = (estadoPlano.circuitos || []).find(c => c.id === el.circuitoId);
    const stroke = seleccionado ? '#f59e0b' : (circ?.color || '#0f172a');

    switch (el.tipo) {
        case 'BOCA_TECHO':
            return `
                <circle cx="0" cy="0" r="0.15" fill="#ffffff" stroke="${stroke}" stroke-width="0.026"/>
                <line x1="-0.10" y1="-0.10" x2="0.10" y2="0.10" stroke="${stroke}" stroke-width="0.022"/>
                <line x1="0.10" y1="-0.10" x2="-0.10" y2="0.10" stroke="${stroke}" stroke-width="0.022"/>
            `;
        case 'APLIQUE':
            return `
                <line x1="0" y1="0" x2="0" y2="0.11" stroke="${stroke}" stroke-width="0.026"/>
                <circle cx="0" cy="0.20" r="0.095" fill="#ffffff" stroke="${stroke}" stroke-width="0.024"/>
                <line x1="-0.065" y1="0.135" x2="0.065" y2="0.265" stroke="${stroke}" stroke-width="0.02"/>
                <line x1="0.065" y1="0.135" x2="-0.065" y2="0.265" stroke="${stroke}" stroke-width="0.02"/>
            `;
        case 'LLAVE_1P':
        case 'LLAVE_2P':
        case 'LLAVE_3P':
        case 'LLAVE_COMB': {
            const cant = el.tipo === 'LLAVE_3P' ? 3 : (el.tipo === 'LLAVE_2P' ? 2 : 1);
            let extra = '';
            if (el.tipo === 'LLAVE_COMB') {
                extra = `<line x1="0" y1="0.18" x2="-0.11" y2="0.28" stroke="${stroke}" stroke-width="0.024"/>`;
            } else if (cant > 1) {
                extra = `<text x="0.14" y="0.16" font-size="0.11" font-weight="bold" fill="${stroke}">×${cant}</text>`;
            }
            return `
                <circle cx="0" cy="0.11" r="0.075" fill="#ffffff" stroke="${stroke}" stroke-width="0.024"/>
                <line x1="0" y1="0.04" x2="0.11" y2="-0.06" stroke="${stroke}" stroke-width="0.024"/>
                ${extra}
            `;
        }
        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A': {
            let badge = '';
            if (el.tipo === 'TOMA_DOBLE') {
                badge = `<text x="0.14" y="0.22" font-size="0.10" font-weight="bold" fill="${stroke}">×2</text>`;
            } else if (el.tipo === 'TOMA_20A') {
                badge = `<text x="0.15" y="0.22" font-size="0.095" font-weight="bold" fill="#dc2626">20A</text>`;
            }
            return `
                <line x1="0" y1="0" x2="0" y2="0.10" stroke="${stroke}" stroke-width="0.026"/>
                <path d="M -0.10 0.20 A 0.10 0.10 0 0 1 0.10 0.20" fill="none" stroke="${stroke}" stroke-width="0.026"/>
                <line x1="-0.12" y1="0.20" x2="0.12" y2="0.20" stroke="${stroke}" stroke-width="0.024"/>
                ${badge}
            `;
        }
        case 'TABLERO':
            return `
                <rect x="-0.18" y="0.02" width="0.36" height="0.14" fill="${stroke}" stroke="#0f172a" stroke-width="0.02"/>
                <line x1="-0.18" y1="0.02" x2="0.18" y2="0.16" stroke="#ffffff" stroke-width="0.02"/>
            `;
        default:
            return `
                <rect x="-0.09" y="0.03" width="0.18" height="0.18" fill="#ffffff" stroke="${stroke}" stroke-width="0.024"/>
            `;
    }
}

function renderizarPreviewElectrica() {
    let s = '';
    if (cadUI.herramienta && cadUI.herramienta.startsWith('ELEC_') && cadUI.herramienta !== 'ELEC_TRAMO' && elecUI.snapMuroActual) {
        const p = elecUI.snapMuroActual;
        const tipoSym = cadUI.herramienta.replace('ELEC_', '');
        s += `<g opacity="0.78" transform="translate(${p.x}, ${p.y}) rotate(${p.rotacion || 0})">
                <circle cx="0" cy="0" r="0.22" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="0.025"/>
                ${dibujarSimboloIRAM({ tipo: tipoSym, circuitoId: elecUI.circuitoActivo }, false)}
              </g>`;
    }

    if (cadUI.herramienta === 'ELEC_TRAMO' && cadUI.mouseMundo) {
        const candidato = buscarElementoElectricoCercano(cadUI.mouseMundo.x, cadUI.mouseMundo.y, 0.40);
        if (candidato && candidato.id !== elecUI.origenTramoId) {
            s += `<circle cx="${candidato.x}" cy="${candidato.y}" r="0.28" fill="rgba(16,185,129,0.24)" stroke="#10b981" stroke-width="0.03"/>`;
        }
        if (elecUI.origenTramoId) {
            const elA = (estadoPlano.elementosElectricos || []).find(e => e.id === elecUI.origenTramoId);
            const destX = (candidato && candidato.id !== elecUI.origenTramoId) ? candidato.x : cadUI.mouseMundo.x;
            const destY = (candidato && candidato.id !== elecUI.origenTramoId) ? candidato.y : cadUI.mouseMundo.y;
            if (elA) {
                s += `<line x1="${elA.x}" y1="${elA.y}" x2="${destX}" y2="${destY}" stroke="#f59e0b" stroke-width="0.03"/>`;
            }
        }
    }
    return s;
}

// ==========================================================================
// 6. INSPECTOR DERECHO Y EDICIÓN DE ELEMENTOS / TRAMOS ELÉCTRICOS
// ==========================================================================
function actualizarInspectorElectrico(box, badge) {
    const sel = cadUI.seleccion;
    if (!sel) return false;

    if (sel.tipo === 'ELEM_ELEC') {
        const el = (estadoPlano.elementosElectricos || []).find(e => e.id === sel.id);
        if (!el) return false;

        const meta = CATALOGO_ELEM_IRAM[el.tipo] || { nombre: el.tipo };
        const ubic = detectarUbicacionTerreno(el.x, el.y);
        const optsCirc = (estadoPlano.circuitos || []).map(c =>
            `<option value="${escapeXmlPlano(c.id)}" ${c.id === el.circuitoId ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
        ).join('');

        badge.textContent = 'Elemento IRAM';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.78rem; font-weight:700; color:var(--ngc-neon);">${escapeXmlPlano(meta.nombre)}</div>
                <div style="font-size:0.72rem; font-weight:600; color:${ubic.zona === 'EXTERIOR' ? '#f59e0b' : '#10b981'};">
                    <i class="fa-solid fa-location-dot"></i> ${escapeXmlPlano(ubic.detalle)}
                </div>
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Etiqueta / Tag</label>
                        <input type="text" class="cad-input-mini" value="${escapeXmlPlano(el.tag)}"
                               onchange="editarElementoElectrico('${el.id}', 'tag', this.value)">
                    </div>
                    <div>
                        <label class="cad-prop-label">Altura Z (m)</label>
                        <input type="number" step="0.05" min="0" max="6" class="cad-input-mini" value="${el.z ?? 1.10}"
                               onchange="editarElementoElectrico('${el.id}', 'z', parseFloat(this.value))">
                    </div>
                </div>
                <div>
                    <label class="cad-prop-label">Circuito Asignado</label>
                    <select class="cad-input-mini" onchange="editarElementoElectrico('${el.id}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Letra de Encendido / Efecto (Opcional)</label>
                    <input type="text" maxlength="4" placeholder="Ej: a, b" class="cad-input-mini" value="${escapeXmlPlano(el.letraEncendido || '')}"
                           onchange="editarElementoElectrico('${el.id}', 'letraEncendido', this.value.trim())">
                </div>
                ${el.muroId ? `
                <button type="button" class="corp-btn-small" style="width:100%;" onclick="voltearCaraMuroElemento('${el.id}')">
                    <i class="fa-solid fa-repeat"></i> Cambiar Cara del Muro
                </button>` : ''}
                ${(el.labelOffsetX || el.labelOffsetY) ? `
                <button type="button" class="corp-btn-small" style="width:100%;" onclick="editarElementoElectrico('${el.id}', 'labelOffsetX', 0); editarElementoElectrico('${el.id}', 'labelOffsetY', 0);">
                    <i class="fa-solid fa-crosshairs"></i> Centrar Etiqueta
                </button>` : ''}
                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Elemento
                </button>
            </div>
        `;
        return true;
    }

    if (sel.tipo === 'TRAMO_ELEC') {
        const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === sel.id);
        if (!tr) return false;

        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        const long25 = calcularLongitudTramo25D(tr);
        const optsCirc = (estadoPlano.circuitos || []).map(c =>
            `<option value="${escapeXmlPlano(c.id)}" ${c.id === tr.circuitoId ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
        ).join('');

        badge.textContent = 'Cañería 2.5D';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.80rem; font-weight:700;">
                    [${escapeXmlPlano(elA?.tag || '?')}] → [${escapeXmlPlano(elB?.tag || '?')}]
                </div>
                <div style="font-size:0.75rem; font-weight:700; color:var(--ngc-neon);">
                    Longitud Real 2.5D: ${long25.toFixed(2)} m
                </div>
                ${tr.obstruido ? `
                <div style="font-size:0.72rem; color:#ef4444; font-weight:600;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Cruza una abertura en pared.
                </div>` : ''}
                <div>
                    <label class="cad-prop-label">Vía de Canalización</label>
                    <select class="cad-input-mini" onchange="editarTramoElectrico('${tr.id}', 'recorrido', this.value)">
                        <option value="TECHO" ${tr.recorrido === 'TECHO' ? 'selected' : ''}>Por Techo / Losa</option>
                        <option value="PARED" ${tr.recorrido === 'PARED' ? 'selected' : ''}>Por Pared (Horizontal/Vertical)</option>
                        <option value="CONTRAPISO" ${tr.recorrido === 'CONTRAPISO' ? 'selected' : ''}>Por Contrapiso / Piso</option>
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Circuito</label>
                    <select class="cad-input-mini" onchange="editarTramoElectrico('${tr.id}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                ${(tr.labelOffsetX || tr.labelOffsetY) ? `
                <button type="button" class="corp-btn-small" style="width:100%;" onclick="editarTramoElectrico('${tr.id}', 'labelOffsetX', 0); editarTramoElectrico('${tr.id}', 'labelOffsetY', 0);">
                    <i class="fa-solid fa-crosshairs"></i> Centrar Etiqueta de Cañería
                </button>` : ''}
                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Tramo
                </button>
            </div>
        `;
        return true;
    }

    return false;
}

function editarElementoElectrico(id, prop, val) {
    const el = (estadoPlano.elementosElectricos || []).find(e => e.id === id);
    if (!el) return;
    if (typeof val === 'number' && isNaN(val)) return;
    guardarSnapshotUndo();
    el[prop] = val;
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function voltearCaraMuroElemento(id) {
    const el = (estadoPlano.elementosElectricos || []).find(e => e.id === id);
    if (!el || !el.muroId) return;
    guardarSnapshotUndo();
    el.lado = (el.lado || 1) * -1;
    sincronizarElementosConMuros();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function editarTramoElectrico(id, prop, val) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    guardarSnapshotUndo();
    tr[prop] = val;
    if (prop === 'recorrido') {
        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        tr.obstruido = (val === 'PARED' && elA && elB) ? verificarObstruccionAbertura(elA, elB) : false;
    }
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function eliminarSeleccionElectrica() {
    const sel = cadUI.seleccion;
    if (!sel) return false;

    if (sel.tipo === 'ELEM_ELEC') {
        estadoPlano.elementosElectricos = estadoPlano.elementosElectricos.filter(e => e.id !== sel.id);
        estadoPlano.tramosElectricos = estadoPlano.tramosElectricos.filter(t => t.origenId !== sel.id && t.destinoId !== sel.id);
        cadUI.seleccion = null;
        marcarComputoDesactualizado();
        guardarEstadoLocalPlano();
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return true;
    }

    if (sel.tipo === 'TRAMO_ELEC') {
        estadoPlano.tramosElectricos = estadoPlano.tramosElectricos.filter(t => t.id !== sel.id);
        cadUI.seleccion = null;
        marcarComputoDesactualizado();
        guardarEstadoLocalPlano();
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return true;
    }

    return false;
}

// ==========================================================================
// 7. GESTOR DE CIRCUITOS E IMPORTACIÓN SELECCIONABLE DESDE POTENCIA
// ==========================================================================
function abrirModalCircuitosPlano() {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    let modal = document.getElementById('modalCircuitosPlano');
    if (!modal) {
        const div = document.createElement('div');
        div.innerHTML = `
            <div id="modalCircuitosPlano" class="modal-overlay oculto gpu-accel" style="z-index:10010;" onclick="if(event.target === this) cerrarModalCircuitosPlano()">
                <div class="corp-modal-card" style="max-width:560px; width:94vw;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-diagram-project" style="color:var(--ngc-neon);"></i> Circuitos del Plano</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalCircuitosPlano()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div id="listaCircuitosModalPlano" style="display:flex; flex-direction:column; gap:6px; max-height:240px; overflow-y:auto; margin-bottom:10px;"></div>
                    <div style="display:grid; grid-template-columns:62px 1fr 78px 38px auto; gap:6px; align-items:center;">
                        <input type="text" id="nuevoCircId" placeholder="C5" maxlength="5" class="cad-input-mini">
                        <input type="text" id="nuevoCircNombre" placeholder="Ej: C5 - Iluminación Exterior" class="cad-input-mini">
                        <select id="nuevoCircSeccion" class="cad-input-mini" title="Sección de fase/neutro">
                            <option value="1.5">1,5 mm²</option>
                            <option value="2.5" selected>2,5 mm²</option>
                            <option value="4">4,0 mm²</option>
                            <option value="6">6,0 mm²</option>
                        </select>
                        <input type="color" id="nuevoCircColor" value="#9333ea" style="width:100%; height:30px; border:none; background:none; cursor:pointer;">
                        <button type="button" class="corp-btn-small primary-action" onclick="agregarCircuitoPlano()"><i class="fa-solid fa-plus"></i></button>
                    </div>
                    <div id="panelSelectorPotenciaPlano" class="oculto" style="margin-top:10px; padding:8px; border-radius:8px; background:var(--ngc-bg-input); border:1px solid var(--ngc-privacy-border);"></div>
                    <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--ngc-privacy-border); display:flex; justify-content:space-between; gap:8px;">
                        <button type="button" class="corp-btn-small" onclick="importarCircuitosDesdePotencia()">
                            <i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> Importar de Potencia
                        </button>
                        <button type="button" class="corp-btn-small primary-action" onclick="cerrarModalCircuitosPlano()">Listo</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(div);
        modal = document.getElementById('modalCircuitosPlano');
    }
    const panelPot = document.getElementById('panelSelectorPotenciaPlano');
    if (panelPot) {
        panelPot.classList.add('oculto');
        panelPot.innerHTML = '';
    }
    renderizarListaCircuitosModal();
    modal.classList.remove('oculto');
}

function cerrarModalCircuitosPlano() {
    document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
}

function renderizarListaCircuitosModal() {
    const cont = document.getElementById('listaCircuitosModalPlano');
    if (!cont) return;
    cont.innerHTML = (estadoPlano.circuitos || []).map((c, idx) => {
        const secActual = parseFloat(c.seccion) || (c.id === 'C1' ? 1.5 : (c.id === 'C4' ? 4 : 2.5));
        return `
        <div class="cad-room-item" style="cursor:default; gap:8px;">
            <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                <span style="width:14px; height:14px; border-radius:4px; background:${c.color}; display:inline-block; flex-shrink:0;"></span>
                <div style="min-width:0;">
                    <div class="cad-room-item-title">${escapeXmlPlano(c.nombre)}</div>
                    <div class="cad-room-item-sub">ID: ${escapeXmlPlano(c.id)} • Sección: ${String(secActual).replace('.', ',')} mm²</div>
                </div>
            </div>
            <select class="cad-input-mini" style="width:82px;" onchange="cambiarSeccionCircuitoPlano(${idx}, parseFloat(this.value))" title="Sección de conductores">
                <option value="1.5" ${secActual === 1.5 ? 'selected' : ''}>1,5 mm²</option>
                <option value="2.5" ${secActual === 2.5 ? 'selected' : ''}>2,5 mm²</option>
                <option value="4" ${secActual === 4 ? 'selected' : ''}>4,0 mm²</option>
                <option value="6" ${secActual === 6 ? 'selected' : ''}>6,0 mm²</option>
            </select>
            ${estadoPlano.circuitos.length > 1 ? `
            <button type="button" class="corp-btn-small danger" onclick="eliminarCircuitoPlano('${escapeXmlPlano(c.id)}')">
                <i class="fa-solid fa-trash"></i>
            </button>` : ''}
        </div>`;
    }).join('');
}

function cambiarSeccionCircuitoPlano(idx, sec) {
    if (!estadoPlano.circuitos[idx] || isNaN(sec)) return;
    guardarSnapshotUndo();
    estadoPlano.circuitos[idx].seccion = sec;
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
}

function agregarCircuitoPlano() {
    const id = (document.getElementById('nuevoCircId')?.value || '').trim().toUpperCase();
    const nombre = (document.getElementById('nuevoCircNombre')?.value || '').trim();
    const seccion = parseFloat(document.getElementById('nuevoCircSeccion')?.value) || 2.5;
    const color = document.getElementById('nuevoCircColor')?.value || '#0284c7';
    if (!id || !nombre) return;
    if (estadoPlano.circuitos.some(c => c.id === id)) {
        notificarCad('Duplicado', `Ya existe un circuito con ID ${id}.`);
        return;
    }
    guardarSnapshotUndo();
    estadoPlano.circuitos.push({ id, nombre, seccion, color });
    document.getElementById('nuevoCircId').value = '';
    document.getElementById('nuevoCircNombre').value = '';
    actualizarSelectCircuitosUI();
    renderizarListaCircuitosModal();
    guardarEstadoLocalPlano();
}

function eliminarCircuitoPlano(id) {
    guardarSnapshotUndo();
    estadoPlano.circuitos = estadoPlano.circuitos.filter(c => c.id !== id);
    actualizarSelectCircuitosUI();
    renderizarListaCircuitosModal();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function aplicarCircuitosImportadosPotencia(listaCircuitos, tituloProyecto = 'Potencia') {
    const paleta = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];
    guardarSnapshotUndo();
    estadoPlano.circuitos = listaCircuitos.map((c, idx) => {
        const idC = c.id || `C${idx + 1}`;
        const tipoC = c.tipo || c.uso || 'Circuito';
        const secC = parseFloat(c.seccionLN) || parseFloat(c.seccion) || (tipoC === 'IUG' ? 1.5 : (tipoC === 'TUE' || tipoC === 'ACU' ? 4.0 : 2.5));
        return {
            id: idC,
            nombre: `${idC} - ${tipoC}${c.descripcion ? ' (' + c.descripcion + ')' : ''}`,
            seccion: secC,
            color: paleta[idx % paleta.length]
        };
    });
    elecUI.circuitoActivo = estadoPlano.circuitos[0]?.id || 'C1';
    actualizarSelectCircuitosUI();
    renderizarListaCircuitosModal();
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
    notificarCad('Importado', `Se cargaron ${estadoPlano.circuitos.length} circuitos desde ${tituloProyecto}.`);
}

function confirmarSeleccionPotenciaPlano(idx) {
    const proy = elecUI.proyectosPotenciaCache[idx];
    if (!proy || !Array.isArray(proy.circuitos)) return;
    aplicarCircuitosImportadosPotencia(proy.circuitos, proy.titulo);
    const panel = document.getElementById('panelSelectorPotenciaPlano');
    if (panel) panel.classList.add('oculto');
}

async function importarCircuitosDesdePotencia() {
    const opciones = [];

    // 1. Revisar si hay estado activo local en Potencia
    try {
        const rawLocal = localStorage.getItem('potencia_estado_actual');
        if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            if (Array.isArray(parsed.circuitos) && parsed.circuitos.length > 0) {
                opciones.push({
                    titulo: parsed.proyecto || parsed.cliNombre || 'Borrador Local de Potencia',
                    cliente: parsed.cliNombre || '',
                    circuitos: parsed.circuitos
                });
            }
        }
    } catch (e) {}

    // 2. Consultar todos los proyectos en Firebase Firestore
    if (!db && typeof inicializarFirebasePlano === 'function') inicializarFirebasePlano();
    const uid = typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null;
    if (uid && db) {
        try {
            const snap = await db.collection('perfiles').doc(uid).collection('borradores_potencia').get();
            snap.forEach(doc => {
                const d = doc.data();
                if (Array.isArray(d.circuitos) && d.circuitos.length > 0) {
                    opciones.push({
                        titulo: d.nombre || d.proyecto || d.cliNombre || `Proyecto (${doc.id.slice(0, 6)})`,
                        cliente: d.cliNombre || d.cliente?.nombre || '',
                        circuitos: d.circuitos
                    });
                }
            });
        } catch (e) {
            console.error('Error leyendo borradores_potencia:', e);
        }
    }

    if (opciones.length === 0) {
        notificarCad('Sin Datos', 'No se encontraron proyectos con circuitos en Potencia.');
        return;
    }

    // Priorizar proyectos que coincidan con el cliente vinculado al plano
    const cliPlano = (estadoPlano.cliente?.nombre || '').trim().toLowerCase();
    if (cliPlano) {
        opciones.sort((a, b) => {
            const matchA = a.cliente.toLowerCase().includes(cliPlano) ? 1 : 0;
            const matchB = b.cliente.toLowerCase().includes(cliPlano) ? 1 : 0;
            return matchB - matchA;
        });
    }

    if (opciones.length === 1) {
        aplicarCircuitosImportadosPotencia(opciones[0].circuitos, opciones[0].titulo);
        return;
    }

    elecUI.proyectosPotenciaCache = opciones;
    const panel = document.getElementById('panelSelectorPotenciaPlano');
    if (panel) {
        panel.innerHTML = `
            <div style="font-size:0.75rem; font-weight:700; margin-bottom:6px; color:var(--ngc-neon);">
                Seleccioná el cálculo de Potencia a importar:
            </div>
            <div style="display:flex; flex-direction:column; gap:5px; max-height:135px; overflow-y:auto;">
                ${opciones.map((op, idx) => `
                    <button type="button" class="corp-btn-small" style="justify-content:space-between; width:100%; text-align:left;" onclick="confirmarSeleccionPotenciaPlano(${idx})">
                        <span><strong>${escapeXmlPlano(op.titulo)}</strong>${op.cliente ? ' • ' + escapeXmlPlano(op.cliente) : ''}</span>
                        <span style="color:var(--ngc-neon);">${op.circuitos.length} circ.</span>
                    </button>
                `).join('')}
            </div>
        `;
        panel.classList.remove('oculto');
    }
}

// ==========================================================================
// 8. CÓMPUTO DE MATERIALES 2.5D (AEA 90364) Y PUENTE CON MATERIALES
// ==========================================================================
function marcarComputoDesactualizado() {
    if (Array.isArray(estadoPlano.materialesEditados) && estadoPlano.materialesEditados.length > 0) {
        estadoPlano.computoDesactualizado = true;
    }
    actualizarBadgeBotonComputo();
}

function actualizarBadgeBotonComputo() {
    const tramosCount = (estadoPlano.tramosElectricos || []).length;
    const warn = estadoPlano.computoDesactualizado ? ' ⚠' : '';

    const btn = document.getElementById('btnAbrirComputoPlano');
    if (btn) {
        btn.innerHTML = `<i class="fa-solid fa-calculator"></i> Cómputo 2.5D (${tramosCount})${warn}`;
    }

    const btnViewer = document.getElementById('btnComputoViewer');
    if (btnViewer) {
        btnViewer.innerHTML = `<i class="fa-solid fa-calculator" style="color:#10b981;"></i> Cómputo (${tramosCount})`;
    }
}


function calcularComputoElectrico25D() {
    const factorDesp = 1 + ((elecUI.desperdicioPct || 10) / 100);
    let metrosCanoNeto = 0;

    const cables = {
        f15: 0, n15: 0, pe15: 0, ret15: 0,
        f25: 0, n25: 0, pe25: 0,
        f40: 0, n40: 0, pe40: 0
    };

    (estadoPlano.tramosElectricos || []).forEach(tr => {
        const L = calcularLongitudTramo25D(tr);
        if (L <= 0) return;
        metrosCanoNeto += L;
        const Lhilo = L + 0.40; // +0,20 m de chicote en cada extremo

        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        const tipos = [elA?.tipo, elB?.tipo];
        const cid = (tr.circuitoId || 'C1').toUpperCase();
        const circObj = (estadoPlano.circuitos || []).find(c => (c.id || '').toUpperCase() === cid);
        const seccionCirc = parseFloat(circObj?.seccion) || 0;

        if (tipos.includes('LLAVE_1P')) {
            cables.f15 += Lhilo; cables.ret15 += Lhilo; cables.pe15 += Lhilo;
        } else if (tipos.includes('LLAVE_2P')) {
            cables.f15 += Lhilo; cables.ret15 += Lhilo * 2; cables.pe15 += Lhilo;
        } else if (tipos.includes('LLAVE_3P')) {
            cables.f15 += Lhilo; cables.ret15 += Lhilo * 3; cables.pe15 += Lhilo;
        } else if (tipos.includes('LLAVE_COMB')) {
            cables.ret15 += Lhilo * 3; cables.pe15 += Lhilo;
        } else if (seccionCirc >= 4 || cid === 'C4' || tipos.includes('TOMA_20A')) {
            cables.f40 += Lhilo; cables.n40 += Lhilo; cables.pe40 += Lhilo;
        } else if (seccionCirc === 2.5 || cid === 'C2' || cid === 'C3' || tipos.includes('TOMA_10A') || tipos.includes('TOMA_DOBLE')) {
            cables.f25 += Lhilo; cables.n25 += Lhilo; cables.pe25 += Lhilo;
        } else {
            cables.f15 += Lhilo; cables.n15 += Lhilo; cables.pe15 += Lhilo;
        }
    });

    let octoGrandes = 0, octoChicas = 0, rect10x5 = 0, cajasPaso = 0, gabinetes = 0;
    let modPunto = 0, modComb = 0, modToma10 = 0, modToma20 = 0;

    (estadoPlano.elementosElectricos || []).forEach(el => {
        if (el.tipo === 'BOCA_TECHO') octoGrandes++;
        else if (el.tipo === 'APLIQUE') octoChicas++;
        else if (el.tipo === 'CAJA_PASO') cajasPaso++;
        else if (el.tipo === 'TABLERO') gabinetes++;
        else {
            rect10x5++;
            if (el.tipo === 'LLAVE_1P') modPunto += 1;
            else if (el.tipo === 'LLAVE_2P') modPunto += 2;
            else if (el.tipo === 'LLAVE_3P') modPunto += 3;
            else if (el.tipo === 'LLAVE_COMB') modComb += 1;
            else if (el.tipo === 'TOMA_10A') modToma10 += 1;
            else if (el.tipo === 'TOMA_DOBLE') modToma10 += 2;
            else if (el.tipo === 'TOMA_20A') modToma20 += 1;
        }
    });

    const items = [];
    const metrosCanoConDesp = Math.ceil(metrosCanoNeto * factorDesp);
    if (metrosCanoConDesp > 0) {
        const rollos = Math.ceil(metrosCanoConDesp / 25);
        items.push({
            rubro: 'Canalización',
            material: `Caño Corrugado Ignífugo ${elecUI.canoDiamActivo} (~${rollos} rollo/s × 25m)`,
            cantidad: metrosCanoConDesp,
            unidad: 'MTS',
            nota: 'Cómputo 2.5D Plano'
        });
    }

    if (octoGrandes > 0) items.push({ rubro: 'Cajas', material: 'Caja Octogonal Grande (Losa / Centro)', cantidad: octoGrandes, unidad: 'UNID', nota: 'Plano CAD' });
    if (octoChicas > 0) items.push({ rubro: 'Cajas', material: 'Caja Octogonal Chica / Mignon (Aplique)', cantidad: octoChicas, unidad: 'UNID', nota: 'Plano CAD' });
    if (rect10x5 > 0) {
        items.push({ rubro: 'Cajas', material: 'Caja Rectangular Embutir 10×5 cm', cantidad: rect10x5, unidad: 'UNID', nota: 'Plano CAD' });
        items.push({ rubro: 'Mecanismos', material: 'Conjunto Bastidor + Tapa 10×5 cm', cantidad: rect10x5, unidad: 'UNID', nota: 'Plano CAD' });
    }
    if (cajasPaso > 0) items.push({ rubro: 'Cajas', material: 'Caja de Paso / Derivación con Tapa', cantidad: cajasPaso, unidad: 'UNID', nota: 'Plano CAD' });
    if (gabinetes > 0) items.push({ rubro: 'Tableros', material: 'Gabinete Seccional DIN Embutir/Sup.', cantidad: gabinetes, unidad: 'UNID', nota: 'Plano CAD' });

    if (modPunto > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Interruptor Unipolar 1 Punto 10A', cantidad: modPunto, unidad: 'UNID', nota: 'Plano CAD' });
    if (modComb > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Interruptor Combinación 10A', cantidad: modComb, unidad: 'UNID', nota: 'Plano CAD' });
    if (modToma10 > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Tomacorriente 2P+T 10A IRAM 2071', cantidad: modToma10, unidad: 'UNID', nota: 'Plano CAD' });
    if (modToma20 > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Tomacorriente 2P+T 20A Reforzado', cantidad: modToma20, unidad: 'UNID', nota: 'Plano CAD' });

    const addCable = (m, mat) => {
        if (m > 0) {
            items.push({
                rubro: 'Conductores',
                material: mat,
                cantidad: Math.ceil(m * factorDesp),
                unidad: 'MTS',
                nota: 'Cómputo 2.5D Plano'
            });
        }
    };

    addCable(cables.f15,   'Cable Unipolar 1,5 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n15,   'Cable Unipolar 1,5 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.ret15, 'Cable Unipolar 1,5 mm² IRAM 247-3 (Negro - Retorno)');
    addCable(cables.pe15,  'Cable Unipolar 1,5 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    addCable(cables.f25,   'Cable Unipolar 2,5 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n25,   'Cable Unipolar 2,5 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.pe25,  'Cable Unipolar 2,5 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    addCable(cables.f40,   'Cable Unipolar 4,0 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n40,   'Cable Unipolar 4,0 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.pe40,  'Cable Unipolar 4,0 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    return {
        items,
        totalBocas: (estadoPlano.elementosElectricos || []).length,
        totalTramos: (estadoPlano.tramosElectricos || []).length,
        metrosCanoNeto: Number(metrosCanoNeto.toFixed(2)),
        metrosCanoConDesp
    };
}

function obtenerItemsComputoActivos() {
    const calc = calcularComputoElectrico25D();
    if (Array.isArray(estadoPlano.materialesEditados) && estadoPlano.materialesEditados.length > 0) {
        return {
            items: estadoPlano.materialesEditados,
            totalBocas: calc.totalBocas,
            totalTramos: calc.totalTramos,
            metrosCanoNeto: calc.metrosCanoNeto,
            metrosCanoConDesp: calc.metrosCanoConDesp,
            desactualizado: Boolean(estadoPlano.computoDesactualizado)
        };
    }
    return { ...calc, desactualizado: false };
}

function cambiarParametroComputoPlano(tipo, valor) {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    if (tipo === 'CANO') {
        elecUI.canoDiamActivo = valor;
    } else if (tipo === 'DESP') {
        const pct = parseInt(valor, 10);
        if (!isNaN(pct)) elecUI.desperdicioPct = pct;
    }
    estadoPlano.materialesEditados = null;
    estadoPlano.computoDesactualizado = false;
    abrirModalComputoElectrico();
}

function abrirModalComputoElectrico() {
    let modal = document.getElementById('modalComputoElectrico');
    if (!modal) {
        const div = document.createElement('div');
        div.innerHTML = `
            <div id="modalComputoElectrico" class="modal-overlay oculto gpu-accel" style="z-index:10015;" onclick="if(event.target === this) cerrarModalComputoElectrico()">
                <div class="corp-modal-card" style="max-width:740px; width:95vw; max-height:88vh; display:flex; flex-direction:column;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-boxes-stacked" style="color:var(--ngc-neon);"></i> Cómputo de Materiales 2.5D</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalComputoElectrico()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:10px; padding:8px; border-radius:8px; background:var(--ngc-bg-input); border:1px solid var(--ngc-privacy-border); font-size:0.78rem;">
                        <label style="display:inline-flex; align-items:center; gap:5px;">
                            <span>Caño:</span>
                            <select id="selCanoDiamComputo" class="cad-input-mini" style="width:auto;" onchange="cambiarParametroComputoPlano('CANO', this.value)">
                                <option value='3/4" (Ø 20mm)'>3/4" (Ø 20mm)</option>
                                <option value='7/8" (Ø 22mm)'>7/8" (Ø 22mm)</option>
                                <option value='1" (Ø 25mm)'>1" (Ø 25mm)</option>
                            </select>
                        </label>
                        <label style="display:inline-flex; align-items:center; gap:5px;">
                            <span>Desperdicio:</span>
                            <select id="selDespComputo" class="cad-input-mini" style="width:auto;" onchange="cambiarParametroComputoPlano('DESP', this.value)">
                                <option value="5">+5%</option>
                                <option value="10">+10%</option>
                                <option value="15">+15%</option>
                            </select>
                        </label>
                    </div>
                    <div id="contenidoModalComputoElectrico" style="flex:1; overflow-y:auto;"></div>
                    <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--ngc-privacy-border); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                        <button type="button" class="corp-btn-small cad-only-edit" onclick="recalcularComputoDesdeCero()">
                            <i class="fa-solid fa-rotate"></i> Recalcular desde Plano
                        </button>
                        <div style="display:flex; gap:8px;">
                            <button type="button" class="corp-btn-small cad-only-edit" onclick="cerrarModalComputoElectrico()">Cerrar</button>
                            <button type="button" class="corp-btn-small primary-action" onclick="enviarComputoPlanoAMateriales()">
                                <i class="fa-solid fa-share-from-square"></i> Enviar a Materiales
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(div);
        modal = document.getElementById('modalComputoElectrico');
    }

    const selCano = document.getElementById('selCanoDiamComputo');
    const selDesp = document.getElementById('selDespComputo');
    if (selCano) selCano.value = elecUI.canoDiamActivo;
    if (selDesp) selDesp.value = String(elecUI.desperdicioPct);
        const soloLectura = typeof cadUI !== 'undefined' && cadUI.soloLectura;
    if (selCano) selCano.disabled = soloLectura;
    if (selDesp) selDesp.disabled = soloLectura;
   
    const comp = obtenerItemsComputoActivos();
    const cont = document.getElementById('contenidoModalComputoElectrico');
    if (cont) {
        if (comp.items.length === 0) {
            cont.innerHTML = `<p style="text-align:center; padding:20px; color:var(--ngc-text-faded);">Insertá bocas y conectá cañerías para generar el cómputo automático.</p>`;
        } else {
            const avisoDesact = comp.desactualizado
                ? `<div style="margin-bottom:8px; padding:6px 10px; border-radius:6px; background:rgba(245,158,11,0.14); border:1px solid #f59e0b; font-size:0.75rem; color:#f59e0b;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Modificaste el plano después de editar en Materiales. Tocá <strong>Recalcular desde Plano</strong> para actualizar cantidades.
                   </div>`
                : '';

            const filas = comp.items.map((it, i) => `
                <tr>
                    <td style="padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border);">${i + 1}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border);">${escapeXmlPlano(it.rubro || 'Material')}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border); font-weight:600;">${escapeXmlPlano(it.material)}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border); text-align:right; font-weight:700;">${it.cantidad}</td>
                    <td style="padding:6px 8px; border-bottom:1px solid var(--ngc-privacy-border); text-align:center;">${escapeXmlPlano(it.unidad)}</td>
                </tr>
            `).join('');

            cont.innerHTML = `
                ${avisoDesact}
                <div style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:10px; font-size:0.78rem;">
                    <span><strong>Bocas / Cajas:</strong> ${comp.totalBocas}</span>
                    <span><strong>Tramos:</strong> ${comp.totalTramos}</span>
                    <span><strong>Caño Neto:</strong> ${comp.metrosCanoNeto} m</span>
                    <span><strong>Caño +${elecUI.desperdicioPct}%:</strong> ${comp.metrosCanoConDesp} m</span>
                </div>
                <table style="width:100%; border-collapse:collapse; font-size:0.80rem;">
                    <thead>
                        <tr style="background:var(--ngc-bg-input); text-align:left;">
                            <th style="padding:6px 8px;">#</th>
                            <th style="padding:6px 8px;">Rubro</th>
                            <th style="padding:6px 8px;">Material</th>
                            <th style="padding:6px 8px; text-align:right;">Cant.</th>
                            <th style="padding:6px 8px; text-align:center;">Unid.</th>
                        </tr>
                    </thead>
                    <tbody>${filas}</tbody>
                </table>
            `;
        }
    }

    modal.classList.remove('oculto');
}

function cerrarModalComputoElectrico() {
    document.getElementById('modalComputoElectrico')?.classList.add('oculto');
}

function recalcularComputoDesdeCero() {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    estadoPlano.materialesEditados = null;
    estadoPlano.computoDesactualizado = false;
    guardarEstadoLocalPlano();
    actualizarBadgeBotonComputo();
    abrirModalComputoElectrico();
}

function enviarComputoPlanoAMateriales() {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    const comp = obtenerItemsComputoActivos();
    if (!comp.items || comp.items.length === 0) {
        notificarCad('Sin Materiales', 'No hay ítems calculados para enviar.');
        return;
    }

    guardarEstadoLocalPlano();
    const paquete = {
        origen: 'plano',
        timestamp: Date.now(),
        cliNombre: estadoPlano.cliente?.nombre || '',
        cliDireccion: estadoPlano.cliente?.direccion || '',
        cliProyecto: estadoPlano.nombre || 'Plano Integral CAD',
        proyecto: estadoPlano.nombre || 'Plano Integral CAD',
        cliente: estadoPlano.cliente || null,
        items: comp.items.map((it, idx) => ({
            id: Date.now() + idx,
            rubro: it.rubro || 'Material',
            desc: it.material,
            cant: Number(it.cantidad || 1),
            unid: it.unidad || 'UNID',
            material: it.material,
            cantidad: Number(it.cantidad || 1),
            unidad: it.unidad || 'UNID',
            nota: it.nota || `Plano: ${estadoPlano.nombre}`
        }))
    };

    localStorage.setItem('villaser_computo_croquis', JSON.stringify(paquete));
    window.location.href = '../materiales/index.html?from=plano';
}

function verificarRetornoMaterialesPlano() {
   if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    const raw = localStorage.getItem('villaser_computo_croquis_return') || localStorage.getItem('villaser_computo_plano_return');
    if (!raw) return;
    try {
        const ret = JSON.parse(raw);
        if (ret.origen && ret.origen !== 'plano') return;
        if (Array.isArray(ret.items)) {
            estadoPlano.materialesEditados = ret.items.map(it => ({
                rubro: it.rubro || 'Material',
                material: it.desc || it.material || 'Material',
                cantidad: Number(it.cant ?? it.cantidad ?? 1),
                unidad: it.unid || it.unidad || 'UNID',
                nota: it.nota || 'Editado en Materiales'
            }));
            estadoPlano.computoDesactualizado = false;
            guardarEstadoLocalPlano();
            actualizarBadgeBotonComputo();
            notificarCad('Materiales Sincronizados', 'Se actualizaron los materiales editados desde el catálogo.');
        }
    } catch (e) {
        console.warn('Error leyendo retorno de materiales en Plano:', e);
    } finally {
        localStorage.removeItem('villaser_computo_croquis_return');
        localStorage.removeItem('villaser_computo_plano_return');
    }
}
