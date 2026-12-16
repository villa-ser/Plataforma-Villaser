/* ========================================================================== */
/* LIBRERÍA VECTORIAL IEC 60617 + PLANTILLAS DE CIRCUITOS (ETAPA 3 PRO)       */
/* Incluye Fuentes CA/CD configurables, Convertidores AC/DC-DC/AC y Trafos     */
/* ========================================================================== */

function evaluarEstadoVinculado(tag, sim) {
    if (!sim || !tag) return false;
    if (sim.energizedTags && sim.energizedTags.has(tag)) return true;
    if (sim.breakerClosedTags && sim.breakerClosedTags.has(tag)) return true;
    if (sim.thermalTrippedTags && sim.thermalTrippedTags.has(tag)) return true;
    return false;
}

function dibujarBadgeTensionFuente(ctx, texto, color) {
    ctx.save();
    ctx.font = 'bold 9.5px sans-serif';
    const tw = ctx.measureText(texto).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -45, tw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(texto, 0, -35);
    ctx.restore();
}

function generarListaAuxiliaresContactor(c) {
    const maxTotal = Math.max(2, Math.min(8, Number(c.maxAuxContacts ?? 6)));
    let cantNA = Math.max(0, Math.min(maxTotal, Number(c.auxNA ?? 1)));
    let cantNC = Math.max(0, Math.min(maxTotal - cantNA, Number(c.auxNC ?? 1)));

    const lista = [];
    let indice = 1;

    for (let i = 0; i < cantNA; i++) {
        lista.push({
            tipo: 'NA',
            pinTop: `${indice}3`,
            pinBot: `${indice}4`
        });
        indice++;
    }

    for (let i = 0; i < cantNC; i++) {
        lista.push({
            tipo: 'NC',
            pinTop: `${indice}1`,
            pinBot: `${indice}2`
        });
        indice++;
    }

    return lista;
}

function obtenerPinesContactor3P(c) {
    const pines = [
        { id: '1', label: '1', dx: -20, dy: -40 },
        { id: '2', label: '2', dx: -20, dy: 40 },
        { id: '3', label: '3', dx: 0,   dy: -40 },
        { id: '4', label: '4', dx: 0,   dy: 40 },
        { id: '5', label: '5', dx: 20,  dy: -40 },
        { id: '6', label: '6', dx: 20,  dy: 40 }
    ];

    if (c && c.hasCoilPins) {
        pines.unshift(
            { id: 'A1', label: 'A1', dx: -40, dy: -40 },
            { id: 'A2', label: 'A2', dx: -40, dy: 40 }
        );
    }

    if (c && c.showAuxPins) {
        const auxiliares = generarListaAuxiliaresContactor(c);
        auxiliares.forEach((aux, idx) => {
            const colX = 40 + idx * 20;
            pines.push(
                { id: aux.pinTop, label: aux.pinTop, dx: colX, dy: -40 },
                { id: aux.pinBot, label: aux.pinBot, dx: colX, dy: 40 }
            );
        });
    }

    return pines;
}

function dibujarContactor3PCompleto(ctx, c, st, sim) {
    const on = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
    const colPolos = on ? '#22c55e' : st.stroke;

    let minX = -20;
    let maxX = 20;

    // 1. Bobina integrada A1-A2 (si está habilitada en el bloque)
    if (c.hasCoilPins) {
        minX = -40;
        ctx.save();
        ctx.strokeStyle = colPolos;
        ctx.beginPath();
        ctx.moveTo(-40, -40); ctx.lineTo(-40, -12);
        ctx.moveTo(-40, 12);  ctx.lineTo(-40, 40);
        ctx.stroke();

        ctx.fillStyle = on ? 'rgba(34, 197, 94, 0.22)' : 'transparent';
        ctx.fillRect(-51, -12, 22, 24);
        ctx.strokeRect(-51, -12, 22, 24);

        ctx.fillStyle = on ? '#22c55e' : st.text;
        ctx.font = 'bold 7.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(c.coilCurrentType || 'AC', -40, -1);
        ctx.fillText(`${c.coilVoltage || 220}V`, -40, 8);
        ctx.restore();
    }

    // 2. Tres polos principales de fuerza (1-2, 3-4, 5-6)
    [-20, 0, 20].forEach(x => {
        dibujarInterruptorPolo(ctx, x, on, colPolos, 'KM');
    });

    // 3. Contactos auxiliares acoplados (si se muestran en el bloque)
    if (c.showAuxPins) {
        const auxiliares = generarListaAuxiliaresContactor(c);
        auxiliares.forEach((aux, idx) => {
            const colX = 40 + idx * 20;
            maxX = colX;
            ctx.save();
            ctx.translate(colX, 0);
            if (aux.tipo === 'NA') {
                dibujarContactoAuxiliar(ctx, on, false, on ? '#22c55e' : st.stroke);
            } else {
                dibujarContactoAuxiliar(ctx, !on, true, !on ? st.stroke : '#f59e0b');
            }
            ctx.restore();
        });
    }

    // 4. Varilla mecánica de arrastre común (IEC 60617)
    dibujarVarillaUnion(ctx, minX, maxX, on, colPolos);
}

function generarListaAuxiliaresReleTermico(c) {
    const cfg = c && c.auxConfig ? c.auxConfig : 'NC_NA';
    const lista = [
        { tipo: 'NC', pinTop: '95', pinBot: '96' }
    ];
    if (cfg !== 'ONLY_NC') {
        lista.push({ tipo: 'NA', pinTop: '97', pinBot: '98' });
    }
    return lista;
}

function obtenerPinesReleTermico3P(c) {
    const pines = [
        { id: '1', label: '1', dx: -20, dy: -40 },
        { id: '2', label: '2', dx: -20, dy: 40 },
        { id: '3', label: '3', dx: 0,   dy: -40 },
        { id: '4', label: '4', dx: 0,   dy: 40 },
        { id: '5', label: '5', dx: 20,  dy: -40 },
        { id: '6', label: '6', dx: 20,  dy: 40 }
    ];

    if (c && c.showAuxPins) {
        const auxiliares = generarListaAuxiliaresReleTermico(c);
        auxiliares.forEach((aux, idx) => {
            const colX = 40 + idx * 20;
            pines.push(
                { id: aux.pinTop, label: aux.pinTop, dx: colX, dy: -40 },
                { id: aux.pinBot, label: aux.pinBot, dx: colX, dy: 40 }
            );
        });
    }

    return pines;
}

function dibujarReleTermico3PCompleto(ctx, c, st, sim) {
    const tripped = c.closed === false;
    const heatPct = (sim && sim.thermalHeat && sim.thermalHeat[c.id]) ? sim.thermalHeat[c.id] : 0;

    let col = st.stroke;
    if (tripped) col = '#ef4444';
    else if (heatPct >= 75) col = '#f97316';
    else if (heatPct >= 45) col = '#f59e0b';

    ctx.strokeStyle = col;
    [-20, 0, 20].forEach(x => {
        ctx.beginPath();
        ctx.moveTo(x, -40); ctx.lineTo(x, -8);
        ctx.lineTo(x - 6, -8); ctx.lineTo(x - 6, 8); ctx.lineTo(x + 6, 8);
        ctx.lineTo(x, 8); ctx.lineTo(x, 40);
        ctx.stroke();
    });

    let maxX = 20;
    if (c.showAuxPins) {
        const auxiliares = generarListaAuxiliaresReleTermico(c);
        auxiliares.forEach((aux, idx) => {
            const colX = 40 + idx * 20;
            maxX = colX;
            ctx.save();
            ctx.translate(colX, 0);
            if (aux.tipo === 'NC') {
                dibujarContactoAuxiliar(ctx, !tripped, true, !tripped ? st.stroke : '#ef4444');
            } else {
                dibujarContactoAuxiliar(ctx, tripped, false, tripped ? '#ef4444' : st.stroke);
            }
            ctx.restore();
        });
    }

    dibujarVarillaUnion(ctx, -20, maxX, !tripped, col);
}

const TABLA_POTENCIAS_MOTOR = [
    { kw: 0.37, cv: '0.5' },
    { kw: 0.55, cv: '0.75' },
    { kw: 0.75, cv: '1' },
    { kw: 1.1,  cv: '1.5' },
    { kw: 1.5,  cv: '2' },
    { kw: 2.2,  cv: '3' },
    { kw: 3.0,  cv: '4' },
    { kw: 4.0,  cv: '5.5' },
    { kw: 5.5,  cv: '7.5' },
    { kw: 7.5,  cv: '10' },
    { kw: 11.0, cv: '15' },
    { kw: 15.0, cv: '20' },
    { kw: 18.5, cv: '25' },
    { kw: 22.0, cv: '30' },
    { kw: 30.0, cv: '40' },
    { kw: 37.0, cv: '50' },
    { kw: 45.0, cv: '60' },
    { kw: 55.0, cv: '75' }
];

function obtenerEtiquetaPotenciaMotor(kw) {
    const val = Number(kw ?? 2.2);
    const encontrado = TABLA_POTENCIAS_MOTOR.find(p => Math.abs(p.kw - val) < 0.02);
    const cvTxt = encontrado ? encontrado.cv : (val / 0.7355).toFixed(1);
    return { kw: val, cv: cvTxt, texto: `${val}kW (${cvTxt}CV)` };
}

function obtenerEficienciaIE(ieClass) {
    const mapa = { IE1: 0.81, IE2: 0.85, IE3: 0.89, IE4: 0.92 };
    return mapa[ieClass || 'IE3'] || 0.89;
}

function obtenerTensionesMotor(c) {
    if (!c) return { isDual: false, vDelta: 380, vStar: 380, vLineNominal: 380, label: '380V' };

    if (c.type === 'MOTOR_1F') {
        const v1 = Number(c.nominalVoltage ?? 220);
        return { isDual: false, vDelta: v1, vStar: v1, vLineNominal: v1, label: `${v1}V` };
    }

    if (c.type === 'MOTOR_3F_6B') {
        const dual = c.dualVoltage || '380/660';
        const partes = dual.split('/').map(Number);
        const vDelta = partes[0] || 380;
        const vStar = partes[1] || 660;
        const bridge = c.terminalBridge || 'EXTERNO';
        const vRef = bridge === 'PUENTE_Y' ? vStar : vDelta;
        return { isDual: true, vDelta, vStar, vLineNominal: vRef, label: `${vDelta}/${vStar}V` };
    }

    const v3 = Number(c.nominalVoltage ?? 380);
    return { isDual: false, vDelta: v3, vStar: v3, vLineNominal: v3, label: `${v3}V` };
}

function calcularCorrienteNominalMotor(c) {
    if (c && c.manualRatedCurrent && Number(c.ratedCurrent) > 0) {
        return Number(Number(c.ratedCurrent).toFixed(2));
    }
    const kw = Number(c?.powerKw ?? (c?.type === 'MOTOR_1F' ? 1.1 : (c?.type === 'MOTOR_3F_6B' ? 4.0 : 2.2)));
    const cosPhi = Math.max(0.5, Math.min(0.99, Number(c?.cosPhi ?? 0.84)));
    const eta = obtenerEficienciaIE(c?.efficiencyClass || 'IE3');
    const tens = obtenerTensionesMotor(c);
    const vRef = Math.max(24, tens.vLineNominal);

    if (c?.type === 'MOTOR_1F') {
        return Number(((kw * 1000) / (vRef * cosPhi * eta)).toFixed(2));
    }
    return Number(((kw * 1000) / (Math.sqrt(3) * vRef * cosPhi * eta)).toFixed(2));
}

function calcularRpmNominalMotor(c) {
    const freq = Number(c?.frequency ?? 50);
    const poles = Math.max(2, Number(c?.poles ?? 4));
    const slipPct = Math.max(0, Math.min(20, Number(c?.slipPct ?? 3.5)));
    const rpmSync = Math.round((120 * freq) / poles);
    const rpmNominal = Math.round(rpmSync * (1 - slipPct / 100));
    return { rpmSync, rpmNominal };
}

function obtenerPinesMotor(c) {
    let pines = [];
    if (c.type === 'MOTOR_1F') {
        pines = [
            { id: 'U1', label: 'U1', dx: -20, dy: -40 },
            { id: 'U2', label: 'U2', dx: 0,   dy: -40 },
            { id: 'PE', label: 'PE', dx: 20,  dy: -40 }
        ];
    } else if (c.type === 'MOTOR_3F_6B') {
        pines = [
            { id: 'U1', label: 'U1', dx: -20, dy: -40 },
            { id: 'V1', label: 'V1', dx: 0,   dy: -40 },
            { id: 'W1', label: 'W1', dx: 20,  dy: -40 },
            { id: 'PE', label: 'PE', dx: 40,  dy: -40 },
            { id: 'W2', label: 'W2', dx: -20, dy: 40 },
            { id: 'U2', label: 'U2', dx: 0,   dy: 40 },
            { id: 'V2', label: 'V2', dx: 20,  dy: 40 }
        ];
    } else {
        pines = [
            { id: 'U1', label: 'U',  dx: -20, dy: -40 },
            { id: 'V1', label: 'V',  dx: 0,   dy: -40 },
            { id: 'W1', label: 'W',  dx: 20,  dy: -40 },
            { id: 'PE', label: 'PE', dx: 40,  dy: -40 }
        ];
    }

    const sensor = c.thermalSensor || 'NINGUNA';
    if (sensor !== 'NINGUNA' && c.hasThermalProbePins) {
        pines.unshift(
            { id: 'T1', label: 'T1', dx: -40, dy: -40 },
            { id: 'T2', label: 'T2', dx: -40, dy: 40 }
        );
    }

    return pines;
}

function obtenerEnlacesInternosMotor(c, sim) {
    const enlaces = [];

    if (c.type === 'MOTOR_3F_6B') {
        const bridge = c.terminalBridge || 'EXTERNO';
        if (bridge === 'PUENTE_Y') {
            enlaces.push(['W2', 'U2'], ['U2', 'V2']);
        } else if (bridge === 'PUENTE_D') {
            enlaces.push(['W2', 'U1'], ['U2', 'V1'], ['V2', 'W1']);
        }
    }

    const sensor = c.thermalSensor || 'NINGUNA';
    if (sensor !== 'NINGUNA' && c.hasThermalProbePins) {
        const tripped = Boolean(sim && sim.motorTrippedTags && sim.motorTrippedTags.has(c.id));
        if (!tripped) {
            enlaces.push(['T1', 'T2']);
        }
    }

    return enlaces;
}

function dibujarExtrasMotorIEC(ctx, c, st, sim, yCentro, radio) {
    const sensor = c.thermalSensor || 'NINGUNA';
    if (sensor !== 'NINGUNA' && c.hasThermalProbePins) {
        const tripped = Boolean(sim && sim.motorTrippedTags && sim.motorTrippedTags.has(c.id));
        const colProbe = tripped ? '#ef4444' : st.stroke;
        ctx.save();
        ctx.strokeStyle = colProbe;
        ctx.beginPath();
        ctx.moveTo(-40, -40); ctx.lineTo(-40, -10);
        ctx.moveTo(-40, 10);  ctx.lineTo(-40, 40);
        ctx.moveTo(-40, 10);
        if (!tripped) ctx.lineTo(-43, -10);
        else ctx.lineTo(-31, -8);
        ctx.stroke();

        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(-38, 0);
        ctx.lineTo(-radio, yCentro);
        ctx.stroke();
        ctx.restore();
    }

    if (c.hasBrake) {
        ctx.save();
        ctx.strokeStyle = st.stroke;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.fillRect(-10, yCentro + radio - 3, 20, 7);
        ctx.strokeRect(-10, yCentro + radio - 3, 20, 7);
        ctx.restore();
    }

    if (c.type === 'MOTOR_3F_6B') {
        const bridge = c.terminalBridge || 'EXTERNO';
        if (bridge === 'PUENTE_Y' || bridge === 'PUENTE_D') {
            ctx.save();
            ctx.font = 'bold 8px sans-serif';
            ctx.fillStyle = '#06b6d4';
            ctx.textAlign = 'center';
            ctx.fillText(bridge === 'PUENTE_Y' ? '[Y]' : '[Δ]', 0, yCentro + 14);
            ctx.restore();
        }
    }
}

function dibujarMotor1FCompleto(ctx, c, st, sim) {
    const mState = sim && sim.motorStates && sim.motorStates[c.id];
    const running = Boolean(mState && mState.running);
    const fault = Boolean(mState && mState.fault);

    const cy = 6;
    const r = 22;
    const yLat = cy - Math.sqrt(r * r - 20 * 20); // Intersección exacta en x = ±20

    ctx.strokeStyle = st.stroke;
    // Borne U1 (x = -20) hasta el borde exacto del círculo
    ctx.beginPath();
    ctx.moveTo(-20, -40);
    ctx.lineTo(-20, yLat);
    ctx.stroke();

    // Borne U2 (x = 0) hasta el punto superior del círculo
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(0, cy - r);
    ctx.stroke();

    // Borne Tierra PE (x = 20) hasta el borde exacto del círculo
    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(20, -40);
    ctx.lineTo(20, yLat);
    ctx.stroke();

    // Cuerpo del motor
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fault ? 'rgba(239, 68, 68, 0.22)' : (running ? 'rgba(34, 197, 94, 0.18)' : 'transparent');
    ctx.fill();
    ctx.strokeStyle = fault ? '#ef4444' : (running ? '#22c55e' : st.stroke);
    ctx.stroke();

    ctx.fillStyle = fault ? '#ef4444' : (running ? '#22c55e' : st.text);
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('M 1~', 0, 10);

    dibujarExtrasMotorIEC(ctx, c, st, sim, cy, r);
    if (running) dibujarFlechaGiro(ctx, 0, cy, r, mState.dir || 1, sim, mState);
}

function dibujarMotor3FCompleto(ctx, c, st, sim) {
    const mState = sim && sim.motorStates && sim.motorStates[c.id];
    const running = Boolean(mState && mState.running);
    const fault = Boolean(mState && mState.fault);

    const cy = 6;
    const r = 24;
    const yLat = cy - Math.sqrt(r * r - 20 * 20); // Intersección exacta en x = ±20

    // Bornes de fase U (x = -20), V (x = 0) y W (x = 20)
    ctx.strokeStyle = st.stroke;
    [-20, 0, 20].forEach(x => {
        const yEnd = x === 0 ? (cy - r) : yLat;
        ctx.beginPath();
        ctx.moveTo(x, -40);
        ctx.lineTo(x, yEnd);
        ctx.stroke();
    });

    // Borne Tierra PE (x = 40) conectado al borde derecho exacto del círculo
    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(40, -40);
    ctx.lineTo(40, cy);
    ctx.lineTo(r, cy);
    ctx.stroke();

    // Cuerpo del motor
    const colGiro = (mState && mState.dir < 0) ? '#06b6d4' : '#22c55e';
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fault
        ? 'rgba(239, 68, 68, 0.22)'
        : (running ? (mState.dir < 0 ? 'rgba(6, 182, 212, 0.20)' : 'rgba(34, 197, 94, 0.20)') : 'transparent');
    ctx.fill();
    ctx.strokeStyle = fault ? '#ef4444' : (running ? colGiro : st.stroke);
    ctx.stroke();

    ctx.fillStyle = fault ? '#ef4444' : (running ? colGiro : st.text);
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('M 3~', 0, 10);

    dibujarExtrasMotorIEC(ctx, c, st, sim, cy, r);
    if (running && mState.dir) dibujarFlechaGiro(ctx, 0, cy, r, mState.dir, sim, mState);
}

function dibujarMotor3F6BCompleto(ctx, c, st, sim) {
    const mState = sim && sim.motorStates && sim.motorStates[c.id];
    const running = Boolean(mState && mState.running);
    const fault = Boolean(mState && mState.fault);

    const cy = 0;
    const r = 23;
    const yLat = Math.sqrt(r * r - 20 * 20); // Intersección exacta arriba/abajo en x = ±20

    // Bornes superiores (U1, V1, W1) e inferiores (W2, U2, V2) hasta el borde exacto del círculo
    ctx.strokeStyle = st.stroke;
    [-20, 0, 20].forEach(x => {
        const yEdge = x === 0 ? r : yLat;
        ctx.beginPath();
        ctx.moveTo(x, -40);
        ctx.lineTo(x, -yEdge);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x, yEdge);
        ctx.lineTo(x, 40);
        ctx.stroke();
    });

    // Borne Tierra PE (x = 40) conectado al borde derecho exacto del círculo
    ctx.strokeStyle = '#22c55e';
    ctx.beginPath();
    ctx.moveTo(40, -40);
    ctx.lineTo(40, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    // Dibujo visual de puentes internos si fueron seleccionados en la bornera
    const bridge = c.terminalBridge || 'EXTERNO';
    if (bridge === 'PUENTE_Y') {
        ctx.save();
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-20, 32);
        ctx.lineTo(20, 32);
        ctx.stroke();
        ctx.restore();
    } else if (bridge === 'PUENTE_D') {
        ctx.save();
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 2]);
        [-20, 0, 20].forEach(x => {
            ctx.beginPath();
            ctx.moveTo(x, -30);
            ctx.lineTo(x, 30);
            ctx.stroke();
        });
        ctx.restore();
    }

    // Cuerpo del motor
    const colGiro = (mState && mState.dir < 0) ? '#06b6d4' : '#22c55e';
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = fault
        ? 'rgba(239, 68, 68, 0.22)'
        : (running ? (mState.dir < 0 ? 'rgba(6, 182, 212, 0.20)' : 'rgba(34, 197, 94, 0.20)') : 'transparent');
    ctx.fill();
    ctx.strokeStyle = fault ? '#ef4444' : (running ? colGiro : st.stroke);
    ctx.stroke();

    ctx.fillStyle = fault ? '#ef4444' : (running ? colGiro : st.text);
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    const modeTxt = mState && mState.mode ? `M3~ ${mState.mode}` : 'M 3~';
    ctx.fillText(modeTxt, 0, 4);

    dibujarExtrasMotorIEC(ctx, c, st, sim, cy, r);
    if (running && mState.dir) dibujarFlechaGiro(ctx, 0, cy, r, mState.dir, sim, mState);
        }

function obtenerPinesBobinaKM(c) {
    const pines = [
        { id: 'A1', label: 'A1', dx: 0, dy: -40 },
        { id: 'A2', label: 'A2', dx: 0, dy: 40 }
    ];
    if (c && c.coilTerminals === '3_BORNES') {
        pines.push({ id: 'A3', label: 'A3', dx: 20, dy: 40 });
    }
    return pines;
}

function dibujarBobinaKMCompleta(ctx, c, st, sim) {
    const on = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
    const faultMode = c.coilFaultMode || 'OK';
    const isFault = faultMode !== 'OK';
    const col = isFault ? '#ef4444' : (on ? '#22c55e' : st.stroke);

    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -40); ctx.lineTo(0, -14);
    ctx.moveTo(0, 14);  ctx.lineTo(0, 40);
    if (c.coilTerminals === '3_BORNES') {
        ctx.moveTo(10, 14);
        ctx.lineTo(10, 26);
        ctx.lineTo(20, 26);
        ctx.lineTo(20, 40);
    }
    ctx.stroke();

    // Cuerpo de bobina IEC 60617
    ctx.fillStyle = isFault
        ? 'rgba(239, 68, 68, 0.20)'
        : (on ? 'rgba(34, 197, 94, 0.22)' : 'transparent');
    ctx.fillRect(-16, -14, 32, 28);
    ctx.strokeRect(-16, -14, 32, 28);

    // Muesca de enganche mecánico / biestable (Editex / IEC)
    if (c.coilTech === 'LATCHING') {
        ctx.beginPath();
        ctx.moveTo(-21, -6);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-21, 6);
        ctx.stroke();
    }

    // Supresor de sobretensión acoplado (Diodo / Varistor / RC)
    const sup = c.suppressorType || 'NINGUNO';
    if (sup !== 'NINGUNO') {
        ctx.save();
        ctx.strokeStyle = on ? '#22c55e' : '#06b6d4';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(16, -7, 7, 14);
        ctx.restore();
    }

    // Tensión / tipo de corriente dentro de la bobina
    const vTxt = `${c.coilVoltage ?? 220}V`;
    const tTxt = c.coilCurrentType === 'AC_DC' ? '~ / =' : (c.coilCurrentType || 'AC');
    ctx.fillStyle = isFault ? '#ef4444' : (on ? '#22c55e' : st.text);
    ctx.font = 'bold 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(vTxt, 0, -2);
    ctx.fillText(tTxt, 0, 8);

    if (isFault) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-14, -12); ctx.lineTo(14, 12);
        ctx.moveTo(14, -12);  ctx.lineTo(-14, 12);
        ctx.stroke();
    }
}

function obtenerPinesTemporizador(c) {
    const pines = [
        { id: 'A1', label: 'A1', dx: 0, dy: -40 },
        { id: 'A2', label: 'A2', dx: 0, dy: 40 }
    ];

    if (!c || !c.showTimerPins) return pines;

    const modo = c.timerMode || (c.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
    if (modo === 'STAR_DELTA') {
        pines.push(
            { id: '17', label: '17', dx: 40, dy: -40 },
            { id: '18', label: '18(Y)', dx: 20, dy: 40 },
            { id: '28', label: '28(Δ)', dx: 60, dy: 40 }
        );
        return pines;
    }

    const cfg = c.timerContactConfig || '1NA_1NC';
    if (cfg === '1_CO') {
        pines.push(
            { id: '15', label: '15', dx: 40, dy: -40 },
            { id: '16', label: '16', dx: 20, dy: 40 },
            { id: '18', label: '18', dx: 60, dy: 40 }
        );
    } else {
        pines.push(
            { id: '55', label: '55', dx: 40, dy: -40 },
            { id: '56', label: '56', dx: 40, dy: 40 },
            { id: '67', label: '67', dx: 60, dy: -40 },
            { id: '68', label: '68', dx: 60, dy: 40 }
        );
    }

    return pines;
}

function obtenerEnlacesTemporizador(c, sim) {
    if (!c || !c.showTimerPins) return [];
    const modo = c.timerMode || (c.type === 'BOBINA_TOF' ? 'TOF' : 'TON');

    if (modo === 'STAR_DELTA') {
        const info = sim && sim.timerVisualInfo && sim.timerVisualInfo[c.id];
        if (info && info.sdPhase === 'STAR') return [['17', '18']];
        if (info && info.sdPhase === 'DELTA') return [['17', '28']];
        return [];
    }

    const outOn = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
    const cfg = c.timerContactConfig || '1NA_1NC';
    if (cfg === '1_CO') {
        return outOn ? [['15', '18']] : [['15', '16']];
    }
    return outOn ? [['67', '68']] : [['55', '56']];
}

function dibujarTemporizadorCompleto(ctx, c, st, sim) {
    const modo = c.timerMode || (c.type === 'BOBINA_TOF' ? 'TOF' : 'TON');
    const outOn = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
    const prog = sim && sim.timerProgress && sim.timerProgress[c.id] ? sim.timerProgress[c.id] : 0;
    const tInfo = sim && sim.timerVisualInfo && sim.timerVisualInfo[c.id];
    const counting = Boolean(tInfo && tInfo.counting);

    const col = outOn ? '#22c55e' : (counting ? '#f59e0b' : st.stroke);

    // Terminales A1-A2
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -40); ctx.lineTo(0, -14);
    ctx.moveTo(0, 14);  ctx.lineTo(0, 40);
    ctx.stroke();

    // Caja principal IEC 60617
    ctx.fillStyle = outOn
        ? 'rgba(34, 197, 94, 0.22)'
        : (counting ? 'rgba(245, 158, 11, 0.14)' : 'transparent');
    ctx.fillRect(-18, -14, 36, 28);
    ctx.strokeRect(-18, -14, 36, 28);

    // Distintivo IEC de relé temporizado (compartimento izquierdo con X / diagonal)
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(-11, 14);
    if (modo === 'TOF' || modo === 'TON_TOF') {
        ctx.moveTo(-18, -14); ctx.lineTo(-11, 14);
        ctx.moveTo(-11, -14); ctx.lineTo(-18, 14);
    } else {
        ctx.moveTo(-18, -14); ctx.lineTo(-11, 14);
    }
    ctx.stroke();

    const mapLabel = {
        TON: 'TON',
        TOF: 'TOF',
        TON_TOF: 'T±',
        TP: 'TP',
        FLASH: 'INT',
        STAR_DELTA: 'Y-Δ'
    };
    ctx.fillStyle = col;
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(mapLabel[modo] || 'KT', 3, 2);

    if (prog > 0 && prog < 1) {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-10, 10, 27 * prog, 3);
    }

    // Contactos temporizados integrados (si están habilitados en el bloque)
    if (c.showTimerPins) {
        let maxX = 40;
        if (modo === 'STAR_DELTA') {
            maxX = 60;
            const sdPhase = tInfo ? tInfo.sdPhase : 'OFF';
            ctx.strokeStyle = sdPhase !== 'OFF' ? '#22c55e' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(40, -40); ctx.lineTo(40, -14);
            ctx.moveTo(20, 40);  ctx.lineTo(20, 14);
            ctx.moveTo(60, 40);  ctx.lineTo(60, 14);
            ctx.moveTo(40, -14);
            if (sdPhase === 'STAR') ctx.lineTo(20, 14);
            else if (sdPhase === 'DELTA') ctx.lineTo(60, 14);
            else ctx.lineTo(40, 12);
            ctx.stroke();
        } else if ((c.timerContactConfig || '1NA_1NC') === '1_CO') {
            maxX = 60;
            ctx.strokeStyle = outOn ? '#22c55e' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(40, -40); ctx.lineTo(40, -14);
            ctx.moveTo(20, 40);  ctx.lineTo(20, 14); ctx.lineTo(28, 14);
            ctx.moveTo(60, 40);  ctx.lineTo(60, 14);
            ctx.moveTo(40, -14);
            if (outOn) ctx.lineTo(60, 14);
            else ctx.lineTo(24, 14);
            ctx.stroke();
        } else {
            maxX = 60;
            ctx.save();
            ctx.translate(40, 0);
            dibujarContactoAuxiliar(ctx, !outOn, true, !outOn ? st.stroke : '#f59e0b');
            ctx.restore();

            ctx.save();
            ctx.translate(60, 0);
            dibujarContactoAuxiliar(ctx, outOn, false, outOn ? '#22c55e' : st.stroke);
            ctx.restore();
        }
        dibujarVarillaUnion(ctx, 18, maxX, outOn, col);
    }
                                         }
                

const IEC_CATALOGO = {
    // --- 1. ALIMENTACIÓN (CA Y CD) ---
    ALIM_1F_PE: {
        categoria: 'Alimentación',
        nombre: 'Red 1F CA (L1+N+PE)',
        prefijo: 'X',
        defaultTag: 'RED 220V',
        isPowerSource: true,
        currentType: 'AC',
        defaultVoltage: 220,
        pins: [
            { id: 'L1', label: 'L1', dx: -20, dy: 20, source: 'L1' },
            { id: 'N',  label: 'N',  dx: 0,   dy: 20, source: 'N'  },
            { id: 'PE', label: 'PE', dx: 20,  dy: 20, source: 'PE' }
        ],
        draw(ctx, c) {
            const cols = ['#ef4444', '#3b82f6', '#22c55e'];
            const lbls = ['L1', 'N', 'PE'];
            const volt = c.voltage || 220;
            dibujarBadgeTensionFuente(ctx, `${volt}V 1~`, '#ef4444');
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            [-20, 0, 20].forEach((x, i) => {
                ctx.fillStyle = cols[i];
                ctx.beginPath(); ctx.arc(x, -12, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillText(lbls[i], x, -21);
                ctx.strokeStyle = cols[i];
                ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 20); ctx.stroke();
            });
        }
    },
    ALIM_3F_PE: {
        categoria: 'Alimentación',
        nombre: 'Red 3F CA (L1-L2-L3-N-PE)',
        prefijo: 'X',
        defaultTag: 'RED 380V',
        isPowerSource: true,
        currentType: 'AC',
        defaultVoltage: 380,
        pins: [
            { id: 'L1', label: 'L1', dx: -40, dy: 20, source: 'L1' },
            { id: 'L2', label: 'L2', dx: -20, dy: 20, source: 'L2' },
            { id: 'L3', label: 'L3', dx: 0,   dy: 20, source: 'L3' },
            { id: 'N',  label: 'N',  dx: 20,  dy: 20, source: 'N'  },
            { id: 'PE', label: 'PE', dx: 40,  dy: 20, source: 'PE' }
        ],
        draw(ctx, c) {
            const cols = ['#ef4444', '#f59e0b', '#8b5cf6', '#3b82f6', '#22c55e'];
            const lbls = ['L1', 'L2', 'L3', 'N', 'PE'];
            const volt = c.voltage || 380;
            dibujarBadgeTensionFuente(ctx, `${volt}V 3~`, '#f59e0b');
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            [-40, -20, 0, 20, 40].forEach((x, i) => {
                ctx.fillStyle = cols[i];
                ctx.beginPath(); ctx.arc(x, -12, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillText(lbls[i], x, -21);
                ctx.strokeStyle = cols[i];
                ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 20); ctx.stroke();
            });
        }
    },
    ALIM_DC: {
        categoria: 'Alimentación',
        nombre: 'Fuente CD / CC (+ / -)',
        prefijo: 'G',
        defaultTag: 'DC 24V',
        isPowerSource: true,
        currentType: 'DC',
        defaultVoltage: 24,
        pins: [
            { id: 'POS', label: '+', dx: -20, dy: 20, source: 'DC+' },
            { id: 'NEG', label: '-', dx: 20,  dy: 20, source: 'DC-' }
        ],
        draw(ctx, c) {
            const volt = c.voltage || 24;
            dibujarBadgeTensionFuente(ctx, `${volt}V =`, '#06b6d4');

            // Borne Positivo (+)
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.arc(-20, -12, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#ef4444';
            ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(-20, 20); ctx.stroke();
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('+', -20, -21);

            // Borne Negativo (-)
            ctx.fillStyle = '#3b82f6';
            ctx.beginPath(); ctx.arc(20, -12, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#3b82f6';
            ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(20, 20); ctx.stroke();
            ctx.fillText('-', 20, -21);

            // Símbolo IEC corriente continua entre bornes
            ctx.strokeStyle = '#06b6d4';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-7, -14); ctx.lineTo(7, -14);
            ctx.moveTo(-7, -10); ctx.lineTo(-3, -10);
            ctx.moveTo(-1, -10); ctx.lineTo(3, -10);
            ctx.moveTo(5, -10);  ctx.lineTo(7, -10);
            ctx.stroke();
        }
    },

    // --- 2. CONVERSIÓN Y TRANSFORMADORES ---
    CONVERTIDOR_AC_DC: {
        categoria: 'Conversión y Trafos',
        nombre: 'Convertidor CA → DC (Fuente)',
        prefijo: 'U',
        defaultTag: 'U1',
        isConverter: 'AC_DC',
        defaultVoltageIn: 220,
        defaultVoltageOut: 24,
        pins: [
            { id: 'L1',  label: 'L1', dx: -20, dy: -40 },
            { id: 'N',   label: 'N',  dx: 20,  dy: -40 },
            { id: 'POS', label: '+',  dx: -20, dy: 40  },
            { id: 'NEG', label: '-',  dx: 20,  dy: 40  }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.activeConverters && sim.activeConverters.has(c.id);
            const col = on ? '#22c55e' : st.stroke;
            dibujarBloqueConvertidorIEC(ctx, col, on, 'AC', 'DC', st.text);
        }
    },
    CONVERTIDOR_DC_AC: {
        categoria: 'Conversión y Trafos',
        nombre: 'Convertidor DC → CA (Inversor)',
        prefijo: 'U',
        defaultTag: 'U1',
        isConverter: 'DC_AC',
        defaultVoltageIn: 24,
        defaultVoltageOut: 220,
        pins: [
            { id: 'IN_POS', label: '+',  dx: -20, dy: -40 },
            { id: 'IN_NEG', label: '-',  dx: 20,  dy: -40 },
            { id: 'L1',     label: 'L1', dx: -20, dy: 40  },
            { id: 'N',      label: 'N',  dx: 20,  dy: 40  }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.activeConverters && sim.activeConverters.has(c.id);
            const col = on ? '#22c55e' : st.stroke;
            dibujarBloqueConvertidorIEC(ctx, col, on, 'DC', 'AC', st.text);
        }
    },
    TRAFO_REDUCTOR: {
        categoria: 'Conversión y Trafos',
        nombre: 'Transformador Reductor (↓V)',
        prefijo: 'T',
        defaultTag: 'T1',
        isTransformer: 'STEP_DOWN',
        defaultVoltageIn: 220,
        defaultVoltageOut: 24,
        pins: [
            { id: 'P1', label: 'P1', dx: -20, dy: -40 },
            { id: 'P2', label: 'P2', dx: 20,  dy: -40 },
            { id: 'S1', label: 'S1', dx: -20, dy: 40  },
            { id: 'S2', label: 'S2', dx: 20,  dy: 40  }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.activeConverters && sim.activeConverters.has(c.id);
            const col = on ? '#22c55e' : st.stroke;
            dibujarTransformadorIEC(ctx, col, on, 'DOWN');
        }
    },
    TRAFO_ELEVADOR: {
        categoria: 'Conversión y Trafos',
        nombre: 'Transformador Elevador (↑V)',
        prefijo: 'T',
        defaultTag: 'T1',
        isTransformer: 'STEP_UP',
        defaultVoltageIn: 120,
        defaultVoltageOut: 220,
        pins: [
            { id: 'P1', label: 'P1', dx: -20, dy: -40 },
            { id: 'P2', label: 'P2', dx: 20,  dy: -40 },
            { id: 'S1', label: 'S1', dx: -20, dy: 40  },
            { id: 'S2', label: 'S2', dx: 20,  dy: 40  }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.activeConverters && sim.activeConverters.has(c.id);
            const col = on ? '#22c55e' : st.stroke;
            dibujarTransformadorIEC(ctx, col, on, 'UP');
        }
    },

    // --- 3. PROTECCIONES ---
    TERMICA_1P: {
        categoria: 'Protecciones',
        nombre: 'Térmica 1P (PIA)',
        prefijo: 'Q',
        defaultTag: 'Q1',
        interactive: 'TOGGLE',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: 0, dy: -40 },
            { id: '2', label: '2', dx: 0, dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2']] : []),
        draw(ctx, c, st) {
            dibujarInterruptorPolo(ctx, 0, c.closed, st.stroke, 'PIA');
        }
    },
    TERMICA_2P: {
        categoria: 'Protecciones',
        nombre: 'Térmica 2P (Bipolar)',
        prefijo: 'Q',
        defaultTag: 'Q1',
        interactive: 'TOGGLE',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 20,  dy: -40 },
            { id: '4', label: '4', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2'], ['3', '4']] : []),
        draw(ctx, c, st) {
            dibujarInterruptorPolo(ctx, -20, c.closed, st.stroke, 'PIA');
            dibujarInterruptorPolo(ctx, 20, c.closed, st.stroke, 'PIA');
            dibujarVarillaUnion(ctx, -20, 20, c.closed, st.stroke);
        }
    },
    TERMICA_3P: {
        categoria: 'Protecciones',
        nombre: 'Térmica 3P (Tripolar)',
        prefijo: 'Q',
        defaultTag: 'Q1',
        interactive: 'TOGGLE',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 0,   dy: -40 },
            { id: '4', label: '4', dx: 0,   dy: 40 },
            { id: '5', label: '5', dx: 20,  dy: -40 },
            { id: '6', label: '6', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2'], ['3', '4'], ['5', '6']] : []),
        draw(ctx, c, st) {
            [-20, 0, 20].forEach(x => dibujarInterruptorPolo(ctx, x, c.closed, st.stroke, 'PIA'));
            dibujarVarillaUnion(ctx, -20, 20, c.closed, st.stroke);
        }
    },
    DIFERENCIAL_2P: {
        categoria: 'Protecciones',
        nombre: 'Diferencial 2P (ID)',
        prefijo: 'ID',
        defaultTag: 'ID1',
        interactive: 'TOGGLE',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: 'N1', label: 'N', dx: 20, dy: -40 },
            { id: 'N2', label: 'N', dx: 20, dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2'], ['N1', 'N2']] : []),
        draw(ctx, c, st) {
            dibujarInterruptorPolo(ctx, -20, c.closed, st.stroke, 'ID');
            dibujarInterruptorPolo(ctx, 20, c.closed, st.stroke, 'ID');
            dibujarVarillaUnion(ctx, -20, 20, c.closed, st.stroke);
            ctx.strokeStyle = '#3b82f6';
            ctx.beginPath();
            ctx.ellipse(0, 14, 26, 6, 0, 0, Math.PI * 2);
            ctx.stroke();
        }
    },
    GUARDAMOTOR_3P: {
        categoria: 'Protecciones',
        nombre: 'Guardamotor 3P',
        prefijo: 'QM',
        defaultTag: 'QM1',
        interactive: 'TOGGLE',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 0,   dy: -40 },
            { id: '4', label: '4', dx: 0,   dy: 40 },
            { id: '5', label: '5', dx: 20,  dy: -40 },
            { id: '6', label: '6', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2'], ['3', '4'], ['5', '6']] : []),
        draw(ctx, c, st) {
            [-20, 0, 20].forEach(x => dibujarInterruptorPolo(ctx, x, c.closed, st.stroke, 'QM'));
            dibujarVarillaUnion(ctx, -20, 20, c.closed, st.stroke);
        }
    },
        RELE_TERMICO_3P: {
        categoria: 'Protecciones',
        nombre: 'Relé Térmico 3P (F)',
        prefijo: 'F',
        defaultTag: 'F1',
        interactive: 'TRIP_TOGGLE',
        defaultClosed: true,
        relayTech: 'BIMETAL_DIF',
        rangeMin: 9,
        rangeMax: 13,
        settingIr: 12,
        simLoadCurrent: 10.5,
        tripClass: '10A',
        phaseLossSens: true,
        resetMode: 'MANUAL',
        autoResetSec: 5,
        powerCurrentType: 'AC',
        powerVoltageMax: 690,
        auxConfig: 'NC_NA',
        auxCurrentType: 'AC_DC',
        auxVoltageMax: 250,
        showAuxPins: false,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 0,   dy: -40 },
            { id: '4', label: '4', dx: 0,   dy: 40 },
            { id: '5', label: '5', dx: 20,  dy: -40 },
            { id: '6', label: '6', dx: 20,  dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesReleTermico3P(c);
        },
        links(c) {
            const tripped = c.closed === false;
            const enlaces = [['1', '2'], ['3', '4'], ['5', '6']];

            if (c.showAuxPins) {
                const auxiliares = generarListaAuxiliaresReleTermico(c);
                auxiliares.forEach(aux => {
                    if (aux.tipo === 'NC' && !tripped) {
                        enlaces.push([aux.pinTop, aux.pinBot]);
                    } else if (aux.tipo === 'NA' && tripped) {
                        enlaces.push([aux.pinTop, aux.pinBot]);
                    }
                });
            }
            return enlaces;
        },
        draw(ctx, c, st, sim) {
            dibujarReleTermico3PCompleto(ctx, c, st, sim);
        }
    },
    
    // --- 4. CONTACTORES Y CONTACTOS AUXILIARES ---
        CONTACTOR_3P: {
        categoria: 'Contactores y Relés',
        nombre: 'Contactor Fuerza 3P',
        prefijo: 'KM',
        defaultTag: 'KM1',
        powerCurrentType: 'AC',
        powerVoltageMax: 400,
        ratedCurrent: 18,
        utilCategory: 'AC-3',
        coilCurrentType: 'AC',
        coilVoltage: 220,
        hasCoilPins: false,
        maxAuxContacts: 6,
        auxNA: 1,
        auxNC: 1,
        auxCurrentType: 'AC_DC',
        auxVoltageMax: 250,
        showAuxPins: false,
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 0,   dy: -40 },
            { id: '4', label: '4', dx: 0,   dy: 40 },
            { id: '5', label: '5', dx: 20,  dy: -40 },
            { id: '6', label: '6', dx: 20,  dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesContactor3P(c);
        },
        links(c, sim) {
            const on = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
            const enlaces = on ? [['1', '2'], ['3', '4'], ['5', '6']] : [];

            if (c.showAuxPins) {
                const auxiliares = generarListaAuxiliaresContactor(c);
                auxiliares.forEach(aux => {
                    if (aux.tipo === 'NA' && on) {
                        enlaces.push([aux.pinTop, aux.pinBot]);
                    } else if (aux.tipo === 'NC' && !on) {
                        enlaces.push([aux.pinTop, aux.pinBot]);
                    }
                });
            }
            return enlaces;
        },
        draw(ctx, c, st, sim) {
            dibujarContactor3PCompleto(ctx, c, st, sim);
        }
    },
    
    CONTACTO_NA: {
        categoria: 'Contactores y Relés',
        nombre: 'Contacto Aux. NA (13-14)',
        prefijo: 'KM',
        defaultTag: 'KM1',
        pins: [
            { id: '13', label: '13', dx: 0, dy: -40 },
            { id: '14', label: '14', dx: 0, dy: 40 }
        ],
        links: (c, sim) => (evaluarEstadoVinculado(c.tag, sim) ? [['13', '14']] : []),
        draw(ctx, c, st, sim) {
            const on = evaluarEstadoVinculado(c.tag, sim);
            dibujarContactoAuxiliar(ctx, on, false, on ? '#22c55e' : st.stroke);
        }
    },
    CONTACTO_NC: {
        categoria: 'Contactores y Relés',
        nombre: 'Contacto Aux. NC (21-22)',
        prefijo: 'KM',
        defaultTag: 'KM1',
        pins: [
            { id: '21', label: '21', dx: 0, dy: -40 },
            { id: '22', label: '22', dx: 0, dy: 40 }
        ],
        links: (c, sim) => (!evaluarEstadoVinculado(c.tag, sim) ? [['21', '22']] : []),
        draw(ctx, c, st, sim) {
            const on = evaluarEstadoVinculado(c.tag, sim);
            dibujarContactoAuxiliar(ctx, !on, true, !on ? st.stroke : '#f59e0b');
        }
    },
        CONTACTO_TON_NA: {
        categoria: 'Contactores y Relés',
        nombre: 'Contacto Temp. NA (67-68)',
        prefijo: 'KT',
        defaultTag: 'KT1',
        pins: [
            { id: '67', label: '67', dx: 0, dy: -40 },
            { id: '68', label: '68', dx: 0, dy: 40 }
        ],
        links: (c, sim) => (Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag)) ? [['67', '68']] : []),
        draw(ctx, c, st, sim) {
            const on = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
            dibujarContactoAuxiliar(ctx, on, false, on ? '#22c55e' : st.stroke);
            ctx.beginPath();
            ctx.arc(-8, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
            ctx.stroke();
        }
    },
    CONTACTO_TON_NC: {
        categoria: 'Contactores y Relés',
        nombre: 'Contacto Temp. NC (55-56)',
        prefijo: 'KT',
        defaultTag: 'KT1',
        pins: [
            { id: '55', label: '55', dx: 0, dy: -40 },
            { id: '56', label: '56', dx: 0, dy: 40 }
        ],
        links: (c, sim) => (!Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag)) ? [['55', '56']] : []),
        draw(ctx, c, st, sim) {
            const on = Boolean(sim && sim.energizedTags && sim.energizedTags.has(c.tag));
            dibujarContactoAuxiliar(ctx, !on, true, !on ? st.stroke : '#f59e0b');
            ctx.beginPath();
            ctx.arc(-8, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
            ctx.stroke();
        }
    },
    

        // --- 5. BOBINAS Y TEMPORIZADORES ---
    BOBINA_KM: {
        categoria: 'Bobinas y Timers',
        nombre: 'Bobina Contactor / Relé (A1-A2)',
        keywords: 'bobina contactor rele auxiliar mando electromagnetica biestable supresor a1 a2 a3',
        prefijo: 'KM',
        defaultTag: 'KM1',
        isCoil: 'NORMAL',
        coilRole: 'CONTACTOR',
        coilTech: 'STD_ACDC',
        coilCurrentType: 'AC',
        coilVoltage: 220,
        coilVoltageAlt: 110,
        coilFrequency: '50/60',
        coilTerminals: '2_BORNES',
        pickupPct: 80,
        dropoutPct: 35,
        pullInMs: 40,
        holdingVaW: 7.5,
        suppressorType: 'NINGUNO',
        coilFaultMode: 'OK',
        syncWithContactor: true,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesBobinaKM(c);
        },
        draw(ctx, c, st, sim) {
            dibujarBobinaKMCompleta(ctx, c, st, sim);
        }
    },
    BOBINA_TON: {
        categoria: 'Bobinas y Timers',
        nombre: 'Temporizador TON (Ret. Conexión)',
        keywords: 'temporizador timer ton retardo conexion trabajo kt',
        prefijo: 'KT',
        defaultTag: 'KT1',
        isCoil: 'TON',
        timerMode: 'TON',
        timerTech: 'ELECTRONICO',
        timeScale: '0.1_30S',
        defaultDelayMs: 3000,
        defaultOffDelayMs: 3000,
        defaultTransitionMs: 50,
        resetBehavior: 'INSTANT',
        coilCurrentType: 'AC',
        coilVoltage: 220,
        timerContactConfig: '1NA_1NC',
        auxCurrentType: 'AC_DC',
        auxVoltageMax: 250,
        showTimerPins: false,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesTemporizador(c);
        },
        links(c, sim) {
            return obtenerEnlacesTemporizador(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarTemporizadorCompleto(ctx, c, st, sim);
        }
    },
    BOBINA_TOF: {
        categoria: 'Bobinas y Timers',
        nombre: 'Temporizador TOF (Ret. Desconexión)',
        keywords: 'temporizador timer tof retardo desconexion reposo kt',
        prefijo: 'KT',
        defaultTag: 'KT1',
        isCoil: 'TOF',
        timerMode: 'TOF',
        timerTech: 'ELECTRONICO',
        timeScale: '0.1_30S',
        defaultDelayMs: 3000,
        defaultOffDelayMs: 3000,
        defaultTransitionMs: 50,
        resetBehavior: 'INSTANT',
        coilCurrentType: 'AC',
        coilVoltage: 220,
        timerContactConfig: '1NA_1NC',
        auxCurrentType: 'AC_DC',
        auxVoltageMax: 250,
        showTimerPins: false,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesTemporizador(c);
        },
        links(c, sim) {
            return obtenerEnlacesTemporizador(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarTemporizadorCompleto(ctx, c, st, sim);
        }
    },
    TEMPORIZADOR_MULTI: {
        categoria: 'Bobinas y Timers',
        nombre: 'Relé Temporizador Multifunción (KT)',
        keywords: 'temporizador multifuncion estrella triangulo intermitente pulso paso ton tof kt',
        prefijo: 'KT',
        defaultTag: 'KT1',
        isCoil: 'MULTI',
        timerMode: 'STAR_DELTA',
        timerTech: 'ELECTRONICO',
        timeScale: '0.1_30S',
        defaultDelayMs: 4000,
        defaultOffDelayMs: 2000,
        defaultTransitionMs: 50,
        resetBehavior: 'INSTANT',
        coilCurrentType: 'AC_DC',
        coilVoltage: 220,
        timerContactConfig: '1_CO',
        auxCurrentType: 'AC_DC',
        auxVoltageMax: 250,
        showTimerPins: false,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesTemporizador(c);
        },
        links(c, sim) {
            return obtenerEnlacesTemporizador(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarTemporizadorCompleto(ctx, c, st, sim);
        }
    },
    

    // --- 6. PULSADORES, SELECTORES Y FINALES DE CARRERA ---
    PULSADOR_NA: {
        categoria: 'Mando y Sensores',
        nombre: 'Pulsador Marcha NA (3-4)',
        prefijo: 'S',
        defaultTag: 'S1',
        interactive: 'MOMENTARY_NA',
        defaultClosed: false,
        pins: [
            { id: '3', label: '3', dx: 0, dy: -40 },
            { id: '4', label: '4', dx: 0, dy: 40 }
        ],
        links: (c) => (c.closed ? [['3', '4']] : []),
        draw(ctx, c, st) {
            dibujarContactoAuxiliar(ctx, c.closed, false, c.closed ? '#22c55e' : st.stroke);
            ctx.strokeStyle = c.closed ? '#22c55e' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(-18, -6); ctx.lineTo(-18, 6);
            ctx.moveTo(-18, 0); ctx.lineTo(c.closed ? 0 : -6, 0);
            ctx.stroke();
        }
    },
    PULSADOR_NC: {
        categoria: 'Mando y Sensores',
        nombre: 'Pulsador Paro NC (1-2)',
        prefijo: 'S',
        defaultTag: 'S0',
        interactive: 'MOMENTARY_NC',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: 0, dy: -40 },
            { id: '2', label: '2', dx: 0, dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2']] : []),
        draw(ctx, c, st) {
            dibujarContactoAuxiliar(ctx, c.closed, true, c.closed ? st.stroke : '#ef4444');
            ctx.strokeStyle = c.closed ? st.stroke : '#ef4444';
            ctx.beginPath();
            ctx.moveTo(-18, -6); ctx.lineTo(-18, 6);
            ctx.moveTo(-18, 0); ctx.lineTo(c.closed ? -3 : 4, 0);
            ctx.stroke();
        }
    },
    SELECTOR_01: {
        categoria: 'Mando y Sensores',
        nombre: 'Selector Rotativo 0-1',
        prefijo: 'SA',
        defaultTag: 'SA1',
        interactive: 'TOGGLE',
        defaultClosed: false,
        pins: [
            { id: '3', label: '3', dx: 0, dy: -40 },
            { id: '4', label: '4', dx: 0, dy: 40 }
        ],
        links: (c) => (c.closed ? [['3', '4']] : []),
        draw(ctx, c, st) {
            dibujarContactoAuxiliar(ctx, c.closed, false, c.closed ? '#22c55e' : st.stroke);
            ctx.strokeStyle = c.closed ? '#22c55e' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(-18, -7); ctx.lineTo(-12, 0); ctx.lineTo(-18, 7);
            ctx.moveTo(-12, 0); ctx.lineTo(c.closed ? 0 : -5, 0);
            ctx.stroke();
        }
    },
    SETA_EMERGENCIA: {
        categoria: 'Mando y Sensores',
        nombre: 'Seta Emergencia (Retención)',
        prefijo: 'SE',
        defaultTag: 'SE1',
        interactive: 'LATCH_NC',
        defaultClosed: true,
        pins: [
            { id: '1', label: '1', dx: 0, dy: -40 },
            { id: '2', label: '2', dx: 0, dy: 40 }
        ],
        links: (c) => (c.closed ? [['1', '2']] : []),
        draw(ctx, c, st) {
            dibujarContactoAuxiliar(ctx, c.closed, true, c.closed ? '#ef4444' : '#f59e0b');
            ctx.strokeStyle = '#ef4444';
            ctx.fillStyle = 'rgba(239,68,68,0.25)';
            ctx.beginPath();
            ctx.arc(-16, 0, 8, Math.PI * 0.5, Math.PI * 1.5);
            ctx.fill(); ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-16, 0); ctx.lineTo(c.closed ? -3 : 4, 0);
            ctx.stroke();
        }
    },
    FINAL_CARRERA: {
        categoria: 'Mando y Sensores',
        nombre: 'Final de Carrera (11-12/14)',
        prefijo: 'FC',
        defaultTag: 'FC1',
        interactive: 'TOGGLE',
        defaultClosed: false,
        pins: [
            { id: '11', label: '11', dx: 0,   dy: -40 },
            { id: '12', label: '12', dx: -20, dy: 40 },
            { id: '14', label: '14', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['11', '14']] : [['11', '12']]),
        draw(ctx, c, st) {
            ctx.strokeStyle = c.closed ? '#22c55e' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(0, -14);
            ctx.moveTo(-20, 40); ctx.lineTo(-20, 14); ctx.lineTo(-12, 14);
            ctx.moveTo(20, 40); ctx.lineTo(20, 14);
            ctx.moveTo(0, -14);
            if (c.closed) ctx.lineTo(20, 14);
            else ctx.lineTo(-16, 14);
            ctx.stroke();
            ctx.beginPath(); ctx.arc(-16, -2, 4, 0, Math.PI * 2); ctx.stroke();
        }
    },

    // --- 7. SEÑALIZACIÓN Y MOTORES ---
    PILOTO: {
        categoria: 'Cargas y Pilotos',
        nombre: 'Piloto Luminoso (H)',
        prefijo: 'H',
        defaultTag: 'H1',
        defaultColor: '#22c55e',
        isPilot: true,
        pins: [
            { id: 'X1', label: 'X1', dx: 0, dy: -40 },
            { id: 'X2', label: 'X2', dx: 0, dy: 40 }
        ],
        draw(ctx, c, st, sim) {
            const lit = sim && sim.litComponents.has(c.id);
            const col = c.color || '#22c55e';
            ctx.strokeStyle = st.stroke;
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(0, -16);
            ctx.moveTo(0, 16); ctx.lineTo(0, 40);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            if (lit) {
                ctx.fillStyle = col;
                ctx.fill();
            }
            ctx.strokeStyle = lit ? col : st.stroke;
            ctx.stroke();

            ctx.strokeStyle = lit ? '#ffffff' : st.stroke;
            ctx.beginPath();
            ctx.moveTo(-11, -11); ctx.lineTo(11, 11);
            ctx.moveTo(11, -11); ctx.lineTo(-11, 11);
            ctx.stroke();
        }
    },
        MOTOR_1F: {
        categoria: 'Cargas y Pilotos',
        nombre: 'Motor Monofásico 1~',
        prefijo: 'M',
        defaultTag: 'M1',
        isMotor1F: true,
        defaultPowerKw: 1.1,
        defaultNominalVoltage: 220,
        defaultFrequency: 50,
        defaultPoles: 2,
        defaultSlipPct: 4.0,
        defaultCosPhi: 0.85,
        defaultEfficiencyClass: 'IE2',
        defaultStartCurrentMult: 5.5,
        defaultStartType1F: 'PSC',
        defaultDutyType: 'S1',
        defaultInsulationClass: 'F',
        defaultThermalSensor: 'NINGUNA',
        defaultMounting: 'B3',
        defaultIpRating: 'IP55',
        defaultCooling: 'IC411',
        defaultMechanicalLoadPct: 85,
        pins: [
            { id: 'U1', label: 'U1', dx: -20, dy: -40 },
            { id: 'U2', label: 'U2', dx: 0,   dy: -40 },
            { id: 'PE', label: 'PE', dx: 20,  dy: -40 }
        ],
        getPins(c) {
            return obtenerPinesMotor(c);
        },
        links(c, sim) {
            return obtenerEnlacesInternosMotor(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarMotor1FCompleto(ctx, c, st, sim);
        }
    },
    MOTOR_3F: {
        categoria: 'Cargas y Pilotos',
        nombre: 'Motor Trifásico 3~',
        prefijo: 'M',
        defaultTag: 'M1',
        isMotor3F: true,
        defaultPowerKw: 2.2,
        defaultNominalVoltage: 380,
        defaultFrequency: 50,
        defaultPoles: 4,
        defaultSlipPct: 3.5,
        defaultCosPhi: 0.84,
        defaultEfficiencyClass: 'IE3',
        defaultStartCurrentMult: 6.5,
        defaultInternalConn: 'Y',
        defaultDutyType: 'S1',
        defaultInsulationClass: 'F',
        defaultThermalSensor: 'NINGUNA',
        defaultMounting: 'B3',
        defaultIpRating: 'IP55',
        defaultCooling: 'IC411',
        defaultMechanicalLoadPct: 85,
        pins: [
            { id: 'U1', label: 'U',  dx: -20, dy: -40 },
            { id: 'V1', label: 'V',  dx: 0,   dy: -40 },
            { id: 'W1', label: 'W',  dx: 20,  dy: -40 },
            { id: 'PE', label: 'PE', dx: 40,  dy: -40 }
        ],
        getPins(c) {
            return obtenerPinesMotor(c);
        },
        links(c, sim) {
            return obtenerEnlacesInternosMotor(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarMotor3FCompleto(ctx, c, st, sim);
        }
    },
        MOTOR_3F_6B: {
        categoria: 'Cargas y Pilotos',
        nombre: 'Motor 3~ 6 Bornes (Y-Δ)',
        prefijo: 'M',
        defaultTag: 'M1',
        isMotor3F6B: true,
        defaultPowerKw: 4.0,
        defaultDualVoltage: '380/660',
        defaultFrequency: 50,
        defaultPoles: 4,
        defaultSlipPct: 3.2,
        defaultCosPhi: 0.85,
        defaultEfficiencyClass: 'IE3',
        defaultStartCurrentMult: 6.8,
        defaultTerminalBridge: 'EXTERNO',
        defaultDutyType: 'S1',
        defaultInsulationClass: 'F',
        defaultThermalSensor: 'NINGUNA',
        defaultMounting: 'B3',
        defaultIpRating: 'IP55',
        defaultCooling: 'IC411',
        defaultMechanicalLoadPct: 85,
        pins: [
            { id: 'U1', label: 'U1', dx: -20, dy: -40 },
            { id: 'V1', label: 'V1', dx: 0,   dy: -40 },
            { id: 'W1', label: 'W1', dx: 20,  dy: -40 },
            { id: 'PE', label: 'PE', dx: 40,  dy: -40 },
            { id: 'W2', label: 'W2', dx: -20, dy: 40 },
            { id: 'U2', label: 'U2', dx: 0,   dy: 40 },
            { id: 'V2', label: 'V2', dx: 20,  dy: 40 }
        ],
        getPins(c) {
            return obtenerPinesMotor(c);
        },
        links(c, sim) {
            return obtenerEnlacesInternosMotor(c, sim);
        },
        draw(ctx, c, st, sim) {
            dibujarMotor3F6BCompleto(ctx, c, st, sim);
        }
    },

    // --- 8. TANQUES Y CONTROL DE NIVEL ---
    TANQUE_ELEVADO: {
        categoria: 'Tanques',
        nombre: 'Tanque Elevado / Superior (Nivel)',
        keywords: 'tanque elevado agua superior flotante boya nivel bomba llenado',
        prefijo: 'B',
        defaultTag: 'B1',
        interactive: 'TOGGLE',
        defaultClosed: false, // false = nivel bajo (11-12 cerrado, pide agua) | true = lleno (11-14 cerrado)
        pins: [
            { id: '11', label: '11', dx: 0,   dy: -40 },
            { id: '12', label: '12', dx: -20, dy: 40 },
            { id: '14', label: '14', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['11', '14']] : [['11', '12']]),
        draw(ctx, c, st) {
            const lleno = Boolean(c.closed);
            const col = lleno ? '#06b6d4' : st.stroke;

            // Recipiente tanque elevado
            ctx.strokeStyle = st.stroke;
            ctx.strokeRect(-22, -16, 44, 30);

            // Nivel de agua interior
            ctx.fillStyle = lleno ? 'rgba(6, 182, 212, 0.35)' : 'rgba(6, 182, 212, 0.14)';
            const hAgua = lleno ? 22 : 8;
            ctx.fillRect(-20, 13 - hAgua, 40, hAgua);

            // Boya interna
            ctx.fillStyle = lleno ? '#22c55e' : '#f59e0b';
            ctx.beginPath();
            ctx.arc(10, lleno ? -6 : 6, 4, 0, Math.PI * 2);
            ctx.fill();

            // Bornes 11 (arriba), 12 (izquierda abajo), 14 (derecha abajo)
            ctx.strokeStyle = col;
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(0, -16);
            ctx.moveTo(-20, 40); ctx.lineTo(-20, 14);
            ctx.moveTo(20, 40); ctx.lineTo(20, 14);
            ctx.stroke();

            // Indicador estado nivel
            ctx.fillStyle = lleno ? '#06b6d4' : st.text;
            ctx.font = 'bold 7.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(lleno ? 'MAX' : 'MIN', -5, -4);
        }
    },
    TANQUE_CISTERNA: {
        categoria: 'Tanques',
        nombre: 'Tanque Cisterna / Inferior (Nivel)',
        keywords: 'cisterna tanque inferior agua pozo reserva flotante nivel',
        prefijo: 'B',
        defaultTag: 'B2',
        interactive: 'TOGGLE',
        defaultClosed: true, // true = cisterna con agua (11-14 cerrado habilita marcha) | false = vacía (11-12)
        pins: [
            { id: '11', label: '11', dx: 0,   dy: -40 },
            { id: '12', label: '12', dx: -20, dy: 40 },
            { id: '14', label: '14', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['11', '14']] : [['11', '12']]),
        draw(ctx, c, st) {
            const conAgua = Boolean(c.closed);
            const col = conAgua ? '#22c55e' : '#ef4444';

            // Recipiente cisterna abierto arriba
            ctx.strokeStyle = st.stroke;
            ctx.beginPath();
            ctx.moveTo(-22, -16);
            ctx.lineTo(-22, 14);
            ctx.lineTo(22, 14);
            ctx.lineTo(22, -16);
            ctx.stroke();

            // Nivel de agua
            ctx.fillStyle = conAgua ? 'rgba(59, 130, 246, 0.35)' : 'rgba(239, 68, 68, 0.16)';
            const hAgua = conAgua ? 21 : 6;
            ctx.fillRect(-20, 13 - hAgua, 40, hAgua);

            // Flotante cisterna
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(10, conAgua ? -5 : 7, 4, 0, Math.PI * 2);
            ctx.fill();

            // Bornes 11, 12, 14
            ctx.strokeStyle = col;
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(0, -10);
            ctx.moveTo(-20, 40); ctx.lineTo(-20, 14);
            ctx.moveTo(20, 40); ctx.lineTo(20, 14);
            ctx.stroke();

            ctx.fillStyle = conAgua ? '#3b82f6' : '#ef4444';
            ctx.font = 'bold 7.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(conAgua ? 'OK' : 'VACÍO', -5, -2);
        }
    },
    BOYA_NIVEL: {
        categoria: 'Tanques',
        nombre: 'Flotante / Boya de Nivel (11-12/14)',
        keywords: 'boya flotante pera nivel automatico tanque interruptor',
        prefijo: 'SL',
        defaultTag: 'SL1',
        interactive: 'TOGGLE',
        defaultClosed: false,
        pins: [
            { id: '11', label: '11', dx: 0,   dy: -40 },
            { id: '12', label: '12', dx: -20, dy: 40 },
            { id: '14', label: '14', dx: 20,  dy: 40 }
        ],
        links: (c) => (c.closed ? [['11', '14']] : [['11', '12']]),
        draw(ctx, c, st) {
            const on = Boolean(c.closed);
            ctx.strokeStyle = on ? '#22c55e' : st.stroke;

            // Contacto conmutado 11 - 12 / 14
            ctx.beginPath();
            ctx.moveTo(0, -40); ctx.lineTo(0, -14);
            ctx.moveTo(-20, 40); ctx.lineTo(-20, 14); ctx.lineTo(-10, 14);
            ctx.moveTo(20, 40); ctx.lineTo(20, 14);
            ctx.moveTo(0, -14);
            if (on) ctx.lineTo(20, 14);
            else ctx.lineTo(-14, 14);
            ctx.stroke();

            // Enlace mecánico + Boya flotante IEC
            ctx.save();
            ctx.setLineDash([2, 2]);
            ctx.beginPath();
            ctx.moveTo(-4, 0); ctx.lineTo(-15, 0);
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = on ? 'rgba(6, 182, 212, 0.35)' : 'transparent';
            ctx.beginPath();
            ctx.arc(-19, on ? -3 : 3, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
    }
};


// ==========================================================================
// HELPERS DE DIBUJO VECTORIAL IEC
// ==========================================================================
function dibujarBloqueConvertidorIEC(ctx, col, on, topMode, botMode, textCol) {
    ctx.strokeStyle = col;
    [-20, 20].forEach(x => {
        ctx.beginPath();
        ctx.moveTo(x, -40); ctx.lineTo(x, -20);
        ctx.moveTo(x, 20);  ctx.lineTo(x, 40);
        ctx.stroke();
    });

    ctx.fillStyle = on ? 'rgba(34, 197, 94, 0.18)' : 'transparent';
    ctx.fillRect(-28, -20, 56, 40);
    ctx.strokeRect(-28, -20, 56, 40);

    // Diagonal IEC 60617
    ctx.beginPath();
    ctx.moveTo(-28, 20);
    ctx.lineTo(28, -20);
    ctx.stroke();

    // Símbolo superior izquierdo (-13, -8)
    dibujarSignoCorriente(ctx, -13, -8, topMode, on ? '#22c55e' : textCol);
    // Símbolo inferior derecho (13, 8)
    dibujarSignoCorriente(ctx, 13, 8, botMode, on ? '#22c55e' : textCol);
}

function dibujarSignoCorriente(ctx, cx, cy, mode, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    if (mode === 'AC') {
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy);
        ctx.bezierCurveTo(cx - 4, cy - 6, cx - 1, cy - 6, cx, cy);
        ctx.bezierCurveTo(cx + 1, cy + 6, cx + 4, cy + 6, cx + 7, cy);
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 2); ctx.lineTo(cx + 7, cy - 2);
        ctx.moveTo(cx - 7, cy + 2); ctx.lineTo(cx - 3, cy + 2);
        ctx.moveTo(cx - 1, cy + 2); ctx.lineTo(cx + 3, cy + 2);
        ctx.moveTo(cx + 5, cy + 2); ctx.lineTo(cx + 7, cy + 2);
        ctx.stroke();
    }
    ctx.restore();
}

function dibujarTransformadorIEC(ctx, col, on, dir) {
    ctx.strokeStyle = col;
    // Terminales Primario (arriba) y Secundario (abajo)
    ctx.beginPath();
    ctx.moveTo(-20, -40); ctx.lineTo(-20, -22); ctx.lineTo(-6, -22);
    ctx.moveTo(20, -40);  ctx.lineTo(20, -22);  ctx.lineTo(6, -22);

    ctx.moveTo(-20, 40); ctx.lineTo(-20, 22); ctx.lineTo(-6, 22);
    ctx.moveTo(20, 40);  ctx.lineTo(20, 22);  ctx.lineTo(6, 22);
    ctx.stroke();

    // Dos devanados circulares entrelazados IEC 60617
    ctx.fillStyle = on ? 'rgba(34, 197, 94, 0.16)' : 'transparent';
    ctx.beginPath(); ctx.arc(0, -9, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 9, 13, 0, Math.PI * 2);  ctx.fill(); ctx.stroke();

    // Flecha indicadora de elevación (↑) o reducción (↓)
    ctx.save();
    ctx.strokeStyle = dir === 'UP' ? '#f59e0b' : '#06b6d4';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    if (dir === 'DOWN') {
        ctx.moveTo(-21, -8); ctx.lineTo(-21, 8);
        ctx.moveTo(-24, 4);  ctx.lineTo(-21, 8); ctx.lineTo(-18, 4);
    } else {
        ctx.moveTo(-21, 8);  ctx.lineTo(-21, -8);
        ctx.moveTo(-24, -4); ctx.lineTo(-21, -8); ctx.lineTo(-18, -4);
    }
    ctx.stroke();
    ctx.restore();
}

function dibujarInterruptorPolo(ctx, x, closed, color, tipo) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, -40); ctx.lineTo(x, -14);
    ctx.moveTo(x, 14);  ctx.lineTo(x, 40);
    ctx.stroke();

    ctx.beginPath();
    if (tipo === 'KM') {
        ctx.arc(x, -14, 3, 0, Math.PI * 2);
    } else {
        ctx.moveTo(x - 4, -18); ctx.lineTo(x + 4, -10);
        ctx.moveTo(x + 4, -18); ctx.lineTo(x - 4, -10);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, 14);
    if (closed) ctx.lineTo(x, -14);
    else ctx.lineTo(x - 11, -12);
    ctx.stroke();
}

function dibujarVarillaUnion(ctx, x1, x2, closed, color) {
    const off = closed ? 0 : -5;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x1 + off, 0);
    ctx.lineTo(x2 + off, 0);
    ctx.stroke();
    ctx.restore();
}

function dibujarContactoAuxiliar(ctx, closed, isNC, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -40); ctx.lineTo(0, -14);
    ctx.moveTo(0, 14);  ctx.lineTo(0, 40);
    if (isNC) {
        ctx.moveTo(-6, -14); ctx.lineTo(4, -14);
    }
    ctx.moveTo(0, 14);
    if (closed) ctx.lineTo(isNC ? -3 : 0, -14);
    else ctx.lineTo(12, -12);
    ctx.stroke();
}

function dibujarBobinaBase(ctx, on, strokeDefault, subTipo, progress = 0) {
    const col = on ? '#22c55e' : strokeDefault;
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -40); ctx.lineTo(0, -14);
    ctx.moveTo(0, 14);  ctx.lineTo(0, 40);
    ctx.stroke();

    ctx.fillStyle = on ? 'rgba(34, 197, 94, 0.22)' : 'transparent';
    ctx.fillRect(-16, -14, 32, 28);
    ctx.strokeRect(-16, -14, 32, 28);

    if (subTipo) {
        ctx.fillStyle = col;
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(subTipo, 0, 3);
        if (progress > 0 && progress < 1) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(-15, 10, 30 * progress, 3);
        }
    }
}

function dibujarFlechaGiro(ctx, cx, cy, r, dir, sim = null, mState = null) {
    ctx.save();

    // Caso de rotor bloqueado (carga mecánica >= 200%, 0 RPM)
    if (mState && mState.rpm === 0) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        return;
    }

    const esHorario = dir > 0;
    const colorGiro = esHorario ? '#22c55e' : '#06b6d4'; // Verde = Derecha (CW) | Cian = Izquierda (CCW)

    // Velocidad angular proporcional a RPM reales y velocidad de simulación (1x / 0.25x / 0.05x)
    const rpmFactor = mState && mState.rpm ? Math.max(0.4, mState.rpm / 1450) : 1;
    const basePhase = (sim && typeof sim.spinPhase === 'number')
        ? sim.spinPhase
        : (performance.now() / 120);
    const rotAngle = basePhase * rpmFactor * (esHorario ? 1 : -1);

    // 1. Rotor interno giratorio continuo (muestra el sentido físico real del eje)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotAngle);
    ctx.strokeStyle = colorGiro;
    ctx.lineWidth = 2.1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Arco direccional exterior con punta de flecha sólida en el flanco izquierdo (libre de cables)
    const rArc = r + 5.5;
    const angStart = Math.PI * 0.72;
    const angEnd = Math.PI * 1.28;

    ctx.strokeStyle = colorGiro;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, rArc, angStart, angEnd);
    ctx.stroke();

    // Punta de flecha triangular orientada tangencialmente según sentido de giro
    const tipAng = esHorario ? angEnd : angStart;
    const tipX = cx + Math.cos(tipAng) * rArc;
    const tipY = cy + Math.sin(tipAng) * rArc;

    // Vector tangente unitario: en Canvas (Y hacia abajo), +theta es horario
    const tx = (esHorario ? 1 : -1) * (-Math.sin(tipAng));
    const ty = (esHorario ? 1 : -1) * Math.cos(tipAng);
    const nx = Math.cos(tipAng);
    const ny = Math.sin(tipAng);

    const arrowLen = 6.5;
    const arrowHalfW = 3.4;
    const baseX = tipX - tx * arrowLen;
    const baseY = tipY - ty * arrowLen;

    ctx.fillStyle = colorGiro;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX + nx * arrowHalfW, baseY + ny * arrowHalfW);
    ctx.lineTo(baseX - nx * arrowHalfW, baseY - ny * arrowHalfW);
    ctx.closePath();
    ctx.fill();

    // 3. Pulso luminoso viajando desde la cola hacia la punta de la flecha
    const tProg = ((basePhase * rpmFactor * 0.35) % 1 + 1) % 1;
    const pulseAng = esHorario
        ? angStart + tProg * (angEnd - angStart)
        : angEnd - tProg * (angEnd - angStart);
    ctx.beginPath();
    ctx.arc(cx + Math.cos(pulseAng) * rArc, cy + Math.sin(pulseAng) * rArc, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();

    // 4. Indicador compacto de sentido junto al arco (↻ DER / ↺ IZQ)
    ctx.font = 'bold 8.5px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = colorGiro;
    ctx.fillText(esHorario ? '↻ DER' : '↺ IZQ', cx - rArc - 4, cy + 3);

    ctx.restore();
}


// ==========================================================================
// PLANTILLAS DE CIRCUITOS (TODAS EN MÚLTIPLOS EXACTOS DE 20PX)
// ==========================================================================
const PLANTILLAS_CIRCUITOS = {
    ARRANQUE_DIRECTO: {
        nombre: 'Arranque Directo 3F + Relé Térmico',
        components: [
            { id: 'c1',  type: 'ALIM_3F_PE',      tag: 'RED 380V', voltage: 380, x: 160, y: 60,  rot: 0 },
            { id: 'c2',  type: 'GUARDAMOTOR_3P',  tag: 'QM1',      x: 140, y: 160, rot: 0, closed: true },
            { id: 'c3',  type: 'CONTACTOR_3P',    tag: 'KM1',      x: 140, y: 260, rot: 0 },
            { id: 'c4',  type: 'RELE_TERMICO_3P', tag: 'F1',       x: 140, y: 360, rot: 0, closed: true },
            { id: 'c5',  type: 'MOTOR_3F',        tag: 'M1',       x: 140, y: 480, rot: 0 },

            { id: 'c6',  type: 'TERMICA_2P',      tag: 'Q2',       x: 340, y: 160, rot: 0, closed: true },
            { id: 'c7',  type: 'CONTACTO_NC',     tag: 'F1',       x: 320, y: 260, rot: 0 },
            { id: 'c8',  type: 'PULSADOR_NC',     tag: 'S0',       x: 320, y: 360, rot: 0, closed: true },
            { id: 'c9',  type: 'PULSADOR_NA',     tag: 'S1',       x: 320, y: 460, rot: 0, closed: false },
            { id: 'c10', type: 'CONTACTO_NA',     tag: 'KM1',      x: 400, y: 460, rot: 0 },
            { id: 'c11', type: 'BOBINA_KM',       tag: 'KM1',      x: 320, y: 560, rot: 0 },
            { id: 'c12', type: 'PILOTO',          tag: 'H1',       x: 400, y: 560, rot: 0, color: '#22c55e' },
            { id: 'c13', type: 'CONTACTO_NA',     tag: 'F1',       x: 480, y: 360, rot: 0 },
            { id: 'c14', type: 'PILOTO',          tag: 'H2',       x: 480, y: 560, rot: 0, color: '#ef4444' }
        ],
        wires: [
            { x1: 120, y1: 80,  x2: 120, y2: 120 },
            { x1: 140, y1: 80,  x2: 140, y2: 120 },
            { x1: 160, y1: 80,  x2: 160, y2: 120 },
            { x1: 200, y1: 80,  x2: 200, y2: 440 },
            { x1: 200, y1: 440, x2: 180, y2: 440 },

            { x1: 120, y1: 200, x2: 120, y2: 220 },
            { x1: 140, y1: 200, x2: 140, y2: 220 },
            { x1: 160, y1: 200, x2: 160, y2: 220 },

            { x1: 120, y1: 300, x2: 120, y2: 320 },
            { x1: 140, y1: 300, x2: 140, y2: 320 },
            { x1: 160, y1: 300, x2: 160, y2: 320 },

            { x1: 120, y1: 400, x2: 120, y2: 440 },
            { x1: 140, y1: 400, x2: 140, y2: 440 },
            { x1: 160, y1: 400, x2: 160, y2: 440 },

            { x1: 120, y1: 100, x2: 320, y2: 100 },
            { x1: 320, y1: 100, x2: 320, y2: 120 },
            { x1: 180, y1: 80,  x2: 180, y2: 120 },
            { x1: 180, y1: 120, x2: 360, y2: 120 },

            { x1: 320, y1: 200, x2: 320, y2: 220 },
            { x1: 320, y1: 300, x2: 320, y2: 320 },
            { x1: 320, y1: 400, x2: 320, y2: 420 },
            { x1: 320, y1: 400, x2: 400, y2: 400 },
            { x1: 400, y1: 400, x2: 400, y2: 420 },

            { x1: 320, y1: 500, x2: 320, y2: 520 },
            { x1: 320, y1: 500, x2: 400, y2: 500 },
            { x1: 400, y1: 500, x2: 400, y2: 520 },

            { x1: 320, y1: 220, x2: 480, y2: 220 },
            { x1: 480, y1: 220, x2: 480, y2: 320 },
            { x1: 480, y1: 400, x2: 480, y2: 520 },

            { x1: 360, y1: 200, x2: 540, y2: 200 },
            { x1: 540, y1: 200, x2: 540, y2: 600 },
            { x1: 540, y1: 600, x2: 320, y2: 600 }
        ]
    },

    INVERSION_GIRO: {
        nombre: 'Inversión de Giro 3F (KM1 / KM2)',
        components: [
            { id: 'ig1',  type: 'ALIM_3F_PE',   tag: 'RED 380V', voltage: 380, x: 160, y: 60,  rot: 0 },
            { id: 'ig2',  type: 'TERMICA_3P',   tag: 'Q1',       x: 140, y: 160, rot: 0, closed: true },
            { id: 'ig3',  type: 'CONTACTOR_3P', tag: 'KM1',      x: 140, y: 300, rot: 0 },
            { id: 'ig4',  type: 'CONTACTOR_3P', tag: 'KM2',      x: 240, y: 300, rot: 0 },
            { id: 'ig5',  type: 'MOTOR_3F',     tag: 'M1',       x: 140, y: 460, rot: 0 },

            { id: 'ig6',  type: 'TERMICA_2P',   tag: 'Q2',       x: 380, y: 160, rot: 0, closed: true },
            { id: 'ig7',  type: 'PULSADOR_NC',  tag: 'S0',       x: 360, y: 260, rot: 0, closed: true },
            { id: 'ig8',  type: 'PULSADOR_NA',  tag: 'S1',       x: 360, y: 360, rot: 0, closed: false },
            { id: 'ig9',  type: 'CONTACTO_NA',  tag: 'KM1',      x: 420, y: 360, rot: 0 },
            { id: 'ig10', type: 'CONTACTO_NC',  tag: 'KM2',      x: 360, y: 460, rot: 0 },
            { id: 'ig11', type: 'BOBINA_KM',    tag: 'KM1',      x: 360, y: 560, rot: 0 },

            { id: 'ig12', type: 'PULSADOR_NA',  tag: 'S2',       x: 500, y: 360, rot: 0, closed: false },
            { id: 'ig13', type: 'CONTACTO_NA',  tag: 'KM2',      x: 560, y: 360, rot: 0 },
            { id: 'ig14', type: 'CONTACTO_NC',  tag: 'KM1',      x: 500, y: 460, rot: 0 },
            { id: 'ig15', type: 'BOBINA_KM',    tag: 'KM2',      x: 500, y: 560, rot: 0 }
        ],
        wires: [
            { x1: 120, y1: 80,  x2: 120, y2: 120 },
            { x1: 140, y1: 80,  x2: 140, y2: 120 },
            { x1: 160, y1: 80,  x2: 160, y2: 120 },
            { x1: 200, y1: 80,  x2: 200, y2: 420 },
            { x1: 200, y1: 420, x2: 180, y2: 420 },

            { x1: 120, y1: 200, x2: 120, y2: 260 },
            { x1: 140, y1: 200, x2: 140, y2: 260 },
            { x1: 160, y1: 200, x2: 160, y2: 260 },

            { x1: 120, y1: 240, x2: 220, y2: 240 }, { x1: 220, y1: 240, x2: 220, y2: 260 },
            { x1: 140, y1: 220, x2: 240, y2: 220 }, { x1: 240, y1: 220, x2: 240, y2: 260 },
            { x1: 160, y1: 200, x2: 260, y2: 200 }, { x1: 260, y1: 200, x2: 260, y2: 260 },

            { x1: 120, y1: 340, x2: 120, y2: 420 },
            { x1: 140, y1: 340, x2: 140, y2: 420 },
            { x1: 160, y1: 340, x2: 160, y2: 420 },

            { x1: 220, y1: 340, x2: 220, y2: 400 }, { x1: 220, y1: 400, x2: 160, y2: 400 },
            { x1: 240, y1: 340, x2: 240, y2: 380 }, { x1: 240, y1: 380, x2: 140, y2: 380 },
            { x1: 260, y1: 340, x2: 260, y2: 360 }, { x1: 260, y1: 360, x2: 120, y2: 360 },

            { x1: 120, y1: 100, x2: 360, y2: 100 }, { x1: 360, y1: 100, x2: 360, y2: 120 },
            { x1: 180, y1: 80,  x2: 180, y2: 120 }, { x1: 180, y1: 120, x2: 400, y2: 120 },

            { x1: 360, y1: 200, x2: 360, y2: 220 },
            { x1: 360, y1: 300, x2: 360, y2: 320 },
            { x1: 360, y1: 300, x2: 420, y2: 300 }, { x1: 420, y1: 300, x2: 420, y2: 320 },
            { x1: 360, y1: 400, x2: 360, y2: 420 },
            { x1: 360, y1: 400, x2: 420, y2: 400 },
            { x1: 360, y1: 500, x2: 360, y2: 520 },

            { x1: 360, y1: 300, x2: 500, y2: 300 }, { x1: 500, y1: 300, x2: 500, y2: 320 },
            { x1: 500, y1: 300, x2: 560, y2: 300 }, { x1: 560, y1: 300, x2: 560, y2: 320 },
            { x1: 500, y1: 400, x2: 500, y2: 420 },
            { x1: 500, y1: 400, x2: 560, y2: 400 },
            { x1: 500, y1: 500, x2: 500, y2: 520 },

            { x1: 400, y1: 200, x2: 600, y2: 200 }, { x1: 600, y1: 200, x2: 600, y2: 600 },
            { x1: 600, y1: 600, x2: 360, y2: 600 }
        ]
    },

    ESTRELLA_TRIANGULO: {
        nombre: 'Estrella-Triángulo Automático (Y-Δ)',
        components: [
            { id: 'yd1',  type: 'ALIM_3F_PE',      tag: 'RED 380V', voltage: 380, x: 160, y: 60,  rot: 0 },
            { id: 'yd2',  type: 'TERMICA_3P',      tag: 'Q1',       x: 140, y: 160, rot: 0, closed: true },
            { id: 'yd3',  type: 'CONTACTOR_3P',    tag: 'KM1',      x: 140, y: 280, rot: 0 },
            { id: 'yd4',  type: 'MOTOR_3F_6B',     tag: 'M1',       x: 140, y: 400, rot: 0 },
            { id: 'yd5',  type: 'CONTACTOR_3P',    tag: 'KM3',      x: 260, y: 360, rot: 0 },
            { id: 'yd6',  type: 'CONTACTOR_3P',    tag: 'KM2',      x: 260, y: 500, rot: 0 },

            { id: 'yd7',  type: 'TERMICA_2P',      tag: 'Q2',       x: 400, y: 160, rot: 0, closed: true },
            { id: 'yd8',  type: 'PULSADOR_NC',     tag: 'S0',       x: 380, y: 260, rot: 0, closed: true },
            { id: 'yd9',  type: 'PULSADOR_NA',     tag: 'S1',       x: 380, y: 360, rot: 0, closed: false },
            { id: 'yd10', type: 'CONTACTO_NA',     tag: 'KM1',      x: 440, y: 360, rot: 0 },
            { id: 'yd11', type: 'BOBINA_KM',       tag: 'KM1',      x: 380, y: 560, rot: 0 },
            { id: 'yd12', type: 'BOBINA_TON',      tag: 'KT1',      x: 440, y: 560, rot: 0, delayMs: 3000 },

            { id: 'yd13', type: 'CONTACTO_TON_NC', tag: 'KT1',      x: 520, y: 420, rot: 0 },
            { id: 'yd14', type: 'CONTACTO_NC',     tag: 'KM3',      x: 520, y: 480, rot: 0 },
            { id: 'yd15', type: 'BOBINA_KM',       tag: 'KM2',      x: 520, y: 560, rot: 0 },

            { id: 'yd16', type: 'CONTACTO_TON_NA', tag: 'KT1',      x: 600, y: 420, rot: 0 },
            { id: 'yd17', type: 'CONTACTO_NC',     tag: 'KM2',      x: 600, y: 480, rot: 0 },
            { id: 'yd18', type: 'BOBINA_KM',       tag: 'KM3',      x: 600, y: 560, rot: 0 }
        ],
        wires: [
            { x1: 120, y1: 80,  x2: 120, y2: 120 },
            { x1: 140, y1: 80,  x2: 140, y2: 120 },
            { x1: 160, y1: 80,  x2: 160, y2: 120 },
            { x1: 200, y1: 80,  x2: 200, y2: 360 }, { x1: 200, y1: 360, x2: 180, y2: 360 },

            { x1: 120, y1: 200, x2: 120, y2: 240 },
            { x1: 140, y1: 200, x2: 140, y2: 240 },
            { x1: 160, y1: 200, x2: 160, y2: 240 },

            { x1: 120, y1: 320, x2: 120, y2: 360 },
            { x1: 140, y1: 320, x2: 140, y2: 360 },
            { x1: 160, y1: 320, x2: 160, y2: 360 },

            { x1: 120, y1: 220, x2: 240, y2: 220 }, { x1: 240, y1: 220, x2: 240, y2: 320 },
            { x1: 140, y1: 200, x2: 260, y2: 200 }, { x1: 260, y1: 200, x2: 260, y2: 320 },
            { x1: 160, y1: 240, x2: 280, y2: 240 }, { x1: 280, y1: 240, x2: 280, y2: 320 },

            { x1: 240, y1: 400, x2: 240, y2: 460 }, { x1: 240, y1: 460, x2: 120, y2: 460 }, { x1: 120, y1: 460, x2: 120, y2: 440 },
            { x1: 260, y1: 400, x2: 260, y2: 480 }, { x1: 260, y1: 480, x2: 140, y2: 480 }, { x1: 140, y1: 480, x2: 140, y2: 440 },
            { x1: 280, y1: 400, x2: 280, y2: 500 }, { x1: 280, y1: 500, x2: 160, y2: 500 }, { x1: 160, y1: 500, x2: 160, y2: 440 },

            { x1: 240, y1: 540, x2: 240, y2: 560 },
            { x1: 260, y1: 540, x2: 260, y2: 560 },
            { x1: 280, y1: 540, x2: 280, y2: 560 },
            { x1: 240, y1: 560, x2: 280, y2: 560 },

            { x1: 120, y1: 100, x2: 380, y2: 100 }, { x1: 380, y1: 100, x2: 380, y2: 120 },
            { x1: 180, y1: 80,  x2: 180, y2: 120 }, { x1: 180, y1: 120, x2: 420, y2: 120 },

            { x1: 380, y1: 200, x2: 380, y2: 220 },
            { x1: 380, y1: 300, x2: 380, y2: 320 },
            { x1: 380, y1: 300, x2: 440, y2: 300 }, { x1: 440, y1: 300, x2: 440, y2: 320 },

            { x1: 380, y1: 400, x2: 380, y2: 520 },
            { x1: 380, y1: 400, x2: 440, y2: 400 },
            { x1: 440, y1: 400, x2: 440, y2: 520 },
            { x1: 440, y1: 380, x2: 520, y2: 380 },
            { x1: 520, y1: 380, x2: 600, y2: 380 },

            { x1: 420, y1: 200, x2: 640, y2: 200 }, { x1: 640, y1: 200, x2: 640, y2: 600 },
            { x1: 640, y1: 600, x2: 380, y2: 600 }
        ]
    },

        TEMPORIZADO_TON_TOF: {
        nombre: 'Temporizador TON (3s) + Piloto',
        components: [
            { id: 't1', type: 'ALIM_1F_PE',      tag: 'RED 220V', voltage: 220, x: 160, y: 60,  rot: 0 },
            { id: 't2', type: 'TERMICA_2P',      tag: 'Q1',       x: 160, y: 160, rot: 0, closed: true },
            { id: 't3', type: 'PULSADOR_NA',     tag: 'S1',       x: 140, y: 260, rot: 0, closed: false },
            { id: 't4', type: 'BOBINA_TON',      tag: 'KT1',      x: 140, y: 360, rot: 0, delayMs: 3000 },
            { id: 't5', type: 'CONTACTO_TON_NA', tag: 'KT1',      x: 260, y: 260, rot: 0 },
            { id: 't6', type: 'PILOTO',          tag: 'H1',       x: 260, y: 360, rot: 0, color: '#f59e0b' }
        ],
        wires: [
            { x1: 140, y1: 80,  x2: 140, y2: 120 },
            { x1: 160, y1: 80,  x2: 160, y2: 100 }, { x1: 160, y1: 100, x2: 180, y2: 100 }, { x1: 180, y1: 100, x2: 180, y2: 120 },
            { x1: 140, y1: 200, x2: 140, y2: 220 },
            { x1: 140, y1: 200, x2: 260, y2: 200 }, { x1: 260, y1: 200, x2: 260, y2: 220 },
            { x1: 140, y1: 300, x2: 140, y2: 320 },
            { x1: 260, y1: 300, x2: 260, y2: 320 },
            { x1: 180, y1: 200, x2: 320, y2: 200 }, { x1: 320, y1: 200, x2: 320, y2: 420 },
            { x1: 320, y1: 420, x2: 140, y2: 420 },
            { x1: 140, y1: 400, x2: 140, y2: 420 },
            { x1: 260, y1: 400, x2: 260, y2: 420 }
        ]
    },

    VACIO: {
        nombre: 'Tablero Nuevo',
        components: [],
        wires: []
    }
};
