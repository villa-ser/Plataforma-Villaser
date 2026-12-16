// ==========================================================================
// INSPECTOR DE PROPIEDADES DEL SIMULADOR (ACORDEONES IEC, CABLES Y CRUCES)
// ==========================================================================

function generarHtmlInspector() {
    if (!estadoSim.selected) {
        return `<p class="sim-empty-hint">Seleccioná un componente, cable o cruce en el esquema para editar su etiqueta, tensión, color, sección o tipo de empalme.</p>`;
    }

    if (estadoSim.selected.kind === 'CROSSING') {
        const isSpl = estadoSim.selected.spliced;
        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">Intersección de Conductores</strong>
                <p class="sim-empty-hint">
                    Estado actual: <b>${isSpl ? 'EMPALME (Conectados)' : 'CRUCE SIN TOCARSE (Aislados)'}</b>
                </p>
                <button type="button" class="corp-btn primary-action" style="padding: 9px; font-size: 0.78rem;" onclick="alternarEmpalmeSeleccionado()">
                    <i class="fa-solid fa-circle-nodes"></i> ${isSpl ? 'Convertir en Cruce sin tocarse' : 'Convertir en Empalme'}
                </button>
            </div>`;
    }

    if (estadoSim.selected.kind === 'WIRE') {
        const w = estadoSim.wires.find(wire => wire.id === estadoSim.selected.id);
        if (!w) return '';

        const tramosEmpalmados = obtenerTramosEmpalmados(w.id);
        const cantEmpalme = tramosEmpalmados.length;
        const seccionObj = SECCIONES_CABLE.find(s => s.val === (w.section || '1.5')) || SECCIONES_CABLE[0];

        const coloresBase = [
            { k: 'AUTO', col: '#64748b', txt: 'A',  title: 'Automático' },
            { k: 'L1',   col: '#ef4444', txt: 'L1', title: 'Fase L1 / Positivo +' },
            { k: 'L2',   col: '#f59e0b', txt: 'L2', title: 'Fase L2' },
            { k: 'L3',   col: '#8b5cf6', txt: 'L3', title: 'Fase L3' },
            { k: 'N',    col: '#3b82f6', txt: 'N',  title: 'Neutro N / Negativo -' },
            { k: 'PE',   col: '#22c55e', txt: 'PE', title: 'Tierra PE' },
            { k: 'CTRL', col: '#f97316', txt: 'M',  title: 'Mando / Retorno' }
        ];

        const swatchesFijos = coloresBase.map(s => `
            <button type="button" class="sim-swatch-btn ${(w.wireType || 'AUTO') === s.k ? 'active' : ''}"
                    style="background:${s.col};" title="${s.title}"
                    onclick="aplicarColorWire('${w.id}', '${s.k}')">${s.txt}</button>
        `).join('');

        const swatchesOpcionales = ['CUSTOM1', 'CUSTOM2'].map((slot, idx) => {
            const hex = estadoSim.customWireColors[slot];
            const activo = w.wireType === slot;
            const enBlanco = !hex;
            return `
                <button type="button"
                        class="sim-swatch-btn ${enBlanco ? 'is-blank' : ''} ${activo ? 'active' : ''}"
                        style="${enBlanco ? '' : `background:${hex};`}"
                        title="${enBlanco ? `Color opcional ${idx + 1} (tocar para configurar)` : `Color opcional ${idx + 1} (${hex})`}"
                        onclick="aplicarColorWire('${w.id}', '${slot}')">
                    ${enBlanco ? '+' : `O${idx + 1}`}
                </button>
            `;
        }).join('');

        const slotEdit = estadoSim.editingCustomSlot;
        const hexEditActual = slotEdit ? (estadoSim.customWireColors[slotEdit] || '#78350f') : '#78350f';
        const tonosSugeridos = [
            { hex: '#78350f', nombre: 'Marrón' },
            { hex: '#1e293b', nombre: 'Negro' },
            { hex: '#06b6d4', nombre: 'Celeste' },
            { hex: '#f8fafc', nombre: 'Blanco' },
            { hex: '#ec4899', nombre: 'Rosa' },
            { hex: '#eab308', nombre: 'Amarillo' },
            { hex: '#991b1b', nombre: 'Bordó' },
            { hex: '#6b7280', nombre: 'Gris' }
        ];

        const panelConfigCustomHtml = slotEdit ? `
            <div class="sim-custom-color-panel">
                <div class="sim-custom-color-head">
                    <span>Configurar ${slotEdit === 'CUSTOM1' ? 'Opcional 1' : 'Opcional 2'}</span>
                    <button type="button" class="sim-mini-link" onclick="cerrarEditorColorOpcional()">Listo</button>
                </div>
                <div class="sim-custom-presets">
                    ${tonosSugeridos.map(t => `
                        <button type="button" class="sim-preset-dot ${hexEditActual.toLowerCase() === t.hex ? 'active' : ''}"
                                style="background:${t.hex};" title="${t.nombre}"
                                onclick="configurarColorOpcionalWire('${slotEdit}', '${t.hex}')"></button>
                    `).join('')}
                </div>
                <div class="sim-custom-picker-row">
                    <label class="sim-color-wheel-btn">
                        <input type="color" value="${hexEditActual}"
                               onchange="configurarColorOpcionalWire('${slotEdit}', this.value)">
                        <i class="fa-solid fa-eye-dropper"></i> Otro tono
                    </label>
                    <button type="button" class="sim-mini-link danger" onclick="configurarColorOpcionalWire('${slotEdit}', '')">
                        Dejar en blanco
                    </button>
                </div>
            </div>
        ` : '';

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">Conductor / Tramo Seleccionado</strong>
                <div>
                    <label>Referencia / Identificación del Cable (ej. L1, +24V, A1)</label>
                    <input type="text" class="corp-input" value="${escaparHtml(w.label || '')}" placeholder="Sin etiqueta"
                           oninput="editarPropWire('${w.id}', 'label', this.value.toUpperCase())">
                </div>
                <div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px;">
                        <label style="margin:0;">Color / Función del Conductor</label>
                        <button type="button" class="sim-mini-link" onclick="alternarEditorColorOpcional()">
                            <i class="fa-solid fa-palette"></i> Opcionales
                        </button>
                    </div>
                    <div class="sim-color-swatches">
                        ${swatchesFijos}
                        ${swatchesOpcionales}
                    </div>
                    ${panelConfigCustomHtml}
                    <div class="sim-splice-scope-row">
                        <button type="button"
                                class="sim-scope-btn ${!estadoSim.pintarCableEmpalmado ? 'active' : ''}"
                                onclick="setModoPintadoEmpalme(false)">
                            Solo este tramo
                        </button>
                        <button type="button"
                                class="sim-scope-btn ${estadoSim.pintarCableEmpalmado ? 'active' : ''}"
                                onclick="setModoPintadoEmpalme(true)">
                            <i class="fa-solid fa-code-merge"></i> Cable empalmado${cantEmpalme > 1 ? ` (${cantEmpalme})` : ''}
                        </button>
                    </div>
                </div>
                <div>
                    <label>Sección Nominal (mm²)</label>
                    <details id="detWireSection" class="corp-custom-select sim-custom-select">
                        <summary class="corp-input sim-select-summary">
                            <span>${seccionObj.label}</span>
                            <i class="fa-solid fa-chevron-down sim-select-arrow"></i>
                        </summary>
                        <div class="corp-select-list sim-select-options">
                            ${SECCIONES_CABLE.map(sec => `
                                <button type="button"
                                        class="sim-select-opt ${(w.section || '1.5') === sec.val ? 'active' : ''}"
                                        onclick="seleccionarSeccionWire('${w.id}', '${sec.val}')">
                                    <span>${sec.label}</span>
                                    ${(w.section || '1.5') === sec.val ? '<i class="fa-solid fa-check"></i>' : ''}
                                </button>
                            `).join('')}
                        </div>
                    </details>
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-top: 4px;">
                    <button type="button" class="corp-btn" style="padding: 8px; font-size: 0.76rem;" onclick="dividirCableSeleccionado()">
                        <i class="fa-solid fa-scissors"></i> Dividir Tramo
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px; font-size: 0.76rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>`;
    }

    if (typeof IEC_CATALOGO === 'undefined') return '';
    const comp = estadoSim.components.find(c => c.id === estadoSim.selected.id);
    if (!comp) return '';
    const def = IEC_CATALOGO[comp.type];

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: BOBINA CONTACTOR / RELÉ (IEC 60947-4-1 / 60947-5-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'BOBINA_KM') {
        const tab = estadoSim.bobinaAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const coilRole = comp.coilRole || 'CONTACTOR';
        const coilTech = comp.coilTech || 'STD_ACDC';
        const coilType = comp.coilCurrentType || 'AC';
        const coilV = Number(comp.coilVoltage ?? 220);
        const coilVAlt = Number(comp.coilVoltageAlt ?? 110);
        const coilFreq = comp.coilFrequency || '50/60';
        const coilTerminals = comp.coilTerminals || '2_BORNES';

        const pickupPct = Number(comp.pickupPct ?? 80);
        const dropoutPct = Number(comp.dropoutPct ?? 35);
        const pullInMs = Number(comp.pullInMs ?? 40);
        const holdingVaW = Number(comp.holdingVaW ?? 7.5);
        const suppressor = comp.suppressorType || 'NINGUNO';
        const faultMode = comp.coilFaultMode || 'OK';
        const syncContactor = comp.syncWithContactor !== false;

        const mapTechShort = {
            STD_ACDC: 'Estándar',
            LOW_CONS: 'Bajo Cons.',
            ELEC_WIDE: 'Electrónica',
            LATCHING: 'Biestable'
        };

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-magnet"></i> ${def.nombre} (IEC 60947)
                </strong>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${coilRole === 'RELE_AUX' ? 'Relé KA' : 'Contactor KM'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KM1, KM2, KA1)</label>
                        <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Función del Órgano de Mando</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilRole === 'CONTACTOR' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilRole', 'CONTACTOR'); actualizarInspector();">
                                Contactor (KM)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilRole === 'RELE_AUX' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilRole', 'RELE_AUX'); actualizarInspector();">
                                Relé Auxiliar (KA)
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KM1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar tensión y tipo en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'AC_220')">220V AC • Estándar</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'DC_24')">24V DC • Rueda Libre</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'AC_24')">24V AC • Red RC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetBobina('${comp.id}', 'ACDC_110')">110V AC/DC • Varistor</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'ALIM' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('ALIM')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Alimentación (Uc)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilV}V ${coilType === 'AC_DC' ? 'AC/DC' : coilType} • ${coilTerminals === '3_BORNES' ? 'A1-A2-A3' : 'A1-A2'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'ALIM' ? `
                    <div class="sim-acc-body">
                        <label>Tipo de Corriente de Bobina</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${coilType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Nominal Principal (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${coilV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Bornes de Conexión (Editex Fig. 5.40)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilTerminals === '2_BORNES' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilTerminals', '2_BORNES'); normalizarEmpalmesCables(); actualizarInspector();">
                                2 Bornes (A1-A2)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilTerminals === '3_BORNES' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilTerminals', '3_BORNES'); normalizarEmpalmesCables(); actualizarInspector();">
                                3 Bornes (A1-A2-A3)
                            </button>
                        </div>

                        ${coilTerminals === '3_BORNES' ? `
                        <div class="sim-aux-summary">
                            <b>Bitensión:</b> A1-A2 = <b>${coilVAlt}V</b> | A1-A3 = <b>${coilV}V</b>. Usá solo dos bornes.
                        </div>
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:4px;">
                            <label style="margin:0;">Tensión borne A2 (V)</label>
                            <input type="number" min="12" max="400" step="1" class="corp-input" style="width:84px; padding:5px 8px;"
                                   value="${coilVAlt}"
                                   onchange="editarPropComp('${comp.id}', 'coilVoltageAlt', Math.max(12, parseInt(this.value, 10) || 110)); actualizarInspector();">
                        </div>` : ''}

                        ${coilType !== 'DC' ? `
                        <label style="margin-top:4px;">Frecuencia de Red</label>
                        <div class="sim-pill-row">
                            ${['50/60', '50', '60'].map(f => `
                                <button type="button" class="sim-volt-btn ${coilFreq === f ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilFrequency', '${f}'); actualizarInspector();">
                                    ${f} Hz
                                </button>
                            `).join('')}
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MAG' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('MAG')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-sliders"></i> 3. Circuito Magnético</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${mapTechShort[coilTech]} • ${pullInMs}ms</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MAG' ? `
                    <div class="sim-acc-body">
                        <label>Tecnología del Circuito Magnético</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'coilTech', this.value); actualizarInspector();">
                            <option value="STD_ACDC"  ${coilTech === 'STD_ACDC'  ? 'selected' : ''}>Electromagnética Estándar</option>
                            <option value="LOW_CONS"  ${coilTech === 'LOW_CONS'  ? 'selected' : ''}>Bajo Consumo DC (Interfaz PLC)</option>
                            <option value="ELEC_WIDE" ${coilTech === 'ELEC_WIDE' ? 'selected' : ''}>Electrónica Rango Amplio</option>
                            <option value="LATCHING"  ${coilTech === 'LATCHING'  ? 'selected' : ''}>Enganche Mecánico / Biestable</option>
                        </select>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Umbral Atracción (Cierre)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pickupPct', Math.max(65, ${pickupPct} - 5)); actualizarInspector();">-</button>
                                <strong>${pickupPct}% Uc</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pickupPct', Math.min(90, ${pickupPct} + 5)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Umbral Caída (Apertura)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'dropoutPct', Math.max(10, ${dropoutPct} - 5)); actualizarInspector();">-</button>
                                <strong>${dropoutPct}% Uc</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'dropoutPct', Math.min(65, ${dropoutPct} + 5)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Inercia Mecánica Cierre</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pullInMs', Math.max(15, ${pullInMs} - 10)); actualizarInspector();">-</button>
                                <strong>${pullInMs} ms</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'pullInMs', Math.min(120, ${pullInMs} + 10)); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-motor-kpi-grid" style="margin-top:4px;">
                            <div class="sim-motor-kpi-item">
                                <span>Tensión Mín. Cierre</span>
                                <strong>${Math.round(coilV * pickupPct / 100)} V</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Consumo Mantenim.</span>
                                <strong>${holdingVaW} ${coilType === 'DC' ? 'W' : 'VA'}</strong>
                            </div>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'PROT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionBobina('PROT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-shield-halved"></i> 4. Supresor y Diagnóstico</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${suppressor === 'NINGUNO' ? 'Sin supresor' : suppressor} • ${faultMode === 'OK' ? 'OK' : 'FALLA'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'PROT' ? `
                    <div class="sim-acc-body">
                        <label>Módulo Antiparasitario / Supresor de Picos</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'suppressorType', this.value); actualizarInspector();">
                            <option value="NINGUNO"  ${suppressor === 'NINGUNO'  ? 'selected' : ''}>Ninguno (Sin módulo)</option>
                            <option value="DIODO"    ${suppressor === 'DIODO'    ? 'selected' : ''}>Diodo Rueda Libre (Solo DC)</option>
                            <option value="VARISTOR" ${suppressor === 'VARISTOR' ? 'selected' : ''}>Varistor MOV (AC / DC)</option>
                            <option value="RC"       ${suppressor === 'RC'       ? 'selected' : ''}>Circuito RC (Solo AC)</option>
                            <option value="ZENER"    ${suppressor === 'ZENER'    ? 'selected' : ''}>Diodo Zener Bidireccional</option>
                        </select>

                        <button type="button" class="sim-toggle-row ${syncContactor ? 'active' : ''}"
                                onclick="toggleOpcionBobina('${comp.id}', 'syncWithContactor')">
                            <span>Vincular tensión con Contactor ${comp.tag || 'KM'}</span>
                            <strong>${syncContactor ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Simulación de Estado / Falla de Bobina</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${faultMode === 'OK' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'OK'); actualizarInspector();">
                                Operativa
                            </button>
                            <button type="button" class="sim-volt-btn ${faultMode === 'OPEN' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'OPEN'); actualizarInspector();">
                                Cortada (Abierta)
                            </button>
                            <button type="button" class="sim-volt-btn ${faultMode === 'SHORT' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilFaultMode', 'SHORT'); actualizarInspector();">
                                Cortocircuito
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: TEMPORIZADORES (TON, TOF, MULTIFUNCIÓN, Y-Δ)
    // ----------------------------------------------------------------------
    if (esComponenteTimer(comp)) {
        const tab = estadoSim.timerAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const modo = comp.timerMode || (comp.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
        const tech = comp.timerTech || 'ELECTRONICO';
        const scale = comp.timeScale || '0.1_30S';
        const resetBeh = comp.resetBehavior || 'INSTANT';

        const segOn = Number(((comp.delayMs ?? 3000) / 1000).toFixed(1));
        const segOff = Number(((comp.offDelayMs ?? 3000) / 1000).toFixed(1));
        const transMs = Number(comp.transitionMs ?? 50);

        const coilType = comp.coilCurrentType || 'AC';
        const coilV = Number(comp.coilVoltage ?? 220);
        const contactCfg = comp.timerContactConfig || '1NA_1NC';
        const auxMaxV = Number(comp.auxVoltageMax ?? 250);
        const showPins = Boolean(comp.showTimerPins);

        const mapEscalas = {
            '0.1_3S':  { lbl: '0,1 s – 3 s',   min: 0.1, max: 3,   step: 0.1 },
            '0.1_30S': { lbl: '0,1 s – 30 s',  min: 0.1, max: 30,  step: 0.5 },
            '1_60S':   { lbl: '1 s – 60 s',    min: 1,   max: 60,  step: 1   },
            '10_180S': { lbl: '10 s – 180 s',  min: 10,  max: 180, step: 5   },
            '1_60M':   { lbl: '1 min – 60 min (60s–3600s)', min: 60, max: 3600, step: 60 }
        };
        const escObj = mapEscalas[scale] || mapEscalas['0.1_30S'];

        const modosLista = [
            { val: 'TON',        lbl: 'TON • Retardo Conexión',    desc: 'Retarda el cierre tras energizar A1-A2 (al trabajo).' },
            { val: 'TOF',        lbl: 'TOF • Retardo Desconexión', desc: 'Cierra al instante y retarda apertura al cortar (al reposo).' },
            { val: 'TON_TOF',    lbl: 'TON+TOF • Doble Función',   desc: 'Retardo independiente a la conexión y desconexión.' },
            { val: 'TP',         lbl: 'TP • Impulso / Paso',       desc: 'Genera un pulso único de duración T al recibir tensión.' },
            { val: 'FLASH',      lbl: 'INT • Intermitente Cíclico',desc: 'Oscila continuamente entre ON y OFF mientras esté alimentado.' },
            { val: 'STAR_DELTA', lbl: 'Y-Δ • Estrella-Triángulo',  desc: 'Secuencia Y-Δ con tiempo muerto de transición (30-100ms).' }
        ];
        const modoObj = modosLista.find(m => m.val === modo) || modosLista[0];

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-clock-rotate-left"></i> ${def.nombre}
                </strong>

                ${estadoSim.simulating ? `
                <button type="button" class="corp-btn" style="padding: 7px; font-size: 0.75rem;"
                        onclick="resetearTimerEnVivo('${comp.id}')">
                    <i class="fa-solid fa-rotate-left"></i> Reiniciar Contador (${comp.tag})
                </button>` : ''}

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Tecnología</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'KT1'} • ${tech === 'NEUMATICO' ? 'Neumático' : (tech === 'TERMICO' ? 'Térmico' : 'Electrónico')}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KT1, KT2)</label>
                        <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Tecnología Constructiva (Telesquemario)</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${tech === 'ELECTRONICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'ELECTRONICO'); actualizarInspector();">
                                Electrónico
                            </button>
                            <button type="button" class="sim-volt-btn ${tech === 'NEUMATICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'NEUMATICO'); actualizarInspector();">
                                Neumático
                            </button>
                            <button type="button" class="sim-volt-btn ${tech === 'TERMICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerTech', 'TERMICO'); actualizarInspector();">
                                Térmico
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KT1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar modo y tiempo en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'TON_3S')">TON 3s • 220V AC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'TOF_5S')">TOF 5s • 220V AC</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'YD_4S')">Y-Δ 4s • 50ms</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetTimer('${comp.id}', 'FLASH_1S')">Intermitente 1s/1s</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MODO' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('MODO')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-wave-square"></i> 2. Función / Modo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${modo} • ${resetBeh === 'ACCUM' ? 'Acumulativo' : 'Reset Inst.'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MODO' ? `
                    <div class="sim-acc-body">
                        <label>Selector Multifunción de Temporización</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="editarPropComp('${comp.id}', 'timerMode', this.value); normalizarEmpalmesCables(); actualizarInspector();">
                            ${modosLista.map(m => `<option value="${m.val}" ${modo === m.val ? 'selected' : ''}>${m.lbl}</option>`).join('')}
                        </select>

                        <div class="sim-aux-summary">${modoObj.desc}</div>

                        <label style="margin-top:4px;">Comportamiento al Desenergizar (Reset)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${resetBeh === 'INSTANT' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetBehavior', 'INSTANT'); actualizarInspector();">
                                Reset Instantáneo
                            </button>
                            <button type="button" class="sim-volt-btn ${resetBeh === 'ACCUM' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetBehavior', 'ACCUM'); actualizarInspector();">
                                Acumulativo
                            </button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'TIEMPO' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('TIEMPO')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-stopwatch"></i> 3. Tiempos y Gama</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${modo === 'TOF' ? `${segOff}s` : `${segOn}s`}${modo === 'TON_TOF' || modo === 'FLASH' ? ` / ${segOff}s` : ''}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'TIEMPO' ? `
                    <div class="sim-acc-body">
                        <label>Gama / Escala del Dial (Telesquemario)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="cambiarEscalaTimer('${comp.id}', this.value)">
                            ${Object.entries(mapEscalas).map(([k, v]) => `<option value="${k}" ${scale === k ? 'selected' : ''}>${v.lbl}</option>`).join('')}
                        </select>

                        ${modo !== 'TOF' ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>${modo === 'STAR_DELTA' ? 'Tiempo Estrella (T1)' : (modo === 'FLASH' ? 'Tiempo ON (T1)' : 'Tiempo Ajuste (T1)')}</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'delayMs', ${Math.max(escObj.min, segOn - escObj.step)})">-</button>
                                <strong>${segOn}s</strong>
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'delayMs', ${Math.min(escObj.max, segOn + escObj.step)})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${escObj.min}" max="${escObj.max}" step="${escObj.step}" value="${segOn}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarTiempoTimer('${comp.id}', 'delayMs', parseFloat(this.value))"
                               onchange="actualizarInspector()">` : ''}

                        ${(modo === 'TOF' || modo === 'TON_TOF' || modo === 'FLASH') ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>${modo === 'FLASH' ? 'Tiempo OFF (T2)' : 'Retardo Desconexión (T2)'}</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'offDelayMs', ${Math.max(escObj.min, segOff - escObj.step)})">-</button>
                                <strong>${segOff}s</strong>
                                <button type="button" onclick="ajustarTiempoTimer('${comp.id}', 'offDelayMs', ${Math.min(escObj.max, segOff + escObj.step)})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${escObj.min}" max="${escObj.max}" step="${escObj.step}" value="${segOff}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarTiempoTimer('${comp.id}', 'offDelayMs', parseFloat(this.value))"
                               onchange="actualizarInspector()">` : ''}

                        ${modo === 'STAR_DELTA' ? `
                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Tiempo Muerto Transición (Y→Δ)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'transitionMs', Math.max(30, ${transMs} - 10)); actualizarInspector();">-</button>
                                <strong>${transMs} ms</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'transitionMs', Math.min(200, ${transMs} + 10)); actualizarInspector();">+</button>
                            </div>
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'SALIDA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionTimer('SALIDA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-plug"></i> 4. Alimentación y Salida</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilType === 'AC_DC' ? '24-240V AC/DC' : `${coilV}V ${coilType}`}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'SALIDA' ? `
                    <div class="sim-acc-body">
                        <label>Alimentación de Bobina Temporizador</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${coilType === 'AC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC'); actualizarInspector();">
                                AC (~)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'DC'); actualizarInspector();">
                                DC (=)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'AC_DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC_DC'); actualizarInspector();">
                                24-240V Univ.
                            </button>
                        </div>

                        ${coilType !== 'AC_DC' ? `
                        <label style="margin-top:4px;">Tensión Nominal (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${coilV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>` : `
                        <div class="sim-aux-summary">
                            <b>Multitensión Universal:</b> Admite de 24V a 240V en CA o CC indistintamente.
                        </div>`}

                        ${modo !== 'STAR_DELTA' ? `
                        <label style="margin-top:4px;">Contactos de Salida del Temporizador</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${contactCfg === '1NA_1NC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerContactConfig', '1NA_1NC'); normalizarEmpalmesCables(); actualizarInspector();">
                                55-56 NC + 67-68 NA
                            </button>
                            <button type="button" class="sim-volt-btn ${contactCfg === '1_CO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'timerContactConfig', '1_CO'); normalizarEmpalmesCables(); actualizarInspector();">
                                1 Conmutado (15-16/18)
                            </button>
                        </div>` : ''}

                        <label style="margin-top:4px;">Tensión Máxima en Contactos Salida</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${auxMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showPins ? 'active' : ''}"
                                onclick="toggleOpcionTimer('${comp.id}', 'showTimerPins')">
                            <span>Mostrar bornes de salida en el bloque</span>
                            <strong>${showPins ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: CONTACTOR DE FUERZA 3P (IEC 60947-4-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'CONTACTOR_3P') {
        const tab = estadoSim.contactorAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const pwrType = comp.powerCurrentType || 'AC';
        const pwrMaxV = comp.powerVoltageMax ?? 400;
        const ratedI = comp.ratedCurrent ?? 18;
        const utilCat = comp.utilCategory || 'AC-3';

        const coilType = comp.coilCurrentType || 'AC';
        const coilV = comp.coilVoltage ?? 220;
        const hasCoil = Boolean(comp.hasCoilPins);

        const maxAux = Number(comp.maxAuxContacts ?? 6);
        const auxNA = Number(comp.auxNA ?? 1);
        const auxNC = Number(comp.auxNC ?? 1);
        const auxTotal = auxNA + auxNC;
        const auxType = comp.auxCurrentType || 'AC_DC';
        const auxMaxV = comp.auxVoltageMax ?? 250;
        const showAux = Boolean(comp.showAuxPins);

        const calibres = [9, 12, 18, 25, 32, 40, 50, 65, 80, 95];
        const categorias = [
            { val: 'AC-3', lbl: 'AC-3 (Motores Jaula)' },
            { val: 'AC-1', lbl: 'AC-1 (Resistivo)' },
            { val: 'AC-4', lbl: 'AC-4 (Servicio Pesado)' },
            { val: 'DC-1', lbl: 'DC-1 (Resistivo CC)' },
            { val: 'DC-3', lbl: 'DC-3 (Motores CC)' }
        ];

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-microchip"></i> ${def.nombre} (IEC 60947-4-1)
                </strong>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. KM1, KM2)</label>
                        <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'KM'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar detalles técnicos en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_220AC')">220V AC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_24DC')">24V DC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC3_24AC')">24V AC (1NA+1NC)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetContactor('${comp.id}', 'AC1_220AC')">AC-1 25A (2NA)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'FUERZA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('FUERZA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Circuito de Fuerza</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${pwrType === 'AC_DC' ? 'AC/DC' : pwrType} • ${ratedI}A • ${pwrMaxV}V</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'FUERZA' ? `
                    <div class="sim-acc-body">
                        <label>Corriente Admitida en Polos (1-2 / 3-4 / 5-6)</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${pwrType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima de Fuerza (Ue)</label>
                        <div class="sim-volt-grid">
                            ${[220, 380, 440, 500, 690, 1000].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(pwrMaxV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <div style="display:grid; grid-template-columns: 1fr 1.25fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Corriente (Ie)</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'ratedCurrent', parseInt(this.value, 10)); actualizarInspector();">
                                    ${calibres.map(a => `<option value="${a}" ${Number(ratedI) === a ? 'selected' : ''}>${a} A</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Categoría Empleo</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'utilCategory', this.value); actualizarInspector();">
                                    ${categorias.map(cat => `<option value="${cat.val}" ${utilCat === cat.val ? 'selected' : ''}>${cat.lbl}</option>`).join('')}
                                </select>
                            </div>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'BOBINA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('BOBINA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-magnet"></i> 3. Bobina (A1-A2)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${coilV}V ${coilType}${hasCoil ? ' • Integrada' : ''}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'BOBINA' ? `
                    <div class="sim-acc-body">
                        <label>Tipo de Alimentación de Bobina</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${coilType === 'AC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'AC'); actualizarInspector();">
                                AC (Alterna ~)
                            </button>
                            <button type="button" class="sim-volt-btn ${coilType === 'DC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'coilCurrentType', 'DC'); actualizarInspector();">
                                DC (Continua =)
                            </button>
                        </div>

                        <label style="margin-top:4px;">Tensión Nominal de Bobina (Uc)</label>
                        <div class="sim-volt-grid">
                            ${[12, 24, 48, 110, 220, 380].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(coilV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'coilVoltage', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${hasCoil ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'hasCoilPins')">
                            <span>Bornes A1-A2 integrados en este bloque</span>
                            <strong>${hasCoil ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AUX' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionContactor('AUX')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-puzzle-piece"></i> 4. Auxiliares</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${auxNA}NA + ${auxNC}NC (Máx ${maxAux})</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AUX' ? `
                    <div class="sim-acc-body">
                        <label>Límite Máximo Acoplable (Base + Bloques LADN)</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[2, 4, 6, 8].map(m => `
                                <button type="button" class="sim-volt-btn ${maxAux === m ? 'active' : ''}"
                                        onclick="cambiarTopeAuxiliaresContactor('${comp.id}', ${m})">
                                    Máx ${m}
                                </button>
                            `).join('')}
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Contactos NA (Cierre)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NA', -1)">-</button>
                                <strong>${auxNA}</strong>
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NA', 1)">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Contactos NC (Apertura)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NC', -1)">-</button>
                                <strong>${auxNC}</strong>
                                <button type="button" onclick="ajustarAuxiliarContactor('${comp.id}', 'NC', 1)">+</button>
                            </div>
                        </div>

                        <div class="sim-aux-summary">
                            Acoplados: <b>${auxTotal} / ${maxAux} máx.</b> (${auxNA} NA + ${auxNC} NC)
                        </div>

                        <label style="margin-top:4px;">Corriente Admitida en Auxiliares</label>
                        <div class="sim-pill-row">
                            ${['AC_DC', 'AC', 'DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${auxType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : `Solo ${t}`}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima en Auxiliares</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${Number(auxMaxV) === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showAux ? 'active' : ''}"
                                onclick="toggleOpcionContactor('${comp.id}', 'showAuxPins')">
                            <span>Mostrar bornes auxiliares en el contactor</span>
                            <strong>${showAux ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: RELÉ TÉRMICO 3P (IEC 60947-4-1)
    // ----------------------------------------------------------------------
    if (comp.type === 'RELE_TERMICO_3P') {
        const tab = estadoSim.releTermicoAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);
        const tripped = comp.closed === false;

        const relayTech = comp.relayTech || 'BIMETAL_DIF';
        const rMin = Number(comp.rangeMin ?? 9);
        const rMax = Number(comp.rangeMax ?? 13);
        const ir = Number(comp.settingIr ?? 12);
        const iLoad = Number(comp.simLoadCurrent ?? 10.5);
        const tripClass = comp.tripClass || '10A';
        const phaseLoss = comp.phaseLossSens !== false;
        const resetMode = comp.resetMode || 'MANUAL';
        const autoResetSec = Number(comp.autoResetSec ?? 5);

        const pwrType = comp.powerCurrentType || 'AC';
        const pwrMaxV = Number(comp.powerVoltageMax ?? 690);

        const auxConfig = comp.auxConfig || 'NC_NA';
        const auxType = comp.auxCurrentType || 'AC_DC';
        const auxMaxV = Number(comp.auxVoltageMax ?? 250);
        const showAux = Boolean(comp.showAuxPins);

        const rangosComerciales = [
            { min: 1.0,  max: 1.6  },
            { min: 1.6,  max: 2.5  },
            { min: 2.5,  max: 4.0  },
            { min: 4.0,  max: 6.0  },
            { min: 5.5,  max: 8.0  },
            { min: 7.0,  max: 10.0 },
            { min: 9.0,  max: 13.0 },
            { min: 12.0, max: 18.0 },
            { min: 17.0, max: 25.0 },
            { min: 23.0, max: 32.0 },
            { min: 30.0, max: 40.0 },
            { min: 37.0, max: 50.0 },
            { min: 48.0, max: 65.0 },
            { min: 63.0, max: 80.0 }
        ];

        const clasesIEC = [
            { val: '10A', lbl: 'Cl. 10A', desc: 'Estándar (2-10s)' },
            { val: '10',  lbl: 'Cl. 10',  desc: 'Rápida (4-10s)' },
            { val: '20',  lbl: 'Cl. 20',  desc: 'Semi-pesada (6-20s)' },
            { val: '30',  lbl: 'Cl. 30',  desc: 'Pesada (9-30s)' }
        ];

        const ratioCarga = (iLoad / Math.max(0.1, ir)).toFixed(2);
        const esSobrecarga = iLoad > ir * 1.05;

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-temperature-half"></i> ${def.nombre} (IEC 60947-4-1)
                </strong>

                <button type="button" class="corp-btn ${tripped ? 'primary-action' : 'danger-btn'}"
                        style="padding: 8px; font-size: 0.76rem; font-weight: 700;"
                        onclick="dispararORearmarReleManual('${comp.id}')">
                    <i class="fa-solid ${tripped ? 'fa-rotate-left' : 'fa-bolt'}"></i>
                    ${tripped ? `REARMAR RELÉ ${comp.tag} (Estado: DISPARADO)` : `TEST / DISPARO MANUAL (${comp.tag})`}
                </button>

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador / Vinculación (ej. F1, F2)</label>
                        <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <label style="margin-top:4px;">Tecnología del Relé Térmico</label>
                        <div class="sim-pill-row">
                            <button type="button" class="sim-volt-btn ${relayTech === 'BIMETAL_DIF' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'BIMETAL_DIF'); editarPropComp('${comp.id}', 'phaseLossSens', true); actualizarInspector();">
                                Diferencial
                            </button>
                            <button type="button" class="sim-volt-btn ${relayTech === 'BIMETAL_STD' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'BIMETAL_STD'); editarPropComp('${comp.id}', 'phaseLossSens', false); actualizarInspector();">
                                Bimetálico
                            </button>
                            <button type="button" class="sim-volt-btn ${relayTech === 'ELECTRONICO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'relayTech', 'ELECTRONICO'); actualizarInspector();">
                                Electrónico
                            </button>
                        </div>

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'F1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar detalles técnicos en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar)</label>
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'M55_10A')">9-13A • Cl.10A (Man)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'M75_10A')">12-18A • Cl.10A (Man)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'PES_CL20')">17-25A • Cl.20 (Pesado)</button>
                            <button type="button" class="sim-volt-btn" onclick="aplicarPresetReleTermico('${comp.id}', 'AUTO_CL10')">4-6A • Cl.10 (Auto)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AJUSTE' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('AJUSTE')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-sliders"></i> 2. Ajuste Térmico (Ir)</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">Ir:${ir}A • Cl.${tripClass} • ${resetMode === 'AUTO' ? 'Auto' : 'Man'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AJUSTE' ? `
                    <div class="sim-acc-body">
                        <label>Rango de Calibre del Relé (A)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="const [mn, mx] = this.value.split('-'); cambiarRangoReleTermico('${comp.id}', mn, mx);">
                            ${rangosComerciales.map(r => {
                                const key = `${r.min}-${r.max}`;
                                const sel = (Number(rMin) === r.min && Number(rMax) === r.max);
                                return `<option value="${key}" ${sel ? 'selected' : ''}>${r.min} A – ${r.max} A</option>`;
                            }).join('')}
                        </select>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Dial Corriente (Ir): <b>${ir} A</b></span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarCorrienteIrRele('${comp.id}', ${ir - 0.5})">-</button>
                                <strong>${ir}A</strong>
                                <button type="button" onclick="ajustarCorrienteIrRele('${comp.id}', ${ir + 0.5})">+</button>
                            </div>
                        </div>
                        <input type="range" min="${rMin}" max="${rMax}" step="0.1" value="${ir}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarCorrienteIrRele('${comp.id}', parseFloat(this.value))"
                               onchange="actualizarInspector()">

                        <label style="margin-top:4px;">Clase de Disparo (Curva IEC 60947-4-1)</label>
                        <div class="sim-preset-grid">
                            ${clasesIEC.map(cl => `
                                <button type="button" class="sim-volt-btn ${tripClass === cl.val ? 'active' : ''}"
                                        title="${cl.desc}"
                                        onclick="editarPropComp('${comp.id}', 'tripClass', '${cl.val}'); actualizarInspector();">
                                    ${cl.lbl}
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${phaseLoss ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'phaseLossSens')">
                            <span>Sensibilidad a falta / desequilibrio de fase</span>
                            <strong>${phaseLoss ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Modo de Rearme (RESET)</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${resetMode === 'MANUAL' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetMode', 'MANUAL'); actualizarInspector();">
                                Manual (H / M)
                            </button>
                            <button type="button" class="sim-volt-btn ${resetMode === 'AUTO' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'resetMode', 'AUTO'); actualizarInspector();">
                                Automático (A)
                            </button>
                        </div>
                        ${resetMode === 'AUTO' ? `
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; margin-top:4px;">
                            <label style="margin:0;">Tiempo enfriamiento auto (s)</label>
                            <input type="number" min="1" max="60" step="1" class="corp-input" style="width:74px; padding:5px 8px;"
                                   value="${autoResetSec}"
                                   onchange="editarPropComp('${comp.id}', 'autoResetSec', Math.max(1, parseInt(this.value, 10) || 5)); actualizarInspector();">
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'FUERZA' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('FUERZA')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 3. Circuito de Fuerza</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${pwrType === 'AC_DC' ? 'AC/DC' : pwrType} • Carga ${iLoad}A (${ratioCarga}×Ir)</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'FUERZA' ? `
                    <div class="sim-acc-body">
                        <label>Corriente Admitida en Polos (1-2 / 3-4 / 5-6)</label>
                        <div class="sim-pill-row">
                            ${['AC', 'DC', 'AC_DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${pwrType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : t}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima de Aislamiento (Ue)</label>
                        <div class="sim-volt-grid">
                            ${[220, 380, 440, 500, 690, 1000].map(v => `
                                <button type="button" class="sim-volt-btn ${pwrMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'powerVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Corriente Real del Motor en Simulación</label>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <input type="number" min="0" max="500" step="0.1" class="corp-input"
                                   value="${iLoad}"
                                   oninput="editarPropComp('${comp.id}', 'simLoadCurrent', parseFloat(this.value) || 0)"
                                   onchange="actualizarInspector()">
                            <span style="font-size:0.78rem; font-weight:700; color:${esSobrecarga ? 'var(--error-red)' : 'var(--success-green)'}; white-space:nowrap;">
                                A (${ratioCarga}×Ir)
                            </span>
                        </div>
                        <div class="sim-preset-grid" style="margin-top:4px;">
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 0.85)">Normal (0.85×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 1.0)">Nominal (1.0×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 1.35)">Sobrecarga (1.35×Ir)</button>
                            <button type="button" class="sim-volt-btn" onclick="setCargaSimuladaRele('${comp.id}', 3.0)">Rotor Bloq. (3×Ir)</button>
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'AUX' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionReleTermico('AUX')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-puzzle-piece"></i> 4. Auxiliares</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${auxConfig === 'ONLY_NC' ? '95-96 NC' : '95-96 NC + 97-98 NA'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'AUX' ? `
                    <div class="sim-acc-body">
                        <label>Contactos de Mando y Señalización</label>
                        <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                            <button type="button" class="sim-volt-btn ${auxConfig === 'NC_NA' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'auxConfig', 'NC_NA'); normalizarEmpalmesCables(); actualizarInspector();">
                                95-96 NC + 97-98 NA
                            </button>
                            <button type="button" class="sim-volt-btn ${auxConfig === 'ONLY_NC' ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'auxConfig', 'ONLY_NC'); normalizarEmpalmesCables(); actualizarInspector();">
                                Solo 95-96 NC
                            </button>
                        </div>

                        <div class="sim-aux-summary">
                            <b>95-96 (NC):</b> Corta bobina KM al disparar.<br>
                            ${auxConfig !== 'ONLY_NC' ? '<b>97-98 (NA):</b> Enciende piloto de falla H2.' : 'Sin contacto de alarma 97-98.'}
                        </div>

                        <label style="margin-top:4px;">Corriente Admitida en Auxiliares</label>
                        <div class="sim-pill-row">
                            ${['AC_DC', 'AC', 'DC'].map(t => `
                                <button type="button" class="sim-volt-btn ${auxType === t ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxCurrentType', '${t}'); actualizarInspector();">
                                    ${t === 'AC_DC' ? 'AC/DC' : `Solo ${t}`}
                                </button>
                            `).join('')}
                        </div>

                        <label style="margin-top:4px;">Tensión Máxima en Auxiliares</label>
                        <div class="sim-volt-grid">
                            ${[24, 48, 110, 220, 250, 400].map(v => `
                                <button type="button" class="sim-volt-btn ${auxMaxV === v ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'auxVoltageMax', ${v}); actualizarInspector();">
                                    ${v}V
                                </button>
                            `).join('')}
                        </div>

                        <button type="button" class="sim-toggle-row ${showAux ? 'active' : ''}"
                                onclick="toggleOpcionReleTermico('${comp.id}', 'showAuxPins')">
                            <span>Mostrar bornes 95-96 / 97-98 en el bloque</span>
                            <strong>${showAux ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // ----------------------------------------------------------------------
    // PANEL ACORDEÓN: MOTORES ELÉCTRICOS (IEC 60034)
    // ----------------------------------------------------------------------
    if (comp.type === 'MOTOR_1F' || comp.type === 'MOTOR_3F' || comp.type === 'MOTOR_3F_6B') {
        const tab = estadoSim.motorAccordionTab;
        const showTag = comp.showTagOnCanvas !== false;
        const showDetails = Boolean(comp.showDetailsOnCanvas);

        const potObj = typeof obtenerEtiquetaPotenciaMotor === 'function'
            ? obtenerEtiquetaPotenciaMotor(comp.powerKw ?? def.defaultPowerKw)
            : { kw: 2.2, cv: '3', texto: '2.2kW (3CV)' };
        const tensObj = typeof obtenerTensionesMotor === 'function'
            ? obtenerTensionesMotor(comp)
            : { label: '380V', vLineNominal: 380 };
        const freq = Number(comp.frequency ?? 50);
        const poles = Number(comp.poles ?? (comp.type === 'MOTOR_1F' ? 2 : 4));
        const slipPct = Number(comp.slipPct ?? 3.5);
        const { rpmSync, rpmNominal } = typeof calcularRpmNominalMotor === 'function'
            ? calcularRpmNominalMotor(comp)
            : { rpmSync: 1500, rpmNominal: 1445 };

        const cosPhi = Number(comp.cosPhi ?? 0.84);
        const effClass = comp.efficiencyClass || 'IE3';
        const etaPct = typeof obtenerEficienciaIE === 'function' ? Math.round(obtenerEficienciaIE(effClass) * 100) : 89;
        const iNom = typeof calcularCorrienteNominalMotor === 'function' ? calcularCorrienteNominalMotor(comp) : 4.8;
        const startMult = Number(comp.startCurrentMult ?? 6.5);

        const terminalBridge = comp.terminalBridge || 'EXTERNO';
        const internalConn = comp.internalConn || 'Y';
        const startType1F = comp.startType1F || 'PSC';

        const dutyType = comp.dutyType || 'S1';
        const insClass = comp.insulationClass || 'F';
        const thermalSensor = comp.thermalSensor || 'NINGUNA';
        const hasProbePins = Boolean(comp.hasThermalProbePins);
        const mounting = comp.mounting || 'B3';
        const ipRating = comp.ipRating || 'IP55';
        const cooling = comp.cooling || 'IC411';
        const hasBrake = Boolean(comp.hasBrake);
        const loadPct = Number(comp.mechanicalLoadPct ?? 85);
        const syncThermal = comp.syncThermalRelay !== false;
        const probeTripped = Boolean(estadoSim.live && estadoSim.live.motorTrippedTags && estadoSim.live.motorTrippedTags.has(comp.id));

        const listaPotencias = typeof TABLA_POTENCIAS_MOTOR !== 'undefined'
            ? TABLA_POTENCIAS_MOTOR
            : [{ kw: 0.75, cv: '1' }, { kw: 1.5, cv: '2' }, { kw: 2.2, cv: '3' }, { kw: 4.0, cv: '5.5' }, { kw: 7.5, cv: '10' }];

        let presetsHtml = '';
        if (comp.type === 'MOTOR_3F') {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_075_4P')">0.75kW (1CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_22_4P')">2.2kW (3CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_55_4P')">5.5kW (7.5CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M3F_75_2P')">7.5kW (10CV) 2P</button>
            `;
        } else if (comp.type === 'MOTOR_3F_6B') {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_40_YD')">4kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_75_YD')">7.5kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_11_YD')">11kW • 380/660V</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M6B_22_220')">2.2kW • 220/380V</button>
            `;
        } else {
            presetsHtml = `
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_055_2P')">0.55kW (0.75CV) 2P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_11_4P')">1.1kW (1.5CV) 4P</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_15_2P')">1.5kW (2CV) CSIR</button>
                <button type="button" class="sim-volt-btn" onclick="aplicarPresetMotor('${comp.id}', 'M1F_22_2P')">2.2kW (3CV) CSR</button>
            `;
        }

        let selectorTensionMotorHtml = '';
        if (comp.type === 'MOTOR_3F_6B') {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Bitensión de Placa (Δ / Y)</label>
                <div class="sim-preset-grid">
                    ${['220/380', '230/400', '380/660', '400/690'].map(dv => `
                        <button type="button" class="sim-volt-btn ${(comp.dualVoltage || '380/660') === dv ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', '${dv}')">
                            ${dv}V (Δ/Y)
                        </button>
                    `).join('')}
                </div>
            `;
        } else if (comp.type === 'MOTOR_3F') {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Tensión Nominal de Línea (Un)</label>
                <div class="sim-volt-grid">
                    ${[220, 380, 400, 440, 480, 660].map(v => `
                        <button type="button" class="sim-volt-btn ${Number(comp.nominalVoltage ?? 380) === v ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', ${v})">
                            ${v}V
                        </button>
                    `).join('')}
                </div>
            `;
        } else {
            selectorTensionMotorHtml = `
                <label style="margin-top:4px;">Tensión Nominal Monofásica (Un)</label>
                <div class="sim-volt-grid">
                    ${[110, 120, 220, 230, 240].map(v => `
                        <button type="button" class="sim-volt-btn ${Number(comp.nominalVoltage ?? 220) === v ? 'active' : ''}"
                                onclick="cambiarTensionMotor('${comp.id}', ${v})">
                            ${v}V
                        </button>
                    `).join('')}
                </div>
            `;
        }

        let conexionadoBorneraHtml = '';
        if (comp.type === 'MOTOR_3F_6B') {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Puentes en Caja de Bornes (U1-V1-W1 / W2-U2-V2)</label>
                <div class="sim-pill-row">
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'EXTERNO' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'EXTERNO'); normalizarEmpalmesCables(); actualizarInspector();">
                        Externo Y-Δ
                    </button>
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'PUENTE_Y' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'PUENTE_Y'); normalizarEmpalmesCables(); actualizarInspector();">
                        Puente Y
                    </button>
                    <button type="button" class="sim-volt-btn ${terminalBridge === 'PUENTE_D' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'terminalBridge', 'PUENTE_D'); normalizarEmpalmesCables(); actualizarInspector();">
                        Puente Δ
                    </button>
                </div>
                <div class="sim-aux-summary">
                    ${terminalBridge === 'EXTERNO'
                        ? '<b>Sin puentes fijos:</b> Controlado por contactores de arranque Estrella-Triángulo.'
                        : (terminalBridge === 'PUENTE_Y'
                            ? '<b>Puente Estrella (Y):</b> Une W2-U2-V2 internamente (tensión alta de placa).'
                            : '<b>Puente Triángulo (Δ):</b> Une W2-U1, U2-V1 y V2-W1 (tensión baja de placa).')}
                </div>
            `;
        } else if (comp.type === 'MOTOR_3F') {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Conexionado Interno de Estator</label>
                <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                    <button type="button" class="sim-volt-btn ${internalConn === 'Y' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'internalConn', 'Y'); actualizarInspector();">
                        Estrella (Y)
                    </button>
                    <button type="button" class="sim-volt-btn ${internalConn === 'D' ? 'active' : ''}"
                            onclick="editarPropComp('${comp.id}', 'internalConn', 'D'); actualizarInspector();">
                        Triángulo (Δ)
                    </button>
                </div>
            `;
        } else {
            conexionadoBorneraHtml = `
                <label style="margin-top:4px;">Sistema de Arranque Monofásico</label>
                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                        onchange="editarPropComp('${comp.id}', 'startType1F', this.value); actualizarInspector();">
                    <option value="PSC"  ${startType1F === 'PSC'  ? 'selected' : ''}>PSC — Capacitor Permanente</option>
                    <option value="CSIR" ${startType1F === 'CSIR' ? 'selected' : ''}>CSIR — Capacitor Arranque + Centrífugo</option>
                    <option value="CSR"  ${startType1F === 'CSR'  ? 'selected' : ''}>CSR — Doble Capacitor (Arranque + Marcha)</option>
                    <option value="RSIR" ${startType1F === 'RSIR' ? 'selected' : ''}>RSIR — Fase Partida Resistiva</option>
                </select>
            `;
        }

        return `
            <div class="sim-prop-grid">
                <strong style="color: var(--ngc-neon); font-size: 0.82rem;">
                    <i class="fa-solid fa-gear"></i> ${def.nombre} (IEC 60034)
                </strong>

                ${thermalSensor !== 'NINGUNA' ? `
                <button type="button" class="corp-btn ${probeTripped ? 'primary-action' : 'danger-btn'}"
                        style="padding: 8px; font-size: 0.76rem; font-weight: 700;"
                        onclick="rearmarSondaMotor('${comp.id}')">
                    <i class="fa-solid ${probeTripped ? 'fa-rotate-left' : 'fa-temperature-arrow-up'}"></i>
                    ${probeTripped ? `REARMAR SONDA ${thermalSensor} (${comp.tag})` : `TEST / DISPARO SONDA ${thermalSensor} (${comp.tag})`}
                </button>` : ''}

                <div class="sim-acc-card ${tab === 'IDENT' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('IDENT')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-tag"></i> 1. Etiqueta y Lienzo</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${comp.tag || 'S/N'} • ${showDetails ? 'Con detalles' : 'Compacto'}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'IDENT' ? `
                    <div class="sim-acc-body">
                        <label>Designador del Motor (ej. M1, M2)</label>
                        <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">

                        <button type="button" class="sim-toggle-row ${showTag ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'showTagOnCanvas')">
                            <span>Mostrar nombre (${comp.tag || 'M1'}) en el lienzo</span>
                            <strong>${showTag ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <button type="button" class="sim-toggle-row ${showDetails ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'showDetailsOnCanvas')">
                            <span>Mostrar placa resumida en el lienzo</span>
                            <strong>${showDetails ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <label style="margin-top:4px;">Configuración Rápida (Estándar IEC)</label>
                        <div class="sim-preset-grid">
                            ${presetsHtml}
                        </div>
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'ELEC' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('ELEC')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-bolt"></i> 2. Placa Eléctrica</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${potObj.texto} • ${tensObj.label} • ${iNom}A</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'ELEC' ? `
                    <div class="sim-acc-body">
                        <label>Potencia Nominal en el Eje (Pn)</label>
                        <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                onchange="cambiarPotenciaMotor('${comp.id}', this.value)">
                            ${listaPotencias.map(p => `
                                <option value="${p.kw}" ${Math.abs(potObj.kw - p.kw) < 0.02 ? 'selected' : ''}>
                                    ${p.kw} kW / ${p.cv} CV
                                </option>
                            `).join('')}
                        </select>

                        ${selectorTensionMotorHtml}

                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Frecuencia (fn)</label>
                                <div class="sim-pill-row" style="grid-template-columns: 1fr 1fr;">
                                    ${[50, 60].map(hz => `
                                        <button type="button" class="sim-volt-btn ${freq === hz ? 'active' : ''}"
                                                onclick="editarPropComp('${comp.id}', 'frequency', ${hz}); actualizarInspector();">
                                            ${hz} Hz
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                            <div>
                                <label>Eficiencia (IEC)</label>
                                <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                                    ${['IE1', 'IE2', 'IE3', 'IE4'].map(ie => `
                                        <button type="button" class="sim-volt-btn ${effClass === ie ? 'active' : ''}"
                                                onclick="editarPropComp('${comp.id}', 'efficiencyClass', '${ie}'); actualizarInspector();">
                                            ${ie}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Factor de Potencia (cos φ)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'cosPhi', Math.max(0.65, Number((${cosPhi} - 0.02).toFixed(2)))); actualizarInspector();">-</button>
                                <strong>${cosPhi.toFixed(2)}</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'cosPhi', Math.min(0.96, Number((${cosPhi} + 0.02).toFixed(2)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-motor-kpi-grid">
                            <div class="sim-motor-kpi-item">
                                <span>Corriente In</span>
                                <strong>${iNom} A</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Rendimiento η</span>
                                <strong>${etaPct}% (${effClass})</strong>
                            </div>
                        </div>

                        <button type="button" class="sim-toggle-row ${comp.manualRatedCurrent ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'manualRatedCurrent')">
                            <span>Ajustar Corriente Nominal (In) manualmente</span>
                            <strong>${comp.manualRatedCurrent ? 'SÍ' : 'AUTO'}</strong>
                        </button>
                        ${comp.manualRatedCurrent ? `
                        <div style="display:flex; align-items:center; gap:6px;">
                            <input type="number" min="0.1" max="1000" step="0.1" class="corp-input"
                                   value="${iNom}"
                                   onchange="editarPropComp('${comp.id}', 'ratedCurrent', Math.max(0.1, parseFloat(this.value) || 1)); actualizarInspector();">
                            <span style="font-size:0.78rem; font-weight:700; color:var(--ngc-text-faded);">A</span>
                        </div>` : ''}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'MECH_CONN' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('MECH_CONN')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-arrows-spin"></i> 3. Polos y Bornera</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">${poles}P • ${rpmNominal} RPM</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'MECH_CONN' ? `
                    <div class="sim-acc-body">
                        <label>Número de Polos (Velocidad Síncrona @ ${freq}Hz)</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[2, 4, 6, 8].map(p => `
                                <button type="button" class="sim-volt-btn ${poles === p ? 'active' : ''}"
                                        onclick="cambiarPolosMotor('${comp.id}', ${p})">
                                    ${p} Polos
                                </button>
                            `).join('')}
                        </div>

                        <div class="sim-motor-kpi-grid" style="margin-top:4px;">
                            <div class="sim-motor-kpi-item">
                                <span>Vel. Síncrona</span>
                                <strong>${rpmSync} RPM</strong>
                            </div>
                            <div class="sim-motor-kpi-item">
                                <span>Vel. Nominal</span>
                                <strong>${rpmNominal} RPM</strong>
                            </div>
                        </div>

                        <div class="sim-stepper-row" style="margin-top:4px;">
                            <span>Deslizamiento Nominal (s%)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'slipPct', Math.max(0.5, Number((${slipPct} - 0.5).toFixed(1)))); actualizarInspector();">-</button>
                                <strong>${slipPct}%</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'slipPct', Math.min(12, Number((${slipPct} + 0.5).toFixed(1)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        <div class="sim-stepper-row">
                            <span>Pico de Arranque (Ia / In)</span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="editarPropComp('${comp.id}', 'startCurrentMult', Math.max(3, Number((${startMult} - 0.5).toFixed(1)))); actualizarInspector();">-</button>
                                <strong>${startMult}×In</strong>
                                <button type="button" onclick="editarPropComp('${comp.id}', 'startCurrentMult', Math.min(10, Number((${startMult} + 0.5).toFixed(1)))); actualizarInspector();">+</button>
                            </div>
                        </div>

                        ${conexionadoBorneraHtml}
                    </div>` : ''}
                </div>

                <div class="sim-acc-card ${tab === 'THERM_LOAD' ? 'is-open' : ''}">
                    <button type="button" class="sim-acc-header" onclick="toggleSeccionMotor('THERM_LOAD')">
                        <span class="sim-acc-title-wrap"><i class="fa-solid fa-gauge-high"></i> 4. Térmico y Carga</span>
                        <span class="sim-acc-right">
                            <span class="sim-acc-summary">Carga ${loadPct}% • ${dutyType} • ${ipRating}</span>
                            <i class="fa-solid fa-chevron-down sim-acc-chevron"></i>
                        </span>
                    </button>
                    ${tab === 'THERM_LOAD' ? `
                    <div class="sim-acc-body">
                        <div class="sim-stepper-row">
                            <span>Carga Mecánica Eje: <b>${loadPct}%</b></span>
                            <div class="sim-mini-stepper">
                                <button type="button" onclick="ajustarCargaMecanicaMotor('${comp.id}', ${loadPct - 10})">-</button>
                                <strong>${loadPct}%</strong>
                                <button type="button" onclick="ajustarCargaMecanicaMotor('${comp.id}', ${loadPct + 10})">+</button>
                            </div>
                        </div>
                        <input type="range" min="0" max="220" step="5" value="${loadPct}"
                               style="width:100%; accent-color: var(--ngc-neon);"
                               oninput="ajustarCargaMecanicaMotor('${comp.id}', parseInt(this.value, 10), true)"
                               onchange="actualizarInspector()">

                        <div class="sim-preset-grid">
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 0)">Vacío (0%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 85)">Normal (85%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 135)">Sobrecarga (135%)</button>
                            <button type="button" class="sim-volt-btn" onclick="ajustarCargaMecanicaMotor('${comp.id}', 220)">Rotor Bloq. (220%)</button>
                        </div>

                        <button type="button" class="sim-toggle-row ${syncThermal ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'syncThermalRelay')">
                            <span>Acoplar corriente real al Relé Térmico</span>
                            <strong>${syncThermal ? 'SÍ' : 'NO'}</strong>
                        </button>

                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:6px; margin-top:4px;">
                            <div>
                                <label>Régimen Servicio</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'dutyType', this.value); actualizarInspector();">
                                    <option value="S1" ${dutyType === 'S1' ? 'selected' : ''}>S1 (Continuo)</option>
                                    <option value="S2" ${dutyType === 'S2' ? 'selected' : ''}>S2 (Temporal)</option>
                                    <option value="S3" ${dutyType === 'S3' ? 'selected' : ''}>S3 (Intermitente)</option>
                                    <option value="S4" ${dutyType === 'S4' ? 'selected' : ''}>S4 (Arranques)</option>
                                </select>
                            </div>
                            <div>
                                <label>Aislamiento</label>
                                <select class="corp-input native-select" style="padding:7px 8px; font-size:0.76rem;"
                                        onchange="editarPropComp('${comp.id}', 'insulationClass', this.value); actualizarInspector();">
                                    <option value="B" ${insClass === 'B' ? 'selected' : ''}>Clase B (130°C)</option>
                                    <option value="F" ${insClass === 'F' ? 'selected' : ''}>Clase F (155°C)</option>
                                    <option value="H" ${insClass === 'H' ? 'selected' : ''}>Clase H (180°C)</option>
                                </select>
                            </div>
                        </div>

                        <label style="margin-top:4px;">Sonda Térmica Interna en Devanados</label>
                        <div class="sim-pill-row" style="grid-template-columns: repeat(4, 1fr);">
                            ${[
                                { val: 'NINGUNA', lbl: 'Ninguna' },
                                { val: 'PTC', lbl: 'PTC' },
                                { val: 'KLIXON', lbl: 'Klixon' },
                                { val: 'PT100', lbl: 'PT100' }
                            ].map(s => `
                                <button type="button" class="sim-volt-btn ${thermalSensor === s.val ? 'active' : ''}"
                                        onclick="editarPropComp('${comp.id}', 'thermalSensor', '${s.val}'); normalizarEmpalmesCables(); actualizarInspector();">
                                    ${s.lbl}
                                </button>
                            `).join('')}
                        </div>

                        ${thermalSensor !== 'NINGUNA' ? `
                        <button type="button" class="sim-toggle-row ${hasProbePins ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'hasThermalProbePins')">
                            <span>Mostrar bornes T1-T2 de sonda en el motor</span>
                            <strong>${hasProbePins ? 'SÍ' : 'NO'}</strong>
                        </button>` : ''}

                        <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:5px; margin-top:4px;">
                            <div>
                                <label>Montaje</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'mounting', this.value); actualizarInspector();">
                                    ${['B3', 'B5', 'B14', 'B35', 'B34'].map(m => `<option value="${m}" ${mounting === m ? 'selected' : ''}>${m}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Grado IP</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'ipRating', this.value); actualizarInspector();">
                                    ${['IP23', 'IP54', 'IP55', 'IP56', 'IP65', 'IP66'].map(ip => `<option value="${ip}" ${ipRating === ip ? 'selected' : ''}>${ip}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label>Enfriam.</label>
                                <select class="corp-input native-select" style="padding:6px; font-size:0.74rem;"
                                        onchange="editarPropComp('${comp.id}', 'cooling', this.value); actualizarInspector();">
                                    ${['IC411', 'IC416', 'IC410'].map(ic => `<option value="${ic}" ${cooling === ic ? 'selected' : ''}>${ic}</option>`).join('')}
                                </select>
                            </div>
                        </div>

                        <button type="button" class="sim-toggle-row ${hasBrake ? 'active' : ''}"
                                onclick="toggleOpcionMotor('${comp.id}', 'hasBrake')">
                            <span>Freno electromagnético integrado</span>
                            <strong>${hasBrake ? 'SÍ' : 'NO'}</strong>
                        </button>
                    </div>` : ''}
                </div>

                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 2px;">
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                        <i class="fa-solid fa-rotate-right"></i> Rotar
                    </button>
                    <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                        <i class="fa-solid fa-clone"></i> Duplicar
                    </button>
                    <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                        <i class="fa-solid fa-trash-can"></i> Borrar
                    </button>
                </div>
            </div>
        `;
    }

    // Bloque de tensión para Fuentes de Alimentación CA y CD
    let bloqueTensionHtml = '';
    if (def.isPowerSource) {
        const vActual = comp.voltage ?? def.defaultVoltage ?? 220;
        const tipoTxt = def.currentType === 'DC' ? 'Corriente Directa (CD)' : (comp.type === 'ALIM_3F_PE' ? 'Trifásica CA' : 'Monofásica CA');
        bloqueTensionHtml = renderSelectorVoltajeHtml(comp, 'voltage', vActual, `Tensión de Alimentación ${tipoTxt}`);
    } else if (def.isConverter || def.isTransformer) {
        const vIn = comp.voltageIn ?? def.defaultVoltageIn ?? 220;
        const vOut = comp.voltageOut ?? def.defaultVoltageOut ?? 24;
        bloqueTensionHtml = `
            ${renderSelectorVoltajeHtml(comp, 'voltageIn', vIn, 'Tensión de Entrada (Primario)')}
            ${renderSelectorVoltajeHtml(comp, 'voltageOut', vOut, 'Tensión de Salida (Secundario)')}
        `;
    }

    return `
        <div class="sim-prop-grid">
            <strong style="color: var(--ngc-neon); font-size: 0.82rem;">${def.nombre}</strong>
            <div>
                <label>Etiqueta / Vinculación (ej. KM1, F1, KT1, T1)</label>
                <input type="text" class="corp-input" value="${escaparHtml(comp.tag || '')}" oninput="editarPropComp('${comp.id}', 'tag', this.value.toUpperCase())">
            </div>
            ${bloqueTensionHtml}
            ${comp.type === 'PILOTO' ? `
            <div>
                <label>Color del Piloto</label>
                <div class="sim-piloto-grid">
                    ${[
                        { val: '#22c55e', nombre: 'Verde', desc: 'Marcha' },
                        { val: '#ef4444', nombre: 'Rojo',  desc: 'Falla / Paro' },
                        { val: '#f59e0b', nombre: 'Ámbar', desc: 'Alerta' },
                        { val: '#3b82f6', nombre: 'Azul',  desc: 'Tensión' }
                    ].map(opt => {
                        const activo = (comp.color || '#22c55e').toLowerCase() === opt.val;
                        return `
                            <button type="button"
                                    class="sim-piloto-btn ${activo ? 'active' : ''}"
                                    onclick="editarPropComp('${comp.id}', 'color', '${opt.val}'); actualizarInspector();">
                                <span class="sim-piloto-dot" style="background:${opt.val}; box-shadow: 0 0 8px ${opt.val};"></span>
                                <span class="sim-piloto-info">
                                    <strong>${opt.nombre}</strong>
                                    <small>${opt.desc}</small>
                                </span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>` : ''}
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 4px;">
                <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="rotarSeleccion()">
                    <i class="fa-solid fa-rotate-right"></i> Rotar
                </button>
                <button type="button" class="corp-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="duplicarSeleccion()">
                    <i class="fa-solid fa-clone"></i> Duplicar
                </button>
                <button type="button" class="corp-btn danger-btn" style="padding: 8px 4px; font-size: 0.74rem;" onclick="eliminarSeleccion(); cerrarModal('modalInspectorMovil');">
                    <i class="fa-solid fa-trash-can"></i> Borrar
                </button>
            </div>
        </div>
    `;
}