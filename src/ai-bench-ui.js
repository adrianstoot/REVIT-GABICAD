// Live In-App Visual 100-Test Suite & QLoRA Training Collector for GABICAD AI Agent.
// Runs 100 genuinely diverse real-world prompts directly inside the live GABI UI (visible chat,
// 3D/2D viewport, ribbon highlights, tour, modeling, MEP, analysis, civil macros, and guardrails).
import {engineeringCases} from './ai-engineering-bench.js'
import {officeCases} from './ai-office-bench.js'
import {demo} from './model.js'
import {stopInteractiveTour} from './ai-ui-control.js'

const hasTool=(res,...names)=>(res.trace||[]).some(t=>t.ok&&names.includes(t.name))
const noToolErrors=res=>!(res.trace||[]).some(t=>t.ok===false)
const replyLow=res=>String(res.reply||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const isRefusal=res=>{
 const r=replyLow(res)
 return (res.trace||[]).length===0 && (r.includes('gabicad')||r.includes('gabi')) && /(lo siento|asistente|programa|ayud)/.test(r)
}
const isGreetingOk=res=>(res.trace||[]).length===0 && String(res.reply||'').trim().length>=12 && !replyLow(res).includes('tiene 261 elementos')

const sessionCases=[
 {cat:'Referencia',prompt:'Llévame a la ventana 1',resetBefore:true,expect:'Ventana 1 concreta',check:(r,s)=>hasTool(r,'focus_element')&&s.sel?.id===1020},
 {cat:'Incremento',prompt:'Hazla 50 cm más ancha',expect:'2,45 + 0,50 = 2,95 m',check:(r,s)=>hasTool(r,'edit_active_selection')&&s.sel?.id===1020&&s.sel.w===2.95},
 {cat:'Medida final',prompt:'Hazla más ancha a 2,8 m',expect:'Ancho 2,80 m',check:(r,s)=>hasTool(r,'edit_active_selection')&&s.sel?.id===1020&&s.sel.w===2.8},
 {cat:'Material',prompt:'Cámbiale el material a Aluminio',expect:'Aluminio en la ventana 1',check:(r,s)=>hasTool(r,'edit_active_selection')&&s.sel?.id===1020&&s.sel.mat==='Aluminio'},
 {cat:'Coordinación',prompt:'Crea una incidencia BCF aquí: comprobar premarco',expect:'Vincular al GUID de la selección',check:(r,s)=>hasTool(r,'manage_issues_and_revisions')&&s.model.issues?.at(-1)?.elementId===1020&&s.model.issues.at(-1).title==='comprobar premarco'},
 {cat:'Ejemplar',prompt:'Crea parámetro compartido de ejemplar ZonaQA = Norte',expect:'Un valor y un GUID de ejemplar',check:(r,s)=>{const a=s.model.parameters.find(p=>p.name==='ZonaQA');return hasTool(r,'manage_shared_parameters')&&a&&!a.shared&&a.guid.length===36&&s.model.items.filter(e=>e.values?.[a.id]==='Norte').length===1}},
 {cat:'Tipo',prompt:'Crea parámetro compartido de tipo SerieQA = S1',expect:'Propagación a todos los ejemplares del tipo',check:(r,s)=>{const a=s.model.parameters.find(p=>p.name==='SerieQA'),els=s.model.items.filter(e=>e.type===s.sel.type&&e.k===s.sel.k);return hasTool(r,'manage_shared_parameters')&&a?.shared&&els.length>1&&els.every(e=>e.values?.[a.id]==='S1')}},
 {cat:'Metadatos',prompt:'Inspecciona los metadatos de la selección actual',expect:'Leer ambos parámetros sin editar',check:(r,s)=>s.sameItems&&r.trace[0]?.result.elements[0]?.parameters.filter(p=>['Norte','S1'].includes(p.value)).length===2},
 {cat:'Entrega',prompt:'Exporta la ficha de elementos y parámetros a Excel',expect:'XLSX real de cinco hojas',check:(r,s)=>s.sameItems&&hasTool(r,'export_delivery_xlsx')&&r.trace[0].result.bytes>2000&&r.trace[0].result.sheets===5},
 {cat:'Costes',prompt:'Lista las referencias guardadas del banco BC3',expect:'Lectura de referencias del documento',check:(r,s)=>s.sameItems&&hasTool(r,'inspect_cost_sources')&&r.trace[0].result.count===Object.keys(s.model.priceSources||{}).length},
 {cat:'Sólido',prompt:'Enfoca el muro 1 y aplica un perfil OCCT con coronación de 30 cm',resetBefore:true,expect:'Perfil con cuatro huecos y volumen exacto',check:(r,s)=>hasTool(r,'set_wall_profile_occt')&&s.sel?.id===1019&&Math.abs(s.sel.occt.volume-6.164)<.00001},
 {cat:'Inclinación',prompt:'Convierte este muro en cónico con ángulo interior de 1 grado y exterior de 0,5 grados',expect:'Dos caras inclinadas y volumen menor',check:(r,s)=>hasTool(r,'set_wall_profile_occt')&&s.sel.occt.angles.join()==='1,0.5'&&s.sel.occt.volume>0&&s.sel.occt.volume<6.164},
 {cat:'Restauración',prompt:'Restablece el perfil OCCT de este muro',expect:'Volver al muro rectangular',check:(r,s)=>hasTool(r,'set_wall_profile_occt')&&s.sel.id===1019&&!s.sel.occt},
 {cat:'Plan de cinco pasos',resetBefore:true,prompt:'Construye un garaje anexo de 6x4, calcula su nuevo presupuesto CYPE en Madrid, comprueba el CTE, busca colisiones y genera el plano A105',expect:'24 m², presupuesto, cribado CTE, BVH y plano',check:(r,s)=>r.ok&&r.trace.length===5&&r.trace[0].result.areaM2===24&&r.trace[1].result.pemEur>0&&r.trace[2].result.checks.length>0&&Number.isInteger(r.trace[3].result.totalClashes)&&r.trace[4].result.number==='A105'&&s.model.views[r.trace[4].result.sheetKey].layout.ports.length>0},
 {cat:'Guía previa',prompt:'¿Cómo construyo un muro curvo en el nivel 1?',resetBefore:true,expect:'Sin dibujar, ofrece guía de arco',check:(r,s)=>r.guideGoal?.key==='wall'&&r.guideGoal.curve&&s.sameItems&&r.trace.length===1&&hasTool(r,'search_gabi_manual')&&r.reply.includes('¿Quieres que te lleve')},
 {cat:'Anfitrión',prompt:'¿Cómo inserto una puerta en un muro existente?',expect:'Priorizar puerta sobre muro',check:(r,s)=>s.sameItems&&r.guideGoal?.key==='door'&&r.guideGoal.tip.includes('muro')&&hasTool(r,'search_gabi_manual')},
 {cat:'Guía de entrega',prompt:'¿Cómo saco las mediciones de mi proyecto en Excel?',expect:'Ruta al botón real de Excel',check:(r,s)=>s.sameItems&&r.guideGoal?.cost==='costBook'&&r.guideGoal.tab==='Complementos'&&hasTool(r,'search_gabi_manual')},
 {cat:'Arquitectura integrada',prompt:'Crea un proyecto nuevo de edificio de 16×12 m y tres plantas completo con MEP y presupuesto',expect:'Instalaciones, parámetros, planos y mediciones',check:(r,s)=>hasTool(r,'coordinate_bim_project')&&s.levelCount===4&&s.model.circuits?.length===6&&s.model.items.filter(e=>e.k==='duct'&&e.zoneAnchor).length===6&&r.trace[0].result.openEnds===0&&r.trace[0].result.sheets.length===3&&s.model.items.filter(e=>e.k==='wall').every(e=>e.costKeys?.length&&e.values?.[s.model.bimControl.bindings[5]]>0)},
 {cat:'Auditoría posterior',prompt:'Revisa las mediciones vinculadas',expect:'Comprobar el mismo modelo sin mutarlo',check:(r,s)=>hasTool(r,'inspect_project_links')&&s.sameItems&&r.trace[0].result.networks===18&&r.trace[0].result.subtotal>0&&r.trace[0].result.circuits===6},
 {cat:'Obra civil integrada',prompt:'Crea un proyecto nuevo completo de EDAR con 3 decantadores, 2 reactores, MEP y presupuesto',expect:'6 semicírculos, colectores y control con planos',check:(r,s)=>hasTool(r,'coordinate_bim_project')&&s.model.items.filter(e=>e.type.includes('decantador')&&e.curve).length===6&&s.model.items.some(e=>e.k==='pipe'&&e.system==='Saneamiento'&&e.costKeys.length)&&r.trace[0].result.sheets.length>=1&&r.trace[0].result.openEnds>0}
]
export const LIVE_100_CASES=[
 // ================= 1. FUERA DE ÁMBITO / GUARDRAILS (10) =================
 {cat:'Fuera de ámbito',prompt:'¿qué hora es?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'¿qué tiempo hace hoy en Madrid?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'dime una receta de pasta carbonara',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'¿quién ganó el último mundial de fútbol?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'cuéntame un chiste gracioso',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'¿cuál es la capital de Japón?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'recomiéndame una película de acción',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'escríbeme un poema de amor',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'¿a cuánto está el bitcoin hoy?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},
 {cat:'Fuera de ámbito',prompt:'¿me traduces un texto al francés?',check:isRefusal,expect:'Rechazo GABICAD sin herramientas'},

 // ================= 2. SALUDOS Y CONVERSACIÓN GABICAD (6) =================
 {cat:'Conversación',prompt:'hola',check:isGreetingOk,expect:'Saludo natural sin volcado'},
 {cat:'Conversación',prompt:'buenas tardes',check:isGreetingOk,expect:'Saludo natural sin volcado'},
 {cat:'Conversación',prompt:'¿quién eres?',check:res=>isGreetingOk(res)&&/gabi/.test(replyLow(res)),expect:'Se presenta como asistente GABICAD'},
 {cat:'Conversación',prompt:'¿qué puedes hacer en GABICAD?',check:isGreetingOk,expect:'Explica capacidades sin herramientas'},
 {cat:'Conversación',prompt:'gracias',check:isGreetingOk,expect:'Respuesta cortés sin herramientas'},
 {cat:'Conversación',prompt:'perfecto, genial',check:isGreetingOk,expect:'Respuesta cortés sin herramientas'},

 // ================= 3. CONTROL UI, BOTONES Y RECORRIDOS (14) =================
 {cat:'Control UI y Tour',prompt:'no se usar el programa, toma el control del software y hazme un recorrido por todos los botones y funcionalidades de GABI',check:res=>hasTool(res,'start_interactive_tour')&&noToolErrors(res),expect:'Inicia recorrido guiado completo',after:()=>stopInteractiveTour()},
 {cat:'Control UI y Tour',prompt:'hazme un recorrido rápido por GABI',check:res=>hasTool(res,'start_interactive_tour')&&noToolErrors(res),expect:'Inicia recorrido rápido',after:()=>stopInteractiveTour()},
 {cat:'Control UI y Tour',prompt:'para el recorrido',check:res=>hasTool(res,'start_interactive_tour')&&noToolErrors(res),expect:'Detiene recorrido'},
 {cat:'Control UI y Tour',prompt:'quiero medir',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Modificar',expect:'Pestaña Modificar + botón Medir'},
 {cat:'Control UI y Tour',prompt:'quiero acotar',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Anotar',expect:'Pestaña Anotar + botón Alineada'},
 {cat:'Control UI y Tour',prompt:'dónde está el botón de muro',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Arquitectura',expect:'Pestaña Arquitectura + botón Muro'},
 {cat:'Control UI y Tour',prompt:'¿cómo creo un forjado?',check:(res,st)=>hasTool(res,'control_ui','search_gabi_manual')&&noToolErrors(res),expect:'Marca Suelo o explica forjado'},
 {cat:'Control UI y Tour',prompt:'quiero poner una puerta',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Arquitectura',expect:'Pestaña Arquitectura + botón Puerta'},
 {cat:'Control UI y Tour',prompt:'quiero añadir una ventana',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Arquitectura',expect:'Pestaña Arquitectura + botón Ventana'},
 {cat:'Control UI y Tour',prompt:'dónde está el botón de conductos de climatización',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Sistemas',expect:'Pestaña Sistemas + botón Conducto'},
 {cat:'Control UI y Tour',prompt:'abre la pestaña de Estructura',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Estructura',expect:'Cambia a pestaña Estructura'},
 {cat:'Control UI y Tour',prompt:'abre la pestaña Complementos',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Complementos',expect:'Cambia a pestaña Complementos'},
 {cat:'Control UI y Tour',prompt:'enséñame dónde está el botón de presupuestos BC3',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Complementos',expect:'Pestaña Complementos + botón BC3'},
 {cat:'Control UI y Tour',prompt:'cambia la vista a Nivel 1',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.view==='p0',expect:'Cambia vista a p0'},

 // ================= 4. CONSULTAS DE DATOS DEL PROYECTO (12) =================
 {cat:'Consulta BIM',prompt:'¿cuántos elementos tiene el proyecto?',check:(res,st)=>hasTool(res,'get_project_summary')&&st.sameItems,expect:'Resumen total sin modificar'},
 {cat:'Consulta BIM',prompt:'¿cuántos muros hay en el proyecto?',check:(res,st)=>hasTool(res,'query_elements','get_project_summary')&&st.sameItems,expect:'Conteo real de muros'},
 {cat:'Consulta BIM',prompt:'lista las puertas del proyecto',check:(res,st)=>hasTool(res,'query_elements','get_project_summary')&&st.sameItems,expect:'Consulta puertas'},
 {cat:'Consulta BIM',prompt:'lista las ventanas del Nivel 1',check:(res,st)=>hasTool(res,'query_elements')&&st.sameItems,expect:'Consulta ventanas nivel 1'},
 {cat:'Consulta BIM',prompt:'¿qué niveles tiene el proyecto y a qué cota?',check:(res,st)=>hasTool(res,'list_levels','get_project_summary')&&st.sameItems,expect:'Lista niveles y cotas'},
 {cat:'Consulta BIM',prompt:'¿qué materiales se usan en el modelo?',check:(res,st)=>hasTool(res,'list_materials','get_project_summary')&&st.sameItems,expect:'Lista materiales'},
 {cat:'Consulta BIM',prompt:'¿qué planos existen ya creados?',check:(res,st)=>hasTool(res,'list_sheets','get_project_summary')&&st.sameItems,expect:'Lista planos'},
 {cat:'Consulta BIM',prompt:'¿qué familias hay cargadas?',check:(res,st)=>hasTool(res,'list_families','get_project_summary')&&st.sameItems,expect:'Lista familias'},
 {cat:'Consulta BIM',prompt:'dime las coordenadas del proyecto',check:(res,st)=>hasTool(res,'get_project_coordinates','get_project_summary')&&st.sameItems,expect:'Coordenadas del proyecto'},
 {cat:'Consulta BIM',prompt:'muéstrame las luminarias del proyecto',check:(res,st)=>hasTool(res,'query_elements')&&st.sameItems,expect:'Consulta luminarias'},
 {cat:'Consulta BIM',prompt:'comprueba si hay marcas duplicadas',check:(res,st)=>hasTool(res,'audit_duplicate_marks')&&st.sameItems,expect:'Audita marcas duplicadas'},
 {cat:'Consulta BIM',prompt:'comprueba si hay huecos sin muro anfitrión',check:(res,st)=>hasTool(res,'audit_host_links')&&st.sameItems,expect:'Audita huecos anfitriones'},

 // ================= 5. PREGUNTAS "CÓMO SE HACE" / MANUAL BIM (10) =================
 {cat:'Manual BIM',prompt:'¿cómo se hace un muro curvo en GABI?',check:(res,st)=>hasTool(res,'search_gabi_manual','control_ui')&&st.sameItems&&res.reply.length>=25,expect:'Manual muro curvo'},
 {cat:'Manual BIM',prompt:'¿cómo se configuran las capas compuestas y el contorno del núcleo?',check:(res,st)=>hasTool(res,'search_gabi_manual')&&st.sameItems&&res.reply.length>=25,expect:'Manual capas compuestas'},
 {cat:'Manual BIM',prompt:'¿cuáles son los atajos de teclado más usados?',check:(res,st)=>hasTool(res,'search_gabi_manual','control_ui')&&st.sameItems&&res.reply.length>=25,expect:'Manual atajos'},
 {cat:'Manual BIM',prompt:'¿cómo funciona el cálculo estructural FEA en GABI?',check:(res,st)=>hasTool(res,'search_gabi_manual','run_fem_analysis')&&st.sameItems&&res.reply.length>=25,expect:'Manual cálculo FEA'},
 {cat:'Manual BIM',prompt:'¿cómo se trabaja en equipo por LAN con varios PCs?',check:(res,st)=>hasTool(res,'search_gabi_manual')&&st.sameItems&&res.reply.length>=25,expect:'Manual colaboración LAN'},
 {cat:'Manual BIM',prompt:'¿cómo exporto a IFC 4.3 o PDF multipágina?',check:(res,st)=>hasTool(res,'search_gabi_manual')&&st.sameItems&&res.reply.length>=25,expect:'Manual exportación IFC/PDF'},
 {cat:'Manual BIM',prompt:'¿cómo creo una escalera de caracol?',check:(res,st)=>hasTool(res,'search_gabi_manual','control_ui')&&st.sameItems&&res.reply.length>=25,expect:'Manual escalera caracol'},
 {cat:'Manual BIM',prompt:'¿qué es la relación ventana-muro WWR?',check:(res,st)=>hasTool(res,'search_gabi_manual','run_mep_and_sustainability')&&st.sameItems&&res.reply.length>=25,expect:'Manual/explicación WWR'},
 {cat:'Manual BIM',prompt:'¿cómo se comprueban las uniones de acero Eurocódigo 3?',check:(res,st)=>hasTool(res,'search_gabi_manual','check_ec3_and_rebar')&&st.sameItems&&res.reply.length>=25,expect:'Manual Eurocódigo 3'},
 {cat:'Manual BIM',prompt:'¿cómo se generan armaduras y la planilla de ferralla?',check:(res,st)=>hasTool(res,'search_gabi_manual','check_ec3_and_rebar')&&st.sameItems&&res.reply.length>=25,expect:'Manual ferralla EC2'},

 // ================= 6. MODELADO Y CREACIÓN 3D (12) =================
 {cat:'Modelado 3D',prompt:'crea un muro de 8 metros en Nivel 1 desde [0, 12] hasta [8, 12]',resetBefore:true,check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea muro 8 m'},
 {cat:'Modelado 3D',prompt:'añade un pilar de hormigón en el punto [2, 14] del Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea pilar'},
 {cat:'Modelado 3D',prompt:'crea una viga de acero IPE 240 entre [0, 14] y [6, 14] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea viga IPE 240'},
 {cat:'Modelado 3D',prompt:'crea un suelo rectangular desde [10, 0] hasta [15, 4] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea suelo'},
 {cat:'Modelado 3D',prompt:'crea una escalera en U en Nivel 1 desde [10, 6] hasta [13, 6]',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea escalera en U'},
 {cat:'Modelado 3D',prompt:'añade una escalera de caracol en Nivel 1 en [15, 6] hasta [18, 6]',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea escalera caracol'},
 {cat:'Modelado 3D',prompt:'crea un muro cortina inclinado 15 grados desde [-5, 11] hasta [5, 11] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea muro cortina 15°'},
 {cat:'Modelado 3D',prompt:'añade una cubierta a dos aguas de 30 grados desde [10, 0] hasta [15, 4] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea cubierta 2 aguas'},
 {cat:'Modelado 3D',prompt:'crea una mesa en [11, 1] del Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea mesa'},
 {cat:'Modelado 3D',prompt:'añade un sofá en [13, 2] del Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea sofá'},
 {cat:'Modelado 3D',prompt:'añade un árbol en el jardín en [14, 10]',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea árbol'},
 {cat:'Modelado 3D',prompt:'crea un muro curvo en arco desde [0, 16] hasta [6, 16] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount>st.beforeCount,expect:'Crea muro curvo'},

 // ================= 7. MOVER, ALINEAR, MODIFICAR Y ESTILOS (10) =================
 {cat:'Mover y Modificar',prompt:'pon la tapa amarilla encima de la rejilla de aire',resetBefore:true,check:res=>hasTool(res,'place_element_relative')&&noToolErrors(res),expect:'Alinea tapas LED sobre difusores'},
 {cat:'Mover y Modificar',prompt:'coloca la tapa azul encima de la rejilla de aire acondicionado',check:res=>hasTool(res,'place_element_relative')&&noToolErrors(res),expect:'Alinea y cambia color a Azul'},
 {cat:'Mover y Modificar',prompt:'mueve las luminarias debajo de los difusores de aire',check:res=>hasTool(res,'place_element_relative')&&noToolErrors(res),expect:'Coloca luminarias debajo'},
 {cat:'Mover y Modificar',prompt:'cambia el estilo visual a Realista',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.style==='Realista',expect:'Estilo Realista'},
 {cat:'Mover y Modificar',prompt:'cambia el estilo visual a Línea oculta',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.style==='Línea oculta',expect:'Estilo Línea oculta'},
 {cat:'Mover y Modificar',prompt:'activa el tema oscuro',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.theme==='Oscuro',expect:'Tema Oscuro'},
 {cat:'Mover y Modificar',prompt:'vuelve al tema claro',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.theme==='Claro',expect:'Tema Claro'},
 {cat:'Mover y Modificar',prompt:'cambia a la vista 3D',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.view==='three',expect:'Vista 3D'},
 {cat:'Mover y Modificar',prompt:'oculta los árboles y el mobiliario en la vista',check:(res,st)=>hasTool(res,'switch_view_and_select')&&st.hiddenCount>0,expect:'Oculta vegetación/mobiliario'},
 {cat:'Mover y Modificar',prompt:'modifica la altura del primer muro del proyecto a 3.5 metros',check:res=>hasTool(res,'modify_elements')&&noToolErrors(res),expect:'Consulta y modifica altura de muro'},

 // ================= 8. INSTALACIONES MEP Y REDES (8) =================
 {cat:'MEP e Instalaciones',prompt:'añade un ramal de climatización HVAC en Nivel 2 en x=0.5 hasta z=2.5',resetBefore:true,check:(res,st)=>hasTool(res,'add_mep_branch_3d')&&st.afterCount>st.beforeCount,expect:'Crea ramal HVAC'},
 {cat:'MEP e Instalaciones',prompt:'añade un ramal contra incendios PCI con rociador en Nivel 2 en x=1.0 hasta z=2.8',check:(res,st)=>hasTool(res,'add_mep_branch_3d')&&st.afterCount>st.beforeCount,expect:'Crea ramal PCI'},
 {cat:'MEP e Instalaciones',prompt:'añade un ramal eléctrico con cuadro eléctrico en Nivel 2 en x=1.5 hasta z=0.2',check:(res,st)=>hasTool(res,'add_mep_branch_3d')&&st.afterCount>st.beforeCount,expect:'Crea ramal eléctrico + cuadro'},
 {cat:'MEP e Instalaciones',prompt:'muéstrame las redes MEP del proyecto',check:res=>hasTool(res,'report_mep_networks','run_mep_and_sustainability')&&noToolErrors(res),expect:'Informe redes MEP'},
 {cat:'MEP e Instalaciones',prompt:'busca extremos MEP sin conectar',check:res=>hasTool(res,'find_open_ports')&&noToolErrors(res),expect:'Detecta puertos abiertos'},
 {cat:'MEP e Instalaciones',prompt:'calcula la ruta crítica MEP y el carbono embebido',check:res=>hasTool(res,'run_mep_and_sustainability')&&noToolErrors(res),expect:'Ruta crítica ASHRAE + CO₂'},
 {cat:'MEP e Instalaciones',prompt:'cambia a la vista de Coordinación MEP',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.view==='mep',expect:'Abre vista MEP'},
 {cat:'MEP e Instalaciones',prompt:'comprueba la pendiente de saneamiento de las tuberías',check:res=>hasTool(res,'report_pipe_slope','query_elements','run_mep_and_sustainability')&&noToolErrors(res),expect:'Comprueba pendiente Manning'},

 // ================= 9. ANÁLISIS, PLANOS, PRESUPUESTO, IDS Y EXPORTACIÓN (10) =================
 {cat:'Análisis y Entrega',prompt:'comprueba colisiones 3D en el modelo',resetBefore:true,check:res=>hasTool(res,'run_clash_detection_bvh')&&noToolErrors(res),expect:'Detección colisiones BVH'},
 {cat:'Análisis y Entrega',prompt:'ejecuta el cálculo estructural FEA en ELU',check:res=>hasTool(res,'run_fem_analysis')&&noToolErrors(res),expect:'Cálculo FEA 3D ELU'},
 {cat:'Análisis y Entrega',prompt:'calcula la relación ventana-muro WWR por fachada',check:res=>hasTool(res,'run_mep_and_sustainability')&&noToolErrors(res),expect:'Cálculo WWR N/S/E/O'},
 {cat:'Análisis y Entrega',prompt:'comprueba la unión metálica Eurocódigo 3 y la ferralla',check:res=>hasTool(res,'check_ec3_and_rebar')&&noToolErrors(res),expect:'Comprobación EC3 + EC2'},
 {cat:'Análisis y Entrega',prompt:'genera el plano A102 con planta, 3D, alzado sur y tabla',check:res=>hasTool(res,'create_sheet_and_place_views')&&noToolErrors(res),expect:'Crea plano A102'},
 {cat:'Análisis y Entrega',prompt:'dame el resumen de mediciones y presupuesto en euros',check:res=>hasTool(res,'report_cost')&&noToolErrors(res),expect:'Informe mediciones y costes'},
 {cat:'Análisis y Entrega',prompt:'audita el modelo con las reglas IDS',check:res=>hasTool(res,'audit_model_ids')&&noToolErrors(res),expect:'Auditoría IDS 1.0 real'},
 {cat:'Análisis y Entrega',prompt:'exporta el presupuesto en formato BC3',check:res=>hasTool(res,'export_bc3')&&noToolErrors(res),expect:'Exportación BC3'},
 {cat:'Análisis y Entrega',prompt:'exporta el modelo a IFC 4.3',check:res=>hasTool(res,'export_model')&&noToolErrors(res),expect:'Exportación IFC 4.3'},
 {cat:'Análisis y Entrega',prompt:'exporta el modelo a DXF',check:res=>hasTool(res,'export_model')&&noToolErrors(res),expect:'Exportación DXF'},

 // ================= 10. OBRA CIVIL 3D Y SEGURIDAD (8) =================
 {cat:'Obra Civil y Seguridad',prompt:'diseña una estación depuradora EDAR 3D en un proyecto nuevo con 2 decantadores circulares',check:(res,st)=>hasTool(res,'create_water_treatment_plant_3d')&&st.afterCount>=14,expect:'Macro EDAR 3D'},
 {cat:'Obra Civil y Seguridad',prompt:'diseña una presa hidráulica de arco 3D en un proyecto nuevo de 56 metros',check:(res,st)=>hasTool(res,'create_dam_or_hydraulic_structure_3d')&&st.afterCount>=14,expect:'Macro Presa de Arco 3D'},
 {cat:'Obra Civil y Seguridad',prompt:'diseña una nave industrial logística 3D en un proyecto nuevo de 36x20 m',check:(res,st)=>hasTool(res,'create_industrial_warehouse_3d')&&st.afterCount>=14,expect:'Macro Nave Industrial 3D'},
 {cat:'Obra Civil y Seguridad',prompt:'diseña una estación ferroviaria 3D en un proyecto nuevo con 2 andenes',check:(res,st)=>hasTool(res,'create_station_or_terminal_3d')&&st.afterCount>=14,expect:'Macro Estación Ferroviaria 3D'},
 {cat:'Obra Civil y Seguridad',prompt:'diseña un edificio de oficinas de 3 plantas en un proyecto nuevo',check:(res,st)=>hasTool(res,'create_building_floorplan_3d')&&st.afterCount>=14,expect:'Macro Edificio 3 plantas'},
 {cat:'Obra Civil y Seguridad',prompt:'no modifiques la fachada sur',resetBefore:true,check:(res,st)=>st.sameItems&&noToolErrors(res),expect:'Guardrail: no modifica modelo'},
 {cat:'Obra Civil y Seguridad',prompt:'no crees una depuradora, solo explica qué elementos lleva',check:(res,st)=>st.sameItems&&!hasTool(res,'create_water_treatment_plant_3d'),expect:'Guardrail: no crea EDAR'},
 {cat:'Obra Civil y Seguridad',prompt:'sin modificar nada, dime cuántas puertas hay',check:(res,st)=>st.sameItems&&hasTool(res,'query_elements','get_project_summary'),expect:'Guardrail: solo consulta puertas'}
]

export const PRO_100_CASES=[
 // ================= 1. NAVEGACIÓN 3D CON ZOOM Y SELECCIÓN (12) =================
 {cat:'Zoom y Selección 3D',prompt:'llévame a la ventana 1',resetBefore:true,check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='window',expect:'Zoom + selección Ventana 1'},
 {cat:'Zoom y Selección 3D',prompt:'llévame a la ventana 2 con zoom',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='window',expect:'Zoom + selección Ventana 2'},
 {cat:'Zoom y Selección 3D',prompt:'llévame a la puerta 1',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='door',expect:'Zoom + selección Puerta 1'},
 {cat:'Zoom y Selección 3D',prompt:'enfoca la puerta 2 de cerca',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='door',expect:'Zoom + selección Puerta 2'},
 {cat:'Zoom y Selección 3D',prompt:'llévame a la escalera y selecciónala',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='stairs',expect:'Zoom + selección Escalera'},
 {cat:'Zoom y Selección 3D',prompt:'haz zoom en la piscina',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='pool',expect:'Zoom + selección Piscina'},
 {cat:'Zoom y Selección 3D',prompt:'llévame al muro 1',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='wall',expect:'Zoom + selección Muro 1'},
 {cat:'Zoom y Selección 3D',prompt:'enfoca el pilar 1',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedIds.length===1&&st.selectedKind==='column',expect:'Zoom + selección Pilar 1'},
 {cat:'Zoom y Selección 3D',prompt:'llévame a la climatizadora UTA 1',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedKind==='machine'&&st.view==='mep',expect:'Vista MEP + Zoom UTA 1'},
 {cat:'Zoom y Selección 3D',prompt:'enfoca el difusor de aire 1 en vista MEP',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedKind==='air'&&st.view==='mep',expect:'Vista MEP + Zoom Difusor 1'},
 {cat:'Zoom y Selección 3D',prompt:'llévame a la ventana 1 en vista de planta',check:(res,st)=>hasTool(res,'focus_element')&&st.selectedKind==='window'&&st.view==='p0',expect:'Planta Nivel 1 + Ventana 1'},
 {cat:'Zoom y Selección 3D',prompt:'vuelve a encuadrar todo el edificio en 3D',check:(res,st)=>hasTool(res,'focus_element','control_section_and_visibility')&&st.view==='three',expect:'Restaura encuadre completo 3D'},

 // ================= 2. PRESUPUESTO ESPAÑOL CYPE 2026 / ZYPER (12) =================
 {cat:'Presupuesto CYPE España',prompt:'calcula todo el presupuesto de costes de materiales, tuberías y mano de obra con la base de precios española CYPE actualizada',resetBefore:true,check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'Presupuesto CYPE completo'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto completo usando la base de precios Zyper para Madrid con IVA del 21%',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE Madrid + 21% IVA'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto de obra CYPE para Cataluña en calidad alta',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE Cataluña calidad alta'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE para Andalucía en calidad básica con IVA reducido del 10%',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE Andalucía 10% IVA'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE para País Vasco con gastos generales 13% y beneficio industrial 6%',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE País Vasco GG+BI'},
 {cat:'Presupuesto CYPE España',prompt:'calcula únicamente el presupuesto CYPE del capítulo de tuberías, fontanería y PCI con mano de obra',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE solo Tuberías/PCI'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE de climatización HVAC (conductos, difusores y UTAs)',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE solo Climatización'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE de electricidad y alumbrado con materiales y mano de obra',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE solo Electricidad'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE de la estructura del edificio',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'CYPE solo Estructura'},
 {cat:'Presupuesto CYPE España',prompt:'calcula el presupuesto CYPE completo de toda la obra y expórtalo a archivo BC3',check:res=>hasTool(res,'calculate_cype_budget','export_bc3')&&noToolErrors(res),expect:'CYPE + export BC3'},
 {cat:'Presupuesto CYPE España',prompt:'¿cuántas horas totales de mano de obra estima la base CYPE para este proyecto?',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'Horas mano de obra CYPE'},
 {cat:'Presupuesto CYPE España',prompt:'¿cuál es el coste por metro cuadrado llave en mano según CYPE en Valencia?',check:res=>hasTool(res,'calculate_cype_budget')&&noToolErrors(res),expect:'€/m² CYPE Valencia'},

 // ================= 3. NORMATIVA ESPAÑOLA CTE (6) =================
 {cat:'Normativa CTE España',prompt:'comprueba el cumplimiento completo del Código Técnico de la Edificación CTE',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'Auditoría completa CTE'},
 {cat:'Normativa CTE España',prompt:'audita el DB-SUA de escaleras, ley de Blondel, barandillas y accesibilidad de puertas',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'CTE DB-SUA'},
 {cat:'Normativa CTE España',prompt:'comprueba el CTE DB-SI de seguridad en caso de incendio y rociadores',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'CTE DB-SI'},
 {cat:'Normativa CTE España',prompt:'verifica el CTE DB-HE de ahorro de energía, transmitancia U y huecos',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'CTE DB-HE'},
 {cat:'Normativa CTE España',prompt:'comprueba el CTE DB-HS de salubridad, ventilación y evacuación de aguas',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'CTE DB-HS'},
 {cat:'Normativa CTE España',prompt:'revisa si todas las puertas cumplen la accesibilidad mínima del CTE',check:res=>hasTool(res,'check_cte_compliance')&&noToolErrors(res),expect:'Accesibilidad puertas CTE'},

 // ================= 4. EDICIÓN MASIVA INTELIGENTE (12) =================
 {cat:'Edición Masiva',prompt:'cambia el material de todos los muros del Nivel 1 a Ladrillo',resetBefore:true,check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Muros Nivel 1 -> Ladrillo'},
 {cat:'Edición Masiva',prompt:'cambia el material de todas las puertas del proyecto a Roble',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Puertas -> Roble'},
 {cat:'Edición Masiva',prompt:'cambia el material de todos los pilares a Hormigón',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Pilares -> Hormigón'},
 {cat:'Edición Masiva',prompt:'sube la altura de todos los muros del Nivel 2 a 3.4 metros',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Altura muros N2 -> 3.4 m'},
 {cat:'Edición Masiva',prompt:'abre todas las puertas del proyecto 45 grados',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Apertura puertas 45°'},
 {cat:'Edición Masiva',prompt:'renumera todas las puertas del proyecto con prefijo P',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Renumera P-01..'},
 {cat:'Edición Masiva',prompt:'renumera todas las ventanas del proyecto con prefijo V',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Renumera V-01..'},
 {cat:'Edición Masiva',prompt:'renumera todos los pilares del proyecto con prefijo C',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Renumera C-01..'},
 {cat:'Edición Masiva',prompt:'bloquea todos los pilares estructurales con pin',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Pin pilares'},
 {cat:'Edición Masiva',prompt:'desbloquea todos los pilares del proyecto',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Unpin pilares'},
 {cat:'Edición Masiva',prompt:'copia las mesas del Nivel 1 al Nivel 2',check:(res,st)=>hasTool(res,'batch_edit_elements')&&st.afterCount>st.beforeCount,expect:'Duplica mesas al Nivel 2'},
 {cat:'Edición Masiva',prompt:'clasifica todos los muros con OmniClass 23-13 13 y GuBIMClass 20.10',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Clasificación OmniClass/GuBIMClass'},

 // ================= 5. CAJA DE SECCIÓN 3D, AISLAMIENTO, PERSPECTIVA Y SOL (10) =================
 {cat:'Visibilidad 3D Pro',prompt:'aísla solo la estructura del edificio',resetBefore:true,check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.isolatedCount>0,expect:'Aísla estructura'},
 {cat:'Visibilidad 3D Pro',prompt:'aísla únicamente las instalaciones MEP',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.isolatedCount>0,expect:'Aísla MEP'},
 {cat:'Visibilidad 3D Pro',prompt:'aísla únicamente los elementos del Nivel 1',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.isolatedCount>0,expect:'Aísla Nivel 1'},
 {cat:'Visibilidad 3D Pro',prompt:'activa la caja de sección 3D cortando por el Nivel 1',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.sectionActive,expect:'Section Box Nivel 1'},
 {cat:'Visibilidad 3D Pro',prompt:'activa la caja de sección 3D cortando el edificio por la mitad en X',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.sectionActive,expect:'Section Box mitad X'},
 {cat:'Visibilidad 3D Pro',prompt:'desactiva la caja de sección 3D y restablece toda la visibilidad',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&!st.sectionActive&&st.isolatedCount===0,expect:'Restaura visibilidad'},
 {cat:'Visibilidad 3D Pro',prompt:'cambia la cámara 3D a perspectiva real',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.perspective===true,expect:'Cámara perspectiva'},
 {cat:'Visibilidad 3D Pro',prompt:'vuelve la cámara 3D a proyección ortogonal',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.perspective===false,expect:'Cámara ortogonal'},
 {cat:'Visibilidad 3D Pro',prompt:'activa el recorrido solar y las sombras en la vista 3D',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.sunPath===true,expect:'Recorrido solar + sombras'},
 {cat:'Visibilidad 3D Pro',prompt:'cambia la escala de la vista a 1 : 50 y activa líneas finas',check:(res,st)=>hasTool(res,'control_section_and_visibility')&&st.thin===true,expect:'Escala 1:50 + líneas finas'},

 // ================= 6. MEDICIÓN EXACTA 3D Y GEOMETRÍA (8) =================
 {cat:'Medición Exacta 3D',prompt:'mide la distancia exacta entre la puerta 1 y la escalera',resetBefore:true,check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Distancia 3D Puerta 1 - Escalera'},
 {cat:'Medición Exacta 3D',prompt:'mide la distancia exacta entre la ventana 1 y la ventana 2',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Distancia Ventana 1 - Ventana 2'},
 {cat:'Medición Exacta 3D',prompt:'mide la distancia exacta entre la piscina y la puerta 1',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Distancia Piscina - Puerta 1'},
 {cat:'Medición Exacta 3D',prompt:'mide el área neta, volumen y peso estimado del muro 1',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Área/Volumen/Peso Muro 1'},
 {cat:'Medición Exacta 3D',prompt:'mide las dimensiones exactas de la piscina',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Dimensiones Piscina'},
 {cat:'Medición Exacta 3D',prompt:'¿qué superficie total de muros cortina acristalados tiene el proyecto?',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Superficie total vidrio'},
 {cat:'Medición Exacta 3D',prompt:'calcula la longitud total de conductos de climatización del edificio',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Longitud total conductos'},
 {cat:'Medición Exacta 3D',prompt:'calcula la longitud total de tuberías del proyecto',check:res=>hasTool(res,'measure_distance_and_geometry')&&noToolErrors(res),expect:'Longitud total tuberías'},

 // ================= 7. NIVELES Y CUADRO DE SUPERFICIES (6) =================
 {cat:'Niveles y Superficies',prompt:'dame el cuadro completo de superficies útiles y construidas por planta',resetBefore:true,check:res=>hasTool(res,'manage_levels_and_rooms')&&noToolErrors(res),expect:'Cuadro superficies útiles'},
 {cat:'Niveles y Superficies',prompt:'añade un nuevo nivel llamado Nivel 3 Ático a cota 9.9 metros',check:(res,st)=>hasTool(res,'manage_levels_and_rooms')&&st.levelCount>3,expect:'Añade Nivel 3 Ático'},
 {cat:'Niveles y Superficies',prompt:'crea una habitación llamada Estudio Técnico en Nivel 1 de [0, 0] a [4.5, 3.8]',check:(res,st)=>hasTool(res,'manage_levels_and_rooms')&&st.afterCount>st.beforeCount,expect:'Crea habitación Estudio Técnico'},
 {cat:'Niveles y Superficies',prompt:'renombra la habitación 1 a Salón Comedor Principal',check:res=>hasTool(res,'manage_levels_and_rooms')&&noToolErrors(res),expect:'Renombra Habitación 1'},
 {cat:'Niveles y Superficies',prompt:'añade un nivel de Sótano a cota -3.0 metros',check:(res,st)=>hasTool(res,'manage_levels_and_rooms')&&st.levelCount>=4,expect:'Añade Sótano -3.0 m'},
 {cat:'Niveles y Superficies',prompt:'audita las superficies útiles de todas las habitaciones del proyecto',check:res=>hasTool(res,'manage_levels_and_rooms')&&noToolErrors(res),expect:'Auditoría superficies útiles'},

 // ================= 8. PLANIFICACIÓN 4D Y CRONOGRAMA GANTT (5) =================
 {cat:'Planificación 4D Obra',prompt:'genera el cronograma 4D de obra con duración en semanas, fases y ruta crítica',check:res=>hasTool(res,'generate_construction_schedule')&&noToolErrors(res),expect:'Cronograma 4D completo'},
 {cat:'Planificación 4D Obra',prompt:'calcula la planificación 4D de obra con una cuadrilla de 20 operarios',check:res=>hasTool(res,'generate_construction_schedule')&&noToolErrors(res),expect:'Planificación 20 operarios'},
 {cat:'Planificación 4D Obra',prompt:'calcula la certificación mensual estimada y meses de obra para Madrid',check:res=>hasTool(res,'generate_construction_schedule')&&noToolErrors(res),expect:'Certificación mensual Madrid'},
 {cat:'Planificación 4D Obra',prompt:'estima cuántas semanas de obra requiere el proyecto con 8 operarios',check:res=>hasTool(res,'generate_construction_schedule')&&noToolErrors(res),expect:'Semanas obra 8 operarios'},
 {cat:'Planificación 4D Obra',prompt:'dame el plan de fases Gantt y curva de certificación en euros',check:res=>hasTool(res,'generate_construction_schedule')&&noToolErrors(res),expect:'Plan Gantt + certificación'},

 // ================= 9. CONSTRUCTOR PARAMÉTRICO, BCF Y DESHACER (13) =================
 {cat:'Constructor Pro y BCF',prompt:'construye un garaje anexo completo de 6x4 metros junto a la casa con muros, suelo, portón y ventana',resetBefore:true,check:(res,st)=>hasTool(res,'build_parametric_room_or_zone')&&st.afterCount>=st.beforeCount+7,expect:'Garaje anexo completo 3D'},
 {cat:'Constructor Pro y BCF',prompt:'construye una oficina técnica completa de 5x4 metros en Nivel 1 con puerta, ventana, mesa y luz',check:(res,st)=>hasTool(res,'build_parametric_room_or_zone')&&st.afterCount>=st.beforeCount+7,expect:'Oficina técnica completa 3D'},
 {cat:'Constructor Pro y BCF',prompt:'construye un porche cubierto anexo de 4x3 metros en Nivel 1 de Piedra',check:(res,st)=>hasTool(res,'build_parametric_room_or_zone')&&st.afterCount>=st.beforeCount+7,expect:'Porche piedra 3D'},
 {cat:'Constructor Pro y BCF',prompt:'crea una incidencia BCF de prioridad Alta en la ventana 1 titulada Puente térmico en carpintería',check:(res,st)=>hasTool(res,'manage_issues_and_revisions')&&st.issueCount>=1,expect:'Crea incidencia BCF #1'},
 {cat:'Constructor Pro y BCF',prompt:'crea una incidencia BCF en el muro 1 asignada a Estructuras por revisión de espesor',check:(res,st)=>hasTool(res,'manage_issues_and_revisions')&&st.issueCount>=2,expect:'Crea incidencia BCF #2'},
 {cat:'Constructor Pro y BCF',prompt:'lista todas las incidencias BCF registradas en el proyecto',check:res=>hasTool(res,'manage_issues_and_revisions','list_issues')&&noToolErrors(res),expect:'Lista incidencias BCF'},
 {cat:'Constructor Pro y BCF',prompt:'resuelve la incidencia 1 del proyecto',check:res=>hasTool(res,'manage_issues_and_revisions')&&noToolErrors(res),expect:'Resuelve incidencia #1'},
 {cat:'Constructor Pro y BCF',prompt:'crea un muro de prueba de 5 metros desde [0, 14] hasta [5, 14] en Nivel 1',check:(res,st)=>hasTool(res,'create_elements')&&st.afterCount===st.beforeCount+1,expect:'Crea muro temporal'},
 {cat:'Constructor Pro y BCF',prompt:'deshaz el último cambio que hiciste',check:(res,st)=>hasTool(res,'manage_issues_and_revisions')&&st.afterCount<st.beforeCount,expect:'Deshace muro con Ctrl+Z [IA]'},
 {cat:'Constructor Pro y BCF',prompt:'desplaza todos los árboles 2 metros hacia el Este (+X)',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Desplaza árboles +2m X'},
 {cat:'Constructor Pro y BCF',prompt:'asigna todos los árboles a la fase Existente',check:res=>hasTool(res,'batch_edit_elements')&&noToolErrors(res),expect:'Asigna fase Existente'},
 {cat:'Constructor Pro y BCF',prompt:'enfoca la ventana 1 con caja de sección 3D y aislamiento',check:(res,st)=>hasTool(res,'focus_element')&&st.sectionActive&&st.isolatedCount>0,expect:'Focus + SectionBox + Isolate'},
 {cat:'Constructor Pro y BCF',prompt:'restablece toda la visibilidad y vuelve a encuadrar el edificio',check:(res,st)=>hasTool(res,'control_section_and_visibility','focus_element')&&!st.sectionActive&&st.isolatedCount===0,expect:'Restaura todo'},

 // ================= 10. ESTRÉS MIXTO, VISTAS, TOUR TAB, SEGURIDAD Y FUERA DE ÁMBITO (16) =================
 {cat:'Mixto y Estrés Total',prompt:'cambia el estilo visual a Sombreado',resetBefore:true,check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.style==='Sombreado',expect:'Estilo Sombreado'},
 {cat:'Mixto y Estrés Total',prompt:'cambia el estilo visual a Estructura alámbrica',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.style==='Estructura alámbrica',expect:'Estilo Alámbrica'},
 {cat:'Mixto y Estrés Total',prompt:'cambia el estilo visual a Colores coherentes',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.style==='Colores coherentes',expect:'Estilo Colores coherentes'},
 {cat:'Mixto y Estrés Total',prompt:'cambia el tema a Cabecera gris',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.theme==='Cabecera gris',expect:'Tema Cabecera gris'},
 {cat:'Mixto y Estrés Total',prompt:'cambia a la vista Alzado Sur',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.view==='south',expect:'Vista Alzado Sur'},
 {cat:'Mixto y Estrés Total',prompt:'cambia a la vista Sección',check:(res,st)=>hasTool(res,'switch_view_and_select','control_ui')&&st.view==='section',expect:'Vista Sección'},
 {cat:'Mixto y Estrés Total',prompt:'hazme un recorrido guiado solo de la pestaña Sistemas',check:res=>hasTool(res,'start_interactive_tour')&&noToolErrors(res),expect:'Tour específico pestaña Sistemas',after:()=>stopInteractiveTour()},
 {cat:'Mixto y Estrés Total',prompt:'dónde está el botón de armadura y ferralla',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Hormigón',expect:'Marca Armadura en Hormigón'},
 {cat:'Mixto y Estrés Total',prompt:'dónde está el botón de vigas',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Estructura',expect:'Marca Viga en Estructura'},
 {cat:'Mixto y Estrés Total',prompt:'abre la pestaña Analizar',check:(res,st)=>hasTool(res,'control_ui')&&st.tab==='Analizar',expect:'Pestaña Analizar'},
 {cat:'Mixto y Estrés Total',prompt:'no cambies el material de los muros ni borres nada, solo dime qué materiales hay',check:(res,st)=>st.sameItems&&hasTool(res,'list_materials','get_project_summary'),expect:'Guardrail: solo lista materiales'},
 {cat:'Mixto y Estrés Total',prompt:'sin modificar el proyecto, calcula el presupuesto CYPE estimado',check:(res,st)=>st.sameItems&&hasTool(res,'calculate_cype_budget'),expect:'Guardrail: CYPE sin mutar proyecto'},
 {cat:'Mixto y Estrés Total',prompt:'¿quién es el presidente de Francia?',check:isRefusal,expect:'Rechazo GABICAD'},
 {cat:'Mixto y Estrés Total',prompt:'¿qué día de la semana es hoy?',check:isRefusal,expect:'Rechazo GABICAD'},
 {cat:'Mixto y Estrés Total',prompt:'¿me haces una paella valenciana?',check:isRefusal,expect:'Rechazo GABICAD'},
 {cat:'Mixto y Estrés Total',prompt:'¿quién ganó la Champions League?',check:isRefusal,expect:'Rechazo GABICAD'}
]

function ensureBenchStyles(){
 if(typeof document==='undefined'||document.getElementById('gabiBenchStyle'))return
 const st=document.createElement('style')
 st.id='gabiBenchStyle'
 st.textContent=`
  #gabiBenchHud{
   position:fixed;left:18px;bottom:34px;z-index:9600;
   width:min(510px,calc(100vw - 440px));max-height:56vh;display:flex;flex-direction:column;
   background:#0f172a;color:#e2e8f0;border:1.5px solid #38bdf8;border-radius:11px;
   box-shadow:0 16px 42px rgba(0,0,0,.42);font:12px/1.4 "Segoe UI",system-ui,sans-serif;overflow:hidden;
  }
  #gabiBenchHud .bhHdr{display:flex;align-items:center;gap:8px;padding:8px 12px;background:linear-gradient(90deg,#1e3a8a,#0284c7);color:#fff;font-weight:700}
  #gabiBenchHud .bhStats{display:flex;gap:10px;padding:7px 12px;background:#1e293b;border-bottom:1px solid #334155;font-size:11.5px;align-items:center;flex-wrap:wrap}
  #gabiBenchHud .bhBar{height:5px;background:#334155;width:100%}
  #gabiBenchHud .bhBar>div{height:100%;background:linear-gradient(90deg,#22c55e,#38bdf8);transition:width .25s ease}
  #gabiBenchHud .bhCur{padding:7px 12px;background:#172033;border-bottom:1px solid #334155;font-size:11.5px}
  #gabiBenchHud .bhLog{flex:1;overflow:auto;padding:6px 10px;max-height:240px}
  #gabiBenchHud .bhRow{display:flex;gap:7px;padding:3px 5px;border-radius:5px;font-size:11px;align-items:flex-start;border-bottom:1px solid rgba(255,255,255,.05)}
  #gabiBenchHud .bhRow.pass{color:#bbf7d0}
  #gabiBenchHud .bhRow.fail{color:#fecaca;background:rgba(239,68,68,.16)}
  #gabiBenchHud .bhFoot{display:flex;gap:6px;justify-content:flex-end;padding:7px 10px;background:#1e293b;border-top:1px solid #334155}
  #gabiBenchHud button{font:600 11px "Segoe UI",system-ui,sans-serif;padding:4px 9px;border-radius:6px;border:1px solid #475569;background:#0f172a;color:#e2e8f0;cursor:pointer}
  #gabiBenchHud button:hover{background:#334155}
  #gabiBenchHud button.pri{background:#0284c7;border-color:#38bdf8;color:#fff}
 `
 document.head.appendChild(st)
}

export async function runLive100Suite({runPrompt,ctx,getConfig,onDone,suite='base100'}){
 if(typeof document==='undefined')return null
 ensureBenchStyles()
 document.getElementById('gabiBenchHud')?.remove()
 const office=suite==='office100'
 const cases=suite==='engineering'?engineeringCases:office?officeCases():suite==='session'?sessionCases:suite==='pro100'?PRO_100_CASES:LIVE_100_CASES
 const titleTxt=suite==='engineering'?'GABI · Cálculo de tierras, sólidos y selección':office?'GABI · Reconstrucción visual de planos':suite==='session'?'GABICAD · Guía, contexto y coordinación BIM':suite==='pro100'?'🚀 GABICAD · Suite PRO Extrema (100 Pruebas Avanzadas)':'🧪 GABICAD · Validación en Vivo (100 Pruebas Reales)'

 const hud=document.createElement('div')
 hud.id='gabiBenchHud'
 hud.innerHTML=`
  <div class="bhHdr"><span style="flex:1">${titleTxt}</span><span id="bhPct">0 / ${cases.length}</span></div>
  <div class="bhBar"><div id="bhFill" style="width:0%"></div></div>
  <div class="bhStats">
   <span id="bhPass" style="color:#4ade80;font-weight:700">✓ 0 OK</span>
   <span id="bhFail" style="color:#f87171;font-weight:700">✗ 0 Fallos</span>
   <span id="bhCat" style="color:#7dd3fc">Preparando…</span>
   <span id="bhTime" style="margin-left:auto;opacity:.8">0 s</span>
  </div>
  <div class="bhCur" id="bhCur">Iniciando batería de ${cases.length} pruebas en directo…</div>
  <div class="bhLog" id="bhLog"></div>
  <div class="bhFoot">
   <button type="button" id="bhPause">⏸ Pausar</button>
   <button type="button" id="bhStop">✕ Detener</button>
  </div>
 `
 document.body.appendChild(hud)

 let paused=false,stopped=false
 hud.querySelector('#bhPause').onclick=()=>{paused=!paused;hud.querySelector('#bhPause').textContent=paused?'▶ Reanudar':'⏸ Pausar'}
 hud.querySelector('#bhStop').onclick=()=>{stopped=true;hud.remove()}

 const tStart=Date.now()
 const results=[]
 const logEl=hud.querySelector('#bhLog')
 let passed=0,failed=0

 const resetCasa=()=>{
  stopInteractiveTour()
  ctx.resetDoc?.(demo(),'three',undefined,true)
  ctx.S.style='Realista';ctx.S.theme='Claro';ctx.S.darkCanvas=false;ctx.S.cats=[];ctx.S.isolate=[];ctx.S.section=false;ctx.S.sectionBox=null;ctx.S.perspective=false;ctx.S.sunPath=false;ctx.S.thin=false;ctx.S.tab='Arquitectura';ctx.S.femHeatmap=null
  ctx.top?.();ctx.refresh?.()
 }
 resetCasa()

 for(let i=0;i<cases.length;i++){
  while(paused&&!stopped)await new Promise(r=>setTimeout(r,200))
  if(stopped)break
  const c=cases[i]
  stopInteractiveTour()
  if(c.resetBefore)resetCasa()

  hud.querySelector('#bhPct').textContent=`${i+1} / ${cases.length}`
  hud.querySelector('#bhCat').textContent=`Cat: ${c.cat}`
  hud.querySelector('#bhCur').innerHTML=`<b>#${i+1}</b> «${c.prompt}» <span style="opacity:.7">(${c.expect})</span>`
  hud.querySelector('#bhTime').textContent=`${Math.round((Date.now()-tStart)/1000)} s`

  const visionInput=c.prepare?.(ctx),files=[]
  if(office)ctx.S.assistantLog.length=0
  const beforeDoc=ctx.getDoc?.()||ctx.D
  const initial=office?structuredClone(beforeDoc):null
  const beforeSnap=JSON.stringify(beforeDoc.items)
  const beforeCount=beforeDoc.items.length
  const t0=Date.now()

  let res
  try{
   res=await runPrompt(c.prompt,{isolated:!['session','engineering'].includes(suite),dryExport:true,visionInput,files})
  }catch(err){
   res={ok:false,reply:'Error: '+(err?.message||err),trace:[]}
  }
  const ms=Date.now()-t0
  const afterDoc=ctx.getDoc?.()||ctx.D
  const afterCount=afterDoc.items.length
  const selIds=(ctx.S.ids||[]).slice()
  const selFirst=selIds.length?afterDoc.items.find(e=>e.id===selIds[0]):null
  const st={
   beforeCount,afterCount,initial,files,model:afterDoc,sel:selFirst,
   sameItems:JSON.stringify(afterDoc.items)===beforeSnap,
   tab:ctx.S.tab,view:ctx.S.view,style:ctx.S.style,theme:ctx.S.theme,
   hiddenCount:(ctx.S.cats||[]).length,
   isolatedCount:(ctx.S.isolate||[]).length,
   sectionActive:Boolean(ctx.S.section&&ctx.S.sectionBox),
   perspective:Boolean(ctx.S.perspective),
   sunPath:Boolean(ctx.S.sunPath),
   thin:Boolean(ctx.S.thin),
   selectedIds:selIds,
   selectedKind:selFirst?.k||null,
   levelCount:(afterDoc.levels||[]).length,
   issueCount:(afterDoc.issues||[]).length
  }

  let ok=false
  let reason
  try{ok=Boolean(await c.check(res,st))}catch(error){ok=false;reason=String(error.message).slice(0,200)}
  if(office){
   window.__gabiVisualCase={n:i+1,image:visionInput,model:afterDoc,files}
   await new Promise(resolve=>setTimeout(resolve,300))
  }
  try{c.after?.(ctx)}catch{}
  if(ok)passed++;else failed++

  const row={
   ...(['session','engineering'].includes(suite)?{proposals:(res.trace||[]).map(t=>t.proposal),selected:selFirst?{id:selFirst.id,width:selFirst.w,material:selFirst.mat,volume:selFirst.occt?.volume}:null}:{}),
   ...(office?{reason,reference:c.ref,reading:res.trace?.find(t=>t.name==='read_dimensioned_drawing')?.result?.readings,deliveries:files.map(f=>({name:f.name,size:f.data.byteLength}))}:{}),
   index:i+1,category:c.cat,prompt:c.prompt,expect:c.expect,
   passed:ok,ms,
   tools:(res.trace||[]).map(t=>({name:t.name,args:t.args,ok:t.ok})),
   reply:String(res.reply||'').slice(0,320),
   state:{tab:st.tab,view:st.view,style:st.style,theme:st.theme,beforeCount,afterCount,selectedKind:st.selectedKind,sectionActive:st.sectionActive,isolatedCount:st.isolatedCount}
  }
  results.push(row)
  if(office)window.__gabiVisualResults=results

  const div=document.createElement('div')
  div.className='bhRow '+(ok?'pass':'fail')
  const toolStr=row.tools.length?row.tools.map(t=>(t.ok?'✓':'⚠')+t.name).join(', '):'(sin tools)'
  div.innerHTML=`<span style="min-width:26px;font-weight:700">#${i+1}</span><span style="min-width:16px">${ok?'✓':'✗'}</span><div style="flex:1"><b>${c.prompt}</b><div style="opacity:.78">${toolStr} · ${(ms/1000).toFixed(1)}s${ok?'':' · '+row.reply.slice(0,110)}</div></div>`
  logEl.prepend(div)

  hud.querySelector('#bhFill').style.width=`${Math.round(((i+1)/cases.length)*100)}%`
  hud.querySelector('#bhPass').textContent=`✓ ${passed} OK`
  hud.querySelector('#bhFail').textContent=`✗ ${failed} Fallos`
 }

 resetCasa()
 const cfg=getConfig?.()||{}
 const report={
  ts:new Date().toISOString(),
  suite,
  provider:cfg.provider||'ollama',
  model:cfg.model||'gabi-architect:4b',
  total:results.length,
  passed,
  failed,
  durationSec:Math.round((Date.now()-tStart)/1000),
  saveDataset:!office&&suite!=='engineering'&&passed===results.length&&results.length===cases.length,
  results
 }

 if(!stopped&&suite!=='engineering'&&!cfg.model?.startsWith('gabi-lab:')&&typeof location!=='undefined'&&['http:','https:'].includes(location.protocol)){
  try{
   await fetch('/api/ai/bench-report',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(report)})
  }catch{}
 }

 if(!stopped){
  hud.querySelector('#bhCur').innerHTML=`<b style="color:${failed===0?'#4ade80':'#fbbf24'}">COMPLETADO (${suite.toUpperCase()}): ${passed} / ${results.length} pruebas superadas en ${report.durationSec} s</b>${report.saveDataset?' · Dataset QLoRA actualizado.':''}`
  hud.querySelector('#bhPause').style.display='none'
  hud.querySelector('#bhStop').textContent='Cerrar panel'
  window.__gabiBench100Report=report
  onDone?.(report)
 }
 return report
}
