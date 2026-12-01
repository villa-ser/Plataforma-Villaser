// ==============================================================
// MÓDULO CATÁLOGOS - VILLASER GESTIÓN
// ==============================================================

const ID_GENERICO_PENDIENTE = '1XUYNC3hnff0Z6bcxVzap8DvhAdSrmDHx';
const STORAGE_FAVORITOS = 'villaser_cat_favoritos_v1';
const STORAGE_RECIENTES = 'villaser_cat_recientes_v1';

// Base de datos estructurada (para sumar un catálogo, copiá un bloque de item)
const CATALOGOS_DATA = [
    {
        categoria: 'RESIDENCIAL',
        icono: 'fa-solid fa-house',
        items: [
             {
                uid: 'chint-bt-solar-24',
                titulo: 'Chint - Baja Tensión y Solar (Marzo 2024)',
                driveId: '1rUUJd9_JXliERHLCPR3apxwhqFlzsDT0',
                descripcion: 'Catálogo y lista de precios de baja tensión y energía solar CHINT. Incluye protecciones modulares riel DIN (termomagnéticas, diferenciales, descargadores), interruptores en caja moldeada y abiertos en aire, fusibles NH, seccionadores, contactores, relés térmicos, guardamotores, arranques suaves, variadores de velocidad, comandos, corrección de factor de potencia, medición, tablas de coordinación e inversores solares.',
                tags: 'chint chnt coresa baja tension riel din termomagnetica interruptor termomagnetico disyuntor diferencial super inmunizado selectivo seccionador descargador sobretension protector tension puente conexion peine contactor mini contactor modular vacio rele termico auxiliar guardamotor arranque suave variador velocidad frecuencia inverter caja moldeada mccb abierto aire acb fusible nh base cilindrico portafusible conmutador transferencia automatica ats piloto luminoso pulsador selectora parada emergencia botonera colgante factor potencia capacitor regulador varimetrico medidor energia multimedidor rele electronico timer temporizador estrella triangulo solar fotovoltaico inversor mc4 nxb nb1 fx9 nl1 nxl nxhb nu6 ex9 cbb nch8 nd9 nxm nxms nxa nf2 nh40 nxz rt36 nhr rt28 nxc nc8 cjx1 nxr nxj ns2 njr2 nvf nd16 np2 np8 np3 cj19 nwc6 jkf8 ddsu666 dtsu666 pd7777 pd666 njb1 njyb3 njs5 nte8 nkg3 cps'
            },
            {
                uid: 'electroluz-cat-general',
                titulo: 'Electrolux - Catálogo Técnico Integral (40 Marcas)',
                driveId: '1XBd83wrpSEl1Lld54Ctayao8nWaqbkz1',
                descripcion: 'Catálogo general de soluciones eléctricas: cables BT/MT, maniobra industrial, gabinetes, canalizaciones, puesta a tierra, iluminación y líneas aéreas.',
                tags: 'electroluz electrolux catalogo general multimarca siemens jeluz sica imsa cedam cimet marlew conextube emanal zoloda hellermann tyton hoyos baw brymen scame reproel fastem ionocaptor mp pampaco morsel metal ce mastil tafopar tait vahle winters releco cpi ece elibet exultt facalu lefkas pei percan plast dixons cobrosa alta tension cables contactores guardamotores capacitores fusibles nh hh gabinetes cablecanales bornes jabalinas pararrayos descargadores'
            },
             {
                uid: 'kalop-gral-22',
                titulo: 'Kalop - Catálogo General (2021 / May. 2022)',
                driveId: '1EFCjvUHwSfvOAJaRWd15e7zPMY5iliLd',
                descripcion: 'Catálogo general de productos y conductores eléctricos KALOP. Incluye sistema modular (líneas Zen, Luminic, Jónica, Civil, Donna y Sigma), interruptores, tomacorrientes, módulos electrónicos (USB, dimmers, sensores, temporizadores), cable canal y piso canal, fotocontroles, cajas para térmicas, cintas pasacables, fichas domiciliarias e industriales Bals (IP44/IP67), caños rígidos Kaloductos y cables unipolares, taller, paralelo y subterráneos.',
                tags: 'kalop car may2022 sistema modular llaves luz teclas tomas tomacorrientes bastidores tapas modulos zen basic metals concept colors luminic block jonica civil armada donna sigma tekna interruptor unipolar combinacion teclon pulsador bipolar tarjeta hotel schuko tension estabilizada obturador catv rj11 rj45 dimmer variador velocidad ventilador temporizador sensor movimiento cargador usb inhibidor destellos lampara testigo tapon ciego adaptador riel din cajas estancas ip40 ip55 cable canal piso bandeja grampas coaxial fotocontrol fotocelula zocalo nema cajas capsuladas fichas k2 k3 kh zapatilla prolongador carrete tecla velador caja termicas cuadro distribucion cinta pasacables hobbista profesional helicoidal bals fichas industriales bloqueo mecanico ip44 ip67 kaloductos canos rigidos pvc semi pesado ultra pesado curvas uniones conectores resortes cables conductores unipolar kalobasic c4 kaloflex c5 taller tallerflex subterraneo potencia paralelo vaina chata cristal iram'
             },
            {
                uid: 'mig-cat-2024',
                titulo: 'Mig - Catálogo de Productos (2024)',
                driveId: '1pp48O095x-ZXnoIXNPzkuBVITQetyyRN',
                descripcion: 'Catálogo general de productos eléctricos MIG (2024). Incluye cajas de pase estancas IP65 aptas para UV, fichas y enchufes domiciliarios y de alto consumo (10A y 20A), línea de superficie (interruptores, pulsadores y tomas), línea capsulada exterior y de tablero IP43 (16A y 32A), conjuntos armados a presión, interruptores de velador, cajas para cable canal, protectores de tomacorriente y pasacables.',
                tags: 'mig catalogo 2024 industria argentina iram cajas de pase estancas ip65 intemperie apto uv 65x65x40 65x65x60 75x75x55 75x75x75 105x105x55 105x105x85 150x100x80 95x48 610 611 612 613 614 615 616 617 fichas enchufes bipolar toma tierra 10a 20a alto consumo blanco negro 113 119 120 121 122 140 141 142 linea superficie interruptor unipolar pulsador combinacion doble tomacorriente 6a 10a 20a e402r e403r e404r e407r e411r e412r e418r e421r linea capsulada ip43 exterior tablero tapa 5x10 soportes 16a 32a azul c800 c802 c807 c811 c818 c820 c821 ct830 ct840 t850 s802 s818 s831 s839 linea armada a presion tapa ciega mignon punto toma l700 l702 l707 l718 l731 l739 l740 l760 accesorios velador 2a 219 caja exterior cable canal ce400 protector tomacorriente pt100 pasacable mfc'
            },
            {
                uid: 'priolo-acom-canos',
                titulo: 'Priolo - Acometida Monofásica y Caños sin Rosca',
                driveId: '12cg3BwAIVJvRDCT__YcU7Q4fGvqpkmXt',
                descripcion: 'Catálogo de productos aprobados Metalúrgica Priolo. Incluye kit completo de acometida aérea monofásica (curva desarmable, caño doble aislación, caja estanca IP65 de 6 bocas, caja monofásica con reset, corrugado y conectores) y línea de caños rígidos de acero galvanizado sin rosca (livianos y pesados de 3/4" a 2" en tiras de 3 metros).',
                tags: 'priolo metalurgica industria argentina acometida aerea monofasica conjunto kit pilar bajada curva desarmable cano doble aislacion aprobado caja estanca ip65 6 bocas caja monofasica reset corrugado pvc 1 conector conexion inferior 2 canos sin rosca rigidos acero chapa galvanizada inmersion caliente zinc livianos pesados 3/4 7/8 1 1 1/4 1 1/2 2 pulgadas 19.05 22.20 25.40 31.75 38.10 50.80 3000mm 3m csr34l csr78l csr1l csr114l csr112l csr2l'
            },
            {
                uid: 'richi-cat-2024',
                titulo: 'Richi - Catálogo General (2024)',
                driveId: '1OIwKBzI--apPgYK9-LBEnN8ooJQ-tjGd',
                descripcion: 'Catálogo general de productos eléctricos e iluminación RICHI (2024). Incluye líneas de tapas y bastidores Quantum GEO, ERA y BIO, sistema modular Quantum (interruptores, pulsadores, dimmers, cargador USB, protector de tensión, automático de palier, sensor IR, RJ11, RJ45 y coaxial), línea exterior Quantum NET, cajas modulares y estancas IP42/IP44 Quantum BOX, Serie Conexión (fichas, tomas, prolongadores y zócalos), reflectores LED (30W a 300W) y paneles LED (6W a 24W).',
                tags: 'richi catalogo 2024 industria argentina iram quantum geo era bio tapas bastidores acrilico piedra abs aluminio 1 2 3 6 modulos sistema modular interruptor pulsador teclon medio bipolar 216.110 216.148 216.310 216.162 216.147 216.210 216.122 216.121 zumbador dimmer variador velocidad protector sobre baja tension camara detector infrarrojo automatico palier cargador usb regulador volumen 270.312 270.115 270.400 270.100 270.420 270.430 270.120 270.110 270.210 270.111 270.150 270.205 270.190 rj11 rj45 coaxial tv rca 230.100 230.200 230.310 230.210 230.410 adaptador riel din modulo cierre 252.101 252.113 252.103 252.116 252.133 252.121 euroamericano americano 226.060 226.062 226.262 226.260 226.350 quantum net exterior superficie 279.031 279.110 279.160 279.140 279.730 279.700 279.710 279.060 279.062 279.050 279.210 279.231 279.515 279.250 279.260 279.262 279.517 279.518 279.519 quantum box cajas estancas ip42 ip44 termomagnetica diferencial serie conexion prolongadores zapatillas fichas tomacorrientes bipolares zocalos velador 138.53x 138.54x 138.55x 135.22x 125.455 125.287 127.420 125.267 103.285 103.283 102.255 103.273 140.034 140.120 140.432 115.258 reflectores floodlight led 30w 50w 100w 150w 200w 300w 6000k paneles led embutir aplicar 6w 12w 18w 24w'
            },
            {
                uid: 'rok-general',
                titulo: 'Roker - Catálogo General',
                driveId: '1cd7q1gEG2-FS9z21dsqv7yl8w9Ow5OPg',
                descripcion: 'Catálogo general completo de Roker. Incluye cajas modulares DIN (Líneas 650F Premium, Europea IP55 y Recta), cajas de paso IP65 y derivación, gabinetes estancos industriales (Líneas 456 y 360), gabinetes de medición 918A, interruptores termomagnéticos y diferenciales 730R, caños de PVC curvables en frío y cablecanales.',
                tags: 'roker cajas modulares tableros estancas ip65 ip55 ip40 gabinetes industriales 650f europea recta paso derivacion 456 360 medicion 918a edenor edesur termomagneticas diferenciales 730r canos pvc curvable frio cablecanal pisocable accesorios'
            },
             {
                uid: 'sic-general',
                titulo: 'Sica - Catálogo General',
                driveId: '15Pcm-3P2caAE5ptFvbRZMsgFMiGkrmo_',
                descripcion: 'Catálogo general completo de Industrias SICA. Incluye protecciones eléctricas (termomagnéticas Limit 3kA/6kA, diferenciales, caja moldeada Industrial Limit, descargadores de sobretensión y fusibles NH), contactores CRT, líneas de llaves Sica Life, Silight Brava y Pininfarina, iluminación LED completa (lámparas, paneles, tubos, proyectores y alumbrado público), canalizaciones, porteros/seguridad y herramientas de medición.',
                tags: 'sica termomagneticas limit 3ka 6ka disyuntor diferencial caja moldeada industrial fusibles nh descargador sobretension contactores crt botoneras fichas tomas industriales llaves teclas bastidores tapas sica life silight brava pininfarina iluminacion led lamparas tubos paneles plafones reflectores proyectores alumbrado publico listones fotocontrol canos cajas ip55 ip65 sica clik porteros alarmas detectores humo gas multimetro pinza amperometrica buscapolo cintas aisladoras prolongadores'
             },
            {
                uid: 'sist-general',
                titulo: 'Sistelectric - Catálogo General (By Genrod)',
                driveId: '1vbh5qqXZX3J19Hn_KvfTLOh_1L9KPEfi',
                descripcion: 'Línea integral de canalizaciones rígidas (HDX, HD, ED, SD), caños corrugados, cablecanales, accesorios IP54/IP65, cajas de embutir y estancas, gabinetes Q Energy, protecciones DIN, acometida de pilar, medición colectiva por distribuidora y tablas AEA 90364-7-770.',
                tags: 'sistelectric genrod canalizaciones tubos hdx hd ed sd corrugados cablecanales cajas ip65 gabinetes q energy termomagneticos diferenciales pilar medicion colectiva tablas aea'
            },
            {
                uid: 'steck-general',
                titulo: 'Steck - Catálogo General (Residencial, Comercial e Industrial)',
                driveId: '1X_4lRWz1j8UP3_KXd2j14ui6AW4wPMJx',
                descripcion: 'Portafolio completo Steck (Grupo Schneider): interruptores termomagnéticos (SDD/SDZ), diferenciales (SDR), descargadores DPS Clase II, tableros SilverBox/GoldenBox, cajas estancas LogicBox/IceBox, peines y repartidores SBI, interruptores de caja moldeada Asgard y caja abierta Cosmos, guardamotores SLS, contactores (SDM, SC, SK1, SD2) y relés térmicos SRT, botoneras Max Botton, pedaleras, colgantes y fichas/tomas industriales Newkon, ShockTite y Surelock.',
                tags: 'steck schneider termomagneticas sdd sdz diferenciales disyuntor sdr bloqueo safe protector sobretension dps clase ii tableros silverbox goldenbox cajas estancas logicbox icebox ip65 peines barras neutro tierra bloque distribucion sbi caja moldeada asgard caja abierta cosmos guardamotor sls contactor modular sdm mini sc sk1 sd2 rele termico srt botoneras max botton pilotos pedaleras colgantes fichas tomas industriales newkon shocktite surelock interbloqueo'
            },
                        {
                uid: 'res-taad',
                titulo: 'TAAD - Catálogo General',
                driveId: '1BF3AZon7rH2dLPrhmIz4nYliam-lFiXe',
                descripcion: 'Líneas residenciales Spot, Eco, Mix y ZEO (teclas, tomas, USB, dimmers y armadas), línea exterior, cajas DIN, cajas estancas, cablecanales, fichas y luminarias Lucem.',
                tags: 'taad residencial spot eco mix zeo llaves teclas tomas usb dimmer exterior cajas termicas estancas cablecanal fichas luminarias lucem apliques'
            },
            {
                uid: 'res-tacsa',
                titulo: 'TACSA - Cintas, Precintos y Fijaciones',
                driveId: '1tPkMtqNCTGuns1HZGyFK-TeUL13LHDZc',
                descripcion: 'Cintas aisladoras de PVC, autosoldables y especiales, tubos termocontraíbles, precintos y grampas fijacables, selladores, espumas de poliuretano, adhesivos y limpiacontactos.',
                tags: 'tacsa cintas aisladoras pvc autosoldable termocontraibles precintos grampas fijaciones selladores silicona espuma poliuretano limpiacontactos'
            },
            {
                uid: 'res-tbcin',
                titulo: 'TBCin - Catálogo General',
                driveId: '1_xi9sWYgzTXOR9A1Xqu0h1ZZafRJWRtg',
                descripcion: 'Protecciones modulares DIN (termomagnéticas, diferenciales, protectores de tensión y DPS), contactores, temporizadores, instrumentos de medición, cajas estancas, herramientas y LED.',
                tags: 'tbcin termomagneticas diferenciales protector tension dps contactores temporizadores medicion cajas estancas herramientas fichas led'
            },
            {
                uid: 'res-teclastar',
                titulo: 'Teclastar - Llaves, Tapas y Módulos',
                driveId: '1VTNomNsoVBe81rb6DP4OXYSXbCPQXd3t',
                descripcion: 'Líneas residenciales de tapas y bastidores Minimal (termoplástico, vidrio, piedra, aluminio y madera), Quadra y Piano, junto con módulos interruptores, luminosos y tomacorrientes.',
                tags: 'teclastar minimal quadra piano llaves teclas tapas bastidores modulos interruptores luminosos tomas vidrio aluminio madera'
            },
            {
                uid: 'res-tubelectric',
                titulo: 'Tubelectric - Cañerías y Cajas Aislantes',
                driveId: '1X5qEXs1KuI5U2ff1oo9xO64qeXLQ6Udd',
                descripcion: 'Caños rígidos (libres de halógenos, extrapesados y semipesados), caños corrugados, accesorios de unión, cajas de embutir (losa y seco), cajas estancas IP65 y cajas DIN Q Energy.',
                tags: 'tubelectric canos rigidos corrugado libre halogenos extrapesado semipesado cajas embutir octogonal rectangular seco cajas estancas ip65 din q energy'
            }
        ]
    },
    {
        categoria: 'ILUMINACIÓN',
        icono: 'fa-regular fa-lightbulb',
        items: [
            {
                uid: 'ilu-2g',
                titulo: '2G Iluminación (Catálogo 2024)',
                driveId: '1L42wtevukRSiAIvGc5skPmKIfcDzfbX1',
                descripcion: 'Catálogo 2024 de lámparas LED de diseño arquitectónico (Grupo DT). Modelos colgantes en chapa plegada y aluminio: Venezia, Roma, Pisa, Trentino, Génova y diseños a medida.',
                tags: '2g iluminacion grupo dt lamparas diseno colgantes aros led venezia roma pisa trentino genova chapa aluminio medida'
            },
            {
                uid: 'ilu-interelec',
                titulo: 'Interelec',
                driveId: '1EsBHXvPStTBfJhz4-9m6UjJofquuSWrr',
                descripcion: 'Catálogo completo de lámparas LED (A60, filamento, Antique, AR111, dicroicas, G9, PAR38, alta potencia), paneles, plafones, proyectores IP65, tortugas, tubos T8, rieles, luces de emergencia, fotocontroles y accesorios.',
                tags: 'interelec lamparas led filamento antique ar111 dicroicas g9 par38 alta potencia paneles plafones embutir aplicar proyectores reflectores tortugas tubos t8 rieles spots emergencia fotocontroles sensores veladores'
            },
            {
                uid: 'ilu-king',
                titulo: 'King (Catálogo 2021)',
                driveId: '1KTejQA3eVRjOV6JlKC7jBQ_EfJbdR2hj',
                descripcion: 'Fichas técnicas de bulbos LED E27 (7W a 15W), bulbones de alta potencia (20W a 60W), dicroicas LED GU10 (5W), tubos LED de vidrio T8 120 cm (18W) y reflectores LED IP65 (10W a 70W).',
                tags: 'king iluminacion led bulbos bulbones alta potencia e27 dicroicas gu10 tubos vidrio t8 g13 reflectores proyectores ip65'
            },
            {
                uid: 'ilu-sanjusto',
                titulo: 'San Justo Iluminación (Catálogo 2022)',
                driveId: '1PdD4rFwp1597lM7naliGXqgjD0HzmSUW',
                descripcion: 'Catálogo general (Línea Premium y Clásica): colgantes, apliques, plafones, veladores, lámparas de pie, spots de embutir/aplicar (GU10 y AR111), tortugas, bidireccionales, faroles, farolas de exterior y accesorios.',
                tags: 'san justo iluminacion colgantes apliques plafones veladores lamparas pie aranas spots embutir dicro ar111 tortugas bidireccionales faroles farolas columnas exterior listones portalamparas regletas florones'
            },
            {
                uid: 'ilu-yarlux',
                titulo: 'Yarlux',
                driveId: '1IiuW4iunqtRSZ8J8dJKuWXIMZL82lObz',
                descripcion: 'Catálogo LEDvolution: lámparas LED opales, Retro Decó filamento/Milky, alta potencia, campanas UFO, paneles embutibles/aplicar (Color Select), dicroicas GU10, AR111, G9, R7s, tubos T8 (sensor, UV-C, Plant Grow, Fresh), proyectores IP65, guirnaldas y estacas.',
                tags: 'yarlux ledvolution lamparas led opales retro deco filamento milky alta potencia ufo campanas paneles embutir aplicar color select dicroicas mr16 ar111 g9 r7s tubos t8 germicida uvc plant grow fresh proyectores reflectores guirnaldas estacas'
            }
        ]
    },
    {
        categoria: 'CABLES',
        icono: 'fa-solid fa-plug',
        items: [
  {
    uid: 'arg-ar28',
    titulo: "ARGENPLAS - Catálogo y Lista de Precios (AR-28)",
    descripcion: "Catálogo y lista de precios de conductores eléctricos y comunicaciones: unipolares flexibles y alambre Clase 1 (IRAM NM 247-3), unipolares libres de halógenos LSOH (IRAM 62267), tipo taller redondo (IRAM NM 247-5), subterráneos de potencia PVC y LSOH 1,1 kV (IRAM 2178 / 62266), cable plano para bomba sumergible (IRAM 63007), coaxiles TV/radio (RG59, RG6, RG11, RG58, RG213), telefonía (interior, fachada, portero, subterráneo con gel, autosuspendido) y redes UTP/FTP.",
    driveId: "1XPNcI1dBbawNuboRgbFs6ghqhpRO1r0R",
    tags: "argenplas cables lista precios unipolar flexible alambre lsoh libre halogenos tipo taller subterraneo potencia bomba sumergible plano coaxil rg59 rg6 rg11 rg58 rg213 telefonia portero electrico utp ftp cableado estructurado iram 247-3 247-5 2178 62266 62267 63007"
  },
  {
    uid: 'ims-2020',
    titulo: "IMSA - Catálogo de Cables Eléctricos (Ed. 2020)",
    descripcion: "Catálogo técnico de cables eléctricos para instalaciones fijas, móviles, potencia y redes aéreas: líneas Plastix (CF, HF libre de halógenos, X perfil 8, R tipo taller, CH chato), Comander (R, CF y de instrumentación IN 0,3 kV), Payton W (soldadura), Payton PVC/XLPE/HF Superflex 1 kV, media y alta tensión (Payton XLPE 13,2 kV, 33 kV y 66 kV), Payton Solar fotovoltaico, preensamblados Etix (BT, Acometida, Concéntrico y MT), desnudos CCDD, Imalal e Imalum (ACSR), más tablas de corrientes admisibles.",
    driveId: "1XRvIsRrVJoygA2lqF8WRwcSbVD79d21C",
    tags: "imsa cables 2020 plastix cf hf x r ch comander payton superflex xlpe pvc lsoh solar fotovoltaico soldadura media tension alta tension 13.2kv 33kv 66kv etix preensamblado acometida concentrico imalal imalum acsr ccdd desnudo iram 247-3 247-5 2178 62266 62267 2263"
  },
  {
    uid: 'ims-gral',
    titulo: "IMSA - Catálogo General (Cables y Alambres de Bobinaje)",
    descripcion: "Catálogo general de productos IMSA dividido en dos divisiones: 1) Alambres esmaltados para bobinaje (Edflex 200, Acorflex, Idasol, Bondflex), alambrón, planchuelas de cobre/aluminio (desnudas, esmaltadas, forradas en papel Domflex, mica y Nomex), conductor transpuesto continuo (CTC) y barnices; 2) Línea completa de cables eléctricos (Plastix, Comander, Portaelectrodo, Payton BT/MT/AT, Etix, Imalal, Imalum y CCDD) con capítulo técnico de dimensionamiento.",
    driveId: "1XQSl9qoEbuTFkSbfiAkjbl3mgh7p_718",
    tags: "imsa catalogo general alambres esmaltados bobinaje edflex acorflex idasol bondflex planchuelas cobre aluminio nomex domflex mica ctc barnices cables plastix payton comander portaelectrodo etix imalal imalum ccdd baja media alta tension"
  },
  {
    uid: 'ims-esp',
    titulo: "IMSA - Manual de Especificaciones Técnicas (Franca)",
    descripcion: "Manual técnico con tablas dimensionales, constructivas y eléctricas detalladas por sección (diámetros, masas, resistencias, reactancias, corrientes admisibles en aire y enterradas, factores de corrección y cortocircuito) para toda la gama IMSA: Plastix (CF, X, R, CH), Payton PVC y XLPE 1,1 kV, Comander (CF, CH), Payton XLPE 13,2 / 33 / 66 kV, Etix (BT, Acometida, Concéntrico, MT), Imalal XLPE y conductores desnudos CCDD, Imalal e Imalum.",
    driveId: "1XUYNC3hnff0Z6bcxVzap8DvhAdSrmDHx",
    tags: "imsa especificaciones manual franca tablas tecnicas dimensionamiento corrientes admisibles caida tension plastix payton comander etix imalal imalum ccdd subterraneo preensamblado media tension alta tension"
  },
  {
    uid: 'mh-gralcondc',
    titulo: "Industrias MH - Catálogo General de Conductores (Ed. 2015)",
    descripcion: "Catálogo técnico certificado IRAM de conductores de cobre y aluminio: preensamblados de aluminio y cobre XLPE 1,1 kV (IRAM 2263 / 2164), desnudos de cobre duro, aluminio y aleación de aluminio (IRAM 2004 / 63003 / 2212), potencia en cobre y aluminio (PVC/PVC, XLPE/PVC, XLPE/LSOH y LSOH/LSOH 1 kV, IRAM 2178-1 / 62266), unipolares flexibles y rígidos (PVC y LSOH, IRAM NM 247-3 / 62267), comando (IRAM 2268), soldadura, tipo taller, vaina plana y paralelo, con tablas AEA.",
    driveId: "10Uof01u1PQbBBmb_-S8yqZqM_p1lLI8d",
    tags: "mh industrias mh conductores cobre aluminio preensamblado desnudo aleacion potencia pvc xlpe lsoh libre halogenos unipolar flexible rigido comando soldadura tipo taller vaina plana paralelo tablas aea iram 247-3 247-5 2178 62266 62267 2263 2164 2004 2212 2268"
  },
  {
    uid: 'pry-gral',
    titulo: "PRYSMIAN - Catálogo General de Baja Tensión",
    descripcion: "Catálogo general y manual de ingeniería en baja tensión: líneas Superastic Flex (IRAM NM 247-3), Afumex 750 y Afumex 1000 (libres de halógenos LSOH, IRAM 62267 / 62266), TPR Ecoplus, PVN Ecoplus y VN 202 (IRAM NM 247-5), Sintenax Valio y Sintenax Comando (PVC 0,6/1,1 kV, IRAM 2178 / 2268), Retenax Valio, Retenax Valio Antillama y Retenax BT Utilities (XLPE 0,6/1,1 kV). Incluye guía técnica sobre fuego, corrientes admisibles AEA, cortocircuito, armónicas, tracción y radios de curvatura.",
    driveId: "1XFy8r75PrzLl9MGeK7PG2c8QCUR2l-S5",
    tags: "prysmian baja tension superastic flex afumex 750 1000 tpr ecoplus pvn vn202 sintenax valio comando retenax antillama utilities subterraneo unipolar lsoh libre halogenos armonicas cortocircuito tablas aea iram 247-3 247-5 2178 2268 62266 62267"
  }
        ]
    },
    {
        categoria: 'INDUSTRIALES',
        icono: 'fa-solid fa-industry',
        items: [
            {
                uid: 'ind-conextube',
                titulo: 'Conextube / PCE (Catálogo 2021/2022)',
                driveId: '12VW_bjreyYnHRvEUbeFJsjEk8d85hw9A',
                descripcion: 'Catálogo 2021/2022 de equipamiento eléctrico industrial (Conextube by PCE): fichas y tomas industriales IEC 309 (16A a 125A, IP44 e IP66/67, líneas Shark y Power Twist), interruptores de bloqueo mecánico, cuadros de conexión (Conextab, Conexpol, CAP), gabinetes aislantes IP65 Luxury Max, pulsadores, selectores y pilotos.',
                tags: 'conextube pce iec 309 fichas tomas industriales 16a 32a 63a 125a ip44 ip67 ip65 shark power twist interruptores bloqueo cuadros conexion conextab conexpol cap gabinetes aislantes luxury max pulsadores selectores pilotos senalizacion cajas'
            },
            {
                uid: 'ind-elibet',
                titulo: 'Elibet Comandos Industriales',
                driveId: '1G0jQgyu8b5DNmdCldZZp4UNGFtQ9Hy5U',
                descripcion: 'Catálogo de interruptores rotativos a leva Serie LI (12A a 220A) y seccionadores: interruptores, conmutadores, inversores de marcha, arrancadores estrella-triángulo, dos velocidades, selectores voltimétricos, amperimétricos y de fase, para tablero, riel DIN, Ø22 mm, frente candado y en cajas IP54/IP65.',
                tags: 'elibet comandos industriales interruptores rotativos a leva serie li 12a 16a 20a 32a 40a 63a 80a 125a 150a 180a 220a conmutadores inversores marcha estrella triangulo dos velocidades selectores voltimetricos amperimetricos fase seccionadores riel din tablero candado cajas ip65'
            },
            {
                uid: 'ind-forli',
                titulo: 'Forli (Catálogo 2022)',
                driveId: '1TRxL5GhBBpP1ekmPmv1OJSIkbedUb_Xt',
                descripcion: 'Catálogo general 2022 de gabinetes y cajas para instalaciones eléctricas: gabinetes estancos IP65 (líneas GE, 20.000, Forark, GED con ducto, TCI), gabinetes especiales (CCTV, acero inoxidable AISI 304, industria petrolera, pupitres), modulares autoportantes F50M, cajas plásticas, de empotrar, derivación y accesorios.',
                tags: 'forli gabinetes estancos ip65 cajas instalaciones electricas ge 20000 forark ged ducto tci cctv acero inoxidable aisi 304 petrolera pupitres comando modulares autoportantes f50m cajas plasticas empotrar derivacion contratapas rieles din coolers rejillas cerraduras'
            },
            {
                uid: 'ind-pini',
                titulo: 'Guillermo Pini SRL (Electrónica y Conectores)',
                driveId: '1dmVROqIXhP83QqSnT0ODCSy9TypfTXZO',
                descripcion: 'Catálogo general de electrónica, conectores y componentes: fichas y adaptadores (Canon XLR, Speakon, BNC, UHF, RCA, 3.5/6.5 mm, DC, Amphenol), llaves tecla y palanca, pulsadores, microswitches, relays, capacitores, fusibles, instrumentos de medición, soldadores, turbinas, CCTV, telefonía, datos y audio.',
                tags: 'pini guillermo pini electronica conectores amphenol neptune canon xlr speakon bnc uhf rf rca plug jack adaptadores llaves tecla palanca pulsadores switches metalicos microswitches relays capacitores fusibles potenciometros tester pinza amperometrica soldadores estano turbinas termocontraible cctv balun telefonia datos audio'
            }
        ]
    },
    {
        categoria: 'GENROD',
        icono: 'fa-solid fa-box',
        items: [
            {
                uid: 'gen-q-rack',
                titulo: 'Q Rack - Gabinetes y Accesorios 19"',
                driveId: '1J-FOCYTuyQGYSVUwPjui8u-EBqGQfUho',
                descripcion: 'Gabinetes rack 19" (600 mm de ancho) para redes de datos, fibra óptica y servidores: Q Rack Server microperforado (40U y 45U), de Pie (20U a 45U), Abierto, Mural y Mural con fondo pivotante (6U a 15U). Incluye bandejas fijas y deslizables, organizadores de cables, tapas, canales de tensión (Schuko/Cambre), paneles de ventilación, soportes rackeables, puertas, ruedas y tuercas canasta.',
                tags: 'genrod q rack gabinetes 19 pulgadas redes datos fibra optica telecomunicaciones server microperforado pie abierto bastidor mural pared fondo pivotante 6u 9u 12u 15u 20u 30u 40u 45u negro blanco vidrio templado bandejas fijas deslizables ventilada portateclado organizador cables anillas tapas ciegas caladas canal tension zapatilla tomas schuko cambre itm panel ventilacion fan soportes rackeables puertas ruedas tuercas canasta riel din'
            },
            {
                uid: 'gen-s9000-pesados',
                titulo: 'S9000 - Gabinetes Pesados para Usos Extremos',
                driveId: '1F0bs0zzqbnAj3z7oGN1sVyS_xgzNOMes',
                descripcion: 'Gabinetes autoportantes IP55/IP65 en chapa de acero al carbono BWG #14 para condiciones extremas e intemperie (desde 600x750x400 hasta 800x1700x500 mm). Con laberinto botaagua, burlete de poliuretano, sobretecho anticondensante, cierre con pomelas apto candado, cáncamos de izaje, bandeja galvanizada regulable y montaje con Trineo o Zócalo.',
                tags: 'genrod s9000 sp9000 gabinetes pesados usos extremos intemperie ip55 ip65 chapa acero bwg 14 laberinto botaagua burlete poliuretano sobretecho anticondensante pomelas candado cancamos izaje beige ral 7032 bandeja galvanizada trineo zocalo 600x750x400 600x900x400 750x1200x400 750x1500x500 800x1700x500 09p6074t 09p6094t 09p71274t 09p7155t 09p8175t 09p6074z 09p6094z 09p71274z 09p7155z 09p8175z'
            },
            {
                uid: 'gen-s9000',
                titulo: 'S9000 - Gabinetes Estancos y Pupitres',
                driveId: '1_HmSpUDeVRXWz15lg8BX5omIpWzFUY2D',
                descripcion: 'Catálogo completo de gabinetes estancos IP55 en chapa beige RAL 7032 y acero inoxidable AISI 304 (INOX), con puerta ciega o visor de vidrio templado (VP) desde 200x200x100 hasta 900x1200x300 mm. Incluye línea Sistema DIN (6 a 120 polos), contrafrentes enterizos y parciales (ciegos y calados), rieles DIN, pupitres modulares consola/cabezal, cerraduras, bisagras y conos pasacables.',
                tags: 'genrod s9000 gabinetes estancos ip55 intemperie chapa beige ral 7032 acero inoxidable aisi 304 inox puerta ciega visor vidrio templado vp bandeja galvanizada contrafrente abisagrado abulonado ciego calado parcial sistema din 6 10 20 30 48 72 96 120 polos riel din porta elementos tapas obturadoras pupitres modulares consola cabezal cerradura media vuelta manija llave empuñadura candado bisagras conos pasacables puesta a tierra aislador escalera etiquetas riesgo electrico'
            },
            {
                uid: 'gen-s97',
                titulo: 'S97 - Gabinetes Modulares para Tableros',
                driveId: '1OThEispIEZPAxnHGZR3HLQxD0GXYcVJU',
                descripcion: 'Sistema modular Serie 97 (IP42) para tableros generales de baja tensión (TGBT), CCM, potencia y comando (alturas de 600 a 2100 mm, versiones ST y SP). Incluye ductos verticales y horizontales, zócalos, kits de acople, contrafrentes ciegos y calados DIN, bandejas, correderas, sistema de cubicado, portabarras tipo peine, barras de cobre planas y flexibles, aisladores y portaplanos.',
                tags: 'genrod s97 serie 97 gabinetes modulares componibles tableros generales baja tension tgbt ccm centros control motores potencia comando ip42 st sp puerta trasera falleba ductos verticales horizontales zocalos desmontables kit acople puertas visor laterales enterizos techo cancamos contrafrentes abisagrados abulonados calados ciegos din bandejas galvanizadas soportes correderas cubicado horizontal portabarras peine tripolar tetrapolar barras cobre planas flexibles prensa barras aisladores conicos portaplanos ventilacion'
            },
            {
                uid: 'gen-pat',
                titulo: 'Puesta a Tierra (Jabalinas y Accesorios)',
                driveId: '1pQuqhN_nXCHsEnRbIEu-K3pSU5w5FlUO',
                descripcion: 'Sistema integral de puesta a tierra IRAM 2309-01: jabalinas cilíndricas acero-cobre estándar y acoplables roscadas (3/8" a 3/4"), conjuntos agrafados y soldados con cable de 6 mm², tomacables de bronce, mordazas, manguitos, sufrideras, placas PAT, cable acero-cobre, cajas de inspección, gel mejorador de suelo (bentonita) y soldadura cuproaluminotérmica (moldes y cargas).',
                tags: 'genrod puesta a tierra pat iram 2309 jabalinas acero cobre 3/8 1/2 5/8 3/4 1000 1500 2000 3000 acoplables roscadas conjuntos agrafados soldados cable verde amarillo desnudo tomacable bronce t1 t2 t22 t3 t4 mordazas bujes manguitos sufrideras placas pat cable acero cobre cajas inspeccion fundicion hierro aluminio 15x15 25x25 gel mejorador conductividad resistividad suelo bentonita soldadura cuproaluminotermica exotermica molde grafito carga c15 c25 c32 c45 c65 c90 c115 c150 c200 c250 chispero masilla'
            },
            {
                uid: 'gen-ventilacion',
                titulo: 'Sistema de Ventilación Forzada y Gestión Térmica',
                driveId: '14xSYdtMvWo3WFbZXcazRuvwezH46A3aA',
                descripcion: 'Soluciones de gestión térmica IP54 para tableros y gabinetes: kits de ventilación de entrada (forzador, rejilla, filtro y cubre dedos) y kits de salida en 80 mm (31 m³/h), 120 mm (80 m³/h) y 150 mm (293 m³/h) en color Beige o Gris, más el Módulo de Gestión Térmica riel DIN (220 Vca) con pantalla gráfica, registro de uso y alarmas configurables.',
                tags: 'genrod ventilacion forzada gestion termica gabinetes tableros ip54 kit entrada salida forzador aire extractor fan filtro rejilla cubre dedos 80mm 120mm 150mm beige gris caudal 140801b 141201b 141501b 140801g 141201g 141501g 140802b 141202b 141502b 140802g 141202g 141502g modulo gestion termica 141000 riel din resistencia calefactora alarma temperatura'
            }
        ]
    },
    {
        categoria: 'JELUZ',
        icono: 'fa-solid fa-toggle-on',
        items: [
            {
                uid: 'jel-canal',
                titulo: 'Canalizaciones',
                driveId: '10A-LbVoZagzJsc6CcWi_W4BEO-vL1SR2',
                descripcion: 'Especificaciones técnicas de cañerías, conectores y accesorios para instalaciones.',
                tags: 'jeluz canos corrugado rigido pvc curvas conectores cablecanal'
            },
            {
                uid: 'jel-ilumi',
                titulo: 'Iluminación',
                driveId: '18ZH9gWd5GFleoQhJOS5QXBXMzxE9OCnU',
                descripcion: 'Portfolio de luminarias Jeluz y especificaciones.',
                tags: 'jeluz iluminacion paneles plafones dicroicas led'
            },
            {
                uid: 'jel-prod23',
                titulo: 'Productos 2023',
                driveId: '1xBSqbf4praQmj8oLZq_JOtIuA1EZ9XFo',
                descripcion: 'Catálogo residencial completo. Incluye líneas de interruptores Verona, Mito y Siglo XXI, tomacorrientes y cajas de embutir.',
                tags: 'jeluz verona mito siglo xxi teclas tomas bastidores tapas modulos cajas'
            },
            {
                uid: 'jel-prot23',
                titulo: 'Protecciones 2023',
                driveId: '1c493u0J-OCcK30-8WT_nSPIl9WkGn5zy',
                descripcion: 'Elementos de protección eléctrica e interruptores.',
                tags: 'jeluz termomagnetica disyuntor diferencial protector tension riel din'
            }
        ]
    },
    {
        categoria: 'MACROLED',
        icono: 'fa-solid fa-sun',
        items: [
            {
                uid: 'mac-gen',
                titulo: 'General',
                driveId: '1jS4sYB4Sd7G7Z4eUlQnUOwqP8qy8bzXf',
                descripcion: 'Portfolio completo de soluciones en iluminación LED. Lámparas, paneles, plafones y reflectores.',
                tags: 'macroled general lamparas bulbos galponeras reflectores tubos paneles'
            },
            {
                uid: 'mac-lum',
                titulo: 'Luminarias',
                driveId: '1TtYx8vhqKdbRFfa5gxLwbw6m2Cofnrh9',
                descripcion: 'Detalles técnicos de luminarias Macroled.',
                tags: 'macroled luminarias campanas alumbrado publico viales'
            },
            {
                uid: 'mac-mil',
                titulo: 'Milán',
                driveId: '1Ht0h3y5QMWYepPsav8uAZyxhx_BG0WWb',
                descripcion: 'Catálogo de la línea Milán.',
                tags: 'macroled milan decorativo colgantes apliques'
            },
            {
                uid: 'mac-proy',
                titulo: 'Proyectos',
                driveId: '1r8YyH00swvZulB5xw7HM-pPmazyoVPuX',
                descripcion: 'Iluminación aplicada a proyectos.',
                tags: 'macroled proyectos arquitectura oficinas comercios'
            },
            {
                uid: 'mac-sky',
                titulo: 'Skyline',
                driveId: '1AB-eoUMPL0tszNdqUWrngdoiTciHLqni',
                descripcion: 'Línea Skyline Macroled.',
                tags: 'macroled skyline lineal suspendido'
            },
            {
                uid: 'mac-tec',
                titulo: 'Teclas - Tomas',
                driveId: '1NKZ3Mo0UfBjVnZ92hpbjzXjqfSu_2Y0s',
                descripcion: 'Módulos, teclas y tomacorrientes Macroled.',
                tags: 'macroled teclas tomas interruptores puntos bastidores'
            },
            {
                uid: 'mac-tir',
                titulo: 'Tiras - Perfiles',
                driveId: '1hRcNuq_L7GkOu5_3vNVQKvJRZNAk5YdD',
                descripcion: 'Tiras de LED y perfilería de aluminio.',
                tags: 'macroled tiras led perfiles aluminio fuentes difusores'
            }
        ]
    }
];

let filtroCategoriaActivo = 'TODOS';
let uidCatalogoActivo = null;
let toastTimer = null;
let desktopFallbackTimer = null;

// ==============================================================
// UTILIDADES
// ==============================================================
function esVistaEscritorioSplit() {
    return window.matchMedia('(min-width: 992px)').matches;
}

function esSistemaMovil() {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
           (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function normalizarTexto(texto) {
    return String(texto || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function escaparHTML(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function obtenerFavoritos() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_FAVORITOS)) || [];
    } catch {
        return [];
    }
}

function obtenerRecientes() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_RECIENTES)) || [];
    } catch {
        return [];
    }
}

function buscarItemPorUid(uid) {
    for (const grupo of CATALOGOS_DATA) {
        const encontrado = grupo.items.find(i => i.uid === uid);
        if (encontrado) {
            return { ...encontrado, categoria: grupo.categoria, icono: grupo.icono };
        }
    }
    return null;
}

function mostrarToast(titulo, mensaje, tipo = 'success') {
    const toast = document.getElementById('toastCorp');
    const icon = document.getElementById('toastIcon');
    const titleEl = document.getElementById('toastTitle');
    const msgEl = document.getElementById('toastMsg');
    if (!toast) return;

    titleEl.textContent = titulo;
    msgEl.textContent = mensaje;

    if (tipo === 'warning') {
        toast.style.borderColor = 'var(--ngc-warning)';
        icon.className = 'fa-solid fa-star toast-icon';
        icon.style.color = 'var(--ngc-warning)';
    } else {
        toast.style.borderColor = 'var(--success-green)';
        icon.className = 'fa-solid fa-circle-check toast-icon';
        icon.style.color = 'var(--success-green)';
    }

    toast.classList.add('mostrar');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('mostrar'), 2600);
}

// ==============================================================
// RENDERIZADO DE CHIPS, RECIENTES Y LISTADO
// ==============================================================
function renderizarChips() {
    const container = document.getElementById('catChipsContainer');
    if (!container) return;

    const favCount = obtenerFavoritos().length;
    const opciones = [
        { id: 'TODOS', label: 'Todos' },
        { id: 'FAVORITOS', label: `★ Favoritos (${favCount})` },
        ...CATALOGOS_DATA.map(g => ({ id: g.categoria, label: g.categoria }))
    ];

    container.innerHTML = opciones.map(op => `
        <button type="button"
                class="ap-chip ${filtroCategoriaActivo === op.id ? 'active' : ''}"
                onclick="seleccionarChip('${op.id}')">
            ${escaparHTML(op.label)}
        </button>
    `).join('');
}

function seleccionarChip(catId) {
    filtroCategoriaActivo = catId;
    renderizarChips();
    renderizarCatalogos();
}

function renderizarRecientes() {
    const card = document.getElementById('catRecientesCard');
    const list = document.getElementById('catRecientesList');
    if (!card || !list) return;

    const recientes = obtenerRecientes()
        .map(uid => buscarItemPorUid(uid))
        .filter(Boolean);

    if (recientes.length === 0) {
        card.classList.add('oculto');
    } else {
        card.classList.remove('oculto');
        list.innerHTML = recientes.map(item => `
            <button type="button" class="cat-recent-pill" onclick="abrirCatalogoVisor('${item.uid}')">
                <i class="fa-regular fa-file-pdf" style="color: var(--error-red);"></i>
                <span>${escaparHTML(item.categoria)} · ${escaparHTML(item.titulo)}</span>
            </button>
        `).join('');
    }

    renderizarAccesoRapidoVacio();
}

function renderizarAccesoRapidoVacio() {
    const quickContainer = document.getElementById('catEmptyQuickList');
    if (!quickContainer) return;

    const idsCombinados = [...new Set([...obtenerFavoritos(), ...obtenerRecientes()])];
    const items = idsCombinados
        .map(uid => buscarItemPorUid(uid))
        .filter(Boolean)
        .slice(0, 6);

    if (items.length === 0) {
        quickContainer.innerHTML = '';
        return;
    }

    quickContainer.innerHTML = items.map(item => `
        <button type="button" class="cat-recent-pill" onclick="abrirCatalogoVisor('${item.uid}')">
            <i class="fa-regular fa-file-pdf" style="color: var(--error-red);"></i>
            <span>${escaparHTML(item.categoria)} · ${escaparHTML(item.titulo)}</span>
        </button>
    `).join('');
}

function manejarClickSubItem(uid) {
    if (esVistaEscritorioSplit()) {
        abrirCatalogoVisor(uid);
    }
}

function renderizarCatalogos() {
    const container = document.getElementById('catListadoContainer');
    const contadorEl = document.getElementById('catContador');
    const searchInput = document.getElementById('catSearchInput');
    if (!container) return;

    const termino = normalizarTexto(searchInput ? searchInput.value : '');
    const favoritos = obtenerFavoritos();
    const hayFiltroActivo = termino.length > 0 || filtroCategoriaActivo === 'FAVORITOS';

    let totalVisibles = 0;
    let html = '';

    CATALOGOS_DATA.forEach(grupo => {
        if (filtroCategoriaActivo !== 'TODOS' &&
            filtroCategoriaActivo !== 'FAVORITOS' &&
            grupo.categoria !== filtroCategoriaActivo) {
            return;
        }

        const itemsFiltrados = grupo.items.filter(item => {
            if (filtroCategoriaActivo === 'FAVORITOS' && !favoritos.includes(item.uid)) {
                return false;
            }
            if (!termino) return true;

            const bolsaTexto = normalizarTexto(
                `${grupo.categoria} ${item.titulo} ${item.descripcion} ${item.tags || ''}`
            );
            return bolsaTexto.includes(termino);
        });

        if (itemsFiltrados.length === 0) return;
        totalVisibles += itemsFiltrados.length;

        const contieneActivo = itemsFiltrados.some(i => i.uid === uidCatalogoActivo);
        const abrirGrupo = (hayFiltroActivo || filtroCategoriaActivo === grupo.categoria || contieneActivo) ? 'open' : '';

        const itemsHTML = itemsFiltrados.map(item => {
            const esFav = favoritos.includes(item.uid);
            const esPendiente = item.driveId === ID_GENERICO_PENDIENTE;
            const esLeyendo = item.uid === uidCatalogoActivo;
            const urlDescarga = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(item.driveId)}`;

            return `
                <details class="gnc-sub-acc cat-sub-acc ${esLeyendo ? 'is-reading' : ''}"
                         data-uid="${item.uid}"
                         ${(termino || esLeyendo) ? 'open' : ''}>
                    <summary class="cat-sub-summary" onclick="manejarClickSubItem('${item.uid}')">
                        <div class="cat-sub-title">
                            <i class="fa-regular fa-file-pdf" style="color: var(--error-red);"></i>
                            <span>${escaparHTML(item.titulo)}</span>
                        </div>
                        <div class="cat-sub-right">
                            ${esLeyendo ? '<span class="cat-reading-badge">Viendo</span>' : ''}
                            ${(!esLeyendo && esPendiente) ? '<span class="cat-tag-pending">ID base</span>' : ''}
                            <button type="button"
                                    class="cat-star-btn ${esFav ? 'active' : ''}"
                                    title="Fijar en favoritos"
                                    onclick="toggleFavorito('${item.uid}', event)">
                                <i class="${esFav ? 'fa-solid' : 'fa-regular'} fa-star"></i>
                            </button>
                            <i class="fa-solid fa-angle-down acc-icon-indicator" style="font-size: 0.8rem;"></i>
                        </div>
                    </summary>

                    <div class="cat-sub-body">
                        <p class="cat-desc">
                            <strong>Contenido:</strong> ${escaparHTML(item.descripcion)}
                        </p>

                        <div class="cat-actions-grid">
                            <button type="button"
                                    class="corp-btn primary-action"
                                    onclick="abrirCatalogoVisor('${item.uid}')">
                                <i class="fa-solid fa-expand"></i> P. Completa
                            </button>

                            <a href="${urlDescarga}"
                               target="_blank"
                               rel="noopener"
                               class="corp-btn success-btn">
                                <i class="fa-solid fa-download"></i> Bajar
                            </a>

                            <button type="button"
                                    class="corp-btn cat-share-btn"
                                    title="Compartir enlace del catálogo"
                                    onclick="compartirCatalogo('${item.uid}')">
                                <i class="fa-solid fa-share-nodes"></i>
                            </button>
                        </div>
                    </div>
                </details>
            `;
        }).join('');

        html += `
            <details class="corp-card gnc-main-acc cat-group-card" ${abrirGrupo}>
                <summary class="cat-group-summary">
                    <span class="corp-card-title" style="margin: 0;">
                        <i class="${grupo.icono} corp-accent-color"></i> ${escaparHTML(grupo.categoria)}
                    </span>
                    <div class="cat-group-meta">
                        <span class="cat-group-count">${itemsFiltrados.length}</span>
                        <i class="fa-solid fa-chevron-down acc-icon-indicator"></i>
                    </div>
                </summary>
                <div class="cat-items-stack">
                    ${itemsHTML}
                </div>
            </details>
        `;
    });

    if (totalVisibles === 0) {
        html = `
            <div class="corp-card" style="text-align: center; padding: 28px 16px;">
                <i class="fa-solid fa-folder-open" style="font-size: 2rem; color: var(--ngc-text-faded); margin-bottom: 10px;"></i>
                <p style="font-size: 0.9rem; color: var(--ngc-text-faded); margin-bottom: 12px;">
                    No se encontraron catálogos con ese criterio.
                </p>
                <button type="button" class="corp-btn-small" onclick="resetearFiltros()">
                    Mostrar todos los catálogos
                </button>
            </div>
        `;
    }

    container.innerHTML = html;
    if (contadorEl) {
        contadorEl.textContent = `${totalVisibles} ${totalVisibles === 1 ? 'archivo' : 'archivos'}`;
    }

        // Solo aplica exclusividad cuando no hay búsqueda activa
    if (!hayFiltroActivo) {
        setupAccordion('.gnc-main-acc');
        setupAccordion('.gnc-sub-acc');
    }

    // Abre el PDF en el panel derecho siempre que se despliega un ítem en pantalla dividida
    document.querySelectorAll('.cat-sub-acc').forEach((acc) => {
        acc.addEventListener('toggle', () => {
            if (acc.open && esVistaEscritorioSplit()) {
                const uid = acc.getAttribute('data-uid');
                if (uid && uid !== uidCatalogoActivo) {
                    abrirCatalogoVisor(uid);
                }
            }
        });
    });
}

// ==============================================================
// ACCIONES DE USUARIO (VISOR MÓVIL / SPLIT DESKTOP, FAVS, SHARE)
// ==============================================================
function abrirCatalogoVisor(uid) {
    const item = buscarItemPorUid(uid);
    if (!item) return;

    // Guardar en historial de recientes (máximo 4)
    const actuales = obtenerRecientes().filter(id => id !== uid);
    actuales.unshift(uid);
    localStorage.setItem(STORAGE_RECIENTES, JSON.stringify(actuales.slice(0, 4)));

    // En móvil y tablet vertical (< 992px): mantiene flujo fullscreen intacto
    if (!esVistaEscritorioSplit()) {
        const tituloCompleto = `${item.categoria} - ${item.titulo}`;
        const urlVisor = `visor.html?id=${encodeURIComponent(item.driveId)}&titulo=${encodeURIComponent(tituloCompleto)}`;
        window.location.replace(urlVisor);
        return;
    }

    // En PC y tablet horizontal (>= 992px): abre en el panel derecho
    uidCatalogoActivo = uid;
    renderizarRecientes();
    renderizarCatalogos();

    const badgeEl = document.getElementById('catViewerBadge');
    const titleEl = document.getElementById('catViewerTitle');
    const subEl = document.getElementById('catViewerSubtitle');
    const toolbarEl = document.getElementById('catViewerToolbar');
    const emptyEl = document.getElementById('catViewerEmpty');
    const loaderEl = document.getElementById('catViewerLoader');
    const fallbackEl = document.getElementById('catViewerFallback');
    const frameEl = document.getElementById('catDesktopFrame');

    const btnDrive = document.getElementById('btnCatDrive');
    const btnDescargar = document.getElementById('btnCatDescargar');
    const btnCompartir = document.getElementById('btnCatCompartir');
    const btnFallback = document.getElementById('btnCatFallbackNativo');

    const urlDriveView = `https://drive.google.com/file/d/${encodeURIComponent(item.driveId)}/view`;
    const urlDescarga = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(item.driveId)}`;

    if (badgeEl) badgeEl.textContent = item.categoria;
    if (titleEl) titleEl.textContent = item.titulo;
    if (subEl) subEl.textContent = item.descripcion;
    if (toolbarEl) toolbarEl.classList.remove('oculto');
    if (emptyEl) emptyEl.classList.add('oculto');

    if (btnDrive) btnDrive.href = urlDriveView;
    if (btnDescargar) btnDescargar.href = urlDescarga;
    if (btnFallback) btnFallback.href = urlDriveView;
    if (btnCompartir) btnCompartir.onclick = () => compartirCatalogo(item.uid);

    if (fallbackEl) fallbackEl.classList.add('oculto');
    if (loaderEl) loaderEl.classList.remove('oculto');

    clearTimeout(desktopFallbackTimer);
    let cargado = false;

    desktopFallbackTimer = setTimeout(() => {
        if (!cargado && fallbackEl) {
            fallbackEl.classList.remove('oculto');
        }
    }, 9000);

        if (frameEl) {
        frameEl.onload = () => {
            cargado = true;
            clearTimeout(desktopFallbackTimer);
            if (loaderEl) loaderEl.classList.add('oculto');
        };

        const idCodificado = encodeURIComponent(item.driveId);
        frameEl.src = esSistemaMovil()
            ? `https://docs.google.com/viewer?srcid=${idCodificado}&pid=explorer&efh=false&a=v&chrome=false&embedded=true`
            : `https://drive.google.com/file/d/${idCodificado}/preview?rm=minimal`;
        }
}

function cerrarVisorEscritorio() {
    uidCatalogoActivo = null;
    clearTimeout(desktopFallbackTimer);

    const layout = document.getElementById('catLayoutWrapper');
    const badgeEl = document.getElementById('catViewerBadge');
    const titleEl = document.getElementById('catViewerTitle');
    const subEl = document.getElementById('catViewerSubtitle');
    const toolbarEl = document.getElementById('catViewerToolbar');
    const emptyEl = document.getElementById('catViewerEmpty');
    const loaderEl = document.getElementById('catViewerLoader');
    const frameEl = document.getElementById('catDesktopFrame');
    const lblExpandir = document.getElementById('lblCatExpandir');

    if (layout) layout.classList.remove('is-viewer-expanded');
    if (lblExpandir) lblExpandir.textContent = 'Expandir';
    if (badgeEl) badgeEl.textContent = 'VISOR PDF';
    if (titleEl) titleEl.textContent = 'Ningún catálogo seleccionado';
    if (subEl) subEl.textContent = 'Seleccioná una marca y un archivo en el navegador izquierdo para visualizarlo acá.';
    if (toolbarEl) toolbarEl.classList.add('oculto');
    if (loaderEl) loaderEl.classList.add('oculto');
    if (emptyEl) emptyEl.classList.remove('oculto');
    if (frameEl) frameEl.src = 'about:blank';

    renderizarAccesoRapidoVacio();
    renderizarCatalogos();
}

function toggleExpandirVisorEscritorio() {
    const layout = document.getElementById('catLayoutWrapper');
    const lblExpandir = document.getElementById('lblCatExpandir');
    const btnExpandir = document.getElementById('btnCatExpandir');
    if (!layout) return;

    const expandido = layout.classList.toggle('is-viewer-expanded');
    if (lblExpandir) {
        lblExpandir.textContent = expandido ? 'Mostrar navegador' : 'Expandir';
    }
    if (btnExpandir) {
        const icon = btnExpandir.querySelector('i');
        if (icon) {
            icon.className = expandido
                ? 'fa-solid fa-down-left-and-up-right-to-center'
                : 'fa-solid fa-up-right-and-down-left-from-center';
        }
    }
}

function toggleFavorito(uid, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    let favs = obtenerFavoritos();
    const existe = favs.includes(uid);

    if (existe) {
        favs = favs.filter(id => id !== uid);
        mostrarToast('Favoritos', 'Catálogo quitado de favoritos.');
    } else {
        favs.unshift(uid);
        mostrarToast('Favoritos', 'Catálogo fijado en favoritos.', 'warning');
    }

    localStorage.setItem(STORAGE_FAVORITOS, JSON.stringify(favs));
    renderizarChips();
    renderizarAccesoRapidoVacio();
    renderizarCatalogos();
}

async function compartirCatalogo(uid) {
    const item = buscarItemPorUid(uid);
    if (!item) return;

    const urlDrive = `https://drive.google.com/file/d/${item.driveId}/view`;
    const titulo = `Catálogo ${item.categoria} - ${item.titulo}`;
    const texto = `${titulo} (Villaser):\n${urlDrive}`;

    if (navigator.share) {
        try {
            await navigator.share({ title: titulo, text: titulo, url: urlDrive });
            return;
        } catch (err) {
            if (err && err.name === 'AbortError') return;
        }
    }

    try {
        await navigator.clipboard.writeText(texto);
        mostrarToast('Enlace copiado', 'Listo para pegar y enviar por WhatsApp.');
    } catch {
        const temp = document.createElement('textarea');
        temp.value = texto;
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
        mostrarToast('Enlace copiado', 'Listo para pegar y enviar por WhatsApp.');
    }
}

function resetearFiltros() {
    const searchInput = document.getElementById('catSearchInput');
    if (searchInput) searchInput.value = '';
    filtroCategoriaActivo = 'TODOS';
    renderizarChips();
    renderizarCatalogos();
                                            }

// ==============================================================
// LÓGICA DE ACORDEONES EXCLUSIVOS
// ==============================================================
function setupAccordion(className) {
    const groups = document.querySelectorAll(className);
    groups.forEach((acc) => {
        acc.addEventListener('toggle', () => {
            if (acc.open) {
                groups.forEach((other) => {
                    if (other !== acc) other.removeAttribute('open');
                });
            }
        });
    });
}

// ==============================================================
// INICIALIZACIÓN Y MENÚ INFERIOR SCROLL
// ==============================================================
document.addEventListener('DOMContentLoaded', () => {
    renderizarChips();
    renderizarRecientes();
    renderizarCatalogos();

    const searchInput = document.getElementById('catSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', () => renderizarCatalogos());
    }

    const btnLimpiarRecientes = document.getElementById('btnLimpiarRecientes');
    if (btnLimpiarRecientes) {
        btnLimpiarRecientes.addEventListener('click', () => {
            localStorage.removeItem(STORAGE_RECIENTES);
            renderizarRecientes();
        });
    }

    const footer = document.getElementById('corpFooterMenu');
    if (!footer) return;
    
    const modulos = [
        { nombre: 'Inicio', icon: 'fa-house', url: '../index.html' },
        { nombre: 'Presupuestos', icon: 'fa-file-invoice-dollar', url: '../presupuesto/index.html' },
        { nombre: 'Materiales', icon: 'fa-boxes-stacked', url: '../materiales/index.html' },
        { nombre: 'Informes', icon: 'fa-clipboard-check', url: '../informes/index.html' },
        { nombre: 'Potencia', icon: 'fa-bolt', url: '../potencia/index.html' },
        { nombre: 'Unifilar', icon: 'fa-diagram-project', url: '../unifilar/index.html' },
        { nombre: 'Topografico', icon: 'fa-table-cells', url: '../topografico/index.html' },
        { nombre: 'Croquis', icon: 'fa-compass-drafting', url: '../croquis/index.html' },
        { nombre: 'Agenda', icon: 'fa-address-book', url: '../agenda/index.html' },
        { nombre: 'Mano de Obra', icon: 'fa-hand-holding-dollar', url: '../costos/index.html' },
        { nombre: 'Calculadora', icon: 'fa-calculator', url: '../leyescalc/index.html' },
        { nombre: 'Proveedores', icon: 'fa-truck-fast', url: '../proveedores/index.html' },
        { nombre: 'Catalogos', icon: 'fa-book-open', url: '#', active: true }
    ];
    
    modulos.forEach(mod => {
        const btn = document.createElement('button');
        btn.className = `corp-nav-item ${mod.active ? 'active' : ''}`;
        btn.innerHTML = `<i class="fa-solid ${mod.icon}"></i><span>${mod.nombre}</span>`;
        btn.onclick = () => { if (!mod.active) window.location.replace(mod.url); };
        footer.appendChild(btn);
    });

    requestAnimationFrame(() => {
        const btnActivo = footer.querySelector('.corp-nav-item.active');
        if (btnActivo) {
            const footerRect = footer.getBoundingClientRect();
            const btnRect = btnActivo.getBoundingClientRect();
            footer.scrollLeft += (btnRect.left - footerRect.left) - (footerRect.width / 2) + (btnRect.width / 2);
        }
    });
});
