// An independent working document prevents half-created projects after a failed stage.
import {diagramElement,measuredDraft,elevationIntent} from './ai-elevation.js'
import {add,make,kinds,blank,validate,annotation} from './model.js'
import {connections,domain,network} from './services.js'
import {inventory,idIFC,number} from './delivery.js'
import {sheetKeys} from './sheet-data.js'
import {computeCypeBudget} from './ai-pro-skills.js'
import {executeCivilMacroTool} from './ai-civil-macros.js'
const norm=q=>String(q??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
const macros={
 edificio:'create_building_floorplan_3d',nave:'create_industrial_warehouse_3d',edar:'create_water_treatment_plant_3d',
 presa:'create_dam_or_hydraulic_structure_3d',estacion:'create_station_or_terminal_3d'
}
export const PROJECT_TOOLS=[
 {name:'place_measured_network',description:'Asigna a una red una cota explícita y un DN. Comprueba colisiones y puertos antes de aplicarlo.',parameters:{type:'object',properties:{color:{type:'string'},axis:{type:'number'},diameter:{type:'number'}},required:['color','axis','diameter'],additionalProperties:false}},
 {name:'show_reconstructed_network',description:'Aísla las tuberías y uniones digitalizadas en una vista tridimensional. Comprueba puertos y extremos abiertos.',parameters:{type:'object',properties:{},additionalProperties:false}},
 {name:'coordinate_bim_project',description:'Prepara un anteproyecto BIM coordinado según el encargo explícito. Usa geometría, redes MEP, parámetros, planos y mediciones vinculados.',parameters:{type:'object',properties:{kind:{type:'string',enum:[...Object.keys(macros),'actual']}},required:['kind'],additionalProperties:false}},
 {name:'inspect_project_links',description:'Comprueba en el documento activo las mediciones, GUID, circuitos, extremos abiertos e importes vinculados.',parameters:{type:'object',properties:{},additionalProperties:false}}
]
const numberWord=s=>({un:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8}[s]??Number(s?.replace(',','.')))
const read=(q,field,def)=>{const a=q.match(new RegExp('(\\d+(?:[.,]\\d+)?|una?|dos|tres|cuatro|cinco|seis|siete|ocho)\\s*(?:m\\s+de\\s+)?(?:'+field+')\\b'));return a?numberWord(a[1]):def}
export function projectIntent(prompt){
 const q=norm(prompt)
 const place=elevationIntent(q)
 if(place)return place
 if(/^(?:aisla|muestra|ensena|ver |visualiza)/.test(q)&&/(?:red|instalaciones|tuberias|mep)/.test(q)&&/(?:aisla|solo|uniones|conexiones|puertos)/.test(q))return {name:'show_reconstructed_network',text:prompt,args:{}}
 if(/^(?:revisa|audita|comprueba|actualiza|recalcula|muestra|dime|consulta|inspecciona|verifica|cuanto|¿cuanto).*(?:vinculos bim|mediciones vinculadas|presupuesto vinculado|estado del anteproyecto|trazabilidad bim)/.test(q))return {name:'inspect_project_links',text:prompt,args:{}}
 if(!/^(?:por favor,?\s+)?(?:haz(?:me)?|crea(?:me)?|realiza|construye|genera(?:me)?|modela|prepara(?:me)?|disena(?:me)?|desarrolla|completa|coordina|quiero)\b/.test(q))return null
 const existing=/\b(este (?:modelo|proyecto|edificio)|(?:modelo|proyecto) actual|proyecto abierto)\b/.test(q)
 const kind=existing?'actual':/depuradora|\bedar\b/.test(q)?'edar':/presa\b/.test(q)?'presa':/estacion|terminal de/.test(q)?'estacion':/nave\b|almacen/.test(q)?'nave':/edificio|vivienda|casa\b|chalet|residencia|oficinas|bloque|colegio/.test(q)?'edificio':null
 if(!/complet[oa]|integral|llave en mano|coordinad[oa]|anteproyecto|todo vinculado|\bmep\b.*(?:presupuest|mediciones|planos)|presupuest.*(?:mep|instalaciones)/.test(q))return null
 if(!kind)return /proyecto|bim/.test(q)?{error:'Necesito una tipología compatible o un modelo abierto. Puedo coordinar un edificio, una nave, una EDAR, una presa o una estación.'}:null
 if(/\b(?:excepto|sin|omite|no (?:hagas|incluyas|quiero))\b/.test(q))return {error:'El flujo integrado incluye modelo, instalaciones, parámetros, planos y mediciones. Para excluir disciplinas, solicita cada operación por separado.'}
 if(!existing&&!/\b(nuev[oa]|desde cero)\b/.test(q))return {error:'Para conservar el modelo abierto, indica «proyecto nuevo» si quieres crear otro, o «coordina este modelo» para trabajar en él.'}
 return {name:'coordinate_bim_project',text:prompt,args:{kind}}
}
function specification(text,kind){
 const q=norm(text),m=q.match(/(\d+(?:[.,]\d+)?)\s*(?:m\s*)?[x×]\s*(\d+(?:[.,]\d+)?)/)
 const u=m?numberWord(m[1]):undefined,v=m?numberWord(m[2]):undefined
 const range=(x,a,b,label)=>{if(!Number.isFinite(x)||x<a||x>b)throw Error(label+' fuera de intervalo ('+a+'–'+b+').');return x}
 const count=(label,def,max)=>{const n=range(read(q,label,def),1,max,label);if(!Number.isInteger(n))throw Error('Indica un número entero de '+label);return n}
 const a={newProject:true}
 if(kind==='edificio')Object.assign(a,{widthM:range(u??16,8,50,'Ancho'),depthM:range(v??12,6,40,'Fondo'),floors:count('plantas?|pisos?|niveles',2,8),floorHeightM:range(read(q,'altura libre|altura de planta|entre plantas',3.3),2.7,6,'Altura de planta'),curtainSouthFacade:/muro cortina|acristalada/.test(q),roofStyle:/dos aguas/.test(q)?'Dos aguas':/cuatro aguas/.test(q)?'Cuatro aguas':'Plana',stairShape:/caracol/.test(q)?'Caracol':'En U'})
 if(kind==='nave')Object.assign(a,{lengthM:range(u??36,12,120,'Largo'),widthM:range(v??20,10,60,'Ancho'),eaveHeightM:range(read(q,'altura|alero',8),4.5,20,'Altura'),loadingDocks:range(read(q,'muelles?',3),0,8,'Muelles')})
 if(kind==='estacion')Object.assign(a,{lengthM:range(u??48,24,120,'Largo'),widthM:range(v??24,14,50,'Ancho'),platformCount:count('andenes|anden',2,4)})
 if(kind==='edar')Object.assign(a,{clarifierCount:count('decantadores?|decantador',2,4),aerationBasins:count('reactores?|reactor|balsas?',2,4),clarifierRadiusM:range(read(q,'radio',6.5),4,14,'Radio')})
 if(kind==='presa')Object.assign(a,{crestLengthM:range(u??read(q,'longitud|coronacion',56),24,160,'Coronación'),heightM:range(v??read(q,'altura',16),6,45,'Altura'),spillwayBays:count('vanos?',3,5),damType:/arco/.test(q)?'arco':'gravedad'})
 return a
}
const round=n=>number(n,4)
function discipline(e){
 return domain(e.k)||(['column','beam','footing','brace','truss','basewall'].includes(e.k)?'Estructura':['site','tree','plant','pool'].includes(e.k)?'Emplazamiento':'Arquitectura')
}
// These bindings have stable identities across projects. Prices reference inventory keys, never row positions.
const defs=[['Disciplina','Texto',false],['Sistema o tipo','Texto',true],['Unidad','Texto',false],['Medición','Número',false],['Precio unitario EUR','Número',false],['Importe EUR','Número',false],['Zona de servicio','Texto',false]]
export function bindProject(d){
 const control=d.bimControl
 control.bindings=defs.map(([label,kind,shared],i)=>{
  const guid='684916cc-2c78-4e04-95ac-1dcc8d50221'+i,name='GABI · '+label
  const p=d.parameters.find(p=>p.guid===guid||p.name===name)
  if(p&&(p.guid!==guid||p.kind!==kind||p.shared!==shared))throw Error('Conflicto de parámetro '+name)
  const def=(d.sharedParams??=[]).find(p=>p.guid===guid||p.name===name)
  if(def&&(def.guid!==guid||def.kind!==kind||def.name!==name))throw Error('Conflicto en definición compartida '+name)
  if(!def)d.sharedParams.push({name,kind,guid,group:'Coordinación BIM'})
  if(p)return p.id
  const id='p'+(++d.seq)
  d.parameters.push({name,kind,guid,shared,id,categories:[],computed:true})
  return id
 })
}
const eligible=e=>!annotation(e.k)&&!['ifcRef','cloud'].includes(e.k)
export function syncProjectLinks(d){
 if(d.bimControl?.version!==1)return
 const els=d.items.filter(eligible),categories=[...new Set(els.map(e=>e.k))]
 const fields=d.bimControl.bindings.map(id=>d.parameters.find(p=>p.id===id))
 if(fields.length!==defs.length||fields.some((p,i)=>!p||p.name!=='GABI · '+defs[i][0]))throw Error('Falta una definición de coordinación BIM.')
 for(const p of fields)p.categories=categories
 const rows=inventory(d),byId=new Map(),refs=new Map(d.items.map(e=>[e.id,e]))
 for(const row of rows)for(const line of row.lines){
  const record=byId.get(line.id)||{sum:0,qty:line.qty,unit:row.unit,price:row.price,keys:[]}
  record.sum+=line.qty*row.price;record.keys.push(row.key);byId.set(line.id,record)
 }
 for(const e of els){
  const cost=byId.get(e.id),room=refs.get(e.zoneAnchor?.id)
  const values=[discipline(e),e.type,cost?.unit||'',cost?.qty||0,cost?.price||0,number(cost?.sum||0,2),room?.label||room?.type||'']
  fields.forEach((f,i)=>{(e.values??={})[f.id]=values[i]})
  e.costKeys=cost?.keys||[]
 }
}
// Recompute service endpoints only when the parent space changes. Explicit moves detach the binding.
export function updateZoneAnchors(d,previous){
 if(d.bimControl?.version!==1)return
 const index=new Map(d.items.map(e=>[e.id,e])),old=new Map((previous?.items||[]).map(e=>[e.id,e]))
 for(const e of d.items){
  const link=e.zoneAnchor
  if(!link)continue
  const z=index.get(link.id),prior=old.get(e.id)
  if(!z?.b||z.k!=='room'){delete e.zoneAnchor;continue}
  const moved=prior&&['a','b','off','l'].some(k=>JSON.stringify(prior[k])!==JSON.stringify(e[k]))
  if(moved){delete e.zoneAnchor;continue}
  const xy=uv=>uv.map((v,i)=>round(z.a[i]+(z.b[i]-z.a[i])*v))
  const next={l:z.l,a:xy(link.a),off:round(z.off+z.h-link.drop-e.h/2)}
  if(link.b)next.b=xy(link.b)
  if(e.pin&&Object.keys(next).some(k=>JSON.stringify(e[k])!==JSON.stringify(next[k])))throw Error('La zona mueve un elemento fijado #'+e.id)
  Object.assign(e,next)
 }
}
function addServices(d){
 const zones=d.items.filter(z=>z.k==='room'&&z.b&&Math.abs(z.a[0]-z.b[0])>=2.8&&Math.abs(z.a[1]-z.b[1])>=2.8&&z.h>=2.5)
 const existing=d.items.filter(e=>domain(e.k))
 let placed=0,skipped=0
 for(const z of zones){
  const inside=e=>e.l===z.l&&e.a.every((v,i)=>v>=Math.min(z.a[i],z.b[i])&&v<=Math.max(z.a[i],z.b[i]))
  const has=k=>existing.some(e=>inside(e)&&domain(e.k)===k)
  const put=(k,a,b,drop,w,h,type,attrs={})=>{
   const e=add(d,make(k,z.l,{a:[0,0],...(b?{b:[1,0]}:{}),w,h,type,zoneAnchor:{id:z.id,a,b,drop},...attrs}))
   placed++;return e
  }
  if(!has('Climatización')){
   put('machine',[.20,.74],null,.58,.82,.41,'Unidad interior compacta')
   put('duct',[.20,.74],[.72,.74],.58,.28,.18,'Impulsión 280 × 180')
   put('air',[.72,.74],null,.58,.45,.18,'Difusor de impulsión',{load:110})
  }else skipped++
  if(!has('Electricidad')){
   const panel=put('panel',[.08,.48],null,.4,.34,.2,'Caja de distribución de alumbrado')
   put('cable',[.08,.48],[.58,.48],.4,.022,.022,'Línea de alumbrado')
   const light=put('light',[.58,.48],null,.4,.48,.06,'Luminaria LED 24 W',{load:24})
   ;(d.circuits??=[]).push({id:++d.seq,panel:panel.id,system:light.system,name:'Alumbrado · '+(z.label||z.id),slot:1,poles:1,voltage:230,ids:[light.id]})
  }else skipped++
  if(!has('Fontanería')){
   // Branch only. The valve is a connection point for the future main.
   const attrs={system:'Protección contra incendios'}
   put('pipeaccessory',[.12,.24],null,.78,.14,.14,'Válvula de ramal PCI',attrs)
   put('pipe',[.12,.24],[.79,.24],.78,.05,.05,'Ramal PCI DN50',attrs)
   put('sprinkler',[.79,.24],null,.78,.13,.14,'Rociador suspendido',attrs)
  }else skipped++
 }
 updateZoneAnchors(d)
 return {zones:zones.length,placed,skipped}
}


export function projectReport(d){
 const rows=inventory(d),physical=d.items.filter(eligible)
 const guids=new Set(physical.map(e=>idIFC(d,e)))
 const ids=new Set(d.items.map(e=>e.id)),lineIds=new Set()
 let sum=0,provisional=0,missing=0
 for(const row of rows){
  if(!Number.isFinite(row.price)||row.price<0)throw Error('Precio no válido en '+row.title)
  sum+=number(row.qty*row.price,2)
  if(!row.price)missing++
  if(d.bimControl?.estimated?.[row.key]===row.price&&!row.source)provisional++
  for(const l of row.lines){if(!ids.has(l.id))throw Error('Medición sin elemento #'+l.id);lineIds.add(l.id)}
 }
 const graph=connections(d)
 const missingHost=physical.filter(e=>e.host&&!ids.has(e.host))
 const calculated=physical.filter(e=>d.bimControl?.bindings?.every(id=>e.values?.[id]!=null))
 const dangling=d.circuits?.filter(c=>!ids.has(c.panel))||[]
 return {ok:true,coordinated:!!d.bimControl,kind:d.bimControl?.kind||'actual',elements:physical.length,unique:guids.size,linked:calculated.length,
  measured:lineIds.size,networks:graph.nets.length,openEnds:graph.unconnected.length,openIds:[...new Set(graph.unconnected.map(x=>x.id))].slice(0,20),
  circuits:d.circuits?.length||0,unassigned:dangling.length,invalidHosts:missingHost.length,
  sheets:sheetKeys(d).map(k=>d.views[k].layout.number),lines:rows.length,provisional,missing,subtotal:number(sum,2),
  systems:[...new Set(d.items.filter(e=>domain(e.k)).map(network))],levels:d.levels.map(l=>l.name)}
}
export async function executeProject(name,args,ctx,execute){
 const current=ctx.getDoc?.()||ctx.D
 if(name==='place_measured_network'){
  const intent=elevationIntent(norm(ctx.userPrompt))
  if(ctx.questionOnly||ctx.remoteAgent||!intent?.args||Object.keys(intent.args).some(k=>intent.args[k]!==args[k]))throw Error('Indica la red, su cota de eje y el DN de forma explícita.')
  const {d,count,open}=measuredDraft(current,args)
  syncProjectLinks(d)
  if(!ctx.transact(()=>Object.assign(current,d),'[IA] Asignar cota a la red'))throw Error('No se pudo confirmar la red.')
  ctx.switchView('three');ctx.run?.('reset');ctx.run?.('fit')
  return {ok:true,placed:count,axis:args.axis,diameter:args.diameter,open}
 }
 if(name==='show_reconstructed_network'){
  const diagram={...current,items:current.items.map(diagramElement)}
  let elements=diagram.items.filter(e=>e.surveyColour&&['pipe','fitting'].includes(e.k))
  const reconstructed=elements.length>0
  if(!reconstructed){
   const mepKs=new Set(['duct','pipe','cable','tray','light','air','machine','sprinkler','panel','fitduct','ductaccessory','fitting','pipeaccessory'])
   elements=current.items.filter(e=>mepKs.has(e.k))
  }
  if(!elements.length)throw Error('El modelo actual no contiene instalaciones MEP.')
  const joints=elements.filter(e=>e.routePorts),ids=new Set(elements.map(e=>e.id)),con=connections(diagram)
  ctx.switchView('mep');ctx.S.isolate=[...ids];ctx.S.hidden=[];ctx.S.cats=[];ctx.S.style='Realista';ctx.refresh?.();ctx.run?.('fit')
  return {ok:true,reconstructed,isolated:elements.length,joints:joints.length,pipes:elements.length-joints.length,ports:joints.reduce((s,j)=>s+j.routePorts.filter(p=>con.edges.get(j.id)?.has(p.id)).length,0),open:con.unconnected.filter(p=>ids.has(p.id)).length}
 }
 if(name==='inspect_project_links')return projectReport(current)
 const intent=projectIntent(ctx.userPrompt)
 if(intent?.name!==name||args.kind!==intent.args.kind||ctx.questionOnly||ctx.remoteAgent)throw Error('Se requiere un encargo explícito de coordinación local.')
 const fresh=args.kind!=='actual'
 if(fresh&&!ctx.permitReset)throw Error('Indica «proyecto nuevo» para iniciar un documento independiente.')
 if(current.worksharing?.enabled)throw Error('La coordinación integral necesita una copia independiente del proyecto compartido.')
 let d=fresh?blank():structuredClone(current)
 const draft={D:d,S:{level:0,ids:[],view:'three',scale:100},getDoc:()=>d,transact:fn=>{fn();return true},resetDoc:x=>{d=x;draft.D=x},switchView:v=>{draft.S.view=v},choose:ids=>{draft.S.ids=ids}}
 const phases=[]
 let spec,dimensions
 if(fresh){
  spec=specification(ctx.userPrompt,args.kind)
  const geometry=executeCivilMacroTool(macros[args.kind],spec,draft)
  if(!geometry?.ok)throw Error(geometry?.error||'No se pudo construir la geometría.')
  dimensions=geometry.dimensions
  phases.push({tool:macros[args.kind],elements:d.items.length})
  for(const e of d.items){
   if(['wall','glass','column','room','stairs'].includes(e.k)&&d.levels[e.l+1]&&Math.abs(d.levels[e.l+1].y-d.levels[e.l].y-e.h-e.off)<.001)e.topLevel=e.l+1
  }
 }
 if(!d.items.some(eligible))throw Error('No hay elementos locales que coordinar.')
 validate(d)
 d.bimControl??={version:1,kind:args.kind,spec,estimated:{}}
 const services=addServices(d)
 validate(d)
 phases.push({stage:'MEP',...services})
 bindProject(d)
 const internal=computeCypeBudget(d,{region:'España',quality:'media'})
 d.prices??={}
 for(const row of internal._allLines){
  if(Object.hasOwn(d.prices,row.key)||d.priceSources?.[row.key])continue
  d.prices[row.key]=row.unitPrice
  d.bimControl.estimated[row.key]=row.unitPrice
 }
 syncProjectLinks(d)
 phases.push({stage:'Parámetros y precios',bindings:d.bimControl.bindings.length,lines:internal._allLines.length})
 const levels=[...new Set(d.items.filter(e=>eligible(e)&&e.k!=='site').map(e=>e.l))].sort((a,b)=>a-b)
 if(fresh)delete d.views.sheet
 const prev=sheetKeys(d).map(k=>d.views[k].layout.number)
 for(const [i,l] of levels.entries()){
  const number='B'+(101+i)
  if(prev.includes(number))continue
  const sh=await execute('create_sheet_and_place_views',{number,title:'Coordinación · '+d.levels[l].name,paper:'A1',views:['p'+l,'three','south','quant']},draft)
  if(!sh.ok)throw Error(sh.error)
  if(fresh&&i===0){
   d.views.sheet=d.views[sh.sheetKey]
   delete d.views[sh.sheetKey]
  }
  phases.push({tool:'create_sheet_and_place_views',number:sh.number,level:l})
 }
 validate(d)
 const check=projectReport(d)
 if(check.unique!==check.elements||check.invalidHosts||check.linked!==check.elements||!check.lines||!check.sheets.length)throw Error('La auditoría de identidad, parámetros o planos ha fallado.')
 if((ctx.getDoc?.()||ctx.D)!==current)throw Error('El proyecto ha cambiado antes de confirmar.')
 if(fresh)ctx.resetDoc(d,'three')
 else if(!ctx.transact(()=>Object.assign(current,d),'[IA] Coordinar modelo, redes, mediciones y planos'))throw Error('No se pudo guardar la coordinación.')
 const actual=ctx.getDoc?.()||ctx.D
 ctx.switchView?.('three');ctx.S.style='Realista';ctx.refresh?.();ctx.run?.('fit')
 const result=projectReport(actual)
 let clashes
 if(ctx.world?.getWorld){
  const res=await execute('run_clash_detection_bvh',{},ctx)
  if(res.ok)clashes=res.totalClashes
 }
 return {...result,phases,dimensions,services,clashes,spec}
}
export function projectSummary(r){
 if(r.placed)return r.placed+' elementos a cota de eje '+r.axis+' m · DN '+Math.round(r.diameter*1000)+' · '+r.open+' extremos abiertos. Faltan las pendientes y la validación del sistema.'
 if(r.isolated)return r.reconstructed===false?`**Instalaciones MEP aisladas en vista 3D:** ${r.isolated} elementos visibles (tuberías, conductos, difusores, luminarias y equipos). Escribe «Restablece toda la visibilidad» para volver al edificio completo.`:'**Vista esquemática MEP · alturas sin confirmar** · '+r.pipes+' tubos, '+r.joints+' uniones y '+r.ports+' puertos enlazados. Quedan '+r.open+' extremos abiertos. Los diámetros y las alturas están pendientes de verificación. Usa Restablecer para volver al modelo.'
 return [
  r.phases?'**Anteproyecto · '+r.kind+'**'+(r.dimensions?' · '+r.dimensions:''):'**Auditoría del modelo activo**',
  r.unique+' GUID únicos · '+r.linked+'/'+r.elements+' elementos con parámetros vinculados.',
  r.networks+' redes · '+r.circuits+' circuitos · '+r.openEnds+' extremos abiertos'+(r.openIds?.length?' (#'+r.openIds.join(', #')+')':'')+'.',
  r.measured+' elementos medidos · '+r.lines+' partidas · **'+r.subtotal.toLocaleString('es-ES',{minimumFractionDigits:2})+' €** sin impuestos.',
  r.provisional+' partidas con precio interno orientativo · '+r.missing+' sin valorar.',
  'Planos · '+(r.sheets.join(', ')||'Sin planos'),
  r.services?.placed?'Se añadieron '+r.services.placed+' elementos MEP en ramales locales. Falta resolver las acometidas y dimensionar las redes.':r.services?'Sin nuevos ramales. Revisa las zonas y las instalaciones existentes.':'',
  r.phases?(r.clashes==null?'Interferencias 3D pendientes de revisar.':'Posibles interferencias 3D · '+r.clashes+(r.clashes>=40?' o más':'')+'.'):'',
  r.phases?'Revisa las hipótesis de diseño antes de usarlo en obra.':''
 ].filter(Boolean).join('\n')
}

