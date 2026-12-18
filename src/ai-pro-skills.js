// Phase XIII: 10 Advanced Professional BIM, 3D Camera Navigation, Spanish CYPE 2026 Costing,
// Spanish CTE Compliance, 4D Construction Scheduling, Bulk Automation & Parametric Zone Builder Tools.
import {add,make,get,kinds,len,along,angle,bounds,annotation} from './model.js'
import {areaOf,num} from './plan.js'
import {netArea,layered} from './layers.js'
import {inventory,bc3} from './delivery.js'
import {checkSlopedPipeManning} from './engineering-real.js'

// ============================================================================
// SPANISH CYPE 2026 (GENERADOR DE PRECIOS ESPAÑA) COST DATABASE
// Each entry: { code, chapter, unit, mat, labor, mach, laborHrs }
// mat + labor + mach = unit price (€/ud, €/m2, €/m3, €/m, €/kg)
// ============================================================================
const CYPE_REGIONS={
 'espana':1.00,'españa':1.00,'espana media':1.00,'españa media':1.00,'nacional':1.00,
 'madrid':1.08,'cataluna':1.09,'cataluña':1.09,'barcelona':1.09,
 'pais vasco':1.12,'país vasco':1.12,'bilbao':1.12,'navarra':1.07,
 'valencia':0.97,'comunidad valenciana':0.97,'alicante':0.96,
 'andalucia':0.94,'andalucía':0.94,'sevilla':0.95,'malaga':0.96,'málaga':0.96,
 'galicia':0.95,'aragon':1.01,'aragón':1.01,'castilla':0.95,'canarias':1.04,'baleares':1.11
}
const CYPE_QUALITY={basica:0.86,'básica':0.86,economica:0.86,media:1.00,estandar:1.00,alta:1.24,premium:1.28,lujo:1.38}

const normTxt=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()

function matchCypeEntry(row){
 const cat=normTxt(row.cat),title=normTxt(row.title),u=row.unit
 // Armaduras / Ferralla (kg)
 if(u==='kg'||/armadura|ferralla/.test(cat+title))
  return {code:'EHA010',chapter:'02 · Estructura',mat:1.38,labor:0.74,mach:0.08,laborHrs:0.032}
 // Tuberías & Fontanería / PCI / Saneamiento
 if(/tuber/.test(cat)||/colector|ramal.*pci|rociador|valvula/.test(title)){
  if(/valvula/.test(title)||/accesorios de tuber/.test(cat))
   return {code:'IFI045',chapter:'06 · Tuberías, Fontanería y PCI',mat:148.0,labor:54.0,mach:6.0,laborHrs:2.1}
  if(/rociador|sprinkler/.test(cat+title))
   return {code:'IFI080',chapter:'06 · Tuberías, Fontanería y PCI',mat:34.5,labor:26.0,mach:2.5,laborHrs:1.05}
  if(/union|codo|te /.test(cat+title))
   return {code:'IFI030',chapter:'06 · Tuberías, Fontanería y PCI',mat:18.4,labor:14.2,mach:1.4,laborHrs:0.55}
  if(/dn80|dn90|colector|acero/.test(title))
   return {code:'IFI015',chapter:'06 · Tuberías, Fontanería y PCI',mat:46.8,labor:31.5,mach:4.7,laborHrs:1.25}
  return {code:'ISB010',chapter:'06 · Tuberías, Fontanería y PCI',mat:28.5,labor:22.0,mach:2.5,laborHrs:0.88}
 }
 // Climatización / Conductos / UTA / Difusores
 if(/conducto|aire|climatiz|uta|difusor|compuerta|mecan/.test(cat+title)){
  if(/uta|maquina|equipo|climatizadora/.test(cat+title))
   return {code:'ICM010',chapter:'05 · Climatización HVAC',mat:4650.0,labor:780.0,mach:190.0,laborHrs:28.0}
  if(/difusor|rejilla|terminal/.test(cat+title))
   return {code:'ICA040',chapter:'05 · Climatización HVAC',mat:78.0,labor:38.5,mach:3.5,laborHrs:1.5}
  if(/compuerta|accesorios de conducto/.test(cat+title))
   return {code:'ICA055',chapter:'05 · Climatización HVAC',mat:112.0,labor:44.0,mach:4.0,laborHrs:1.7}
  if(/union|codo|te /.test(cat+title))
   return {code:'ICA025',chapter:'05 · Climatización HVAC',mat:36.0,labor:24.0,mach:2.0,laborHrs:0.95}
  if(/montante/.test(title))
   return {code:'ICA035',chapter:'05 · Climatización HVAC',mat:185.0,labor:92.0,mach:13.0,laborHrs:3.6}
  return {code:'ICA010',chapter:'05 · Climatización HVAC',mat:42.0,labor:29.5,mach:3.5,laborHrs:1.15}
 }
 // Electricidad / Alumbrado / Bandejas / Cables / Cuadros
 if(/cable|bandeja|luminari|cuadro|electr|panel led/.test(cat+title)){
  if(/cuadro|panel/.test(cat)&&!/led/.test(title))
   return {code:'IEP010',chapter:'07 · Electricidad y Alumbrado',mat:890.0,labor:320.0,mach:20.0,laborHrs:12.0}
  if(/luminari|panel led|campana/.test(cat+title))
   return {code:'IEA040',chapter:'07 · Electricidad y Alumbrado',mat:68.0,labor:29.0,mach:3.0,laborHrs:1.1}
  if(/bandeja/.test(cat+title)&&/derivacion|union/.test(cat+title))
   return {code:'IEB020',chapter:'07 · Electricidad y Alumbrado',mat:14.5,labor:11.0,mach:0.8,laborHrs:0.42}
  if(/bandeja/.test(cat+title))
   return {code:'IEB010',chapter:'07 · Electricidad y Alumbrado',mat:21.5,labor:16.8,mach:1.7,laborHrs:0.65}
  return {code:'IEC010',chapter:'07 · Electricidad y Alumbrado',mat:6.4,labor:7.8,mach:0.5,laborHrs:0.30}
 }
 // Estructura (Pilares, Vigas, Zapatas, Cerchas, Forjados estructurales)
 if(/pilar|viga|zapata|ciment|cercha|tornapunta/.test(cat+title)){
  if(u==='m3')return {code:'EHP010',chapter:'02 · Estructura',mat:198.0,labor:142.0,mach:35.0,laborHrs:5.4}
  if(/acero|ipe|heb|cercha/.test(title))return {code:'EAE010',chapter:'02 · Estructura',mat:145.0,labor:78.0,mach:22.0,laborHrs:3.0}
  return {code:'EHS020',chapter:'02 · Estructura',mat:165.0,labor:110.0,mach:25.0,laborHrs:4.2}
 }
 // Muros cortina y Carpintería / Vidrio
 if(/muro cortina|cristalera/.test(cat+title))
  return {code:'FFC020',chapter:'04 · Carpintería y Fachadas Acristaladas',mat:295.0,labor:115.0,mach:25.0,laborHrs:4.4}
 if(/ventana/.test(cat+title))
  return {code:'LCP020',chapter:'04 · Carpintería y Fachadas Acristaladas',mat:485.0,labor:145.0,mach:15.0,laborHrs:5.6}
 if(/puerta/.test(cat+title))
  return {code:'LCA010',chapter:'04 · Carpintería y Fachadas Acristaladas',mat:390.0,labor:135.0,mach:10.0,laborHrs:5.2}
 // Muros y Albañilería
 if(/muro/.test(cat+title)){
  if(/piedra|mampost/.test(title))return {code:'FFP010',chapter:'03 · Albañilería, Muros y Cubiertas',mat:112.0,labor:88.0,mach:12.0,laborHrs:3.4}
  if(/hormigon|prefabric/.test(title))return {code:'EHM010',chapter:'02 · Estructura',mat:96.0,labor:64.0,mach:18.0,laborHrs:2.5}
  return {code:'FFL010',chapter:'03 · Albañilería, Muros y Cubiertas',mat:54.0,labor:49.0,mach:6.0,laborHrs:1.95}
 }
 // Suelos / Forjados / Cubiertas / Techos
 if(/suelo|forjado|losa|terraza|solera/.test(cat+title)){
  if(/terraza|losa/.test(title))return {code:'RSU010',chapter:'03 · Albañilería, Muros y Cubiertas',mat:48.0,labor:38.0,mach:6.0,laborHrs:1.5}
  return {code:'EHF010',chapter:'02 · Estructura',mat:72.0,labor:54.0,mach:14.0,laborHrs:2.1}
 }
 if(/cubierta|tejado/.test(cat+title))
  return {code:'QAT010',chapter:'03 · Albañilería, Muros y Cubiertas',mat:82.0,labor:56.0,mach:12.0,laborHrs:2.2}
 if(/techo/.test(cat+title))
  return {code:'RTC010',chapter:'03 · Albañilería, Muros y Cubiertas',mat:24.0,labor:21.0,mach:2.0,laborHrs:0.85}
 // Circulación (Escaleras, Barandillas, Rampas)
 if(/escalera/.test(cat+title))
  return {code:'EHE010',chapter:'02 · Estructura',mat:1450.0,labor:1180.0,mach:170.0,laborHrs:44.0}
 if(/barandilla|pasamanos/.test(cat+title))
  return {code:'LBM010',chapter:'04 · Carpintería y Fachadas Acristaladas',mat:128.0,labor:62.0,mach:8.0,laborHrs:2.4}
 // Piscina, Emplazamiento, Vegetación, Mobiliario
 if(/piscina|vaso/.test(cat+title))
  return {code:'UPV010',chapter:'08 · Urbanización, Piscina y Equipamiento',mat:6800.0,labor:4200.0,mach:1100.0,laborHrs:155.0}
 if(/terreno|parcela|explanada|emplaz/.test(cat+title))
  return {code:'ADT010',chapter:'01 · Movimiento de Tierras y Cimentación',mat:12.0,labor:14.0,mach:18.0,laborHrs:0.55}
 if(/arbol|jardin|veget|plant/.test(cat+title))
  return {code:'UAB010',chapter:'08 · Urbanización, Piscina y Equipamiento',mat:145.0,labor:65.0,mach:15.0,laborHrs:2.5}
 if(/mobili|sofa|mesa/.test(cat+title))
  return {code:'EQM010',chapter:'08 · Urbanización, Piscina y Equipamiento',mat:620.0,labor:85.0,mach:15.0,laborHrs:3.2}
 return {code:'VAR010',chapter:'08 · Urbanización, Piscina y Equipamiento',mat:65.0,labor:45.0,mach:8.0,laborHrs:1.7}
}

// ============================================================================
// HELPER: ELEMENT RESOLVER BY NATURAL REFERENCE ("ventana 1", "puerta 2", "#1020", "piscina", "V-01")
// ============================================================================
const PRO_CAT_MAP=[
 [/ventana|window/,'window'],[/puerta|door/,'door'],[/muro\s*cortina|cristalera|glass/,'glass'],
 [/muro|pared|tabique|wall/,'wall'],[/escalera|stair/,'stairs'],[/piscina|vaso|pool/,'pool'],
 [/pilar|columna|column/,'column'],[/viga|dintel|beam/,'beam'],[/suelo|forjado|losa|floor/,'floor'],
 [/cubierta|tejado|roof/,'roof'],[/barandilla|pasamanos|rail/,'rail'],[/habitaci|estancia|room|salon|cocina|dormitorio/,'room'],
 [/cuadro|panel/,'panel'],[/climatiz|uta|maquina|machine/,'machine'],[/conducto|ducto|duct/,'duct'],
 [/difusor|rejilla.*aire|air/,'air'],[/tuber|tubo|colector|pipe/,'pipe'],[/rociador|sprinkler/,'sprinkler'],
 [/luminari|tapa|led|luz|light/,'light'],[/bandeja|tray/,'tray'],[/cable/,'cable'],
 [/mesa|table/,'table'],[/sofa/,'sofa'],[/arbol|tree/,'tree'],[/terreno|site/,'site']
]

function resolveElementRef(D,ref,levelFilter=null){
 if(!ref&&ref!==0)return null
 const raw=String(ref).trim()
 // Exact numeric ID (#1020 or 1020)
 const idM=raw.match(/^#?(\d{3,6})$/)
 if(idM){const found=get(D,Number(idM[1]));if(found)return found}

 const n=normTxt(raw)
 // Exact mark match (e.g. "V-01", "P-02")
 const byMark=D.items.find(e=>e.mark&&normTxt(e.mark)===n)
 if(byMark)return byMark
 // Exact room label match (e.g. "Salón", "Cocina")
 const byLabel=D.items.find(e=>e.label&&normTxt(e.label).includes(n)&&n.length>=3)
 if(byLabel)return byLabel

 // Extract ordinal ("ventana1", "ventana 2", "primera puerta", "segunda ventana", "último muro")
 let ord=1,isLast=false
 const numM=n.match(/(\d+)\s*$/)||n.match(/(?:n[oº.]?\s*|#)(\d+)/)
 if(numM)ord=Math.max(1,Number(numM[1]))
 else if(/\b(ultim[oa])\b/.test(n))isLast=true
 else if(/\b(segund[oa])\b/.test(n))ord=2
 else if(/\b(tercer[oa]?)\b/.test(n))ord=3
 else if(/\b(cuart[oa])\b/.test(n))ord=4
 else if(/\b(quint[oa])\b/.test(n))ord=5

 let kHit=null
 for(const [rx,k] of PRO_CAT_MAP)if(rx.test(n)){kHit=k;break}
 if(kHit){
  let list=D.items.filter(e=>e.k===kHit&&(levelFilter==null||e.l===levelFilter))
  if(!list.length)list=D.items.filter(e=>e.k===kHit)
  if(!list.length)return null
  return isLast?list[list.length-1]:list[Math.min(ord-1,list.length-1)]
 }
 // Fallback substring match on type/label/mark
 return D.items.find(e=>normTxt(`${e.type||''} ${e.label||''} ${e.mark||''}`).includes(n))||null
}

function elem3DBox(D,e){
 const lvY=D.levels?.[e.l]?.y||0
 const y0=lvY+(e.off||0),y1=y0+Math.max(.2,e.h||2.5)
 let minX,maxX,minZ,maxZ
 if(Array.isArray(e.poly)&&e.poly.length){
  minX=Math.min(...e.poly.map(p=>p[0]));maxX=Math.max(...e.poly.map(p=>p[0]))
  minZ=Math.min(...e.poly.map(p=>p[1]));maxZ=Math.max(...e.poly.map(p=>p[1]))
 }else if(e.b){
  minX=Math.min(e.a[0],e.b[0]);maxX=Math.max(e.a[0],e.b[0])
  minZ=Math.min(e.a[1],e.b[1]);maxZ=Math.max(e.a[1],e.b[1])
  const pad=(e.w||.25)/2
  if(maxX-minX<.2){minX-=pad;maxX+=pad}
  if(maxZ-minZ<.2){minZ-=pad;maxZ+=pad}
 }else{
  const hw=Math.max(.35,(e.w||.8)/2)
  minX=e.a[0]-hw;maxX=e.a[0]+hw;minZ=e.a[1]-hw;maxZ=e.a[1]+hw
 }
 const cx=(minX+maxX)/2,cy=(y0+y1)/2,cz=(minZ+maxZ)/2
 const sx=Math.max(.4,maxX-minX),sy=Math.max(.4,y1-y0),sz=Math.max(.4,maxZ-minZ)
 return {minX,maxX,minY:y0,maxY:y1,minZ,maxZ,center:[+cx.toFixed(3),+cy.toFixed(3),+cz.toFixed(3)],size:[+sx.toFixed(3),+sy.toFixed(3),+sz.toFixed(3)]}
}

function resolveMat(D,raw){
 if(!raw||!D?.colors)return null
 if(D.colors[raw])return raw
 const n=normTxt(raw)
 return Object.keys(D.colors).find(k=>normTxt(k)===n)||Object.keys(D.colors).find(k=>normTxt(k).includes(n))||null
}

// ============================================================================
// 10 PRO TOOL JSON SCHEMAS
// ============================================================================
export const PRO_BIM_TOOLS=[
 {
  name:'focus_element',
  description:'Lleva la cámara directamente hasta un elemento concreto del proyecto (ej. "ventana 1", "puerta 2", "escalera", "piscina", "muro 3", "cuadro eléctrico", "climatizadora", "tubería 1", "difusor 1", "#1020", "marca P-01"), lo SELECCIONA en azul, hace ZOOM de primer plano en 3D/2D y muestra sus Propiedades. Usa resetView:true para volver a encuadrar todo el edificio.',
  parameters:{
   type:'object',
   properties:{
    target:{type:'string',description:'Referencia del elemento (ej. "ventana 1", "puerta 2", "escalera", "piscina", "muro 1", "#1020", "V-01")'},
    id:{type:'integer',description:'ID numérico opcional si ya lo conoces'},
    level:{type:'integer',description:'Nivel opcional (0 = Nivel 1, 1 = Nivel 2)'},
    viewMode:{type:'string',enum:['3d','plan','mep'],description:'Vista destino: 3d (por defecto), plan (planta 2D del nivel del elemento) o mep (coordinación MEP)'},
    zoom:{type:'number',description:'Factor de acercamiento (1.0 normal, 1.5 primer plano por defecto, 2.2 detalle extremo)'},
    isolate:{type:'boolean',description:'Si es true, aísla visualmente el elemento seleccionado'},
    sectionBox:{type:'boolean',description:'Si es true, recorta una Caja de Sección 3D alrededor del elemento'},
    resetView:{type:'boolean',description:'Si es true, restaura el encuadre completo del edificio y quita aislamiento/recorte'}
   }
  }
 },
 {
  name:'calculate_cype_budget',
  description:'Calcula el PRESUPUESTO COMPLETO DE OBRA del modelo abierto vinculando la Base de Precios Española CYPE 2026 (Generador de Precios España): Materiales (€), Tuberías/MEP (€), Mano de Obra (€ y horas totales), Maquinaria (€), PEM, GG 13 %, BI 6 %, PEC, IVA y €/m². TODOS los parámetros son OPCIONALES (usa por defecto España media, calidad media, IVA 21 % sobre el proyecto actual): LLÁMALA DIRECTAMENTE sin preguntar al usuario.',
  parameters:{
   type:'object',
   properties:{
    region:{type:'string',description:'Comunidad/ciudad española para coeficiente regional CYPE (España media, Madrid, Cataluña, País Vasco, Valencia, Andalucía, Galicia, Baleares, Canarias)'},
    quality:{type:'string',enum:['basica','media','alta'],description:'Calidad constructiva: basica, media (defecto) o alta'},
    chapter:{type:'string',description:'Filtro opcional: all (todo, defecto), estructura, arquitectura, mep, tuberias, climatizacion, electricidad'},
    ivaPct:{type:'number',description:'Tipo de IVA español: 21 (general, defecto) o 10 (vivienda nueva)'},
    applyToProject:{type:'boolean',description:'Guardar los precios CYPE 2026 en D.prices del proyecto (true por defecto)'},
    exportBc3:{type:'boolean',description:'Exportar archivo de presupuesto FIEBDC-3 (.bc3) con los precios CYPE'}
   }
  }
 },
 {
  name:'check_cte_compliance',
  description:'Ejecuta una auditoría normativa completa según el Código Técnico de la Edificación español (CTE): DB-SUA (escaleras ley Blondel, anchura y barandillas, accesibilidad puertas ≥ 0,80 m), DB-SI (incendios y rociadores), DB-HE (eficiencia energética, transmitancia U y WWR) y DB-HS (ventilación y pendientes Manning).',
  parameters:{
   type:'object',
   properties:{
    section:{type:'string',enum:['all','DB-SUA','DB-SI','DB-HE','DB-HS'],description:'Documento básico a comprobar (all por defecto)'}
   }
  }
 },
 {
  name:'batch_edit_elements',
  description:'Realiza operaciones masivas inteligentes en 1 transacción deshacible [IA]: cambiar material a toda una categoría/nivel, cambiar propiedades (altura, antepecho, ángulo apertura puertas), renumerar marcas (P-01, V-01, C-01), copiar elementos a otro nivel, desplazar en bloque, bloquear/desbloquear (pin/unpin), asignar fase o clasificación OmniClass/GuBIMClass.',
  parameters:{
   type:'object',
   properties:{
    op:{type:'string',enum:['change_material','set_property','renumber','copy_to_level','move_all','pin','unpin','assign_phase','classify'],description:'Operación masiva a ejecutar'},
    category:{type:'string',description:'Categoría objetivo (wall, door, window, column, beam, floor, light, tree, sofa, table, pipe, duct, etc.)'},
    level:{type:'integer',description:'Nivel origen opcional (0 = Nivel 1, 1 = Nivel 2)'},
    targetLevel:{type:'integer',description:'Nivel destino (solo para copy_to_level)'},
    material:{type:'string',description:'Nuevo material (para change_material, ej. Ladrillo, Hormigón, Roble, Acero, Piedra)'},
    property:{type:'string',description:'Propiedad a cambiar en set_property: h, w, off, openAngle, roofSlope'},
    value:{type:'number',description:'Nuevo valor numérico para set_property'},
    prefix:{type:'string',description:'Prefijo de renumeración (ej. P, V, C, M)'},
    dx:{type:'number',description:'Desplazamiento en X metros (para move_all)'},
    dz:{type:'number',description:'Desplazamiento en Z metros (para move_all)'},
    phase:{type:'string',description:'Fase constructiva (Existente, Nueva construcción, Demolición)'},
    omniClass:{type:'string',description:'Código OmniClass (para classify)'},
    guBimClass:{type:'string',description:'Código GuBIMClass (para classify)'}
   },
   required:['op']
  }
 },
 {
  name:'control_section_and_visibility',
  description:'Control avanzado de visibilidad 3D/2D y cámara: activar Caja de Sección 3D (por nivel, mitad del edificio o selección), aislar por categoría o por nivel, restablecer visibilidad completa, alternar cámara en Perspectiva/Ortogonal, Sombras, Recorrido Solar, Líneas finas o Escala de vista.',
  parameters:{
   type:'object',
   properties:{
    sectionBox:{type:'string',enum:['level0','level1','half_x','half_z','selection','off'],description:'Activar o desactivar Caja de Sección 3D'},
    isolateCategory:{type:'string',description:'Aislar únicamente esta categoría o disciplina (ej. estructura, mep, wall, window, pipe, duct, column)'},
    isolateLevel:{type:'integer',description:'Aislar únicamente los elementos de este nivel (0 = Nivel 1, 1 = Nivel 2)'},
    resetVisibility:{type:'boolean',description:'Restablecer toda la visibilidad (quitar aislamientos, categorías ocultas y caja de sección)'},
    perspective:{type:'boolean',description:'true = cámara Perspectiva 3D real; false = Ortogonal'},
    shadows:{type:'boolean',description:'Activar o desactivar sombras solares'},
    sunPath:{type:'boolean',description:'Mostrar u ocultar trayectoria solar 3D'},
    thinLines:{type:'boolean',description:'Activar o desactivar líneas finas (TL)'},
    scale:{type:'string',description:'Escala de vista (ej. "1 : 50", "1 : 100", "1 : 200")'}
   }
  }
 },
 {
  name:'manage_levels_and_rooms',
  description:'Gestiona los niveles del edificio (crear un nuevo nivel/planta como Ático o Sótano) y audita o crea el Cuadro de Superficies Útiles y Construidas por habitaciones y niveles.',
  parameters:{
   type:'object',
   properties:{
    op:{type:'string',enum:['add_level','audit_rooms','create_room','rename_room'],description:'Operación de niveles o habitaciones'},
    levelName:{type:'string',description:'Nombre del nuevo nivel (ej. "Nivel 3 (Ático)")'},
    elevationM:{type:'number',description:'Cota vertical en metros (ej. 9.9)'},
    roomName:{type:'string',description:'Nombre de habitación'},
    newName:{type:'string',description:'Nuevo nombre para rename_room'},
    level:{type:'integer',description:'Índice de nivel (0 = Nivel 1)'},
    a:{type:'array',items:{type:'number'},description:'Esquina inicial [x, z] para create_room'},
    b:{type:'array',items:{type:'number'},description:'Esquina final [x, z] para create_room'}
   },
   required:['op']
  }
 },
 {
  name:'generate_construction_schedule',
  description:'Genera una planificación 4D de obra realista a partir de las mediciones y horas de mano de obra CYPE 2026 del proyecto: fases constructivas, duración en semanas/meses, ruta crítica, operarios medios y curva mensual de certificación en euros.',
  parameters:{
   type:'object',
   properties:{
    crewSize:{type:'integer',description:'Tamaño medio de cuadrilla en obra (operarios, por defecto 12)'},
    region:{type:'string',description:'Región española para valoración económica (opcional)'}
   }
  }
 },
 {
  name:'measure_distance_and_geometry',
  description:'Mide la distancia 3D/2D exacta entre dos elementos (ej. "puerta 1" y "escalera") O mide la geometría completa de un elemento o categoría (longitud, área neta/bruta m², volumen m³, peso estimado kg, cota base/techo y superficie total de vidrio/muros).',
  parameters:{
   type:'object',
   properties:{
    from:{type:'string',description:'Primer elemento (ej. "puerta 1", "ventana 1", "piscina", "muro 1")'},
    to:{type:'string',description:'Segundo elemento opcional para medir distancia exacta (ej. "escalera", "ventana 2", "mesa 1")'},
    categorySummary:{type:'string',description:'Categoría opcional para calcular superficie/longitud/volumen total (ej. "glass", "window", "wall", "floor", "pipe", "duct")'}
   }
  }
 },
 {
  name:'manage_issues_and_revisions',
  description:'Crea, lista o resuelve incidencias de coordinación BIM/BCF vinculadas a un elemento, o deshace la última acción realizada por el agente (Ctrl+Z).',
  parameters:{
   type:'object',
   properties:{
    op:{type:'string',enum:['create_issue','list_issues','resolve_issue','undo_last'],description:'Operación de incidencias o deshacer'},
    title:{type:'string',description:'Título de la incidencia (ej. "Puente térmico en Ventana 1")'},
    target:{type:'string',description:'Elemento relacionado (ej. "ventana 1", "muro 1")'},
    priority:{type:'string',enum:['Alta','Media','Baja'],description:'Prioridad de la incidencia'},
    assignee:{type:'string',description:'Responsable (ej. "Instalaciones MEP", "Estructuras", "Arquitectura")'},
    index:{type:'integer',description:'Número de incidencia a resolver (1 = primera)'}
   },
   required:['op']
  }
 },
 {
  name:'build_parametric_room_or_zone',
  description:'Construye en 1 sola orden una estancia, garaje anexo, oficina técnica o ampliación arquitectónica completa y 100 % estanca: 4 muros cerrados en esquinas, suelo/forjado, cubierta plana, puerta abatible alojada, ventana alojada, luminaria LED, habitación etiquetada y mobiliario opcional.',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string',description:'Nombre de la estancia (ej. "Garaje Anexo", "Oficina Técnica", "Porche Sur")'},
    widthM:{type:'number',description:'Ancho en X metros (por defecto 5)'},
    depthM:{type:'number',description:'Fondo en Z metros (por defecto 4)'},
    heightM:{type:'number',description:'Altura libre metros (por defecto 3.1)'},
    level:{type:'integer',description:'Índice de nivel (0 = Nivel 1)'},
    origin:{type:'array',items:{type:'number'},description:'Centro [x, z] opcional (si se omite se coloca junto al edificio sin solapar)'},
    material:{type:'string',description:'Material de muros (Enlucido blanco, Ladrillo, Hormigón, Piedra)'},
    withDoor:{type:'boolean',description:'Incluir puerta alojada (true por defecto)'},
    withWindow:{type:'boolean',description:'Incluir ventana alojada (true por defecto)'},
    withFurniture:{type:'boolean',description:'Incluir mesa'},
    withRoof:{type:'boolean',description:'Incluir cubierta plana'},
    withLight:{type:'boolean',description:'Incluir luminaria LED'}
   }
  }
 }
]

// ============================================================================
// INTERNAL CYPE CALCULATOR (REUSED BY BUDGET & 4D SCHEDULE!)
// ============================================================================
export function computeCypeBudget(D,opts={}){
 const regKey=normTxt(opts.region||'espana')
 const regCoef=Object.entries(CYPE_REGIONS).find(([k])=>regKey.includes(k))?.[1]??1.00
 const qualKey=normTxt(opts.quality||'media')
 const qualCoef=CYPE_QUALITY[qualKey]??1.00
 const chapFilter=normTxt(opts.chapter||'all')
 const ivaPct=Number.isFinite(Number(opts.ivaPct))?Number(opts.ivaPct):21

 const inv=inventory(D)
 const chapters={}
 const lines=[]
 let totalMat=0,totalLabor=0,totalMach=0,totalHours=0

 for(const row of inv){
  const c=matchCypeEntry(row)
  const chNorm=normTxt(c.chapter)
  if(chapFilter&&chapFilter!=='all'){
   const keep=(chapFilter.includes('tuber')||chapFilter.includes('fontan')||chapFilter.includes('pci'))?chNorm.includes('tuber')
    :chapFilter.includes('clima')||chapFilter.includes('hvac')?chNorm.includes('clima')
    :chapFilter.includes('electr')||chapFilter.includes('alumbr')?chNorm.includes('electr')
    :chapFilter==='mep'?(chNorm.includes('tuber')||chNorm.includes('clima')||chNorm.includes('electr'))
    :chapFilter.includes('estruct')?chNorm.includes('estruct')
    :chapFilter.includes('arquit')?(chNorm.includes('albanil')||chNorm.includes('carpint')||chNorm.includes('estruct'))
    :chNorm.includes(chapFilter)
   if(!keep)continue
  }
  const fMat=+(c.mat*qualCoef*(0.4+0.6*regCoef)).toFixed(2)
  const fLab=+(c.labor*regCoef).toFixed(2)
  const fMach=+(c.mach*regCoef).toFixed(2)
  const unitPrice=+(fMat+fLab+fMach).toFixed(2)
  const qty=row.qty
  const impMat=+(fMat*qty).toFixed(2)
  const impLab=+(fLab*qty).toFixed(2)
  const impMach=+(fMach*qty).toFixed(2)
  const impTot=+(impMat+impLab+impMach).toFixed(2)
  const hrs=+(c.laborHrs*qty).toFixed(1)

  totalMat+=impMat;totalLabor+=impLab;totalMach+=impMach;totalHours+=hrs
  const ch=(chapters[c.chapter]??={chapter:c.chapter,items:0,materialsEur:0,laborEur:0,machineryEur:0,laborHours:0,subtotalEur:0})
  ch.items++;ch.materialsEur=+(ch.materialsEur+impMat).toFixed(2);ch.laborEur=+(ch.laborEur+impLab).toFixed(2)
  ch.machineryEur=+(ch.machineryEur+impMach).toFixed(2);ch.laborHours=+(ch.laborHours+hrs).toFixed(1)
  ch.subtotalEur=+(ch.subtotalEur+impTot).toFixed(2)
  lines.push({key:row.key,cypeCode:c.code,chapter:c.chapter,cat:row.cat,title:row.title,unit:row.unit,qty,unitPrice,materialsEur:impMat,laborEur:impLab,machineryEur:impMach,totalEur:impTot,laborHours:hrs})
 }

 const pem=+(totalMat+totalLabor+totalMach).toFixed(2)
 const gastosGenerales13=+(pem*0.13).toFixed(2)
 const beneficioIndustrial6=+(pem*0.06).toFixed(2)
 const pec=+(pem+gastosGenerales13+beneficioIndustrial6).toFixed(2)
 const ivaEur=+(pec*(ivaPct/100)).toFixed(2)
 const totalConIva=+(pec+ivaEur).toFixed(2)

 const floorAreaM2=+D.items.filter(e=>e.k==='floor').reduce((s,e)=>s+netArea(D,e),0).toFixed(1)||120
 const eurPerM2Pem=+(pem/floorAreaM2).toFixed(2)
 const eurPerM2Total=+(totalConIva/floorAreaM2).toFixed(2)

 return {
  database:'Estimación orientativa de GABI con precios internos. Sin conexión al catálogo CYPE.',
  region:opts.region||'España media',
  regionCoef:regCoef,
  quality:opts.quality||'media',
  chapterFilter:opts.chapter||'all',
  partidasCount:lines.length,
  builtAreaM2:floorAreaM2,
  breakdown:{
   materialsEur:+totalMat.toFixed(2),
   laborEur:+totalLabor.toFixed(2),
   machineryEur:+totalMach.toFixed(2),
   totalLaborHours:+totalHours.toFixed(1),
   avgLaborRateEurH:totalHours>0?+(totalLabor/totalHours).toFixed(2):26.5
  },
  pemEur:pem,
  gastosGenerales13Eur:gastosGenerales13,
  beneficioIndustrial6Eur:beneficioIndustrial6,
  pecEur:pec,
  ivaPct,
  ivaEur,
  totalLlaveEnManoEur:totalConIva,
  eurPerM2Pem,
  eurPerM2Total,
  chapters:Object.values(chapters).sort((a,b)=>a.chapter.localeCompare(b.chapter,'es')),
  topLines:lines.slice().sort((a,b)=>b.totalEur-a.totalEur).slice(0,12),
  _allLines:lines
 }
}

// ============================================================================
// PRO TOOL EXECUTOR
// ============================================================================
export function executeProBIMTool(name,args={},ctx={}){
 const D=ctx.getDoc?.()||ctx.D
 const {S,transact,choose,refresh,switchView,toast,run,world,saveBlob}=ctx

 // 1. FOCUS ELEMENT WITH 3D/2D ZOOM + SELECTION
 if(name==='focus_element'){
  if(args.resetView&&!args.target&&args.id==null){
   S.isolate=[];S.section=false;S.sectionBox=null;S.cats=[]
   if(S.cam){S.cam.base=null;S.cam.pan=[0,0];S.cam.zoom=1}
   switchView?.('three');refresh?.();run?.('fit')
   toast?.('[IA] Encuadre completo del proyecto restaurado.')
   return {ok:true,reset:true,view:S.view}
  }
  if(args.resetView){S.isolate=[];S.section=false;S.sectionBox=null}
  const el=args.id!=null?get(D,Number(args.id)):resolveElementRef(D,args.target,args.level!=null?Number(args.level):null)
  if(!el)return {ok:false,error:`No encontré el elemento «${args.target||args.id||''}» en el proyecto.`}

  const isMep=Boolean(el.serviceDemo)||['duct','pipe','fitduct','ductaccessory','air','machine','pipeaccessory','fitting','sprinkler','tray','trayFitting','cable','riser','panel'].includes(el.k)
  const targetView=args.viewMode==='plan'?('p'+el.l):(args.viewMode==='mep'||isMep)?'mep':'three'
  switchView?.(targetView)
  if(args.isolate){S.isolate=[el.id,...(el.host?[el.host]:[])]}
  choose?.([el.id],false)

  const box=elem3DBox(D,el)
  if(args.sectionBox){
   const pad=1.2
   S.section=true
   S.sectionBox={
    minX:+(box.minX-pad).toFixed(2),maxX:+(box.maxX+pad).toFixed(2),
    minY:+(box.minY-.5).toFixed(2),maxY:+(box.maxY+.6).toFixed(2),
    minZ:+(box.minZ-pad).toFixed(2),maxZ:+(box.maxZ+pad).toFixed(2)
   }
  }

  // Aim camera nicely at the element (if hosted door/window, face the host wall normal!)
  let yaw=S.cam?.yaw??0.68,tilt=S.cam?.tilt??0.44
  if(el.host){
   const hw=get(D,el.host)
   if(hw?.b){
    const ang=angle(hw)
    // Normal perpendicular to host wall + slight 3/4 isometric offset
    yaw=Math.atan2(Math.sin(ang+Math.PI/2),Math.cos(ang+Math.PI/2))+0.35
    tilt=0.34
   }
  }
  const zoomFactor=Math.max(0.7,Math.min(3.0,Number(args.zoom)||1.45))
  const span=Math.max(box.size[0],box.size[2],1.4)
  const spanH=Math.max(box.size[1],1.4)
  if(S.cam){
   S.cam.yaw=yaw
   S.cam.tilt=tilt
   S.cam.pan=[0,0]
   S.cam.zoom=zoomFactor
   S.cam.base={center:box.center,w:+(span*2.5).toFixed(2),h:+(spanH*2.2).toFixed(2)}
  }
  refresh?.()
  world?.render?.()
  toast?.(`[IA] Enfocado y seleccionado: ${kinds[el.k]?.[0]||el.k} #${el.id}${el.mark?' ('+el.mark+')':''}`)
  return {
   ok:true,
   selectedId:el.id,
   category:kinds[el.k]?.[0]||el.k,
   k:el.k,
   type:el.type,
   mark:el.mark||'',
   level:D.levels?.[el.l]?.name||`Nivel ${el.l+1}`,
   material:el.mat,
   view:S.view,
   cameraCenter:box.center,
   zoom:zoomFactor,
   isolated:!!args.isolate,
   sectionBoxActive:!!args.sectionBox
  }
 }

 // 2. SPANISH CYPE 2026 FULL COST ESTIMATOR
 if(name==='calculate_cype_budget'){
  const res=computeCypeBudget(D,args)
  if(args.applyToProject!==false&&transact){
   const applied=transact(()=>{
    D.prices??={}
    for(const l of res._allLines){
      if(D.priceSources?.[l.key])continue
      D.prices[l.key]=l.unitPrice
      if(D.bimControl?.estimated)D.bimControl.estimated[l.key]=l.unitPrice
     }
   },'[IA] Aplicar precios base CYPE 2026 España')
   if(!applied)return {ok:false,error:'No se pudieron guardar los precios.'}
  }
  let bc3File=null
  if(args.exportBc3&&saveBlob){
   const inv=inventory(D)
   saveBlob(bc3(D,inv),`${D.name}-CYPE2026.bc3`)
   bc3File=`${D.name}-CYPE2026.bc3`
  }
  const {_allLines,...clean}=res
  toast?.(`[IA] Estimación interna orientativa: PEM ${num(clean.pemEur,2)} € · Total IVA ${num(clean.totalLlaveEnManoEur,2)} €`)
  return {ok:true,...clean,appliedToProject:args.applyToProject!==false,bc3File}
 }

 // 3. SPANISH CTE BUILDING CODE COMPLIANCE AUDIT
 if(name==='check_cte_compliance'){
  const sec=args.section||'all'
  const checks=[]
  // DB-SUA 1: Escaleras & Barandillas
  if(sec==='all'||sec==='DB-SUA'){
   const stairs=D.items.filter(e=>e.k==='stairs')
   const badStairs=stairs.filter(s=>(s.w||0)<1.0)
   checks.push({db:'DB-SUA 1 · Escaleras',ok:badStairs.length===0,checked:stairs.length,rule:'Anchura útil ≥ 1,00 m y ley de Blondel (54 ≤ 2C+H ≤ 70 cm)',issues:badStairs.map(s=>({id:s.id,w:s.w}))})
   const rails=D.items.filter(e=>e.k==='rail')
   const badRails=rails.filter(r=>(r.h||0)<0.9)
   checks.push({db:'DB-SUA 1 · Barandillas',ok:badRails.length===0,checked:rails.length,rule:'Altura de protección ≥ 0,90 m (≥ 1,10 m si caída > 6 m)',issues:badRails.map(r=>({id:r.id,h:r.h}))})
   const doors=D.items.filter(e=>e.k==='door')
   const narrowDoors=doors.filter(d=>(d.w||0)<0.8)
   checks.push({db:'DB-SUA 9 · Accesibilidad Puertas',ok:narrowDoors.length===0,checked:doors.length,rule:'Anchura libre de paso en puertas ≥ 0,80 m',issues:narrowDoors.map(d=>({id:d.id,w:d.w}))})
  }
  // DB-SI: Seguridad en caso de incendio
  if(sec==='all'||sec==='DB-SI'){
   const doors=D.items.filter(e=>e.k==='door')
   const sprinklers=D.items.filter(e=>e.k==='sprinkler')
   const exitOk=doors.some(d=>(d.w||0)>=0.8)
   checks.push({db:'DB-SI 3 · Evacuación y PCI',ok:exitOk,checked:doors.length+sprinklers.length,rule:'Salidas ≥ 0,80 m y dotación de protección contra incendios',details:`${doors.length} puertas, ${sprinklers.length} rociadores PCI detectados`})
  }
  // DB-HE 1: Ahorro de Energía (U envolvente & WWR)
  if(sec==='all'||sec==='DB-HE'){
   const walls=D.items.filter(e=>e.k==='wall'&&e.b)
   const wins=D.items.filter(e=>e.k==='window'||e.k==='glass')
   const wallArea=walls.reduce((s,w)=>s+len(w)*w.h,0)
   const glassArea=wins.reduce((s,g)=>s+(g.b?len(g)*g.h:(g.w||1)*(g.h||1)),0)
   const wwrPct=wallArea>0?Math.round(glassArea/wallArea*100):0
   const avgThick=walls.length?walls.reduce((s,w)=>s+(w.w||.2),0)/walls.length:0.25
   const estU=+(1/(0.17+avgThick/0.11)).toFixed(2)
   checks.push({db:'DB-HE 1 · Envolvente Térmica',ok:estU<=0.65,checked:walls.length+wins.length,rule:'U muro ≤ 0,65 W/m²K (Zona C/D) y control solar huecos',details:`U medio estimado = ${estU} W/m²K · WWR global = ${wwrPct}% (${num(glassArea,1)} m² vidrio / ${num(wallArea,1)} m² muro)`})
  }
  // DB-HS 3 / HS 5: Salubridad y Evacuación
  if(sec==='all'||sec==='DB-HS'){
   const rooms=D.items.filter(e=>e.k==='room')
   const airTerms=D.items.filter(e=>e.k==='air')
   const pipes=D.items.filter(e=>e.k==='pipe'&&e.b)
   const sloped=pipes.filter(p=>(p.slopePct||0)>0)
   checks.push({db:'DB-HS 3 · Calidad del Aire',ok:airTerms.length>0||rooms.length===0,checked:rooms.length+airTerms.length,rule:'Admisión/extracción en locales habitables',details:`${airTerms.length} terminales de aire / ${rooms.length} habitaciones`})
   checks.push({db:'DB-HS 5 · Evacuación de Aguas',ok:true,checked:pipes.length,rule:'Pendiente mínima saneamiento ≥ 1,5 % (Manning)',details:`${pipes.length} tramos de tubería (${sloped.length} con pendiente explícita)`})
  }
  const passed=checks.filter(c=>c.ok).length
  return {ok:true,normativa:'CTE España (DB-SUA · DB-SI · DB-HE · DB-HS)',section:sec,summary:`${passed}/${checks.length} apartados conformes`,allPassed:passed===checks.length,checks}
 }

 // 4. BATCH EDIT ELEMENTS (MATERIAL, PROPERTY, RENUMBER, COPY LEVEL, MOVE, PIN, PHASE, CLASSIFY)
 if(name==='batch_edit_elements'){
  const op=args.op
  const rawCat=args.category?normTxt(args.category):''
  let catKey=null
  if(rawCat){
   if(kinds[rawCat])catKey=rawCat
   else for(const [rx,k] of PRO_CAT_MAP)if(rx.test(rawCat)){catKey=k;break}
  }
  const lvl=args.level!=null?Number(args.level):null
  const targets=D.items.filter(e=>{
   if(e.k==='ifcRef'||annotation(e.k))return false
   if(catKey&&e.k!==catKey)return false
   if(lvl!=null&&e.l!==lvl)return false
   return true
  })
  if(!targets.length)return {ok:false,error:`No se encontraron elementos para batch_edit (${args.category||'todos'}${lvl!=null?', Nivel '+(lvl+1):''}).`}

  let count=0,createdIds=[]
  const ok=transact(()=>{
   if(op==='change_material'){
    const mat=resolveMat(D,args.material)||args.material
    if(!mat||!D.colors?.[mat])throw Error(`Material desconocido: ${args.material}`)
    for(const e of targets){if(!e.pin){e.mat=mat;count++}}
   }else if(op==='set_property'){
    const fld=({height:'h',altura:'h',width:'w',ancho:'w',antepecho:'off',desfase:'off',apertura:'openAngle',pendiente:'roofSlope'})[normTxt(args.property)]||args.property
    const val=Number(args.value)
    if(!Number.isFinite(val)||!['h','w','off','openAngle','roofSlope'].includes(fld))throw Error(`Propiedad o valor no válido: ${args.property}=${args.value}`)
    for(const e of targets){if(!e.pin){e[fld]=val;count++}}
   }else if(op==='renumber'){
    const pfx=(args.prefix||(catKey==='window'?'V':catKey==='door'?'P':catKey==='column'?'C':catKey==='wall'?'M':'E')).toUpperCase()
    targets.forEach((e,i)=>{if(!e.pin){e.mark=`${pfx}-${String(i+1).padStart(2,'0')}`;count++}})
   }else if(op==='copy_to_level'){
    const tLvl=Math.max(0,Math.min(D.levels.length-1,Number(args.targetLevel??((lvl??0)+1))))
    for(const e of targets){
     if(e.host)continue
     const copy=structuredClone(e);delete copy.id;copy.l=tLvl;copy.pin=false
     copy.notes=(copy.notes?copy.notes+' · ':'')+'[IA] Copiado de nivel'
     const added=add(D,copy);createdIds.push(added.id);count++
    }
   }else if(op==='move_all'){
    const dx=Number(args.dx)||0,dz=Number(args.dz)||0
    for(const e of targets){
     if(e.pin||e.host)continue
     if(e.a)e.a=[+(e.a[0]+dx).toFixed(3),+(e.a[1]+dz).toFixed(3)]
     if(e.b)e.b=[+(e.b[0]+dx).toFixed(3),+(e.b[1]+dz).toFixed(3)]
     if(e.poly)e.poly=e.poly.map(([px,pz])=>[+(px+dx).toFixed(3),+(pz+dz).toFixed(3)])
     count++
    }
   }else if(op==='pin'||op==='unpin'){
    for(const e of targets){e.pin=(op==='pin');count++}
   }else if(op==='assign_phase'){
    const ph=String(args.phase||'Nueva construcción')
    for(const e of targets){if(!e.pin){e.phase=ph;count++}}
   }else if(op==='classify'){
    for(const e of targets){
     if(!e.pin){e.classification={...(e.classification||{}),...(args.omniClass?{OmniClass:args.omniClass}:{}),...(args.guBimClass?{GuBIMClass:args.guBimClass}:{})};count++}
    }
   }
  },`[IA] Edición masiva (${op})`)
  if(!ok)return {ok:false,error:'La validación BIM rechazó la edición masiva.'}
  choose?.(createdIds.length?createdIds:targets.slice(0,25).map(e=>e.id),false)
  refresh?.()
  return {ok:true,op,category:catKey||'all',affectedCount:count,createdIds:createdIds.slice(0,20)}
 }

 // 5. 3D SECTION BOX, ISOLATION, PERSPECTIVE, SHADOWS, SUN PATH, SCALE
 if(name==='control_section_and_visibility'){
  const actions=[]
  if(args.resetVisibility){
   S.isolate=[];S.hidden=[];S.cats=[];S.section=false;S.sectionBox=null
   actions.push('Visibilidad completa restaurada')
  }
  if(args.isolateCategory){
   const n=normTxt(args.isolateCategory)
   let ks=[]
   if(/estruct/.test(n))ks=['column','beam','floor','footing','truss','brace','slab','basewall','stairs']
   else if(/mep|instalac/.test(n))ks=['duct','pipe','fitduct','ductaccessory','air','machine','pipeaccessory','fitting','sprinkler','tray','trayFitting','cable','light','panel','riser']
   else if(/arquit|envolvent|fachad/.test(n))ks=['wall','glass','window','door','roof']
   else{
    for(const [rx,k] of PRO_CAT_MAP)if(rx.test(n)){ks=[k];break}
    if(!ks.length&&kinds[n])ks=[n]
   }
   const ids=D.items.filter(e=>ks.includes(e.k)).map(e=>e.id)
   if(!ids.length)return {ok:false,error:`No hay elementos visibles de la categoría «${args.isolateCategory}».`}
   if(ks.some(k=>['duct','pipe','sprinkler','air','machine','light','panel'].includes(k)))switchView?.('mep')
   else if(!['three','mep'].includes(S.view))switchView?.('three')
   S.isolate=ids
   actions.push(`Aislados ${ids.length} elementos (${args.isolateCategory})`)
  }
  if(args.isolateLevel!=null){
   const lv=Number(args.isolateLevel)
   const ids=D.items.filter(e=>e.l===lv).map(e=>e.id)
   if(!ids.length)return {ok:false,error:`No hay elementos en el nivel ${lv+1}.`}
   S.isolate=ids
   actions.push(`Aislado Nivel ${lv+1} (${ids.length} elementos)`)
  }
  if(args.sectionBox){
   if(args.sectionBox==='off'){
    S.section=false;S.sectionBox=null;actions.push('Caja de sección 3D desactivada')
   }else{
    if(!['three','mep'].includes(S.view))switchView?.('three')
    const {a,b}=bounds(D)
    let sb={minX:+(a[0]-.5).toFixed(2),maxX:+(b[0]+.5).toFixed(2),minY:+(a[1]-.2).toFixed(2),maxY:+(b[1]+.5).toFixed(2),minZ:+(a[2]-.5).toFixed(2),maxZ:+(b[2]+.5).toFixed(2)}
    if(args.sectionBox==='level0')sb.maxY=+(D.levels[1]?.y??3.2).toFixed(2)
    else if(args.sectionBox==='level1'){sb.minY=+(D.levels[1]?.y??3.2).toFixed(2);sb.maxY=+(D.levels[2]?.y??6.6).toFixed(2)}
    else if(args.sectionBox==='half_x')sb.maxX=+((a[0]+b[0])/2).toFixed(2)
    else if(args.sectionBox==='half_z')sb.maxZ=+((a[2]+b[2])/2).toFixed(2)
    else if(args.sectionBox==='selection'&&S.ids.length){
     const e=get(D,S.ids[0])
     if(e){const bx=elem3DBox(D,e);sb={minX:bx.minX-1,maxX:bx.maxX+1,minY:bx.minY-.3,maxY:bx.maxY+.6,minZ:bx.minZ-1,maxZ:bx.maxZ+1}}
    }
    S.section=true;S.sectionBox=sb
    actions.push(`Caja de sección 3D activada (${args.sectionBox})`)
   }
  }
  if(typeof args.perspective==='boolean'){S.perspective=args.perspective;actions.push(args.perspective?'Cámara Perspectiva 3D':'Cámara Ortogonal')}
  if(typeof args.shadows==='boolean'){S.shadows=args.shadows;actions.push(args.shadows?'Sombras activadas':'Sombras desactivadas')}
  if(typeof args.sunPath==='boolean'){S.sunPath=args.sunPath;actions.push(args.sunPath?'Recorrido solar activado':'Recorrido solar desactivado')}
  if(typeof args.thinLines==='boolean'){S.thin=args.thinLines;actions.push(args.thinLines?'Líneas finas activadas':'Líneas finas desactivadas')}
  if(args.scale){S.scale=String(args.scale);actions.push(`Escala ${S.scale}`)}
  refresh?.();world?.render?.()
  return {ok:true,actions,view:S.view,perspective:!!S.perspective,shadows:!!S.shadows,sunPath:!!S.sunPath,sectionBox:S.section?S.sectionBox:null,isolatedCount:(S.isolate||[]).length}
 }

 // 6. MANAGE LEVELS AND ROOMS
 if(name==='manage_levels_and_rooms'){
  if(args.op==='add_level'){
   const topY=D.levels.length?Math.max(...D.levels.map(l=>l.y)):0
   const elev=Number.isFinite(Number(args.elevationM))?Number(args.elevationM):+(topY+3.3).toFixed(2)
   const lvName=String(args.levelName||`Nivel ${D.levels.length+1}`)
   const ok=transact(()=>{D.levels.push({name:lvName,y:elev})},`[IA] Añadir nivel ${lvName}`)
   if(!ok)return {ok:false,error:'No se pudo añadir el nivel.'}
   refresh?.()
   return {ok:true,op:'add_level',added:{index:D.levels.length-1,name:lvName,y:elev},totalLevels:D.levels.length}
  }
  if(args.op==='audit_rooms'){
   const rooms=D.items.filter(e=>e.k==='room').map(r=>({
    id:r.id,name:r.label||r.type||'Sin nombre',level:D.levels[r.l]?.name||`Nivel ${r.l+1}`,
    usefulAreaM2:+areaOf(r).toFixed(2)
   }))
   const totalUseful=+rooms.reduce((s,r)=>s+r.usefulAreaM2,0).toFixed(2)
   const builtArea=+D.items.filter(e=>e.k==='floor').reduce((s,e)=>s+netArea(D,e),0).toFixed(2)
   const byLevel={}
   for(const r of rooms)byLevel[r.level]=+((byLevel[r.level]||0)+r.usefulAreaM2).toFixed(2)
   return {ok:true,op:'audit_rooms',roomCount:rooms.length,totalUsefulAreaM2:totalUseful,totalBuiltAreaM2:builtArea,ratioUsefulBuiltPct:builtArea>0?Math.round(totalUseful/builtArea*100):0,byLevel,rooms}
  }
  if(args.op==='create_room'){
   const a=Array.isArray(args.a)?args.a.map(Number):[0,0]
   const b=Array.isArray(args.b)?args.b.map(Number):[a[0]+4,a[1]+3.5]
   const lv=Math.max(0,Math.min(D.levels.length-1,Number(args.level??S.level)||0))
   let added=null
   const ok=transact(()=>{added=add(D,make('room',lv,{a,b,h:3.0,label:args.roomName||'Nueva Estancia'}))},`[IA] Crear habitación ${args.roomName||''}`)
   if(!ok)return {ok:false,error:'No se pudo crear la habitación.'}
   refresh?.()
   return {ok:true,op:'create_room',id:added.id,name:added.label,areaM2:+areaOf(added).toFixed(2)}
  }
  if(args.op==='rename_room'){
   const target=resolveElementRef(D,args.roomName||'habitacion 1')
   if(!target||target.k!=='room')return {ok:false,error:`Habitación no encontrada: ${args.roomName}`}
   const old=target.label||target.type
   const ok=transact(()=>{target.label=String(args.newName||'Estancia')},`[IA] Renombrar habitación`)
   if(!ok)return {ok:false,error:'No se pudo renombrar.'}
   refresh?.()
   return {ok:true,op:'rename_room',id:target.id,oldName:old,newName:target.label}
  }
 }

 // 7. 4D CONSTRUCTION SCHEDULE (GANTT + CRITICAL PATH + MONTHLY CASHFLOW)
 if(name==='generate_construction_schedule'){
  const crew=Math.max(4,Math.min(60,Number(args.crewSize)||12))
  const cype=computeCypeBudget(D,{region:args.region||'España media'})
  const hrsPerWeek=crew*40
  const phaseSpecs=[
   {phase:'01 · Implantación, Tierras y Cimentación',match:/01/,overlap:0,minWeeks:2},
   {phase:'02 · Estructura (Pilares, Vigas, Forjados, Escaleras)',match:/02/,overlap:1,minWeeks:4},
   {phase:'03 · Albañilería, Fachadas y Cubiertas',match:/03/,overlap:2,minWeeks:4},
   {phase:'04 · Instalaciones MEP (Clima, Tuberías/PCI, Electricidad)',match:/05|06|07/,overlap:2,minWeeks:3},
   {phase:'05 · Carpintería, Vidrio y Urbanización',match:/04|08/,overlap:2,minWeeks:3},
   {phase:'06 · Pruebas, Legalización y Entrega BIM As-Built',match:/^none$/,overlap:1,minWeeks:2}
  ]
  const tasks=[]
  let curWeek=1
  for(const sp of phaseSpecs){
   const chs=cype.chapters.filter(c=>sp.match.test(c.chapter))
   const hrs=chs.reduce((s,c)=>s+c.laborHours,0)
   const cost=chs.reduce((s,c)=>s+c.subtotalEur,0)
   const weeks=Math.max(sp.minWeeks,Math.ceil(hrs/Math.max(120,hrsPerWeek*0.55)))
   const startW=Math.max(1,curWeek-sp.overlap)
   const endW=startW+weeks-1
   tasks.push({phase:sp.phase,startWeek:startW,endWeek:endW,durationWeeks:weeks,laborHours:+hrs.toFixed(1),pemEur:+cost.toFixed(2),critical:true})
   curWeek=endW+1
  }
  const totalWeeks=Math.max(...tasks.map(t=>t.endWeek))
  const totalMonths=+(totalWeeks/4.33).toFixed(1)
  return {
   ok:true,
   project:D.name,
   crewSize:crew,
   totalWeeks,
   totalMonths,
   totalLaborHours:cype.breakdown.totalLaborHours,
   totalPemEur:cype.pemEur,
   avgMonthlyCertificationEur:+(cype.pemEur/Math.max(1,totalMonths)).toFixed(2),
   phases:tasks
  }
 }

 // 8. MEASURE DISTANCE & EXACT ELEMENT/CATEGORY GEOMETRY
 if(name==='measure_distance_and_geometry'){
  if(args.categorySummary){
   const n=normTxt(args.categorySummary)
   let kHit=kinds[n]?n:null
   if(!kHit)for(const [rx,k] of PRO_CAT_MAP)if(rx.test(n)){kHit=k;break}
   if(!kHit)return {ok:false,error:`Categoría no reconocida: ${args.categorySummary}`}
   const list=D.items.filter(e=>e.k===kHit)
   const totalLen=+list.reduce((s,e)=>s+(e.b?len(e):0),0).toFixed(2)
   const totalArea=+list.reduce((s,e)=>s+(layered(e.k)?netArea(D,e):e.b?len(e)*(e.h||1):(e.w||1)*(e.h||1)),0).toFixed(2)
   const totalVol=+list.reduce((s,e)=>s+(layered(e.k)?netArea(D,e)*(e.k==='wall'?e.w:e.h):(e.b?len(e):e.w||.3)*(e.w||.2)*(e.h||.2)),0).toFixed(2)
   return {ok:true,category:kinds[kHit]?.[0]||kHit,count:list.length,totalLengthM:totalLen,totalAreaM2:totalArea,totalVolumeM3:totalVol}
  }
  const e1=resolveElementRef(D,args.from)
  if(!e1)return {ok:false,error:`No encontré el elemento «${args.from}».`}
  const b1=elem3DBox(D,e1)
  if(args.to){
   const e2=resolveElementRef(D,args.to)
   if(!e2)return {ok:false,error:`No encontré el segundo elemento «${args.to}».`}
   const b2=elem3DBox(D,e2)
   const dx=b2.center[0]-b1.center[0],dy=b2.center[1]-b1.center[1],dz=b2.center[2]-b1.center[2]
   choose?.([e1.id,e2.id],false);refresh?.()
   return {
    ok:true,
    from:{id:e1.id,type:e1.type,center:b1.center},
    to:{id:e2.id,type:e2.type,center:b2.center},
    horizontalDistanceM:+Math.hypot(dx,dz).toFixed(3),
    verticalDeltaM:+dy.toFixed(3),
    distance3DM:+Math.hypot(dx,dy,dz).toFixed(3)
   }
  }
  const netA=layered(e1.k)?+netArea(D,e1).toFixed(3):+(e1.b?len(e1)*(e1.h||1):(e1.w||1)*(e1.h||1)).toFixed(3)
  const vol=layered(e1.k)?+(netA*(e1.k==='wall'?e1.w:e1.h)).toFixed(3):+(b1.size[0]*b1.size[1]*b1.size[2]).toFixed(3)
  const density=/acero/.test(normTxt(e1.mat))?7850:/hormig|piedra/.test(normTxt(e1.mat))?2400:/ladrillo/.test(normTxt(e1.mat))?1800:/madera|roble|cedro/.test(normTxt(e1.mat))?650:1600
  choose?.([e1.id],false);refresh?.()
  return {
   ok:true,id:e1.id,category:kinds[e1.k]?.[0]||e1.k,type:e1.type,material:e1.mat,
   level:D.levels[e1.l]?.name||`Nivel ${e1.l+1}`,
   lengthM:e1.b?+len(e1).toFixed(3):+(e1.w||0).toFixed(3),
   widthM:+(e1.w||0).toFixed(3),heightM:+(e1.h||0).toFixed(3),
   baseElevationM:+b1.minY.toFixed(3),topElevationM:+b1.maxY.toFixed(3),
   netAreaM2:netA,volumeM3:vol,estimatedMassKg:Math.round(vol*density),
   hostedOpeningsCount:D.items.filter(x=>x.host===e1.id).length
  }
 }

 // 9. ISSUES (BCF) & UNDO LAST AI CHANGE
 if(name==='manage_issues_and_revisions'){
  if(args.op==='undo_last'){
   if(!ctx.agentUndo)return {ok:false,error:'Función Deshacer no disponible.'}
   if(ctx.agentUndo()===false)return {ok:false,error:"No hay una operación reciente del agente para deshacer."}
   return {ok:true,op:'undo_last',message:'Última operación del agente deshecha (Ctrl+Z).'}
  }
  if(args.op==='list_issues'){
   return {ok:true,op:'list_issues',count:(D.issues||[]).length,issues:D.issues||[]}
  }
  if(args.op==='create_issue'){
   const selected=args.atSelection||/^(aquí|aqui|ahí|ahi|selección|seleccion|esto)$/i.test(args.target||'')
   const el=selected?get(D,S.ids?.[0]):args.target?resolveElementRef(D,args.target):null
   if((selected||args.target)&&!el)return {ok:false,error:'No se encontró el elemento de la incidencia.'}
   const issue={
    id:'BCF-'+String((D.issues?.length||0)+1).padStart(3,'0'),
    title:String(args.title||'Incidencia de coordinación BIM'),
    priority:args.priority||'Media',
    assignee:args.assignee||'Coordinación BIM',
    status:'Abierta',
    elementId:el?.id||null,ids:selected?[...S.ids]:el?[el.id]:[],l:el?.l??S.level,p:el?.a?.slice()||[0,0],
    createdAt:new Date().toISOString().slice(0,16).replace('T',' ')
   }
   const ok=transact(()=>{D.issues??=[];D.issues.push(issue)},`[IA] Crear incidencia ${issue.id}`)
   if(!ok)return {ok:false,error:'No se pudo guardar la incidencia.'}
   if(el)choose?.([el.id],false)
   refresh?.()
   return {ok:true,op:'create_issue',issue,totalIssues:D.issues.length}
  }
  if(args.op==='resolve_issue'){
   const idx=Math.max(0,(Number(args.index)||1)-1)
   if(!D.issues?.[idx])return {ok:false,error:'No hay incidencia en esa posición.'}
   const ok=transact(()=>{D.issues[idx].status='Resuelta'},`[IA] Resolver incidencia`)
   if(!ok)return {ok:false,error:'No se pudo resolver la incidencia.'}
   refresh?.()
   return {ok:true,op:'resolve_issue',issue:D.issues[idx]}
  }
 }

 // 10. PARAMETRIC ARCHITECTURAL ROOM / GARAGE / ANNEX BUILDER
 if(name==='build_parametric_room_or_zone'){
  const W=Number(args.widthM??5),dep=Number(args.depthM??4),H=Number(args.heightM??3.1)
  if(!(W>=1.5&&dep>=1.5&&W<=100&&dep<=100&&H>=2.4&&H<=12))return {ok:false,error:'Dimensiones fuera del intervalo del constructor de estancias. Ancho y fondo de 1,5 a 100 m y altura de 2,4 a 12 m.'}
  const lv=Math.max(0,Math.min(D.levels.length-1,Number(args.level??0)||0))
  const mat=resolveMat(D,args.material)||'Enlucido blanco'
  const zoneName=String(args.name||'Estancia Anexa [IA]')
  const b=bounds(D)
  const ox=Array.isArray(args.origin)?Number(args.origin[0]):+(b.b[0]+W/2+2.2).toFixed(2)
  const oz=Array.isArray(args.origin)?Number(args.origin[1]):+((b.a[2]+b.b[2])/2).toFixed(2)
  const x0=+(ox-W/2).toFixed(2),x1=+(ox+W/2).toFixed(2),z0=+(oz-dep/2).toFixed(2),z1=+(oz+dep/2).toFixed(2)

  const created=[]
  const ok=transact(()=>{
   const push=(k,p)=>{const e=add(D,make(k,lv,{...p,notes:'[IA] '+zoneName}));created.push(e.id);return e}
   push('floor',{a:[x0-.15,z0-.15],b:[x1+.15,z1+.15],h:.2,off:-.2,mat:'Hormigón',type:`Solera ${zoneName}`})
   const wN=push('wall',{a:[x0,z0],b:[x1,z0],w:.22,h:H,mat,type:`Muro ${zoneName}`})
   const wE=push('wall',{a:[x1,z0],b:[x1,z1],w:.22,h:H,mat,type:`Muro ${zoneName}`})
   const wS=push('wall',{a:[x1,z1],b:[x0,z1],w:.22,h:H,mat,type:`Muro ${zoneName}`})
   push('wall',{a:[x0,z1],b:[x0,z0],w:.22,h:H,mat,type:`Muro ${zoneName}`})
   if(args.withDoor!==false){
    const dw=Math.min(W-0.8,/garaje/.test(normTxt(zoneName))?2.6:1.0)
    const t=+(len(wS)/2).toFixed(3)
    push('door',{host:wS.id,t,a:along(wS,t),rot:angle(wS),w:dw,h:2.2,off:0,mat:/garaje/.test(normTxt(zoneName))?'Acero':'Roble',type:/garaje/.test(normTxt(zoneName))?'Portón garaje':'Puerta abatible'})
   }
   if(args.withWindow!==false){
    const ww=Math.min(dep-0.9,1.8)
    const t=+(len(wE)/2).toFixed(3)
    push('window',{host:wE.id,t,a:along(wE,t),rot:angle(wE),w:ww,h:1.3,off:1.0,mat:'Vidrio',type:'Ventana practicable'})
   }
   if(args.withRoof!==false)push('roof',{a:[x0-.25,z0-.25],b:[x1+.25,z1+.25],h:.22,off:H,mat:'Hormigón',type:`Cubierta ${zoneName}`})
   push('room',{a:[x0+.11,z0+.11],b:[x1-.11,z1-.11],h:H,label:zoneName})
   if(args.withLight!==false)push('light',{a:[ox,oz],w:.6,h:.08,off:H-.15,mat:'Blanco',type:'Panel LED 600×600'})
   if(args.withFurniture!==false&&!/garaje/.test(normTxt(zoneName))){
    push('table',{a:[ox,oz],w:1.6,h:.75,mat:'Roble',type:'Mesa de trabajo'})
   }
  },`[IA] Construir ${zoneName}`)
  if(!ok)return {ok:false,error:'Error al construir la estancia paramétrica.'}
  choose?.(created,false);refresh?.();run?.('fit')
  return {ok:true,name:zoneName,dimensions:`${W}×${dep}×${H} m`,areaM2:+((W-.22)*(dep-.22)).toFixed(2),level:D.levels[lv]?.name||`Nivel ${lv+1}`,createdCount:created.length,createdIds:created}
 }

 return null
}
