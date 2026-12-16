import {panelName,panelCircuits,circuitFor,circuitTotals} from './circuits.js'
import {reinforcement} from './reinforcement.js'
import categories from '../metadata/BuiltInCategory.json' with {type:'json'}
import parameters from '../metadata/BuiltInParameter.json' with {type:'json'}
import {kinds,get,len,height,annotation} from './model.js'
import {domain,network,connections} from './services.js'
import {layered,netArea} from './layers.js'
import {getElementBRepMeta} from './brep-kernel.js'
import {layerJoinMetadata,effectivePriority,isCoreLayer} from './layer-joins.js'
import {solve as familyDims} from './formulas.js'
import {solveFamilyConstraints,expandNestedFamilies} from './family-solver.js'
import {esc,num} from './plan.js'
import {projectData} from './delivery.js'
const categoryNames={
 wall:'Walls',glass:'Walls',sweep:'Cornices',revealWall:'Reveals',part:'Parts',
 door:'Doors',window:'Windows',slab:'Floors',floor:'Floors',slabEdge:'EdgeSlab',ceiling:'Ceilings',
 roof:'Roofs',roofExtrude:'Roofs',soffit:'RoofSoffit',fascia:'Fascia',gutter:'Gutter',
 column:'Columns',beam:'StructuralFraming',brace:'StructuralFraming',truss:'StructuralTruss',
 footing:'StructuralFoundation',basewall:'StructuralFoundation',
 stairs:'Stairs',ramp:'Ramps',rail:'StairsRailing',shaft:'ShaftOpening',opening:'WallOpening',byface:'FloorOpening',dormer:'RoofOpening',
 tree:'Planting',plant:'Planting',table:'Furniture',sofa:'Furniture',site:'Toposolid',subdivide:'ToposolidSplit',parking:'Parking',propertyLine:'SiteProperty',
 mass:'Mass',pool:'GenericModel',compound:'GenericModel',decal:'GenericModel',cloud:'PointClouds',scope:'VolumeOfInterest',
 pipe:'PipeCurves',duct:'DuctCurves',fitduct:'DuctFitting',fitting:'PipeFitting',pipeaccessory:'PipeAccessory',ductaccessory:'DuctAccessory',flex:'FlexDuctCurves',flexPipe:'FlexPipeCurves',placeholder:'PlaceHolderDucts',pipePlace:'PlaceHolderPipes',machine:'MechanicalEquipment',air:'DuctTerminal',fabrication:'FabricationDuctwork',light:'LightingFixtures',sprinkler:'Sprinklers',device:'ElectricalFixtures',panel:'ElectricalEquipment',plumbing:'PlumbingFixtures',sanitary:'PlumbingFixtures',riser:'DuctCurves',cable:'Cable',tray:'CableTray',trayFitting:'CableTrayFitting',conduit:'Conduit',conduitFitting:'ConduitFitting',
 joint:'StructConnections',bolts:'StructConnectionBolts',anchor:'StructConnectionAnchors',holes:'StructConnectionHoles',shear:'StructConnectionShearStuds',weld:'StructConnectionWelds',steelCut:'StructConnectionModifiers',plate:'StructConnectionPlates',
 rebar:'Rebar',rebarPath:'PathRein',rebarMorph:'Rebar',mesh:'FabricAreas',meshSheet:'FabricReinforcement',preMount:'StructConnections',
 member:'AnalyticalMember',anaPanel:'AnalyticalPanel',anaLink:'AnalyticalRigidLinks',boundary:'BoundaryConditions',loads:'StructuralLoads',pathTravel:'PathOfTravelLines',
 dim:'Dimensions',angular:'Dimensions',radial:'Dimensions',diameter:'Dimensions',arc:'Dimensions',spot:'SpotElevations',coordinate:'SpotCoordinates',slope:'SpotSlopes',
 room:'Rooms',text:'TextNotes',line:'Lines',detail:'DetailComponents',region:'DetailComponents',revision:'RevisionClouds',insulation:'InsulationLines',
 refTag:'ReferenceViewer',tread:'StairsTriserNumbers',keynote:'KeynoteTags',legend:'ColorFillLegends',symbol:'GenericAnnotation',span:'SpanDirectionSymbol',beamAnno:'StructuralFramingTags',stairPath:'StairsPaths',siteLabel:'ContourLabels',matchline:'Matchline',callout:'Callouts',rasterRef:'RasterImages',dwfMarkup:'DWFMarkup',
 grid:'Grids',ref:'ReferencePlanes'
}
export function categoryOf(e){
 const system=e.k==='room'&&e.type==='Espacio'?'MEPSpaces':e.k==='room'&&e.type==='Área'?'Areas':e.k==='column'&&e.mat==='Acero'?'StructuralColumns':categoryNames[e.k]
 const key='OST_'+system
 if(Object.hasOwn(categories,key))return {key,id:categories[key]}
 return {key:e.ifcClass||kinds[e.k][0],id:null}
}
const unit=n=>Math.round(n*1e6)/1e6
export const globalId=(d,e)=>e.globalId||'0'+d.ifcKey.slice(0,12)+e.id.toString(32).padStart(9,'0')
export function elementInfo(d,e,graph){
 const cat=categoryOf(e),fields=[]
 const put=(name,value,api,unit='')=>{if(value==null||value==='')return;fields.push({name,value,unit,api:api||'',id:parameters[api]??null})}
 const mode=kinds[e.k][2]
 put('Categoría',kinds[e.k][0],'ELEM_CATEGORY_PARAM')
 put('Familia',kinds[e.k][1],'ELEM_FAMILY_PARAM')
 put('Tipo',e.type,'ELEM_TYPE_PARAM')
 put('ID GABI',e.id);put('Identificador IFC',globalId(d,e));put('Clase IFC',e.ifcClass)
 if(d.coords||e.classification||e.occt){
  const meta=projectData(d,e)
  put('CRS',meta.location.epsg);put('Este',meta.location.east,null,'m');put('Norte',meta.location.north,null,'m');put('Elevación',meta.location.z,null,'m')
  for(const [name,value] of Object.entries(meta.classes))put(name,value)
  if(e.occt){put('Motor de perfil','Open CASCADE');put('Volumen bruto',unit(e.occt.gross),null,'m³')}
 }
 if(e.cloudOrigin){put('Origen XYZ',e.cloudOrigin.join(', '));put('Puntos de origen',e.cloudCount);put('Puntos en vista',e.cloudPts?.length)}
 put('Marca',e.mark,'ALL_MODEL_MARK')
 put('Comentarios',e.notes,'ALL_MODEL_INSTANCE_COMMENTS')
 put('Grupo',e.groupName)
 put('Montaje',e.assemblyName,'ASSEMBLY_NAME')
 put('Subproyecto',e.workset,'ELEM_PARTITION_PARAM')
 put('Opción de diseño',e.designOption,'DESIGN_OPTION_ID')
 if(e.wallHost)put('Muro anfitrión (2027)',e.wallHost)
 if(e.precast)put('Peso prefabricado',e.precast.weight,null,'kg')
 if(e.steel){put('Acero · Grado',e.steel.grade);put('Acero · Tornillos',e.steel.bolts);if(e.steel.stiffeners)put('Rigidizadores (2027.3)','Sí')}
 if(e.earthwork){put('Desmonte',unit(e.earthwork.cut),'SITE_CUT_VOLUME','m³');put('Terraplén',unit(e.earthwork.fill),'SITE_FILL_VOLUME','m³');put('Neto tierras',unit(e.earthwork.net),'SITE_NET_CUT_FILL','m³')}
 if(e.bearing)put('Rumbo lindero',e.bearing)
 if(e.loadCase)put('Caso de carga',e.loadCase,'LOAD_CASE_NAME')
 if(e.fz!=null)put('Fuerza Fz',e.fz,'LOAD_FORCE_FZ','kN')
 if(e.pathDistance!=null)put('Distancia recorrido',unit(e.pathDistance),'PATH_OF_TRAVEL_LENGTH','m')
 if(d.materialMeta?.[e.mat]?.carbon!=null)put('Carbono material (2027)',d.materialMeta[e.mat].carbon,null,'kgCO₂e/m³')
 put('Nivel',d.levels[e.l].name,e.k==='wall'?'WALL_BASE_CONSTRAINT':null)
 put('Fase de creación',d.phases[e.created],'PHASE_CREATED')
 put('Fase de derribo',d.phases[e.demolished],'PHASE_DEMOLISHED')
 put('Nivel superior',d.levels[e.topLevel]?.name,'WALL_HEIGHT_TYPE')
 put('Desfase superior',e.topOffset,'WALL_TOP_OFFSET','m')
 if(e.bars){
 const r=e.bars,s=reinforcement(d,e)
 put('Armadura · Categoría','OST_Rebar')
 put('Recubrimiento',r.cover,null,'mm')
 put('Diámetro de barra',r.diameter,'REBAR_BAR_DIAMETER','mm')
 put('Masa por metro',r.mass,'REBAR_BAR_MASS_PER_UNIT_LENGTH','kg/m')
 put('Regla de diseño',r.layout,'REBAR_ELEM_LAYOUT_RULE')
 if(r.layout==='Separación personalizada')put('Fórmula',r.formula,'REBAR_LAYOUT_FORMULA')
 const steps=[...new Set(s.spacings.map(n=>unit(n*1000)))]
 if(steps.length)put('Separación resultante',steps.join(' / '),steps.length===1?'REBAR_ELEM_BAR_SPACING':null,'mm')
 put('Cantidad de barras',s.count,'REBAR_ELEM_QUANTITY_OF_BARS')
 put('Longitud de barras',unit(s.total),'REBAR_ELEM_TOTAL_LENGTH','m')
 put('Masa total',unit(s.mass),null,'kg')
 }
 put('Anfitrión',e.host)
 put('Etiqueta',e.label)
 if(!annotation(e.k)){
 put('Material',e.mat)
 put('Cota inferior',unit(height(d,e)),null,'m')
 put('Desfase',unit(e.off),e.k==='wall'?'WALL_BASE_OFFSET':e.k==='window'?'INSTANCE_SILL_HEIGHT_PARAM':null,'m')
 put('Altura',unit(e.h),e.k==='wall'?'WALL_USER_HEIGHT_PARAM':e.k==='duct'?'RBS_CURVE_HEIGHT_PARAM':['door','window'].includes(e.k)?'FAMILY_HEIGHT_PARAM':null,'m')
 if(e.w)put(e.k==='pipe'?'Diámetro':'Anchura',unit(e.w),e.k==='wall'?'WALL_ATTR_WIDTH_PARAM':e.k==='pipe'?'RBS_PIPE_DIAMETER_PARAM':e.k==='duct'?'RBS_CURVE_WIDTH_PARAM':['door','window'].includes(e.k)?'FAMILY_WIDTH_PARAM':null,'m')
 }
 if(mode==='line')put('Longitud',unit(len(e)),'CURVE_ELEM_LENGTH','m')
 const brep=getElementBRepMeta(d,e)
 const layerMeta=layerJoinMetadata(d,e)
 if(layered(e.k)){
 const a=netArea(d,e)
 const vol=e.occt?.volume??(brep&&brep.volumeNet>0?brep.volumeNet:a*(e.k==='wall'?e.w:e.h))
 put('Área neta',unit(a),'HOST_AREA_COMPUTED','m²')
 put('Volumen neto',unit(vol),'HOST_VOLUME_COMPUTED','m³')
 for(const [i,l] of (e.layers||[]).entries()){
  const pr=effectivePriority(l),cr=isCoreLayer(l)?'Núcleo':'Envolvente'
  const jStr=(layerMeta?.[i]?.joins||[]).map(j=>`${j.end}:#${j.partnerId}(${j.action})`).join(', ')
  put('Capa '+(i+1)+' · '+l.fn,`${l.mat} · ${unit(l.t*1000)} mm · P${pr} (${cr})${jStr?' · '+jStr:''}`)
 }
 }
 if(brep){
  put('B-Rep · Manifold hermético',brep.manifold?'Sí (cerrado)':'Abierto ('+brep.openBoundaryEdges+' aristas)')
  put('B-Rep · Topología (V / E / F)',`${brep.vertexCount} V · ${brep.edgeCount} E · ${brep.triangleCount} F (χ = ${brep.eulerCharacteristic})`)
  put('B-Rep · Volumen bruto',unit(brep.volumeGross),null,'m³')
  put('B-Rep · Volumen neto exacto',unit(brep.volumeNet),'HOST_VOLUME_COMPUTED','m³')
  if(brep.voidVolume>1e-5)put('B-Rep · Volumen sustraído (CSG/Vacíos)',unit(brep.voidVolume),null,'m³')
  put('B-Rep · Área superficial total',unit(brep.surfaceArea),null,'m²')
  if(brep.lateralArea>1e-4)put('B-Rep · Área lateral',unit(brep.lateralArea),null,'m²')
  put('B-Rep · Centroide XYZ',brep.centroid.join(', '),null,'m')
  put('B-Rep · Caras semánticas',brep.semanticFaces.length+' ('+brep.semanticFaces.slice(0,4).map(f=>`${f.faceId}:${f.role}=${f.area}m²`).join(', ')+')')
  if(brep.booleanHistory?.length)put('B-Rep · Historial booleano CSG',brep.booleanHistory.map(b=>`${b.op}(${b.reason}#${b.toolId}, Δ${b.volumeDelta}m³)`).join(' ; '))
  if(brep.curveMeta)put('B-Rep · Geometría curva',JSON.stringify(brep.curveMeta))
  if(brep.pickableEdges?.length)put('B-Rep · Aristas 3D seleccionables',brep.pickableEdges.map(ed=>ed.label||ed.edgeId).join(' · '))
 }
 if(domain(e.k)){
 put('Sistema',network(e),'RBS_SYSTEM_CLASSIFICATION_PARAM')
 const electric=domain(e.k)==='Electricidad'
 if(e.k==='panel'){
 const list=panelCircuits(d,e.id)
 put('Nombre de cuadro',panelName(e),'RBS_ELEC_PANEL_NAME')
 put('Potencia conectada',list.reduce((v,c)=>v+circuitTotals(d,c).watts,0),'RBS_ELEC_TRUE_LOAD','W')
 put('Circuitos',list.map(c=>c.name).join(' · '))
 }else put('Demanda',e.load,electric?'RBS_ELEC_TRUE_LOAD':null,electric?'W':'l/s')
 const circuit=circuitFor(d,e)
 if(circuit){
 put('Cuadro',panelName(get(d,circuit.panel)),'RBS_ELEC_CIRCUIT_PANEL_PARAM')
 put('Circuito',circuit.name,'RBS_ELEC_CIRCUIT_NAME')
 put('Número',circuit.slot,'RBS_ELEC_CIRCUIT_NUMBER')
 put('Polos',circuit.poles);put('Tensión',circuit.voltage,null,'V')
 }
 const graphData=graph||connections(d)
 put('Conexiones',[...(graphData.edges.get(e.id)||[])].join(', '))
 }
 for(const p of d.parameters||[])if(p.categories.includes(e.k))put(p.name,e.values?.[p.id])
 for(const [key,value] of Object.entries(e.params||{}))put('Fórmula · '+key,value)
 if(e.k==='compound'){
  const sol=solveFamilyConstraints(e.refPlanes,e.constraints,familyDims(e.params,e.lookupTables))
  put('Familia · Solver EQ/Candados',`${sol.converged?'Convergido':'Revisar'} (${sol.constraintsCount} restricciones · ${sol.dof} GDL)`)
  if(e.symbolic2D&&e.symbolic2D!=='Ninguno')put('Familia · Símbolo 2D',e.symbolic2D)
  if(e.typeCatalog?.length)put('Familia · Catálogo de tipos (.txt)',e.typeCatalog.length+' tipos')
  if(e.nested?.length){
   const {sharedItems}=expandNestedFamilies(e,e.lookupTables)
   put('Familia · Anidadas compartidas',`${e.nested.length} definiciones · ${sharedItems.length} ejemplares planificables`)
  }
 }
 for(const [name,v] of Object.entries(e.classification||{}))put(name,v)
 if(e.ifcType){put('Tipo IFC',e.ifcType.name);put('GUID de tipo IFC',e.ifcType.guid)}
 for(const p of [...(e.ifcData||[]),...(e.ifcOverrides||[])])put((p.scope||'Ejemplar')+' · '+p.set+' · '+p.key,p.value)
 return {id:e.id,globalId:globalId(d,e),class:e.k,builtInCategory:cat,fields,brepTopology:brep||null,layerJoins:layerMeta||null,geometry:{start:e.a,end:e.b,elevation:height(d,e),width:e.w,height:e.h,rotation:e.rot||0,curve:e.curve||null}}
}
export function inspectElements(doc,selection,{dialog,modal,saveBlob,choose}){
 const all=doc.items,graph=connections(doc)
 let list=selection.length?selection:all,active=list[0]
 if(!active)return
 const category=e=>kinds[e.k][0]
 dialog('Propiedades de elementos y metadatos',`<div class="infoButtons"><select id="categoryFilter"><option value="">Todo el proyecto (${all.length})</option>${selection.length?`<option selected value="selected">Selección (${selection.length})</option>`:''}${[...new Set(all.map(e=>e.k))].sort((a,b)=>kinds[a][0].localeCompare(kinds[b][0])).map(k=>`<option value="${k}">${esc(kinds[k][0])}</option>`).join('')}</select><input id="metaSearch" placeholder="Parámetro, valor o identificador"></div><div class="metaBody"><div class="list" id="metaElements"></div><div><div class="band" id="metaCat"></div><div class="list"><table class="metaTable"><thead><tr><th>Parámetro</th><th>Valor</th><th>Referencia API</th></tr></thead><tbody></tbody></table></div></div></div><p>Los identificadores públicos indican correspondencias con la API. Las medidas del modelo se expresan en metros.</p><button id="metaExport" type="button" class="standard">Exportar metadatos JSON</button>`,()=>choose([active.id]),'Seleccionar elemento',955)
 const $=s=>modal.querySelector(s)
 function show(){
 const entry=elementInfo(doc,active,graph),query=$('#metaSearch').value.toLowerCase().trim()
 $('#metaCat').textContent=entry.builtInCategory.key+'   '+(entry.builtInCategory.id??'')
 $('.metaTable tbody').innerHTML=entry.fields.filter(f=>JSON.stringify(f).toLowerCase().includes(query)).map(f=>`<tr><td>${esc(f.name)}</td><td>${esc(f.value)} ${f.unit}</td><td>${esc(f.api)}<br>${f.id??''}</td></tr>`).join('')
 for(const b of $('#metaElements').children)b.classList.toggle('focused',Number(b.dataset.elem)===active.id)
 }
 function update(){
 const choice=$('#categoryFilter').value
 list=choice==='selected'?selection:choice?all.filter(e=>e.k===choice):all
 active=list[0]
 $('#metaElements').innerHTML=list.map(e=>`<button type="button" data-elem="${e.id}"><b>${e.id}</b> · ${esc(category(e))}<br>${esc(e.type)}</button>`).join('')
 show()
 }
 $('#metaElements').onclick=ev=>{const el=ev.target.closest('[data-elem]');if(el){active=get(doc,+el.dataset.elem);show()}}
 $('#categoryFilter').onchange=update;$('#metaSearch').oninput=show
 $('#metaExport').onclick=()=>saveBlob(JSON.stringify({name:doc.name,units:'m',phases:doc.phases,levels:doc.levels,parameters:doc.parameters,elements:list.map(e=>elementInfo(doc,e,graph))},null,2),doc.name+'-metadatos.json','application/json')
 update()
}
