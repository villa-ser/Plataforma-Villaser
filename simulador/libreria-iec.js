/* ========================================================================== */
/* LIBRERÍA VECTORIAL IEC 60617 + PLANTILLAS DE CIRCUITOS (ETAPA 1)           */
/* Coordenadas de pines exactas en múltiplos de 20px para encaje en grilla    */
/* ========================================================================== */

const IEC_CATALOGO = {
    // --- 1. ALIMENTACIÓN ---
    ALIM_1F_PE: {
        categoria: 'Alimentación',
        nombre: 'Red 1F (L1+N+PE)',
        prefijo: 'X',
        defaultTag: 'RED 220V',
        pins: [
            { id: 'L1', label: 'L1', dx: -20, dy: 20, source: 'L1' },
            { id: 'N',  label: 'N',  dx: 0,   dy: 20, source: 'N'  },
            { id: 'PE', label: 'PE', dx: 20,  dy: 20, source: 'PE' }
        ],
        draw(ctx, c, st) {
            ctx.strokeStyle = st.stroke;
            ctx.fillStyle = st.text;
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            const cols = ['#ef4444', '#3b82f6', '#22c55e'];
            const lbls = ['L1', 'N', 'PE'];
            [-20, 0, 20].forEach((x, i) => {
                ctx.fillStyle = cols[i];
                ctx.beginPath(); ctx.arc(x, -12, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillText(lbls[i], x, -22);
                ctx.strokeStyle = cols[i];
                ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 20); ctx.stroke();
            });
        }
    },
    ALIM_3F_PE: {
        categoria: 'Alimentación',
        nombre: 'Red 3F (L1-L2-L3-N-PE)',
        prefijo: 'X',
        defaultTag: 'RED 380V',
        pins: [
            { id: 'L1', label: 'L1', dx: -40, dy: 20, source: 'L1' },
            { id: 'L2', label: 'L2', dx: -20, dy: 20, source: 'L2' },
            { id: 'L3', label: 'L3', dx: 0,   dy: 20, source: 'L3' },
            { id: 'N',  label: 'N',  dx: 20,  dy: 20, source: 'N'  },
            { id: 'PE', label: 'PE', dx: 40,  dy: 20, source: 'PE' }
        ],
        draw(ctx) {
            const cols = ['#ef4444', '#f59e0b', '#8b5cf6', '#3b82f6', '#22c55e'];
            const lbls = ['L1', 'L2', 'L3', 'N', 'PE'];
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            [-40, -20, 0, 20, 40].forEach((x, i) => {
                ctx.fillStyle = cols[i];
                ctx.beginPath(); ctx.arc(x, -12, 6, 0, Math.PI * 2); ctx.fill();
                ctx.fillText(lbls[i], x, -22);
                ctx.strokeStyle = cols[i];
                ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 20); ctx.stroke();
            });
        }
    },

    // --- 2. PROTECCIONES ---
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
            // Toroide diferencial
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

    // --- 3. CONTACTORES Y CONTACTOS AUXILIARES ---
    CONTACTOR_3P: {
        categoria: 'Contactores y Relés',
        nombre: 'Contactor Fuerza 3P',
        prefijo: 'KM',
        defaultTag: 'KM1',
        pins: [
            { id: '1', label: '1', dx: -20, dy: -40 },
            { id: '2', label: '2', dx: -20, dy: 40 },
            { id: '3', label: '3', dx: 0,   dy: -40 },
            { id: '4', label: '4', dx: 0,   dy: 40 },
            { id: '5', label: '5', dx: 20,  dy: -40 },
            { id: '6', label: '6', dx: 20,  dy: 40 }
        ],
        links: (c, sim) => (sim.energizedTags.has(c.tag) ? [['1', '2'], ['3', '4'], ['5', '6']] : []),
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
            [-20, 0, 20].forEach(x => dibujarInterruptorPolo(ctx, x, on, on ? '#22c55e' : st.stroke, 'KM'));
            dibujarVarillaUnion(ctx, -20, 20, on, on ? '#22c55e' : st.stroke);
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
        links: (c, sim) => (sim.energizedTags.has(c.tag) ? [['13', '14']] : []),
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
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
        links: (c, sim) => (!sim.energizedTags.has(c.tag) ? [['21', '22']] : []),
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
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
        links: (c, sim) => (sim.energizedTags.has(c.tag) ? [['67', '68']] : []),
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
            dibujarContactoAuxiliar(ctx, on, false, on ? '#22c55e' : st.stroke);
            // Paraguas temporizador
            ctx.beginPath();
            ctx.arc(-8, 0, 7, Math.PI * 0.5, Math.PI * 1.5);
            ctx.stroke();
        }
    },

    // --- 4. BOBINAS Y TEMPORIZADORES ---
    BOBINA_KM: {
        categoria: 'Bobinas y Timers',
        nombre: 'Bobina Contactor (A1-A2)',
        prefijo: 'KM',
        defaultTag: 'KM1',
        isCoil: 'NORMAL',
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
            dibujarBobinaBase(ctx, on, st.stroke, '');
        }
    },
    BOBINA_TON: {
        categoria: 'Bobinas y Timers',
        nombre: 'Temporizador TON (Ret. Conexión)',
        prefijo: 'KT',
        defaultTag: 'KT1',
        isCoil: 'TON',
        defaultDelayMs: 3000,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
            const prog = sim && sim.timerProgress[c.id] ? sim.timerProgress[c.id] : 0;
            dibujarBobinaBase(ctx, on, st.stroke, 'TON', prog);
        }
    },
    BOBINA_TOF: {
        categoria: 'Bobinas y Timers',
        nombre: 'Temporizador TOF (Ret. Desconexión)',
        prefijo: 'KT',
        defaultTag: 'KT1',
        isCoil: 'TOF',
        defaultDelayMs: 3000,
        pins: [
            { id: 'A1', label: 'A1', dx: 0, dy: -40 },
            { id: 'A2', label: 'A2', dx: 0, dy: 40 }
        ],
        draw(ctx, c, st, sim) {
            const on = sim && sim.energizedTags.has(c.tag);
            const prog = sim && sim.timerProgress[c.id] ? sim.timerProgress[c.id] : 0;
            dibujarBobinaBase(ctx, on, st.stroke, 'TOF', prog);
        }
    },

    // --- 5. PULSADORES Y FINALES DE CARRERA ---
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
            // Actuador pulsador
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
        defaultClosed: false, // false = reposo (11-12 cerrado), true = pisado (11-14 cerrado)
        pins: [
            { id: '11', label: '11', dx: 0,  dy: -40 },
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
            // Rodillo mecánico
            ctx.beginPath(); ctx.arc(-16, -2, 4, 0, Math.PI * 2); ctx.stroke();
        }
    },

    // --- 6. SEÑALIZACIÓN Y MOTORES ---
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

            // Aspa X interior IEC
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
        pins: [
            { id: 'U1', label: 'U1', dx: -20, dy: -40 },
            { id: 'U2', label: 'U2', dx: 0,   dy: -40 },
            { id: 'PE', label: 'PE', dx: 20,  dy: -40 }
        ],
        draw(ctx, c, st, sim) {
            const mState = sim && sim.motorStates[c.id];
            const running = mState && mState.running;
            ctx.strokeStyle = st.stroke;
            [-20, 0].forEach(x => {
                ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, -18); ctx.stroke();
            });
            ctx.strokeStyle = '#22c55e';
            ctx.beginPath(); ctx.moveTo(20, -40); ctx.lineTo(20, -12); ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 6, 22, 0, Math.PI * 2);
            ctx.fillStyle = running ? 'rgba(34, 197, 94, 0.2)' : 'transparent';
            ctx.fill();
            ctx.strokeStyle = running ? '#22c55e' : st.stroke;
            ctx.stroke();

            ctx.fillStyle = running ? '#22c55e' : st.text;
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('M 1~', 0, 10);
            if (running) dibujarFlechaGiro(ctx, 0, 6, 28, 1);
        }
    },
    MOTOR_3F: {
        categoria: 'Cargas y Pilotos',
        nombre: 'Motor Trifásico 3~',
        prefijo: 'M',
        defaultTag: 'M1',
        isMotor3F: true,
        pins: [
            { id: 'U1', label: 'U',  dx: -20, dy: -40 },
            { id: 'V1', label: 'V',  dx: 0,   dy: -40 },
            { id: 'W1', label: 'W',  dx: 20,  dy: -40 },
            { id: 'PE', label: 'PE', dx: 40,  dy: -40 }
        ],
        draw(ctx, c, st, sim) {
            const mState = sim && sim.motorStates[c.id];
            const running = mState && mState.running;
            const fault = mState && mState.fault;
            ctx.strokeStyle = st.stroke;
            [-20, 0, 20].forEach(x => {
                ctx.beginPath(); ctx.moveTo(x, -40); ctx.lineTo(x, -18); ctx.stroke();
            });
            ctx.strokeStyle = '#22c55e';
            ctx.beginPath(); ctx.moveTo(40, -40); ctx.lineTo(40, -10); ctx.lineTo(22, 6); ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 6, 24, 0, Math.PI * 2);
            ctx.fillStyle = fault ? 'rgba(239, 68, 68, 0.22)' : (running ? 'rgba(34, 197, 94, 0.22)' : 'transparent');
            ctx.fill();
            ctx.strokeStyle = fault ? '#ef4444' : (running ? '#22c55e' : st.stroke);
            ctx.stroke();

            ctx.fillStyle = fault ? '#ef4444' : (running ? '#22c55e' : st.text);
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('M 3~', 0, 10);
            if (running && mState.dir) dibujarFlechaGiro(ctx, 0, 6, 30, mState.dir);
        }
    }
};

// ==========================================================================
// HELPERS DE DIBUJO VECTORIAL IEC
// ==========================================================================
function dibujarInterruptorPolo(ctx, x, closed, color, tipo) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, -40); ctx.lineTo(x, -14);
    ctx.moveTo(x, 14);  ctx.lineTo(x, 40);
    ctx.stroke();

    // Cruz o arco de corte arriba
    ctx.beginPath();
    if (tipo === 'KM') {
        ctx.arc(x, -14, 3, 0, Math.PI * 2);
    } else {
        ctx.moveTo(x - 4, -18); ctx.lineTo(x + 4, -10);
        ctx.moveTo(x + 4, -18); ctx.lineTo(x - 4, -10);
    }
    ctx.stroke();

    // Cuchilla móvil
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

function dibujarFlechaGiro(ctx, cx, cy, r, dir) {
    ctx.save();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
    const ang = dir > 0 ? -Math.PI * 0.25 : -Math.PI * 0.75;
    const ax = cx + Math.cos(ang) * r;
    const ay = cy + Math.sin(ang) * r;
    ctx.beginPath();
    ctx.arc(ax, ay, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#22c55e';
    ctx.fill();
    ctx.restore();
}

// ==========================================================================
// PLANTILLAS DE CIRCUITOS LISTOS PARA SIMULAR
// ==========================================================================
const PLANTILLAS_CIRCUITOS = {
    ARRANQUE_DIRECTO: {
        nombre: 'Arranque Directo 3F + Enclavamiento',
        components: [
            { id: 'c1', type: 'ALIM_3F_PE', tag: 'RED 380V', x: 160, y: 60, rot: 0 },
            { id: 'c2', type: 'GUARDAMOTOR_3P', tag: 'QM1', x: 140, y: 160, rot: 0, closed: true },
            { id: 'c3', type: 'CONTACTOR_3P', tag: 'KM1', x: 140, y: 280, rot: 0 },
            { id: 'c4', type: 'MOTOR_3F', tag: 'M1', x: 140, y: 400, rot: 0 },

            { id: 'c5', type: 'TERMICA_2P', tag: 'Q2', x: 340, y: 160, rot: 0, closed: true },
            { id: 'c6', type: 'PULSADOR_NC', tag: 'S0', x: 320, y: 260, rot: 0, closed: true },
            { id: 'c7', type: 'PULSADOR_NA', tag: 'S1', x: 320, y: 360, rot: 0, closed: false },
            { id: 'c8', type: 'CONTACTO_NA', tag: 'KM1', x: 400, y: 360, rot: 0 },
            { id: 'c9', type: 'BOBINA_KM', tag: 'KM1', x: 320, y: 460, rot: 0 },
            { id: 'c10', type: 'PILOTO', tag: 'H1', x: 420, y: 460, rot: 0, color: '#22c55e' }
        ],
        wires: [
            // Potencia 3F
            { x1: 120, y1: 80, x2: 120, y2: 120 },
            { x1: 140, y1: 80, x2: 140, y2: 120 },
            { x1: 160, y1: 80, x2: 160, y2: 120 },
            { x1: 200, y1: 80, x2: 200, y2: 360 },
            { x1: 200, y1: 360, x2: 180, y2: 360 },

            { x1: 120, y1: 200, x2: 120, y2: 240 },
            { x1: 140, y1: 200, x2: 140, y2: 240 },
            { x1: 160, y1: 200, x2: 160, y2: 240 },

            { x1: 120, y1: 320, x2: 120, y2: 360 },
            { x1: 140, y1: 320, x2: 140, y2: 360 },
            { x1: 160, y1: 320, x2: 160, y2: 360 },

            // Derivación L1 y N a Mando
            { x1: 120, y1: 100, x2: 320, y2: 100 },
            { x1: 320, y1: 100, x2: 320, y2: 120 },
            { x1: 180, y1: 80,  x2: 180, y2: 90 },
            { x1: 180, y1: 90,  x2: 360, y2: 90 },
            { x1: 360, y1: 90,  x2: 360, y2: 120 },

            // Mando S0 -> S1 // KM1 -> Bobina + Piloto
            { x1: 320, y1: 200, x2: 320, y2: 220 },
            { x1: 320, y1: 300, x2: 320, y2: 320 },
            { x1: 320, y1: 310, x2: 400, y2: 310 },
            { x1: 400, y1: 310, x2: 400, y2: 320 },

            { x1: 320, y1: 400, x2: 320, y2: 420 },
            { x1: 400, y1: 400, x2: 400, y2: 410 },
            { x1: 320, y1: 410, x2: 420, y2: 410 },
            { x1: 420, y1: 410, x2: 420, y2: 420 },

            // Retorno Neutro A2 y X2
            { x1: 360, y1: 200, x2: 460, y2: 200 },
            { x1: 460, y1: 200, x2: 460, y2: 520 },
            { x1: 460, y1: 520, x2: 320, y2: 520 },
            { x1: 320, y1: 500, x2: 320, y2: 520 },
            { x1: 420, y1: 500, x2: 420, y2: 520 }
        ]
    },

    INVERSION_GIRO: {
        nombre: 'Inversión de Giro 3F (KM1 / KM2)',
        components: [
            { id: 'ig1', type: 'ALIM_3F_PE', tag: 'RED 380V', x: 160, y: 60, rot: 0 },
            { id: 'ig2', type: 'TERMICA_3P', tag: 'Q1', x: 140, y: 160, rot: 0, closed: true },
            { id: 'ig3', type: 'CONTACTOR_3P', tag: 'KM1', x: 140, y: 280, rot: 0 },
            { id: 'ig4', type: 'CONTACTOR_3P', tag: 'KM2', x: 240, y: 280, rot: 0 },
            { id: 'ig5', type: 'MOTOR_3F', tag: 'M1', x: 140, y: 420, rot: 0 },

            { id: 'ig6', type: 'TERMICA_2P', tag: 'Q2', x: 380, y: 160, rot: 0, closed: true },
            { id: 'ig7', type: 'PULSADOR_NC', tag: 'S0', x: 360, y: 240, rot: 0, closed: true },
            { id: 'ig8', type: 'PULSADOR_NA', tag: 'S1', x: 360, y: 330, rot: 0, closed: false },
            { id: 'ig9', type: 'CONTACTO_NA', tag: 'KM1', x: 420, y: 330, rot: 0 },
            { id: 'ig10', type: 'CONTACTO_NC', tag: 'KM2', x: 360, y: 410, rot: 0 },
            { id: 'ig11', type: 'BOBINA_KM', tag: 'KM1', x: 360, y: 490, rot: 0 },

            { id: 'ig12', type: 'PULSADOR_NA', tag: 'S2', x: 500, y: 330, rot: 0, closed: false },
            { id: 'ig13', type: 'CONTACTO_NA', tag: 'KM2', x: 560, y: 330, rot: 0 },
            { id: 'ig14', type: 'CONTACTO_NC', tag: 'KM1', x: 500, y: 410, rot: 0 },
            { id: 'ig15', type: 'BOBINA_KM', tag: 'KM2', x: 500, y: 490, rot: 0 }
        ],
        wires: [
            // Alimentación potencia
            { x1: 120, y1: 80, x2: 120, y2: 120 },
            { x1: 140, y1: 80, x2: 140, y2: 120 },
            { x1: 160, y1: 80, x2: 160, y2: 120 },
            { x1: 120, y1: 200, x2: 120, y2: 240 },
            { x1: 140, y1: 200, x2: 140, y2: 240 },
            { x1: 160, y1: 200, x2: 160, y2: 240 },
            // Puente superior a KM2
            { x1: 120, y1: 220, x2: 220, y2: 220 }, { x1: 220, y1: 220, x2: 220, y2: 240 },
            { x1: 140, y1: 210, x2: 240, y2: 210 }, { x1: 240, y1: 210, x2: 240, y2: 240 },
            { x1: 160, y1: 200, x2: 260, y2: 200 }, { x1: 260, y1: 200, x2: 260, y2: 240 },
            // Salida KM1 -> Motor
            { x1: 120, y1: 320, x2: 120, y2: 380 },
            { x1: 140, y1: 320, x2: 140, y2: 380 },
            { x1: 160, y1: 320, x2: 160, y2: 380 },
            // Salida KM2 invertida (L1<->L3) -> Motor
            { x1: 220, y1: 320, x2: 220, y2: 360 }, { x1: 220, y1: 360, x2: 160, y2: 360 },
            { x1: 240, y1: 320, x2: 240, y2: 350 }, { x1: 240, y1: 350, x2: 140, y2: 350 },
            { x1: 260, y1: 320, x2: 260, y2: 340 }, { x1: 260, y1: 340, x2: 120, y2: 340 },
            // Mando alimentación
            { x1: 120, y1: 100, x2: 360, y2: 100 }, { x1: 360, y1: 100, x2: 360, y2: 120 },
            { x1: 180, y1: 80,  x2: 180, y2: 90 },  { x1: 180, y1: 90,  x2: 400, y2: 90 }, { x1: 400, y1: 90, x2: 400, y2: 120 },
            // Rama KM1
            { x1: 360, y1: 200, x2: 360, y2: 200 },
            { x1: 360, y1: 280, x2: 360, y2: 290 },
            { x1: 360, y1: 285, x2: 420, y2: 285 }, { x1: 420, y1: 285, x2: 420, y2: 290 },
            { x1: 360, y1: 370, x2: 360, y2: 370 },
            { x1: 420, y1: 370, x2: 420, y2: 370 }, { x1: 360, y1: 370, x2: 420, y2: 370 },
            { x1: 360, y1: 450, x2: 360, y2: 450 },
            // Rama KM2
            { x1: 360, y1: 285, x2: 500, y2: 285 }, { x1: 500, y1: 285, x2: 500, y2: 290 },
            { x1: 500, y1: 285, x2: 560, y2: 285 }, { x1: 560, y1: 285, x2: 560, y2: 290 },
            { x1: 500, y1: 370, x2: 560, y2: 370 },
            // Neutro común bobinas
            { x1: 400, y1: 200, x2: 600, y2: 200 }, { x1: 600, y1: 200, x2: 600, y2: 550 },
            { x1: 600, y1: 550, x2: 360, y2: 550 },
            { x1: 360, y1: 530, x2: 360, y2: 550 },
            { x1: 500, y1: 530, x2: 500, y2: 550 }
        ]
    },

    TEMPORIZADO_TON_TOF: {
        nombre: 'Temporizador TON (3s) + Piloto',
        components: [
            { id: 't1', type: 'ALIM_1F_PE', tag: 'RED 220V', x: 160, y: 60, rot: 0 },
            { id: 't2', type: 'TERMICA_2P', tag: 'Q1', x: 160, y: 160, rot: 0, closed: true },
            { id: 't3', type: 'PULSADOR_NA', tag: 'S1', x: 140, y: 260, rot: 0, closed: false },
            { id: 't4', type: 'BOBINA_TON', tag: 'KT1', x: 140, y: 360, rot: 0, delayMs: 3000 },
            { id: 't5', type: 'CONTACTO_TON_NA', tag: 'KT1', x: 260, y: 260, rot: 0 },
            { id: 't6', type: 'PILOTO', tag: 'H1', x: 260, y: 360, rot: 0, color: '#f59e0b' }
        ],
        wires: [
            { x1: 140, y1: 80,  x2: 140, y2: 120 },
            { x1: 160, y1: 80,  x2: 180, y2: 80 }, { x1: 180, y1: 80, x2: 180, y2: 120 },
            { x1: 140, y1: 200, x2: 140, y2: 220 },
            { x1: 140, y1: 210, x2: 260, y2: 210 }, { x1: 260, y1: 210, x2: 260, y2: 220 },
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
