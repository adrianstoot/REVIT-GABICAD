// Session state is built from the current document before every inference.
// Selection is never restored from a chat log or guessed from the last command.
import {get,kinds,len,add,make,along,fits} from './model.js'
import {projectData} from './delivery.js'
import {deliveryBook} from './metadata-engine.js'
import {calculateProfile} from './occt-kernel.js'
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
const num=v=>Number(String(v).replace(',','.'))
const opt=(type,description)=>({type,description})
const tool=(name,description,properties={},required=[])=>({name,description,parameters:{type:'object',properties,required,additionalProperties:false}})
export const SESSION_TOOLS=[
 tool('cut_wall_opening','Corta un hueco rectangular real en un muro existente, recto o curvo. Mide el centro por desarrollo del muro.',{width:opt('number','Ancho en m'),height:opt('number','Alto en m'),sill:opt('number','Antepecho en m'),distance:opt('number','Desarrollo al centro en m'),id:opt('integer','ID del anfitrión'),curved:opt('boolean','Exige muro curvo')},['width','height']),
 tool('export_delivery_xlsx','Exporta un libro Excel del proyecto completo con elementos, parámetros, clasificaciones, presupuesto e incidencias.'),
 tool('isolate_active_selection','Aísla en la vista actual la selección vigente sin alterar el modelo.'),
 tool('inspect_cost_sources','Lista las referencias de banco BC3 y precios de las partidas que han sido vinculadas y guardadas en el presupuesto.'),
 tool('edit_active_selection','Modifica solo la selección azul. Usa metros y distingue tamaño final de incremento firmado.',{
  width:opt('number','Ancho final en m'),height:opt('number','Altura final en m'),deltaWidth:opt('number','Añadir al ancho en m'),deltaHeight:opt('number','Añadir a altura en m'),material:opt('string','Material del proyecto')
 }),
 tool('inspect_element_metadata','Consulta GUID IFC, parámetros, clasificación, ubicación y geometría de la selección o el ID.',{id:opt('integer','ID opcional')}),
 tool('manage_shared_parameters','Crea o edita una definición compartida con valor para los objetos seleccionados o para todos sus tipos.',{
  name:opt('string','Nombre del parámetro'),value:opt('string','Valor escrito'),scope:{type:'string',enum:['type','instance']},kind:{type:'string',enum:['Texto','Número','Sí/No']},guid:opt('string','UUID de definición existente, opcional')
 },['name','value','scope']),
 tool('set_wall_profile_occt','Calcula y aplica un perfil sólido o con caras inclinadas al muro recto seleccionado. El espesor de base se mantiene.',{
  interior:opt('number','Ángulo interior hacia dentro en grados'),exterior:opt('number','Ángulo exterior hacia dentro en grados'),rise:opt('number','Descenso de ambos extremos en metros respecto al centro'),reset:opt('boolean','Restablece el perfil rectangular'),
  contour:{type:'array',items:{type:'array',items:{type:'number'},minItems:2,maxItems:2},description:'Pares x, altura en metros en alzado'}
 })
]
const doc=ctx=>ctx.getDoc?.()||ctx.D
function selected(ctx){
 const d=doc(ctx),ids=[...new Set(ctx.S.ids||[])]
 const els=ids.map(i=>get(d,i))
 if(!ids.length||els.some(e=>!e))throw Error('Selecciona el elemento en el modelo antes de continuar.')
 return els
}
export function liveContext(ctx){
 const d=doc(ctx),s=ctx.S,ids=s.ids||[]
 return {view:s.view,level:s.level,levelName:d.levels[s.level]?.name,tab:s.tab,selectionCount:ids.length,ids:ids.slice(0,100),selected:ids.slice(0,12).map(id=>{
  const e=get(d,id)
  return e?{id,k:e.k,type:e.type,mark:e.mark,level:e.l,width:e.w,height:e.h,offset:e.off,material:e.mat,host:e.host,position:e.a,end:e.b,pin:!!e.pin,params:Object.entries(e.values||{}).slice(0,12).map(([k,v])=>[d.parameters?.find(p=>p.id===k)?.name||k,String(v).slice(0,80)])}:null
 }),lastAction:ctx.lastAction?.()||undefined}
}
export const contextSignature=ctx=>JSON.stringify(liveContext(ctx))
function applyShared(d,els,args){
 const name=String(args.name??'').trim(),sc=norm(args.scope)
 if(!name||name.length>100||/[\r\n\t]/.test(name)||args.value==null)throw Error('Falta el nombre o el valor del parámetro.')
 const isType=['type','tipo'].includes(sc)
 if(!isType&&!['instance','ejemplar','instancia'].includes(sc))throw Error('Indica si el parámetro es de tipo o de ejemplar.')
 const kind=args.kind||'Texto',raw=String(args.value).trim()
 if(!['Texto','Número','Sí/No'].includes(kind))throw Error('Tipo de dato no admitido.')
 const value=kind==='Número'?num(raw):kind==='Sí/No'?['si','1','true'].includes(norm(raw)):raw
 if(kind==='Número'&&(!raw||!Number.isFinite(value))||kind==='Sí/No'&&!['si','no','true','false','0','1'].includes(norm(raw)))throw Error('Valor no válido para la definición.')
 const same=p=>norm(p.name)===norm(name)
 const def=d.sharedParams?.find(same),p=d.parameters?.find(same)
 if(p?.computed)throw Error('Parámetro calculado. Edita el elemento o la partida de origen.')
 const guid=String(args.guid||def?.guid||p?.guid||crypto.randomUUID()).toLowerCase()
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(guid))throw Error('GUID inválido.')
 if([...(d.parameters||[]),...(d.sharedParams||[])].some(a=>same(a)?a.guid?.toLowerCase()!==guid||a.kind!==kind:a.guid?.toLowerCase()===guid)||p&&p.shared!==isType)throw Error('El nombre, GUID, ámbito o tipo entra en conflicto con una definición existente.')
 const targets=isType?d.items.filter(x=>els.some(e=>x.type===e.type&&x.k===e.k)):els
 if(targets.some(e=>e.pin||e.k==='ifcRef'))throw Error('Hay ejemplares fijados o vinculados.')
 if(!def)(d.sharedParams??=[]).push({name,kind,guid,group:'General'})
 const binding=p||{id:'p'+(++d.seq),name,kind,shared:isType,guid,categories:[]}
 if(!p)(d.parameters??=[]).push(binding)
 binding.categories=[...new Set([...binding.categories,...els.map(e=>e.k)])]
 for(const e of targets)(e.values??={})[binding.id]=value
 return {name,guid,scope:isType?'Tipo':'Ejemplar',value,affected:targets.length}
}
export async function executeSession(name,args,ctx){
 const d=doc(ctx)
 if(name==='cut_wall_opening'){
  const selectedIds=ctx.S.ids||[]
  const choices=d.items.filter(e=>e.k==='wall'&&(!args.curved||e.curve)&&(args.id!=null?e.id===+args.id:selectedIds.length?selectedIds.includes(e.id):e.l===ctx.S.level))
  if(choices.length!==1)throw Error('Selecciona un único muro compatible antes de cortar el hueco.')
  const host=choices[0],w=+args.width,h=+args.height,off=Number(args.sill??(host.h-h)/2),t=Number(args.distance??len(host)/2)
  if(host.pin||host.occt||host.demolished!=null)throw Error('El anfitrión está fijado, tiene un perfil sólido o está demolido.')
  if(![w,h,off,t].every(Number.isFinite)||w<=0||h<=0)throw Error('Las dimensiones del hueco no son válidas.')
  const opening=make('opening',host.l,{host:host.id,t,a:along(host,t),w,h,off,created:host.created})
  if(!fits(d,opening))throw Error('El hueco sale del muro o invade una abertura existente.')
  if(!ctx.transact(()=>add(d,opening),'[IA] Hueco rectangular alojado'))throw Error('No se pudo validar la abertura.')
  ctx.choose?.([opening.id],false)
  return {ok:true,id:opening.id,wall:host.id,w,h,off,t}
 }
 if(name==='isolate_active_selection'){
  const elements=selected(ctx),ids=elements.map(e=>e.id)
  ctx.S.isolate=ids;ctx.S.hidden=(ctx.S.hidden||[]).filter(id=>!ids.includes(id))
  ctx.S.cats=(ctx.S.cats||[]).filter(k=>!elements.some(e=>e.k===k))
  ctx.S.cam&&(ctx.S.cam.base=null)
  ctx.refresh?.()
  return {ok:true,ids,view:ctx.S.view}
 }
 if(name==='inspect_cost_sources'){
  const rows=Object.entries(d.priceSources||{}).map(([key,v])=>({title:v.title,source:v.file,code:v.code,price:d.prices?.[key],components:v.parts?.length||0}))
  return {ok:true,count:rows.length,rows:rows.slice(0,40)}
 }
 if(name==='export_delivery_xlsx'){
  if(!ctx.saveBlob||ctx.questionOnly)throw Error('La exportación requiere una orden directa.')
  const file=deliveryBook(d)
  ctx.saveBlob(file,d.name+'.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  return {ok:true,bytes:file.length,rows:d.items.length,sheets:Object.values(d.priceSources||{}).some(p=>p?.parts?.length)?6:5}
 }
 if(name==='inspect_element_metadata'){
  const els=args.id!=null?[get(d,+args.id)]:selected(ctx)
  if(!els[0])throw Error('ID no encontrado.')
  return {ok:true,count:els.length,elements:els.slice(0,25).map(e=>({...projectData(d,e),w:e.w,h:e.h,material:e.mat,profile:e.occt?{volume:e.occt.volume,angles:e.occt.angles}:null}))}
 }
 if(ctx.questionOnly)throw Error('Consulta de solo lectura.')
 const els=selected(ctx),ids=els.map(e=>e.id)
 if(els.some(e=>e.pin||e.k==='ifcRef'))throw Error('La selección incluye elementos fijados o vinculados.')
 let result
 const commit=(fn,label)=>{
  if(!ctx.transact(fn,'[IA] '+label))throw Error('Edición rechazada. Revisa las cotas, los huecos y las restricciones del anfitrión.')
  ctx.choose?.(ids,false)
  return {ok:true,ids,...result}
 }
 if(name==='manage_shared_parameters')return commit(()=>{result=applyShared(d,els,args)},'Parámetro compartido')
 if(name==='set_wall_profile_occt'){
  const e=els[0]
  if(els.length!==1||e.k!=='wall')throw Error('Selecciona un único muro recto.')
  if(args.reset){if(!e.occt)throw Error('Ya tiene perfil rectangular.');return commit(()=>{delete e.occt},'Restablecer perfil')}
  const before=contextSignature(ctx),data=await calculateProfile(d,e,args)
  if(d!==doc(ctx)||before!==contextSignature(ctx))throw Error('Ha cambiado el muro o la selección durante el cálculo.')
  return commit(()=>{e.occt=data;result={volume:data.volume,gross:data.gross,angles:data.angles}},'Perfil OCCT')
 }
 if(name!=='edit_active_selection')throw Error('Operación no reconocida.')
 let material
 if(args.material!=null){
  material=Object.keys(d.colors).find(k=>norm(k)===norm(args.material))
  if(!material)throw Error('Ese material no está en el proyecto.')
 }
 const edits=els.map(e=>{
  const set={}
  if(material)set.mat=material
  for(const [key,abs,rel] of [['w','width','deltaWidth'],['h','height','deltaHeight']]){
   if(args[abs]==null&&args[rel]==null)continue
   if(args[abs]!=null&&args[rel]!=null)throw Error('Elige un valor absoluto o un incremento.')
   if(kinds[e.k][2]==='rect'||key==='w'&&e.layers?.length)throw Error('Esta dimensión depende de un contorno, nivel o montaje. Edítalo en Propiedades.')
   const n=args[abs]!=null?num(args[abs]):e[key]+num(args[rel])
   if(!Number.isFinite(n)||n<.001||n>1000)throw Error('Dimensión fuera de rango.')
   set[key]=+n.toFixed(6)
   if(key==='h'&&e.topLevel!=null)set.topOffset=+(set.h+e.off+d.levels[e.l].y-d.levels[e.topLevel].y).toFixed(6)
  }
  if(!Object.keys(set).length)throw Error('Especifica la medida o el material deseado.')
  return {id:e.id,...set}
 })
 return commit(()=>{edits.forEach(({id,...patch},i)=>Object.assign(els[i],patch));result={edits}},'Editar selección')
}


function classify(text){
 const q=norm(text),step=(name,args)=>({text,name,args})
 if(/^(?:por favor,?\s+)?(?:aisla|aislame|muestra solo|deja visible solo)\b/.test(q)&&/(?:selecci|esto|estos|actual)/.test(q))return step('isolate_active_selection',{})
 if(/(?:hueco|abertura|vano)/.test(q)&&/muro|pared/.test(q)&&/crea|abre|perfora|corta|practica|haz|inserta/.test(q)){
  const wh=q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m|metros)?/)
  if(wh){
   const sill=q.match(/(?:antepecho|alfeizar|base|umbral)\s*(?:de|a|a la cota|=)?\s*(-?\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/)
   const center=q.match(/(?:centro|eje)\s+(?:a |en )?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/)
   const id=q.match(/#(\d+)/)?.[1]
   return step('cut_wall_opening',{width:meters([0,wh[1],wh[2]||wh[4]]),height:meters([0,wh[3],wh[4]||wh[2]]),curved:/curv|arco/.test(q),...(sill?{sill:meters(sill)}:{}),...(center?{distance:meters(center)}:{}),...(id?{id:Number(id)}:{})})
  }
 }
 if(/(?:exporta|descarga|guarda).*(?:excel|xlsx)/.test(q))return step('export_delivery_xlsx',{})
 if(/(?:origen|referencias|fuentes|partidas).*(?:banco|bc3)/.test(q))return step('inspect_cost_sources',{})
 if(/^(?:llevame|enfoca|acercame|selecciona) (?:a )?(?:la |el )?(?:ventana|puerta|muro|pilar|viga|escalera|piscina|#)/.test(q))return step('focus_element',{target:text.replace(/^[^ ]+ (?:a )?(?:la |el )?/i,'')})
 if(/\b(?:seleccion|seleccionado|esto|aqui|ahi|actual|seleccionada)\b/.test(q)&&/metadatos|metadata|guid|parametros del/.test(q))return step('inspect_element_metadata',{})
 if(/(?:aqui|ahi|en (?:esto|la seleccion|lo seleccionado|este elemento|ella|el mismo))\b/.test(q)&&/incidencia/.test(q)&&/crea|abre|registra|anade/.test(q)){
  const title=text.match(/(?:t[ií]tulo|titulada|llamada|:)\s*["“]?([^"”]+)["”]?/i)?.[1]?.trim()
  return step('manage_issues_and_revisions',{op:'create_issue',atSelection:true,title:title||'Revisar selección',priority:/alta/.test(q)?'Alta':'Media'})
 }
 if(/parametro compartido/.test(q)&&/crea|asigna|establece|define|actualiza/.test(q)){
  const m=text.match(/compartido\s+(?:de\s+(?:tipo|ejemplar)\s+)?["“]?([^"”=]+?)["”]?\s*(?:=|con valor|valor)\s*["“]?([^"”]+)["”]?/i)
  if(m)return step('manage_shared_parameters',{scope:/de tipo/.test(q)?'type':'instance',kind:'Texto',name:m[1].trim(),value:m[2].trim()})
 }
 if(/(?:muro|perfil)/.test(q)&&/(?:conico|coronacion|perfil occt|angulo interior|angulo exterior)/.test(q)&&/aplica|convierte|inclina|restablece|crea|haz|define/.test(q)){
  if(/restablece/.test(q))return step('set_wall_profile_occt',{reset:true})
  const args={}
  for(const key of ['interior','exterior']){
   const m=q.match(new RegExp(key+'(?: de| a)?\\s*(-?\\d+(?:[.,]\\d+)?)'))
   if(m)args[key]=num(m[1])
  }
  const m=q.match(/coronacion.*?(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\b/)
  if(m)args.rise=meters(m)
  if(Object.keys(args).length)return step('set_wall_profile_occt',args)
 }
 if(/(?:^|\s)(dejal[oa]s?|hazl[oa]s?|cambial[eoas]+|dale|aumenta|ensancha|reduce|disminuye|ponle|ajusta|estrecha|subele|asigna|ponlo|ponla|establece|incrementa)\b/.test(q)&&/seleccion|dejal|hazl|cambial|dale|esto|ponle|ponlo|ponla|subele|su (ancho|anchura|altura|material)/.test(q)){
  const m=q.match(/(-?\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)?\b/)
  if(m&&/(anch|estrech|alt[oa]|altura|dejal)/.test(q)){
   const n=meters(m),absolute=/\b(?:a|hasta|de)\s*-?\d/.test(q)||!/(?:mas|menos|aument|disminuy|reduce|estrech|increment|ensancha)/.test(q)
   const field=/alt[oua]/.test(q)?'Height':'Width'
   const sign=/estrech|menos|reduce|disminuy/.test(q)?-1:1
   return step('edit_active_selection',{[absolute?field.toLowerCase():'delta'+field]:absolute?n:n*sign})
  }
  const explicit=text.match(/material\s+(?:de |a |por )?(?:esto|estos|esta selecci[oó]n|lo seleccionado)\s+(?:a |por |de )?([\p{L} ]+)$/iu)
  if(explicit)return step('edit_active_selection',{material:explicit[1].trim()})
  const mat=text.match(/(?:material\s+(?:a |por |de )?|(?:a|de|por)\s+)([\p{L} ]+)$/iu)
  if(mat&&/material|ponle|cambial/.test(q))return step('edit_active_selection',{material:mat[1].trim()})
 }
 if(/\b(?:garaje|porche|oficina|estancia|habitacion|dormitorio|sala|salon|cuarto)\b/.test(q)&&/constru|crea|modela|dibuja|haz|genera|anade/.test(q)){
  const m=q.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)?\s*(?:[x×]|por)\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)?/)
  if(m){
   const level=q.match(/nivel\s*(\d+)/),h=q.match(/(?:altura|alto)\s*(?:de|=)?\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|metros?|m)?/)
   const name=/garaje/.test(q)?'Garaje anexo':/porche/.test(q)?'Porche':/oficina/.test(q)?'Oficina':/dormitorio/.test(q)?'Dormitorio':/salon/.test(q)?'Salón':'Habitación'
   return step('build_parametric_room_or_zone',{name,widthM:meters([0,m[1],m[2]||m[4]]),depthM:meters([0,m[3],m[4]||m[2]]),
    ...(level?{level:Number(level[1])-1}:{}),...(h?{heightM:meters(h)}:{}),
    withDoor:!/sin (?:una )?puerta/.test(q),withWindow:!/sin (?:puertas? (?:ni|y) )?(?:una )?ventana/.test(q),
    withFurniture:/mesa|mobiliario|amuebla/.test(q),withLight:/luz|ilumina|luminaria/.test(q),withRoof:/cubiert|techo|tejado/.test(q)})
  }
 }
 if(/presupuesto|coste de obra/.test(q))return step('calculate_cype_budget',{region:q.match(/madrid|cataluna|valencia|andalucia|galicia|pais vasco/)?.[0]||'España',applyToProject:false})
 if(/\bcte\b/.test(q))return step('check_cte_compliance',{section:'all'})
 if(/colisiones|interferencias/.test(q))return step('run_clash_detection_bvh',{})
 const sheet=q.match(/plano\s+([a-z]\d{2,5})/)
 if(sheet)return step('create_sheet_and_place_views',{number:sheet[1].toUpperCase(),paper:'A2'})
 return null
}
function meters(m){return num(m[1])/(m[2]==='mm'?1000:m[2]==='cm'?100:1)}
export function planSession(prompt,ctx){
 if(/^(?:no |sin |evita )/i.test(prompt.trim()))return []
 const chunks=prompt.trim().replace(/[.!]+$/,'').split(/\s*(?:[,;]|\by\b|\bdespu[eé]s\b|\bluego\b|\ba continuaci[oó]n\b)\s*(?=(?:luego\s+|despu[eé]s\s+)?(?:haz|pon|cambia|convierte|inclina|selecciona|aplica|define|calcula|comprueba|revisa|mide|busca|detecta|genera|crea|registra|abre|asigna|inspecciona|mu[eé]stra|constru|audita|enfoca|ll[eé]vame|verifica|ejecuta|aumenta|reduce|dibuja|modela))/i).map(s=>s.trim().replace(/^(?:luego|despu[eé]s)\s+/i,''))
 const tasks=chunks.map(classify)
 if(tasks.length===1&&!['build_parametric_room_or_zone','focus_element','isolate_active_selection','cut_wall_opening','export_delivery_xlsx','inspect_cost_sources','edit_active_selection','inspect_element_metadata','manage_shared_parameters','set_wall_profile_occt'].includes(tasks[0]?.name)&&!tasks[0]?.args?.atSelection)return []
 if(tasks.length>1&&!tasks[0])return []
 if(tasks.length>9||tasks.some(t=>!t))return [{error:'Hay pasos sin resolver. Separa las instrucciones o precisa la selección.'}]
 if(ctx.questionOnly&&tasks.some(t=>!['inspect_cost_sources','inspect_element_metadata','check_cte_compliance','calculate_cype_budget','run_clash_detection_bvh','focus_element'].includes(t.name)))return []
 return tasks
}
export function summarizeStep(name,r){
 if(!r.ok)return r.error||'Paso fallido.'
 switch(name){
  case 'isolate_active_selection':return 'Selección aislada en '+r.view+' · '+r.ids.map(i=>'#'+i).join(', ')
  case 'cut_wall_opening':return 'Hueco #'+r.id+' de '+r.w+' × '+r.h+' m en muro #'+r.wall+' · Base '+r.off.toFixed(3)+' m · Centro a '+r.t.toFixed(3)+' m por desarrollo.'
  case 'export_delivery_xlsx':return 'Excel generado · '+r.rows+' elementos · '+r.sheets+' hojas'
  case 'inspect_cost_sources':return r.count+' referencias guardadas del banco BC3\n'+r.rows.map(t=>t.source+' · '+t.code+' · '+t.price+' €').join('\n')
  case 'focus_element':return r.type+' #'+r.selectedId
  case 'edit_active_selection':return r.edits.map(e=>'#'+e.id+' · '+[e.w!=null?'ancho '+e.w+' m':'',e.h!=null?'altura '+e.h+' m':'',e.mat].filter(Boolean).join(' · ')).join(', ')
  case 'inspect_element_metadata':return r.elements.map(e=>'#'+e.id+' · '+e.guid+' · '+e.type+' · '+e.w+' × '+e.h+' m · '+e.material+' · '+e.parameters.map(p=>p.name+' = '+(p.value??'—')+' ('+p.scope+')').join(', ')).join('\n')
  case 'manage_shared_parameters':return r.name+' = '+r.value+' · '+r.scope+' · '+r.affected+' elementos · '+r.guid
  case 'set_wall_profile_occt':return r.volume?'Perfil OCCT · '+r.volume.toFixed(5)+' m³ netos':'Perfil restablecido'
  case 'manage_issues_and_revisions':return r.issue.id+' · '+r.issue.title+' · #'+r.issue.elementId
  case 'build_parametric_room_or_zone':return r.name+' · '+r.dimensions+' · '+r.createdCount+' elementos'
  case 'calculate_cype_budget':return 'Presupuesto orientativo del proyecto · PEM '+r.pemEur+' € · Total '+r.totalLlaveEnManoEur+' € (precios internos)'
  case 'check_cte_compliance':return 'Cribado CTE orientativo · '+r.summary
  case 'run_clash_detection_bvh':return r.totalClashes+' interferencias detectadas'
  case 'create_sheet_and_place_views':return 'Plano '+r.number+' · '+r.placedViews.length+' vistas'
  default:return name
 }
}

