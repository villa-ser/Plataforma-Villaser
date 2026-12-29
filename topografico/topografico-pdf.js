/*
 * topografico-pdf.js
 * Rol: Vista previa A4 fullscreen (móvil/PC), zoom táctil aislado, ajuste de panel PC y exportación PDF.
 * Depende de: topografico/script.js (estadoGabinete, generarSVGTopografico, calcularBalanceFases,
 *             formatearEtiquetaPolaridad, cerrarCajonTopografico, escapeHtml, mostrarToast,
 *             mostrarAlertaCorp, permiteGuardarNube, guardarBorradorFirebase).
 * DOM clave: #desktopPdfSizer, #plantilla-pdf, #marcaAguaPDF, #modalVistaPrevia,
 *            #areaScrollVistaPrevia, #contenedorVistaPreviaMobile, #modalDescargarPDF.
 */

const PDF_TOPO_WIDTH = 794;
const PDF_TOPO_HEIGHT = 1115;

let escalaBasePreview = 1;
let escalaActualPreview = 1;
let zoomTopoInicializado = false;
let ajusteDesktopInicializado = false;
let ultimoAnchoPanelDesktop = 0;

document.addEventListener('DOMContentLoaded', () => {
    inicializarAjustePanelDesktop();
});

// ==========================================================================
// SINCRONIZACIÓN DE LÁMINA A4 Y CABECERAS
// ==========================================================================
function actualizarVistaPreviaPDF(svgHTMLOpt) {
    const svgHTML = svgHTMLOpt || generarSVGTopografico();
    const hoy = new Date().toLocaleDateString('es-AR');

    document.getElementById('pdf-fecha').innerText = hoy;
    document.getElementById('pdf-cliente').innerText = document.getElementById('cliNombre').value.trim() || '-';
    document.getElementById('pdf-dir').innerText = document.getElementById('cliDireccion').value.trim() || '-';
    document.getElementById('pdf-proyecto').innerText = document.getElementById('cliProyecto').value.trim() || '-';

    const capTotal = (estadoGabinete.filasCount || 1) * (estadoGabinete.modulosPorFila || 12);
    const ocupTotal = estadoGabinete.filas.flat().reduce((a, d) => a + (parseInt(d.modulos, 10) || 1), 0);
    const libres = Math.max(0, capTotal - ocupTotal);
    const pctRes = capTotal > 0 ? Math.round((libres / capTotal) * 100) : 0;

    document.getElementById('pdf-sub-gabinete').innerText = `${estadoGabinete.nombre} • ${estadoGabinete.ip} • Cap: ${capTotal}M (Res: ${libres}M / ${pctRes}%)`;

    const bal = calcularBalanceFases();
    const elPdfBal = document.getElementById('pdf-balance-fases');
    if (elPdfBal) {
        elPdfBal.innerText = `Equilibrio Fases: L1=${bal.L1} | L2=${bal.L2} | L3=${bal.L3}`;
    }

    const svgCont = document.getElementById('pdf-svg-container');
    if (svgCont) svgCont.innerHTML = svgHTML;

    const tbody = document.getElementById('pdf-tbody-dispositivos');
    tbody.innerHTML = '';

    estadoGabinete.filas.forEach((devs, fIdx) => {
        let pos = 1;
        devs.forEach((d, idx) => {
            const pFin = pos + d.modulos - 1;
            const posLabel = d.modulos === 1 ? `F${fIdx + 1} • M${pos}` : `F${fIdx + 1} • M${pos}-${pFin}`;
            pos = pFin + 1;

            const polTxt = formatearEtiquetaPolaridad(d);
            const peineTxt = d.peine === 'SUP' ? ' (Peine Sup.)' : (d.peine === 'INF' ? ' (Peine Inf.)' : '');
            const conexSub = d.conexionado && d.conexionado !== '-'
                ? `<div style="font-size:7.6px; color:#475569; margin-top:1px;">${escapeHtml(d.conexionado)}</div>`
                : '';

            const tr = document.createElement('tr');
            tr.style.background = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
            tr.innerHTML = `
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1; font-weight: 700;">${posLabel} (${d.modulos}M)</td>
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1; text-align: center; font-weight: 700; color: #0f172a;">${escapeHtml(polTxt)}</td>
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1; font-weight: 800; color: #0f172a;">${escapeHtml(d.tag)}</td>
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1;"><strong>${escapeHtml(d.tipo)}</strong> • ${escapeHtml(d.calibre)}${peineTxt}</td>
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1;">${escapeHtml(d.destino)}</td>
                <td style="padding: 4px 5px; border: 1px solid #cbd5e1;"><strong>${escapeHtml(d.cable)}</strong>${conexSub}</td>
            `;
            tbody.appendChild(tr);
        });
    });

    if (tbody.children.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="padding:8px; text-align:center; border:1px solid #cbd5e1; color:#64748b;">Gabinete sin dispositivos configurados.</td></tr>';
    }

    const notas = document.getElementById('obsGenerales').value.trim();
    document.getElementById('pdf-notas-texto').innerText = notas || 'Paso modular DIN estándar 18 mm. Distribución interna conforme a AEA 90364-7-770 con reserva térmica verificada.';

    actualizarPDFHeaders();
    ajustarEscalaPanelDesktop();
}

function actualizarPDFHeaders() {
    const profNombre = localStorage.getItem('villaser_conf_nombre') || 'PROFESIONAL INDEPENDIENTE';
    const profTel = localStorage.getItem('villaser_conf_telefono') || '';
    const profSlogan = localStorage.getItem('villaser_conf_slogan') || '';
    const profLogo = localStorage.getItem('villaser_conf_logo') || '';
    const profCuit = localStorage.getItem('villaser_conf_cuit') || '';
    const profMatricula = localStorage.getItem('villaser_conf_matricula') || '';

    let profEmail = localStorage.getItem('villaser_conf_email') || '';
    if (!profEmail && typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
        profEmail = firebase.auth().currentUser.email || '';
    }

    const lineaContacto = [
        profTel ? `Tel.: ${profTel}` : '',
        profEmail ? `Email: ${profEmail}` : ''
    ].filter(Boolean).join('<br>');

    const elHeaderContacto = document.getElementById('pdf-header-contacto');
    if (elHeaderContacto) elHeaderContacto.innerHTML = lineaContacto;

    const elFirmaSub = document.getElementById('pdf-firma-sub');
    if (elFirmaSub) {
        elFirmaSub.innerText = profMatricula ? `${profNombre} • Mat. ${profMatricula}` : profNombre;
    }

    const elSlogan = document.getElementById('pdf-slogan');
    if (elSlogan) elSlogan.innerText = profSlogan || '¡Electricidad Segura, Hogar Tranquilo!';

    const elTelFooter = document.getElementById('pdf-tel-footer');
    if (elTelFooter) elTelFooter.innerText = profCuit ? `CUIT: ${profCuit}` : '';

    const imgPdf = document.getElementById('pdf-img-logo');
    const txtPdf = document.getElementById('pdf-text-logo');
    if (imgPdf && txtPdf) {
        if (profLogo && profLogo.startsWith('data:image')) {
            imgPdf.src = profLogo;
            imgPdf.style.display = 'block';
            txtPdf.style.display = 'none';
        } else {
            imgPdf.removeAttribute('src');
            imgPdf.style.display = 'none';
            txtPdf.innerText = profNombre.toUpperCase();
            txtPdf.style.display = 'block';
        }
    }
}

// ==========================================================================
// RASTERIZACIÓN SVG -> PNG Y EXPORTACIÓN PDF (1 PÁGINA A4 EXACTA)
// ==========================================================================
async function convertirSvgTopoAImagen() {
    const contenedor = document.getElementById('pdf-svg-container');
    if (!contenedor) return () => {};

    const svgOriginalHTML = contenedor.innerHTML;
    const svgEl = contenedor.querySelector('svg');
    if (!svgEl) return () => {};

    const vb = svgEl.viewBox && svgEl.viewBox.baseVal;
    const ancho = (vb && vb.width) ? vb.width : (parseInt(svgEl.getAttribute('width'), 10) || 480);
    const alto = (vb && vb.height) ? vb.height : (parseInt(svgEl.getAttribute('height'), 10) || 260);

    const svgClon = svgEl.cloneNode(true);
    svgClon.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    svgClon.setAttribute('width', ancho);
    svgClon.setAttribute('height', alto);

    const xml = new XMLSerializer().serializeToString(svgClon);
    const dataUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);

    try {
        const pngDataUrl = await new Promise((resolve, reject) => {
            const imgLoader = new Image();
            imgLoader.onload = () => {
                try {
                    const escala = 3;
                    const canvas = document.createElement('canvas');
                    canvas.width = ancho * escala;
                    canvas.height = alto * escala;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.scale(escala, escala);
                    ctx.drawImage(imgLoader, 0, 0, ancho, alto);
                    resolve(canvas.toDataURL('image/png'));
                } catch (err) {
                    reject(err);
                }
            };
            imgLoader.onerror = reject;
            imgLoader.src = dataUri;
        });

        const imgFinal = document.createElement('img');
        imgFinal.src = pngDataUrl;
        imgFinal.alt = 'Esquema Topográfico';
        imgFinal.style.cssText = 'width: 100%; max-height: 410px; height: auto; object-fit: contain; display: block; margin: 0 auto;';
        contenedor.innerHTML = '';
        contenedor.appendChild(imgFinal);

        return () => { contenedor.innerHTML = svgOriginalHTML; };
    } catch (e) {
        console.warn('Error rasterizando SVG:', e);
        return () => { contenedor.innerHTML = svgOriginalHTML; };
    }
}

function generarPDF() {
    cerrarCajonTopografico();
    actualizarVistaPreviaPDF();
    const sugerido = document.getElementById('cliNombre').value.trim().replace(/\s+/g, '_') || 'Cliente';
    const sufijo = Math.floor(Math.random() * 9000) + 1000;
    document.getElementById('nombreArchivoPDF').value = `Esquema_Topografico_${sugerido}_${sufijo}`;
    const modalPdf = document.getElementById('modalDescargarPDF');
    if (modalPdf) {
        modalPdf.style.zIndex = '10025';
        modalPdf.classList.remove('oculto');
    }
}

function cerrarModalPDF() {
    const modalPdf = document.getElementById('modalDescargarPDF');
    if (modalPdf) modalPdf.classList.add('oculto');
    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = false;
        btn.innerHTML = 'Descargar';
    }
}

async function ejecutarDescargaPDF() {
    const btn = document.getElementById('btnConfirmarDescargaPDF');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Generando...';
    }

    const element = document.getElementById('plantilla-pdf');
    const pdfContainer = element ? element.querySelector('.pdf-container') : null;
    const modalVista = document.getElementById('modalVistaPrevia');
    const areaScroll = document.getElementById('areaScrollVistaPrevia');
    const sizerModal = document.getElementById('contenedorVistaPreviaMobile');
    const desktopSizer = document.getElementById('desktopPdfSizer');
    const aside = document.querySelector('.preview-panel');
    const marcaAgua = document.getElementById('marcaAguaPDF');

    if (!element) {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }
        return;
    }

    const modalAbierto = Boolean(modalVista && !modalVista.classList.contains('oculto'));
    const parentOriginal = element.parentElement;
    const prevWinScrollX = window.scrollX || 0;
    const prevWinScrollY = window.scrollY || 0;
    const prevAreaScrollX = areaScroll ? areaScroll.scrollLeft : 0;
    const prevAreaScrollY = areaScroll ? areaScroll.scrollTop : 0;
    const prevAsideScrollX = aside ? aside.scrollLeft : 0;
    const prevAsideScrollY = aside ? aside.scrollTop : 0;

    let hostTemp = null;
    let restaurarSvg = () => {};

    if (marcaAgua) marcaAgua.style.display = 'none';

    try {
        // Asegurar un contenedor visible 794x1115 sin escala en cualquier modo (móvil, modal o PC)
        const asideOculto = aside && window.getComputedStyle(aside).display === 'none';

        if (!modalAbierto && asideOculto) {
            hostTemp = document.createElement('div');
            hostTemp.style.cssText = `position:fixed;top:0;left:0;width:${PDF_TOPO_WIDTH}px;height:${PDF_TOPO_HEIGHT}px;overflow:hidden;background:#ffffff;z-index:10020;pointer-events:none;`;
            document.body.appendChild(hostTemp);
            hostTemp.appendChild(element);
        } else if (modalAbierto && sizerModal) {
            sizerModal.style.width = `${PDF_TOPO_WIDTH}px`;
            sizerModal.style.height = `${PDF_TOPO_HEIGHT}px`;
            sizerModal.style.transform = 'none';
            if (areaScroll) {
                areaScroll.scrollLeft = 0;
                areaScroll.scrollTop = 0;
            }
        } else if (desktopSizer) {
            desktopSizer.style.width = `${PDF_TOPO_WIDTH}px`;
            desktopSizer.style.height = `${PDF_TOPO_HEIGHT}px`;
            if (aside) {
                aside.scrollLeft = 0;
                aside.scrollTop = 0;
            }
        }

        element.classList.remove('oculto');
        element.style.display = 'block';
        element.style.position = 'relative';
        element.style.top = '0';
        element.style.left = '0';
        element.style.margin = '0';
        element.style.width = `${PDF_TOPO_WIDTH}px`;
        element.style.height = `${PDF_TOPO_HEIGHT}px`;
        element.style.maxWidth = 'none';
        element.style.overflow = 'hidden';
        element.style.transform = 'none';
        element.style.transformOrigin = 'top left';

        if (pdfContainer) {
            pdfContainer.style.transform = 'none';
            pdfContainer.style.margin = '0';
        }

        window.scrollTo(0, 0);
        restaurarSvg = await convertirSvgTopoAImagen();

        // Esperar 2 frames para garantizar el pintado real antes de capturar
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        const inputNombre = document.getElementById('nombreArchivoPDF');
        const nombreFinal = (inputNombre && inputNombre.value.trim()) || 'Esquema_Topografico';

        const opt = {
            margin: 0,
            filename: `${nombreFinal}.pdf`,
            image: { type: 'jpeg', quality: 0.96 },
            html2canvas: {
                scale: 2,
                useCORS: false,
                allowTaint: false,
                logging: false,
                scrollX: 0,
                scrollY: 0,
                width: PDF_TOPO_WIDTH,
                height: PDF_TOPO_HEIGHT,
                ignoreElements: el => el.id === 'marcaAguaPDF' || (el.tagName === 'IMG' && !(el.getAttribute('src') || '').startsWith('data:image'))
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true }
        };

        await html2pdf()
            .set(opt)
            .from(element)
            .toPdf()
            .get('pdf')
            .then(pdf => {
                const totalPages = pdf.internal.getNumberOfPages();
                for (let i = totalPages; i > 1; i--) {
                    pdf.deletePage(i);
                }
            })
            .save();

        cerrarModalPDF();
        mostrarToast('Éxito', 'Esquema Topográfico PDF generado.');

        if (typeof permiteGuardarNube !== 'undefined' && permiteGuardarNube) {
            try {
                guardarBorradorFirebase(false, true);
            } catch (errNube) {
                console.warn('Aviso respaldo automático en nube:', errNube);
            }
        }
    } catch (error) {
        console.error('Error generando PDF Topográfico:', error);
        mostrarAlertaCorp('Error al Exportar', `No se pudo generar el PDF (${error.message || 'error interno'}).`);
    } finally {
        restaurarSvg();

        if (hostTemp) {
            if (parentOriginal) parentOriginal.appendChild(element);
            hostTemp.remove();
        }

        if (marcaAgua) marcaAgua.style.display = 'flex';

        if (btn) {
            btn.disabled = false;
            btn.innerHTML = 'Descargar';
        }

        if (modalAbierto) {
            aplicarEscalaVistaPrevia(escalaActualPreview);
            if (areaScroll) {
                areaScroll.scrollLeft = prevAreaScrollX;
                areaScroll.scrollTop = prevAreaScrollY;
            }
        } else {
            limpiarEstilosPlantilla();
            ajustarEscalaPanelDesktop();
            if (aside) {
                aside.scrollLeft = prevAsideScrollX;
                aside.scrollTop = prevAsideScrollY;
            }
        }

        window.scrollTo(prevWinScrollX, prevWinScrollY);
    }
}

// ==========================================================================
// AJUSTE AUTOMÁTICO DEL PANEL DERECHO EN PC (EVITA RECORTE IZQUIERDO)
// ==========================================================================
function limpiarEstilosPlantilla() {
    const plantilla = document.getElementById('plantilla-pdf');
    const pdfContainer = plantilla ? plantilla.querySelector('.pdf-container') : null;
    if (plantilla) {
        plantilla.style.display = '';
        plantilla.style.position = '';
        plantilla.style.top = '';
        plantilla.style.left = '';
        plantilla.style.width = '';
        plantilla.style.height = '';
        plantilla.style.maxWidth = '';
        plantilla.style.margin = '';
        plantilla.style.overflow = '';
        plantilla.style.transform = '';
        plantilla.style.transformOrigin = '';
        plantilla.style.boxShadow = '';
    }
    if (pdfContainer) {
        pdfContainer.style.transform = '';
        pdfContainer.style.margin = '';
    }
}

function ajustarEscalaPanelDesktop() {
    const modal = document.getElementById('modalVistaPrevia');
    if (modal && !modal.classList.contains('oculto')) return;

    const aside = document.querySelector('.preview-panel');
    const sizer = document.getElementById('desktopPdfSizer');
    const plantilla = document.getElementById('plantilla-pdf');
    if (!aside || !sizer || !plantilla) return;

    if (window.innerWidth < 992 || window.getComputedStyle(aside).display === 'none') {
        sizer.style.width = '';
        sizer.style.height = '';
        sizer.style.position = '';
        sizer.style.margin = '';
        sizer.style.overflow = '';
        limpiarEstilosPlantilla();
        return;
    }

    const estilosAside = window.getComputedStyle(aside);
    const padH = (parseFloat(estilosAside.paddingLeft) || 0) + (parseFloat(estilosAside.paddingRight) || 0);
    const anchoDisp = Math.max(220, aside.clientWidth - padH - 4);
    const escalaPanel = Math.min(1, anchoDisp / PDF_TOPO_WIDTH);

    sizer.style.position = 'relative';
    sizer.style.margin = '0 auto';
    sizer.style.overflow = 'visible';
    sizer.style.width = `${Math.ceil(PDF_TOPO_WIDTH * escalaPanel)}px`;
    sizer.style.height = `${Math.ceil(PDF_TOPO_HEIGHT * escalaPanel)}px`;

    plantilla.style.display = 'block';
    plantilla.style.position = 'absolute';
    plantilla.style.top = '0';
    plantilla.style.left = '0';
    plantilla.style.margin = '0';
    plantilla.style.width = `${PDF_TOPO_WIDTH}px`;
    plantilla.style.height = `${PDF_TOPO_HEIGHT}px`;
    plantilla.style.maxWidth = 'none';
    plantilla.style.overflow = 'hidden';
    plantilla.style.transformOrigin = 'top left';
    plantilla.style.transform = escalaPanel < 1 ? `scale(${escalaPanel})` : 'none';
    plantilla.style.boxShadow = '0 6px 22px rgba(0, 0, 0, 0.25)';

    aside.scrollLeft = 0;
}

function inicializarAjustePanelDesktop() {
    if (ajusteDesktopInicializado) return;
    ajusteDesktopInicializado = true;

    const recalcular = () => {
        const modal = document.getElementById('modalVistaPrevia');
        if (modal && !modal.classList.contains('oculto')) {
            const estabaEnBase = Math.abs(escalaActualPreview - escalaBasePreview) < 0.03;
            recalcularEscalaBaseModal();
            if (estabaEnBase) aplicarEscalaVistaPrevia(escalaBasePreview);
            return;
        }
        ajustarEscalaPanelDesktop();
    };

    window.addEventListener('resize', recalcular);
    window.addEventListener('orientationchange', () => setTimeout(recalcular, 120));

    const aside = document.querySelector('.preview-panel');
    if (aside && typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => {
            const nuevoAncho = Math.round(aside.clientWidth);
            if (Math.abs(nuevoAncho - ultimoAnchoPanelDesktop) < 2) return;
            ultimoAnchoPanelDesktop = nuevoAncho;
            requestAnimationFrame(ajustarEscalaPanelDesktop);
        });
        ro.observe(aside);
    }

    requestAnimationFrame(ajustarEscalaPanelDesktop);
}

// ==========================================================================
// VISTA PREVIA FULLSCREEN CON SIZER (SIN DOBLE ESCALA) Y ZOOM TÁCTIL
// ==========================================================================
function recalcularEscalaBaseModal() {
    const area = document.getElementById('areaScrollVistaPrevia');
    if (!area) return 1;

    const estilosArea = window.getComputedStyle(area);
    const padH = (parseFloat(estilosArea.paddingLeft) || 0) + (parseFloat(estilosArea.paddingRight) || 0);
    const padV = (parseFloat(estilosArea.paddingTop) || 0) + (parseFloat(estilosArea.paddingBottom) || 0);
    const anchoDisp = Math.max(240, area.clientWidth - padH);
    const altoDisp = Math.max(300, area.clientHeight - padV);

    const escalaAncho = anchoDisp / PDF_TOPO_WIDTH;
    const escalaAlto = altoDisp / PDF_TOPO_HEIGHT;

    escalaBasePreview = window.innerWidth < 992
        ? Math.min(1, escalaAncho)
        : Math.min(1, Math.min(escalaAncho, escalaAlto));

    return escalaBasePreview;
}

function abrirVistaPrevia() {
    actualizarVistaPreviaPDF();

    const modal = document.getElementById('modalVistaPrevia');
    const area = document.getElementById('areaScrollVistaPrevia');
    const sizer = document.getElementById('contenedorVistaPreviaMobile');
    const plantilla = document.getElementById('plantilla-pdf');
    const pdfContainer = plantilla ? plantilla.querySelector('.pdf-container') : null;
    if (!modal || !area || !sizer || !plantilla) return;

    modal.classList.remove('oculto');
    document.body.style.overflow = 'hidden';

    if (pdfContainer) {
        pdfContainer.style.transform = 'none';
        pdfContainer.style.margin = '0';
    }

    sizer.appendChild(plantilla);

    recalcularEscalaBaseModal();
    aplicarEscalaVistaPrevia(escalaBasePreview);

    area.scrollLeft = 0;
    area.scrollTop = 0;

    inicializarZoomVistaPrevia();
}

function aplicarEscalaVistaPrevia(escala) {
    const minEscala = Math.min(0.35, escalaBasePreview);
    escalaActualPreview = Math.min(2.5, Math.max(minEscala, escala));

    const sizer = document.getElementById('contenedorVistaPreviaMobile');
    const plantilla = document.getElementById('plantilla-pdf');

    // El sizer define el área REAL de scroll (SIN transform).
    if (sizer) {
        sizer.style.position = 'relative';
        sizer.style.margin = '0 auto';
        sizer.style.flexShrink = '0';
        sizer.style.overflow = 'visible';
        sizer.style.transform = 'none';
        sizer.style.width = `${Math.ceil(PDF_TOPO_WIDTH * escalaActualPreview)}px`;
        sizer.style.height = `${Math.ceil(PDF_TOPO_HEIGHT * escalaActualPreview)}px`;
    }

    // Solo #plantilla-pdf recibe transform: scale (1 única vez, desde la esquina superior izquierda).
    if (plantilla) {
        plantilla.classList.remove('oculto');
        plantilla.style.display = 'block';
        plantilla.style.position = 'absolute';
        plantilla.style.top = '0';
        plantilla.style.left = '0';
        plantilla.style.margin = '0';
        plantilla.style.width = `${PDF_TOPO_WIDTH}px`;
        plantilla.style.height = `${PDF_TOPO_HEIGHT}px`;
        plantilla.style.maxWidth = 'none';
        plantilla.style.overflow = 'hidden';
        plantilla.style.transformOrigin = 'top left';
        plantilla.style.transform = `scale(${escalaActualPreview})`;
        plantilla.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.45)';
    }

    const txt = document.getElementById('txtZoomPreview');
    if (txt) txt.innerText = `${Math.round(escalaActualPreview * 100)}%`;
}

function inicializarZoomVistaPrevia() {
    if (zoomTopoInicializado) return;
    const area = document.getElementById('areaScrollVistaPrevia');
    const modal = document.getElementById('modalVistaPrevia');
    if (!area || !modal) return;

    let distInicial = 0;
    let escalaInicialPellizco = 1;

    area.addEventListener('touchstart', (e) => {
        if (modal.classList.contains('oculto')) return;
        if (e.touches.length === 2) {
            distInicial = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            escalaInicialPellizco = escalaActualPreview;
        }
    }, { passive: true });

    area.addEventListener('touchmove', (e) => {
        if (modal.classList.contains('oculto')) return;
        if (e.touches.length === 2 && distInicial > 0) {
            e.preventDefault();
            const rect = area.getBoundingClientRect();
            const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const puntoX = cx - rect.left + area.scrollLeft;
            const puntoY = cy - rect.top + area.scrollTop;
            const escalaPrevia = escalaActualPreview;

            const distActual = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            aplicarEscalaVistaPrevia(escalaInicialPellizco * (distActual / distInicial));

            const factor = escalaActualPreview / escalaPrevia;
            area.scrollLeft = Math.max(0, (puntoX * factor) - (cx - rect.left));
            area.scrollTop = Math.max(0, (puntoY * factor) - (cy - rect.top));
        }
    }, { passive: false });

    area.addEventListener('touchend', (e) => {
        if (e.touches.length < 2) {
            distInicial = 0;
        }
    }, { passive: true });

    zoomTopoInicializado = true;
}

function cambiarZoomPreview(delta) {
    aplicarEscalaVistaPrevia(escalaActualPreview + delta);
}

function cerrarVistaPrevia() {
    const modal = document.getElementById('modalVistaPrevia');
    const sizer = document.getElementById('contenedorVistaPreviaMobile');
    const plantilla = document.getElementById('plantilla-pdf');
    const desktopSizer = document.getElementById('desktopPdfSizer');
    const aside = document.querySelector('.preview-panel');

    if (modal) modal.classList.add('oculto');
    document.body.style.overflow = '';

    if (sizer) {
        sizer.style.width = '';
        sizer.style.height = '';
        sizer.style.transform = '';
    }

    limpiarEstilosPlantilla();

    if (plantilla) {
        if (desktopSizer) {
            desktopSizer.appendChild(plantilla);
        } else if (aside) {
            aside.appendChild(plantilla);
        }
    }

    ajustarEscalaPanelDesktop();
}