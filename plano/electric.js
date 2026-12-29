/* ==========================================================================
   VILLASER GESTIÓN - MOTOR CAD ELÉCTRICO (ETAPA 2 + FASE 2: SIMBOLOS AEA)
   - Integración con librería única window.SimbolosAEA (30 símbolos en Plano)
   - Inyección automática del selector de etapa (Arq / Eléc) y cinta SVG AEA
   - Navegación horizontal con flechas adaptativas y rueda del mouse
   - Imán a doble cara de muro con orientación automática hacia el ambiente
   - Captura magnética por proximidad para trazado ágil de cañerías
   - Trazado de cañerías por circuito con carriles paralelos (Techo / Pared / Contrapiso)
   - Etiquetas arrastrables libremente para cañerías y bocas eléctricas
   - Cómputo 2.5D (AEA 90364) por tipo de caja + MBTF/ELV/PE + Potencia y Materiales
   ========================================================================== */

// ==========================================================================
// 0. INTEGRACIÓN CON LIBRERÍA ÚNICA window.SimbolosAEA (./shared/simbolos-aea.js)
// ==========================================================================
const ESCALA_SIMBOLO_AEA_PLANO = 1 / 65; // px Croquis -> metros mundo Plano (BASE_PX_PER_M = 65)
let _avisoSimbolosAEAFaltante = false;

const ETIQUETAS_RIBBON_ELEC = {
    BOCA_TECHO:        'Boca',
    APLIQUE:           'Aplique',
    VENTILADOR_TECHO:  'Ventil.',
    EXTRACTOR:         'Extractor',
    LUZ_EMERGENCIA:    'Emerg.',
    SENSOR_MOV:        'Sensor',
    LLAVE_1P:          'Llave 1P',
    LLAVE_2P:          'Llave 2P',
    LLAVE_3P:          'Llave 3P',
    LLAVE_COMB:        'Comb.',
    LLAVE_BIPOLAR:     'Bipolar',
    PULSADOR:          'Pulsador',
    TOMA_10A:          'Toma 10A',
    TOMA_DOBLE:        'Toma ×2',
    TOMA_20A:          'Toma 20A',
    TOMA_CUADRUPLE:    'Toma ×4',
    TOMA_EXT_IP44:     'IP44',
    TOMA_LLAVE_BANO:   'Toma+Ll.',
    CARGA_FIJA:        'Carga F.',
    MEDIDOR:           'Medidor',
    TABLERO_PRINCIPAL: 'Tab. TP',
    TABLERO:           'Tab. TS',
    PAT_JABALINA:      'PAT',
    BARRA_BEP:         'BEP',
    ALIM_AMBIENTE:     'Alim.',
    CAJA_PASO:         'Caja Paso',
    TIMBRE_CHICHARRA:  'Timbre',
    PORTERO:           'Portero',
    TOMA_DATOS:        'RJ45',
    TOMA_TV:           'TV'
};

const _RESPALDO_CATALOGO_IRAM_LEGACY = {
    BOCA_TECHO: { prefijo: 'B',  nombre: 'Boca de Centro (Techo)',        zDefault: 2.60, usaAltoAmbiente: true,  enPared: false, anclaje: 'TECHO', circDefault: 'C1', caja: 'OCTOGONAL', grupo: 'ILUMINACION',    esBoca: true,  soloAuxiliar: false, avanzado: false, icon: 'fa-regular fa-lightbulb', norma: '', descRef: '' },
    APLIQUE:    { prefijo: 'AP', nombre: 'Aplique de Pared',              zDefault: 2.10, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'RECT_5X10', grupo: 'ILUMINACION',    esBoca: true,  soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-lightbulb',   norma: '', descRef: '' },
    LLAVE_1P:   { prefijo: 'LL', nombre: 'Llave 1 Punto',                 zDefault: 1.10, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'RECT_5X10', grupo: 'MANIOBRA',       esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-toggle-on',   norma: '', descRef: '' },
    LLAVE_2P:   { prefijo: 'LL', nombre: 'Llave 2 Puntos',                zDefault: 1.10, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'RECT_5X10', grupo: 'MANIOBRA',       esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-sliders',     norma: '', descRef: '' },
    LLAVE_3P:   { prefijo: 'LL', nombre: 'Llave 3 Puntos',                zDefault: 1.10, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'RECT_5X10', grupo: 'MANIOBRA',       esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-grip-lines-vertical', norma: '', descRef: '' },
    LLAVE_COMB: { prefijo: 'LC', nombre: 'Llave Combinación',             zDefault: 1.10, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'RECT_5X10', grupo: 'MANIOBRA',       esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-code-branch', norma: '', descRef: '' },
    TOMA_10A:   { prefijo: 'T',  nombre: 'Tomacorriente Simple 10A',      zDefault: 0.30, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C2', caja: 'RECT_5X10', grupo: 'TOMACORRIENTES', esBoca: true,  soloAuxiliar: false, avanzado: false, maxTomasCaja: 1, icon: 'fa-solid fa-plug', norma: '', descRef: '' },
    TOMA_DOBLE: { prefijo: 'T',  nombre: 'Tomacorriente Doble 2×10A',     zDefault: 0.30, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C2', caja: 'RECT_5X10', grupo: 'TOMACORRIENTES', esBoca: true,  soloAuxiliar: false, avanzado: false, maxTomasCaja: 2, icon: 'fa-solid fa-plug-circle-plus', norma: '', descRef: '' },
    TOMA_20A:   { prefijo: 'TE', nombre: 'Tomacorriente Especial 20A',    zDefault: 0.30, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C3', caja: 'RECT_5X10', grupo: 'TOMACORRIENTES', esBoca: true,  soloAuxiliar: false, avanzado: false, maxTomasCaja: 1, icon: 'fa-solid fa-bolt', norma: '', descRef: '' },
    TABLERO:    { prefijo: 'TS', nombre: 'Tablero Seccional',             zDefault: 1.60, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'TS', caja: 'TABLERO',   grupo: 'TABLEROS_PAT',   esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-solid fa-server', norma: '', descRef: '' },
    CAJA_PASO:  { prefijo: 'CP', nombre: 'Caja de Paso / Derivación',     zDefault: 2.20, usaAltoAmbiente: false, enPared: true,  anclaje: 'PARED', circDefault: 'C1', caja: 'CUADRADA',  grupo: 'CANALIZACIONES', esBoca: false, soloAuxiliar: false, avanzado: false, icon: 'fa-regular fa-square', norma: '', descRef: '' }
};

function obtenerApiSimbolosAEA() {
    if (
        typeof window !== 'undefined' &&
        window.SimbolosAEA &&
        typeof window.SimbolosAEA.renderizarSimboloAEA === 'function'
    ) {
        return window.SimbolosAEA;
    }
    if (!_avisoSimbolosAEAFaltante) {
        _avisoSimbolosAEAFaltante = true;
        console.warn('[electric.js] window.SimbolosAEA no está cargado. Verificá que ../shared/simbolos-aea.js esté enlazado antes de electric.js en plano/index.html. Se activa respaldo mínimo de 11 símbolos.');
    }
    return null;
}

function normalizarClaveElemPlano(tipo, fallback = null) {
    if (typeof tipo !== 'string') return fallback;
    const limpia = tipo.trim().toUpperCase();
    if (!limpia) return fallback;

    const api = obtenerApiSimbolosAEA();
    if (api && typeof api.normalizarClaveSimboloAEA === 'function') {
        const res = api.normalizarClaveSimboloAEA(limpia, null);
        if (res) return res;
    }

    if (Object.prototype.hasOwnProperty.call(_RESPALDO_CATALOGO_IRAM_LEGACY, limpia)) {
        return limpia;
    }
    return fallback;
}

function _construirCatalogoElemIRAM() {
    const api = obtenerApiSimbolosAEA();
    if (!api || typeof api.listarSimbolosAEA !== 'function') {
        return Object.assign({}, _RESPALDO_CATALOGO_IRAM_LEGACY);
    }

    const lista = api.listarSimbolosAEA({
        modulo: 'plano',
        incluirAvanzados: true,
        incluirAuxiliares: false
    });

    const cat = {};
    lista.forEach(meta => {
        cat[meta.clave] = {
            prefijo: meta.tagBase || 'EL',
            nombre: meta.label || meta.clave,
            zDefault: typeof meta.zDefault === 'number' ? meta.zDefault : 1.10,
            usaAltoAmbiente: meta.usaAltoAmbiente === true,
            enPared: meta.pared === true,
            anclaje: meta.anclaje || (meta.pared ? 'PARED' : 'LIBRE'),
            circDefault: meta.circ || 'C1',
            caja: meta.caja || 'RECT_5X10',
            grupo: meta.grupo || 'CANALIZACIONES',
            estado: meta.estado || 'existente',
            esBoca: meta.esBoca === true,
            soloAuxiliar: meta.soloAuxiliar === true,
            avanzado: meta.avanzado === true,
            maxTomasCaja: typeof meta.maxTomasCaja === 'number' ? meta.maxTomasCaja : null,
            icon: meta.icon || 'fa-solid fa-bolt',
            norma: meta.norma || '',
            descRef: meta.descRef || ''
        };
    });

    return Object.keys(cat).length > 0 ? cat : Object.assign({}, _RESPALDO_CATALOGO_IRAM_LEGACY);
}

const CATALOGO_ELEM_IRAM = _construirCatalogoElemIRAM();

function obtenerMetaElemPlano(tipo) {
    const clave = normalizarClaveElemPlano(tipo, null);
    if (clave && Object.prototype.hasOwnProperty.call(CATALOGO_ELEM_IRAM, clave)) {
        return Object.assign({ clave }, CATALOGO_ELEM_IRAM[clave]);
    }
    const api = obtenerApiSimbolosAEA();
    if (clave && api && typeof api.obtenerMetaSimboloAEA === 'function') {
        const metaAea = api.obtenerMetaSimboloAEA(clave);
        if (metaAea) {
            return {
                clave: metaAea.clave,
                prefijo: metaAea.tagBase || 'EL',
                nombre: metaAea.label || metaAea.clave,
                zDefault: typeof metaAea.zDefault === 'number' ? metaAea.zDefault : 1.10,
                usaAltoAmbiente: metaAea.usaAltoAmbiente === true,
                enPared: metaAea.pared === true,
                anclaje: metaAea.anclaje || (metaAea.pared ? 'PARED' : 'LIBRE'),
                circDefault: metaAea.circ || 'C1',
                caja: metaAea.caja || 'RECT_5X10',
                grupo: metaAea.grupo || 'CANALIZACIONES',
                estado: metaAea.estado || 'existente',
                esBoca: metaAea.esBoca === true,
                soloAuxiliar: metaAea.soloAuxiliar === true,
                avanzado: metaAea.avanzado === true,
                maxTomasCaja: typeof metaAea.maxTomasCaja === 'number' ? metaAea.maxTomasCaja : null,
                icon: metaAea.icon || 'fa-solid fa-bolt',
                norma: metaAea.norma || '',
                descRef: metaAea.descRef || ''
            };
        }
    }
    return null;
}

function normalizarTiposElementosPlano() {
    if (typeof estadoPlano === 'undefined' || !Array.isArray(estadoPlano.elementosElectricos)) return;
    estadoPlano.elementosElectricos.forEach(el => {
        if (!el || typeof el.tipo !== 'string') return;
        const claveNorm = normalizarClaveElemPlano(el.tipo, null);
        if (claveNorm && claveNorm !== el.tipo) {
            el.tipo = claveNorm;
        }
    });
}

function generarIconoRibbonElemHtml(clave, meta, size = 24) {
    const api = obtenerApiSimbolosAEA();
    if (api && typeof api.renderizarMiniSvgAEA === 'function') {
        const svg = api.renderizarMiniSvgAEA(clave, {
            size,
            pad: 2.6,
            mostrarMuro: meta?.enPared === true,
            stroke: '#0f172a',
            fill: '#ffffff',
            strokeWidth: 1.9,
            color20A: '#dc2626',
            colorAlim: '#dc2626'
        });
        return `<span class="elec-sym-badge">${svg}</span>`;
    }
    const iconCls = (meta && meta.icon) ? meta.icon : 'fa-solid fa-bolt';
    return `<i class="${escapeXmlPlano(iconCls)}"></i>`;
}

const CATALOGO_TIPOS_CANO = {
    CORRUGADO:         { nombre: 'Caño Corrugado PVC Ignífugo',          corto: 'Corrug. PVC',    grupo: 'PVC',         esCanal: false, esMetalico: false, largoComercial: 25, envase: 'rollo/s' },
    CORRUGADO_PESADO:  { nombre: 'Caño Corrugado PVC Semipesado / Losa', corto: 'Corrug. Pes.',   grupo: 'PVC',         esCanal: false, esMetalico: false, largoComercial: 25, envase: 'rollo/s' },
    PVC_RIGIDO:        { nombre: 'Caño PVC Rígido (Recto)',              corto: 'PVC Rígido',     grupo: 'PVC',         esCanal: false, esMetalico: false, largoComercial: 3,  envase: 'tira/s' },
    CABLE_CANAL:       { nombre: 'Cable Canal PVC (Superficie)',         corto: 'Cable Canal',    grupo: 'PVC',         esCanal: true,  esMetalico: false, largoComercial: 2,  envase: 'tira/s' },
    ACERO_LIVIANO:     { nombre: 'Caño Metálico - Acero Liviano',        corto: 'Acero Liv.',     grupo: 'METALICO',    esCanal: false, esMetalico: true,  largoComercial: 3,  envase: 'tira/s' },
    ACERO_SEMIPESADO:  { nombre: 'Caño Metálico - Acero Semipesado',     corto: 'Acero Semi.',    grupo: 'METALICO',    esCanal: false, esMetalico: true,  largoComercial: 3,  envase: 'tira/s' },
    ACERO_GALVANIZADO: { nombre: 'Caño Metálico - Acero Galvanizado',    corto: 'Acero Galv.',    grupo: 'METALICO',    esCanal: false, esMetalico: true,  largoComercial: 3,  envase: 'tira/s' },
    FLEXIBLE_METALICO: { nombre: 'Caño Flexible Metálico',               corto: 'Flex. Metálico', grupo: 'METALICO',    esCanal: false, esMetalico: true,  largoComercial: 25, envase: 'rollo/s' },
    PEAD_SUBTERRANEO:  { nombre: 'Caño PEAD / Tritubo Subterráneo',      corto: 'PEAD Subt.',     grupo: 'SUBTERRANEO', esCanal: false, esMetalico: false, largoComercial: 25, envase: 'rollo/s' }
};

const DIAMETROS_CANO_REDONDO = [
    '5/8" (Ø 16mm)',
    '3/4" (Ø 20mm)',
    '7/8" (Ø 22mm)',
    '1" (Ø 25mm)',
    '1 1/4" (Ø 32mm)',
    '1 1/2" (Ø 40mm)'
];

const MEDIDAS_CABLE_CANAL = [
    '18×10 mm',
    '20×10 mm',
    '25×12 mm',
    '40×16 mm',
    '40×25 mm',
    '60×40 mm'
];

const elecUI = {
    etapaActiva: 'ARQ', // 'ARQ' | 'ELEC'
    herramienta: null,  // 'ELEC_BOCA_TECHO' | 'ELEC_TOMA_10A' | ... | 'ELEC_TRAMO'
    circuitoActivo: 'C1',
    recorridoActivo: 'TECHO',       // 'TECHO' | 'PARED' | 'CONTRAPISO'
    montajeParedActivo: 'EMBUTIDA', // 'EMBUTIDA' | 'SOBRE_INTERNA' | 'SOBRE_EXTERNA'
    tipoCanoActivo: 'CORRUGADO',
    canoDiamActivo: '3/4" (Ø 20mm)',
    desperdicioPct: 10,
    capaVisible: true,
    origenTramoId: null,
    snapMuroActual: null,
    arrastrandoElemId: null,
    arrastrandoArcoTramoId: null,
    arrastrandoArcoMeta: null,
    arrastrandoRotLabelTipo: null, // 'TRAMO_ELEC' | 'ELEM_ELEC'
    arrastrandoRotLabelId: null,
    arrastrandoRotLabelMeta: null,
    _undoRotPendiente: false,
    proyectosPotenciaCache: []
};

// ==========================================================================
// 1. INICIALIZACIÓN, INYECCIÓN DE BARRA Y SINCRONIZACIÓN DE CAPAS SVG
// ==========================================================================
function resetearEstadoElectricoUI() {
    elecUI.etapaActiva = 'ARQ';
    elecUI.herramienta = null;
    elecUI.circuitoActivo = 'C1';
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;
    elecUI.arrastrandoElemId = null;
    elecUI.arrastrandoArcoTramoId = null;
    elecUI.arrastrandoArcoMeta = null;
    elecUI.arrastrandoRotLabelTipo = null;
    elecUI.arrastrandoRotLabelId = null;
    elecUI.arrastrandoRotLabelMeta = null;
    elecUI._undoRotPendiente = false;
    elecUI.proyectosPotenciaCache = [];

    document.getElementById('modalCircuitosPlano')?.classList.add('oculto');
    document.getElementById('modalComputoElectrico')?.classList.add('oculto');

    const btnArq = document.getElementById('btnEtapaArq');
    const btnElec = document.getElementById('btnEtapaElec');
    const ribArq = document.getElementById('ribbonArquitectura');
    const ribElec = document.getElementById('ribbonElectricidad');
    if (btnArq) btnArq.classList.add('active');
    if (btnElec) btnElec.classList.remove('active');
    if (ribArq) ribArq.classList.remove('oculto');
    if (ribElec) ribElec.classList.add('oculto');
}

document.addEventListener('DOMContentLoaded', () => {
    inyectarCapasSvgElectricas();
    inyectarInterfazElectrica();
    inicializarEventosLienzoElectrico();
    normalizarTiposElementosPlano();
    const uidInicial = typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null;
    if (uidInicial) {
        verificarRetornoMaterialesPlano(uidInicial);
    }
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

    if (!document.getElementById('layerControlesElectricos')) {
        const gCtrl = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        gCtrl.setAttribute('id', 'layerControlesElectricos');
        if (handles) vp.insertBefore(gCtrl, handles);
        else vp.appendChild(gCtrl);
    }
}

function _construirHtmlBotonesRibbonElectrica() {
    const api = obtenerApiSimbolosAEA();
    let grupos = [];

    if (api && typeof api.listarGruposSimbolosAEA === 'function') {
        grupos = api.listarGruposSimbolosAEA({
            modulo: 'plano',
            incluirAvanzados: true,
            incluirAuxiliares: false
        }).map(g => ({
            label: g.label,
            claves: g.items.map(it => it.clave)
        }));
    } else {
        grupos = [{
            label: 'Simbología Eléctrica',
            claves: Object.keys(CATALOGO_ELEM_IRAM)
        }];
    }

    const bloques = [];
    grupos.forEach(g => {
        const btns = g.claves.map(clave => {
            const meta = obtenerMetaElemPlano(clave);
            if (!meta) return '';
            const labelCorto = ETIQUETAS_RIBBON_ELEC[clave] || meta.nombre;
            const titulo = [meta.nombre, meta.norma ? `(${meta.norma})` : '', meta.descRef || '']
                .filter(Boolean)
                .join(' — ');
            return `
                <button type="button" id="tool-ELEC_${escapeXmlPlano(clave)}" class="cad-tool-btn elec-sym-btn"
                        onclick="seleccionarHerramientaElectrica('ELEC_${escapeXmlPlano(clave)}')"
                        title="${escapeXmlPlano(titulo)}">
                    ${generarIconoRibbonElemHtml(clave, meta, 24)}
                    <span>${escapeXmlPlano(labelCorto)}</span>
                </button>
            `;
        }).filter(Boolean).join('');

        if (btns) {
            bloques.push({ label: g.label, html: btns });
        }
    });

    return bloques.map((b, idx) => {
        const sep = idx > 0
            ? `<div class="elec-group-sep" title="${escapeXmlPlano(b.label)}"></div>`
            : '';
        return `${sep}${b.html}`;
    }).join('');
}

function inyectarEstilosRibbonElectrica() {
    if (document.getElementById('estilosRibbonElecDinamico')) return;
    const style = document.createElement('style');
    style.id = 'estilosRibbonElecDinamico';
    style.textContent = `
        #ribbonArquitectura.oculto,
        #ribbonElectricidad.oculto {
            display: none !important;
        }
        .elec-stage-switch {
            display: inline-flex;
            align-items: center;
            gap: 2px;
            padding: 2px;
            border-radius: 7px;
            background: rgba(15, 23, 42, 0.72);
            border: 1px solid rgba(148, 163, 184, 0.28);
            flex-shrink: 0;
            margin-right: 4px;
        }
        .elec-stage-btn {
            border: none;
            background: transparent;
            color: #cbd5e1;
            font-size: 0.72rem;
            font-weight: 700;
            padding: 4px 8px;
            border-radius: 5px;
            cursor: pointer;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            white-space: nowrap;
        }
        .elec-stage-btn.active {
            background: #2563eb;
            color: #ffffff;
        }
        #ribbonElectricidad {
            display: flex;
            align-items: center;
            gap: 4px;
            flex: 1;
            min-width: 0;
        }
        .elec-ribbon-track {
            display: flex;
            align-items: center;
            gap: 4px;
            flex: 1;
            min-width: 0;
            overflow-x: auto;
            overflow-y: hidden;
            scrollbar-width: none;
            -webkit-overflow-scrolling: touch;
            scroll-behavior: smooth;
        }
        .elec-ribbon-track::-webkit-scrollbar {
            display: none;
        }
        .elec-ribbon-arrow {
            width: 24px;
            height: 34px;
            border-radius: 6px;
            border: 1px solid rgba(148, 163, 184, 0.30);
            background: rgba(15, 23, 42, 0.88);
            color: #e2e8f0;
            cursor: pointer;
            flex-shrink: 0;
            display: inline-flex;
            align-items: center;
            justify-content: center;
        }
        .elec-ribbon-arrow.oculta {
            display: none;
        }
        .elec-ribbon-arrow:disabled {
            opacity: 0.35;
            cursor: default;
        }
        .elec-group-sep {
            width: 1px;
            height: 26px;
            background: rgba(148, 163, 184, 0.35);
            margin: 0 3px;
            flex-shrink: 0;
        }
        .elec-sym-btn {
            flex-shrink: 0;
            white-space: nowrap;
        }
        .elec-sym-badge {
            width: 26px;
            height: 26px;
            background: #ffffff;
            border-radius: 5px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            border: 1px solid rgba(15, 23, 42, 0.14);
        }
        .elec-sym-badge svg {
            width: 24px;
            height: 24px;
            display: block;
        }
        .elec-ribbon-select {
            height: 30px;
            background: #0f172a;
            color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.35);
            border-radius: 6px;
            padding: 0 6px;
            font-size: 0.72rem;
            font-weight: 600;
            flex-shrink: 0;
        }
    `;
    document.head.appendChild(style);
}

function actualizarFlechasRibbonElectrica() {
    const track = document.getElementById('ribbonElecScrollTrack');
    const btnPrev = document.getElementById('btnRibbonElecPrev');
    const btnNext = document.getElementById('btnRibbonElecNext');
    if (!track || !btnPrev || !btnNext) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const hayOverflow = maxScroll > 2;
    btnPrev.classList.toggle('oculta', !hayOverflow);
    btnNext.classList.toggle('oculta', !hayOverflow);

    if (hayOverflow) {
        btnPrev.disabled = track.scrollLeft <= 2;
        btnNext.disabled = track.scrollLeft >= maxScroll - 2;
    }
}

function desplazarRibbonElectrica(direccion) {
    const track = document.getElementById('ribbonElecScrollTrack');
    if (!track) return;
    const paso = Math.max(180, Math.round(track.clientWidth * 0.65));
    track.scrollBy({ left: direccion * paso, behavior: 'smooth' });
}

function inyectarInterfazElectrica() {
    inyectarEstilosRibbonElectrica();

    let ribArq = document.getElementById('ribbonArquitectura');
    if (!ribArq) {
        const refBtn = document.getElementById('tool-SELECCIONAR') || document.querySelector('.cad-tool-btn');
        ribArq = refBtn ? refBtn.parentElement : null;
        if (ribArq && !ribArq.id) ribArq.id = 'ribbonArquitectura';
    }
    if (!ribArq || !ribArq.parentElement) {
        console.warn('[electric.js] No se encontró #ribbonArquitectura para inyectar la barra eléctrica.');
        return;
    }

    if (!document.getElementById('btnEtapaArq') && !document.getElementById('btnEtapaElec')) {
        const switchWrap = document.createElement('div');
        switchWrap.id = 'selectorEtapaPlano';
        switchWrap.className = 'elec-stage-switch';
        switchWrap.innerHTML = `
            <button type="button" id="btnEtapaArq" class="elec-stage-btn active"
                    onclick="cambiarEtapaPlano('ARQ')" title="Etapa Arquitectura">
                <i class="fa-solid fa-drafting-compass"></i> Arq
            </button>
            <button type="button" id="btnEtapaElec" class="elec-stage-btn"
                    onclick="cambiarEtapaPlano('ELEC')" title="Etapa Eléctrica (AEA)">
                <i class="fa-solid fa-bolt"></i> Eléc
            </button>
        `;
        ribArq.insertAdjacentElement('beforebegin', switchWrap);
    }

    let ribElec = document.getElementById('ribbonElectricidad');
    if (!ribElec) {
        ribElec = document.createElement('div');
        ribElec.id = 'ribbonElectricidad';
        ribElec.className = 'oculto';
        ribElec.innerHTML = `
            <button type="button" id="btnRibbonElecPrev" class="elec-ribbon-arrow oculta"
                    onclick="desplazarRibbonElectrica(-1)" title="Desplazar izquierda">
                <i class="fa-solid fa-chevron-left"></i>
            </button>
            <div id="ribbonElecScrollTrack" class="elec-ribbon-track">
                <button type="button" id="tool-ELEC-SELECT" class="cad-tool-btn elec-tool-btn active"
                        onclick="seleccionarHerramientaElectrica('SELECCIONAR')"
                        title="Seleccionar / mover elementos o etiquetas">
                    <i class="fa-solid fa-arrow-pointer"></i>
                    <span>Seleccionar</span>
                </button>
                <div class="elec-group-sep"></div>
                ${_construirHtmlBotonesRibbonElectrica()}
                <div class="elec-group-sep"></div>
                <button type="button" id="tool-ELEC_TRAMO" class="cad-tool-btn elec-tool-btn"
                        onclick="seleccionarHerramientaElectrica('ELEC_TRAMO')"
                        title="Trazar cañería entre bocas / cajas">
                    <i class="fa-solid fa-route"></i>
                    <span>Cañería</span>
                </button>
                <div class="elec-group-sep"></div>
                <select id="selCircuitoElectricoActivo" class="elec-ribbon-select"
                        onchange="cambiarCircuitoActivo(this.value)" title="Circuito activo"></select>
                <button type="button" class="cad-tool-btn elec-tool-btn"
                        onclick="abrirModalCircuitosPlano()" title="Gestionar circuitos del plano">
                    <i class="fa-solid fa-diagram-project"></i>
                    <span>Circ.</span>
                </button>
                <select id="selRecorridoElectricoActivo" class="elec-ribbon-select"
                        onchange="cambiarRecorridoActivo(this.value)" title="Vía de canalización">
                    <option value="TECHO">Techo</option>
                    <option value="PARED">Pared</option>
                    <option value="CONTRAPISO">Piso</option>
                </select>
                <button type="button" id="btnAbrirComputoPlano" class="cad-tool-btn elec-tool-btn"
                        onclick="abrirModalComputoElectrico()" title="Cómputo de materiales 2.5D">
                    <i class="fa-solid fa-calculator"></i> Cómputo 2.5D (0)
                </button>
            </div>
            <button type="button" id="btnRibbonElecNext" class="elec-ribbon-arrow oculta"
                    onclick="desplazarRibbonElectrica(1)" title="Desplazar derecha">
                <i class="fa-solid fa-chevron-right"></i>
            </button>
        `;
        ribArq.insertAdjacentElement('afterend', ribElec);
    }

    const selRec = document.getElementById('selRecorridoElectricoActivo');
    if (selRec) selRec.value = elecUI.recorridoActivo || 'TECHO';

    const track = document.getElementById('ribbonElecScrollTrack');
    if (track && track.dataset.elecEventsBound !== '1') {
        track.dataset.elecEventsBound = '1';
        track.addEventListener('scroll', actualizarFlechasRibbonElectrica, { passive: true });
        track.addEventListener('wheel', (e) => {
            if (track.scrollWidth <= track.clientWidth + 1) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                track.scrollLeft += e.deltaY;
            }
        }, { passive: false });
        window.addEventListener('resize', actualizarFlechasRibbonElectrica);
        if (typeof ResizeObserver === 'function') {
            if (elecUI._ribbonRO) elecUI._ribbonRO.disconnect();
            elecUI._ribbonRO = new ResizeObserver(() => {
                requestAnimationFrame(actualizarFlechasRibbonElectrica);
            });
            elecUI._ribbonRO.observe(track);
        }
    }

    actualizarFlechasRibbonElectrica();
}

function cambiarEtapaPlano(etapa) {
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
        if (typeof cadUI !== 'undefined') cadUI.herramienta = 'SELECCIONAR';
        document.querySelectorAll('.cad-tool-btn, .elec-tool-btn').forEach(b => b.classList.remove('active'));
        document.getElementById('tool-ELEC-SELECT')?.classList.add('active');
        if (typeof actualizarSelectCircuitosUI === 'function') actualizarSelectCircuitosUI();
        if (typeof actualizarBadgeBotonComputo === 'function') actualizarBadgeBotonComputo();
        const hud = document.getElementById('hudAyudaHerramienta');
        if (hud) {
            hud.innerHTML = `<i class="fa-solid fa-bolt"></i> Etapa Eléctrica: elegí un símbolo AEA (se acopla a la cara del muro) o trazá cañerías por circuito.`;
        }
        requestAnimationFrame(actualizarFlechasRibbonElectrica);
    } else if (typeof seleccionarHerramienta === 'function') {
        seleccionarHerramienta('SELECCIONAR');
    }

    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function seleccionarHerramientaElectrica(tool) {
    elecUI.etapaActiva = 'ELEC';
    elecUI.herramienta = tool;
    elecUI.origenTramoId = null;
    elecUI.snapMuroActual = null;

    if (tool === 'SELECCIONAR') {
        if (typeof cadUI !== 'undefined') cadUI.herramienta = 'SELECCIONAR';
        elecUI.herramienta = null;
    } else if (typeof cadUI !== 'undefined') {
        cadUI.herramienta = tool;
    }

    document.querySelectorAll('.cad-tool-btn, .elec-tool-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`tool-${tool}`) || document.getElementById('tool-ELEC-SELECT');
    if (btn) btn.classList.add('active');

    let mensajeHud = '';
    if (tool === 'SELECCIONAR') {
        mensajeHud = 'Clic para seleccionar • Arrastrá símbolos, arcos o etiquetas libremente • Supr para borrar';
    } else if (tool === 'ELEC_TRAMO') {
        mensajeHud = 'Paso 1: hacé clic sobre la caja o boca de ORIGEN de la cañería';
    } else {
        const meta = obtenerMetaElemPlano(tool.replace('ELEC_', ''));
        if (meta) {
            if (meta.enPared) {
                mensajeHud = `${meta.nombre}: acercate a la cara del muro y hacé clic (Z=${meta.zDefault.toFixed(2)} m)`;
            } else if (meta.anclaje === 'TECHO') {
                mensajeHud = `${meta.nombre}: hacé clic en el techo del ambiente para ubicarlo`;
            } else if (meta.anclaje === 'PISO') {
                mensajeHud = `${meta.nombre}: hacé clic en piso/patio exterior para ubicarlo (Z=${meta.zDefault.toFixed(2)} m)`;
            } else {
                mensajeHud = `${meta.nombre}: hacé clic en el plano para ubicarlo`;
            }
        }
    }

    const hud = document.getElementById('hudAyudaHerramienta');
    if (hud) hud.innerHTML = `<i class="fa-solid fa-bolt"></i> ${escapeXmlPlano(mensajeHud)}`;

    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function cambiarCircuitoActivo(circId) {
    elecUI.circuitoActivo = circId || 'C1';
}

function cambiarRecorridoActivo(via) {
    elecUI.recorridoActivo = via || 'TECHO';
    const sel = document.getElementById('selRecorridoElectricoActivo');
    if (sel && sel.value !== elecUI.recorridoActivo) {
        sel.value = elecUI.recorridoActivo;
    }
    if (typeof actualizarInspectorDerecho === 'function') actualizarInspectorDerecho();
}

function obtenerTipoCanoTramo(tr) {
    const t = tr?.tipoCano;
    return (t && CATALOGO_TIPOS_CANO[t]) ? t : 'CORRUGADO';
}

function obtenerMontajeParedTramo(tr) {
    const m = tr?.montajePared;
    if (m === 'EMBUTIDA' || m === 'SOBRE_INTERNA' || m === 'SOBRE_EXTERNA') return m;
    return obtenerTipoCanoTramo(tr) === 'CABLE_CANAL' ? 'SOBRE_INTERNA' : 'EMBUTIDA';
}

function obtenerListaMedidasParaTipo(tipoCano) {
    return CATALOGO_TIPOS_CANO[tipoCano]?.esCanal ? MEDIDAS_CABLE_CANAL : DIAMETROS_CANO_REDONDO;
}

function obtenerDiamCanoTramo(tr) {
    const tipo = obtenerTipoCanoTramo(tr);
    const lista = obtenerListaMedidasParaTipo(tipo);
    if (tr?.canoDiam && lista.includes(tr.canoDiam)) return tr.canoDiam;
    if (!CATALOGO_TIPOS_CANO[tipo]?.esCanal && DIAMETROS_CANO_REDONDO.includes(elecUI.canoDiamActivo)) {
        return elecUI.canoDiamActivo;
    }
    return CATALOGO_TIPOS_CANO[tipo]?.esCanal ? '20×10 mm' : '3/4" (Ø 20mm)';
}

function generarOpcionesTipoCanoHtml(valorActual) {
    const grupos = [
        { key: 'PVC', label: 'PVC / Canalización Plástica' },
        { key: 'METALICO', label: 'Canalización Metálica' },
        { key: 'SUBTERRANEO', label: 'Subterránea / Bajo Tierra' }
    ];
    return grupos.map(g => {
        const opts = Object.entries(CATALOGO_TIPOS_CANO)
            .filter(([, meta]) => meta.grupo === g.key)
            .map(([id, meta]) =>
                `<option value="${escapeXmlPlano(id)}" ${id === valorActual ? 'selected' : ''}>${escapeXmlPlano(meta.nombre)}</option>`
            ).join('');
        return `<optgroup label="${escapeXmlPlano(g.label)}">${opts}</optgroup>`;
    }).join('');
}

function generarOpcionesDiametroHtml(tipoCano, valorActual) {
    const lista = obtenerListaMedidasParaTipo(tipoCano);
    return lista.map(opt =>
        `<option value="${escapeXmlPlano(opt)}" ${opt === valorActual ? 'selected' : ''}>${escapeXmlPlano(opt)}</option>`
    ).join('');
}

function editarConfigDefectoElectrica(prop, val) {
    if (prop === 'recorrido') {
        cambiarRecorridoActivo(val);
        return;
    }
    if (prop === 'montajePared') {
        elecUI.montajeParedActivo = val;
    } else if (prop === 'tipoCano') {
        elecUI.tipoCanoActivo = val;
        const meta = CATALOGO_TIPOS_CANO[val];
        const lista = obtenerListaMedidasParaTipo(val);
        if (!lista.includes(elecUI.canoDiamActivo)) {
            elecUI.canoDiamActivo = meta?.esCanal ? '20×10 mm' : '3/4" (Ø 20mm)';
        }
        if (meta?.esCanal && elecUI.montajeParedActivo === 'EMBUTIDA') {
            elecUI.montajeParedActivo = 'SOBRE_INTERNA';
        }
    } else if (prop === 'canoDiam') {
        elecUI.canoDiamActivo = val;
    }
    if (typeof actualizarInspectorDerecho === 'function') actualizarInspectorDerecho();
}

// === FIN PARTE 1 DE 3 — Pegar PARTE 2/3 inmediatamente debajo ===

function obtenerInfoCarasMuro(m) {
    const dx = m.x2 - m.x1;
    const dy = m.y2 - m.y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;
    const halfEsp = (m.espesor || 0.15) / 2;
    const mx = (m.x1 + m.x2) / 2;
    const my = (m.y1 + m.y2) / 2;
    const probe = halfEsp + 0.35;

    const ambPos = detectarAmbienteEnPunto(mx + nx * probe, my + ny * probe);
    const ambNeg = detectarAmbienteEnPunto(mx - nx * probe, my - ny * probe);

    const esIntPos = Boolean(ambPos && ambPos.zona !== 'EXTERIOR');
    const esIntNeg = Boolean(ambNeg && ambNeg.zona !== 'EXTERIOR');

    let ladoInterno = 1;
    let esMuroPerimetral = false;

    if (esIntPos && !esIntNeg) {
        ladoInterno = 1;
        esMuroPerimetral = true;
    } else if (!esIntPos && esIntNeg) {
        ladoInterno = -1;
        esMuroPerimetral = true;
    } else if (esIntPos && esIntNeg) {
        ladoInterno = 1;
        esMuroPerimetral = false;
    } else {
        const ambInt = (estadoPlano.ambientes || []).filter(a => a.zona !== 'EXTERIOR');
        if (ambInt.length > 0) {
            const cxV = ambInt.reduce((s, a) => s + a.x + a.ancho / 2, 0) / ambInt.length;
            const cyV = ambInt.reduce((s, a) => s + a.y + a.largo / 2, 0) / ambInt.length;
            const prod = (cxV - mx) * nx + (cyV - my) * ny;
            ladoInterno = prod >= 0 ? 1 : -1;
        }
    }

    return {
        ux, uy, nx, ny, halfEsp, len,
        ladoInterno,
        ladoExterno: ladoInterno * -1,
        esMuroPerimetral,
        ambPos,
        ambNeg
    };
}

function obtenerAmbReferenciaTramo(elA, mA, infoA) {
    if (!mA || !infoA) return null;
    if (infoA.esMuroPerimetral) {
        return infoA.ladoInterno === 1 ? infoA.ambPos : infoA.ambNeg;
    }
    if (elA?.lado === 1 && infoA.ambPos) return infoA.ambPos;
    if (elA?.lado === -1 && infoA.ambNeg) return infoA.ambNeg;
    return infoA.ambPos || infoA.ambNeg || null;
}

function resolverLadoMuroParaTramo(info, montaje, ambRef = null) {
    if (!info) return 1;
    if (info.esMuroPerimetral) {
        return montaje === 'SOBRE_EXTERNA' ? info.ladoExterno : info.ladoInterno;
    }
    if (ambRef) {
        if (info.ambPos?.id === ambRef.id) return montaje === 'SOBRE_EXTERNA' ? -1 : 1;
        if (info.ambNeg?.id === ambRef.id) return montaje === 'SOBRE_EXTERNA' ? 1 : -1;
    }
    return montaje === 'SOBRE_EXTERNA' ? info.ladoExterno : info.ladoInterno;
}

function obtenerEtiquetasCarasPared(elA, elB) {
    const mA = elA?.muroId ? (estadoPlano.muros || []).find(w => w.id === elA.muroId) : null;
    if (!mA) {
        return {
            interna: 'Sobre pared — Cara Interna (al lado del muro)',
            externa: 'Sobre pared — Cara Externa (al lado del muro)'
        };
    }
    const infoA = obtenerInfoCarasMuro(mA);
    if (infoA.esMuroPerimetral) {
        const ambInt = infoA.ladoInterno === 1 ? infoA.ambPos : infoA.ambNeg;
        const ambExt = infoA.ladoExterno === 1 ? infoA.ambPos : infoA.ambNeg;
        return {
            interna: `Sobre pared — Cara Interna${ambInt ? ' (' + ambInt.nombre + ')' : ''}`,
            externa: `Sobre pared — Cara Externa${ambExt ? ' (' + ambExt.nombre + ')' : ' (Exterior)'}`
        };
    }
    const ambRef = obtenerAmbReferenciaTramo(elA, mA, infoA);
    const ladoInt = resolverLadoMuroParaTramo(infoA, 'SOBRE_INTERNA', ambRef);
    const ambLadoInt = ladoInt === 1 ? infoA.ambPos : infoA.ambNeg;
    const ambLadoExt = ladoInt === 1 ? infoA.ambNeg : infoA.ambPos;
    return {
        interna: `Sobre pared — Cara Interna${ambLadoInt ? ' (Lado ' + ambLadoInt.nombre + ')' : ''}`,
        externa: `Sobre pared — Cara Externa${ambLadoExt ? ' (Lado ' + ambLadoExt.nombre + ')' : ''}`
    };
}

function calcularBaseCurvaTramo(elA, elB, recorrido, curveIndex = 0) {
    const invertir = String(elA.id) > String(elB.id);
    const pBase1 = invertir ? elB : elA;
    const pBase2 = invertir ? elA : elB;
    const dx = pBase2.x - pBase1.x;
    const dy = pBase2.y - pBase1.y;
    const lenBase = Math.hypot(dx, dy) || 1;
    const nx = -dy / lenBase;
    const ny = dx / lenBase;
    const mx = (elA.x + elB.x) / 2;
    const my = (elA.y + elB.y) / 2;
    const signo = recorrido === 'CONTRAPISO' ? -1 : 1;
    const dAuto = 0.5 * lenBase * signo * (0.14 + curveIndex * 0.11);
    return { mx, my, nx, ny, lenBase, dAuto };
}

function calcularOffsetParedSeg(seg) {
    if (seg.montaje === 'EMBUTIDA') {
        const maxOff = Math.max(0.008, seg.halfEsp - 0.02);
        const step = Math.min(0.026, maxOff / 1.4);
        const signedLane = seg.lane === 0
            ? 0
            : (seg.lane % 2 === 1 ? 1 : -1) * Math.ceil(seg.lane / 2) * step;
        return Math.max(-maxOff, Math.min(maxOff, signedLane));
    }
    const sepBase = 0.065;
    const stepExt = 0.048;
    return seg.ladoResuelto * (seg.halfEsp + sepBase + seg.lane * stepExt);
}

function limpiarPtsConsecutivos(pts) {
    const out = [];
    pts.forEach(p => {
        if (!p || isNaN(p.x) || isNaN(p.y)) return;
        const prev = out[out.length - 1];
        if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 0.004) {
            out.push({ x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) });
        }
    });
    return out;
}

function elementoTieneTramoFijo(elemId) {
    return (estadoPlano.tramosElectricos || []).some(
        t => Boolean(t.fijado) && (t.origenId === elemId || t.destinoId === elemId)
    );
}

function normalizarAnguloLectura(deg) {
    let a = Number(deg) || 0;
    while (a > 180) a -= 360;
    while (a <= -180) a += 360;
    if (a > 90) a -= 180;
    if (a < -90) a += 180;
    return Number(a.toFixed(1));
}

function calcularDatosEtiquetaTramo(tr, elA, elB, geom) {
    const tipoCano = obtenerTipoCanoTramo(tr);
    const metaCano = CATALOGO_TIPOS_CANO[tipoCano] || CATALOGO_TIPOS_CANO.CORRUGADO;
    const montajePared = obtenerMontajeParedTramo(tr);
    const long25 = calcularLongitudTramo25D(tr);
    const esFijo = Boolean(tr.fijado);
    const offX = tr.labelOffsetX || 0;
    const offY = tr.labelOffsetY || 0;
    const labelRot = (typeof tr.labelRot === 'number' && !isNaN(tr.labelRot)) ? tr.labelRot : 0;

    let anchorX = (elA.x + elB.x) / 2;
    let anchorY = (elA.y + elB.y) / 2;
    let baseLabelX = anchorX;
    let baseLabelY = anchorY;
    let angAuto = 0;
    let sufijoVia = '';

    if (tr.recorrido === 'PARED') {
        const pts = geom?.ptsFinal || obtenerRutaPared2D(elA, elB);
        let maxSegLen = -1;
        let bestUx = 1;
        let bestUy = 0;

        for (let i = 1; i < pts.length; i++) {
            const segDx = pts[i].x - pts[i - 1].x;
            const segDy = pts[i].y - pts[i - 1].y;
            const segLen = Math.hypot(segDx, segDy);
            // Evitar ubicar la etiqueta sobre las acometidas cortas hacia la pared
            const esStubCorto = segLen <= 0.16 && maxSegLen > 0.16;
            if (!esStubCorto && segLen > maxSegLen) {
                maxSegLen = segLen;
                bestUx = segDx / (segLen || 1);
                bestUy = segDy / (segLen || 1);
                anchorX = (pts[i - 1].x + pts[i].x) / 2;
                anchorY = (pts[i - 1].y + pts[i].y) / 2;
            }
        }

        const lane = geom?.maxLane || 0;
        if (lane > 0 && maxSegLen > 0.9) {
            const signo = lane % 2 === 1 ? 1 : -1;
            const despLong = Math.min(0.42, maxSegLen * 0.22) * Math.ceil(lane / 2) * signo;
            anchorX += bestUx * despLong;
            anchorY += bestUy * despLong;
        }

        baseLabelX = anchorX;
        baseLabelY = anchorY;
        angAuto = normalizarAnguloLectura(Math.atan2(bestUy, bestUx) * (180 / Math.PI));

        if (montajePared === 'EMBUTIDA') sufijoVia = 'Emb';
        else if (montajePared === 'SOBRE_INTERNA') sufijoVia = 'Int';
        else sufijoVia = 'Ext';
        if (metaCano.esCanal) sufijoVia += '·CC';
    } else {
        const base = calcularBaseCurvaTramo(elA, elB, tr.recorrido, geom?.curveIndex || 0);
        const dArco = (typeof tr.curvaOffset === 'number' && !isNaN(tr.curvaOffset))
            ? tr.curvaOffset
            : base.dAuto;

        // Punto exacto sobre el vértice del arco
        anchorX = base.mx + base.nx * dArco;
        anchorY = base.my + base.ny * dArco;

        // Desplazar siempre 0.25 m hacia afuera para que no tape el tirador del arco ni salte al seleccionar
        const sgn = dArco >= 0 ? 1 : -1;
        baseLabelX = anchorX + base.nx * sgn * 0.25;
        baseLabelY = anchorY + base.ny * sgn * 0.25;

        // La tangente exacta en el punto medio de una curva cuadrática es paralela al vector (elB - elA)
        angAuto = normalizarAnguloLectura(Math.atan2(elB.y - elA.y, elB.x - elA.x) * (180 / Math.PI));

        sufijoVia = tr.recorrido === 'CONTRAPISO' ? 'Piso' : 'Techo';
        if (metaCano.esCanal) sufijoVia += '·CC';
        else if (metaCano.esMetalico) sufijoVia += '·Met';
    }

    const labelX = baseLabelX + offX;
    const labelY = baseLabelY + offY;
    const textoLabel = `${tr.circuitoId} • ${long25.toFixed(1)}m · ${sufijoVia}`;
    const baseW = Math.max(0.76, textoLabel.length * 0.060 + 0.14);
    const lockSpace = esFijo ? 0.19 : 0;
    const pillW = baseW + lockSpace;
    const textShiftX = esFijo ? 0.085 : 0;

    return {
        anchorX, anchorY,
        baseLabelX, baseLabelY,
        labelX, labelY,
        offX, offY,
        angAuto, labelRot,
        sufijoVia, textoLabel,
        pillW, textShiftX,
        long25, esFijo
    };
}

function calcularDatosEtiquetaElem(el) {
    const clave = normalizarClaveElemPlano(el.tipo, el.tipo);
    const meta = obtenerMetaElemPlano(clave);
    const rad = ((el.rotacion || 0) * Math.PI) / 180;

    let labelDist = 0.42;
    let dyBase = 0.04;
    if (clave === 'BOCA_TECHO') {
        labelDist = 0.28;
        dyBase = 0.06;
    } else if (meta && (meta.anclaje === 'TECHO' || meta.anclaje === 'PISO')) {
        labelDist = 0.30;
        dyBase = 0.05;
    }

    const baseTx = el.x + Math.cos(rad + Math.PI / 2) * labelDist;
    const baseTy = el.y + Math.sin(rad + Math.PI / 2) * labelDist + dyBase;

    const offX = el.labelOffsetX || 0;
    const offY = el.labelOffsetY || 0;
    const labelX = baseTx + offX;
    // Centrado vertical exacto del texto (font-size 0.12 -> línea base ~ +0.042 debajo del centro)
    const labelY = baseTy + offY - 0.042;
    const labelRot = (typeof el.labelRot === 'number' && !isNaN(el.labelRot)) ? el.labelRot : 0;
    const subTag = el.letraEncendido ? `${el.tag} (${el.circuitoId}·${el.letraEncendido})` : `${el.tag} (${el.circuitoId})`;
    const labelW = Math.max(0.46, subTag.length * 0.068 + 0.08);
    const angWallAuto = normalizarAnguloLectura(el.rotacion || 0);

    return {
        labelX, labelY,
        offX, offY,
        labelRot, angWallAuto,
        labelW, subTag
    };
}

function actualizarSelectCircuitosUI() {
    const sel = document.getElementById('selCircuitoElectricoActivo');
    if (!sel) return;
    const circuitos = (typeof estadoPlano !== 'undefined' && Array.isArray(estadoPlano.circuitos))
        ? estadoPlano.circuitos
        : [];
    const prev = elecUI.circuitoActivo;
    sel.innerHTML = circuitos.map(c =>
        `<option value="${escapeXmlPlano(c.id)}" ${c.id === prev ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
    ).join('');
    if (!circuitos.some(c => c.id === prev) && circuitos.length > 0) {
        elecUI.circuitoActivo = circuitos[0].id;
    }
    if (circuitos.length > 0) {
        sel.value = elecUI.circuitoActivo;
    }
    if (typeof actualizarFlechasRibbonElectrica === 'function') {
        requestAnimationFrame(actualizarFlechasRibbonElectrica);
    }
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
// 3. EVENTOS EN LIENZO (COLOCACIÓN AEA, ARRASTRE Y CONEXIÓN DE CAÑERÍAS)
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

        // 1. MODO SELECCIONAR: tirador de arco, tirador de inclinación de etiqueta, cajas eléctricas o tramos
        if (h === 'SELECCIONAR') {
            const arcHandle = e.target.closest('[data-elec-arc-handle]');
            if (arcHandle) {
                const trId = arcHandle.getAttribute('data-elec-arc-handle');
                const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === trId);
                if (tr && tr.recorrido !== 'PARED') {
                    e.stopPropagation();
                    e.preventDefault();
                    if (tr.fijado) {
                        notificarCad('Cañería fija', 'Desfijá la cañería en el Inspector para modificar el arco.');
                        return;
                    }
                    const elA = (estadoPlano.elementosElectricos || []).find(x => x.id === tr.origenId);
                    const elB = (estadoPlano.elementosElectricos || []).find(x => x.id === tr.destinoId);
                    if (elA && elB) {
                        const base = calcularBaseCurvaTramo(elA, elB, tr.recorrido, 0);
                        guardarSnapshotUndo();
                        elecUI.arrastrandoArcoTramoId = tr.id;
                        elecUI.arrastrandoArcoMeta = {
                            ...base,
                            prevCurvaOffset: (typeof tr.curvaOffset === 'number' && !isNaN(tr.curvaOffset)) ? tr.curvaOffset : null
                        };
                        cadUI.seleccion = { tipo: 'TRAMO_ELEC', id: tr.id };
                        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
                        return;
                    }
                }
            }

            const rotHandle = e.target.closest('[data-elec-label-rot-handle]');
            if (rotHandle) {
                const rotId = rotHandle.getAttribute('data-elec-label-rot-handle');
                const rotTipo = rotHandle.getAttribute('data-elec-label-rot-tipo') || 'TRAMO_ELEC';
                e.stopPropagation();
                e.preventDefault();

                if (rotTipo === 'TRAMO_ELEC') {
                    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === rotId);
                    if (tr) {
                        if (tr.fijado) {
                            notificarCad('Cañería fija', 'Desfijá la cañería en el Inspector para inclinar su etiqueta.');
                            return;
                        }
                        const elA = (estadoPlano.elementosElectricos || []).find(x => x.id === tr.origenId);
                        const elB = (estadoPlano.elementosElectricos || []).find(x => x.id === tr.destinoId);
                        if (elA && elB) {
                            const geom = calcularGeometriaVisualTramos()[tr.id];
                            const datosLbl = calcularDatosEtiquetaTramo(tr, elA, elB, geom);
                            guardarSnapshotUndo();
                            elecUI.arrastrandoRotLabelTipo = 'TRAMO_ELEC';
                            elecUI.arrastrandoRotLabelId = tr.id;
                            elecUI.arrastrandoRotLabelMeta = {
                                labelX: datosLbl.labelX,
                                labelY: datosLbl.labelY,
                                prevLabelRot: datosLbl.labelRot
                            };
                            cadUI.seleccion = { tipo: 'TRAMO_ELEC', id: tr.id };
                            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
                            return;
                        }
                    }
                } else if (rotTipo === 'ELEM_ELEC') {
                    const el = (estadoPlano.elementosElectricos || []).find(x => x.id === rotId);
                    if (el) {
                        const datosLbl = calcularDatosEtiquetaElem(el);
                        guardarSnapshotUndo();
                        elecUI.arrastrandoRotLabelTipo = 'ELEM_ELEC';
                        elecUI.arrastrandoRotLabelId = el.id;
                        elecUI.arrastrandoRotLabelMeta = {
                            labelX: datosLbl.labelX,
                            labelY: datosLbl.labelY,
                            prevLabelRot: datosLbl.labelRot
                        };
                        cadUI.seleccion = { tipo: 'ELEM_ELEC', id: el.id };
                        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
                        return;
                    }
                }
            }

            if (e.target.closest('[data-cad-label-tipo]')) return;

            const targetEl = e.target.closest('[data-cad-tipo]');
            if (!targetEl) return;

            const tipo = targetEl.getAttribute('data-cad-tipo');
            const id = targetEl.getAttribute('data-cad-id');

            if (tipo === 'ELEM_ELEC') {
                e.stopPropagation();
                cadUI.seleccion = { tipo: 'ELEM_ELEC', id };
                if (elementoTieneTramoFijo(id)) {
                    elecUI.arrastrandoElemId = null;
                    notificarCad('Cañería fija conectada', 'Desfijá la cañería conectada para poder mover este elemento.');
                } else {
                    elecUI.arrastrandoElemId = id;
                    guardarSnapshotUndo();
                }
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

        // 3. MODO INSERCIÓN DE SÍMBOLOS ELÉCTRICOS AEA / IEC 60617
        if (h && h.startsWith('ELEC_')) {
            e.stopPropagation();
            const tipoSym = normalizarClaveElemPlano(h.replace('ELEC_', ''), null);
            const meta = tipoSym ? obtenerMetaElemPlano(tipoSym) : null;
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
            const zVal = meta.usaAltoAmbiente
                ? (amb?.alto || estadoPlano.alturaLosaDefault || meta.zDefault || 2.60)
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
                labelOffsetY: 0,
                labelRot: 0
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

        if (elecUI.arrastrandoRotLabelId && elecUI.arrastrandoRotLabelMeta) {
            let item = null;
            if (elecUI.arrastrandoRotLabelTipo === 'TRAMO_ELEC') {
                item = (estadoPlano.tramosElectricos || []).find(t => t.id === elecUI.arrastrandoRotLabelId);
                if (item && item.fijado) return;
            } else if (elecUI.arrastrandoRotLabelTipo === 'ELEM_ELEC') {
                item = (estadoPlano.elementosElectricos || []).find(x => x.id === elecUI.arrastrandoRotLabelId);
            }

            if (item) {
                const { labelX, labelY } = elecUI.arrastrandoRotLabelMeta;
                const angDeg = Math.atan2(mundoRaw.y - labelY, mundoRaw.x - labelX) * (180 / Math.PI);
                const paso = e.shiftKey ? 1 : 5;
                let angSnap = Math.round(angDeg / paso) * paso;
                if (angSnap > 180) angSnap -= 360;
                if (angSnap <= -180) angSnap += 360;
                item.labelRot = Number(angSnap.toFixed(1));
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            }
            return;
        }

        if (elecUI.arrastrandoArcoTramoId && elecUI.arrastrandoArcoMeta) {
            const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === elecUI.arrastrandoArcoTramoId);
            if (tr && !tr.fijado) {
                const { mx, my, nx, ny } = elecUI.arrastrandoArcoMeta;
                const rawD = (mundoRaw.x - mx) * nx + (mundoRaw.y - my) * ny;
                const paso = e.shiftKey ? 0.01 : 0.05;
                const dSnap = Math.round(rawD / paso) * paso;
                const dClamped = Math.max(-6, Math.min(6, dSnap));
                tr.curvaOffset = Number(dClamped.toFixed(2));
                if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            }
            return;
        }

        if (elecUI.arrastrandoElemId) {
            const el = estadoPlano.elementosElectricos.find(x => x.id === elecUI.arrastrandoElemId);
            if (el) {
                const meta = obtenerMetaElemPlano(el.tipo);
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
            const tipoSym = normalizarClaveElemPlano(cadUI.herramienta.replace('ELEC_', ''), null);
            const meta = tipoSym ? obtenerMetaElemPlano(tipoSym) : null;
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
        if (elecUI.arrastrandoRotLabelId) {
            elecUI.arrastrandoRotLabelTipo = null;
            elecUI.arrastrandoRotLabelId = null;
            elecUI.arrastrandoRotLabelMeta = null;
            guardarEstadoLocalPlano();
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        }
        if (elecUI.arrastrandoArcoTramoId) {
            elecUI.arrastrandoArcoTramoId = null;
            elecUI.arrastrandoArcoMeta = null;
            guardarEstadoLocalPlano();
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        }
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
        if (e.key === 'Escape' && elecUI.arrastrandoRotLabelId) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const item = elecUI.arrastrandoRotLabelTipo === 'TRAMO_ELEC'
                ? (estadoPlano.tramosElectricos || []).find(t => t.id === elecUI.arrastrandoRotLabelId)
                : (estadoPlano.elementosElectricos || []).find(x => x.id === elecUI.arrastrandoRotLabelId);
            if (item && elecUI.arrastrandoRotLabelMeta) {
                item.labelRot = elecUI.arrastrandoRotLabelMeta.prevLabelRot;
            }
            elecUI.arrastrandoRotLabelTipo = null;
            elecUI.arrastrandoRotLabelId = null;
            elecUI.arrastrandoRotLabelMeta = null;
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            return;
        }
        if (e.key === 'Escape' && elecUI.arrastrandoArcoTramoId) {
            e.preventDefault();
            e.stopImmediatePropagation();
            const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === elecUI.arrastrandoArcoTramoId);
            if (tr && elecUI.arrastrandoArcoMeta) {
                tr.curvaOffset = elecUI.arrastrandoArcoMeta.prevCurvaOffset;
            }
            elecUI.arrastrandoArcoTramoId = null;
            elecUI.arrastrandoArcoMeta = null;
            if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
            return;
        }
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

    const metaA = obtenerMetaElemPlano(elA.tipo);
    const metaB = obtenerMetaElemPlano(elB.tipo);

    let recorrido = elecUI.recorridoActivo || 'TECHO';
    if (metaA?.anclaje === 'TECHO' || metaB?.anclaje === 'TECHO') {
        recorrido = 'TECHO';
    }

    const tipoCano = (elecUI.tipoCanoActivo && CATALOGO_TIPOS_CANO[elecUI.tipoCanoActivo])
        ? elecUI.tipoCanoActivo
        : 'CORRUGADO';

    const listaMed = obtenerListaMedidasParaTipo(tipoCano);
    const canoDiam = listaMed.includes(elecUI.canoDiamActivo)
        ? elecUI.canoDiamActivo
        : (CATALOGO_TIPOS_CANO[tipoCano]?.esCanal ? '20×10 mm' : '3/4" (Ø 20mm)');

    let montajePared = elecUI.montajeParedActivo || 'EMBUTIDA';
    if (CATALOGO_TIPOS_CANO[tipoCano]?.esCanal && montajePared === 'EMBUTIDA') {
        montajePared = 'SOBRE_INTERNA';
    }

    const obstruido = recorrido === 'PARED' ? verificarObstruccionAbertura(elA, elB) : false;

    guardarSnapshotUndo();
    const nuevoTramo = {
        id: 'tr_' + Date.now() + '_' + Math.floor(Math.random() * 999),
        origenId,
        destinoId,
        circuitoId: elA.circuitoId || elecUI.circuitoActivo || 'C1',
        recorrido,
        montajePared,
        tipoCano,
        canoDiam,
        curvaOffset: null, // null = automático; número = flecha del arco en metros
        obstruido,
        fijado: false,
        labelOffsetX: 0,
        labelOffsetY: 0,
        labelRot: 0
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

    const metaA = obtenerMetaElemPlano(elA.tipo);
    const metaB = obtenerMetaElemPlano(elB.tipo);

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
    if (!elA.muroId || !elB.muroId || metaA?.anclaje === 'TECHO' || metaB?.anclaje === 'TECHO') {
        return Number((dist2D + Math.abs(zB - zA)).toFixed(2));
    }
    return Number((Math.abs(techo - zA) + dist2D + Math.abs(techo - zB)).toFixed(2));
}

// ==========================================================================
// 5. RENDERIZADO SVG DE CAÑERÍAS (CARRILES PARALELOS) Y SÍMBOLOS AEA / IRAM
// ==========================================================================
function calcularGeometriaVisualTramos() {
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
            const montaje = obtenerMontajeParedTramo(tr);
            const mA = elA.muroId ? (estadoPlano.muros || []).find(w => w.id === elA.muroId) : null;
            const mB = elB.muroId ? (estadoPlano.muros || []).find(w => w.id === elB.muroId) : null;

            // Caso 1: Ambas cajas sobre el mismo muro
            if (mA && mB && mA.id === mB.id) {
                const info = obtenerInfoCarasMuro(mA);
                const ambRef = obtenerAmbReferenciaTramo(elA, mA, info);
                const ladoResuelto = resolverLadoMuroParaTramo(info, montaje, ambRef);
                const dA = elA.distSobreMuro ?? ((elA.x - mA.x1) * info.ux + (elA.y - mA.y1) * info.uy);
                const dB = elB.distSobreMuro ?? ((elB.x - mA.x1) * info.ux + (elB.y - mA.y1) * info.uy);
                const cA = { x: mA.x1 + info.ux * dA, y: mA.y1 + info.uy * dA };
                const cB = { x: mA.x1 + info.ux * dB, y: mA.y1 + info.uy * dB };

                const segObj = {
                    tramoId: tr.id,
                    muroId: mA.id,
                    montaje,
                    minD: Math.min(dA, dB),
                    maxD: Math.max(dA, dB),
                    cA, cB,
                    ux: info.ux, uy: info.uy,
                    nx: info.nx, ny: info.ny,
                    halfEsp: info.halfEsp,
                    ladoResuelto,
                    lane: 0
                };
                segmentosPared.push(segObj);
                resultado[tr.id] = { tipo: 'PARED_MISMO_MURO', montaje, elA, elB, segsTramo: [segObj] };
                return;
            }

            // Caso 2: Cajas sobre dos muros distintos (esquina real en L o muros paralelos)
            if (mA && mB && mA.id !== mB.id) {
                const infoA = obtenerInfoCarasMuro(mA);
                const infoB = obtenerInfoCarasMuro(mB);
                const ambRef = obtenerAmbReferenciaTramo(elA, mA, infoA);
                const ladoResA = resolverLadoMuroParaTramo(infoA, montaje, ambRef);
                const ladoResB = resolverLadoMuroParaTramo(infoB, montaje, ambRef);

                const dA = elA.distSobreMuro ?? ((elA.x - mA.x1) * infoA.ux + (elA.y - mA.y1) * infoA.uy);
                const dB = elB.distSobreMuro ?? ((elB.x - mB.x1) * infoB.ux + (elB.y - mB.y1) * infoB.uy);
                const cA = { x: mA.x1 + infoA.ux * dA, y: mA.y1 + infoA.uy * dA };
                const cB = { x: mB.x1 + infoB.ux * dB, y: mB.y1 + infoB.uy * dB };

                const denom = infoA.ux * infoB.uy - infoA.uy * infoB.ux;
                let cCorner = null;
                if (Math.abs(denom) > 0.1) {
                    const t = ((cB.x - cA.x) * infoB.uy - (cB.y - cA.y) * infoB.ux) / denom;
                    const cand = { x: cA.x + t * infoA.ux, y: cA.y + t * infoA.uy };
                    if (Math.hypot(cand.x - cA.x, cand.y - cA.y) < 30 && Math.hypot(cand.x - cB.x, cand.y - cB.y) < 30) {
                        cCorner = cand;
                    }
                }

                const dCornerA = cCorner ? ((cCorner.x - mA.x1) * infoA.ux + (cCorner.y - mA.y1) * infoA.uy) : dA;
                const dCornerB = cCorner ? ((cCorner.x - mB.x1) * infoB.ux + (cCorner.y - mB.y1) * infoB.uy) : dB;

                const segA = {
                    tramoId: tr.id,
                    muroId: mA.id,
                    montaje,
                    minD: Math.min(dA, dCornerA),
                    maxD: Math.max(dA, dCornerA),
                    cA,
                    ux: infoA.ux, uy: infoA.uy,
                    nx: infoA.nx, ny: infoA.ny,
                    halfEsp: infoA.halfEsp,
                    ladoResuelto: ladoResA,
                    lane: 0
                };
                const segB = {
                    tramoId: tr.id,
                    muroId: mB.id,
                    montaje,
                    minD: Math.min(dB, dCornerB),
                    maxD: Math.max(dB, dCornerB),
                    cB,
                    ux: infoB.ux, uy: infoB.uy,
                    nx: infoB.nx, ny: infoB.ny,
                    halfEsp: infoB.halfEsp,
                    ladoResuelto: ladoResB,
                    lane: 0
                };
                segmentosPared.push(segA, segB);
                resultado[tr.id] = {
                    tipo: cCorner ? 'PARED_ESQUINA' : 'PARED_PARALELOS',
                    montaje, elA, elB, segsTramo: [segA, segB]
                };
                return;
            }

            // Respaldo si alguno de los extremos no está anclado a muro
            resultado[tr.id] = { tipo: 'PARED_FALLBACK', montaje, elA, elB, ptsFinal: obtenerRutaPared2D(elA, elB), maxLane: 0 };
        } else {
            const parOrdenado = [elA.id, elB.id].sort().join('__');
            const claveGrupo = `${tr.recorrido}__${parOrdenado}`;
            if (!gruposCurvas[claveGrupo]) gruposCurvas[claveGrupo] = [];
            gruposCurvas[claveGrupo].push(tr.id);

            resultado[tr.id] = { tipo: 'CURVA', elA, elB, curveIndex: 0 };
        }
    });

    // Asignación de carriles paralelos separados por muro y tipo de montaje
    for (let i = 0; i < segmentosPared.length; i++) {
        const sA = segmentosPared[i];
        const ocupados = new Set();

        for (let j = 0; j < i; j++) {
            const sB = segmentosPared[j];
            if (sA.muroId !== sB.muroId || sA.montaje !== sB.montaje) continue;
            if (sA.montaje !== 'EMBUTIDA' && sA.ladoResuelto !== sB.ladoResuelto) continue;
            if (Math.min(sA.maxD, sB.maxD) - Math.max(sA.minD, sB.minD) > 0.05) {
                ocupados.add(sB.lane);
            }
        }

        let lane = 0;
        while (ocupados.has(lane)) lane++;
        sA.lane = lane;
    }

    // Construcción final de vértices para cada cañería en pared
    Object.values(resultado).forEach(info => {
        if (info.tipo === 'PARED_MISMO_MURO') {
            const { elA, elB, segsTramo } = info;
            const s0 = segsTramo[0];
            const off0 = calcularOffsetParedSeg(s0);
            const p1 = { x: s0.cA.x + s0.nx * off0, y: s0.cA.y + s0.ny * off0 };
            const p2 = { x: s0.cB.x + s0.nx * off0, y: s0.cB.y + s0.ny * off0 };
            info.ptsFinal = limpiarPtsConsecutivos([{ x: elA.x, y: elA.y }, p1, p2, { x: elB.x, y: elB.y }]);
            info.maxLane = s0.lane;
            return;
        }

        if (info.tipo === 'PARED_ESQUINA') {
            const { elA, elB, segsTramo } = info;
            const sA = segsTramo[0];
            const sB = segsTramo[1];
            const offA = calcularOffsetParedSeg(sA);
            const offB = calcularOffsetParedSeg(sB);

            const pA0 = { x: sA.cA.x + sA.nx * offA, y: sA.cA.y + sA.ny * offA };
            const pB0 = { x: sB.cB.x + sB.nx * offB, y: sB.cB.y + sB.ny * offB };
            const denom = sA.ux * sB.uy - sA.uy * sB.ux;
            const t = Math.abs(denom) > 0.05
                ? ((pB0.x - pA0.x) * sB.uy - (pB0.y - pA0.y) * sB.ux) / denom
                : 0;
            const cornerOff = { x: pA0.x + t * sA.ux, y: pA0.y + t * sA.uy };

            info.ptsFinal = limpiarPtsConsecutivos([{ x: elA.x, y: elA.y }, pA0, cornerOff, pB0, { x: elB.x, y: elB.y }]);
            info.maxLane = Math.max(sA.lane, sB.lane);
            return;
        }

        if (info.tipo === 'PARED_PARALELOS') {
            const { elA, elB, segsTramo } = info;
            const sA = segsTramo[0];
            const sB = segsTramo[1];
            const offA = calcularOffsetParedSeg(sA);
            const offB = calcularOffsetParedSeg(sB);
            const pA0 = { x: sA.cA.x + sA.nx * offA, y: sA.cA.y + sA.ny * offA };
            const pB0 = { x: sB.cB.x + sB.nx * offB, y: sB.cB.y + sB.ny * offB };

            const esHoriz = Math.abs(sA.ux) > Math.abs(sA.uy);
            const mid1 = esHoriz ? { x: (pA0.x + pB0.x) / 2, y: pA0.y } : { x: pA0.x, y: (pA0.y + pB0.y) / 2 };
            const mid2 = esHoriz ? { x: (pA0.x + pB0.x) / 2, y: pB0.y } : { x: pB0.x, y: (pA0.y + pB0.y) / 2 };

            info.ptsFinal = limpiarPtsConsecutivos([{ x: elA.x, y: elA.y }, pA0, mid1, mid2, pB0, { x: elB.x, y: elB.y }]);
            info.maxLane = Math.max(sA.lane, sB.lane);
        }
    });

    Object.values(gruposCurvas).forEach(listaIds => {
        listaIds.forEach((trId, idx) => {
            if (resultado[trId]) resultado[trId].curveIndex = idx;
        });
    });

    return resultado;
}

function dibujarHaloSeleccionIRAM(el, stroke = '#f59e0b', fill = 'rgba(245,158,11,0.22)', opciones = {}) {
    const z = Math.max(0.75, Math.min(2.2, cadUI.viewport?.zoom || 1));
    const clave = normalizarClaveElemPlano(el?.tipo, el?.tipo);
    const rot = Number.isFinite(opciones.rot) ? opciones.rot : (el?.rotacion || 0);
    const px = Number.isFinite(opciones.px) ? opciones.px : 0;
    const py = Number.isFinite(opciones.py) ? opciones.py : 0;
    const incluirTransform = opciones.incluirTransform !== false;

    const api = obtenerApiSimbolosAEA();
    if (api && typeof api.dibujarHaloSimboloAEA === 'function') {
        return api.dibujarHaloSimboloAEA(clave, {
            px,
            py,
            rot,
            escala: ESCALA_SIMBOLO_AEA_PLANO,
            zoom: z,
            strokeWidth: 1.35,
            stroke,
            fill,
            pad: Number.isFinite(opciones.pad) ? opciones.pad : 0,
            incluirTransform
        });
    }

    // Respaldo mínimo legacy
    const sw = (0.02 / z).toFixed(4);
    let shape = '';
    switch (clave) {
        case 'BOCA_TECHO':
            shape = `<circle cx="0" cy="0" r="0.20" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        case 'APLIQUE':
            shape = `<circle cx="0" cy="0.16" r="0.18" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        case 'LLAVE_1P':
        case 'LLAVE_2P':
        case 'LLAVE_3P':
            shape = `<circle cx="0.02" cy="0.08" r="0.16" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        case 'LLAVE_COMB':
            shape = `<circle cx="0" cy="0.11" r="0.18" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A':
            shape = `<circle cx="0" cy="0.12" r="0.17" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        case 'TABLERO':
            shape = `<rect x="-0.22" y="-0.02" width="0.44" height="0.22" rx="0.04" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
        default:
            shape = `<rect x="-0.13" y="-0.01" width="0.26" height="0.26" rx="0.04" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
            break;
    }

    if (!incluirTransform) return shape;
    return `<g transform="translate(${px}, ${py}) rotate(${rot})">${shape}</g>`;
}

function renderizarCapaElectrica() {
    const gTramos = document.getElementById('layerTramosElectricos');
    const gElems = document.getElementById('layerElementosElectricos');
    const gCtrl = document.getElementById('layerControlesElectricos');
    if (!gTramos || !gElems) return;

    actualizarBadgeBotonComputo();

    if (cadUI.capas && cadUI.capas.electricidad === false) {
        gTramos.innerHTML = '';
        gElems.innerHTML = '';
        if (gCtrl) gCtrl.innerHTML = '';
        return;
    }

    sincronizarElementosConMuros();
    const apiAea = obtenerApiSimbolosAEA();
    const claro = document.documentElement.getAttribute('data-theme') === 'light';
    const geomTramos = calcularGeometriaVisualTramos();
    const zoom = Math.max(0.4, Math.min(2.5, cadUI.viewport?.zoom || 1));
    let htmlControles = '';

    gTramos.innerHTML = (estadoPlano.tramosElectricos || []).map(tr => {
        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        if (!elA || !elB) return '';

        const sel = cadUI.seleccion?.tipo === 'TRAMO_ELEC' && cadUI.seleccion?.id === tr.id;
        const circ = (estadoPlano.circuitos || []).find(c => c.id === tr.circuitoId) || { color: '#2563eb' };
        const color = tr.obstruido ? '#ef4444' : (sel ? '#f59e0b' : circ.color);
        const geom = geomTramos[tr.id];
        const tipoCano = obtenerTipoCanoTramo(tr);
        const metaCano = CATALOGO_TIPOS_CANO[tipoCano] || CATALOGO_TIPOS_CANO.CORRUGADO;
        const montajePared = obtenerMontajeParedTramo(tr);
        const lbl = calcularDatosEtiquetaTramo(tr, elA, elB, geom);

        let dPath = '';
        if (tr.recorrido === 'PARED') {
            const pts = geom?.ptsFinal || obtenerRutaPared2D(elA, elB);
            dPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' ');
        } else {
            const base = calcularBaseCurvaTramo(elA, elB, tr.recorrido, geom?.curveIndex || 0);
            const dArco = (typeof tr.curvaOffset === 'number' && !isNaN(tr.curvaOffset))
                ? tr.curvaOffset
                : base.dAuto;

            const cx = base.mx + base.nx * (dArco * 2);
            const cy = base.my + base.ny * (dArco * 2);
            dPath = `M ${elA.x.toFixed(3)} ${elA.y.toFixed(3)} Q ${cx.toFixed(3)} ${cy.toFixed(3)} ${elB.x.toFixed(3)} ${elB.y.toFixed(3)}`;

            // Tirador naranja de arco (solo cuando está seleccionado y NO fijado)
            if (sel && !lbl.esFijo && !cadUI.soloLectura && cadUI.herramienta === 'SELECCIONAR') {
                const rHandle = 0.115 / zoom;
                const swHandle = 0.025 / zoom;
                const dragging = elecUI.arrastrandoArcoTramoId === tr.id;
                const txtFlecha = Math.abs(dArco) < 0.02 ? 'Recto' : `Arco ${dArco > 0 ? '+' : ''}${dArco.toFixed(2)} m`;
                htmlControles += `
                    <g>
                        <line x1="${base.mx.toFixed(3)}" y1="${base.my.toFixed(3)}" x2="${lbl.anchorX.toFixed(3)}" y2="${lbl.anchorY.toFixed(3)}"
                              stroke="#f59e0b" stroke-width="${0.015 / zoom}" stroke-opacity="0.55" pointer-events="none"/>
                        <circle data-elec-arc-handle="${tr.id}" cx="${lbl.anchorX.toFixed(3)}" cy="${lbl.anchorY.toFixed(3)}" r="${rHandle * 1.45}"
                                fill="transparent" style="cursor:${dragging ? 'grabbing' : 'grab'};"/>
                        <circle cx="${lbl.anchorX.toFixed(3)}" cy="${lbl.anchorY.toFixed(3)}" r="${rHandle}"
                                fill="${dragging ? '#f59e0b' : '#ffffff'}" stroke="#f59e0b" stroke-width="${swHandle}" pointer-events="none"/>
                        <circle cx="${lbl.anchorX.toFixed(3)}" cy="${lbl.anchorY.toFixed(3)}" r="${rHandle * 0.34}"
                                fill="${dragging ? '#ffffff' : '#f59e0b'}" pointer-events="none"/>
                        ${dragging ? `
                        <rect x="${(lbl.anchorX - 0.44).toFixed(3)}" y="${(lbl.anchorY - 0.36).toFixed(3)}" width="0.88" height="0.20" rx="0.04" fill="#0f172a" pointer-events="none"/>
                        <text x="${lbl.anchorX.toFixed(3)}" y="${(lbl.anchorY - 0.22).toFixed(3)}" font-size="0.11" font-weight="bold" fill="#ffffff" text-anchor="middle" pointer-events="none">${txtFlecha}</text>
                        ` : ''}
                    </g>
                `;
            }
        }

        // Tirador azul para inclinar la etiqueta de cañería (solo cuando está seleccionada y NO fijada)
        if (sel && !lbl.esFijo && !cadUI.soloLectura && cadUI.herramienta === 'SELECCIONAR') {
            const rRot = 0.085 / zoom;
            const swRot = 0.020 / zoom;
            const radRot = (lbl.labelRot * Math.PI) / 180;
            const sx0 = lbl.labelX + Math.cos(radRot) * (lbl.pillW / 2);
            const sy0 = lbl.labelY + Math.sin(radRot) * (lbl.pillW / 2);
            const rotDist = (lbl.pillW / 2) + (0.24 / zoom);
            const rhx = lbl.labelX + Math.cos(radRot) * rotDist;
            const rhy = lbl.labelY + Math.sin(radRot) * rotDist;
            const draggingRot = elecUI.arrastrandoRotLabelTipo === 'TRAMO_ELEC' && elecUI.arrastrandoRotLabelId === tr.id;
            const txtAng = `${lbl.labelRot > 0 ? '+' : ''}${lbl.labelRot.toFixed(0)}°`;

            htmlControles += `
                <g>
                    <line x1="${sx0.toFixed(3)}" y1="${sy0.toFixed(3)}" x2="${rhx.toFixed(3)}" y2="${rhy.toFixed(3)}"
                          stroke="#2563eb" stroke-width="${0.015 / zoom}" stroke-opacity="0.8" pointer-events="none"/>
                    <circle data-elec-label-rot-handle="${tr.id}" data-elec-label-rot-tipo="TRAMO_ELEC" cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 1.6}"
                            fill="transparent" style="cursor:${draggingRot ? 'grabbing' : 'grab'};"/>
                    <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot}"
                            fill="${draggingRot ? '#2563eb' : '#ffffff'}" stroke="#2563eb" stroke-width="${swRot}" pointer-events="none"/>
                    <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 0.36}"
                            fill="${draggingRot ? '#ffffff' : '#2563eb'}" pointer-events="none"/>
                    ${draggingRot ? `
                    <rect x="${(rhx - 0.28).toFixed(3)}" y="${(rhy - 0.32).toFixed(3)}" width="0.56" height="0.19" rx="0.04" fill="#0f172a" pointer-events="none"/>
                    <text x="${rhx.toFixed(3)}" y="${(rhy - 0.19).toFixed(3)}" font-size="0.105" font-weight="bold" fill="#ffffff" text-anchor="middle" pointer-events="none">${txtAng}</text>
                    ` : ''}
                </g>
            `;
        }

        // Trazos 100% continuos (sin stroke-dasharray) diferenciados por tipo/montaje
        let pathsHtml = `<path d="${dPath}" fill="none" stroke="transparent" stroke-width="0.22"/>`;
        if (metaCano.esCanal) {
            const bgCanal = claro ? '#ffffff' : '#16181a';
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.068 : 0.054}" stroke-linecap="butt" stroke-linejoin="miter"/>`;
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${bgCanal}" stroke-width="${sel ? 0.032 : 0.024}" stroke-linecap="butt" stroke-linejoin="miter"/>`;
        } else if (metaCano.esMetalico) {
            const casingMet = claro ? '#334155' : '#cbd5e1';
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${casingMet}" stroke-width="${sel ? 0.060 : 0.046}" stroke-linecap="round" stroke-linejoin="round"/>`;
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.032 : 0.022}" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (tr.recorrido === 'PARED' && montajePared === 'EMBUTIDA') {
            const halo = claro ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.85)';
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${halo}" stroke-width="${sel ? 0.060 : 0.046}" stroke-linecap="round" stroke-linejoin="round"/>`;
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.036 : 0.025}" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else {
            const wLinea = tipoCano === 'CORRUGADO_PESADO' || tipoCano === 'PEAD_SUBTERRANEO' ? 0.035 : 0.029;
            pathsHtml += `<path d="${dPath}" fill="none" stroke="${color}" stroke-width="${sel ? 0.044 : wLinea}" stroke-linecap="round" stroke-linejoin="round"/>`;
        }

        const lineaGuia = Math.hypot(lbl.offX, lbl.offY) > 0.25
            ? `<line x1="${lbl.anchorX.toFixed(3)}" y1="${lbl.anchorY.toFixed(3)}" x2="${lbl.labelX.toFixed(3)}" y2="${lbl.labelY.toFixed(3)}" stroke="${color}" stroke-width="0.01" stroke-opacity="0.55"/>`
            : '';

        const borderColor = lbl.esFijo ? (sel ? '#f59e0b' : '#475569') : color;
        const fillPill = lbl.esFijo ? '#f8fafc' : '#ffffff';
        const iconLock = lbl.esFijo ? `
            <g transform="translate(${(-lbl.pillW / 2 + 0.105).toFixed(3)}, 0)" pointer-events="none">
                <path d="M -0.028 -0.008 V -0.032 A 0.028 0.028 0 0 1 0.028 -0.032 V -0.008" fill="none" stroke="${borderColor}" stroke-width="0.015"/>
                <rect x="-0.044" y="-0.008" width="0.088" height="0.068" rx="0.012" fill="${borderColor}"/>
            </g>
        ` : '';

        return `
            <g data-cad-tipo="TRAMO_ELEC" data-cad-id="${tr.id}" style="cursor:pointer;">
                ${pathsHtml}
                ${lineaGuia}
                <g data-cad-label-tipo="TRAMO_ELEC" data-cad-id="${tr.id}"
                   transform="translate(${lbl.labelX.toFixed(3)}, ${lbl.labelY.toFixed(3)}) rotate(${lbl.labelRot.toFixed(1)})"
                   style="cursor:${lbl.esFijo ? 'pointer' : 'grab'};">
                    <rect x="${(-lbl.pillW / 2).toFixed(3)}" y="-0.095" width="${lbl.pillW.toFixed(3)}" height="0.19" rx="0.03"
                          fill="${fillPill}" stroke="${borderColor}" stroke-width="${lbl.esFijo ? '0.018' : '0.012'}"/>
                    ${iconLock}
                    <text x="${lbl.textShiftX.toFixed(3)}" y="0.036" font-size="0.102" font-weight="bold" fill="${color}" text-anchor="middle">${escapeXmlPlano(lbl.textoLabel)}</text>
                </g>
            </g>
        `;
    }).join('');

    gElems.innerHTML = (estadoPlano.elementosElectricos || []).map(el => {
        const estaSel = cadUI.seleccion?.tipo === 'ELEM_ELEC' && cadUI.seleccion?.id === el.id;
        const sel = estaSel || (elecUI.origenTramoId === el.id);
        const tieneFijo = elementoTieneTramoFijo(el.id);
        const lblEl = calcularDatosEtiquetaElem(el);
        const clave = normalizarClaveElemPlano(el.tipo, el.tipo);

        const lineaGuia = Math.hypot(lblEl.offX, lblEl.offY) > 0.25
            ? `<line x1="${el.x}" y1="${el.y}" x2="${lblEl.labelX.toFixed(3)}" y2="${lblEl.labelY.toFixed(3)}" stroke="#64748b" stroke-width="0.01" stroke-opacity="0.55"/>`
            : '';

        // Tirador azul para inclinar la etiqueta del elemento AEA
        if (estaSel && !cadUI.soloLectura && cadUI.herramienta === 'SELECCIONAR') {
            const rRot = 0.085 / zoom;
            const swRot = 0.020 / zoom;
            const radRot = (lblEl.labelRot * Math.PI) / 180;
            const sx0 = lblEl.labelX + Math.cos(radRot) * (lblEl.labelW / 2);
            const sy0 = lblEl.labelY + Math.sin(radRot) * (lblEl.labelW / 2);
            const rotDist = (lblEl.labelW / 2) + (0.24 / zoom);
            const rhx = lblEl.labelX + Math.cos(radRot) * rotDist;
            const rhy = lblEl.labelY + Math.sin(radRot) * rotDist;
            const draggingRot = elecUI.arrastrandoRotLabelTipo === 'ELEM_ELEC' && elecUI.arrastrandoRotLabelId === el.id;
            const txtAng = `${lblEl.labelRot > 0 ? '+' : ''}${lblEl.labelRot.toFixed(0)}°`;

            htmlControles += `
                <g>
                    <line x1="${sx0.toFixed(3)}" y1="${sy0.toFixed(3)}" x2="${rhx.toFixed(3)}" y2="${rhy.toFixed(3)}"
                          stroke="#2563eb" stroke-width="${0.015 / zoom}" stroke-opacity="0.8" pointer-events="none"/>
                    <circle data-elec-label-rot-handle="${el.id}" data-elec-label-rot-tipo="ELEM_ELEC" cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 1.6}"
                            fill="transparent" style="cursor:${draggingRot ? 'grabbing' : 'grab'};"/>
                    <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot}"
                            fill="${draggingRot ? '#2563eb' : '#ffffff'}" stroke="#2563eb" stroke-width="${swRot}" pointer-events="none"/>
                    <circle cx="${rhx.toFixed(3)}" cy="${rhy.toFixed(3)}" r="${rRot * 0.36}"
                            fill="${draggingRot ? '#ffffff' : '#2563eb'}" pointer-events="none"/>
                    ${draggingRot ? `
                    <rect x="${(rhx - 0.28).toFixed(3)}" y="${(rhy - 0.32).toFixed(3)}" width="0.56" height="0.19" rx="0.04" fill="#0f172a" pointer-events="none"/>
                    <text x="${rhx.toFixed(3)}" y="${(rhy - 0.19).toFixed(3)}" font-size="0.105" font-weight="bold" fill="#ffffff" text-anchor="middle" pointer-events="none">${txtAng}</text>
                    ` : ''}
                </g>
            `;
        }

        // Hit-box transparente ajustado al BBox rotado real del símbolo AEA
        let hitBoxHtml = `<circle cx="${el.x}" cy="${el.y}" r="0.24" fill="transparent"/>`;
        if (apiAea && typeof apiAea.obtenerBBoxSimboloAEA === 'function') {
            const bb = apiAea.obtenerBBoxSimboloAEA(clave, {
                px: el.x,
                py: el.y,
                rot: el.rotacion || 0,
                escala: ESCALA_SIMBOLO_AEA_PLANO,
                margen: 3.0
            });
            hitBoxHtml = `<rect x="${bb.x1.toFixed(3)}" y="${bb.y1.toFixed(3)}" width="${bb.w.toFixed(3)}" height="${bb.h.toFixed(3)}" fill="transparent"/>`;
        }

        // Sin rotate() externo: SimbolosAEA aplica rotación solo a la geometría y mantiene calificadores derechos
        const simboloSvg = dibujarSimboloIRAM(el, sel, {
            px: el.x,
            py: el.y,
            rot: el.rotacion || 0,
            incluirTransform: true,
            incluirHalo: sel
        });

        return `
            <g data-cad-tipo="ELEM_ELEC" data-cad-id="${el.id}" style="cursor:${tieneFijo ? 'pointer' : 'move'};">
                ${hitBoxHtml}
                ${simboloSvg}
                ${lineaGuia}
                <g data-cad-label-tipo="ELEM_ELEC" data-cad-id="${el.id}"
                   transform="translate(${lblEl.labelX.toFixed(3)}, ${lblEl.labelY.toFixed(3)}) rotate(${lblEl.labelRot.toFixed(1)})"
                   style="cursor:grab;">
                    <rect x="${(-lblEl.labelW / 2).toFixed(3)}" y="-0.08" width="${lblEl.labelW.toFixed(3)}" height="0.16" fill="transparent"/>
                    <text x="0" y="0.042" font-size="0.12" font-weight="bold" fill="#0f172a" stroke="#ffffff" stroke-width="0.03" paint-order="stroke" text-anchor="middle">${escapeXmlPlano(lblEl.subTag)}</text>
                </g>
            </g>
        `;
    }).join('');

    if (gCtrl) gCtrl.innerHTML = htmlControles;
}

function dibujarSimboloIRAM(el, seleccionado = false, opcionesExtra = {}) {
    const clave = normalizarClaveElemPlano(el?.tipo, el?.tipo);
    const circ = (estadoPlano.circuitos || []).find(c => c.id === el?.circuitoId);
    const stroke = opcionesExtra.stroke || (seleccionado ? '#f59e0b' : (circ?.color || '#0f172a'));
    const fill = opcionesExtra.fill || '#ffffff';
    const px = Number.isFinite(opcionesExtra.px) ? opcionesExtra.px : 0;
    const py = Number.isFinite(opcionesExtra.py) ? opcionesExtra.py : 0;
    const rot = Number.isFinite(opcionesExtra.rot) ? opcionesExtra.rot : (el?.rotacion || 0);
    const incluirTransform = opcionesExtra.incluirTransform !== false;
    const incluirHalo = opcionesExtra.incluirHalo === true;
    const zHalo = Math.max(0.75, Math.min(2.2, cadUI.viewport?.zoom || 1));

    const api = obtenerApiSimbolosAEA();
    if (api && typeof api.renderizarSimboloAEA === 'function') {
        return api.renderizarSimboloAEA(clave, {
            px,
            py,
            rot,
            escala: ESCALA_SIMBOLO_AEA_PLANO,
            stroke,
            fill,
            seleccionado,
            zoom: zHalo,
            incluirTransform,
            incluirHalo,
            haloStroke: opcionesExtra.haloStroke || '#f59e0b',
            haloFill: opcionesExtra.haloFill || 'rgba(245,158,11,0.22)',
            haloPad: Number.isFinite(opcionesExtra.haloPad) ? opcionesExtra.haloPad : 0,
            haloStrokeWidth: 1.35,
            mostrarCalificadores: opcionesExtra.mostrarCalificadores !== false
        });
    }

    // Respaldo legacy (11 símbolos clásicos) en caso de faltar ./shared/simbolos-aea.js
    let geom = '';
    switch (clave) {
        case 'BOCA_TECHO':
            geom = `
                <circle cx="0" cy="0" r="0.15" fill="${fill}" stroke="${stroke}" stroke-width="0.026"/>
                <line x1="-0.10" y1="-0.10" x2="0.10" y2="0.10" stroke="${stroke}" stroke-width="0.022"/>
                <line x1="0.10" y1="-0.10" x2="-0.10" y2="0.10" stroke="${stroke}" stroke-width="0.022"/>
            `;
            break;
        case 'APLIQUE':
            geom = `
                <line x1="0" y1="0" x2="0" y2="0.11" stroke="${stroke}" stroke-width="0.026"/>
                <circle cx="0" cy="0.20" r="0.095" fill="${fill}" stroke="${stroke}" stroke-width="0.024"/>
                <line x1="-0.065" y1="0.135" x2="0.065" y2="0.265" stroke="${stroke}" stroke-width="0.02"/>
                <line x1="0.065" y1="0.135" x2="-0.065" y2="0.265" stroke="${stroke}" stroke-width="0.02"/>
            `;
            break;
        case 'LLAVE_1P':
        case 'LLAVE_2P':
        case 'LLAVE_3P':
        case 'LLAVE_COMB': {
            const cant = clave === 'LLAVE_3P' ? 3 : (clave === 'LLAVE_2P' ? 2 : 1);
            let extra = '';
            if (clave === 'LLAVE_COMB') {
                extra = `<line x1="0" y1="0.18" x2="-0.11" y2="0.28" stroke="${stroke}" stroke-width="0.024"/>`;
            } else if (cant > 1) {
                extra = `<text x="0.14" y="0.16" font-size="0.11" font-weight="bold" fill="${stroke}">×${cant}</text>`;
            }
            geom = `
                <circle cx="0" cy="0.11" r="0.075" fill="${fill}" stroke="${stroke}" stroke-width="0.024"/>
                <line x1="0" y1="0.04" x2="0.11" y2="-0.06" stroke="${stroke}" stroke-width="0.024"/>
                ${extra}
            `;
            break;
        }
        case 'TOMA_10A':
        case 'TOMA_DOBLE':
        case 'TOMA_20A': {
            let badge = '';
            if (clave === 'TOMA_DOBLE') {
                badge = `<text x="0.14" y="0.22" font-size="0.10" font-weight="bold" fill="${stroke}">×2</text>`;
            } else if (clave === 'TOMA_20A') {
                badge = `<text x="0.15" y="0.22" font-size="0.095" font-weight="bold" fill="${seleccionado ? stroke : '#dc2626'}">20A</text>`;
            }
            geom = `
                <line x1="0" y1="0" x2="0" y2="0.10" stroke="${stroke}" stroke-width="0.026"/>
                <path d="M -0.10 0.20 A 0.10 0.10 0 0 1 0.10 0.20" fill="none" stroke="${stroke}" stroke-width="0.026"/>
                <line x1="-0.12" y1="0.20" x2="0.12" y2="0.20" stroke="${stroke}" stroke-width="0.024"/>
                ${badge}
            `;
            break;
        }
        case 'TABLERO':
            geom = `
                <rect x="-0.18" y="0.02" width="0.36" height="0.14" fill="${stroke}" stroke="#0f172a" stroke-width="0.02"/>
                <line x1="-0.18" y1="0.02" x2="0.18" y2="0.16" stroke="#ffffff" stroke-width="0.02"/>
            `;
            break;
        default:
            geom = `<rect x="-0.09" y="0.03" width="0.18" height="0.18" fill="${fill}" stroke="${stroke}" stroke-width="0.024"/>`;
            break;
    }

    const haloSvg = incluirHalo
        ? dibujarHaloSeleccionIRAM(
            { tipo: clave, rotacion: rot },
            opcionesExtra.haloStroke || '#f59e0b',
            opcionesExtra.haloFill || 'rgba(245,158,11,0.22)',
            { px: 0, py: 0, rot, incluirTransform: true }
        )
        : '';

    const cuerpo = `${haloSvg}<g transform="rotate(${rot})">${geom}</g>`;
    if (!incluirTransform) return cuerpo;
    return `<g transform="translate(${px}, ${py})">${cuerpo}</g>`;
}

function renderizarPreviewElectrica() {
    let s = '';
    if (cadUI.herramienta && cadUI.herramienta.startsWith('ELEC_') && cadUI.herramienta !== 'ELEC_TRAMO' && elecUI.snapMuroActual) {
        const p = elecUI.snapMuroActual;
        const tipoSym = normalizarClaveElemPlano(cadUI.herramienta.replace('ELEC_', ''), cadUI.herramienta.replace('ELEC_', ''));
        s += `<g opacity="0.82">${dibujarSimboloIRAM(
            { tipo: tipoSym, circuitoId: elecUI.circuitoActivo, rotacion: p.rotacion || 0 },
            false,
            {
                px: p.x,
                py: p.y,
                rot: p.rotacion || 0,
                incluirTransform: true,
                incluirHalo: true,
                haloStroke: '#10b981',
                haloFill: 'rgba(16,185,129,0.22)'
            }
        )}</g>`;
    }

    if (cadUI.herramienta === 'ELEC_TRAMO' && cadUI.mouseMundo) {
        const candidato = buscarElementoElectricoCercano(cadUI.mouseMundo.x, cadUI.mouseMundo.y, 0.40);
        if (candidato && candidato.id !== elecUI.origenTramoId) {
            s += dibujarHaloSeleccionIRAM(
                candidato,
                '#10b981',
                'rgba(16,185,129,0.24)',
                { px: candidato.x, py: candidato.y, rot: candidato.rotacion || 0, incluirTransform: true }
            );
        }
        if (elecUI.origenTramoId) {
            const elA = (estadoPlano.elementosElectricos || []).find(e => e.id === elecUI.origenTramoId);
            const destX = (candidato && candidato.id !== elecUI.origenTramoId) ? candidato.x : cadUI.mouseMundo.x;
            const destY = (candidato && candidato.id !== elecUI.origenTramoId) ? candidato.y : cadUI.mouseMundo.y;
            if (elA) {
                const metaA = obtenerMetaElemPlano(elA.tipo);
                const metaCand = candidato ? obtenerMetaElemPlano(candidato.tipo) : null;
                const via = (metaA?.anclaje === 'TECHO' || metaCand?.anclaje === 'TECHO') ? 'TECHO' : elecUI.recorridoActivo;
                if (via === 'PARED') {
                    s += `<line x1="${elA.x}" y1="${elA.y}" x2="${destX}" y2="${destY}" stroke="#f59e0b" stroke-width="0.03"/>`;
                } else {
                    const destFake = { id: candidato?.id || 'tmp_dest', x: destX, y: destY };
                    const base = calcularBaseCurvaTramo(elA, destFake, via, 0);
                    const cx = base.mx + base.nx * (base.dAuto * 2);
                    const cy = base.my + base.ny * (base.dAuto * 2);
                    s += `<path d="M ${elA.x} ${elA.y} Q ${cx.toFixed(3)} ${cy.toFixed(3)} ${destX} ${destY}" fill="none" stroke="#f59e0b" stroke-width="0.03"/>`;
                }
            }
        }
    }
    return s;
}

// === FIN PARTE 2 DE 3 — Pegar PARTE 3/3 inmediatamente debajo ===

// ==========================================================================
// 6. INSPECTOR DERECHO Y EDICIÓN DE ELEMENTOS / TRAMOS ELÉCTRICOS
// ==========================================================================
const _ETIQUETAS_CAJA_AEA = {
    OCTOGONAL:   'Octogonal',
    RECT_5X10:   'Rect. 5×10 cm',
    CUADRADA:    'Cuadrada 10×10 cm',
    ESTANCA:     'Estanca IP44',
    GAB_MEDIDOR: 'Gabinete Medidor',
    TABLERO:     'Gabinete Tablero DIN',
    CAJA_INSP:   'Cámara Insp. PAT',
    NONE:        'Sin caja'
};

const _CLAVES_MBTF_ELV = new Set(['TIMBRE_CHICHARRA', 'PORTERO', 'TOMA_DATOS', 'TOMA_TV']);

function _esClaveSenalPlano(clave) {
    return _CLAVES_MBTF_ELV.has(clave);
}

function _esClaveAlimentacionPlano(clave) {
    return clave === 'MEDIDOR' || clave === 'TABLERO_PRINCIPAL' || clave === 'TABLERO';
}

function _etiquetaCajaElemPlano(meta) {
    if (!meta || !meta.caja) return 'Sin definir';
    if (meta.caja === 'OCTOGONAL') {
        return meta.anclaje === 'TECHO' ? 'Octogonal Grande (Losa)' : 'Octogonal Chica (Pared)';
    }
    return _ETIQUETAS_CAJA_AEA[meta.caja] || meta.caja;
}

function _generarOpcionesCircuitoConRespaldo(circuitoActual) {
    const lista = Array.isArray(estadoPlano.circuitos) ? estadoPlano.circuitos : [];
    const existe = lista.some(c => c.id === circuitoActual);
    const opts = lista.map(c =>
        `<option value="${escapeXmlPlano(c.id)}" ${c.id === circuitoActual ? 'selected' : ''}>${escapeXmlPlano(c.nombre)}</option>`
    ).join('');
    if (!existe && circuitoActual) {
        return `<option value="${escapeXmlPlano(circuitoActual)}" selected>${escapeXmlPlano(circuitoActual)} (sin crear en lista)</option>${opts}`;
    }
    return opts;
}

function actualizarInspectorElectrico(box, badge) {
    const sel = cadUI.seleccion;

    // Sin selección en Etapa Eléctrica: Configuración por defecto para nuevas cañerías
    if (!sel) {
        if (elecUI.etapaActiva !== 'ELEC') return false;

        const tipoDef = (elecUI.tipoCanoActivo && CATALOGO_TIPOS_CANO[elecUI.tipoCanoActivo])
            ? elecUI.tipoCanoActivo
            : 'CORRUGADO';
        const diamDef = obtenerListaMedidasParaTipo(tipoDef).includes(elecUI.canoDiamActivo)
            ? elecUI.canoDiamActivo
            : (CATALOGO_TIPOS_CANO[tipoDef]?.esCanal ? '20×10 mm' : '3/4" (Ø 20mm)');
        const optsCirc = _generarOpcionesCircuitoConRespaldo(elecUI.circuitoActivo);

        badge.textContent = 'Config. Eléctrica';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.78rem; font-weight:700; color:var(--ngc-neon);">
                    <i class="fa-solid fa-bolt" style="color:#f59e0b;"></i> Configuración de Cañería (Nuevos Tramos)
                </div>
                <div>
                    <label class="cad-prop-label">Circuito Activo</label>
                    <select class="cad-input-mini" onchange="cambiarCircuitoActivo(this.value); actualizarSelectCircuitosUI();">
                        ${optsCirc}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Vía de Canalización</label>
                    <select class="cad-input-mini" onchange="editarConfigDefectoElectrica('recorrido', this.value)">
                        <option value="TECHO" ${elecUI.recorridoActivo === 'TECHO' ? 'selected' : ''}>Por Techo / Losa</option>
                        <option value="PARED" ${elecUI.recorridoActivo === 'PARED' ? 'selected' : ''}>Por Pared (Dentro o Sobre Muro)</option>
                        <option value="CONTRAPISO" ${elecUI.recorridoActivo === 'CONTRAPISO' ? 'selected' : ''}>Bajo Tierra / Contrapiso</option>
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Ubicación en Pared (al trazar por pared)</label>
                    <select class="cad-input-mini" onchange="editarConfigDefectoElectrica('montajePared', this.value)">
                        <option value="EMBUTIDA" ${elecUI.montajeParedActivo === 'EMBUTIDA' ? 'selected' : ''}>Dentro del muro (Embutida)</option>
                        <option value="SOBRE_INTERNA" ${elecUI.montajeParedActivo === 'SOBRE_INTERNA' ? 'selected' : ''}>Sobre pared — Cara Interna</option>
                        <option value="SOBRE_EXTERNA" ${elecUI.montajeParedActivo === 'SOBRE_EXTERNA' ? 'selected' : ''}>Sobre pared — Cara Externa</option>
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Tipo de Cañería</label>
                    <select class="cad-input-mini" onchange="editarConfigDefectoElectrica('tipoCano', this.value)">
                        ${generarOpcionesTipoCanoHtml(tipoDef)}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">${CATALOGO_TIPOS_CANO[tipoDef]?.esCanal ? 'Medida Cable Canal' : 'Diámetro de Caño'}</label>
                    <select class="cad-input-mini" onchange="editarConfigDefectoElectrica('canoDiam', this.value)">
                        ${generarOpcionesDiametroHtml(tipoDef, diamDef)}
                    </select>
                </div>
                <div class="cad-cano-summary">
                    • Al seleccionar una cañería de <strong>Techo</strong> o <strong>Bajo Tierra</strong> podés arrastrar su <strong>tirador circular naranja</strong> para hacer un arco sin soltar los extremos.<br>
                    • Podés <strong>Fijar / Desfijar</strong> cualquier cañería conectada y <strong>mover o inclinar</strong> su etiqueta (arrastrando su punto azul).<br>
                    • Para señales (<strong>MBT / ELV</strong>) y tierra (<strong>PE</strong>), creá circuitos dedicados desde <strong>Circuitos</strong> para mantener trazos y cómputos separados.
                </div>
            </div>
        `;
        return true;
    }

    if (sel.tipo === 'ELEM_ELEC') {
        const el = (estadoPlano.elementosElectricos || []).find(e => e.id === sel.id);
        if (!el) return false;

        const clave = normalizarClaveElemPlano(el.tipo, el.tipo);
        const meta = obtenerMetaElemPlano(clave) || { nombre: el.tipo, caja: 'NONE', esBoca: false, norma: '', descRef: '' };
        const ubic = detectarUbicacionTerreno(el.x, el.y);
        const tieneTramoFijo = elementoTieneTramoFijo(el.id);
        const disFijo = tieneTramoFijo ? 'disabled' : '';
        const labelRot = (typeof el.labelRot === 'number' && !isNaN(el.labelRot)) ? el.labelRot : 0;
        const cidUpper = String(el.circuitoId || '').toUpperCase();
        const optsCirc = _generarOpcionesCircuitoConRespaldo(el.circuitoId);

        let avisosNorma = '';
        if (clave === 'TOMA_LLAVE_BANO') {
            avisosNorma += `
                <div style="font-size:0.70rem; color:#d97706; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); border-radius:6px; padding:5px 7px; line-height:1.3;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Baño: verificar volumen de seguridad y protección diferencial 30 mA (AEA 90364-7-701).
                </div>`;
        }
        if (_esClaveSenalPlano(clave) && cidUpper !== 'MBT' && cidUpper !== 'ELV') {
            const sugerido = (clave === 'TOMA_DATOS' || clave === 'TOMA_TV') ? 'ELV' : 'MBT';
            avisosNorma += `
                <div style="font-size:0.70rem; color:#d97706; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); border-radius:6px; padding:5px 7px; line-height:1.3;">
                    <i class="fa-solid fa-shield-halved"></i> Muy Baja Tensión / Señal: recomendado asignar a circuito <strong>${sugerido}</strong> (ducto independiente de 220 V).
                </div>`;
        }
        if ((clave === 'PAT_JABALINA' || clave === 'BARRA_BEP') && cidUpper !== 'PE') {
            avisosNorma += `
                <div style="font-size:0.70rem; color:#10b981; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.45); border-radius:6px; padding:5px 7px; line-height:1.3;">
                    <i class="fa-solid fa-circle-info"></i> Puesta a tierra: circuito sugerido <strong>PE</strong> (conductor Verde/Amarillo). El cómputo igual lo separa como PE.
                </div>`;
        }

        const resumenCaja = `${_etiquetaCajaElemPlano(meta)}${meta.esBoca ? ' • Computa como boca AEA' : ''}`;
        const refNorma = [meta.norma, meta.descRef].filter(Boolean).join(' — ');

        badge.textContent = meta.soloAuxiliar ? 'Nodo Auxiliar' : 'Símbolo AEA';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.78rem; font-weight:700; color:var(--ngc-neon);">${escapeXmlPlano(meta.nombre)}</div>
                <div style="font-size:0.69rem; color:var(--ngc-text-faded); line-height:1.25;">
                    <i class="fa-solid fa-box"></i> ${escapeXmlPlano(resumenCaja)}
                    ${refNorma ? `<br>${escapeXmlPlano(refNorma)}` : ''}
                </div>
                <div style="font-size:0.72rem; font-weight:600; color:${ubic.zona === 'EXTERIOR' ? '#f59e0b' : '#10b981'};">
                    <i class="fa-solid fa-location-dot"></i> ${escapeXmlPlano(ubic.detalle)}
                </div>
                ${avisosNorma}
                ${tieneTramoFijo ? `
                <div class="cad-lock-banner">
                    <i class="fa-solid fa-lock"></i>
                    <span>Tiene una cañería fija conectada. Posición, altura Z, cara del muro y borrado están bloqueados.</span>
                </div>` : ''}
                <div class="cad-prop-grid-2">
                    <div>
                        <label class="cad-prop-label">Etiqueta / Tag</label>
                        <input type="text" class="cad-input-mini" value="${escapeXmlPlano(el.tag)}"
                               onchange="editarElementoElectrico('${escapeXmlPlano(el.id)}', 'tag', this.value)">
                    </div>
                    <div>
                        <label class="cad-prop-label">Altura Z (m)</label>
                        <input type="number" step="0.05" min="0" max="6" class="cad-input-mini" value="${el.z ?? 1.10}" ${disFijo}
                               onchange="editarElementoElectrico('${escapeXmlPlano(el.id)}', 'z', parseFloat(this.value))">
                    </div>
                </div>
                <div>
                    <label class="cad-prop-label">Circuito Asignado</label>
                    <select class="cad-input-mini" onchange="editarElementoElectrico('${escapeXmlPlano(el.id)}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Letra de Encendido / Efecto (Opcional)</label>
                    <input type="text" maxlength="4" placeholder="Ej: a, b" class="cad-input-mini" value="${escapeXmlPlano(el.letraEncendido || '')}"
                           onchange="editarElementoElectrico('${escapeXmlPlano(el.id)}', 'letraEncendido', this.value.trim())">
                </div>
                ${el.muroId ? `
                <button type="button" class="corp-btn-small" style="width:100%;" ${disFijo} onclick="voltearCaraMuroElemento('${escapeXmlPlano(el.id)}')">
                    <i class="fa-solid fa-repeat"></i> Cambiar Cara del Muro
                </button>` : ''}

                <div class="cad-label-control-box">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <label class="cad-prop-label" style="margin:0;">Etiqueta en el Plano (Mover / Inclinar)</label>
                        <span id="lblAngEtiquetaElem" class="cad-mono" style="font-size:0.70rem; color:var(--ngc-neon);">${labelRot > 0 ? '+' : ''}${labelRot.toFixed(0)}°</span>
                    </div>
                    <input type="range" min="-180" max="180" step="1" value="${labelRot}" class="cad-rot-slider"
                           oninput="ajustarRotacionEtiquetaElem('${escapeXmlPlano(el.id)}', parseFloat(this.value), true)"
                           onchange="ajustarRotacionEtiquetaElem('${escapeXmlPlano(el.id)}', parseFloat(this.value), false)">
                    <div class="cad-prop-grid-2">
                        <input id="inpAngEtiquetaElem" type="number" step="1" min="-180" max="180" class="cad-input-mini" value="${labelRot.toFixed(0)}"
                               onchange="ajustarRotacionEtiquetaElem('${escapeXmlPlano(el.id)}', parseFloat(this.value), false)">
                        <button type="button" class="corp-btn-small" ${el.muroId ? '' : 'disabled title="Disponible para elementos apoyados en muro"'} onclick="alinearEtiquetaElem('${escapeXmlPlano(el.id)}')">
                            <i class="fa-solid fa-ruler-horizontal"></i> Alinear
                        </button>
                    </div>
                    <div class="cad-btn-row-3">
                        <button type="button" class="corp-btn-small" onclick="ajustarRotacionEtiquetaElem('${escapeXmlPlano(el.id)}', 0, false)">0° Horiz.</button>
                        <button type="button" class="corp-btn-small" onclick="centrarEtiquetaElem('${escapeXmlPlano(el.id)}')">
                            <i class="fa-solid fa-crosshairs"></i> Centrar
                        </button>
                    </div>
                    <div style="font-size:0.68rem; color:var(--ngc-text-faded); line-height:1.3;">
                        Arrastrá la etiqueta para moverla o su <strong>punto azul</strong> para inclinarla (Shift: 1°).
                    </div>
                </div>

                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" ${disFijo} onclick="eliminarElementoSeleccionado()">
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
        const claveA = elA ? normalizarClaveElemPlano(elA.tipo, elA.tipo) : '';
        const claveB = elB ? normalizarClaveElemPlano(elB.tipo, elB.tipo) : '';
        const cidUpper = String(tr.circuitoId || '').toUpperCase();
        const esTramoSenal = _esClaveSenalPlano(claveA) || _esClaveSenalPlano(claveB) || cidUpper === 'MBT' || cidUpper === 'ELV';
        const esTramoPE = !esTramoSenal && (claveA === 'PAT_JABALINA' || claveB === 'PAT_JABALINA' || claveA === 'BARRA_BEP' || claveB === 'BARRA_BEP' || cidUpper === 'PE');

        const geom = calcularGeometriaVisualTramos()[tr.id];
        const long25 = calcularLongitudTramo25D(tr);
        const tipoCano = obtenerTipoCanoTramo(tr);
        const canoDiam = obtenerDiamCanoTramo(tr);
        const montaje = obtenerMontajeParedTramo(tr);
        const metaCano = CATALOGO_TIPOS_CANO[tipoCano] || CATALOGO_TIPOS_CANO.CORRUGADO;
        const etiCaras = obtenerEtiquetasCarasPared(elA, elB);
        const esFijo = Boolean(tr.fijado);
        const dis = esFijo ? 'disabled' : '';
        const labelRot = (typeof tr.labelRot === 'number' && !isNaN(tr.labelRot)) ? tr.labelRot : 0;
        const optsCirc = _generarOpcionesCircuitoConRespaldo(tr.circuitoId);

        let curvaActual = 0;
        let esCurvaAuto = true;
        if (tr.recorrido !== 'PARED' && elA && elB) {
            const base = calcularBaseCurvaTramo(elA, elB, tr.recorrido, geom?.curveIndex || 0);
            if (typeof tr.curvaOffset === 'number' && !isNaN(tr.curvaOffset)) {
                curvaActual = tr.curvaOffset;
                esCurvaAuto = false;
            } else {
                curvaActual = Number(base.dAuto.toFixed(2));
            }
        }

        const sliderVal = Math.max(-3, Math.min(3, curvaActual));
        const descMontaje = tr.recorrido === 'PARED'
            ? (montaje === 'EMBUTIDA' ? 'Dentro del muro (Embutida)' : (montaje === 'SOBRE_INTERNA' ? 'Sobre pared (Cara interna)' : 'Sobre pared (Cara externa)'))
            : (tr.recorrido === 'CONTRAPISO' ? 'Bajo tierra / Contrapiso' : 'Por techo / Losa');

        badge.textContent = esFijo ? 'Cañería 2.5D · Fija' : 'Cañería 2.5D';
        box.innerHTML = `
            <div class="cad-prop-card">
                <div style="font-size:0.80rem; font-weight:700;">
                    [${escapeXmlPlano(elA?.tag || '?')}] → [${escapeXmlPlano(elB?.tag || '?')}]
                </div>
                <div style="font-size:0.75rem; font-weight:700; color:var(--ngc-neon);">
                    Longitud Real 2.5D: ${long25.toFixed(2)} m
                </div>
                <div class="cad-cano-summary">
                    ${escapeXmlPlano(descMontaje)} • ${escapeXmlPlano(metaCano.corto)} ${escapeXmlPlano(canoDiam)}
                </div>
                ${esTramoSenal ? `
                <div style="font-size:0.70rem; color:#d97706; background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.45); border-radius:6px; padding:5px 7px; line-height:1.3;">
                    <i class="fa-solid fa-shield-halved"></i> Ducto independiente MBTF / ELV (no compartir cañería con 220 V según AEA 90364).
                </div>` : ''}
                ${esTramoPE ? `
                <div style="font-size:0.70rem; color:#10b981; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.45); border-radius:6px; padding:5px 7px; line-height:1.3;">
                    <i class="fa-solid fa-leaf"></i> Enlace exclusivo de Puesta a Tierra / Equipotencial (PE Verde/Amarillo).
                </div>` : ''}

                ${esFijo ? `
                <div class="cad-lock-banner">
                    <i class="fa-solid fa-lock"></i>
                    <span>Cañería fija — protegida contra edición, movimiento y borrado.</span>
                </div>` : ''}
                <button type="button" class="corp-btn-small cad-lock-btn ${esFijo ? 'is-locked' : ''}" style="width:100%;" onclick="toggleFijarTramo('${escapeXmlPlano(tr.id)}')">
                    <i class="fa-solid ${esFijo ? 'fa-lock' : 'fa-lock-open'}"></i>
                    ${esFijo ? 'Desfijar Cañería (habilitar edición)' : 'Fijar Cañería (bloquear edición)'}
                </button>

                ${tr.obstruido ? `
                <div style="font-size:0.72rem; color:#ef4444; font-weight:600;">
                    <i class="fa-solid fa-triangle-exclamation"></i> Cruza una abertura en pared.
                </div>` : ''}
                <div>
                    <label class="cad-prop-label">Vía de Canalización</label>
                    <select class="cad-input-mini" ${dis} onchange="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'recorrido', this.value)">
                        <option value="TECHO" ${tr.recorrido === 'TECHO' ? 'selected' : ''}>Por Techo / Losa</option>
                        <option value="PARED" ${tr.recorrido === 'PARED' ? 'selected' : ''}>Por Pared (Dentro o Sobre Muro)</option>
                        <option value="CONTRAPISO" ${tr.recorrido === 'CONTRAPISO' ? 'selected' : ''}>Bajo Tierra / Contrapiso</option>
                    </select>
                </div>
                ${tr.recorrido === 'PARED' ? `
                <div>
                    <label class="cad-prop-label">Ubicación en la Pared</label>
                    <select class="cad-input-mini" ${dis} onchange="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'montajePared', this.value)">
                        <option value="EMBUTIDA" ${montaje === 'EMBUTIDA' ? 'selected' : ''}>Dentro del muro (Embutida)</option>
                        <option value="SOBRE_INTERNA" ${montaje === 'SOBRE_INTERNA' ? 'selected' : ''}>${escapeXmlPlano(etiCaras.interna)}</option>
                        <option value="SOBRE_EXTERNA" ${montaje === 'SOBRE_EXTERNA' ? 'selected' : ''}>${escapeXmlPlano(etiCaras.externa)}</option>
                    </select>
                </div>
                ${montaje !== 'EMBUTIDA' ? `
                <button type="button" class="corp-btn-small" style="width:100%;" ${dis} onclick="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'montajePared', '${montaje === 'SOBRE_INTERNA' ? 'SOBRE_EXTERNA' : 'SOBRE_INTERNA'}')">
                    <i class="fa-solid fa-repeat"></i> Pasar a Cara ${montaje === 'SOBRE_INTERNA' ? 'Externa' : 'Interna'}
                </button>` : ''}
                ` : `
                <div class="cad-arc-control-box">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <label class="cad-prop-label" style="margin:0;">Arco / Desplazamiento Lateral</label>
                        <span class="cad-mono" style="font-size:0.70rem; color:var(--ngc-neon);">${esCurvaAuto ? 'Auto ' : ''}${curvaActual > 0 ? '+' : ''}${curvaActual.toFixed(2)} m</span>
                    </div>
                    <input type="range" min="-3" max="3" step="0.05" value="${sliderVal}" class="cad-arc-slider" ${dis}
                           oninput="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), true)"
                           onchange="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), false)">
                    <div class="cad-prop-grid-2">
                        <input type="number" step="0.05" min="-6" max="6" class="cad-input-mini" value="${curvaActual.toFixed(2)}" ${dis}
                               onchange="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), false)">
                        <button type="button" class="corp-btn-small" ${dis} onclick="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', ${Number((-(Math.abs(curvaActual) < 0.05 ? 0.35 : curvaActual)).toFixed(2))}, false)">
                            <i class="fa-solid fa-arrows-left-right"></i> Invertir
                        </button>
                    </div>
                    <div class="cad-btn-row-3">
                        <button type="button" class="corp-btn-small" ${dis} onclick="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', 0, false)">Recto</button>
                        <button type="button" class="corp-btn-small" ${dis} onclick="ajustarCurvaTramo('${escapeXmlPlano(tr.id)}', null, false)">Auto</button>
                    </div>
                </div>
                `}

                <div class="cad-label-control-box">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <label class="cad-prop-label" style="margin:0;">Etiqueta en el Plano (Mover / Inclinar)</label>
                        <span id="lblAngEtiquetaTramo" class="cad-mono" style="font-size:0.70rem; color:var(--ngc-neon);">${labelRot > 0 ? '+' : ''}${labelRot.toFixed(0)}°</span>
                    </div>
                    <input type="range" min="-180" max="180" step="1" value="${labelRot}" class="cad-rot-slider" ${dis}
                           oninput="ajustarRotacionEtiquetaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), true)"
                           onchange="ajustarRotacionEtiquetaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), false)">
                    <div class="cad-prop-grid-2">
                        <input id="inpAngEtiquetaTramo" type="number" step="1" min="-180" max="180" class="cad-input-mini" value="${labelRot.toFixed(0)}" ${dis}
                               onchange="ajustarRotacionEtiquetaTramo('${escapeXmlPlano(tr.id)}', parseFloat(this.value), false)">
                        <button type="button" class="corp-btn-small" ${dis} onclick="alinearEtiquetaTramo('${escapeXmlPlano(tr.id)}')">
                            <i class="fa-solid fa-ruler-horizontal"></i> Alinear
                        </button>
                    </div>
                    <div class="cad-btn-row-3">
                        <button type="button" class="corp-btn-small" ${dis} onclick="ajustarRotacionEtiquetaTramo('${escapeXmlPlano(tr.id)}', 0, false)">0° Horiz.</button>
                        <button type="button" class="corp-btn-small" ${dis} onclick="centrarEtiquetaTramo('${escapeXmlPlano(tr.id)}')">
                            <i class="fa-solid fa-crosshairs"></i> Centrar
                        </button>
                    </div>
                    <div style="font-size:0.68rem; color:var(--ngc-text-faded); line-height:1.3;">
                        ${esFijo
                            ? 'Desfijá la cañería para mover o inclinar su etiqueta.'
                            : 'Arrastrá la etiqueta para moverla o su <strong>punto azul</strong> para inclinarla (Shift: 1°).'}
                    </div>
                </div>

                <div>
                    <label class="cad-prop-label">Tipo de Cañería</label>
                    <select class="cad-input-mini" ${dis} onchange="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'tipoCano', this.value)">
                        ${generarOpcionesTipoCanoHtml(tipoCano)}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">${metaCano.esCanal ? 'Medida Cable Canal' : 'Diámetro de Caño'}</label>
                    <select class="cad-input-mini" ${dis} onchange="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'canoDiam', this.value)">
                        ${generarOpcionesDiametroHtml(tipoCano, canoDiam)}
                    </select>
                </div>
                <div>
                    <label class="cad-prop-label">Circuito</label>
                    <select class="cad-input-mini" ${dis} onchange="editarTramoElectrico('${escapeXmlPlano(tr.id)}', 'circuitoId', this.value)">
                        ${optsCirc}
                    </select>
                </div>
                <button type="button" class="corp-btn-small danger" style="width:100%; margin-top:4px;" ${dis} onclick="eliminarElementoSeleccionado()">
                    <i class="fa-solid fa-trash-can"></i> Eliminar Tramo
                </button>
            </div>
        `;
        return true;
    }

    return false;
}

function toggleFijarTramo(id) {
    if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    guardarSnapshotUndo();
    tr.fijado = !Boolean(tr.fijado);
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
    notificarCad(
        tr.fijado ? 'Cañería fija' : 'Cañería desfijada',
        tr.fijado
            ? 'Quedó bloqueada contra edición, movimiento y borrado.'
            : 'Ya podés editarla, mover su arco o inclinar su etiqueta.'
    );
}

function ajustarRotacionEtiquetaTramo(id, valor, enVivo = false) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    if (tr.fijado) {
        notificarCad('Cañería fija', 'Desfijá la cañería para inclinar su etiqueta.');
        return;
    }
    const num = parseFloat(valor);
    if (isNaN(num)) return;

    let ang = num;
    while (ang > 180) ang -= 360;
    while (ang <= -180) ang += 360;
    ang = Number(ang.toFixed(1));

    if (enVivo) {
        if (!elecUI._undoRotPendiente) {
            guardarSnapshotUndo();
            elecUI._undoRotPendiente = true;
        }
        tr.labelRot = ang;
        const lbl = document.getElementById('lblAngEtiquetaTramo');
        if (lbl) lbl.textContent = `${ang > 0 ? '+' : ''}${ang.toFixed(0)}°`;
        const numInp = document.getElementById('inpAngEtiquetaTramo');
        if (numInp && document.activeElement !== numInp) numInp.value = ang.toFixed(0);
        renderizarCapaElectrica();
        return;
    }

    if (!elecUI._undoRotPendiente && (tr.labelRot || 0) !== ang) {
        guardarSnapshotUndo();
    }
    elecUI._undoRotPendiente = false;
    tr.labelRot = ang;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function alinearEtiquetaTramo(id) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    if (tr.fijado) {
        notificarCad('Cañería fija', 'Desfijá la cañería para inclinar su etiqueta.');
        return;
    }
    const elA = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.origenId);
    const elB = (estadoPlano.elementosElectricos || []).find(e => e.id === tr.destinoId);
    if (!elA || !elB) return;

    const geom = calcularGeometriaVisualTramos()[tr.id];
    const datos = calcularDatosEtiquetaTramo(tr, elA, elB, geom);
    guardarSnapshotUndo();
    tr.labelRot = datos.angAuto;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function centrarEtiquetaTramo(id) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    if (tr.fijado) {
        notificarCad('Cañería fija', 'Desfijá la cañería para mover su etiqueta.');
        return;
    }
    guardarSnapshotUndo();
    tr.labelOffsetX = 0;
    tr.labelOffsetY = 0;
    tr.labelRot = 0;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function ajustarRotacionEtiquetaElem(id, valor, enVivo = false) {
    const el = (estadoPlano.elementosElectricos || []).find(x => x.id === id);
    if (!el) return;
    const num = parseFloat(valor);
    if (isNaN(num)) return;

    let ang = num;
    while (ang > 180) ang -= 360;
    while (ang <= -180) ang += 360;
    ang = Number(ang.toFixed(1));

    if (enVivo) {
        if (!elecUI._undoRotPendiente) {
            guardarSnapshotUndo();
            elecUI._undoRotPendiente = true;
        }
        el.labelRot = ang;
        const lbl = document.getElementById('lblAngEtiquetaElem');
        if (lbl) lbl.textContent = `${ang > 0 ? '+' : ''}${ang.toFixed(0)}°`;
        const numInp = document.getElementById('inpAngEtiquetaElem');
        if (numInp && document.activeElement !== numInp) numInp.value = ang.toFixed(0);
        renderizarCapaElectrica();
        return;
    }

    if (!elecUI._undoRotPendiente && (el.labelRot || 0) !== ang) {
        guardarSnapshotUndo();
    }
    elecUI._undoRotPendiente = false;
    el.labelRot = ang;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function alinearEtiquetaElem(id) {
    const el = (estadoPlano.elementosElectricos || []).find(x => x.id === id);
    if (!el || !el.muroId) return;
    const datos = calcularDatosEtiquetaElem(el);
    guardarSnapshotUndo();
    el.labelRot = datos.angWallAuto;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function centrarEtiquetaElem(id) {
    const el = (estadoPlano.elementosElectricos || []).find(x => x.id === id);
    if (!el) return;
    guardarSnapshotUndo();
    el.labelOffsetX = 0;
    el.labelOffsetY = 0;
    el.labelRot = 0;
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function editarElementoElectrico(id, prop, val) {
    const el = (estadoPlano.elementosElectricos || []).find(e => e.id === id);
    if (!el) return;
    if (typeof val === 'number' && isNaN(val)) return;
    if (prop === 'z' && elementoTieneTramoFijo(id)) {
        notificarCad('Cañería fija conectada', 'Desfijá la cañería conectada para cambiar la altura Z.');
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return;
    }
    guardarSnapshotUndo();
    el[prop] = val;
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function voltearCaraMuroElemento(id) {
    const el = (estadoPlano.elementosElectricos || []).find(e => e.id === id);
    if (!el || !el.muroId) return;
    if (elementoTieneTramoFijo(id)) {
        notificarCad('Cañería fija conectada', 'Desfijá la cañería conectada para cambiar la cara del muro.');
        return;
    }
    guardarSnapshotUndo();
    el.lado = (el.lado || 1) * -1;
    sincronizarElementosConMuros();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function editarTramoElectrico(id, prop, val) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr) return;
    if (tr.fijado) {
        notificarCad('Cañería fija', 'Desfijá la cañería en el Inspector para editarla.');
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return;
    }
    guardarSnapshotUndo();
    tr[prop] = val;

    if (prop === 'recorrido') {
        if (val === 'PARED' && !tr.montajePared) {
            tr.montajePared = obtenerTipoCanoTramo(tr) === 'CABLE_CANAL' ? 'SOBRE_INTERNA' : 'EMBUTIDA';
        }
        const elA = estadoPlano.elementosElectricos.find(e => e.id === tr.origenId);
        const elB = estadoPlano.elementosElectricos.find(e => e.id === tr.destinoId);
        tr.obstruido = (val === 'PARED' && elA && elB) ? verificarObstruccionAbertura(elA, elB) : false;
    }

    if (prop === 'tipoCano') {
        const meta = CATALOGO_TIPOS_CANO[val];
        const lista = obtenerListaMedidasParaTipo(val);
        if (!lista.includes(tr.canoDiam)) {
            tr.canoDiam = meta?.esCanal ? '20×10 mm' : '3/4" (Ø 20mm)';
        }
        if (meta?.esCanal && tr.recorrido === 'PARED' && obtenerMontajeParedTramo(tr) === 'EMBUTIDA') {
            tr.montajePared = 'SOBRE_INTERNA';
            notificarCad('Cable Canal', 'El cable canal se ubicó sobre la pared (cara interna). Podés cambiarla a cara externa.');
        }
    }

    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function ajustarCurvaTramo(id, valor, enVivo = false) {
    const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === id);
    if (!tr || tr.recorrido === 'PARED') return;
    if (tr.fijado) {
        notificarCad('Cañería fija', 'Desfijá la cañería en el Inspector para modificar el arco.');
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return;
    }
    if (!enVivo) guardarSnapshotUndo();

    if (valor === null) {
        tr.curvaOffset = null;
    } else {
        const num = parseFloat(valor);
        if (isNaN(num)) return;
        tr.curvaOffset = Number(Math.max(-6, Math.min(6, num)).toFixed(2));
    }

    if (!enVivo) guardarEstadoLocalPlano();
    if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
}

function eliminarSeleccionElectrica() {
    const sel = cadUI.seleccion;
    if (!sel) return false;

    if (sel.tipo === 'ELEM_ELEC') {
        if (elementoTieneTramoFijo(sel.id)) {
            notificarCad('Cañería fija conectada', 'No podés eliminar este elemento porque tiene una cañería fija conectada. Desfijala primero.');
            return true;
        }
        guardarSnapshotUndo();
        estadoPlano.elementosElectricos = estadoPlano.elementosElectricos.filter(e => e.id !== sel.id);
        estadoPlano.tramosElectricos = estadoPlano.tramosElectricos.filter(t => t.origenId !== sel.id && t.destinoId !== sel.id);
        cadUI.seleccion = null;
        marcarComputoDesactualizado();
        guardarEstadoLocalPlano();
        if (typeof renderizarTodoPlano === 'function') renderizarTodoPlano();
        return true;
    }

    if (sel.tipo === 'TRAMO_ELEC') {
        const tr = (estadoPlano.tramosElectricos || []).find(t => t.id === sel.id);
        if (tr?.fijado) {
            notificarCad('Cañería fija', 'Desfijá la cañería en el Inspector antes de eliminarla.');
            return true;
        }
        guardarSnapshotUndo();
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
                <div class="corp-modal-card" style="max-width:580px; width:94vw;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-diagram-project" style="color:var(--ngc-neon);"></i> Circuitos del Plano</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalCircuitosPlano()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div id="listaCircuitosModalPlano" style="display:flex; flex-direction:column; gap:6px; max-height:240px; overflow-y:auto; margin-bottom:10px;"></div>
                    <div style="display:grid; grid-template-columns:64px 1fr 94px 38px auto; gap:6px; align-items:center;">
                        <input type="text" id="nuevoCircId" placeholder="C5 / PE" maxlength="5" class="cad-input-mini">
                        <input type="text" id="nuevoCircNombre" placeholder="Ej: C5 - Ilum. Exterior / ELV - Datos" class="cad-input-mini">
                        <select id="nuevoCircSeccion" class="cad-input-mini" title="Sección de conductores">
                            <option value="0">Señal/MBT</option>
                            <option value="1.5">1,5 mm²</option>
                            <option value="2.5" selected>2,5 mm²</option>
                            <option value="4">4,0 mm²</option>
                            <option value="6">6,0 mm²</option>
                            <option value="10">10,0 mm²</option>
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
        const cid = String(c.id || '').toUpperCase();
        const secRaw = (c.seccion !== undefined && c.seccion !== null) ? Number(c.seccion) : NaN;
        const secActual = Number.isFinite(secRaw) && secRaw >= 0
            ? secRaw
            : (cid === 'C1' ? 1.5 : (cid === 'C4' ? 4 : ((cid === 'MBT' || cid === 'ELV') ? 0 : 2.5)));
        const txtSeccion = secActual === 0 ? 'Señal / MBTF' : `${String(secActual).replace('.', ',')} mm²`;
        return `
        <div class="cad-room-item" style="cursor:default; gap:8px;">
            <div style="display:flex; align-items:center; gap:8px; flex:1; min-width:0;">
                <span style="width:14px; height:14px; border-radius:4px; background:${escapeXmlPlano(c.color || '#2563eb')}; display:inline-block; flex-shrink:0;"></span>
                <div style="min-width:0;">
                    <div class="cad-room-item-title">${escapeXmlPlano(c.nombre)}</div>
                    <div class="cad-room-item-sub">ID: ${escapeXmlPlano(c.id)} • Sección: ${escapeXmlPlano(txtSeccion)}</div>
                </div>
            </div>
            <select class="cad-input-mini" style="width:94px;" onchange="cambiarSeccionCircuitoPlano(${idx}, parseFloat(this.value))" title="Sección de conductores">
                <option value="0" ${secActual === 0 ? 'selected' : ''}>Señal/MBT</option>
                <option value="1.5" ${secActual === 1.5 ? 'selected' : ''}>1,5 mm²</option>
                <option value="2.5" ${secActual === 2.5 ? 'selected' : ''}>2,5 mm²</option>
                <option value="4" ${secActual === 4 ? 'selected' : ''}>4,0 mm²</option>
                <option value="6" ${secActual === 6 ? 'selected' : ''}>6,0 mm²</option>
                <option value="10" ${secActual === 10 ? 'selected' : ''}>10,0 mm²</option>
            </select>
            ${estadoPlano.circuitos.length > 1 ? `
            <button type="button" class="corp-btn-small danger" onclick="eliminarCircuitoPlano('${escapeXmlPlano(c.id)}')">
                <i class="fa-solid fa-trash"></i>
            </button>` : ''}
        </div>`;
    }).join('');
}

function cambiarSeccionCircuitoPlano(idx, sec) {
    if (!estadoPlano.circuitos[idx] || !Number.isFinite(sec) || sec < 0) return;
    guardarSnapshotUndo();
    estadoPlano.circuitos[idx].seccion = sec;
    marcarComputoDesactualizado();
    guardarEstadoLocalPlano();
}

function agregarCircuitoPlano() {
    const id = (document.getElementById('nuevoCircId')?.value || '').trim().toUpperCase();
    const nombre = (document.getElementById('nuevoCircNombre')?.value || '').trim();
    const secRaw = parseFloat(document.getElementById('nuevoCircSeccion')?.value);
    const seccion = Number.isFinite(secRaw) && secRaw >= 0 ? secRaw : 2.5;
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
        const secLN = parseFloat(c.seccionLN);
        const secAlt = parseFloat(c.seccion);
        const secC = (Number.isFinite(secLN) && secLN >= 0)
            ? secLN
            : ((Number.isFinite(secAlt) && secAlt >= 0)
                ? secAlt
                : (tipoC === 'IUG' ? 1.5 : (tipoC === 'TUE' || tipoC === 'ACU' ? 4.0 : 2.5)));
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

    if (!db && typeof inicializarFirebasePlano === 'function') inicializarFirebasePlano();
    const uid = typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null;

    // 1. Revisar si hay estado activo local en Potencia (solo del usuario actual)
    try {
        const rawLocal = localStorage.getItem('potencia_estado_actual');
        if (rawLocal) {
            const parsed = JSON.parse(rawLocal);
            if (parsed && uid && parsed.ownerUid === uid && Array.isArray(parsed.circuitos) && parsed.circuitos.length > 0) {
                opciones.push({
                    titulo: parsed.proyecto || parsed.cliNombre || 'Borrador Local de Potencia',
                    cliente: parsed.cliNombre || '',
                    circuitos: parsed.circuitos
                });
            }
        }
    } catch (e) {}

    // 2. Consultar todos los proyectos en Firebase Firestore
    if (uid && db) {
        try {
            const snap = await db.collection('perfiles').doc(uid).collection('borradores_potencia').get();
            snap.forEach(doc => {
                const d = doc.data();
                if (d && Array.isArray(d.circuitos) && d.circuitos.length > 0) {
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
    const cliPlano = (estadoPlano?.cliente?.nombre || '').trim().toLowerCase();
    if (cliPlano) {
        opciones.sort((a, b) => {
            const matchA = (a.cliente || '').toLowerCase().includes(cliPlano) ? 1 : 0;
            const matchB = (b.cliente || '').toLowerCase().includes(cliPlano) ? 1 : 0;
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
    const gruposCano = {};

    const cables = {
        f15: 0, n15: 0, pe15: 0, ret15: 0,
        f25: 0, n25: 0, pe25: 0, ret25: 0,
        f40: 0, n40: 0, pe40: 0,
        f60: 0, n60: 0, pe60: 0,
        f100: 0, n100: 0, pe100: 0,
        utp: 0, coaxil: 0, mbt: 0
    };

    const sumarFNR = (secKey, fM, nM, retM, peM) => {
        if (secKey === '10') {
            cables.f100 += fM; cables.n100 += nM; cables.pe100 += peM;
        } else if (secKey === '6') {
            cables.f60 += fM; cables.n60 += nM; cables.pe60 += peM;
        } else if (secKey === '4') {
            cables.f40 += fM; cables.n40 += nM; cables.pe40 += peM;
        } else if (secKey === '2.5') {
            cables.f25 += fM; cables.n25 += nM; cables.ret25 += retM; cables.pe25 += peM;
        } else {
            cables.f15 += fM; cables.n15 += nM; cables.ret15 += retM; cables.pe15 += peM;
        }
    };

    const elems = estadoPlano.elementosElectricos || [];

    (estadoPlano.tramosElectricos || []).forEach(tr => {
        const L = calcularLongitudTramo25D(tr);
        if (L <= 0) return;
        metrosCanoNeto += L;

        const elA = elems.find(e => e.id === tr.origenId);
        const elB = elems.find(e => e.id === tr.destinoId);
        const claveA = elA ? normalizarClaveElemPlano(elA.tipo, elA.tipo) : '';
        const claveB = elB ? normalizarClaveElemPlano(elB.tipo, elB.tipo) : '';
        const tipos = [claveA, claveB];

        const cid = String(tr.circuitoId || 'C1').toUpperCase();
        const circObj = (estadoPlano.circuitos || []).find(c => String(c.id || '').toUpperCase() === cid);
        const secRaw = (circObj && circObj.seccion !== undefined && circObj.seccion !== null)
            ? Number(circObj.seccion)
            : NaN;
        const seccionCirc = (Number.isFinite(secRaw) && secRaw >= 0) ? secRaw : 0;

        const esDatos = tipos.includes('TOMA_DATOS');
        const esTV = tipos.includes('TOMA_TV');
        const esMBT = (cid === 'MBT')
            || tipos.includes('TIMBRE_CHICHARRA')
            || tipos.includes('PORTERO')
            || (cid === 'ELV' && !esDatos && !esTV);
        const esSenal = esDatos || esTV || esMBT;
        const esSoloPE = !esSenal && (
            cid === 'PE'
            || tipos.includes('PAT_JABALINA')
            || tipos.includes('BARRA_BEP')
        );

        const tipoCano = obtenerTipoCanoTramo(tr);
        const canoDiam = obtenerDiamCanoTramo(tr);
        const ductoTag = esSenal ? 'MBTF_ELV' : (esSoloPE ? 'PE' : 'BT_220V');
        const claveCano = `${tipoCano}__${canoDiam}__${ductoTag}`;

        if (!gruposCano[claveCano]) {
            gruposCano[claveCano] = { tipoCano, canoDiam, ductoTag, metros: 0, usos: new Set() };
        }
        gruposCano[claveCano].metros += L;
        if (tr.recorrido === 'PARED') {
            const mt = obtenerMontajeParedTramo(tr);
            gruposCano[claveCano].usos.add(mt === 'EMBUTIDA' ? 'Pared emb.' : (mt === 'SOBRE_INTERNA' ? 'Pared s/int.' : 'Pared s/ext.'));
        } else {
            gruposCano[claveCano].usos.add(tr.recorrido === 'CONTRAPISO' ? 'Contrapiso' : 'Techo');
        }
        if (esSenal) gruposCano[claveCano].usos.add('Ducto indep. MBTF/ELV');
        if (esSoloPE) gruposCano[claveCano].usos.add('Enlace PE');

        const Lhilo = L + 0.40; // +0,20 m de chicote en cada extremo

        // 1. Señales y Muy Baja Tensión (MBTF / ELV)
        if (esSenal) {
            if (esDatos) cables.utp += Lhilo;
            if (esTV) cables.coaxil += Lhilo;
            if (esMBT) cables.mbt += Lhilo;
            return;
        }

        // 2. Puesta a Tierra y Equipotencial (PE exclusivo Verde/Amarillo)
        if (esSoloPE) {
            if (seccionCirc >= 10) cables.pe100 += Lhilo;
            else if (seccionCirc >= 6 || tipos.includes('PAT_JABALINA')) cables.pe60 += Lhilo;
            else if (seccionCirc >= 4 || tipos.includes('BARRA_BEP')) cables.pe40 += Lhilo;
            else cables.pe25 += Lhilo;
            return;
        }

        // 3. Maniobra y retornos BT 220 V
        const secManiobra = seccionCirc >= 2.5 ? '2.5' : '1.5';
        if (tipos.includes('LLAVE_1P') || tipos.includes('PULSADOR')) {
            sumarFNR(secManiobra, Lhilo, 0, Lhilo, Lhilo);
        } else if (tipos.includes('LLAVE_2P')) {
            sumarFNR(secManiobra, Lhilo, 0, Lhilo * 2, Lhilo);
        } else if (tipos.includes('LLAVE_3P')) {
            sumarFNR(secManiobra, Lhilo, 0, Lhilo * 3, Lhilo);
        } else if (tipos.includes('LLAVE_COMB')) {
            sumarFNR(secManiobra, 0, 0, Lhilo * 3, Lhilo);
        } else if (tipos.includes('LLAVE_BIPOLAR')) {
            sumarFNR(secManiobra, Lhilo, Lhilo * 2, Lhilo, Lhilo);
        } else if (tipos.includes('TOMA_LLAVE_BANO') || tipos.includes('SENSOR_MOV')) {
            sumarFNR(secManiobra, Lhilo, Lhilo, Lhilo, Lhilo);
        } else if ((_esClaveAlimentacionPlano(claveA) && _esClaveAlimentacionPlano(claveB)) || cid === 'TS') {
            const secAlim = seccionCirc >= 10 ? '10' : (seccionCirc >= 6 ? '6' : '4');
            sumarFNR(secAlim, Lhilo, Lhilo, 0, Lhilo);
        } else if (seccionCirc >= 10) {
            sumarFNR('10', Lhilo, Lhilo, 0, Lhilo);
        } else if (seccionCirc >= 6) {
            sumarFNR('6', Lhilo, Lhilo, 0, Lhilo);
        } else if (seccionCirc >= 4 || cid === 'C4') {
            sumarFNR('4', Lhilo, Lhilo, 0, Lhilo);
        } else if (tipos.includes('TOMA_20A')) {
            const sec20 = seccionCirc === 2.5 ? '2.5' : '4';
            sumarFNR(sec20, Lhilo, Lhilo, 0, Lhilo);
        } else if (
            seccionCirc === 2.5
            || cid === 'C2'
            || cid === 'C3'
            || tipos.some(t => t === 'TOMA_10A' || t === 'TOMA_DOBLE' || t === 'TOMA_CUADRUPLE' || t === 'TOMA_EXT_IP44' || t === 'CARGA_FIJA')
        ) {
            sumarFNR('2.5', Lhilo, Lhilo, 0, Lhilo);
        } else {
            sumarFNR('1.5', Lhilo, Lhilo, 0, Lhilo);
        }
    });

    // Conteo guiado por metadatos de window.SimbolosAEA (31 claves + alias)
    let totalBocas = 0, totalNodos = 0, totalAuxiliares = 0;
    let octoGrandes = 0, octoChicas = 0, rect10x5 = 0, bastidorTapa10x5 = 0;
    let cajasCuad10x10 = 0, bastidorTapa10x10 = 0, cajasEstancas = 0;
    let cajasPaso = 0, gabMedidor = 0, gabTP = 0, gabTS = 0, patJabalina = 0, barraBEP = 0;
    let modPunto = 0, modComb = 0, modBipolar = 0, modPulsador = 0;
    let modToma10 = 0, modToma20 = 0, salidaCargaFija = 0;
    let modRJ45 = 0, modTV = 0;
    let eqVentilador = 0, eqExtractor = 0, eqLuzEmerg = 0, eqSensorMov = 0, eqTimbre = 0, eqPortero = 0;

    elems.forEach(el => {
        const clave = normalizarClaveElemPlano(el.tipo, el.tipo);
        const meta = obtenerMetaElemPlano(clave);

        if (meta?.soloAuxiliar) {
            totalAuxiliares++;
            return;
        }
        totalNodos++;
        if (meta?.esBoca) totalBocas++;

        // Cajas / envolventes según catálogo maestro
        const tipoCaja = meta?.caja || 'RECT_5X10';
        if (tipoCaja === 'OCTOGONAL') {
            if (meta?.anclaje === 'TECHO') octoGrandes++;
            else octoChicas++;
        } else if (tipoCaja === 'RECT_5X10') {
            rect10x5++;
        } else if (tipoCaja === 'CUADRADA') {
            if (clave === 'TOMA_CUADRUPLE') {
                cajasCuad10x10++;
                bastidorTapa10x10++;
            } else if (clave === 'BARRA_BEP') {
                barraBEP++;
            } else {
                cajasPaso++;
            }
        } else if (tipoCaja === 'ESTANCA') {
            cajasEstancas++;
        } else if (tipoCaja === 'GAB_MEDIDOR') {
            gabMedidor++;
        } else if (tipoCaja === 'TABLERO') {
            if (clave === 'TABLERO_PRINCIPAL') gabTP++;
            else gabTS++;
        } else if (tipoCaja === 'CAJA_INSP') {
            patJabalina++;
        }

        // Mecanismos, módulos, tapas y previsiones de equipos
        switch (clave) {
            case 'LLAVE_1P':
                bastidorTapa10x5++; modPunto += 1; break;
            case 'LLAVE_2P':
                bastidorTapa10x5++; modPunto += 2; break;
            case 'LLAVE_3P':
                bastidorTapa10x5++; modPunto += 3; break;
            case 'LLAVE_COMB':
                bastidorTapa10x5++; modComb += 1; break;
            case 'LLAVE_BIPOLAR':
                bastidorTapa10x5++; modBipolar += 1; break;
            case 'PULSADOR':
                bastidorTapa10x5++; modPulsador += 1; break;
            case 'TOMA_10A':
                bastidorTapa10x5++; modToma10 += 1; break;
            case 'TOMA_DOBLE':
                bastidorTapa10x5++; modToma10 += 2; break;
            case 'TOMA_20A':
                bastidorTapa10x5++; modToma20 += 1; break;
            case 'TOMA_CUADRUPLE':
                modToma10 += (typeof meta?.maxTomasCaja === 'number' ? meta.maxTomasCaja : 4); break;
            case 'TOMA_LLAVE_BANO':
                bastidorTapa10x5++; modToma10 += 1; modPunto += 1; break;
            case 'CARGA_FIJA':
                salidaCargaFija += 1; break;
            case 'VENTILADOR_TECHO':
                eqVentilador += 1; break;
            case 'EXTRACTOR':
                eqExtractor += 1; break;
            case 'LUZ_EMERGENCIA':
                eqLuzEmerg += 1; break;
            case 'SENSOR_MOV':
                eqSensorMov += 1; break;
            case 'TIMBRE_CHICHARRA':
                eqTimbre += 1; break;
            case 'PORTERO':
                eqPortero += 1; break;
            case 'TOMA_DATOS':
                bastidorTapa10x5++; modRJ45 += 1; break;
            case 'TOMA_TV':
                bastidorTapa10x5++; modTV += 1; break;
            default:
                break;
        }
    });
    const items = [];
    const metrosCanoConDesp = Math.ceil(metrosCanoNeto * factorDesp);

    Object.values(gruposCano).forEach(gc => {
        const meta = CATALOGO_TIPOS_CANO[gc.tipoCano] || CATALOGO_TIPOS_CANO.CORRUGADO;
        const mConDesp = Math.ceil(gc.metros * factorDesp);
        const envases = Math.ceil(mConDesp / (meta.largoComercial || 25));
        const prefDucto = gc.ductoTag === 'MBTF_ELV' ? ' [MBTF/ELV indep.]' : (gc.ductoTag === 'PE' ? ' [PE]' : '');
        items.push({
            rubro: 'Canalización',
            material: `${meta.nombre} ${gc.canoDiam}${prefDucto} (~${envases} ${meta.envase} × ${meta.largoComercial}m)`,
            cantidad: mConDesp,
            unidad: 'MTS',
            nota: Array.from(gc.usos).join(', ') || 'Cómputo 2.5D Plano'
        });
    });

    // Tableros, alimentación y puesta a tierra
    if (gabMedidor > 0) items.push({ rubro: 'Tableros', material: 'Gabinete para Medidor de Energía (Reglamentario)', cantidad: gabMedidor, unidad: 'UNID', nota: 'Plano CAD' });
    if (gabTP > 0) items.push({ rubro: 'Tableros', material: 'Gabinete Tablero Principal (TP) DIN', cantidad: gabTP, unidad: 'UNID', nota: 'Plano CAD' });
    if (gabTS > 0) items.push({ rubro: 'Tableros', material: 'Gabinete Tablero Seccional (TS) DIN', cantidad: gabTS, unidad: 'UNID', nota: 'Plano CAD' });
    if (patJabalina > 0) items.push({ rubro: 'PAT', material: 'Kit Puesta a Tierra (Jabalina + Tomacable + Cámara Insp.)', cantidad: patJabalina, unidad: 'UNID', nota: 'IEC 60417 / IRAM 2309' });
    if (barraBEP > 0) items.push({ rubro: 'PAT', material: 'Barra Equipotencial (BEP) con Caja 10×10 cm', cantidad: barraBEP, unidad: 'UNID', nota: 'AEA 90364-7-771' });

    // Cajas y envolventes
    if (octoGrandes > 0) items.push({ rubro: 'Cajas', material: 'Caja Octogonal Grande (Losa / Techo)', cantidad: octoGrandes, unidad: 'UNID', nota: 'Plano CAD' });
    if (octoChicas > 0) items.push({ rubro: 'Cajas', material: 'Caja Octogonal Chica / Mignon (Pared)', cantidad: octoChicas, unidad: 'UNID', nota: 'Extractor / Sensor' });
    if (rect10x5 > 0) items.push({ rubro: 'Cajas', material: 'Caja Rectangular Embutir 10×5 cm', cantidad: rect10x5, unidad: 'UNID', nota: 'Plano CAD' });
    if (cajasCuad10x10 > 0) items.push({ rubro: 'Cajas', material: 'Caja Cuadrada Embutir 10×10 cm (Toma Cuádruple)', cantidad: cajasCuad10x10, unidad: 'UNID', nota: 'AEA 771.8.5' });
    if (cajasEstancas > 0) items.push({ rubro: 'Cajas', material: 'Tomacorriente Exterior con Caja Estanca IP44', cantidad: cajasEstancas, unidad: 'UNID', nota: 'IEC 60529' });
    if (cajasPaso > 0) items.push({ rubro: 'Cajas', material: 'Caja de Paso / Derivación con Tapa', cantidad: cajasPaso, unidad: 'UNID', nota: 'Plano CAD' });

    // Mecanismos y tapas
    if (bastidorTapa10x5 > 0) items.push({ rubro: 'Mecanismos', material: 'Conjunto Bastidor + Tapa 10×5 cm', cantidad: bastidorTapa10x5, unidad: 'UNID', nota: 'Plano CAD' });
    if (bastidorTapa10x10 > 0) items.push({ rubro: 'Mecanismos', material: 'Conjunto Bastidor + Tapa 10×10 cm (Cuádruple)', cantidad: bastidorTapa10x10, unidad: 'UNID', nota: 'Plano CAD' });
    if (modPunto > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Interruptor Unipolar 1 Punto 10A', cantidad: modPunto, unidad: 'UNID', nota: 'Plano CAD' });
    if (modComb > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Interruptor Combinación 10A', cantidad: modComb, unidad: 'UNID', nota: 'Plano CAD' });
    if (modBipolar > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Interruptor Bipolar (F+N) 10A/16A', cantidad: modBipolar, unidad: 'UNID', nota: 'Corte F+N' });
    if (modPulsador > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Pulsador (Timbre / Automático)', cantidad: modPulsador, unidad: 'UNID', nota: 'Plano CAD' });
    if (modToma10 > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Tomacorriente 2P+T 10A IRAM 2071', cantidad: modToma10, unidad: 'UNID', nota: 'Plano CAD' });
    if (modToma20 > 0) items.push({ rubro: 'Mecanismos', material: 'Módulo Tomacorriente 2P+T 20A Reforzado', cantidad: modToma20, unidad: 'UNID', nota: 'TUE / ACU' });
    if (salidaCargaFija > 0) items.push({ rubro: 'Mecanismos', material: 'Tapa Pasacables / Bornera Carga Fija 10×5 cm', cantidad: salidaCargaFija, unidad: 'UNID', nota: 'ACU / Conexión directa' });

    // MBTF / Señales
    if (modRJ45 > 0) items.push({ rubro: 'MBTF / Señales', material: 'Módulo / Jack Datos RJ45 (Red UTP)', cantidad: modRJ45, unidad: 'UNID', nota: 'Ducto ELV indep.' });
    if (modTV > 0) items.push({ rubro: 'MBTF / Señales', material: 'Módulo Toma TV Coaxil (75 Ω)', cantidad: modTV, unidad: 'UNID', nota: 'Ducto ELV indep.' });
    if (eqTimbre > 0) items.push({ rubro: 'MBTF / Señales', material: 'Campanilla / Zumbador de Timbre', cantidad: eqTimbre, unidad: 'UNID', nota: 'MBTF' });
    if (eqPortero > 0) items.push({ rubro: 'MBTF / Señales', material: 'Equipo Portero Eléctrico / Intercomunicador', cantidad: eqPortero, unidad: 'UNID', nota: 'MBTF' });

    // Equipos / Previsiones
    if (eqVentilador > 0) items.push({ rubro: 'Equipos', material: 'Ventilador de Techo (previsión de boca)', cantidad: eqVentilador, unidad: 'UNID', nota: 'AEA 771.8.5' });
    if (eqExtractor > 0) items.push({ rubro: 'Equipos', material: 'Extractor de Aire de Pared (previsión de boca)', cantidad: eqExtractor, unidad: 'UNID', nota: 'Baño / Cocina' });
    if (eqLuzEmerg > 0) items.push({ rubro: 'Equipos', material: 'Luminaria Autónoma de Emergencia LED', cantidad: eqLuzEmerg, unidad: 'UNID', nota: 'Plano CAD' });
    if (eqSensorMov > 0) items.push({ rubro: 'Equipos', material: 'Sensor de Movimiento / Presencia', cantidad: eqSensorMov, unidad: 'UNID', nota: 'Accesorio mando' });

    const addCable = (m, mat, nota = 'Cómputo 2.5D Plano') => {
        if (m > 0) {
            items.push({
                rubro: 'Conductores',
                material: mat,
                cantidad: Math.ceil(m * factorDesp),
                unidad: 'MTS',
                nota
            });
        }
    };

    // Conductores de potencia y maniobra BT (IRAM 247-3)
    addCable(cables.f15,   'Cable Unipolar 1,5 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n15,   'Cable Unipolar 1,5 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.ret15, 'Cable Unipolar 1,5 mm² IRAM 247-3 (Negro - Retorno)');
    addCable(cables.pe15,  'Cable Unipolar 1,5 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    addCable(cables.f25,   'Cable Unipolar 2,5 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n25,   'Cable Unipolar 2,5 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.ret25, 'Cable Unipolar 2,5 mm² IRAM 247-3 (Negro - Retorno)');
    addCable(cables.pe25,  'Cable Unipolar 2,5 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    addCable(cables.f40,   'Cable Unipolar 4,0 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n40,   'Cable Unipolar 4,0 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.pe40,  'Cable Unipolar 4,0 mm² IRAM 247-3 (Verde/Amarillo - PE)');

    addCable(cables.f60,   'Cable Unipolar 6,0 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n60,   'Cable Unipolar 6,0 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.pe60,  'Cable Unipolar 6,0 mm² IRAM 247-3 (Verde/Amarillo - PE / PAT)');

    addCable(cables.f100,  'Cable Unipolar 10,0 mm² IRAM 247-3 (Marrón - Fase)');
    addCable(cables.n100,  'Cable Unipolar 10,0 mm² IRAM 247-3 (Celeste - Neutro)');
    addCable(cables.pe100, 'Cable Unipolar 10,0 mm² IRAM 247-3 (Verde/Amarillo - PE / PAT)');

    // Conductores MBTF / Señales
    addCable(cables.utp,    'Cable UTP Cat 6 (Datos / Red RJ45)', 'Ducto ELV indep.');
    addCable(cables.coaxil, 'Cable Coaxil RG6 (Señal TV)', 'Ducto ELV indep.');
    addCable(cables.mbt,    'Cable Multifilar / Timbre-Portero 2×0,5 mm² (MBTF)', 'Ducto MBTF indep.');

    return {
        items,
        totalBocas,
        totalNodos,
        totalAuxiliares,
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
            totalNodos: calc.totalNodos,
            totalAuxiliares: calc.totalAuxiliares,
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
                <div class="corp-modal-card" style="max-width:780px; width:95vw; max-height:88vh; display:flex; flex-direction:column;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                        <h3 style="margin:0; font-size:1rem;"><i class="fa-solid fa-boxes-stacked" style="color:var(--ngc-neon);"></i> Cómputo de Materiales 2.5D</h3>
                        <button type="button" class="corp-btn-icon" onclick="cerrarModalComputoElectrico()"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:10px; padding:8px; border-radius:8px; background:var(--ngc-bg-input); border:1px solid var(--ngc-privacy-border); font-size:0.78rem;">
                        <label style="display:inline-flex; align-items:center; gap:5px;">
                            <span>Diámetro por defecto (nuevos):</span>
                            <select id="selCanoDiamComputo" class="cad-input-mini" style="width:auto;" onchange="cambiarParametroComputoPlano('CANO', this.value)">
                                ${DIAMETROS_CANO_REDONDO.map(d => `<option value="${escapeXmlPlano(d)}">${escapeXmlPlano(d)}</option>`).join('')}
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
    if (selCano && DIAMETROS_CANO_REDONDO.includes(elecUI.canoDiamActivo)) selCano.value = elecUI.canoDiamActivo;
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
                    <span><strong>Bocas AEA:</strong> ${comp.totalBocas}</span>
                    <span><strong>Nodos / Cajas:</strong> ${comp.totalNodos}</span>
                    <span><strong>Tramos:</strong> ${comp.totalTramos}</span>
                    <span><strong>Cañería Neta:</strong> ${comp.metrosCanoNeto} m</span>
                    <span><strong>Cañería +${elecUI.desperdicioPct}%:</strong> ${comp.metrosCanoConDesp} m</span>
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
        ownerUid: typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null,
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

function verificarRetornoMaterialesPlano(uidEsperado = null) {
    if (typeof cadUI !== 'undefined' && cadUI.soloLectura) return;
    const uid = uidEsperado || (typeof obtenerUidPlano === 'function' ? obtenerUidPlano() : null);
    if (!uid) return;

    const raw = localStorage.getItem('villaser_computo_croquis_return') || localStorage.getItem('villaser_computo_plano_return');
    if (!raw) return;

    try {
        const ret = JSON.parse(raw);
        if (ret.origen && ret.origen !== 'plano') return;
        const retOwner = ret.ownerUid || ret.uid || null;
        if (!retOwner || retOwner !== uid) {
            console.warn('Retorno de Materiales ignorado: no pertenece al usuario activo.');
            return;
        }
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
        localStorage.removeItem('villaser_computo_croquis_return');
        localStorage.removeItem('villaser_computo_plano_return');
    } catch (e) {
        console.warn('Error leyendo retorno de materiales en Plano:', e);
        localStorage.removeItem('villaser_computo_croquis_return');
        localStorage.removeItem('villaser_computo_plano_return');
    }
}

// === FIN plano/electric.js (Fase 2 — window.SimbolosAEA) ===
