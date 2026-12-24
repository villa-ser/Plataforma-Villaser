/* ==========================================================================
   LIBRERÍA ÚNICA DE SIMBOLOGÍA ELÉCTRICA AEA / IEC 60617 — VILLASER GESTIÓN
   Archivo:          ./shared/simbolos-aea.js
   Versión:          1.0.0 (Fase 1 — 31 claves: 14 retrocompatibles + 17 nuevas)
   Responsabilidad:  Catálogo maestro único, geometría normalizada de símbolos,
                     contra-rotación de calificadores, bounding boxes, halos
                     de selección y generador de miniaturas SVG para paletas/PDF.
   Sistema local:    - Elementos de pared: borde de apoyo en y=0, eje x=0,
                       proyección hacia +Y (interior del ambiente).
                     - Elementos de techo/piso/libres: centrados en (0, 0).
                     - Unidades base: píxeles Croquis (escala = 1). En Plano
                       se escala a metros mundo pasando { escala }.
   Dependencias:     Ninguna (autosuficiente para Croquis, Plano y PDF).
   Expone:           window.SimbolosAEA
   ========================================================================== */

(function (global) {
    'use strict';

    const VERSION_SIMBOLOS_AEA = '1.0.0';

    const GRUPOS_SIMBOLOS_AEA = [
        { id: 'ILUMINACION',    orden: 1, label: 'Iluminación (IUG / IUE)' },
        { id: 'MANIOBRA',       orden: 2, label: 'Maniobra y Comandos' },
        { id: 'TOMACORRIENTES', orden: 3, label: 'Tomacorrientes y Potencia (TUG / TUE / ACU)' },
        { id: 'TABLEROS_PAT',   orden: 4, label: 'Alimentación, Tableros y PAT' },
        { id: 'CANALIZACIONES', orden: 5, label: 'Canalizaciones y Nodos Auxiliares' },
        { id: 'SENALES_MBTF',   orden: 6, label: 'Muy Baja Tensión y Señales (MBTF / ELV)' }
    ];

    /**
     * Catálogo maestro único (31 claves).
     * Se preservan intactas las 14 claves originales de croquis-config.js
     * para garantizar retrocompatibilidad con borradores en localStorage y Firestore.
     *
     * Decisiones confirmadas de cierre Fase 0:
     * - TOMA_20A:   zDefault = 0.30 m (mantiene valor vigente en croquis-config.js).
     * - BOCA_TECHO: círculo blanco opaco con cruz × (oculta cañerías convergentes).
     * - TOMA_LLAVE_BANO: circuito por defecto C1 (IUG).
     */
    const CATALOGO_SIMBOLOS_AEA = {
        // ==================================================================
        // A. ILUMINACIÓN (IUG / IUE) — 6 símbolos
        // ==================================================================
        BOCA_TECHO: {
            label: 'Boca de Techo',
            tagBase: 'B',
            zDefault: 2.60,
            usaAltoAmbiente: true,
            pared: false,
            anclaje: 'TECHO',
            circ: 'C1',
            caja: 'OCTOGONAL',
            icon: 'fa-regular fa-lightbulb',
            grupo: 'ILUMINACION',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 S00481 / S00484 (convención obra)',
            descRef: 'Boca de iluminación en techo (círculo blanco opaco con ×)'
        },
        APLIQUE: {
            label: 'Aplique de Pared',
            tagBase: 'AP',
            zDefault: 2.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-lightbulb',
            grupo: 'ILUMINACION',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 S00482',
            descRef: 'Boca de iluminación en pared (aplique)'
        },
        VENTILADOR_TECHO: {
            label: 'Ventilador de Techo',
            tagBase: 'VT',
            zDefault: 2.60,
            usaAltoAmbiente: true,
            pared: false,
            anclaje: 'TECHO',
            circ: 'C1',
            caja: 'OCTOGONAL',
            icon: 'fa-solid fa-fan',
            grupo: 'ILUMINACION',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364-7-771.8.5 ítem 3',
            descRef: 'Ventilador de techo (computa como 1 boca IUG)'
        },
        EXTRACTOR: {
            label: 'Extractor de Aire',
            tagBase: 'EX',
            zDefault: 2.20,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'OCTOGONAL',
            icon: 'fa-solid fa-wind',
            grupo: 'ILUMINACION',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364-7-771.8.5',
            descRef: 'Extractor de aire (baño / cocina, computa en IUG/IUE)'
        },
        LUZ_EMERGENCIA: {
            label: 'Luz de Emergencia',
            tagBase: 'LE',
            zDefault: 2.20,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-kit-medical',
            grupo: 'ILUMINACION',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: true,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364-7-771',
            descRef: 'Luminaria autónoma de emergencia'
        },
        SENSOR_MOV: {
            label: 'Sensor de Movimiento',
            tagBase: 'SM',
            zDefault: 2.40,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'OCTOGONAL',
            icon: 'fa-solid fa-tower-broadcast',
            grupo: 'ILUMINACION',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: true,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / AEA 90364-7-771',
            descRef: 'Sensor de presencia / fotocélula (accesorio de mando)'
        },

        // ==================================================================
        // B. MANIOBRA Y COMANDOS — 6 símbolos
        // ==================================================================
        LLAVE_1P: {
            label: 'Llave 1 Punto',
            tagBase: 'LL',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-toggle-on',
            grupo: 'MANIOBRA',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / IRAM 2007',
            descRef: 'Interruptor unipolar de 1 efecto'
        },
        LLAVE_2P: {
            label: 'Llave 2 Puntos',
            tagBase: 'LL',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-sliders',
            grupo: 'MANIOBRA',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / IRAM 2007',
            descRef: 'Interruptor de doble efecto (2 brazos divergentes)'
        },
        LLAVE_3P: {
            label: 'Llave 3 Puntos',
            tagBase: 'LL',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-grip-lines-vertical',
            grupo: 'MANIOBRA',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / IRAM 2007',
            descRef: 'Interruptor de triple efecto (3 brazos con gancho)'
        },
        LLAVE_COMB: {
            label: 'Llave Combinación',
            tagBase: 'LC',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-code-branch',
            grupo: 'MANIOBRA',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 S00270',
            descRef: 'Interruptor conmutador de combinación (escalera / pasillo)'
        },
        LLAVE_BIPOLAR: {
            label: 'Llave Bipolar (F+N)',
            tagBase: 'LB',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-toggle-off',
            grupo: 'MANIOBRA',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / IRAM 2007',
            descRef: 'Interruptor bipolar de corte simultáneo F+N (doble gancho)'
        },
        PULSADOR: {
            label: 'Pulsador',
            tagBase: 'P',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-circle-dot',
            grupo: 'MANIOBRA',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / IRAM 2007',
            descRef: 'Pulsador (timbre o automático de palier)'
        },

        // ==================================================================
        // C. TOMACORRIENTES Y SALIDAS DE POTENCIA — 7 símbolos
        // ==================================================================
        TOMA_10A: {
            label: 'Toma 10A',
            tagBase: 'T',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C2',
            caja: 'RECT_5X10',
            maxTomasCaja: 1,
            icon: 'fa-solid fa-plug',
            grupo: 'TOMACORRIENTES',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 S00031 / IRAM 2071',
            descRef: 'Tomacorriente simple 10A 2P+T (barra transversal PE)'
        },
        TOMA_DOBLE: {
            label: 'Toma Doble 10A',
            tagBase: 'T',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C2',
            caja: 'RECT_5X10',
            maxTomasCaja: 2,
            icon: 'fa-solid fa-plug-circle-plus',
            grupo: 'TOMACORRIENTES',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IRAM 2071 / AEA 771.8.5',
            descRef: 'Tomacorriente doble 2×10A 2P+T (máx. 2 en caja 5×10 cm)'
        },
        TOMA_20A: {
            label: 'Toma Especial 20A',
            tagBase: 'TE',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C3',
            caja: 'RECT_5X10',
            maxTomasCaja: 1,
            icon: 'fa-solid fa-bolt',
            grupo: 'TOMACORRIENTES',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IRAM 2071 / AEA 771.7 (TUE)',
            descRef: 'Tomacorriente especial 20A 2P+T (trazo reforzado)'
        },
        TOMA_CUADRUPLE: {
            label: 'Toma Cuádruple 10A',
            tagBase: 'T',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C2',
            caja: 'CUADRADA',
            maxTomasCaja: 4,
            icon: 'fa-solid fa-table-cells-large',
            grupo: 'TOMACORRIENTES',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364-7-771.8.5 (caja 100×100)',
            descRef: 'Conjunto hasta 4 tomas 10A en caja cuadrada (1 boca)'
        },
        TOMA_EXT_IP44: {
            label: 'Toma Estanco IP44',
            tagBase: 'TEI',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C2',
            caja: 'ESTANCA',
            maxTomasCaja: 1,
            icon: 'fa-solid fa-shield-halved',
            grupo: 'TOMACORRIENTES',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60529 / AEA 90364-7-771',
            descRef: 'Tomacorriente 2P+T con envolvente estanca IP44'
        },
        TOMA_LLAVE_BANO: {
            label: 'Toma + Llave Baño',
            tagBase: 'TB',
            zDefault: 1.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'RECT_5X10',
            maxTomasCaja: 1,
            icon: 'fa-solid fa-bath',
            grupo: 'TOMACORRIENTES',
            estado: 'existente',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'Convención de obra (verificar AEA 7-701)',
            descRef: 'Combinado toma 10A 2P+T + llave 1P en una caja (C1)'
        },
        CARGA_FIJA: {
            label: 'Carga Fija / ACU',
            tagBase: 'CF',
            zDefault: 2.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C3',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-plug-circle-exclamation',
            grupo: 'TOMACORRIENTES',
            estado: 'nuevo',
            esBoca: true,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 S00029 / AEA ACU',
            descRef: 'Boca de conexión directa / bornera (split, bomba, termo)'
        },

        // ==================================================================
        // D. ALIMENTACIÓN, TABLEROS Y PUESTA A TIERRA — 6 símbolos
        // ==================================================================
        MEDIDOR: {
            label: 'Medidor de Energía',
            tagBase: 'M',
            zDefault: 1.60,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'TS',
            caja: 'GAB_MEDIDOR',
            icon: 'fa-solid fa-gauge-high',
            grupo: 'TABLEROS_PAT',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['plano', 'croquis'],
            norma: 'AEA 90364-7-771.6 / AEA 95150',
            descRef: 'Medidor de energía (M) en pilar / gabinete'
        },
        TABLERO_PRINCIPAL: {
            label: 'Tablero Principal (TP)',
            tagBase: 'TP',
            zDefault: 1.60,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'TS',
            caja: 'TABLERO',
            icon: 'fa-solid fa-grip',
            grupo: 'TABLEROS_PAT',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['plano', 'croquis'],
            norma: 'AEA 90364-7-771.6',
            descRef: 'Tablero principal (TP) sin empaste negro'
        },
        TABLERO: {
            label: 'Tablero Seccional',
            tagBase: 'TS',
            zDefault: 1.60,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'TS',
            caja: 'TABLERO',
            icon: 'fa-solid fa-server',
            grupo: 'TABLEROS_PAT',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364-7-771.6',
            descRef: 'Tablero seccional (TS / TSG) diferenciado de TP'
        },
        PAT_JABALINA: {
            label: 'Puesta a Tierra / Jabalina',
            tagBase: 'PAT',
            zDefault: 0.00,
            usaAltoAmbiente: false,
            pared: false,
            anclaje: 'PISO',
            circ: 'PE',
            caja: 'CAJA_INSP',
            icon: 'fa-solid fa-bolt',
            grupo: 'TABLEROS_PAT',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['plano', 'croquis'],
            norma: 'IEC 60417 Nº 5019 / IRAM 2309 / AEA 770-A.1.3',
            descRef: 'Jabalina PAT en cámara de inspección'
        },
        BARRA_BEP: {
            label: 'Barra Equipotencial (BEP)',
            tagBase: 'BEP',
            zDefault: 0.50,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'PE',
            caja: 'CUADRADA',
            icon: 'fa-solid fa-grip-lines',
            grupo: 'TABLEROS_PAT',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['plano', 'croquis'],
            norma: 'AEA 90364-7-771.18.5.8 / 5-54',
            descRef: 'Barra equipotencial principal / local (BEP)'
        },
        ALIM_AMBIENTE: {
            label: 'Alimentación / Acometida',
            tagBase: 'AL',
            zDefault: 2.60,
            usaAltoAmbiente: true,
            pared: false,
            anclaje: 'LIBRE',
            circ: 'C1',
            caja: 'NONE',
            icon: 'fa-solid fa-plug-circle-bolt',
            grupo: 'TABLEROS_PAT',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'Convención de proyecto (montante / pase)',
            descRef: 'Flecha de acometida / pase entre niveles o ambientes'
        },

        // ==================================================================
        // E. CANALIZACIONES Y NODOS AUXILIARES — 2 símbolos
        // ==================================================================
        CAJA_PASO: {
            label: 'Caja de Paso',
            tagBase: 'CP',
            zDefault: 2.20,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'C1',
            caja: 'CUADRADA',
            icon: 'fa-regular fa-square',
            grupo: 'CANALIZACIONES',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / convención obra',
            descRef: 'Caja de paso o derivación (cuadrado blanco con cruz ×)'
        },
        CODO_CANERIA: {
            label: 'Codo / Curva de Caño',
            tagBase: 'CD',
            zDefault: 2.60,
            usaAltoAmbiente: true,
            pared: false,
            anclaje: 'LIBRE',
            circ: 'C1',
            caja: 'NONE',
            icon: 'fa-solid fa-share',
            grupo: 'CANALIZACIONES',
            estado: 'existente',
            esBoca: false,
            soloAuxiliar: true,
            avanzado: false,
            modulos: ['croquis'],
            norma: 'Nodo auxiliar de trazado 2.5D',
            descRef: 'Quiebre de cañería (no computa como boca ni caja)'
        },

        // ==================================================================
        // F. MUY BAJA TENSIÓN Y SEÑALES (MBTF / ELV) — 4 símbolos
        // ==================================================================
        TIMBRE_CHICHARRA: {
            label: 'Timbre / Chicharra',
            tagBase: 'TI',
            zDefault: 2.10,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'MBT',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-bell',
            grupo: 'SENALES_MBTF',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 (ducto MBTF independiente)',
            descRef: 'Campanilla o zumbador de timbre'
        },
        PORTERO: {
            label: 'Portero Eléctrico',
            tagBase: 'PR',
            zDefault: 1.40,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'MBT',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-phone-volume',
            grupo: 'SENALES_MBTF',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: false,
            modulos: ['croquis', 'plano'],
            norma: 'IEC 60617 / MBTF independiente',
            descRef: 'Intercomunicador / portero eléctrico'
        },
        TOMA_DATOS: {
            label: 'Toma de Datos (RJ45)',
            tagBase: 'RJ',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'ELV',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-network-wired',
            grupo: 'SENALES_MBTF',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: true,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364 / ducto independiente UTP',
            descRef: 'Boca de datos / red estructurada (RJ45)'
        },
        TOMA_TV: {
            label: 'Toma de TV (Coaxil)',
            tagBase: 'TV',
            zDefault: 0.30,
            usaAltoAmbiente: false,
            pared: true,
            anclaje: 'PARED',
            circ: 'ELV',
            caja: 'RECT_5X10',
            icon: 'fa-solid fa-tv',
            grupo: 'SENALES_MBTF',
            estado: 'nuevo',
            esBoca: false,
            soloAuxiliar: false,
            avanzado: true,
            modulos: ['croquis', 'plano'],
            norma: 'AEA 90364 / ducto independiente coaxil',
            descRef: 'Boca de señal TV / coaxil'
        }
    };

// === FIN PARTE 1 DE 3 — Pegar PARTE 2/3 inmediatamente debajo ===

      // ======================================================================
    // ALIAS RETROCOMPATIBLES (borradores / referencias heredadas)
    // ======================================================================
    const ALIASES_SIMBOLOS_AEA = {
        TOMA: 'TOMA_10A',
        TOMA_SIMPLE: 'TOMA_10A',
        TOMA_ESPECIAL: 'TOMA_20A',
        TOMA_INTEMPERIE: 'TOMA_EXT_IP44',
        TOMA_ESTANCO: 'TOMA_EXT_IP44',
        LLAVE: 'LLAVE_1P',
        LLAVE_COMBINACION: 'LLAVE_COMB',
        LUZ_TECHO: 'BOCA_TECHO',
        VENTILADOR: 'VENTILADOR_TECHO',
        SENSOR: 'SENSOR_MOV',
        TP: 'TABLERO_PRINCIPAL',
        TS: 'TABLERO',
        TSG: 'TABLERO',
        TABLERO_SECCIONAL: 'TABLERO',
        PAT: 'PAT_JABALINA',
        JABALINA: 'PAT_JABALINA',
        PUESTA_TIERRA: 'PAT_JABALINA',
        BEP: 'BARRA_BEP',
        ALIM: 'ALIM_AMBIENTE',
        CAJA: 'CAJA_PASO',
        CODO: 'CODO_CANERIA',
        TIMBRE: 'TIMBRE_CHICHARRA',
        RJ45: 'TOMA_DATOS',
        DATOS: 'TOMA_DATOS',
        TV: 'TOMA_TV',
        COAXIL: 'TOMA_TV'
    };

    // ======================================================================
    // BOUNDING BOXES LOCALES (unidades px Croquis, escala = 1)
    // Incluye holgura de calificadores contra-rotados derechos.
    // Sincronizado con trazos de Grupos A–C (Parte 2) y D–F (Parte 3).
    // ======================================================================
    const BBOX_LOCAL_SIMBOLOS_AEA = {
        // Grupo A — Iluminación
        BOCA_TECHO:        { x1: -10.5, y1: -10.5, x2: 10.5, y2: 10.5 },
        APLIQUE:           { x1:  -7.0, y1:  -1.0, x2:  7.0, y2: 21.5 },
        VENTILADOR_TECHO:  { x1: -11.5, y1: -11.5, x2: 11.5, y2: 11.5 },
        EXTRACTOR:         { x1:  -8.5, y1:  -1.0, x2: 18.0, y2: 20.0 },
        LUZ_EMERGENCIA:    { x1: -11.0, y1:  -1.0, x2: 11.0, y2: 14.2 },
        SENSOR_MOV:        { x1: -10.2, y1:  -1.0, x2: 10.2, y2: 17.8 },

        // Grupo B — Maniobra y comandos
        LLAVE_1P:          { x1:  -5.5, y1:  -1.0, x2: 14.0, y2: 20.0 },
        LLAVE_2P:          { x1: -13.8, y1:  -1.0, x2: 13.8, y2: 19.8 },
        LLAVE_3P:          { x1: -13.8, y1:  -1.0, x2: 13.8, y2: 22.5 },
        LLAVE_COMB:        { x1: -11.2, y1:  -1.0, x2: 11.2, y2: 15.8 },
        LLAVE_BIPOLAR:     { x1:  -5.5, y1:  -1.0, x2: 14.8, y2: 20.6 },
        PULSADOR:          { x1:  -6.5, y1:  -1.0, x2:  6.5, y2: 16.5 },

        // Grupo C — Tomacorrientes y potencia
        TOMA_10A:          { x1:  -7.8, y1:  -1.0, x2:  7.8, y2: 16.8 },
        TOMA_DOBLE:        { x1:  -7.8, y1:  -1.0, x2: 19.5, y2: 16.8 },
        TOMA_20A:          { x1:  -8.5, y1:  -1.0, x2: 24.8, y2: 17.5 },
        TOMA_CUADRUPLE:    { x1:  -7.8, y1:  -1.0, x2: 19.8, y2: 16.8 },
        TOMA_EXT_IP44:     { x1: -10.2, y1:  -1.0, x2: 25.0, y2: 19.4 },
        TOMA_LLAVE_BANO:   { x1: -13.8, y1:  -1.0, x2: 18.8, y2: 18.8 },
        CARGA_FIJA:        { x1:  -8.8, y1:  -1.0, x2: 21.5, y2: 16.5 },

        // Grupo D — Alimentación, tableros y PAT (trazos en Parte 3/3)
        MEDIDOR:           { x1: -10.5, y1:  -1.0, x2: 10.5, y2: 19.5 },
        TABLERO_PRINCIPAL: { x1: -14.2, y1:  -1.0, x2: 26.5, y2: 16.8 },
        TABLERO:           { x1: -13.2, y1:  -1.0, x2: 25.0, y2: 15.2 },
        PAT_JABALINA:      { x1: -12.5, y1: -12.5, x2: 12.5, y2: 12.5 },
        BARRA_BEP:         { x1: -11.8, y1:  -1.0, x2: 26.5, y2: 14.0 },
        ALIM_AMBIENTE:     { x1:  -5.8, y1:  -1.0, x2:  5.8, y2: 21.2 },

        // Grupo E — Canalizaciones y nodos auxiliares (trazos en Parte 3/3)
        CAJA_PASO:         { x1:  -7.2, y1:  -1.0, x2:  7.2, y2: 16.0 },
        CODO_CANERIA:      { x1:  -6.5, y1:  -6.5, x2:  6.5, y2:  6.5 },

        // Grupo F — Muy baja tensión y señales (trazos en Parte 3/3)
        TIMBRE_CHICHARRA:  { x1:  -8.2, y1:  -1.0, x2:  8.2, y2: 15.5 },
        PORTERO:           { x1:  -8.8, y1:  -1.0, x2: 20.5, y2: 18.0 },
        TOMA_DATOS:        { x1:  -7.8, y1:  -1.0, x2: 19.5, y2: 16.8 },
        TOMA_TV:           { x1:  -7.8, y1:  -1.0, x2: 20.2, y2: 16.8 }
    };

    // ======================================================================
    // GEOMETRÍA DE HALOS DE SELECCIÓN (unidades px Croquis, escala = 1)
    // ======================================================================
    const HALO_LOCAL_SIMBOLOS_AEA = {
        // Grupo A
        BOCA_TECHO:        { forma: 'circle', cx:  0.0, cy:  0.0, r: 13.0 },
        APLIQUE:           { forma: 'circle', cx:  0.0, cy: 13.5, r:  9.5 },
        VENTILADOR_TECHO:  { forma: 'circle', cx:  0.0, cy:  0.0, r: 14.0 },
        EXTRACTOR:         { forma: 'rect',   x:  -9.5, y:   2.0, w: 19.0, h: 19.0, rx: 3.0 },
        LUZ_EMERGENCIA:    { forma: 'rect',   x: -11.5, y:   1.8, w: 23.0, h: 13.0, rx: 3.0 },
        SENSOR_MOV:        { forma: 'circle', cx:  0.0, cy:  9.5, r: 11.5 },

        // Grupo B
        LLAVE_1P:          { forma: 'circle', cx:  2.5, cy: 11.0, r: 11.5 },
        LLAVE_2P:          { forma: 'circle', cx:  0.0, cy: 11.5, r: 12.5 },
        LLAVE_3P:          { forma: 'circle', cx:  0.0, cy: 12.0, r: 13.5 },
        LLAVE_COMB:        { forma: 'circle', cx:  0.0, cy: 10.5, r: 11.5 },
        LLAVE_BIPOLAR:     { forma: 'circle', cx:  2.5, cy: 11.2, r: 12.0 },
        PULSADOR:          { forma: 'circle', cx:  0.0, cy: 10.0, r:  9.0 },

        // Grupo C
        TOMA_10A:          { forma: 'circle', cx:  0.0, cy: 11.2, r: 10.5 },
        TOMA_DOBLE:        { forma: 'circle', cx:  0.0, cy: 11.2, r: 10.5 },
        TOMA_20A:          { forma: 'circle', cx:  0.0, cy: 11.4, r: 11.0 },
        TOMA_CUADRUPLE:    { forma: 'circle', cx:  0.0, cy: 11.2, r: 10.5 },
        TOMA_EXT_IP44:     { forma: 'rect',   x: -11.0, y:   1.5, w: 22.0, h: 18.5, rx: 3.2 },
        TOMA_LLAVE_BANO:   { forma: 'rect',   x: -14.2, y:   2.0, w: 33.4, h: 17.2, rx: 3.5 },
        CARGA_FIJA:        { forma: 'rect',   x:  -9.5, y:   2.5, w: 19.0, h: 14.5, rx: 2.8 },

        // Grupo D
        MEDIDOR:           { forma: 'rect',   x: -11.0, y:   1.5, w: 22.0, h: 18.5, rx: 2.5 },
        TABLERO_PRINCIPAL: { forma: 'rect',   x: -15.0, y:   1.2, w: 30.0, h: 15.8, rx: 2.8 },
        TABLERO:           { forma: 'rect',   x: -14.0, y:   1.2, w: 28.0, h: 14.5, rx: 2.8 },
        PAT_JABALINA:      { forma: 'circle', cx:  0.0, cy:  0.0, r: 14.5 },
        BARRA_BEP:         { forma: 'rect',   x: -12.5, y:   1.5, w: 25.0, h: 13.0, rx: 2.5 },
        ALIM_AMBIENTE:     { forma: 'rect',   x:  -7.0, y:   0.0, w: 14.0, h: 22.0, rx: 4.0 },

        // Grupo E
        CAJA_PASO:         { forma: 'rect',   x:  -8.5, y:   1.2, w: 17.0, h: 15.5, rx: 2.5 },
        CODO_CANERIA:      { forma: 'circle', cx:  0.0, cy:  0.0, r:  9.0 },

        // Grupo F
        TIMBRE_CHICHARRA:  { forma: 'circle', cx:  0.0, cy:  9.2, r:  9.5 },
        PORTERO:           { forma: 'rect',   x:  -9.5, y:   1.5, w: 19.0, h: 17.0, rx: 2.8 },
        TOMA_DATOS:        { forma: 'circle', cx:  0.0, cy:  9.0, r: 10.0 },
        TOMA_TV:           { forma: 'circle', cx:  0.0, cy:  9.5, r: 10.0 }
    };

    // ======================================================================
    // HELPERS PUROS (SIN DEPENDENCIAS DEL DOM)
    // ======================================================================
    function _fmtNumAEA(n) {
        if (!Number.isFinite(n)) return '0';
        const r = Math.round(n * 1000) / 1000;
        return r === 0 ? '0' : String(r);
    }

    function escapeXmlAEA(str) {
        return String(str === null || str === undefined ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function normalizarClaveSimboloAEA(tipo, fallback = null) {
        if (typeof tipo !== 'string') return fallback;
        const limpia = tipo.trim().toUpperCase();
        if (!limpia) return fallback;
        if (Object.prototype.hasOwnProperty.call(CATALOGO_SIMBOLOS_AEA, limpia)) {
            return limpia;
        }
        if (Object.prototype.hasOwnProperty.call(ALIASES_SIMBOLOS_AEA, limpia)) {
            return ALIASES_SIMBOLOS_AEA[limpia];
        }
        return fallback;
    }

    function obtenerMetaSimboloAEA(tipo) {
        const clave = normalizarClaveSimboloAEA(tipo, null);
        if (!clave) return null;
        const meta = CATALOGO_SIMBOLOS_AEA[clave];
        return Object.assign({ clave }, meta, {
            modulos: Array.isArray(meta.modulos) ? meta.modulos.slice() : []
        });
    }

    function obtenerRotacionSimboloAEA(el) {
        if (typeof el === 'number' && Number.isFinite(el)) {
            return ((el % 360) + 360) % 360;
        }
        if (el && typeof el.rot === 'number' && Number.isFinite(el.rot)) {
            return ((el.rot % 360) + 360) % 360;
        }
        const muro = String((el && (el.muro || el.muroId)) || '').trim().toUpperCase();
        if (muro === 'ESTE') return 90;
        if (muro === 'SUR') return 180;
        if (muro === 'OESTE') return 270;
        return 0;
    }

    function rotarPuntoLocalAEA(lx, ly, rotDeg) {
        const rad = ((Number(rotDeg) || 0) * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        return {
            x: lx * cos - ly * sin,
            y: lx * sin + ly * cos
        };
    }

    function listarSimbolosAEA(opciones = {}) {
        const modulo = opciones.modulo ? String(opciones.modulo).trim().toLowerCase() : null;
        const grupoFiltro = opciones.grupo ? String(opciones.grupo).trim().toUpperCase() : null;
        const incluirAvanzados = opciones.incluirAvanzados !== false;
        const incluirAuxiliares = opciones.incluirAuxiliares !== false;
        const soloBocas = opciones.soloBocas === true;
        const soloExistentes = opciones.soloExistentes === true;

        const ordenGrupo = {};
        GRUPOS_SIMBOLOS_AEA.forEach(g => {
            ordenGrupo[g.id] = g.orden;
        });

        const resultado = [];
        Object.keys(CATALOGO_SIMBOLOS_AEA).forEach((clave, idx) => {
            const meta = CATALOGO_SIMBOLOS_AEA[clave];
            if (modulo && (!Array.isArray(meta.modulos) || meta.modulos.indexOf(modulo) === -1)) return;
            if (grupoFiltro && meta.grupo !== grupoFiltro) return;
            if (!incluirAvanzados && meta.avanzado) return;
            if (!incluirAuxiliares && meta.soloAuxiliar) return;
            if (soloBocas && !meta.esBoca) return;
            if (soloExistentes && meta.estado !== 'existente') return;

            resultado.push({
                _ordenG: ordenGrupo[meta.grupo] || 99,
                _ordenI: idx,
                item: Object.assign({ clave }, meta, {
                    modulos: Array.isArray(meta.modulos) ? meta.modulos.slice() : []
                })
            });
        });

        resultado.sort((a, b) => (a._ordenG - b._ordenG) || (a._ordenI - b._ordenI));
        return resultado.map(entry => entry.item);
    }

    function listarGruposSimbolosAEA(opciones = {}) {
        const incluirVacios = opciones.incluirVacios === true;
        const ordenados = GRUPOS_SIMBOLOS_AEA.slice().sort((a, b) => a.orden - b.orden);
        const salida = [];

        ordenados.forEach(g => {
            const items = listarSimbolosAEA(Object.assign({}, opciones, { grupo: g.id }));
            if (items.length === 0 && !incluirVacios) return;
            salida.push({
                id: g.id,
                orden: g.orden,
                label: g.label,
                items
            });
        });

        return salida;
    }

    /**
     * Genera un diccionario drop-in compatible con PRESETS_ELEMENTOS
     * de croquis/croquis-config.js, conservando todos los campos clásicos
     * y anexando los metadatos normativos de Fase 1.
     */
    function obtenerPresetsParaCroquisAEA(opciones = {}) {
        const lista = listarSimbolosAEA(Object.assign({
            modulo: 'croquis',
            incluirAvanzados: true,
            incluirAuxiliares: true
        }, opciones));

        const presets = {};
        lista.forEach(meta => {
            const entrada = {
                label: meta.label,
                tagBase: meta.tagBase,
                zDefault: meta.zDefault,
                usaAltoAmbiente: meta.usaAltoAmbiente === true,
                pared: meta.pared === true,
                anclaje: meta.anclaje,
                circ: meta.circ,
                caja: meta.caja,
                icon: meta.icon,
                grupo: meta.grupo,
                estado: meta.estado,
                esBoca: meta.esBoca === true,
                soloAuxiliar: meta.soloAuxiliar === true,
                avanzado: meta.avanzado === true,
                norma: meta.norma,
                descRef: meta.descRef
            };
            if (typeof meta.maxTomasCaja === 'number') {
                entrada.maxTomasCaja = meta.maxTomasCaja;
            }
            presets[meta.clave] = entrada;
        });

        return presets;
    }

    // ======================================================================
    // BOUNDING BOX ROTADO Y HALO DE SELECCIÓN
    // ======================================================================
    function obtenerBBoxSimboloAEA(tipoOEl, opciones = {}) {
        const esObj = tipoOEl && typeof tipoOEl === 'object';
        const rawTipo = esObj ? tipoOEl.tipo : tipoOEl;
        const clave = normalizarClaveSimboloAEA(rawTipo, null);
        const b = (clave && BBOX_LOCAL_SIMBOLOS_AEA[clave]) || { x1: -7.0, y1: -7.0, x2: 7.0, y2: 7.0 };

        const escala = (Number.isFinite(opciones.escala) && opciones.escala > 0) ? opciones.escala : 1;
        const margen = Number.isFinite(opciones.margen) ? opciones.margen : 0;
        const px = Number.isFinite(opciones.px) ? opciones.px : 0;
        const py = Number.isFinite(opciones.py) ? opciones.py : 0;
        const rot = Number.isFinite(opciones.rot)
            ? ((opciones.rot % 360) + 360) % 360
            : obtenerRotacionSimboloAEA(esObj ? tipoOEl : 0);

        const lx1 = (b.x1 - margen) * escala;
        const ly1 = (b.y1 - margen) * escala;
        const lx2 = (b.x2 + margen) * escala;
        const ly2 = (b.y2 + margen) * escala;

        const esquinas = [
            rotarPuntoLocalAEA(lx1, ly1, rot),
            rotarPuntoLocalAEA(lx2, ly1, rot),
            rotarPuntoLocalAEA(lx2, ly2, rot),
            rotarPuntoLocalAEA(lx1, ly2, rot)
        ];

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        esquinas.forEach(pt => {
            const tx = px + pt.x;
            const ty = py + pt.y;
            if (tx < minX) minX = tx;
            if (ty < minY) minY = ty;
            if (tx > maxX) maxX = tx;
            if (ty > maxY) maxY = ty;
        });

        return {
            x1: minX,
            y1: minY,
            x2: maxX,
            y2: maxY,
            w: maxX - minX,
            h: maxY - minY,
            cx: (minX + maxX) / 2,
            cy: (minY + maxY) / 2
        };
    }

    function dibujarHaloSimboloAEA(tipoOEl, opciones = {}) {
        const esObj = tipoOEl && typeof tipoOEl === 'object';
        const rawTipo = esObj ? tipoOEl.tipo : tipoOEl;
        const clave = normalizarClaveSimboloAEA(rawTipo, null);
        const h = (clave && HALO_LOCAL_SIMBOLOS_AEA[clave]) || {
            forma: 'rect', x: -8.5, y: -1.0, w: 17.0, h: 17.0, rx: 2.6
        };

        const escala = (Number.isFinite(opciones.escala) && opciones.escala > 0) ? opciones.escala : 1;
        const zoom = (Number.isFinite(opciones.zoom) && opciones.zoom > 0) ? opciones.zoom : 1;
        const swBase = (Number.isFinite(opciones.strokeWidth) && opciones.strokeWidth > 0) ? opciones.strokeWidth : 1.5;
        const sw = (swBase * escala) / zoom;
        const stroke = opciones.stroke || '#f59e0b';
        const fill = opciones.fill || 'rgba(245, 158, 11, 0.22)';
        const pad = Number.isFinite(opciones.pad) ? opciones.pad : 0;

        let shapeSvg = '';
        if (h.forma === 'circle') {
            shapeSvg = `<circle cx="${_fmtNumAEA(h.cx * escala)}" cy="${_fmtNumAEA(h.cy * escala)}" r="${_fmtNumAEA((h.r + pad) * escala)}" fill="${escapeXmlAEA(fill)}" stroke="${escapeXmlAEA(stroke)}" stroke-width="${_fmtNumAEA(sw)}"/>`;
        } else {
            const rx = (h.rx || 2.5) * escala;
            shapeSvg = `<rect x="${_fmtNumAEA((h.x - pad) * escala)}" y="${_fmtNumAEA((h.y - pad) * escala)}" width="${_fmtNumAEA((h.w + pad * 2) * escala)}" height="${_fmtNumAEA((h.h + pad * 2) * escala)}" rx="${_fmtNumAEA(rx)}" fill="${escapeXmlAEA(fill)}" stroke="${escapeXmlAEA(stroke)}" stroke-width="${_fmtNumAEA(sw)}"/>`;
        }

        if (opciones.incluirTransform === false) {
            return shapeSvg;
        }

        const px = Number.isFinite(opciones.px) ? opciones.px : 0;
        const py = Number.isFinite(opciones.py) ? opciones.py : 0;
        const rot = Number.isFinite(opciones.rot)
            ? ((opciones.rot % 360) + 360) % 360
            : obtenerRotacionSimboloAEA(esObj ? tipoOEl : 0);

        const transforms = [];
        if (px !== 0 || py !== 0) {
            transforms.push(`translate(${_fmtNumAEA(px)}, ${_fmtNumAEA(py)})`);
        }
        if (rot !== 0) {
            transforms.push(`rotate(${_fmtNumAEA(rot)})`);
        }
        if (transforms.length === 0) return shapeSvg;
        return `<g transform="${transforms.join(' ')}">${shapeSvg}</g>`;
    }

    // ======================================================================
    // TRAZOS SVG — GRUPOS A (ILUMINACIÓN), B (MANIOBRA) Y C (TOMACORRIENTES)
    // Sistema local en unidades Croquis (escala = 1):
    //   - Pared: apoyo en y = 0, proyección hacia +Y (interior).
    //   - Techo/piso/libre: centrado en (0, 0).
    // Devuelve { svg, calificadores } o null si la clave no pertenece a A–C.
    // ======================================================================
    function _trazarGrupoABCAEA(clave, ctx) {
        const s = escapeXmlAEA(ctx.stroke);
        const f = escapeXmlAEA(ctx.fill);
        const c20 = escapeXmlAEA(ctx.color20A);
        const sw = _fmtNumAEA(ctx.sw);
        const swF = _fmtNumAEA(ctx.swFino);
        const swM = _fmtNumAEA(ctx.swMed);
        const swR = _fmtNumAEA(ctx.swReforzado);

        let svg = '';
        const calificadores = [];

        switch (clave) {
            // --------------------------------------------------------------
            // A. ILUMINACIÓN (IUG / IUE) — 6 símbolos
            // --------------------------------------------------------------
            case 'BOCA_TECHO':
                // Círculo blanco opaco con cruz × (oculta cañerías convergentes)
                svg += `<circle cx="0" cy="0" r="9.5" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-6.7" y1="-6.7" x2="6.7" y2="6.7" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<line x1="6.7" y1="-6.7" x2="-6.7" y2="6.7" stroke="${s}" stroke-width="${swM}"/>`;
                return { svg, calificadores };

            case 'APLIQUE':
                // Aplique de pared (ref. IEC 60617 S00482)
                svg += `<line x1="0" y1="0" x2="0" y2="8.5" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="14.5" r="6" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-4.2" y1="10.3" x2="4.2" y2="18.7" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<line x1="4.2" y1="10.3" x2="-4.2" y2="18.7" stroke="${s}" stroke-width="${swF}"/>`;
                return { svg, calificadores };

            case 'VENTILADOR_TECHO':
                // Ventilador de techo (AEA 90364-7-771.8.5 ítem 3): 3 aspas + aro de barrido
                svg += `<circle cx="0" cy="0" r="10.2" fill="${f}" stroke="${s}" stroke-width="${swF}" stroke-dasharray="2.8 2"/>`;
                svg += `<ellipse cx="0" cy="-5.6" rx="2.2" ry="3.6" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(0)"/>`;
                svg += `<ellipse cx="0" cy="-5.6" rx="2.2" ry="3.6" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(120)"/>`;
                svg += `<ellipse cx="0" cy="-5.6" rx="2.2" ry="3.6" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(240)"/>`;
                svg += `<circle cx="0" cy="0" r="2.1" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="0" cy="0" r="0.8" fill="${s}"/>`;
                return { svg, calificadores };

            case 'EXTRACTOR':
                // Extractor de aire en pared: gabinete cuadrado + turbina 3 aspas + calificador EX
                svg += `<line x1="0" y1="0" x2="0" y2="4" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-7.5" y="4" width="15" height="15" rx="1.8" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="11.5" r="5.6" fill="none" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<ellipse cx="0" cy="8.4" rx="1.4" ry="2.2" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(0 0 11.5)"/>`;
                svg += `<ellipse cx="0" cy="8.4" rx="1.4" ry="2.2" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(120 0 11.5)"/>`;
                svg += `<ellipse cx="0" cy="8.4" rx="1.4" ry="2.2" fill="${f}" stroke="${s}" stroke-width="${swF}" transform="rotate(240 0 11.5)"/>`;
                svg += `<circle cx="0" cy="11.5" r="1.3" fill="${s}"/>`;
                calificadores.push({
                    lx: 12.6, ly: 11.5, texto: 'EX', color: ctx.stroke,
                    size: 6.2, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'LUZ_EMERGENCIA':
                // Luminaria autónoma de emergencia: doble foco lateral + sigla E derecha en centro
                svg += `<line x1="0" y1="0" x2="0" y2="3.8" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-10" y="3.8" width="20" height="9.4" rx="1.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="-6.8" cy="8.5" r="1.5" fill="none" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="6.8" cy="8.5" r="1.5" fill="none" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 0, ly: 8.6, texto: 'E', color: ctx.stroke,
                    size: 6.6, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'SENSOR_MOV':
                // Sensor de movimiento / presencia: domo a pared + 2 arcos de cobertura PIR
                svg += `<line x1="0" y1="0" x2="0" y2="3.5" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<path d="M -5.5 3.5 L 5.5 3.5 A 5.5 5.5 0 0 1 -5.5 3.5 Z" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="6" r="1.1" fill="${s}"/>`;
                svg += `<path d="M -6.36 9.86 A 9 9 0 0 0 6.36 9.86" fill="none" stroke="${s}" stroke-width="${swF}" stroke-linecap="round"/>`;
                svg += `<path d="M -9.19 12.69 A 13 13 0 0 0 9.19 12.69" fill="none" stroke="${s}" stroke-width="${swF}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            // --------------------------------------------------------------
            // B. MANIOBRA Y COMANDOS — 6 símbolos
            // --------------------------------------------------------------
            case 'LLAVE_1P':
                // Interruptor unipolar 1 efecto (IEC 60617 Parte 11)
                svg += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="9" r="4.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="3" y1="12" x2="9.8" y2="18.8" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="9.8" y1="18.8" x2="12.8" y2="15.8" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'LLAVE_2P':
                // Interruptor doble efecto (2 brazos divergentes; distinto de bipolar)
                svg += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="9" r="4.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-3" y1="12" x2="-9.5" y2="18.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-9.5" y1="18.5" x2="-12.5" y2="15.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="3" y1="12" x2="9.5" y2="18.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="9.5" y1="18.5" x2="12.5" y2="15.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'LLAVE_3P':
                // Interruptor triple efecto (3 brazos con gancho)
                svg += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="9" r="4.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-3" y1="12" x2="-9.6" y2="18.6" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-9.6" y1="18.6" x2="-12.6" y2="15.6" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="0" y1="13.2" x2="0" y2="21.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="0" y1="21.2" x2="3.6" y2="21.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="3" y1="12" x2="9.6" y2="18.6" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="9.6" y1="18.6" x2="12.6" y2="15.6" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'LLAVE_COMB':
                // Conmutador de combinación (ref. IEC 60617 S00270): 2 brazos opuestos en Z
                svg += `<line x1="0" y1="0" x2="0" y2="6.5" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="10.5" r="4" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-3.6" y1="8.8" x2="-8.6" y2="6.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-8.6" y1="6.5" x2="-10" y2="9.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="3.6" y1="12.2" x2="8.6" y2="14.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="8.6" y1="14.5" x2="10" y2="11.5" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'LLAVE_BIPOLAR':
                // Interruptor bipolar F+N: 1 brazo con doble gancho paralelo en el extremo
                svg += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="9" r="4.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="3" y1="12" x2="10.4" y2="19.4" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="8.2" y1="17.2" x2="11.2" y2="14.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="10.4" y1="19.4" x2="13.4" y2="16.4" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'PULSADOR':
                // Pulsador (timbre / automático de palier): círculo concéntrico con punto interior
                svg += `<line x1="0" y1="0" x2="0" y2="4.8" stroke="${s}" stroke-width="${swM}"/>`;
                svg += `<circle cx="0" cy="10" r="5.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="10" r="2" fill="${s}"/>`;
                return { svg, calificadores };

            // --------------------------------------------------------------
            // C. TOMACORRIENTES Y SALIDAS DE POTENCIA — 7 símbolos
            // Base 2P+T IEC 60617 / IRAM 2071: vástago + barra transversal PE + arco sin alas
            // --------------------------------------------------------------
            case 'TOMA_10A':
                svg += `<line x1="0" y1="0" x2="0" y2="9" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-5.8" y1="6" x2="5.8" y2="6" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                svg += `<path d="M -6.5 15.5 A 6.5 6.5 0 0 1 6.5 15.5" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="square"/>`;
                return { svg, calificadores };

            case 'TOMA_DOBLE':
                svg += `<line x1="0" y1="0" x2="0" y2="9" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-5.8" y1="6" x2="5.8" y2="6" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                svg += `<path d="M -6.5 15.5 A 6.5 6.5 0 0 1 6.5 15.5" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="square"/>`;
                calificadores.push({
                    lx: 13.5, ly: 12.2, texto: '×2', color: ctx.stroke,
                    size: 7.5, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_20A':
                // Trazo reforzado para diferenciar TUE 20A incluso en impresión B/N
                svg += `<line x1="0" y1="0" x2="0" y2="9" stroke="${s}" stroke-width="${swR}"/>`;
                svg += `<line x1="-6.2" y1="5.8" x2="6.2" y2="5.8" stroke="${s}" stroke-width="${_fmtNumAEA(ctx.swReforzado * 0.9)}" stroke-linecap="square"/>`;
                svg += `<path d="M -6.8 15.8 A 6.8 6.8 0 0 1 6.8 15.8" fill="none" stroke="${s}" stroke-width="${swR}" stroke-linecap="square"/>`;
                calificadores.push({
                    lx: 16.5, ly: 12.4, texto: '20A', color: ctx.color20A,
                    size: 7.2, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_CUADRUPLE':
                // Hasta 4 tomas 10A en caja cuadrada 100×100 (1 boca según AEA 771.8.5)
                svg += `<line x1="0" y1="0" x2="0" y2="9" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-5.8" y1="6" x2="5.8" y2="6" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                svg += `<path d="M -6.5 15.5 A 6.5 6.5 0 0 1 6.5 15.5" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="square"/>`;
                calificadores.push({
                    lx: 13.8, ly: 12.2, texto: '×4', color: ctx.stroke,
                    size: 7.5, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_EXT_IP44':
                // Tomacorriente 2P+T dentro de envolvente estanca + marca IP44 derecha
                svg += `<line x1="0" y1="0" x2="0" y2="3.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-9" y="3.2" width="18" height="15" rx="2.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="0" y1="3.2" x2="0" y2="9.2" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<line x1="-4.8" y1="6.4" x2="4.8" y2="6.4" stroke="${s}" stroke-width="${swF}" stroke-linecap="square"/>`;
                svg += `<path d="M -5.4 14.6 A 5.4 5.4 0 0 1 5.4 14.6" fill="none" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                calificadores.push({
                    lx: 16.5, ly: 11, texto: 'IP44', color: ctx.stroke,
                    size: 6.2, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_LLAVE_BANO':
                // Combinado de obra: toma 10A 2P+T (con PE) + llave 1P con gancho en una caja
                svg += `<line x1="0" y1="0" x2="0" y2="3.6" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-8" y1="3.6" x2="8" y2="3.6" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                // Módulo izquierdo: toma 10A 2P+T
                svg += `<line x1="-8" y1="3.6" x2="-8" y2="10.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-12.2" y1="7" x2="-3.8" y2="7" stroke="${s}" stroke-width="${swM}" stroke-linecap="square"/>`;
                svg += `<path d="M -12.6 14.8 A 4.6 4.6 0 0 1 -3.4 14.8" fill="none" stroke="${s}" stroke-width="${sw}" stroke-linecap="square"/>`;
                // Módulo derecho: llave 1P
                svg += `<line x1="8" y1="3.6" x2="8" y2="6.8" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="8" cy="10.4" r="3.6" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="10.5" y1="12.9" x2="15.2" y2="17.6" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="15.2" y1="17.6" x2="17.6" y2="15.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'CARGA_FIJA':
                // Boca de conexión directa / bornera ACU (split, bomba, termotanque)
                svg += `<line x1="0" y1="0" x2="0" y2="4.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-7.5" y="4.2" width="15" height="11" rx="1" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="-3.8" cy="9.7" r="1.4" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="0" cy="9.7" r="1.4" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="3.8" cy="9.7" r="1.4" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 15.2, ly: 9.7, texto: 'CF', color: ctx.stroke,
                    size: 6.4, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            default:
                return null;
        }
    }

// === FIN PARTE 2 DE 3 — Pegar PARTE 3/3 inmediatamente debajo ===

    // ======================================================================
    // CONTEXTO DE TRAZO (MODO COLOR / SELECCIÓN / MONOCROMO B/N)
    // ======================================================================
    function _construirContextoTrazoAEA(opciones = {}) {
        const monocromo = opciones.monocromo === true;
        const seleccionado = opciones.seleccionado === true;
        const strokeDefault = monocromo ? '#0f172a' : (seleccionado ? '#f59e0b' : '#0f172a');
        const stroke = (typeof opciones.stroke === 'string' && opciones.stroke.trim())
            ? opciones.stroke.trim()
            : strokeDefault;
        const fill = (typeof opciones.fill === 'string' && opciones.fill.trim())
            ? opciones.fill.trim()
            : '#ffffff';

        const color20ADefault = (monocromo || seleccionado) ? stroke : '#dc2626';
        const color20A = (typeof opciones.color20A === 'string' && opciones.color20A.trim())
            ? opciones.color20A.trim()
            : color20ADefault;

        const colorAlimDefault = (monocromo || seleccionado) ? stroke : '#dc2626';
        const colorAlim = (typeof opciones.colorAlim === 'string' && opciones.colorAlim.trim())
            ? opciones.colorAlim.trim()
            : colorAlimDefault;

        const sw = (Number.isFinite(opciones.strokeWidth) && opciones.strokeWidth > 0)
            ? opciones.strokeWidth
            : 1.8;

        const fontFamily = (typeof opciones.fontFamily === 'string' && opciones.fontFamily.trim())
            ? opciones.fontFamily.trim()
            : 'Arial, Helvetica, sans-serif';

        return {
            stroke,
            fill,
            color20A,
            colorAlim,
            monocromo,
            seleccionado,
            sw,
            swFino: sw * 0.72,
            swMed: sw * 0.88,
            swReforzado: sw * 1.48,
            fontFamily
        };
    }

    // ======================================================================
    // TRAZOS SVG — GRUPOS D (TABLEROS/PAT), E (CANALIZACIONES) Y F (MBTF/ELV)
    // Mismo sistema local en unidades Croquis (escala = 1):
    //   - Pared: apoyo en y = 0, proyección hacia +Y (interior).
    //   - Piso/libre: centrado en (0, 0).
    // Devuelve { svg, calificadores } o null si la clave no pertenece a D–F.
    // ======================================================================
    function _trazarGrupoDEFAEA(clave, ctx) {
        const s = escapeXmlAEA(ctx.stroke);
        const f = escapeXmlAEA(ctx.fill);
        const cAlim = escapeXmlAEA(ctx.colorAlim);
        const sw = _fmtNumAEA(ctx.sw);
        const swF = _fmtNumAEA(ctx.swFino);
        const swM = _fmtNumAEA(ctx.swMed);
        const swR = _fmtNumAEA(ctx.swReforzado);

        let svg = '';
        const calificadores = [];

        switch (clave) {
            // --------------------------------------------------------------
            // D. ALIMENTACIÓN, TABLEROS Y PUESTA A TIERRA — 6 símbolos
            // --------------------------------------------------------------
            case 'MEDIDOR':
                // Medidor de energía (M) en pilar / gabinete (AEA 771.6 / 95150)
                svg += `<line x1="0" y1="0" x2="0" y2="3" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-9.2" y="3" width="18.4" height="15.4" rx="1.4" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="10.7" r="5.6" fill="none" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 0, ly: 10.7, texto: 'M', color: ctx.stroke,
                    size: 7.2, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TABLERO_PRINCIPAL':
                // Tablero principal (TP): trazo reforzado + rayado diagonal fino (sin empaste negro)
                svg += `<line x1="0" y1="0" x2="0" y2="2.8" stroke="${s}" stroke-width="${swR}"/>`;
                svg += `<rect x="-13" y="2.8" width="26" height="12.6" fill="${f}" stroke="${s}" stroke-width="${swR}"/>`;
                svg += `<line x1="-13" y1="7" x2="-4.33" y2="2.8" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<line x1="-13" y1="11.2" x2="4.33" y2="2.8" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<line x1="-13" y1="15.4" x2="13" y2="2.8" stroke="${s}" stroke-width="${swM}"/>`;
                calificadores.push({
                    lx: 20, ly: 9.1, texto: 'TP', color: ctx.stroke,
                    size: 6.8, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TABLERO':
                // Tablero seccional (TS / TSG): mitad diagonal sombreada (diferenciado de TP)
                svg += `<line x1="0" y1="0" x2="0" y2="2.8" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-12" y="2.8" width="24" height="11" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<polygon points="-12,2.8 12,2.8 -12,13.8" fill="${s}"/>`;
                calificadores.push({
                    lx: 19, ly: 8.3, texto: 'TS', color: ctx.stroke,
                    size: 6.4, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'PAT_JABALINA':
                // Jabalina PAT en cámara de inspección (IEC 60417 Nº 5019 / IRAM 2309)
                svg += `<circle cx="0" cy="0" r="10.2" fill="${f}" stroke="${s}" stroke-width="${sw}" stroke-dasharray="3.2 1.8"/>`;
                svg += `<line x1="0" y1="-6.5" x2="0" y2="0.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-6.2" y1="0.2" x2="6.2" y2="0.2" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-4" y1="3" x2="4" y2="3" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                svg += `<line x1="-1.9" y1="5.8" x2="1.9" y2="5.8" stroke="${s}" stroke-width="${sw}" stroke-linecap="round"/>`;
                return { svg, calificadores };

            case 'BARRA_BEP':
                // Barra equipotencial principal / local (BEP) con 4 bornes
                svg += `<line x1="0" y1="0" x2="0" y2="3.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-10.5" y="3.2" width="21" height="9.4" rx="1.2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-8.2" y1="7.9" x2="8.2" y2="7.9" stroke="${s}" stroke-width="${swR}" stroke-linecap="square"/>`;
                svg += `<circle cx="-5.8" cy="7.9" r="1.15" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="-1.9" cy="7.9" r="1.15" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="1.9" cy="7.9" r="1.15" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<circle cx="5.8" cy="7.9" r="1.15" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 19, ly: 7.9, texto: 'BEP', color: ctx.stroke,
                    size: 6.2, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'ALIM_AMBIENTE':
                // Flecha de acometida / pase entre niveles o ambientes
                svg += `<circle cx="0" cy="4.2" r="3.2" fill="${cAlim}" stroke="${f}" stroke-width="${_fmtNumAEA(ctx.sw * 0.56)}"/>`;
                svg += `<line x1="0" y1="4.2" x2="0" y2="15.8" stroke="${cAlim}" stroke-width="${_fmtNumAEA(ctx.sw * 1.22)}"/>`;
                svg += `<polygon points="-4.5,13 4.5,13 0,20" fill="${cAlim}"/>`;
                return { svg, calificadores };

            // --------------------------------------------------------------
            // E. CANALIZACIONES Y NODOS AUXILIARES — 2 símbolos
            // --------------------------------------------------------------
            case 'CAJA_PASO':
                // Caja de paso o derivación (cuadrado blanco con cruz ×)
                svg += `<line x1="0" y1="0" x2="0" y2="2.8" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-6" y="2.8" width="12" height="12" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-6" y1="2.8" x2="6" y2="14.8" stroke="${s}" stroke-width="${swF}"/>`;
                svg += `<line x1="6" y1="2.8" x2="-6" y2="14.8" stroke="${s}" stroke-width="${swF}"/>`;
                return { svg, calificadores };

            case 'CODO_CANERIA':
                // Nodo auxiliar de replanteo 2.5D centrado en (0, 0)
                svg += `<rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<circle cx="0" cy="0" r="2" fill="${s}"/>`;
                return { svg, calificadores };

            // --------------------------------------------------------------
            // F. MUY BAJA TENSIÓN Y SEÑALES (MBTF / ELV) — 4 símbolos
            // --------------------------------------------------------------
            case 'TIMBRE_CHICHARRA':
                // Campanilla / zumbador de timbre (cúpula a muro + percutor)
                svg += `<line x1="0" y1="0" x2="0" y2="4.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<path d="M -6.8 11 A 6.8 6.8 0 0 1 6.8 11 Z" fill="${f}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`;
                svg += `<circle cx="0" cy="12.7" r="1.4" fill="${s}"/>`;
                return { svg, calificadores };

            case 'PORTERO':
                // Intercomunicador / portero eléctrico (altavoz + pulsador)
                svg += `<line x1="0" y1="0" x2="0" y2="3.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<rect x="-7.4" y="3.2" width="14.8" height="13.4" rx="1.8" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<line x1="-4.2" y1="6.4" x2="4.2" y2="6.4" stroke="${s}" stroke-width="${swF}" stroke-linecap="round"/>`;
                svg += `<line x1="-4.2" y1="8.8" x2="4.2" y2="8.8" stroke="${s}" stroke-width="${swF}" stroke-linecap="round"/>`;
                svg += `<circle cx="0" cy="13" r="1.8" fill="${f}" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 13.8, ly: 9.9, texto: 'PR', color: ctx.stroke,
                    size: 6.4, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_DATOS':
                // Boca de datos / RJ45: triángulo base a pared + ranura interna
                svg += `<line x1="0" y1="0" x2="0" y2="3.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<polygon points="-6.2,3.2 6.2,3.2 0,14.8" fill="${f}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`;
                svg += `<rect x="-2" y="5.2" width="4" height="2.8" fill="none" stroke="${s}" stroke-width="${swF}"/>`;
                calificadores.push({
                    lx: 13, ly: 9.4, texto: 'RJ', color: ctx.stroke,
                    size: 6.4, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            case 'TOMA_TV':
                // Boca TV / coaxil: triángulo invertido + núcleo coaxil (distinto de RJ45)
                svg += `<line x1="0" y1="0" x2="0" y2="3.2" stroke="${s}" stroke-width="${sw}"/>`;
                svg += `<polygon points="0,3.2 -6.2,14.6 6.2,14.6" fill="${f}" stroke="${s}" stroke-width="${sw}" stroke-linejoin="round"/>`;
                svg += `<circle cx="0" cy="10.6" r="1.5" fill="${s}"/>`;
                calificadores.push({
                    lx: 13.5, ly: 10.2, texto: 'TV', color: ctx.stroke,
                    size: 6.4, weight: 'bold', anchor: 'middle'
                });
                return { svg, calificadores };

            default:
                return null;
        }
    }

    function _trazarSimboloAEA(clave, ctx) {
        const res = _trazarGrupoABCAEA(clave, ctx) || _trazarGrupoDEFAEA(clave, ctx);
        if (res) return res;

        // Respaldo defensivo para claves desconocidas o borradores corruptos
        const s = escapeXmlAEA(ctx.stroke);
        const f = escapeXmlAEA(ctx.fill);
        const sw = _fmtNumAEA(ctx.sw);
        return {
            svg: `<rect x="-6" y="-6" width="12" height="12" fill="${f}" stroke="${s}" stroke-width="${sw}"/>`,
            calificadores: []
        };
    }

    // ======================================================================
    // CALIFICADORES CONTRA-ROTADOS (SIEMPRE DERECHOS EN 0°–360°)
    // Se ubican fuera del <g transform="rotate(...)"> usando rotarPuntoLocalAEA.
    // Se usa dy="0.35em" para centrado vertical consistente en Android/PDF.
    // ======================================================================
    function _renderizarCalificadoresAEA(calificadores, rot, escala, ctx) {
        if (!Array.isArray(calificadores) || calificadores.length === 0) return '';
        let out = '';

        for (let i = 0; i < calificadores.length; i++) {
            const c = calificadores[i];
            if (!c || c.texto === undefined || c.texto === null || c.texto === '') continue;

            const pos = rotarPuntoLocalAEA(c.lx, c.ly, rot);
            const tx = _fmtNumAEA(pos.x * escala);
            const ty = _fmtNumAEA(pos.y * escala);
            const fsBase = (Number.isFinite(c.size) && c.size > 0) ? c.size : 6.5;
            const fs = _fmtNumAEA(fsBase * escala);
            const color = escapeXmlAEA(c.color || ctx.stroke);
            const weight = escapeXmlAEA(c.weight || 'bold');
            const anchor = escapeXmlAEA(c.anchor || 'middle');
            const ff = escapeXmlAEA(c.fontFamily || ctx.fontFamily);
            const texto = escapeXmlAEA(c.texto);

            out += `<text x="${tx}" y="${ty}" dy="0.35em" fill="${color}" font-family="${ff}" font-size="${fs}" font-weight="${weight}" text-anchor="${anchor}">${texto}</text>`;
        }

        return out;
    }

    function _serializarAttrsSvgAEA(attrs) {
        if (!attrs) return '';
        if (typeof attrs === 'string') {
            const trimmed = attrs.trim();
            return trimmed ? ` ${trimmed}` : '';
        }
        if (typeof attrs !== 'object') return '';

        let out = '';
        const keys = Object.keys(attrs);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (!/^[a-zA-Z_:][a-zA-Z0-9_.:-]*$/.test(k)) continue;
            const v = attrs[k];
            if (v === null || v === undefined || v === false) continue;
            out += ` ${k}="${escapeXmlAEA(v)}"`;
        }
        return out;
    }

    // ======================================================================
    // RENDERIZADOR PRINCIPAL (CROQUIS Y PLANO)
    // ======================================================================
    function renderizarSimboloAEA(tipoOEl, opciones = {}) {
        const esObj = tipoOEl && typeof tipoOEl === 'object';
        const rawTipo = esObj ? tipoOEl.tipo : tipoOEl;
        const clave = normalizarClaveSimboloAEA(rawTipo, null);

        const px = Number.isFinite(opciones.px) ? opciones.px : 0;
        const py = Number.isFinite(opciones.py) ? opciones.py : 0;
        const escala = (Number.isFinite(opciones.escala) && opciones.escala > 0) ? opciones.escala : 1;
        const rot = Number.isFinite(opciones.rot)
            ? ((opciones.rot % 360) + 360) % 360
            : obtenerRotacionSimboloAEA(esObj ? tipoOEl : 0);

        const ctx = _construirContextoTrazoAEA(opciones);
        const trazo = _trazarSimboloAEA(clave, ctx);

        const haloSvg = opciones.incluirHalo === true
            ? dibujarHaloSimboloAEA(clave || rawTipo, {
                px: 0,
                py: 0,
                rot,
                escala,
                zoom: opciones.zoom,
                stroke: opciones.haloStroke,
                fill: opciones.haloFill,
                pad: opciones.haloPad,
                strokeWidth: opciones.haloStrokeWidth,
                incluirTransform: true
            })
            : '';

        const geomTransforms = [];
        if (rot !== 0) geomTransforms.push(`rotate(${_fmtNumAEA(rot)})`);
        if (escala !== 1) geomTransforms.push(`scale(${_fmtNumAEA(escala)})`);

        const geomSvg = geomTransforms.length > 0
            ? `<g transform="${geomTransforms.join(' ')}">${trazo.svg}</g>`
            : trazo.svg;

        const qualSvg = opciones.mostrarCalificadores === false
            ? ''
            : _renderizarCalificadoresAEA(trazo.calificadores, rot, escala, ctx);

        if (opciones.incluirTransform === false) {
            return `${haloSvg}${geomSvg}${qualSvg}`;
        }

        const tOuter = (px !== 0 || py !== 0)
            ? ` transform="translate(${_fmtNumAEA(px)}, ${_fmtNumAEA(py)})"`
            : '';
        const attrsStr = _serializarAttrsSvgAEA(opciones.attrs);

        return `<g${tOuter}${attrsStr}>${haloSvg}${geomSvg}${qualSvg}</g>`;
    }

    // ======================================================================
    // GENERADOR DE MINIATURAS SVG CUADRADAS (PALETAS Y LEYENDA PDF)
    // ======================================================================
    function renderizarMiniSvgAEA(tipo, opciones = {}) {
        const clave = normalizarClaveSimboloAEA(tipo, null);
        const meta = clave ? CATALOGO_SIMBOLOS_AEA[clave] : null;
        const b = (clave && BBOX_LOCAL_SIMBOLOS_AEA[clave]) || {
            x1: -7.0, y1: -7.0, x2: 7.0, y2: 7.0
        };

        const size = (Number.isFinite(opciones.size) && opciones.size > 0) ? opciones.size : 24;
        const width = (Number.isFinite(opciones.width) && opciones.width > 0) ? opciones.width : size;
        const height = (Number.isFinite(opciones.height) && opciones.height > 0) ? opciones.height : size;
        const pad = Number.isFinite(opciones.pad) ? opciones.pad : 2.6;
        const mostrarMuro = (opciones.mostrarMuro !== false) && Boolean(meta && meta.pared);

        const ctx = _construirContextoTrazoAEA(opciones);

        // Línea de muro de referencia acotada al cuerpo (sin extenderse sobre siglas derechas)
        const muroX1 = mostrarMuro ? Math.min(-10, b.x1) : b.x1;
        const muroX2 = mostrarMuro ? Math.max(10, Math.min(b.x2, Math.abs(b.x1) + 2)) : b.x2;

        const minX = Math.min(b.x1, muroX1) - pad;
        const maxX = Math.max(b.x2, muroX2) + pad;
        const minY = (mostrarMuro ? Math.min(b.y1, -1.6) : b.y1) - pad;
        const maxY = b.y2 + pad;

        const lado = Math.max(maxX - minX, maxY - minY);
        const vbX = (minX + maxX - lado) / 2;
        const vbY = (minY + maxY - lado) / 2;

        const muroSvg = mostrarMuro
            ? `<line x1="${_fmtNumAEA(muroX1)}" y1="0" x2="${_fmtNumAEA(muroX2)}" y2="0" stroke="${escapeXmlAEA(ctx.stroke)}" stroke-width="${_fmtNumAEA(Math.max(ctx.sw * 0.95, 1.8))}" stroke-linecap="round"/>`
            : '';

        const cuerpoSvg = renderizarSimboloAEA(clave || tipo, {
            px: 0,
            py: 0,
            rot: 0,
            escala: 1,
            stroke: ctx.stroke,
            fill: ctx.fill,
            color20A: ctx.color20A,
            colorAlim: ctx.colorAlim,
            strokeWidth: ctx.sw,
            monocromo: ctx.monocromo,
            seleccionado: ctx.seleccionado,
            fontFamily: ctx.fontFamily,
            mostrarCalificadores: opciones.mostrarCalificadores !== false,
            incluirTransform: false
        });

        const claseAttr = (typeof opciones.clase === 'string' && opciones.clase.trim())
            ? ` class="${escapeXmlAEA(opciones.clase.trim())}"`
            : '';
        const tieneTitulo = typeof opciones.title === 'string' && opciones.title.trim().length > 0;
        const ariaAttrs = tieneTitulo ? ' role="img"' : ' aria-hidden="true"';
        const titleTag = tieneTitulo ? `<title>${escapeXmlAEA(opciones.title.trim())}</title>` : '';

        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${_fmtNumAEA(vbX)} ${_fmtNumAEA(vbY)} ${_fmtNumAEA(lado)} ${_fmtNumAEA(lado)}" width="${_fmtNumAEA(width)}" height="${_fmtNumAEA(height)}"${claseAttr}${ariaAttrs}>${titleTag}${muroSvg}${cuerpoSvg}</svg>`;
    }

    // ======================================================================
    // EXPORTACIÓN PÚBLICA (window.SimbolosAEA)
    // ======================================================================
    const SimbolosAEA = Object.freeze({
        version: VERSION_SIMBOLOS_AEA,
        grupos: GRUPOS_SIMBOLOS_AEA,
        catalogo: CATALOGO_SIMBOLOS_AEA,
        aliases: ALIASES_SIMBOLOS_AEA,
        bboxLocal: BBOX_LOCAL_SIMBOLOS_AEA,
        haloLocal: HALO_LOCAL_SIMBOLOS_AEA,

        escapeXmlAEA,
        normalizarClaveSimboloAEA,
        obtenerMetaSimboloAEA,
        obtenerRotacionSimboloAEA,
        rotarPuntoLocalAEA,
        listarSimbolosAEA,
        listarGruposSimbolosAEA,
        obtenerPresetsParaCroquisAEA,
        obtenerBBoxSimboloAEA,
        dibujarHaloSimboloAEA,
        renderizarSimboloAEA,
        renderizarMiniSvgAEA
    });

    global.SimbolosAEA = SimbolosAEA;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = SimbolosAEA;
    }

})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));

// === FIN ./shared/simbolos-aea.js v1.0.0 ===
