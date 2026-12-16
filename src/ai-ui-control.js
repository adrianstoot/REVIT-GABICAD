// Interactive UI Control & Live Guided Tour Engine for GABI 2027 BIM Agent.
// Gives the AI Agent real control over Ribbon tabs, buttons, views, visual styles,
// panels, and an animated step-by-step spotlight walkthrough across the entire software.
import {sheetKeys} from './sheet-data.js'

let R=null
export function bindRibbon(r){R=r}
const tabs27=new Proxy({},{get:(_,k)=>R?.tabs27?.[k],ownKeys:()=>Object.keys(R?.tabs27||{}),getOwnPropertyDescriptor:(_,k)=>R?.tabs27&&k in R.tabs27?{enumerable:true,configurable:true,value:R.tabs27[k]}:undefined})
const label27=(k,en)=>R?.label27?R.label27(k,en):k
const ALL_TABS=['Arquitectura','Estructura','Hormigón','Acero','Sistemas','Insertar','Anotar','Analizar','Masa y emplazamiento','Colaborar','Vista','Gestionar','Complementos','Modificar']

const TAB_ALIASES=new Map([
 ['archivo','Archivo'],
 ['arquitectura','Arquitectura'],
 ['estructura','Estructura'],
 ['hormigon','Hormigón'],['hormigón','Hormigón'],
 ['acero','Acero'],
 ['sistemas','Sistemas'],['mep','Sistemas'],['instalaciones','Sistemas'],
 ['insertar','Insertar'],
 ['anotar','Anotar'],['cotas','Anotar'],
 ['analizar','Analizar'],['analisis','Analizar'],['análisis','Analizar'],
 ['masa','Masa y emplazamiento'],['emplazamiento','Masa y emplazamiento'],['masa y emplazamiento','Masa y emplazamiento'],
 ['colaborar','Colaborar'],['trabajo colaborativo','Colaborar'],
 ['vista','Vista'],['vistas','Vista'],
 ['gestionar','Gestionar'],['configuracion','Gestionar'],['configuración','Gestionar'],
 ['complementos','Complementos'],['plugins','Complementos'],['addons','Complementos'],
 ['modificar','Modificar']
])


const CMD_ALIASES=[[/xlsx|excel|banco de precios|banco bc3/,'estimateBC3'],[/perfil occt|coronacion|muro conico|muro de espesor variable/,'solidOC'],[/parametros? compartido/,'sharedParams'],[/metadatos|clasificacion bim/,'classBIM'],[/medir|medici|regla|distancia/,'ruler'],[/acot|cota/,'dim'],[/muro cortina/,'glass'],[/\bmuro|tabique|pared/,'wall'],[/puerta|porton/,'door'],[/ventana|hueco/,'window'],[/pilar|columna/,'column'],[/viga|dintel/,'beam'],[/suelo|forjado|losa|solera/,'floor'],[/falso techo|\btecho/,'ceiling'],[/cubierta|tejado/,'roof'],[/escalera/,'stairs'],[/barandilla/,'rail'],[/rampa/,'ramp'],[/zapata|cimentac/,'footing'],[/armadura|ferralla/,'rebar'],[/cercha/,'truss'],[/habitaci/,'room'],[/nivel/,'level'],[/rejilla.*aire|difusor/,'air'],[/rejilla|eje/,'grid'],[/conducto|ducto/,'duct'],[/tuber|tubo|fontaner|saneam/,'pipe'],[/rociador|sprinkler|incendio/,'sprinkler'],[/luminaria|luz|panel led/,'light'],[/cuadro el/,'panel'],[/texto/,'text'],[/etiquet/,'categoryTag'],[/seccion|corte/,'section'],[/3d|tridimensional/,'three'],[/plano|lamina/,'sheet'],[/tabla|planificacion|mediciones/,'schedule'],[/material/,'materials'],[/unidad/,'units'],[/visibilidad|graficos/,'visibility'],[/render/,'render'],[/mover|desplaz/,'move'],[/copiar/,'copy'],[/rotar|girar/,'rotate'],[/alinear/,'align'],[/borrar|eliminar/,'delete'],[/ifc|ids|validar/,'auditIDS'],[/presupuesto|bc3/,'estimateBC3'],[/colaborar|sincroniz/,'sync'],[/dynamo/,'dynamo'],[/colision|interferenc/,'audit'],[/archivo|guardar/,'fileMenu']]
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
export function resolveCommandKey(term){
 if(!term)return null
 const raw=String(term).trim(),n=norm(raw)
 const all=new Set()
 for(const t of ALL_TABS)for(const p of (R?.tabs27?.[t]||[]))for(const k of p.slice(1).flat())all.add(String(k).replace(/[#@*%]/g,''))
 if(all.has(raw))return raw
 for(const [rx,k] of CMD_ALIASES)if(rx.test(n))return k
 for(const k of all)if(norm(label27(k,false)).includes(n))return k
 return null
}
export function tabOfCommand(key){
 for(const t of ALL_TABS)for(const p of (R?.tabs27?.[t]||[]))if(p.slice(1).flat().some(k=>String(k).replace(/[#@*%]/g,'')===key))return t
 return null
}
export function guideCommand(key){
 const tab=tabOfCommand(key)
 if(!tab)return null
 const panel=tabs27[tab].find(p=>p.slice(1).flat().some(k=>String(k).replace(/[#@*%]/g,'')===key))
 return {key,tab,panel:panel[0],label:label27(key,false)}
}
export function resolveTabName(raw){
 if(!raw)return null
 const norm=String(raw).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 for(const [k,v] of TAB_ALIASES){
  const kn=k.normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  if(norm===kn||norm.includes(kn))return v
 }
 return ALL_TABS.find(t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(norm))||null
}

// Commands that are safe to trigger directly from UI control without unintended data loss
const SAFE_UI_COMMANDS=new Set([
 'select','wall','door','window','column','roof','ceiling','floor','glass','stairs','rail','ramp','room','level','grid',
 'beam','structwall','truss','brace','footing','slab','rebar','mesh','duct','pipe','air','machine','sprinkler','cable','tray','panel','light',
 'mepView','networks','sizing','dim','text','tag','allTags','section','three','plan','elevation','schedule','sheet','render','renderGallery',
 'visibility','graphics','thin','shadow','darkCanvas','materials','objectstyle','units','keys','info','params','sharedParams','globalParams',
 'phase','dynamo','audit','compare','issues','collab','workMonitor','energy','energyView','sharedParams','auditIDS','classBIM','estimateBC3','axisIFC','issuesBCF','solidOC',
 'fit','zoomIn','zoomOut','tile','single','props','browser','theme','help','search','fileMenu'
])

export const UI_CONTROL_TOOLS=[
 {
  name:'start_interactive_tour',
  description:'Toma el control visual de GABI 2027 e inicia un recorrido guiado interactivo en directo paso a paso por todas las pestañas de la cinta, botones, panel de Propiedades, Navegador de proyectos, vistas 2D/3D/MEP/Planos, controles visuales y atajos. Úsala SIEMPRE cuando el usuario diga que no sabe usar el programa, pida un recorrido/tour/tutorial o te pida tomar el control del software para enseñarle los botones y funcionalidades.',
  parameters:{
   type:'object',
   properties:{
    mode:{type:'string',enum:['full','quick','tab','stop'],description:'full = recorrido completo por todas las pestañas y zonas del software (por defecto); quick = recorrido rápido (7 pasos); tab = recorrido detallado de una pestaña concreta; stop = detener recorrido activo'},
    tab:{type:'string',description:'Nombre de pestaña si mode="tab" (ej. Arquitectura, Sistemas, Estructura, Analizar, Vista, Complementos)'},
    autoAdvanceMs:{type:'integer',description:'Milisegundos por paso en modo automático (por defecto 4800 ms; 0 para avance manual)'}
   }
  }
 },
 {
  name:'control_ui',
  description:'Toma el control directo de la interfaz de GABI 2027: cambia la pestaña activa de la cinta (Arquitectura, Estructura, Hormigón, Acero, Sistemas, Insertar, Anotar, Analizar, Masa y emplazamiento, Colaborar, Vista, Gestionar, Complementos, Modificar), resalta visualmente un botón o panel, cambia de vista o estilo visual, o ejecuta un comando de la interfaz.',
  parameters:{
   type:'object',
   properties:{
    tab:{type:'string',description:'Pestaña de la cinta a activar (ej. Arquitectura, Sistemas, Estructura, Hormigón, Acero, Insertar, Anotar, Analizar, Masa y emplazamiento, Colaborar, Vista, Gestionar, Complementos, Modificar)'},
    command:{type:'string',description:'Comando de interfaz opcional a ejecutar (ej. materials, visibility, keys, units, mepView, networks, auditIDS, estimateBC3, schedule, three, fit, render, dynamo, fileMenu)'},
    find:{type:'string',description:'Qu\u00e9 quiere hacer el usuario en lenguaje natural (ej. medir, muro, escalera, acotar, exportar IFC); resalta y marca el bot\u00f3n correspondiente cambiando a su pesta\u00f1a'},
    highlightCommand:{type:'string',description:'Clave data-c de un botón de la cinta a resaltar visualmente (ej. wall, door, duct, pipe, beam, auditIDS, sheet)'},
    highlightArea:{type:'string',enum:['tabs','ribbon','properties','browser','viewport','controls','status','infocenter','aiPane'],description:'Zona de la interfaz a resaltar con foco visual'},
    caption:{type:'string',description:'Texto breve explicativo para mostrar junto al foco visual'},
    view:{type:'string',description:'Vista opcional a abrir (p0, p1, three, mep, south, north, section, schedule, quant)'},
    style:{type:'string',description:'Estilo visual opcional (Realista, Colores coherentes, Sombreado, Línea oculta, Estructura alámbrica, Rayos X)'},
    theme:{type:'string',description:'Tema opcional (Claro, Oscuro, Cabecera gris)'},
    listTabs:{type:'boolean',description:'Si es true, devuelve el mapa completo de pestañas y grupos de botones de GABI 2027'}
   }
  }
 }
]

let activeTour=null
let highlightTimer=null
let calloutDelayTimer=null

function removeAllTourOverlays(){
 if(typeof document==='undefined')return
 document.querySelectorAll('#gabiTourSpot,#gabiTourCard').forEach(el=>el.remove())
}

function ensureTourStyles(){
 if(typeof document==='undefined'||document.getElementById('gabiTourStyle'))return
 const st=document.createElement('style')
 st.id='gabiTourStyle'
 st.textContent=`
  @keyframes gabiTourPulse{
   0%,100%{box-shadow:0 0 0 3px rgba(28,126,214,.92),0 0 0 8px rgba(28,126,214,.28),0 8px 28px rgba(0,0,0,.22)}
   50%{box-shadow:0 0 0 4px rgba(51,154,240,1),0 0 0 13px rgba(51,154,240,.14),0 8px 32px rgba(0,0,0,.28)}
  }
  #gabiTourSpot{
   position:fixed;z-index:9400;pointer-events:none;border-radius:6px;
   border:2.5px solid #1c7ed6;background:rgba(28,126,214,.09);
   transition:left .32s ease,top .32s ease,width .32s ease,height .32s ease,opacity .22s ease;
   animation:gabiTourPulse 1.8s ease-in-out infinite;
  }
  #gabiTourCard{
   position:fixed;z-index:9450;width:min(390px,calc(100vw - 24px));
   background:#ffffff;color:#1b2430;border:1.5px solid #1c7ed6;border-radius:10px;
   box-shadow:0 14px 38px rgba(15,23,42,.26);font:12.5px/1.45 "Segoe UI",system-ui,sans-serif;
   overflow:hidden;transition:left .3s ease,top .3s ease;
  }
  #gabiTourCard .gtHdr{
   display:flex;align-items:center;gap:8px;padding:8px 12px;
   background:linear-gradient(90deg,#1864ab,#1c7ed6);color:#fff;font-weight:700;font-size:12.5px;
  }
  #gabiTourCard .gtStep{
   font-size:10.5px;font-weight:700;padding:2px 7px;border-radius:999px;
   background:rgba(255,255,255,.22);white-space:nowrap;
  }
  #gabiTourCard .gtBody{padding:10px 12px 8px}
  #gabiTourCard .gtTitle{font-size:13.5px;font-weight:700;color:#0f172a;margin:0 0 5px}
  #gabiTourCard .gtDesc{margin:0 0 7px;color:#334155}
  #gabiTourCard .gtChips{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 4px}
  #gabiTourCard .gtChip{
   font-size:10.5px;padding:2px 6px;border-radius:5px;
   background:#edf2ff;color:#1d4ed8;border:1px solid #dbe4ff;font-weight:600;
  }
  #gabiTourCard .gtProg{height:3px;background:#e2e8f0;width:100%}
  #gabiTourCard .gtProg>div{height:100%;background:#1c7ed6;transition:width .3s ease}
  #gabiTourCard .gtFoot{
   display:flex;align-items:center;justify-content:space-between;gap:6px;
   padding:7px 10px;background:#f8fafc;border-top:1px solid #e2e8f0;
  }
  #gabiTourCard button{
   font:600 11.5px "Segoe UI",system-ui,sans-serif;padding:4px 9px;border-radius:6px;
   border:1px solid #cbd5e1;background:#fff;color:#1e293b;cursor:pointer;
  }
  #gabiTourCard button:hover{background:#f1f5f9}
  #gabiTourCard button.pri{background:#1c7ed6;color:#fff;border-color:#1864ab}
  #gabiTourCard button.pri:hover{background:#1864ab}
  #gabiTourCard button:disabled{opacity:.42;cursor:default}
 `
 document.head.appendChild(st)
}

function clearHighlight(){
 if(highlightTimer){clearTimeout(highlightTimer);highlightTimer=null}
 if(calloutDelayTimer){clearTimeout(calloutDelayTimer);calloutDelayTimer=null}
 if(typeof document==='undefined')return
 document.querySelectorAll('#gabiTourSpot').forEach(el=>el.remove())
 if(!activeTour)document.querySelectorAll('#gabiTourCard').forEach(el=>el.remove())
}

export function stopInteractiveTour(){
 if(activeTour?.timer){clearTimeout(activeTour.timer)}
 activeTour=null
 if(highlightTimer){clearTimeout(highlightTimer);highlightTimer=null}
 if(calloutDelayTimer){clearTimeout(calloutDelayTimer);calloutDelayTimer=null}
 removeAllTourOverlays()
}

function getRect(selector){
 if(typeof document==='undefined'||!selector)return null
 const el=document.querySelector(selector)
 if(!el)return null
 const r=el.getBoundingClientRect()
 if(r.width<2||r.height<2)return null
 return {el,r}
}

function positionSpotlightAndCard(selector,cardEl){
 if(typeof document==='undefined')return false
 let spot=document.getElementById('gabiTourSpot')
 if(!spot){
  spot=document.createElement('div')
  spot.id='gabiTourSpot'
  document.body.appendChild(spot)
 }
 const hit=getRect(selector)
 const vw=window.innerWidth||1280,vh=window.innerHeight||800
 const aiPane=document.getElementById('aiPane')
 const aiRect=aiPane&&!aiPane.hidden?aiPane.getBoundingClientRect():null
 const safeRight=aiRect&&aiRect.width>40?Math.max(420,aiRect.left-14):vw-14

 if(hit){
  const pad=4
  const left=Math.max(2,hit.r.left-pad)
  const top=Math.max(2,hit.r.top-pad)
  const width=Math.min(vw-left-2,hit.r.width+pad*2)
  const height=Math.min(vh-top-2,hit.r.height+pad*2)
  spot.style.opacity='1'
  spot.style.left=Math.round(left)+'px'
  spot.style.top=Math.round(top)+'px'
  spot.style.width=Math.round(width)+'px'
  spot.style.height=Math.round(height)+'px'
 }else{
  spot.style.opacity='0'
 }

 if(cardEl){
  const cw=Math.min(390,vw-24),ch=cardEl.offsetHeight||200
  let cx=Math.max(16,Math.min(safeRight-cw,Math.round((safeRight-cw)/2)))
  let cy=Math.round(vh-ch-44)
  if(hit){
   if(hit.r.bottom+ch+24<vh){
    cy=Math.round(hit.r.bottom+14)
    cx=Math.max(14,Math.min(safeRight-cw,Math.round(hit.r.left)))
   }else if(hit.r.top-ch-20>64){
    cy=Math.round(hit.r.top-ch-14)
    cx=Math.max(14,Math.min(safeRight-cw,Math.round(hit.r.left)))
   }else if(hit.r.right+cw+20<safeRight){
    cx=Math.round(hit.r.right+14)
    cy=Math.max(84,Math.min(vh-ch-34,Math.round(hit.r.top)))
   }else{
    cx=Math.max(14,Math.min(safeRight-cw,Math.round(safeRight-cw-12)))
    cy=Math.max(120,Math.min(vh-ch-38,Math.round(vh/2-ch/2)))
   }
  }
  cardEl.style.left=cx+'px'
  cardEl.style.top=cy+'px'
 }
 return !!hit
}

function showTransientCallout(selector,title,caption){
 if(typeof document==='undefined')return
 ensureTourStyles()
 stopInteractiveTour()
 const card=document.createElement('div')
 card.id='gabiTourCard'
 card.innerHTML=`
  <div class="gtHdr"><span style="flex:1">✨ Control UI · Agente GABI</span><button type="button" id="gtCloseOne" style="background:rgba(255,255,255,.2);color:#fff;border:0;padding:1px 7px">×</button></div>
  <div class="gtBody"><div class="gtTitle">${title}</div><p class="gtDesc">${caption}</p></div>
 `
 document.body.appendChild(card)
 card.querySelector('#gtCloseOne').onclick=clearHighlight
 positionSpotlightAndCard(selector,card)
 highlightTimer=setTimeout(clearHighlight,12000)
}

function buildFullTourSteps(D){
 const firstSheet=sheetKeys(D)[0]||null
 return [
  {
   id:'welcome',
   title:'Bienvenida a GABI 2027 (Entorno BIM completo)',
   desc:'He tomado el control de la interfaz para enseñarte paso a paso todas las zonas y pestañas de GABI. Puedes pulsar Pausar, Anterior o Siguiente en cualquier momento.',
   chips:['Barra de cinta','Propiedades','Navegador','Visor 3D/2D','Agente IA'],
   selector:'#tabs',
   action:ctx=>{ctx.S.tab='Arquitectura';ctx.S.collapse=false;ctx.top?.()}
  },
  {
   id:'archivo',
   title:'Botón Archivo y Barra de Acceso Rápido',
   desc:'En «Archivo» creas proyectos nuevos, abres ejemplos, recuperas copias y exportas a IFC4/4.3, DXF, GLB, OBJ, STL, CSV o PDF vectorial. Arriba tienes Guardar, Deshacer (Ctrl+Z), Rehacer, Vista 3D y Medir.',
   chips:['Archivo','Guardar','Ctrl+Z Deshacer','Exportar IFC/PDF/DXF'],
   selector:'#tabs [data-c="fileMenu"], #title',
   action:ctx=>{ctx.S.tab='Arquitectura';ctx.top?.()}
  },
  {
   id:'arquitectura',
   title:'Pestaña Arquitectura · Modelado principal',
   desc:'Aquí diseñas el edificio: Muros (WA), Puertas (DR), Ventanas (WN), Pilares (CL), Cubiertas, Techos, Suelos, Muros cortina (inclinados, curvos o diagrid), Escaleras (Recta, L, U, Caracol), Barandillas, Habitaciones, Huecos, Niveles (LL) y Rejillas (GR).',
   chips:['WA Muro','DR Puerta','WN Ventana','Escaleras','Muro cortina','Habitaciones'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Arquitectura';ctx.top?.()}
  },
  {
   id:'estructura',
   title:'Pestaña Estructura · Esqueleto y cimentación',
   desc:'Modela Vigas (BM), Muros estructurales, Pilares, Cerchas, Tornapuntas, Sistemas de vigas, Uniones estructurales, Zapatas aisladas, Muros de cimentación y Losas armadas.',
   chips:['BM Viga','Cercha','Zapatas','Uniones','Losa'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Estructura';ctx.top?.()}
  },
  {
   id:'hormigon',
   title:'Pestaña Hormigón · Armaduras EC2 y Prefabricado',
   desc:'Genera armadura 3D paramétrica (Barras, Camino, Área, Mallazo), configura recubrimientos normativos (EC2 / ISO 3766) y gestiona segmentación, planos de taller y CAM de elementos prefabricados.',
   chips:['Armadura 3D','Recubrimientos','Mallazo','Prefabricado CAM'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Hormigón';ctx.top?.()}
  },
  {
   id:'acero',
   title:'Pestaña Acero · Perfiles EN 10365 y Uniones EC3',
   desc:'Diseña estructuras metálicas con perfiles normalizados IPE/HEB (EN 10365), placas de anclaje, tornillería, soldaduras, cortes paramétricos y comprobación estructural según Eurocódigo 3.',
   chips:['Perfiles IPE/HEB','Placas y tornillos','Soldaduras','Cortes paramétricos'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Acero';ctx.top?.()}
  },
  {
   id:'sistemas',
   title:'Pestaña Sistemas · Instalaciones MEP 3D',
   desc:'Modela Climatización (conductos DT, difusores/rejillas AT, unidades UTA), Fontanería y Saneamiento con pendiente Manning (PI), Protección contra Incendios (rociadores SK), Electricidad (cables, bandejas, cuadros EE, luminarias LF) y Redes MEP.',
   chips:['DT Conducto','PI Tubería','SK Rociador','EE Cuadro','LF Luminaria','Cálculo MEP'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Sistemas';ctx.top?.()}
  },
  {
   id:'insertar',
   title:'Pestaña Insertar · Vínculos, IFC, CAD y Familias',
   desc:'Vincula modelos IFC4/IFC4.3, planos CAD/DXF, topografías, nubes de puntos LiDAR (.las/.pts), PDF/imágenes de referencia, importa gbXML y carga familias paramétricas (.gfa/.rfa).',
   chips:['Vincular IFC','CAD/DXF','Nube LiDAR','Familias .GFA'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Insertar';ctx.top?.()}
  },
  {
   id:'anotar',
   title:'Pestaña Anotar · Cotas, Etiquetas y Detalles',
   desc:'Documenta tus planos con Cotas alineadas (DI), angulares, radiales y de pendiente, Líneas de detalle (DL), Regiones rellenas, Nubes de revisión, Textos (TX), Etiquetas automáticas por categoría y Leyendas de color.',
   chips:['DI Cota','TX Texto','Etiquetar todo','Nube revisión','Leyendas'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Anotar';ctx.top?.()}
  },
  {
   id:'analizar',
   title:'Pestaña Analizar · FEA, Energía, WWR y Tablas',
   desc:'Ejecuta cálculo estructural 3D FEA (ELU) con mapa de calor de esfuerzos, analiza cargas térmicas, relación ventana-muro (WWR), carbono embebido, ruta crítica MEP ASHRAE, recorridos de evacuación e informes de paneles.',
   chips:['Modelo analítico','Cálculo FEA','Energía y CO₂','Informes MEP','Ruta evacuación'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Analizar';ctx.top?.()}
  },
  {
   id:'masa',
   title:'Pestaña Masa y emplazamiento · Urbanismo y Terreno',
   desc:'Crea masas conceptuales 3D para estudiar volúmenes y convertir sus caras en muros, cubiertas o muros cortina; modela parcelas, terrenos, vegetación, aparcamientos y piscinas.',
   chips:['Masa conceptual','Muro por cara','Terreno','Vegetación','Aparcamiento'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Masa y emplazamiento';ctx.top?.()}
  },
  {
   id:'colaborar',
   title:'Pestaña Colaborar · Multi-PC LAN, Colisiones e Incidencias',
   desc:'Trabaja en equipo con varios PCs en red local mediante WebSocket CRDT (Subproyectos y Sincronizar con central), compara revisiones del modelo, comprueba colisiones 3D (BVH) y gestiona incidencias BCF.',
   chips:['Trabajo LAN Multi-PC','Sincronizar central','Comparar cambios','Colisiones 3D','Incidencias BCF'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Colaborar';ctx.top?.()}
  },
  {
   id:'vista',
   title:'Pestaña Vista · 3D, Secciones, Planos ISO y Render',
   desc:'Controla Visibilidad/Gráficos (VG), Plantillas de vista, Renderizado, crea Vistas 3D, Secciones vectoriales, Alzados, Tablas de planificación, Planos ISO A0–A4 con cajetín y organiza ventanas en mosaico (WT).',
   chips:['VG Visibilidad','Sección','Planos A0–A4','Tablas','Render','WT Mosaico'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Vista';ctx.top?.()}
  },
  {
   id:'gestionar',
   title:'Pestaña Gestionar · Materiales, Parámetros, Fases y Dynamo',
   desc:'Configura el Navegador de Materiales PBR, Unidades (UN), Parámetros compartidos/globales, Ubicación geográfica, Opciones de diseño, Diseño generativo, Fases de obra, Macros y Programación visual Dynamo.',
   chips:['Materiales PBR','UN Unidades','Parámetros','Fases','Dynamo Visual'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Gestionar';ctx.top?.()}
  },
  {
   id:'complementos',
   title:'Pestaña Complementos · Entrega BIM (IDS, BC3, OCCT, BCF)',
   desc:'Herramientas avanzadas de entrega profesional: Validar y reparar IDS 1.0 sobre IFC 4.3, Clasificación BIM, Presupuesto FIEBDC-3 (.bc3), Eje IFC, Incidencias BCF, Perfiles sólidos OpenCASCADE (STEP/SVG) y Generador de cerchas.',
   chips:['Validar IDS','Presupuesto BC3','Perfil OCCT STEP','Eje IFC','Cerchas'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Complementos';ctx.top?.()}
  },
  {
   id:'modificar',
   title:'Pestaña Modificar · Edición precisa y CSG',
   desc:'Herramientas universales de edición: Alinear (AL), Mover (MV), Copiar (CO), Rotar (RO), Simetría (MM), Desfasar (OF), Matriz (AR), Dividir (SL), Recortar esquina (TR), Cortar/Unir geometría CSG, Pintar (PT) y Bloquear (PN).',
   chips:['AL Alinear','MV Mover','CO Copiar','RO Rotar','TR Recortar','Cortar/Unir CSG'],
   selector:'#ribbon',
   action:ctx=>{ctx.S.tab='Modificar';ctx.top?.()}
  },
  {
   id:'propiedades',
   title:'Panel de Propiedades · Datos paramétricos en vivo',
   desc:'Muestra y edita al instante todas las propiedades del elemento seleccionado (o de la vista actual si no hay selección): niveles, cotas, grosor, altura, material, capas compuestas (Editar tipo), inclinación y marca.',
   chips:['Propiedades de ejemplar','Editar tipo','Capas 1–5','Restricciones'],
   selector:'#properties',
   action:ctx=>{ctx.S.showProps=true;ctx.arrangeDock?.();ctx.refresh?.()}
  },
  {
   id:'navegador_planta',
   title:'Navegador de Proyectos · Plantas 2D, 3D, MEP y Planos',
   desc:'Desde aquí cambias entre Planos de planta (Nivel 1, Nivel 2), Vistas 3D, Coordinación MEP, Alzados, Secciones, Tablas de planificación y Planos listos para imprimir. Mira cómo cambio ahora a la Planta Nivel 1.',
   chips:['Plantas 2D','Vista {3D}','Coordinación MEP','Alzados y Secciones','Planos'],
   selector:'#browser',
   action:ctx=>{ctx.S.showTree=true;ctx.arrangeDock?.();ctx.switchView?.('p0');ctx.refresh?.()}
  },
  {
   id:'visor_3d_controles',
   title:'Visor 3D interactivo y Barra de Controles Visuales',
   desc:'En el visor 3D puedes orbitar, hacer zoom, usar el ViewCube y activar estilos visuales abajo (Estructura alámbrica, Línea oculta, Sombreado, Colores coherentes, Realista con PBR y Sombras). Ahora vuelvo a {3D} en modo Realista.',
   chips:['ViewCube 3D','Escala 1:100','Estilo Realista','Sombras','Ocultar/Aislar'],
   selector:'#controls',
   action:ctx=>{ctx.switchView?.('three');ctx.S.style='Realista';ctx.refresh?.()}
  },
  {
   id:'plano_y_agente',
   title:'Planos ejecutivos y Agente BIM IA (Siempre a tu servicio)',
   desc:`${firstSheet?'Puedes abrir tus planos montados en cualquier momento desde las pestañas superiores o el Navegador. ':''}Desde este panel del Agente IA puedes pedirme crear edificios, naves, depuradoras, añadir ramales MEP, comprobar colisiones 3D, calcular FEA, generar planos PDF o abrir cualquier pestaña y herramienta. Todo se deshace con Ctrl+Z.`,
   chips:['Crear elementos','Macros Obra Civil','Colisiones & FEA','Planos PDF','Ctrl+Z seguro'],
   selector:'#aiPane',
   action:ctx=>{ctx.S.tab='Arquitectura';ctx.switchView?.('three');ctx.S.style='Realista';ctx.top?.();ctx.refresh?.()}
  }
 ]
}

function buildQuickTourSteps(D){
 const full=buildFullTourSteps(D)
 const keep=new Set(['welcome','arquitectura','sistemas','analizar','vista','complementos','propiedades','navegador_planta','visor_3d_controles','plano_y_agente'])
 return full.filter(s=>keep.has(s.id))
}

function buildTabTourSteps(tabName){
 const panels=tabs27[tabName]||[]
 const steps=[{
  id:'tab_intro',
  title:`Pestaña ${tabName} · Vista general`,
  desc:`Esta pestaña agrupa ${panels.length} bloques de herramientas: ${panels.map(p=>p[0]).join(', ')}.`,
  chips:panels.map(p=>p[0]).slice(0,6),
  selector:`#tabs [data-tab="${tabName}"]`,
  action:ctx=>{ctx.S.tab=tabName;ctx.S.collapse=false;ctx.top?.()}
 }]
 for(const panel of panels){
  const [groupName,...items]=panel
  const keys=items.flat().map(x=>String(x).replace(/[#@*%]/g,'')).filter(Boolean)
  const names=keys.map(k=>label27(k,false)).slice(0,6)
  const firstKey=keys[0]
  steps.push({
   id:'panel_'+groupName,
   title:`${tabName} → ${groupName}`,
   desc:`Bloque «${groupName}»: incluye ${names.join(', ')}${keys.length>6?' y más herramientas':''}.`,
   chips:names,
   selector:firstKey?`#ribbon [data-c="${firstKey}"], #ribbon`:'#ribbon',
   action:ctx=>{ctx.S.tab=tabName;ctx.S.collapse=false;ctx.top?.()}
  })
 }
 return steps
}

export function startGuidedTour(args={},ctx={}){
 if(args.mode==='stop'){
  stopInteractiveTour()
  return {ok:true,stopped:true,message:'Recorrido guiado detenido.'}
 }
 const D=ctx.getDoc?.()||ctx.D||{views:{}}
 const mode=args.mode||'full'
 const resolvedTab=args.tab?resolveTabName(args.tab):null
 const steps=mode==='tab'&&resolvedTab
  ?buildTabTourSteps(resolvedTab)
  :mode==='quick'
   ?buildQuickTourSteps(D)
   :buildFullTourSteps(D)

 const autoMs=args.autoAdvanceMs!=null?Math.max(0,Math.min(15000,Number(args.autoAdvanceMs)||0)):4800

 // Headless / Node unit-test safe path
 if(typeof document==='undefined'){
  try{steps[0]?.action?.(ctx)}catch{}
  return {
   ok:true,mode,totalSteps:steps.length,
   tabsCovered:ALL_TABS,
   stepsPreview:steps.map((s,i)=>({step:i+1,title:s.title}))
  }
 }

 stopInteractiveTour()
 ensureTourStyles()

 const state={
  steps,
  index:0,
  paused:autoMs===0,
  autoMs:autoMs||4800,
  timer:null
 }
 activeTour=state

 const card=document.createElement('div')
 card.id='gabiTourCard'
 document.body.appendChild(card)

 const renderStep=()=>{
  if(activeTour!==state)return
  if(state.timer){clearTimeout(state.timer);state.timer=null}
  const st=state.steps[state.index]
  if(!st){stopInteractiveTour();return}
  try{st.action?.(ctx)}catch{}
  const pct=Math.round(((state.index+1)/state.steps.length)*100)
  card.innerHTML=`
   <div class="gtHdr">
    <span style="flex:1">🧭 Recorrido guiado · GABI 2027</span>
    <span class="gtStep">Paso ${state.index+1} / ${state.steps.length}</span>
   </div>
   <div class="gtProg"><div style="width:${pct}%"></div></div>
   <div class="gtBody">
    <div class="gtTitle">${st.title}</div>
    <p class="gtDesc">${st.desc}</p>
    ${st.chips?.length?`<div class="gtChips">${st.chips.map(c=>`<span class="gtChip">${c}</span>`).join('')}</div>`:''}
   </div>
   <div class="gtFoot">
    <div style="display:flex;gap:5px">
     <button type="button" id="gtPrev" ${state.index===0?'disabled':''}>◀ Anterior</button>
     <button type="button" id="gtPause">${state.paused?'▶ Auto':'⏸ Pausar'}</button>
    </div>
    <div style="display:flex;gap:5px">
     <button type="button" id="gtStop">✕ Salir</button>
     <button type="button" id="gtNext" class="pri">${state.index===state.steps.length-1?'Finalizar ✓':'Siguiente ▶'}</button>
    </div>
   </div>
  `
  card.querySelector('#gtPrev').onclick=()=>{if(state.index>0){state.index--;renderStep()}}
  card.querySelector('#gtNext').onclick=()=>{
   if(state.index<state.steps.length-1){state.index++;renderStep()}
   else{stopInteractiveTour();ctx.toast?.('Recorrido guiado por GABI 2027 completado.')}
  }
  card.querySelector('#gtPause').onclick=()=>{
   state.paused=!state.paused
   renderStep()
  }
  card.querySelector('#gtStop').onclick=()=>{
   stopInteractiveTour()
   ctx.toast?.('Recorrido guiado cerrado.')
  }
  requestAnimationFrame(()=>positionSpotlightAndCard(st.selector,card))
  if(!state.paused&&state.index<state.steps.length-1){
   state.timer=setTimeout(()=>{
    if(activeTour===state&&!state.paused){state.index++;renderStep()}
   },state.autoMs)
  }
 }

 renderStep()
 ctx.toast?.(`Recorrido guiado iniciado (${steps.length} pasos · control automático activo).`)
 return {
  ok:true,
  started:true,
  mode,
  tab:resolvedTab||undefined,
  totalSteps:steps.length,
  autoAdvanceSec:+(state.autoMs/1000).toFixed(1),
  tabsCovered:mode==='tab'&&resolvedTab?[resolvedTab]:ALL_TABS,
  stepsPreview:steps.map((s,i)=>`${i+1}. ${s.title}`)
 }
}

export function executeUIControlTool(name,args={},ctx={}){
 if(name==='start_interactive_tour'){
  return startGuidedTour(args,ctx)
 }
 if(name!=='control_ui')return null

 const {S,top,refresh,switchView,run,arrangeDock,toast}=ctx
 const actions=[]

 if(args.listTabs){
  const summary={}
  for(const [tabName,panels] of Object.entries(tabs27)){
   summary[tabName]=panels.map(p=>({
    panel:p[0],
    buttons:p.slice(1).flat().map(x=>String(x).replace(/[#@*%]/g,'')).filter(Boolean).slice(0,10).map(k=>`${label27(k,false)} (${k})`)
   }))
  }
  return {ok:true,activeTab:S?.tab||'Arquitectura',tabs:ALL_TABS,ribbonMap:summary}
 }

 if(args.find&&!args.highlightCommand){
  const exactTab=ALL_TABS.find(t=>norm(t)===norm(args.find))||(norm(args.find)==='archivo'?'Archivo':null)
  if(exactTab){args.tab=exactTab;args.find=undefined}
 }
 if(args.highlightCommand||args.find){
  const key=resolveCommandKey(args.highlightCommand||args.find)
  if(!key)return {ok:false,error:'No encuentro ese bot\u00f3n: '+(args.highlightCommand||args.find)}
  args.highlightCommand=key
  args.tab=tabOfCommand(key)||args.tab
  args.caption=('Aqu\u00ed est\u00e1: '+label27(key,false)+'. Haz clic en este bot\u00f3n.')
 }
 if(args.tab){
  const target=resolveTabName(args.tab)
  if(!target)return {ok:false,error:`Pestaña desconocida: ${args.tab}. Disponibles: ${ALL_TABS.join(', ')}`}
  if(target==='Archivo'){
   run?.('fileMenu')
   actions.push('Menú Archivo abierto')
  }else if(S){
   S.tab=target
   S.collapse=false
   top?.()
   actions.push(`Pestaña activa: ${target}`)
  }
 }

 if(args.theme&&S){
  const tLow=String(args.theme).toLowerCase()
  const normTheme=/oscuro|dark/.test(tLow)?'Oscuro':/claro|light/.test(tLow)?'Claro':/gris/.test(tLow)?'Cabecera gris':args.theme
  S.theme=normTheme
  S.darkCanvas=normTheme==='Oscuro'
  try{localStorage.gabiTheme=S.theme}catch{}
  actions.push(`Tema: ${normTheme}`)
 }
 if(args.style&&S){
  const sLow=norm(args.style)
  const styles=['Colores coherentes','Sombreado','Línea oculta','Estructura alámbrica','Realista','Rayos X']
  S.style=styles.find(x=>norm(x)===sLow)||args.style
  actions.push(`Estilo visual: ${S.style}`)
 }
 if(args.view){
  const vLow=norm(args.view)
  const vKey=/^(p0|nivel\s*1|planta\s*1|planta\s*baja)$/.test(vLow)?'p0':/^(p1|nivel\s*2|planta\s*2)$/.test(vLow)?'p1':/^(three|3d|\{3d\}|vista\s*3d)$/.test(vLow)?'three':/^(mep|coordinacion\s*mep)$/.test(vLow)?'mep':/^(south|sur)$/.test(vLow)?'south':/^(north|norte)$/.test(vLow)?'north':/^(section|seccion)$/.test(vLow)?'section':args.view
  switchView?.(vKey)
  actions.push(`Vista: ${vKey}`)
 }
 if(args.command){
  const cmd=String(args.command).trim()
  if(!SAFE_UI_COMMANDS.has(cmd)){
   return {ok:false,error:`Comando UI no permitido o desconocido: ${cmd}`}
  }
  run?.(cmd)
  actions.push(`Comando ejecutado: ${label27(cmd,false)} (${cmd})`)
 }

 const areaMap={
  tabs:'#tabs',ribbon:'#ribbon',properties:'#properties',browser:'#browser',
  viewport:'#area',controls:'#controls',status:'#status',infocenter:'#infocenter',aiPane:'#aiPane'
 }
 let hlSel=null
 if(args.highlightCommand)hlSel=(typeof document!=='undefined'&&document.querySelector(`#ribbon [data-c="${args.highlightCommand}"]`)?`#ribbon [data-c="${args.highlightCommand}"]`:`#title [data-c="${args.highlightCommand}"]`)
 else if(args.highlightArea&&areaMap[args.highlightArea])hlSel=areaMap[args.highlightArea]
 else if(args.tab)hlSel=`#ribbon`

 if(args.highlightArea==='properties'&&S){S.showProps=true;arrangeDock?.()}
 if(args.highlightArea==='browser'&&S){S.showTree=true;arrangeDock?.()}

 refresh?.()
 if(hlSel&&(args.highlightCommand||args.highlightArea||args.caption)){
  const title=args.highlightCommand?`Herramienta: ${label27(args.highlightCommand,false)}`:(args.tab?`Pestaña ${args.tab}`:'Interfaz de GABI 2027')
  const cap=args.caption||actions.join(' · ')||'Zona destacada por el Agente BIM.'
  if(calloutDelayTimer)clearTimeout(calloutDelayTimer)
  calloutDelayTimer=setTimeout(()=>showTransientCallout(hlSel,title,cap),80)
  actions.push(`Resaltado visual: ${args.highlightCommand||args.highlightArea||args.tab}`)
 }
 if(actions.length)toast?.(`[IA] ${actions[0]}`)
 return {ok:true,activeTab:S?.tab,activeView:S?.view,style:S?.style,actions}
}
