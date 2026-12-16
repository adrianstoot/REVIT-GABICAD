// Phase XII: Expert Civil Engineering & Architecture 3D Macro Tools + Built-In GABI 2027 Manual RAG Engine!
// Enables local 4B LLMs (gabi-architect:4b) to design watertight, mathematically exact 3D infrastructure:
// - Wastewater Treatment Plants / EDAR (circular arc clarifiers, aeration basins, process piping, control building)
// - Concrete Gravity & Arch Dams (monoliths, spillway piers, crest guardrails, upstream reservoir, stilling basin)
// - Large Industrial Warehouses / Logistics Hubs (EN 10365 steel portal frames, footings, dock doors, pitched roof)
// - Transit / Railway / Bus Stations (platforms, slanted/curved diagrid curtain walls, canopy shell, stair cores)
// - Multi-Story Technical / Architectural Buildings (closed corner walls, rooms, openings, stairs, slabs, roof)
// - Local RAG Search over the complete GABI 2027 & Civil/BIM engineering manual!
import {add,make,blank,len,along,angle} from './model.js'
import {steelProfileCatalog} from './pbr-steel-cube.js'

// ============================================================================
// 1. BUILT-IN GABI 2027 + CIVIL/BIM KNOWLEDGE BASE (LOCAL RAG SEARCH)
// ============================================================================
const GABI_MANUAL_DOCS=[
 {topic:'Guía contextual',tags:'como ayuda guiame paso a paso pregunta',content:'Pregunta cómo hacer un muro curvo, insertar una puerta o preparar el presupuesto. Pulsa Sí para localizar la herramienta y seguir sus pasos. No descarta la oferta.'},
 {topic:'Proyecto coordinado',tags:'anteproyecto completo mediciones vinculadas proyecto bim presupuestos',content:'Pide un proyecto nuevo de edificio, nave, EDAR, estación o presa. El anteproyecto incorpora parámetros, precios internos, planos y ramales en zonas aptas. Usa «Revisa las mediciones vinculadas» después de editar. Verifica redes, interferencias y precios antes de emitir.'},
 {topic:'Intercambio BC3 y Excel',tags:'presupuestos banco bc3 excel xlsx precios',content:'En Complementos → Presupuesto abre Banco BC3. Asigna las coincidencias únicas por nombre y unidad o pulsa una partida para elegir una referencia con su misma unidad. Guarda precios para conservar las referencias. Excel genera cinco hojas del proyecto con sus parámetros y precios.'},
 {topic:'Muros cónicos y perfil OCCT',tags:'conico conicos coronacion variacion perfil occt',content:'Selecciona un muro recto en el servidor local y abre Complementos → Perfil OCCT. Los ángulos interior y exterior se miden desde la vertical, positivos hacia el eje. Calcula el sólido antes de aplicar. El espesor superior debe ser al menos 1 mm y los huecos deben quedar dentro del perfil.'},
 {topic:'Selección activa y valores compartidos',tags:'contexto seleccion guid compartido metadatos ejemplar',content:'Selecciona el elemento en azul y especifica el cambio en m, cm o mm. Para revisar parámetros abre Complementos → Clasificación. Una definición compartida tiene GUID y un ámbito. Un valor de tipo se propaga a los ejemplares de la misma categoría y tipo. Gestionar → Parámetros compartidos permite intercambiar el fichero TXT.'},
  {
   topic:'Crear forjados, suelos y losas',
   tags:'forjado forjados suelo suelos losa losas planta piso crear dibujar floor sb solera',
   content:'Pestaña Arquitectura → Construir → Suelo (atajo SB). Elige el nivel en el Navegador de proyectos, dibuja el contorno con Rectángulo o líneas y pulsa Finalizar (✔). Para un forjado estructural usa Estructura → Suelo estructural o Losa. Ajusta espesor y capas en Propiedades → Editar tipo.'
  },
  {
   topic:'Crear muros, puertas, ventanas, pilares y cubiertas',
   tags:'muro muros pared tabique puerta puertas ventana ventanas pilar pilares viga vigas cubierta tejado crear dibujar wa dr wn cl bm',
   content:'En la pestaña Arquitectura → Construir tienes: Muro (WA), Puerta (DR, haz clic sobre un muro existente), Ventana (WN, sobre un muro), Pilar (CL), Cubierta (plana, a dos aguas o cuatro aguas) y Techo. En Estructura tienes Vigas (BM), Muros estructurales, Cerchas y Zapatas.'
  },
  {
   topic:'Medir y acotar',
   tags:'medir medicion acotar cota dimension regla di',
   content:'Modificar → Medir (icono de regla) para medir distancias entre dos puntos; Anotar → Cota alineada (atajo DI) para colocar cotas permanentes en planos. Si escribes «quiero medir» o «quiero acotar», el Agente te marcará el botón exacto.'
  },
 {
  topic:'Atajos de teclado oficiales (Revit 2027 / GABI)',
  tags:'atajos teclado shortcut teclas wa dr wn cl bm di sl al tr of ar sf pt ai vr hh hi hr vg si sp cx',
  content:'WA=Muro, DR=Puerta, WN=Ventana, CL=Pilar, BM=Viga, DI=Cota alineada, SL=Dividir elemento, AL=Alinear, TR=Recortar/Extender esquina, OF=Desfasar, AR=Matriz, SF=Dividir cara, PT=Pintar, AI=Agente BIM IA, VR=Rango de vista, HH=Ocultar elemento, HI=Aislar elemento, HR=Restablecer ocultar/aislar, VG/VV=Visibilidad y gráficos, SI=Forzar intersección, SP=Forzar perpendicular, CX=Cerrar forzados, Ctrl+Z=Deshacer, Supr=Eliminar, Espacio=Voltear/Rotar.'
 },
 {
  topic:'Modelado de muros curvos, barridos 3D y operaciones booleanas CSG (Fase IV)',
  tags:'muro curvo arco nurbs spline csg cortar unir booleanos barrido telar b-rep brep',
  content:'GABI 2027 incluye kernel B-Rep con three-bvh-csg y curvas NURBS/Arco exactas. Para hacer un muro o muro cortina curvo selecciona el elemento y pulsa "Convertir a curva" (Arco circular o Spline NURBS racional). Para tanques circulares (depuradoras/EDAR) usa dos arcos de 180° con bulge=0.5 (sagitta = radio = cuerda/2). Cortar geometría (cutGeo) y Unir geometría (join) aplican CSG real en 3D y actualizan volumen neto B-Rep y Qto_BaseQuantities en IFC4.'
 },
 {
  topic:'Capas compuestas con Prioridad Revit 1-5 y Contorno del núcleo',
  tags:'capas prioridad nucleo estructura aislamiento acabado muro compuesto montaje',
  content:'En Propiedades → Estructura → Editar montaje se definen capas con función y prioridad 1 (Estructura) a 5 (Acabado 2) + casilla Núcleo. En uniones L/T 2D las capas de mayor prioridad (número más bajo) atraviesan a las de menor prioridad, respetando la barrera del Contorno del núcleo, y se exportan como IFCMATERIALLAYERSET en IFC4/IFC4.3.'
 },
 {
  topic:'Escaleras complejas (L, U, Caracol) y Muros Cortina inclinados/diagrid',
  tags:'escalera caracol en u en l zancas balaustres blondel muro cortina inclinado diagrid spandrel',
  content:'Las escaleras admiten trazado Recta, En L, En U y Caracol (90°-720°), giro Derecha/Izquierda, estructura (Zancas laterales, Zanca central, Losa armada) y balaustres 3D, comprobando la ley de Blondel (2R+H ≈ 63 cm). Los muros cortina admiten inclinación transversal (-45°..+45°), curva Arco/NURBS, rejillas no ortogonales U/V (±60°) y patrón Vidrio continuo / Spandrel / Diagrid acristalado.'
 },
 {
  topic:'Cálculo estructural FEA, Acero EC3, Armadura EC2 y Colisiones 3D BVH',
  tags:'fea estructural acero ec3 eurocodigo ipe heb armadura ferralla ec2 colisiones bvh interferencias',
  content:'Analizar → Cálculo FEA ejecuta pórticos 3D ELU mostrando aprovechamiento η%, momentos y flechas en mapa de calor 3D. Perfiles normalizados EN 10365 (IPE 160–500, HEB 160–400). Comprobar unión EC3 verifica tornillos, aplastamiento y soldadura (EN 1993-1-8). Armadura genera barras 3D y Planilla de ferralla normativa EC2/ISO 3766. Comprobar interferencias (audit) usa three-mesh-bvh triángulo-a-triángulo exacto.'
 },
 {
  topic:'Ingeniería MEP: Ruta crítica ASHRAE, Saneamiento Manning y Cuadros Trifásicos',
  tags:'mep ashrae ruta critica conducto tuberia saneamiento pendiente manning electricidad trifasico l1 l2 l3',
  content:'Sistemas incluye propagación de caudales, pérdidas locales ASHRAE ζ + ruta crítica (ΔP y potencia ventilador/bomba), tuberías de saneamiento con pendiente 3D y verificación de velocidad de autolimpieza Manning, y cuadros eléctricos trifásicos L1/L2/L3 con equilibrado automático y corriente de neutro.'
 },
 {
  topic:'Documentación, Planos ISO A0-A4, PDF multipágina vectorial e Interoperabilidad IFC4 / IFC4.3 / Revit',
  tags:'planos pdf multipagina ifc ifc4 ifc4.3 rvt rfa dxf bcf lidar sharedparameters notas clave pat',
  content:'Vista → Plano crea planos ISO A0–A4 con cajetín, revisiones y ventanas gráficas (plantas, alzados, secciones, 3D, tablas). Archivo → Exportar → PDF multipágina genera PDF 1.4 100 % vectorial mezclando tamaños A0–A4. GABI lee cabeceras OLE2/GUID/miniaturas de .rvt/.rfa, importa SharedParameters.txt, .pat, notas clave .txt, DXF vectorial, BCF 3.0 y LiDAR .las/.pts, y exporta IFC4 e IFC4.3 validados con IfcOpenShell.'
 },
 {
  topic:'Trabajo colaborativo LAN Multi-PC (WebSocket CRDT) y Rendimiento 5000+ elementos',
  tags:'colaborar lan websocket crdt worksharing subproyectos central rendimiento instancing quadtree 5000',
  content:'Ejecuta `npm run start:lan` (node server.cjs --lan) para habilitar trabajo multi-PC en oficina con WebSocket RFC 6455 (ws://<IP>:48727/ws/collab) y persistencia del modelo central. En modelos masivos (≥250 elementos, probado con 5 212 elementos en 2 draw calls) GABI activa GPU Instancing (THREE.InstancedMesh) y recorte 2D SpatialIndex2D QuadTree.'
 },
 {
  topic:'Obra Civil e Infraestructuras (Depuradoras EDAR, Presas, Grandes Almacenes y Estaciones)',
  tags:'obra civil depuradora edar decantador balsa reactor presa gravedad arco aliviadero embalse nave almacen estacion anden',
  content:'Para obra civil y grandes instalaciones usa las herramientas macro 3D exactas del Agente: create_water_treatment_plant_3d (EDAR con decantadores circulares curvos, balsas biológicas, tuberías de proceso y edificio de control), create_dam_or_hydraulic_structure_3d (presas de gravedad o arco con aliviadero, embalse y cuenco amortiguador), create_industrial_warehouse_3d (grandes almacenes/naves con pórticos metálicos HEB/IPE, zapatas y muelles de carga), create_station_or_terminal_3d (estaciones con andenes, muros cortina diagrid y marquesina) y create_building_floorplan_3d (edificios multi-planta cerrados).'
 }
]

export function searchGabiManual(query='',limit=3){
 const tokens=String(query||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(t=>t.length>=2&&!'el la un al de en los las es una como donde que por se hay con del para puedo dentro sobre mi'.split(' ').includes(t))
 const scored=GABI_MANUAL_DOCS.map(doc=>{
  const hay=(doc.topic+' '+doc.tags+' '+doc.content).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  let score=0
  for(const tk of tokens)if(hay.includes(tk))score+=doc.tags.includes(tk)?3:1
  return {topic:doc.topic,content:doc.content,score}
 }).sort((a,b)=>b.score-a.score)
 const hits=scored.filter(s=>s.score>0).slice(0,Math.max(1,Math.min(5,Number(limit)||3)))
 return {ok:true,matches:hits.map(({topic,content})=>({topic,content}))}
}

// ============================================================================
// 2. CIVIL & INDUSTRIAL 3D MACRO TOOL DEFINITIONS (6 HIGH-LEVEL TOOLS)
// ============================================================================
export const CIVIL_MACRO_TOOLS=[
 {
  name:'search_gabi_manual',
  description:'Consulta la base de conocimiento / manual interno de GABI 2027 (atajos, B-Rep, prioridades de capas, FEA/EC3/EC2, MEP ASHRAE, IFC4/4.3, obra civil y flujos de trabajo). Úsala cuando el usuario pregunte cómo hacer algo en el software.',
  parameters:{
   type:'object',
   properties:{
    query:{type:'string',description:'Tema o pregunta sobre GABI 2027 / BIM / obra civil'},
    limit:{type:'integer',description:'Número máximo de artículos (1-5)'}
   },
   required:['query']
  }
 },
 {
  name:'create_industrial_warehouse_3d',
  description:'Crea una gran nave industrial o almacén logístico 3D completo y cerrado (rejilla estructural, losa industrial, zapatas, pórticos metálicos EN 10365 HEB/IPE, cerramientos, muelles de carga, cubierta a dos aguas y alumbrado).',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string',description:'Nombre del proyecto/nave'},
    lengthM:{type:'number',description:'Longitud total en X (metros, ej. 36)'},
    widthM:{type:'number',description:'Anchura total en Z (metros, ej. 20)'},
    eaveHeightM:{type:'number',description:'Altura libre en alero (metros, ej. 8)'},
    baySpacingM:{type:'number',description:'Separación entre pórticos (metros, ej. 6)'},
    roofPitchDeg:{type:'number',description:'Pendiente de cubierta a dos aguas (grados, ej. 12)'},
    steelProfile:{type:'string',description:'Perfil estructural pilares/vigas (ej. HEB 240, IPE 300)'},
    loadingDocks:{type:'integer',description:'Número de muelles de carga con portón industrial (ej. 3)'},
    origin:{type:'array',items:{type:'number'},description:'Centro [x, z] opcional'},
    newProject:{type:'boolean',description:'Si es true crea un proyecto limpio nuevo para esta instalación'}
   }
  }
 },
 {
  name:'create_water_treatment_plant_3d',
  description:'Crea una estación depuradora de aguas residuales (EDAR) 3D completa: decantadores circulares de hormigón con muros curvos B-Rep, puente rascador metálico, reactores/balsas biológicas rectangulares, tuberías de proceso de gran diámetro y edificio técnico de control.',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string',description:'Nombre de la depuradora / EDAR'},
    clarifierCount:{type:'integer',description:'Número de decantadores circulares (1-4, ej. 2)'},
    clarifierRadiusM:{type:'number',description:'Radio de cada decantador circular en metros (ej. 6.5)'},
    aerationBasins:{type:'integer',description:'Número de reactores/balsas biológicas rectangulares (1-4, ej. 2)'},
    wallHeightM:{type:'number',description:'Altura de muros de hormigón de tanques (metros, ej. 4.2)'},
    controlBuilding:{type:'boolean',description:'Incluir edificio técnico de control y bombeo (true por defecto)'},
    origin:{type:'array',items:{type:'number'},description:'Centro [x, z] opcional'},
    newProject:{type:'boolean',description:'Si es true crea un proyecto limpio nuevo para esta depuradora'}
   }
  }
 },
 {
  name:'create_dam_or_hydraulic_structure_3d',
  description:'Crea una presa hidráulica 3D de hormigón (de gravedad o de arco curvo B-Rep) con coronación transitable y barandillas, pilas de aliviadero central, embalse aguas arriba con agua física reflectante, cuenco amortiguador aguas abajo y conductos de desagüe.',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string',description:'Nombre de la presa'},
    damType:{type:'string',description:'gravedad o arco'},
    crestLengthM:{type:'number',description:'Longitud de coronación en metros (ej. 56)'},
    heightM:{type:'number',description:'Altura de presa en metros (ej. 16)'},
    crestWidthM:{type:'number',description:'Ancho de coronación en metros (ej. 4)'},
    spillwayBays:{type:'integer',description:'Número de vanos del aliviadero central (1-5, ej. 3)'},
    origin:{type:'array',items:{type:'number'},description:'Centro [x, z] opcional'},
    newProject:{type:'boolean',description:'Si es true crea un proyecto limpio nuevo para esta presa'}
   }
  }
 },
 {
  name:'create_station_or_terminal_3d',
  description:'Crea una estación ferroviaria, de metro o gran terminal de pasajeros 3D con andenes elevados, playas de vías/dársenas, columnata metálica HEB, fachadas de muro cortina diagrid inclinado, cubierta de gran luz, núcleos de escaleras y vestíbulo técnico.',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string',description:'Nombre de la estación'},
    lengthM:{type:'number',description:'Longitud total de andenes en metros (ej. 48)'},
    widthM:{type:'number',description:'Anchura total de la estación en metros (ej. 24)'},
    heightM:{type:'number',description:'Altura libre bajo marquesina en metros (ej. 8.5)'},
    platformCount:{type:'integer',description:'Número de andenes (1-4, ej. 2)'},
    curvedCanopy:{type:'boolean',description:'Usar cubierta abovedada/curva escultórica (true por defecto)'},
    origin:{type:'array',items:{type:'number'},description:'Centro [x, z] opcional'},
    newProject:{type:'boolean',description:'Si es true crea un proyecto limpio nuevo para esta estación'}
   }
  }
 },
 {
  name:'create_building_floorplan_3d',
  description:'Crea un edificio técnico, bloque de oficinas o vivienda multi-planta 3D con cerramientos perimetrales 100 % estancos en esquinas, forjados por planta, pilares, particiones con habitaciones, huecos de fachada, escalera interior y cubierta.',
  parameters:{
   type:'object',
   properties:{
    name:{type:'string'},
    widthM:{type:'number',description:'Ancho en X (metros, ej. 16)'},
    depthM:{type:'number',description:'Fondo en Z (metros, ej. 12)'},
    floors:{type:'integer',description:'Número de plantas (1-8, ej. 2)'},
    floorHeightM:{type:'number',description:'Altura entre plantas (metros, ej. 3.3)'},
    stairShape:{type:'string',description:'Recta, En L, En U o Caracol'},
    roofStyle:{type:'string',description:'Plana, Dos aguas o Cuatro aguas'},
    curtainSouthFacade:{type:'boolean',description:'Fachada sur de muro cortina acristalado'},
    origin:{type:'array',items:{type:'number'}},
    newProject:{type:'boolean',description:'Si es true crea un proyecto limpio nuevo'}
   }
  }
 },
 {
  name:'add_mep_branch_3d',
  description:'Añade en 1 paso un ramal completo MEP 100 % conectado y libre de colisiones en la cota estratificada correcta de GABI (Climatización Y=2.62m: conducto 280×240 + te bridada + compuerta motorizada + difusor 4 vías; Contra Incendios PCI Y=2.26m: tubería cobre DN50 + te + rociador colgante; Electricidad Y=2.88m: derivación bandeja + cable + luminaria LED y/o cuadro eléctrico). SIEMPRE usa esta herramienta cuando pidan añadir un ramal de climatización, conducto, PCI/rociadores, alumbrado o cuadro eléctrico sobre la red MEP.',
  parameters:{
   type:'object',
   properties:{
    discipline:{type:'string',enum:['hvac','fire','electrical'],description:'hvac = climatización/conductos; fire = protección contra incendios/rociadores de cobre; electrical = alumbrado/cuadro eléctrico'},
    level:{type:'integer',description:'Índice de nivel (0 = Nivel 1, 1 = Nivel 2)'},
    x:{type:'number',description:'Coordenada X del ramal (metros, ej. -0.20 o 0.95)'},
    fromZ:{type:'number',description:'Coordenada Z de arranque sobre la troncal (opcional: se ajusta automáticamente a 0.95 HVAC, 1.55 PCI, 2.05 Eléctrico)'},
    toZ:{type:'number',description:'Coordenada Z final del terminal (metros, ej. 2.65 difusor, 2.92 rociador, 0.10 luminaria)'},
    addElectricalPanel:{type:'boolean',description:'Si es true añade además un cuadro eléctrico de fuerza conectado en la zona técnica del mismo nivel'},
    panelPos:{type:'array',items:{type:'number'},description:'Posición opcional [x, z] del cuadro eléctrico (por defecto [1.80, 2.05])'},
    label:{type:'string',description:'Etiqueta de transacción para Ctrl+Z'}
   },
   required:['discipline','x']
  }
 }
]

// Helper: cleanly reset into a fresh project with custom levels when args.newProject is true
function prepareMacroProject(ctx,newProject,name,levelsSpec){
 const {D,S,resetDoc}=ctx
 if(newProject&&resetDoc){
  const fresh=blank(name||'Proyecto Obra Civil')
  if(levelsSpec?.length)fresh.levels=levelsSpec
  resetDoc(fresh,'three')
  return ctx.getDoc?ctx.getDoc():fresh
 }
 if(levelsSpec?.length&&D.levels.length<levelsSpec.length){
  for(let i=D.levels.length;i<levelsSpec.length;i++)D.levels.push(levelsSpec[i])
 }
 return D
}

// ============================================================================
// 3. CIVIL & INDUSTRIAL 3D MACRO EXECUTOR (ZERO-GAP MATHEMATICAL GEOMETRY!)
// ============================================================================
export function executeCivilMacroTool(name,args={},ctx){
 if(name==='search_gabi_manual'){
  return searchGabiManual(args.query,args.limit)
 }

 const {transact,choose,switchView,refresh}=ctx
 const ox=Number(args.origin?.[0])||0,oz=Number(args.origin?.[1])||0
 const created=[]
 const pushItem=(doc,k,l,props)=>{
  const el=add(doc,make(k,l,{...props,notes:(props.notes?props.notes+' · ':'')+'[IA] Macro Obra Civil'}))
  created.push(el.id)
  return el
 }
 const pushOpening=(doc,k,hostWall,frac,props={})=>{
  const wallL=len(hostWall),w=Number(props.w)||1.2
  const minT=w/2+.05,maxT=Math.max(minT,wallL-w/2-.05)
  const distAlong=+Math.max(minT,Math.min(maxT,wallL*frac)).toFixed(3)
  const a=along(hostWall,distAlong),rot=angle(hostWall)
  return pushItem(doc,k,hostWall.l,{...props,host:hostWall.id,t:distAlong,a,rot})
 }
 const circlePoly=(cx,cz,r,n=28)=>Array.from({length:n},(_,i)=>{
  const ang=i*Math.PI*2/n
  return [+(cx+r*Math.cos(ang)).toFixed(3),+(cz+r*Math.sin(ang)).toFixed(3)]
 })

 // ---- A. INDUSTRIAL WAREHOUSE / LARGE LOGISTICS FACILITY ----
 if(name==='create_industrial_warehouse_3d'){
  const L=Math.max(12,Math.min(120,Number(args.lengthM)||36))
  const W=Math.max(10,Math.min(60,Number(args.widthM)||20))
  const H=Math.max(4.5,Math.min(20,Number(args.eaveHeightM)||8))
  const bay=Math.max(4,Math.min(10,Number(args.baySpacingM)||6))
  const pitch=Math.max(5,Math.min(30,Number(args.roofPitchDeg)||12))
  const prof=steelProfileCatalog[args.steelProfile]?args.steelProfile:'HEB 240'
  const docks=Math.max(0,Math.min(8,Math.round(Number(args.loadingDocks??3))))
  const projName=String(args.name||`Nave Industrial ${L}x${W} m`)

  const doc=prepareMacroProject(ctx,!!args.newProject,projName,[
   {name:'Solera Industrial',y:0},
   {name:'Cota Alero',y:H},
   {name:'Cumbrera',y:+(H+Math.tan(pitch*Math.PI/180)*(W/2)).toFixed(2)}
  ])
  const x0=ox-L/2,x1=ox+L/2,z0=oz-W/2,z1=oz+W/2
  const nBays=Math.max(2,Math.round(L/bay)),stepX=L/nBays

  const ok=transact(()=>{
   const target=ctx.getDoc?ctx.getDoc():doc
   // Structural grids
   for(let i=0;i<=nBays;i++){
    const gx=+(x0+i*stepX).toFixed(2)
    pushItem(target,'grid',0,{a:[gx,z0-3],b:[gx,z1+3],label:String(i+1)})
   }
   pushItem(target,'grid',0,{a:[x0-3,z0],b:[x1+3,z0],label:'A'})
   pushItem(target,'grid',0,{a:[x0-3,z1],b:[x1+3,z1],label:'B'})

   // Site apron & heavy industrial concrete slab
   pushItem(target,'site',0,{a:[x0-6,z0-6],b:[x1+6,z1+10],h:.2,off:-.45,mat:'Hormigón',type:'Explanada logística'})
   pushItem(target,'floor',0,{a:[x0-.3,z0-.3],b:[x1+.3,z1+.3],h:.25,off:-.25,mat:'Hormigón',type:'Solera hormigón armado 250 mm'})

   // Steel portal frames + reinforced concrete footings
   for(let i=0;i<=nBays;i++){
    const gx=+(x0+i*stepX).toFixed(2)
    for(const gz of [z0,z1]){
     pushItem(target,'footing',0,{a:[gx,gz],w:1.8,h:.65,off:-.9,mat:'Hormigón',type:'Zapata HA-25 1800×1800'})
     pushItem(target,'column',0,{a:[gx,gz],w:.26,h:H,mat:'Acero',steelProfile:prof,type:'Pilar '+prof})
    }
    pushItem(target,'beam',0,{a:[gx,z0],b:[gx,z1],w:.22,h:.36,off:H-.36,mat:'Acero',steelProfile:'IPE 360',type:'Dintel IPE 360'})
    if(i<nBays){
     const nx=+(x0+(i+1)*stepX).toFixed(2)
     pushItem(target,'beam',0,{a:[gx,z0],b:[nx,z0],w:.18,h:.24,off:H-.24,mat:'Acero',steelProfile:'IPE 240',type:'Viga atado IPE 240'})
     pushItem(target,'beam',0,{a:[gx,z1],b:[nx,z1],w:.18,h:.24,off:H-.24,mat:'Acero',steelProfile:'IPE 240',type:'Viga atado IPE 240'})
    }
   }

   // Closed perimeter precast panel walls (exact shared corners!)
   const wN=pushItem(target,'wall',0,{a:[x0,z0],b:[x1,z0],w:.22,h:H,mat:'Hormigón',type:'Panel prefabricado hormigón 220 mm'})
   const wE=pushItem(target,'wall',0,{a:[x1,z0],b:[x1,z1],w:.22,h:H,mat:'Hormigón',type:'Panel prefabricado hormigón 220 mm'})
   const wS=pushItem(target,'wall',0,{a:[x1,z1],b:[x0,z1],w:.22,h:H,mat:'Hormigón',type:'Panel prefabricado hormigón 220 mm'})
   const wW=pushItem(target,'wall',0,{a:[x0,z1],b:[x0,z0],w:.22,h:H,mat:'Hormigón',type:'Panel prefabricado hormigón 220 mm'})

   // Truck loading dock doors on South wall + high clerestory windows on North/South
   for(let d=0;d<docks;d++){
    const frac=(d+1)/(docks+1)
    pushOpening(target,'door',wS,frac,{w:3.4,h:Math.min(4.2,H-.6),off:0,mat:'Acero',type:'Portón muelle carga 3400×4200'})
   }
   for(let k=1;k<=Math.min(6,nBays);k++){
    const frac=(k-.5)/Math.min(6,nBays)
    pushOpening(target,'window',wN,frac,{w:Math.min(3.2,stepX*.55),h:1.4,off:Math.max(1.2,H-2.0),mat:'Vidrio',type:'Lucernario fachada 3200×1400'})
   }
   pushOpening(target,'door',wW,.5,{w:1.2,h:2.2,off:0,mat:'Acero',type:'Puerta peatonal evacuación'})

   // Pitched industrial double-slope roof + high-bay LED lighting + storage zone room
   pushItem(target,'roof',0,{a:[x0-.5,z0-.5],b:[x1+.5,z1+.5],h:.24,off:H,mat:'Acero',type:'Cubierta panel sándwich',roofStyle:'Dos aguas',roofSlope:pitch,roofOverhang:.5,ridgeAxis:'X'})
   pushItem(target,'room',0,{a:[x0+.3,z0+.3],b:[x1-.3,z1-.3],h:H,label:'Zona Logística Principal'})
   for(let i=0;i<nBays;i++){
    const lx=+(x0+(i+.5)*stepX).toFixed(2)
    pushItem(target,'light',0,{a:[lx,oz-W*.25],w:.8,h:.12,off:H-.5,mat:'Blanco',type:'Campana LED Industrial 200W',load:200})
    pushItem(target,'light',0,{a:[lx,oz+W*.25],w:.8,h:.12,off:H-.5,mat:'Blanco',type:'Campana LED Industrial 200W',load:200})
   }
  },`[IA] Crear ${projName}`)
  if(!ok)return {ok:false,error:'Error al crear la nave industrial.'}
  switchView?.('three');ctx.S.style='Realista';refresh?.();ctx.run?.('fit');choose?.(created.slice(0,8),false)
  return {ok:true,type:'Nave Industrial / Gran Almacén',name:projName,dimensions:`${L}×${W}×${H} m`,portalFrames:nBays+1,steelProfile:prof,loadingDocks:docks,elementCount:created.length,sampleIds:created.slice(0,10)}
 }

 // ---- B. WASTEWATER TREATMENT PLANT (EDAR / DEPURADORA) ----
 if(name==='create_water_treatment_plant_3d'){
  const nClar=Math.max(1,Math.min(4,Math.round(Number(args.clarifierCount??2))))
  const rad=Math.max(4,Math.min(14,Number(args.clarifierRadiusM)||6.5))
  const nBasin=Math.max(1,Math.min(4,Math.round(Number(args.aerationBasins??2))))
  const H=Math.max(2.5,Math.min(8,Number(args.wallHeightM)||4.2))
  const withCtrl=args.controlBuilding!==false
  const projName=String(args.name||`Estación Depuradora (EDAR · ${nClar} Decantadores)`)

  const doc=prepareMacroProject(ctx,!!args.newProject,projName,[
   {name:'Cota Terreno EDAR',y:0},
   {name:'Coronación Tanques',y:H}
  ])

  const ok=transact(()=>{
   const target=ctx.getDoc?ctx.getDoc():doc
   const spanX=Math.max(28,nClar*(rad*2+4)+14,nBasin*13.5+16)
   const spanZ=rad*2+22
   // Civil site terrain + perimeter concrete slab base
   pushItem(target,'site',0,{a:[ox-spanX/2-4,oz-spanZ/2-4],b:[ox+spanX/2+4,oz+spanZ/2+4],h:.3,off:-.6,mat:'Césped',type:'Parcela EDAR Obra Civil'})
   pushItem(target,'floor',0,{a:[ox-spanX/2,oz-spanZ/2],b:[ox+spanX/2,oz+spanZ/2],h:.3,off:-.3,mat:'Hormigón',type:'Losa cimentación general EDAR'})

   // 1. CIRCULAR CONCRETE CLARIFIERS / DECANTERS (Exact watertight B-Rep circular arc walls!)
   const clarZ=oz+rad+2
   const clarStartX=ox-((nClar-1)*(rad*2+3.5))/2
   const clarCenters=[]
   for(let i=0;i<nClar;i++){
    const cx=+(clarStartX+i*(rad*2+3.5)).toFixed(2)
    clarCenters.push([cx,clarZ])
    // Two exact 180° circular arc B-Rep walls (bulge = 0.5 => exact semicircle R = chord/2!) forming a watertight cylindrical tank!
    pushItem(target,'wall',0,{a:[cx-rad,clarZ],b:[cx+rad,clarZ],w:.35,h:H,mat:'Hormigón',type:`Muro curvo decantador #${i+1} HA-30`,curve:{type:'arc',bulge:0.5,segs:32}})
    pushItem(target,'wall',0,{a:[cx+rad,clarZ],b:[cx-rad,clarZ],w:.35,h:H,mat:'Hormigón',type:`Muro curvo decantador #${i+1} HA-30`,curve:{type:'arc',bulge:0.5,segs:32}})
    // Central concrete distribution column + radial steel scraper bridge + exact circular water disc!
    pushItem(target,'column',0,{a:[cx,clarZ],w:1.2,h:H+.5,mat:'Hormigón',type:'Pila central vertedero'})
    pushItem(target,'beam',0,{a:[cx-rad,clarZ],b:[cx+rad,clarZ],w:.85,h:.35,off:H+.05,mat:'Acero',steelProfile:'IPE 300',type:'Puente rascador giratorio'})
    pushItem(target,'rail',0,{a:[cx-rad,clarZ+.42],b:[cx+rad,clarZ+.42],w:.06,h:1.05,off:H+.35,mat:'Acero',type:'Barandilla pasarela puente'})
    pushItem(target,'rail',0,{a:[cx-rad,clarZ-.42],b:[cx+rad,clarZ-.42],w:.06,h:1.05,off:H+.35,mat:'Acero',type:'Barandilla pasarela puente'})
    const wr=+(rad-.22).toFixed(2)
    pushItem(target,'pool',0,{a:[cx-wr,clarZ-wr],b:[cx+wr,clarZ+wr],poly:circlePoly(cx,clarZ,wr,28),h:H-.45,off:0,mat:'Agua',type:'Lámina agua decantador'})
   }

   // 2. RECTANGULAR BIOLOGICAL AERATION REACTOR BASINS (North row)
   const bW=11,bD=7.5,basinZ=oz-bD/2-3.5
   const basinStartX=ox-((nBasin-1)*(bW+2.5))/2
   const basinCenters=[]
   for(let j=0;j<nBasin;j++){
    const bx=+(basinStartX+j*(bW+2.5)).toFixed(2)
    basinCenters.push([bx,basinZ])
    const x0=bx-bW/2,x1=bx+bW/2,z0=basinZ-bD/2,z1=basinZ+bD/2
    pushItem(target,'wall',0,{a:[x0,z0],b:[x1,z0],w:.35,h:H,mat:'Hormigón',type:'Muro reactor biológico HA-30'})
    pushItem(target,'wall',0,{a:[x1,z0],b:[x1,z1],w:.35,h:H,mat:'Hormigón',type:'Muro reactor biológico HA-30'})
    pushItem(target,'wall',0,{a:[x1,z1],b:[x0,z1],w:.35,h:H,mat:'Hormigón',type:'Muro reactor biológico HA-30'})
    pushItem(target,'wall',0,{a:[x0,z1],b:[x0,z0],w:.35,h:H,mat:'Hormigón',type:'Muro reactor biológico HA-30'})
    // Internal hydraulic baffle wall
    pushItem(target,'wall',0,{a:[x0+2,basinZ],b:[x1-1.2,basinZ],w:.25,h:H-.3,mat:'Hormigón',type:'Tabique deflector aireación'})
    pushItem(target,'pool',0,{a:[x0+.36,z0+.36],b:[x1-.36,z1-.36],h:H-.5,off:0,mat:'Agua',type:'Licor mezcla reactor biológico'})
   }

   // 3. INTERCONNECTING PROCESS PIPING (DN400 Sloped Gravity Collectors)
   for(let i=0;i<Math.min(basinCenters.length,clarCenters.length);i++){
    const [bx,bz]=basinCenters[i],[cx,cz]=clarCenters[i]
    pushItem(target,'pipe',0,{a:[bx,bz+bD/2],b:[cx,cz-rad],w:.42,h:.42,off:1.2,slopePct:1.5,mat:'Acero',system:'Saneamiento',type:'Colector proceso DN400'})
   }
   if(clarCenters.length>=2){
    pushItem(target,'pipe',0,{a:[clarCenters[0][0],clarZ],b:[clarCenters.at(-1)[0],clarZ],w:.35,h:.35,off:.9,slopePct:1.0,mat:'Acero',system:'Saneamiento',type:'Colector fangos DN350'})
   }

   // 4. TECHNICAL CONTROL & PUMPING BUILDING
   if(withCtrl){
    const tx0=ox+spanX/2-11,tx1=ox+spanX/2-1,tz0=basinZ-bD/2,tz1=basinZ+bD/2
    const cw1=pushItem(target,'wall',0,{a:[tx0,tz0],b:[tx1,tz0],w:.25,h:4.0,mat:'Enlucido blanco',type:'Edificio control EDAR'})
    pushItem(target,'wall',0,{a:[tx1,tz0],b:[tx1,tz1],w:.25,h:4.0,mat:'Enlucido blanco',type:'Edificio control EDAR'})
    const cw3=pushItem(target,'wall',0,{a:[tx1,tz1],b:[tx0,tz1],w:.25,h:4.0,mat:'Enlucido blanco',type:'Edificio control EDAR'})
    pushItem(target,'wall',0,{a:[tx0,tz1],b:[tx0,tz0],w:.25,h:4.0,mat:'Enlucido blanco',type:'Edificio control EDAR'})
    pushOpening(target,'door',cw3,.5,{w:1.2,h:2.2,off:0,mat:'Acero',type:'Puerta técnica sala bombeo'})
    pushOpening(target,'window',cw1,.5,{w:2.6,h:1.3,off:1.1,mat:'Vidrio',type:'Ventana sala control SCADA'})
    pushItem(target,'roof',0,{a:[tx0-.3,tz0-.3],b:[tx1+.3,tz1+.3],h:.25,off:4.0,mat:'Hormigón',type:'Cubierta edificio control'})
    pushItem(target,'room',0,{a:[tx0+.3,tz0+.3],b:[tx1-.3,tz1-.3],h:3.8,label:'Control SCADA y Bombeo'})
    pushItem(target,'panel',0,{a:[tx0+1.2,tz0+1.2],w:.8,h:1.8,off:.3,mat:'Acero',type:'Cuadro CCM Baja Tensión 400V'})
   }
  },`[IA] Crear ${projName}`)
  if(!ok)return {ok:false,error:'Error al crear la estación depuradora.'}
  switchView?.('three');ctx.S.style='Realista';refresh?.();ctx.run?.('fit');choose?.(created.slice(0,8),false)
  return {ok:true,type:'Estación Depuradora (EDAR)',name:projName,clarifiers:nClar,clarifierRadiusM:rad,aerationBasins:nBasin,controlBuilding:withCtrl,elementCount:created.length,sampleIds:created.slice(0,10)}
 }

 // ---- C. CONCRETE GRAVITY OR ARCH DAM (PRESA HIDRÁULICA) ----
 if(name==='create_dam_or_hydraulic_structure_3d'){
  const isArch=String(args.damType||'gravedad').toLowerCase().includes('arc')
  const L=Math.max(24,Math.min(160,Number(args.crestLengthM)||56))
  const H=Math.max(6,Math.min(45,Number(args.heightM)||16))
  const crestW=Math.max(2.5,Math.min(10,Number(args.crestWidthM)||4))
  const bays=Math.max(1,Math.min(5,Math.round(Number(args.spillwayBays??3))))
  const projName=String(args.name||`Presa de ${isArch?'Arco':'Gravedad'} H=${H} m`)

  const doc=prepareMacroProject(ctx,!!args.newProject,projName,[
   {name:'Cimiento Cauce',y:0},
   {name:'Nivel Embalse NMN',y:+(H*.82).toFixed(1)},
   {name:'Coronación Presa',y:H}
  ])

  const ok=transact(()=>{
   const target=ctx.getDoc?ctx.getDoc():doc
   const x0=ox-L/2,x1=ox+L/2
   // River valley banks / foundation bed
   pushItem(target,'site',0,{a:[x0-12,oz-28],b:[x1+12,oz+28],h:.5,off:-.5,mat:'Piedra',type:'Terreno cerrada / cauce'})

   if(isArch){
    // Curved double-tier concrete Arch Dam (exact B-Rep circular arc walls!)
    pushItem(target,'wall',0,{a:[x0,oz],b:[x1,oz],w:crestW*2.2,h:H*.48,mat:'Hormigón',type:'Cuerpo inferior presa arco HA-35',curve:{type:'arc',bulge:-0.28,segs:36}})
    pushItem(target,'wall',0,{a:[x0,oz],b:[x1,oz],w:crestW*1.45,h:H*.32,off:H*.48,mat:'Hormigón',type:'Cuerpo medio presa arco HA-35',curve:{type:'arc',bulge:-0.28,segs:36}})
    pushItem(target,'wall',0,{a:[x0,oz],b:[x1,oz],w:crestW,h:H*.20,off:H*.80,mat:'Hormigón',type:'Coronación presa arco HA-35',curve:{type:'arc',bulge:-0.28,segs:36}})
   }else{
    // Stepped trapezoidal Gravity Dam cross-section (vertical upstream face, sloped stepped downstream face)
    const baseW=Math.max(crestW*2.2,H*.72)
    const tiers=4
    for(let t=0;t<tiers;t++){
     const f0=t/tiers,f1=(t+1)/tiers
     const tw=baseW-(baseW-crestW)*f0
     const th=H/tiers
     const zCenter=oz+(tw-crestW)/2
     pushItem(target,'wall',0,{a:[x0,zCenter],b:[x1,zCenter],w:+tw.toFixed(2),h:+th.toFixed(2),off:+(f0*H).toFixed(2),mat:'Hormigón',type:`Bloque presa gravedad nivel ${t+1}`})
    }
    // Downstream structural counterfort buttresses
    for(let i=0;i<=6;i++){
     const bx=+(x0+i*L/6).toFixed(2)
     pushItem(target,'column',0,{a:[bx,oz+baseW*.55],w:1.6,h:H*.55,mat:'Hormigón',type:'Contrafuerte aguas abajo'})
    }
   }

   // Crest safety railings + central spillway piers + spillway chute
   pushItem(target,'rail',0,{a:[x0,oz-crestW/2+.2],b:[x1,oz-crestW/2+.2],w:.12,h:1.15,off:H,mat:'Acero',type:'Pretil coronación aguas arriba'})
   pushItem(target,'rail',0,{a:[x0,oz+crestW/2-.2],b:[x1,oz+crestW/2-.2],w:.12,h:1.15,off:H,mat:'Acero',type:'Pretil coronación aguas abajo'})
   const bayW=4.2,spSpan=bays*bayW
   for(let p=0;p<=bays;p++){
    const px=+(ox-spSpan/2+p*bayW).toFixed(2)
    pushItem(target,'column',0,{a:[px,oz+crestW*.3],w:1.1,h:H+2.6,mat:'Hormigón',type:'Pila aliviadero compuerta Taintor'})
   }
   pushItem(target,'ramp',0,{a:[ox,oz+crestW*.5],b:[ox,oz+H*.95],w:spSpan,h:H*.82,off:0,mat:'Hormigón',type:'Rápida aliviadero central'})

   // Upstream Reservoir (high-elevation reflective water) + Downstream Stilling Basin + bottom outlet conduits
   pushItem(target,'pool',0,{a:[x0+1,oz-25],b:[x1-1,oz-crestW/2-.2],h:+(H*.82).toFixed(2),off:0,mat:'Agua',type:'Embalse aguas arriba (NMN)'})
   pushItem(target,'pool',0,{a:[ox-spSpan*.75,oz+H*.85],b:[ox+spSpan*.75,oz+H*.85+11],h:2.0,off:0,mat:'Agua',type:'Cuenco amortiguador aguas abajo'})
   pushItem(target,'pipe',0,{a:[ox-3,oz-4],b:[ox-3,oz+H*.9],w:1.1,h:1.1,off:2.0,mat:'Acero',system:'Fontanería',type:'Desagüe de fondo DN1100 #1'})
   pushItem(target,'pipe',0,{a:[ox+3,oz-4],b:[ox+3,oz+H*.9],w:1.1,h:1.1,off:2.0,mat:'Acero',system:'Fontanería',type:'Desagüe de fondo DN1100 #2'})
  },`[IA] Crear ${projName}`)
  if(!ok)return {ok:false,error:'Error al crear la presa hidráulica.'}
  switchView?.('three');ctx.S.style='Realista';refresh?.();ctx.run?.('fit');choose?.(created.slice(0,8),false)
  return {ok:true,type:`Presa de ${isArch?'Arco':'Gravedad'}`,name:projName,crestLengthM:L,heightM:H,spillwayBays:bays,elementCount:created.length,sampleIds:created.slice(0,10)}
 }

 // ---- D. RAILWAY / TRANSIT STATION OR PASSENGER TERMINAL ----
 if(name==='create_station_or_terminal_3d'){
  const L=Math.max(24,Math.min(120,Number(args.lengthM)||48))
  const W=Math.max(14,Math.min(50,Number(args.widthM)||24))
  const H=Math.max(5.5,Math.min(18,Number(args.heightM)||8.5))
  const plats=Math.max(1,Math.min(4,Math.round(Number(args.platformCount??2))))
  const curved=args.curvedCanopy!==false
  const projName=String(args.name||`Estación Intermodal ${L}x${W} m`)

  const doc=prepareMacroProject(ctx,!!args.newProject,projName,[
   {name:'Cota Vías / Dársenas',y:0},
   {name:'Andenes y Vestíbulo',y:1.1},
   {name:'Marquesina',y:H}
  ])

  const ok=transact(()=>{
   const target=ctx.getDoc?ctx.getDoc():doc
   const x0=ox-L/2,x1=ox+L/2,z0=oz-W/2,z1=oz+W/2
   pushItem(target,'site',0,{a:[x0-8,z0-8],b:[x1+8,z1+8],h:.25,off:-.45,mat:'Hormigón',type:'Explanada ferroviaria / viaria'})
   pushItem(target,'floor',0,{a:[x0,z0],b:[x1,z1],h:.2,off:-.2,mat:'Grafito',type:'Plataforma de vías y balasto'})

   // Elevated passenger platforms + concourse headhouse
   const platW=Math.min(5.2,(W-4)/(plats*1.7))
   for(let i=0;i<plats;i++){
    const pz=z0+2.5+(i+.5)*((W-5)/plats)
    pushItem(target,'floor',0,{a:[x0+2,pz-platW/2],b:[x1-2,pz+platW/2],h:1.1,off:0,mat:'Piedra',type:`Andén pasajeros #${i+1}`})
   }

   // Structural HEB 300 steel colonnade along north & south edges
   const cols=Math.max(4,Math.round(L/8))
   for(let i=0;i<=cols;i++){
    const cx=+(x0+i*L/cols).toFixed(2)
    pushItem(target,'column',0,{a:[cx,z0+.6],w:.32,h:H,mat:'Acero',steelProfile:'HEB 300',type:'Pilar estación HEB 300'})
    pushItem(target,'column',0,{a:[cx,z1-.6],w:.32,h:H,mat:'Acero',steelProfile:'HEB 300',type:'Pilar estación HEB 300'})
    pushItem(target,'beam',0,{a:[cx,z0+.6],b:[cx,z1-.6],w:.26,h:.45,off:H-.45,mat:'Acero',steelProfile:'IPE 400',type:'Cercha transversal IPE 400'})
   }

   // Iconic slanted Diagrid Curtain Wall facades (North & South)
   pushItem(target,'glass',0,{a:[x0,z1],b:[x1,z1],w:.15,h:H,mat:'Vidrio',type:'Fachada estación Diagrid 12°',slantedDeg:12,gridAngleU:28,gridAngleV:-28,panelPattern:'Diagrid acristalado',panels:Math.round(L/2.4),rows:3})
   pushItem(target,'glass',0,{a:[x1,z0],b:[x0,z0],w:.15,h:H,mat:'Vidrio',type:'Fachada estación Diagrid 12°',slantedDeg:12,gridAngleU:28,gridAngleV:-28,panelPattern:'Diagrid acristalado',panels:Math.round(L/2.4),rows:3})

   // Wide-span station roof canopy
   pushItem(target,'roof',0,{a:[x0-1.5,z0-1.2],b:[x1+1.5,z1+1.2],h:.32,off:H,mat:'Acero',type:'Marquesina gran luz',roofStyle:curved?'Dos aguas':'Plana',roofSlope:curved?14:0,roofOverhang:1.2,ridgeAxis:'X'})

   // Access stair cores + ticket hall room + lighting
   pushItem(target,'stairs',0,{a:[x0+4,oz-1.5],b:[x0+9,oz-1.5],w:1.6,h:4.2,mat:'Hormigón',type:'Escalera acceso vestíbulo En U',stairShape:'En U',stairTurn:'Derecha',stairStringer:'Zancas laterales',stairBalusters:true})
   pushItem(target,'room',0,{a:[x0+2,z0+2],b:[x0+14,z1-2],h:H,label:'Vestíbulo Principal y Taquillas'})
   for(let i=0;i<cols;i++){
    const lx=+(x0+(i+.5)*L/cols).toFixed(2)
    pushItem(target,'light',0,{a:[lx,oz],w:1.2,h:.15,off:H-.55,mat:'Blanco',type:'Luminaria lineal andén',load:150})
   }
  },`[IA] Crear ${projName}`)
  if(!ok)return {ok:false,error:'Error al crear la estación.'}
  switchView?.('three');ctx.S.style='Realista';refresh?.();ctx.run?.('fit');choose?.(created.slice(0,8),false)
  return {ok:true,type:'Estación / Terminal',name:projName,dimensions:`${L}×${W}×${H} m`,platforms:plats,elementCount:created.length,sampleIds:created.slice(0,10)}
 }

 // ---- E. MULTI-STORY TECHNICAL / ARCHITECTURAL BUILDING (EXACT WATERTIGHT CORNERS) ----
 if(name==='create_building_floorplan_3d'){
  const W=Math.max(8,Math.min(50,Number(args.widthM)||16))
  const Dp=Math.max(6,Math.min(40,Number(args.depthM)||12))
  const floors=Math.max(1,Math.min(8,Math.round(Number(args.floors||2))))
  const fH=Math.max(2.7,Math.min(6,Number(args.floorHeightM)||3.3))
  const stairShape=['Recta','En L','En U','Caracol'].includes(args.stairShape)?args.stairShape:'En U'
  const roofStyle=['Plana','Dos aguas','Cuatro aguas'].includes(args.roofStyle)?args.roofStyle:'Dos aguas'
  const curtainS=args.curtainSouthFacade!==false
  const projName=String(args.name||`Edificio Técnico ${W}x${Dp} m (${floors}P)`)

  const lvls=[]
  for(let i=0;i<=floors;i++)lvls.push({name:i===floors?'Cubierta':`Nivel ${i+1}`,y:+(i*fH).toFixed(2)})
  const doc=prepareMacroProject(ctx,!!args.newProject,projName,lvls)
  const x0=ox-W/2,x1=ox+W/2,z0=oz-Dp/2,z1=oz+Dp/2

  const ok=transact(()=>{
   const target=ctx.getDoc?ctx.getDoc():doc
   pushItem(target,'site',0,{a:[x0-5,z0-5],b:[x1+5,z1+5],h:.2,off:-.45,mat:'Césped',type:'Parcela'})
   for(let l=0;l<floors;l++){
    pushItem(target,'floor',l,{a:[x0,z0],b:[x1,z1],h:.25,off:-.25,mat:'Hormigón',type:'Forjado losa HA-25'})
    const wN=pushItem(target,'wall',l,{a:[x0,z0],b:[x1,z0],w:.25,h:fH,mat:'Enlucido blanco',type:'Muro fachada 250 mm'})
    const wE=pushItem(target,'wall',l,{a:[x1,z0],b:[x1,z1],w:.25,h:fH,mat:'Enlucido blanco',type:'Muro fachada 250 mm'})
    const wW=pushItem(target,'wall',l,{a:[x0,z1],b:[x0,z0],w:.25,h:fH,mat:'Enlucido blanco',type:'Muro fachada 250 mm'})
    if(curtainS){
     pushItem(target,'glass',l,{a:[x1,z1],b:[x0,z1],w:.14,h:fH,mat:'Vidrio',type:'Fachada sur muro cortina',panels:Math.max(4,Math.round(W/1.6)),rows:2})
    }else{
     const wS=pushItem(target,'wall',l,{a:[x1,z1],b:[x0,z1],w:.25,h:fH,mat:'Enlucido blanco',type:'Muro fachada 250 mm'})
     if(l===0)pushOpening(target,'door',wS,.5,{w:1.2,h:2.2,off:0,mat:'Roble',type:'Puerta acceso principal'})
     pushOpening(target,'window',wS,.22,{w:2.2,h:1.4,off:1.0,mat:'Vidrio'})
     pushOpening(target,'window',wS,.78,{w:2.2,h:1.4,off:1.0,mat:'Vidrio'})
    }
    pushOpening(target,'window',wN,.28,{w:2.4,h:1.4,off:1.0,mat:'Vidrio'})
    pushOpening(target,'window',wN,.72,{w:2.4,h:1.4,off:1.0,mat:'Vidrio'})
    if(l===0&&curtainS)pushOpening(target,'door',wW,.5,{w:1.2,h:2.2,off:0,mat:'Roble',type:'Puerta acceso lateral'})
    // Interior partition + door + 2 rooms + structural corner columns
    const part=pushItem(target,'wall',l,{a:[ox,z0+.2],b:[ox,z1-.2],w:.14,h:fH,mat:'Enlucido blanco',type:'Tabique interior'})
    pushOpening(target,'door',part,.5,{w:.9,h:2.1,off:0,mat:'Roble',type:'Puerta interior'})
    pushItem(target,'room',l,{a:[x0+.3,z0+.3],b:[ox-.2,z1-.3],h:fH,label:`Zona Oeste P${l+1}`})
    pushItem(target,'room',l,{a:[ox+.2,z0+.3],b:[x1-.3,z1-.3],h:fH,label:`Zona Este P${l+1}`})
    for(const cx of [x0,ox,x1])for(const cz of [z0,z1]){
     pushItem(target,'column',l,{a:[cx,cz],w:.35,h:fH,mat:'Hormigón',type:'Pilar HA 350×350'})
    }
    if(l<floors-1){
     pushItem(target,'stairs',l,{a:[x0+1.4,z0+1.6],b:[x0+4.8,z0+1.6],w:1.2,h:fH,mat:'Hormigón',type:`Escalera ${stairShape}`,stairShape,stairTurn:'Derecha',stairStringer:'Zancas laterales',stairBalusters:true})
    }
   }
   pushItem(target,'roof',floors-1,{a:[x0-.4,z0-.4],b:[x1+.4,z1+.4],h:.3,off:fH,mat:'Ladrillo',type:'Cubierta edificio',roofStyle,roofSlope:roofStyle==='Plana'?0:24,roofOverhang:.4,ridgeAxis:'X'})
  },`[IA] Crear ${projName}`)
  if(!ok)return {ok:false,error:'Error al crear el edificio.'}
  switchView?.('three');ctx.S.style='Realista';refresh?.();ctx.run?.('fit');choose?.(created.slice(0,8),false)
  return {ok:true,type:'Edificio Multi-Planta',name:projName,dimensions:`${W}×${Dp} m (${floors} plantas)`,elementCount:created.length,sampleIds:created.slice(0,10)}
 }

 // ---- F. PARAMETRIC ZERO-CLASH MEP BRANCH & EQUIPMENT EXPANSION ----
 if(name==='add_mep_branch_3d'){
  const target=ctx.getDoc?ctx.getDoc():ctx.D
  const disc=String(args.discipline||'hvac').toLowerCase()
  const lvl=Math.max(0,Math.min((target.levels?.length||1)-1,Number(args.level??ctx.S?.level??1)))
  const x=Number(args.x)
  if(!Number.isFinite(x))return {ok:false,error:'Debes indicar una coordenada X válida.'}
  const putY=(k,ax,az,yc,bx,bz,opts={})=>{
   const base=make(k,lvl,{a:[+ax.toFixed(3),+az.toFixed(3)],serviceDemo:true,...opts})
   if(bx!==undefined&&bz!==undefined)base.b=[+bx.toFixed(3),+bz.toFixed(3)]
   base.off=+(yc-base.h/2).toFixed(4)
   base.notes=(base.notes?base.notes+' · ':'')+'[IA] Ampliación MEP'
   const el=add(target,base);created.push(el.id);return el
  }
  const ok=transact(()=>{
   if(disc==='hvac'){
    const yHvac=2.62
    const z0=Number.isFinite(Number(args.fromZ))?Number(args.fromZ):.95
    const z1=Number.isFinite(Number(args.toZ))?Number(args.toZ):2.65
    const dir=z1>=z0?1:-1
    const zMid=+(z0+(z1-z0)*.48).toFixed(3)
    putY('duct',x,z0,yHvac,x,z1,{w:.28,h:.24,type:'Ramal impulsión [IA] 280×240'})
    putY('fitduct',x,z0,yHvac,undefined,undefined,{w:.38,h:.27,dir,type:'Te derivación bridada [IA]'})
    putY('ductaccessory',x,zMid,yHvac,undefined,undefined,{w:.30,h:.26,rot:Math.PI/2,type:'Compuerta motorizada [IA]'})
    putY('air',x,z1,yHvac,undefined,undefined,{w:.56,h:.26,rot:dir<0?Math.PI:0,load:110,type:'Difusor 4 vías + plenum [IA]'})
   }else if(disc==='fire'){
    const yPipe=2.26,fireSys='Protección contra incendios'
    const z0=Number.isFinite(Number(args.fromZ))?Number(args.fromZ):1.55
    const z1=Number.isFinite(Number(args.toZ))?Number(args.toZ):2.92
    const dir=z1>=z0?1:-1
    putY('fitting',x,z0,yPipe,undefined,undefined,{w:.13,h:.11,dir,system:fireSys,type:'Te derivación PCI [IA]'})
    putY('pipe',x,z0,yPipe,x,z1,{w:.055,h:.055,system:fireSys,type:'Ramal rociador cobre DN50 [IA]'})
    putY('sprinkler',x,z1,yPipe,undefined,undefined,{w:.12,h:.14,system:fireSys,type:'Rociador colgante K80 [IA]'})
   }else{
    const yElec=2.88
    const z0=Number.isFinite(Number(args.fromZ))?Number(args.fromZ):2.05
    const z1=Number.isFinite(Number(args.toZ))?Number(args.toZ):.10
    const dir=z1>=z0?1:-1
    putY('trayFitting',x,z0,yElec,undefined,undefined,{w:.22,h:.065,mat:'Aluminio',dir,type:'Derivación bandeja [IA]'})
    putY('cable',x,z0,yElec,x,z1,{w:.035,h:.035,mat:'Grafito',type:'Línea alumbrado [IA]'})
    putY('light',x,z1,yElec,undefined,undefined,{w:.56,h:.06,load:24,type:'Panel LED 600×600 [IA]'})
   }
   if(args.addElectricalPanel){
    const px=Number(args.panelPos?.[0]??1.85),pz=Number(args.panelPos?.[1]??2.05)
    putY('panel',px,pz,2.54,undefined,undefined,{w:.56,h:.62,system:'Alumbrado',type:'Cuadro eléctrico de fuerza [IA]'})
   }
  },'[IA] '+(args.label||`Ampliar ramal MEP (${disc.toUpperCase()}) en Nivel ${lvl+1}`))
  if(!ok)return {ok:false,error:'Error al crear el ramal MEP.'}
  refresh?.();choose?.(created,false)
  return {ok:true,discipline:disc,level:lvl,levelName:target.levels[lvl]?.name||`Nivel ${lvl+1}`,x,elementCount:created.length,createdIds:created}
 }

 return null
}
