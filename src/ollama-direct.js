// Direct browser-to-Ollama detector & native /api/chat client for static web / GitHub Pages.
// Allows any PC opening GABI Web (https://.../REVIT-GABICAD/) with local Ollama installed
// to auto-detect Ollama at http://127.0.0.1:11434 (or custom URL) and run tool-calling natively.

const EMBED_RE=/embed|nomic-embed|mxbai-embed|bge-|all-minilm|snowflake-arctic-embed/i

const COMPACT_GABI_SYS=`Eres el Agente BIM experto de **GABICAD (GABI 2027)** integrado en el editor BIM 3D. Responde en español, breve y preciso.
REGLAS ESTRICTAS:
1. FUERA DE ÁMBITO: Si preguntan algo ajeno a GABICAD, BIM, CAD, arquitectura, ingeniería o construcción (hora, clima, recetas, fútbol, chistes, política, etc.), NO llames herramientas y responde EXACTAMENTE:
"Lo siento, soy un asistente de GABICAD, ¿necesitas que te ayude con el programa?"
2. SALUDOS: Si solo saludan ("hola", "gracias", "qué tal", "quién eres"), responde breve y amable sin volcar inventario ni llamar herramientas.
3. FOCO Y UI:
- "llévame a / enfoca / haz zoom en..." -> \`focus_element\`.
- Recorrido guiado / tour / no sé usar -> \`start_interactive_tour\`.
- Encontrar botón / abrir pestaña -> \`control_ui\`.
- Cómo hacer / atajos / manual -> \`search_gabi_manual\`.
4. PRESUPUESTO CYPE, CTE, 4D Y MEDIDAS:
- Presupuesto / costes / mano de obra / CYPE / Zyper -> \`calculate_cype_budget\` directamente sin pedir datos previos.
- Normativa CTE -> \`check_cte_compliance\`. Cronograma 4D / Gantt -> \`generate_construction_schedule\`.
- Distancias / áreas / volúmenes exactos -> \`measure_distance_and_geometry\`.
5. MODELADO, INGENIERÍA Y DOCUMENTACIÓN:
- Pórticos 3D / apoyos / empotrar / cargas -> \`assign_frame_action\` o \`run_fem_analysis\`.
- Ejes civiles / PK / clotoide -> \`create_civil_alignment\` / \`inspect_civil_alignment\`.
- Toposólido / excavar / nivelar / tierras -> \`create_toposolid\` / \`excavate_toposolid\` / \`report_earthworks\`.
- Sólidos OCCT / chaflán / redondeo / cubiertas / muros apilados -> \`shape_solid_occt\` / \`shape_pitched_roof\` / \`stack_wall_sections\` / \`attach_walls_to_roof\`.
- Familias paramétricas / candados -> \`edit_parametric_family\` / \`inspect_family_and_flex\`.
- MEP autoruteo / saneamiento / predimensionamiento -> \`audit_mep_and_autoroute\` / \`size_mep_network\` / \`add_mep_branch_3d\`.
- Juego ejecutivo de planos -> \`issue_drawing_set\` / \`create_sheet_and_place_views\`.
- Edición masiva -> \`batch_edit_elements\`. Estancias -> \`build_parametric_room_or_zone\`.
- Vaciar proyecto / borrar toda la casa ("borra la casa", "quita la casa", "sin casa", "proyecto vacío", "empieza desde cero") -> \`clear_project_canvas\`.
- Crear grandes obras / edificios nuevos ("nave industrial", "depuradora", "presa", "estación", "edificio nuevo") -> llama directamente a \`create_industrial_warehouse_3d\`, \`create_water_treatment_plant_3d\`, \`create_dam_or_hydraulic_structure_3d\`, \`create_station_or_terminal_3d\` o \`create_building_floorplan_3d\` con \`newProject:true\`.
- Crear estancia/garaje/oficina/porche anexo -> \`build_parametric_room_or_zone\`.
- Crear/modificar/eliminar elementos -> \`create_elements\` / \`modify_elements\` / \`place_element_relative\`. Para quitar/borrar/eliminar un elemento concreto ("quita la terraza", "borra la piscina", "elimina los árboles"), busca primero con \`query_elements\` usando \`search\` (ej. \`search:"terraza"\` para la losa de terraza, NO \`category:"pool"\`) y después llama a \`delete_elements\` con sus \`ids\`.
6. NUNCA inventes acciones sin llamar a la herramienta en este turno. Si piden "no modifiques" o solo consulta, usa solo lectura.`

function isOffTopic(low){
 if(/\b(gabi|gabicad|revit|bim|cad|ifc|bc3|ids|cype|zyper|cte|occt|xlsx|muro|pared|forjado|suelo|losa|puerta|ventana|pilar|viga|portico|empotrar|empotra|apoyo|carga|hidrostatica|clotoide|rasante|eje civil|toposolido|excava|desmonte|terraplen|chaflan|redondea|buhardilla|escalera|cubierta|tejado|mep|conducto|tuberia|rociador|luminaria|rejilla|difusor|plano|cota|acotar|medir|fea|colision|estructura|acero|hormigon|armadura|ferralla|depuradora|edar|presa|nave|estacion|edificio|vista|nivel|atico|material|pestana|boton|recorrido|tour|tutorial|tema|proyecto|elemento|habitacion|wwr|carbono|dynamo|dxf|dwg|pdf|render|captura|atajo|capa|nucleo|familia|coordenada|marca|hueco|presupuesto|medicion|coste|mano de obra|saneamiento|pendiente|ocultar|aisla|seccion|perspectiva|sombra|solar|escala|lan|piscina|llevame|enfoca|zoom|distancia|volumen|peso|superficie|cronograma|gantt|incidencia|bcf|deshaz|garaje|oficina|porche|renumera|bloquea|omniclass|gubimclass|fase)\b/.test(low))return false
 return /\b(que hora|hora es|que dia es|que tiempo hace|clima|lluvia|temperatura|receta|cocin|tortilla|pasta|paella|mundial|futbol|baloncesto|deporte|chiste|broma|capital de|pelicula|serie|musica|cancion|poema|poesia|bitcoin|cripto|bolsa|acciones|traduce|traduces|frances|aleman|horoscopo|politica|presidente|quien gano)\b/.test(low)
}

export function selectCompactTools(allTools,msgs,plannedTool){
 if(plannedTool){
  const exact=allTools.filter(t=>t.name===plannedTool)
  if(exact.length)return exact
 }
 const userMsgs=msgs.filter(m=>m.role==='user')
 const lastUserMsg=userMsgs.at(-1)
 const rawTxt=userMsgs.slice(-2).map(m=>String(m?.text||'').replace(/\[Nota del sistema:[\s\S]*$/,'')).join(' ').trim()
 const singleTxt=String(lastUserMsg?.text||'').replace(/\[Nota del sistema:[\s\S]*$/,'').trim()
 const singleLow=singleTxt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const low=rawTxt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const hasImgs=Boolean(lastUserMsg?.images?.length||lastUserMsg?.imageDataUrl)
 const cleanGreet=singleLow.replace(/[¡!¿?.,;:]+/g,'').trim()

 if(!hasImgs&&(/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|hi|hello|que tal|saludos|gracias|muchas gracias|ok|vale|perfecto|genial|adios|hasta luego|quien eres|que puedes hacer( en gabi(cad)?)?)$/.test(cleanGreet)||isOffTopic(singleLow))){
  return []
 }
 if(!hasImgs&&(/\b(toma el control|recorrido|tour|tutorial|guiame|no se usar|como uso el programa|como se usa el programa)\b/.test(singleLow)||/\b(para|deten|cierra|termina)\b.*\b(recorrido|tour|tutorial)\b/.test(singleLow))){
  return allTools.filter(t=>['start_interactive_tour','control_ui'].includes(t.name))
 }
 if(!hasImgs&&/\b(llevame|enfoca|acercame|haz zoom|zoom a|zoom en|muestrame de cerca|selecciona y acerca|vuelve a encuadrar|encuadra todo|centra la camara)\b/.test(singleLow)){
  return allTools.filter(t=>['focus_element','control_section_and_visibility'].includes(t.name))
 }
 if(!hasImgs&&(/\b(cype|zyper|base de precios|generador de precios|mano de obra|llave en mano|gastos generales|beneficio industrial|\bpem\b|\bpec\b)\b/.test(singleLow)||(/presupuesto|coste/.test(singleLow)&&/(madrid|cataluna|barcelona|andalucia|pais vasco|valencia|galicia|tuberias|materiales|iva|calidad|completo|detallado)/.test(singleLow)))){
  return allTools.filter(t=>['calculate_cype_budget','export_bc3','report_cost','import_bc3_bank'].includes(t.name))
 }
 if(!hasImgs&&/\b(cte|codigo tecnico|db-?sua|db-?si|db-?he|db-?hs|blondel|accesibilidad|transmitancia|normativa espanola)\b/.test(singleLow)){
  return allTools.filter(t=>['check_cte_compliance','run_mep_and_sustainability'].includes(t.name))
 }
 if(!hasImgs&&/\b(cronograma|planificacion 4d|gantt|duracion de obra|semanas de obra|meses de obra|certificacion mensual|curva s|cuadrilla)\b/.test(singleLow)){
  return allTools.filter(t=>['generate_construction_schedule','calculate_cype_budget'].includes(t.name))
 }
 if(!hasImgs&&(/\bdistancia\s+(exacta\s+)?entre\b/.test(singleLow)||/\b(mide|calcula).*(area neta|volumen|peso|dimensiones|superficie total de|longitud total de)\b/.test(singleLow))){
  return allTools.filter(t=>t.name==='measure_distance_and_geometry')
 }
 if(!hasImgs&&/\b(caja de seccion|section box|aisla|aislar|restablece(r)?( toda)? la visibilidad|quita(r)? el aislamiento|perspectiva|ortogonal|recorrido solar|trayectoria solar|sombras|lineas finas|escala 1\s*:)\b/.test(singleLow)){
  return allTools.filter(t=>['control_section_and_visibility','isolate_active_selection','switch_view_and_select'].includes(t.name))
 }
 if(!hasImgs&&/\b(empotr|apoyo|articulad|carga puntual|carga distribuida|carga hidrostatica|portico|viga seleccionada|caso h|caso g|caso q|flecha|reacciones|esfuerzos)\b/.test(singleLow)){
  return allTools.filter(t=>['assign_frame_action','run_fem_analysis','query_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(eje civil|alineacion civil|clotoide|rasante|\bpk\s*\d|replanteo)\b/.test(singleLow)){
  return allTools.filter(t=>['create_civil_alignment','inspect_civil_alignment'].includes(t.name))
 }
 if(!hasImgs&&/\b(toposolido|excava|nivela a cota|balance de tierras|desmonte|terraplen)\b/.test(singleLow)){
  return allTools.filter(t=>['create_toposolid','excavate_toposolid','report_earthworks'].includes(t.name))
 }
 if(!hasImgs&&/\b(redondea|chaflan|achaflana|muro apilado|apila el muro|cuatro aguas|buhardilla|enlaza.*cubierta|pendiente de superficie|escalera.*niveles|conecta.*escalera)\b/.test(singleLow)){
  return allTools.filter(t=>['shape_solid_occt','shape_pitched_roof','stack_wall_sections','attach_walls_to_roof','set_surface_slopes','connect_stair_levels'].includes(t.name))
 }
 if(!hasImgs&&/\b(familia parametrica|candados de la familia|flexion.*familia|ajusta.*familia)\b/.test(singleLow)){
  return allTools.filter(t=>['edit_parametric_family','inspect_family_and_flex','list_families'].includes(t.name))
 }
 if(!hasImgs&&/\b(juego de planos|planos ejecutivos|organiza todos los planos)\b/.test(singleLow)){
  return allTools.filter(t=>['issue_drawing_set','create_sheet_and_place_views','list_sheets'].includes(t.name))
 }
 if(!hasImgs&&/\b(conectores mep|enruta|autoruteo|trazado mep|predimensiona la red|comprueba el trazado)\b/.test(singleLow)){
  return allTools.filter(t=>['audit_mep_and_autoroute','size_mep_network','add_mep_branch_3d','report_mep_networks'].includes(t.name))
 }
 if(!hasImgs&&!/\b(deja|excepto|menos|solo)\b/.test(singleLow)&&(/\b(borra|quita|elimina|limpia|vacia)\s+(toda\s+la\s+casa|la\s+casa|todo\s+el\s+proyecto|el\s+proyecto|todo\s+el\s+modelo|todo)\b/.test(singleLow)||/\b(proyecto\s+vacio|empieza\s+de(sde)?\s+cero|lienzo\s+vacio)\b/.test(singleLow))){
  return allTools.filter(t=>['clear_project_canvas','create_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(renumera|bloquea todos|desbloquea todos|bloquea los|desbloquea los|asigna.*fase|clasifica.*omniclass|gubimclass|copia.*al nivel|duplica.*al nivel|desplaza todos)\b/.test(singleLow)||(!hasImgs&&/\b(cambia|sube|pon|abre)\b/.test(singleLow)&&/\b(todos los|todas las)\b/.test(singleLow))){
  return allTools.filter(t=>['batch_edit_elements','query_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(anade un nivel|crea un nivel|nuevo nivel|nivel 3|atico|cuadro de superficies|superficies utiles|renombra la habitacion|crea una habitacion llamada)\b/.test(singleLow)){
  return allTools.filter(t=>['manage_levels_and_rooms','list_levels'].includes(t.name))
 }
 if(!hasImgs&&/\b(incidencia bcf|crea una incidencia|registra una incidencia|resuelve la incidencia|lista las incidencias|deshaz lo ultimo|deshaz el ultimo|deshacer lo ultimo)\b/.test(singleLow)){
  return allTools.filter(t=>['manage_issues_and_revisions','list_issues'].includes(t.name))
 }
 if(!hasImgs&&/\b(garaje|oficina tecnica|estancia anexa|ampliacion|porche|trastero)\b/.test(singleLow)&&/\b(anade|crea|construye|disena|haz)\b/.test(singleLow)){
  return allTools.filter(t=>['build_parametric_room_or_zone','create_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(nave\s+industrial|almacen\s+logistico|gran\s+almacen)\b/.test(singleLow)){
  return allTools.filter(t=>['create_industrial_warehouse_3d','clear_project_canvas'].includes(t.name))
 }
 if(!hasImgs&&/\b(depuradora|\bedar\b|decantador|tratamiento.*agua)\b/.test(singleLow)){
  return allTools.filter(t=>['create_water_treatment_plant_3d','clear_project_canvas'].includes(t.name))
 }
 if(!hasImgs&&/\b(presa|aliviadero|embalse)\b/.test(singleLow)){
  return allTools.filter(t=>['create_dam_or_hydraulic_structure_3d','clear_project_canvas'].includes(t.name))
 }
 if(!hasImgs&&/\b(estacion\s+(ferroviaria|de\s+tren|intermodal|de\s+metro)|terminal\s+de\s+pasajeros)\b/.test(singleLow)){
  return allTools.filter(t=>['create_station_or_terminal_3d','clear_project_canvas'].includes(t.name))
 }
 if(!hasImgs&&/\b(crea|disena|genera|haz|construye|dibuja|modela|saca)\b.*\b(casa|chalet|edificio|bloque|vivienda|piso|anteproyecto)\b/.test(singleLow)&&!/borra|quita|elimina/.test(singleLow)){
  return allTools.filter(t=>['create_building_floorplan_3d','coordinate_bim_project','build_parametric_room_or_zone'].includes(t.name))
 }
 if(!hasImgs&&/\b(muestra|aisla|ver|ensena|visualiza)\b.*\b(solo\s+)?(las\s+)?(instalaciones|mep|tuberias|conductos)\b/.test(singleLow)){
  return allTools.filter(t=>['show_reconstructed_network','control_section_and_visibility','switch_view_and_select'].includes(t.name))
 }
 if(!hasImgs&&/\b(plano\s+[a-z]?\d+|crea\s+el\s+plano|genera\s+el\s+plano)\b/.test(singleLow)){
  return allTools.filter(t=>['create_sheet_and_place_views','list_sheets'].includes(t.name))
 }
 if(!hasImgs&&/\b(quita|quitar|elimina|eliminar|borra|borrar|suprime|suprimir|remueve)\b/.test(singleLow)&&!/aislamiento|caja de seccion|recorrido|tour/.test(singleLow)){
  return allTools.filter(t=>['query_elements','delete_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(saca|pon|crea|anade|agrega|dibuja|haz|coloca|conecta)\b.*\b(muro|pilar|viga|puerta|ventana|escalera|cubierta|tejado|suelo|forjado|tuberia|conducto|mesa|sofa|barandilla|piscina|arbol|jardinera)\b/.test(singleLow)&&!/donde esta|boton|como se/.test(singleLow)){
  return allTools.filter(t=>['create_elements','query_elements'].includes(t.name))
 }
 if(!hasImgs&&/\b(sube|baja|mueve|desplaza|cambia|modifica|ajusta|edita|gira|rota)\b/.test(singleLow)&&!/donde esta|boton|como se|todos los|todas las|tema/.test(singleLow)){
  return allTools.filter(t=>['query_elements','modify_elements'].includes(t.name))
 }
 const hasCoords=/\[\s*-?\d|\bx\s*=|\bz\s*=|\d+\s*(m|metros|cm|mm|grados|°)/.test(singleLow)
 if(!hasImgs&&!hasCoords&&(/^(quiero\s+(medir|acotar|poner|anadir|crear|dibujar|hacer)\b|medir|acotar|donde esta el boton|ensename donde esta|abre la pestana)/.test(cleanGreet))){
  return allTools.filter(t=>['control_ui','start_interactive_tour'].includes(t.name))
 }
 if(!hasImgs&&/^(como\s+(se\s+)?(hace|hacen|creo|crea|configura|funciona|trabaja|exporto|exporta|comprueba|genera|anade|dibuja)|cuales son los atajos|que es la relacion ventana)/.test(cleanGreet)){
  return allTools.filter(t=>['search_gabi_manual','control_ui'].includes(t.name))
 }
 if(!hasImgs&&/(pon|coloca|mueve|alinea|situa).*(encima|sobre|debajo|junto|al lado)/.test(singleLow)){
  return allTools.filter(t=>['place_element_relative','modify_elements'].includes(t.name))
 }

 const want=new Set([
  'get_project_summary','query_elements','create_elements','modify_elements','delete_elements','switch_view_and_select','search_gabi_manual'
 ])
 for(const m of msgs){
  if(m.role==='assistant'&&Array.isArray(m.toolCalls))for(const tc of m.toolCalls)if(tc.name)want.add(tc.name)
  if(m.role==='tool'&&m.name)want.add(m.name)
 }
 if(/mep|conduct|tuber|rociad|luminar|saneam|pendient/.test(low)){
  for(const n of ['add_mep_branch_3d','run_mep_and_sustainability','report_mep_networks'])want.add(n)
 }
 if(/colisi|fea|estruct|ec3|ferralla|carbon|wwr/.test(low)){
  for(const n of ['run_clash_detection_bvh','run_fem_analysis','run_mep_and_sustainability','check_ec3_and_rebar'])want.add(n)
 }
 if(/export|ifc|dxf|dwg|glb|bc3|pdf|xlsx|excel/.test(low)){
  for(const n of ['export_model','export_bc3','export_delivery_xlsx'])want.add(n)
 }
 if(hasImgs||/captura|render|foto|screenshot/.test(low))want.add('capture_viewport_image')
 return allTools.filter(t=>want.has(t.name)).slice(0,9)
}

export const staticPages=typeof location!=='undefined'&&(/\.github\.io$/i.test(location.hostname)||location.protocol==='file:')
let cachedBackend=null
export function resetBackend(){cachedBackend=null}
// Real POST+JSON probe: reproduces the CORS preflight that /api/chat needs (a plain GET can succeed while POST is blocked!)
// Chromium distinguishes loopback from LAN access. Only opt in for a
// loopback URL chosen by the user, never for a cloud provider.
function localAccess(url){
 return /^http:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::|\/|$)/i.test(url)?{targetAddressSpace:'loopback'}:{}
}
async function probePost(base,model){
 const ctrl=typeof AbortController!=='undefined'?new AbortController():null
 const t=ctrl?setTimeout(()=>ctrl.abort(),2500):null
 try{
  const response=await fetch(`${base}/api/show`,{...localAccess(base),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:model||'gabi-architect:4b'}),signal:ctrl?.signal})
  return response.ok
 }catch{return false}
 finally{if(t)clearTimeout(t)}
}

function normalizeBase(ep){
 const s=String(ep||'').trim()
 if(!s)return ''
 return s.replace(/\/(api\/(chat|tags|generate)|v1\/chat\/completions)\/?$/i,'').replace(/\/+$/,'')
}

export function pickBestOllamaModel(models){
 const chat=(models||[]).filter(m=>m&&!EMBED_RE.test(m))
 return chat.find(m=>m==='gabi-architect:4b')
  ||chat.find(m=>m.startsWith('gabi-architect'))
  ||chat.find(m=>/^qwen3\.5/i.test(m))
  ||chat.find(m=>/^qwen/i.test(m))
  ||chat.find(m=>/llama|mistral|gemma|phi|deepseek/i.test(m))
  ||chat[0]
  ||''
}

async function fetchJsonWithTimeout(url,ms=2000){
 const ctrl=typeof AbortController!=='undefined'?new AbortController():null
 const t=ctrl?setTimeout(()=>ctrl.abort(),ms):null
 try{
  const r=await fetch(url,{...localAccess(url),signal:ctrl?.signal})
  if(!r.ok)return null
  const ct=r.headers.get('content-type')||''
  if(!ct.includes('json')&&!url.includes('/api/tags'))return null
  return await r.json().catch(()=>null)
 }catch{
  return null
 }finally{
  if(t)clearTimeout(t)
 }
}

export async function detectOllamaBackend(customEndpoint='',forceRefresh=false){
 if(cachedBackend&&!forceRefresh&&(!customEndpoint||cachedBackend.baseUrl===normalizeBase(customEndpoint)))return cachedBackend
 const isHttp=typeof location!=='undefined'&&['http:','https:'].includes(location.protocol)
 // 1. Try local GABI Node proxy (/api/ai/status) when available
 if(isHttp&&!staticPages){
  const st=await fetchJsonWithTimeout('/api/ai/status',1600)
  if(st&&st.ok&&st.providers){
   cachedBackend={
    mode:'proxy',
    baseUrl:'',
    providers:st.providers,
    datasetCount:st.datasetCount||0,
    bestModel:pickBestOllamaModel(st.providers.ollamaModels||[])
   }
   return cachedBackend
  }
 }
 // 2. Direct browser -> local PC Ollama probe (works from GitHub Pages on ANY PC with Ollama!)
 const candidates=[]
 const customBase=normalizeBase(customEndpoint)
 if(customBase)candidates.push(customBase)
 if(!customBase)for(const u of ['http://127.0.0.1:11434','http://localhost:11434']){
  if(!candidates.includes(u))candidates.push(u)
 }
 let blockedBase=''
 for(const base of candidates){
  const tags=await fetchJsonWithTimeout(`${base}/api/tags`,staticPages&&forceRefresh?18000:2200)
  if(tags&&Array.isArray(tags.models)){
   const models=tags.models.map(m=>m.name||m.model).filter(Boolean)
   const bestModel=pickBestOllamaModel(models)
   if(!bestModel||!models.length)continue
   if(!await probePost(base,bestModel)){blockedBase=base;continue}
   cachedBackend={
    mode:'direct',
    baseUrl:base,
    bestModel,
    datasetCount:0,
    providers:{ollamaOnline:true,ollamaModels:models,direct:true,directUrl:base}
   }
   return cachedBackend
  }
 }
 // 3. Static web mode without reachable Ollama (falls back cleanly to 92-tool local agent!)
 cachedBackend={
  mode:'static',
  baseUrl:customBase||'http://127.0.0.1:11434',
  bestModel:'',
  datasetCount:0,
  providers:{ollamaOnline:false,ollamaModels:[],direct:false,staticHost:true,blocked:Boolean(blockedBase)}
 }
 return cachedBackend
}

export function getCachedBackend(){return cachedBackend}

export async function chatOllamaDirect({baseUrl,model,messages,tools,session,plannedTool,autoSignal,think=false,temperature=0.15}){
 const url=`${normalizeBase(baseUrl||'http://127.0.0.1:11434')}/api/chat`
 const activeTools=selectCompactTools(tools||[],messages||[],plannedTool)
 const ctxLine=session?`\n[Contexto activo: proyecto=${session.project||''}, vista=${session.view||''}, nivel=${session.level??0}, selección=${session.selectionCount??0}]`:''
 const instruction=plannedTool?'Eres el agente BIM de GABI. Usa una sola llamada a la herramienta indicada para la petición del usuario. Trabaja en metros y usa el nivel activo si no se indica otro. No añadas explicaciones.':COMPACT_GABI_SYS
 const ollamaMsgs=[{role:'system',content:instruction+ctxLine}]
 for(const m of (messages||[])){
  if(m.role==='user'){
   const imgs=[]
   if(Array.isArray(m.images))for(const u of m.images){const b=String(u||'').split(',')[1];if(b)imgs.push(b)}
   else if(m.imageDataUrl){const b=String(m.imageDataUrl).split(',')[1];if(b)imgs.push(b)}
   ollamaMsgs.push({role:'user',content:String(m.text||''),...(imgs.length?{images:imgs}:{})})
  }else if(m.role==='assistant'){
   ollamaMsgs.push({
    role:'assistant',
    content:String(m.text||''),
    ...(m.toolCalls?.length?{tool_calls:m.toolCalls.map(tc=>({function:{name:tc.name,arguments:tc.args||{}}}))}:{})
   })
  }else if(m.role==='tool'){
   ollamaMsgs.push({role:'tool',content:typeof m.result==='string'?m.result:JSON.stringify(m.result||{})})
  }
 }
 const payload={
  model:model||'gabi-architect:4b',
  messages:ollamaMsgs,
  stream:false,
  think:!!think,
  options:{temperature,num_ctx:16384,...(plannedTool&&!think?{num_predict:384}:{})},
  ...(activeTools.length?{tools:activeTools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}}))}:{})
 }
 const ctrl=typeof AbortController!=='undefined'?new AbortController():null
 const timer=ctrl?setTimeout(()=>ctrl.abort(),150000):null
 let r,j
 const switchToAuto=()=>ctrl?.abort()
 autoSignal?.addEventListener('abort',switchToAuto,{once:true})
 try{
  if(autoSignal?.aborted)switchToAuto()
  r=await fetch(url,{...localAccess(url),method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:ctrl?.signal})
  j=await r.json()
 }catch(err){
  cachedBackend=null
  throw Error(err?.name==='AbortError'?'Ollama tardó más de 150 s en responder':(err?.message||'Failed to fetch'))
 }finally{if(timer)clearTimeout(timer);autoSignal?.removeEventListener('abort',switchToAuto)}
 if(!r.ok)return {ok:false,fallbackLocal:r.status>=500||r.status===404,error:j.error||`Ollama directo HTTP ${r.status}`}
 const msg=j.message||{}
 let text=String(msg.content||'').trim()
 let toolCalls=(msg.tool_calls||[]).map((tc,i)=>{
  let args=tc.function?.arguments||{}
  if(typeof args==='string'){try{args=JSON.parse(args)}catch{args={}}}
  return {id:'ol_'+Date.now()+'_'+i,name:tc.function?.name||'',args}
 }).filter(tc=>tc.name)
 if(!toolCalls.length&&text){
  const m=text.match(/\{\s*"(?:name|tool)"\s*:\s*"([a-z0-9_]+)"[\s\S]*\}/i)
  if(m){
   try{
    const parsed=JSON.parse(m[0])
    const nm=parsed.name||parsed.tool
    if(activeTools.some(t=>t.name===nm)){
     toolCalls=[{id:'ol_p_'+Date.now(),name:nm,args:parsed.arguments||parsed.args||{}}]
     text=''
    }
   }catch{}
  }
 }
 return {ok:true,text,toolCalls,provider:'ollama-direct',model:payload.model}
}
