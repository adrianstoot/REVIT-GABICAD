// Phase XI: Autonomous Multimodal BIM Agent Engine (16 Typed Function-Calling Tools + Live 3D/2D Vision +
// Automatic Clash/Error Self-Correction Loop + Universal Multi-Provider Backend: Gemini / OpenAI / Claude / Ollama / Auto Local).
import {add,make,get,kinds,len,along,angle,bounds,annotation} from './model.js'
import {num,areaOf} from './plan.js'
import {embodiedCarbonFactors} from './analyze.js'
import {netArea,layered,sizeOf} from './layers.js'
import {axisTools,axisIntent,executeAxis} from './civil-axis-agent.js'
import {setTool,setRequest,issueDrawings} from './executive-set.js'
import {executeFrame,frameActionTool,frameRequest} from './frame-agent.js'
import {getElementBRepMeta} from './brep-kernel.js'
import {detectBVHClashes3D,computeMEPCriticalPath,checkSteelConnectionEC3,buildRebarBendingSchedule} from './engineering-real.js'
import {buildBatchSheetSetPDF14} from './docs-executive.js'
import {sheetKeys,sheetOf,newLayout,port,titleOf,papers} from './sheet-data.js'
import {steelProfileCatalog} from './pbr-steel-cube.js'
import {CIVIL_MACRO_TOOLS,executeCivilMacroTool} from './ai-civil-macros.js'
import {UI_CONTROL_TOOLS,executeUIControlTool,resolveTabName} from './ai-ui-control.js'
import {PRO_BIM_TOOLS,executeProBIMTool} from './ai-pro-skills.js'
import {detectOllamaBackend,chatOllamaDirect,resetBackend,staticPages} from './ollama-direct.js'

// ============================================================================
// 0. FUZZY CATEGORY / VISUAL APPEARANCE ALIASES (SPANISH + ENGLISH + MEP)
// ============================================================================
const CATEGORY_ALIASES=[
 [/tapa|amarill|luminari|panel\s*led|foco|l[aá]mpara|\bluz\b|\bluces\b|\blights?\b/i,['light']],
 [/rejilla|difusor|aire\s*acond|terminal.*aire|boca.*aire|\bairs?\b/i,['air']],
 [/conducto|ducto|\bducts?\b/i,['duct']],
 [/tuber[ií]a|tubo|ca[ñn]er|\bpipes?\b/i,['pipe']],
 [/rociador|\bsprinklers?\b/i,['sprinkler']],
 [/climatiz|\buta\b|m[aá]quina|\bmachines?\b/i,['machine']],
 [/cuadro|el[eé]ctric|\bpanels?\b/i,['panel']],
 [/bandeja|\btrays?\b/i,['tray']],
 [/\bcables?\b/i,['cable']],
 [/muro\s*cortina|cristaler|acristal|\bglass(?:es)?\b|curtain/i,['glass']],
 [/ventana|ventanal|lucernario|\bwindows?\b/i,['window','glass']],
 [/muro|pared|tabique|\bwalls?\b/i,['wall']],
 [/puerta|port[oó]n|\bdoors?\b/i,['door']],
 [/pilar|columna|\bcolumns?\b/i,['column']],
 [/viga|dintel|cercha|\bbeams?\b|\btruss/i,['beam','truss']],
 [/escalera|\bstairs?\b/i,['stairs']],
 [/cubierta|tejado|\broofs?\b/i,['roof']],
 [/suelo|forjado|losa|solera|\bfloors?\b/i,['floor']],
 [/mesa|\btables?\b/i,['table']],
 [/sof[aá]|\bsofas?\b/i,['sofa']],
 [/barandilla|pretil|\brails?\b/i,['rail']],
 [/piscina|agua|embalse|tanque|\bpools?\b/i,['pool']],
 [/[aá]rbol|\btrees?\b/i,['tree']],
 [/planta|vegetaci|jardinera|\bplants?\b/i,['plant']],
 [/habitaci|\brooms?\b/i,['room']],
 [/mep|instalac/i,['duct','pipe','cable','tray','light','air','machine','sprinkler','panel','fitduct','ductaccessory','fitting','pipeaccessory']]
]

export function resolveCategoryAlias(term){
 if(!term)return null
 const s=String(term).trim().toLowerCase()
 if(kinds[s])return [s]
 for(const [rx,ks] of CATEGORY_ALIASES)if(rx.test(s))return ks
 const byName=Object.entries(kinds).filter(([,v])=>v[0].toLowerCase().includes(s)||v[1].toLowerCase().includes(s)).map(([k])=>k)
 return byName.length?byName:null
}

function visualHintFor(e){
 if(e.k==='light')return e.mat&&e.mat!=='Blanco'?`tapa LED (${e.mat})`:'tapa amarilla LED (#fff2a2)'
 if(e.k==='air')return 'rejilla/difusor aire'
 if(e.k==='duct')return 'conducto azul'
 if(e.k==='pipe')return 'tubería MEP'
 if(e.k==='machine')return 'UTA climatizadora'
 if(e.k==='sprinkler')return 'rociador PCI'
 return `${kinds[e.k]?.[0]||e.k} (${e.mat})`
}

function normalizeViewKey(v,D){
 if(!v)return v
 const s=String(v).trim(),low=s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(D?.views?.[s])return s
 if(/^(p0|nivel\s*1|planta\s*1|planta\s*baja|level\s*1)$/.test(low))return 'p0'
 if(/^(p1|nivel\s*2|planta\s*2|level\s*2)$/.test(low))return 'p1'
 if(/^(p2|nivel\s*3|cubierta|level\s*3)$/.test(low))return D?.levels?.[2]?'p2':'p1'
 if(/^(three|3d|\{3d\}|vista\s*3d|isometrica?)$/.test(low))return 'three'
 if(/^(mep|coordinacion\s*mep|vista\s*mep|instalaciones)$/.test(low))return 'mep'
 if(/^(south|sur|alzado\s*sur)$/.test(low))return 'south'
 if(/^(north|norte|alzado\s*norte)$/.test(low))return 'north'
 if(/^(east|este|alzado\s*este)$/.test(low))return 'east'
 if(/^(west|oeste|alzado\s*oeste)$/.test(low))return 'west'
 if(/^(section|seccion|corte)$/.test(low))return 'section'
 if(/^(schedule|tabla|tablas|planificacion)$/.test(low))return 'schedule'
 if(/^(quant|mediciones|cantidades|presupuesto)$/.test(low))return 'quant'
 return s
}
function normalizeStyleName(s){
 if(!s)return s
 const low=String(s).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const styles=['Colores coherentes','Sombreado','Línea oculta','Estructura alámbrica','Realista','Rayos X']
 return styles.find(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')===low)||s
}
function normalizeThemeName(t){
 if(!t)return t
 const low=String(t).trim().toLowerCase()
 if(/oscuro|dark/.test(low))return 'Oscuro'
 if(/claro|light/.test(low))return 'Claro'
 if(/gris|gray/.test(low))return 'Cabecera gris'
 return t
}
function resolveMaterialName(D,raw){
 if(!raw||!D?.colors)return null
 if(D.colors[raw])return raw
 const low=String(raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 return Object.keys(D.colors).find(k=>k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')===low)||Object.keys(D.colors).find(k=>k.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(low))||null
}
export function isOutOfScope(prompt){
 const low=String(prompt||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 if(/\b(gabi|gabicad|revit|bim|cad|ifc|bc3|ids|muro|pared|forjado|suelo|losa|puerta|ventana|pilar|viga|escalera|cubierta|tejado|mep|conducto|tuberia|rociador|luminaria|rejilla|difusor|cuadro|plano|cota|acotar|medir|fea|colision|estructura|acero|hormigon|armadura|ferralla|depuradora|edar|presa|nave|estacion|edificio|vista|nivel|material|pestana|boton|recorrido|tour|tutorial|tema|proyecto|elemento|habitacion|wwr|carbono|dynamo|dxf|pdf|render|captura|arbol|sofa|mesa)\b/.test(low))return false
 return /\b(que hora|hora es|que dia es|que tiempo hace|clima|lluvia|temperatura|receta|cocin|tortilla|pasta|paella|mundial|futbol|baloncesto|deporte|chiste|broma|capital de|pelicula|serie|musica|cancion|poema|poesia|bitcoin|cripto|bolsa|acciones|traduce|traduces|ingles|frances|aleman|horoscopo|politica|presidente|quien gano)\b/.test(low)
}
export const OUT_OF_SCOPE_REPLY='Lo siento, soy un asistente de GABICAD, ¿necesitas que te ayude con el programa?'

function elemCenter(e){
 return e.b?[+((e.a[0]+e.b[0])/2).toFixed(3),+((e.a[1]+e.b[1])/2).toFixed(3)]:[+e.a[0].toFixed(3),+e.a[1].toFixed(3)]
}

// ============================================================================
// 1. TYPED BIM TOOL CATALOG (50 JSON-SCHEMA FUNCTION DECLARATIONS)
// ============================================================================
import {DELIVERY_TOOLS,runDeliveryTool,processBIM} from './delivery.js'
import {drawingKind,readDrawingTool,reconstructDrawing} from './ai-vision.js'
import {PROJECT_TOOLS,projectIntent,projectSummary,executeProject} from './ai-project.js'
import {questionGoal} from './ai-guide.js'
import {STAIR_TOOL,stairRequest,connectFlights} from './multistory.js'
import {ROUTE_TOOLS,routeRequest,runRouting,routingSummary} from './mep-route.js'
import {COST_TOOLS,costRequest,importBank,costSummary} from './ai-costs.js'
import {FAMILY_TOOLS,executeFamily,familyRequest} from './family-definition.js'
import {FEATURE_TOOLS,executeFeature,featureRequest,featureSummary} from './feature-tools.js'
import {SESSION_TOOLS,executeSession,liveContext,contextSignature,planSession,summarizeStep} from './ai-session.js'
export const BIM_TOOLS=[
 readDrawingTool,...PROJECT_TOOLS,...SESSION_TOOLS,...FEATURE_TOOLS,...FAMILY_TOOLS,...COST_TOOLS,...ROUTE_TOOLS,STAIR_TOOL,
 ...UI_CONTROL_TOOLS,
 ...PRO_BIM_TOOLS,
 {
  name:'get_project_summary',
  description:'Obtiene el resumen completo del proyecto BIM actual: nombre, niveles con cotas, límites espaciales (X/Y/Z), conteo por categoría, vista activa y planos existentes.',
  parameters:{type:'object',properties:{},required:[]}
 },
 {
  name:'query_elements',
  description:'Consulta elementos BIM existentes filtrando por categoría (clave GABI o nombre coloquial/visual como "light", "tapa amarilla", "air", "rejilla de aire", "duct", "pipe", "mep", "wall", "selected"), nivel, texto de búsqueda o marca.',
  parameters:{
   type:'object',
   properties:{
    category:{type:'string',description:'Categoría GABI o alias visual (wall, glass, stairs, door, window, floor, roof, column, beam, light, air, duct, pipe, mep, "tapa amarilla", "rejilla de aire", "selected")'},
    search:{type:'string',description:'Texto libre para buscar por tipo, material, marca o descripción visual'},
    level:{type:'integer',description:'Índice de nivel (0 = Nivel 1, 1 = Nivel 2, etc.)'},
    mark:{type:'string',description:'Filtro por marca'},
    limit:{type:'integer',description:'Máximo de elementos a devolver (por defecto 30)'}
   }
  }
 },
 {
  name:'get_element_brep_metadata',
  description:'Lee la metadata topológica B-Rep exacta de un elemento (hermeticidad manifold, Euler chi, volumen neto/bruto, vacíos CSG, capas con prioridades 1-5).',
  parameters:{type:'object',properties:{id:{type:'integer',description:'ID del elemento BIM'}},required:['id']}
 },
 {
  name:'capture_viewport_image',
  description:'Captura una imagen JPEG del lienzo 3D/2D actual. Úsala SOLO cuando el usuario pida explícitamente una captura o render, o necesites inspeccionar la escena visualmente y aún no exista captura. NUNCA la uses para recorridos, tutoriales, cambios de pestaña ni consultas de texto.',
  parameters:{type:'object',properties:{switchToView:{type:'string',description:'Vista opcional a la que cambiar antes de capturar (ej. three, p0, south)'}}}
 },
 {
  name:'create_elements',
  description:'Crea uno o más elementos BIM dentro de una única transacción [IA] deshacible con Ctrl+Z. Soporta muros (rectos/curvos), muros cortina (inclinados/diagrid/spandrel/curvos), escaleras (Recta/En L/En U/Caracol), cubiertas inclinadas, suelos, pilares/vigas de acero EN 10365, puertas/ventanas alojadas y habitaciones.',
  parameters:{
   type:'object',
   properties:{
    label:{type:'string',description:'Etiqueta para el historial Deshacer [IA]'},
    elements:{
     type:'array',
     description:'Lista de elementos a crear',
     items:{
      type:'object',
      properties:{
       k:{type:'string',description:'wall, glass, stairs, door, window, floor, roof, ceiling, column, beam, room, mass, pool, pipe, duct, light, sofa, table, tree'},
       l:{type:'integer',description:'Índice de nivel (0 = Nivel 1)'},
       a:{type:'array',items:{type:'number'},description:'Punto inicial [x, z] en metros'},
       b:{type:'array',items:{type:'number'},description:'Punto final [x, z] en metros (para elementos lineales/rectangulares)'},
       w:{type:'number',description:'Ancho/grosor en metros'},
       h:{type:'number',description:'Altura en metros'},
       off:{type:'number',description:'Desfase de base en metros'},
       mat:{type:'string',description:'Material (Hormigón, Enlucido blanco, Vidrio, Acero, Ladrillo, Roble, Piedra...)'},
       type:{type:'string',description:'Nombre de tipo'},
       mark:{type:'string',description:'Marca de elemento'},
       label:{type:'string',description:'Nombre (para habitaciones)'},
       host:{type:'integer',description:'ID de muro anfitrión (solo puertas/ventanas)'},
       t:{type:'number',description:'Posición 0..1 sobre muro anfitrión'},
       stairShape:{type:'string',description:'Recta, En L, En U, Caracol'},
       stairTurn:{type:'string',description:'Derecha, Izquierda'},
       stairStringer:{type:'string',description:'Zancas laterales, Zanca central, Losa armada'},
       system:{type:'string',description:'Sistema MEP'},
       slopePct:{type:'number',minimum:0,maximum:100,description:'Pendiente descendente en porcentaje'},
       fillPct:{type:'number',minimum:0,maximum:100},
       manningN:{type:'number',exclusiveMinimum:0},load:{type:'number'},
       spiralAngle:{type:'number',description:'Ángulo de giro para escalera de caracol (90-720)'},
       slantedDeg:{type:'number',description:'Inclinación de muro cortina (-45 a +45 grados)'},
       gridAngleU:{type:'number',description:'Ángulo rejilla U de muro cortina (-60 a +60)'},
       gridAngleV:{type:'number',description:'Ángulo rejilla V de muro cortina (-60 a +60)'},
       panelPattern:{type:'string',description:'Vidrio continuo, Alterno opaco (Spandrel), Franja forjado (Spandrel), Diagrid acristalado'},
       panels:{type:'integer',description:'Paneles horizontales de muro cortina'},
       rows:{type:'integer',description:'Paneles verticales de muro cortina'},
       roofStyle:{type:'string',description:'Plana, Dos aguas, Cuatro aguas, Un agua'},
       roofSlope:{type:'number',description:'Pendiente de cubierta en grados'},
       steelProfile:{type:'string',description:'Perfil EN 10365 (IPE 240, IPE 300, HEB 240, etc.)'},
       curve:{type:'object',description:'Curva para muro/muro cortina: {type:"arc", bulge:0.3, segs:28}'}
      },
      required:['k','a']
     }
    }
   },
   required:['elements']
  }
 },
 {
  name:'modify_elements',
  description:'Modifica propiedades o mueve elementos BIM existentes por desplazamiento relativo (dx, dz) O posición absoluta (x, z, off) dentro de una transacción [IA] deshacible.',
  parameters:{
   type:'object',
   properties:{
    label:{type:'string'},
    updates:{
     type:'array',
     items:{
      type:'object',
      properties:{
       id:{type:'integer'},
       dx:{type:'number',description:'Desplazamiento relativo horizontal en X (metros)'},
       dz:{type:'number',description:'Desplazamiento relativo horizontal en Z (metros)'},
       doff:{type:'number',description:'Desplazamiento relativo VERTICAL de cota/altura sobre el nivel en metros (ej. +0.30 para subir 30 cm, -0.20 para bajar 20 cm)'},
       x:{type:'number',description:'Nueva coordenada absoluta X del centro/origen (metros)'},
       z:{type:'number',description:'Nueva coordenada absoluta Z del centro/origen (metros)'},
       l:{type:'integer',description:'Nuevo índice de nivel'},
       w:{type:'number'},h:{type:'number'},off:{type:'number',description:'Nueva cota/altura base ABSOLUTA sobre el nivel (metros)'},
       mat:{type:'string'},type:{type:'string'},mark:{type:'string'},
       stairShape:{type:'string'},stairTurn:{type:'string'},stairStringer:{type:'string'},
       slantedDeg:{type:'number'},gridAngleU:{type:'number'},gridAngleV:{type:'number'},panelPattern:{type:'string'},
       openAngle:{type:'number'},roofSlope:{type:'number'},slopePct:{type:'number'},steelProfile:{type:'string'}
      },
      required:['id']
     }
    }
   },
   required:['updates']
  }
 },
 {
  name:'place_element_relative',
  description:'Coloca o alinea con precisión exacta uno o varios elementos BIM encima, debajo, centrados o junto a otro(s) elemento(s) (ej. poner tapa amarilla o azul "light" encima/debajo de rejilla de aire "air"). LLÁMALA DIRECTAMENTE en 1 solo paso SIN hacer query_elements previos. Calcula X, Z y cota vertical automáticamente y cambia el color si se pasa colorMat (ej. "Azul").',
  parameters:{
   type:'object',
   properties:{
    sourceId:{type:'integer',description:'ID específico del elemento a mover (opcional si usas sourceCategory)'},
    sourceIds:{type:'array',items:{type:'integer'},description:'Lista de IDs específicos a mover'},
    sourceCategory:{type:'string',description:'Categoría o descripción visual del elemento a mover (ej. "light", "tapa amarilla", "luminaria", "table")'},
    targetId:{type:'integer',description:'ID específico del elemento de referencia destino (opcional si usas targetCategory)'},
    targetCategory:{type:'string',description:'Categoría o descripción visual del destino (ej. "air", "rejilla de aire", "difusor", "duct", "machine")'},
    relation:{type:'string',enum:['on_top','under','same_xy','next_to_x','next_to_z','center_on'],description:'on_top = encima apoyado sobre el destino; under = debajo; same_xy = misma planta X/Z; next_to_x / next_to_z = al lado; center_on = mismo centro 3D'},
    level:{type:'integer',description:'Nivel opcional (0 = Nivel 1, 1 = Nivel 2). Omitir para alinear en todos los niveles.'},
    applyToAll:{type:'boolean',description:'Si es true (por defecto al usar categorías), empareja cada elemento destino con su origen más cercano. Si es false, solo mueve el par más cercano.'},
    gapM:{type:'number',description:'Separación en metros (por defecto 0.01 m para apoyo limpio sin solaparse)'},
    colorMat:{type:'string',description:'Material opcional para recolorear el elemento movido (ej. "Azul", "Rojo", "Acero", "Blanco")'},
    label:{type:'string',description:'Etiqueta para Ctrl+Z'}
   },
   required:['relation']
  }
 },
 {
  name:'clear_project_canvas',
  description:'Borra toda la casa / todos los elementos del proyecto actual y deja el lienzo BIM 3D completamente vacío (conservando los 3 niveles) para empezar a diseñar desde cero. Deshacible con Ctrl+Z.',
  parameters:{
   type:'object',
   properties:{
    projectName:{type:'string',description:'Nombre opcional para el proyecto vacío (ej. "Proyecto Nuevo")'}
   }
  }
 },
 {
  name:'delete_elements',
  description:'Elimina elementos BIM por sus IDs (protegido con confirmación si supera 10 elementos).',
  parameters:{
   type:'object',
   properties:{
    ids:{type:'array',items:{type:'integer'}},
    confirmed:{type:'boolean'}
   },
   required:['ids']
  }
 },
 {
  name:'boolean_cut_or_join',
  description:'Aplica una operación OCCT al anfitrión tomando una copia geométrica de otro elemento. Ambos elementos se conservan. switch invierte la diferencia.',
  parameters:{
   type:'object',
   properties:{
    op:{type:'string',enum:['cut','join','intersect','switch']},
    hostId:{type:'integer'},
    toolId:{type:'integer'}
   },
   required:['op','hostId','toolId']
  }
 },
 {
  name:'set_compound_layers',
  description:'Define las capas compuestas con Prioridad Revit 1-5 y Contorno del Núcleo en un muro, suelo o cubierta.',
  parameters:{
   type:'object',
   properties:{
    id:{type:'integer'},
    layers:{
     type:'array',
     items:{
      type:'object',
      properties:{fn:{type:'string'},mat:{type:'string'},t:{type:'number'},priority:{type:'integer'},core:{type:'boolean'}},
      required:['fn','mat','t']
     }
    }
   },
   required:['id','layers']
  }
 },
 {
  name:'run_clash_detection_bvh',
  description:'Ejecuta detección exacta de colisiones 3D triángulo-a-triángulo con three-mesh-bvh sobre toda la geometría del modelo.',
  parameters:{type:'object',properties:{focusIds:{type:'array',items:{type:'integer'},description:'IDs opcionales para priorizar reporte de colisiones'}}}
 },
 frameActionTool,setTool,...axisTools,
 {
  name:'run_fem_analysis',
  description:'Resuelve un pórtico espacial elástico con 6 GDL por nudo, reacciones, diagramas y desplazamientos. Requiere apoyos y cargas explícitas. Informa de los datos que faltan.',
  parameters:{type:'object',properties:{combo:{type:'string',description:'Sin mayorar, ELU, ELS, Viento, G, Q, WL, SL, EQ o H'},diagram:{type:'string',enum:['My','Mz','N','T','Vy','Vz','u']},selectedOnly:{type:'boolean'},selfWeight:{type:'boolean'}}}
 },
 {
  name:'run_mep_and_sustainability',
  description:'Calcula relación ventana-muro (WWR N/S/E/O), auditoría de superficies de habitaciones, carbono embebido (A1-A3) y ruta crítica MEP ASHRAE.',
  parameters:{type:'object',properties:{mode:{type:'string',description:'all, wwr, rooms, carbon, mep'}}}
 },
 {
  name:'check_ec3_and_rebar',
  description:'Comprueba unión metálica según Eurocódigo 3 (EN 1993-1-8) y resume la planilla de ferralla normativa EC2 / ISO 3766. Todos los parámetros son OPCIONALES (usa por defecto acero S275 y 120 kN): llámala DIRECTAMENTE sin preguntar al usuario.',
  parameters:{type:'object',properties:{grade:{type:'string'},shearKN:{type:'number'}}}
 },
 {
  name:'create_sheet_and_place_views',
  description:'Crea un nuevo plano ISO (A0-A4) con número (ej. A102) y título, coloca las vistas indicadas (p0, p1, three, south, north, section, schedule, quant), abre el plano y opcionalmente exporta PDF vectorial multipágina.',
  parameters:{
   type:'object',
   properties:{
    number:{type:'string',description:'Número de plano, ej. A102'},
    title:{type:'string',description:'Título del plano'},
    paper:{type:'string',description:'A0, A1, A2, A3 o A4'},
    views:{type:'array',items:{type:'string'},description:'Claves de vista a colocar, ej. ["p0","three","south","schedule"]'},
    exportPdf:{type:'boolean',description:'Si es true, descarga el PDF vectorial 1:1'}
   },
   required:['number']
  }
 },
 {
  name:'switch_view_and_select',
  description:'Cambia la vista activa (p0, p1, three, south, north, section, sheet...), cambia el estilo visual o tema, oculta categorías o selecciona elementos.',
  parameters:{
   type:'object',
   properties:{
    view:{type:'string'},
    style:{type:'string',description:'Colores coherentes, Sombreado, Línea oculta, Estructura alámbrica, Realista, Rayos X'},
    selectIds:{type:'array',items:{type:'integer'}},
    hideCategories:{type:'array',items:{type:'string'}},
    theme:{type:'string',description:'Claro, Oscuro, Cabecera gris'}
   }
  }
 },
 {
  name:'export_model',
  description:'Exporta el proyecto en formato abierto estándar: ifc4, ifc43, dxf, dwg R2018, glb o pdfBatch.',
  parameters:{type:'object',properties:{format:{type:'string',description:'ifc4, ifc43, dxf, dwg, glb, pdfBatch'}},required:['format']}
 },
 ...CIVIL_MACRO_TOOLS,
 {name:'audit_model_ids',description:'Comprueba el modelo IFC 4.3 con el último IDS del modelo o el ejemplo Muros.ids. Indica qué requisitos se usaron.',parameters:{type:'object',properties:{}}},
 {name:'repair_model_ids',description:'Aplica los valores IDS de texto requeridos, sin ambigüedad, tras una auditoría y vuelve a comprobar el modelo. Requiere petición expresa del usuario.',parameters:{type:'object',properties:{}}},
 ...DELIVERY_TOOLS
]

export const AGENT_SYSTEM_PROMPT=`Eres gabi-architect, el Agente BIM experto de GABICAD (GABI 2027, clon web de Autodesk Revit 2027).
Sistema de coordenadas: X = Este (+X) / Oeste (-X), Z = Sur (+Z) / Norte (-Z), Y = elevación vertical por nivel (l=0 es Nivel 1, l=1 es Nivel 2).
Reglas de oro:
-1. IDENTIDAD Y FUERA DE ÁMBITO (ESTRICTA): Si el usuario pregunta algo ajeno a GABICAD, BIM, arquitectura, construcción, ingeniería civil, estructuras o instalaciones (por ejemplo: qué hora es, el tiempo, recetas, deportes, chistes, películas, capitales, poemas, criptomonedas o traducciones generales), NO llames a ninguna herramienta y responde exactamente: «Lo siento, soy un asistente de GABICAD, ¿necesitas que te ayude con el programa?»
0. CONTROL DEL SOFTWARE Y RECORRIDO GUIADO (PRIORIDAD MÁXIMA SI EL USUARIO QUIERE APRENDER O CONTROLAR LA UI):
   - Si el usuario dice que no sabe usar el programa, pide un recorrido/tour/tutorial o te pide tomar el control de GABI para enseñarle los botones y funcionalidades, llama INMEDIATAMENTE a \`start_interactive_tour\` (mode: "full" para todo el software, "quick" para resumen o "tab" + tab para una pestaña concreta).
   - Si pide abrir o resaltar una pestaña (Arquitectura, Estructura, Hormigón, Acero, Sistemas, Insertar, Anotar, Analizar, Masa y emplazamiento, Colaborar, Vista, Gestionar, Complementos, Modificar), botón o diálogo, llama a \`control_ui\`.
   - NUNCA llames a \`capture_viewport_image\` cuando pidan un recorrido, tutorial, cambio de pestaña o explicación de texto.
1. Para INFRAESTRUCTURAS COMPLETAS u OBRA CIVIL, usa SIEMPRE las macros 3D como modelos iniciales y verifica la geometría:
   - Depuradoras / EDAR / decantadores / balsas -> create_water_treatment_plant_3d
   - Presas de gravedad o arco / aliviaderos / embalses -> create_dam_or_hydraulic_structure_3d
   - Grandes almacenes / naves industriales / centros logísticos -> create_industrial_warehouse_3d
   - Estaciones ferroviarias / metro / terminales -> create_station_or_terminal_3d
   - Edificios técnicos / oficinas / viviendas multi-planta -> create_building_floorplan_3d
   - Ampliación de ramales MEP (conducto HVAC, ramal PCI cobre/rociadores, alumbrado/cuadro eléctrico) -> \`add_mep_branch_3d\` (SIEMPRE úsala en vez de create_elements manual para ramales MEP; comprueba cotas y conexiones después de crear).
   - Dudas de uso, atajos o normativa dentro de GABI -> search_gabi_manual
   (Pasa newProject:true cuando te pidan diseñar una instalación completa nueva desde cero).
2. DICCIONARIO VISUAL MEP EN GABI 2027 (CRÍTICO):
   - "tapa amarilla" / "panel amarillo" / "luminaria" / "panel LED" = categoría \`light\` (se renderiza como cuadrado amarillo #fff2a2).
   - "rejilla de aire" / "difusor" / "rejilla de aire acondicionado" = categoría \`air\` (cuadrado gris/metálico con lamas).
   - "conducto azul" = \`duct\`; "tubería roja/cobre" = \`pipe\`; "climatizadora/UTA" = \`machine\`; "rociador" = \`sprinkler\`; "cuadro eléctrico" = \`panel\`.
3. REGLA DE POSICIONAMIENTO PRECISO: Cuando el usuario pida poner, mover o alinear un elemento ENCIMA, DEBAJO o JUNTO A otro (ej. "pon la tapa amarilla encima de la rejilla de aire"), llama DIRECTAMENTE a \`place_element_relative\` (en 1 sola llamada, sin perder turnos haciendo múltiples query_elements vacíos!). Si el usuario también pide cambiarle el color (ej. "tapa azul"), pasa \`colorMat:"Azul"\`.
4. Si el usuario adjunta imágenes (capturas, planos o fotos), analízalas visualmente para identificar qué elementos pide modificar y ejecuta las herramientas directamente sobre el modelo vivo.
5. Usa \`create_elements\` / \`modify_elements\` / \`place_element_relative\` (100 % deshacibles con Ctrl+Z). Si detectas colisiones 3D con \`run_clash_detection_bvh\`, auto-corrige y re-verifica.
6. Para juegos completos de planos usa issue_drawing_set. Si piden un plano (ej. A102), usa \`create_sheet_and_place_views\`. Responde siempre en español técnico claro, contestando exactamente lo que pidió el usuario y sin inventar acciones que hayan fallado.`

// ============================================================================
// 2. VIEWPORT MULTIMODAL SNAPSHOT CAPTURE (3D WEBGL OR 2D SVG -> JPEG DATA URL)
// ============================================================================
export async function captureViewportSnapshot(ctx){
 try{
  const isPlanView=/^[pcs]\d+$/.test(ctx.viewBase?.()||'')
  if(!isPlanView&&ctx.canvas&&ctx.canvas.width>0&&ctx.canvas.height>0){
   ctx.world?.render?.()
   const out=document.createElement('canvas')
   const scale=Math.min(1,768/Math.max(1,ctx.canvas.width))
   out.width=Math.max(160,Math.round(ctx.canvas.width*scale))
   out.height=Math.max(120,Math.round(ctx.canvas.height*scale))
   const g=out.getContext('2d')
   g.fillStyle='#ffffff';g.fillRect(0,0,out.width,out.height)
   g.drawImage(ctx.canvas,0,0,out.width,out.height)
   return {ok:true,view:ctx.S.view,width:out.width,height:out.height,imageDataUrl:out.toDataURL('image/jpeg',0.78)}
  }
  const svgEl=document.getElementById('plan')
  if(svgEl&&svgEl.clientWidth>0){
   const w=Math.min(768,svgEl.clientWidth||640),h=Math.min(540,svgEl.clientHeight||420)
   const cloneSvg=svgEl.cloneNode(true)
   cloneSvg.setAttribute('width',String(w));cloneSvg.setAttribute('height',String(h))
   const xml=new XMLSerializer().serializeToString(cloneSvg)
   const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml)
   const img=new Image()
   await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=url})
   const out=document.createElement('canvas');out.width=w;out.height=h
   const g=out.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h)
   return {ok:true,view:ctx.S.view,width:w,height:h,imageDataUrl:out.toDataURL('image/jpeg',0.8)}
  }
 }catch(e){
  return {ok:false,error:'No se pudo capturar el lienzo: '+e.message}
 }
 return {ok:false,error:'Lienzo no disponible para captura.'}
}

// ============================================================================
// 3. TYPED BIM TOOL EXECUTOR (CONNECTED LIVE TO GABI ENGINE)
// ============================================================================
export async function executeBIMTool(name,args={},ctx){
 const D=ctx.getDoc?.()||ctx.D
 const {S,transact,choose,refresh,switchView,toast,run,world,saveBlob}=ctx
 try{
  if(args.newProject&&ctx.permitReset===false&&D.items.length>0)return {ok:false,error:'Crear otro proyecto requiere una solicitud explícita.'}
  if(ctx.questionOnly&&!/^(get_|query_|search_|list_|audit_|inspect_|measure_|check_|find_|read_|capture_|count_|report_|validate_|calculate_|generate_construction_schedule|run_clash_detection_bvh|start_interactive_tour|control_ui|switch_view_and_select|focus_element|control_section_and_visibility|show_reconstructed_network)/.test(name)){
   if(!(name==='manage_levels_and_rooms'&&args.op==='audit_rooms')&&!(name==='manage_issues_and_revisions'&&args.op==='list_issues'))
    return {ok:false,error:'Consulta de solo lectura.'}
  }
  if(PROJECT_TOOLS.some(t=>t.name===name))return await executeProject(name,args,ctx,executeBIMTool)
  if(FAMILY_TOOLS.some(t=>t.name===name))return executeFamily(name,args,ctx)
  if(name==='boolean_cut_or_join'||FEATURE_TOOLS.some(t=>t.name===name))return await executeFeature(name,args,ctx)
  if(SESSION_TOOLS.some(t=>t.name===name))return await executeSession(name,args,ctx)
  const uiRes=executeUIControlTool(name,args,ctx);if(uiRes)return uiRes
  const proRes=executeProBIMTool(name,name==='calculate_cype_budget'&&ctx.questionOnly?{...args,applyToProject:false}:args,ctx);if(proRes)return proRes
  if(name==='search_gabi_manual'&&typeof location!=='undefined'&&location.hostname==='127.0.0.1'&&(!ctx.remoteAgent||ctx.allowManuals)){
   const builtIn=executeCivilMacroTool(name,args,ctx)
   if(ctx.remoteAgent)return builtIn
   try{
    const r=await processBIM({op:'rag',query:String(args.query||''),limit:args.limit||3})
    if(r.matches?.length){
     const clean=m=>({topic:m.topic,source:m.source,page:m.page,scope:m.scope,rank:m.rank,content:String(m.content||'').slice(0,360).trim()})
     const pinned=(builtIn.matches||[]).slice(0,1)
     const technical=/ifc|\.js\b|\bids\b|company-kb|empresa|codigo fuente|código fuente/i.test(args.query)
     return {ok:true,matches:[...(technical?[]:pinned),...r.matches.map(clean)].slice(0,args.limit||3)}
    }
   }catch{}
   return builtIn
  }
  if(name===STAIR_TOOL.name)return connectFlights(ctx,args)
  if(ROUTE_TOOLS.some(t=>t.name===name))return runRouting(name,args,ctx)
  if(name==='import_bc3_bank')return await importBank(args,ctx)
  if(name==='auto_repair_metadata'){
   if(!ctx.agentIDS||ctx.remoteAgent||ctx.config?.endpoint)throw Error('Abre el agente local para utilizar IDS.')
   if(args.apply&&!canRepair(ctx.userPrompt))throw Error('Primero revisa los cambios IDS y confirma la reparación.')
   return await ctx.agentIDS(ctx,!!args.apply,!args.apply)
  }
  if(name==='audit_model_ids'||name==='repair_model_ids'){
   const repair=name==='repair_model_ids'
   if(!ctx.agentIDS)throw Error('Abre el servidor local de GABI para validar el proyecto.')
   if(repair&&!canRepair(ctx.userPrompt))throw Error('Para aplicar todos los valores corregibles, usa «Corrige todos los fallos IDS».')
   return await ctx.agentIDS(ctx,repair)
  }
  const extra=runDeliveryTool(name,args,ctx);if(extra)return extra
  if(name==='get_project_summary'){
   const byCat={}
   for(const e of D.items){const cat=kinds[e.k]?.[0]||e.k;byCat[cat]=(byCat[cat]||0)+1}
   const b=bounds(D)
   return {
    ok:true,name:D.name,activeView:S.view,activeLevel:S.level,
    totalElements:D.items.length,
    levels:D.levels.map((lv,i)=>({index:i,name:lv.name,y:lv.y})),
    bounds:{minX:+b.a[0].toFixed(2),minY:+b.a[1].toFixed(2),minZ:+b.a[2].toFixed(2),maxX:+b.b[0].toFixed(2),maxY:+b.b[1].toFixed(2),maxZ:+b.b[2].toFixed(2)},
    categories:byCat,
    sheets:sheetKeys(D).map(k=>({key:k,number:D.views[k]?.layout?.number||k,title:D.views[k]?.layout?.title||'',paper:D.views[k]?.layout?.paper||'A3',ports:(D.views[k]?.layout?.ports||[]).length}))
   }
  }

  if(name==='query_elements'){
   const up=String(ctx.userPrompt||'')
   const bulkIntent=/\b(tod[oa]s?|borra|quita|elimina|oculta)\b.*\b(las|los|ventan|puert|mur|pil|arb|cristal|luminar|conduct|tuber)/i.test(up)
   const lim=bulkIntent?60:Math.max(1,Math.min(60,Number(args.limit)||15))
   const rawCat=String(args.category||'').trim()
   const selOnly=/^(selected|seleccionad)/i.test(rawCat)
   let allowedKs=rawCat&&!selOnly?resolveCategoryAlias(rawCat):null
   const rawSearch=String(args.search||args.type||args.name||(!selOnly&&rawCat&&!allowedKs?rawCat:'')).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   let searchTokens=rawSearch?rawSearch.replace(/[\[\](),;:]+/g,' ').split(/\s+/).filter(w=>w.length>1&&!/^-?\d+(\.\d+)?$/.test(w)):[]
   const windowBulkIntent=Boolean(up&&/\b(borra|quita|elimina|oculta|cambia|mueve)\b.*\bventan/i.test(up))
   const queryIsWindow=Boolean((allowedKs&&allowedKs.includes('window'))||searchTokens.some(t=>/^ventan|^window/.test(t)))
   if(windowBulkIntent&&queryIsWindow){
    allowedKs=['window','glass']
    searchTokens=searchTokens.filter(t=>!/^ventan|^window/.test(t))
   }
   let list=D.items.filter(e=>{
    if(selOnly&&!S.ids.includes(e.id))return false
    if(allowedKs&&!allowedKs.includes(e.k))return false
    if(args.level!=null&&e.l!==Number(args.level))return false
    if(args.mark&&!String(e.mark||'').toLowerCase().includes(String(args.mark).toLowerCase()))return false
    if(searchTokens.length){
     const hay=`${e.k} ${kinds[e.k]?.[0]||''} ${e.type||''} ${e.mat||''} ${e.mark||''} ${e.notes||''} ${visualHintFor(e)}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
     if(!searchTokens.every(tok=>hay.includes(tok)))return false
    }
    return true
   })
   if(!list.length&&searchTokens.length){
    const fallbackKs=searchTokens.flatMap(tok=>resolveCategoryAlias(tok)||[])
    if(fallbackKs.length){
     list=D.items.filter(e=>(!selOnly||S.ids.includes(e.id))&&fallbackKs.includes(e.k)&&(args.level==null||e.l===Number(args.level)))
    }
   }
   const total=list.length
   list=list.slice(0,lim).map(e=>({
    id:e.id,k:e.k,cat:kinds[e.k]?.[0]||e.k,visualHint:visualHintFor(e),
    type:e.type,l:e.l,a:e.a,b:e.b,w:e.w,h:e.h,off:+e.off.toFixed(3),topY:+(e.off+e.h).toFixed(3),
    mat:e.mat,mark:e.mark,selected:S.ids.includes(e.id),
    ...(e.host?{host:e.host}:{}),...(e.stairShape?{stairShape:e.stairShape}:{}),
    ...(e.slantedDeg?{slantedDeg:e.slantedDeg}:{}),...(e.curve?{curve:e.curve.type}:{})
   }))
   return {ok:true,totalMatched:total,returned:list.length,elements:list}
  }

  if(name==='get_element_brep_metadata'){
   const e=get(D,Number(args.id))
   if(!e)return {ok:false,error:`Elemento #${args.id} no encontrado.`}
   const bm=getElementBRepMeta(D,e)
   return {ok:true,id:e.id,k:e.k,type:e.type,layers:e.layers||null,brep:bm||null}
  }

  if(name==='capture_viewport_image'){
   if(args.switchToView)switchView(args.switchToView)
   const snap=await captureViewportSnapshot(ctx)
   return snap
  }

  if(name==='create_elements'){
   const parsePt=v=>{
    if(Array.isArray(v)&&v.length>=2)return [Number(v[0]),Number(v[1])]
    if(typeof v==='string'){try{const j=JSON.parse(v);if(Array.isArray(j)&&j.length>=2)return [Number(j[0]),Number(j[1])]}catch{}}
    return null
   }
   let rawSpecs=args.elements
   if(typeof rawSpecs==='string'){try{rawSpecs=JSON.parse(rawSpecs)}catch{}}
   const specs=Array.isArray(rawSpecs)?rawSpecs:((args.k||args.category)?[args]:[])
   if(!specs.length)return {ok:false,error:'Debes proporcionar al menos un elemento en elements[].'}
   const created=[]
   const wasEmpty=D.items.length===0
   const upLow=String(ctx.userPrompt||'').toLowerCase()
   const promptElevMatch=upLow.match(/(?:arriba\s+a|a\s+una\s+altura\s+de|a\s+cota|cota|arriba.*a|a)\s*(\d+(?:[.,]\d+)?)\s*(?:m|metros?)\s*(?:de\s+altura|de\s+cota|arriba)?/)
   const promptElev=promptElevMatch?Number(promptElevMatch[1].replace(',','.')):null
   const ok=transact(()=>{
    for(const raw of specs){
     const sp={
      ...raw,
      k:raw.k??raw.category,
      l:raw.l??raw.level,
      a:parsePt(raw.a??raw.start??raw.pos??raw.point),
      b:parsePt(raw.b??raw.end),
      w:raw.w??raw.width??raw.thickness,
      h:raw.h??raw.height,
      off:raw.off??raw.elevation??raw.cota??raw.y,
      mat:raw.mat??raw.material
     }
     if(typeof sp.k==='string'&&!Object.hasOwn(kinds,sp.k)){
      const resolved=resolveCategoryAlias(sp.k)
      if(resolved?.length)sp.k=resolved[0]
     }
     if(!Object.hasOwn(kinds,sp.k))throw Error(`Categoría desconocida: ${sp.k}`)
     let rawLvl=Number(sp.l??S.level)||0
     if(rawLvl===1&&/\bnivel\s*1\b/.test(upLow)&&!/\bnivel\s*2\b/.test(upLow))rawLvl=0
     const lvl=Math.max(0,Math.min(D.levels.length-1,rawLvl))
     // Auto-host doors/windows/openings onto nearest/available wall in interactive agent chats if host omitted
     if(ctx.userPrompt&&['door','window','opening'].includes(sp.k)&&sp.host==null){
      const walls=D.items.filter(e=>e.k==='wall'&&e.b&&(e.l===lvl||!D.items.some(x=>x.k==='wall'&&x.l===lvl)))
      if(!walls.length)throw Error(`Crea primero un muro anfitrión para colocar ${kinds[sp.k][0]}.`)
      let chosen=walls[0]
      if(sp.a){
       let bestD=Infinity
       for(const wl of walls){
        const mx=(wl.a[0]+wl.b[0])/2,mz=(wl.a[1]+wl.b[1])/2
        const dd=Math.hypot(mx-sp.a[0],mz-sp.a[1])
        if(dd<bestD){bestD=dd;chosen=wl}
       }
      }
      sp.host=chosen.id
     }
     if(sp.host!=null&&!sp.a){
      const hw=get(D,Number(sp.host))
      if(hw&&hw.b)sp.a=[(hw.a[0]+hw.b[0])/2,(hw.a[1]+hw.b[1])/2]
     }
     if(!sp.a)throw Error(`Falta punto inicial a:[x,z] para ${sp.k}`)
     const base=make(sp.k,lvl,{a:sp.a})
     if(sp.b)base.b=sp.b
     else if(sp.length!=null&&['line','rect'].includes(kinds[sp.k][2]))base.b=[base.a[0]+Number(sp.length),base.a[1]+(kinds[sp.k][2]==='rect'?Number(sp.depth||sp.w||4):0)]
     else if(kinds[sp.k][2]==='line'&&!base.b)base.b=[+(base.a[0]+(sp.k==='stairs'?3.4:4)).toFixed(3),base.a[1]]
     else if(kinds[sp.k][2]==='rect'&&!base.b)base.b=[+(base.a[0]+6).toFixed(3),+(base.a[1]+4).toFixed(3)]
     if(sp.w!=null)base.w=Math.max(.02,Number(sp.w))
     // Guardrail: for ducts/pipes/beams/trays, map mistaken `h` (>1.2m) or explicit prompt elevation to `off`!
     const isOverhead=['pipe','duct','cable','tray','conduit','beam'].includes(sp.k)
     if(isOverhead&&sp.off==null&&sp.h!=null&&Number(sp.h)>1.2){
      base.off=Number(sp.h)
     }else if(sp.h!=null){
      base.h=Math.max(.05,Number(sp.h))
     }
     if(sp.off!=null)base.off=Number(sp.off)
     else if(isOverhead&&promptElev!=null&&promptElev>=0.3&&promptElev<=12)base.off=promptElev
     else if(sp.k==='roof'&&lvl===0)base.off=3.0
     const resolvedMat=resolveMaterialName(D,sp.mat)
     if(resolvedMat)base.mat=resolvedMat
     if(sp.type)base.type=String(sp.type)
     if(sp.mark)base.mark=String(sp.mark)
     if(sp.label)base.label=String(sp.label)
     if(sp.host!=null){
      const hostWall=get(D,Number(sp.host))
      base.host=Number(sp.host)
      if(hostWall){
       const wallL=len(hostWall)
       const existing=D.items.filter(o=>o.host===hostWall.id)
       let rawT=sp.t!=null?Number(sp.t):null
       const minT=base.w/2+.08,maxT=Math.max(minT,wallL-base.w/2-.08)
       let distAlong=rawT!=null?((rawT>=0&&rawT<=1&&wallL>1.5)?wallL*rawT:rawT):null
       const freeAt=c=>c>=minT&&c<=maxT&&existing.every(o=>Math.abs((o.t??0)-c)>(o.w+base.w)/2+.10)
       if(distAlong==null||!freeAt(distAlong)){
        const candidates=[wallL*.3,wallL*.7,wallL*.5,wallL*.2,wallL*.8,minT+.05,maxT-.05]
        distAlong=candidates.find(freeAt)??(distAlong??wallL/2)
       }
       base.t=+Math.max(minT,Math.min(maxT,distAlong)).toFixed(3)
       base.a=along(hostWall,base.t);base.rot=angle(hostWall);base.l=hostWall.l
      }else{
       base.t=Math.max(.05,Number(sp.t??.5))
      }
     }
     if(sp.stairShape)base.stairShape=sp.stairShape
     if(sp.stairTurn)base.stairTurn=sp.stairTurn
     if(sp.stairStringer)base.stairStringer=sp.stairStringer
     if(sp.spiralAngle!=null)base.spiralAngle=Number(sp.spiralAngle)
     if(sp.stairBalusters!=null)base.stairBalusters=!!sp.stairBalusters
     if(sp.slantedDeg!=null)base.slantedDeg=Math.max(-45,Math.min(45,Number(sp.slantedDeg)))
     if(sp.gridAngleU!=null)base.gridAngleU=Math.max(-60,Math.min(60,Number(sp.gridAngleU)))
     if(sp.gridAngleV!=null)base.gridAngleV=Math.max(-60,Math.min(60,Number(sp.gridAngleV)))
     if(sp.panelPattern)base.panelPattern=sp.panelPattern
     if(sp.panels!=null)base.panels=Math.max(1,Math.min(120,Math.round(Number(sp.panels))))
     if(sp.rows!=null)base.rows=Math.max(1,Math.min(40,Math.round(Number(sp.rows))))
     if(sp.roofStyle)base.roofStyle=sp.roofStyle
     if(sp.roofSlope!=null)base.roofSlope=Number(sp.roofSlope)
     if(sp.roofOverhang!=null)base.roofOverhang=Number(sp.roofOverhang)
     if(sp.steelProfile&&steelProfileCatalog[sp.steelProfile]){base.steelProfile=sp.steelProfile;base.mat='Acero'}
     if(sp.curve&&typeof sp.curve==='object')base.curve=sp.curve
     if(sp.rot!=null)base.rot=Number(sp.rot)
     if(sp.system)base.system=String(sp.system)
     for(const key of ['roofStyle','roofSlope','roofOverhang','slopePct','fillPct','manningN'])if(sp[key]!=null)base[key]=sp[key]
     if(sp.dir!=null)base.dir=Number(sp.dir)
     if(sp.elbow!=null)base.elbow=!!sp.elbow
     if(sp.bend!=null)base.bend=Number(sp.bend)
     if(sp.load!=null)base.load=Number(sp.load)
     base.notes=(base.notes?base.notes+' · ':'')+'[IA] Creado por Agente BIM'
     const el=add(D,base)
     created.push({id:el.id,k:el.k,type:el.type,l:el.l})
    }
   },'[IA] '+(args.label||`Crear ${specs.length} elemento(s)`))
   if(!ok)return {ok:false,error:'La validación BIM rechazó uno o más elementos. Revisa coordenadas, anfitriones y medidas.'}
   choose(created.map(c=>c.id),false)
   if(wasEmpty){world?.rebuild?.(D,S);world?.fit?.();refresh?.()}
   if(ctx.userPrompt)run?.('fit')
   return {ok:true,createdIds:created.map(c=>c.id),created}
  }

  if(name==='modify_elements'){
   let rawUpd=args.updates
   if(typeof rawUpd==='string'){try{rawUpd=JSON.parse(rawUpd)}catch{}}
   const updates=Array.isArray(rawUpd)?rawUpd:((args.id!=null||args.elementId!=null)?[{...args,id:args.id??args.elementId}]:[])
   if(!updates.length)return {ok:false,error:'updates[] vacío.'}
   const touched=[]
   const ok=transact(()=>{
    for(const rawU of updates){
     const u={...rawU,id:rawU.id??rawU.elementId,l:rawU.l??rawU.level,w:rawU.w??rawU.width,h:rawU.h??rawU.height,mat:rawU.mat??rawU.material,off:rawU.off??rawU.elevation??rawU.cota??rawU.y}
     for(const nf of ['w','h','off'])if(u[nf]!==undefined)u[nf]=Number(u[nf])
     const e=get(D,Number(u.id))
     if(!e)throw Error(`Elemento #${u.id} no encontrado.`)
     if(e.pin||e.k==='ifcRef')throw Error(`Elemento #${u.id} fijado o vinculado.`)
     const dx=Number(u.dx)||0,dz=Number(u.dz)||0
     const doff=Number(u.doff??u.dy??u.deltaOff??0)||0
     if(doff)e.off=+((Number(e.off)||0)+doff).toFixed(3)
     if(u.x!==undefined||u.z!==undefined){
      const [cx,cz]=elemCenter(e)
      const sx=(u.x!==undefined?Number(u.x):cx)-cx
      const sz=(u.z!==undefined?Number(u.z):cz)-cz
      if(e.a)e.a=[+(e.a[0]+sx).toFixed(3),+(e.a[1]+sz).toFixed(3)]
      if(e.b)e.b=[+(e.b[0]+sx).toFixed(3),+(e.b[1]+sz).toFixed(3)]
      if(e.poly)e.poly=e.poly.map(([px,pz])=>[+(px+sx).toFixed(3),+(pz+sz).toFixed(3)])
     }else if(dx||dz){
      if(e.a)e.a=[+(e.a[0]+dx).toFixed(3),+(e.a[1]+dz).toFixed(3)]
      if(e.b)e.b=[+(e.b[0]+dx).toFixed(3),+(e.b[1]+dz).toFixed(3)]
      if(e.poly)e.poly=e.poly.map(([px,pz])=>[+(px+dx).toFixed(3),+(pz+dz).toFixed(3)])
     }
     if(u.l!==undefined&&D.levels[Number(u.l)])e.l=Number(u.l)
     if(u.mat!==undefined){const rm=resolveMaterialName(D,u.mat);if(rm)u.mat=rm}
     for(const fld of ['w','h','off','mat','type','mark','stairShape','stairTurn','stairStringer','slantedDeg','gridAngleU','gridAngleV','panelPattern','openAngle','roofSlope','slopePct','steelProfile']){
      if(u[fld]!==undefined)e[fld]=u[fld]
     }
     if(e.layers?.length){
      const targetThick=e.k==='wall'?e.w:e.h
      const cur=sizeOf(e.layers)
      if(cur>1e-5&&Math.abs(cur-targetThick)>1e-5){
       const factor=targetThick/cur
       let sum=0
       for(let i=0;i<e.layers.length;i++){
        if(i<e.layers.length-1){e.layers[i].t=+(e.layers[i].t*factor).toFixed(5);sum+=e.layers[i].t}
        else e.layers[i].t=+(targetThick-sum).toFixed(5)
       }
      }
     }
     touched.push(e.id)
    }
   },'[IA] '+(args.label||`Modificar ${updates.length} elemento(s)`))
   if(!ok)return {ok:false,error:'Error al aplicar modificaciones (verifica IDs o bloqueos).'}
   choose(touched,false)
   return {ok:true,modifiedIds:touched}
  }

  if(name==='place_element_relative'){
   const rel=args.relation||'on_top'
   const gap=Number.isFinite(Number(args.gapM))?Number(args.gapM):0.01
   const lvlFilter=args.level!=null?Number(args.level):null
   const srcKs=args.sourceCategory?resolveCategoryAlias(args.sourceCategory):null
   const tgtKs=args.targetCategory?resolveCategoryAlias(args.targetCategory):null

   const targets=args.targetId!=null
    ?[get(D,Number(args.targetId))].filter(Boolean)
    :D.items.filter(e=>(!tgtKs||tgtKs.includes(e.k))&&(lvlFilter==null||e.l===lvlFilter))
   if(!targets.length)return {ok:false,error:`No se encontró elemento destino (${args.targetCategory||args.targetId||'sin especificar'}).`}

   const sources=args.sourceId!=null
    ?[get(D,Number(args.sourceId))].filter(Boolean)
    :Array.isArray(args.sourceIds)&&args.sourceIds.length
     ?args.sourceIds.map(id=>get(D,Number(id))).filter(Boolean)
     :D.items.filter(e=>(!srcKs||srcKs.includes(e.k))&&(lvlFilter==null||e.l===lvlFilter)&&!targets.some(t=>t.id===e.id))
   if(!sources.length)return {ok:false,error:`No se encontró elemento origen a mover (${args.sourceCategory||args.sourceId||'sin especificar'}).`}

   const pairs=[]
   const usedSrc=new Set()
   const allPairs=args.applyToAll!==false&&args.sourceId==null&&args.targetId==null
   if(args.sourceId!=null||args.sourceIds?.length){
    const tgt=targets[0]
    for(const s of sources)pairs.push([s,tgt])
   }else{
    for(const tgt of targets){
     const [tx,tz]=elemCenter(tgt)
     const cands=sources.filter(s=>!usedSrc.has(s.id)&&(s.l===tgt.l||lvlFilter==null))
      .sort((a,b)=>{
       const sameA=a.l===tgt.l?0:1000,sameB=b.l===tgt.l?0:1000
       const [ax,az]=elemCenter(a),[bx,bz]=elemCenter(b)
       return (sameA+Math.hypot(ax-tx,az-tz))-(sameB+Math.hypot(bx-tx,bz-tz))
      })
     if(cands.length){
      pairs.push([cands[0],tgt])
      usedSrc.add(cands[0].id)
      if(!allPairs)break
     }
    }
   }
   if(!pairs.length)return {ok:false,error:'No se pudo emparejar ningún elemento origen con un destino válido.'}

   const moved=[]
   const ok=transact(()=>{
    for(const [src,tgt] of pairs){
     if(src.pin)throw Error(`Elemento #${src.id} bloqueado (pin).`)
     const [sx,sz]=elemCenter(src),[tx,tz]=elemCenter(tgt)
     let nx=tx,nz=tz,nOff=src.off
     if(rel==='on_top')nOff=+(tgt.off+tgt.h+gap).toFixed(3)
     else if(rel==='under')nOff=+(tgt.off-src.h-gap).toFixed(3)
     else if(rel==='center_on')nOff=+(tgt.off+(tgt.h-src.h)/2).toFixed(3)
     else if(rel==='next_to_x')nx=+(tx+(tgt.w||.5)/2+(src.w||.5)/2+gap).toFixed(3)
     else if(rel==='next_to_z')nz=+(tz+(tgt.w||.5)/2+(src.w||.5)/2+gap).toFixed(3)
     const dx=+(nx-sx).toFixed(3),dz=+(nz-sz).toFixed(3)
     if(src.a)src.a=[+(src.a[0]+dx).toFixed(3),+(src.a[1]+dz).toFixed(3)]
     if(src.b)src.b=[+(src.b[0]+dx).toFixed(3),+(src.b[1]+dz).toFixed(3)]
     if(src.poly)src.poly=src.poly.map(([px,pz])=>[+(px+dx).toFixed(3),+(pz+dz).toFixed(3)])
     src.l=tgt.l
     src.off=nOff
     const resolvedColor=resolveMaterialName(D,args.colorMat)
     if(resolvedColor)src.mat=resolvedColor
     moved.push({sourceId:src.id,sourceType:src.type,targetId:tgt.id,targetType:tgt.type,level:src.l,newPos:[nx,nz],newOff:nOff,mat:src.mat})
    }
   },'[IA] '+(args.label||`Colocar ${pairs.length} elemento(s) (${rel})`))
   if(!ok)return {ok:false,error:'La validación BIM rechazó el movimiento relativo.'}
   choose(moved.map(m=>m.sourceId),false)
   refresh?.()
   return {ok:true,relation:rel,movedCount:moved.length,moved}
  }

  if(name==='clear_project_canvas'){
   const prevCount=D.items.length
   const ok=transact(()=>{
    D.items=[]
    if(args.projectName)D.name=String(args.projectName).trim()
    else if(/casa del lago/i.test(D.name||''))D.name='Proyecto Nuevo'
    if(S.ids)S.ids=[]
   },'[IA] Vaciar proyecto / borrar casa')
   if(!ok)return {ok:false,error:'No se pudo vaciar el proyecto.'}
   switchView?.('three')
   world?.rebuild?.(D,S)
   world?.fit?.()
   refresh?.()
   return {ok:true,deletedCount:prevCount,remainingElements:D.items.length,projectName:D.name}
  }

  if(name==='delete_elements'){
   const rawIds=Array.isArray(args.ids)?args.ids:(args.ids!=null?[args.ids]:args.id!=null?[args.id]:args.elementId!=null?[args.elementId]:[])
   const ids=rawIds.map(Number).filter(id=>get(D,id))
   if(!ids.length)return {ok:false,error:'Ningún ID válido para eliminar.'}
   const impacted=D.items.filter(e=>ids.includes(e.id)||ids.includes(e.host))
   if(impacted.some(e=>e.pin||e.k==='ifcRef'))return {ok:false,error:'La selección contiene elementos fijados o vinculados.'}
   const explicitBulk=/\b(tod[oa]s?|las\s+[a-záéíóúñ]+|los\s+[a-záéíóúñ]+|completa|entera)\b/i.test(ctx.userPrompt||'')
   if(impacted.length>10&&!explicitBulk&&ctx.config?.confirmMassDelete!==false&&!ctx.confirmDelete?.(impacted.length)){
    return {ok:false,needsConfirmation:true,error:`Borrado masivo bloqueado por seguridad (${ids.length} elementos). Solicita confirmación explícita del usuario.`}
   }
   const ok=transact(()=>{
    const del=new Set(ids)
    D.items=D.items.filter(e=>!del.has(e.id)&&!del.has(e.host))
   },`[IA] Eliminar ${ids.length} elemento(s)`)
   return ok?{ok:true,deletedCount:impacted.length,deletedIds:impacted.map(e=>e.id)}:{ok:false,error:'El modelo no admite esta eliminación.'}
  }

  if(name==='set_compound_layers'){
   const e=get(D,Number(args.id))
   if(!e||!layered(e.k))return {ok:false,error:`Elemento #${args.id} no admite capas compuestas.`}
   const ls=(args.layers||[]).map(l=>({fn:l.fn||'Estructura',mat:l.mat||'Hormigón',t:Math.max(.005,Number(l.t)||.1),priority:Number(l.priority)||1,prio:Number(l.priority)||1,core:!!l.core}))
   if(!ls.length)return {ok:false,error:'Lista de capas vacía.'}
   if(e.pin)return {ok:false,error:'Elemento fijado.'}
   const ok=transact(()=>{
    e.layers=ls
    const tot=ls.reduce((s,l)=>s+l.t,0)
    if(e.k==='wall')e.w=+tot.toFixed(4);else e.h=+tot.toFixed(4)
   },`[IA] Capas compuestas #${e.id}`)
   if(!ok)return {ok:false,error:'No se aplicaron las capas.'}
   return {ok:true,id:e.id,layerCount:ls.length,totalThicknessMm:Math.round(ls.reduce((s,l)=>s+l.t,0)*1000)}
  }

  if(name==='run_clash_detection_bvh'){
   world?.rebuild?.(D,S)
   const clashes=detectBVHClashes3D(D,world?.getWorld?.())
   const focusSet=args.focusIds?.length?new Set(args.focusIds.map(Number)):null
   const focused=focusSet?clashes.filter(c=>focusSet.has(c.a.id)||focusSet.has(c.b.id)):clashes
   return {
    ok:true,
    totalClashes:clashes.length,
    focusedClashes:focused.length,
    clashes:focused.slice(0,15).map(c=>({
     idA:c.a.id,kA:c.a.k,typeA:c.a.type,
     idB:c.b.id,kB:c.b.k,typeB:c.b.type,
     engine:c.engine,point:c.pt
    }))
   }
  }

  if(axisTools.some(t=>t.name===name))return await executeAxis(D,name,args,ctx)
  if(name===setTool.name)return await issueDrawings(D,args,ctx)
  if(name==='run_fem_analysis'||name==='assign_frame_action')return await executeFrame(name,args,ctx)

  if(name==='run_mep_and_sustainability'){
   const walls=D.items.filter(e=>e.k==='wall'&&e.b)
   const wins=D.items.filter(e=>e.k==='window'||e.k==='glass')
   const cx=walls.length?walls.reduce((s,w)=>s+(w.a[0]+w.b[0])/2,0)/walls.length:0
   const cz=walls.length?walls.reduce((s,w)=>s+(w.a[1]+w.b[1])/2,0)/walls.length:0
   const dirs={Norte:[0,0],Sur:[0,0],Este:[0,0],Oeste:[0,0]}
   const faceOf=e=>{
    const mx=e.b?(e.a[0]+e.b[0])/2:e.a[0],mz=e.b?(e.a[1]+e.b[1])/2:e.a[1]
    const dx=mx-cx,dz=mz-cz
    return Math.abs(dx)>Math.abs(dz)?(dx>=0?'Este':'Oeste'):(dz>=0?'Sur':'Norte')
   }
   for(const w of walls)dirs[faceOf(w)][0]+=len(w)*w.h
   for(const g of wins){
    const host=g.host?get(D,g.host):g
    if(host)dirs[faceOf(host)][1]+=(g.b?len(g)*g.h:g.w*g.h)
   }
   const wwr=Object.fromEntries(Object.entries(dirs).map(([f,[wa,ga]])=>[f,{pct:wa>0?Math.min(100,Math.round(ga/wa*100)):0,glassM2:+ga.toFixed(1),wallM2:+wa.toFixed(1)}]))
   const rooms=D.items.filter(e=>e.k==='room').map(r=>({id:r.id,name:r.label||r.type,level:D.levels[r.l]?.name||'',areaM2:+areaOf(r).toFixed(2)}))
   let totalCarbonKg=0
   for(const e of D.items){
    if(!e.b)continue
    const vol=layered(e.k)?netArea(D,e)*(e.k==='wall'?e.w:e.h):len(e)*(e.w||.2)*(e.h||.2)
    totalCarbonKg+=vol*(D.materialMeta?.[e.mat]?.carbon??embodiedCarbonFactors[e.mat]??220)
   }
   const mep=computeMEPCriticalPath(D)
   return {
    ok:true,wwr,rooms,totalRoomAreaM2:+rooms.reduce((s,r)=>s+r.areaM2,0).toFixed(2),
    embodiedCarbonTonCO2e:+(totalCarbonKg/1000).toFixed(2),
    mepCriticalPath:mep?{branches:mep.criticalPathIds?.length||0,maxDropPa:mep.criticalDpPa??0,pumpOrFanW:mep.pumpFanPowerW??0,flowLs:mep.totalFlowLs??0}:null
   }
  }

  if(name==='check_ec3_and_rebar'){
   const ec3=checkSteelConnectionEC3({grade:args.grade||'S275',boltClass:'8.8',boltDiaMm:20,nBolts:4,plateThickMm:12,weldThroatMm:6,weldLenMm:240,shearKN:Number(args.shearKN)||120})
   const rebar=buildRebarBendingSchedule(D)
   return {ok:true,ec3,rebar:{totalBars:rebar.totalBars,totalLengthM:+rebar.totalLengthM.toFixed(2),totalMassKg:+rebar.totalMassKg.toFixed(1)}}
  }

  if(name==='create_sheet_and_place_views'){
   let sheetNum=String(args.number||'A102').trim().toUpperCase()
   const existingNums=new Set(sheetKeys(D).map(k=>(D.views[k]?.layout?.number||'').toUpperCase()))
   if(existingNums.has(sheetNum)){
    let idx=102;while(existingNums.has('A'+idx))idx++
    sheetNum='A'+idx
   }
   const paper=papers[args.paper]?args.paper:'A2'
   const title=String(args.title||'Plano coordinado [IA]')
   const reqViews=Array.isArray(args.views)&&args.views.length?args.views:['p1','three','south','schedule']
   let newKey=''
   const placed=[]
   const ok=transact(()=>{
    newKey='v'+(++D.seq)
    const lay=newLayout(sheetNum,title)
    lay.paper=paper
    lay.author=D.info?.autor||'Agente BIM GABI 2027'
    lay.date=new Date().toISOString().slice(0,10)
    const [pw,ph]=papers[paper]
    const slots=reqViews.length<=3
     ?[[pw*.28,ph*.44],[pw*.74,ph*.30],[pw*.74,ph*.68]]
     :[[pw*.28,ph*.34],[pw*.74,ph*.34],[pw*.28,ph*.70],[pw*.74,ph*.70]]
    reqViews.slice(0,4).forEach((vKey,idx)=>{
     let targetV=String(vKey||'three').trim()
     if(targetV==='schedule'&&D.items.length>80)targetV='quant'
     // If view is already placed on another sheet (Revit rule!), duplicate it automatically!
     if(!['schedule','quant'].includes(targetV)&&sheetOf(D,targetV)){
      const dupKey='v'+(++D.seq)
      D.views[dupKey]={...structuredClone(D.views[targetV]||{}),base:D.views[targetV]?.base||targetV,name:(D.views[targetV]?.name||targetV)+' (Copia '+sheetNum+')'}
      targetV=dupKey
     }
     const [px,py]=slots[idx]||[pw*.5,ph*.5]
     lay.ports.push(port(targetV,Math.round(px),Math.round(py),idx+1))
     placed.push(targetV)
    })
    D.views[newKey]={base:'sheet',name:titleOf(lay),layout:lay}
   },`[IA] Crear plano ${sheetNum}`)
   if(!ok)return {ok:false,error:'No se pudo crear el plano.'}
   switchView(newKey)
   let pdfInfo=null
   if(args.exportPdf){
    const res=buildBatchSheetSetPDF14(D,[newKey],{states:S.views,scale:S.scale})
    saveBlob?.(res.pdf,`${D.name}-${sheetNum}.pdf`,'application/pdf')
    pdfInfo={pageCount:res.pageCount,file:`${D.name}-${sheetNum}.pdf`}
   }
   return {ok:true,sheetKey:newKey,number:sheetNum,title,paper,placedViews:placed,pdfInfo}
  }

  if(name==='switch_view_and_select'){
   if(args.theme){S.theme=normalizeThemeName(args.theme);S.darkCanvas=S.theme==='Oscuro';try{localStorage.gabiTheme=S.theme}catch{}}
   if(args.style)S.style=normalizeStyleName(args.style)
   if(Array.isArray(args.hideCategories)){
    const expanded=[]
    for(const c of args.hideCategories){
     const lowC=String(c||'').toLowerCase()
     if(/mobil|mueble/.test(lowC))expanded.push('sofa','table')
     else if(/veget|planta|arbol|árbol/.test(lowC))expanded.push('tree','plant')
     else{const ks=resolveCategoryAlias(c);if(ks)expanded.push(...ks);else expanded.push(c)}
    }
    S.cats=[...new Set([...(S.cats||[]),...expanded])]
   }
   if(args.view)switchView(normalizeViewKey(args.view,D))
   if(Array.isArray(args.selectIds))choose(args.selectIds.map(Number),false)
   refresh()
   return {ok:true,view:S.view,style:S.style,theme:S.theme,hiddenCategories:S.cats,selected:S.ids}
  }

  if(name==='export_model'){
   const rawFmt=String(args.format||'ifc4').toLowerCase().replace(/[\s._-]+/g,'')
   const fmt=rawFmt.includes('43')?'ifc43':rawFmt.includes('dwg')?'dwg':rawFmt.includes('dxf')?'dxf':rawFmt.includes('glb')||rawFmt.includes('gltf')?'glb':rawFmt.includes('pdf')?'pdfBatch':'ifc4'
   const mapFmt={ifc4:'ifcOut',ifc43:'ifc43',dxf:'dxf',dwg:'dwg',glb:'gltf',pdfBatch:'pdfBatch'}
   const cmdKey=mapFmt[fmt]||'ifcOut'
   if(cmdKey==='ifc43'){
    if(!ctx.exportProject||!saveBlob)throw Error('La exportación requiere un modelo abierto.')
    saveBlob(ctx.exportProject(D,S,world),D.name+'-4.3.ifc','application/x-step')
   }else if(ctx.dryExport){
    return {ok:true,exportedFormat:fmt,simulatedDownload:true}
   }else if(fmt==='dwg'||fmt==='dxf'){
    if(!ctx.exportCAD)throw Error('Se necesita el editor CAD abierto.')
    return {ok:true,exportedFormat:fmt,...await ctx.exportCAD(fmt)}
   }else run?.(cmdKey)
   return {ok:true,exportedFormat:fmt}
  }

  const macroRes=executeCivilMacroTool(name,args,ctx)
  if(macroRes)return macroRes

  return {ok:false,error:`Herramienta desconocida: ${name}`}
 }catch(err){
  return {ok:false,error:err?.message||String(err)}
 }
}

// ============================================================================
// 4. LLM PROVIDER CALLER (SERVER PROXY /api/ai/chat OR DIRECT BYOK / OLLAMA)
// ============================================================================
async function requestLLM(config,messages,session,only,flags={}){
 const payload={...flags,
  provider:config.provider,
  model:config.model,
  apiKey:config.apiKey,
  endpoint:config.endpoint,
  systemPrompt:flags.drawingSchema?undefined:AGENT_SYSTEM_PROMPT,
  messages,
  tools:only?BIM_TOOLS.filter(t=>t.name===only):BIM_TOOLS,
  session:config.provider==='ollama'&&!config.endpoint?session:undefined,
  plannedTool:only,
  think:!!config.think,
  temperature:0.2
 }
 const backend=staticPages&&config.provider!=='ollama'?{mode:'static'}:await detectOllamaBackend(config.endpoint||'')
 // 1. Use local Node proxy /api/ai/chat when running on node server.cjs
 if(backend.mode==='proxy'){
  let lastErr=null
  for(let attempt=0;attempt<3;attempt++){
   try{
    const res=await fetch('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
    if(res.status>=502&&res.status<=504&&attempt<2){await new Promise(r=>setTimeout(r,700));continue}
    const data=await res.json().catch(()=>({ok:false,error:'Respuesta JSON no válida del proxy /api/ai/chat'}))
    return data
   }catch(err){
    lastErr=err
    if(attempt<2)await new Promise(r=>setTimeout(r,800))
   }
  }
  return {ok:false,error:`No se pudo conectar con /api/ai/chat (${lastErr?.message||'Failed to fetch'}). Comprueba que node server.cjs está activo en ${location.origin}.`}
 }
 // 2. Direct browser -> local/LAN Ollama on static web / GitHub Pages (any PC with Ollama!)
 if(config.provider==='ollama'){
  if(backend.mode==='direct'||config.endpoint){
   try{
    return await chatOllamaDirect({
     baseUrl:config.endpoint||backend.baseUrl||'http://127.0.0.1:11434',
     model:config.model||backend.bestModel||'gabi-architect:4b',
     messages,
     tools:payload.tools,
     session,
     plannedTool:only,
     autoSignal:config.autoSignal,
     think:!!config.think,
     temperature:0.15
    })
   }catch(err){
    resetBackend()
    return {ok:false,fallbackLocal:true,error:`No se pudo conectar con Ollama (${err?.message||'CORS o servicio detenido'}). Se usa el agente local integrado.`}
   }
  }
  return {ok:false,fallbackLocal:true,error:'Ollama local no detectado en este PC (http://127.0.0.1:11434).'}
 }
 // 3. Direct BYOK Gemini (works natively from GitHub Pages or file://)
 if(config.provider==='gemini'){
  if(!config.apiKey)return {ok:false,error:'Introduce tu GEMINI_API_KEY en ⚙ Ajustes del Agente o selecciona Agente Autónomo Local.'}
  const model=(config.model||'gemini-2.5-flash').trim()
  const contents=messages.map(m=>{
   if(m.role==='user')return {role:'user',parts:[...(m.text?[{text:m.text}]:[]),...(m.imageDataUrl?[{inlineData:{mimeType:'image/jpeg',data:m.imageDataUrl.split(',')[1]}}]:[])]}
   if(m.role==='assistant')return {role:'model',parts:[...(m.text?[{text:m.text}]:[]),...(m.toolCalls||[]).map(tc=>({functionCall:{name:tc.name,args:tc.args||{}}}))]}
   return {role:'user',parts:[{functionResponse:{name:m.name,response:{result:m.result}}}]}
  })
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({systemInstruction:{parts:[{text:AGENT_SYSTEM_PROMPT}]},contents,tools:[{functionDeclarations:BIM_TOOLS.map(t=>({name:t.name,description:t.description,parameters:t.parameters}))}]})
  })
  const j=await r.json().catch(()=>({}))
  if(!r.ok)return {ok:false,error:j.error?.message||`Gemini HTTP ${r.status}`}
  const parts=j.candidates?.[0]?.content?.parts||[]
  return {ok:true,text:parts.filter(p=>p.text).map(p=>p.text).join('\n').trim(),toolCalls:parts.filter(p=>p.functionCall).map((p,i)=>({id:'g_'+i,name:p.functionCall.name,args:p.functionCall.args||{}}))}
 }
 return {ok:false,error:'En modo web estático (GitHub Pages) usa «Agente Autónomo Local», «Ollama Local» (en 127.0.0.1:11434) o «Google Gemini» con tu API Key.'}
}

// ============================================================================
// 5. AUTONOMOUS MULTI-STEP LOCAL PLANNER + SELF-CORRECTION ENGINE (ZERO API KEY!)
// Executes the EXACT SAME 16 typed BIM tools & clash self-correction loop!
// ============================================================================
export function isQuestion(prompt){
 const q=String(prompt||'').trim().toLowerCase()
 if(/sin\s+(modificar|editar|crear|cambiar)|solo\s+(consulta|lectura)|\bno\s+(cambies|modifiques|crees|borres|elimines|a[ñn]adas|toques|edites|dibujes|generes|hagas)\b/.test(q))return true
 if(/\b(toma el control|recorrido|tour|tutorial|gu[ií]ame|paseo guiado|para el recorrido|det[eé]n el recorrido|ll[eé]vame|enfoca|ac[eé]rcame|haz zoom|deshaz|cronograma|presupuesto|cype|zyper|a[ií]sla|caja de secci[oó]n)\b/.test(q))return false
 if(/^[¿?]?\s*(puedes|podr[ií]as|me\s+puedes|me\s+podr[ií]as|quiero\s+que)\s+(crear|a[ñn]adir|dibujar|dise[ñn]ar|generar|hacer|poner|mover|colocar|alinear|modificar|cambiar|eliminar|borrar|abrir|activar|ejecutar|calcular|exportar|mostrar|ense[ñn]ar|iniciar)\b/.test(q))return false
 return /^(quiero saber|necesito saber|podr[ií]as explicar|cuenta\b|listame\b|l[ií]stame\b|lista\b|mu[eé]stra(me)?\b|enumera|revisa|busca|consulta|qu[eé](?:\s|$)|¿|c[oó]mo\b|cu[aá]nt|cu[aá]l|por qu[eé]|d[oó]nde\b|explica|dime\b|informaci[oó]n|ayuda\b|manual\b|atajo\b|describe\b|how\b|what\b)/i.test(q)||/[?]$/.test(q)
}
function canRepair(prompt){return /^(?:por favor,?\s+)?(?:corrige|repara|aplica)\s+tod[oa]s?\b.*\bids\b/i.test(String(prompt).trim())&&!isQuestion(prompt)}
function explicitNewProject(prompt){return !isQuestion(prompt)&&(/\b(proyecto (?:bim )?nuevo|nuevo proyecto|desde cero|new project)\b/i.test(prompt)||/\b(depuradora|edar|presa|nave|estaci[oó]n|edificio)\b.*\bnuev[ao]\b|\bnuev[ao]\b.*\b(depuradora|edar|presa|nave|estaci[oó]n|edificio)\b/i.test(prompt))}
async function runAutonomousLocalAgent(prompt,config,ctx,onStep){
 const low=prompt.toLowerCase()
 const trace=[]
 const callTool=async(name,args,note='')=>{
  const res=await executeBIMTool(name,args,ctx)
  const step={name,args,result:res,note,ok:!!res.ok}
  trace.push(step)
  onStep?.(step)
  return res
 }

 // Step 0: Optional Vision capture if toggled ON
 let visionSnap=null
 if(config.vision){
  visionSnap=await callTool('capture_viewport_image',{},'Captura visual multimodal del lienzo')
 }

 // Step 1: Always inspect current project summary first
 const summary=await callTool('get_project_summary',{},'Inspeccionando modelo BIM, niveles y límites')
 const b=summary.bounds||{minX:-6,maxX:6,minZ:-5,maxZ:5}
 const levelMatch=low.match(/nivel\s*(\d+)/)
 const targetLevel=levelMatch?Math.max(0,Math.min((summary.levels?.length||1)-1,Number(levelMatch[1])-1)):ctx.S.level
 const createdAll=[]
 const reports=[]

 // Out-of-scope guardrail (e.g. "¿qué hora es?", recipes, sports, jokes)
 if(isOutOfScope(prompt)){
  return {ok:true,reply:OUT_OF_SCOPE_REPLY,trace:[],providerUsed:'GABICAD local'}
 }

 // Friendly greetings / general help without dumping project stats
 const trimmedLow=low.replace(/[¡!¿?.,]+/g,'').trim()
 if(/^(hola|buenas|buenos d[ií]as|buenas tardes|buenas noches|hey|hi|hello|qu[eé] tal|saludos|gracias|muchas gracias|ok|vale|perfecto|genial|qui[eé]n eres|qu[eé] puedes hacer( en gabi(cad)?)?)$/.test(trimmedLow)){
  return {
   ok:true,
   reply:'¡Hola! Soy el asistente BIM de **GABICAD** (GABI 2027). Puedo ayudarte a:\n• **Aprender el programa:** escribe «toma el control y hazme un recorrido» o «quiero medir / crear un forjado» y te marcaré el botón exacto.\n• **Modelar en 3D:** «crea un muro de 8 m en Nivel 1», «diseña una nave industrial» o «añade una escalera en U».\n• **Analizar y documentar:** colisiones 3D, cálculo FEA, mediciones, planos ISO y exportación IFC/PDF/BC3.\n\n¿Qué necesitas hacer ahora?',
   trace,providerUsed:'GABICAD local'
  }
 }

 // Interactive Guided Tour & Direct Software UI Control in Local Planner
 if(/(para|det[eé]n|cierra|termina).*(recorrido|tour|tutorial)/.test(low)){
  const r=await callTool('start_interactive_tour',{mode:'stop'},'Deteniendo recorrido guiado')
  return {ok:r.ok,reply:'Recorrido guiado detenido. Puedes pedir otro cuando quieras.',trace,providerUsed:'GABI local'}
 }
 if(/(toma el control|recorrido|tour|tutorial|gu[ií]ame|no s[eé] usar|c[oó]mo (uso|se usa|funciona|empiezo|manejo).*(programa|gabi|software|esto)|ens[eé][ñn]ame.*(botones|programa|gabi|funcionalidades|interfaz))/.test(low)){
  const tabHit=/pesta[ñn]a\s+([a-záéíóúñ ]+)/i.exec(prompt)?.[1]?.trim()
  const resolved=tabHit?resolveTabName(tabHit):null
  const mode=resolved?'tab':/r[aá]pid|breve|resumen/.test(low)?'quick':'full'
  const r=await callTool('start_interactive_tour',{mode,...(resolved?{tab:resolved}:{})},'Tomando el control de GABI para recorrido guiado interactivo')
  return {
   ok:r.ok,
   reply:r.ok
    ?`He tomado el control de GABI 2027 e iniciado el **recorrido guiado interactivo** (${r.totalSteps} pasos en directo).\n\nIré cambiando automáticamente por todas las pestañas de la cinta (${(r.tabsCovered||[]).join(', ')}), el panel de Propiedades, el Navegador de proyectos, las vistas 2D/3D y los controles visuales.\n\nUsa la tarjeta flotante (**⏸ Pausar**, **◀ Anterior**, **Siguiente ▶**, **✕ Salir**) para ir a tu ritmo.`
    :(r.error||'No se pudo iniciar el recorrido.'),
   trace,providerUsed:'GABI local'
  }
 }
 if(/^(medir|acotar|cota|regla|dimensionar|materiales|visibilidad|atajos|unidades|renderizar|exportar|imprimir)$/.test(trimmedLow)){
  const r=await callTool('control_ui',{find:trimmedLow},`Localizando y marcando el botón «${trimmedLow}» en la cinta`)
  return {ok:r.ok,reply:r.ok?'Te he marcado el botón con un recuadro azul en la pestaña **'+r.activeTab+'**. '+(r.actions||[]).join(' · '):r.error,trace,providerUsed:'GABI local'}
 }
 if(/(quiero|necesito|d[oó]nde est[aá]|d[oó]nde (se )?(pulsa|hago|encuentro)|se[ñn]ala|marca|indica).*(medir|medici|acotar|cota|forjado|losa|muro|puerta|ventana|pilar|viga|suelo|cubierta|tejado|escalera|habitaci|nivel|conducto|tuber|rociador|luminaria|texto|etiquet|secci|3d|plano|tabla|material|unidad|visibilidad|render|mover|copiar|rotar|alinear|borrar|ifc|ids|presupuesto|dynamo|colisi)/.test(low)&&!/^(crea|a[ñn]ade|dibuja)\s/.test(low)){
  const term=low.replace(/^.*?(quiero|necesito|d[oó]nde est[aá]( el bot[oó]n de)?|se[ñn]ala|marca|indica)\s*/,'')
  const r=await callTool('control_ui',{find:term},'Localizando y marcando el botón en la cinta')
  return {ok:r.ok,reply:r.ok?'Te he marcado el botón con un recuadro azul en la pestaña **'+r.activeTab+'**. '+(r.actions||[]).join(' · '):r.error,trace,providerUsed:'GABI local'}
 }
 if(/(abre|cambia|muestra|ir a|activa|ense[ñn]a).*(pesta[ñn]a|cinta|materiales|visibilidad|atajos|unidades)/.test(low)&&!ctx.questionOnly){
  const tabHit=/pesta[ñn]a\s+(?:de\s+)?([a-záéíóúñ ]+)/i.exec(prompt)?.[1]?.trim()
  const tab=tabHit?resolveTabName(tabHit):null
  const cmd=/materiales/.test(low)?'materials':/visibilidad/.test(low)?'visibility':/atajos/.test(low)?'keys':/unidades/.test(low)?'units':undefined
  if(tab||cmd){
   const r=await callTool('control_ui',{...(tab?{tab}:{}),...(cmd?{command:cmd}:{}),caption:tab?`Pestaña ${tab} activada por el Agente`:undefined},'Controlando interfaz de GABI 2027')
   if(r.ok)return {ok:true,reply:`Interfaz actualizada: ${(r.actions||[]).join(' · ')}.`,trace,providerUsed:'GABI local'}
  }
 }

 // Civil & Infrastructure 3D Macro Detection + Manual RAG in Local Planner
 if(/\bids\b/.test(low)&&/audit|comprueba|valida|repara|corrige|aplica/.test(low)&&!/^¿?c[oó]mo/.test(low)){
  const repair=canRepair(prompt)
  const r=await callTool(repair?'repair_model_ids':'audit_model_ids',{},'Verificación IDS 1.0')
  const reply=r.ok?`${r.requirements} · ${r.conforms?'Conforme':'Revisar'}\n${r.fixed} valores corregidos · ${r.issues} incidencias de propiedad · ${r.fixable} corregibles`+(r.fixable?'\nRevisa las incidencias en Complementos → Validar IDS o escribe «Corrige todos los fallos IDS».':''):r.error
  return {ok:r.ok,reply,trace,providerUsed:'GABI local'}
 }
 if(/export.*bc3|descarga.*bc3/.test(low)&&!ctx.questionOnly){
  const r=await callTool('export_bc3',{},'Generando presupuesto')
  return {ok:r.ok,reply:r.ok?'Presupuesto generado · '+r.result.file:r.error,trace,providerUsed:'GABI local'}
 }
 if(ctx.questionOnly&&/cu[aá]nt|cantidad|resumen del proyecto/.test(low)){
  const cats=Object.entries(summary.categories)
  const target=cats.filter(([name])=>low.includes(name.toLowerCase().replace(/s$/,'')))
  return {ok:true,reply:(target.length?target:cats).map(([k,n])=>k+' · '+n).join('\n')+'\nTotal del proyecto · '+summary.totalElements,trace,providerUsed:'GABI local'}
 }
 if(ctx.questionOnly||/c[oó]mo\s+(se\s+)?(hace|usa|crea|exporta|activa)|atajo|manual\s+gabi|shortcut/.test(low)){
  const rag=await callTool('search_gabi_manual',{query:prompt,limit:3},'Buscando en la base de conocimiento de GABI 2027')
  if(rag.ok&&rag.matches?.length){
   reports.push(rag.matches.map(m=>`• **${m.topic}** · ${m.content}`).join('\n'))
  }
  return {ok:true,reply:reports.join('\n')||'No he encontrado referencias para esa consulta.',trace,providerUsed:'GABI local'}
 }
 if(/depuradora|\bedar\b|decantador|tratamiento.*agua/.test(low)){
  const r=await callTool('create_water_treatment_plant_3d',{clarifierCount:2,aerationBasins:2,controlBuilding:true,newProject:explicitNewProject(prompt)},'Modelando Estación Depuradora (EDAR) 3D completa')
  if(r.ok)reports.push(`• **${r.name}:** ${r.clarifiers} decantadores circulares B-Rep (R=${r.clarifierRadiusM} m), ${r.aerationBasins} reactores biológicos, colectores DN400 y edificio SCADA (${r.elementCount} elementos BIM).`)
 }else if(/\bpresa\b|aliviadero|embalse/.test(low)){
  const isArch=/arco|curv/.test(low)
  const r=await callTool('create_dam_or_hydraulic_structure_3d',{damType:isArch?'arco':'gravedad',crestLengthM:56,heightM:16,spillwayBays:3,newProject:explicitNewProject(prompt)},`Modelando Presa de ${isArch?'Arco':'Gravedad'} 3D completa`)
  if(r.ok)reports.push(`• **${r.name}:** coronación ${r.crestLengthM} m, altura ${r.heightM} m, aliviadero de ${r.spillwayBays} vanos, embalse y cuenco amortiguador (${r.elementCount} elementos BIM).`)
 }else if(/nave\s+industrial|gran\s+almac[eé]n|almac[eé]n\s+log[ií]stico/.test(low)){
  const r=await callTool('create_industrial_warehouse_3d',{lengthM:36,widthM:20,eaveHeightM:8,baySpacingM:6,steelProfile:'HEB 240',loadingDocks:3,newProject:explicitNewProject(prompt)},'Modelando Nave Industrial / Gran Almacén 3D')
  if(r.ok)reports.push(`• **${r.name}:** ${r.dimensions}, ${r.portalFrames} pórticos metálicos ${r.steelProfile}, ${r.loadingDocks} muelles de carga y cubierta a dos aguas (${r.elementCount} elementos BIM).`)
 }else if(/estaci[oó]n\s+(ferroviaria|de\s+tren|intermodal|de\s+metro|de\s+autobuses)|terminal\s+de\s+pasajeros/.test(low)){
  const r=await callTool('create_station_or_terminal_3d',{lengthM:48,widthM:24,heightM:8.5,platformCount:2,curvedCanopy:true,newProject:explicitNewProject(prompt)},'Modelando Estación / Terminal Intermodal 3D')
  if(r.ok)reports.push(`• **${r.name}:** ${r.dimensions}, ${r.platforms} andenes, fachadas diagrid inclinadas 12° y marquesina metálica (${r.elementCount} elementos BIM).`)
 }

 // Spatial relative placement (e.g. "pon la tapa amarilla encima de la rejilla de aire")
 if(/(pon|coloca|mueve|alinea|sit[uú]a).*(encima|sobre|debajo|junto|al lado)/.test(low)){
  const rel=/debajo/.test(low)?'under':/al lado|junto/.test(low)?'next_to_x':'on_top'
  const srcCat=/tapa|amarill|luminari|panel\s*led|luz|foco/.test(low)?'light':/rejilla|difusor/.test(low)?'air':/mesa/.test(low)?'table':'light'
  const tgtCat=/rejilla|difusor|aire/.test(low)?'air':/conducto|ducto/.test(low)?'duct':/tapa|luminari/.test(low)?'light':'air'
  const colorMat=/\bazul\b/.test(low)&&srcCat==='light'?'Azul':undefined
  const r=await callTool('place_element_relative',{sourceCategory:srcCat,targetCategory:tgtCat,relation:rel,applyToAll:true,gapM:0.01,...(colorMat?{colorMat}:{})},`Colocando ${srcCat} ${rel==='on_top'?'encima de':'junto a'} ${tgtCat}`)
  if(r.ok){
   reports.push(`• **Colocación precisa completada ([IA]):** ${r.movedCount} elemento(s) (\`${srcCat}\`) alineados \`${rel}\` sobre \`${tgtCat}\` (IDs: ${r.moved.map(m=>`#${m.sourceId}→#${m.targetId} @ off=${m.newOff} m`).join(', ')}).`)
  }
 }

 // Detect multi-clause modeling requests!
 const elemsToCreate=[]
 const wantStair=/escaler|stair|n[uú]cleo/.test(low)
 const wantCurtain=/muro\s*cortina|curtain|fachada\s*(acristal|vidrio|sur|norte|este|oeste)/.test(low)
 const wantPlainWall=!wantCurtain&&/(crea|a[ñn]ade|dibuja|saca|pon|haz|mete|coloca|genera|construye|add|create).*muro|muro\s+de\s+\d/.test(low)
 const wantColumn=/(crea|a[ñn]ade|saca|pon|haz|coloca|add|create).*pilar|column/.test(low)
 const wantFloor=/(crea|a[ñn]ade|saca|pon|haz|coloca|genera).*(forjado|suelo|losa)/.test(low)
 const wantRoof=/cubierta.*aguas|pitched.*roof|tejado|(crea|a[ñn]ade|saca|pon|haz).*cubierta/.test(low)

 if(wantStair||wantCurtain){
  await callTool('query_elements',{category:'wall',level:targetLevel,limit:20},'Consultando muros existentes en el nivel objetivo')
 }

 if(wantStair){
  const shape=/caracol|helico|spiral/.test(low)?'Caracol':/en\s*l\b/.test(low)?'En L':/en\s*u\b|n[uú]cleo/.test(low)?'En U':'Recta'
  const turn=/izquierd/.test(low)?'Izquierda':'Derecha'
  const sx=+(b.minX+1.4).toFixed(2),sz=+(b.minZ+1.6).toFixed(2)
  elemsToCreate.push({
   k:'stairs',l:targetLevel,a:[sx,sz],b:[+(sx+3.4).toFixed(2),sz],w:1.25,h:3.3,mat:'Hormigón',
   type:`Escalera [IA] ${shape}`,stairShape:shape,stairTurn:turn,stairStringer:'Zancas laterales',stairBalusters:true,
   ...(shape==='Caracol'?{spiralAngle:360}:{})
  })
 }

 if(wantCurtain){
  const degMatch=low.match(/(-?\d+(?:[.,]\d+)?)\s*°/)
  const slant=degMatch?Number(degMatch[1].replace(',','.')):15
  const isDiagrid=/diagrid|inclinad|rombo/.test(low)
  const isCurved=/curv|arco/.test(low)
  let a,bPt
  if(/norte/.test(low)){a=[+(b.minX+1).toFixed(2),+(b.minZ-1.4).toFixed(2)];bPt=[+(b.maxX-1).toFixed(2),+(b.minZ-1.4).toFixed(2)]}
  else if(/este/.test(low)){a=[+(b.maxX+1.4).toFixed(2),+(b.minZ+1).toFixed(2)];bPt=[+(b.maxX+1.4).toFixed(2),+(b.maxZ-1).toFixed(2)]}
  else if(/oeste/.test(low)){a=[+(b.minX-1.4).toFixed(2),+(b.minZ+1).toFixed(2)];bPt=[+(b.minX-1.4).toFixed(2),+(b.maxZ-1).toFixed(2)]}
  else{a=[+(b.minX+1).toFixed(2),+(b.maxZ+1.6).toFixed(2)];bPt=[+(b.maxX-1).toFixed(2),+(b.maxZ+1.6).toFixed(2)]} // Sur (+Z)
  elemsToCreate.push({
   k:'glass',l:targetLevel,a,b:bPt,w:.14,h:3.3,mat:'Vidrio',
   type:`Muro cortina [IA] ${slant}°`,slantedDeg:slant,
   gridAngleU:isDiagrid?25:0,gridAngleV:isDiagrid?-25:0,
   panelPattern:/spandrel|opac/.test(low)?'Alterno opaco (Spandrel)':isDiagrid?'Diagrid acristalado':'Vidrio continuo',
   panels:Math.max(4,Math.round(Math.hypot(bPt[0]-a[0],bPt[1]-a[1])/1.4)),rows:2,
   ...(isCurved?{curve:{type:'arc',bulge:0.26,segs:28}}:{})
  })
 }

 if(wantPlainWall){
  const m=low.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)\b/)
  const L=m?Number(m[1].replace(',','.'))/(m[2]==='mm'?1000:m[2]==='cm'?100:1):8
  elemsToCreate.push({k:'wall',l:targetLevel,a:[-L/2,+(b.maxZ+2.2).toFixed(2)],b:[L/2,+(b.maxZ+2.2).toFixed(2)],w:.25,h:3.3,mat:'Enlucido blanco',type:'Muro [IA] 250 mm'})
 }

 if(wantColumn){
  elemsToCreate.push({k:'column',l:targetLevel,a:[0,+(b.maxZ+2.0).toFixed(2)],w:.35,h:3.3,mat:'Hormigón',type:'Pilar [IA] 350×350'})
 }

 if(wantFloor){
  elemsToCreate.push({k:'floor',l:targetLevel,a:[-5,-4],b:[5,4],h:.25,off:0,mat:'Hormigón',type:'Forjado [IA] 250 mm'})
 }

 if(wantRoof){
  const deg=Number((low.match(/(\d+)\s*°/)||[])[1])||30
  elemsToCreate.push({k:'roof',l:targetLevel,a:[-5,-4],b:[5,4],h:.3,off:3.2,mat:'Ladrillo',type:'Cubierta [IA] Dos aguas',roofStyle:'Dos aguas',roofSlope:deg,roofOverhang:.45})
 }

 // Step 2: Execute atomic creation tool if modeling elements were requested
 if(elemsToCreate.length){
  const label=elemsToCreate.length===1&&elemsToCreate[0].k==='wall'?'Crear muro':`Diseño BIM (${elemsToCreate.length} elementos)`
  const cRes=await callTool('create_elements',{label,elements:elemsToCreate},`Creando ${elemsToCreate.length} elemento(s) BIM con transacción [IA]`)
  if(cRes.ok){
   createdAll.push(...cRes.created)
   if(elemsToCreate.length===1&&elemsToCreate[0].k==='wall'){
    const L=Math.hypot(elemsToCreate[0].b[0]-elemsToCreate[0].a[0],elemsToCreate[0].b[1]-elemsToCreate[0].a[1])
    reports.push(`[IA] Muro creado en ${summary.levels[targetLevel]?.name||'Nivel 1'} de ${L} m de longitud (ID ${cRes.createdIds[0]}). Puedes deshacerlo con Ctrl+Z.`)
   }else{
    reports.push(`• **Elementos creados ([IA]):** ${cRes.created.map(c=>`${c.type} (#${c.id})`).join(', ')}.`)
   }
  }
 }

 // Step 3: Clash detection + AUTONOMOUS SELF-CORRECTION LOOP!
 if(/colisi[oó]n|interfer|clash/.test(low)){
  const focusIds=createdAll.map(c=>c.id)
  let clashRes=await callTool('run_clash_detection_bvh',{focusIds},'Ejecutando detección exacta 3D BVH triángulo-a-triángulo')
  let selfFixed=0
  // Self-correction loop: if any newly created element clashes, automatically shift it clear & re-verify!
  if(/corrige|corregir|resuelve|repara/.test(low)&&clashRes.ok&&clashRes.focusedClashes>0&&focusIds.length){
   const clashingNewIds=[...new Set(clashRes.clashes.flatMap(c=>[c.idA,c.idB]).filter(id=>focusIds.includes(id)))]
   if(clashingNewIds.length){
    await callTool('modify_elements',{
     label:'Auto-corrección de colisión 3D',
     updates:clashingNewIds.map((id,i)=>({id,dx:0,dz:+(2.2+i*1.2).toFixed(2)}))
    },`Auto-corrección: desplazando #${clashingNewIds.join(', #')} fuera de interferencia 3D`)
    selfFixed=clashingNewIds.length
    clashRes=await callTool('run_clash_detection_bvh',{focusIds},'Re-verificando colisiones 3D BVH tras auto-corrección')
   }
  }
  reports.push(`• **Colisiones 3D (BVH):** ${clashRes.totalClashes} en el modelo completo, **${clashRes.focusedClashes}** sobre los nuevos elementos`+(selfFixed?` (**auto-corregido automáticamente** desplazando ${selfFixed} elemento(s)).`:'.'))
 }

 // Step 4: Engineering & Sustainability tools
 if(/fea|estructur|esfuerz|flecha|p[oó]rtico/.test(low)){
  const combo=/\bels\b/.test(low)?'ELS':'ELU'
  if(!(ctx.getDoc?.()||ctx.D).items.some(e=>e.k==='loads'||e.k==='boundary')){
   reports.push(`Cálculo FEA (${combo}) pendiente. Faltan apoyos y cargas definidos. Abre Analizar → Automatización → Pórtico 3D para asignarlos.`)
  }else{
   const fem=await callTool('run_fem_analysis',{combo},'Resolviendo pórtico 3D')
   reports.push('Cálculo FEA ('+combo+') · '+(fem.summary||fem.error))
  }
 }

 if(/wwr|ventana.*muro|acristal|habitac|superfic.*hab|carbon|co2|sostenib|mep|ruta\s*cr[ií]tica/.test(low)){
  const sus=await callTool('run_mep_and_sustainability',{mode:'all'},'Analizando WWR, habitaciones, carbono embebido y ruta crítica MEP')
  if(sus.ok){
   if(/wwr|ventana.*muro|acristal/.test(low)){
    const lines=Object.entries(sus.wwr).map(([f,v])=>`• ${f}: ${v.pct}% (${num(v.glassM2,1)} m² vidrio / ${num(v.wallM2,1)} m² muro)`).join('\n')
    reports.push(`Análisis WWR (Relación ventana-muro por orientación · Revit 2027):\n${lines}`)
   }
   if(/habitac|superfic.*hab/.test(low)){
    const lines=sus.rooms.map(r=>`• ${r.name} (${r.level}): ${num(r.areaM2,2)} m²`).join('\n')
    reports.push(`Auditoría de habitaciones (${sus.rooms.length} recintos · Total ${num(sus.totalRoomAreaM2,2)} m²):\n${lines||'No hay habitaciones definidas.'}`)
   }
   if(/carbon|co2|sostenib/.test(low)){
    reports.push(`• **Carbono embebido (A1–A3):** ${num(sus.embodiedCarbonTonCO2e,2)} tCO₂e.`)
   }
   if(/mep|ruta\s*cr[ií]tica/.test(low)&&sus.mepCriticalPath){
    reports.push(`• **MEP Ruta Crítica ASHRAE:** ${sus.mepCriticalPath.branches} ramas · ΔP = ${sus.mepCriticalPath.maxDropPa} Pa · Potencia = ${sus.mepCriticalPath.pumpOrFanW} W.`)
   }
  }
 }

 if(/ec3|euroc[oó]digo|ferralla|armadur/.test(low)){
  const ec=await callTool('check_ec3_and_rebar',{},'Verificando Eurocódigo 3 y planilla de ferralla EC2')
  if(ec.ok)reports.push(`• **EC3 / Ferralla EC2:** Unión ${ec.ec3.grade} η=${num(ec.ec3.util*100,1)}% (${ec.ec3.ok?'CUMPLE':'REVISAR'}) · Ferralla: ${ec.rebar.totalBars} barras (${ec.rebar.totalMassKg} kg).`)
 }

 // Step 5: Renumbering / Visibility / Theme shortcuts
 if(/renumer|renumber|marca.*puert/.test(low)){
  const targetKey=low.includes('ventan')?'window':low.includes('habit')?'room':'door'
  const prefix=targetKey==='window'?'V':targetKey==='room'?'H':'P'
  const q=await callTool('query_elements',{category:targetKey,limit:80},`Buscando ${targetKey} para renumerar`)
  if(q.ok&&q.elements.length){
   await callTool('modify_elements',{label:`Renumerar ${prefix}`,updates:q.elements.map((e,i)=>({id:e.id,mark:`${prefix}-${String(i+1).padStart(2,'0')}`}))},`Renumerando ${q.elements.length} elementos`)
   reports.push(`[IA] Se han renumerado ${q.elements.length} elementos con prefijo ${prefix}-01…${prefix}-${String(q.elements.length).padStart(2,'0')}.`)
  }
 }
 if(/oculta.*veget|hide.*tree|oculta.*mobil/.test(low)){
  await callTool('switch_view_and_select',{hideCategories:['tree','plant','sofa','table']},'Ocultando vegetación y mobiliario')
  reports.push('[IA] Categorías de vegetación y mobiliario ocultadas en la vista actual.')
 }
 if(/tema oscuro|dark theme/.test(low)){
  await callTool('switch_view_and_select',{theme:'Oscuro'},'Activando Tema Oscuro')
  reports.push('[IA] Tema Oscuro Nativo y Lienzo Oscuro activados.')
 }else if(/tema claro|light theme/.test(low)){
  await callTool('switch_view_and_select',{theme:'Claro'},'Activando Tema Claro')
  reports.push('[IA] Tema Claro Estándar restaurado.')
 }

 // Step 5a: Clear entire house / empty project ("borra la casa", "quita la casa", "vacía el proyecto")
 if(!ctx.questionOnly&&/\b(borra|quita|elimina|limpia|vac[ií]a)\b.*\b(toda\s+la\s+casa|la\s+casa|todo\s+el\s+proyecto|el\s+proyecto|todo\s+el\s+modelo|todo)\b|\b(proyecto\s+vac[ií]o|empieza\s+de(sde)?\s+cero|sin\s+casa)\b/.test(low)){
  const clr=await callTool('clear_project_canvas',{projectName:'Proyecto Nuevo'},'Borrando toda la casa y vaciando el lienzo 3D')
  if(clr.ok){
   reports.push(`[IA] Proyecto vaciado: se han eliminado los **${clr.deletedCount} elementos** de la casa. Lienzo 3D limpio y listo para construir desde cero (deshacible con Ctrl+Z).`)
   if(!elemsToCreate.length&&!/nave|depurad|edar|presa|estaci[oó]n|garaje|muro|escaler|pilar|cubiert/.test(low)){
    return {ok:true,reply:reports.join('\n'),trace,providerUsed:'Agente local · '+BIM_TOOLS.length+' herramientas'}
   }
  }
 }

 // Step 5b: Natural delete/remove elements ("quita la terraza", "borra la piscina", "elimina los árboles")
 if(!ctx.questionOnly&&/\b(quita|quitar|elimina|eliminar|borra|borrar|suprime|suprimir|remueve)\b/.test(low)&&!/aislamiento|filtro|caja de secci|selecci[oó]n|capa/.test(low)){
  const cleaned=low.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
   .replace(/^.*?\b(quita|quitar|elimina|eliminar|borra|borrar|suprime|suprimir|remueve)\b\s*/,'')
   .replace(/\b(del proyecto|de la casa|del modelo|actual|todos?|todas?|los|las|el|la|un|una|por favor)\b/g,' ')
   .replace(/[?!.,]+/g,' ').trim()
  const targetTerm=cleaned.split(/\s+/).filter(w=>w.length>2)[0]||''
  if(targetTerm){
   const q=await callTool('query_elements',{search:targetTerm,limit:40},`Buscando elementos que coincidan con «${targetTerm}»`)
   let hits=q.ok?q.elements:[]
   if(!hits.length){
    const qCat=await callTool('query_elements',{category:targetTerm,limit:40},`Buscando categoría «${targetTerm}»`)
    hits=qCat.ok?qCat.elements:[]
   }
   if(hits.length){
    const ids=hits.map(e=>e.id)
    const del=await callTool('delete_elements',{ids},`Eliminando ${ids.length} elemento(s) («${targetTerm}»)`)
    if(del.ok){
     reports.push(`[IA] Se han eliminado ${del.deletedCount} elemento(s) relacionados con **${targetTerm}** (${hits.map(h=>`${h.type||h.cat} #${h.id}`).slice(0,6).join(', ')}). Puedes deshacerlo con Ctrl+Z.`)
    }else{
     reports.push(`No se pudo eliminar «${targetTerm}»: ${del.error}`)
    }
   }else{
    reports.push(`No encontré ningún elemento llamado «${targetTerm}» en el modelo actual.`)
   }
  }
 }

 // Step 6: Sheet creation + optional PDF / IFC / DXF export
 if(/plano\s*[a-z]?\d+|genera.*plano|crea.*plano|sheet/.test(low)){
  const numMatch=prompt.match(/\b([A-Z]\d{2,4})\b/i)
  const shNum=numMatch?numMatch[1].toUpperCase():'A102'
  const shRes=await callTool('create_sheet_and_place_views',{
   number:shNum,title:'Coordinación arquitectónica [IA]',paper:/a1\b/i.test(low)?'A1':/a3\b/i.test(low)?'A3':'A2',
   views:['p'+targetLevel,'three','south','schedule'],
   exportPdf:/pdf/.test(low)
  },`Creando plano ${shNum} con vistas vectoriales`)
  if(shRes.ok)reports.push(`• **Plano generado:** **${shRes.number}** (ISO ${shRes.paper}) con ${shRes.placedViews.length} vistas (${shRes.placedViews.join(', ')})`+(shRes.pdfInfo?` y PDF vectorial exportado.`:'.'))
 }else if(/export.*ifc|export.*dwg|export.*dxf|export.*glb|pdf\s*multip/.test(low)){
  const fmt=/4\.?3/.test(low)?'ifc43':/dwg/.test(low)?'dwg':/dxf/.test(low)?'dxf':/glb|gltf/.test(low)?'glb':/pdf/.test(low)?'pdfBatch':'ifc4'
  const exp=await callTool('export_model',{format:fmt},`Exportando modelo en formato ${fmt}`)
  if(exp.ok)reports.push(`• **Exportación ejecutada:** formato \`${fmt}\`.`)
 }

 // Fallback summary query if purely informational
 if(!reports.length&&/^(crea|modela|dibuja|haz|pon|anade|añade|coloca|elimina|borra|selecciona|modifica|cambia|construye|mueve)/.test(low)){
  return {ok:false,reply:trace.find(t=>!t.ok)?.result.error||'No he podido interpretar esa operación en Auto. Prueba «Crea un muro de 6 m» o «Crea una habitación de 5 x 4 m».',trace,providerUsed:'Agente local'}
 }
 if(!reports.length){
  const top=Object.entries(summary.categories||{}).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([c,n])=>`• ${c}: ${n}`).join('\n')
  reports.push(`El proyecto «${summary.name}» tiene ${summary.totalElements} elementos en ${summary.levels.length} niveles:\n${top}`)
 }

 return {
  ok:trace.every(t=>t.ok),
  reply:[...reports,...trace.filter(t=>!t.ok).map(t=>t.name+' · '+(t.result.error||'No se pudo completar la operación.'))].join('\n'),
  trace,
  visionImage:visionSnap?.imageDataUrl||null,
  providerUsed:'Agente local · '+BIM_TOOLS.length+' herramientas'
 }
}

// ============================================================================
// 6. MAIN AGENTIC LOOP (UNIVERSAL MULTI-TURN TOOL CALLING + SELF-CORRECTION!)
// ============================================================================
export async function runAgentLoop({prompt,config={},ctx,onStep,userImages=[],history=[]}){
 let provider=(config.provider||'auto').toLowerCase()
 if(provider==='ollama'){
  const bk=await detectOllamaBackend(config.endpoint||'')
  if((bk.mode==='static'&&!config.endpoint)||config.autoSignal?.aborted){
   const result=await runAgentLoop({prompt,config:{...config,provider:'auto'},ctx,onStep,userImages,history})
   return {...result,fallbackLocal:true}
  }
 }
 ctx={...ctx,remoteAgent:provider!=='auto'&&provider!=='ollama',questionOnly:isQuestion(prompt),permitReset:explicitNewProject(prompt),userPrompt:prompt}
 if(ctx.pendingEdit&&!userImages.length){
  const {implicit,doc,signature}=ctx.pendingEdit
  const material=Object.keys(ctx.D.colors).find(k=>k.toLowerCase()===prompt.toLowerCase().trim())
  const amount=prompt.trim().match(/^(?:en\s+)?(\d+(?:[.,]\d+)?\s*(?:mm|cm|m|metros?))\.?$/i)?.[1]
  if(implicit.includes('material')?material:amount){
   if(ctx.D!==doc||signature!==contextSignature(ctx))return {ok:false,reply:'La selección o el proyecto han cambiado. Indica de nuevo qué quieres modificar.',trace:[],providerUsed:'Selección activa'}
   prompt=material?'Cámbiale el material a esto a '+material:'Hazlo '+amount+' '+(/baj|estrech/.test(implicit)?'menos ':'más ')+(/anch|estrech/.test(implicit)?'ancho':'alto')
   ctx.userPrompt=prompt
  }
 }
 const implicit=prompt.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.!?]+$/,'')
 if(!userImages.length&&/^(hazl[oa]s? mas (?:alt|baj|anch|estrech)[oa]s?|cambial[eoa]s? el material(?: (?:a|de) (?:esto|lo seleccionado))?)$/.test(implicit)){
  const s=liveContext(ctx),mat=implicit.includes('material'),dim=/anch|estrech/.test(implicit)?'anchura':'altura'
  const reply=!s.selectionCount?'Selecciona primero el elemento en la vista.':mat?'¿Qué material quieres aplicar a la selección?':'¿Cuánto quieres '+(/baj|estrech/.test(implicit)?'reducir':'aumentar')+' la '+dim+'? Indica el cambio en mm, cm o m.'
  return {ok:true,reply,trace:[],providerUsed:'Selección activa',clarification:s.selectionCount?{implicit,signature:contextSignature(ctx)}:null}
 }
 // A text-only placement request can still refer to objects already in the
 // document. Never infer dimensions or geometry from an unread attachment.
 if(userImages.length&&provider==='auto'&&!ctx.questionOnly&&
    /^(pon|coloca|mueve|alinea|situa)\b.*(tapa amarilla|luminaria|luz|mesa).*(encima|sobre|debajo|junto|al lado).*(rejilla|difusor|conducto)/.test(implicit)&&
    !/imagen|foto|adjunt|captura|plano|dibujo|archivo/.test(implicit)){
  const result=await runAutonomousLocalAgent(prompt,config,ctx,onStep)
  return {...result,reply:'He usado el texto y los elementos del proyecto, sin interpretar la imagen.\n'+result.reply}
 }
 if(userImages.length&&provider==='auto')return {ok:false,reply:'Auto interpreta órdenes de texto. Para leer imágenes conecta un modelo con visión en Ajustes del agente y vuelve a adjuntar la imagen. El proyecto sigue intacto.',trace:[],providerUsed:'GABI local'}
 const drawing=userImages.length===1&&drawingKind(prompt)
 if(drawing&&!ctx.questionOnly&&provider==='ollama'&&!config.endpoint)return reconstructDrawing({ctx,prompt,uri:userImages[0],kind:drawing,config,read:requestLLM,execute:executeBIMTool,onStep})
 if(!userImages.length&&!ctx.remoteAgent&&!config.endpoint&&/^(?:consulta|busca|localiza|investiga|muestra|dime)\b.*(?:fuentes locales|en el c[oó]digo|en los manuales|en la biblioteca|en la base de conocimiento|company-kb|diccionario (?:ifc|ids|cte|cype))/i.test(prompt.trim())){
  const name='search_gabi_manual',args={query:prompt,limit:4},result=await executeBIMTool(name,args,ctx)
  const step={name,args,result,ok:!!result.ok};onStep?.(step)
  return {ok:step.ok,trace:[step],providerUsed:'Fuentes locales',reply:result.matches?.map(m=>'**'+m.topic+'**\n'+m.content).join('\n\n')||'No se encontraron fuentes locales.'}
 }
 const goal=!userImages.length&&questionGoal(prompt)
 if(goal){
  const args={query:prompt,limit:2},name='search_gabi_manual'
  let proposed=false
  if(provider==='ollama'&&!config.endpoint){
   try{
    const llm=await requestLLM(config,[{role:'user',text:prompt}],liveContext(ctx),name)
    proposed=llm.ok&&llm.toolCalls?.some(c=>c.name===name)
   }catch{}
  }
  const result=await executeBIMTool(name,args,{...ctx,questionOnly:true})
  const step={name,args,result,ok:!!result.ok,note:'Ayuda de la herramienta'}
  onStep?.(step)
  return {ok:step.ok,trace:[step],reply:goal.unsupported?goal.basic:goal.basic+'\n\n¿Quieres que te lleve y te lo explique?',guideGoal:goal.unsupported?null:goal,fallbackLocal:!!config.autoSignal?.aborted,providerUsed:proposed?config.model+' · Guía':'Guía local'}
 }
 // Resolve explicit category selections against the current document, without
 // truncating the result to the query tool's display limit.
 const selection=implicit.match(/^(?:por favor,?\s+)?(?:selecciona(?:me|r)?|marca)\s+(?:tod[oa]s?\s+)?(?:(?:los|las)\s+)?(.+?)(?:\s+(?:(?:en|de|del)\s+)?(?:el\s+)?nivel\s*(\d+))?$/)
 if(selection&&!userImages.length&&!ctx.questionOnly&&provider==='auto'&&(/todos|todas| los | las |s$/.test(implicit))){
  const term=selection[1],level=selection[2]?Number(selection[2])-1:null
  const cats=term.split(/\s+y\s+|,\s*/).flatMap(t=>resolveCategoryAlias(t)||[])
  const fail=reply=>({ok:false,reply,trace:[],providerUsed:'Selección local'})
  if(!cats.length)return fail('Indica la categoría que quieres seleccionar, por ejemplo «Selecciona todos los muros».')
  if(level!=null&&!ctx.D.levels[level])return fail('Ese nivel no existe en el proyecto.')
  const selectIds=ctx.D.items.filter(e=>cats.includes(e.k)&&(level==null||e.l===level)).map(e=>e.id)
  if(!selectIds.length)return fail('No hay elementos de esa categoría en el ámbito solicitado.')
  const name='switch_view_and_select',args={selectIds},result=await executeBIMTool(name,args,ctx)
  const step={name,args,result,ok:!!result.ok,note:'Selección por categoría'}
  onStep?.(step)
  return {ok:step.ok,trace:[step],reply:step.ok?'Selección activa · '+result.selected.length+' elementos'+(level==null?' en el proyecto':' en '+ctx.D.levels[level].name):result.error,providerUsed:'Selección local'}
 }
 const issue=axisIntent(prompt)||setRequest(prompt)
 const project=!issue&&projectIntent(prompt)
 if(project?.args?.kind&&/\bnuev[oa]\b/i.test(prompt)&&!ctx.questionOnly)ctx.permitReset=true
 const feature=!project&&featureRequest(prompt)
 const family=!project&&!feature&&familyRequest(prompt)
 const cost=!project&&!feature&&!family&&costRequest(prompt)
 const stair=!project&&!feature&&!family&&!cost&&stairRequest(prompt)
 const route=!project&&!feature&&!family&&!cost&&!stair&&routeRequest(prompt)
 const frame=!project&&!feature&&!family&&!cost&&!stair&&!route&&frameRequest(prompt)
 const tasks=issue?[issue]:project?[project]:feature?[feature]:family?[family]:cost?[cost]:stair?[stair]:route?[route]:frame?[frame]:planSession(prompt,ctx)
 if(tasks.length&&(provider==='auto'||provider==='ollama'&&!config.endpoint)&&!userImages.length){
  const trace=[],results=[]
  let fallbackLocal=false
  const stop=error=>({ok:false,reply:[...results,'Detenido · '+error].join('\n'),trace,providerUsed:provider})
  for(const task of tasks){
   if(task.error)return stop(task.error)
   const scope=liveContext(ctx),sig=contextSignature(ctx),stepDoc=ctx.getDoc?.()||ctx.D
   const args={...task.args}
   if(task.name==='build_parametric_room_or_zone'){
    args.level??=scope.level
    if(!ctx.D.levels[args.level])return stop('Ese nivel no existe en el proyecto.')
   }
   if(task.name==='create_sheet_and_place_views')args.views=['p'+scope.level,'three','south','quant']
   if(provider==='ollama'&&!fallbackLocal){
    const messages=[{role:'user',text:task.text}]
    let confirmed=false
    for(let i=0;i<2;i++){
     const llm=await requestLLM(config,messages,scope,task.name)
     if(!llm.ok&&llm.fallbackLocal){fallbackLocal=true;break}
     if(!llm.ok)return stop(llm.error)
     const calls=llm.toolCalls||[]
     if(calls.length===1&&calls[0].name===task.name){
      confirmed=true
      task.proposal=calls[0].args
      break
     }
     messages.push({role:'user',text:'Solicita '+task.name+' una sola vez. No describas el resultado.'})
    }
    if(!confirmed&&!fallbackLocal)return stop('El modelo no solicitó la operación '+task.name+'.')
   }
   if((ctx.getDoc?.()||ctx.D)!==stepDoc||sig!==contextSignature(ctx))return stop('La selección o el modelo ha cambiado. Repite el paso.')
   const res=await executeBIMTool(task.name,args,ctx)
   const run={name:task.name,args,proposal:task.proposal,result:res,ok:!!res.ok,note:'Paso '+(trace.length+1)+' de '+tasks.length}
   trace.push(run);onStep?.(run)
   if(!res.ok)return stop(res.error)
   results.push(frame||issue?res.summary:stair?res.flights.length+' tramos vinculados · '+res.shafts.length+' huecos de forjado · '+res.details.map(t=>t.risers).join(' / ')+' contrahuellas':route?routingSummary(task.name,res):cost?costSummary(task.name,res):project?projectSummary(res):feature?featureSummary(res):family?res.type+' · '+res.tests.length+' flexiones verificadas · '+res.instances+' ejemplares':summarizeStep(task.name,res))
  }
  return {ok:true,reply:results.join('\n'),trace,fallbackLocal,providerUsed:provider==='auto'||fallbackLocal?'GABI local':config.model+' · Ollama'}
 }
 if(provider==='auto'){
  return runAutonomousLocalAgent(prompt,config,ctx,onStep)
 }

 const trace=[]
 const messages=[]
 // Include clean compact recent conversation history (last 2 exchanges) WITHOUT fake "[Herramientas ejecutadas:]" prefixes!
 for(const h of (Array.isArray(history)?history.slice(-2):[])){
  if(h?.role==='user'&&h.text)messages.push({role:'user',text:String(h.text).slice(0,220)})
  else if(h?.role==='assistant'&&h.text){
   const cleanHist=String(h.text).replace(/\[Herramientas ejecutadas:[^\]]*\]\s*/g,'').slice(0,200)
   if(cleanHist)messages.push({role:'assistant',text:cleanHist})
  }
 }
 const attachedImgs=Array.isArray(userImages)?userImages.filter(u=>typeof u==='string'&&u.startsWith('data:image/')):[]
 let visionImage=attachedImgs[0]||null
 const turnImages=[...attachedImgs]
 const isTourOrUiCmd=/\b(toma el control|recorrido|tour|tutorial|gu[ií]ame|no s[eé] usar|pesta[ñn]a|botones y funcionalidades)\b/i.test(prompt)
 if(config.vision&&!(provider==='ollama'&&!config.endpoint&&isTourOrUiCmd&&!attachedImgs.length)){
  const snap=await captureViewportSnapshot(ctx)
  if(snap.ok){
   if(!visionImage)visionImage=snap.imageDataUrl
   turnImages.push(snap.imageDataUrl)
   const step={name:'capture_viewport_image',args:{auto:true},result:{ok:true,view:snap.view,width:snap.width,height:snap.height},note:'Captura visual adjunta al turno',ok:true}
   trace.push(step);onStep?.(step)
  }
 }
 if(attachedImgs.length){
  const step={name:'user_image_attached',args:{count:attachedImgs.length},result:{ok:true,count:attachedImgs.length},note:`${attachedImgs.length} imagen(es) subida(s) por el usuario`,ok:true}
  trace.push(step);onStep?.(step)
 }
 const userPromptForModel=(turnImages.length&&!attachedImgs.length&&provider==='ollama'&&!config.endpoint)
  ?`${prompt}\n\n[Nota del sistema: la captura adjunta es solo vista actual del lienzo como contexto; NO es una petición de render ni de captura. Responde únicamente a la petición del usuario.]`
  :prompt
 messages.push({role:'user',text:userPromptForModel,images:turnImages.length?turnImages:undefined,imageDataUrl:turnImages.length===1?turnImages[0]:undefined})

 const MAX_TURNS=8
 let finalText='',emptyRetried=false,phantomRetried=false
 for(let turn=0;turn<MAX_TURNS;turn++){
  const before=contextSignature(ctx)
  const llm=await requestLLM(config,messages,liveContext(ctx))
  if(llm.toolCalls?.length&&before!==contextSignature(ctx))return {ok:false,reply:'El modelo, la selección o la vista ha cambiado. Vuelve a solicitar la operación.',trace,providerUsed:provider}
  if(!llm.ok){
   if(llm.fallbackLocal&&turn===0&&!attachedImgs.length&&before===contextSignature(ctx)){
    const result=await runAgentLoop({prompt,config:{...config,provider:'auto'},ctx,onStep,history})
    return {...result,fallbackLocal:true}
   }
   // Transparent error reporting without losing trace
   return {ok:false,reply:`Error de proveedor (${provider}): ${llm.error}\n\nConsejo: revisa Ollama / clave API en ⚙ Ajustes del Agente, o usa «Agente Autónomo Local» (${BIM_TOOLS.length} herramientas sin servidor).`,trace,visionImage,providerUsed:provider}
  }
  if(!llm.toolCalls?.length){
   if(!llm.text&&turn===0&&!emptyRetried){
    emptyRetried=true
    const curUser=messages.at(-1)
    messages.length=0;messages.push(curUser)
    continue
   }
   const looksLikeActionPrompt=!/^(hola|buenas|gracias|ok|vale|perfecto|adios)\b/i.test(prompt.trim())&&!ctx.questionOnly&&/\b(crea|a[ñn]ade|agrega|pon|coloca|saca|dibuja|construye|dise[ñn]a|mueve|desplaza|sube|baja|cambia|modifica|borra|quita|elimina|empotra|conecta|activa|desactiva|genera|abre|marca|se[ñn]ala|enfoca|ll[eé]vame|renumera|a[ií]sla|restablece)\b/i.test(prompt)
   const looksPhantom=/\[Herramientas ejecutadas:|he\s+(resaltado|marcado|activado|cambiado|iniciado|tomado|creado|colocado|movido|eliminado|borrado|llevado|enfocado|calculado|aislado|bloqueado|deshecho|construido|subido|bajado|a[ñn]adido|conectado)|\b(cread[oa]|colocad[oa]|a[ñn]adid[oa]|agregad[oa]|movid[oa]|desplazad[oa]|borrad[oa]|eliminad[oa]|cambiad[oa]|modificad[oa]|subid[oa]|activad[oa]|aplicad[oa]|conectad[oa])\b/i.test(llm.text||'')
   if(turn===0&&!phantomRetried&&provider==='ollama'&&(looksPhantom||looksLikeActionPrompt)){
    phantomRetried=true
    messages.push({role:'assistant',text:llm.text||'OK'})
    messages.push({role:'user',text:'IMPORTANTE: NO has ejecutado ninguna herramienta todavía. NO escribas "[Herramientas ejecutadas:...]" ni digas que ya lo hiciste. Llama AHORA mediante tool_calls a la herramienta real (create_elements, query_elements, modify_elements, delete_elements, assign_frame_action, control_ui, etc.) para ejecutarlo de verdad.'})
    continue
   }
   if(phantomRetried&&!trace.length)return {ok:false,reply:'No se recibió una herramienta válida. No se ha aplicado el cambio.',trace,providerUsed:provider}
   finalText=llm.text||(trace.length?'Operación completada.':'El proveedor no devolvió una respuesta.')
   break
  }
  messages.push({role:'assistant',text:llm.text||'',toolCalls:llm.toolCalls})
  for(const tc of llm.toolCalls){
   const res=await executeBIMTool(tc.name,tc.args||{},ctx)
   const img=res.imageDataUrl||undefined
   const cleanRes=img?{...res,imageDataUrl:'[imagen capturada y adjunta]'}:res
   if(img)visionImage=img
   const step={name:tc.name,args:tc.args||{},result:cleanRes,note:`Turno ${turn+1}`,ok:!!res.ok}
   trace.push(step);onStep?.(step)
   messages.push({role:'tool',toolCallId:tc.id,name:tc.name,result:cleanRes,imageDataUrl:img})
  }
 }
 if(!finalText)return {ok:false,reply:'El agente alcanzó el límite de pasos sin confirmar el resultado.',trace,visionImage,providerUsed:provider}
 return {ok:!trace.some(t=>t.ok===false),reply:finalText,trace,visionImage,providerUsed:`${provider} (${config.model||'default'})`}
}
