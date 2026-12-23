// ==========================================
// global.js - FUNCIONES COMPARTIDAS (WHATSAPP)
// ==========================================
let globalWspMensajeActual = "";
let globalWspTelefonoActual = "";

// 1. Abrir Modal Universal
function abrirModalWspGlobal(telefonoCliente, mensajeGenerado) {
    globalWspMensajeActual = mensajeGenerado;
    globalWspTelefonoActual = telefonoCliente;
    
    const modal = document.getElementById('modalWhatsApp');
    if (modal) modal.classList.remove('oculto');
    
    const btnAgendado = document.getElementById('btnWspGuardado');
    const inputManual = document.getElementById('inputWspManual');
    
    if (inputManual) inputManual.value = ""; // Limpia el input

    // Muestra u oculta el botón del cliente agendado
    if (btnAgendado) {
        if (globalWspTelefonoActual && globalWspTelefonoActual.trim() !== "") {
            btnAgendado.innerHTML = `<i class="fa-brands fa-whatsapp" style="color: white;"></i> Enviar al Cliente (${globalWspTelefonoActual})`;
            btnAgendado.style.display = 'flex';
        } else {
            btnAgendado.style.display = 'none';
        }
    }
}

// 2. Cerrar Modal
function cerrarModalWspGlobal() {
    const modal = document.getElementById('modalWhatsApp');
    if (modal) modal.classList.add('oculto');
}

// 3. Enviar al contacto guardado
function enviarWspGuardadoGlobal() {
    if (!globalWspTelefonoActual) return;
    procesarEnvioWspGlobal(globalWspTelefonoActual);
}

// 4. Enviar a número manual
function enviarWspManualGlobal() {
    const inputManual = document.getElementById('inputWspManual');
    const numero = inputManual ? inputManual.value.trim() : "";
    
    if (!numero) {
        if (typeof mostrarAlertaCorp === 'function') {
            mostrarAlertaCorp("Faltan Datos", "Por favor, ingresá un número válido.");
        } else {
            alert("Por favor, ingresá un número válido.");
        }
        return;
    }
    procesarEnvioWspGlobal(numero);
}

// 5. Buscar libremente en WhatsApp
function buscarEnWspGlobal() {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(globalWspMensajeActual)}`, '_blank');
    cerrarModalWspGlobal();
}

// 6. Lógica de formateo y envío
function procesarEnvioWspGlobal(numero) {
    let cleanNumber = numero.replace(/\D/g, '');
    
    // Auto-formateo a código argentino si no lo tiene
    if (cleanNumber.length === 10) cleanNumber = "549" + cleanNumber;
    else if (!cleanNumber.startsWith("54")) cleanNumber = "549" + cleanNumber;
    
    window.open(`https://wa.me/${cleanNumber}?text=${encodeURIComponent(globalWspMensajeActual)}`, '_blank');
    cerrarModalWspGlobal();
}

// ==========================================
// global.js - AGENDA Y MODALES COMPARTIDOS
// ==========================================
let contactosAgendaGlobal = [];

function abrirModalAgendaGlobal() {
    // 1. Resolver UID desde función local o respaldo directo en Firebase Auth
    let uid = null;
    if (typeof obtenerUid === 'function') {
        uid = obtenerUid();
    } else if (typeof obtenerUidSeguro === 'function') {
        uid = obtenerUidSeguro();
    }

    if (!uid && typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.auth === 'function') {
        const userActual = firebase.auth().currentUser;
        if (userActual) {
            const esPassword = Array.isArray(userActual.providerData) &&
                userActual.providerData.some(p => p && p.providerId === 'password');
            if (!esPassword || userActual.emailVerified) {
                uid = userActual.uid;
            }
        }
    }

    // 2. Resolver Firestore desde variable local o instancia compartida de Firebase
    let dbInst = null;
    try {
        if (typeof db !== 'undefined' && db) dbInst = db;
    } catch (_) {}

    if (!dbInst && typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.firestore === 'function') {
        dbInst = firebase.firestore();
        try {
            if (typeof db !== 'undefined' && !db) db = dbInst;
        } catch (_) {}
    }

    if (!uid || !dbInst) {
        if (typeof mostrarAlertaCorp === 'function') {
            mostrarAlertaCorp("Error", "Sin sesión detectada.");
        } else {
            alert("⚠️ Sin sesión detectada.");
        }
        return;
    }

    const modal = document.getElementById('modalAgenda');
    const buscador = document.getElementById('buscadorAgenda');
    const lista = document.getElementById('listaAgenda');
    if (!modal || !lista) return;

    modal.classList.remove('oculto');
    if (buscador) buscador.value = "";

    if (!navigator.onLine) {
        lista.innerHTML = "<p style='color:var(--ngc-warning, #f59e0b); text-align:center; padding:12px;'>Sin conexión a internet para consultar la Agenda.</p>";
        return;
    }

    lista.innerHTML = "<div style='text-align:center; padding:16px; color:var(--ngc-neon);'><i class='fa-solid fa-circle-notch fa-spin'></i> Cargando contactos...</div>";

    let timer = null;
    const consulta = dbInst.collection("perfiles").doc(uid).collection("contactos")
        .orderBy("nombre").get();
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Tiempo de espera agotado")), 10000);
    });

    Promise.race([consulta, timeout])
        .then((snapshot) => {
            contactosAgendaGlobal = [];
            snapshot.forEach((doc) => {
                contactosAgendaGlobal.push({ id: doc.id, ...doc.data() });
            });
            filtrarAgendaGlobal();
        })
        .catch((err) => {
            console.error("[Agenda Global] Error al cargar contactos:", err);
            lista.innerHTML = "<p style='color:var(--error-red); text-align:center; padding:12px;'>Error al cargar contactos. Intentá nuevamente.</p>";
        })
        .finally(() => {
            if (timer) clearTimeout(timer);
        });
}

function cerrarModalAgendaGlobal() {
    document.getElementById('modalAgenda').classList.add('oculto');
}

function filtrarAgendaGlobal() {
    const inputBuscador = document.getElementById('buscadorAgenda');
    const contenedor = document.getElementById('listaAgenda');
    if (!contenedor) return;

    const texto = (inputBuscador ? inputBuscador.value : '').toLowerCase().trim();
    contenedor.innerHTML = '';

    const filtrados = (contactosAgendaGlobal || []).filter(c =>
        (c.nombre || '').toLowerCase().includes(texto) ||
        (c.dir || c.direccion || '').toLowerCase().includes(texto) ||
        (c.telefono || c.tel || '').toLowerCase().includes(texto)
    );

    if (filtrados.length === 0) {
        contenedor.innerHTML = "<p style='color:var(--ngc-text-faded); text-align:center;'>Sin resultados.</p>";
        return;
    }

    filtrados.forEach(c => {
        const nombreVal = String(c.nombre || '');
        const telVal = String(c.telefono || c.tel || '');
        const dirVal = String(c.dir || c.direccion || '');

        const div = document.createElement('div');
        div.className = 'modal-list-item';

        const infoWrap = document.createElement('div');
        const h4 = document.createElement('h4');
        h4.textContent = nombreVal || 'Sin nombre';
        const small = document.createElement('small');
        small.textContent = dirVal || 'Sin dirección';
        infoWrap.appendChild(h4);
        infoWrap.appendChild(small);

        const btnUsar = document.createElement('button');
        btnUsar.type = 'button';
        btnUsar.className = 'corp-btn-small';
        btnUsar.textContent = 'Usar';
        btnUsar.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (typeof window.seleccionarContacto === 'function') {
                window.seleccionarContacto(nombreVal, dirVal, telVal);
            }
            if (typeof cerrarModalAgendaGlobal === 'function') {
                cerrarModalAgendaGlobal();
            }
        });

        div.appendChild(infoWrap);
        div.appendChild(btnUsar);
        contenedor.appendChild(div);
    });
}

function cerrarModalBorradoresGlobal() {
    document.getElementById('modalBorradores').classList.add('oculto');
}

// ==========================================
// global.js - MODAL REINICIO / NUEVO DOC
// ==========================================
function abrirModalConfirmarNuevoGlobal() {
    const modal = document.getElementById('modalConfirmarNuevo');
    if (modal) modal.classList.remove('oculto');
}

function cerrarModalConfirmarNuevoGlobal() {
    const modal = document.getElementById('modalConfirmarNuevo');
    if (modal) modal.classList.add('oculto');
}

// ==============================================================
// CONTROL GLOBAL DEL BOTÓN NATIVO "VOLVER" (PWA EXIT GUARD)
// ==============================================================
(function inicializarControlSalidaPWA() {
    let ignorarProximoPopstate = false;

    // 1. Inyectar estilos mínimos de respaldo (para que funcione también en la raíz sin global.css)
    function inyectarEstilosModalSalida() {
        if (document.getElementById('estilos-modal-salida-pwa')) return;
        const style = document.createElement('style');
        style.id = 'estilos-modal-salida-pwa';
        style.textContent = `
            #modalSalirPWA {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.72);
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                z-index: 999999;
            }
            #modalSalirPWA.oculto {
                display: none !important;
            }
            #modalSalirPWA .pwa-exit-card {
                background: var(--ngc-glass, var(--corp-card-bg, #242526));
                border: var(--ngc-border-glass, var(--corp-border, 1px solid #3E4042));
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
                border-radius: 14px;
                padding: 24px 20px;
                width: 100%;
                max-width: 380px;
                text-align: center;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
            }
            #modalSalirPWA .pwa-exit-actions {
                display: flex;
                gap: 10px;
                margin-top: 20px;
            }
            #modalSalirPWA .pwa-exit-btn {
                flex: 1;
                padding: 12px 14px;
                border-radius: 8px;
                font-size: 0.9rem;
                font-weight: 700;
                cursor: pointer;
                border: none;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                transition: transform 0.15s ease, opacity 0.15s ease;
            }
            #modalSalirPWA .pwa-exit-btn:active {
                transform: scale(0.97);
            }
            #modalSalirPWA .btn-permanecer {
                background: var(--ngc-neon, var(--corp-accent, #2374E1));
                color: #ffffff;
            }
            #modalSalirPWA .btn-salir-app {
                background: transparent;
                color: var(--error-red, var(--corp-danger, #E41E3F));
                border: 1px solid var(--error-red, var(--corp-danger, #E41E3F));
            }
        `;
        document.head.appendChild(style);
    }

    // 2. Inyectar el HTML del modal en el DOM
    function inyectarModalSalida() {
        if (document.getElementById('modalSalirPWA')) return;
        inyectarEstilosModalSalida();

        const modalHTML = `
            <div id="modalSalirPWA" class="modal-overlay oculto gpu-accel" role="dialog" aria-modal="true">
                <div class="corp-modal-card pwa-exit-card">
                    <i class="fa-solid fa-right-from-bracket" style="font-size: 2.2rem; color: var(--error-red, #E41E3F); margin-bottom: 12px; display: block;"></i>
                    <h3 style="margin-bottom: 8px; font-size: 1.15rem; color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));">
                        ¿Salir de la aplicación?
                    </h3>
                    <p style="font-size: 0.88rem; line-height: 1.4; color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8)); margin: 0;">
                        Para moverte entre secciones sin cerrar la app, utilizá los <b>botones de navegación de abajo</b>.
                    </p>
                    <div class="corp-modal-actions pwa-exit-actions">
                        <button type="button" class="pwa-exit-btn btn-permanecer" onclick="permanecerEnPWA()">
                            <i class="fa-solid fa-check"></i> Permanecer
                        </button>
                        <button type="button" class="pwa-exit-btn btn-salir-app" onclick="salirDePWA()">
                            <i class="fa-solid fa-door-open"></i> Salir
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    // 3. Armar el estado en el historial para interceptar el botón Volver
    function armarTrampaHistorial() {
        if (!window.history.state || !window.history.state.pwaTrap) {
            window.history.pushState({ pwaTrap: true }, '', window.location.href);
        }
    }

    // 4. Acciones de los botones del modal
    window.permanecerEnPWA = function () {
        const modal = document.getElementById('modalSalirPWA');
        if (modal) modal.classList.add('oculto');
        // Volver a bloquear el botón atrás para la próxima vez
        window.history.pushState({ pwaTrap: true }, '', window.location.href);
    };

    window.salirDePWA = function () {
        const modal = document.getElementById('modalSalirPWA');
        if (modal) modal.classList.add('oculto');
        ignorarProximoPopstate = true;

        // Intentar cerrar la ventana standalone de la PWA
        window.close();

        // Retroceder todo el historial interno de la PWA para salir al escritorio del teléfono
        const pasosAtras = window.history.length - 1;
        if (pasosAtras > 0) {
            window.history.go(-pasosAtras);
        } else {
            window.history.back();
        }
    };

    // 5. Escuchar el evento nativo de retroceso del celular
    window.addEventListener('popstate', function () {
        if (ignorarProximoPopstate) {
            ignorarProximoPopstate = false;
            return;
        }
        inyectarModalSalida();
        const modal = document.getElementById('modalSalirPWA');
        if (modal) modal.classList.remove('oculto');
    });

    // Inicializar al cargar la página y reforzar en el primer toque (requisito de Chrome Android)
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            inyectarModalSalida();
            armarTrampaHistorial();
        });
    } else {
        inyectarModalSalida();
        armarTrampaHistorial();
    }

    window.addEventListener('pointerdown', armarTrampaHistorial, { once: true });
})();
                            
// ==========================================================================
// MOTOR GLOBAL DE SELECTORES TIPO ACORDEÓN (AUTO-HYDRATION PWA)
// ==========================================================================
(function () {
    function posicionarListaFlotante(details, summary, list) {
        if (!details.open) {
            list.classList.remove('is-floating');
            list.style.top = '';
            list.style.bottom = '';
            list.style.left = '';
            list.style.width = '';
            return;
        }

        const rect = summary.getBoundingClientRect();
        const margen = 10;
        const anchoDeseado = Math.min(window.innerWidth - margen * 2, Math.max(rect.width, 220));
        let left = rect.left;

        if (left + anchoDeseado > window.innerWidth - margen) {
            left = Math.max(margen, window.innerWidth - anchoDeseado - margen);
        }

        list.classList.add('is-floating');
        list.style.left = `${left}px`;
        list.style.width = `${anchoDeseado}px`;

        const espacioAbajo = window.innerHeight - rect.bottom - margen;
        const espacioArriba = rect.top - margen;

        if (espacioAbajo < 190 && espacioArriba > espacioAbajo) {
            list.style.top = 'auto';
            list.style.bottom = `${window.innerHeight - rect.top + 6}px`;
            list.style.maxHeight = `${Math.min(250, espacioArriba - 8)}px`;
        } else {
            list.style.bottom = 'auto';
            list.style.top = `${rect.bottom + 6}px`;
            list.style.maxHeight = `${Math.min(250, Math.max(120, espacioAbajo - 8))}px`;
        }
    }

    function mejorarSelectNativo(select) {
        if (!select || select.dataset.corpUpgraded === '1' || select.dataset.native === 'true') return;
        select.dataset.corpUpgraded = '1';

        const details = document.createElement('details');
        details.className = 'corp-custom-select';
        if (select.disabled) details.setAttribute('disabled', 'true');

        const summary = document.createElement('summary');
        summary.className = select.className || 'corp-input';
        if (select.getAttribute('style')) {
            summary.setAttribute('style', select.getAttribute('style'));
        }

        const labelSpan = document.createElement('span');
        labelSpan.className = 'corp-select-label';
        summary.appendChild(labelSpan);

        const list = document.createElement('div');
        list.className = 'corp-select-list';

        details.appendChild(summary);
        details.appendChild(list);

        select.style.display = 'none';
        select.parentNode.insertBefore(details, select.nextSibling);

        const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

        function sincronizarUI() {
            const optActiva = select.options[select.selectedIndex];
            labelSpan.textContent = optActiva ? optActiva.text : '-- Seleccione --';

            const valActual = descriptor.get.call(select);
            list.querySelectorAll('.corp-select-option').forEach(el => {
                el.classList.toggle('selected', el.dataset.value === valActual);
            });

            if (select.disabled) {
                details.setAttribute('disabled', 'true');
                details.removeAttribute('open');
            } else {
                details.removeAttribute('disabled');
            }
        }

        function reconstruirOpciones() {
            list.innerHTML = '';
            Array.from(select.options).forEach(opt => {
                const item = document.createElement('div');
                item.className = 'corp-select-option';
                item.dataset.value = opt.value;
                item.textContent = opt.text;

                if (opt.disabled) {
                    item.style.opacity = '0.45';
                    item.style.pointerEvents = 'none';
                }

                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (select.disabled) return;
                    descriptor.set.call(select, opt.value);
                    sincronizarUI();
                    details.removeAttribute('open');
                    select.dispatchEvent(new Event('change', { bubbles: true }));
                });

                list.appendChild(item);
            });
            sincronizarUI();
        }

        // Intercepta asignaciones programáticas (ej: document.getElementById('gabIP').value = ...)
        Object.defineProperty(select, 'value', {
            get() {
                return descriptor.get.call(this);
            },
            set(nuevoValor) {
                descriptor.set.call(this, nuevoValor);
                sincronizarUI();
            }
        });

        details.addEventListener('toggle', () => {
            if (details.open) {
                if (select.disabled) {
                    details.removeAttribute('open');
                    return;
                }
                document.querySelectorAll('details.corp-custom-select[open]').forEach(otro => {
                    if (otro !== details) otro.removeAttribute('open');
                });
                sincronizarUI();
                requestAnimationFrame(() => posicionarListaFlotante(details, summary, list));
            } else {
                posicionarListaFlotante(details, summary, list);
            }
        });

        select.addEventListener('change', sincronizarUI);

        // Observa si un script agrega/quita <option> dinámicamente
        const observer = new MutationObserver(reconstruirOpciones);
        observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });

        reconstruirOpciones();
    }

    window.inicializarSelectsCorporativos = function (contenedor = document) {
        contenedor.querySelectorAll('select.corp-input:not([data-native="true"])').forEach(mejorarSelectNativo);
    };

    document.addEventListener('DOMContentLoaded', () => {
        window.inicializarSelectsCorporativos();
    });

    // Cierra al tocar fuera
    document.addEventListener('click', (e) => {
        document.querySelectorAll('details.corp-custom-select[open]').forEach(det => {
            if (!det.contains(e.target)) det.removeAttribute('open');
        });
    });

    // Cierra si el usuario hace scroll en el modal o en la página para evitar listas desacopladas
    window.addEventListener('scroll', (e) => {
        if (e.target && e.target.classList && e.target.classList.contains('corp-select-list')) return;
        document.querySelectorAll('details.corp-custom-select[open]').forEach(det => det.removeAttribute('open'));
    }, true);
})();

// ==========================================================================
// TEMA, MODAL CONFIGURACIÓN Y MODAL ÉXITO GLOBAL (SIN RECARGAR MÓDULOS)
// ==========================================================================
(function inicializarConfigGlobal() {
    let editandoPerfil = false;
    let overflowPrevioConfig = '';

    function obtenerAuthConfig() {
        try {
            if (typeof auth !== 'undefined' && auth && typeof auth.currentUser !== 'undefined') {
                return auth;
            }
            if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.auth === 'function') {
                return firebase.auth();
            }
        } catch (_) {}
        return null;
    }

    function obtenerDbConfig() {
        try {
            if (typeof db !== 'undefined' && db && typeof db.collection === 'function') {
                return db;
            }
            if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.firestore === 'function') {
                return firebase.firestore();
            }
        } catch (_) {}
        return null;
    }

    function notificarAvisoConfig(titulo, mensaje) {
        if (typeof mostrarAlertaCorp === 'function') {
            mostrarAlertaCorp(titulo, mensaje);
        } else {
            alert(mensaje);
        }
    }

    function despacharCambioTema(nuevoTema) {
        try {
            window.dispatchEvent(new StorageEvent('storage', {
                key: 'temaVillaser',
                newValue: nuevoTema
            }));
        } catch (_) {}
    }

    // --- LÓGICA GLOBAL DE TEMA CORPORATIVO ---
    window.aplicarTema = function (tema) {
        const metaTheme = document.getElementById('themeColorMeta') || document.querySelector('meta[name="theme-color"]');
        let esClaro = false;

        if (tema === 'light') {
            esClaro = true;
        } else if (tema === 'system') {
            esClaro = window.matchMedia('(prefers-color-scheme: light)').matches;
        }

        if (esClaro) {
            document.documentElement.setAttribute('data-theme', 'light');
            if (metaTheme) metaTheme.setAttribute('content', '#F0F2F5');
        } else {
            document.documentElement.removeAttribute('data-theme');
            if (metaTheme) metaTheme.setAttribute('content', '#18191A');
        }

        if (typeof window.__vsActualizarBotonTemaDrawer === 'function') {
            window.__vsActualizarBotonTemaDrawer();
        }
    };

    window.cambiarTemaManual = function (nuevoTema) {
        localStorage.setItem('temaVillaser', nuevoTema);
        window.aplicarTema(nuevoTema);
        despacharCambioTema(nuevoTema);
    };

    window.cambiarPreferenciaNotificaciones = function (estado) {
        localStorage.setItem('villaser_notif_pref', estado);
        // Listo para conectar con Firebase Cloud Messaging (FCM) en la próxima actualización
    };

    // Escucha cambios automáticos del sistema operativo en todos los módulos
    const mediaClaro = window.matchMedia('(prefers-color-scheme: light)');
    if (mediaClaro && typeof mediaClaro.addEventListener === 'function') {
        mediaClaro.addEventListener('change', () => {
            const temaGuardado = localStorage.getItem('temaVillaser') || 'system';
            if (temaGuardado === 'system') {
                window.aplicarTema('system');
                despacharCambioTema('system');
            }
        });
    }

    // --- ESTILOS AISLADOS (COMPATIBLES CON style.css Y global.css) ---
    function inyectarEstilosConfigGlobal() {
        if (document.getElementById('estilos-modal-config-global')) return;
        const style = document.createElement('style');
        style.id = 'estilos-modal-config-global';
        style.textContent = `
            #modalConfig {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.7);
                backdrop-filter: blur(3px);
                -webkit-backdrop-filter: blur(3px);
                z-index: 10080;
                display: flex;
                justify-content: center;
                align-items: center;
                padding: 12px;
                box-sizing: border-box;
            }
            #modalExitoCorp {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.7);
                backdrop-filter: blur(3px);
                -webkit-backdrop-filter: blur(3px);
                z-index: 10090;
                display: flex;
                justify-content: center;
                align-items: center;
                padding: 16px;
                box-sizing: border-box;
            }
            #modalConfig.oculto,
            #modalExitoCorp.oculto {
                display: none !important;
            }
            #modalConfig *,
            #modalExitoCorp * {
                box-sizing: border-box;
            }
            #modalConfig .config-modal-shell {
                background: var(--ngc-glass, var(--corp-card-bg, #242526));
                border: 1px solid rgba(128, 128, 128, 0.22);
                border-radius: 14px;
                width: 92%;
                max-width: 500px;
                max-height: 88vh;
                padding: 0;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
            }
            [data-theme="light"] #modalConfig .config-modal-shell,
            [data-theme="light"] #modalExitoCorp .vs-exito-card {
                box-shadow: 0 12px 28px rgba(0, 0, 0, 0.18);
            }
            #modalConfig .config-modal-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 16px 20px;
                border-bottom: 1px solid rgba(128, 128, 128, 0.2);
                flex-shrink: 0;
            }
            #modalConfig .config-modal-title {
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
                font-size: 1.1rem;
                font-weight: 700;
                display: flex;
                align-items: center;
                gap: 8px;
                margin: 0;
                text-align: left;
            }
            #modalConfig .config-modal-close {
                position: static;
                margin: 0;
                background: transparent;
                border: none;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                font-size: 1.25rem;
                width: 34px;
                height: 34px;
                border-radius: 8px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
            }
            #modalConfig .config-modal-body {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                overscroll-behavior: contain;
                -webkit-overflow-scrolling: touch;
                padding: 16px 20px;
                display: flex;
                flex-direction: column;
                gap: 12px;
            }
            #modalConfig .config-label {
                display: block;
                font-size: 0.8rem;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                font-weight: 600;
                margin: 0 0 6px 0;
            }
            #modalConfig .config-section-label {
                display: block;
                font-size: 0.85rem;
                font-weight: 700;
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
                margin: 0;
            }
            #modalConfig .config-field-sub {
                display: block;
                font-size: 0.75rem;
                font-weight: 700;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                margin: 0 0 4px 0;
                text-transform: uppercase;
                letter-spacing: 0.4px;
            }
            #modalConfig .config-input {
                width: 100%;
                padding: 13px 14px;
                background: var(--ngc-bg-input, var(--corp-input-bg, #3A3B3C));
                border: 1px solid rgba(128, 128, 128, 0.25);
                border-radius: 8px;
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
                font-size: 0.92rem;
                outline: none;
                font-family: inherit;
                transition: border-color 0.2s ease, opacity 0.2s ease;
            }
            #modalConfig .config-input:focus {
                border-color: var(--ngc-neon, var(--corp-accent, #2374E1));
            }
            #modalConfig .config-input:disabled {
                opacity: 0.68;
                cursor: not-allowed;
                border-color: transparent;
                user-select: none;
            }
            #modalConfig .config-divider {
                border: none;
                border-top: 1px solid rgba(128, 128, 128, 0.2);
                margin: 4px 0;
            }
            #modalConfig .config-grid-2col {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
            }
            #modalConfig .config-theme-switch {
                display: flex;
                background: var(--ngc-bg-input, var(--corp-input-bg, #3A3B3C));
                border: 1px solid rgba(128, 128, 128, 0.25);
                border-radius: 8px;
                overflow: hidden;
            }
            #modalConfig .config-theme-switch label {
                flex: 1;
                text-align: center;
                padding: 12px 5px;
                font-size: 0.75rem;
                font-weight: 700;
                cursor: pointer;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                margin: 0;
                transition: background-color 0.2s ease, color 0.2s ease;
            }
            #modalConfig .config-theme-switch input[type="radio"]:checked + label {
                background: var(--ngc-neon, var(--corp-accent, #2374E1));
                color: #ffffff !important;
            }
            #modalConfig .config-logo-empty {
                font-size: 0.78rem;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                font-style: italic;
                margin: 4px 0 0 0;
                text-align: left;
            }
            #modalConfig .config-cloud-hint {
                font-size: 0.75rem;
                line-height: 1.35;
                color: #F5C33B;
                background: rgba(245, 195, 59, 0.12);
                border: 1px solid rgba(245, 195, 59, 0.35);
                border-radius: 8px;
                padding: 8px 10px;
                margin: 0;
                text-align: left;
            }
            [data-theme="light"] #modalConfig .config-cloud-hint {
                color: #92400e;
                border-color: rgba(217, 119, 6, 0.4);
            }
            #modalConfig .config-modal-footer {
                padding: 12px 20px calc(12px + env(safe-area-inset-bottom)) 20px;
                border-top: 1px solid rgba(128, 128, 128, 0.2);
                flex-shrink: 0;
            }
            #modalConfig .vs-cfg-btn,
            #modalExitoCorp .vs-cfg-btn {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                width: 100%;
                padding: 14px;
                border-radius: 8px;
                font-size: 0.95rem;
                font-weight: 700;
                cursor: pointer;
                border: none;
                font-family: inherit;
                transition: filter 0.15s ease, transform 0.1s ease, background-color 0.15s ease;
                margin: 0;
            }
            #modalConfig .vs-cfg-btn:active,
            #modalExitoCorp .vs-cfg-btn:active {
                transform: scale(0.98);
            }
            #modalConfig .vs-cfg-btn.primary-btn,
            #modalExitoCorp .vs-cfg-btn.primary-btn {
                background: var(--ngc-neon, var(--corp-accent, #2374E1));
                color: #ffffff;
            }
            #modalConfig .vs-cfg-btn.secondary-btn {
                background: var(--ngc-btn-bg, var(--corp-btn-bg, #3A3B3C));
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
            }
            #modalExitoCorp .vs-exito-card {
                background: var(--ngc-glass, var(--corp-card-bg, #242526));
                border: 1px solid rgba(128, 128, 128, 0.22);
                border-radius: 14px;
                width: 100%;
                max-width: 350px;
                padding: 24px 20px;
                text-align: center;
                box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
            }
            #modalExitoCorp .vs-exito-icon {
                font-size: 3rem;
                color: var(--success-green, var(--corp-success, #31A24C));
                margin-bottom: 14px;
                display: block;
            }
            #modalExitoCorp .vs-exito-title {
                margin: 0 0 8px 0;
                font-size: 1.15rem;
                font-weight: 700;
                color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
            }
            #modalExitoCorp .vs-exito-msg {
                margin: 0 0 20px 0;
                font-size: 0.9rem;
                line-height: 1.45;
                color: var(--ngc-text-faded, var(--corp-text-faded, #B0B3B8));
                text-align: center;
            }
            @media (max-width: 767px) {
                #modalConfig {
                    padding: 0 !important;
                    align-items: stretch !important;
                }
                #modalConfig .config-modal-shell {
                    width: 100vw !important;
                    max-width: 100vw !important;
                    height: 100dvh !important;
                    max-height: 100dvh !important;
                    border-radius: 0 !important;
                    border: none !important;
                    margin: 0 !important;
                }
                #modalConfig .config-modal-header {
                    padding-top: calc(14px + env(safe-area-inset-top));
                }
            }
            @media (min-width: 768px) {
                #modalConfig .config-modal-shell {
                    max-width: 580px;
                    max-height: 86vh;
                    border-radius: 16px;
                }
                #modalConfig .config-modal-body {
                    padding: 20px 24px;
                    gap: 14px;
                }
            }
            @media (hover: hover) {
                #modalConfig .config-modal-close:hover {
                    color: var(--ngc-text-main, var(--corp-text-main, #E4E6EB));
                }
                #modalConfig .vs-cfg-btn.secondary-btn:hover {
                    background: var(--ngc-btn-hover, var(--corp-btn-hover, #4E4F50));
                }
                #modalConfig .vs-cfg-btn.primary-btn:hover,
                #modalExitoCorp .vs-cfg-btn.primary-btn:hover {
                    filter: brightness(1.08);
                }
            }
        `;
        document.head.appendChild(style);
    }

    // --- INYECCIÓN ÚNICA DEL HTML DE #modalConfig Y #modalExitoCorp ---
    function inyectarModalesConfigGlobal() {
        inyectarEstilosConfigGlobal();

        if (!document.getElementById('modalConfig')) {
            const modalConfigHTML = `
                <div id="modalConfig" class="oculto" role="dialog" aria-modal="true" aria-label="Configuración">
                    <div class="config-modal-shell">
                        <div class="config-modal-header">
                            <h3 class="config-modal-title"><i class="fa-solid fa-gear"></i> Configuración</h3>
                            <button type="button" class="config-modal-close" onclick="cerrarConfiguracion()" aria-label="Cerrar">
                                <i class="fa-solid fa-xmark"></i>
                            </button>
                        </div>

                        <div class="config-modal-body">
                            <div>
                                <label class="config-label"><i class="fa-solid fa-circle-half-stroke"></i> Aspecto Visual</label>
                                <div class="config-theme-switch">
                                    <input type="radio" id="tema_dark" name="tema_app" value="dark" onchange="cambiarTemaManual('dark')" style="display:none">
                                    <label for="tema_dark">OSCURO</label>
                                    <input type="radio" id="tema_system" name="tema_app" value="system" onchange="cambiarTemaManual('system')" style="display:none">
                                    <label for="tema_system">SISTEMA</label>
                                    <input type="radio" id="tema_light" name="tema_app" value="light" onchange="cambiarTemaManual('light')" style="display:none">
                                    <label for="tema_light">CLARO</label>
                                </div>
                            </div>

                            <div>
                                <label class="config-label"><i class="fa-solid fa-bell"></i> Notificaciones de la App</label>
                                <div class="config-theme-switch">
                                    <input type="radio" id="notif_on" name="notif_app" value="on" onchange="cambiarPreferenciaNotificaciones('on')" style="display:none">
                                    <label for="notif_on">ACTIVADAS</label>
                                    <input type="radio" id="notif_off" name="notif_app" value="off" onchange="cambiarPreferenciaNotificaciones('off')" style="display:none">
                                    <label for="notif_off">DESACTIVADAS</label>
                                </div>
                            </div>

                            <hr class="config-divider">

                            <label class="config-section-label">
                                <i class="fa-solid fa-id-card"></i> Perfil Profesional (se usará en los PDFs)
                            </label>

                            <p id="configCloudHint" class="config-cloud-hint oculto">
                                <i class="fa-solid fa-circle-info"></i> En este módulo no está cargada la sincronización de perfiles en la nube. Podés cambiar el tema al instante o guardar tu perfil desde Inicio u otro módulo.
                            </p>

                            <div>
                                <span class="config-field-sub">Nombre o Razón Social</span>
                                <input type="text" id="confNombre" class="config-input" placeholder="Ej: Sergio Villagra" disabled>
                            </div>

                            <div>
                                <span class="config-field-sub">Slogan / Especialidad</span>
                                <input type="text" id="confSlogan" class="config-input" placeholder="Ej: Electricidad segura, hogar tranquilo." disabled>
                            </div>

                            <div>
                                <span class="config-field-sub">Teléfono</span>
                                <input type="tel" id="confTelefono" class="config-input" placeholder="Ej: 3513559347" disabled>
                            </div>

                            <div class="config-grid-2col">
                                <div>
                                    <span class="config-field-sub">CUIT</span>
                                    <input type="text" id="confCuit" class="config-input" inputmode="numeric" placeholder="Ej: 20-30405060-7" disabled>
                                </div>
                                <div>
                                    <span class="config-field-sub">Matrícula</span>
                                    <input type="text" id="confMatricula" class="config-input" placeholder="Ej: ERSeP 12345" disabled>
                                </div>
                            </div>

                            <div>
                                <span class="config-field-sub">Logo de la empresa (Máx 500KB)</span>
                                <div id="grupoInputLogo" class="oculto" style="margin-top: 4px;">
                                    <input type="file" id="confLogo" class="config-input" accept="image/*" style="padding: 10px;" disabled>
                                </div>
                                <p id="sinLogoTexto" class="config-logo-empty">Sin logo cargado</p>
                                <img id="logoPreview" src="" alt="Vista previa de logo" style="max-height: 65px; object-fit: contain; margin: 6px auto 0 auto; display: none; border-radius: 6px;">
                            </div>
                        </div>

                        <div class="config-modal-footer">
                            <button type="button" id="btnToggleEditConfig" class="vs-cfg-btn secondary-btn" onclick="manejarBotonPerfil()">
                                <i class="fa-solid fa-pen-to-square"></i> Editar
                            </button>
                        </div>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalConfigHTML);

            const modalConfig = document.getElementById('modalConfig');
            const inputLogo = document.getElementById('confLogo');

            if (modalConfig) {
                modalConfig.addEventListener('click', (e) => {
                    if (e.target === modalConfig && !editandoPerfil) {
                        window.cerrarConfiguracion();
                    }
                });
            }

            if (inputLogo) {
                inputLogo.addEventListener('change', function (e) {
                    const file = e.target.files[0];
                    if (!file) return;
                    if (file.size > 500000) {
                        notificarAvisoConfig('Archivo demasiado pesado', 'La imagen es muy pesada. Debe ser menor a 500KB.');
                        this.value = '';
                        return;
                    }
                    const reader = new FileReader();
                    reader.onload = function (event) {
                        const preview = document.getElementById('logoPreview');
                        const sinLogoTexto = document.getElementById('sinLogoTexto');
                        if (preview) {
                            preview.setAttribute('src', event.target.result);
                            preview.style.display = 'block';
                        }
                        if (sinLogoTexto) sinLogoTexto.style.display = 'none';
                    };
                    reader.readAsDataURL(file);
                });
            }
        }

        if (!document.getElementById('modalExitoCorp')) {
            const modalExitoHTML = `
                <div id="modalExitoCorp" class="oculto" role="dialog" aria-modal="true">
                    <div class="vs-exito-card">
                        <i class="fa-solid fa-circle-check vs-exito-icon"></i>
                        <h3 class="vs-exito-title">¡Guardado!</h3>
                        <p id="modalExitoCorpMsg" class="vs-exito-msg">Datos y preferencias guardadas correctamente.</p>
                        <button type="button" class="vs-cfg-btn primary-btn" onclick="cerrarModalExitoCorp()">Aceptar</button>
                    </div>
                </div>
            `;
            document.body.insertAdjacentHTML('beforeend', modalExitoHTML);

            const modalExito = document.getElementById('modalExitoCorp');
            if (modalExito) {
                modalExito.addEventListener('click', (e) => {
                    if (e.target === modalExito) window.cerrarModalExitoCorp();
                });
            }
        }
    }

    function establecerModoEdicionPerfil(activo) {
        editandoPerfil = activo;

        const modal = document.getElementById('modalConfig');
        if (!modal) return;

        const campos = ['confNombre', 'confSlogan', 'confTelefono', 'confCuit', 'confMatricula', 'confLogo'];
        campos.forEach(id => {
            const el = modal.querySelector(`#${id}`);
            if (el) el.disabled = !activo;
        });

        const grupoInputLogo = modal.querySelector('#grupoInputLogo');
        const sinLogoTexto = modal.querySelector('#sinLogoTexto');
        const logoPreview = modal.querySelector('#logoPreview');
        const logoSrc = logoPreview ? (logoPreview.getAttribute('src') || '') : '';
        const tieneLogo = logoSrc.startsWith('data:image');

        if (grupoInputLogo) {
            grupoInputLogo.classList.toggle('oculto', !activo);
        }

        if (sinLogoTexto) {
            sinLogoTexto.style.display = (!activo && !tieneLogo) ? 'block' : 'none';
        }

        const btn = modal.querySelector('#btnToggleEditConfig');
        if (btn) {
            if (activo) {
                btn.classList.remove('secondary-btn');
                btn.classList.add('primary-btn');
                btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Guardar Cambios';
            } else {
                btn.classList.remove('primary-btn');
                btn.classList.add('secondary-btn');
                btn.innerHTML = '<i class="fa-solid fa-pen-to-square"></i> Editar';
            }
        }
    }

    window.manejarBotonPerfil = function () {
        if (!editandoPerfil) {
            establecerModoEdicionPerfil(true);
            const inputNombre = document.getElementById('confNombre');
            if (inputNombre) inputNombre.focus();
        } else {
            window.guardarConfiguracion();
        }
    };

    window.abrirConfiguracion = async function (opciones) {
        inyectarModalesConfigGlobal();

        const modal = document.getElementById('modalConfig');
        if (!modal) return;

        const yaAbierto = !modal.classList.contains('oculto');
        if (!yaAbierto) {
            overflowPrevioConfig = (opciones && typeof opciones.overflowAnterior === 'string')
                ? opciones.overflowAnterior
                : (document.body.style.overflow || '');
        }

        modal.classList.remove('oculto');

        const dropdown = document.getElementById('userDropdown');
        if (dropdown) dropdown.classList.add('oculto');

        document.body.style.overflow = 'hidden';

        // Siempre inicia bloqueado para evitar modificaciones accidentales
        establecerModoEdicionPerfil(false);

        const q = (id) => modal.querySelector(`#${id}`);
        const dbInst = obtenerDbConfig();
        const cloudHint = q('configCloudHint');
        if (cloudHint) {
            cloudHint.classList.toggle('oculto', Boolean(dbInst));
        }

        // 1. Carga inmediata desde memoria local
        q('confNombre').value = localStorage.getItem('villaser_conf_nombre') || '';
        q('confSlogan').value = localStorage.getItem('villaser_conf_slogan') || '';
        q('confTelefono').value = localStorage.getItem('villaser_conf_telefono') || '';
        q('confCuit').value = localStorage.getItem('villaser_conf_cuit') || '';
        q('confMatricula').value = localStorage.getItem('villaser_conf_matricula') || '';
        q('confLogo').value = '';

        const logoGuardado = localStorage.getItem('villaser_conf_logo');
        const logoPreview = q('logoPreview');
        const sinLogoTexto = q('sinLogoTexto');

        if (logoGuardado && logoGuardado.startsWith('data:image')) {
            logoPreview.setAttribute('src', logoGuardado);
            logoPreview.style.display = 'block';
            if (sinLogoTexto) sinLogoTexto.style.display = 'none';
        } else {
            logoPreview.setAttribute('src', '');
            logoPreview.style.display = 'none';
            if (sinLogoTexto) sinLogoTexto.style.display = 'block';
        }

        // Sincronizar tema visual y preferencia de notificaciones
        const temaGuardado = localStorage.getItem('temaVillaser') || 'system';
        const radioTema = q(`tema_${temaGuardado}`);
        if (radioTema) radioTema.checked = true;

        const notifGuardada = localStorage.getItem('villaser_notif_pref') || 'off';
        const radioNotif = q(`notif_${notifGuardada}`);
        if (radioNotif) radioNotif.checked = true;

        // 2. Si faltan datos locales y Firestore está cargado, consultar en la nube
        const authInst = obtenerAuthConfig();
        const user = authInst ? authInst.currentUser : null;
        if (user && dbInst && (!q('confNombre').value || !q('confCuit').value || !q('confMatricula').value)) {
            try {
                const doc = await dbInst.collection('perfiles').doc(user.uid).get();
                if (doc.exists) {
                    const data = doc.data();
                    if (data.nombre) localStorage.setItem('villaser_conf_nombre', data.nombre);
                    if (data.slogan) localStorage.setItem('villaser_conf_slogan', data.slogan);
                    if (data.telefono) localStorage.setItem('villaser_conf_telefono', data.telefono);
                    if (data.cuit) localStorage.setItem('villaser_conf_cuit', data.cuit);
                    if (data.matricula) localStorage.setItem('villaser_conf_matricula', data.matricula);
                    if (data.logo && data.logo.startsWith('data:image')) {
                        localStorage.setItem('villaser_conf_logo', data.logo);
                    }

                    // No pisar el formulario si el usuario ya tocó "Editar" mientras respondía la nube
                    if (!editandoPerfil && !modal.classList.contains('oculto')) {
                        if (data.nombre) q('confNombre').value = data.nombre;
                        if (data.slogan) q('confSlogan').value = data.slogan;
                        if (data.telefono) q('confTelefono').value = data.telefono;
                        if (data.cuit) q('confCuit').value = data.cuit;
                        if (data.matricula) q('confMatricula').value = data.matricula;
                        if (data.logo && data.logo.startsWith('data:image')) {
                            logoPreview.setAttribute('src', data.logo);
                            logoPreview.style.display = 'block';
                            if (sinLogoTexto) sinLogoTexto.style.display = 'none';
                        }
                    }
                }
            } catch (e) {
                console.log('No se pudo leer de la nube al abrir config', e);
            }
        }
    };

    window.cerrarConfiguracion = function () {
        establecerModoEdicionPerfil(false);
        const modal = document.getElementById('modalConfig');
        if (modal) modal.classList.add('oculto');
        document.body.style.overflow = overflowPrevioConfig;
        overflowPrevioConfig = '';
    };

    window.guardarConfiguracion = function () {
        const modal = document.getElementById('modalConfig');
        if (!modal) return;

        const q = (id) => modal.querySelector(`#${id}`);
        const nombre = q('confNombre').value.trim();
        const slogan = q('confSlogan').value.trim();
        const telefono = q('confTelefono').value.trim();
        const cuit = q('confCuit').value.trim();
        const matricula = q('confMatricula').value.trim();
        const logoPreviewEl = q('logoPreview');
        const logoSrc = logoPreviewEl ? (logoPreviewEl.getAttribute('src') || '') : '';

        const authInst = obtenerAuthConfig();
        const user = authInst ? authInst.currentUser : null;
        if (!user) {
            notificarAvisoConfig('Sesión caducada', 'Sesión caducada. Iniciá sesión nuevamente para guardar.');
            return;
        }

        localStorage.setItem('villaser_conf_nombre', nombre);
        localStorage.setItem('villaser_conf_slogan', slogan);
        localStorage.setItem('villaser_conf_telefono', telefono);
        localStorage.setItem('villaser_conf_cuit', cuit);
        localStorage.setItem('villaser_conf_matricula', matricula);

        // Actualizar nombre en la barra superior si estamos en la raíz
        const primerNombre = (nombre || 'Usuario').split(' ')[0];
        const nameDisplay = document.getElementById('userFirstNameDisplay');
        if (nameDisplay) nameDisplay.innerText = primerNombre;

        const perfilData = { nombre, slogan, telefono, cuit, matricula };
        if (logoSrc.startsWith('data:image')) {
            localStorage.setItem('villaser_conf_logo', logoSrc);
            perfilData.logo = logoSrc;
        }

        // Avisa al módulo activo por si escucha actualizaciones de perfil
        try {
            window.dispatchEvent(new CustomEvent('villaser:perfilActualizado', { detail: perfilData }));
        } catch (_) {}

        const dbInst = obtenerDbConfig();

        establecerModoEdicionPerfil(false);
        window.cerrarConfiguracion();

        const msgExito = document.getElementById('modalExitoCorpMsg');
        if (msgExito) {
            msgExito.textContent = dbInst
                ? 'Datos y preferencias guardadas correctamente.'
                : 'Datos guardados en este dispositivo. Para sincronizar en la nube, guardá desde Inicio u otro módulo.';
        }

        const modalExito = document.getElementById('modalExitoCorp');
        if (modalExito) modalExito.classList.remove('oculto');

        if (dbInst) {
            dbInst.collection('perfiles').doc(user.uid).set(perfilData, { merge: true })
                .then(() => console.log('Datos sincronizados exitosamente.'))
                .catch((error) => {
                    console.error('Error nube:', error);
                });
        }
    };

    window.cerrarModalExitoCorp = function () {
        const modalExito = document.getElementById('modalExitoCorp');
        if (modalExito) modalExito.classList.add('oculto');
    };

    // Tecla Escape en raíz y submódulos (respetando prioridad de z-index)
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const modalExito = document.getElementById('modalExitoCorp');
        const modalConfig = document.getElementById('modalConfig');
        if (modalExito && !modalExito.classList.contains('oculto')) {
            window.cerrarModalExitoCorp();
        } else if (modalConfig && !modalConfig.classList.contains('oculto')) {
            window.cerrarConfiguracion();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', inyectarModalesConfigGlobal);
    } else {
        inyectarModalesConfigGlobal();
    }
})();

// ==========================================================================
// DRAWER LATERAL GLOBAL DE NAVEGACIÓN (5 GRUPOS — 15 MÓDULOS + INICIO)
// ==========================================================================
(function inicializarDrawerGlobal() {
    const path = window.location.pathname.toLowerCase();
    const ADMIN_EMAIL = 'contacto@villaser.com.ar';

    const inicioItem = {
        nombre: 'Inicio',
        icon: 'fa-house',
        url: '../index.html',
        key: '/index'
    };

    const gruposModulos = [
        {
            titulo: 'Comercial',
            items: [
                { nombre: 'Presupuesto', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html', key: '/presupuesto' },
                { nombre: 'Materiales', icon: 'fa-boxes-stacked', url: '../materiales/index.html', key: '/materiales' },
                { nombre: 'Mano de Obra', icon: 'fa-hand-holding-dollar', url: '../costos/index.html', key: '/costos' }
            ]
        },
        {
            titulo: 'Ingeniería y Tablero',
            items: [
                { nombre: 'Potencia', icon: 'fa-bolt', url: '../potencia/index.html', key: '/potencia' },
                { nombre: 'Unifilar', icon: 'fa-diagram-project', url: '../unifilar/index.html', key: '/unifilar' },
                { nombre: 'Topográfico', icon: 'fa-table-cells', url: '../topografico/index.html', key: '/topografico' }
            ]
        },
        {
            titulo: 'Planos y Entrega',
            items: [
                { nombre: 'Croquis', icon: 'fa-compass-drafting', url: '../croquis/index.html', key: '/croquis' },
                { nombre: 'Plano', icon: 'fa-draw-polygon', url: '../plano/index.html', key: '/plano' },
                { nombre: 'Informe Téc.', icon: 'fa-clipboard-check', url: '../informes/index.html', key: '/informes' }
            ]
        },
        {
            titulo: 'Herramientas',
            items: [
                { nombre: 'Calculadora', icon: 'fa-calculator', url: '../leyescalc/index.html', key: '/leyescalc' },
                { nombre: 'Simulador', icon: 'fa-microchip', url: '../simulador/index.html', key: '/simulador' },
                { nombre: 'Catálogos', icon: 'fa-book-open', url: '../catalogos/index.html', key: '/catalogos' }
            ]
        },
        {
            titulo: 'Gestión',
            items: [
                { nombre: 'Agenda', icon: 'fa-users-viewfinder', url: '../agenda/index.html', key: '/agenda' },
                { nombre: 'Proveedores', icon: 'fa-truck-fast', url: '../proveedores/index.html', key: '/proveedores' },
                { nombre: 'Lista Precios', icon: 'fa-tags', url: '../admin-precios/index.html', key: '/admin-precios', adminOnly: true }
            ]
        }
    ];

    const todosModulos = [inicioItem].concat(
        gruposModulos.reduce((acc, g) => acc.concat(g.items), [])
    );

    function esPaginaRaiz() {
        // 1. Detección inequívoca por IDs exclusivos del index.html raíz
        if (
            document.getElementById('menuGrid') ||
            document.getElementById('barraSuperiorNav') ||
            document.getElementById('loginScreen')
        ) {
            return true;
        }

        // 2. Respaldo por URL (dominio raíz y subcarpetas)
        const segmentos = path.split('/').filter(Boolean);
        const clavesModulos = todosModulos
            .filter(m => m.key !== '/index')
            .map(m => m.key)
            .concat(['/fotos', '/preguntas']);

        const esSubmodulo = clavesModulos.some(k => path.includes(k));
        return !esSubmodulo && (
            path === '/' ||
            segmentos.length === 0 ||
            (segmentos.length === 1 && segmentos[0] === 'index.html')
        );
    }

    function crearDrawer() {
        if (esPaginaRaiz() || document.getElementById('vsDrawerPanel')) return;

        const slotHeader = document.getElementById('vsDrawerSlot');

        // 1. Botón disparador: integrado en #vsDrawerSlot si existe; si no, flotante fijo
        const btnTrigger = document.createElement('button');
        btnTrigger.type = 'button';
        btnTrigger.id = 'vsDrawerTrigger';
        btnTrigger.className = slotHeader
            ? 'vs-drawer-trigger vs-drawer-trigger--inline'
            : 'vs-drawer-trigger';
        btnTrigger.setAttribute('aria-label', 'Abrir menú de módulos');
        btnTrigger.setAttribute('aria-expanded', 'false');
        btnTrigger.title = 'Abrir menú de módulos';
        btnTrigger.innerHTML = `<i class="fa-solid fa-bars"></i><span>Módulos</span>`;

        // 2. Backdrop
        const backdrop = document.createElement('div');
        backdrop.id = 'vsDrawerBackdrop';
        backdrop.className = 'vs-drawer-backdrop';

        // 3. Panel lateral
        const panel = document.createElement('aside');
        panel.id = 'vsDrawerPanel';
        panel.className = 'vs-drawer-panel';
        panel.setAttribute('aria-label', 'Navegación de módulos');

        const renderItem = (mod) => {
            const activo = mod.key !== '/index' && path.includes(mod.key);
            const clases = [
                'vs-drawer-item',
                activo ? 'active' : '',
                mod.adminOnly ? 'vs-drawer-item--admin' : ''
            ].filter(Boolean).join(' ');
            const attrsAdmin = mod.adminOnly
                ? 'data-admin-only="true" style="display: none;"'
                : '';

            return `
                <button type="button" class="${clases}" data-url="${mod.url}" ${attrsAdmin}>
                    <i class="fa-solid ${mod.icon}"></i>
                    <span>${mod.nombre}</span>
                </button>
            `;
        };

        const gruposHtml = gruposModulos.map(grupo => `
            <div class="vs-drawer-group" role="group" aria-label="${grupo.titulo}">
                <div class="vs-drawer-group-title">${grupo.titulo}</div>
                ${grupo.items.map(renderItem).join('')}
            </div>
        `).join('');

        panel.innerHTML = `
            <div class="vs-drawer-header">
                <div class="vs-drawer-brand">
                    <img src="../img/blanco1024.png" alt="Villaser" class="vs-drawer-logo vs-drawer-logo-oscuro">
                    <img src="../img/negro1024.png" alt="Villaser" class="vs-drawer-logo vs-drawer-logo-claro">
                    <div class="vs-drawer-brand-text">
                        <span class="vs-drawer-brand-sub">Plataforma</span>
                        <span class="vs-drawer-brand-main">Villaser</span>
                    </div>
                </div>

                <button type="button" id="vsDrawerClose" class="vs-drawer-close" aria-label="Cerrar menú">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
            <nav class="vs-drawer-list">
                ${renderItem(inicioItem)}
                ${gruposHtml}
            </nav>
            <div class="vs-drawer-footer">
                <div class="vs-drawer-account-row">
                    <div class="vs-drawer-user-avatar" aria-hidden="true">
                        <i class="fa-solid fa-user-tie"></i>
                    </div>
                    <span id="vsDrawerUserEmail" class="vs-drawer-user-email" title="">Sin sesión</span>
                    <button type="button" id="vsDrawerLogoutBtn" class="vs-drawer-logout-btn" aria-label="Cerrar sesión" title="Cerrar sesión">
                        <i class="fa-solid fa-right-from-bracket"></i>
                    </button>
                </div>
                <div class="vs-drawer-footer-actions">
                    <button type="button" id="vsDrawerThemeBtn" class="vs-drawer-foot-btn" aria-label="Cambiar tema">
                        <i class="fa-solid fa-sun"></i><span>Claro</span>
                    </button>
                    <button type="button" id="vsDrawerConfigBtn" class="vs-drawer-foot-btn" aria-label="Abrir configuración">
                        <i class="fa-solid fa-gear"></i><span>Configuración</span>
                    </button>
                </div>
            </div>
        `;

        // 4. Modal de confirmación para Cerrar Sesión
        const logoutModal = document.createElement('div');
        logoutModal.id = 'vsLogoutModal';
        logoutModal.className = 'vs-logout-modal oculto';
        logoutModal.setAttribute('role', 'dialog');
        logoutModal.setAttribute('aria-modal', 'true');
        logoutModal.innerHTML = `
            <div class="vs-logout-card">
                <i class="fa-solid fa-right-from-bracket vs-logout-icon"></i>
                <h3>¿Cerrar sesión?</h3>
                <p>Se cerrará tu cuenta en este dispositivo. Si tenés cambios sin guardar en el módulo, guardalos antes de salir.</p>
                <div class="vs-logout-actions">
                    <button type="button" id="vsLogoutCancelBtn" class="vs-logout-btn-cancel">Cancelar</button>
                    <button type="button" id="vsLogoutConfirmBtn" class="vs-logout-btn-confirm">
                        <i class="fa-solid fa-right-from-bracket"></i> Salir
                    </button>
                </div>
            </div>
        `;

        if (slotHeader) {
            slotHeader.appendChild(btnTrigger);
        } else {
            document.body.appendChild(btnTrigger);
        }

        // Backdrop, panel y modal siempre en document.body para evitar recortes del header
        document.body.appendChild(backdrop);
        document.body.appendChild(panel);
        document.body.appendChild(logoutModal);

        const emailEl = panel.querySelector('#vsDrawerUserEmail');
        const btnTheme = panel.querySelector('#vsDrawerThemeBtn');
        const btnConfig = panel.querySelector('#vsDrawerConfigBtn');
        const btnLogout = panel.querySelector('#vsDrawerLogoutBtn');
        const btnCancelLogout = logoutModal.querySelector('#vsLogoutCancelBtn');
        const btnConfirmLogout = logoutModal.querySelector('#vsLogoutConfirmBtn');

        // Sincronizar botón de tema según el tema aplicado actualmente
        const estaEnModoClaro = () => document.documentElement.getAttribute('data-theme') === 'light';

        const actualizarBotonTema = () => {
            if (!btnTheme) return;
            const esClaro = estaEnModoClaro();
            btnTheme.innerHTML = esClaro
                ? '<i class="fa-solid fa-moon"></i><span>Oscuro</span>'
                : '<i class="fa-solid fa-sun"></i><span>Claro</span>';
            const etiqueta = esClaro ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro';
            btnTheme.setAttribute('aria-label', etiqueta);
            btnTheme.title = etiqueta;
        };
        window.__vsActualizarBotonTemaDrawer = actualizarBotonTema;

        const alternarTema = () => {
            const nuevoTema = estaEnModoClaro() ? 'dark' : 'light';
            if (typeof window.cambiarTemaManual === 'function') {
                window.cambiarTemaManual(nuevoTema);
            } else {
                localStorage.setItem('temaVillaser', nuevoTema);
                if (nuevoTema === 'light') {
                    document.documentElement.setAttribute('data-theme', 'light');
                } else {
                    document.documentElement.removeAttribute('data-theme');
                }
                actualizarBotonTema();
            }
        };


        // Correo + visibilidad exclusiva administrador (sincronizado con Firebase Auth)
        const actualizarEstadoUsuario = (user) => {
            const email = user && user.email ? String(user.email) : '';
            if (emailEl) {
                emailEl.textContent = email || 'Sin sesión';
                emailEl.title = email || '';
            }
            if (btnLogout) {
                btnLogout.style.display = email ? 'flex' : 'none';
            }

            const esAdmin = Boolean(email && user.emailVerified && email.toLowerCase() === ADMIN_EMAIL);
            panel.querySelectorAll('[data-admin-only="true"]').forEach(btn => {
                btn.style.display = esAdmin ? 'flex' : 'none';
            });
        };

        try {
            if (typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0 && typeof firebase.auth === 'function') {
                actualizarEstadoUsuario(firebase.auth().currentUser);
                firebase.auth().onAuthStateChanged(user => {
                    actualizarEstadoUsuario(user);
                });
            } else {
                actualizarEstadoUsuario(null);
            }
        } catch (_) {
            actualizarEstadoUsuario(null);
        }

        let overflowPrevioDrawer = '';

        const abrir = () => {
            actualizarBotonTema();
            overflowPrevioDrawer = document.body.style.overflow || '';
            panel.classList.add('is-open');
            backdrop.classList.add('is-open');
            btnTrigger.setAttribute('aria-expanded', 'true');
            document.body.style.overflow = 'hidden';
        };

        const cerrar = (mantenerOverflow = false) => {
            panel.classList.remove('is-open');
            backdrop.classList.remove('is-open');
            btnTrigger.setAttribute('aria-expanded', 'false');
            if (!mantenerOverflow) {
                document.body.style.overflow = overflowPrevioDrawer;
            }
        };


        const abrirModalLogout = () => {
            logoutModal.classList.remove('oculto');
        };

        const cerrarModalLogout = () => {
            logoutModal.classList.add('oculto');
        };

        btnTrigger.addEventListener('click', abrir);
        backdrop.addEventListener('click', () => cerrar());
        panel.querySelector('#vsDrawerClose').addEventListener('click', () => cerrar());
        
        if (btnTheme) btnTheme.addEventListener('click', alternarTema);
        if (btnConfig) {
            btnConfig.addEventListener('click', () => {
                const overflowOriginal = overflowPrevioDrawer;
                cerrar(true);
                if (typeof window.abrirConfiguracion === 'function') {
                    window.abrirConfiguracion({ overflowAnterior: overflowOriginal });
                }
            });
        }
        
        if (btnLogout) btnLogout.addEventListener('click', abrirModalLogout);

        btnCancelLogout.addEventListener('click', cerrarModalLogout);
        logoutModal.addEventListener('click', (e) => {
            if (e.target === logoutModal) cerrarModalLogout();
        });

        btnConfirmLogout.addEventListener('click', async () => {
            btnConfirmLogout.disabled = true;
            btnCancelLogout.disabled = true;
            btnConfirmLogout.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saliendo...';

            try {
                if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function') {
                    await firebase.auth().signOut();
                }
            ;[
                    'villaser_conf_nombre',
                    'villaser_conf_slogan',
                    'villaser_conf_telefono',
                    'villaser_conf_cuit',
                    'villaser_conf_matricula',
                    'villaser_conf_logo'
                ].forEach(k => localStorage.removeItem(k));
                

                window.location.replace('../index.html');
            } catch (err) {
                console.error('Error al cerrar sesión:', err);
                btnConfirmLogout.disabled = false;
                btnCancelLogout.disabled = false;
                btnConfirmLogout.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> Salir';
                if (typeof mostrarAlertaCorp === 'function') {
                    mostrarAlertaCorp('Error', 'No se pudo cerrar la sesión. Intentá nuevamente.');
                }
            }
        });

        panel.querySelectorAll('.vs-drawer-item').forEach(btn => {
            btn.addEventListener('click', () => {
                const url = btn.getAttribute('data-url');
                if (btn.classList.contains('active')) {
                    cerrar();
                    return;
                }
                if (url) window.location.replace(url);
            });
        });

        document.addEventListener('keydown', e => {
            if (e.key !== 'Escape') return;
            const modalExito = document.getElementById('modalExitoCorp');
            const modalConfig = document.getElementById('modalConfig');
            if ((modalExito && !modalExito.classList.contains('oculto')) || (modalConfig && !modalConfig.classList.contains('oculto'))) {
                return;
            }
            if (!logoutModal.classList.contains('oculto')) {
                cerrarModalLogout();
            } else if (panel.classList.contains('is-open')) {
                cerrar();
            }
        });

        actualizarBotonTema();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', crearDrawer);
    } else {
        crearDrawer();
    }
})();
