# Arquitectura del Módulo Croquis Eléctrico 3D / 2.5D — Villaser Gestión

> **Estado de esta documentación (auditoría real):**
> - **Auditado completo:** `vista-cliente.js`, `croquis-motor-25d.js`, `croquis-svg-render.js`, `croquis-puntos-tramos.js`, `croquis-interaccion.js`, `croquis-reportes-pdf.js`, `croquis-init.js`.
> - **Auditado parcial (truncado en `_persistirBorradorEnFirestore`):** `croquis-firebase-sync.js`.
> - **Inferido por referencias (sin lectura directa aún):** `index.html`, `croquis-config.js`, `croquis-ambiente.js`.
>
> *No dar por cerrados los contratos de los archivos inferidos hasta validarlos con lectura directa.*

---

## 1. Inventario de archivos (`croquis/`)

| Orden | Archivo | Rol | Estado de auditoría |
|---:|---|---|---|
| 0 | `index.html` | DOM, modales, plantilla PDF (2–3 hojas), tabla IEC 60617 y orden de `<script>` | Inferido |
| 1/9 | `croquis-config.js` | Estado global, constantes, catálogos, normalizadores y helpers base | Inferido |
| 2/9 | `croquis-motor-25d.js` | Geometría Rect/L, proyección 3D y cómputo 2.5D (**cero DOM**) | Completo |
| 3/9 | `croquis-svg-render.js` | Render SVG 3D/2D, símbolos IEC 60617 y capa de etiquetas anticolisión | Completo |
| 4/9 | `croquis-ambiente.js` | Gestión de dimensiones, forma Rect/L y CRUD de aberturas | Inferido |
| 5/9 | `croquis-puntos-tramos.js` | CRUD de puntos/cajas, tramos 2.5D, hilos libres y caños/cables existentes | Completo |
| 6/9 | `croquis-interaccion.js` | Puntero/touch, pinch-zoom, pan, joystick, teclado y barras contextuales | Completo |
| 7/9 | `croquis-reportes-pdf.js` | Vista previa A4 (clon con prefijo `prev-`), PDF 3× PNG, WhatsApp y puente a Materiales | Completo |
| 8/9 | `croquis-firebase-sync.js` | `localStorage` v2, Firebase Auth/Firestore y puente con Agenda Global (`global.js`) | Parcial (truncado) |
| 9/9 | `croquis-init.js` | Orquestador de arranque, menú 13 módulos, ribbon, columnas fijables, Potencia y migración legacy | Completo |
| 10 (overlay) | `vista-cliente.js` | IIFE independiente: modal 3D limpio + alzados de pared + exportación PNG/WhatsApp | Completo |

---

## 2. Orden obligatorio de carga en `croquis/index.html`

Los scripts actuales son **scripts clásicos compartiendo ámbito global** (no ES Modules). Cambiar el orden rompe referencias evaluadas al momento de carga (`const` de nivel superior y arranque automático).

1. Librerías externas (Firebase SDK, `html2pdf`) y `global.js` (Agenda/WhatsApp globales) — *verificar orden exacto en `index.html`*.
2. `croquis-config.js` (1/9) — define constantes y estado base; `croquis-firebase-sync.js` lee `STORAGE_KEY_CROQUIS` y `STORAGE_KEY_CLIENTE_GLOBAL` en tiempo de parseo.
3. `croquis-motor-25d.js` (2/9)
4. `croquis-svg-render.js` (3/9)
5. `croquis-ambiente.js` (4/9)
6. `croquis-puntos-tramos.js` (5/9)
7. `croquis-interaccion.js` (6/9)
8. `croquis-reportes-pdf.js` (7/9)
9. `croquis-firebase-sync.js` (8/9)
10. `croquis-init.js` (9/9) — ejecuta `arrancarModuloCroquis()` inmediatamente si `document.readyState !== 'loading'`, por lo que 1/9..8/9 deben estar cargados antes.
11. `vista-cliente.js` (10) — inyecta `#btnAbrirVistaCliente` junto a `#btnToggleVista3D` y `#modalVistaCliente` (`z-index: 10005`).

> **Advertencia PWA (migración futura a ES Modules):** `vista-cliente.js` consulta `window.obtenerGeometriaPoligonoAmbiente` y `window.calcularSuperficieAmbiente`. Mientras sigan siendo `function` globales en scripts clásicos funcionan; si algún día migrás a `type="module"`, esas llamadas pasarán a ser `undefined` salvo exportación explícita en `window`.

---

## 3. Responsabilidades y contratos por archivo

### 1/9 — `croquis-config.js` *(inferido por consumo en el resto)*
- **Variables globales esperadas:** `estadoCroquis`, `modoVista3D`, `modoInteraccion`, `modoFoco`, `panelesFijados`, `ribbonTabActiva`, `elementoSeleccionadoId`, `tramoSeleccionadoId`, `aberturaSeleccionadaIndex`, `origenConexionId`, `elementoPendienteColocar`, `arrastrandoId`, `arrastrandoCurvaTramoId`, `arrastrandoAberturaIndex`, `arrastreSnapshotPendiente`, `arrastreMovio`, `paneandoLienzo`, `panInicioX`, `panInicioY`, `panX`, `panY`, `zoomCanvas`, `ignorarClickLienzo`, `pasoJoystick`, `escalaPreviewActual` (opcional), `materialesEditadosDesdeCatalogo`, `telefonoClienteActual`, `clienteDesdeAgenda`, `permiteGuardarNube`, `nombreBorradorActual`, `uidSeguro`, `db`.
- **Constantes esperadas:** `SVG_VIEWBOX_W`, `SVG_VIEWBOX_H`, `STORAGE_KEY_CROQUIS` (`'villaser_croquis_estado_actual'`), `STORAGE_KEY_CLIENTE_GLOBAL` (`'villaser_cliente_global'`), `firebaseConfig`, `PRESETS_ELEMENTOS`, `TIPOS_CANO_LABEL`, `ROLES_TRAMO_LABEL`, `ALIAS_ROLES_TRAMO`, `CONFIG_DEFAULT_POR_ROL`, `ETIQUETAS_ABERTURA`.
- **Helpers esperados:** `normalizarEstadoCroquis`, `normalizarTramo`, `obtenerConductoresDeTramo`, `generarSiguienteTag`, `redondearCm`, `redondear05`, `escapeHtml`, `escapeXml`, `escapeJs`, `crearSnapshotCroquis`, `registrarHistorialCroquis`, `deshacerCroquis`, `actualizarBotonDeshacer`, `mostrarToast`, `mostrarAlertaCorp`, `cerrarModalAlertaCorp`.

### 2/9 — `croquis-motor-25d.js` *(puro, cero DOM)*
- `obtenerGeometriaPoligonoAmbiente()` → `{ forma, W, L, vertices, muros: [{ id, x1, y1, x2, y2, len }], cut, area }`.
  - IDs de muro en forma L: `NORTE`, `SUR`, `OESTE`, `ESTE`, `HORIZ_INT`, `VERT_INT` (fallback `MURO_n`).
- `calcularSuperficieAmbiente()`, `clampPuntoEnAmbiente(x, y, margen)`, `ajustarAParedCercana(x, y)` → `{ d, muro, x, y }` *(sin `rot`)*.
- `factorEscalaPerspectiva3D(z, H)`, `proyectarPunto3D(x, y, z, geom)`, `calcularGeometriaPlano(vbW, vbH)`.
- `inferirViaTramo(a, b)`, `obtenerPuntosRecorridoPared(a, b)`, `puntoFueraDePoligonoL(...)`, `segmentoCruzaHuecoL(...)`.
- `calcularLongitudTramo25D(tramo)`, `esItemCanalizacion(item)`.
- `calcularComputo25D()` → `{ canoNeto, canoTotal, items: [{ rubro, desc, cant, unid }] }`.
  - No cuentan como caja: `CODO_CANERIA` (va a Accesorios Cañería) y `ALIM_AMBIENTE` (solo referencia).

### 3/9 — `croquis-svg-render.js`
- API principal: `generarSVGCroquis(mostrarSeleccion = true)`, `renderizarSVGPlano()`, `alternarModoVista3D()`, `actualizarBotonVista3D()`.
- Símbolos IEC 60617: `dibujarSimboloCroquis(el, x, y)`, rotación con `obtenerRotacionElemento(el)` y calificadores derechos con `rotarPuntoLocal`.
- Capa anticolisión de etiquetas: `dibujarCapaEtiquetasCroquis(...)` usando bounding boxes reales (`obtenerBBoxSimboloCroquis`), segmentos de tramos y cajas/líneas de cota.
- IDs de `<clipPath>` parametrizados por sufijo (`ui` / `exp`) para evitar colisión entre canvas vivo y exportación.
- Handlers inline emitidos en SVG: `alHacerClickLienzo`, `alTocarAberturaSVG`, `alTocarTramoSVG`, `alTocarElementoSVG`.
- DOM clave: `#ui-svg-croquis`, `#btnToggleVista3D`.

### 4/9 — `croquis-ambiente.js` *(inferido)*
- Referenciado desde `croquis-interaccion.js` por:
  - `ajustarAlturaAberturaSeleccionada(dir)`
  - `eliminarAberturaSeleccionada()`
- *Pendiente relevar el resto de funciones y IDs de `#ribbonPanelAmbiente`.*

### 5/9 — `croquis-puntos-tramos.js`
- CRUD Puntos: `agregarElementoRapido`, `colocarElementoEnCoordenada`, `duplicarElementoSeleccionado`, `eliminarElementoSeleccionado`, `abrirModalEditarElemento`, `cerrarModalElemento`, `actualizarAlturaPorTipo`, `guardarEdicionElemento`.
- CRUD Tramos 2.5D y panel libre de hilos (`F / N / R / PE`): `obtenerIdsPanelTramo`, `leerHilosDesdePanelLibre`, `actualizarResumenHilosLibre`, `cargarHilosEnPanelLibre`, `ajustarHiloLibre`, `actualizarEstadoExistenteTramo`, `activarConfiguracionLibreTramo`, `sincronizarSeccionPorRol`, `conectarDosCajas`, `abrirModalTramoManual`, `cerrarModalTramo`, `guardarTramoManual`, `flexionarTramoSeleccionado`, `toggleFijarTramoSeleccionado`, `ciclarViaTramoSeleccionado`, `abrirModalEditarTramo`, `cerrarModalEditarTramo`, `actualizarPreviewLongitudEditTramo`, `guardarEdicionTramo`, `eliminarTramoSeleccionado`, `cambiarViaTramo`, `eliminarTramo`.
- Soporta aliases legacy vía `ALIAS_ROLES_TRAMO` y prefijos de modal `'tramo'` y `'editTramo'`.

### 6/9 — `croquis-interaccion.js`
- Gestos multitáctiles (`_punterosLienzo` `Map` + `setPointerCapture`), pinch-to-zoom, pan con 1 dedo/mouse y throttling por `requestAnimationFrame` (`_programarRenderDragSVG`).
- Arrastre de cajas (snap a pared 0,05 m), curvatura Bézier en tramos `TECHO` y desplazamiento de aberturas sobre su muro.
- Barras contextuales (fuente única): `sincronizarBarrasContextualesCroquis()` (alias `actualizarBarraSeleccion()`).
- Teclado desktop (`Ctrl/Cmd+Z`, `Escape`, `Delete`/`Backspace`, flechas con `Shift` 0,25 m, `M` mover, `C` conectar, `V` 3D/2D, `F` foco).

### 7/9 — `croquis-reportes-pdf.js`
- Membretes y firmas: `actualizarPDFHeaders()` (sufijos `''`, `'-p2'`, `'-p3'`) leyendo `villaser_conf_*`.
- Cuadro de referencias IEC 60617: prioriza tabla estática `.croq-ref-item[data-ref-tipos]` / `.croq-ref-sub[data-ref-sub]` / `#pdf-ref-resumen`; fallback dinámico `#pdf-cuadro-referencias`.
- Vista previa A4 móvil/desktop: clona `#plantilla-pdf` en `#plantilla-pdf-preview-clon`, prefija todos los IDs y referencias `url(#...)` con `prev-` y aplica escala sobre `.croq-preview-sizer`.
- Exportación PDF blindada (`ejecutarDescargaPDF`):
  - Portal temporal a `document.body`, autocuración si `#pdf-pagina-2` está anidada dentro de `#pdf-pagina-1`, rasterización SVG → PNG 3× (`convertirSvgCroquisAImagen`), slicing A4 en páginas 2 y 3 (`_agregarCanvasSlicingA4`) y respaldo opcional en Firestore con timeout 8 s.
- WhatsApp: prepara `window._ultimoMensajeWspCroquis` compatible con `#modalWhatsApp` global.
- Puente a Materiales: `exportarComputoAMateriales()` guarda `localStorage['villaser_computo_croquis']` y redirige a `../materiales/index.html?from=croquis`.

### 8/9 — `croquis-firebase-sync.js` *(auditado hasta `_persistirBorradorEnFirestore`)*
- Auth: verifica `user.emailVerified` únicamente para proveedor `password`.
- Puente requerido por `global.js`: `obtenerUid()` y `seleccionarContacto(nombre, dir, tel)`.
- Flujo cliente/agenda: `iniciarCroquis`, `marcarClienteManual`, `volverAEditarCliente`, `accionAgendarCliente`, `opcionBuscarAgenda`, `opcionContinuarSinAgenda`, `ejecutarContinuarSinAgenda`.
- Persistencia local v2 (`villaser_croquis_estado_actual`, `version: 2`, `updatedAtMs`) y respaldo en Firestore: `perfiles/{uid}/borradores_croquis/{docId}` con límite de seguridad de **900 KB** y timeout de **10 s**.
- *Pendiente auditar el cierre del archivo (se suponen listado, carga y borrado: `abrirModalEliminarBorrador`, `cargarBorradorFirebase`, `cerrarModalBorradores`).*

### 9/9 — `croquis-init.js`
- Menú inferior de 13 módulos (`generarMenuInferiorLocal`) con `window.location.replace` y centrado automático en `Croquis`.
- Ribbon superior (`cliente`, `ambiente`, `puntos`), columnas fijables (`ambiente`, `puntos` en `croq_pinned_panels`), modo foco y layout responsive (breakpoint `992px`) moviendo nodos entre `#desktopInspectorMount` y `#drawerCroquisBody`.
- Importación desde Potencia: lee `perfiles/{uid}/borradores_potencia` (`abrirModalImportarPotencia` / `importarAmbientePotencia`).
- Retorno desde Materiales: lee y elimina `villaser_computo_croquis_return` si existe o llega `?from=materiales`.
- Migración legacy desde `croquis_estado_actual`.
- Blindaje de cierre por backdrop en modales y persistencia en `pagehide` / `visibilitychange`.

### 10 (overlay) — `vista-cliente.js`
- IIFE aislada con API pública en `window`: `abrirVistaCliente`, `cerrarVistaCliente`, `cambiarTabVistaCliente`, `seleccionarMuroAlzado`, `toggleLineaMesadaCliente`, `toggleEtiquetasCompactasCliente`, `toggleResumenParedesCliente`, `exportarVistaClientePNG`.
- Motor propio de layout de etiquetas multilínea con relajación física 2D (`resolverLayoutEtiquetas`) y líneas guía borde-a-borde (`calcularAnclajeLeaderLine`).
- Exporta PNG en alta resolución (cabecera oscura con datos de empresa/cliente/ambiente) vía `navigator.share` o descarga directa + fallback WhatsApp.

---

## 4. Contratos de datos

### `elemento`
`{ id, tipo, tag, x, y, z, muro, rot?, circ, nota, fijado }`
- Tipos conocidos: `BOCA_TECHO`, `APLIQUE`, `LLAVE_1P`, `LLAVE_2P`, `LLAVE_3P`, `LLAVE_COMB`, `TOMA_10A`, `TOMA_DOBLE`, `TOMA_20A`, `TOMA_LLAVE_BANO`, `TABLERO`, `CAJA_PASO`, `CODO_CANERIA`, `ALIM_AMBIENTE`.

### `tramo`
`{ id, desde, hasta, via, tipoCano, canoExistente, cablesExistentes, rol, hilos, circuito, seccion, curva, fijado, nota }`
- Vías válidas: `TECHO`, `PARED`, `CONTRAPISO`, `CABLE_CANAL`.

### `abertura`
`{ tipo, muro, pared? (legacy), offset, ancho, alto, z, fijado? }`
- Tipos conocidos: `PUERTA`, `PUERTA_DOBLE`, `VENTANA`, `VENTANUCO`.

---

## 5. Claves de `localStorage` y rutas Firestore

| Almacén | Clave / Ruta | Quién escribe | Quién lee |
|---|---|---|---|
| `localStorage` | `villaser_croquis_estado_actual` | `croquis-firebase-sync.js` | `croquis-firebase-sync.js` |
| `localStorage` | `croquis_estado_actual` *(legacy)* | Versión previa | `croquis-init.js` (migración) |
| `localStorage` | `villaser_cliente_global` | `croquis-firebase-sync.js`, `croquis-init.js` | `croquis-init.js` |
| `localStorage` | `croq_pinned_panels` | `croquis-init.js` | `croquis-init.js` |
| `localStorage` | `villaser_croquis_en_trabajo` | `croquis-firebase-sync.js`, `croquis-init.js` | `croquis-init.js` |
| `localStorage` | `villaser_computo_croquis` | `croquis-reportes-pdf.js` | `../materiales/index.html` |
| `localStorage` | `villaser_computo_croquis_return` | `../materiales/index.html` | `croquis-init.js` |
| `localStorage` | `villaser_conf_{nombre,telefono,slogan,logo,cuit,matricula,email}` | Configuración global | `croquis-reportes-pdf.js`, `vista-cliente.js` (nombre) |
| Firestore | `perfiles/{uid}/borradores_croquis/{docId}` | `croquis-firebase-sync.js` | `croquis-firebase-sync.js` |
| Firestore | `perfiles/{uid}/borradores_potencia` | Módulo Potencia | `croquis-init.js` |

---

## 6. Deuda técnica y bugs reales detectados (priorizados)

### P0 — Bugs funcionales visibles para el usuario
1. **`vista-cliente.js` no lee `ab.muro`:** solo filtra y lee `ab.pared`. Las aberturas creadas con `muro` (como las que genera `importarAmbientePotencia` en `croquis-init.js`) **desaparecen** en Vista Cliente 3D y Alzados.
2. **`vista-cliente.js` usa IDs de muro en L equivocados:** `nombreCortoMuro` busca `QUIEBRE_H` / `QUIEBRE_V`, mientras `croquis-motor-25d.js` emite `HORIZ_INT` / `VERT_INT`. Además busca `m.longitud ?? m.largo` en lugar de `m.len` (zafa solo por fallback `Math.hypot`), y `PRESETS_ELEMENTOS[el.tipo]?.nombre` en vez de `.label`.
3. **`vista-cliente.js` ignora `ab.alto` en alzados:** fija `zTopDef = Math.min(2.05, H * 0.85)` sin respetar la altura real configurada en la abertura.
4. **`croquis-puntos-tramos.js` no recalcula `el.rot`:** `guardarEdicionElemento` y `colocarElementoEnCoordenada` actualizan `el.muro`, pero nunca `el.rot`. Si movés manualmente un punto desde `#modalElemento` de la pared Este a la Sur, el símbolo queda girado 90° en la pared equivocada.
5. **Colisión potencial de `docId` en Firestore (`croquis-firebase-sync.js`):** sanitiza `nombreFinal` reemplazando caracteres no ASCII por `_` y truncando a 80 caracteres; dos nombres distintos pueden colisionar y sobrescribirse silenciosamente con `{ merge: true }`.

### P1 — Desfasaje de contratos internos
6. **`croquis-init.js` busca propiedades inexistentes de `calcularComputo25D()`:** `croquis-motor-25d.js` devuelve `{ canoNeto, canoTotal, items }`, mientras `_obtenerComputoNormalizado()` busca `raw.totalCanoConDesp` y `raw.totalCano` (cae a una suma por regex sobre `rubro + descripcion`, frágil si cambia un texto).
7. **`cli.desdeAgenda` nunca se guarda en `villaser_cliente_global`:** `_cargarClienteGlobalSiVacio()` lo lee, pero ni `_guardarClienteGlobalInit()` ni `guardarEstadoLocal()` lo persisten.
8. **Interpretación inconsistente de `desperdicio`:** `croquis-reportes-pdf.js` convierte `0 < raw < 1` multiplicando por 100 (`0.5` → `50%`), mientras `croquis-motor-25d.js` lo usa literal (`0.5%`).
9. **`obtenerRotacionElemento()` en `croquis-svg-render.js` devuelve `0` para muros internos en L (`HORIZ_INT` / `VERT_INT`)** si `el.rot` no está seteado (ej. recién colocado con toque o duplicado).
10. **Flujo duplicado de entrada a mesa de trabajo:** `avanzarPasoTrabajo()` (`croquis-init.js`) y `_avanzarAStepTrabajo()` (`croquis-firebase-sync.js`) hacen lo mismo con ligeras diferencias (la primera guarda cliente global y sincroniza layout; la segunda no).

### P2 — Mantenibilidad y robustez PWA
11. **Cabecera obsoleta en `vista-cliente.js`:** sigue diciendo que se acopla sobre `croquis/script.js`.
12. **Helpers duplicados en 4 archivos:** `escapeHtml` / `_escHtmlPdf` / `_escHtmlSync` / `_escInit`, `escapeXml` / `_escXmlPdf`, `_esperarPromesaConTimeout` / `_esperarPromesaSync` / `_esperarConTimeoutInit`. Deberían unificarse en `croquis-config.js`.
13. **Sin cola offline real para Firestore:** si falla la red o se guarda offline, queda solo en `localStorage` (`_syncHayCambiosLocales`) sin persistencia IndexedDB ni reintento automático con Background Sync.
14. **Navegación del menú inferior con `window.location.replace`:** impide volver atrás con el botón físico del celular entre módulos. Evaluar si es decisión intencional de navegación PWA o conviene `href`.
15. **Cache-busting en Service Worker:** al editar cualquiera de los 10 `.js`, incrementar la versión de caché o query `?v=` en `croquis/index.html` para no servir copias mixtas incompatibles.

---

## 7. Reglas para modificaciones futuras

- Si se edita `calcularComputo25D()`, validar al mismo tiempo `croquis-init.js` (`_obtenerComputoNormalizado`), `croquis-reportes-pdf.js` (`_obtenerItemsYResumenComputoPdf`) y el contrato de `../materiales/index.html`.
- Si se agrega un tipo de elemento nuevo, actualizar en bloque: `PRESETS_ELEMENTOS` (1/9), `calcularComputo25D` (2/9), `dibujarSimboloCroquis` + `obtenerBBoxSimboloCroquis` (3/9), tabla IEC 60617 (0 y 7/9) y `NOMBRES_HUMANOS` + `dibujarIconoCliente3D` + `dibujarBastidorFrontal` (10).
- Nunca mutar el nodo original `#plantilla-pdf` durante la vista previa; siempre operar sobre `#plantilla-pdf-preview-clon` con prefijo de IDs.
