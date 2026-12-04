/* ==========================================================================
   VILLASER GESTIÓN - MOTOR ELÉCTRICO CAD INTEGRAL (ETAPA 2)
   - Símbolos vectoriales IRAM / IEC 60617 embebidos 100% offline
   - Imán a doble cara de muro con detección de ambiente y aberturas
   - Trazado de cañerías por circuito (Techo / Pared / Contrapiso)
   - Cómputo 2.5D real + Puente Bidireccional con Potencia y Materiales
   - Atajos: [Tab/2] Etapa | [B] Boca | [A] Aplique | [T] Toma | [D] Doble |
             [E] Toma 20A | [L] Llave 1P | [G] Tablero | [K] Caño
   ========================================================================== */

const ALTURAS_Z_DEFECTO = {
    BOCA_TECHO: 2.60,
    APLIQUE: 2.10,
    TOMA_SIMPLE: 0.30,
    TOMA_DOBLE: 0.30,
    TOMA_ESPECIAL: 1.10,
    LLAVE_1P: 1.10,
    LLAVE_2P: 1.10,
    LLAVE_3P: 1.10,
    LLAVE_COMB: 1.10,
    TABLERO: 1.60,
    CAJA_PASO: 2.40
};

const CATALOGO_ELEM_IRAM = {
    BOCA_TECHO:    { nombre: 'Boca de Techo (Centro)',     prefijo: 'B',  montaje: 'TECHO', circuitoDef: 'C1', caja: 'Octogonal Grande',   modulos: [] },
    APLIQUE:       { nombre: 'Aplique de Pared',           prefijo: 'AP', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Octogonal Chica',    modulos: [] },
    TOMA_SIMPLE:   { nombre: 'Tomacorriente Simple 10A',   prefijo: 'T',  montaje: 'MURO',  circuitoDef: 'C2', caja: 'Rectangular 10×5',   modulos: ['1× Módulo Toma 10A (IRAM 2071)'] },
    TOMA_DOBLE:    { nombre: 'Tomacorriente Doble 2×10A',  prefijo: 'TD', montaje: 'MURO',  circuitoDef: 'C2', caja: 'Rectangular 10×5',   modulos: ['2× Módulos Toma 10A (IRAM 2071)'] },
    TOMA_ESPECIAL: { nombre: 'Toma Uso Especial 20A',      prefijo: 'TE', montaje: 'MURO',  circuitoDef: 'C3', caja: 'Rectangular 10×5',   modulos: ['1× Módulo Toma 20A (IRAM 2071)'] },
    LLAVE_1P:      { nombre: 'Llave Interruptora 1 Punto', prefijo: 'LL', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Rectangular 10×5',   modulos: ['1× Módulo Punto 10A (IRAM 2007)'] },
    LLAVE_2P:      { nombre: 'Llave Interruptora 2 Puntos',prefijo: 'LL', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Rectangular 10×5',   modulos: ['2× Módulos Punto 10A (IRAM 2007)'] },
    LLAVE_3P:      { nombre: 'Llave Interruptora 3 Puntos',prefijo: 'LL', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Rectangular 10×5',   modulos: ['3× Módulos Punto 10A (IRAM 2007)'] },
    LLAVE_COMB:    { nombre: 'Llave Combinación',          prefijo: 'LC', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Rectangular 10×5',   modulos: ['1× Módulo Combinación 10A'] },
    TABLERO:       { nombre: 'Tablero Seccional / Princ.', prefijo: 'TS', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Gabinete DIN Embutir', modulos: [] },
    CAJA_PASO:     { nombre: 'Caja de Paso / Derivación',  prefijo: 'CP', montaje: 'MURO',  circuitoDef: 'C1', caja: 'Caja Cuadrada 10×10',  modulos: [] }
};

const elecUI = {
    etapaActiva: 'ARQUITECTURA', // 'ARQUITECTURA' | 'ELECTRICIDAD'
    circuitoActivo: 'C1',
    recorridoActivo: 'AUTO',     // 'AUTO' | 'TECHO' | 'PARED' | 'CONTRAPISO'
    origenTramoId: null,
    desperdicioPct: 10,
    snapMuroActual: null,        // Preview magnético sobre doble cara de muro
    arrastrandoElemId: null,
    arrastreMovido: false
};

let motorElectricoInicializado = false;

// ==========================================================================
// 1. INICIALIZACIÓN DE CAPAS SVG, BARRA DE ETAPA 2 Y MODALES
// ==========================================================================
function iniciarMotorElectrico() {
    if (motorElectricoInicializado) return;
    motorElectricoInicializado = true;

    asegurarEstructuraElectricaEstado();
    inyectarCapasSvgElectricas();
    inyectarBarraYModalesElectricos();
    inicializarEventosLienzoElectrico();
    inicializarAtajosTecladoElectricos();
    renderizarCapaElectrica();
    verificarRetornoDesdeMaterialesPlano();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarMotorElectrico);
} else {
    iniciarMotorElectrico();
}

function asegurarEstructuraElectricaEstado() {
    if (typeof estadoPlano === 'undefined') return;

    if (!Array.isArray(estadoPlano.circuitos) || estadoPlano.circuitos.length === 0) {
        estadoPlano.circuitos = [
            { id: 'C1', nombre: 'C1 - IUG General', tipo: 'IUG', seccion: 1.5, color: '#2563eb' },
            { id: 'C2', nombre: 'C2 - TUG General', tipo: 'TUG', seccion: 2.5, color: '#059669' },
            { id: 'C3', nombre: 'C3 - TUE Cocina',  tipo: 'TUE', seccion: 4.0, color: '#d97706' },
            { id: 'C4', nombre: 'C4 - ACU Aire',    tipo: 'ACU', seccion: 2.5, color: '#dc2626' }
        ];
    } else {
        estadoPlano.circuitos = estadoPlano.circuitos.map(c => ({
            tipo: c.tipo || (c.id === 'C1' ? 'IUG' : (c.id === 'C3' ? 'TUE' : (c.id === 'C4' ? 'ACU' : 'TUG'))),
            seccion: c.seccion || (c.id === 'C1' ? 1.5 : (c.id === 'C3' ? 4.0 : 2.5)),
            ...c
        }));
    }
    if (!Array.isArray(estadoPlano.elementosElectricos)) estadoPlano.elementosElectricos = [];
    if (!Array.isArray(estadoPlano.tramosElectricos)) estadoPlano.tramosElectricos = [];
    if (estadoPlano.materialesEditados === undefined) estadoPlano.materialesEditados = null;
    if (estadoPlano.computoDesactualizado === undefined) estadoPlano.computoDesactualizado = false;
    if (typeof cadUI !== 'undefined' && cadUI.capas && cadUI.capas.electricidad === undefined) {
        cadUI.capas.electricidad = true;
    }
}

function marcarComputoDesactualizadoSiCorresponde() {
    if (Array.isArray(estadoPlano.materialesEditados) && estadoPlano.materialesEditados.length > 0) {
        estadoPlano.computoDesactualizado = true;
    }
}

function inyectarCapasSvgElectricas() {
    const vp = document.getElementById('viewportTransformGroup');
    if (!vp) return;
    const layerHandles = document.getElementById('layerHandles');

    if (!document.getElementById('layerTramosElectricos')) {
        const gTramos = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gTramos.id = 'layerTramosElectricos';
        if (layerHandles) vp.insertBefore(gTramos, layerHandles);
        else vp.appendChild(gTramos);
    }
    if (!document.getElementById('layerElementosElectricos')) {
        const gElems = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gElems.id = 'layerElementosElectricos';
        if (layerHandles) vp.insertBefore(gElems, layerHandles);
        else vp.appendChild(gElems);
    }
}

function inyectarBarraYModalesElectricos() {
    if (document.getElementById('elecStageSwitcher')) return;

    const btnSelRef = document.getElementById('tool-SELECCIONAR') || document.querySelector('.cad-tool-btn');
    const toolbar = document.getElementById('cadTopToolbar')
        || document.querySelector('.cad-toolbar')
        || document.querySelector('.cad-topbar')
        || (btnSelRef ? (btnSelRef.closest('header, nav, .cad-topbar, .cad-header, .cad-toolbar') || btnSelRef.parentElement) : null);

    // 1. Selector de Etapa 1 (Arquitectura) vs Etapa 2 (Electricidad)
    const switcher = document.createElement('div');
    switcher.id = 'elecStageSwitcher';
    switcher.style.cssText = 'display:inline-flex; align-items:center; gap:4px; background:var(--ngc-bg-input); padding:3px; border-radius:8px; border:1px solid var(--ngc-privacy-border); margin-right:4px; flex-shrink:0;';
    switcher.innerHTML = `
        <button type="button" id="btnEtapaArq" class="corp-btn-small primary-action" style="padding:4px 8px; font-size:0.73rem;" onclick="cambiarEtapaPlano('ARQUITECTURA')" title="Etapa 1: Muros, ambientes y aberturas">
            <i class="fa-solid fa-vector-square"></i> 1. Arquitectura
        </button>
        <button type="button" id="btnEtapaElec" class="corp-btn-small" style="padding:4px 8px; font-size:0.73rem;" onclick="cambiarEtapaPlano('ELECTRICIDAD')" title="Etapa 2: Bocas, tomas, llaves y cañerías (Atajo: Tab o 2)">
            <i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> 2. Electricidad
        </button>
    `;

    // 2. Cinta de herramientas eléctricas (Etapa 2) con catálogo IRAM completo
    const ribbon = document.createElement('div');
    ribbon.id = 'elecRibbonToolbar';
    ribbon.className = 'oculto';
    ribbon.style.cssText = 'display:none; flex-wrap:wrap; align-items:center; gap:5px; padding:6px 10px; background:var(--ngc-glass); border-bottom:1px solid var(--ngc-privacy-border); z-index:25; width:100%; box-sizing:border-box;';
    ribbon.innerHTML = `
        <button type="button" id="tool-ELEC_SELECCIONAR" class="cad-tool-btn elec-tool-btn active" onclick="seleccionarHerramientaElectrica('SELECCIONAR')" title="Seleccionar o mover cajas (Esc / V)">
            <i class="fa-solid fa-arrow-pointer"></i><span>Sel. (V)</span>
        </button>
        <div style="width:1px; height:22px; background:var(--ngc-privacy-border);"></div>
        <button type="button" id="tool-ELEC_BOCA_TECHO" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_BOCA_TECHO')" title="Boca de Techo / Centro (Atajo: B)">
            <i class="fa-regular fa-sun"></i><span>Boca (B)</span>
        </button>
        <button type="button" id="tool-ELEC_APLIQUE" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_APLIQUE')" title="Aplique de Pared (Atajo: A)">
            <i class="fa-solid fa-lightbulb"></i><span>Aplique (A)</span>
        </button>
        <button type="button" id="tool-ELEC_TOMA_SIMPLE" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_SIMPLE')" title="Tomacorriente Simple 10A (Atajo: T)">
            <i class="fa-solid fa-plug"></i><span>Toma (T)</span>
        </button>
        <button type="button" id="tool-ELEC_TOMA_DOBLE" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_DOBLE')" title="Tomacorriente Doble 2×10A (Atajo: D)">
            <i class="fa-solid fa-plug-circle-plus"></i><span>Doble (D)</span>
        </button>
        <button type="button" id="tool-ELEC_TOMA_ESPECIAL" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TOMA_ESPECIAL')" title="Toma Especial 20A / ACU (Atajo: E)">
            <i class="fa-solid fa-plug-circle-bolt"></i><span>20A (E)</span>
        </button>
        <button type="button" id="tool-ELEC_LLAVE_1P" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_1P')" title="Llave 1 Punto (Atajo: L)">
            <i class="fa-solid fa-toggle-on"></i><span>Llave (L)</span>
        </button>
        <button type="button" id="tool-ELEC_LLAVE_2P" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_2P')" title="Llave 2 Puntos">
            <i class="fa-solid fa-sliders"></i><span>2P</span>
        </button>
        <button type="button" id="tool-ELEC_LLAVE_3P" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_3P')" title="Llave 3 Puntos">
            <i class="fa-solid fa-bars-staggered"></i><span>3P</span>
        </button>
        <button type="button" id="tool-ELEC_LLAVE_COMB" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_LLAVE_COMB')" title="Llave Combinación">
            <i class="fa-solid fa-code-branch"></i><span>Comb.</span>
        </button>
        <button type="button" id="tool-ELEC_TABLERO" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TABLERO')" title="Tablero TP / TS (Atajo: G)">
            <i class="fa-solid fa-table-cells"></i><span>Tablero (G)</span>
        </button>
        <button type="button" id="tool-ELEC_CAJA_PASO" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_CAJA_PASO')" title="Caja de Paso / Derivación">
            <i class="fa-regular fa-square-plus"></i><span>Paso</span>
        </button>
        <div style="width:1px; height:22px; background:var(--ngc-privacy-border);"></div>
        <button type="button" id="tool-ELEC_TRAMO" class="cad-tool-btn elec-tool-btn" onclick="seleccionarHerramientaElectrica('ELEC_TRAMO')" title="Unir cajas con cañería / cable (Atajo: K)">
            <i class="fa-solid fa-bezier-curve"></i><span>Caño (K)</span>
        </button>
        <select id="selCircuitoActivoElec" class="cad-input-mini" style="width:auto; min-width:132px; font-weight:700;" onchange="elecUI.circuitoActivo = this.value;" title="Circuito activo">
        </select>
        <select id="selRecorridoActivoElec" class="cad-input-mini" style="width:auto; min-width:105px;" onchange="elecUI.recorridoActivo = this.value;" title="Modo de canalización">
            <option value="AUTO">Trazo: Auto</option>
            <option value="TECHO">Por Techo (Losa)</option>
            <option value="PARED">Por Pared</option>
            <option value="CONTRAPISO">Por Contrapiso</option>
        </select>
        <button type="button" class="corp-btn-small" onclick="abrirModalCircuitosPlano()" title="Gestionar circuitos o importar de Potencia">
            <i class="fa-solid fa-bolt"></i> Circuitos
        </button>
        <button type="button" id="btnAbrirComputoElec" class="corp-btn-small success-btn" onclick="abrirModalComputoElectrico()" title="Ver cómputo 2.5D y editar/cotizar en Materiales">
            <i class="fa-solid fa-calculator"></i> Cómputo 2.5D
        </button>
    `;

    if (toolbar && toolbar.parentNode) {
        toolbar.insertBefore(switcher, toolbar.firstChild);
        toolbar.parentNode.insertBefore(ribbon, toolbar.nextSibling);
    } else {
        const wrap = document.getElementById('cadCanvasWrapper');
        if (wrap && wrap.parentNode) {
            const fallbackBar = document.createElement('div');
            fallbackBar.style.cssText = 'display:flex; align-items:center; gap:8px; padding:6px 10px; background:var(--ngc-glass); border-bottom:1px solid var(--ngc-privacy-border);';
            fallbackBar.appendChild(switcher);
            wrap.parentNode.insertBefore(fallbackBar, wrap);
            wrap.parentNode.insertBefore(ribbon, wrap);
        }
    }

    actualizarSelectCircuitosUI();

    // 3. Modales de Gestión de Circuitos y Cómputo 2.5D <-> Materiales (con clases oficiales PWA)
    if (!document.getElementById('modalCircuitosPlano')) {
        const modalesDiv = document.createElement('div');
        modalesDiv.innerHTML = `
            <div id="modalCircuitosPlano" class="modal-overlay oculto gpu-accel" style="z-index:10000;" onclick="if(event.target === this) cerrarModalCircuitosPlano()">
                <div class="corp-modal-card" style="max-width:520px; width:94%;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> Circuitos Eléctricos del Plano</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalCircuitosPlano()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div style="display:flex; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
                        <button type="button" class="corp-btn-small primary-action" onclick="agregarNuevoCircuitoPlano()">
                            <i class="fa-solid fa-plus"></i> Nuevo Circuito
                        </button>
                        <button type="button" class="corp-btn-small" onclick="importarCircuitosDesdePotencia()">
                            <i class="fa-solid fa-file-import" style="color:#f59e0b;"></i> Importar de Potencia
                        </button>
                    </div>
                    <div id="listaCircuitosModalPlano" style="max-height:290px; overflow-y:auto; display:flex; flex-direction:column; gap:8px;"></div>
                </div>
            </div>

            <div id="modalComputoElectrico" class="modal-overlay oculto gpu-accel" style="z-index:10000;" onclick="if(event.target === this) cerrarModalComputoElectrico()">
                <div class="corp-modal-card" style="max-width:720px; width:95%;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-calculator corp-accent-color"></i> Cómputo 2.5D de Cañerías, Cables y Materiales</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalComputoElectrico()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; padding:8px 10px; background:var(--ngc-bg-input); border:1px solid var(--ngc-privacy-border); border-radius:8px;">
                        <div style="display:flex; align-items:center; gap:6px; font-size:0.78rem;">
                            <span>Desperdicio obra:</span>
                            <select id="selDesperdicioElec" class="cad-input-mini" style="width:auto;" onchange="elecUI.desperdicioPct = parseInt(this.value,10) || 10; renderizarTablaComputoElectrico();">
                                <option value="5" ${elecUI.desperdicioPct === 5 ? 'selected' : ''}>+5%</option>
                                <option value="10" ${elecUI.desperdicioPct === 10 ? 'selected' : ''}>+10%</option>
                                <option value="15" ${elecUI.desperdicioPct === 15 ? 'selected' : ''}>+15%</option>
                            </select>
                        </div>
                        <div id="kpiResumenComputoElec" style="font-size:0.78rem; font-weight:700; color:var(--ngc-neon);"></div>
                    </div>
                    <div id="bannerEstadoCatalogoPlano"></div>
                    <div id="contenedorTablaComputoElec" style="max-height:330px; overflow-y:auto; border:1px solid var(--ngc-privacy-border); border-radius:8px; padding:6px;"></div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:12px; flex-wrap:wrap;">
                        <div id="zonaBotonResetComputo"></div>
                        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-left:auto;">
                            <button type="button" class="corp-btn-small" onclick="copiarComputoWhatsApp()">
                                <i class="fa-brands fa-whatsapp" style="color:#22c55e;"></i> Copiar Lista
                            </button>
                            <button type="button" class="corp-btn-small primary-action" onclick="enviarComputoPlanoAMateriales()">
                                <i class="fa-solid fa-boxes-stacked"></i> Editar / Cotizar en Materiales
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalesDiv);
    }
}

// ==========================================================================
// 2. CAMBIO DE ETAPA (ARQUITECTURA <-> ELECTRICIDAD) Y ATAJOS DE TECLADO
// ==========================================================================
function cambiarEtapaPlano(etapa) {
    elecUI.etapaActiva = etapa;
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;
    cadUI.seleccion = null;

    const esElec = etapa === 'ELECTRICIDAD';
    document.getElementById('btnEtapaArq')?.classList.toggle('primary-action', !esElec);
    document.getElementById('btnEtapaElec')?.classList.toggle('primary-action', esElec);

    const ribbon = document.getElementById('elecRibbonToolbar');
    if (ribbon) {
        ribbon.classList.toggle('oculto', !esElec);
        ribbon.style.display = esElec ? 'flex' : 'none';
    }

    ['AMBIENTE', 'MURO', 'PUERTA', 'VENTANA', 'COTA'].forEach(t => {
        const b = document.getElementById(`tool-${t}`);
        if (b) b.style.display = esElec ? 'none' : '';
    });

    if (esElec) {
        seleccionarHerramientaElectrica('SELECCIONAR');
    } else {
        seleccionarHerramienta('SELECCIONAR');
    }
    renderizarTodoPlano();
}

function seleccionarHerramientaElectrica(nombre) {
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;

    document.querySelectorAll('.elec-tool-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`tool-${nombre === 'SELECCIONAR' ? 'ELEC_SELECCIONAR' : nombre}`);
    if (btn) btn.classList.add('active');

    if (nombre === 'SELECCIONAR') {
        seleccionarHerramienta('SELECCIONAR');
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) hud.innerHTML = `<i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> Clic en símbolo/caño para editar • Atajos: [B] Boca [T] Toma [D] Doble [L] Llave [K] Caño`;
        return;
    }

    cadUI.herramienta = nombre;
    cadUI.dibujoActivo = null;
    cadUI.interaccion = null;

    const ayudas = {
        ELEC_BOCA_TECHO: 'Hacé clic en el centro o cualquier punto del ambiente para colocar Boca de Techo [B]',
        ELEC_APLIQUE: 'Acercate a cualquier cara del muro (imán doble cara) y hacé clic para colocar Aplique [A]',
        ELEC_TOMA_SIMPLE: 'Acercate a la cara del muro donde va el Toma 10A y hacé clic [T]',
        ELEC_TOMA_DOBLE: 'Acercate a la cara del muro donde va el Toma Doble 2×10A y hacé clic [D]',
        ELEC_TOMA_ESPECIAL: 'Acercate a la cara del muro donde va el Toma Especial 20A y hacé clic [E]',
        ELEC_LLAVE_1P: 'Acercate a la cara del muro (se imanta a 0,15 m de puertas) y hacé clic [L]',
        ELEC_LLAVE_2P: 'Acercate a la cara del muro para insertar Llave de 2 Puntos',
        ELEC_LLAVE_3P: 'Acercate a la cara del muro para insertar Llave de 3 Puntos',
        ELEC_LLAVE_COMB: 'Acercate a la cara del muro para insertar Llave de Combinación',
        ELEC_TABLERO: 'Acercate a la cara del muro donde se embute el Tablero TP/TS [G]',
        ELEC_CAJA_PASO: 'Acercate a un muro o techo para insertar Caja de Paso',
        ELEC_TRAMO: 'Hacé clic en la caja/boca de origen y luego clic en la caja destino para tender caño [K]'
    };
    const hud = document.getElementById('hudAyudaHerramienta');
    if (hud) hud.innerHTML = `<i class="fa-solid fa-circle-info"></i> ${ayudas[nombre] || ''}`;
    renderizarTodoPlano();
}

function inicializarAtajosTecladoElectricos() {
    window.addEventListener('keydown', (e) => {
        if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;

        if (e.key === 'Tab' || e.key === '2') {
            e.preventDefault();
            const siguiente = elecUI.etapaActiva === 'ELECTRICIDAD' ? 'ARQUITECTURA' : 'ELECTRICIDAD';
            cambiarEtapaPlano(siguiente);
            return;
        }
        if (e.key === '1' && elecUI.etapaActiva === 'ELECTRICIDAD') {
            e.preventDefault();
            cambiarEtapaPlano('ARQUITECTURA');
            return;
        }

        const k = e.key.toLowerCase();

        if ((k === 'escape' || k === 'v') && elecUI.etapaActiva === 'ELECTRICIDAD') {
            cerrarModalCircuitosPlano();
            cerrarModalComputoElectrico();
            seleccionarHerramientaElectrica('SELECCIONAR');
            return;
        }

        const mapaElec = {
            b: 'ELEC_BOCA_TECHO',
            a: 'ELEC_APLIQUE',
            t: 'ELEC_TOMA_SIMPLE',
            d: 'ELEC_TOMA_DOBLE',
            e: 'ELEC_TOMA_ESPECIAL',
            l: 'ELEC_LLAVE_1P',
            g: 'ELEC_TABLERO',
            k: 'ELEC_TRAMO'
        };

        const toolElec = mapaElec[k];
        if (toolElec) {
            e.preventDefault();
            if (elecUI.etapaActiva !== 'ELECTRICIDAD') {
                cambiarEtapaPlano('ELECTRICIDAD');
            }
            seleccionarHerramientaElectrica(toolElec);
        }
    });
}

// ==========================================================================
// 3. IMÁN A DOBLE CARA DE MURO + DETECCIÓN DE AMBIENTE Y MARCO DE PUERTA
// ==========================================================================
function calcularImanDobleCaraMuro(wx, wy, umbral = 0.65) {
    let mejor = null;

    estadoPlano.muros.forEach(m => {
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.20) return;

        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;

        let t = ((wx - m.x1) * ux + (wy - m.y1) * uy) / len;
        t = Math.max(0.08 / len, Math.min(1 - 0.08 / len, t));

        let distSobreMuro = t * len;
        estadoPlano.aberturas.filter(a => a.muroId === m.id && a.tipo === 'PUERTA').forEach(puerta => {
            const pIzq = Math.max(0.08, puerta.offset - 0.15);
            const pDer = Math.min(len - 0.08, puerta.offset + puerta.ancho + 0.15);
            if (Math.abs(distSobreMuro - pIzq) < 0.18) distSobreMuro = pIzq;
            else if (Math.abs(distSobreMuro - pDer) < 0.18) distSobreMuro = pDer;
        });

        if (cadUI.snapActivo) {
            distSobreMuro = Math.max(0.08, Math.min(len - 0.08, redondearPaso(distSobreMuro, 0.05)));
        }
        t = distSobreMuro / len;

        const projX = m.x1 + ux * distSobreMuro;
        const projY = m.y1 + uy * distSobreMuro;

        const distFirmada = (wx - projX) * nx + (wy - projY) * ny;
        const distAbs = Math.abs(distFirmada);

        if (distAbs <= umbral) {
            const lado = distFirmada >= 0 ? 1 : -1;
            const mediaCara = (m.espesor || 0.15) / 2;
            const caraX = projX + nx * (lado * mediaCara);
            const caraY = projY + ny * (lado * mediaCara);
            const rotacion = Math.atan2(lado * ny, lado * nx) * (180 / Math.PI);

            if (!mejor || distAbs < mejor.dist) {
                mejor = {
                    muro: m,
                    t: Number(t.toFixed(4)),
                    distMuro: Number(distSobreMuro.toFixed(3)),
                    lado,
                    x: Number(caraX.toFixed(3)),
                    y: Number(caraY.toFixed(3)),
                    rotacion: Number(rotacion.toFixed(1)),
                    dist: distAbs
                };
            }
        }
    });

    return mejor;
}

function detectarAmbienteEnPunto(x, y) {
    return estadoPlano.ambientes.find(a =>
        x >= a.x - 0.02 && x <= a.x + a.ancho + 0.02 &&
        y >= a.y - 0.02 && y <= a.y + a.largo + 0.02
    ) || null;
}

function sincronizarElementosConMuros() {
    estadoPlano.elementosElectricos.forEach(el => {
        if (!el.muroId) return;
        const m = estadoPlano.muros.find(w => w.id === el.muroId);
        if (!m) return;

        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len = Math.hypot(dx, dy);
        if (len < 0.10) return;

        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const t = Math.max(0.02, Math.min(0.98, el.t ?? 0.5));
        const lado = el.lado || 1;
        const mediaCara = (m.espesor || 0.15) / 2;

        el.x = Number((m.x1 + dx * t + nx * (lado * mediaCara)).toFixed(3));
        el.y = Number((m.y1 + dy * t + ny * (lado * mediaCara)).toFixed(3));
        el.rotacion = Number((Math.atan2(lado * ny, lado * nx) * (180 / Math.PI)).toFixed(1));
    });
}

// ==========================================================================
// 4. EVENTOS DEL LIENZO EN MODO ELECTRICIDAD
// ==========================================================================
function inicializarEventosLienzoElectrico() {
    const wrap = document.getElementById('cadCanvasWrapper');
    if (!wrap) return;

    wrap.addEventListener('mousedown', (e) => {
        if (e.button === 2 && elecUI.etapaActiva === 'ELECTRICIDAD') {
            e.preventDefault();
            e.stopPropagation();
            if (elecUI.origenTramoId) {
                elecUI.origenTramoId = null;
                renderizarTodoPlano();
            } else {
                seleccionarHerramientaElectrica('SELECCIONAR');
            }
            return;
        }

        if (e.button !== 0 || cadUI.espacioPresionado || cadUI.herramienta === 'PAN') return;

        const rect = wrap.getBoundingClientRect();
        const mundoRaw = pantallaAMundo(e.clientX - rect.left, e.clientY - rect.top);
        const h = cadUI.herramienta;

        if (h === 'SELECCIONAR') {
            const targetEl = e.target.closest('[data-cad-tipo="ELEM_ELEC"]');
            if (targetEl) {
                const id = targetEl.getAttribute('data-cad-id');
                cadUI.seleccion = { tipo: 'ELEM_ELEC', id };
                elecUI.arrastrandoElemId = id;
                elecUI.arrastreMovido = false;
                renderizarTodoPlano();
                e.stopPropagation();
                return;
            }
            const targetTramo = e.target.closest('[data-cad-tipo="TRAMO_ELEC"]');
            if (targetTramo) {
                const id = targetTramo.getAttribute('data-cad-id');
                cadUI.seleccion = { tipo: 'TRAMO_ELEC', id };
                renderizarTodoPlano();
                e.stopPropagation();
            }
            return;
        }

        if (h.startsWith('ELEC_') && h !== 'ELEC_TRAMO') {
            const tipoSym = h.replace('ELEC_', '');
            const meta = CATALOGO_ELEM_IRAM[tipoSym];
            if (!meta) return;

            let posX = redondearPaso(mundoRaw.x, cadUI.pasoGrilla);
            let posY = redondearPaso(mundoRaw.y, cadUI.pasoGrilla);
            let rotacion = 0;
            let muroId = null;
            let tMuro = null;
            let ladoMuro = 1;

            if (meta.montaje === 'MURO') {
                const iman = calcularImanDobleCaraMuro(mundoRaw.x, mundoRaw.y, 0.75);
                if (!iman && tipoSym !== 'CAJA_PASO') {
                    notificarCad('Acercate a un muro', 'Apoyá el cursor sobre la cara del muro donde querés fijar la caja.');
                    return;
                }
                if (iman) {
                    posX = iman.x;
                    posY = iman.y;
                    rotacion = iman.rotacion;
                    muroId = iman.muro.id;
                    tMuro = iman.t;
                    ladoMuro = iman.lado;
                }
            } else if (tipoSym === 'BOCA_TECHO') {
                const amb = detectarAmbienteEnPunto(mundoRaw.x, mundoRaw.y);
                if (amb) {
                    const cx = amb.x + amb.ancho / 2;
                    const cy = amb.y + amb.largo / 2;
                    if (Math.hypot(mundoRaw.x - cx, mundoRaw.y - cy) < 0.45) {
                        posX = Number(cx.toFixed(3));
                        posY = Number(cy.toFixed(3));
                    }
                }
            }

            guardarSnapshotUndo();
            const cantTipo = estadoPlano.elementosElectricos.filter(x => x.tipo === tipoSym).length + 1;
            const probeX = posX + Math.cos((rotacion * Math.PI) / 180) * 0.18;
            const probeY = posY + Math.sin((rotacion * Math.PI) / 180) * 0.18;
            const ambContenedor = detectarAmbienteEnPunto(probeX, probeY) || detectarAmbienteEnPunto(posX, posY);

            let zDefault = ALTURAS_Z_DEFECTO[tipoSym] ?? 1.10;
            if (tipoSym === 'BOCA_TECHO' && ambContenedor?.alto) zDefault = ambContenedor.alto;

            const nuevoElem = {
                id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 999),
                tipo: tipoSym,
                tag: `${meta.prefijo}${cantTipo}`,
                circuitoId: elecUI.circuitoActivo || meta.circuitoDef,
                x: posX,
                y: posY,
                z: zDefault,
                rotacion,
                muroId,
                t: tMuro,
                lado: ladoMuro,
                ambienteId: ambContenedor ? ambContenedor.id : null,
                letraEncendido: tipoSym.startsWith('LLAVE_') || tipoSym === 'BOCA_TECHO' || tipoSym === 'APLIQUE' ? 'a' : '',
                modulos: [...meta.modulos]
            };

            estadoPlano.elementosElectricos.push(nuevoElem);
            cadUI.seleccion = { tipo: 'ELEM_ELEC', id: nuevoElem.id };
            marcarComputoDesactualizadoSiCorresponde();
            guardarEstadoLocalPlano();
            renderizarTodoPlano();
            return;
        }

        if (h === 'ELEC_TRAMO') {
            const targetEl = e.target.closest('[data-cad-tipo="ELEM_ELEC"]');
            if (!targetEl) {
                notificarCad('Seleccioná una caja', 'Hacé clic sobre una boca, llave, toma o tablero.');
                return;
            }
            const elemId = targetEl.getAttribute('data-cad-id');
            if (!elecUI.origenTramoId) {
                elecUI.origenTramoId = elemId;
                cadUI.seleccion = { tipo: 'ELEM_ELEC', id: elemId };
                notificarCad('Origen fijado', 'Ahora hacé clic en la caja o boca destino para cerrar el tramo.');
                renderizarTodoPlano();
            } else if (elecUI.origenTramoId !== elemId) {
                crearTramoElectrico(elecUI.origenTramoId, elemId);
                elecUI.origenTramoId = null;
                renderizarTodoPlano();
            }
        }
    }, true);

    window.addEventListener('mousemove', (e) => {
        const rect = wrap.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const mundoRaw = pantallaAMundo(sx, sy);

        if (elecUI.arrastrandoElemId) {
            const el = estadoPlano.elementosElectricos.find(x => x.id === elecUI.arrastrandoElemId);
            if (!el) return;
            if (!elecUI.arrastreMovido && Math.hypot(mundoRaw.x - el.x, mundoRaw.y - el.y) > 0.04) {
                guardarSnapshotUndo();
                elecUI.arrastreMovido = true;
            }
            if (!elecUI.arrastreMovido) return;

            const meta = CATALOGO_ELEM_IRAM[el.tipo];
            if (meta && meta.montaje === 'MURO') {
                const iman = calcularImanDobleCaraMuro(mundoRaw.x, mundoRaw.y, 0.85);
                if (iman) {
                    el.x = iman.x;
                    el.y = iman.y;
                    el.rotacion = iman.rotacion;
                    el.muroId = iman.muro.id;
                    el.t = iman.t;
                    el.lado = iman.lado;
                }
            } else {
                el.x = redondearPaso(mundoRaw.x, cadUI.pasoGrilla);
                el.y = redondearPaso(mundoRaw.y, cadUI.pasoGrilla);
            }
            renderizarTodoPlano();
            return;
        }

        if (sx < 0 || sy < 0 || sx > rect.width || sy > rect.height) return;

        if (cadUI.herramienta && cadUI.herramienta.startsWith('ELEC_') && cadUI.herramienta !== 'ELEC_TRAMO') {
            const tipoSym = cadUI.herramienta.replace('ELEC_', '');
            const meta = CATALOGO_ELEM_IRAM[tipoSym];
            if (meta && meta.montaje === 'MURO') {
                elecUI.snapMuroActual = calcularImanDobleCaraMuro(mundoRaw.x, mundoRaw.y, 0.75);
            } else {
                let px = redondearPaso(mundoRaw.x, cadUI.pasoGrilla);
                let py = redondearPaso(mundoRaw.y, cadUI.pasoGrilla);
                if (tipoSym === 'BOCA_TECHO') {
                    const amb = detectarAmbienteEnPunto(mundoRaw.x, mundoRaw.y);
                    if (amb) {
                        const cx = amb.x + amb.ancho / 2;
                        const cy = amb.y + amb.largo / 2;
                        if (Math.hypot(mundoRaw.x - cx, mundoRaw.y - cy) < 0.45) {
                            px = Number(cx.toFixed(3));
                            py = Number(cy.toFixed(3));
                        }
                    }
                }
                elecUI.snapMuroActual = {
                    x: px,
                    y: py,
                    rotacion: 0,
                    libre: true
                };
            }
            renderizarPreview();
        } else if (cadUI.herramienta === 'ELEC_TRAMO' && elecUI.origenTramoId) {
            renderizarPreview();
        }
    });

    window.addEventListener('mouseup', () => {
        if (elecUI.arrastrandoElemId) {
            const movido = elecUI.arrastreMovido;
            elecUI.arrastrandoElemId = null;
            elecUI.arrastreMovido = false;
            if (movido) {
                marcarComputoDesactualizadoSiCorresponde();
                guardarEstadoLocalPlano();
                renderizarTodoPlano();
            }
        }
    });
}

// ==========================================================================
// 5. CREACIÓN DE TRAMOS, DETECCIÓN DE ABERTURAS Y ROL DE CONDUCTORES
// ==========================================================================
function detectarObstruccionAberturaEnMuro(muroId, distA, distB, zPromedio) {
    const dMin = Math.min(distA, distB);
    const dMax = Math.max(distA, distB);
    const aberturas = estadoPlano.aberturas.filter(a => a.muroId === muroId);

    for (const ab of aberturas) {
        const abIni = ab.offset;
        const abFin = ab.offset + ab.ancho;
        const hayCruce = Math.max(dMin, abIni) < Math.min(dMax, abFin);
        if (!hayCruce) continue;

        if (ab.tipo === 'PUERTA') {
            return { bloqueado: true, motivo: 'Puerta en el recorrido horizontal' };
        }
        if (ab.tipo === 'VENTANA' && zPromedio > 0.85) {
            return { bloqueado: true, motivo: 'Ventana en el recorrido horizontal a media altura' };
        }
    }
    return { bloqueado: false, motivo: '' };
}

function crearTramoElectrico(origenId, destinoId) {
    const elA = estadoPlano.elementosElectricos.find(e => e.id === origenId);
    const elB = estadoPlano.elementosElectricos.find(e => e.id === destinoId);
    if (!elA || !elB) return;

    const yaExiste = estadoPlano.tramosElectricos.some(t =>
        (t.origenId === origenId && t.destinoId === destinoId) ||
        (t.origenId === destinoId && t.destinoId === origenId)
    );
    if (yaExiste) {
        notificarCad('Tramo existente', 'Esas dos cajas ya están vinculadas.');
        return;
    }

    let recorrido = elecUI.recorridoActivo;
    let obstruido = false;

    if (recorrido === 'AUTO') {
        if (elA.tipo === 'BOCA_TECHO' || elB.tipo === 'BOCA_TECHO') {
            recorrido = 'TECHO';
        } else if (elA.muroId && elA.muroId === elB.muroId) {
            const m = estadoPlano.muros.find(w => w.id === elA.muroId);
            const len = m ? Math.hypot(m.x2 - m.x1, m.y2 - m.y1) : 1;
            const obs = detectarObstruccionAberturaEnMuro(elA.muroId, (elA.t || 0) * len, (elB.t || 0) * len, (elA.z + elB.z) / 2);
            if (obs.bloqueado) {
                recorrido = (elA.z <= 0.45 && elB.z <= 0.45) ? 'CONTRAPISO' : 'TECHO';
                notificarCad('Abertura detectada', `${obs.motivo}: se derivó automáticamente por ${recorrido}.`);
            } else {
                recorrido = 'PARED';
            }
        } else if (elA.tipo.startsWith('TOMA_') && elB.tipo.startsWith('TOMA_')) {
            recorrido = 'CONTRAPISO';
        } else {
            recorrido = 'TECHO';
        }
    } else if (recorrido === 'PARED' && elA.muroId && elA.muroId === elB.muroId) {
        const m = estadoPlano.muros.find(w => w.id === elA.muroId);
        const len = m ? Math.hypot(m.x2 - m.x1, m.y2 - m.y1) : 1;
        const obs = detectarObstruccionAberturaEnMuro(elA.muroId, (elA.t || 0) * len, (elB.t || 0) * len, (elA.z + elB.z) / 2);
        if (obs.bloqueado) {
            obstruido = true;
            notificarCad('Advertencia de Abertura', `${obs.motivo}. Cambiá el tramo a Techo o Contrapiso en el Inspector.`);
        }
    }

    let rol = 'troncal';
    const tipos = [elA.tipo, elB.tipo];
    if (tipos.includes('LLAVE_1P')) rol = 'bajada_1p';
    else if (tipos.includes('LLAVE_2P')) rol = 'bajada_2p';
    else if (tipos.includes('LLAVE_3P')) rol = 'bajada_3p';
    else if (tipos.includes('LLAVE_COMB')) rol = 'combinacion';

    guardarSnapshotUndo();
    const nuevoTramo = {
        id: 'tr_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        circuitoId: elecUI.circuitoActivo || elA.circuitoId || 'C1',
        origenId,
        destinoId,
        recorrido,
        rol,
        diametroCano: '3/4" (20 mm)',
        obstruido
    };

    estadoPlano.tramosElectricos.push(nuevoTramo);
    cadUI.seleccion = { tipo: 'TRAMO_ELEC', id: nuevoTramo.id };
    marcarComputoDesactualizadoSiCorresponde();
    guardarEstadoLocalPlano();
}

// ==========================================================================
// 6. RENDERIZADO VECTORIAL SVG DE SÍMBOLOS IRAM Y CAÑERÍAS
// ==========================================================================
function dibujarSimboloIRAM(el, sel) {
    const circ = estadoPlano.circuitos.find(c => c.id === el.circuitoId) || { color: '#2563eb' };
    const strokeMain = sel ? '#f59e0b' : circ.color;
    const sw = 0.026;

    switch (el.tipo) {
        case 'BOCA_TECHO':
            return `
                <circle cx="0" cy="0" r="0.17" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="-0.17" y1="0" x2="0.17" y2="0" stroke="${strokeMain}" stroke-width="${sw * 0.85}"/>
                <line x1="0" y1="-0.17" x2="0" y2="0.17" stroke="${strokeMain}" stroke-width="${sw * 0.85}"/>
                <circle cx="0" cy="0" r="0.035" fill="${strokeMain}"/>
            `;

        case 'APLIQUE':
            return `
                <line x1="0" y1="-0.11" x2="0" y2="0.11" stroke="${strokeMain}" stroke-width="${sw * 1.2}"/>
                <line x1="0" y1="0" x2="0.12" y2="0" stroke="${strokeMain}" stroke-width="${sw}"/>
                <circle cx="0.21" cy="0" r="0.09" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.15" y1="-0.06" x2="0.27" y2="0.06" stroke="${strokeMain}" stroke-width="${sw * 0.8}"/>
                <line x1="0.15" y1="0.06" x2="0.27" y2="-0.06" stroke="${strokeMain}" stroke-width="${sw * 0.8}"/>
            `;

        case 'TOMA_SIMPLE':
            return `
                <line x1="0" y1="0" x2="0.11" y2="0" stroke="${strokeMain}" stroke-width="${sw}"/>
                <path d="M 0.19 -0.11 A 0.11 0.11 0 0 0 0.19 0.11" fill="none" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.15" y1="0" x2="0.25" y2="0" stroke="${strokeMain}" stroke-width="${sw}"/>
            `;

        case 'TOMA_DOBLE':
            return `
                <line x1="0" y1="0" x2="0.11" y2="0" stroke="${strokeMain}" stroke-width="${sw}"/>
                <path d="M 0.19 -0.12 A 0.12 0.12 0 0 0 0.19 0.12" fill="none" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.15" y1="-0.04" x2="0.26" y2="-0.04" stroke="${strokeMain}" stroke-width="${sw * 0.9}"/>
                <line x1="0.15" y1="0.04" x2="0.26" y2="0.04" stroke="${strokeMain}" stroke-width="${sw * 0.9}"/>
            `;

        case 'TOMA_ESPECIAL':
            return `
                <line x1="0" y1="0" x2="0.11" y2="0" stroke="${strokeMain}" stroke-width="${sw}"/>
                <path d="M 0.19 -0.12 A 0.12 0.12 0 0 0 0.19 0.12" fill="#fef3c7" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.15" y1="0" x2="0.26" y2="0" stroke="${strokeMain}" stroke-width="${sw * 1.1}"/>
                <circle cx="0.21" cy="0" r="0.035" fill="${strokeMain}"/>
            `;

        case 'LLAVE_1P':
            return `
                <circle cx="0.12" cy="0" r="0.055" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.16" y1="-0.04" x2="0.28" y2="-0.16" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.28" y1="-0.16" x2="0.33" y2="-0.11" stroke="${strokeMain}" stroke-width="${sw}"/>
            `;

        case 'LLAVE_2P':
            return `
                <circle cx="0.12" cy="0" r="0.055" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.16" y1="-0.04" x2="0.29" y2="-0.17" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.29" y1="-0.17" x2="0.34" y2="-0.12" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.24" y1="-0.12" x2="0.29" y2="-0.07" stroke="${strokeMain}" stroke-width="${sw}"/>
            `;

        case 'LLAVE_3P':
            return `
                <circle cx="0.12" cy="0" r="0.055" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.16" y1="-0.04" x2="0.30" y2="-0.18" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.30" y1="-0.18" x2="0.35" y2="-0.13" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.26" y1="-0.14" x2="0.31" y2="-0.09" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.22" y1="-0.10" x2="0.27" y2="-0.05" stroke="${strokeMain}" stroke-width="${sw}"/>
            `;

        case 'LLAVE_COMB':
            return `
                <circle cx="0.12" cy="0" r="0.055" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.16" y1="-0.04" x2="0.28" y2="-0.16" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.28" y1="-0.16" x2="0.33" y2="-0.11" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.16" y1="0.04" x2="0.28" y2="0.16" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="0.28" y1="0.16" x2="0.33" y2="0.11" stroke="${strokeMain}" stroke-width="${sw}"/>
            `;

        case 'TABLERO':
            return `
                <rect x="0.02" y="-0.22" width="0.18" height="0.44" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw * 1.1}"/>
                <polygon points="0.02,-0.22 0.20,-0.22 0.02,0.22" fill="${strokeMain}"/>
            `;

        case 'CAJA_PASO':
        default:
            return `
                <rect x="-0.11" y="-0.11" width="0.22" height="0.22" fill="#ffffff" stroke="${strokeMain}" stroke-width="${sw}"/>
                <line x1="-0.11" y1="-0.11" x2="0.11" y2="0.11" stroke="${strokeMain}" stroke-width="${sw * 0.8}"/>
                <line x1="-0.11" y1="0.11" x2="0.11" y2="-0.11" stroke="${strokeMain}" stroke-width="${sw * 0.8}"/>
            `;
    }
}

function obtenerRutaPared2D(elA, elB) {
    const sep = 0.06;
    const radA = ((elA.rotacion || 0) * Math.PI) / 180;
    const radB = ((elB.rotacion || 0) * Math.PI) / 180;
    const nA = { x: Math.cos(radA), y: Math.sin(radA) };
    const nB = { x: Math.cos(radB), y: Math.sin(radB) };

    const pIni = { x: elA.x, y: elA.y };
    const pFin = { x: elB.x, y: elB.y };
    const pIniOff = { x: elA.x + nA.x * sep, y: elA.y + nA.y * sep };
    const pFinOff = { x: elB.x + nB.x * sep, y: elB.y + nB.y * sep };

    if (elA.muroId && elA.muroId === elB.muroId) {
        if ((elA.lado || 1) === (elB.lado || 1)) {
            return [pIni, pIniOff, pFinOff, pFin];
        }
        return [pIni, pFin];
    }

    const muros = estadoPlano.muros || [];
    const mA = muros.find(m => m.id === elA.muroId);
    const mB = muros.find(m => m.id === elB.muroId);
    if (!mA || !mB) {
        return [pIni, pFin];
    }

    const projA = {
        x: mA.x1 + (mA.x2 - mA.x1) * (elA.t ?? 0.5),
        y: mA.y1 + (mA.y2 - mA.y1) * (elA.t ?? 0.5)
    };
    const projB = {
        x: mB.x1 + (mB.x2 - mB.x1) * (elB.t ?? 0.5),
        y: mB.y1 + (mB.y2 - mB.y1) * (elB.t ?? 0.5)
    };

    const puntosPorMuro = new Map();
    muros.forEach(m => {
        puntosPorMuro.set(m.id, [
            { x: m.x1, y: m.y1, t: 0 },
            { x: m.x2, y: m.y2, t: 1 }
        ]);
    });

    const agregarPuntoEnMuro = (m, px, py) => {
        const dx = m.x2 - m.x1;
        const dy = m.y2 - m.y1;
        const len2 = dx * dx + dy * dy;
        if (len2 < 1e-4) return;
        const t = ((px - m.x1) * dx + (py - m.y1) * dy) / len2;
        if (t < -0.02 || t > 1.02) return;
        const tClamped = Math.max(0, Math.min(1, t));
        const qx = m.x1 + dx * tClamped;
        const qy = m.y1 + dy * tClamped;
        if (Math.hypot(px - qx, py - qy) <= 0.05) {
            puntosPorMuro.get(m.id).push({ x: qx, y: qy, t: tClamped });
        }
    };

    muros.forEach(m1 => {
        muros.forEach(m2 => {
            if (m1.id === m2.id) return;
            agregarPuntoEnMuro(m1, m2.x1, m2.y1);
            agregarPuntoEnMuro(m1, m2.x2, m2.y2);
        });
    });
    agregarPuntoEnMuro(mA, projA.x, projA.y);
    agregarPuntoEnMuro(mB, projB.x, projB.y);

    const nodos = [];
    const aristas = [];
    const obtenerNodo = (x, y) => {
        const ex = nodos.find(n => Math.hypot(n.x - x, n.y - y) < 0.045);
        if (ex) return ex.id;
        const id = nodos.length;
        nodos.push({ id, x, y });
        aristas.push([]);
        return id;
    };

    const zProm = ((elA.z ?? 1.10) + (elB.z ?? 1.10)) / 2;

    muros.forEach(m => {
        const len = Math.hypot(m.x2 - m.x1, m.y2 - m.y1);
        const lista = puntosPorMuro.get(m.id).sort((a, b) => a.t - b.t);
        for (let i = 1; i < lista.length; i++) {
            const p1 = lista[i - 1];
            const p2 = lista[i];
            const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            if (segLen < 0.01) continue;

            const u = obtenerNodo(p1.x, p1.y);
            const v = obtenerNodo(p2.x, p2.y);
            if (u === v) continue;

            const obs = detectarObstruccionAberturaEnMuro(m.id, p1.t * len, p2.t * len, zProm);
            const costo = segLen + (obs.bloqueado ? 50 : 0);

            aristas[u].push({ to: v, costo, muroId: m.id });
            aristas[v].push({ to: u, costo, muroId: m.id });
        }
    });

    const idStart = obtenerNodo(projA.x, projA.y);
    const idEnd = obtenerNodo(projB.x, projB.y);

    const dist = new Array(nodos.length).fill(Infinity);
    const prev = new Array(nodos.length).fill(-1);
    const prevMuro = new Array(nodos.length).fill(null);
    const visitado = new Array(nodos.length).fill(false);
    dist[idStart] = 0;

    for (let step = 0; step < nodos.length; step++) {
        let u = -1;
        for (let i = 0; i < nodos.length; i++) {
            if (!visitado[i] && (u === -1 || dist[i] < dist[u])) u = i;
        }
        if (u === -1 || u === idEnd || dist[u] === Infinity) break;
        visitado[u] = true;

        for (const edge of aristas[u]) {
            if (dist[u] + edge.costo < dist[edge.to]) {
                dist[edge.to] = dist[u] + edge.costo;
                prev[edge.to] = u;
                prevMuro[edge.to] = edge.muroId;
            }
        }
    }

    if (dist[idEnd] === Infinity) {
        return [pIni, pFin];
    }

    const rawChain = [];
    for (let curr = idEnd; curr !== -1; curr = prev[curr]) {
        rawChain.unshift({ x: nodos[curr].x, y: nodos[curr].y, muroId: prevMuro[curr] });
    }

    const chain = [rawChain[0]];
    for (let i = 1; i < rawChain.length; i++) {
        const p = rawChain[i];
        if (chain.length >= 2) {
            const a = chain[chain.length - 2];
            const b = chain[chain.length - 1];
            const cross = Math.abs((b.x - a.x) * (p.y - b.y) - (b.y - a.y) * (p.x - b.x));
            const len1 = Math.hypot(b.x - a.x, b.y - a.y);
            const len2 = Math.hypot(p.x - b.x, p.y - b.y);
            if (cross < 0.01 * Math.max(len1, len2, 0.1)) {
                chain[chain.length - 1] = p;
                continue;
            }
        }
        chain.push(p);
    }

    if (chain.length < 2) {
        return [pIni, pFin];
    }

    const segs = [];
    let ladoSigno = 1;

    for (let i = 0; i < chain.length - 1; i++) {
        const c1 = chain[i];
        const c2 = chain[i + 1];
        const dx = c2.x - c1.x;
        const dy = c2.y - c1.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const nIzq = { x: -uy, y: ux };

        if (i === 0) {
            ladoSigno = (nIzq.x * nA.x + nIzq.y * nA.y) >= 0 ? 1 : -1;
        }

        const mSeg = muros.find(m => m.id === c2.muroId) || (i === 0 ? mA : mB);
        const offDist = ((mSeg?.espesor || 0.15) / 2) + sep;
        const nx = nIzq.x * ladoSigno;
        const ny = nIzq.y * ladoSigno;

        segs.push({
            ux,
            uy,
            p1: { x: c1.x + nx * offDist, y: c1.y + ny * offDist },
            p2: { x: c2.x + nx * offDist, y: c2.y + ny * offDist }
        });
    }

    const ruta = [pIni, pIniOff];
    for (let i = 0; i < segs.length - 1; i++) {
        const s1 = segs[i];
        const s2 = segs[i + 1];
        const denom = s1.ux * s2.uy - s1.uy * s2.ux;
        if (Math.abs(denom) > 0.05) {
            const tInt = ((s2.p1.x - s1.p1.x) * s2.uy - (s2.p1.y - s1.p1.y) * s2.ux) / denom;
            ruta.push({
                x: s1.p1.x + tInt * s1.ux,
                y: s1.p1.y + tInt * s1.uy
            });
        } else {
            ruta.push(s1.p2);
        }
    }

    const ultSeg = segs[segs.length - 1];
    const nUlt = { x: -ultSeg.uy * ladoSigno, y: ultSeg.ux * ladoSigno };
    if ((nUlt.x * nB.x + nUlt.y * nB.y) < 0) {
        const cUltimo = chain[chain.length - 1];
        ruta.push({ x: cUltimo.x, y: cUltimo.y });
    }
    ruta.push(pFinOff, pFin);

    return ruta;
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

    // 1. CAÑERÍAS POR CIRCUITO Y MODO DE RECORRIDO
    gTramos.innerHTML = estadoPlano.tramosElectricos.map(tr => {
        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        if (!elA || !elB) return '';

        const sel = cadUI.seleccion?.tipo === 'TRAMO_ELEC' && cadUI.seleccion?.id === tr.id;
        const circ = estadoPlano.circuitos.find(c => c.id === tr.circuitoId) || { color: '#2563eb' };
        const color = tr.obstruido ? '#ef4444' : (sel ? '#f59e0b' : circ.color);
        const dash = tr.recorrido === 'PARED' ? '0.10,0.06' : (tr.recorrido === 'CONTRAPISO' ? '0.16,0.06,0.03,0.06' : 'none');

        let dPath = '';
        let lx = (elA.x + elB.x) / 2;
        let ly = (elA.y + elB.y) / 2;

        if (tr.recorrido === 'PARED') {
            const pts = obtenerRutaPared2D(elA, elB);
            dPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ');

            let maxSegLen = -1;
            for (let i = 1; i < pts.length; i++) {
                const segLen = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                if (segLen > maxSegLen) {
                    maxSegLen = segLen;
                    lx = (pts[i - 1].x + pts[i].x) / 2;
                    ly = (pts[i - 1].y + pts[i].y) / 2;
                }
            }
        } else {
            const mx = (elA.x + elB.x) / 2;
            const my = (elA.y + elB.y) / 2;
            const dx = elB.x - elA.x;
            const dy = elB.y - elA.y;
            const factorCurva = tr.recorrido === 'CONTRAPISO' ? -0.14 : 0.14;
            const cx = mx - dy * factorCurva;
            const cy = my + dx * factorCurva;
            dPath = `M ${elA.x} ${elA.y} Q ${cx} ${cy} ${elB.x} ${elB.y}`;
        }

        const long25 = calcularLongitudTramo25D(tr);

        return `
            <g data-cad-tipo="TRAMO_ELEC" data-cad-id="${tr.id}" style="cursor:pointer;">
                <path d="${dPath}" fill="none" stroke="transparent" stroke-width="0.22"/>
                <path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.042 : 0.028}" stroke-dasharray="${dash}"/>
                <rect x="${lx - 0.34}" y="${ly - 0.10}" width="0.68" height="0.18" rx="0.03" fill="#ffffff" stroke="${color}" stroke-width="0.012"/>
                <text x="${lx}" y="${ly + 0.03}" font-size="0.11" font-weight="bold" fill="${color}" text-anchor="middle">${tr.circuitoId} • ${long25.toFixed(1)}m</text>
            </g>
        `;
    }).join('');

    // 2. SÍMBOLOS ELÉCTRICOS IRAM
    gElems.innerHTML = estadoPlano.elementosElectricos.map(el => {
        const sel = (cadUI.seleccion?.tipo === 'ELEM_ELEC' && cadUI.seleccion?.id === el.id) || (elecUI.origenTramoId === el.id);
        const rad = ((el.rotacion || 0) * Math.PI) / 180;
        const labelDist = el.tipo === 'BOCA_TECHO' ? 0.28 : 0.42;
        const tx = el.x + Math.cos(rad) * labelDist;
        const ty = el.y + Math.sin(rad) * labelDist + (el.tipo === 'BOCA_TECHO' ? 0.06 : 0.04);
        const subTag = el.letraEncendido ? `${el.tag} (${el.circuitoId}·${el.letraEncendido})` : `${el.tag} (${el.circuitoId})`;

        return `
            <g data-cad-tipo="ELEM_ELEC" data-cad-id="${el.id}" style="cursor:move;">
                <circle cx="${el.x}" cy="${el.y}" r="0.26" fill="${sel ? 'rgba(245,158,11,0.22)' : 'transparent'}" stroke="${sel ? '#f59e0b' : 'none'}" stroke-width="0.02"/>
                <g transform="translate(${el.x}, ${el.y}) rotate(${el.rotacion || 0})">
                    ${dibujarSimboloIRAM(el, sel)}
                </g>
                <text x="${tx}" y="${ty}" font-size="0.12" font-weight="bold" fill="#0f172a" stroke="#ffffff" stroke-width="0.03" paint-order="stroke" text-anchor="middle">${escapeXmlPlano(subTag)}</text>
            </g>
        `;
    }).join('');
}

function renderizarPreviewElectrica() {
    let s = '';
    if (cadUI.herramienta && cadUI.herramienta.startsWith('ELEC_') && cadUI.herramienta !== 'ELEC_TRAMO' && elecUI.snapMuroActual) {
        const p = elecUI.snapMuroActual;
        const tipoSym = cadUI.herramienta.replace('ELEC_', '');
        s += `<g opacity="0.72" transform="translate(${p.x}, ${p.y}) rotate(${p.rotacion || 0})">
                <circle cx="0" cy="0" r="0.22" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="0.025"/>
                ${dibujarSimboloIRAM({ tipo: tipoSym, circuitoId: elecUI.circuitoActivo }, false)}
              </g>`;
    }

    if (cadUI.herramienta === 'ELEC_TRAMO' && elecUI.origenTramoId && cadUI.mouseMundo) {
        const elA = estadoPlano.elementosElectricos.find(e => e.id === elecUI.origenTramoId);
        if (elA) {
            s += `<line x1="${elA.x}" y1="${elA.y}" x2="${cadUI.mouseMundo.x}" y2="${cadUI.mouseMundo.y}" stroke="#f59e0b" stroke-width="0.03" stroke-dasharray="0.08,0.05"/>`;
        }
    }
    return s;
}

// ==========================================================================
// 7. INSPECTOR DERECHO PARA SÍMBOLOS IRAM Y CAÑERÍAS
// ==========================================================================
function actualizarInspectorElectrico(box, badge) {
    const sel = cadUI.seleccion;
    if (!sel) return false;

    if (sel.tipo === 'ELEM_ELEC') {
        const el = estadoPlano.elementosElectricos.find(x => x.id === sel.id);
        if (!el) return false;
        const meta = CATALOGO_ELEM_IRAM[el.tipo] || { nombre: el.tipo };
        badge.textContent = 'Símbolo IRAM';

        const optsCirc = estadoPlano.circuitos.map(c =>
            `<option value="${c.id}" ${el.circuitoId === c.id ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
        ).join('');

        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.78rem; font-weight:700; color:var(--ngc-neon);">${escapeXmlPlano(meta.nombre)}</div>
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Etiqueta</label>
                        <input type="text" class="cad-input-mini" value="${escapeXmlPlano(el.tag)}"
                               oninput="editarElementoElectrico('${el.id}', 'tag', this.value)">
                    </div>
                    <div>
                        <label class="cad-prop-label">Altura Z (m)</label>
                        <input type="number" step="0.05" min="0" max="5" class="cad-input-mini" value="${el.z}"
                               onchange="editarElementoElectrico('${el.id}', 'z', parseFloat(this.value))">
                    </div>
                </div>
                <div>
                    <label class="cad-prop-label">Circuito Asignado</label>
                    <select class="cad-input-mini" onchange="editarElementoElectrico('${el.id}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                ${(el.tipo.startsWith('LLAVE_') || el.tipo === 'BOCA_TECHO' || el.tipo === 'APLIQUE') ? `
                <div>
                    <label class="cad-prop-label">Letra de Efecto / Encendido</label>
                    <input type="text" maxlength="4" class="cad-input-mini" value="${escapeXmlPlano(el.letraEncendido || '')}" placeholder="ej. a, b"
                           oninput="editarElementoElectrico('${el.id}', 'letraEncendido', this.value)">
                </div>` : ''}
                ${el.muroId ? `
                <button type="button" class="corp-btn-small" style="width:100%;" onclick="invertirCaraMuroElemento('${el.id}')">
                    <i class="fa-solid fa-repeat"></i> Invertir Cara del Muro
                </button>` : ''}
                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Símbolo
                </button>
            </div>
        `;
        return true;
    }

    if (sel.tipo === 'TRAMO_ELEC') {
        const tr = estadoPlano.tramosElectricos.find(x => x.id === sel.id);
        if (!tr) return false;
        badge.textContent = 'Cañería 2.5D';

        const long25 = calcularLongitudTramo25D(tr);
        const optsCirc = estadoPlano.circuitos.map(c =>
            `<option value="${c.id}" ${tr.circuitoId === c.id ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
        ).join('');

        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.82rem; font-weight:700; color:var(--ngc-neon);">Longitud 2.5D: ${long25.toFixed(2)} m</div>
                <div>
                    <label class="cad-prop-label">Circuito</label>
                    <select class="cad-input-mini" onchange="editarTramoElectrico('${tr.id}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Recorrido de Canalización</label>
                    <select class="cad-input-mini" onchange="editarTramoElectrico('${tr.id}', 'recorrido', this.value)">
                        <option value="TECHO" ${tr.recorrido === 'TECHO' ? 'selected' : ''}>Por Techo / Losa</option>
                        <option value="PARED" ${tr.recorrido === 'PARED' ? 'selected' : ''}>Por Pared (Horizontal)</option>
                        <option value="CONTRAPISO" ${tr.recorrido === 'CONTRAPISO' ? 'selected' : ''}>Por Contrapiso / Piso</option>
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Función de Conductores</label>
                    <select class="cad-input-mini" onchange="editarTramoElectrico('${tr.id}', 'rol', this.value)">
                        <option value="troncal" ${tr.rol === 'troncal' ? 'selected' : ''}>Troncal (Fase + Neutro + PE)</option>
                        <option value="bajada_1p" ${tr.rol === 'bajada_1p' ? 'selected' : ''}>Bajada Llave 1P (Fase + 1 Ret. + PE)</option>
                        <option value="bajada_2p" ${tr.rol === 'bajada_2p' ? 'selected' : ''}>Bajada Llave 2P (Fase + 2 Ret. + PE)</option>
                        <option value="bajada_3p" ${tr.rol === 'bajada_3p' ? 'selected' : ''}>Bajada Llave 3P (Fase + 3 Ret. + PE)</option>
                        <option value="combinacion" ${tr.rol === 'combinacion' ? 'selected' : ''}>Combinación (2 Puentes + Fase/Ret + PE)</option>
                    </select>
                </div>
                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Cañería
                </button>
            </div>
        `;
        return true;
    }

    return false;
}

function editarElementoElectrico(id, prop, val) {
    const el = estadoPlano.elementosElectricos.find(x => x.id === id);
    if (!el) return;
    guardarSnapshotUndo();
    el[prop] = val;
    marcarComputoDesactualizadoSiCorresponde();
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function invertirCaraMuroElemento(id) {
    const el = estadoPlano.elementosElectricos.find(x => x.id === id);
    if (!el || !el.muroId) return;
    guardarSnapshotUndo();
    el.lado = (el.lado || 1) * -1;
    sincronizarElementosConMuros();
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function editarTramoElectrico(id, prop, val) {
    const tr = estadoPlano.tramosElectricos.find(x => x.id === id);
    if (!tr) return;
    guardarSnapshotUndo();
    tr[prop] = val;
    if (prop === 'recorrido' && val !== 'PARED') tr.obstruido = false;
    marcarComputoDesactualizadoSiCorresponde();
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
}

function eliminarSeleccionElectrica() {
    const sel = cadUI.seleccion;
    if (!sel) return false;

    if (sel.tipo === 'ELEM_ELEC') {
        estadoPlano.elementosElectricos = estadoPlano.elementosElectricos.filter(e => e.id !== sel.id);
        estadoPlano.tramosElectricos = estadoPlano.tramosElectricos.filter(t => t.origenId !== sel.id && t.destinoId !== sel.id);
        cadUI.seleccion = null;
        marcarComputoDesactualizadoSiCorresponde();
        guardarEstadoLocalPlano();
        renderizarTodoPlano();
        return true;
    }
    if (sel.tipo === 'TRAMO_ELEC') {
        estadoPlano.tramosElectricos = estadoPlano.tramosElectricos.filter(t => t.id !== sel.id);
        cadUI.seleccion = null;
        marcarComputoDesactualizadoSiCorresponde();
        guardarEstadoLocalPlano();
        renderizarTodoPlano();
        return true;
    }
    return false;
}

// ==========================================================================
// 8. GESTIÓN DE CIRCUITOS E IMPORTACIÓN DESDE POTENCIA
// ==========================================================================
function actualizarSelectCircuitosUI() {
    const sel = document.getElementById('selCircuitoActivoElec');
    if (!sel) return;
    sel.innerHTML = estadoPlano.circuitos.map(c =>
        `<option value="${c.id}" ${c.id === elecUI.circuitoActivo ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
    ).join('');
}

function abrirModalCircuitosPlano() {
    renderizarListaCircuitosModal();
    document.getElementById('modalCircuitosPlano')?.classList.remove('oculto');
}

function cerrarModalCircuitosPlano() {
    document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
}

function renderizarListaCircuitosModal() {
    const cont = document.getElementById('listaCircuitosModalPlano');
    if (!cont) return;
    cont.innerHTML = estadoPlano.circuitos.map((c, idx) => `
        <div style="display:flex; align-items:center; gap:6px; padding:6px 8px; border:1px solid var(--ngc-privacy-border); border-radius:8px;">
            <input type="color" value="${c.color || '#2563eb'}" style="width:28px; height:28px; border:none; background:none; cursor:pointer;"
                   onchange="estadoPlano.circuitos[${idx}].color = this.value; actualizarSelectCircuitosUI(); guardarEstadoLocalPlano(); renderizarTodoPlano();">
            <input type="text" class="cad-input-mini" value="${escapeXmlPlano(c.nombre)}" style="flex:1;"
                   oninput="estadoPlano.circuitos[${idx}].nombre = this.value; actualizarSelectCircuitosUI(); guardarEstadoLocalPlano();">
            <select class="cad-input-mini" style="width:76px;" onchange="estadoPlano.circuitos[${idx}].seccion = parseFloat(this.value); guardarEstadoLocalPlano();">
                <option value="1.5" ${c.seccion === 1.5 ? 'selected' : ''}>1,5 mm²</option>
                <option value="2.5" ${c.seccion === 2.5 ? 'selected' : ''}>2,5 mm²</option>
                <option value="4" ${c.seccion === 4 ? 'selected' : ''}>4 mm²</option>
                <option value="6" ${c.seccion === 6 ? 'selected' : ''}>6 mm²</option>
            </select>
        </div>
    `).join('');
}

function agregarNuevoCircuitoPlano() {
    const n = estadoPlano.circuitos.length + 1;
    const colores = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];
    const nuevo = {
        id: `C${n}`,
        nombre: `C${n} - Circuito Auxiliar`,
        tipo: 'TUG',
        seccion: 2.5,
        color: colores[(n - 1) % colores.length]
    };
    estadoPlano.circuitos.push(nuevo);
    elecUI.circuitoActivo = nuevo.id;
    actualizarSelectCircuitosUI();
    renderizarListaCircuitosModal();
    guardarEstadoLocalPlano();
}

async function importarCircuitosDesdePotencia() {
    const colores = ['#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#0891b2'];
    let importados = null;

    try {
        const rawPot = localStorage.getItem('potencia_estado_actual');
        if (rawPot) {
            const parsed = JSON.parse(rawPot);
            if (Array.isArray(parsed.circuitos) && parsed.circuitos.length > 0) {
                importados = parsed.circuitos;
            }
        }
    } catch (e) {}

    const uid = typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null;
    if (!importados && uid && typeof db !== 'undefined' && db) {
        try {
            const snap = await db.collection('perfiles').doc(uid).collection('borradores_potencia').limit(1).get();
            if (!snap.empty) {
                const d = snap.docs[0].data();
                if (Array.isArray(d.circuitos) && d.circuitos.length > 0) importados = d.circuitos;
            }
        } catch (e) {}
    }

    if (!importados || importados.length === 0) {
        notificarCad('Sin datos en Potencia', 'Guardá primero tus circuitos en el módulo Potencia.');
        return;
    }

    estadoPlano.circuitos = importados.map((c, idx) => {
        const idC = c.id || `C${idx + 1}`;
        const tipoC = c.tipo || 'TUG';
        const sec = parseFloat(c.seccionLN) || (tipoC === 'IUG' ? 1.5 : (tipoC === 'TUE' ? 4.0 : 2.5));
        return {
            id: idC,
            nombre: `${idC} - ${tipoC}${c.descripcion ? ' (' + c.descripcion + ')' : ''}`,
            tipo: tipoC,
            seccion: sec,
            color: colores[idx % colores.length]
        };
    });

    elecUI.circuitoActivo = estadoPlano.circuitos[0].id;
    actualizarSelectCircuitosUI();
    renderizarListaCircuitosModal();
    guardarEstadoLocalPlano();
    renderizarTodoPlano();
    notificarCad('Circuitos Importados', `Se cargaron ${estadoPlano.circuitos.length} circuitos desde Potencia.`);
}

// ==========================================================================
// 9. MOTOR DE CÓMPUTO 2.5D + PUENTE BIDIRECCIONAL CON MATERIALES
// ==========================================================================
function calcularLongitudTramo25D(tr) {
    const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
    const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
    if (!elA || !elB) return 0;

    const hLosa = estadoPlano.alturaLosaDefault || 2.60;
    const distPlanta = Math.hypot(elB.x - elA.x, elB.y - elA.y);

    if (tr.recorrido === 'PARED') {
        const pts = obtenerRutaPared2D(elA, elB);
        let distPared = 0;
        for (let i = 1; i < pts.length; i++) {
            distPared += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
        }
        const dz = Math.abs((elB.z ?? 1.10) - (elA.z ?? 1.10));
        return Number((distPared + dz).toFixed(2));
    }

    if (tr.recorrido === 'CONTRAPISO') {
        const zA = elA.z ?? 0.30;
        const zB = elB.z ?? 0.30;
        return Number((zA + distPlanta + zB).toFixed(2));
    }

    const subidaA = Math.max(0, hLosa - (elA.z ?? 1.10));
    const bajadaB = Math.max(0, hLosa - (elB.z ?? 1.10));
    return Number((subidaA + distPlanta + bajadaB).toFixed(2));
}

function calcularComputoElectrico25D() {
    const factor = 1 + (elecUI.desperdicioPct || 10) / 100;
    let metrosCanoNeto = 0;

    const cables = {
        '1.5_MARRON': 0,
        '1.5_CELESTE': 0,
        '1.5_RETORNO': 0,
        '2.5_MARRON': 0,
        '2.5_CELESTE': 0,
        '2.5_PE': 0,
        '4.0_MARRON': 0,
        '4.0_CELESTE': 0
    };

    estadoPlano.tramosElectricos.forEach(tr => {
        const longCano = calcularLongitudTramo25D(tr);
        metrosCanoNeto += longCano;

        const circ = estadoPlano.circuitos.find(c => c.id === tr.circuitoId) || { seccion: 2.5 };
        const sec = circ.seccion || 2.5;
        const longCable = longCano + 0.40; // +0,20 m de chicote en cada caja

        cables['2.5_PE'] += longCable;

        if (tr.rol === 'bajada_1p') {
            cables['1.5_MARRON'] += longCable;
            cables['1.5_RETORNO'] += longCable;
        } else if (tr.rol === 'bajada_2p') {
            cables['1.5_MARRON'] += longCable;
            cables['1.5_RETORNO'] += longCable * 2;
        } else if (tr.rol === 'bajada_3p') {
            cables['1.5_MARRON'] += longCable;
            cables['1.5_RETORNO'] += longCable * 3;
        } else if (tr.rol === 'combinacion') {
            cables['1.5_MARRON'] += longCable;
            cables['1.5_RETORNO'] += longCable * 2;
        } else {
            const keySec = sec >= 4 ? '4.0' : (sec <= 1.5 ? '1.5' : '2.5');
            cables[`${keySec}_MARRON`] += longCable;
            cables[`${keySec}_CELESTE`] += longCable;
        }
    });

    const items = [];
    const metrosCanoTotal = Math.ceil(metrosCanoNeto * factor);
    if (metrosCanoTotal > 0) {
        const rollos = Math.ceil(metrosCanoTotal / 25);
        items.push({
            rubro: 'Canalización',
            material: `Caño Corrugado Ignífugo 3/4" (Neto ${metrosCanoNeto.toFixed(1)} m → ${rollos} rollo/s × 25 m)`,
            cantidad: metrosCanoTotal,
            unidad: 'MTS'
        });
    }

    const etiquetasCables = [
        ['1.5_MARRON', 'Cable Unipolar IRAM NM 247-3 1,5 mm² - Marrón (Fase IUG)'],
        ['1.5_CELESTE', 'Cable Unipolar IRAM NM 247-3 1,5 mm² - Celeste (Neutro IUG)'],
        ['1.5_RETORNO', 'Cable Unipolar IRAM NM 247-3 1,5 mm² - Blanco/Negro (Retornos)'],
        ['2.5_MARRON', 'Cable Unipolar IRAM NM 247-3 2,5 mm² - Marrón (Fase TUG)'],
        ['2.5_CELESTE', 'Cable Unipolar IRAM NM 247-3 2,5 mm² - Celeste (Neutro TUG)'],
        ['2.5_PE', 'Cable Unipolar IRAM NM 247-3 2,5 mm² - Verde/Amarillo (PE Tierra)'],
        ['4.0_MARRON', 'Cable Unipolar IRAM NM 247-3 4 mm² - Marrón (Fase TUE/ACU)'],
        ['4.0_CELESTE', 'Cable Unipolar IRAM NM 247-3 4 mm² - Celeste (Neutro TUE/ACU)']
    ];

    etiquetasCables.forEach(([key, desc]) => {
        const mTotal = Math.ceil(cables[key] * factor);
        if (mTotal > 0) {
            items.push({ rubro: 'Conductores', material: desc, cantidad: mTotal, unidad: 'MTS' });
        }
    });

    const conteoCajas = {};
    const conteoModulos = {};
    let bastidores10x5 = 0;

    estadoPlano.elementosElectricos.forEach(el => {
        const meta = CATALOGO_ELEM_IRAM[el.tipo];
        if (!meta) return;
        conteoCajas[meta.caja] = (conteoCajas[meta.caja] || 0) + 1;
        if (meta.caja === 'Rectangular 10×5') bastidores10x5++;
        (el.modulos || []).forEach(mod => {
            conteoModulos[mod] = (conteoModulos[mod] || 0) + 1;
        });
    });

    Object.entries(conteoCajas).forEach(([caja, cant]) => {
        items.push({ rubro: 'Cajas y Gabinetes', material: `Caja ${caja} Embutir`, cantidad: cant, unidad: 'UNID' });
    });

    if (bastidores10x5 > 0) {
        items.push({ rubro: 'Mecanismos', material: 'Bastidor Oculto 10×5 + Tapa Blanca', cantidad: bastidores10x5, unidad: 'UNID' });
    }

    Object.entries(conteoModulos).forEach(([mod, cant]) => {
        items.push({ rubro: 'Mecanismos', material: mod, cantidad: cant, unidad: 'UNID' });
    });

    return {
        metrosCanoNeto: Number(metrosCanoNeto.toFixed(2)),
        metrosCanoTotal,
        totalBocas: estadoPlano.elementosElectricos.length,
        totalTramos: estadoPlano.tramosElectricos.length,
        items
    };
}

function obtenerItemsComputoActivos() {
    const base = calcularComputoElectrico25D();
    if (Array.isArray(estadoPlano.materialesEditados) && estadoPlano.materialesEditados.length > 0) {
        return {
            ...base,
            editadoEnCatalogo: true,
            items: estadoPlano.materialesEditados
        };
    }
    return {
        ...base,
        editadoEnCatalogo: false
    };
}

function actualizarBadgeBotonComputo() {
    const btn = document.getElementById('btnAbrirComputoElec');
    if (!btn) return;
    const res = obtenerItemsComputoActivos();
    const cant = res.items.length;
    btn.innerHTML = cant > 0
        ? `<i class="fa-solid fa-calculator"></i> Cómputo 2.5D (${cant})`
        : `<i class="fa-solid fa-calculator"></i> Cómputo 2.5D`;
}

function abrirModalComputoElectrico() {
    renderizarTablaComputoElectrico();
    document.getElementById('modalComputoElectrico')?.classList.remove('oculto');
}

function cerrarModalComputoElectrico() {
    document.getElementById('modalComputoElectrico')?.classList.add('oculto');
}

function restaurarComputoAutomaticoPlano() {
    guardarSnapshotUndo();
    estadoPlano.materialesEditados = null;
    estadoPlano.computoDesactualizado = false;
    guardarEstadoLocalPlano();
    actualizarBadgeBotonComputo();
    renderizarTablaComputoElectrico();
    notificarCad('Recalculado', 'Se restauró el cómputo automático 2.5D desde el plano.');
}

function renderizarTablaComputoElectrico() {
    const res = obtenerItemsComputoActivos();
    const kpi = document.getElementById('kpiResumenComputoElec');
    if (kpi) {
        kpi.textContent = `${res.totalBocas} cajas • ${res.totalTramos} tramos • ${res.metrosCanoNeto} m caño neto`;
    }

    const selDesp = document.getElementById('selDesperdicioElec');
    if (selDesp) {
        selDesp.disabled = res.editadoEnCatalogo;
        selDesp.title = res.editadoEnCatalogo
            ? 'Deshabilitado mientras usás cantidades editadas desde Materiales'
            : 'Porcentaje de desperdicio en obra';
    }

    const banner = document.getElementById('bannerEstadoCatalogoPlano');
    const zonaReset = document.getElementById('zonaBotonResetComputo');
    if (banner && zonaReset) {
        if (res.editadoEnCatalogo) {
            const avisoDesact = estadoPlano.computoDesactualizado
                ? `<div style="margin-top:4px; color:#f59e0b; font-size:0.73rem;"><i class="fa-solid fa-triangle-exclamation"></i> Modificaste el plano después de editar en Materiales. Podés recalcular o volver a editar.</div>`
                : '';
            banner.innerHTML = `
                <div style="margin-bottom:8px; padding:7px 10px; border-radius:8px; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.35); font-size:0.76rem; color:#10b981;">
                    <strong><i class="fa-solid fa-circle-check"></i> Lista personalizada desde Catálogo Materiales</strong> (${res.items.length} ítems)
                    ${avisoDesact}
                </div>
            `;
            zonaReset.innerHTML = `
                <button type="button" class="corp-btn-small" onclick="restaurarComputoAutomaticoPlano()" title="Descartar cambios manuales y recalcular desde el dibujo 2.5D">
                    <i class="fa-solid fa-rotate-left"></i> Recalcular 2.5D
                </button>
            `;
        } else {
            banner.innerHTML = '';
            zonaReset.innerHTML = '';
        }
    }

    const cont = document.getElementById('contenedorTablaComputoElec');
    if (!cont) return;

    if (res.items.length === 0) {
        cont.innerHTML = `<p style="text-align:center; padding:18px; font-size:0.8rem; color:var(--ngc-text-faded);">
            Insertá bocas, tomas o llaves y trazá cañerías entre ellas para generar el cómputo 2.5D.
        </p>`;
        return;
    }

    cont.innerHTML = `
        <table style="width:100%; border-collapse:collapse; font-size:0.78rem;">
            <thead>
                <tr style="border-bottom:1px solid var(--ngc-privacy-border); text-align:left;">
                    <th style="padding:6px;">Rubro / Nota</th>
                    <th style="padding:6px;">Material</th>
                    <th style="padding:6px; text-align:right;">Cant.</th>
                    <th style="padding:6px;">Unid.</th>
                </tr>
            </thead>
            <tbody>
                ${res.items.map(it => `
                    <tr style="border-bottom:1px solid rgba(148,163,184,0.15);">
                        <td style="padding:6px; color:var(--ngc-text-faded);">${escapeXmlPlano(it.rubro || it.nota || 'Material')}</td>
                        <td style="padding:6px; font-weight:600;">${escapeXmlPlano(it.material)}</td>
                        <td style="padding:6px; text-align:right; font-weight:800; color:var(--ngc-neon);">${it.cantidad}</td>
                        <td style="padding:6px;">${escapeXmlPlano(it.unidad)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function copiarComputoWhatsApp() {
    const res = obtenerItemsComputoActivos();
    if (res.items.length === 0) return;

    let txt = `*CÓMPUTO DE MATERIALES - ${(estadoPlano.nombre || 'PLANO CAD').toUpperCase()}*\n`;
    if (estadoPlano.cliente?.nombre) txt += `*Cliente:* ${estadoPlano.cliente.nombre}\n`;
    if (estadoPlano.cliente?.direccion) txt += `*Obra:* ${estadoPlano.cliente.direccion}\n`;
    txt += `\n`;
    res.items.forEach(it => {
        txt += `• ${it.cantidad} ${it.unidad} — ${it.material}\n`;
    });

    if (navigator.clipboard) {
        navigator.clipboard.writeText(txt);
        notificarCad('Copiado', 'Listado de materiales copiado al portapapeles.');
    }
}

function enviarComputoPlanoAMateriales() {
    const res = obtenerItemsComputoActivos();
    if (res.items.length === 0) {
        notificarCad('Sin materiales', 'No hay elementos o tramos calculados para exportar.');
        return;
    }

    guardarEstadoLocalPlano();

    const cliNombre = (estadoPlano.cliente?.nombre || '').trim();
    const cliDireccion = (estadoPlano.cliente?.direccion || '').trim();
    const cliTelefono = (estadoPlano.cliente?.telefono || '').trim();
    const cliProyecto = (estadoPlano.nombre || 'Plano Integral CAD').trim();

    if (cliNombre) {
        try {
            localStorage.setItem('villaser_cliente_global', JSON.stringify({
                id: estadoPlano.cliente?.id || 'plano',
                nombre: cliNombre,
                direccion: cliDireccion,
                telefono: cliTelefono,
                proyecto: cliProyecto
            }));
        } catch (e) {}
    }

    const esAgendado = typeof clienteDesdeAgenda !== 'undefined'
        ? Boolean(clienteDesdeAgenda)
        : Boolean(estadoPlano.cliente?.id);
    const puedeNube = typeof permiteGuardarNube !== 'undefined'
        ? Boolean(permiteGuardarNube)
        : esAgendado;

    const paquete = {
        origen: 'plano',
        retornoUrl: '../plano/index.html?from=materiales',
        cliNombre,
        cliDireccion,
        cliProyecto,
        clienteDesdeAgenda: esAgendado,
        permiteGuardarNube: puedeNube,
        ambienteNombre: cliProyecto,
        desperdicio: elecUI.desperdicioPct || 10,
        telefonoClienteActual: cliTelefono,
        items: res.items.map((it, idx) => ({
            id: Date.now() + idx,
            rubro: it.rubro || 'Plano CAD',
            material: it.material,
            cantidad: Number(it.cantidad) || 1,
            unidad: it.unidad || 'UNID',
            nota: it.nota || `${it.rubro || 'Plano CAD'} • ${cliProyecto}`
        }))
    };

    localStorage.setItem('villaser_computo_croquis', JSON.stringify(paquete));

    notificarCad('Abriendo Materiales...', 'Podés editar cantidades, reemplazar ítems del catálogo y volver.');
    setTimeout(() => {
        window.location.href = '../materiales/index.html?from=plano';
    }, 320);
}

function verificarRetornoDesdeMaterialesPlano() {
    const params = new URLSearchParams(window.location.search);
    const fromParam = params.get('from') || params.get('retorno');
    const raw = localStorage.getItem('villaser_computo_croquis_return');

    if (!raw) return;

    try {
        const paquete = JSON.parse(raw);
        if (!paquete || !Array.isArray(paquete.items)) return;

        // Procesar solo si este retorno pertenece al módulo Plano CAD
        if (paquete.destino !== 'plano' && paquete.origen !== 'plano') return;

        localStorage.removeItem('villaser_computo_croquis_return');

        if (paquete.cliNombre) {
            if (!estadoPlano.cliente) estadoPlano.cliente = {};
            estadoPlano.cliente.nombre = paquete.cliNombre;
            if (paquete.cliDireccion !== undefined) estadoPlano.cliente.direccion = paquete.cliDireccion;
        }
            if (paquete.cliProyecto) {
            estadoPlano.nombre = paquete.cliProyecto;
            const inpNombrePlano = document.getElementById('inputNombreProyecto');
            if (inpNombrePlano) inpNombrePlano.value = paquete.cliProyecto;
         }
       

        estadoPlano.materialesEditados = paquete.items.map(it => ({
            rubro: it.rubro || it.nota || 'Catálogo Materiales',
            material: it.material || 'Material',
            cantidad: Number(it.cantidad) || 1,
            unidad: it.unidad || 'UNID',
            nota: it.nota || ''
        }));
        estadoPlano.computoDesactualizado = false;

        guardarEstadoLocalPlano();

        if (fromParam) {
            params.delete('from');
            params.delete('retorno');
            const urlLimpia = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
            window.history.replaceState({}, document.title, urlLimpia);
        }

        if (elecUI.etapaActiva !== 'ELECTRICIDAD') {
            cambiarEtapaPlano('ELECTRICIDAD');
        } else {
            renderizarTodoPlano();
        }

        abrirModalComputoElectrico();
        notificarCad('Materiales Actualizados', `Se aplicaron ${estadoPlano.materialesEditados.length} ítems editados desde el catálogo.`);
    } catch (e) {
        console.warn('Error procesando retorno desde Materiales en Plano:', e);
    }
}
