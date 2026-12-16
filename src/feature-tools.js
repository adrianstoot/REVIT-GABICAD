import {get} from './model.js'
import {newSite,planFeature,planAbutments} from './feature-model.js'
import {earthworks,terrainTIN} from './tin.js'
const num={type:'number'},id={type:'integer'},ring=n=>({type:'array',minItems:3,items:{type:'array',items:num,minItems:n,maxItems:n}})
const spec=(name,description,props,required=[])=>({name,description,parameters:{type:'object',properties:props,required,additionalProperties:false}})
export const FEATURE_TOOLS=[
 spec('attach_walls_to_roof','Enlaza los muros rectos indicados por ID con las superficies inferiores de una cubierta OCCT. Conserva los huecos alojados.',{roofId:id,wallIds:{type:'array',items:id}},['roofId']),
 spec('shape_pitched_roof','Cubierta de espesor vertical constante. Pendiente % por borde en orden de planta. 0 crea hastial. Huecos convexos en coordenadas locales del centro.',{id,percent:{type:'array',items:num,minItems:3},holes:{type:'array',items:ring(2)}},['percent']),
 spec('stack_wall_sections','Forma un muro apilado con bandas [altura,espesor,desfase lateral] en metros, de abajo arriba. Preserva ventanas y puertas.',{id,bands:{...ring(3),minItems:2}},['bands']),
 spec('create_toposolid','Crea terreno OCCT desde puntos [X,Z,cota respecto al nivel] en metros, sin inventar alturas. level es índice desde 0.',{points:ring(3),level:id,base:num},['points']),
 spec('set_surface_slopes','Ajusta cotas de cubierta, forjado o terreno a partir de todas sus esquinas y sumideros [X,Z,cota].',{id,points:ring(3)},['points']),
 spec('excavate_toposolid','Excava o nivela un área del terreno. elevation es cota final, no profundidad. footprint es perímetro convexo ordenado [X,Z]. grade permite relleno.',{id,elevation:num,footprint:ring(2),mode:{type:'string',enum:['excavate','grade']},whole:{type:'boolean'}},['elevation']),
 spec('report_earthworks','Lee desmonte, terraplén y balance en m³ del terreno seleccionado. Neto positivo indica aporte.',{id}),
 spec('shape_solid_occt','Redondea o achaflana aristas paralelas a un eje local (Z vertical), o añade o vacía un barrido o una transición entre secciones. Puntos locales [X,Z,cota].',{id,op:{type:'string',enum:['fillet','chamfer','sweep','loft','blend']},radius:num,axis:{type:'string',enum:['X','Y','Z']},void:{type:'boolean'},section:ring(3),sections:{type:'array',items:ring(3)},path:{...ring(3),minItems:2}},['op'])
]
export async function executeFeature(name,args,ctx){
 const doc=()=>ctx.getDoc?.()||ctx.D,d=doc(),s=ctx.S
 const l=args.level??s.level
 if(!d.levels[l])throw Error('Nivel no disponible.')
 if(name==='attach_walls_to_roof'){
  if(ctx.questionOnly)throw Error('Se necesita una orden explícita.')
  const walls=[...new Set(args.wallIds||s.ids)].map(id=>get(d,id))
  const plan=await planAbutments(d,walls,get(d,args.roofId))
  if(doc()!==d||!ctx.transact(()=>plan.apply(doc()),'[IA] Enlazar muros a cubierta'))throw Error('No se pudieron enlazar las coronaciones.')
  ctx.choose(walls.map(e=>e.id),false)
  return {ok:true,id:args.roofId,linked:walls.length,volume:walls.reduce((v,w)=>v+w.occt.volume,0)}
 }
 const newTerrain=name==='create_toposolid'
 const id=args.hostId??args.id??(s.ids.length===1?s.ids[0]:null)
 const e=newTerrain?newSite(args.points,l,args.base):get(d,id)
 if(!e)throw Error('Selecciona un único elemento o indica su ID.')
 if(name==='report_earthworks'){
  if(e.k!=='site'||!e.earthwork)throw Error('Falta el cálculo de movimiento de tierras.')
  if(e.grades){
   const {net,cut,fill}=earthworks(terrainTIN(e.topoPoints),e.grades)
   if(['cut','net','fill'].some(k=>Math.abs({net,cut,fill}[k]-e.earthwork[k])>1e-6))throw Error('El terreno ha cambiado. Recalcula las plataformas.')
  }
  return {ok:true,id:e.id,...e.earthwork}
 }
 if(ctx.questionOnly)throw Error('Consulta de solo lectura.')
 let params=args
 if(name==='shape_pitched_roof')params={op:'pitch',percent:args.percent,holes:args.holes??e.occt?.recipe?.holes??[]}
 else if(name==='stack_wall_sections')params={op:'stack',bands:args.bands}
 else if(name==='excavate_toposolid'){
  if(e.k!=='site'||!args.footprint&&!args.whole)throw Error('Indica el contorno de excavación o confirma la parcela completa.')
  params={op:'surface',grade:{footprint:args.footprint,elevation:args.elevation,mode:args.mode??'excavate'}}
 }else if(name==='set_surface_slopes'||newTerrain)params={op:'surface',points:args.points,base:args.base}
 const selection=JSON.stringify([s.ids,s.level,s.view])
 const result=await planFeature(d,e,params)
 if(JSON.stringify([s.ids,s.level,s.view])!==selection||doc()!==d)throw Error('Has cambiado la selección o la vista. Repite la operación.')
 if(!ctx.transact(()=>{result.apply(doc())},'[IA] Open CASCADE · '+name))throw Error('No se pudo aplicar la operación al documento.')
 ctx.choose?.([e.id],false)
 return {ok:true,id:e.id,op:params.op,kernel:'OCCT',volume:e.occt.volume,surface:e.occt.surface,facets:e.occt.facets?.length,triangles:e.occt.trianglesTIN,...(e.earthwork||{})}
}
export function featureRequest(text){
 const q=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
 const request=(name,args)=>({text,name,args})
 const id=Number(q.match(/#(\d+)/)?.[1])||undefined
 const attach=q.match(/^(?:enlaza|conecta|ajusta|une)\b.*muro.*cubierta\s*#(\d+)/)
 if(attach){
  const walls=[...q.slice(0,q.indexOf('cubierta')).matchAll(/#(\d+)/g)].map(m=>+m[1])
  return request('attach_walls_to_roof',{roofId:+attach[1],...(walls.length?{wallIds:walls}:{})})
 }
 if(/^(?:haz|forma|define|ajusta|convierte|modela|apila)/.test(q)&&/cubierta|muro apilado|apila el muro/.test(q)){
  if(/muro/.test(q)&&/apil/.test(q)){
   const raw=q.match(/\[\s*\[[\s\S]*\]\s*\]/)?.[0]
   if(raw)try{return request('stack_wall_sections',{id,bands:JSON.parse(raw)})}catch{return {error:'Revisa las filas de altura, espesor y desfase.'}}
  }
  const pitch=q.match(/(?:dos|cuatro|2|4) aguas.*?(\d+(?:[.,]\d+)?)\s*%/)
  const raw=q.match(/pendientes?\s*(?:de|=)?\s*(\[[\d.,\s]+\])/)
  if(pitch||raw)try{
   const slope=pitch&&+pitch[1].replace(',','.'),side=/(?:dos|2) aguas/.test(q)?0:slope
   const percent=raw?JSON.parse(raw[1]):[slope,side,slope,side]
   const hole=q.match(/(?:hueco|buhardilla).*?(\[\s*\[[\s\S]*\]\s*\])/)
   if(!hole&&/hueco|buhardilla/.test(q))return {error:'Indica las coordenadas del hueco respecto al centro de la cubierta.'}
   return request('shape_pitched_roof',{id,percent,...(hole?{holes:[JSON.parse(hole[1])]}:{})})
  }catch{return {error:'Revisa pendientes y contorno del hueco.'}}
 }
 if(/^(?:cuanto|calcula|muestra|informa|dime|consulta|comprueba)/.test(q)&&/desmonte|terraplen|balance de tierras/.test(q))return request('report_earthworks',{id})
 if(/^(?:crea|modela|genera|ajusta|modifica|define)/.test(q)&&/toposolido|solido topografico|pendientes? (?:de |del )?(?:la |el )?(?:cubierta|suelo|forjado)/.test(q)){
  const raw=text.match(/\[\s*\[[\s\S]*\]\s*\]/)?.[0]
  if(raw)try{
   const points=JSON.parse(raw),create=/toposolido|solido topografico/.test(q)&&/^(crea|modela|genera)/.test(q)
   const level=q.match(/nivel\s+(\d+)/)
   return request(create?'create_toposolid':'set_surface_slopes',{points,...(create?level?{level:+level[1]-1}:{}:{id})})
  }catch{return {error:'Usa ternas numéricas [X,Z,cota] en metros.'}}
 }
 const grade=q.match(/^(excava|nivela)\b.*?cota\s*(?:de|=)?\s*(-?\d+(?:[.,]\d+)?)\s*(?:m\b)?/)
 if(grade){
  const ring=q.match(/\[\s*\[[\s\S]*\]\s*\]/)?.[0]
  const whole=/todo el|toda la|completo|completa/.test(q)
  if(whole||ring)try{return request('excavate_toposolid',{id,elevation:Number(grade[2].replace(',','.')),mode:grade[1]==='excava'?'excavate':'grade',...(ring?{footprint:JSON.parse(ring)}:{whole})})}catch{return {error:'Revisa las coordenadas del perímetro.'}}
 }
 const f=q.match(/^(redondea|achaflana)\b.*?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/)
 if(f&&/vertical/.test(q))return request('shape_solid_occt',{id,op:f[1]==='redondea'?'fillet':'chamfer',radius:Number(f[2].replace(',','.'))/(f[3]==='cm'?100:f[3]==='mm'?1000:1),axis:'Z'})
}
export function featureSummary(r){
 const fmt=v=>v.toLocaleString('es-ES',{maximumFractionDigits:4})
 return '#'+r.id+(r.linked?' · '+r.linked+' muros enlazados':'')+(r.volume!=null?' · OCCT · '+fmt(r.volume)+' m³':'')+(r.surface?' · '+fmt(r.surface)+' m² netos':'')+(r.net==null?'':'\nDesmonte '+fmt(r.cut)+' m³ · Terraplén '+fmt(r.fill)+' m³ · Neto '+fmt(r.net)+' m³')
}
